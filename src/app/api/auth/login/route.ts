import bcrypt from "bcryptjs";
import { prisma } from "../../../../lib/prisma";
import { loginSchema, fieldErrors } from "../../../../lib/validation";
import { createSessionToken, setSessionCookie } from "../../../../lib/auth";
import {
  getClientIp,
  checkLoginLimit,
  recordFailedLogin,
  clearFailedLogins,
} from "../../../../lib/rate-limit";

// Compared against when the email does not exist, so timing looks the same
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) },
      { status: 400 }
    );
  }
  const { email, password } = parsed.data;

  // Rate limit: one counter for each IP address + email pair
  const limitKey = `${getClientIp(request)}:${email.toLowerCase()}`;
  const limit = checkLoginLimit(limitKey);
  if (limit.blocked) {
    return Response.json(
      { error: `Too many failed logins. Please try again in ${limit.retryAfterSeconds} seconds.` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) {
      recordFailedLogin(limitKey);
      return Response.json({ error: "Invalid email or password." }, { status: 401 });
    }

    clearFailedLogins(limitKey);
    await setSessionCookie(await createSessionToken(user.id));
    return Response.json({
      message: "Logged in.",
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error("Login failed:", error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}