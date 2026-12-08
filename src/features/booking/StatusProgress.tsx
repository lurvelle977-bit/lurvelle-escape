import { bookingProgress, type StageState } from "@/lib/bookingProgress";
import { cn } from "@/lib/cn";

const DOT: Record<StageState, string> = {
  done: "border-[#8fcf9d] bg-[#8fcf9d] text-dark",
  current: "border-gold bg-gold text-dark",
  stopped: "border-[#e8907f] bg-[#e8907f] text-dark",
  upcoming: "border-cream/25 text-muted",
};

const LABEL: Record<StageState, string> = {
  done: "text-sand",
  current: "text-gold",
  stopped: "text-[#e8907f]",
  upcoming: "text-muted",
};

const SPOKEN: Record<StageState, string> = { done: "completed", current: "current stage", stopped: "stopped here", upcoming: "not reached" };

// Where the booking is in its journey, drawn from its real status (and the stages a cancelled booking got through).
// Used on both the customer page and the admin page so the two always agree.
export default function StatusProgress({ status, reached, next }: { status: string; reached?: readonly string[]; next?: string }) {
  const { stages } = bookingProgress(status, reached);
  return (
    <div>
      <ol className="flex items-start" aria-label="Booking progress">
        {stages.map((stage, index) => (
          <li key={stage.label} className="relative flex min-w-0 flex-1 flex-col items-center text-center" aria-current={stage.state === "current" ? "step" : undefined}>
            {index > 0 && (
              <span
                aria-hidden
                className={cn("absolute top-[11px] right-1/2 h-px w-full", stages[index - 1].state === "done" ? "bg-[#8fcf9d]/60" : "bg-cream/15")}
              />
            )}
            <span aria-hidden className={cn("relative z-[1] grid size-[23px] place-items-center rounded-full border text-[10.5px] font-semibold", DOT[stage.state])}>
              {stage.state === "done" ? "✓" : stage.state === "stopped" ? "×" : index + 1}
            </span>
            <span className={cn("mt-1.5 text-[10px] leading-tight font-semibold tracking-[0.6px] uppercase sm:text-[10.5px]", LABEL[stage.state])}>
              {stage.label}
              <span className="sr-only"> ({SPOKEN[stage.state]})</span>
            </span>
          </li>
        ))}
      </ol>
      {next && (
        <p className="mt-4 text-[13px] leading-[1.7] text-sand">
          <span className="font-semibold tracking-[1.2px] text-gold uppercase">Next · </span>
          {next}
        </p>
      )}
    </div>
  );
}
