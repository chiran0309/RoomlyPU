"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Room = {
  id: string;
  name: string;
  type: "CLASSROOM" | "LABORATORY" | "SEMINAR_ROOM";
  capacity: number;
  building: string;
  floor: number;
  availability?: "FREE" | "BOOKED";
};
type Me = { name: string; role: "USER" | "TEACHER" | "ADMIN" };
type BType = "CLASS" | "SEMINAR" | "EXAM";
type Mode = "THEORY" | "LAB";

// Which room types suit which booking (same rule the server uses)
function roomTypesFor(type: BType, mode: Mode): Room["type"][] {
  if (type === "SEMINAR") return ["SEMINAR_ROOM"];
  if (type === "EXAM") return ["CLASSROOM", "LABORATORY"];
  return mode === "LAB" ? ["LABORATORY"] : ["CLASSROOM"];
}

function tomorrowDhaka() {
  return new Date(Date.now() + 30 * 3600 * 1000).toISOString().slice(0, 10);
}

export default function BookPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [type, setType] = useState<BType>("CLASS");
  const [mode, setMode] = useState<Mode>("THEORY");
  const [date, setDate] = useState(tomorrowDhaka());
  const [from, setFrom] = useState("10:00");
  const [to, setTo] = useState("12:00");
  const [purpose, setPurpose] = useState("");
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [roomId, setRoomId] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);

  const staff = me?.role === "TEACHER" || me?.role === "ADMIN";

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d ? setMe(d.user) : router.push("/login")));
  }, [router]);

  // Ask the server which rooms are free for this slot
  useEffect(() => {
    if (!date || !from || !to || to <= from) {
      setRooms(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/rooms?date=${date}&from=${from}&to=${to}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const ok = roomTypesFor(type, mode);
        setRooms((d.rooms ?? []).filter((r: Room) => ok.includes(r.type)));
      })
      .catch(() => !cancelled && setRooms([]));
    return () => {
      cancelled = true;
    };
  }, [date, from, to, type, mode, tick]);

  useEffect(() => {
    setRoomId("");
  }, [type, mode, date, from, to]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setFields({});
    if (!roomId) {
      setMsg({ ok: false, text: "Please choose a room first." });
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          type,
          ...(type === "CLASS" ? { classMode: mode } : {}),
          date,
          from,
          to,
          purpose,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg({
          ok: true,
          text:
            data.booking?.status === "APPROVED"
              ? "Exam scheduled and fixed."
              : "Request sent. Staff will review it soon.",
        });
        setPurpose("");
        setRoomId("");
        setTick((t) => t + 1);
      } else {
        setMsg({ ok: false, text: data.error ?? "Something went wrong." });
        setFields(data.fields ?? {});
        setTick((t) => t + 1);
      }
    } catch {
      setMsg({ ok: false, text: "Could not reach the server." });
    } finally {
      setBusy(false);
    }
  }

  const input =
    "min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";
  const pill = (on: boolean) =>
    `min-h-[44px] rounded-lg border px-4 text-sm font-semibold ${
      on ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
    }`;
  const err = "mt-1 text-xs font-medium text-red-700";

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-6 py-10 lg:grid-cols-2">
      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6" noValidate>
        <div>
          <h1 className="text-2xl font-bold">Request a room</h1>
          <p className="text-sm text-slate-600">Choose what you need, then pick from the rooms below.</p>
        </div>

        <div>
          <span className="mb-1 block text-sm font-semibold">Booking type</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={pill(type === "CLASS")} onClick={() => setType("CLASS")}>Class</button>
            <button type="button" className={pill(type === "SEMINAR")} onClick={() => setType("SEMINAR")}>Seminar</button>
            {staff ? (
              <button type="button" className={pill(type === "EXAM")} onClick={() => setType("EXAM")}>Exam</button>
            ) : (
              <button type="button" disabled className="min-h-[44px] rounded-lg border border-dashed border-slate-300 bg-slate-100 px-4 text-sm font-semibold text-slate-500">
                Exam (staff only)
              </button>
            )}
          </div>
          {!staff && <p className="mt-1 text-xs text-slate-500">Exams can only be scheduled by teachers and admins.</p>}
          {fields.type && <p className={err}>{fields.type}</p>}
        </div>

        {type === "CLASS" && (
          <div>
            <span className="mb-1 block text-sm font-semibold">Class kind</span>
            <div className="flex gap-2">
              <button type="button" className={pill(mode === "THEORY")} onClick={() => setMode("THEORY")}>Theory</button>
              <button type="button" className={pill(mode === "LAB")} onClick={() => setMode("LAB")}>Lab</button>
            </div>
            {fields.classMode && <p className={err}>{fields.classMode}</p>}
          </div>
        )}

        <div>
          <label htmlFor="date" className="mb-1 block text-sm font-semibold">Date</label>
          <input id="date" type="date" className={input} value={date} onChange={(e) => setDate(e.target.value)} />
          {fields.date && <p className={err}>{fields.date}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="from" className="mb-1 block text-sm font-semibold">Start</label>
            <input id="from" type="time" className={input} value={from} onChange={(e) => setFrom(e.target.value)} />
            {fields.from && <p className={err}>{fields.from}</p>}
          </div>
          <div>
            <label htmlFor="to" className="mb-1 block text-sm font-semibold">End</label>
            <input id="to" type="time" className={input} value={to} onChange={(e) => setTo(e.target.value)} />
            {fields.to && <p className={err}>{fields.to}</p>}
          </div>
        </div>
        <div>
          <label htmlFor="purpose" className="mb-1 block text-sm font-semibold">Purpose</label>
          <input id="purpose" className={input} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="e.g. Database lab revision" />
          {fields.purpose && <p className={err}>{fields.purpose}</p>}
        </div>

        {msg && (
          <div role="alert" className={`rounded-lg px-3 py-2 text-sm font-medium ${msg.ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
            {msg.text}{" "}
            {msg.ok && <Link href="/my-bookings" className="font-semibold underline">View My Bookings</Link>}
          </div>
        )}

        <button type="submit" disabled={busy} className="min-h-[44px] w-full rounded-lg bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
          {busy ? "Sending..." : type === "EXAM" ? "Schedule exam" : "Submit request"}
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-bold">Rooms for this time</h2>
        <p className="mb-4 text-sm text-slate-600">Tap a room to choose it. The server checks again when you submit.</p>

        {to <= from && <p className="text-sm text-red-700">The end time must be after the start time.</p>}
        {rooms === null && to > from && <p className="text-sm text-slate-500">Checking rooms...</p>}
        {rooms !== null && rooms.length === 0 && <p className="text-sm text-slate-600">No rooms of this kind found.</p>}

        <div className="space-y-2">
          {rooms?.map((r) => {
            const booked = r.availability === "BOOKED";
            const on = roomId === r.id;
            return (
              <button
                type="button"
                key={r.id}
                onClick={() => setRoomId(r.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left ${
                  on ? "border-indigo-600 bg-indigo-50" : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <span>
                  <span className="block font-semibold">{r.name}</span>
                  <span className="block text-sm text-slate-600">{r.building} · {r.capacity} seats</span>
                </span>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${booked ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}`}>
                  {booked ? "Booked" : "Free"}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}