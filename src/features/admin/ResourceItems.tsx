"use client";

import Image from "next/image";
import { useState } from "react";
import { VEHICLE_CATEGORIES } from "@/lib/vehicleCategories";
import type { DriverRecord, VehicleRecord } from "@/server/repositories/resource.repository";
import Dialog from "./Dialog";
import { fileField, formData, IMAGE_TYPES, imageProblem } from "./ResourceForms";
import { adminButton, adminField } from "./ui";
import { useAdminAction } from "./useAdminAction";
import PhoneInput from "@/components/ui/PhoneInput";

const small = "!px-3 !py-1.5 !text-[10px]";

function Thumb({ src, alt, round }: { src: string | null; alt: string; round?: boolean }) {
  const shape = round ? "rounded-full" : "rounded-[4px]";
  if (!src) return <span aria-hidden className={`size-11 shrink-0 border border-cream/14 bg-ink/50 ${shape}`} />;
  return <Image src={src} alt={alt} width={44} height={44} unoptimized className={`size-11 shrink-0 object-cover ${shape}`} />;
}

function Feedback({ error, done }: { error: string; done: string }) {
  return (
    <>
      {error && <p role="alert" className="mt-2 text-[12.5px] text-[#e8907f]">{error}</p>}
      {done && !error && <p role="status" className="mt-2 text-[12.5px] text-[#8fcf9d]">{done}</p>}
    </>
  );
}

// Edit / activate / delete buttons shared by vehicle and driver rows
function RowActions({ onEdit, active, busy, onToggle, onDelete }: { onEdit: () => void; active: boolean; busy: boolean; onToggle: () => void; onDelete: () => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} className={`${adminButton("plain")} ${small}`} onClick={onEdit}>Edit</button>
      <button type="button" disabled={busy} className={`${adminButton("plain")} ${small}`} onClick={onToggle}>{active ? "Deactivate" : "Activate"}</button>
      <button type="button" disabled={busy} className={`${adminButton("danger")} ${small}`} onClick={onDelete}>Delete</button>
    </div>
  );
}

function ActiveToggle({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 text-[13px] text-sand">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-1" />
      <span>
        Active
        <span className="block text-[12px] text-muted">Inactive vehicles and drivers cannot be assigned to new bookings but stay on the bookings they already have.</span>
      </span>
    </label>
  );
}

function EditButtons({ busy, onCancel }: { busy: boolean; onCancel: () => void }) {
  return (
    <div className="flex flex-wrap gap-3">
      <button type="submit" disabled={busy} className={adminButton()}>{busy ? "Saving…" : "Save changes"}</button>
      <button type="button" disabled={busy} className={adminButton("plain")} onClick={onCancel}>Cancel</button>
    </div>
  );
}

// ---------- Vehicles ----------

function VehicleEditDialog({ vehicle, onClose }: { vehicle: VehicleRecord; onClose: () => void }) {
  const edit = useAdminAction();
  const [active, setActive] = useState(vehicle.isActive);
  const [fileError, setFileError] = useState("");
  return (
    <Dialog title={`Edit ${vehicle.name}`} onClose={onClose}>
      <form
        className="grid gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = formData(event.currentTarget);
          const problem = imageProblem(form, "Vehicle picture");
          setFileError(problem);
          if (problem) return;
          form.set("isActive", String(active));
          if (await edit.run("PATCH", `/api/admin/vehicles/${vehicle.id}`, form, "Vehicle updated")) onClose();
        }}
      >
        <label className="grid gap-1.5 text-[12px] text-muted">
          Name
          <input name="name" required defaultValue={vehicle.name} className={adminField} />
        </label>
        <label className="grid gap-1.5 text-[12px] text-muted">
          Category
          <select name="category" required defaultValue={vehicle.category} className={adminField}>
            {Object.entries(VEHICLE_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1.5 text-[12px] text-muted">
            Registration plate
            <input name="plate" required defaultValue={vehicle.plate} className={adminField} />
          </label>
          <label className="grid gap-1.5 text-[12px] text-muted">
            Seats
            <input name="passengerCapacity" type="number" min={1} max={60} required defaultValue={vehicle.passengerCapacity} className={adminField} />
          </label>
        </div>
        <div className="flex items-center gap-3">
          <Thumb src={vehicle.imageUrl} alt="" />
          <label className="grid flex-1 gap-1.5 text-[12px] text-muted">
            Replace picture (optional · JPEG, PNG or WebP, up to 2 MB)
            <input name="image" type="file" accept={IMAGE_TYPES.join(",")} className={fileField} onChange={() => setFileError("")} />
          </label>
        </div>
        <ActiveToggle checked={active} onChange={setActive} />
        <EditButtons busy={edit.busy} onCancel={onClose} />
        <Feedback error={fileError || edit.error} done="" />
      </form>
    </Dialog>
  );
}

