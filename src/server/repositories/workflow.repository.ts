import type { VehicleCategory } from "@/lib/vehicleCategories";
import type { Queryable } from "../db/pool";

// ---------- Activity history ----------

export type EventInput = {
  bookingId: string;
  type: string;
  actor: { type: "CUSTOMER" | "ADMIN" | "SYSTEM"; id?: string };
  fromStatus?: string | null;
  toStatus?: string | null;
  message?: string | null;
  metadata?: Record<string, unknown>;
};

export async function addEvent(client: Queryable, event: EventInput) {
  await client.query(
    // clock_timestamp() (not the transaction's now()) so events written in one transaction keep the order they happened in
    `INSERT INTO booking_events (booking_id, event_type, from_status, to_status, actor_type, actor_id, message, metadata, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, clock_timestamp())`,
    [
      event.bookingId,
      event.type,
      event.fromStatus ?? null,
      event.toStatus ?? null,
      event.actor.type,
      event.actor.id ?? null,
      event.message ?? null,
      event.metadata ? JSON.stringify(event.metadata) : null,
    ],
  );
}

export type EventRecord = {
  id: string;
  type: string;
  fromStatus: string | null;
  toStatus: string | null;
  actorType: string;
  actorName: string | null;
  message: string | null;
  createdAt: string;
};

export async function listEvents(client: Queryable, bookingId: string): Promise<EventRecord[]> {
  const { rows } = await client.query(
    `SELECT e.id, e.event_type, e.from_status, e.to_status, e.actor_type, a.name AS actor_name, e.message, e.created_at
     FROM booking_events e LEFT JOIN admin_users a ON a.id = e.actor_id
     WHERE e.booking_id = $1 ORDER BY e.created_at, e.id`,
    [bookingId],
  );
  return rows.map((row) => ({
    id: row.id,
    type: row.event_type,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    actorType: row.actor_type,
    actorName: row.actor_name,
    message: row.message,
    createdAt: row.created_at.toISOString(),
  }));
}

// ---------- Alternatives ----------

export type AlternativeResponse = "PENDING" | "ACCEPTED" | "DECLINED" | "SUPERSEDED";

export type AlternativeRecord = {
  id: string;
  bookingId: string;
  message: string;
  proposedTravelDate: string | null;
  proposedDestinationId: string | null;
  proposedDestinationName: string | null;
  proposedVehicleId: string | null;
  proposedVehicleName: string | null;
  proposedVehiclePlate: string | null;
  proposedVehicleCategory: VehicleCategory | null;
  proposedVehicleCapacity: number | null;
  responseStatus: AlternativeResponse;
  respondedAt: string | null;
  createdByName: string | null;
  createdAt: string;
};

const ALTERNATIVE_SELECT = `
  SELECT a.*, to_char(a.proposed_travel_date, 'YYYY-MM-DD') AS proposed_date,
         d.name AS destination_name, v.name AS vehicle_name, v.plate AS vehicle_plate,
         v.category AS vehicle_category, v.passenger_capacity AS vehicle_capacity, u.name AS created_by_name
  FROM booking_alternatives a
  LEFT JOIN destinations d ON d.id = a.proposed_destination_id
  LEFT JOIN vehicles v ON v.id = a.proposed_vehicle_id
  LEFT JOIN admin_users u ON u.id = a.created_by`;

function toAlternative(r: Record<string, unknown>): AlternativeRecord {
  return {
    id: r.id as string,
    bookingId: r.booking_id as string,
    message: r.message as string,
    proposedTravelDate: (r.proposed_date as string | null) ?? null,
    proposedDestinationId: (r.proposed_destination_id as string | null) ?? null,
    proposedDestinationName: (r.destination_name as string | null) ?? null,
    proposedVehicleId: (r.proposed_vehicle_id as string | null) ?? null,
    proposedVehicleName: (r.vehicle_name as string | null) ?? null,
    proposedVehiclePlate: (r.vehicle_plate as string | null) ?? null,
    proposedVehicleCategory: (r.vehicle_category as VehicleCategory | null) ?? null,
    proposedVehicleCapacity: (r.vehicle_capacity as number | null) ?? null,
    responseStatus: r.response_status as AlternativeResponse,
    respondedAt: r.responded_at ? (r.responded_at as Date).toISOString() : null,
    createdByName: (r.created_by_name as string | null) ?? null,
    createdAt: (r.created_at as Date).toISOString(),
  };
}

