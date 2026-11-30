import { prisma } from "../../../../../../lib/prisma";
import { requireStaff } from "../../../../../../lib/permissions";
import { findConflicts } from "../../../../../../lib/booking-rules";
import { writeAudit } from "../../../../../../lib/audit";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // 1. Staff only
  const auth = await requireStaff();
  if (!auth.ok) return auth.response;
  const user = auth.user;
  const { id } = await params;

  try {
    // 2. Find the booking
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { room: { select: { name: true } } },
    });
    if (!booking) {
      return Response.json({ error: "Booking not found." }, { status: 404 });
    }

    // 3. Rules
    if (booking.userId === user.id) {
      return Response.json(
        { error: "You cannot approve your own booking. Ask another teacher or admin." },
        { status: 403 }
      );
    }
    if (booking.status !== "PENDING") {
      return Response.json({ error: `This booking is already ${booking.status.toLowerCase()}.` }, { status: 409 });
    }
    if (booking.startTime <= new Date()) {
      return Response.json({ error: "This booking's start time has already passed." }, { status: 409 });
    }

    // 4. Re-check conflicts (ignoring this booking itself)
    const conflicts = await findConflicts(booking.roomId, booking.startTime, booking.endTime, booking.id);
    if (conflicts.length > 0) {
      return Response.json({ error: "Another booking now overlaps this time, so it cannot be approved." }, { status: 409 });
    }

    // 5. Approve, but only if it is still PENDING
    const result = await prisma.booking.updateMany({
      where: { id, status: "PENDING" },
      data: { status: "APPROVED" },
    });
    if (result.count === 0) {
      return Response.json({ error: "This booking was just changed by someone else." }, { status: 409 });
    }

    await writeAudit(user.id, "BOOKING_APPROVED", `${booking.type} in ${booking.room.name}`);
    return Response.json({ message: "Booking approved." });
  } catch (error) {
    console.error("Approve booking failed:", error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}