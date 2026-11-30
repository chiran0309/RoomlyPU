export const ALLOWED_ROLES = ["USER", "TEACHER", "ADMIN"] as const;
export type UserRoleInput = (typeof ALLOWED_ROLES)[number];

export function validateUserUpdate(body: unknown):
  | { ok: true; data: { name: string; role: UserRoleInput; password?: string } }
  | { ok: false; error: string; fields: Record<string, string> } {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Invalid request payload.", fields: {} };
  }

  const raw = body as Record<string, unknown>;
  const fields: Record<string, string> = {};

  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (name.length < 2) {
    fields.name = "Name must be at least 2 characters.";
  } else if (name.length > 80) {
    fields.name = "Name must be 80 characters or fewer.";
  }

  const role = typeof raw.role === "string" ? raw.role.trim() : "";
  if (!ALLOWED_ROLES.includes(role as UserRoleInput)) {
    fields.role = "Please select a valid role.";
  }

  let password: string | undefined;
  if (raw.password !== undefined && raw.password !== null && raw.password !== "") {
    if (typeof raw.password !== "string") {
      fields.password = "Password must be text.";
    } else if (raw.password.length < 8) {
      fields.password = "Password must be at least 8 characters.";
    } else if (raw.password.length > 72) {
      fields.password = "Password must be at most 72 characters.";
    } else if (!/[A-Za-z]/.test(raw.password)) {
      fields.password = "Password must contain at least one letter.";
    } else if (!/[0-9]/.test(raw.password)) {
      fields.password = "Password must contain at least one number.";
    } else {
      password = raw.password;
    }
  }

  if (Object.keys(fields).length > 0) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fields,
    };
  }

  return {
    ok: true,
    data: {
      name,
      role: role as UserRoleInput,
      ...(password ? { password } : {}),
    },
  };
}