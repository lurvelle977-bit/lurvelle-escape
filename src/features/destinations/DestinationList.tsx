import Image from "next/image";
import type { CSSProperties } from "react";
import { formatHours, type Tour } from "@/content/tours";
import { cn } from "@/lib/cn";
import { getDrive } from "./lib/geo";

type DestinationListProps = {
  tours: Tour[];
  activeId: string;
  onSelect: (id: string) => void;
  // Lets the map highlight the pin of the card under the pointer or keyboard focus
  onHover?: (id: string | null) => void;
  // The destination shown large at the top; the first tour if this is missing or filtered out
  featuredId?: string | null;
};

type TileProps = {
  tour: Tour;
  featured: boolean;
  index: number;
  active: boolean;
  onSelect: (id: string) => void;
  onHover?: (id: string | null) => void;
};

// One photo card: the picture, the name over it, and the facts that decide whether to open it
function Tile({ tour, featured, index, active, onSelect, onHover }: TileProps) {
  const drive = getDrive(tour);
  // Cards land one after another, a beat apart
  const style: CSSProperties = { animationDelay: `${index * 45}ms` };

  return (
    <button
      type="button"
      data-tour={tour.id}
      aria-pressed={active}
      onClick={() => onSelect(tour.id)}
      onMouseEnter={() => onHover?.(tour.id)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(tour.id)}
      onBlur={() => onHover?.(null)}
      style={style}
      className={cn(
        "group animate-land relative block w-full cursor-pointer overflow-hidden rounded-[14px] bg-charcoal text-left outline-none transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-2 focus-visible:ring-cream active:scale-[0.985]",
        featured ? "col-span-2 h-[200px]" : "h-[164px]",
      )}
    >
      {tour.image && (
        <Image
          src={tour.image}
          alt=""
          fill
          // The featured photo is the first big thing on the page, so it should not wait to load
          loading={featured ? "eager" : undefined}
          sizes={featured ? "(min-width: 1024px) 400px, 100vw" : "(min-width: 1024px) 196px, 50vw"}
          className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.05]"
        />
      )}
      <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-ink/95 via-ink/45 to-ink/10" />

      <span className="absolute top-3 left-3 rounded-full bg-ink/55 px-2.5 py-1 text-[10px] font-semibold tracking-[1.6px] text-cream uppercase backdrop-blur-md">
        {tour.region}
      </span>

      <span className="absolute inset-x-3.5 bottom-3">
        <span className={cn("block font-serif leading-[1.15] text-cream", featured ? "text-[24px]" : "text-[17px]")}>{tour.name}</span>
        <span className="mt-1.5 flex items-center justify-between gap-2 text-[11.5px] text-sand tabular-nums">
          <span>
            {formatHours(tour)} · {drive ? drive.distance : "In the city"}
          </span>
          <span className="font-semibold text-gold">€{tour.cost}</span>
        </span>
      </span>
    </button>
  );
}

// Destinations as photo cards: one large featured card, the rest in two columns
export default function DestinationList({ tours, activeId, onSelect, onHover, featuredId }: DestinationListProps) {
  const featured = tours.find((tour) => tour.id === featuredId) ?? tours[0];
  const rest = tours.filter((tour) => tour !== featured);

  if (!featured) return null;
  return (
    <div className="grid grid-cols-2 gap-3">
      <Tile tour={featured} featured index={0} active={featured.id === activeId} onSelect={onSelect} onHover={onHover} />
      {rest.map((tour, i) => (
        <Tile key={tour.id} tour={tour} featured={false} index={i + 1} active={tour.id === activeId} onSelect={onSelect} onHover={onHover} />
      ))}
    </div>
  );
}
