import aboutJson from "@/content/about.json";
import type { Lang } from "@/components/providers/LanguageProvider";

export type LocalizedText = { en: string; id: string };

export const about = aboutJson;

export function getAbout(lang: Lang) {
  const pick = (t: LocalizedText) => t[lang] || t.en;
  return {
    paragraphs: aboutJson.paragraphs[lang] || aboutJson.paragraphs.en,
    contactLine: pick(aboutJson.contactLine),
    labLine: pick(aboutJson.labLine),
    card: aboutJson.card.map((c) => ({ label: pick(c.label), value: pick(c.value) })),
    courses: { title: pick(aboutJson.courses.title), items: aboutJson.courses.items[lang] || aboutJson.courses.items.en },
  };
}
