"use client";

import { useEffect, useState } from "react";
import Modal from "../Modal";
import SearchSelect from "../SearchSelect";

type Party = { id: string; name: string; phone: string | null };
type CatalogItem = {
  id: string;
  name: string;
  type: { id: string; name: string } | null;
  rate: number;
  unit: string;
};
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
};
type ItemKind = "service" | "product";
type LineItem = {
  serviceId?: string;
  productId?: string;
  kind?: ItemKind;
  name: string;
  rate: number;
  qty: number | null;
  unit: string;
};
type BillOptions = { bank?: boolean; upiQr?: boolean };
type BillData = {
  party?: { id: string; name: string; phone: string | null };
  billInfo?: BillInfo | null;
  items: LineItem[];
  total: number;
  options?: BillOptions;
};
type Bill = { id: string; kind?: string; invoiceNumber: string | null; data: BillData; createdAt: string | null; updatedAt: string };

function amountOf(it: LineItem) {
  return (it.rate || 0) * (it.qty ?? 1);
}

export default function BillsView({ kind }: { kind: "bill" | "quotation" }) {
  const isQuotation = kind === "quotation";
  const docLabel = isQuotation ? "quotation" : "bill";
  const docLabelPlural = isQuotation ? "Quotations" : "Bills";

  const [bills, setBills] = useState<Bill[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [services, setServices] = useState<CatalogItem[]>([]);
  const [products, setProducts] = useState<CatalogItem[]>([]);
  const [types, setTypes] = useState<{ id: string; name: string }[]>([]);
  const [billInfos, setBillInfos] = useState<BillInfo[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Bill | null>(null);
  const [partyId, setPartyId] = useState("");
  const [billInfoId, setBillInfoId] = useState("");
  const [filterTypeId, setFilterTypeId] = useState("");
  const [items, setItems] = useState<LineItem[]>([]);
  const [editingItem, setEditingItem] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState({ name: "", rate: "", qty: "", unit: "" });
  const [pickService, setPickService] = useState("");
  const [serviceQty, setServiceQty] = useState("1");
  const [pickProduct, setPickProduct] = useState("");
  const [productQty, setProductQty] = useState("1");
  const [customName, setCustomName] = useState("");
  const [customKind, setCustomKind] = useState<ItemKind>("service");
  const [customUnit, setCustomUnit] = useState("piece");
  const [customRate, setCustomRate] = useState("");
  const [customQty, setCustomQty] = useState("");
  const [showBank, setShowBank] = useState(true);
  const [showUpiQr, setShowUpiQr] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [nameQuery, setNameQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Preview state
  const [previewBill, setPreviewBill] = useState<Bill | null>(null);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<Bill | null>(null);
  const [deleteText, setDeleteText] = useState("");

  function refOf(b: Bill) {
    return isQuotation ? `Q-${b.id.slice(-6).toUpperCase()}` : b.invoiceNumber || "";
  }

  const filteredBills = bills.filter((b) => {
    const q = nameQuery.trim().toLowerCase();
    if (q) {
      const party = (b.data.party?.name || "").toLowerCase();
      const ref = refOf(b).toLowerCase();
      if (!party.includes(q) && !ref.includes(q)) return false;
    }
    if (fromDate || toDate) {
      if (!b.createdAt) return false;
      const d = new Date(b.createdAt).getTime();
      if (fromDate) {
        const from = new Date(fromDate + "T00:00:00").getTime();
        if (d < from) return false;
      }
      if (toDate) {
        const to = new Date(toDate + "T23:59:59").getTime();
        if (d > to) return false;
      }
    }
    return true;
  });

  const visibleProducts = filterTypeId
    ? products.filter((p) => p.type?.id === filterTypeId)
    : products;
  const visibleServices = filterTypeId
    ? services.filter((s) => s.type?.id === filterTypeId)
    : services;

  async function load() {
    const [br, pr, sr, dr, bir, tr] = await Promise.all([
      fetch(`/api/bills?kind=${kind}`),
      fetch("/api/parties"),
      fetch("/api/services"),
      fetch("/api/products"),
      fetch("/api/billinfo"),
      fetch("/api/types"),
    ]);
    const [bj, pj, sj, dj, bij, tj] = await Promise.all([
      br.json(), pr.json(), sr.json(), dr.json(), bir.json(), tr.json(),
    ]);
    setBills(bj.data ?? []);
    setParties(pj.data ?? []);
    setServices(sj.data ?? []);
    setProducts(dj.data ?? []);
    setBillInfos(bij.data ?? []);
    setTypes(tj.data ?? []);
  }
  useEffect(() => { load(); }, []);

  function resetItemForm() {
    setPickService(services[0]?.id ?? "");
    setServiceQty("1");
    setPickProduct(products[0]?.id ?? "");
    setProductQty("1");
    setCustomName(""); setCustomKind("service"); setCustomUnit("piece"); setCustomRate(""); setCustomQty("");
  }

  function startCreate() {
    setEditing(null);
    setPartyId(parties[0]?.id ?? "");
    setBillInfoId(billInfos[0]?.id ?? "");
    setItems([]);
    setEditingItem(null);
    setFilterTypeId("");
    resetItemForm();
    setShowBank(true);
    setShowUpiQr(true);
    setError(null);
    setOpen(true);
  }

  function startEdit(b: Bill) {
    setEditing(b);
    const p = parties.find((x) => x.id === b.data.party?.id);
    setPartyId(p?.id ?? parties[0]?.id ?? "");
    const bi = billInfos.find((x) => x.id === b.data.billInfo?.id);
    setBillInfoId(bi?.id ?? billInfos[0]?.id ?? "");
    setItems(b.data.items ?? []);
    setEditingItem(null);
    setFilterTypeId("");
    resetItemForm();
    setShowBank(b.data.options?.bank !== false);
    setShowUpiQr(b.data.options?.upiQr !== false);
    setError(null);
    setOpen(true);
  }

  function changeTypeFilter(id: string) {
    setFilterTypeId(id);
    const nextProducts = id ? products.filter((p) => p.type?.id === id) : products;
    const nextServices = id ? services.filter((s) => s.type?.id === id) : services;
    setPickProduct(nextProducts[0]?.id ?? "");
    setPickService(nextServices[0]?.id ?? "");
  }

  function addServiceItem() {
    const s = visibleServices.find((x) => x.id === pickService);
    if (!s) return;
    const q = Number(serviceQty) || 1;
    setItems([...items, { serviceId: s.id, kind: "service", name: s.name, rate: s.rate, qty: q, unit: s.unit || "piece" }]);
  }

  function addProductItem() {
    const p = visibleProducts.find((x) => x.id === pickProduct);
    if (!p) return;
    const q = Number(productQty) || 1;
    setItems([...items, { productId: p.id, kind: "product", name: p.name, rate: p.rate, qty: q, unit: p.unit || "piece" }]);
  }

  function removeItem(idx: number) {
    setItems(items.filter((_, i) => i !== idx));
    setEditingItem((cur) => (cur === null ? null : cur === idx ? null : cur > idx ? cur - 1 : cur));
  }

  function startItemEdit(idx: number) {
    const it = items[idx];
    setEditingItem(idx);
    setEditDraft({
      name: it.name,
      rate: String(it.rate),
      qty: it.qty === null || it.qty === undefined ? "" : String(it.qty),
      unit: it.unit || "piece",
    });
    setError(null);
  }

  function cancelItemEdit() {
    setEditingItem(null);
    setError(null);
  }

  function saveItemEdit() {
    if (editingItem === null) return;
    const name = editDraft.name.trim();
    const rate = Number(editDraft.rate);
    if (!name) { setError("Enter a name for the item."); return; }
    if (!Number.isFinite(rate) || rate < 0) { setError("Enter a valid rate for the item."); return; }
    const qtyRaw = editDraft.qty.trim();
    const qty = qtyRaw === "" ? null : Number(qtyRaw);
    if (qty !== null && (!Number.isFinite(qty) || qty < 0)) { setError("Enter a valid quantity."); return; }
    setItems(
      items.map((it, i) =>
        i === editingItem ? { ...it, name, rate, qty, unit: editDraft.unit.trim() || "piece" } : it
      )
    );
    setEditingItem(null);
    setError(null);
  }

  function onItemEditKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      saveItemEdit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelItemEdit();
    }
  }

  function addCustomItem() {
    const name = customName.trim();
    const rate = Number(customRate);
    if (!name) { setError("Enter a name for the one-off item."); return; }
    if (!Number.isFinite(rate) || rate < 0) { setError("Enter a valid amount for the one-off item."); return; }
    const qty = customQty.trim() === "" ? null : Number(customQty);
    if (qty !== null && (!Number.isFinite(qty) || qty < 0)) { setError("Enter a valid quantity."); return; }
    setItems([
      ...items,
      { kind: customKind, name, rate, qty, unit: customUnit.trim() || "piece" },
    ]);
    setCustomName(""); setCustomRate(""); setCustomQty("");
    setError(null);
  }

  const total = items.reduce((sum, it) => sum + amountOf(it), 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (items.length === 0) {
      setError("Add at least one item.");
      return;
    }
    const party = parties.find((p) => p.id === partyId);
    const payload = {
      kind,
      data: {
        party: party ? { id: party.id, name: party.name, phone: party.phone } : null,
        items,
        total,
        options: { bank: showBank, upiQr: showUpiQr },
      },
      billInfoId: billInfoId || null,
    };
    const url = editing ? `/api/bills/${editing.id}` : "/api/bills";
    const method = editing ? "PUT" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const json = await res.json();
    if (!res.ok) { setError(json.error || "Failed"); return; }
    setOpen(false); load();
  }

  function askDelete(b: Bill) {
    setDeleteTarget(b);
    setDeleteText("");
  }

  async function confirmDelete() {
    if (!deleteTarget || deleteText.trim().toLowerCase() !== "confirm") return;
    await fetch(`/api/bills/${deleteTarget.id}`, { method: "DELETE" });
    setDeleteTarget(null);
    setDeleteText("");
    load();
  }

  async function finalise(id: string) {
    const res = await fetch(`/api/bills/${id}/finalise`, { method: "POST" });
    const json = await res.json();
    if (!res.ok) { alert(json.error || "Finalise failed"); return; }
    if (previewBill && previewBill.id === id) setPreviewBill(json.data);
    load();
  }

  function pdfUrl(b: Bill, download = false) {
    return `/api/bills/${b.id}/pdf${download ? "?download=1" : ""}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">{docLabelPlural}</h1>
          <p className="mt-1 text-sm text-gray-400">
            {isQuotation
              ? "Create quotations with a party, products and services."
              : "Create bills with a party, products and services."}
          </p>
        </div>
        <button onClick={startCreate} className="whitespace-nowrap rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-medium text-black transition hover:bg-amber-300">
          + New {docLabel}
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          value={nameQuery}
          onChange={(e) => setNameQuery(e.target.value)}
          placeholder={`Search by party or ${isQuotation ? "quotation" : "invoice"} #...`}
          className="w-full rounded-lg border border-white/15 bg-[#12151c] px-3 py-2 text-sm text-white placeholder:text-gray-500 outline-none transition focus:border-amber-400/60 focus:ring-1 focus:ring-amber-400/40 sm:max-w-xs"
        />
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#12151c] px-3 py-2 text-sm text-white outline-none transition focus:border-amber-400/60 focus:ring-1 focus:ring-amber-400/40"
          />
          <span className="text-gray-500">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#12151c] px-3 py-2 text-sm text-white outline-none transition focus:border-amber-400/60 focus:ring-1 focus:ring-amber-400/40"
          />
          {(nameQuery || fromDate || toDate) && (
            <button
              onClick={() => { setNameQuery(""); setFromDate(""); setToDate(""); }}
              className="rounded-lg border border-white/10 px-3 py-2 text-sm text-gray-400 transition hover:bg-white/10 hover:text-white"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#12151c] shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-white/5 text-left text-xs font-medium uppercase tracking-wider text-gray-400">
            <tr>
              <th className="whitespace-nowrap px-6 py-3">{isQuotation ? "Quotation #" : "Invoice #"}</th>
              <th className="px-6 py-3">Party</th>
              <th className="px-6 py-3">Items</th>
              <th className="px-6 py-3">Total</th>
              <th className="px-6 py-3">Date</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filteredBills.length === 0 && (
              <tr><td colSpan={6} className="px-6 py-10 text-center text-gray-400">No {docLabelPlural.toLowerCase()} match.</td></tr>
            )}
            {filteredBills.map((b) => (
              <tr key={b.id} className="transition hover:bg-white/5">
                <td className="px-6 py-4 font-mono text-xs text-amber-300">
                  {isQuotation
                    ? refOf(b)
                    : b.invoiceNumber || <span className="rounded bg-white/10 px-2 py-0.5 text-gray-400">Draft</span>}
                </td>
                <td className="px-6 py-4 font-medium text-white">{b.data.party?.name || "—"}</td>
                <td className="px-6 py-4 text-gray-400">{b.data.items?.length ?? 0}</td>
                <td className="px-6 py-4 text-gray-400">{b.data.total}</td>
                <td className="px-6 py-4 text-gray-400">
                  {b.createdAt ? new Date(b.createdAt).toLocaleDateString("en-GB") : <span className="text-gray-500">Draft</span>}
                </td>
                <td className="px-6 py-4">
                  <div className="flex flex-wrap justify-end gap-2">
                    <button onClick={() => setPreviewBill(b)} className="text-sm text-gray-400 hover:text-white">Preview</button>
                    <button onClick={() => startEdit(b)} className="text-sm text-gray-400 hover:text-white">Edit</button>
                    {!isQuotation && !b.invoiceNumber && (
                      <button onClick={() => finalise(b.id)} className="rounded-md bg-amber-400 px-2.5 py-1 text-xs font-semibold text-black transition hover:bg-amber-300">
                        Finalise
                      </button>
                    )}
                    <button onClick={() => askDelete(b)} className="text-sm text-red-600 hover:text-red-700">Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => { setOpen(false); setEditingItem(null); }} title={editing ? `Edit ${docLabel}` : `New ${docLabel}`}>
        <form onSubmit={submit} className="space-y-4">
          <div className="block">
            <span className="mb-1 block text-xs font-medium text-gray-400">Party</span>
            <SearchSelect
              options={parties.map((p) => ({ value: p.id, label: p.name, sublabel: p.phone ?? undefined }))}
              value={partyId}
              onChange={setPartyId}
              placeholder="Search party..."
            />
          </div>

          {billInfos.length > 0 && (
            <div className="block">
              <span className="mb-1 block text-xs font-medium text-gray-400">Bill Info (company) — optional</span>
              <SearchSelect
                options={billInfos.map((bi) => ({ value: bi.id, label: bi.companyName || bi.name, sublabel: bi.address ?? undefined }))}
                value={billInfoId}
                onChange={setBillInfoId}
                placeholder="Search company..."
              />
            </div>
          )}

          <div className="rounded-lg border border-white/10 p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-gray-400">Filter by type</p>
            <SearchSelect
              className="w-full"
              options={[
                { value: "", label: "All types" },
                ...types.map((t) => ({ value: t.id, label: t.name })),
              ]}
              value={filterTypeId}
              onChange={changeTypeFilter}
              placeholder="All types"
            />
            {filterTypeId && (
              <p className="mt-2 text-[11px] text-gray-500">
                Showing {visibleProducts.length} product(s) and {visibleServices.length} service(s) for this type.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-white/10 p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-gray-400">Add product item</p>
            <div className="flex gap-2">
              <SearchSelect
                className="min-w-0 flex-1"
                options={visibleProducts.map((p) => ({
                  value: p.id,
                  label: p.name,
                  tag: p.type?.name ?? undefined,
                  sublabel: `${p.rate} / ${p.unit || "piece"}`,
                }))}
                value={pickProduct}
                onChange={setPickProduct}
                placeholder="Search product..."
                disabled={visibleProducts.length === 0}
              />
              <input
                type="number"
                min="1"
                value={productQty}
                onChange={(e) => setProductQty(e.target.value)}
                className="w-16 shrink-0 rounded-lg border border-white/15 bg-[#12151c] px-2 py-2 text-sm text-white outline-none transition focus:border-amber-400/60 focus:ring-1 focus:ring-amber-400/40"
              />
              <button
                type="button"
                onClick={addProductItem}
                disabled={visibleProducts.length === 0}
                className="shrink-0 rounded-lg bg-white px-3 text-sm font-medium text-black transition hover:bg-amber-400 disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-white/10 p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-gray-400">Add service item</p>
            <div className="flex gap-2">
              <SearchSelect
                className="min-w-0 flex-1"
                options={visibleServices.map((s) => ({
                  value: s.id,
                  label: s.name,
                  tag: s.type?.name ?? undefined,
                  sublabel: `${s.rate} / ${s.unit || "piece"}`,
                }))}
                value={pickService}
                onChange={setPickService}
                placeholder="Search service..."
                disabled={visibleServices.length === 0}
              />
              <input
                type="number"
                min="1"
                value={serviceQty}
                onChange={(e) => setServiceQty(e.target.value)}
                className="w-16 shrink-0 rounded-lg border border-white/15 bg-[#12151c] px-2 py-2 text-sm text-white outline-none transition focus:border-amber-400/60 focus:ring-1 focus:ring-amber-400/40"
              />
              <button
                type="button"
                onClick={addServiceItem}
                disabled={visibleServices.length === 0}
                className="shrink-0 rounded-lg bg-white px-3 text-sm font-medium text-black transition hover:bg-amber-400 disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-white/10 p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-gray-400">One-off item</p>
            <div className="space-y-2">
              <div className="grid grid-cols-[1fr_7rem] gap-2">
                <input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Name"
                  className={`${inputCls} min-w-0`}
                />
                <select
                  value={customKind}
                  onChange={(e) => setCustomKind(e.target.value as ItemKind)}
                  className={`${inputCls} min-w-0`}
                >
                  <option value="service">Service</option>
                  <option value="product">Product</option>
                </select>
              </div>
              <div className="grid grid-cols-[1fr_1fr_4.5rem_auto] gap-2">
                <input
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value)}
                  placeholder="Unit"
                  className={`${inputCls} min-w-0`}
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={customRate}
                  onChange={(e) => setCustomRate(e.target.value)}
                  placeholder="Amount"
                  className={`${inputCls} min-w-0`}
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={customQty}
                  onChange={(e) => setCustomQty(e.target.value)}
                  placeholder="Qty"
                  className={`${inputCls} min-w-0`}
                />
                <button
                  type="button"
                  onClick={addCustomItem}
                  className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-black transition hover:bg-amber-400"
                >
                  Add
                </button>
              </div>
              <p className="text-[11px] text-gray-500">Leave qty empty to show “—”. This item stays on this {docLabel} only.</p>
            </div>
          </div>

          {!isQuotation && (
            <div className="rounded-lg border border-white/10 p-3">
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-gray-400">Show on PDF</p>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-300">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={showBank} onChange={(e) => setShowBank(e.target.checked)} className="accent-amber-400" />
                  Bank details
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={showUpiQr} onChange={(e) => setShowUpiQr(e.target.checked)} className="accent-amber-400" />
                  UPI QR
                </label>
              </div>
            </div>
          )}

          {items.length > 0 && (
            <div className="table-scroll overflow-x-auto rounded-lg border border-white/10">
              <table className="w-full min-w-[36rem] text-sm">
                <thead className="bg-white/5 text-xs uppercase text-gray-400">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-2 text-left">Item</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right">Rate</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right">Qty</th>
                    <th className="whitespace-nowrap px-3 py-2 text-left">Unit</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right">Amount</th>
                    <th className="sticky right-0 z-10 whitespace-nowrap bg-[#1e2127] px-3 py-2 shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.9)]"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {items.map((it, idx) => (
                    <tr key={idx}>
                      {editingItem === idx ? (
                        <>
                          <td className="px-2 py-2">
                            <input
                              value={editDraft.name}
                              onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                              onKeyDown={onItemEditKeyDown}
                              className={`${cellInputCls} min-w-[7rem]`}
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={editDraft.rate}
                              onChange={(e) => setEditDraft({ ...editDraft, rate: e.target.value })}
                              onKeyDown={onItemEditKeyDown}
                              className={`${cellInputCls} min-w-[4rem] text-right`}
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={editDraft.qty}
                              onChange={(e) => setEditDraft({ ...editDraft, qty: e.target.value })}
                              onKeyDown={onItemEditKeyDown}
                              placeholder="—"
                              className={`${cellInputCls} min-w-[3.5rem] text-right`}
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              value={editDraft.unit}
                              onChange={(e) => setEditDraft({ ...editDraft, unit: e.target.value })}
                              onKeyDown={onItemEditKeyDown}
                              className={`${cellInputCls} min-w-[4.5rem]`}
                            />
                          </td>
                          <td className="px-3 py-2 text-right">
                            {(Number(editDraft.rate) || 0) *
                              (editDraft.qty.trim() === "" ? 1 : Number(editDraft.qty) || 0)}
                          </td>
                          <td className="sticky right-0 bg-[#12151c] px-2 py-2 shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.9)]">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={saveItemEdit}
                                className="rounded bg-amber-400 px-2 py-1 text-xs font-semibold text-black transition hover:bg-amber-300"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={cancelItemEdit}
                                className="rounded border border-white/10 px-2 py-1 text-xs text-gray-300 transition hover:bg-white/10"
                              >
                                Cancel
                              </button>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-3 py-2">
                            <span>{it.name}</span>
                            <span className="ml-2 rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-gray-400">
                              {it.kind === "product" ? "Product" : "Service"}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right">{it.rate}</td>
                          <td className="px-3 py-2 text-right">{it.qty ?? "—"}</td>
                          <td className="px-3 py-2 capitalize text-gray-400">{it.unit || "piece"}</td>
                          <td className="px-3 py-2 text-right">{amountOf(it)}</td>
                          <td className="sticky right-0 bg-[#12151c] px-3 py-2 text-right shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.9)]">
                            <div className="flex justify-end gap-3">
                              <button
                                type="button"
                                onClick={() => startItemEdit(idx)}
                                className="text-sm text-gray-400 transition hover:text-white"
                              >
                                Edit
                              </button>
                              <button type="button" onClick={() => removeItem(idx)} className="text-red-600">
                                ✕
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                  <tr className="font-medium">
                    <td className="px-3 py-2" colSpan={4}>Total</td>
                    <td className="px-3 py-2 text-right">{total}</td>
                    <td className="sticky right-0 bg-[#12151c] shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.9)]" />
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" className="w-full rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-medium text-black transition hover:bg-amber-300">
            {editing ? "Save changes" : `Create ${docLabel}`}
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => { setDeleteTarget(null); setDeleteText(""); }}
        title={`Delete ${docLabel}`}
      >
        <p className="text-sm text-gray-300">
          This permanently deletes the {docLabel} for{" "}
          <span className="font-medium text-white">{deleteTarget?.data.party?.name || "—"}</span>. Type{" "}
          <span className="font-mono font-semibold text-white">confirm</span> to continue.
        </p>
        <input
          value={deleteText}
          onChange={(e) => setDeleteText(e.target.value)}
          placeholder="confirm"
          className={`${inputCls} mt-3`}
          autoFocus
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => { setDeleteTarget(null); setDeleteText(""); }}
            className="rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-gray-400 transition hover:bg-white/10 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmDelete}
            disabled={deleteText.trim().toLowerCase() !== "confirm"}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Delete
          </button>
        </div>
      </Modal>

      {/* Preview modal */}
      {previewBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#12151c] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
              <div>
                <p className="text-sm font-semibold text-white">
                  {isQuotation ? refOf(previewBill) : previewBill.invoiceNumber || "Draft invoice"}
                </p>
                <p className="text-xs text-gray-400">
                  {previewBill.data.party?.name || "—"} · {previewBill.createdAt ? new Date(previewBill.createdAt).toLocaleDateString("en-GB") : "Draft"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!isQuotation && !previewBill.invoiceNumber && (
                  <button
                    onClick={() => finalise(previewBill.id)}
                    className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-black transition hover:bg-amber-300"
                  >
                    Finalise
                  </button>
                )}
                <a
                  href={pdfUrl(previewBill, true)}
                  download
                  className="rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-gray-300 transition hover:bg-white/10 hover:text-white"
                >
                  Download PDF
                </a>
                <button
                  onClick={() => setPreviewBill(null)}
                  className="rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-gray-400 transition hover:bg-white/10 hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>
            <iframe
              src={pdfUrl(previewBill)}
              title={`${isQuotation ? "Quotation" : "Bill"} preview`}
              className="flex-1 w-full bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-white/15 bg-[#12151c] px-3 py-2 text-sm text-white outline-none transition focus:border-amber-400/60 focus:ring-1 focus:ring-amber-400/40";

const cellInputCls =
  "w-full rounded-md border border-white/15 bg-[#0a0c10] px-2 py-1 text-sm text-white placeholder:text-gray-500 outline-none transition focus:border-amber-400/60 focus:ring-1 focus:ring-amber-400/40";
