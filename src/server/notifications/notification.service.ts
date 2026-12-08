import { after } from "next/server";
import { VEHICLE_CATEGORIES } from "@/lib/vehicleCategories";
import { db } from "../db/pool";
import { customerToken } from "../auth/tokens";
import { env } from "../env";
import { AppError, invalidState, notFound } from "../http/errors";
import type { BookingRecord } from "../repositories/booking.repository";
import {
  claimNotification,
  claimRetry,
  finishNotification,
  notificationExists,
  type AlternativeRecord,
  type NotificationOutcome,
  type NotificationPayload,
  type QuotationRecord,
} from "../repositories/workflow.repository";
import { sendEmail, sendWhatsAppTemplate, type SendResult } from "./providers";
import { templates, type BookingFacts, type Email } from "./templates";

// Notifications run after the response is sent and after the database transaction has committed.
// A failure is logged (never thrown), so it can never roll back or duplicate a booking.
//
// Every message is claimed in notification_log under a delivery key (channel + template + the thing it is about)
// BEFORE it is sent. A second attempt for the same key is ignored, so a retried request or a refreshed page never
// sends the customer a duplicate. A FAILED message keeps its payload and an admin can re-send it unchanged.

function background(job: () => Promise<void>) {
  const safe = () =>
    job().catch((error) => console.error("[notify] job crashed", error));
  try {
    after(safe);
  } catch {
    // Not inside a request (scripts, tests): just run it
    void safe();
  }
}

const customerLink = (b: BookingRecord) => `${env.siteUrl}/booking/${b.reference}?t=${customerToken(b.reference)}`;
const adminLink = (b: BookingRecord) => `${env.siteUrl}/admin/bookings/${b.reference}`;
const money = (amount: number, currency: string) => `${currency} ${amount.toFixed(2)}`;

function facts(b: BookingRecord): BookingFacts {
  return {
    reference: b.reference,
    bookingType: b.bookingType,
    destination: b.destinationName ?? b.customDestination ?? "—",
    travelDate: b.travelDate,
    pickupLocation: b.pickupLocation,
    passengers: b.passengers,
    notes: b.notes,
    customerName: b.customer.name,
    customerEmail: b.customer.email,
    customerWhatsapp: b.customer.whatsapp,
  };
}

function toOutcome(result: SendResult): NotificationOutcome {
  if (result.status === "SENT") return { status: "SENT", providerId: result.providerId };
  if (result.status === "FAILED") return { status: "FAILED", error: result.error };
  return { status: "SKIPPED", error: result.reason };
}

// Hands a stored payload to the matching provider
function send(payload: NotificationPayload): Promise<SendResult> {
  return payload.kind === "EMAIL"
    ? sendEmail({ to: payload.to, subject: payload.subject, html: payload.html, text: payload.text })
    : sendWhatsAppTemplate({ to: payload.to, template: payload.template, params: payload.params });
}

async function dispatch(
  b: BookingRecord,
  channel: "EMAIL" | "WHATSAPP",
  template: string,
  recipient: string | null,
  entityId: string,
  payload: NotificationPayload | null,
) {
  let logId: string | null = null;
  try {
    logId = await claimNotification(db, { bookingId: b.id, channel, template, recipient, deliveryKey: `${channel}:${template}:${entityId}`, payload });
    // Already logged for this key: this is a repeat of a message that was handled, so do nothing
    if (logId === null) return;
  } catch (error) {
    // The log is unavailable. Still try to deliver: the customer matters more than the audit row.
    console.error("[notify] could not write notification log", error);
  }
  const outcome: NotificationOutcome = payload ? toOutcome(await send(payload)) : { status: "SKIPPED", error: "No recipient number" };
  if (outcome.status === "FAILED") console.error(`[notify] ${channel} ${template} for ${b.reference} failed: ${outcome.error}`);
  if (!logId) return;
  try {
    await finishNotification(db, logId, outcome);
  } catch (error) {
    console.error("[notify] could not update notification log", error);
  }
}

const email = (b: BookingRecord, template: string, to: string[], entityId: string, message: Email) =>
  dispatch(b, "EMAIL", template, to.join(", ") || null, entityId, { kind: "EMAIL", to, ...message });

function whatsapp(b: BookingRecord, template: Extract<NotificationPayload, { kind: "WHATSAPP" }>["template"], to: string | undefined, entityId: string, params: string[]) {
  return dispatch(b, "WHATSAPP", template, to ?? null, entityId, to ? { kind: "WHATSAPP", to, template, params } : null);
}

