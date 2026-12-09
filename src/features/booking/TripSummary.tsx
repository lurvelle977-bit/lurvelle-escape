import { Compass, MapPin } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import Eyebrow from "@/components/ui/Eyebrow";
import { cn } from "@/lib/cn";
import type { Destination, FormData } from "./lib/steps";

// What happens after a request is sent, taken from the booking flow: review, quote, accept and pay, confirm
const NEXT_STEPS = [
  { title: "We review your request", text: "We check that a vehicle and driver are free. Usually within a few hours." },
  { title: "You receive a quotation", text: "By WhatsApp or email, with the final price." },
  { title: "You accept and pay", text: "Payment instructions follow once you accept." },
  { title: "Your trip is confirmed", text: "With your vehicle, your driver and the day's plan." },
];

// The timeline of what happens next (also shown on the success page)
export function NextSteps({ className }: { className?: string }) {
  return (
    <ol className={cn("relative grid gap-4", className)}>
      {/* The line joining the steps */}
      <span aria-hidden="true" className="absolute top-2 bottom-2 left-[11px] w-px bg-cream/12" />
      {NEXT_STEPS.map((step, index) => (
        <li key={step.title} className="relative flex gap-4">
          <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border border-cream/20 bg-charcoal text-[10px] font-semibold text-gold tabular-nums">{index + 1}</span>
          <span>
            <span className="block text-[13.5px] leading-tight text-cream">{step.title}</span>
            <span className="mt-0.5 block text-[12px] leading-[1.5] text-muted">{step.text}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

// "Sat 20 Dec 2026" from an ISO date (parsed at midday so the time zone can't shift the day)
function formatDate(iso: string) {
  const date = new Date(`${iso}T12:00:00`);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(date);
}

type TripSummaryProps = {
  data: FormData;
  destination?: Destination;
  vehicleLabel?: string;
  // False until the visitor reaches the question about passengers, so the starting "2" doesn't look like their answer
  passengersKnown?: boolean;
};

// What the visitor has chosen so far, shown from the start and filling in as they answer
function summaryRows({ data, destination, vehicleLabel, passengersKnown }: TripSummaryProps): { label: string; value: string }[] {
  const destinationText = data.destinationType === "catalog" ? (destination?.name ?? "") : data.destinationType === "custom" ? data.customDestination.trim() : "";
  const service = data.bookingType === "tour" ? "Tour package" : data.bookingType === "vehicle" ? `Vehicle / ride${vehicleLabel ? ` · ${vehicleLabel}` : ""}` : "";
  return [
    { label: "Service", value: service },
    { label: "Destination", value: destinationText },
    { label: "Date", value: data.travelDate ? formatDate(data.travelDate) : "" },
    { label: "Passengers", value: passengersKnown && data.passengers > 0 ? String(data.passengers) : "" },
    { label: "Pickup", value: data.pickupLocation.trim() },
  ];
}

// The starting price is only known for a tour to one of our destinations; everything else is quoted
function priceText({ data, destination }: TripSummaryProps) {
  return data.bookingType === "tour" && data.destinationType === "catalog" && destination ? `€${destination.cost}` : "";
}

// The "Your trip" panel beside the steps (desktop)
export default function TripSummary(props: TripSummaryProps) {
  const { data, destination } = props;
  const rows = summaryRows(props);
  const price = priceText(props);
  const photoDestination = data.destinationType === "catalog" ? destination : undefined;

  return (
    <aside aria-label="Your trip" className="overflow-hidden rounded-[18px] border border-cream/10 bg-charcoal/70 shadow-[0_24px_60px_rgb(0_0_0/0.4)]">
      <div className="relative aspect-[2/1] overflow-hidden bg-ink">
        {photoDestination?.image ? (
          <div key={photoDestination.id} className="animate-photo-land absolute inset-0">
            <Image src={photoDestination.image} alt="" fill loading="eager" sizes="(min-width: 1024px) 400px, 100vw" className="object-cover" />
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 pb-14 text-center text-muted">
            {data.destinationType === "custom" ? <MapPin size={26} aria-hidden="true" className="text-gold" /> : <Compass size={26} aria-hidden="true" className="text-gold" />}
            <p className="px-8 text-[13px] leading-[1.5]">{data.destinationType === "custom" ? "A trip made just for you." : "Your trip takes shape here as you answer."}</p>
          </div>
        )}
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-charcoal via-charcoal/30 to-transparent" />
        <div className="absolute inset-x-5 bottom-4">
          <Eyebrow size="sm">Your trip</Eyebrow>
          <p key={photoDestination?.id ?? "none"} className="animate-land mt-1.5 font-serif text-[24px] leading-[1.1] text-cream">
            {photoDestination?.name ?? (data.destinationType === "custom" ? "Somewhere special" : "Where to?")}
          </p>
        </div>
      </div>

      <div className="px-5 pt-4 pb-5">
        <dl>
          {rows.map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-4 border-b border-cream/8 py-2.5 text-[13px] last:border-b-0">
              <dt className="shrink-0 text-muted">{row.label}</dt>
              <dd key={row.value} className={cn("min-w-0 text-right break-words", row.value ? "animate-land text-cream" : "text-faint")}>
                {row.value || "—"}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-3 flex items-end justify-between gap-4 rounded-[12px] bg-cream/4 px-4 py-3">
          <span className="text-[10.5px] tracking-[1.6px] text-muted uppercase">{price ? "Starting price" : "Price"}</span>
          <span className="text-right">
            <span className="block font-serif text-[24px] leading-none text-gold tabular-nums">{price || "On request"}</span>
            <span className="mt-1 block text-[11px] text-muted">Final price in your quotation</span>
          </span>
        </div>

        <div className="mt-5 border-t border-cream/10 pt-4">
          <p className="mb-3.5 text-[10.5px] font-semibold tracking-[1.8px] text-gold uppercase">What happens next</p>
          <NextSteps />
        </div>
      </div>
    </aside>
  );
}

// A one-line version for small screens: the photo, the destination and what is known about the trip so far
export function TripSummaryCompact(props: TripSummaryProps): ReactNode {
  const { data, destination } = props;
  const price = priceText(props);
  const photoDestination = data.destinationType === "catalog" ? destination : undefined;
  const parts = [data.travelDate ? formatDate(data.travelDate) : "", data.passengers > 0 && data.travelDate ? `${data.passengers} passengers` : "", price ? `from ${price}` : ""].filter(Boolean);
  if (!photoDestination && !data.bookingType) return null;

  return (
    <aside aria-label="Your trip" className="flex items-center gap-3.5 rounded-[14px] border border-cream/10 bg-charcoal/70 p-2.5 pr-4">
      <span className="relative size-14 shrink-0 overflow-hidden rounded-[10px] bg-ink">
        {photoDestination?.image ? <Image src={photoDestination.image} alt="" fill sizes="56px" className="object-cover" /> : <Compass size={20} aria-hidden="true" className="absolute inset-0 m-auto text-gold" />}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-serif text-[17px] leading-tight text-cream">{photoDestination?.name ?? (data.destinationType === "custom" ? "Somewhere special" : data.bookingType === "vehicle" ? "Vehicle / ride" : "Tour package")}</span>
        <span className="mt-0.5 block truncate text-[12px] text-muted tabular-nums">{parts.join(" · ") || "Your trip so far"}</span>
      </span>
    </aside>
  );
}
