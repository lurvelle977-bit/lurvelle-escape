"use client";

import { Check, Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

// Shared look for text inputs in the booking steps: a roomy rounded box that turns gold on focus and red when invalid
export const inputClasses =
  "w-full rounded-[12px] border border-cream/14 bg-ink/50 px-4 py-3.5 text-[15px] text-cream outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint focus:border-gold focus:ring-3 focus:ring-gold/15 aria-invalid:border-[#e8907f] aria-invalid:ring-3 aria-invalid:ring-[#e8907f]/15";

// Attributes that tie an input to its error message
export const fieldProps = (id: string, error?: string[]) => ({
  id,
  "aria-invalid": error?.[0] ? (true as const) : undefined,
  "aria-describedby": error?.[0] ? `${id}-error` : undefined,
});

// A field with a visible label above it (never a placeholder standing in for one), an optional hint and its error
export function Field({ id, label, optional, hint, error, children }: { id: string; label: string; optional?: boolean; hint?: string; error?: string[]; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 flex items-baseline justify-between gap-3 text-[11px] font-semibold tracking-[1.6px] text-sand uppercase">
        {label}
        {optional && <span className="text-[11px] font-normal tracking-normal text-faint normal-case">Optional</span>}
      </label>
      {children}
      {hint && !error?.[0] && <p className="mt-1.5 text-[12px] leading-[1.5] text-muted">{hint}</p>}
      {error?.[0] && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-[12px] text-[#e8907f]">
          {error[0]}
        </p>
      )}
    </div>
  );
}

// Passenger count: − 2 + with a real input in the middle, so it can also be typed
export function Stepper({ id, value, min = 1, max = 60, error, onChange }: { id: string; value: number; min?: number; max?: number; error?: string[]; onChange: (value: number) => void }) {
  const clamp = (next: number) => Math.min(max, Math.max(min, next));
  const button =
    "flex size-[52px] shrink-0 cursor-pointer items-center justify-center text-sand outline-none transition-[color,transform,opacity] duration-150 hover:text-gold focus-visible:text-gold active:scale-90 disabled:cursor-default disabled:opacity-30 disabled:hover:text-sand";
  return (
    <div
      className={cn(
        "flex items-stretch overflow-hidden rounded-[12px] border bg-ink/50 transition-[border-color,box-shadow] duration-150 focus-within:border-gold focus-within:ring-3 focus-within:ring-gold/15",
        error?.[0] ? "border-[#e8907f]" : "border-cream/14",
      )}
    >
      <button type="button" aria-label="Fewer passengers" disabled={value <= min} onClick={() => onChange(clamp(value - 1))} className={button}>
        <Minus size={18} aria-hidden="true" />
      </button>
      <input
        {...fieldProps(id, error)}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value || ""}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, "").slice(0, 2);
          onChange(digits ? Number(digits) : 0);
        }}
        className="min-w-0 flex-1 bg-transparent text-center font-serif text-[22px] text-cream tabular-nums outline-none"
      />
      <button type="button" aria-label="More passengers" disabled={value >= max} onClick={() => onChange(clamp(value + 1))} className={button}>
        <Plus size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

// A large selectable card with an icon, used for the service and vehicle choices
export function ChoiceCard({ active, onClick, icon, title, children }: { active: boolean; onClick: () => void; icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "relative flex w-full cursor-pointer flex-col gap-3 rounded-[14px] border p-5 text-left outline-none transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-2 focus-visible:ring-cream/60 active:scale-[0.985]",
        active ? "border-gold bg-gold/10" : "border-cream/12 bg-cream/3 hover:border-gold/50 hover:bg-cream/5",
      )}
    >
      <span className={cn("flex size-10 items-center justify-center rounded-full border transition-colors duration-150", active ? "border-gold bg-gold text-dark" : "border-cream/15 text-gold")}>{icon}</span>
      <span>
        <span className="block font-serif text-[20px] leading-tight text-cream">{title}</span>
        {children && <span className="mt-1 block text-[13px] leading-[1.55] text-muted">{children}</span>}
      </span>
      {active && <Check size={18} aria-hidden="true" className="absolute top-4 right-4 text-gold" />}
    </button>
  );
}
