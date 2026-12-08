"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { VEHICLE_CATEGORIES } from "@/lib/vehicleCategories";
import { BOOKING_STATUSES } from "@/server/domain/status";
import { adminButton, adminField } from "./ui";

const KEYS = ["q", "status", "type", "category", "assignment", "dates", "from", "to"] as const;
type Key = (typeof KEYS)[number];

// Filter bar for the bookings table. The filters live in the URL, so the server page re-queries PostgreSQL
// on every change; any change drops "page" so results start from page 1.
export default function BookingFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const get = (key: Key) => params.get(key) ?? "";
  const [search, setSearch] = useState(get("q"));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Keep the search box in step with the URL (back/forward navigation, Clear filters)
  useEffect(() => setSearch(params.get("q") ?? ""), [params]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const apply = (changes: Partial<Record<Key, string>>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete("page");
    const query = next.toString();
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname));
  };

  const onSearch = (value: string) => {
    setSearch(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => apply({ q: value.trim() }), 300);
  };

  const dates = get("dates");
  const active = KEYS.filter((key) => get(key) !== "").length;
  const statusLabel = (value: string) => value.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  const chips: { key: Key; label: string }[] = [
    ...(get("q") ? [{ key: "q" as const, label: `Search: ${get("q")}` }] : []),
    ...(get("status") ? [{ key: "status" as const, label: statusLabel(get("status")) }] : []),
    ...(get("type") ? [{ key: "type" as const, label: get("type") === "TOUR_PACKAGE" ? "Tour package" : "Vehicle / ride" }] : []),
    ...(get("category") ? [{ key: "category" as const, label: VEHICLE_CATEGORIES[get("category") as keyof typeof VEHICLE_CATEGORIES] ?? get("category") }] : []),
    ...(get("assignment") ? [{ key: "assignment" as const, label: get("assignment") === "unassigned" ? "Unassigned" : "Assigned" }] : []),
    ...(get("dates") ? [{ key: "dates" as const, label: get("dates") === "range" ? `Travel: ${get("from") || "any"} – ${get("to") || "any"}` : `Travel: ${statusLabel(get("dates"))}` }] : []),
  ];
  const select = (key: Key, label: string, options: [string, string][]) => (
    <>
      <label className="sr-only" htmlFor={`f-${key}`}>{label}</label>
      <select id={`f-${key}`} value={get(key)} onChange={(event) => apply(key === "dates" ? { dates: event.target.value, from: "", to: "" } : { [key]: event.target.value })} className={adminField}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </>
  );

  return (
    <div className="grid gap-3 p-4 sm:p-5" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-cream">
          <SlidersHorizontal aria-hidden="true" size={16} className="text-muted" />
          Filter bookings
        </h2>
        <div className="flex items-center gap-3">
          {pending && <span role="status" className="text-xs text-muted">Updating…</span>}
          <button type="button" disabled={active === 0} onClick={() => { clearTimeout(timer.current); setSearch(""); startTransition(() => router.replace(pathname)); }} className={adminButton("plain")}>
            Clear filters{active > 0 ? ` (${active})` : ""}
          </button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search aria-hidden="true" size={16} className="pointer-events-none absolute inset-s-3 top-1/2 -translate-y-1/2 text-muted" />
          <label className="sr-only" htmlFor="f-q">Search bookings</label>
          <input id="f-q" type="search" value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search reference, customer, email, phone or destination" maxLength={100} className={`${adminField} ps-9`} />
        </div>
        <div>
          {select("status", "Status", [["", "All statuses"], ...BOOKING_STATUSES.map((status): [string, string] => [status, status.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase())])])}
        </div>
        <div>{select("type", "Booking type", [["", "All booking types"], ["TOUR_PACKAGE", "Tour package"], ["VEHICLE_RIDE", "Vehicle / ride"]])}</div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>{select("category", "Vehicle category", [["", "All categories"], ...(Object.entries(VEHICLE_CATEGORIES) as [string, string][])])}</div>
        <div>{select("assignment", "Vehicle assignment", [["", "All assignments"], ["assigned", "Assigned"], ["unassigned", "Not assigned"]])}</div>
        <div>
          {select("dates", "Travel date", [["", "All dates"], ["today", "Today"], ["upcoming", "Upcoming"], ["past", "Past"], ["range", "Custom date range"]])}
        </div>
      </div>
      {dates === "range" && (
        <div className="grid gap-3 sm:grid-cols-2 md:max-w-[460px]">
          <div>
            <label className="mb-1 block text-[11px] tracking-[1.2px] text-muted uppercase" htmlFor="f-from">Travel from</label>
            <input id="f-from" type="date" value={get("from")} max={get("to") || undefined} onChange={(event) => apply({ from: event.target.value })} className={adminField} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] tracking-[1.2px] text-muted uppercase" htmlFor="f-to">Travel to</label>
            <input id="f-to" type="date" value={get("to")} min={get("from") || undefined} onChange={(event) => apply({ to: event.target.value })} className={adminField} />
          </div>
        </div>
      )}
      {chips.length > 0 && <div className="flex flex-wrap items-center gap-2 border-t border-black/8 pt-3" aria-label="Active filters">
        <span className="mr-1 text-[11px] font-medium text-muted">Active filters</span>
        {chips.map((chip) => <button key={chip.key} type="button" onClick={() => apply(chip.key === "dates" ? { dates: "", from: "", to: "" } : { [chip.key]: "" })} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#386d9e]/20 bg-[#386d9e]/5 py-1 pl-2.5 pr-2 text-[11px] font-medium text-[#2e5d89] transition hover:border-[#386d9e]/40 hover:bg-[#386d9e]/10">
          <span className="truncate">{chip.label}</span><X aria-hidden="true" size={12} className="shrink-0" /><span className="sr-only">Remove filter {chip.label}</span>
        </button>)}
      </div>}
    </div>
  );
}