export async function addAlternative(
  client: Queryable,
  input: { bookingId: string; message: string; date?: string; vehicleId?: string; destinationId?: string; adminId: string },
): Promise<string> {
  const { rows } = await client.query(
    `INSERT INTO booking_alternatives (booking_id, message, proposed_travel_date, proposed_vehicle_id, proposed_destination_id, created_by)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [input.bookingId, input.message, input.date ?? null, input.vehicleId ?? null, input.destinationId ?? null, input.adminId],
  );
  return rows[0].id as string;
}

// Newest first: every proposal ever made for the booking, with the customer's answer
export async function listAlternatives(client: Queryable, bookingId: string): Promise<AlternativeRecord[]> {
  const { rows } = await client.query(`${ALTERNATIVE_SELECT} WHERE a.booking_id = $1 ORDER BY a.created_at DESC, a.id DESC`, [bookingId]);
  return rows.map(toAlternative);
}

export async function pendingAlternative(client: Queryable, bookingId: string): Promise<AlternativeRecord | null> {
  const { rows } = await client.query(`${ALTERNATIVE_SELECT} WHERE a.booking_id = $1 AND a.response_status = 'PENDING'`, [bookingId]);
  return rows[0] ? toAlternative(rows[0]) : null;
}

// lock=true takes a row lock so two answers to the same proposal run one at a time
export async function getAlternative(client: Queryable, id: string, lock = false): Promise<AlternativeRecord | null> {
  const { rows } = await client.query(`${ALTERNATIVE_SELECT} WHERE a.id = $1 ${lock ? "FOR UPDATE OF a" : ""}`, [id]);
  return rows[0] ? toAlternative(rows[0]) : null;
}

// A proposal that is replaced, withdrawn or overtaken (booking cancelled or quoted) can no longer be answered
export async function supersedePendingAlternatives(client: Queryable, bookingId: string) {
  await client.query("UPDATE booking_alternatives SET response_status = 'SUPERSEDED' WHERE booking_id = $1 AND response_status = 'PENDING'", [bookingId]);
}

export async function respondToAlternative(client: Queryable, id: string, status: "ACCEPTED" | "DECLINED") {
  await client.query("UPDATE booking_alternatives SET response_status = $2, responded_at = now() WHERE id = $1", [id, status]);
}

// Every status the booking has ever been in, for the progress indicator (a cancelled booking shows how far it got)
export async function reachedStatuses(client: Queryable, bookingId: string): Promise<string[]> {
  const { rows } = await client.query("SELECT DISTINCT to_status FROM booking_events WHERE booking_id = $1 AND to_status IS NOT NULL", [bookingId]);
  return rows.map((row) => row.to_status as string);
}

// ---------- Quotations ----------

export type QuotationRecord = {
  id: string;
  bookingId: string;
  version: number;
  baseAmount: number;
  additionalCharges: number;
  totalAmount: number;
  currency: string;
  includedServices: string;
  notes: string | null;
  validUntil: string;
  status: "SENT" | "ACCEPTED" | "REJECTED" | "SUPERSEDED";
  createdAt: string;
  respondedAt: string | null;
};

function toQuotation(row: Record<string, unknown>): QuotationRecord {
  const r = row as Record<string, unknown>;
  return {
    id: r.id as string,
    bookingId: r.booking_id as string,
    version: r.version as number,
    baseAmount: Number(r.base_amount),
    additionalCharges: Number(r.additional_charges),
    totalAmount: Number(r.total_amount),
    currency: r.currency as string,
    includedServices: r.included_services as string,
    notes: r.notes as string | null,
    validUntil: (r.valid_until as Date).toISOString(),
    status: r.status as QuotationRecord["status"],
    createdAt: (r.created_at as Date).toISOString(),
    respondedAt: r.responded_at ? (r.responded_at as Date).toISOString() : null,
  };
}

export async function listQuotations(client: Queryable, bookingId: string): Promise<QuotationRecord[]> {
  const { rows } = await client.query("SELECT * FROM booking_quotations WHERE booking_id = $1 ORDER BY version DESC", [bookingId]);
  return rows.map(toQuotation);
}

export async function liveQuotation(client: Queryable, bookingId: string, lock = false): Promise<QuotationRecord | null> {
  const { rows } = await client.query(
    `SELECT * FROM booking_quotations WHERE booking_id = $1 AND status = 'SENT' ${lock ? "FOR UPDATE" : ""}`,
    [bookingId],
  );
  return rows[0] ? toQuotation(rows[0]) : null;
}

export async function acceptedQuotation(client: Queryable, bookingId: string): Promise<QuotationRecord | null> {
  const { rows } = await client.query("SELECT * FROM booking_quotations WHERE booking_id = $1 AND status = 'ACCEPTED'", [bookingId]);
  return rows[0] ? toQuotation(rows[0]) : null;
}

export async function supersedeLiveQuotation(client: Queryable, bookingId: string) {
  await client.query("UPDATE booking_quotations SET status = 'SUPERSEDED', responded_at = now() WHERE booking_id = $1 AND status = 'SENT'", [bookingId]);
}

export async function insertQuotation(
  client: Queryable,
  input: {
    bookingId: string;
    baseAmount: number;
    additionalCharges: number;
    currency: string;
    includedServices: string;
    notes: string | null;
    validDays: number;
    adminId: string;
  },
): Promise<QuotationRecord> {
  const { rows } = await client.query(
    `INSERT INTO booking_quotations (booking_id, version, base_amount, additional_charges, currency, included_services, notes, valid_until, created_by)
     VALUES ($1, COALESCE((SELECT max(version) FROM booking_quotations WHERE booking_id = $1), 0) + 1, $2, $3, $4, $5, $6,
             now() + make_interval(days => $7), $8)
     RETURNING *`,
    [input.bookingId, input.baseAmount, input.additionalCharges, input.currency, input.includedServices, input.notes, input.validDays, input.adminId],
  );
  return toQuotation(rows[0]);
}

export async function respondToQuotation(client: Queryable, id: string, status: "ACCEPTED" | "REJECTED") {
  await client.query("UPDATE booking_quotations SET status = $2, responded_at = now() WHERE id = $1", [id, status]);
}

// ---------- Payments ----------

export type PaymentRecord = {
  id: string;
  bookingId: string;
  quotationId: string;
  expectedAmount: number;
  currency: string;
  instructions: string;
  status: "PENDING" | "RECEIVED" | "CANCELLED";
  method: string | null;
  amountReceived: number | null;
  paymentReference: string | null;
  receivedAt: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  createdAt: string;
};

export async function listPayments(client: Queryable, bookingId: string): Promise<PaymentRecord[]> {
  const { rows } = await client.query(
    `SELECT p.*, a.name AS verified_by_name FROM booking_payments p LEFT JOIN admin_users a ON a.id = p.verified_by
     WHERE p.booking_id = $1 ORDER BY p.created_at DESC`,
    [bookingId],
  );
  return rows.map((r) => ({
    id: r.id,
    bookingId: r.booking_id,
    quotationId: r.quotation_id,
    expectedAmount: Number(r.expected_amount),
    currency: r.currency,
    instructions: r.instructions,
    status: r.status,
    method: r.method,
    amountReceived: r.amount_received === null ? null : Number(r.amount_received),
    paymentReference: r.payment_reference,
    receivedAt: r.received_at ? r.received_at.toISOString() : null,
    verifiedByName: r.verified_by_name,
    verifiedAt: r.verified_at ? r.verified_at.toISOString() : null,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function insertPendingPayment(
  client: Queryable,
  input: { bookingId: string; quotationId: string; amount: number; currency: string; instructions: string; adminId: string },
): Promise<string> {
  const { rows } = await client.query(
    `INSERT INTO booking_payments (booking_id, quotation_id, expected_amount, currency, instructions, created_by)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [input.bookingId, input.quotationId, input.amount, input.currency, input.instructions, input.adminId],
  );
  return rows[0].id as string;
}

