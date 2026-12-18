import type { ReactNode } from "react";
import { About } from "@/components/about/About";
import { Contact } from "@/components/contact/Contact";
import FeedbackJar from "@/components/contact/FeedbackJar";
import { FlightStage } from "@/components/flight/FlightStage";
import { Hero } from "@/components/hero/Hero";
import { Journey } from "@/components/journey/Journey";
import { LabIndex } from "@/components/lab/LabIndex";
import { RoomDive } from "@/components/room/RoomDive";
import { Hangar } from "@/components/skills/Hangar";
import { Missions } from "@/components/work/Missions";
import { RevealSection } from "@/components/ui/RevealSection";

/** A section with its own field of colour. It covers the sky; the ones without a Field are windows onto it. */
function Field({ id, tone = "", children }: { id: string; tone?: "" | "field-air" | "field-sky"; children: ReactNode }) {
  return (
    <div className={`field ${tone} relative z-10`}>
      <RevealSection id={id} className="mx-auto max-w-[1440px] scroll-mt-16 px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
        {children}
      </RevealSection>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <FlightStage />
      <Hero />
      <Missions />
      <Field id="lab" tone="field-air"><LabIndex /></Field>
      <Hangar />
      <Field id="about"><About /></Field>
      <RoomDive />
      <Field id="experience" tone="field-sky"><Journey /></Field>
      <Contact />
      <Field id="notes"><FeedbackJar /></Field>
    </>
  );
}
