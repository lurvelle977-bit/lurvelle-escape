"use client";

import { adminButton } from "./ui";
import { useAdminAction } from "./useAdminAction";

// Re-sends one failed notification exactly as it was first built; the booking itself is not touched
export default function RetryNotificationButton({ reference, notificationId }: { reference: string; notificationId: string }) {
  const retry = useAdminAction();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={retry.busy}
        className={`${adminButton("plain")} !px-3 !py-1 !text-[10px]`}
        onClick={() => retry.run("POST", `/api/bookings/${reference}/notifications`, { notificationId }, "Sent")}
      >
        {retry.busy ? "Sending…" : "Retry"}
      </button>
      {retry.error && <span role="alert" className="text-[12px] text-[#e8907f]">{retry.error}</span>}
      {retry.done && !retry.error && <span role="status" className="text-[12px] text-[#8fcf9d]">{retry.done}</span>}
    </span>
  );
}
