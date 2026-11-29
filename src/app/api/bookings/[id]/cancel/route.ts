import { prisma } from "../../../../../lib/prisma";
import { requireUser, isStaff } from "../../../../../lib/permissions";
import { writeAudit } from "../../../../../lib/audit";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // 1. Who is asking?
  const auth = await requireUser();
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

    // 3. Permission rules (enforced on the server)
    const staff = isStaff(user.role);
    if (booking.userId !== user.id && !staff) {
      return Response.json({ error: "You can only cancel your own bookings." }, { status: 403 });
    }
    if (booking.type === "EXAM" && !staff) {
      return Response.json(
        { error: "Exams are fixed. Only teachers and admins can cancel them." },
        { status: 403 }
      );
    }

    // 4. State rules
    if (booking.status !== "PENDING" && booking.status !== "APPROVED") {
      return Response.json(
        { error: `This booking is already ${booking.status.toLowerCase()}.` },
        { status: 409 }
      );
    }
    if (booking.startTime <= new Date()) {
      return Response.json(
        { error: "This booking has already started and can no longer be cancelled." },
        { status: 409 }
      );
    }

    // 5. Cancel. The status check inside the update stops double-cancel races.
    const result = await prisma.booking.updateMany({
      where: { id, status: { in: ["PENDING", "APPROVED"] } },
      data: { status: "CANCELLED" },
    });
    if (result.count === 0) {
      return Response.json({ error: "This booking can no longer be cancelled." }, { status: 409 });
    }

    await writeAudit(
      user.id,
      "BOOKING_CANCELLED",
      `${booking.type} in ${booking.room.name}${booking.userId !== user.id ? " (cancelled by staff)" : ""}`
    );

    return Response.json({ message: "Booking cancelled." });
  } catch (error) {
    console.error("Cancel booking failed:", error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}