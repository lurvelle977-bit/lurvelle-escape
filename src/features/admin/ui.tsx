import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export const adminField =
  "w-full rounded-lg border border-black/15 bg-white px-3 py-2.5 font-sans text-[14px] text-[#141517] outline-none transition-[border-color] focus:border-[#386d9e] scheme-light";

export const adminButton = (variant: "gold" | "plain" | "danger" = "gold") =>
  cn(
    "inline-flex cursor-pointer items-center justify-center rounded-lg px-4 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
    variant === "gold" && "bg-[#386d9e] text-white hover:bg-[#2e5d89]",
    variant === "plain" && "border border-cream/25 text-cream hover:border-gold hover:text-gold",
    variant === "danger" && "border border-[#e8907f]/50 text-[#e8907f] hover:bg-[#e8907f]/10",
  );

export function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl bg-charcoal p-5 shadow-form md:p-6", className)}>
      <h2 className="mb-4 text-sm font-semibold text-cream">{title}</h2>
      {children}
    </section>
  );
}

const STATUS_COLOR: Record<string, string> = {
  PENDING: "border-gold/60 text-gold",
  UNDER_REVIEW: "border-sand/60 text-sand",
  ALTERNATIVE_PROPOSED: "border-sand/60 text-sand",
  QUOTED: "border-sand/60 text-sand",
  QUOTE_ACCEPTED: "border-gold/60 text-gold",
  QUOTE_REJECTED: "border-[#e8907f]/60 text-[#e8907f]",
  PAYMENT_PENDING: "border-gold/60 text-gold",
  PAYMENT_RECEIVED: "border-[#8fcf9d]/60 text-[#8fcf9d]",
  CONFIRMED: "border-[#8fcf9d]/60 text-[#8fcf9d]",
  SCHEDULED: "border-[#8fcf9d]/60 text-[#8fcf9d]",
  CANCELLED: "border-[#e8907f]/60 text-[#e8907f]",
  COMPLETED: "border-cream/40 text-cream",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={cn("inline-block rounded-full border px-3 py-1 text-[10.5px] font-semibold tracking-[1px] whitespace-nowrap uppercase", STATUS_COLOR[status] ?? "border-cream/30 text-cream")}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

export const formatDateTime = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Lisbon" });

// Titles one of the groups on the booking page (information, management, resources and payment, activity)
export function SectionHeading({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-cream/12 pb-2">
      <h2 className="font-serif text-[20px] text-cream">{children}</h2>
      {hint && <p className="text-[12px] text-muted">{hint}</p>}
    </div>
  );
}
