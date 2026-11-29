import { z } from "zod";
import { requireUser } from "../../../../lib/permissions";
import { prisma } from "../../../../lib/prisma";

const roomIdSchema = z.string().trim().min(1, "A room ID is required.");
const dateSchema = z.string().date("Use a valid date in YYYY-MM-DD format.");

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const params = await context.params;
    const id = roomIdSchema.safeParse(params.id);
    if (!id.success) {
      return Response.json(
        { error: "Invalid room ID.", fields: { id: "A room ID is required." } },
        { status: 400 }
      );
    }

    const query = new URL(request.url).searchParams;
    const date = dateSchema.safeParse(query.get("date"));
    if (!date.success) {
      return Response.json(
        {
          error: "Invalid booking date.",
          fields: { date: "Provide a valid date in YYYY-MM-DD format." },
        },
        { status: 400 }
      );
    }

    const room = await prisma.room.findUnique({ where: { id: id.data } });
    if (!room) {
      return Response.json({ error: "Room not found." }, { status: 404 });
    }

    const dayStart = new Date(`${date.data}T00:00:00+06:00`);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    const where = {
      roomId: room.id,
      startTime: { lt: dayEnd },
      endTime: { gt: dayStart },
    };

    const publicFields = {
      startTime: true,
      endTime: true,
      status: true,
      type: true,
    } as const;

    const staff = auth.user.role === "ADMIN" || auth.user.role === "TEACHER";

    const bookings = staff
      ? await prisma.booking.findMany({
          where,
          orderBy: { startTime: "asc" },
          include: { user: { select: { id: true, name: true, email: true } } },
        })
      : await prisma.booking.findMany({
          where,
          orderBy: { startTime: "asc" },
          select: publicFields,
        });

    return Response.json({ room, bookings });
  } catch {
    return Response.json(
      { error: "Unable to load room details." },
      { status: 500 }
    );
  }
}