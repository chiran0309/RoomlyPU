import { z } from "zod";
import { requireUser } from "../../../../lib/permissions";
import { prisma } from "../../../../lib/prisma";
import {
  findConflicts,
  parseDhakaSlot,
  roomTypesFor,
} from "../../../../lib/booking-rules";

const time = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  "Use a 24-hour time such as 15:30."
);

const availabilityQuery = z.object({
  bookingType: z.enum(["CLASS", "SEMINAR", "EXAM"]),
  classMode: z.enum(["THEORY", "LAB"]).optional(),
  date: z.string().date("Provide a valid date in YYYY-MM-DD format."),
  from: time,
  to: time,
}).superRefine((query, ctx) => {
  if (query.bookingType === "CLASS" && !query.classMode) {
    ctx.addIssue({
      code: "custom",
      path: ["classMode"],
      message: "Choose THEORY or LAB for a class.",
    });
  }
});

export async function GET(request: Request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const params = new URL(request.url).searchParams;
    const parsed = availabilityQuery.safeParse(Object.fromEntries(params));

    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        fields[String(issue.path[0])] = issue.message;
      }

      return Response.json(
        { error: "Invalid availability filters.", fields },
        { status: 400 }
      );
    }

    const { bookingType, classMode, date, from, to } = parsed.data;
    const slot = parseDhakaSlot(date, from, to);

    if (!slot) {
      return Response.json(
        {
          error: "Invalid time slot.",
          fields: { to: "The end time must be after the start time." },
        },
        { status: 400 }
      );
    }

    const matchingRooms = await prisma.room.findMany({
      where: {
        isActive: true,
        type: { in: roomTypesFor(bookingType, classMode) },
      },
      orderBy: { name: "asc" },
    });

    const checkedRooms = await Promise.all(
      matchingRooms.map(async (room) => {
        const conflicts = await findConflicts(room.id, slot.start, slot.end);
        return { room, free: conflicts.length === 0 };
      })
    );

    const rooms = checkedRooms
      .filter((item) => item.free)
      .map((item) => item.room);

    return Response.json({ rooms });
  } catch {
    return Response.json(
      { error: "Unable to load available rooms." },
      { status: 500 }
    );
  }
}