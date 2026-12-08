"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";

type Country = { name: string; iso: string; dial: string };
// Common international calling regions, including the full European and major travel markets.
const countries: Country[] = [
  ["Portugal","PT","351"],["United States","US","1"],["Canada","CA","1"],["United Kingdom","GB","44"],["Ireland","IE","353"],["France","FR","33"],["Spain","ES","34"],["Germany","DE","49"],["Italy","IT","39"],["Netherlands","NL","31"],["Belgium","BE","32"],["Switzerland","CH","41"],["Austria","AT","43"],["Denmark","DK","45"],["Sweden","SE","46"],["Norway","NO","47"],["Finland","FI","358"],["Iceland","IS","354"],["Poland","PL","48"],["Czechia","CZ","420"],["Greece","GR","30"],["Turkey","TR","90"],["Ukraine","UA","380"],["Romania","RO","40"],["Hungary","HU","36"],["Croatia","HR","385"],["Brazil","BR","55"],["Mexico","MX","52"],["Argentina","AR","54"],["Chile","CL","56"],["Colombia","CO","57"],["Australia","AU","61"],["New Zealand","NZ","64"],["China","CN","86"],["Japan","JP","81"],["South Korea","KR","82"],["India","IN","91"],["Pakistan","PK","92"],["United Arab Emirates","AE","971"],["Saudi Arabia","SA","966"],["South Africa","ZA","27"],["Egypt","EG","20"],["Morocco","MA","212"],["Thailand","TH","66"],["Singapore","SG","65"],["Malaysia","MY","60"],["Indonesia","ID","62"],["Philippines","PH","63"],["Vietnam","VN","84"],
].map(([name, iso, dial]) => ({ name, iso, dial }));

const flag = (iso: string) => String.fromCodePoint(...iso.toUpperCase().split("").map((c) => 127397 + c.charCodeAt(0)));

export function formatPhone(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 15);
  return digits.replace(/(\d{3})(?=\d)/g, "$1 ").trim();
}

type Props = { id: string; name: string; value?: string; defaultValue?: string; required?: boolean; autoComplete?: string; placeholder?: string; className?: string; inputClassName?: string; onChange?: (value: string) => void };

export default function PhoneInput({ id, name, value, defaultValue = "", required, autoComplete = "tel", placeholder = "Phone number", className, inputClassName, onChange }: Props) {
  const initialDigits = defaultValue.replace(/\D/g, "");
  const initialCountry = countries.find((country) => initialDigits.startsWith(country.dial)) ?? countries[0];
  const [country, setCountry] = useState(initialCountry);
  const [local, setLocal] = useState(initialDigits.startsWith(initialCountry.dial) ? initialDigits.slice(initialCountry.dial.length) : initialDigits);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const choices = useMemo(() => countries.filter((item) => `${item.name} +${item.dial}`.toLowerCase().includes(query.toLowerCase())), [query]);
  const number = value ?? (local ? `+${country.dial}${local.replace(/\D/g, "")}` : "");
  const setNumber = (next: string) => {
    const digits = next.replace(/\D/g, "").slice(0, 15);
    setLocal(digits.startsWith(country.dial) ? digits.slice(country.dial.length) : digits);
    onChange?.(digits ? `+${country.dial}${digits.startsWith(country.dial) ? digits.slice(country.dial.length) : digits}` : "");
  };
  const localValue = value === undefined ? local : (value.replace(/^\+/, "").startsWith(country.dial) ? value.replace(/^\+/, "").slice(country.dial.length) : value.replace(/\D/g, ""));
  const valid = /^\+[1-9]\d{7,14}$/.test(number);

  return <div className={cn("relative flex min-h-[50px] w-full items-center border-b border-cream/20 focus-within:border-gold md:min-h-[54px] md:rounded-[4px] md:border md:border-cream/14 md:bg-ink/50 md:focus-within:ring-3 md:focus-within:ring-gold/15", className)}>
    <div className="relative h-[28px] shrink-0 border-r border-cream/15">
      <button type="button" aria-label={`Country code, ${country.name} +${country.dial}`} aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-full min-w-[104px] items-center justify-center gap-2 px-3 text-[14px] text-cream transition-colors hover:text-gold">
        <span aria-hidden="true" className="text-base leading-none">{flag(country.iso)}</span><span className="text-sand">+{country.dial}</span><span aria-hidden="true" className="ml-0.5 text-[10px] text-muted">▾</span>
      </button>
      {open && <div className="absolute top-full left-0 z-50 mt-2 w-[min(19rem,calc(100vw-2.5rem))] overflow-hidden rounded-md border border-cream/12 bg-charcoal shadow-[0_16px_44px_rgba(0,0,0,.5)]">
        <div className="border-b border-cream/10 p-2.5"><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search country or code" aria-label="Search country" className="w-full rounded border border-cream/10 bg-ink px-3 py-2.5 text-sm text-cream outline-none placeholder:text-muted focus:border-gold/60" /></div>
        <ul role="listbox" className="max-h-60 overflow-auto p-1.5">{choices.map((item) => <li key={item.iso}><button type="button" role="option" aria-selected={item.iso === country.iso} onClick={() => { setCountry(item); setOpen(false); setQuery(""); onChange?.(local ? `+${item.dial}${local.replace(/\D/g, "")}` : ""); }} className={cn("flex w-full items-center gap-3 rounded px-2.5 py-2.5 text-left text-sm transition-colors hover:bg-gold/10", item.iso === country.iso ? "bg-gold/10 text-cream" : "text-sand")}><span className="w-6 text-center text-base">{flag(item.iso)}</span><span className="flex-1">{item.name}</span><span className="tabular-nums text-muted">+{item.dial}</span></button></li>)}{choices.length === 0 && <li className="px-3 py-3 text-sm text-muted">No matching countries</li>}</ul>
      </div>}
    </div>
    <input id={id} type="tel" inputMode="tel" autoComplete={autoComplete} required={required} placeholder={placeholder} value={formatPhone(localValue)} onChange={(event) => setNumber(event.target.value)} onBlur={(event) => { setOpen(false); event.currentTarget.setCustomValidity(number && !valid ? "Enter a valid international phone number." : ""); }} onInput={(event) => event.currentTarget.setCustomValidity("")} className={cn("min-w-0 flex-1 border-0 bg-transparent px-3 py-[13px] font-sans text-[15px] text-cream outline-none placeholder:text-muted md:px-4 md:py-4 md:text-[14.5px]", inputClassName)} aria-describedby={`${id}-hint`} />
    <input type="hidden" name={name} value={number} />
    <span id={`${id}-hint`} className="sr-only">Enter a valid phone number including the country code.</span>
  </div>;
}
