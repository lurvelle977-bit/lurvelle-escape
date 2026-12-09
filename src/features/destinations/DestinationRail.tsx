"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef } from "react";
import { formatPrice, type Tour } from "@/content/tours";

type DestinationRailProps = {
  tours: Tour[];
  onSelect: (id: string) => void;
  // Reports the card nearest the centre, so the map can label its pin; null when the rail goes away
  onHover: (id: string | null) => void;
};

// Swipeable row of photo cards shown when the mobile sheet is collapsed
export default function DestinationRail({ tours, onSelect, onHover }: DestinationRailProps) {
  const railRef = useRef<HTMLUListElement>(null);
  const frameRef = useRef(0);

  // Finds the card resting nearest the left edge of the rail (where a swipe leaves it)
  const highlight = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    const edge = rail.getBoundingClientRect().left + 16;
    let nearestId: string | null = null;
    let nearestDistance = Infinity;
    rail.querySelectorAll<HTMLElement>("[data-tour]").forEach((card) => {
      const distance = Math.abs(card.getBoundingClientRect().left - edge);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestId = card.dataset.tour ?? null;
      }
    });
    onHover(nearestId);
  }, [onHover]);

  useEffect(() => {
    highlight();
    return () => {
      cancelAnimationFrame(frameRef.current);
      onHover(null);
    };
  }, [highlight, onHover, tours]);

  return (
    <ul
      ref={railRef}
      onScroll={() => {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = requestAnimationFrame(highlight);
      }}
      aria-label="Destinations"
      className="flex scroll-pl-4 snap-x snap-mandatory gap-3 overflow-x-auto px-4 pt-1 pb-3 [scrollbar-width:none]"
    >
      {tours.map((tour) => (
        <li key={tour.id} className="shrink-0 snap-start">
          <button
            type="button"
            data-tour={tour.id}
            onClick={() => onSelect(tour.id)}
            className="relative block h-[128px] w-[156px] cursor-pointer overflow-hidden rounded-[12px] bg-charcoal text-left outline-none transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-cream active:scale-[0.97]"
          >
            {tour.image && <Image src={tour.image} alt="" fill sizes="156px" loading="eager" className="object-cover" />}
            <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-ink/90 via-ink/20 to-transparent" />
            <span className="absolute inset-x-3 bottom-2.5">
              <span className="block font-serif text-[15px] leading-tight text-cream">{tour.name}</span>
              <span className="mt-0.5 block text-[11.5px] text-gold">{formatPrice(tour)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
