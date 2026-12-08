import { NextRequest } from "next/server";
import { requireAdmin } from "@/server/auth/session";
import { AppError } from "@/server/http/errors";
import { handle, ok } from "@/server/http/respond";
import { removeDriver, updateDriver } from "@/server/services/resource.service";
import { driverUpdateSchema } from "@/server/validation/admin";
import { uuid } from "@/server/validation/common";
import { readResourceInput } from "@/server/validation/upload";

type Context = { params: Promise<{ id: string }> };

// Edits any of: name, phone, email, assigned vehicle, active flag and profile picture. Only the fields sent change,
// and a picture is optional. The old Cloudinary image is deleted only after the new data is saved.
export const PATCH = handle(async (request: NextRequest, { params }: Context) => {
  await requireAdmin(request);
  const id = uuid.parse((await params).id);
  const { fields, image } = await readResourceInput(request, "image", "Profile picture", { keepEmpty: true });
  const changes = driverUpdateSchema.parse(fields);
  if (!image && Object.values(changes).every((value) => value === undefined)) {
    throw new AppError("VALIDATION_FAILED", "Please check the highlighted fields.", { _: ["Change at least one field or choose a picture"] });
  }
  const { driver, stillAssigned } = await updateDriver(id, changes, image);
  return ok({ ...driver, stillAssigned });
});

// Deletes a driver nobody has used. A driver that bookings refer to is deactivated instead, keeping their history.
export const DELETE = handle(async (request: NextRequest, { params }: Context) => {
  await requireAdmin(request);
  return ok(await removeDriver(uuid.parse((await params).id)));
});
