import { cn } from "@/lib/cn";
import { STEPS } from "./lib/steps";

type StepRailProps = {
  current: number;
  // The furthest step the visitor has reached; steps up to it can be revisited
  reached: number;
  onGo: (index: number) => void;
};

// Four segments that fill with gold as the visitor moves through the booking. Steps already reached can be opened again.
export default function StepRail({ current, reached, onGo }: StepRailProps) {
  return (
    <nav aria-label="Booking steps">
      <ol className="grid grid-cols-4 gap-2.5">
        {STEPS.map((step, index) => {
          const filled = index <= current;
          return (
            <li key={step.id}>
              <button
                type="button"
                disabled={index > reached}
                aria-current={index === current ? "step" : undefined}
                onClick={() => onGo(index)}
                className="group w-full cursor-pointer text-left outline-none disabled:cursor-default"
              >
                <span className="block h-[3px] overflow-hidden rounded-full bg-cream/12 transition-colors duration-150 group-focus-visible:bg-cream/30">
                  <span className={cn("block h-full origin-left rounded-full bg-gold transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]", filled ? "scale-x-100" : "scale-x-0")} />
                </span>
                <span className="mt-2.5 flex items-center gap-1.5 text-[10.5px] font-semibold tracking-[1.4px] uppercase">
                  {/* Small screens have room for one name only: the current step shows its name, the others just their number */}
                  <span className={cn("tabular-nums transition-colors duration-150", filled ? "text-gold" : "text-faint", index === current && "max-sm:hidden")}>{String(index + 1).padStart(2, "0")}</span>
                  <span className={cn("truncate transition-colors duration-150", index === current ? "text-cream" : "text-muted group-enabled:group-hover:text-cream max-sm:hidden")}>{step.label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
