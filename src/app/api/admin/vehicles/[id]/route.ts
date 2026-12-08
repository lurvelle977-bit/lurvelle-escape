import { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/session";
import { AppError } from "@/server/http/errors";
import { handle, ok } from "@/server/http/respond";
import { removeVehicle, updateVehicle } from "@/server/services/resource.service";
import { vehicleUpdateSchema } from "@/server/validation/admin";
import { uuid } from "@/server/validation/common";
import { readResourceInput } from "@/server/validation/upload";

type Context = { params: Promise<{ id: string }> };

// Edits any of: name, category, plate, seats, active flag and picture. Only the fields sent change, and a picture is
// optional. The old Cloudinary image is deleted only after the new data is saved; a new one is removed if saving fails.
export const PATCH = handle(async (request: NextRequest, { params }: Context) => {
  await requireAdmin(request);
  const id = uuid.parse((await params).id);
  // keepEmpty: a blank text field must reach validation instead of silently meaning "unchanged"
  const { fields, image } = await readResourceInput(request, "image", "Vehicle picture", { keepEmpty: true });
  const changes = vehicleUpdateSchema.parse(fields);
  if (!image && Object.values(changes).every((value) => value === undefined)) {
    throw new AppError("VALIDATION_FAILED", "Please check the highlighted fields.", { _: ["Change at least one field or choose a picture"] });
  }
  const { vehicle, stillAssigned } = await updateVehicle(id, changes, image);
  return ok({ ...vehicle, stillAssigned });
});

// Deletes a vehicle nobody has used. A vehicle that bookings refer to is deactivated instead, keeping their history.
export const DELETE = handle(async (request: NextRequest, { params }: Context) => {
  await requireAdmin(request);
  return ok(await removeVehicle(uuid.parse((await params).id)));
});
