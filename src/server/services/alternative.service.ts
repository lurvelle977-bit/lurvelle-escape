import type { PoolClient } from "pg";
import { VEHICLE_CATEGORIES } from "@/lib/vehicleCategories";
import { isValidCustomerToken } from "../auth/tokens";
import { db, withTransaction } from "../db/pool";
import { todayIso } from "../validation/common";
import { AppError, invalidState, notFound } from "../http/errors";
import { notifyAlternativeResponse } from "../notifications/notification.service";
import * as bookings from "../repositories/booking.repository";
import * as resources from "../repositories/resource.repository";
import * as workflow from "../repositories/workflow.repository";
import { assertVehicleFits, lockBooking, transition } from "./booking.service";

const CLASHES = ["bookings_vehicle_day_key", "bookings_driver_day_key"];

// Runs one change inside a savepoint. Returns false when it only failed because the vehicle or driver is already
// taken on that date (the savepoint is rolled back, the outer transaction stays usable); any other error is rethrown.
async function attempt(client: PoolClient, change: () => Promise<void>): Promise<boolean> {
  await client.query("SAVEPOINT alternative_step");
  try {
    await change();
    await client.query("RELEASE SAVEPOINT alternative_step");
    return true;
  } catch (error) {
    await client.query("ROLLBACK TO SAVEPOINT alternative_step");
    const { code, constraint } = (error ?? {}) as { code?: string; constraint?: string };
    if (code === "23505" && constraint && CLASHES.includes(constraint)) return false;
    throw error;
  }
}

// The customer answers the pending alternative using their private link.
//
// Accepting applies the proposed date and destination (and the proposed vehicle when it passes the same capacity and
// availability checks as a normal assignment) and returns the booking to UNDER_REVIEW. It never confirms the booking
// and never starts payment: the admin continues with the quotation. Declining changes nothing about the trip.
export async function respondToAlternative(reference: string, token: string, alternativeId: string, decision: "ACCEPT" | "DECLINE") {
  if (!isValidCustomerToken(reference, token)) throw notFound();

  const result = await withTransaction(async (client) => {
    // Lock order is always booking first, then the proposal
    const booking = await lockBooking(client, reference);
    const alternative = await workflow.getAlternative(client, alternativeId, true);
    if (!alternative || alternative.bookingId !== booking.id) throw notFound("Proposal");

    if (alternative.responseStatus === "SUPERSEDED") throw invalidState("This proposal is no longer open. Please open your latest booking link.");
    if (alternative.responseStatus !== "PENDING") throw invalidState("You have already responded to this proposal.");
    if (booking.status !== "ALTERNATIVE_PROPOSED") throw invalidState("There is no proposal waiting for your answer.");

    // The booking as the customer saw it, before any change below
    const snapshot = { ...booking, customer: { ...booking.customer } };
    const actor = { type: "CUSTOMER" } as const;

    if (decision === "DECLINE") {
      await workflow.respondToAlternative(client, alternative.id, "DECLINED");
      await transition(client, booking, "UNDER_REVIEW", actor, {
        type: "ALTERNATIVE_DECLINED",
        message: "Customer declined the alternative; the original request is unchanged",
        metadata: { alternativeId: alternative.id },
      });
      return { bookingId: booking.id, alternative, snapshot, accepted: false, notes: [] as string[] };
    }

    if (alternative.proposedTravelDate && alternative.proposedTravelDate < todayIso()) {
      throw invalidState("The date in this proposal has passed. Please contact us for a new proposal.");
    }

    const notes: string[] = [];
    const applied = { date: false, destination: false, vehicle: false };

    // 1. Date and destination. Keep the current vehicle / driver if they are free on the new date, otherwise release them.
    if (alternative.proposedTravelDate || alternative.proposedDestinationId) {
      const changes = { travelDate: alternative.proposedTravelDate, destinationId: alternative.proposedDestinationId };
      const kept = await attempt(client, () => bookings.applyTripChanges(client, booking.id, changes));
      if (!kept) {
        await bookings.applyTripChanges(client, booking.id, { ...changes, releaseAssignment: true });
        notes.push("The vehicle and driver assigned earlier are not free on the new date and were released. Assign them again.");
      }
      applied.date = Boolean(alternative.proposedTravelDate);
      applied.destination = Boolean(alternative.proposedDestinationId);
    }

    // 2. Vehicle. Only applied when it passes the normal checks (active, enough seats, free that day); otherwise the
    // trip changes are still kept and the admin is told to assign a vehicle by hand.
    if (alternative.proposedVehicleId) {
      const current = (await bookings.findBooking(client, booking.id))!;
      const vehicle = await resources.getVehicle(client, alternative.proposedVehicleId);
      try {
        assertVehicleFits(vehicle, current, current.passengers, { ignoreCategory: true });
        const free = await attempt(client, () => bookings.applyVehicle(client, current.id, vehicle.id, vehicle.category));
        if (free) applied.vehicle = true;
        else notes.push(`${vehicle.name} is not free on ${current.travelDate}, so it was not assigned. Choose a vehicle manually.`);
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        notes.push(`The proposed vehicle could not be assigned (${error.message}) Choose a vehicle manually.`);
      }
    }

    await workflow.respondToAlternative(client, alternative.id, "ACCEPTED");
    const vehicleLabel = alternative.proposedVehicleName
      ? `${alternative.proposedVehicleName}${alternative.proposedVehicleCategory ? ` (${VEHICLE_CATEGORIES[alternative.proposedVehicleCategory]})` : ""}`
      : null;
    await transition(client, booking, "UNDER_REVIEW", actor, {
      type: "ALTERNATIVE_ACCEPTED",
      message: ["Customer accepted the alternative", ...notes].join(". "),
      metadata: {
        alternativeId: alternative.id,
        applied,
        notes,
        from: { travelDate: snapshot.travelDate, destination: snapshot.destinationName ?? snapshot.customDestination, vehicleId: snapshot.vehicleId },
        to: { travelDate: alternative.proposedTravelDate, destination: alternative.proposedDestinationName, vehicle: vehicleLabel },
      },
    });
    return { bookingId: booking.id, alternative, snapshot, accepted: true, notes };
  });

  const booking = (await bookings.findBooking(db, result.bookingId))!;
  // The admin email shows "old → new", so it is built from the booking as it was before the answer
  notifyAlternativeResponse(result.snapshot, result.alternative, result.accepted, result.notes);
  return booking;
}
