import { requireAdmin } from "../../../../lib/admin-auth";
import { prisma } from "../../../../lib/prisma";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  try {
    const users = await prisma.user.findMany({
      orderBy: [{ createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: {
          select: { bookings: true },
        },
      },
    });

    return Response.json({
      users,
      currentUserId: auth.user.id,
    });
  } catch (error) {
    console.error("Load admin users failed:", error);
    return Response.json({ error: "Unable to load users." }, { status: 500 });
  }
}