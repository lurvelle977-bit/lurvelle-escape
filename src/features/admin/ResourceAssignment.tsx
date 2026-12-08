"use client";

import { useState } from "react";
import { adminButton, adminField, Panel } from "./ui";
import { useAdminAction } from "./useAdminAction";

type VehicleOption = { id: string; label: string };
type DriverOption = { id: string; label: string; vehicleId: string | null };

export type CurrentAssignment = {
  vehicle: { id: string; label: string; active: boolean } | null;
  driver: { id: string; label: string; active: boolean } | null;
};

// Shows who is assigned now and lets the admin change it. The lists contain only what the server says can serve this
// booking on its date (active, seats, category, not held by another booking); the server checks all of it again on save.
export default function ResourceAssignment(props: {
  reference: string;
  travelDate: string;
  passengers: number;
  canAssign: boolean;
  current: CurrentAssignment;
  vehicles: VehicleOption[];
  drivers: DriverOption[];
}) {
  const { current } = props;
  const assign = useAdminAction();
  const [vehicleId, setVehicleId] = useState(current.vehicle?.id ?? "");
  const [driverId, setDriverId] = useState(current.driver?.id ?? "");

  // The assigned resource is always selectable, even when it is no longer in the available list (for example deactivated)
  const vehicles = current.vehicle && !props.vehicles.some((vehicle) => vehicle.id === current.vehicle!.id)
    ? [{ id: current.vehicle.id, label: `${current.vehicle.label} (currently assigned)` }, ...props.vehicles]
    : props.vehicles;
  const drivers = current.driver && !props.drivers.some((driver) => driver.id === current.driver!.id)
    ? [{ id: current.driver.id, label: `${current.driver.label} (currently assigned)`, vehicleId: null }, ...props.drivers]
    : props.drivers;

  // Picking a vehicle suggests its regular driver when that driver is free and no driver is chosen yet
  const chooseVehicle = (id: string) => {
    setVehicleId(id);
    if (!driverId) {
      const regular = props.drivers.find((driver) => driver.vehicleId === id);
      if (regular) setDriverId(regular.id);
    }
  };

  const changed = vehicleId !== (current.vehicle?.id ?? "") || driverId !== (current.driver?.id ?? "");

  return (
    <Panel title="Vehicle & driver">
      <dl className="grid gap-2 text-[13.5px]">
        <div className="grid grid-cols-[100px_1fr] gap-3">
          <dt className="text-muted">Vehicle</dt>
          <dd className="text-cream">
            {current.vehicle ? current.vehicle.label : "Not assigned"}
            {current.vehicle && !current.vehicle.active && <span className="text-[#e8907f]"> · inactive</span>}
          </dd>
        </div>
        <div className="grid grid-cols-[100px_1fr] gap-3">
          <dt className="text-muted">Driver</dt>
          <dd className="text-cream">
            {current.driver ? current.driver.label : "Not assigned"}
            {current.driver && !current.driver.active && <span className="text-[#e8907f]"> · inactive</span>}
          </dd>
        </div>
      </dl>

      {props.canAssign ? (
        <>
          <p className="mt-4 mb-3 text-[13px] text-sand">
            Listed: vehicles with at least {props.passengers} seats and drivers that are free on {props.travelDate}. Pick another to change the assignment.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label htmlFor="vehicle" className="sr-only">Vehicle</label>
              <select id="vehicle" value={vehicleId} onChange={(event) => chooseVehicle(event.target.value)} className={adminField}>
                <option value="">No vehicle</option>
                {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="driver" className="sr-only">Driver</label>
              <select id="driver" value={driverId} onChange={(event) => setDriverId(event.target.value)} className={adminField}>
                <option value="">No driver</option>
                {drivers.map((driver) => <option key={driver.id} value={driver.id}>{driver.label}</option>)}
              </select>
            </div>
          </div>
          {props.vehicles.length === 0 && (
            <p className="mt-3 text-[12px] text-muted">No vehicle is free for this date and group size. Add vehicles under Vehicles &amp; drivers, or suggest an alternative.</p>
          )}
          <button
            type="button"
            disabled={assign.busy || !changed}
            className={`${adminButton()} mt-4`}
            onClick={() => assign.run("POST", `/api/bookings/${props.reference}/assignment`, { vehicleId: vehicleId || null, driverId: driverId || null }, "Assignment saved")}
          >
            {current.vehicle || current.driver ? "Change assignment" : "Save assignment"}
          </button>
          {assign.error && <p role="alert" className="mt-3 text-[13px] text-[#e8907f]">{assign.error}</p>}
          {assign.done && !assign.error && <p role="status" className="mt-3 text-[13px] text-[#8fcf9d]">{assign.done}</p>}
        </>
      ) : (
        <p className="mt-4 text-[13px] text-muted">A vehicle and driver can be assigned once the review has started and while the booking is open.</p>
      )}
    </Panel>
  );
}
