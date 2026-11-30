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
  description: string | null;
  amenities: string[];
  availability?: "FREE" | "BOOKED";
};

const TYPE_LABEL = { CLASSROOM: "Classroom", LABORATORY: "Laboratory", SEMINAR_ROOM: "Seminar room" };

function tomorrowDhaka() {
  return new Date(Date.now() + 30 * 3600 * 1000).toISOString().slice(0, 10);
}

export default function RoomsPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [date, setDate] = useState(tomorrowDhaka());
  const [from, setFrom] = useState("10:00");
  const [to, setTo] = useState("12:00");
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [error, setError] = useState("");

  const validTime = Boolean(date && from && to && to > from);

  useEffect(() => {
    if (!validTime) return;
    let cancelled = false;
    const q = new URLSearchParams({ date, from, to });
    if (search.trim()) q.set("search", search.trim());
    if (type) q.set("type", type);

    fetch(`/api/rooms?${q}`)
      .then(async (res) => {
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        const data = await res.json();
        if (cancelled) return;
        setError(res.ok ? "" : data.error ?? "Unable to load rooms.");
        setRooms(res.ok ? data.rooms : []);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Could not reach the server.");
          setRooms([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [search, type, date, from, to, validTime, router]);

  const input = "min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm";
  const label = "mb-1 block text-sm font-semibold";

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="text-3xl font-bold">Find a room</h1>
      <p className="text-sm text-slate-600">Search rooms and check which are free for your time.</p>

      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label htmlFor="search" className={label}>Room name</label>
          <input id="search" className={input} placeholder="e.g. Lab" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div>
          <label htmlFor="type" className={label}>Type</label>
          <select id="type" className={input} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            <option value="CLASSROOM">Classroom</option>
            <option value="LABORATORY">Laboratory</option>
            <option value="SEMINAR_ROOM">Seminar room</option>
          </select>
        </div>
        <div>
          <label htmlFor="date" className={label}>Date</label>
          <input id="date" type="date" className={input} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="from" className={label}>Start</label>
          <input id="from" type="time" className={input} value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label htmlFor="to" className={label}>End</label>
          <input id="to" type="time" className={input} value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      {!validTime && <p className="mt-4 text-sm text-red-700">Choose a date, and an end time after the start time.</p>}
      {validTime && error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
      {validTime && rooms === null && <p className="mt-4 text-sm text-slate-500">Loading rooms...</p>}
      {validTime && !error && rooms?.length === 0 && <p className="mt-4 text-sm text-slate-600">No rooms match your search.</p>}

      {validTime && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms?.map((r) => (
            <div key={r.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-semibold">{r.name}</h2>
                {r.availability && (
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${r.availability === "FREE" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                    {r.availability === "FREE" ? "Free" : "Booked"}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-600">{TYPE_LABEL[r.type]} · {r.capacity} seats</p>
              <p className="text-sm text-slate-600">{r.building}, floor {r.floor}</p>
              <p className="mt-2 text-sm">{r.description}</p>
              <p className="mt-2 flex-1 text-xs text-slate-500">{r.amenities.join(" · ")}</p>
              <Link href="/book" className="mt-4 text-sm font-semibold text-indigo-600 hover:underline">
                              <Link href={`/rooms/${r.id}`} className="mt-4 text-sm font-semibold text-slate-700 hover:underline">
                View schedule
              </Link>
              <Link href="/book" className="mt-4 text-sm font-semibold text-indigo-600 hover:underline">
                Request a booking
              </Link>Request a booking
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}