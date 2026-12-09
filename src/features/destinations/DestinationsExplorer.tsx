"use client";

import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Eyebrow from "@/components/ui/Eyebrow";
import { BOOKING_HREF } from "@/config/site";
import { customTour, type Tour } from "@/content/tours";
import { useIsDesktop } from "@/hooks/useIsDesktop";
import { cn } from "@/lib/cn";
import DestinationDetail from "./DestinationDetail";
import DestinationFilters from "./DestinationFilters";
import DestinationList from "./DestinationList";
import DestinationRail from "./DestinationRail";
import DestinationSheet from "./DestinationSheet";
import DestinationsMap from "./DestinationsMap";
import { budgets, type RegionFilter } from "./data/filters";
import { dayAt } from "./lib/day";
import { getDrive } from "./lib/geo";

// Desktop: the map fills the screen and a glass panel floats over it. These are the pixels the panel and navbar cover.
const DESKTOP_INSET = { left: 488, right: 32, top: 112, bottom: 40 };
// Small screens: the filter bar covers the top, and the bottom sheet covers the bottom (added per render)
const MOBILE_TOP = 220;
// Small screens: the floating navbar alone
const NAVBAR_PX = 96;
// Height of the sheet when it only shows the row of cards
const PEEK_PX = 200;
// Space kept above a fully open sheet, so the filter bar stays usable
const SHEET_TOP_GAP = 212;

