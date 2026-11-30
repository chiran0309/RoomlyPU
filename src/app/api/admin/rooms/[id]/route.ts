import { requireAdmin } from "../../../../../lib/admin-auth";
import { prisma } from "../../../../../lib/prisma";
import { roomSchema, fieldErrors } from "../../../../../lib/room-validation";
import { roomTypesFor } from "../../../../../lib/booking-rules";
import { writeAudit } from "../../../../../lib/audit";

const TYPE_LABEL: Record<string, string> = {
  CLASSROOM: "Classroom",
  LABORATORY: "Laboratory",
  SEMINAR_ROOM: "Seminar room",
};

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = roomSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) },
      { status: 400 }
    );
  }

  const { name, type, capacity, building, floor, description, amenities } = parsed.data;

  try {
    const existing = await prisma.room.findUnique({ where: { id } });
    if (!existing) {
      return Response.json({ error: "Room not found." }, { status: 404 });
    }

    // Prevent duplicate room names (ignoring the room we are currently editing)
    const duplicate = await prisma.room.findFirst({
      where: {
        id: { not: id },
        name: { equals: name, mode: "insensitive" },
      },
      select: { id: true, name: true },
    });

    if (duplicate) {
      return Response.json(
        {
          error: `Another room named "${duplicate.name}" already exists.`,
          fields: { name: `Another room named "${duplicate.name}" already exists.` },
        },
        { status: 409 }
      );
    }

    // If the room type is changing, check if any upcoming PENDING or APPROVED bookings become incompatible
    if (type !== existing.type) {
      const upcoming = await prisma.booking.findMany({
        where: {
          roomId: id,
          status: { in: ["PENDING", "APPROVED"] },
          endTime: { gt: new Date() },
        },
        select: { id: true, type: true, classMode: true, startTime: true },
        orderBy: { startTime: "asc" },
      });

      const incompatible = upcoming.filter(
        (b) => !roomTypesFor(b.type, b.classMode).includes(type)
      );

      if (incompatible.length > 0) {
        const first = incompatible[0];
        const kind =
          first.type === "CLASS"
            ? `${first.classMode === "LAB" ? "Lab" : "Theory"} class`
            : first.type === "EXAM"
              ? "Exam"
              : "Seminar";
        const when = first.startTime.toLocaleString("en-GB", {
          timeZone: "Asia/Dhaka",
          dateStyle: "medium",
          timeStyle: "short",
        });

        return Response.json(
          {
            error: `Cannot change room type to ${TYPE_LABEL[type]} because ${incompatible.length} upcoming booking(s) (starting with ${kind} on ${when}) are not compatible. Please resolve those bookings first.`,
            fields: {
              type: `Incompatible with ${incompatible.length} upcoming booking(s).`,
            },
          },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.room.update({
      where: { id },
      data: {
        name,
        type,
        capacity,
        building,
        floor,
        description,
        amenities,
      },
    });

    await writeAudit(
      auth.user.id,
      "ROOM_UPDATED",
      `${updated.name} (${updated.type}, cap ${updated.capacity}) in ${updated.building}`
    );

    return Response.json({ message: "Room updated.", room: updated });
  } catch (error) {
    console.error("Update room failed:", error);
    return Response.json({ error: "Unable to update room." }, { status: 500 });
  }
}