export async function pendingPayment(client: Queryable, bookingId: string): Promise<{ id: string; expectedAmount: number } | null> {
  const { rows } = await client.query(
    "SELECT id, expected_amount FROM booking_payments WHERE booking_id = $1 AND status = 'PENDING' FOR UPDATE",
    [bookingId],
  );
  return rows[0] ? { id: rows[0].id, expectedAmount: Number(rows[0].expected_amount) } : null;
}

export async function markPaymentReceived(
  client: Queryable,
  input: { id: string; method: string; amount: number; reference: string | null; receivedAt: string | null; notes: string | null; adminId: string },
) {
  await client.query(
    `UPDATE booking_payments SET status = 'RECEIVED', method = $2, amount_received = $3, payment_reference = $4,
            received_at = COALESCE($5::timestamptz, now()), notes = $6, verified_by = $7, verified_at = now()
     WHERE id = $1`,
    [input.id, input.method, input.amount, input.reference, input.receivedAt, input.notes, input.adminId],
  );
}

export async function cancelOpenPayments(client: Queryable, bookingId: string) {
  await client.query("UPDATE booking_payments SET status = 'CANCELLED' WHERE booking_id = $1 AND status = 'PENDING'", [bookingId]);
}

// ---------- Notification log ----------

export type NotificationStatus = "PENDING" | "SENT" | "FAILED" | "SKIPPED";
export type NotificationPayload =
  | { kind: "EMAIL"; to: string[]; subject: string; html: string; text: string }
  | { kind: "WHATSAPP"; to: string; template: "NEW_BOOKING" | "QUOTATION" | "PAYMENT" | "CONFIRMED"; params: string[] };

