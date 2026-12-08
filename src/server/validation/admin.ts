import { z } from "zod";
import { VEHICLE_CATEGORY_KEYS } from "@/lib/vehicleCategories";
import { email, phone, text } from "./common";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().min(1).max(200),
});

export const vehicleSchema = z.object({
  name: text("Name", 2, 120),
  category: z.enum(VEHICLE_CATEGORY_KEYS, { error: "Choose a vehicle category" }),
  plate: text("Plate", 2, 20),
  passengerCapacity: z.coerce.number({ error: "Seats must be a number" }).int().min(1).max(60),
});

export const driverSchema = z.object({
  name: text("Name", 2, 120),
  phone,
  email: email.optional(),
  vehicleId: z.uuid("Choose a valid vehicle").optional(),
});

// Multipart forms post booleans as the strings "true" / "false"
const boolish = z.preprocess((value) => (value === "true" ? true : value === "false" ? false : value), z.boolean({ error: "Choose active or inactive" }));

// Editing sends only what changed: every field is optional, and anything sent is validated like on creation
export const vehicleUpdateSchema = vehicleSchema.partial().extend({ isActive: boolish.optional() });

// A blank email or vehicle clears the value
const clearable = <T extends z.ZodType>(schema: T) => z.union([z.literal("").transform(() => null), schema]).nullable().optional();

export const driverUpdateSchema = z.object({
  name: text("Name", 2, 120).optional(),
  phone: phone.optional(),
  email: clearable(email),
  vehicleId: clearable(z.uuid("Choose a valid vehicle")),
  isActive: boolish.optional(),
});

export type VehicleUpdate = z.output<typeof vehicleUpdateSchema>;
export type DriverUpdate = z.output<typeof driverUpdateSchema>;
