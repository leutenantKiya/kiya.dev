"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";
import { getSections } from "@/lib/profile";

/** The section's heading, set large. Each word sits in its own mask so it can rise into place when the
 *  section is revealed (see .reveal in globals.css); screen readers get the plain label. */
export function SectionTitle({ sectionId }: { sectionId: string }) {
  const { lang } = useLanguage();
  const sections = getSections(lang);
  const label = sections.find((s) => s.id === sectionId)?.label ?? sectionId;

  return (
    <h2
      aria-label={label}
      className="section-title text-[clamp(2.75rem,7vw,5.75rem)] font-semibold leading-[0.95] tracking-[-0.03em] text-text [text-wrap:balance]"
    >
      {label.split(" ").map((word, i) => (
        <span key={i} aria-hidden className="title-word">
          <span style={{ ["--i" as string]: i }}>{word}</span>{" "}
        </span>
      ))}
    </h2>
  );
}
