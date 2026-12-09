import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import type { CSSProperties, RefObject } from "react";
import ButtonLink from "@/components/ui/Button";
import Eyebrow from "@/components/ui/Eyebrow";
import { BOOKING_HREF } from "@/config/site";
import { formatHours, type Tour } from "@/content/tours";
import DayScrubber from "./DayScrubber";
import { getDrive } from "./lib/geo";

type DestinationDetailProps = {
  tour: Tour;
  onBack: () => void;
  // Receives focus when the details open
  backRef: RefObject<HTMLButtonElement | null>;
  // Where the visitor has scrubbed to in the tour day (0 to 1); null until they touch the slider
  dayProgress: number | null;
  onDayProgress: (progress: number) => void;
};

// Delay for the landing sequence: the photo settles first, then each block rises in a beat after the last
const after = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

// The card that opens when a destination is picked: a photo-led hero, the day as a slider that drives the map, and the booking button
export default function DestinationDetail({ tour, onBack, backRef, dayProgress, onDayProgress }: DestinationDetailProps) {
  const drive = getDrive(tour);
  // The slider only makes sense when there is a real drive time that leaves time at the destination
  const splitsDay = drive?.seconds != null && drive.seconds * 2 < tour.durationHours * 3600;
  const stats = [
    { label: "From Lisbon", value: drive ? drive.distance : "In the city" },
    { label: "Your day", value: formatHours(tour) },
  ];

  return (
    <>
      <div className="flex flex-1 flex-col">
        {/* The photo is the card: on tall screens it takes whatever height the content leaves over */}
        <div className="relative h-[132px] flex-none overflow-hidden bg-charcoal lg:h-auto lg:max-h-[380px] lg:min-h-[190px] lg:flex-[1_1_300px]">
          <div className="animate-photo-land absolute inset-0">
            {tour.image && <Image src={tour.image} alt="" fill priority sizes="(min-width: 1024px) 440px, 100vw" className="animate-drift object-cover" />}
          </div>
          <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-ink via-ink/45 to-ink/15" />

          <button
            ref={backRef}
            type="button"
            onClick={onBack}
            className="absolute top-4 left-4 flex cursor-pointer items-center gap-2 rounded-full bg-ink/55 py-2 pr-4 pl-3 text-[13px] text-cream outline-none backdrop-blur-md transition-[background-color,transform] duration-150 hover:bg-ink/75 focus-visible:ring-2 focus-visible:ring-cream/70 active:scale-[0.97]"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            All escapes
          </button>

          <div className="animate-land absolute inset-x-5 bottom-4" style={after(120)}>
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-6 bg-gold" />
              <Eyebrow size="sm">{tour.region}</Eyebrow>
            </div>
            <h2 className="mt-2 font-serif text-[28px] leading-[1.1] text-cream lg:text-[34px]">{tour.name}</h2>
          </div>
        </div>

        <div className="flex flex-col gap-3 px-5 pt-4 pb-5">
          <p className="animate-land text-[15px] leading-[1.6] text-pretty text-sand" style={after(180)}>
            {tour.blurb}
          </p>

          {/* On small screens the slider comes first, since it is the part to play with */}
          <section
            aria-label="Your day"
            className="animate-land rounded-[12px] border border-cream/10 bg-cream/4 p-4 max-lg:order-1 lg:order-2"
            style={after(280)}
          >
            {splitsDay && drive?.seconds != null ? (
              <DayScrubber tourName={tour.name} driveSeconds={drive.seconds} totalHours={tour.durationHours} progress={dayProgress} onChange={onDayProgress} />
            ) : (
              <p className="text-[13px] leading-[1.6] text-muted">Starts and ends in Lisbon, with the whole day to enjoy it.</p>
            )}
          </section>

          <dl className="animate-land grid grid-cols-2 gap-3 max-lg:order-2 lg:order-1" style={after(230)}>
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-[12px] border border-cream/8 bg-cream/4 px-4 py-3">
                <dt className="text-[10.5px] tracking-[1.6px] text-muted uppercase">{stat.label}</dt>
                <dd className="mt-1 font-serif text-[22px] leading-tight text-cream tabular-nums">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* The one action: carries the tour into the booking form */}
      <div className="animate-land sticky bottom-0 border-t border-cream/8 bg-ink/95 px-5 py-4 backdrop-blur-md" style={after(340)}>
        <ButtonLink href={`${BOOKING_HREF}?destination=${tour.id}`} className="flex gap-3 py-[15px] text-xs active:scale-[0.97]">
          Book this escape
          <span aria-hidden="true" className="h-3 w-px bg-dark/30" />
          <span className="font-normal tabular-nums">from €{tour.cost}</span>
        </ButtonLink>
      </div>
    </>
  );
}
