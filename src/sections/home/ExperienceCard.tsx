import { ArrowUpRight, Clock } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { BOOKING_HREF } from "@/config/site";
import { formatDuration, formatPrice, type Experience } from "@/content/tours";
import { cn } from "@/lib/cn";

// Opens the booking form with this experience already chosen (cards without a destination open it blank)
export function bookingHref(tour: Experience) {
  return tour.slug ? `${BOOKING_HREF}?destination=${encodeURIComponent(tour.slug)}` : BOOKING_HREF;
}

// One experience. With a photo it leads with the picture; without one it leads with the typography, so it never shows an empty box.
// The whole card is a single link: one tab stop, one large touch target.
export default function ExperienceCard({ tour, index, featured = false }: { tour: Experience; index: number; featured?: boolean }) {
  const hasPhoto = Boolean(tour.image);
  return (
    <Link
      href={bookingHref(tour)}
      aria-label={`Request ${tour.name}`}
      className={cn(
        "group flex flex-col overflow-hidden rounded-[4px] border border-cream/10 bg-dark text-inherit transition-[border-color,transform] duration-300 hover:border-gold/50 hover:text-inherit active:scale-[0.99]",
        featured && "md:col-span-2 lg:col-span-3",
        featured && hasPhoto && "lg:grid lg:grid-cols-[1.35fr_1fr]",
      )}
    >
      {hasPhoto && (
        <div className={cn("relative aspect-[3/2] overflow-hidden bg-charcoal", featured && "lg:aspect-auto lg:min-h-[400px]")}>
          <Image
            src={tour.image!}
            alt=""
            fill
            sizes={featured ? "(min-width: 1024px) 55vw, 100vw" : "(min-width: 1024px) 30vw, (min-width: 768px) 50vw, 100vw"}
            className="ease-lux object-cover transition-transform duration-800 group-hover:scale-[1.04]"
          />
        </div>
      )}

      <div className={cn("flex flex-1 flex-col p-6 md:p-7", featured && !hasPhoto && "lg:flex-row lg:items-end lg:justify-between lg:gap-12 lg:p-10", featured && hasPhoto && "lg:justify-center lg:p-10")}>
        <div className={cn(featured && !hasPhoto && "lg:max-w-[560px]")}>
          <div className="flex items-center justify-between">
            <span className="font-serif text-[15px] text-gold tabular-nums">{String(index + 1).padStart(2, "0")}</span>
            {featured && <span className="text-[10.5px] font-semibold tracking-[1.8px] text-gold uppercase">Most requested</span>}
          </div>
          <h3 className={cn("mt-5 font-serif leading-[1.2] text-cream", featured ? "text-[28px] lg:text-[36px]" : "text-[22px]")}>{tour.name}</h3>
          <p className={cn("mt-3 text-pretty text-sand", featured ? "text-[14.5px] leading-[1.75]" : "line-clamp-3 text-[13.5px] leading-[1.7]")}>{tour.blurb}</p>
        </div>

        <div className={cn("mt-auto flex items-end justify-between gap-4 border-t border-cream/10 pt-5", featured && !hasPhoto ? "mt-8 lg:mt-0 lg:min-w-[300px] lg:flex-col lg:items-stretch lg:gap-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10" : "mt-7")}>
          <div>
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <Clock size={13} aria-hidden="true" />
              {formatDuration(tour)}
            </div>
            <div className="mt-1.5 text-[15px] text-gold tabular-nums">{formatPrice(tour)}</div>
          </div>
          <span
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-2.5 text-[11px] font-semibold tracking-[1.4px] uppercase transition-colors duration-300",
              featured ? "border-gold bg-gold text-dark group-hover:bg-gold-light" : "border-cream/25 text-cream group-hover:border-gold group-hover:bg-gold group-hover:text-dark",
            )}
          >
            Request
            <ArrowUpRight size={14} aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
