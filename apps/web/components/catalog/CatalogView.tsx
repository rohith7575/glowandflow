"use client";

import { useEffect, useState } from "react";
import Modal from "../Modal";
import SearchSelect from "../SearchSelect";
import { UNITS } from "../../lib/units";

type TypeOption = { id: string; name: string };
type Item = {
  id: string;
  name: string;
  typeId: string | null;
  type: TypeOption | null;
  rate: number;
  unit: string;
};

export default function CatalogView({ kind }: { kind: "service" | "product" }) {
  const label = kind === "service" ? "Service" : "Product";
  const plural = kind === "service" ? "Services" : "Products";
  const endpoint = kind === "service" ? "/api/services" : "/api/products";

  const [items, setItems] = useState<Item[]>([]);
  const [types, setTypes] = useState<TypeOption[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [form, setForm] = useState({ name: "", typeId: "", rate: "", unit: "piece" });
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [res, tr] = await Promise.all([fetch(endpoint), fetch("/api/types")]);
    const [json, tj] = await Promise.all([res.json(), tr.json()]);
    setItems(json.data ?? []);
    setTypes(tj.data ?? []);
  }

  useEffect(() => {
    load();
  }, [endpoint]);

  function startCreate() {
    setEditing(null);
    setForm({ name: "", typeId: "", rate: "", unit: "piece" });
    setError(null);
    setOpen(true);
  }

  function startEdit(s: Item) {
    setEditing(s);
    setForm({ name: s.name, typeId: s.typeId ?? "", rate: String(s.rate), unit: s.unit || "piece" });
    setError(null);
    setOpen(true);
  }

  async function createType(name: string) {
    const res = await fetch("/api/types", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed to create type");
      return null;
    }
    const t: TypeOption = json.data;
    setTypes((prev) =>
      prev.some((x) => x.id === t.id)
        ? prev
        : [...prev, t].sort((a, b) => a.name.localeCompare(b.name))
    );
    return { value: t.id, label: t.name };
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = { name: form.name, typeId: form.typeId || null, rate: Number(form.rate), unit: form.unit };
    const url = editing ? `${endpoint}/${editing.id}` : endpoint;
    const method = editing ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed");
      return;
    }
    setOpen(false);
    load();
  }

  async function remove(id: string) {
    if (!confirm(`Delete this ${kind}?`)) return;
    await fetch(`${endpoint}/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">{plural}</h1>
          <p className="mt-1 text-sm text-gray-400">Manage {kind} catalog and rates.</p>
        </div>
        <button
          onClick={startCreate}
          className="whitespace-nowrap rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-medium text-black transition hover:bg-amber-300"
        >
          + New {kind}
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#12151c] shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-white/5 text-left text-xs font-medium uppercase tracking-wider text-gray-400">
            <tr>
              <th className="px-6 py-3">Name</th>
              <th className="px-6 py-3">Type</th>
              <th className="px-6 py-3">Rate</th>
              <th className="px-6 py-3">Unit</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-10 text-center text-gray-400">
                  No {plural.toLowerCase()} yet.
                </td>
              </tr>
            )}
            {items.map((s) => (
              <tr key={s.id} className="transition hover:bg-white/5">
                <td className="px-6 py-4 font-medium text-white">{s.name}</td>
                <td className="px-6 py-4 text-gray-400">{s.type?.name || "—"}</td>
                <td className="px-6 py-4 text-gray-400">{s.rate}</td>
                <td className="px-6 py-4 capitalize text-gray-400">{s.unit || "piece"}</td>
                <td className="px-6 py-4 text-right">
                  <button onClick={() => startEdit(s)} className="mr-3 text-sm text-gray-400 hover:text-white">
                    Edit
                  </button>
                  <button onClick={() => remove(s.id)} className="text-sm text-red-600 hover:text-red-700">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? `Edit ${kind}` : `New ${kind}`}>
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-400">Name</span>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-400">Type</span>
            <SearchSelect
              options={[
                { value: "", label: "No type" },
                ...types.map((t) => ({ value: t.id, label: t.name })),
              ]}
              value={form.typeId}
              onChange={(typeId) => setForm({ ...form, typeId })}
              placeholder="Search or add type..."
              onCreate={createType}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-400">Rate</span>
            <input
              required
              type="number"
              step="0.01"
              value={form.rate}
              onChange={(e) => setForm({ ...form, rate: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-400">Unit</span>
            <select
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              className={inputCls}
            >
              {UNITS.map((u) => (
                <option key={u} value={u} className="capitalize">{u}</option>
              ))}
            </select>
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            className="w-full rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-medium text-black transition hover:bg-amber-300"
          >
            {editing ? "Save changes" : "Create"}
          </button>
        </form>
      </Modal>
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-white/15 bg-[#12151c] px-3 py-2 text-sm text-white outline-none transition focus:border-amber-400/60 focus:ring-1 focus:ring-amber-400/40";
