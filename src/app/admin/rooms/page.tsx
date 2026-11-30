"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type RoomType = "CLASSROOM" | "LABORATORY" | "SEMINAR_ROOM";

type UpcomingBooking = {
  id: string;
  type: "CLASS" | "SEMINAR" | "EXAM";
  classMode: "THEORY" | "LAB" | null;
  status: "PENDING" | "APPROVED";
  startTime: string;
};

type Room = {
  id: string;
  name: string;
  type: RoomType;
  capacity: number;
  building: string;
  floor: number;
  description: string | null;
  amenities: string[];
  isActive: boolean;
  bookings: UpcomingBooking[];
};

type FormState = {
  name: string;
  type: RoomType;
  capacity: string;
  building: string;
  floor: string;
  description: string;
  amenities: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  type: "CLASSROOM",
  capacity: "40",
  building: "",
  floor: "1",
  description: "",
  amenities: "",
};

const TYPE_LABEL: Record<RoomType, string> = {
  CLASSROOM: "Classroom",
  LABORATORY: "Laboratory",
  SEMINAR_ROOM: "Seminar room",
};

const TYPE_BADGE: Record<RoomType, string> = {
  CLASSROOM: "bg-indigo-50 text-indigo-800",
  LABORATORY: "bg-amber-100 text-amber-800",
  SEMINAR_ROOM: "bg-purple-100 text-purple-800",
};

function compatibleRoomTypes(b: UpcomingBooking): RoomType[] {
  if (b.type === "SEMINAR") return ["SEMINAR_ROOM"];
  if (b.type === "EXAM") return ["CLASSROOM", "LABORATORY"];
  return b.classMode === "LAB" ? ["LABORATORY"] : ["CLASSROOM"];
}

