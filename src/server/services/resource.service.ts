import { deleteImage, uploadImage } from "../cloudinary";
import { withTransaction } from "../db/pool";
import { AppError, conflict, notFound } from "../http/errors";
import * as resources from "../repositories/resource.repository";
import type { DriverUpdate, VehicleUpdate } from "../validation/admin";
import type { ImageUpload } from "../validation/upload";

// Editing and removing vehicles and drivers. Pictures live in Cloudinary, so every operation follows one rule:
// a newly uploaded picture is deleted if the database change fails, and the OLD picture is deleted only after the
// database change has committed. Used trips keep pointing at their vehicle / driver: those are deactivated, not deleted.

const isUnique = (error: unknown) => (error as { code?: string })?.code === "23505";
const isReferenced = (error: unknown) => (error as { code?: string })?.code === "23503";

export async function updateVehicle(id: string, changes: VehicleUpdate, image: ImageUpload | null) {
  const stored = image ? await uploadImage(image, "resources/vehicles") : null;
  try {
    const result = await withTransaction(async (client) => {
      if (!(await resources.lockResource(client, "vehicles", id))) return null;
      const current = (await resources.getVehicle(client, id))!;
      // Fewer seats must still fit every upcoming booking that holds this vehicle
      if (changes.passengerCapacity !== undefined && changes.passengerCapacity < current.passengerCapacity) {
        const { largestGroup } = await resources.upcomingAssignments(client, "vehicle", id);
        if (largestGroup > changes.passengerCapacity) {
          throw conflict(`Seats cannot be reduced to ${changes.passengerCapacity}: an upcoming booking holding this vehicle has ${largestGroup} passengers.`);
        }
      }
      await resources.updateVehicleFields(client, id, changes);
      const replaced = stored ? await resources.replaceVehicleImage(client, id, stored) : undefined;
      const { count } = changes.isActive === false ? await resources.upcomingAssignments(client, "vehicle", id) : { count: 0 };
      return { vehicle: (await resources.getVehicle(client, id))!, oldPublicId: replaced?.oldPublicId ?? null, stillAssigned: count };
    });
    if (!result) throw notFound("Vehicle");
    await deleteImage(result.oldPublicId);
    return { vehicle: result.vehicle, stillAssigned: result.stillAssigned };
  } catch (error) {
    await deleteImage(stored?.publicId);
    if (isUnique(error)) throw conflict("A vehicle with that plate already exists.");
    throw error;
  }
}

export async function updateDriver(id: string, changes: DriverUpdate, image: ImageUpload | null) {
  const stored = image ? await uploadImage(image, "resources/drivers") : null;
  try {
    const result = await withTransaction(async (client) => {
      if (!(await resources.lockResource(client, "drivers", id))) return null;
      const current = (await resources.getDriver(client, id))!;
      // A newly chosen vehicle must exist and be active; keeping the current one is always fine (history)
      if (changes.vehicleId && changes.vehicleId !== current.vehicleId) {
        const vehicle = await resources.getVehicle(client, changes.vehicleId);
        if (!vehicle || !vehicle.isActive) {
          throw new AppError("VALIDATION_FAILED", "Please check the highlighted fields.", { vehicleId: ["Choose an active vehicle"] });
        }
      }
      await resources.updateDriverFields(client, id, changes);
      const replaced = stored ? await resources.replaceDriverImage(client, id, stored) : undefined;
      const { count } = changes.isActive === false ? await resources.upcomingAssignments(client, "driver", id) : { count: 0 };
      return { driver: (await resources.getDriver(client, id))!, oldPublicId: replaced?.oldPublicId ?? null, stillAssigned: count };
    });
    if (!result) throw notFound("Driver");
    await deleteImage(result.oldPublicId);
    return { driver: result.driver, stillAssigned: result.stillAssigned };
  } catch (error) {
    await deleteImage(stored?.publicId);
    throw error;
  }
}

// Deletes the vehicle, or deactivates it when bookings refer to it so their history keeps the vehicle
export async function removeVehicle(id: string): Promise<{ id: string; deactivated: boolean }> {
  try {
    const result = await withTransaction((client) => resources.deleteVehicle(client, id));
    if (!result) throw notFound("Vehicle");
    await deleteImage(result.oldPublicId);
    return { id, deactivated: false };
  } catch (error) {
    if (!isReferenced(error)) throw error;
    if (!(await withTransaction((client) => resources.setActive(client, "vehicles", id, false)))) throw notFound("Vehicle");
    return { id, deactivated: true };
  }
}

export async function removeDriver(id: string): Promise<{ id: string; deactivated: boolean }> {
  try {
    const result = await withTransaction((client) => resources.deleteDriver(client, id));
    if (!result) throw notFound("Driver");
    await deleteImage(result.oldPublicId);
    return { id, deactivated: false };
  } catch (error) {
    if (!isReferenced(error)) throw error;
    if (!(await withTransaction((client) => resources.setActive(client, "drivers", id, false)))) throw notFound("Driver");
    return { id, deactivated: true };
  }
}
