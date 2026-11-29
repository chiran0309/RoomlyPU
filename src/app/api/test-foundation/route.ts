import { prisma } from "../../../lib/prisma";
import { requireStaff } from "../../../lib/permissions";
import { findConflicts, parseDhakaSlot } from "../../../lib/booking-rules";

export async function GET(request: Request) {
  const auth = await requireStaff();
  if (!auth.ok) return auth.response;

  const q = new URL(request.url).searchParams;
  const room = await prisma.room.findUnique({ where: { name: q.get("room") ?? "" } });
  if (!room) return Response.json({ error: "Room not found." }, { status: 404 });

  const slot = parseDhakaSlot(q.get("date") ?? "", q.get("from") ?? "", q.get("to") ?? "");
  if (!slot) {
    return Response.json(
      { error: "Use date=YYYY-MM-DD, from=HH:mm, to=HH:mm, with the end after the start." },
      { status: 400 }
    );
  }

  const conflicts = await findConflicts(room.id, slot.start, slot.end);
  return Response.json({ room: room.name, free: conflicts.length === 0, conflicts });
}