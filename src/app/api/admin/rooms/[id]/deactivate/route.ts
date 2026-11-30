import { requireAdmin } from "../../../../../../lib/admin-auth";
import { prisma } from "../../../../../../lib/prisma";
import { writeAudit } from "../../../../../../lib/audit";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await params;

  try {
    const room = await prisma.room.findUnique({ where: { id } });
    if (!room) {
      return Response.json({ error: "Room not found." }, { status: 404 });
    }

    if (!room.isActive) {
      return Response.json(
        { error: "This room is already inactive." },
        { status: 400 }
      );
    }

    // Block deactivation if any PENDING or APPROVED bookings have not ended yet
    const upcomingCount = await prisma.booking.count({
      where: {
        roomId: id,
        status: { in: ["PENDING", "APPROVED"] },
        endTime: { gt: new Date() },
      },
    });

    if (upcomingCount > 0) {
      return Response.json(
        {
          error: `Cannot deactivate ${room.name} because it has ${upcomingCount} upcoming pending or approved booking(s). Please approve/reject or cancel those bookings on the Admin dashboard first.`,
        },
        { status: 409 }
      );
    }

    const updated = await prisma.room.update({
      where: { id },
      data: { isActive: false },
    });

    await writeAudit(
      auth.user.id,
      "ROOM_DEACTIVATED",
      `${updated.name} (${updated.building})`
    );

    return Response.json({
      message: `${updated.name} has been deactivated.`,
      room: updated,
    });
  } catch (error) {
    console.error("Deactivate room failed:", error);
    return Response.json(
      { error: "Unable to deactivate room." },
      { status: 500 }
    );
  }
}