import bcrypt from "bcryptjs";
import { requireAdmin } from "../../../../../lib/admin-auth";
import { prisma } from "../../../../../lib/prisma";
import { validateUserUpdate } from "../../../../../lib/user-validation";
import { writeAudit } from "../../../../../lib/audit";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = validateUserUpdate(body);
  if (!parsed.ok) {
    return Response.json(
      { error: parsed.error, fields: parsed.fields },
      { status: 400 }
    );
  }

  const { name, role, password } = parsed.data;

  try {
    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!target) {
      return Response.json({ error: "User not found." }, { status: 404 });
    }

    if (target.id === auth.user.id && role !== "ADMIN") {
      return Response.json(
        { error: "You cannot remove your own admin privileges." },
        { status: 400 }
      );
    }

    if (target.role === "ADMIN" && role !== "ADMIN") {
      const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
      if (adminCount <= 1) {
        return Response.json(
          { error: "At least one admin account must remain." },
          { status: 400 }
        );
      }
    }

    const updateData: {
      name: string;
      role: "USER" | "TEACHER" | "ADMIN";
      passwordHash?: string;
    } = { name, role };

    if (password) {
      updateData.passwordHash = await bcrypt.hash(password, 12);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: { select: { bookings: true } },
      },
    });

    await writeAudit(
      auth.user.id,
      "USER_UPDATED",
      `Updated ${updated.email}: name="${updated.name}", role=${updated.role}${
        password ? ", password reset by admin" : ""
      }`
    );

    return Response.json({
      message: password ? "User updated and password reset." : "User updated.",
      user: updated,
    });
  } catch (error) {
    console.error("Update user failed:", error);
    return Response.json({ error: "Unable to update user." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await params;

  if (id === auth.user.id) {
    return Response.json(
      { error: "You cannot delete your own account while logged in." },
      { status: 400 }
    );
  }

  try {
    const target = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        _count: { select: { bookings: true } },
      },
    });

    if (!target) {
      return Response.json({ error: "User not found." }, { status: 404 });
    }

    if (target.role === "ADMIN") {
      const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
      if (adminCount <= 1) {
        return Response.json(
          { error: "At least one admin account must remain." },
          { status: 400 }
        );
      }
    }

    // Delete linked bookings first inside a transaction to satisfy Booking_userId_fkey
    await prisma.$transaction([
      prisma.booking.deleteMany({ where: { userId: id } }),
      prisma.user.delete({ where: { id } }),
    ]);

    await writeAudit(
      auth.user.id,
      "USER_DELETED",
      `Deleted ${target.name} (${target.email}, role=${target.role}) and ${target._count.bookings} linked booking(s)`
    );

    return Response.json({
      message: `Deleted ${target.name} (${target.email}).`,
    });
  } catch (error) {
    console.error("Delete user failed:", error);
    return Response.json({ error: "Unable to delete user." }, { status: 500 });
  }
}