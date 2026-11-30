import { prisma } from "../../../../lib/prisma";
import { requireStaff } from "../../../../lib/permissions";
import { TYPE_PRIORITY } from "../../../../lib/booking-rules";

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;
type Status = (typeof STATUSES)[number];
const VIEWS = ["pending", "upcoming", "history"] as const;

export async function GET(request: Request) {
  const auth = await requireStaff();
  if (!auth.ok) return auth.response;

  const q = new URL(request.url).searchParams;
  const status = q.get("status");
  const view = q.get("view");
  if (status && !STATUSES.includes(status as Status)) {
    return Response.json({ error: "Invalid status." }, { status: 400 });
  }
  if (view && !VIEWS.includes(view as (typeof VIEWS)[number])) {
    return Response.json({ error: "View must be pending, upcoming or history." }, { status: 400 });
  }

  const now = new Date();
  const where =
    view === "pending"
      ? { status: "PENDING" as const }
      : view === "upcoming"
        ? { status: "APPROVED" as const, startTime: { gt: now } }
        : view === "history"
          ? { OR: [{ status: { in: ["REJECTED", "CANCELLED"] as Status[] } }, { startTime: { lte: now } }] }
          : status
            ? { status: status as Status }
            : {};

  try {
    const rows = await prisma.booking.findMany({
      where,
      include: {
        user: { select: { name: true, email: true, role: true } },
        room: { select: { name: true, building: true } },
      },
      orderBy: { startTime: view === "history" ? "desc" : "asc" },
      take: 200,
    });

    // Exams first, then classes, then seminars. History stays newest first.
    if (view !== "history") {
      rows.sort(
        (a, b) =>
          TYPE_PRIORITY[a.type] - TYPE_PRIORITY[b.type] ||
          a.startTime.getTime() - b.startTime.getTime()
      );
    }
    return Response.json({ bookings: rows });
  } catch (error) {
    console.error("Admin list failed:", error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}