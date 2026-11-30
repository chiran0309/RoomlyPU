"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFields({});

    if (password !== confirm) {
      setFields({ confirm: "The two passwords do not match." });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Registration failed.");
        setFields(data.fields ?? {});
        return;
      }

      // Account created. Log in straight away.
      const login = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (login.ok) {
        router.push("/rooms");
        router.refresh();
      } else {
        router.push("/login");
      }
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const input =
    "min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";
  const err = "mt-1 text-xs font-medium text-red-700";

  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold">Create your account</h1>
        <p className="mt-1 text-sm text-slate-600">Students and clubs can request rooms in a minute.</p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-semibold">Full name or club name</label>
            <input id="name" autoComplete="name" className={input}
              value={name} onChange={(e) => setName(e.target.value)} />
            {fields.name && <p className={err}>{fields.name}</p>}
          </div>
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-semibold">Email</label>
            <input id="email" type="email" autoComplete="email" className={input}
              value={email} onChange={(e) => setEmail(e.target.value)} />
            {fields.email && <p className={err}>{fields.email}</p>}
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-semibold">Password</label>
            <input id="password" type="password" autoComplete="new-password" className={input}
              value={password} onChange={(e) => setPassword(e.target.value)} />
            <p className="mt-1 text-xs text-slate-500">At least 8 characters, with a letter and a number.</p>
            {fields.password && <p className={err}>{fields.password}</p>}
          </div>
          <div>
            <label htmlFor="confirm" className="mb-1 block text-sm font-semibold">Confirm password</label>
            <input id="confirm" type="password" autoComplete="new-password" className={input}
              value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            {fields.confirm && <p className={err}>{fields.confirm}</p>}
          </div>

          {error && (
            <div role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm font-medium text-red-800">
              {error}
            </div>
          )}

          <button type="submit" disabled={busy}
            className="min-h-[44px] w-full rounded-lg bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
            {busy ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-indigo-600 hover:underline">Log in</Link>
        </p>
      </div>
    </div>
  );
}