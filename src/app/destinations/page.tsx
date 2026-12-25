import type { Metadata } from "next";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import JsonLd from "@/components/seo/JsonLd";
import DestinationsExplorer from "@/features/destinations/DestinationsExplorer";
import { toursJsonLd } from "@/lib/structuredData";
import { getPublicDestinations } from "@/server/services/content.service";

export const metadata: Metadata = {
  title: "Destinations",
  description: "Private day tours from Lisbon to Sintra, Arrábida, Óbidos, Évora, Porto and beyond — filter by region and budget.",
  alternates: { canonical: "/destinations" },
};

// Destinations reads from Postgres, so render per request instead of at build time
export const dynamic = "force-dynamic";

// Destinations page: interactive map of tours around Portugal
export default async function DestinationsPage() {
  const { tours, defaultId } = await getPublicDestinations();
  return (
    <>
      <JsonLd data={toursJsonLd(tours)} />
      <Navbar page="destinations" />
      <DestinationsExplorer tours={tours} defaultId={defaultId} />
      <Footer wide />
    </>
  );
}
