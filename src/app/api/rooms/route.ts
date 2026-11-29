import { z } from "zod";
import { requireUser } from "../../../lib/permissions";
import { findConflicts, parseDhakaSlot } from "../../../lib/booking-rules";
import { prisma } from "../../../lib/prisma";

const clockTime = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  "Use a 24-hour time such as 14:30."
);

const roomQuery = z.object({
  search: z.string().trim().optional(),
  type: z.enum(["CLASSROOM", "LABORATORY", "SEMINAR_ROOM"]).optional(),
  date: z.string().date("Use a valid date in YYYY-MM-DD format.").optional(),
  from: clockTime.optional(),
  to: clockTime.optional(),
});

function invalidField(field: string, message: string) {
  return Response.json(
    { error: "Invalid room filters.", fields: { [field]: message } },
    { status: 400 }
  );
}

export async function GET(request: Request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const params = new URL(request.url).searchParams;
    const parsed = roomQuery.safeParse(Object.fromEntries(params));

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return invalidField(String(issue.path[0]), issue.message);
    }

    const { search, type, date, from, to } = parsed.data;
    let slot: ReturnType<typeof parseDhakaSlot> = null;

    if (date !== undefined || from !== undefined || to !== undefined) {
      if (!date) return invalidField("date", "Choose a date for availability.");
      if (!from) return invalidField("from", "Choose a start time.");
      if (!to) return invalidField("to", "Choose an end time.");

      slot = parseDhakaSlot(date, from, to);
      if (!slot || slot.end <= slot.start) {
        return invalidField("to", "The end time must be after the start time.");
      }
    }

    const rooms = await prisma.room.findMany({
      where: {
        isActive: true,
        ...(search && { name: { contains: search, mode: "insensitive" } }),
        ...(type && { type }),
      },
      orderBy: { name: "asc" },
    });

    if (!slot) return Response.json({ rooms });

    const { start, end } = slot;
    const roomsWithAvailability = await Promise.all(
      rooms.map(async (room) => {
        const conflicts = await findConflicts(room.id, start, end);
        return {
          ...room,
          availability: conflicts.length === 0 ? "FREE" : "BOOKED",
        };
      })
    );

    return Response.json({ rooms: roomsWithAvailability });
  } catch {
    return Response.json(
      { error: "Unable to load rooms." },
      { status: 500 }
    );
  }
}