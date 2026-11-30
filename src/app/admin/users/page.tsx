"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type DbRole = "USER" | "TEACHER" | "ADMIN";
type AccountRoleOption = "STUDENT" | "STUDENT_CLUB" | "TEACHER" | "ADMIN";
type FilterTab = "ALL" | AccountRoleOption;

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: DbRole;
  createdAt: string;
  _count: {
    bookings: number;
  };
};

function detectAccountRole(user: Pick<UserRow, "name" | "role">): AccountRoleOption {
  if (user.role === "ADMIN") return "ADMIN";
  if (user.role === "TEACHER") return "TEACHER";
  if (/\b(club|society)\b/i.test(user.name)) return "STUDENT_CLUB";
  return "STUDENT";
}

function toDbRole(option: AccountRoleOption): DbRole {
  if (option === "ADMIN") return "ADMIN";
  if (option === "TEACHER") return "TEACHER";
  return "USER";
}

function createTempPassword(): string {
  const num = Math.floor(100 + Math.random() * 900);
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz";
  let suffix = "";
  for (let i = 0; i < 3; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `PuRoom@${num}${suffix}`;
}

const ROLE_META: Record<AccountRoleOption, { label: string; badge: string }> = {
  STUDENT: { label: "Student", badge: "bg-indigo-50 text-indigo-800" },
  STUDENT_CLUB: { label: "Student Club", badge: "bg-purple-100 text-purple-800" },
  TEACHER: { label: "Teacher", badge: "bg-amber-100 text-amber-800" },
  ADMIN: { label: "Admin", badge: "bg-slate-900 text-white" },
};

export default function ManageUsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [currentUserId, setCurrentUserId] = useState("");
  const [denied, setDenied] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Filter & search
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterTab>("ALL");

  // Edit user state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRoleOption, setEditRoleOption] = useState<AccountRoleOption>("STUDENT");
  const [editPassword, setEditPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete user state
  const [deletingId, setDeletingId] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/users");
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (res.status === 403) {
      setDenied(true);
      return;
    }
    const data = await res.json();
    setUsers(data.users ?? []);
    setCurrentUserId(data.currentUserId ?? "");
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  function startEdit(user: UserRow) {
    setEditingId(user.id);
    setEditName(user.name);
    setEditRoleOption(detectAccountRole(user));
    setEditPassword("");
    setShowPassword(false);
    setCopiedPassword(false);
    setEditErrors({});
    setMsg(null);
  }

  function handleRoleSelect(nextRole: AccountRoleOption) {
    setEditRoleOption(nextRole);
    const trimmed = editName.trim();
    if (nextRole === "STUDENT_CLUB") {
      if (trimmed && !/\b(club|society)\b/i.test(trimmed)) {
        setEditName(`${trimmed} (Club)`);
      }
    } else if (nextRole === "STUDENT") {
      setEditName(trimmed.replace(/\s*\(Club\)\s*$/i, ""));
    }
  }

  function handleGeneratePassword() {
    setEditPassword(createTempPassword());
    setShowPassword(true);
    setCopiedPassword(false);
  }

  async function handleCopyPassword() {
    if (!editPassword) return;
    try {
      await navigator.clipboard.writeText(editPassword);
      setCopiedPassword(true);
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      setShowPassword(true);
    }
  }

  async function handleSaveEdit(e: React.FormEvent, userId: string) {
    e.preventDefault();
    setSavingEdit(true);
    setEditErrors({});
    setMsg(null);

    try {
      const payload: { name: string; role: DbRole; password?: string } = {
        name: editName,
        role: toDbRole(editRoleOption),
      };
      if (editPassword.trim().length > 0) {
        payload.password = editPassword;
      }

      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditErrors(data.fields ?? {});
        setMsg({ ok: false, text: data.error ?? "Could not update user." });
        return;
      }

      setEditingId(null);
      setEditPassword("");
      setShowPassword(false);
      setMsg({ ok: true, text: data.message ?? "User updated." });
      await load();
    } catch {
      setMsg({ ok: false, text: "Could not reach the server." });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(user: UserRow) {
    const bookingNote =
      user._count.bookings > 0
        ? ` This will also permanently delete ${user._count.bookings} linked booking(s).`
        : "";
    const ok = window.confirm(
      `Delete "${user.name}" (${user.email})?${bookingNote} This cannot be undone.`
    );
    if (!ok) return;

    setDeletingId(user.id);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      setMsg({
        ok: res.ok,
        text: data.message ?? data.error ?? "Something went wrong.",
      });
      if (res.ok) {
        if (editingId === user.id) setEditingId(null);
        await load();
      }
    } catch {
      setMsg({ ok: false, text: "Could not reach the server." });
    } finally {
      setDeletingId("");
    }
  }

  if (denied) {
    return (
      <div className="mx-auto max-w-md px-6 py-20 text-center">
        <h1 className="text-2xl font-bold">Admins only</h1>
        <p className="mt-2 text-slate-600">
          Only administrators can view, edit, or delete user accounts.
        </p>
        <Link
          href="/admin"
          className="mt-6 inline-block font-semibold text-indigo-600 hover:underline"
        >
          Back to admin dashboard
        </Link>
      </div>
    );
  }

  const filteredUsers = (users ?? []).filter((u) => {
    const accountRole = detectAccountRole(u);
    if (filter !== "ALL" && accountRole !== filter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  const input =
    "min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/admin"
            className="text-sm font-medium text-indigo-600 hover:underline"
          >
            ← Back to admin dashboard
          </Link>
          <h1 className="mt-1 text-3xl font-bold">Manage users</h1>
          <p className="text-sm text-slate-600">
            Update user names, change roles between Student, Student Club, Teacher, or Admin, reset passwords, and remove accounts.
          </p>
        </div>
      </div>

      {/* Search & Role Filters */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["ALL", "All"],
              ["STUDENT", "Student"],
              ["STUDENT_CLUB", "Student Club"],
              ["TEACHER", "Teacher"],
              ["ADMIN", "Admin"],
            ] as [FilterTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[40px] rounded-lg border px-3.5 text-sm font-semibold ${
                filter === key
                  ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="search"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 sm:w-64"
        />
      </div>

      {msg && (
        <div
          role="alert"
          className={`mt-4 rounded-lg px-3 py-2 text-sm font-medium ${
            msg.ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* User List */}
      <div className="mt-6 space-y-3">
        {users === null && <p className="text-sm text-slate-500">Loading users...</p>}

        {users !== null && filteredUsers.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="font-semibold">No matching users</p>
            <p className="mt-1 text-sm text-slate-600">
              Try clearing your search or selecting a different role filter.
            </p>
          </div>
        )}

        {filteredUsers.map((u) => {
          const accountRole = detectAccountRole(u);
          const meta = ROLE_META[accountRole];
          const isSelf = u.id === currentUserId;
          const isEditing = editingId === u.id;

          return (
            <div
              key={u.id}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              {!isEditing ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-lg font-semibold text-slate-900">{u.name}</p>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.badge}`}
                      >
                        {meta.label}
                      </span>
                      {isSelf && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                          You
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">{u.email}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {u._count.bookings} {u._count.bookings === 1 ? "booking" : "bookings"} · Joined{" "}
                      {new Date(u.createdAt).toLocaleDateString("en-GB", {
                        timeZone: "Asia/Dhaka",
                        dateStyle: "medium",
                      })}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(u)}
                      className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isSelf || deletingId === u.id}
                      onClick={() => handleDelete(u)}
                      title={isSelf ? "You cannot delete your own account" : "Delete user"}
                      className="min-h-[40px] rounded-lg border border-red-300 px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {deletingId === u.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={(e) => handleSaveEdit(e, u.id)} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-slate-700">
                      Editing <span className="text-slate-900">{u.email}</span>
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-sm font-semibold">
                        Name / Club Name
                      </label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className={input}
                      />
                      {editErrors.name && (
                        <p className="mt-1 text-xs font-medium text-red-700">
                          {editErrors.name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-semibold">
                        Role
                      </label>
                      <select
                        value={editRoleOption}
                        onChange={(e) =>
                          handleRoleSelect(e.target.value as AccountRoleOption)
                        }
                        className={input}
                      >
                        <option value="STUDENT">Student</option>
                        <option value="STUDENT_CLUB">Student Club</option>
                        <option value="TEACHER">Teacher</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                      {editErrors.role && (
                        <p className="mt-1 text-xs font-medium text-red-700">
                          {editErrors.role}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Admin-only Password Reset */}
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <label className="block text-sm font-semibold text-slate-900">
                          Reset Password (Admin Only)
                        </label>
                        <p className="text-xs text-slate-600">
                          Leave blank to keep the user's current password. Existing passwords are encrypted and cannot be viewed.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleGeneratePassword}
                        className="min-h-[34px] rounded-lg border border-indigo-300 bg-white px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                      >
                        Generate password
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-2 sm:flex-nowrap">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={editPassword}
                        onChange={(e) => {
                          setEditPassword(e.target.value);
                          setCopiedPassword(false);
                        }}
                        placeholder="Enter new password (min 8 chars, letter + number)"
                        autoComplete="new-password"
                        className={input}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                      <button
                        type="button"
                        disabled={!editPassword}
                        onClick={handleCopyPassword}
                        className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {copiedPassword ? "Copied!" : "Copy"}
                      </button>
                    </div>

                    {editErrors.password && (
                      <p className="mt-1 text-xs font-medium text-red-700">
                        {editErrors.password}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="min-h-[40px] rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {savingEdit ? "Saving..." : "Save changes"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditPassword("");
                        setShowPassword(false);
                      }}
                      disabled={savingEdit}
                      className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}