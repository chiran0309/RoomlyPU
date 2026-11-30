"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Row = {
  id: string;
  startTime: string;
  endTime: string;
  purpose: string;
  type: "CLASS" | "SEMINAR" | "EXAM";
  classMode: "THEORY" | "LAB" | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  user: { name: string; email: string };
  room: { name: string; building: string };
};
type Tab = "pending" | "upcoming" | "history";

const STATUS_STYLE: Record<Row["status"], string> = {
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
  CANCELLED: "bg-slate-200 text-slate-700",
};

function typeChip(b: Row) {
  if (b.type === "EXAM") return { text: "Exam", cls: "bg-slate-900 text-white" };
  if (b.type === "SEMINAR") return { text: "Seminar", cls: "bg-amber-100 text-amber-800" };
  return { text: `Class · ${b.classMode === "LAB" ? "Lab" : "Theory"}`, cls: "bg-indigo-50 text-indigo-800" };
}

function when(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" });
}

export default function AdminPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("pending");
  const [data, setData] = useState<Record<Tab, Row[] | null>>({ pending: null, upcoming: null, history: null });
  const [denied, setDenied] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const load = useCallback(async () => {
    const views: Tab[] = ["pending", "upcoming", "history"];
    const [pendingRes, upcomingRes, historyRes, roomsRes] = await Promise.all([
      ...views.map((v) => fetch(`/api/admin/bookings?view=${v}`)),
      fetch("/api/admin/rooms"),
    ]);
    const bookingResults = [pendingRes, upcomingRes, historyRes];
    if (bookingResults.some((r) => r.status === 401)) {
      router.push("/login");
      return;
    }
    if (bookingResults.some((r) => r.status === 403)) {
      setDenied(true);
      return;
    }
    setIsAdmin(roomsRes.ok);
    const json = await Promise.all(bookingResults.map((r) => r.json()));
    setData({ pending: json[0].bookings ?? [], upcoming: json[1].bookings ?? [], history: json[2].bookings ?? [] });
    }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(id: string, kind: "approve" | "reject" | "cancel") {
    let body: string | undefined;
    if (kind === "reject") {
      const reason = window.prompt("Reason for rejecting (optional):");
      if (reason === null) return;
      body = JSON.stringify(reason.trim() ? { reason: reason.trim() } : {});
    }
    if (kind === "cancel" && !window.confirm("Cancel this booking?")) return;

    setBusyId(id);
    setMsg(null);
    try {
      const url = kind === "cancel" ? `/api/bookings/${id}/cancel` : `/api/admin/bookings/${id}/${kind}`;
      const res = await fetch(url, {
        method: "POST",
        ...(body ? { headers: { "Content-Type": "application/json" }, body } : {}),
      });
      const d = await res.json();
      setMsg({ ok: res.ok, text: d.message ?? d.error ?? "Something went wrong." });
      await load();
    } catch {
      setMsg({ ok: false, text: "Could not reach the server." });
    } finally {
      setBusyId("");
    }
  }

  if (denied) {
    return (
      <div className="mx-auto max-w-md px-6 py-20 text-center">
        <h1 className="text-2xl font-bold">Staff only</h1>
        <p className="mt-2 text-slate-600">This page is for teachers and admins. The server checks your role on every request.</p>
        <Link href="/rooms" className="mt-6 inline-block font-semibold text-indigo-600 hover:underline">Back to rooms</Link>
      </div>
    );
  }

  const rows = data[tab];
  const exams = (data.upcoming ?? []).filter((b) => b.type === "EXAM");
  const tabBtn = (t: Tab, label: string) => (
    <button
      onClick={() => setTab(t)}
      className={`min-h-[44px] rounded-lg border px-4 text-sm font-semibold ${
        tab === t ? "border-indigo-600 bg-indigo-50 text-indigo-800" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Admin dashboard</h1>
          <p className="text-sm text-slate-600">Review requests, schedule exams and see what is coming up.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <>
              <Link
                href="/admin/rooms"
                className="flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Manage rooms
              </Link>
              <Link
                href="/admin/users"
                className="flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Manage users
              </Link>
            </>
          )}
          <Link href="/book" className="flex min-h-[44px] items-center rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700">
            Schedule exam
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          ["Pending requests", data.pending?.length],
          ["Upcoming approved", data.upcoming?.length],
          ["Fixed exams", data.upcoming ? exams.length : undefined],
        ].map(([label, n]) => (
          <div key={label as string} className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-3xl font-bold">{n ?? "-"}</p>
            <p className="text-sm text-slate-600">{label}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        {tabBtn("pending", "Pending")}
        {tabBtn("upcoming", "Upcoming")}
        {tabBtn("history", "History")}
      </div>

      {msg && (
        <div role="alert" className={`mt-4 rounded-lg px-3 py-2 text-sm font-medium ${msg.ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
          {msg.text}
        </div>
      )}

      {tab === "upcoming" && exams.length > 0 && (
        <p className="mt-4 text-sm font-semibold text-slate-700">Exams are listed first. They are fixed and students cannot book over them.</p>
      )}

      <div className="mt-4 space-y-3">
        {rows === null && <p className="text-sm text-slate-500">Loading...</p>}
        {rows !== null && rows.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="font-semibold">Nothing here</p>
            <p className="mt-1 text-sm text-slate-600">
              {tab === "pending" ? "No requests are waiting for review." : "No bookings to show."}
            </p>
          </div>
        )}
        {rows?.map((b) => {
          const chip = typeChip(b);
          return (
            <div key={b.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">
                    {b.room.name} <span className={`ml-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${chip.cls}`}>{chip.text}</span>
                  </p>
                  <p className="text-sm text-slate-600">
                    {when(b.startTime)} to {new Date(b.endTime).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", timeStyle: "short" })}
                  </p>
                  <p className="mt-1 text-sm text-slate-700">{b.purpose}</p>
                  <p className="text-xs text-slate-500">{b.user.name} · {b.user.email}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[b.status]}`}>
                  {b.type === "EXAM" && b.status === "APPROVED" ? "Fixed" : b.status.charAt(0) + b.status.slice(1).toLowerCase()}
                </span>
              </div>
              {tab === "pending" && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button onClick={() => act(b.id, "approve")} disabled={busyId === b.id}
                    className="min-h-[44px] rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
                    Approve
                  </button>
                  <button onClick={() => act(b.id, "reject")} disabled={busyId === b.id}
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60">
                    Reject
                  </button>
                </div>
              )}
              {tab === "upcoming" && (
                <button onClick={() => act(b.id, "cancel")} disabled={busyId === b.id}
                  className="mt-4 min-h-[44px] rounded-lg border border-red-300 px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
                  Cancel booking
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}