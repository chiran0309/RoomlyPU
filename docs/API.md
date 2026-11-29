# RoomlyPU API notes (Foundation)

Shared tools, written by Diya. Do not edit them. Ask Diya if you need a change.

## Protecting an endpoint

    import { requireUser, requireStaff } from "../../../lib/permissions";

    export async function GET() {
      const auth = await requireUser();      // or requireStaff() for staff-only
      if (!auth.ok) return auth.response;    // sends 401 or 403 automatically
      const user = auth.user;                // { id, name, email, role }
      // ...
    }

Adjust the number of ../ to match your file's depth.

## Roles
USER = student. TEACHER and ADMIN = staff (same permissions). Use isStaff(user.role).

## Is a room free? (src/lib/booking-rules.ts)
- findConflicts(roomId, start, end, excludeBookingId?) returns the clashing bookings. An empty list means free.
- parseDhakaSlot(date, from, to) turns "2026-12-01", "10:00", "13:00" (Dhaka time) into { start, end }, or null if invalid.
- roomTypesFor(type, classMode) says which room types fit a booking type.
- TYPE_PRIORITY sorts bookings: EXAM first, then CLASS, then SEMINAR.

## Audit log (src/lib/audit.ts)
    await writeAudit(user.id, "ACTION_NAME", "short details");

## Errors
Always return { error: "message" } with status 400, 401, 403, 404, 409 or 500.

## Logged-in check
GET /api/auth/me returns { user } or 401.