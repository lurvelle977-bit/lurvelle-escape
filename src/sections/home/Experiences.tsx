import Link from "next/link";
import SectionHeader from "@/components/ui/SectionHeader";
import { BOOKING_HREF } from "@/config/site";
import { getHomeExperiences } from "@/server/services/content.service";
import ExperienceCard from "./ExperienceCard";

// The path from browsing to booking, in the same words the booking page uses
const steps = [
  { title: "Choose", text: "Pick an experience, or describe your own route." },
  { title: "Request", text: "Send your date, pickup and group size. It takes two minutes." },
  { title: "Confirm", text: "We reply with availability and a quotation. Nothing is charged until you accept." },
];

// Experiences: browse the tours, send a request for one, or ask for something bespoke
export default async function Experiences() {
  const experiences = await getHomeExperiences();
  const featured = experiences.find((e) => e.featured) ?? experiences[0];
  const others = experiences.filter((e) => e !== featured);

  return (
    <section id="experiences" className="pt-[90px] pb-5 lg:pt-[130px] lg:pb-10">
      <div className="site-container">
        <div className="lg:flex lg:items-end lg:justify-between lg:gap-10">
          <SectionHeader eyebrow="01 — Experiences" title="Handpicked journeys around Portugal" titleClassName="lg:max-w-[12em]" />
          <div className="mt-4 lg:mt-0 lg:max-w-[340px] lg:pb-1.5">
            <p className="text-sm leading-[1.7] text-pretty text-muted 2xl:text-[15px]">
              Every tour is private, unhurried and yours to shape. Choose one to start a request.
            </p>
            <Link href="/destinations" className="mt-3 inline-block text-[13px] text-gold underline-offset-4 hover:text-gold-light hover:underline">
              See them all on the map
            </Link>
          </div>
        </div>

        <ol className="mt-10 grid gap-5 border-y border-cream/10 py-6 md:grid-cols-3 md:gap-8 lg:mt-14">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-4">
              <span className="font-serif text-[22px] leading-none text-gold tabular-nums">{index + 1}</span>
              <div>
                <h3 className="text-[13px] font-semibold tracking-[1.6px] text-cream uppercase">{step.title}</h3>
                <p className="mt-1.5 text-[13px] leading-[1.65] text-pretty text-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>

        {experiences.length > 0 && (
          <div className="mt-8 grid gap-5 md:grid-cols-2 md:gap-6 lg:mt-10 lg:grid-cols-3">
            {featured && <ExperienceCard tour={featured} index={0} featured />}
            {others.map((tour, i) => (
              <ExperienceCard key={tour.id} tour={tour} index={i + 1} />
            ))}
          </div>
        )}

        {/* Bespoke route: the booking form already supports a custom destination */}
        <div className="mt-6 flex flex-col gap-5 rounded-[4px] border border-gold/30 bg-gold/6 p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div>
            <h3 className="font-serif text-[22px] text-cream lg:text-2xl">Something else in mind?</h3>
            <p className="mt-2 max-w-[48ch] text-[13.5px] leading-[1.7] text-pretty text-sand">
              Tell us where you want to go and we will plan a custom private tour around you. Price on request.
            </p>
          </div>
          <Link
            href={BOOKING_HREF}
            className="inline-flex shrink-0 items-center justify-center self-start rounded-full bg-gold px-7 py-3.5 text-xs font-semibold tracking-[1.5px] text-dark uppercase transition-colors duration-300 hover:bg-gold-light hover:text-dark md:self-auto"
          >
            Plan a custom tour
          </Link>
        </div>
      </div>
    </section>
  );
}
