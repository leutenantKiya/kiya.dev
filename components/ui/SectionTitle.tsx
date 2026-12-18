"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";

const TITLES: Record<string, [string, string]> = {
  about: ["Who's in the cockpit", "Siapa di kokpit"],
  work: ["Five projects", "Lima proyek"],
  skills: ["Skills, part by part", "Keahlian, per bagian"],
  experience: ["The flight so far", "Penerbangan sejauh ini"],
  lab: ["More from the hangar", "Lainnya dari hanggar"],
  contact: ["Need a wingman?", "Butuh wingman?"],
};

/** The section's heading, set large. Each word sits in its own mask so it can rise into place when the
 *  section is revealed (see .reveal in globals.css); screen readers get the plain line. */
export function SectionTitle({ sectionId, className = "" }: { sectionId: string; className?: string }) {
  const { lang } = useLanguage();
  const label = TITLES[sectionId]?.[lang === "id" ? 1 : 0] ?? sectionId;

  return (
    <h2 aria-label={label} className={`text-[clamp(2.1rem,4.1vw,3.75rem)] leading-[1.02] text-text [text-wrap:balance] ${className}`}>
      {label.split(" ").map((word, i) => (
        <span key={i} aria-hidden>
          <span className="title-word">
            <span style={{ ["--i" as string]: i }}>{word}</span>
          </span>{" "}
        </span>
      ))}
    </h2>
  );
}
