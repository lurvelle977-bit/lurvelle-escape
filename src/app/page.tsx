import type { Metadata } from "next";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import JsonLd from "@/components/seo/JsonLd";
import ContactSection from "@/features/contact/ContactSection";
import { businessJsonLd } from "@/lib/structuredData";
import About from "@/sections/home/About";
import ComfortTiers from "@/sections/home/ComfortTiers";
import Experiences from "@/sections/home/Experiences";
import Fleet from "@/sections/home/Fleet";
import Hero from "@/sections/home/Hero";
import TrustBar from "@/sections/home/TrustBar";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Experiences reads from Postgres, so render per request instead of at build time
export const dynamic = "force-dynamic";

// Home page: sections in the order of the design
export default function HomePage() {
  return (
    <>
      <JsonLd data={businessJsonLd()} />
      <Navbar page="home" />
      <main className="overflow-x-hidden">
        <Hero />
        <TrustBar />
        <Experiences />
        <ComfortTiers />
        <Fleet />
        <About />
        <ContactSection />
      </main>
      <Footer />
    </>
  );
}