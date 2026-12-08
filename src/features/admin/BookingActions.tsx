"use client";

import type { FormEvent } from "react";
import { adminButton, adminField, Panel } from "./ui";
import { useAdminAction } from "./useAdminAction";

export type ActionProps = {
  destinations: { id: string; name: string }[];
  // Active vehicles with enough seats, any category: what an alternative may suggest
  proposableVehicles: { id: string; label: string }[];
  reference: string;
  status: string;
  paymentStatus: string;
  currency: string;
  expectedAmount: number | null;
};

function Feedback({ error, done }: { error: string; done: string }) {
  return (
    <>
      {error && <p role="alert" className="mt-3 text-[13px] text-[#e8907f]">{error}</p>}
      {done && !error && <p role="status" className="mt-3 text-[13px] text-[#8fcf9d]">{done}</p>}
    </>
  );
}

const number = (form: FormData, key: string) => Number(form.get(key));
const text = (form: FormData, key: string) => String(form.get(key) ?? "");

// The actions that are valid for the booking's current status. Which panels appear depends on the status, but the
// server enforces the same rules (status transitions, quotation and payment services), so a hidden action is also refused there.
export default function BookingActions(props: ActionProps) {
  const { reference, status } = props;
  const api = `/api/bookings/${reference}`;
  const review = useAdminAction();
  const alternative = useAdminAction();
  const withdraw = useAdminAction();
  const quote = useAdminAction();
  const instructions = useAdminAction();
  const received = useAdminAction();
  const confirm = useAdminAction();
  const complete = useAdminAction();
  const close = useAdminAction();

  const open = !["CANCELLED", "COMPLETED"].includes(status);
  const canQuote = ["UNDER_REVIEW", "ALTERNATIVE_PROPOSED", "QUOTED"].includes(status);

  const submitQuote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    quote.run("POST", `${api}/quotation`, {
      amount: number(form, "amount"),
      additionalCharges: number(form, "additionalCharges") || 0,
      currency: text(form, "currency") || "EUR",
      includedServices: text(form, "includedServices"),
      notes: text(form, "notes"),
      validDays: number(form, "validDays") || 7,
    }, "Quotation sent to the customer");
  };

  return (
    <div className="grid gap-5">
      {status === "PENDING" && (
        <Panel title="Start review">
          <p className="mb-3 text-[13px] text-sand">New request. Start the review to check availability and prepare a quotation.</p>
          <button type="button" disabled={review.busy} className={adminButton()} onClick={() => review.run("PATCH", `${api}/status`, { status: "UNDER_REVIEW" }, "Review started")}>
            Start review
          </button>
          <Feedback {...review} />
        </Panel>
      )}

      {status === "UNDER_REVIEW" && (
        <Panel title="Suggest an alternative">
          <p className="mb-3 text-[13px] text-sand">Use this when the request cannot be met as asked. The customer accepts or declines on their booking page; nothing changes until they answer.</p>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              alternative.run("POST", `${api}/alternative`, {
                message: text(form, "message"),
                proposedTravelDate: text(form, "proposedTravelDate") || undefined,
                proposedDestination: text(form, "proposedDestination") || undefined,
                proposedVehicleId: text(form, "proposedVehicleId") || undefined,
              }, "Alternative sent to the customer");
            }}
          >
            <textarea name="message" required rows={3} minLength={5} placeholder="Message to the customer: explain what you suggest and why" aria-label="Message to the customer" className={adminField} />
            <div className="grid gap-3 md:grid-cols-3">
              <input name="proposedTravelDate" type="date" className={adminField} aria-label="Proposed date" />
              <select name="proposedDestination" className={adminField} aria-label="Proposed destination" defaultValue="">
                <option value="">Same destination</option>
                {props.destinations.map((destination) => <option key={destination.id} value={destination.id}>{destination.name}</option>)}
              </select>
              <select name="proposedVehicleId" className={adminField} aria-label="Proposed vehicle" defaultValue="">
                <option value="">No vehicle change</option>
                {props.proposableVehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.label}</option>)}
              </select>
            </div>
            <p className="text-[12px] text-muted">Pick at least one change. A proposed vehicle is only assigned if the customer accepts and it is still free on the travel date.</p>
            <div><button type="submit" disabled={alternative.busy} className={adminButton("plain")}>Send alternative</button></div>
          </form>
          <Feedback {...alternative} />
        </Panel>
      )}

      {status === "ALTERNATIVE_PROPOSED" && (
        <Panel title="Waiting for the customer">
          <p className="text-[13px] text-sand">The proposal and its status are shown under Alternative proposals. Once the customer answers, the booking returns to review automatically. You can also withdraw the proposal or go straight to a quotation below.</p>
          <button type="button" disabled={withdraw.busy} className={`${adminButton("plain")} mt-3`} onClick={() => withdraw.run("PATCH", `${api}/status`, { status: "UNDER_REVIEW", note: "Alternative withdrawn" }, "Proposal withdrawn. The booking is back under review.")}>
            Withdraw proposal
          </button>
          <Feedback {...withdraw} />
        </Panel>
      )}

      {canQuote && (
        <Panel title={status === "QUOTED" ? "Revise quotation" : "Prepare quotation"}>
          {status === "QUOTED" && <p className="mb-3 text-[13px] text-sand">The customer has the quotation shown under Quotation. Sending a revision replaces it; the earlier version stays in the history.</p>}
          <form className="grid gap-3" onSubmit={submitQuote}>
            <div className="grid gap-3 md:grid-cols-4">
              <input name="amount" type="number" step="0.01" min="0.01" required placeholder="Amount" aria-label="Amount" className={adminField} />
              <input name="additionalCharges" type="number" step="0.01" min="0" placeholder="Extra charges" aria-label="Additional charges" className={adminField} />
              <input name="currency" defaultValue={props.currency} maxLength={3} aria-label="Currency" className={adminField} />
              <input name="validDays" type="number" min="1" max="60" defaultValue={7} aria-label="Valid for (days)" className={adminField} />
            </div>
            <textarea name="includedServices" required rows={3} minLength={3} placeholder="Included services" className={adminField} />
            <textarea name="notes" rows={2} placeholder="Notes (optional)" className={adminField} />
            <div><button type="submit" disabled={quote.busy} className={adminButton()}>{status === "QUOTED" ? "Send revised quotation" : "Send quotation"}</button></div>
          </form>
          <Feedback {...quote} />
        </Panel>
      )}

      {["QUOTE_ACCEPTED", "PAYMENT_PENDING"].includes(status) && (
        <Panel title={status === "PAYMENT_PENDING" ? "Re-send payment instructions" : "Send payment instructions"}>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              instructions.run("POST", `${api}/payment`, { action: "SEND_INSTRUCTIONS", instructions: text(form, "instructions") }, "Payment instructions sent");
            }}
          >
            <textarea name="instructions" required rows={4} minLength={10} placeholder="Bank details / MB Way number and how to reference the payment" className={adminField} />
            <div><button type="submit" disabled={instructions.busy} className={adminButton()}>Send instructions</button></div>
          </form>
          <Feedback {...instructions} />
        </Panel>
      )}

      {status === "PAYMENT_PENDING" && (
        <Panel title="Verify payment">
          <p className="mb-3 text-[13px] text-sand">
            Record a payment only after you have checked the money arrived. Expected amount: <strong className="text-cream">{props.currency} {props.expectedAmount?.toFixed(2)}</strong>.
          </p>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              received.run("POST", `${api}/payment`, {
                action: "RECORD_RECEIVED",
                method: text(form, "method"),
                amount: number(form, "amount"),
                paymentReference: text(form, "paymentReference"),
                notes: text(form, "notes"),
                verified: form.get("verified") === "on",
              }, "Payment recorded");
            }}
          >
            <div className="grid gap-3 md:grid-cols-3">
              <select name="method" required className={adminField} aria-label="Method" defaultValue="BANK_TRANSFER">
                <option value="BANK_TRANSFER">Bank transfer</option>
                <option value="MBWAY">MB Way</option>
                <option value="CASH">Cash</option>
                <option value="CARD_TERMINAL">Card terminal</option>
                <option value="OTHER">Other</option>
              </select>
              <input name="amount" type="number" step="0.01" min="0.01" required defaultValue={props.expectedAmount ?? undefined} aria-label="Amount received" className={adminField} />
              <input name="paymentReference" placeholder="Payment reference" aria-label="Payment reference" className={adminField} />
            </div>
            <input name="notes" placeholder="Notes (optional)" aria-label="Notes" className={adminField} />
            <label className="flex items-start gap-2 text-[13px] text-sand">
              <input type="checkbox" name="verified" required className="mt-1" />
              I have verified that this payment was received.
            </label>
            <div><button type="submit" disabled={received.busy} className={adminButton()}>Mark payment received</button></div>
          </form>
          <Feedback {...received} />
        </Panel>
      )}

      {status === "PAYMENT_RECEIVED" && (
        <Panel title="Confirm booking">
          <p className="mb-3 text-[13px] text-sand">Payment is verified. Confirming needs a vehicle and a driver (assign them under Vehicle &amp; driver), schedules the trip and notifies the customer.</p>
          <button type="button" disabled={confirm.busy} className={adminButton()} onClick={() => confirm.run("POST", `${api}/confirm`, undefined, "Booking confirmed and scheduled")}>
            Confirm booking
          </button>
          <Feedback {...confirm} />
        </Panel>
      )}

      {status === "SCHEDULED" && (
        <Panel title="Complete trip">
          <p className="mb-3 text-[13px] text-sand">The trip is scheduled. Mark it completed once it has taken place; this closes the booking.</p>
          <button type="button" disabled={complete.busy} className={adminButton()} onClick={() => complete.run("PATCH", `${api}/status`, { status: "COMPLETED" }, "Marked as completed")}>
            Mark completed
          </button>
          <Feedback {...complete} />
        </Panel>
      )}

      {open && (
        <Panel title="Cancel booking">
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              if (!window.confirm("Cancel this booking? The customer will be notified.")) return;
              close.run("PATCH", `${api}/status`, { status: "CANCELLED", note: text(form, "note") || undefined }, "Booking cancelled");
            }}
          >
            <input name="note" placeholder="Cancellation reason" aria-label="Cancellation reason" className={adminField} />
            <div><button type="submit" disabled={close.busy} className={adminButton("danger")}>Cancel booking</button></div>
          </form>
          <Feedback {...close} />
        </Panel>
      )}
    </div>
  );
}
