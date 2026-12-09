"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { prefersReducedMotion } from "@/lib/motion";
import { VEHICLE_CATEGORIES, type VehicleCategory } from "@/lib/vehicleCategories";
import { ContactStep, DestinationStep, DetailsStep, ServiceStep } from "./BookingSteps";
import StepRail from "./StepRail";
import TripSummary, { TripSummaryCompact } from "./TripSummary";
import { FIELD_STEP, initialData, STEPS, validateStep, type Destination, type FieldErrors, type FormData } from "./lib/steps";

// The step title with its last word in gold, like the headings elsewhere on the site
function StepTitle({ text }: { text: string }) {
  const match = text.match(/^(.*\s)([^\s]+?)([?.!]*)$/);
  if (!match) return <>{text}</>;
  return (
    <>
      {match[1]}
      <em className="text-gold">{match[2]}</em>
      {match[3]}
    </>
  );
}

// Booking request wizard: service, destination, trip details, contact, then send. The request is the same as always; the page only asks for it one question at a time.
export default function BookingForm({
  destinations,
  initialDestination,
  vehicleCategories,
}: {
  destinations: Destination[];
  initialDestination?: string;
  vehicleCategories: VehicleCategory[];
}) {
  const router = useRouter();
  // Arriving from a destination on the destinations page means a tour to that place, so the first two questions are already answered
  const preset = destinations.some((entry) => entry.id === initialDestination) ? initialDestination! : "";
  const [data, setData] = useState<FormData>(() => ({
    ...initialData,
    bookingType: preset ? "tour" : "",
    destinationType: preset ? "catalog" : initialDestination === "custom" ? "custom" : "",
    destination: preset,
  }));
  const [stepIndex, setStepIndex] = useState(preset ? 2 : 0);
  const [reached, setReached] = useState(preset ? 2 : 0);
  // Which way the visitor is travelling, so the next step slides in from that side
  const [direction, setDirection] = useState<1 | -1>(1);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // One key per form visit lets the server ignore accidental double submissions
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [today] = useState(() => new Date().toISOString().slice(0, 10));

  const wizardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const movedRef = useRef(false);

  const step = STEPS[stepIndex];
  const last = stepIndex === STEPS.length - 1;
  const destination = destinations.find((entry) => entry.id === data.destination);
  const vehicleLabel = data.vehicleCategory ? VEHICLE_CATEGORIES[data.vehicleCategory] : undefined;

  // Editing a field clears its error
  const set = useCallback(<K extends keyof FormData>(key: K, value: FormData[K]) => {
    setData((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => (previous[key] ? { ...previous, [key]: undefined } : previous));
  }, []);

  const goTo = (index: number) => {
    setDirection(index >= stepIndex ? 1 : -1);
    setFormError("");
    setErrors({});
    movedRef.current = true;
    setStepIndex(index);
  };

  // After a step change, move focus to the new question (so keyboard and screen-reader users land on it) and keep it in view
  useEffect(() => {
    if (!movedRef.current) return;
    headingRef.current?.focus({ preventScroll: true });
    const wizard = wizardRef.current;
    if (wizard && wizard.getBoundingClientRect().top < 80) wizard.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [stepIndex]);

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setFormError("");
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, idempotencyKey }),
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.ok) {
        const params = new URLSearchParams({ ref: result.data.reference, t: new URL(result.data.trackingPath, location.origin).searchParams.get("t") ?? "" });
        // Stay in the submitting state while navigating so the button cannot be pressed twice
        router.push(`/book/success?${params}`);
        return;
      }
      if (result?.error?.details) {
        // Show the problem where it can be fixed: the earliest step that has an error
        const details = result.error.details as FieldErrors;
        setErrors(details);
        const target = Math.min(...Object.keys(details).map((field) => STEPS.findIndex((candidate) => candidate.id === FIELD_STEP[field])).filter((index) => index >= 0));
        if (Number.isFinite(target)) {
          setDirection(-1);
          movedRef.current = true;
          setStepIndex(target);
        }
      }
      setFormError(result?.error?.message ?? "We could not send your request. Please try again.");
    } catch {
      setFormError("We could not reach the server. Check your connection and try again.");
    }
    setSubmitting(false);
  };

  const handleNext = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validateStep(step.id, data, today);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      // Put the cursor on the first field that needs attention
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus());
      return;
    }
    setErrors({});
    if (last) {
      void submit();
      return;
    }
    setReached((previous) => Math.max(previous, stepIndex + 1));
    goTo(stepIndex + 1);
  };

  const summaryProps = { data, destination, vehicleLabel, passengersKnown: reached >= 2 };

  return (
    <div ref={wizardRef} className="grid scroll-mt-28 gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14">
      <div>
        <StepRail current={stepIndex} reached={reached} onGo={goTo} />
        {/* Announces each step to screen readers */}
        <p className="sr-only" aria-live="polite">
          Step {stepIndex + 1} of {STEPS.length}: {step.label}
        </p>

        {/* Small screens: the trip so far, as a one-line card above the question */}
        <div className="mt-6 lg:hidden">
          <TripSummaryCompact {...summaryProps} />
        </div>

        <form onSubmit={handleNext} noValidate className="mt-8">
          <div key={step.id} className="animate-step-in" style={{ "--step-shift": `${direction * 16}px` } as CSSProperties}>
            <h2 ref={headingRef} tabIndex={-1} className="font-serif text-[30px] leading-[1.1] font-medium text-cream outline-none md:text-[38px]">
              <StepTitle text={step.title} />
            </h2>

            <div className="mt-7">
              {step.id === "service" && <ServiceStep data={data} errors={errors} set={set} vehicleCategories={vehicleCategories} />}
              {step.id === "destination" && <DestinationStep data={data} errors={errors} set={set} destinations={destinations} />}
              {step.id === "details" && <DetailsStep data={data} errors={errors} set={set} today={today} />}
              {step.id === "contact" && <ContactStep data={data} errors={errors} set={set} />}
            </div>
          </div>

          {formError && (
            <p role="alert" className="mt-6 text-[13px] text-[#e8907f]">
              {formError}
            </p>
          )}

          {last && <p className="mt-6 text-[12.5px] leading-[1.7] text-muted">Sending this asks us to review your trip. It is not a confirmed booking, and nothing is charged until you accept your quotation.</p>}

          <div className="mt-9 flex items-center justify-between gap-4">
            {stepIndex > 0 ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => goTo(stepIndex - 1)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-2 text-[13px] text-sand outline-none transition-[color,transform] duration-150 hover:text-cream focus-visible:ring-2 focus-visible:ring-cream/60 active:scale-[0.97] disabled:opacity-50"
              >
                <ArrowLeft size={16} aria-hidden="true" />
                Back
              </button>
            ) : (
              <span />
            )}
            <button type="submit" disabled={submitting} className={buttonClasses("gold", "gap-2.5 px-9 py-[16px] active:scale-[0.97] disabled:cursor-wait disabled:opacity-60")}>
              {last ? (submitting ? "Sending…" : "Send request") : "Continue"}
              {!last && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </div>
        </form>
      </div>

      {/* Desktop: the trip fills in beside the questions */}
      <div className="hidden lg:block">
        <div className="sticky top-[100px] max-h-[calc(100svh-120px)] overflow-y-auto [scrollbar-width:none]">
          <TripSummary {...summaryProps} />
        </div>
      </div>
    </div>
  );
}
