"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";

type User = { id: string; name: string; email: string; role: "USER" | "TEACHER" | "ADMIN" };

export default function Nav() {
  const [user, setUser] = useState<User | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  // Ask the server who is logged in, every time the page changes
  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled) setUser(d?.user ?? null);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/login");
    router.refresh();
  }

  const staff = user?.role === "TEACHER" || user?.role === "ADMIN";
  const link = "text-sm text-slate-600 hover:text-indigo-600";

  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-4">
        <Link href="/" className="text-xl font-bold text-indigo-600">
          RoomlyPU
        </Link>
        <div className="flex flex-wrap items-center gap-5">
          {user && (
            <>
              <Link href="/rooms" className={link}>Rooms</Link>
              <Link href="/my-bookings" className={link}>My Bookings</Link>
              {staff && <Link href="/admin" className={link}>Admin</Link>}
              <Link href="/security" className={link}>Security Center</Link>
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
                {user.name} · {user.role === "USER" ? "Student" : user.role === "TEACHER" ? "Teacher" : "Admin"}
              </span>
              <button
                onClick={logout}
                className="min-h-[44px] rounded-lg border border-slate-300 px-4 text-sm font-semibold hover:bg-slate-50"
              >
                Log out
              </button>
            </>
          )}
          {!user && (
            <>
              <Link href="/login" className={link}>Log in</Link>
              <Link
                href="/register"
                className="flex min-h-[44px] items-center rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}