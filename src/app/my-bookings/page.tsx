"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Booking = {
  id: string;
  startTime: string;
  endTime: string;
  purpose: string;
  type: "CLASS" | "SEMINAR" | "EXAM";
  classMode: "THEORY" | "LAB" | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  canCancel: boolean;
  room: { id: string; name: string; type: string; building: string };
};

const FILTERS = ["ALL", "PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;

const STATUS_STYLE: Record<Booking["status"], string> = {
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
  CANCELLED: "bg-slate-200 text-slate-700",
};

function typeLabel(b: Booking) {
  if (b.type === "EXAM") return "Exam";
  if (b.type === "SEMINAR") return "Seminar";
  return `Class · ${b.classMode === "LAB" ? "Lab" : "Theory"}`;
}

function when(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function MyBookingsPage() {
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("ALL");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/bookings");
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    const data = await res.json();
    setBookings(data.bookings ?? []);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function cancel(id: string) {
    if (!window.confirm("Cancel this booking?")) return;
    setBusyId(id);
    setMessage(null);
    try {
      const res = await fetch(`/api/bookings/${id}/cancel`, { method: "POST" });
      const data = await res.json();
      setMessage({ ok: res.ok, text: data.message ?? data.error ?? "Something went wrong." });
      await load();
    } catch {
      setMessage({ ok: false, text: "Could not reach the server." });
    } finally {
      setBusyId("");
    }
  }

  const shown = (bookings ?? []).filter((b) => filter === "ALL" || b.status === filter);

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">My Bookings</h1>
          <p className="text-sm text-slate-600">Your requests and their status.</p>
        </div>
        <Link
          href="/book"
          className="flex min-h-[44px] items-center rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          New booking
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`min-h-[44px] rounded-lg border px-4 text-sm font-semibold ${
              filter === f
                ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {f === "ALL" ? "All" : f.charAt(0) + f.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {message && (
        <div
          role="alert"
          className={`mt-4 rounded-lg px-3 py-2 text-sm font-medium ${
            message.ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="mt-6 space-y-3">
        {bookings === null && <p className="text-sm text-slate-500">Loading your bookings...</p>}

        {bookings !== null && shown.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="font-semibold">No bookings here yet</p>
            <p className="mt-1 text-sm text-slate-600">
              Find a free room and send your first request.
            </p>
            <Link href="/book" className="mt-4 inline-block text-sm font-semibold text-indigo-600 hover:underline">
              Make a booking
            </Link>
          </div>
        )}

        {shown.map((b) => (
          <div key={b.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold">
                  {b.room.name} <span className="text-sm font-normal text-slate-500">· {b.room.building}</span>
                </p>
                <p className="text-sm text-slate-600">
                  {when(b.startTime)} to{" "}
                  {new Date(b.endTime).toLocaleTimeString("en-GB", {
                    timeZone: "Asia/Dhaka",
                    timeStyle: "short",
                  })}
                </p>
                <p className="mt-1 text-sm text-slate-700">{b.purpose}</p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[b.status]}`}>
                  {b.status.charAt(0) + b.status.slice(1).toLowerCase()}
                </span>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
                  {typeLabel(b)}
                </span>
              </div>
            </div>
            {b.canCancel && (
              <button
                onClick={() => cancel(b.id)}
                disabled={busyId === b.id}
                className="mt-4 min-h-[44px] rounded-lg border border-red-300 px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                {busyId === b.id ? "Cancelling..." : "Cancel booking"}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}