export function VehicleItem({ vehicle }: { vehicle: VehicleRecord }) {
  const act = useAdminAction();
  const [editing, setEditing] = useState(false);
  return (
    <li className="grid gap-2">
      <div className="flex items-start gap-3">
        <Thumb src={vehicle.imageUrl} alt={vehicle.name} />
        <span className="min-w-0 flex-1">
          {vehicle.name}{" "}
          <span className="text-muted">· {VEHICLE_CATEGORIES[vehicle.category]} · {vehicle.plate} · {vehicle.passengerCapacity} seats</span>
          {!vehicle.isActive && <span className="ml-2 rounded-full border border-[#e8907f]/50 px-2 py-0.5 text-[10px] font-semibold tracking-[0.8px] text-[#e8907f] uppercase">Inactive</span>}
        </span>
        <RowActions
          busy={act.busy}
          active={vehicle.isActive}
          onEdit={() => setEditing(true)}
          onToggle={() => act.run("PATCH", `/api/admin/vehicles/${vehicle.id}`, { isActive: !vehicle.isActive }, vehicle.isActive ? "Deactivated. It can no longer be assigned to new bookings." : "Activated")}
          onDelete={() => {
            if (window.confirm(`Delete ${vehicle.name}? If bookings have used it, it is deactivated instead so their history is kept.`)) {
              act.run("DELETE", `/api/admin/vehicles/${vehicle.id}`, undefined, "Done. A vehicle that bookings used is deactivated rather than deleted.");
            }
          }}
        />
      </div>
      <Feedback error={act.error} done={act.done} />
      {editing && <VehicleEditDialog vehicle={vehicle} onClose={() => setEditing(false)} />}
    </li>
  );
}

// ---------- Drivers ----------

type VehicleChoice = { id: string; name: string; plate: string; isActive: boolean };

function DriverEditDialog({ driver, vehicles, onClose }: { driver: DriverRecord; vehicles: VehicleChoice[]; onClose: () => void }) {
  const edit = useAdminAction();
  const [active, setActive] = useState(driver.isActive);
  const [fileError, setFileError] = useState("");
  // Active vehicles, plus the driver's current one even if it was deactivated since
  const choices = vehicles.filter((vehicle) => vehicle.isActive || vehicle.id === driver.vehicleId);
  return (
    <Dialog title={`Edit ${driver.name}`} onClose={onClose}>
      <form
        className="grid gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = formData(event.currentTarget);
          const problem = imageProblem(form, "Profile picture");
          setFileError(problem);
          if (problem) return;
          form.set("isActive", String(active));
          if (await edit.run("PATCH", `/api/admin/drivers/${driver.id}`, form, "Driver updated")) onClose();
        }}
      >
        <label className="grid gap-1.5 text-[12px] text-muted">
          Name
          <input name="name" required defaultValue={driver.name} className={adminField} />
        </label>
        <label className="grid gap-1.5 text-[12px] text-muted">
          Phone (with country code)
          <PhoneInput id={`driver-${driver.id}-phone`} name="phone" required defaultValue={driver.phone} className="rounded-[4px] border border-cream/14 bg-ink/50" />
        </label>
        <label className="grid gap-1.5 text-[12px] text-muted">
          Email (optional)
          <input name="email" type="email" defaultValue={driver.email ?? ""} className={adminField} />
        </label>
        <label className="grid gap-1.5 text-[12px] text-muted">
          Assigned vehicle
          <select name="vehicleId" defaultValue={driver.vehicleId ?? ""} className={adminField}>
            <option value="">No vehicle</option>
            {choices.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.name} · {vehicle.plate}{vehicle.isActive ? "" : " (inactive)"}</option>)}
          </select>
        </label>
        <div className="flex items-center gap-3">
          <Thumb src={driver.imageUrl} alt="" round />
          <label className="grid flex-1 gap-1.5 text-[12px] text-muted">
            Replace profile picture (optional · JPEG, PNG or WebP, up to 2 MB)
            <input name="image" type="file" accept={IMAGE_TYPES.join(",")} className={fileField} onChange={() => setFileError("")} />
          </label>
        </div>
        <ActiveToggle checked={active} onChange={setActive} />
        <EditButtons busy={edit.busy} onCancel={onClose} />
        <Feedback error={fileError || edit.error} done="" />
      </form>
    </Dialog>
  );
}

export function DriverItem({ driver, vehicles }: { driver: DriverRecord; vehicles: VehicleChoice[] }) {
  const act = useAdminAction();
  const [editing, setEditing] = useState(false);
  return (
    <li className="grid gap-2">
      <div className="flex items-start gap-3">
        <Thumb src={driver.imageUrl} alt={driver.name} round />
        <span className="min-w-0 flex-1">
          {driver.name}{" "}
          <span className="text-muted">· {driver.phone}{driver.email ? ` · ${driver.email}` : ""}{driver.vehicleName ? ` · ${driver.vehicleName}` : ""}</span>
          {!driver.isActive && <span className="ml-2 rounded-full border border-[#e8907f]/50 px-2 py-0.5 text-[10px] font-semibold tracking-[0.8px] text-[#e8907f] uppercase">Inactive</span>}
        </span>
        <RowActions
          busy={act.busy}
          active={driver.isActive}
          onEdit={() => setEditing(true)}
          onToggle={() => act.run("PATCH", `/api/admin/drivers/${driver.id}`, { isActive: !driver.isActive }, driver.isActive ? "Deactivated. They can no longer be assigned to new bookings." : "Activated")}
          onDelete={() => {
            if (window.confirm(`Delete ${driver.name}? If bookings have used them, they are deactivated instead so the history is kept.`)) {
              act.run("DELETE", `/api/admin/drivers/${driver.id}`, undefined, "Done. A driver that bookings used is deactivated rather than deleted.");
            }
          }}
        />
      </div>
      <Feedback error={act.error} done={act.done} />
      {editing && <DriverEditDialog driver={driver} vehicles={vehicles} onClose={() => setEditing(false)} />}
    </li>
  );
}
