import skillsJson from "@/content/skills.json";
import { projects } from "@/lib/projects";
import type { Lang } from "@/components/providers/LanguageProvider";

export type Skill = {
  id: string;
  title: string;
  summary: string;
  tools: string[];
  proof: string[];
  /** The part of the aircraft that stands for this skill in the hangar, and why. */
  part: string;
  why: string;
  /** Where it was put to use: a case study, or a live site for work without one. */
  work: { title: string; image: string; href: string; line: string }[];
};

type Work = { slug?: string; title?: string; image?: string; href?: string; line: { en: string; id: string } };

export function getSkills(lang: Lang): Skill[] {
  return skillsJson.map((s) => ({
    id: s.id,
    title: s.title[lang] ?? s.title.en,
    summary: s.summary[lang] ?? s.summary.en,
    tools: s.tools,
    proof: s.proof[lang] ?? s.proof.en,
    part: s.part[lang] ?? s.part.en,
    why: s.why[lang] ?? s.why.en,
    work: (s.work as Work[]).map((w) => {
      const p = projects.find((q) => q.slug === w.slug);
      return {
        title: w.title ?? p?.title ?? "",
        image: w.image ?? p?.previews?.[0] ?? (p?.preview as string),
        href: w.href ?? `/work/${w.slug}`,
        line: w.line[lang] ?? w.line.en,
      };
    }),
  }));
}