function parseAmenities(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function ManageRoomsPage() {
  const router = useRouter();
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [denied, setDenied] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Add room state
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState<FormState>(EMPTY_FORM);
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState(false);

  // Edit room state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<FormState>(EMPTY_FORM);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Deactivate state
  const [deactivatingId, setDeactivatingId] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/rooms");
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (res.status === 403) {
      setDenied(true);
      return;
    }
    const data = await res.json();
    setRooms(data.rooms ?? []);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setAddErrors({});
    setMsg(null);

    try {
      const res = await fetch("/api/admin/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: addForm.name,
          type: addForm.type,
          capacity: addForm.capacity,
          building: addForm.building,
          floor: addForm.floor,
          description: addForm.description,
          amenities: parseAmenities(addForm.amenities),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAddErrors(data.fields ?? {});
        setMsg({ ok: false, text: data.error ?? "Could not create room." });
        return;
      }

      setAddForm(EMPTY_FORM);
      setShowAdd(false);
      setMsg({ ok: true, text: data.message ?? "Room created." });
      await load();
    } catch {
      setMsg({ ok: false, text: "Could not reach the server." });
    } finally {
      setAdding(false);
    }
  }

  function startEdit(room: Room) {
    setEditingId(room.id);
    setEditErrors({});
    setMsg(null);
    setEditForm({
      name: room.name,
      type: room.type,
      capacity: String(room.capacity),
      building: room.building,
      floor: String(room.floor),
      description: room.description ?? "",
      amenities: room.amenities.join(", "),
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setEditErrors({});
  }

  async function handleSaveEdit(e: React.FormEvent, roomId: string) {
    e.preventDefault();
    setSavingEdit(true);
    setEditErrors({});
    setMsg(null);

    try {
      const res = await fetch(`/api/admin/rooms/${roomId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name,
          type: editForm.type,
          capacity: editForm.capacity,
          building: editForm.building,
          floor: editForm.floor,
          description: editForm.description,
          amenities: parseAmenities(editForm.amenities),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditErrors(data.fields ?? {});
        setMsg({ ok: false, text: data.error ?? "Could not update room." });
        return;
      }

      setEditingId(null);
      setMsg({ ok: true, text: data.message ?? "Room updated." });
      await load();
    } catch {
      setMsg({ ok: false, text: "Could not reach the server." });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeactivate(room: Room) {
    const ok = window.confirm(
      `Deactivate "${room.name}"? It will disappear from new booking choices, while existing booking history stays intact.`
    );
    if (!ok) return;

    setDeactivatingId(room.id);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/rooms/${room.id}/deactivate`, {
        method: "POST",
      });
      const data = await res.json();
      setMsg({
        ok: res.ok,
        text: data.message ?? data.error ?? "Something went wrong.",
      });
      if (res.ok) {
        if (editingId === room.id) setEditingId(null);
        await load();
      }
    } catch {
      setMsg({ ok: false, text: "Could not reach the server." });
    } finally {
      setDeactivatingId("");
    }
  }

  if (denied) {
    return (
      <div className="mx-auto max-w-md px-6 py-20 text-center">
        <h1 className="text-2xl font-bold">Admins only</h1>
        <p className="mt-2 text-slate-600">
          Only administrators can add, edit, or deactivate rooms. The server checks your role on every request.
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
          <h1 className="mt-1 text-3xl font-bold">Manage rooms</h1>
          <p className="text-sm text-slate-600">
            Add new rooms, update room details, or deactivate rooms while keeping booking history.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowAdd((prev) => !prev);
            setAddErrors({});
            setMsg(null);
          }}
          className="min-h-[44px] rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          {showAdd ? "Close form" : "+ Add room"}
        </button>
      </div>

      {msg && (
        <div
          role="alert"
          className={`mt-5 rounded-lg px-4 py-3 text-sm font-medium ${
            msg.ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
          }`}
        >
          {msg.text}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="mt-6 rounded-xl border border-slate-200 bg-white p-6"
        >
          <h2 className="text-lg font-bold">Add a new room</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Room name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. CSE Lab 3"
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {addErrors.name && (
                <p className="mt-1 text-xs text-red-600">{addErrors.name}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Room type *
              </label>
              <select
                value={addForm.type}
                onChange={(e) =>
                  setAddForm({ ...addForm, type: e.target.value as RoomType })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="CLASSROOM">Classroom</option>
                <option value="LABORATORY">Laboratory</option>
                <option value="SEMINAR_ROOM">Seminar room</option>
              </select>
              {addErrors.type && (
                <p className="mt-1 text-xs text-red-600">{addErrors.type}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Building *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Academic Building 1"
                value={addForm.building}
                onChange={(e) =>
                  setAddForm({ ...addForm, building: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {addErrors.building && (
                <p className="mt-1 text-xs text-red-600">{addErrors.building}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Floor *
                </label>
                <input
                  type="number"
                  step="1"
                  required
                  value={addForm.floor}
                  onChange={(e) =>
                    setAddForm({ ...addForm, floor: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {addErrors.floor && (
                  <p className="mt-1 text-xs text-red-600">{addErrors.floor}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Capacity *
                </label>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  step="1"
                  required
                  value={addForm.capacity}
                  onChange={(e) =>
                    setAddForm({ ...addForm, capacity: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {addErrors.capacity && (
                  <p className="mt-1 text-xs text-red-600">
                    {addErrors.capacity}
                  </p>
                )}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                Amenities (comma-separated)
              </label>
              <input
                type="text"
                placeholder="e.g. Projector, AC, Whiteboard, 30 PCs"
                value={addForm.amenities}
                onChange={(e) =>
                  setAddForm({ ...addForm, amenities: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {addErrors.amenities && (
                <p className="mt-1 text-xs text-red-600">
                  {addErrors.amenities}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                Description
              </label>
              <textarea
                rows={2}
                placeholder="Optional notes about equipment or seating"
                value={addForm.description}
                onChange={(e) =>
                  setAddForm({ ...addForm, description: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {addErrors.description && (
                <p className="mt-1 text-xs text-red-600">
                  {addErrors.description}
                </p>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={adding}
              className="min-h-[44px] rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {adding ? "Creating..." : "Create room"}
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="mt-6 space-y-4">
        {rooms === null && (
          <p className="text-sm text-slate-500">Loading rooms...</p>
        )}

        {rooms !== null && rooms.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="font-semibold">No rooms found</p>
            <p className="mt-1 text-sm text-slate-600">
              Click “+ Add room” above to add your first room.
            </p>
          </div>
        )}

        {rooms?.map((room) => {
          const isEditing = editingId === room.id;
          const incompatibleBookings =
            isEditing && editForm.type !== room.type
              ? room.bookings.filter(
                  (b) => !compatibleRoomTypes(b).includes(editForm.type)
                )
              : [];

          return (
            <div
              key={room.id}
              className={`rounded-xl border p-5 ${
                room.isActive
                  ? "border-slate-200 bg-white"
                  : "border-slate-200 bg-slate-50 opacity-80"
              }`}
            >
              {!isEditing ? (
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold">{room.name}</h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TYPE_BADGE[room.type]}`}
                      >
                        {TYPE_LABEL[room.type]}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          room.isActive
                            ? "bg-green-100 text-green-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {room.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-slate-600">
                      {room.building} · Floor {room.floor} · Capacity {room.capacity}
                    </p>

                    {room.description && (
                      <p className="mt-1 text-sm text-slate-700">
                        {room.description}
                      </p>
                    )}

                    {room.amenities.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {room.amenities.map((item) => (
                          <span
                            key={item}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    )}

                    {room.bookings.length > 0 && (
                      <p className="mt-2 text-xs font-medium text-amber-800">
                        {room.bookings.length} upcoming pending/approved booking(s)
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(room)}
                      className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>

                    {room.isActive && (
                      <button
                        type="button"
                        onClick={() => handleDeactivate(room)}
                        disabled={deactivatingId === room.id}
                        className="min-h-[44px] rounded-lg border border-red-300 bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                      >
                        {deactivatingId === room.id
                          ? "Deactivating..."
                          : "Deactivate"}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={(e) => handleSaveEdit(e, room.id)}>
                  <h3 className="text-base font-bold">
                    Edit {room.name}
                  </h3>

                  {incompatibleBookings.length > 0 && (
                    <div
                      role="alert"
                      className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                    >
                      <strong>Booking conflict:</strong> Changing this room to{" "}
                      {TYPE_LABEL[editForm.type]} is incompatible with{" "}
                      {incompatibleBookings.length} upcoming booking(s). Please
                      resolve those bookings on the{" "}
                      <Link href="/admin" className="underline font-semibold">
                        Admin dashboard
                      </Link>{" "}
                      before changing the room type.
                    </div>
                  )}

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-sm font-medium text-slate-700">
                        Room name *
                      </label>
                      <input
                        type="text"
                        required
                        value={editForm.name}
                        onChange={(e) =>
                          setEditForm({ ...editForm, name: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      {editErrors.name && (
                        <p className="mt-1 text-xs text-red-600">
                          {editErrors.name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700">
                        Room type *
                      </label>
                      <select
                        value={editForm.type}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            type: e.target.value as RoomType,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="CLASSROOM">Classroom</option>
                        <option value="LABORATORY">Laboratory</option>
                        <option value="SEMINAR_ROOM">Seminar room</option>
                      </select>
                      {editErrors.type && (
                        <p className="mt-1 text-xs text-red-600">
                          {editErrors.type}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700">
                        Building *
                      </label>
                      <input
                        type="text"
                        required
                        value={editForm.building}
                        onChange={(e) =>
                          setEditForm({ ...editForm, building: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      {editErrors.building && (
                        <p className="mt-1 text-xs text-red-600">
                          {editErrors.building}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-700">
                          Floor *
                        </label>
                        <input
                          type="number"
                          step="1"
                          required
                          value={editForm.floor}
                          onChange={(e) =>
                            setEditForm({ ...editForm, floor: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                        {editErrors.floor && (
                          <p className="mt-1 text-xs text-red-600">
                            {editErrors.floor}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700">
                          Capacity *
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="1000"
                          step="1"
                          required
                          value={editForm.capacity}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              capacity: e.target.value,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                        {editErrors.capacity && (
                          <p className="mt-1 text-xs text-red-600">
                            {editErrors.capacity}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-slate-700">
                        Amenities (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={editForm.amenities}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            amenities: e.target.value,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      {editErrors.amenities && (
                        <p className="mt-1 text-xs text-red-600">
                          {editErrors.amenities}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-slate-700">
                        Description
                      </label>
                      <textarea
                        rows={2}
                        value={editForm.description}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            description: e.target.value,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      {editErrors.description && (
                        <p className="mt-1 text-xs text-red-600">
                          {editErrors.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="min-h-[44px] rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {savingEdit ? "Saving..." : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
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