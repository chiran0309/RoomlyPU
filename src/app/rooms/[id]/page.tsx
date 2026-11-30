"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

type Room = { name: string; building: string; floor: number; capacity: number; description: string | null; amenities: string[] };
type Booking = {
  startTime: string;
  endTime: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  type: "CLASS" | "SEMINAR" | "EXAM";
  user?: { name: string };
};

function tomorrowDhaka() {
  return new Date(Date.now() + 30 * 3600 * 1000).toISOString().slice(0, 10);
}

function time(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" });
}

export default function RoomDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [date, setDate] = useState(tomorrowDhaka());
  const [data, setData] = useState<{ room: Room; bookings: Booking[] } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    setData(null);
    setError("");
    fetch(`/api/rooms/${id}?date=${date}`)
      .then(async (res) => {
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        const json = await res.json();
        if (cancelled) return;
        if (res.ok) setData(json);
        else setError(json.error ?? "Unable to load this room.");
      })
      .catch(() => !cancelled && setError("Could not reach the server."));
    return () => {
      cancelled = true;
    };
  }, [id, date, router]);

  // Only pending and approved bookings block a room
  const active = data?.bookings.filter((b) => b.status === "PENDING" || b.status === "APPROVED") ?? [];

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <Link href="/rooms" className="text-sm font-semibold text-indigo-600 hover:underline">Back to rooms</Link>

      <h1 className="mt-4 text-3xl font-bold">{data?.room.name ?? "Room schedule"}</h1>
      {data && (
        <>
          <p className="text-sm text-slate-600">
            {data.room.building}, floor {data.room.floor} · {data.room.capacity} seats
          </p>
          <p className="mt-2 text-sm">{data.room.description}</p>
          <p className="mt-1 text-xs text-slate-500">{data.room.amenities.join(" · ")}</p>
        </>
      )}

      <div className="mt-6">
        <label htmlFor="date" className="mb-1 block text-sm font-semibold">Date</label>
        <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)}
          className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm" />
      </div>

      <h2 className="mt-6 text-xl font-bold">Bookings on this day</h2>
      <p className="text-sm text-slate-600">Campus booking hours are 08:00 to 20:00.</p>

      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
      {!error && !data && date && <p className="mt-4 text-sm text-slate-500">Loading...</p>}
      {data && active.length === 0 && (
        <p className="mt-4 rounded-lg bg-green-100 px-3 py-2 text-sm font-medium text-green-800">
          No bookings. This room is free all day.
        </p>
      )}

      <div className="mt-4 space-y-3">
        {active.map((b, i) => (
          <div key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <p className="font-semibold">{time(b.startTime)} to {time(b.endTime)}</p>
              <p className="text-sm text-slate-600">
                {b.type === "EXAM" ? "Exam" : b.type === "SEMINAR" ? "Seminar" : "Class"}
                {b.user ? ` · ${b.user.name}` : ""}
              </p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${b.status === "APPROVED" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
              {b.status === "APPROVED" ? "Approved" : "Pending"}
            </span>
          </div>
        ))}
      </div>

      <Link href="/book" className="mt-6 inline-flex min-h-[44px] items-center rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700">
        Request a booking
      </Link>
      
    </div>
  );
}