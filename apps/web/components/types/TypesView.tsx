"use client";

import { useEffect, useState } from "react";
import Modal from "../Modal";

type ItemType = {
  id: string;
  name: string;
  _count?: { products: number; services: number };
};

export default function TypesView() {
  const [types, setTypes] = useState<ItemType[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ItemType | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/types");
    const json = await res.json();
    setTypes(json.data ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  function startCreate() {
    setEditing(null);
    setName("");
    setError(null);
    setOpen(true);
  }

  function startEdit(t: ItemType) {
    setEditing(t);
    setName(t.name);
    setError(null);
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const url = editing ? `/api/types/${editing.id}` : "/api/types";
    const method = editing ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const json = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(json.error || "Failed");
      return;
    }
    setOpen(false);
    load();
  }

  async function remove(t: ItemType) {
    const used = (t._count?.products ?? 0) + (t._count?.services ?? 0);
    const message = used
      ? `"${t.name}" is used by ${used} product(s)/service(s). Deleting it will leave them without a type. Continue?`
      : `Delete type "${t.name}"?`;
    if (!confirm(message)) return;
    const res = await fetch(`/api/types/${t.id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      alert(json.error || "Failed to delete type");
      return;
    }
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Types</h1>
          <p className="mt-1 text-sm text-gray-400">
            Manage the types used to categorise products and services.
          </p>
        </div>
        <button
          onClick={startCreate}
          className="whitespace-nowrap rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-medium text-black transition hover:bg-amber-300"
        >
          + New type
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#12151c] shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-white/5 text-left text-xs font-medium uppercase tracking-wider text-gray-400">
            <tr>
              <th className="px-6 py-3">Name</th>
              <th className="px-6 py-3">Products</th>
              <th className="px-6 py-3">Services</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {types.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-10 text-center text-gray-400">
                  No types yet.
                </td>
              </tr>
            )}
            {types.map((t) => (
              <tr key={t.id} className="transition hover:bg-white/5">
                <td className="px-6 py-4 font-medium text-white">{t.name}</td>
                <td className="px-6 py-4 text-gray-400">{t._count?.products ?? 0}</td>
                <td className="px-6 py-4 text-gray-400">{t._count?.services ?? 0}</td>
                <td className="px-6 py-4 text-right">
                  <button onClick={() => startEdit(t)} className="mr-3 text-sm text-gray-400 hover:text-white">
                    Edit
                  </button>
                  <button onClick={() => remove(t)} className="text-sm text-red-600 hover:text-red-700">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit type" : "New type"}>
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-400">Name</span>
            <input
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Hair, Skin, Nails"
              className={inputCls}
            />
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-medium text-black transition hover:bg-amber-300 disabled:opacity-50"
          >
            {saving ? "Saving..." : editing ? "Save changes" : "Create"}
          </button>
        </form>
      </Modal>
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-white/15 bg-[#12151c] px-3 py-2 text-sm text-white outline-none transition focus:border-amber-400/60 focus:ring-1 focus:ring-amber-400/40";
