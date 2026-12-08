import { VEHICLE_CATEGORIES } from "@/lib/vehicleCategories";
import type { BookingRecord } from "@/server/repositories/booking.repository";
import type { AlternativeRecord, EventRecord, NotificationRecord, PaymentRecord, QuotationRecord } from "@/server/repositories/workflow.repository";
import RetryNotificationButton from "./RetryNotificationButton";
import { formatDateTime, Panel } from "./ui";

// Read-only panels of the admin booking page. They only present records the services already keep.

const money = (amount: number, currency: string) => `${currency} ${amount.toFixed(2)}`;
const words = (value: string) => value.replace(/_/g, " ").toLowerCase();

const ALT_TONE: Record<string, string> = {
  PENDING: "border-gold/60 text-gold",
  ACCEPTED: "border-[#8fcf9d]/60 text-[#8fcf9d]",
  DECLINED: "border-[#e8907f]/60 text-[#e8907f]",
  SUPERSEDED: "border-cream/25 text-muted",
};
const ALT_LABEL: Record<string, string> = {
  PENDING: "Waiting for the customer",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  SUPERSEDED: "Withdrawn / replaced",
};

function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.8px] whitespace-nowrap uppercase ${tone}`}>{children}</span>;
}

// ---------- Alternative proposals ----------

export function AlternativesPanel({ alternatives, booking }: { alternatives: AlternativeRecord[]; booking: BookingRecord }) {
  if (alternatives.length === 0) return null;
  return (
    <Panel title="Alternative proposals">
      <ul className="grid gap-4 text-[13px]">
        {alternatives.map((alternative) => (
          <li key={alternative.id} className="border-b border-cream/8 pb-4 last:border-0 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Chip tone={ALT_TONE[alternative.responseStatus]}>{ALT_LABEL[alternative.responseStatus]}</Chip>
              <span className="text-[11.5px] text-muted">
                Sent {formatDateTime(alternative.createdAt)}
                {alternative.createdByName ? ` by ${alternative.createdByName}` : ""}
              </span>
            </div>
            <p className="mt-2 whitespace-pre-line text-sand">{alternative.message}</p>
            <dl className="mt-2 grid gap-1">
              {alternative.proposedTravelDate && (
                <div className="grid grid-cols-[100px_1fr] gap-3"><dt className="text-muted">Date</dt><dd className="text-cream">{alternative.proposedTravelDate}</dd></div>
              )}
              {alternative.proposedDestinationName && (
                <div className="grid grid-cols-[100px_1fr] gap-3"><dt className="text-muted">Destination</dt><dd className="text-cream">{alternative.proposedDestinationName}</dd></div>
              )}
              {alternative.proposedVehicleName && (
                <div className="grid grid-cols-[100px_1fr] gap-3">
                  <dt className="text-muted">Vehicle</dt>
                  <dd className="text-cream">
                    {alternative.proposedVehicleName} · {alternative.proposedVehiclePlate}
                    {alternative.proposedVehicleCategory ? ` · ${VEHICLE_CATEGORIES[alternative.proposedVehicleCategory]}` : ""}
                    {alternative.proposedVehicleCapacity ? ` · ${alternative.proposedVehicleCapacity} seats` : ""}
                  </dd>
                </div>
              )}
            </dl>
            {alternative.respondedAt && (
              <p className="mt-2 text-[12px] text-muted">
                Customer {alternative.responseStatus === "ACCEPTED" ? "accepted" : "declined"} on {formatDateTime(alternative.respondedAt)}
                {alternative.responseStatus === "ACCEPTED" ? ". Date and destination were applied to the booking." : ". The original request was kept."}
              </p>
            )}
            {alternative.responseStatus === "PENDING" && booking.status === "ALTERNATIVE_PROPOSED" && (
              <p className="mt-2 text-[12px] text-muted">The customer sees this on their booking page and can accept or decline it.</p>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// ---------- Quotation ----------

const QUOTE_LABEL: Record<string, string> = { SENT: "Sent, awaiting answer", ACCEPTED: "Accepted by the customer", REJECTED: "Declined by the customer", SUPERSEDED: "Replaced by a newer version" };
const QUOTE_TONE: Record<string, string> = {
  SENT: "border-gold/60 text-gold",
  ACCEPTED: "border-[#8fcf9d]/60 text-[#8fcf9d]",
  REJECTED: "border-[#e8907f]/60 text-[#e8907f]",
  SUPERSEDED: "border-cream/25 text-muted",
};

function QuoteDetails({ quotation }: { quotation: QuotationRecord }) {
  const expired = quotation.status === "SENT" && new Date(quotation.validUntil) < new Date();
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={QUOTE_TONE[quotation.status]}>{QUOTE_LABEL[quotation.status]}</Chip>
        {expired && <Chip tone="border-[#e8907f]/60 text-[#e8907f]">Expired</Chip>}
      </div>
      <p className="mt-2 text-[12px] text-muted">
        Valid until {quotation.validUntil.slice(0, 10)}
        {quotation.respondedAt && quotation.status !== "SUPERSEDED" ? ` · customer answered ${formatDateTime(quotation.respondedAt)}` : ""}
      </p>
      <p className="mt-2 whitespace-pre-line text-sand">{quotation.includedServices}</p>
      {quotation.notes && <p className="mt-1 whitespace-pre-line text-[12.5px] text-muted">{quotation.notes}</p>}
    </>
  );
}

export function QuotationPanel({ quotations }: { quotations: QuotationRecord[] }) {
  if (quotations.length === 0) return null;
  const [latest, ...previous] = quotations; // listQuotations returns the newest version first
  return (
    <Panel title="Quotation">
      <div className="text-[13px]">
        <p className="font-serif text-[28px] leading-none text-gold">{money(latest.totalAmount, latest.currency)}</p>
        <p className="mt-1 text-[12px] text-muted">
          Version {latest.version}
          {latest.additionalCharges > 0 ? ` · includes ${money(latest.additionalCharges, latest.currency)} extra charges` : ""}
        </p>
        <div className="mt-3"><QuoteDetails quotation={latest} /></div>
      </div>
      {previous.length > 0 && (
        <details className="mt-4 border-t border-cream/10 pt-3 text-[13px]">
          <summary className="cursor-pointer text-[12px] font-semibold tracking-[1px] text-sand uppercase hover:text-gold">Earlier versions ({previous.length})</summary>
          <ul className="mt-3 grid gap-3">
            {previous.map((quotation) => (
              <li key={quotation.id} className="border-b border-cream/8 pb-3 last:border-0">
                <p className="text-cream">v{quotation.version} · {money(quotation.totalAmount, quotation.currency)} <span className="text-muted">· {formatDateTime(quotation.createdAt)}</span></p>
                <div className="mt-1"><QuoteDetails quotation={quotation} /></div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Panel>
  );
}

// ---------- Payment ----------

const METHOD = (value: string | null) => (value ? words(value) : "—");

export function PaymentPanel({ booking, payments, quotations }: { booking: BookingRecord; payments: PaymentRecord[]; quotations: QuotationRecord[] }) {
  const accepted = quotations.find((quotation) => quotation.status === "ACCEPTED");
  const open = payments.find((payment) => payment.status === "PENDING" || payment.status === "RECEIVED");
  // Nothing to show before a quotation exists
  if (!accepted && payments.length === 0 && booking.quotedAmount === null) return null;
  const received = payments.filter((payment) => payment.status === "RECEIVED").reduce((sum, payment) => sum + (payment.amountReceived ?? 0), 0);
  const verified = open?.status === "RECEIVED" ? open : null;

  const rows: [string, string][] = [
    ["Quoted", booking.quotedAmount === null ? "—" : money(booking.quotedAmount, booking.currency)],
    ["Expected payment", open ? money(open.expectedAmount, open.currency) : accepted ? money(accepted.totalAmount, accepted.currency) : "—"],
    ["Received", received > 0 ? money(received, booking.currency) : "Nothing received yet"],
    ["Payment status", words(booking.paymentStatus)],
    [
      "Verification",
      verified
        ? `Verified by ${verified.verifiedByName ?? "an admin"} on ${verified.verifiedAt ? formatDateTime(verified.verifiedAt) : "—"}`
        : open?.status === "PENDING"
          ? "Awaiting verification by an admin"
          : "Not started",
    ],
  ];

  return (
    <Panel title="Payment">
      <dl className="grid gap-2 text-[13px]">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[130px_1fr] gap-3">
            <dt className="text-muted">{label}</dt>
            <dd className="text-cream">{value}</dd>
          </div>
        ))}
      </dl>
      {payments.length > 0 && (
        <div className="mt-4 border-t border-cream/10 pt-3">
          <p className="mb-2 text-[11px] font-semibold tracking-[1.4px] text-muted uppercase">Payment history</p>
          <ul className="grid gap-3 text-[13px]">
            {payments.map((payment) => (
              <li key={payment.id} className="border-b border-cream/8 pb-3 last:border-0 last:pb-0">
                <span className="text-cream">{money(payment.expectedAmount, payment.currency)}</span>{" "}
                <span className="text-muted">({words(payment.status)}) · requested {formatDateTime(payment.createdAt)}</span>
                {payment.status === "RECEIVED" && (
                  <div className="text-sand">
                    {payment.amountReceived !== null ? `${money(payment.amountReceived, payment.currency)} · ` : ""}
                    {METHOD(payment.method)} · ref {payment.paymentReference ?? "—"} · verified by {payment.verifiedByName} on {payment.verifiedAt && formatDateTime(payment.verifiedAt)}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

// ---------- Activity history ----------

const EVENT_LABEL: Record<string, string> = {
  BOOKING_CREATED: "Booking created",
  BOOKING_UPDATED: "Details edited",
  BOOKING_REVIEWED: "Review started",
  STATUS_CHANGED: "Status changed",
  BOOKING_CANCELLED: "Booking cancelled",
  BOOKING_DELETED: "Booking deleted",
  RESOURCES_ASSIGNED: "Vehicle / driver assigned",
  ALTERNATIVE_PROPOSED: "Alternative proposed",
  ALTERNATIVE_ACCEPTED: "Customer accepted the alternative",
  ALTERNATIVE_DECLINED: "Customer declined the alternative",
  QUOTATION_CREATED: "Quotation sent",
  QUOTATION_REVISED: "Quotation revised",
  QUOTATION_ACCEPTED: "Customer accepted the quotation",
  QUOTATION_REJECTED: "Customer declined the quotation",
  PAYMENT_INSTRUCTIONS_SENT: "Payment instructions sent",
  PAYMENT_RECEIVED: "Payment verified",
  BOOKING_CONFIRMED: "Booking confirmed",
  BOOKING_SCHEDULED: "Trip scheduled",
};

const NOTE_TONE: Record<string, string> = { SENT: "text-[#8fcf9d]", FAILED: "text-[#e8907f]", SKIPPED: "text-muted", PENDING: "text-gold" };

type Entry =
  | { kind: "event"; at: string; event: EventRecord }
  | { kind: "notification"; at: string; notification: NotificationRecord };

// Booking events and notification attempts on one timeline, newest first
export function ActivityPanel({ reference, events, notifications }: { reference: string; events: EventRecord[]; notifications: NotificationRecord[] }) {
  const entries: Entry[] = [
    ...events.map((event): Entry => ({ kind: "event", at: event.createdAt, event })),
    ...notifications.map((notification): Entry => ({ kind: "notification", at: notification.lastAttemptAt ?? notification.createdAt, notification })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const failed = notifications.filter((notification) => notification.status === "FAILED").length;

  return (
    <Panel title="Activity history">
      {failed > 0 && (
        <p role="status" className="mb-4 rounded-[4px] border border-[#e8907f]/40 px-3 py-2 text-[12.5px] text-[#e8907f]">
          {failed} notification{failed === 1 ? "" : "s"} could not be delivered. Use Retry on the entry below; the booking itself is unaffected.
        </p>
      )}
      <ol className="grid gap-3">
        {entries.map((entry) =>
          entry.kind === "event" ? (
            <li key={`e-${entry.event.id}`} className="border-l border-gold/40 pl-3 text-[13px]">
              <span className="text-cream">{EVENT_LABEL[entry.event.type] ?? words(entry.event.type)}</span>
              {entry.event.toStatus && <span className="text-muted"> → {words(entry.event.toStatus)}</span>}
              {entry.event.message && <div className="text-sand">{entry.event.message}</div>}
              <div className="text-[11.5px] text-muted">{formatDateTime(entry.event.createdAt)} · {entry.event.actorName ?? entry.event.actorType.toLowerCase()}</div>
            </li>
          ) : (
            <li key={`n-${entry.notification.id}`} className="border-l border-cream/15 pl-3 text-[12.5px]">
              <span className="text-sand">
                {entry.notification.channel.toLowerCase()} · {words(entry.notification.template)} →{" "}
                <span className={NOTE_TONE[entry.notification.status]}>{entry.notification.status.toLowerCase()}</span>
              </span>
              {entry.notification.error && <div className="text-muted">{entry.notification.error}</div>}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted">
                <span>
                  {formatDateTime(entry.at)}
                  {entry.notification.recipient ? ` · to ${entry.notification.recipient}` : ""}
                  {entry.notification.attempts > 1 ? ` · ${entry.notification.attempts} attempts` : ""}
                </span>
                {entry.notification.retryable && <RetryNotificationButton reference={reference} notificationId={entry.notification.id} />}
              </div>
            </li>
          ),
        )}
      </ol>
    </Panel>
  );
}
