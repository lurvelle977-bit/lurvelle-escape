"use client";

import { Bus, Car, CarFront, Check, Compass, Crown, MapPin } from "lucide-react";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import PhoneInput from "@/components/ui/PhoneInput";
import { cn } from "@/lib/cn";
import { VEHICLE_CATEGORIES, type VehicleCategory } from "@/lib/vehicleCategories";
import { ChoiceCard, Field, fieldProps, inputClasses, Stepper } from "./fields";
import type { Destination, FieldErrors, FormData } from "./lib/steps";

type StepProps = {
  data: FormData;
  errors: FieldErrors;
  set: <K extends keyof FormData>(key: K, value: FormData[K]) => void;
};

// Cards and blocks land one after another, a beat apart
const after = (index: number): CSSProperties => ({ animationDelay: `${index * 50}ms` });

function StepError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-3 text-[12px] text-[#e8907f]">
      {message}
    </p>
  );
}

const vehicleIcons: Record<VehicleCategory, ReactNode> = {
  ECONOMY: <Car size={18} aria-hidden="true" />,
  STANDARD_COMFORT: <CarFront size={18} aria-hidden="true" />,
  VAN: <Bus size={18} aria-hidden="true" />,
  FIRST_CLASS: <Crown size={18} aria-hidden="true" />,
};

// Step 1: a private tour, or a car and driver
export function ServiceStep({ data, errors, set, vehicleCategories }: StepProps & { vehicleCategories: VehicleCategory[] }) {
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="animate-land" style={after(0)}>
          <ChoiceCard
            active={data.bookingType === "tour"}
            onClick={() => {
              set("bookingType", "tour");
              set("vehicleCategory", "");
            }}
            icon={<Compass size={18} aria-hidden="true" />}
            title="Tour package"
          >
            A planned day out with a private driver.
          </ChoiceCard>
        </div>
        <div className="animate-land" style={after(1)}>
          <ChoiceCard active={data.bookingType === "vehicle"} onClick={() => set("bookingType", "vehicle")} icon={<Car size={18} aria-hidden="true" />} title="Vehicle / ride">
            A car and driver for your own route.
          </ChoiceCard>
        </div>
      </div>
      <StepError message={errors.bookingType?.[0]} />

      {data.bookingType === "vehicle" && (
        <div className="animate-land mt-7">
          <p className="mb-3 text-[11px] font-semibold tracking-[1.6px] text-sand uppercase">Which vehicle?</p>
          <div className="grid grid-cols-2 gap-3">
            {vehicleCategories.map((key, index) => (
              <div key={key} className="animate-land" style={after(index)}>
                <ChoiceCard active={data.vehicleCategory === key} onClick={() => set("vehicleCategory", key)} icon={vehicleIcons[key]} title={VEHICLE_CATEGORIES[key]} />
              </div>
            ))}
          </div>
          <StepError message={errors.vehicleCategory?.[0]} />
        </div>
      )}
    </div>
  );
}

// One destination as a small photo card
function DestinationTile({ destination, on, index, onPick }: { destination: Destination; on: boolean; index: number; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      style={after(index)}
      className={cn(
        "group animate-land relative h-[132px] w-full cursor-pointer overflow-hidden rounded-[14px] bg-charcoal text-left outline-none transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-2 focus-visible:ring-cream active:scale-[0.985]",
        on && "ring-2 ring-gold",
      )}
    >
      {destination.image && (
        <Image src={destination.image} alt="" fill sizes="(min-width: 1024px) 260px, 45vw" className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.05]" />
      )}
      <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-ink/95 via-ink/40 to-ink/10" />
      <span className="absolute inset-x-3 bottom-2.5">
        <span className="block font-serif text-[16px] leading-tight text-cream">{destination.name}</span>
        <span className="mt-0.5 block text-[11.5px] text-gold tabular-nums">from €{destination.cost}</span>
      </span>
      {on && (
        <span aria-hidden="true" className="absolute top-2.5 right-2.5 flex size-6 items-center justify-center rounded-full bg-gold text-dark">
          <Check size={14} />
        </span>
      )}
    </button>
  );
}

