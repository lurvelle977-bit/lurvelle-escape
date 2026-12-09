import type { VehicleCategory } from "@/lib/vehicleCategories";

// A destination offered by the catalog, with what the summary needs to show it
export type Destination = {
  id: string;
  name: string;
  image: string | null;
  // Starting price in euros
  cost: number;
  durationHours: number;
  region: string;
};

// The request as the customer fills it in. These are the exact fields (and lowercase values) the API accepts.
export type FormData = {
  bookingType: "" | "tour" | "vehicle";
  vehicleCategory: "" | VehicleCategory;
  destinationType: "" | "catalog" | "custom";
  destination: string;
  customDestination: string;
  travelDate: string;
  pickupLocation: string;
  passengers: number;
  notes: string;
  name: string;
  email: string;
  whatsapp: string;
};

export const initialData: FormData = {
  bookingType: "",
  vehicleCategory: "",
  destinationType: "",
  destination: "",
  customDestination: "",
  travelDate: "",
  pickupLocation: "",
  passengers: 2,
  notes: "",
  name: "",
  email: "",
  whatsapp: "",
};

export type FieldErrors = Partial<Record<string, string[]>>;

export type StepId = "service" | "destination" | "details" | "contact";

// The wizard: one question per step
export const STEPS: { id: StepId; label: string; title: string }[] = [
  { id: "service", label: "Service", title: "What would you like?" },
  { id: "destination", label: "Destination", title: "Where to?" },
  { id: "details", label: "Details", title: "When, and who's coming?" },
  { id: "contact", label: "Contact", title: "Where can we reach you?" },
];

// Which step each field lives on, so a server error can send the visitor back to the right place
export const FIELD_STEP: Record<string, StepId> = {
  bookingType: "service",
  vehicleCategory: "service",
  destinationType: "destination",
  destination: "destination",
  customDestination: "destination",
  travelDate: "details",
  pickupLocation: "details",
  passengers: "details",
  notes: "details",
  name: "contact",
  email: "contact",
  whatsapp: "contact",
};

// Checks one step, with the same rules and wording as the server (server/validation/booking.ts), so nothing valid here is rejected later.
// `today` is an ISO date (yyyy-mm-dd).
export function validateStep(step: StepId, data: FormData, today: string): FieldErrors {
  const errors: FieldErrors = {};

  if (step === "service") {
    if (!data.bookingType) errors.bookingType = ["Choose a service"];
    else if (data.bookingType === "vehicle" && !data.vehicleCategory) errors.vehicleCategory = ["Choose a vehicle"];
  }

  if (step === "destination") {
    if (!data.destinationType) errors.destinationType = ["Choose a destination"];
    else if (data.destinationType === "catalog" && !data.destination) errors.destination = ["Choose a destination"];
    else if (data.destinationType === "custom" && data.customDestination.trim().length < 2) errors.customDestination = ["Tell us where you would like to go"];
  }

  if (step === "details") {
    if (!data.travelDate) errors.travelDate = ["Choose a travel date"];
    else if (data.travelDate < today) errors.travelDate = ["Travel date cannot be in the past"];
    if (data.pickupLocation.trim().length < 2) errors.pickupLocation = ["Enter a pickup location"];
    if (!Number.isInteger(data.passengers) || data.passengers < 1) errors.passengers = ["At least 1 passenger"];
    else if (data.passengers > 60) errors.passengers = ["For groups above 60 please contact us directly"];
  }

  if (step === "contact") {
    if (data.name.trim().length < 2) errors.name = ["Enter your name"];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email.trim())) errors.email = ["Enter a valid email address"];
    if (!/^\+[1-9]\d{7,14}$/.test(data.whatsapp)) errors.whatsapp = ["Enter your WhatsApp number with its country code"];
  }

  return errors;
}