export type NotificationOutcome = { status: "SENT" | "FAILED" | "SKIPPED"; providerId?: string | null; error?: string | null };

// A PENDING row whose send never finished (the process died mid-send) may be claimed again after this long
const STALE_PENDING = "5 minutes";

// Reserves one logical message. Returns the log row id, or null when that message was already logged (a retried
// request, a refreshed page, a double submit), so it is never sent twice.
export async function claimNotification(
  client: Queryable,
  input: { bookingId: string | null; channel: "EMAIL" | "WHATSAPP"; template: string; recipient: string | null; deliveryKey: string; payload: NotificationPayload | null },
): Promise<string | null> {
  const { rows } = await client.query(
    `INSERT INTO notification_log (booking_id, channel, template, recipient, status, delivery_key, delivery_payload, last_attempt_at)
     VALUES ($1, $2, $3, $4, 'PENDING', $5, $6, now())
     ON CONFLICT (delivery_key) DO NOTHING RETURNING id`,
    [input.bookingId, input.channel, input.template, input.recipient, input.deliveryKey, input.payload ? JSON.stringify(input.payload) : null],
  );
  return rows[0] ? (rows[0].id as string) : null;
}

// Records what the provider answered. attempts counts provider calls, so a retry shows as attempt 2, 3, ...
export async function finishNotification(client: Queryable, id: string, outcome: NotificationOutcome) {
  await client.query(
    "UPDATE notification_log SET status = $2, provider_id = $3, error = $4, attempts = attempts + 1, last_attempt_at = now() WHERE id = $1",
    [id, outcome.status, outcome.status === "SENT" ? (outcome.providerId ?? null) : null, outcome.error?.slice(0, 500) ?? null],
  );
}

// Atomically takes a FAILED / SKIPPED (or abandoned PENDING) message for another attempt. Two admins clicking
// Retry together cannot both get it: the second UPDATE matches no row.
export async function claimRetry(client: Queryable, bookingId: string, id: string): Promise<NotificationPayload | null> {
  const { rows } = await client.query(
    `UPDATE notification_log SET status = 'PENDING', last_attempt_at = now()
     WHERE id = $1 AND booking_id = $2 AND delivery_payload IS NOT NULL
       AND (status IN ('FAILED', 'SKIPPED') OR (status = 'PENDING' AND COALESCE(last_attempt_at, created_at) < now() - interval '${STALE_PENDING}'))
     RETURNING delivery_payload`,
    [id, bookingId],
  );
  return rows[0] ? (rows[0].delivery_payload as NotificationPayload) : null;
}

export async function notificationExists(client: Queryable, bookingId: string, id: string): Promise<boolean> {
  const { rows } = await client.query("SELECT 1 FROM notification_log WHERE id = $1 AND booking_id = $2", [id, bookingId]);
  return rows.length > 0;
}

export type NotificationRecord = {
  id: string;
  channel: string;
  template: string;
  recipient: string | null;
  status: NotificationStatus;
  error: string | null;
  attempts: number;
  retryable: boolean;
  createdAt: string;
  lastAttemptAt: string | null;
};

export async function listNotifications(client: Queryable, bookingId: string): Promise<NotificationRecord[]> {
  const { rows } = await client.query(
    `SELECT id, channel, template, recipient, status, error, attempts, created_at, last_attempt_at,
            delivery_payload IS NOT NULL AS has_payload
     FROM notification_log WHERE booking_id = $1 ORDER BY created_at DESC`,
    [bookingId],
  );
  return rows.map((r) => ({
    id: r.id as string,
    channel: r.channel as string,
    template: r.template as string,
    recipient: r.recipient as string | null,
    status: r.status as NotificationStatus,
    error: r.error as string | null,
    attempts: r.attempts as number,
    // Only messages that carry their payload can be re-sent (log rows from before this feature do not)
    retryable: Boolean(r.has_payload) && (r.status === "FAILED" || r.status === "SKIPPED"),
    createdAt: r.created_at.toISOString() as string,
    lastAttemptAt: r.last_attempt_at ? (r.last_attempt_at.toISOString() as string) : null,
  }));
}
