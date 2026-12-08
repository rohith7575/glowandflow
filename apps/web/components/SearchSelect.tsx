"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type Option = {
  value: string;
  label: string;
  sublabel?: string;
  tag?: string;
};

export default function SearchSelect({
  options,
  value,
  onChange,
  placeholder = "Search...",
  className = "",
  onCreate,
  disabled = false,
}: {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  /** Optional handler to create a new option from the typed query. */
  onCreate?: (query: string) => Promise<Option | null>;
  /** Disable the control entirely. */
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [typed, setTyped] = useState(false);
  const [creating, setCreating] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    function onDocDown(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
        setTyped(false);
      }
    }
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.tag?.toLowerCase().includes(q) ?? false) ||
        (o.sublabel?.toLowerCase().includes(q) ?? false)
    );
  }, [options, query]);

  const trimmed = query.trim();
  const canCreate =
    Boolean(onCreate) &&
    trimmed.length > 0 &&
    !options.some((o) => o.label.trim().toLowerCase() === trimmed.toLowerCase());

  function choose(o: Option) {
    onChange(o.value);
    setOpen(false);
    setQuery("");
    setTyped(false);
    inputRef.current?.blur();
  }

  async function create() {
    if (!onCreate || creating || !trimmed) return;
    setCreating(true);
    try {
      const opt = await onCreate(trimmed);
      if (opt) choose(opt);
    } finally {
      setCreating(false);
    }
  }

  // Show the typed query (even when empty) once the user starts editing, otherwise the selected label.
  const display = open && typed ? query : selected?.label ?? "";

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <input
        ref={inputRef}
        value={display}
        disabled={disabled}
        placeholder={selected ? selected.label : placeholder}
        onChange={(e) => {
          setQuery(e.target.value);
          setTyped(true);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            setQuery("");
            setTyped(false);
            return;
          }
          if (e.key === "Enter" && open) {
            e.preventDefault();
            if (canCreate) create();
            else if (filtered.length > 0) choose(filtered[0]);
          }
        }}
        onFocus={() => {
          if (disabled) return;
          setOpen(true);
          setQuery("");
          setTyped(false);
          // Select the current value so typing replaces it
          requestAnimationFrame(() => inputRef.current?.select());
        }}
        className="w-full rounded-lg border border-white/15 bg-[#12151c] px-3 py-2 text-sm text-white placeholder:text-gray-500 outline-none transition focus:border-amber-400/60 focus:ring-1 focus:ring-amber-400/40 disabled:cursor-not-allowed disabled:opacity-50"
      />
      {open && !disabled && (
        <div className="absolute z-30 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-white/10 bg-[#12151c] p-1 shadow-xl">
          {filtered.length === 0 && !canCreate && (
            <p className="px-3 py-2 text-sm text-gray-500">No results</p>
          )}
          {filtered.map((o) => (
            <button
              type="button"
              key={o.value}
              onClick={() => choose(o)}
              className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition hover:bg-white/10 ${
                o.value === value ? "bg-white/5 text-amber-300" : "text-gray-200"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{o.label}</span>
                {o.tag && (
                  <span className="shrink-0 rounded bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-300">
                    {o.tag}
                  </span>
                )}
              </span>
              {o.sublabel && <span className="shrink-0 text-xs text-gray-500">{o.sublabel}</span>}
            </button>
          ))}
          {canCreate && (
            <button
              type="button"
              onClick={create}
              disabled={creating}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-amber-300 transition hover:bg-white/10 disabled:opacity-50"
            >
              <span className="font-medium">{creating ? "Creating..." : `+ Create "${trimmed}"`}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
