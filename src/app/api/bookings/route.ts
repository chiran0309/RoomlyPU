import { prisma } from "../../../lib/prisma";
import { requireUser, isStaff } from "../../../lib/permissions";
import { createBookingSchema, fieldErrors } from "../../../lib/validation";
import { findConflicts, parseDhakaSlot, roomTypesFor } from "../../../lib/booking-rules";
import { writeAudit } from "../../../lib/audit";

const OPEN_FROM = "08:00";
const OPEN_TO = "20:00";

// The database refuses overlapping rows. Recognise that error.
function isOverlapError(error: unknown) {
  const text =
    error instanceof Error
      ? `${error.message} ${JSON.stringify((error as { meta?: unknown }).meta ?? {})} ${String((error as { cause?: unknown }).cause ?? "")}`
      : String(error);
  return text.includes("booking_no_overlap") || text.includes("23P01");
}

export async function POST(request: Request) {
  // 1. Who is asking?
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;

  // 2. Read and validate the input
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = createBookingSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) },
      { status: 400 }
    );
  }
  const { roomId, type, classMode, date, from, to, purpose } = parsed.data;

  // 3. Only staff may schedule exams (enforced here, not in the browser)
  if (type === "EXAM" && !isStaff(user.role)) {
    return Response.json({ error: "Only teachers and admins can schedule exams." }, { status: 403 });
  }

  // 4. A class needs a kind (theory or lab)
  if (type === "CLASS" && !classMode) {
    return Response.json(
      { error: "Please fix the highlighted fields.", fields: { classMode: "Choose THEORY or LAB for a class." } },
      { status: 400 }
    );
  }

  // 5. Time rules
  const slot = parseDhakaSlot(date, from, to);
  if (!slot) {
    return Response.json({ error: "The end time must be after the start time." }, { status: 400 });
  }
  if (slot.start <= new Date()) {
    return Response.json({ error: "You cannot book a time in the past." }, { status: 400 });
  }
  if (from < OPEN_FROM || to > OPEN_TO) {
    return Response.json({ error: `Rooms can only be booked between ${OPEN_FROM} and ${OPEN_TO}.` }, { status: 400 });
  }
  const hours = (slot.end.getTime() - slot.start.getTime()) / 36e5;
  const maxHours = type === "EXAM" ? 6 : 4;
  if (hours > maxHours) {
    return Response.json({ error: `A ${type.toLowerCase()} booking can be at most ${maxHours} hours.` }, { status: 400 });
  }

  try {
    // 6. The room must exist, be active, and fit the booking type
    const room = await prisma.room.findUnique({ where: { id: roomId } });
    if (!room || !room.isActive) {
      return Response.json({ error: "Room not found." }, { status: 404 });
    }
    if (!roomTypesFor(type, classMode).includes(room.type)) {
      return Response.json({ error: `${room.name} is not suitable for this kind of booking.` }, { status: 400 });
    }

    // 7. The shared conflict rule (pending and approved both block)
    const conflicts = await findConflicts(room.id, slot.start, slot.end);
    if (conflicts.length > 0) {
      return Response.json(
        { error: `${room.name} is already booked during that time. Please choose another time or room.` },
        { status: 409 }
      );
    }

    // 8. Save. Exams by staff are approved at once; everything else waits for staff.
    const booking = await prisma.booking.create({
      data: {
        userId: user.id,
        roomId: room.id,
        startTime: slot.start,
        endTime: slot.end,
        purpose,
        type,
        classMode: type === "CLASS" ? classMode : null,
        status: type === "EXAM" ? "APPROVED" : "PENDING",
      },
      select: { id: true, roomId: true, startTime: true, endTime: true, type: true, classMode: true, status: true, purpose: true },
    });

    await writeAudit(
      user.id,
      type === "EXAM" ? "EXAM_SCHEDULED" : "BOOKING_REQUESTED",
      `${type} in ${room.name} on ${date} ${from}-${to}`
    );

    return Response.json({ message: "Booking created.", booking }, { status: 201 });
  } catch (error) {
    // Two people booking the same slot at the same instant: the database stops the second.
    if (isOverlapError(error)) {
      return Response.json({ error: "That room was just booked by someone else. Please choose another time." }, { status: 409 });
    }
    console.error("Create booking failed:", error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;

  const status = new URL(request.url).searchParams.get("status");
  const allowed = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;
  type Status = (typeof allowed)[number];
  if (status && !allowed.includes(status as Status)) {
    return Response.json(
      { error: "Status must be PENDING, APPROVED, REJECTED or CANCELLED." },
      { status: 400 }
    );
  }

  try {
    // Only the caller's OWN bookings, never anyone else's
    const rows = await prisma.booking.findMany({
      where: { userId: user.id, ...(status ? { status: status as Status } : {}) },
      include: { room: { select: { id: true, name: true, type: true, building: true } } },
      orderBy: { startTime: "desc" },
    });

    const now = new Date();
    const bookings = rows.map((b) => ({
      ...b,
      // The server decides whether the cancel button should show
      canCancel:
        (b.status === "PENDING" || b.status === "APPROVED") &&
        b.startTime > now &&
        (b.type !== "EXAM" || isStaff(user.role)),
    }));

    return Response.json({ bookings });
  } catch (error) {
    console.error("List bookings failed:", error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}