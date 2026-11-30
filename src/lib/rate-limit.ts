type Entry = { count: number; resetAt: number };

// Remembers failed logins. The key is "ip:email".
const attempts = new Map<string, Entry>();

export const MAX_FAILED_LOGINS = 5;
const WINDOW_MS = 60 * 1000; // 1 minute

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

// Returns the entry only if its time window is still running
function getEntry(key: string): Entry | null {
  const entry = attempts.get(key);
  if (!entry) return null;
  if (Date.now() > entry.resetAt) {
    attempts.delete(key);
    return null;
  }
  return entry;
}

export function checkLoginLimit(key: string): { blocked: boolean; retryAfterSeconds: number } {
  const entry = getEntry(key);
  if (entry && entry.count >= MAX_FAILED_LOGINS) {
    return { blocked: true, retryAfterSeconds: Math.ceil((entry.resetAt - Date.now()) / 1000) };
  }
  return { blocked: false, retryAfterSeconds: 0 };
}

export function recordFailedLogin(key: string): void {
  const entry = getEntry(key);
  if (entry) {
    entry.count += 1;
  } else {
    attempts.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
  }
}

export function clearFailedLogins(key: string): void {
  attempts.delete(key);
}