// Re-sends a FAILED or SKIPPED message exactly as it was first built. Runs inside the admin's request so the admin
// sees the real outcome; the booking itself is never touched.
export async function retryNotification(bookingId: string, notificationId: string): Promise<{ status: string; error: string | null }> {
  const payload = await claimRetry(db, bookingId, notificationId);
  if (!payload) {
    if (!(await notificationExists(db, bookingId, notificationId))) throw notFound("Notification");
    throw invalidState("This notification cannot be retried (it was already sent, is being sent, or was logged before retries existed).");
  }
  const outcome = toOutcome(await send(payload));
  await finishNotification(db, notificationId, outcome);
  if (outcome.status === "FAILED") throw new AppError("INTERNAL", `Still could not deliver it: ${outcome.error}`);
  return { status: outcome.status, error: outcome.error ?? null };
}

// What an alternative changes, as label/value rows for an email
export function describeAlternative(b: BookingRecord, alt: AlternativeRecord): [string, string][] {
  const rows: [string, string][] = [];
  if (alt.proposedTravelDate) rows.push(["Travel date", `${b.travelDate} → ${alt.proposedTravelDate}`]);
  if (alt.proposedDestinationName) rows.push(["Destination", `${b.destinationName ?? b.customDestination ?? "—"} → ${alt.proposedDestinationName}`]);
  if (alt.proposedVehicleName) {
    rows.push(["Vehicle", `${alt.proposedVehicleName}${alt.proposedVehicleCategory ? ` (${VEHICLE_CATEGORIES[alt.proposedVehicleCategory]})` : ""}`]);
  }
  return rows;
}

export function notifyBookingCreated(b: BookingRecord) {
  background(async () => {
    const f = facts(b);
    await email(b, "admin_new_booking", env.email.adminRecipients, b.id, templates.adminNewBooking(f, adminLink(b)));
    await email(b, "customer_received", [b.customer.email], b.id, templates.customerReceived(f));
    await whatsapp(b, "NEW_BOOKING", env.whatsapp.adminNumber, b.id, [b.reference, b.bookingType === "TOUR_PACKAGE" ? "Tour package" : "Vehicle / ride", f.destination, b.travelDate, b.customer.name]);
  });
}

export function notifyAlternative(b: BookingRecord, alt: AlternativeRecord) {
  background(() => email(b, "customer_alternative", [b.customer.email], alt.id, templates.alternative(facts(b), alt.message, describeAlternative(b, alt), customerLink(b))));
}

// The customer accepted or declined an alternative; tell the admin. `notes` lists anything that could not be applied.
// `b` must be the booking as it was BEFORE the answer, so the email can show "old → new".
export function notifyAlternativeResponse(b: BookingRecord, alt: AlternativeRecord, accepted: boolean, notes: string[]) {
  background(() =>
    email(
      b,
      accepted ? "admin_alternative_accepted" : "admin_alternative_declined",
      env.email.adminRecipients,
      alt.id,
      templates.alternativeResponse(facts(b), accepted, describeAlternative(b, alt), notes, adminLink(b)),
    ),
  );
}

export function notifyQuotation(b: BookingRecord, q: QuotationRecord) {
  background(async () => {
    const total = money(q.totalAmount, q.currency);
    const validUntil = q.validUntil.slice(0, 10);
    await email(b, "customer_quotation", [b.customer.email], q.id, templates.quotation(facts(b), { total, included: q.includedServices, notes: q.notes, validUntil }, customerLink(b)));
    await whatsapp(b, "QUOTATION", b.customer.whatsapp, q.id, [b.reference, total, customerLink(b)]);
  });
}

export function notifyQuoteResponse(b: BookingRecord, accepted: boolean, quotationId: string) {
  background(async () => {
    const f = facts(b);
    if (accepted) {
      await email(b, "admin_quote_accepted", env.email.adminRecipients, quotationId, templates.quoteAccepted(f, adminLink(b)));
      await email(b, "customer_quote_accepted", [b.customer.email], quotationId, templates.customerQuoteAccepted(f));
    } else {
      await email(b, "admin_quote_rejected", env.email.adminRecipients, quotationId, templates.quoteRejected(f, adminLink(b)));
    }
  });
}

export function notifyPaymentInstructions(b: BookingRecord, amount: number, instructions: string, paymentId: string) {
  background(async () => {
    const due = money(amount, b.currency);
    await email(b, "customer_payment_instructions", [b.customer.email], paymentId, templates.paymentInstructions(facts(b), due, instructions));
    await whatsapp(b, "PAYMENT", b.customer.whatsapp, paymentId, [b.reference, due, instructions]);
  });
}

export function notifyConfirmed(b: BookingRecord) {
  background(async () => {
    const vehicle = b.vehicleName ? `${b.vehicleName} (${b.vehiclePlate})` : null;
    await email(b, "customer_confirmation", [b.customer.email], b.id, templates.confirmation(facts(b), { vehicle, driver: b.driverName }));
    await whatsapp(b, "CONFIRMED", b.customer.whatsapp, b.id, [b.reference, b.travelDate, b.pickupLocation]);
  });
}

export function notifyCancelled(b: BookingRecord, reason: string | null) {
  background(() => email(b, "customer_cancellation", [b.customer.email], b.id, templates.cancellation(facts(b), reason)));
}
