import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import ButtonLink from "@/components/ui/Button";
import Eyebrow from "@/components/ui/Eyebrow";
import { NextSteps } from "@/features/booking/TripSummary";
import { isValidCustomerToken } from "@/server/auth/tokens";
import { REFERENCE_PATTERN } from "@/server/domain/reference";

export const metadata: Metadata = { title: "Request received", robots: { index: false } };

// Shown after a booking request is submitted. It shows the reference only, never personal details,
// and it does not say the booking is confirmed because it is still awaiting review.
export default async function BookingSuccessPage({ searchParams }: PageProps<"/book/success">) {
  const { ref, t } = await searchParams;
  const reference = typeof ref === "string" ? ref : "";
  const token = typeof t === "string" ? t : "";
  if (!REFERENCE_PATTERN.test(reference) || !isValidCustomerToken(reference, token)) notFound();

  return (
    <>
      <Navbar page="destinations" />
      <main className="site-container pt-[104px] pb-24 lg:pt-[150px] lg:pb-[130px]">
        <div className="mx-auto grid max-w-[980px] gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-16">
          <div>
            <span className="animate-land flex size-12 items-center justify-center rounded-full bg-gold text-dark">
              <Check size={22} aria-hidden="true" />
            </span>
            <Eyebrow className="mt-7">Request received</Eyebrow>
            <h1 className="mt-3 font-serif text-[36px] leading-[1.08] font-medium text-cream md:text-[46px]">
              Thank you, <em className="text-gold">we have your request</em>
            </h1>
            <p className="mt-5 max-w-[520px] text-[15px] leading-[1.8] text-pretty text-sand">
              Your request is <strong className="font-semibold text-cream">awaiting review</strong> and is not a confirmed booking yet. Our team will contact you about availability and pricing, usually within a few hours. We will
              also email you a copy of your request.
            </p>

            <div className="mt-8 inline-block rounded-[14px] border border-cream/10 bg-charcoal/70 px-7 py-5">
              <p className="text-[11px] tracking-[2px] text-muted uppercase">Booking reference</p>
              <p className="mt-1 font-serif text-[28px] tracking-[2px] text-gold" data-testid="booking-reference">
                {reference}
              </p>
            </div>

            <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <ButtonLink href={`/booking/${reference}?t=${token}`} className="px-8 py-[15px]">
                Follow your request
              </ButtonLink>
              <Link href="/" className="text-[13px] text-sand hover:text-cream">
                Back to home
              </Link>
            </div>
            <p className="mt-6 text-[12px] text-faint">Keep your reference handy and quote it if you contact us.</p>
          </div>

          <aside aria-label="What happens next" className="rounded-[18px] border border-cream/10 bg-charcoal/70 p-6 shadow-[0_24px_60px_rgb(0_0_0/0.4)]">
            <p className="mb-5 text-[10.5px] font-semibold tracking-[1.8px] text-gold uppercase">What happens next</p>
            <NextSteps />
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
