import { getCurrentUser } from "./auth";

export type Role = "USER" | "TEACHER" | "ADMIN";
export type SessionUser = { id: string; name: string; email: string; role: Role };

type AuthResult =
  | { ok: true; user: SessionUser }
  | { ok: false; response: Response };

export function isStaff(role: Role) {
  return role === "TEACHER" || role === "ADMIN";
}

// Any logged-in person. Otherwise a ready-made 401 response.
export async function requireUser(): Promise<AuthResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, response: Response.json({ error: "You must be logged in." }, { status: 401 }) };
  }
  return { ok: true, user };
}

// Teachers and admins only. Students get a ready-made 403 response.
export async function requireStaff(): Promise<AuthResult> {
  const result = await requireUser();
  if (!result.ok) return result;
  if (!isStaff(result.user.role)) {
    return {
      ok: false,
      response: Response.json({ error: "Only teachers and admins can do this." }, { status: 403 }),
    };
  }
  return result;
}