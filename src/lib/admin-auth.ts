import { requireUser, type SessionUser } from "./permissions";

type AdminAuthResult =
  | { ok: true; user: SessionUser }
  | { ok: false; response: Response };

// Only ADMIN users can pass. Logged-out users get 401, students and teachers get 403.
export async function requireAdmin(): Promise<AdminAuthResult> {
  const result = await requireUser();
  if (!result.ok) return result;

  if (result.user.role !== "ADMIN") {
    return {
      ok: false,
      response: Response.json(
        { error: "Only admins can manage rooms." },
        { status: 403 }
      ),
    };
  }

  return result;
}