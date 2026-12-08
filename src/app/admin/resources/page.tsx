import type { Metadata } from "next";
import { DriverForm, VehicleForm } from "@/features/admin/ResourceForms";
import { DriverItem, VehicleItem } from "@/features/admin/ResourceItems";
import { Panel } from "@/features/admin/ui";
import { requireAdminPage } from "@/server/auth/page";
import { db } from "@/server/db/pool";
import { listDrivers, listVehicles } from "@/server/repositories/resource.repository";

export const metadata: Metadata = { title: "Vehicles & drivers" };

// Fleet and driver register used by the availability checks on each booking.
// Inactive entries stay listed (and linked to their past bookings) but are never offered for new assignments.
export default async function ResourcesPage() {
  await requireAdminPage();
  const [vehicles, drivers] = await Promise.all([listVehicles(db), listDrivers(db)]);
  const vehicleChoices = vehicles.map(({ id, name, plate, isActive }) => ({ id, name, plate, isActive }));
  return (
    <>
      <h1 className="font-serif text-[30px] text-cream">Vehicles &amp; drivers</h1>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="grid content-start gap-5">
          <VehicleForm />
          <Panel title={`Vehicles (${vehicles.length})`}>
            {vehicles.length === 0 ? <p className="text-[13px] text-muted">No vehicles yet.</p> : (
              <ul className="grid gap-4 text-[13.5px] text-cream">
                {vehicles.map((vehicle) => <VehicleItem key={vehicle.id} vehicle={vehicle} />)}
              </ul>
            )}
          </Panel>
        </div>
        <div className="grid content-start gap-5">
          <DriverForm vehicles={vehicleChoices.filter((v) => v.isActive)} />
          <Panel title={`Drivers (${drivers.length})`}>
            {drivers.length === 0 ? <p className="text-[13px] text-muted">No drivers yet.</p> : (
              <ul className="grid gap-4 text-[13.5px] text-cream">
                {drivers.map((driver) => <DriverItem key={driver.id} driver={driver} vehicles={vehicleChoices} />)}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
