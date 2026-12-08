// Presentation of how far a booking has got. It only reads the booking's real status (and the statuses it has
// passed through); the statuses and the rules for moving between them stay in server/domain/status.ts.

export const PROGRESS_STAGES = ["Request", "Review", "Quotation", "Payment", "Confirmation", "Trip"] as const;

// The stage each status is currently working on. A status that finishes its stage points at the next one
// (an accepted quotation is waiting for payment instructions, a received payment for confirmation).
const CURRENT_STAGE: Record<string, number> = {
  PENDING: 1,
  UNDER_REVIEW: 1,
  ALTERNATIVE_PROPOSED: 1,
  QUOTED: 2,
  QUOTE_REJECTED: 2,
  QUOTE_ACCEPTED: 3,
  PAYMENT_PENDING: 3,
  PAYMENT_RECEIVED: 4,
  CONFIRMED: 5,
  SCHEDULED: 5,
  COMPLETED: PROGRESS_STAGES.length, // every stage done
};

export type StageState = "done" | "current" | "stopped" | "upcoming";

export type BookingProgress = {
  stages: { label: string; state: StageState }[];
  cancelled: boolean;
};

// `reached` is every status the booking has ever had. For a cancelled booking it shows where the booking stopped
// instead of pretending it was never started.
export function bookingProgress(status: string, reached: readonly string[] = []): BookingProgress {
  if (status === "CANCELLED") {
    const stoppedAt = Math.max(1, ...reached.map((value) => CURRENT_STAGE[value] ?? 0));
    return {
      cancelled: true,
      stages: PROGRESS_STAGES.map((label, index) => ({
        label,
        state: index < stoppedAt ? "done" : index === stoppedAt ? "stopped" : "upcoming",
      })),
    };
  }
  const current = CURRENT_STAGE[status] ?? 0;
  return {
    cancelled: false,
    stages: PROGRESS_STAGES.map((label, index) => ({
      label,
      state: index < current ? "done" : index === current ? "current" : "upcoming",
    })),
  };
}