// Destinations page: pick a destination from the list or the map, see its details, then continue to booking
// `tours` are the active destinations from the database; `defaultId` is the featured one, hinted on the map until the visitor chooses
export default function DestinationsExplorer({ tours, defaultId }: { tours: Tour[]; defaultId: string | null }) {
  const isDesktop = useIsDesktop();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ key: string; ids: string[] } | null>(null);
  // Destinations the visitor has opened: their photos stay mounted behind the map so switching crossfades
  const [seen, setSeen] = useState<string[]>([]);
  const [region, setRegion] = useState<RegionFilter>("All");
  const [budgetIndex, setBudgetIndex] = useState(0);
  // Small screens: is the bottom sheet pulled all the way up?
  const [expanded, setExpanded] = useState(false);
  // Where the visitor has scrubbed to in the open destination's day (0 to 1); null until they touch the slider
  const [dayProgress, setDayProgress] = useState<number | null>(null);
  const [stageHeight, setStageHeight] = useState<number | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  // The destination to hand focus back to after the details close
  const returnFocusRef = useRef<string | null>(null);

  // Tours matching the region and budget filters
  const budget = budgets[budgetIndex];
  const visible = tours.filter((t) => (region === "All" || t.region === region) && t.cost >= budget.min && t.cost <= budget.max);
  const visibleIds = visible.map((t) => t.id);
  const visibleKey = visibleIds.join(",");
  // How many escapes each budget option would show with the current region, for the budget menu
  const budgetCounts = budgets.map((b) => tours.filter((t) => (region === "All" || t.region === region) && t.cost >= b.min && t.cost <= b.max).length);

  // A selection that the filters hide closes the details
  const activeId = selectedId && visibleIds.includes(selectedId) ? selectedId : null;
  const active = tours.find((t) => t.id === activeId);
  // A cluster focus only applies to the filter result it was made on
  const focusIds = focus && focus.key === visibleKey ? focus.ids : null;
  // Where the car is along the route for the scrubbed moment (only tours with a real drive time have a day to scrub).
  // Before the visitor touches the slider the car waits at the pickup, which invites the drag.
  const drive = active ? getDrive(active) : null;
  const hasDay = !!active && drive?.seconds != null && drive.seconds * 2 < active.durationHours * 3600;
  const routeProgress = hasDay && active && drive?.seconds != null ? dayAt(dayProgress ?? 0, drive.seconds, active.durationHours * 3600).routeFraction : null;

  const select = (id: string) => {
    setSelectedId(id);
    setFocus(null);
    setExpanded(false);
    setDayProgress(null);
    setSeen((previous) => (previous.includes(id) ? previous : [...previous, id]));
  };
  const closeDetails = useCallback((id: string) => {
    returnFocusRef.current = id;
    setSelectedId(null);
    setFocus(null);
    setExpanded(false);
    setDayProgress(null);
  }, []);

  // Track the stage height, so the sheet and the map's framing match the real visible area (browser toolbars included)
  useEffect(() => {
    const element = mainRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setStageHeight(Math.round(entry.contentRect.height)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Move focus into the details when they open, so keyboard and screen-reader users land on them
  useEffect(() => {
    if (activeId) backRef.current?.focus({ preventScroll: true });
  }, [activeId]);

  // Escape closes the details
  useEffect(() => {
    if (!activeId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDetails(activeId);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeId, closeDetails]);

  // After the details close, put focus back on the destination the visitor came from
  useEffect(() => {
    const id = returnFocusRef.current;
    if (activeId || !id) return;
    returnFocusRef.current = null;
    const target = [...document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`)].find((element) => element.offsetParent !== null);
    target?.focus({ preventScroll: true });
  }, [activeId]);

  if (tours.length === 0) {
    return (
      <main className="mx-auto max-w-[430px] px-5 pt-[104px] pb-[70px] md:max-w-[800px] md:px-10 md:pt-[120px] lg:pt-[150px]">
        <Eyebrow>Destinations</Eyebrow>
        <h1 className="mt-[14px] font-serif text-[32px] leading-[1.2] font-medium text-cream lg:text-[40px]">Where would you like to escape?</h1>
        <p className="mt-[14px] text-[13.5px] leading-[1.7] text-muted">Our destinations are being updated. Tell us where you would like to go and we will plan it for you.</p>
        <Link href={`${BOOKING_HREF}?destination=custom`} className="mt-6 inline-block text-gold">
          Request a custom tour
        </Link>
      </main>
    );
  }

  // Bottom sheet sizes (small screens)
  const height = stageHeight ?? 800;
  const fullPx = Math.max(height - SHEET_TOP_GAP, 320);
  const collapsedPx = active ? Math.round(height * 0.58) : PEEK_PX;
  // With the filter bar hidden (a destination is open) only the navbar sits on top
  const mobileInset = { left: 0, right: 0, top: active ? NAVBAR_PX : MOBILE_TOP, bottom: collapsedPx + 12 };

  return (
    <main ref={mainRef} className="relative h-svh min-h-[560px] overflow-hidden bg-ink">
      {/* Desktop only: the chosen destination's photo, faint and blurred, behind the map */}
      <div aria-hidden="true" className="absolute inset-0 hidden lg:block">
        {seen.map((id) => {
          const tour = tours.find((t) => t.id === id);
          return (
            tour?.image && (
              <Image
                key={id}
                src={tour.image}
                alt=""
                fill
                sizes="100vw"
                className={cn("scale-110 object-cover blur-2xl transition-opacity duration-500 ease-out", id === activeId ? "opacity-35" : "opacity-0")}
              />
            )
          );
        })}
        <div className="absolute inset-0 bg-linear-to-r from-ink via-ink/80 to-ink/45" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-ink to-transparent" />
      </div>

      {/* One full-bleed map for every screen size */}
      <div className="absolute inset-0 z-0">
        <DestinationsMap
          tours={tours}
          visibleIds={visibleIds}
          activeId={activeId}
          hoveredId={hoveredId ?? (activeId ? null : defaultId)}
          focusIds={focusIds}
          routeProgress={routeProgress}
          inset={isDesktop ? DESKTOP_INSET : mobileInset}
          className="size-full"
          onSelect={select}
          onFocusCluster={(ids) => setFocus({ key: visibleKey, ids })}
        />
      </div>

      {/* Below desktop this wrapper disappears: the header becomes a floating filter bar and the sheet slides up from the bottom. On desktop it is the glass side panel. */}
      <div className="contents lg:absolute lg:top-[112px] lg:bottom-8 lg:left-6 lg:z-10 lg:flex lg:w-[440px] lg:flex-col lg:overflow-hidden lg:rounded-[10px] lg:border lg:border-cream/10 lg:bg-ink/70 lg:shadow-[0_24px_60px_rgb(0_0_0/0.45)] lg:backdrop-blur-2xl">
        <header
          className={cn(
            "absolute inset-x-3 top-[88px] z-30 rounded-[14px] border border-cream/10 bg-ink/70 px-3 py-3 backdrop-blur-xl md:inset-x-6",
            "lg:static lg:inset-auto lg:z-auto lg:shrink-0 lg:rounded-none lg:border-0 lg:bg-transparent lg:px-6 lg:pt-6 lg:pb-0 lg:backdrop-blur-none",
            // While a destination is open its card replaces the filters
            active && "hidden",
          )}
        >
          <Eyebrow className="max-lg:sr-only">Private day tours from Lisbon</Eyebrow>
          <h1 className="font-serif text-[32px] leading-[1.2] font-medium text-cream max-lg:sr-only lg:mt-3 lg:text-[36px] lg:leading-[1.1]">
            Where would you like to <em className="text-gold">escape</em>?
          </h1>
          <DestinationFilters region={region} budgetIndex={budgetIndex} count={visible.length} budgetCounts={budgetCounts} onRegionChange={setRegion} onBudgetChange={setBudgetIndex} />
        </header>

        <DestinationSheet
          expanded={expanded}
          onExpandedChange={setExpanded}
          onDismiss={active ? () => closeDetails(active.id) : undefined}
          collapsedPx={collapsedPx}
          fullPx={fullPx}
          ready={stageHeight !== null}
          scrollable={expanded || !!active}
          contentKey={active ? active.id : expanded ? "list-open" : "list-peek"}
        >
          <section aria-label="Destination list" className="flex min-h-full flex-col">
            {active ? (
              <div className="flex flex-1 flex-col">
                <DestinationDetail
                  key={active.id}
                  tour={active}
                  backRef={backRef}
                  onBack={() => closeDetails(active.id)}
                  dayProgress={dayProgress}
                  onDayProgress={setDayProgress}
                />
              </div>
            ) : (
              <>
                {/* Collapsed sheet: swipe through photo cards */}
                {!expanded && (
                  <div className="lg:hidden">
                    <DestinationRail tours={visible} onSelect={select} onHover={setHoveredId} />
                  </div>
                )}
                <div className={cn("px-4 pt-3 pb-4", !expanded && "max-lg:hidden")}>
                  <DestinationList tours={visible} activeId="" onSelect={select} onHover={setHoveredId} featuredId={defaultId} />
                  {visible.length === 0 && (
                    <p className="rounded-[14px] border border-cream/8 px-4 py-7 text-[13.5px] leading-[1.7] text-muted">
                      No escapes match those filters. Try widening the budget, or plan a custom route below.
                    </p>
                  )}
                  <Link
                    href={`${BOOKING_HREF}?destination=custom`}
                    className="group mt-3 flex items-center justify-between gap-3 rounded-[14px] border border-dashed border-cream/20 px-4 py-4 transition-[background-color,border-color,transform] duration-150 hover:border-gold/60 hover:bg-cream/4 active:scale-[0.985]"
                  >
                    <span>
                      <span className="block font-serif text-base text-cream lg:text-[17px]">Somewhere else?</span>
                      <span className="mt-[3px] block text-[11.5px] text-muted lg:text-xs">
                        {customTour.name} · {customTour.price}
                      </span>
                    </span>
                    <ArrowUpRight size={18} aria-hidden="true" className="text-gold transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </Link>
                </div>
              </>
            )}
          </section>
        </DestinationSheet>
      </div>
    </main>
  );
}
