"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Result = { name: string; defence: string; expected: number; got: number; message: string };

async function call(url: string, body?: object, credentials: RequestCredentials = "same-origin") {
  const res = await fetch(url, {
    credentials,
    ...(body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

// Find a classroom that is free on a future date, so tests don't touch real bookings
async function findFreeRoom() {
  for (let days = 20; days < 40; days++) {
    const date = new Date(Date.now() + (days * 24 + 6) * 3600 * 1000).toISOString().slice(0, 10);
    const r = await call(`/api/rooms?date=${date}&from=09:00&to=10:00&type=CLASSROOM`);
    const room = r.data.rooms?.find((x: { availability: string }) => x.availability === "FREE");
    if (room) return { roomId: room.id as string, date };
  }
  throw new Error("No free classroom found for testing.");
}

export default function SecurityPage() {
  const router = useRouter();
  const [role, setRole] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d ? setRole(d.user.role) : router.push("/login")));
  }, [router]);

  async function run() {
    setBusy(true);
    setResults([]);
    setError("");
    const created: string[] = [];

    const add = (name: string, defence: string, expected: number, r: Awaited<ReturnType<typeof call>>) => {
      const message = r.data.fields
        ? Object.values(r.data.fields).join(" ")
        : r.data.error ?? r.data.message ?? "";
      setResults((old) => [...old, { name, defence, expected, got: r.status, message }]);
    };

    try {
      add("Read bookings without logging in", "Authentication", 401,
        await call("/api/bookings", undefined, "omit"));

      add("Student opens the admin API", "Role-based access control", 403,
        await call("/api/admin/bookings"));

      const slot = await findFreeRoom();
      const booking = { ...slot, type: "CLASS", classMode: "THEORY", from: "09:00", to: "10:00", purpose: "Security test" };

      const exam = await call("/api/bookings", { ...booking, type: "EXAM", classMode: undefined });
      if (exam.data.booking?.id) created.push(exam.data.booking.id);
      add("Student schedules an exam", "Server-side permission check", 403, exam);

      const script = await call("/api/bookings", { ...booking, purpose: "<script>alert(1)</script>" });
      if (script.data.booking?.id) created.push(script.data.booking.id);
      add("Inject a script into a booking", "Server-side input validation", 400, script);

      const first = await call("/api/bookings", booking);
      if (!first.data.booking?.id) throw new Error(first.data.error ?? "Could not create the test booking.");
      created.push(first.data.booking.id);

      const second = await call("/api/bookings", booking);
      if (second.data.booking?.id) created.push(second.data.booking.id);
      add("Double-book the same room and time", "Conflict prevention", 409, second);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The test could not finish.");
    } finally {
      // Clean up the temporary booking
      for (const id of created) await fetch(`/api/bookings/${id}/cancel`, { method: "POST" });
      setBusy(false);
    }
  }

  const passed = results.filter((r) => r.got === r.expected).length;

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-3xl font-bold">Security Center</h1>
      <p className="mt-1 text-sm text-slate-600">
        Send real attack requests to the live server and see how it responds.
      </p>

      {role && role !== "USER" && (
        <p className="mt-4 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-800">
          Log in as a student to run these tests, because staff are allowed to do some of these actions.
        </p>
      )}

      <button onClick={run} disabled={busy || role !== "USER"}
        className="mt-6 min-h-[44px] rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
        {busy ? "Running tests..." : "Run security tests"}
      </button>

      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
      {results.length > 0 && <p className="mt-4 font-semibold">{passed} of {results.length} attacks blocked</p>}

      <div className="mt-4 space-y-3">
        {results.map((r) => {
          const ok = r.got === r.expected;
          return (
            <div key={r.name} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{r.name}</p>
                  <p className="text-sm text-slate-600">Defence: {r.defence}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                  {ok ? "Blocked" : "Check this"}
                </span>
              </div>
              <p className="mt-2 text-sm">Server answered <b>{r.got}</b> (expected {r.expected}). {r.message}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}