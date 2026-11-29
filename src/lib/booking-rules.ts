import { prisma } from "./prisma";

export type BookingType = "CLASS" | "SEMINAR" | "EXAM";
export type ClassMode = "THEORY" | "LAB";
export type RoomType = "CLASSROOM" | "LABORATORY" | "SEMINAR_ROOM";

// Pending AND approved bookings both block a room.
export const BLOCKING_STATUSES = ["PENDING", "APPROVED"] as const;

// Used to sort admin lists: lower number = higher priority.
export const TYPE_PRIORITY: Record<BookingType, number> = { EXAM: 0, CLASS: 1, SEMINAR: 2 };

// Which room types fit which booking type.
export function roomTypesFor(type: BookingType, classMode?: ClassMode | null): RoomType[] {
  if (type === "SEMINAR") return ["SEMINAR_ROOM"];
  if (type === "EXAM") return ["CLASSROOM", "LABORATORY"];
  return classMode === "LAB" ? ["LABORATORY"] : ["CLASSROOM"];
}

// Turns "2026-12-01", "10:00", "13:00" (Dhaka time) into real dates.
// Returns null if anything is invalid or the end is not after the start.
export function parseDhakaSlot(date: string, from: string, to: string) {
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const timeOk = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!dateOk || !timeOk.test(from) || !timeOk.test(to)) return null;
  const start = new Date(`${date}T${from}:00+06:00`);
  const end = new Date(`${date}T${to}:00+06:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  if (end <= start) return null;
  return { start, end };
}

// The conflict rule: existing.start < new.end AND existing.end > new.start.
// A booking that ends exactly when another begins is NOT a conflict.
export async function findConflicts(
  roomId: string,
  start: Date,
  end: Date,
  excludeBookingId?: string
) {
  return prisma.booking.findMany({
    where: {
      roomId,
      status: { in: [...BLOCKING_STATUSES] },
      startTime: { lt: end },
      endTime: { gt: start },
      ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
    },
    select: { id: true, startTime: true, endTime: true, status: true, type: true },
    orderBy: { startTime: "asc" },
  });
}