// Step 2: one of our destinations, or somewhere else
export function DestinationStep({ data, errors, set, destinations }: StepProps & { destinations: Destination[] }) {
  const customActive = data.destinationType === "custom";
  const pick = (id: string) => {
    set("destinationType", "catalog");
    set("destination", id);
  };
  const custom = (
    <button
      type="button"
      aria-pressed={customActive}
      onClick={() => set("destinationType", "custom")}
      style={after(destinations.length)}
      className={cn(
        "animate-land col-span-2 flex w-full cursor-pointer items-center gap-4 rounded-[14px] border border-dashed p-4 text-left outline-none transition-[background-color,border-color,transform] duration-150 focus-visible:ring-2 focus-visible:ring-cream/60 active:scale-[0.985]",
        customActive ? "border-gold bg-gold/10" : "border-cream/20 hover:border-gold/60 hover:bg-cream/4",
      )}
    >
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors duration-150", customActive ? "border-gold bg-gold text-dark" : "border-cream/15 text-gold")}>
        <MapPin size={18} aria-hidden="true" />
      </span>
      <span className="flex-1">
        <span className="block font-serif text-[18px] leading-tight text-cream">Somewhere else?</span>
        <span className="mt-0.5 block text-[12.5px] text-muted">Tell us where and we will plan it for you.</span>
      </span>
      {customActive && <Check size={18} aria-hidden="true" className="text-gold" />}
    </button>
  );

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        {/* Rides are usually to a place of the visitor's own, so that choice comes first for them */}
        {data.bookingType === "vehicle" && custom}
        {destinations.map((destination, index) => (
          <DestinationTile key={destination.id} destination={destination} on={data.destinationType === "catalog" && data.destination === destination.id} index={index} onPick={() => pick(destination.id)} />
        ))}
        {data.bookingType !== "vehicle" && custom}
      </div>
      <StepError message={errors.destinationType?.[0] ?? errors.destination?.[0]} />

      {customActive && (
        <div className="animate-land mt-5">
          <Field id="booking-customDestination" label="Where would you like to go?" hint="A town, an address or a few places you would like to see." error={errors.customDestination}>
            <textarea
              {...fieldProps("booking-customDestination", errors.customDestination)}
              autoFocus
              rows={3}
              maxLength={500}
              value={data.customDestination}
              onChange={(event) => set("customDestination", event.target.value)}
              className={cn(inputClasses, "block resize-none")}
            />
          </Field>
        </div>
      )}
    </div>
  );
}

// Places people most often ask to be collected from
const QUICK_PICKUPS = ["Lisbon Airport (LIS)", "Santa Apolónia station", "Cruise terminal"];

// Step 3: when, how many, and where from
export function DetailsStep({ data, errors, set, today }: StepProps & { today: string }) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="animate-land" style={after(0)}>
          <Field id="booking-travelDate" label="Travel date" error={errors.travelDate}>
            <input {...fieldProps("booking-travelDate", errors.travelDate)} type="date" min={today} value={data.travelDate} onChange={(event) => set("travelDate", event.target.value)} className={cn(inputClasses, "scheme-dark")} />
          </Field>
        </div>
        <div className="animate-land" style={after(1)}>
          <Field id="booking-passengers" label="Passengers" error={errors.passengers}>
            <Stepper id="booking-passengers" value={data.passengers} error={errors.passengers} onChange={(value) => set("passengers", value)} />
          </Field>
        </div>
      </div>

      <div className="animate-land" style={after(2)}>
        <Field id="booking-pickupLocation" label="Pickup location" error={errors.pickupLocation}>
          <input
            {...fieldProps("booking-pickupLocation", errors.pickupLocation)}
            type="text"
            maxLength={300}
            autoComplete="off"
            placeholder="Hotel, address or landmark in Lisbon"
            value={data.pickupLocation}
            onChange={(event) => set("pickupLocation", event.target.value)}
            className={inputClasses}
          />
        </Field>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {QUICK_PICKUPS.map((place) => (
            <button
              key={place}
              type="button"
              onClick={() => set("pickupLocation", place)}
              className="cursor-pointer rounded-full border border-cream/14 px-3 py-1.5 text-[12px] text-sand outline-none transition-[border-color,color,transform] duration-150 hover:border-gold/60 hover:text-cream focus-visible:ring-2 focus-visible:ring-cream/60 active:scale-[0.97]"
            >
              {place}
            </button>
          ))}
        </div>
      </div>

      <div className="animate-land" style={after(3)}>
        <Field id="booking-notes" label="Anything we should know?" optional error={errors.notes}>
          <textarea {...fieldProps("booking-notes", errors.notes)} rows={3} maxLength={2000} value={data.notes} onChange={(event) => set("notes", event.target.value)} className={cn(inputClasses, "block resize-none")} />
        </Field>
      </div>
    </div>
  );
}

// Step 4: how to reach the visitor
export function ContactStep({ data, errors, set }: StepProps) {
  return (
    <div className="grid gap-5">
      <div className="animate-land" style={after(0)}>
        <Field id="booking-name" label="Your name" error={errors.name}>
          <input {...fieldProps("booking-name", errors.name)} type="text" autoComplete="name" value={data.name} onChange={(event) => set("name", event.target.value)} className={inputClasses} />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="animate-land" style={after(1)}>
          <Field id="booking-email" label="Email" error={errors.email}>
            <input {...fieldProps("booking-email", errors.email)} type="email" autoComplete="email" value={data.email} onChange={(event) => set("email", event.target.value)} className={inputClasses} />
          </Field>
        </div>
        <div className="animate-land" style={after(2)}>
          <Field id="booking-whatsapp" label="WhatsApp" hint="We reply here with your quotation." error={errors.whatsapp}>
            <PhoneInput
              id="booking-whatsapp"
              name="whatsapp"
              value={data.whatsapp}
              onChange={(value) => set("whatsapp", value)}
              className={cn("min-h-[52px] rounded-[12px] border border-cream/14 bg-ink/50 md:min-h-[52px] md:rounded-[12px] md:border-cream/14 md:bg-ink/50", errors.whatsapp && "border-[#e8907f] md:border-[#e8907f]")}
            />
          </Field>
        </div>
      </div>
    </div>
  );
}
