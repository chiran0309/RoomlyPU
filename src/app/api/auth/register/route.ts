import bcrypt from "bcryptjs";
import { prisma } from "../../../../lib/prisma";
import { registerSchema, fieldErrors } from "../../../../lib/validation";

export async function POST(request: Request) {
  // 1. Read the JSON body safely
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  // 2. Validate. Unknown fields (like "role") are dropped here.
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) },
      { status: 400 }
    );
  }
  const { name, email, password } = parsed.data;

  try {
    // 3. Refuse duplicate emails
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return Response.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    // 4. Hash the password and save. The role is ALWAYS USER.
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role: "USER" },
      select: { id: true, name: true, email: true, role: true },
    });

    return Response.json(
      { message: "Account created successfully.", user },
      { status: 201 }
    );
  } catch (error) {
    // Two people registering the same email at the same instant:
    // the database's unique rule catches the second one.
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return Response.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }
    console.error("Registration failed:", error);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}