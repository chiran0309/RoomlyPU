import { requireAdmin } from "../../../../lib/admin-auth";
import { prisma } from "../../../../lib/prisma";
import { roomSchema, fieldErrors } from "../../../../lib/room-validation";
import { writeAudit } from "../../../../lib/audit";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  try {
    const now = new Date();
    const rooms = await prisma.room.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      include: {
        bookings: {
          where: {
            status: { in: ["PENDING", "APPROVED"] },
            endTime: { gt: now },
          },
          select: {
            id: true,
            type: true,
            classMode: true,
            status: true,
            startTime: true,
          },
          orderBy: { startTime: "asc" },
        },
      },
    });

    return Response.json({ rooms });
  } catch (error) {
    console.error("Load admin rooms failed:", error);
    return Response.json({ error: "Unable to load rooms." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = roomSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) },
      { status: 400 }
    );
  }

  const { name, type, capacity, building, floor, description, amenities } = parsed.data;

  try {
    // Check for duplicate room names regardless of uppercase/lowercase
    const duplicate = await prisma.room.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
      select: { id: true, name: true },
    });

    if (duplicate) {
      return Response.json(
        {
          error: `A room named "${duplicate.name}" already exists.`,
          fields: { name: `A room named "${duplicate.name}" already exists.` },
        },
        { status: 409 }
      );
    }

    const room = await prisma.room.create({
      data: {
        name,
        type,
        capacity,
        building,
        floor,
        description,
        amenities,
        isActive: true,
      },
    });

    await writeAudit(
      auth.user.id,
      "ROOM_CREATED",
      `${room.name} (${room.type}, cap ${room.capacity}) in ${room.building}`
    );

    return Response.json({ message: "Room created.", room }, { status: 201 });
  } catch (error) {
    console.error("Create room failed:", error);
    return Response.json({ error: "Unable to create room." }, { status: 500 });
  }
}