"use client";

import { useEffect, useState } from "react";
import Modal from "../../../components/Modal";

type BillInfo = {
  id: string;
  name: string;
  companyName: string | null;
  phone: string[];
  address: string | null;
  whatsapp: string | null;
  upiId: string | null;
  accountHolder: string | null;
  bankAccount: string | null;
  ifsc: string | null;
  signature: string | null;
};

const emptyForm = {
  name: "",
  companyName: "",
  phone: "",
  address: "",
  whatsapp: "",
  upiId: "",
  accountHolder: "",
  bankAccount: "",
  ifsc: "",
  signature: "",
};

export default function BillInfoPage() {
  const [items, setItems] = useState<BillInfo[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BillInfo | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/billinfo");
    const json = await res.json();
    setItems(json.data ?? []);
  }
  useEffect(() => { load(); }, []);

  function startCreate() {
    setEditing(null); setForm(emptyForm); setError(null); setOpen(true);
  }
  function startEdit(b: BillInfo) {
    setEditing(b);
    setForm({
      name: b.name,
      companyName: b.companyName ?? "",
      phone: (b.phone || []).join(", "),
      address: b.address ?? "",
      whatsapp: b.whatsapp ?? "",
      upiId: b.upiId ?? "",
      accountHolder: b.accountHolder ?? "",
      bankAccount: b.bankAccount ?? "",
      ifsc: b.ifsc ?? "",
      signature: b.signature ?? "",
    });
    setError(null); setOpen(true);
  }

  async function onSignatureFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("Signature must be an image."); return; }
    if (file.size > 5 * 1024 * 1024) { setError("Signature image must be under 5 MB."); return; }
    try {
      const dataUrl = await resizeImage(file, 600);
      setForm((f) => ({ ...f, signature: dataUrl }));
      setError(null);
    } catch {
      setError("Could not read that image.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      name: form.name,
      companyName: form.companyName || null,
      phone: form.phone.split(",").map((s) => s.trim()).filter(Boolean),
      address: form.address || null,
      whatsapp: form.whatsapp || null,
      upiId: form.upiId || null,
      accountHolder: form.accountHolder || null,
      bankAccount: form.bankAccount || null,
      ifsc: form.ifsc || null,
      signature: form.signature || null,
    };
    const url = editing ? `/api/billinfo/${editing.id}` : "/api/billinfo";
    const method = editing ? "PUT" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const json = await res.json();
    if (!res.ok) { setError(json.error || "Failed"); return; }
    setOpen(false); load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this bill info?")) return;
    await fetch(`/api/billinfo/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Bill Info</h1>
          <p className="mt-1 text-sm text-gray-400">Company / issuer details for bills.</p>
        </div>
        <button onClick={startCreate} className="rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-medium text-black transition hover:bg-amber-300">
          + New bill info
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#12151c] shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-white/5 text-left text-xs font-medium uppercase tracking-wider text-gray-400">
            <tr>
              <th className="px-6 py-3">Name</th>
              <th className="px-6 py-3">Company</th>
              <th className="px-6 py-3">Phone</th>
              <th className="px-6 py-3">WhatsApp</th>
              <th className="px-6 py-3">UPI</th>
              <th className="px-6 py-3">Bank</th>
              <th className="px-6 py-3">Address</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.length === 0 && (
              <tr><td colSpan={8} className="px-6 py-10 text-center text-gray-400">No bill info yet.</td></tr>
            )}
            {items.map((b) => (
              <tr key={b.id} className="transition hover:bg-white/5">
                <td className="px-6 py-4 font-medium text-white">{b.name}</td>
                <td className="px-6 py-4 text-gray-400">{b.companyName || "—"}</td>
                <td className="px-6 py-4 text-gray-400">{(b.phone || []).join(", ") || "—"}</td>
                <td className="px-6 py-4 text-gray-400">{b.whatsapp || "—"}</td>
                <td className="px-6 py-4 text-gray-400">{b.upiId || "—"}</td>
                <td className="px-6 py-4 text-gray-400">
                  {b.bankAccount || b.ifsc ? (
                    <span>
                      {b.bankAccount || "—"}
                      {b.ifsc ? <span className="block text-xs text-gray-500">IFSC {b.ifsc}</span> : null}
                    </span>
                  ) : "—"}
                </td>
                <td className="px-6 py-4 text-gray-400">{b.address || "—"}</td>
                <td className="px-6 py-4 text-right">
                  <button onClick={() => startEdit(b)} className="mr-3 text-sm text-gray-400 hover:text-white">Edit</button>
                  <button onClick={() => remove(b.id)} className="text-sm text-red-600 hover:text-red-700">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit bill info" : "New bill info"}>
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-400">Name</span>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-400">Company name</span>
            <input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className={inputCls} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-400">Phone (comma separated)</span>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-400">WhatsApp number</span>
            <input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className={inputCls} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-400">Address</span>
            <textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} rows={3} />
          </label>

          <div className="border-t border-white/10 pt-4">
            <p className="mb-3 text-xs font-medium uppercase tracking-wider text-gray-400">Payment</p>
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-gray-400">UPI ID (for payment QR)</span>
                <input value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} placeholder="name@bank" className={inputCls} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-gray-400">Account holder name</span>
                <input value={form.accountHolder} onChange={(e) => setForm({ ...form, accountHolder: e.target.value })} className={inputCls} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-gray-400">Bank account number</span>
                <input value={form.bankAccount} onChange={(e) => setForm({ ...form, bankAccount: e.target.value })} className={inputCls} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-gray-400">IFSC code</span>
                <input value={form.ifsc} onChange={(e) => setForm({ ...form, ifsc: e.target.value })} className={inputCls} />
              </label>
            </div>
          </div>

          <div className="border-t border-white/10 pt-4">
            <p className="mb-3 text-xs font-medium uppercase tracking-wider text-gray-400">Authorized signature</p>
            {form.signature ? (
              <div className="mb-3 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={form.signature} alt="Signature" className="h-16 rounded bg-white object-contain p-1" />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, signature: "" })}
                  className="text-sm text-red-600 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            ) : (
              <p className="mb-3 text-xs text-gray-500">No signature uploaded.</p>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={onSignatureFile}
              className="block w-full text-xs text-gray-400 file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:text-white hover:file:bg-white/20"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" className="w-full rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-medium text-black transition hover:bg-amber-300">
            {editing ? "Save changes" : "Create"}
          </button>
        </form>
      </Modal>
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-white/15 bg-[#12151c] px-3 py-2 text-sm outline-none transition focus:border-gray-900 focus:ring-1 focus:ring-gray-900";

async function resizeImage(file: File, maxWidth: number): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  return canvas.toDataURL("image/png");
}
