"use client";

import { dayAt, formatClock, PICKUP_MINUTES, type DayPhase } from "./lib/day";

type DayScrubberProps = {
  tourName: string;
  // One-way drive from Lisbon, in seconds
  driveSeconds: number;
  // Length of the whole tour, in hours
  totalHours: number;
  // 0 (pickup) to 1 (back in Lisbon); null until the visitor touches the slider
  progress: number | null;
  onChange: (progress: number) => void;
};

const SLIDER_STEPS = 1000;

// What the day looks like at each phase
function describe(phase: DayPhase, tourName: string) {
  if (phase === "outbound") return "On the road from Lisbon";
  if (phase === "onsite") return `Exploring ${tourName}`;
  if (phase === "return") return "Heading back to Lisbon";
  return "Back in Lisbon";
}

// A slider through the tour day. Dragging it moves a car along the route on the map and changes the clock,
// so the card and the map show the same moment.
export default function DayScrubber({ tourName, driveSeconds, totalHours, progress, onChange }: DayScrubberProps) {
  const totalSeconds = totalHours * 3600;
  const outShare = driveSeconds / totalSeconds;
  const touched = progress !== null;
  const now = progress ?? 0;
  const day = dayAt(now, driveSeconds, totalSeconds);

  const arrive = formatClock(PICKUP_MINUTES + driveSeconds / 60);
  const leave = formatClock(PICKUP_MINUTES + (totalSeconds - driveSeconds) / 60);
  const home = formatClock(PICKUP_MINUTES + totalSeconds / 60);
  const onSitePercent = Math.round((1 - 2 * outShare) * 100);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="font-serif text-[30px] leading-none text-cream tabular-nums">{day.clock}</span>
        <span className={touched ? "text-right text-[13px] text-sand" : "text-right text-[13px] text-muted"}>
          {touched ? describe(day.phase, tourName) : "Drag to travel through the day"}
        </span>
      </div>

      {/* The bar is drawn behind a transparent native slider, which supplies keyboard, touch and screen-reader support */}
      <div className="relative mt-4 h-7">
        <div className="absolute inset-x-3 top-1/2 flex h-2 -translate-y-1/2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
          <span className="rounded-l-full bg-cream/35" style={{ flexGrow: outShare }} />
          <span className="bg-gold" style={{ flexGrow: 1 - 2 * outShare }} />
          <span className="rounded-r-full bg-cream/35" style={{ flexGrow: outShare }} />
          {/* Once the visitor scrubs, the part of the day still to come is dimmed */}
          {touched && <span className="absolute inset-y-0 right-0 bg-ink/55" style={{ left: `${now * 100}%` }} />}
        </div>
        <input
          type="range"
          min={0}
          max={SLIDER_STEPS}
          step={5}
          value={Math.round(now * SLIDER_STEPS)}
          onChange={(event) => onChange(Number(event.target.value) / SLIDER_STEPS)}
          aria-label="Travel through the day"
          aria-valuetext={`${day.clock}, ${describe(day.phase, tourName)}`}
          className={
            "absolute inset-0 size-full cursor-grab appearance-none bg-transparent outline-none active:cursor-grabbing " +
            "[&::-webkit-slider-runnable-track]:h-7 [&::-webkit-slider-runnable-track]:bg-transparent " +
            "[&::-webkit-slider-thumb]:mt-0.5 [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full " +
            "[&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-gold [&::-webkit-slider-thumb]:bg-cream [&::-webkit-slider-thumb]:shadow-[0_2px_10px_rgb(0_0_0/0.5)] " +
            "[&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-150 [&:active::-webkit-slider-thumb]:scale-110 " +
            "[&::-moz-range-track]:h-7 [&::-moz-range-track]:bg-transparent " +
            "[&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-gold [&::-moz-range-thumb]:bg-cream " +
            "focus-visible:[&::-webkit-slider-thumb]:ring-2 focus-visible:[&::-webkit-slider-thumb]:ring-cream/70"
          }
        />
      </div>

      <p className="mt-3 text-[12px] leading-[1.6] text-muted tabular-nums">
        Pickup {formatClock(PICKUP_MINUTES)} · Arrive {arrive} · Leave {leave} · Back {home}
      </p>
      <p className="text-[12px] leading-[1.6] text-muted">{onSitePercent}% of your day is spent at the destination.</p>
    </div>
  );
}
