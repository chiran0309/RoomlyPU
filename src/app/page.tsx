import Link from "next/link";

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <div className="max-w-2xl">
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
          Presidency University
        </span>
        <h1 className="mt-5 text-5xl font-bold leading-tight tracking-tight">
          Find a room.
          <br />
          Book it in a minute.
        </h1>
        <p className="mt-4 text-lg text-slate-600">
          Classrooms, labs and seminar halls in one place. Every request is checked by the server,
          so two bookings can never clash.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/rooms"
            className="flex min-h-[44px] items-center rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Browse rooms
          </Link>
          <Link
            href="/register"
            className="flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold hover:bg-slate-50"
          >
            Create an account
          </Link>
        </div>
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-3xl font-bold">12</p>
          <p className="text-sm text-slate-600">rooms to book</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-3xl font-bold">3</p>
          <p className="text-sm text-slate-600">types: classroom, lab, seminar</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-3xl font-bold">0</p>
          <p className="text-sm text-slate-600">double bookings, enforced by the database</p>
        </div>
      </div>

      <p className="mt-16 text-sm text-slate-500">Made by Team QuizMagic · Presidency University</p>
    </div>
  );
}