import { z } from "zod";
import { prisma } from "../../../../../../lib/prisma";
import { requireStaff } from "../../../../../../lib/permissions";
import { writeAudit } from "../../../../../../lib/audit";

const rejectSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(200, "Reason must be at most 200 characters.")
    .regex(/^[^<>]*$/, "Reason cannot contain < or >.")
    .optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaff();
  if (!auth.ok) return auth.response;
  const user = auth.user;
  const { id } = await params;

  // The reason is optional, so an empty body is fine
  let body: unknown = {};
  try {
    const text = await request.text();
    if (text) body = JSON.parse(text);
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = rejectSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid input." }, { status: 400 });
  }
  const reason = parsed.data.reason;

  try {
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { room: { select: { name: true } } },
    });
    if (!booking) {
      return Response.json({ error: "Booking not found." }, { status: 404 });
    }
    if (booking.status !== "PENDING") {
      return Response.json({ error: `This booking is already ${booking.status.toLowerCase()}.` }, { status: 409 });
    }

    const result = await prisma.booking.updateMany({
      where: { id, status: "PENDING" },
      data: { status: "REJECTED" },
    });
    if (result.count === 0) {
      return Response.json({ error: "This booking was just changed by someone else." }, { status: 409 });
    }

    await writeAudit(
      user.id,
      "BOOKING_REJECTED",
      `${booking.type} in ${booking.room.name}${reason ? `. Reason: ${reason}` : ""}`
    );
    return Response.json({ message: "Booking rejected." });
  } catch (error) {
    console.error("Reject booking failed:", error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}