import type { Metadata } from "next";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import Eyebrow from "@/components/ui/Eyebrow";
import BookingForm from "@/features/booking/BookingForm";
import { VEHICLE_CATEGORY_KEYS } from "@/lib/vehicleCategories";
import { db } from "@/server/db/pool";
import { listVehicles } from "@/server/repositories/resource.repository";
import { getPublicDestinations } from "@/server/services/content.service";

export const metadata: Metadata = {
  title: "Book a tour or ride",
  description: "Request a private tour or chauffeur ride. We review every request and reply with availability and pricing.",
  alternates: { canonical: "/book" },
};

// Destinations and vehicles are read from Postgres, so render per request instead of at build time
export const dynamic = "force-dynamic";

// Booking page: a request form, not an instant booking
export default async function BookPage({ searchParams }: PageProps<"/book">) {
  const { destination } = await searchParams;
  const { tours } = await getPublicDestinations();
  // Only offer categories that have at least one active vehicle registered in the admin dashboard
  const activeCategories = new Set((await listVehicles(db)).filter((vehicle) => vehicle.isActive).map((vehicle) => vehicle.category));
  const vehicleCategories = VEHICLE_CATEGORY_KEYS.filter((key) => activeCategories.has(key));
  return (
    <>
      <Navbar page="destinations" />
      <main className="site-container pt-[104px] pb-20 lg:pt-[140px] lg:pb-[110px]">
        <div className="mx-auto max-w-[1120px]">
          <header className="mb-9 lg:mb-12">
            <Eyebrow>Booking request</Eyebrow>
            <h1 className="mt-3 font-serif text-[34px] leading-[1.1] font-medium text-cream lg:text-[44px]">
              Plan your <em className="text-gold">escape</em>
            </h1>
          </header>
          <BookingForm
            destinations={tours.map(({ id, name, image, cost, durationHours, region }) => ({ id, name, image, cost, durationHours, region }))}
            vehicleCategories={vehicleCategories}
            initialDestination={typeof destination === "string" ? destination : undefined}
          />
        </div>
      </main>
      <Footer />
    </>
  );
}
