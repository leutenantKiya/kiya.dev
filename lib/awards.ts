import awardsJson from "@/content/awards.json";
import type { Lang } from "@/components/providers/LanguageProvider";
import type { LocalizedText } from "@/lib/about";

/** A scan in public/certificates, as {file}.webp and {file}-small.webp. ID numbers and birth dates are painted out of the files. */
export type Scan = { file: string; w: number; h: number };
export type Certificate = Scan & { name: string; note: string; href?: string };
export type Medal = {
  /** "wave" draws the wave-energy mark and "cap" a graduation cap; anything else is set as text on the disc. */
  mark: string;
  metal: "gold" | "bronze";
  stripes: string[];
  title: string;
  date: string;
  text: string;
  link?: { href: string; label: string };
  certificate?: Certificate;
};
export type RibbonItem = { stripes: string[]; name: string; note: string };

type RawMedal = { mark: string; metal: string; stripes: string[]; title: LocalizedText; date: LocalizedText; text: LocalizedText; link?: { href: string; label: LocalizedText }; certificate?: Scan };
type RawItem = { stripes: string[]; name: LocalizedText; note: LocalizedText; home: boolean; href?: string; certificate?: Scan };
const raw = awardsJson as { medals: RawMedal[]; ribbons: { title: LocalizedText; items: RawItem[] }[] };

/**
 * The medals are stops on the flight path. The rest of the first group (competitions) is told by other stops,
 * so what is left are the committees and the training: those with a scan to show, and those without.
 */
export function getAwards(lang: Lang): { medals: Medal[]; certificates: Certificate[]; ribbons: RibbonItem[] } {
  const pick = (t: LocalizedText) => t[lang] || t.en;
  const [committees, training] = raw.ribbons.slice(1).map((g) => g.items.filter((i) => i.home));
  return {
    medals: raw.medals.map((m) => ({
      mark: m.mark,
      metal: m.metal as Medal["metal"],
      stripes: m.stripes,
      title: pick(m.title),
      date: pick(m.date),
      text: pick(m.text),
      link: m.link && { href: m.link.href, label: pick(m.link.label) },
      certificate: m.certificate && { ...m.certificate, name: pick(m.title), note: pick(m.date) },
    })),
    certificates: [...training, ...committees].flatMap((i) => (i.certificate ? [{ ...i.certificate, name: pick(i.name), note: pick(i.note), href: i.href }] : [])),
    ribbons: [...committees, ...training].filter((i) => !i.certificate).map((i) => ({ stripes: i.stripes, name: pick(i.name), note: pick(i.note) })),
  };
}
