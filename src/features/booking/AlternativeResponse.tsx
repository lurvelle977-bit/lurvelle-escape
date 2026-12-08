"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClasses } from "@/components/ui/Button";

// Accept / decline buttons for an alternative. Only the decision and the proposal id are sent; what the proposal
// changes always comes from the server's stored record.
export default function AlternativeResponse({ reference, token, alternativeId }: { reference: string; token: string; alternativeId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"ACCEPT" | "DECLINE" | null>(null);
  const [error, setError] = useState("");

  const respond = async (decision: "ACCEPT" | "DECLINE") => {
    if (busy) return;
    if (decision === "DECLINE" && !window.confirm("Decline this alternative? Your original request stays as it was and we will continue from there.")) return;
    setBusy(decision);
    setError("");
    try {
      const response = await fetch(`/api/bookings/${reference}/alternative/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, alternativeId, decision }),
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.ok) {
        router.refresh();
        return;
      }
      setError(result?.error?.message ?? "Something went wrong. Please try again.");
      // The proposal may have been answered or replaced in the meantime: show the current state
      if (response.status === 409) router.refresh();
    } catch {
      setError("We could not reach the server. Please try again.");
    }
    setBusy(null);
  };

  return (
    <div className="mt-6">
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" disabled={busy !== null} onClick={() => respond("ACCEPT")} className={buttonClasses("gold", "px-8 py-[15px] disabled:cursor-wait disabled:opacity-60")}>
          {busy === "ACCEPT" ? "Accepting…" : "Accept alternative"}
        </button>
        <button type="button" disabled={busy !== null} onClick={() => respond("DECLINE")} className={buttonClasses("light", "px-8 py-[15px] disabled:cursor-wait disabled:opacity-60")}>
          {busy === "DECLINE" ? "Declining…" : "Decline alternative"}
        </button>
      </div>
      <p className="mt-3 text-[12px] leading-[1.7] text-muted">Accepting does not confirm your booking or ask for payment. We will prepare your quotation next.</p>
      {error && (
        <p role="alert" className="mt-3 text-[13px] text-[#e8907f]">
          {error}
        </p>
      )}
    </div>
  );
}
