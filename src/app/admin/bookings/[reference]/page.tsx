import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BookingActions from "@/features/admin/BookingActions";
import { ActivityPanel, AlternativesPanel, PaymentPanel, QuotationPanel } from "@/features/admin/BookingPanels";
import BookingEditPanel from "@/features/admin/BookingEditPanel";
import ResourceAssignment from "@/features/admin/ResourceAssignment";
import { adminNextStep } from "@/features/booking/statusCopy";
import StatusProgress from "@/features/booking/StatusProgress";
import { VEHICLE_CATEGORIES } from "@/lib/vehicleCategories";
import { Panel, SectionHeading, StatusBadge } from "@/features/admin/ui";
import { requireAdminPage } from "@/server/auth/page";
import { db } from "@/server/db/pool";
import { AppError } from "@/server/http/errors";
import { listDestinations } from "@/server/repositories/content.repository";
import type { VehicleRecord } from "@/server/repositories/resource.repository";
import { getAdminBookingDetail } from "@/server/services/booking.service";

export const metadata: Metadata = { title: "Booking" };

const vehicleLabel = (vehicle: VehicleRecord) =>
  `${vehicle.name} · ${vehicle.plate} · ${VEHICLE_CATEGORIES[vehicle.category]} · ${vehicle.passengerCapacity} seats`;

// Admin booking detail, in four parts: the booking itself, what to do next, resources and payment, and the full history
export default async function AdminBookingPage({ params }: PageProps<"/admin/bookings/[reference]">) {
  await requireAdminPage();
  const { reference } = await params;
  const detail = await getAdminBookingDetail(reference).catch((error) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") return null;
    throw error;
  });
  if (!detail) notFound();
  const { booking, events, quotations, payments, notifications, alternatives, reached, currentVehicle, currentDriver, proposableVehicles, canAssign, availability } = detail;
  const destinations = (await listDestinations(db, { onlyActive: true })).map((d) => ({ id: d.slug, name: d.name }));
  const pending = payments.find((payment) => payment.status === "PENDING");
  const open = !["CANCELLED", "COMPLETED"].includes(booking.status);

  const rows: [string, string][] = [
    ["Type", booking.bookingType === "TOUR_PACKAGE" ? "Tour package" : "Vehicle / ride"],
    ...(booking.bookingType === "VEHICLE_RIDE" ? ([["Vehicle category", booking.vehicleCategory ? VEHICLE_CATEGORIES[booking.vehicleCategory] : "Not specified"]] as [string, string][]) : []),
    ["Destination", `${booking.destinationName ?? booking.customDestination ?? "—"}${booking.destinationType === "CUSTOM" ? " (custom)" : ""}`],
    ["Travel date", booking.travelDate],
    ["Pickup", booking.pickupLocation],
    ["Passengers", String(booking.passengers)],
    ["Customer notes", booking.notes ?? "—"],
  ];

  return (
    <>
      <Link href="/admin" className="text-[13px] text-sand hover:text-gold">← All bookings</Link>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <h1 className="font-serif text-[30px] text-cream">{booking.reference}</h1>
        <StatusBadge status={booking.status} />
      </div>
      <div className="mt-5 rounded-md bg-charcoal/65 p-5 shadow-form md:p-6">
        <StatusProgress status={booking.status} reached={reached} next={adminNextStep[booking.status]} />
      </div>

      <div className="mt-8 grid gap-5">
        {/* 1. The booking itself */}
        <SectionHeading hint="Who is travelling, where and when">Booking information</SectionHeading>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="grid content-start gap-5">
            <Panel title="Customer">
              <p className="text-cream">{booking.customer.name}</p>
              <p className="mt-1 text-[13px]"><a href={`mailto:${booking.customer.email}`}>{booking.customer.email}</a></p>
              <p className="mt-1 text-[13px]">
                <a href={`https://wa.me/${booking.customer.whatsapp.replace(/^\+/, "")}`} target="_blank" rel="noopener noreferrer">{booking.customer.whatsapp} (WhatsApp)</a>
              </p>
            </Panel>
            <Panel title="Trip">
              <dl className="grid gap-2.5">
                {rows.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[130px_1fr] gap-3 text-[13.5px]">
                    <dt className="text-muted">{label}</dt>
                    <dd className="break-words whitespace-pre-line text-cream">{value}</dd>
                  </div>
                ))}
              </dl>
              {booking.cancelReason && <p className="mt-3 text-[13px] text-[#e8907f]">Cancelled: {booking.cancelReason}</p>}
            </Panel>
          </div>
          <div className="grid content-start gap-5">
            {open && (
              <BookingEditPanel
                key={booking.updatedAt}
                reference={booking.reference}
                travelDate={booking.travelDate}
                pickupLocation={booking.pickupLocation}
                passengers={booking.passengers}
                notes={booking.notes}
              />
            )}
          </div>
        </div>

        {/* 2. What to do next */}
        <SectionHeading hint={adminNextStep[booking.status]}>Booking management</SectionHeading>
        <div className={alternatives.length > 0 ? "grid gap-5 lg:grid-cols-2" : "grid gap-5"}>
          <div className="grid content-start gap-5">
            <BookingActions
              destinations={destinations}
              key={`${booking.status}-${booking.updatedAt}`}
              reference={booking.reference}
              status={booking.status}
              paymentStatus={booking.paymentStatus}
              currency={booking.currency}
              expectedAmount={pending?.expectedAmount ?? null}
              proposableVehicles={proposableVehicles.map((vehicle) => ({ id: vehicle.id, label: vehicleLabel(vehicle) }))}
            />
          </div>
          {alternatives.length > 0 && (
            <div className="grid content-start gap-5">
              <AlternativesPanel alternatives={alternatives} booking={booking} />
            </div>
          )}
        </div>

        {/* 3. Resources, quotation and payment */}
        <SectionHeading hint="Assignment, quotation and payment records">Resources and payment</SectionHeading>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="grid content-start gap-5">
            <ResourceAssignment
              key={`${booking.vehicleId}-${booking.driverId}-${booking.updatedAt}`}
              reference={booking.reference}
              travelDate={booking.travelDate}
              passengers={booking.passengers}
              canAssign={canAssign}
              current={{
                vehicle: currentVehicle ? { id: currentVehicle.id, label: vehicleLabel(currentVehicle), active: currentVehicle.isActive } : null,
                driver: currentDriver ? { id: currentDriver.id, label: `${currentDriver.name} · ${currentDriver.phone}`, active: currentDriver.isActive } : null,
              }}
              vehicles={availability.vehicles.map((vehicle) => ({ id: vehicle.id, label: vehicleLabel(vehicle) }))}
              drivers={availability.drivers.map((driver) => ({ id: driver.id, label: `${driver.name} · ${driver.phone}`, vehicleId: driver.vehicleId }))}
            />
            <QuotationPanel quotations={quotations} />
          </div>
          <div className="grid content-start gap-5">
            <PaymentPanel booking={booking} payments={payments} quotations={quotations} />
          </div>
        </div>

        {/* 4. Everything that happened */}
        <SectionHeading hint="Newest first, including every notification sent to the customer">Activity history</SectionHeading>
        <ActivityPanel reference={booking.reference} events={events} notifications={notifications} />
      </div>
    </>
  );
}
