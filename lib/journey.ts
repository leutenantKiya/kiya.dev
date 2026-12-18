import journeyJson from "@/content/journey.json";
import { getAwards, type Medal } from "@/lib/awards";
import { getExperiences } from "@/lib/experience";
import type { Lang } from "@/components/providers/LanguageProvider";
import type { LocalizedText } from "@/lib/about";

export type PatchName = "study" | "teach" | "build";
export type Stop = {
  date: string;
  title: string;
  /** Who it was for, when the title doesn't say. */
  org?: string;
  text: string;
  link?: { href: string; label: string };
  /** What marks the stop on the path: a drawn patch, a medal, or a picture of what was built. */
  patch?: PatchName;
  medal?: Medal;
  image?: string;
};

type Raw = {
  patch?: string;
  medal?: number;
  image?: string;
  job?: string;
  date?: LocalizedText;
  title?: LocalizedText;
  text?: LocalizedText;
  link?: { href: string; label: LocalizedText };
};

/** The stops in the order they were flown. Jobs and medals keep their words in experience.json and awards.json. */
export function getJourney(lang: Lang): Stop[] {
  const pick = (t?: LocalizedText) => (t ? t[lang] || t.en : "");
  const jobs = getExperiences(lang);
  const { medals } = getAwards(lang);
  return (journeyJson as Raw[]).map((s) => {
    if (s.medal !== undefined) {
      const medal = medals[s.medal];
      return { date: medal.date, title: medal.title, text: medal.text, link: medal.link, medal };
    }
    const mark = { patch: s.patch as PatchName | undefined, image: s.image };
    if (s.job) {
      const job = jobs.find((e) => e.org === s.job && e.type === "work");
      if (!job) throw new Error(`Unknown job in journey.json: ${s.job}`);
      return { ...mark, date: pick(s.date), title: job.role, org: s.job === "Independent" ? undefined : job.org, text: job.summary };
    }
    return { ...mark, date: pick(s.date), title: pick(s.title), text: pick(s.text), link: s.link && { href: s.link.href, label: pick(s.link.label) } };
  });
}
