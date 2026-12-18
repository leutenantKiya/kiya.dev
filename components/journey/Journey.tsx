"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getAwards } from "@/lib/awards";
import { getJourney, type Stop } from "@/lib/journey";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { CertificateShelf, CertificateViewer } from "./Certificates";
import { MedalArt, Patch, Ribbon } from "./marks";

/** How far down the screen the jet flies. */
const EYE = 0.56;
/** The strip of jet pictures (see CursorJet): seven views from above, rolled from hard left to hard right. */
const FRAMES = 7;

type Pt = { x: number; y: number };
type Along = Pt & { at: number };

/**
 * The route as points spaced along it, with the distance flown at each. Every leg is the same cubic the SVG
 * draws (it leaves one mark straight down and arrives at the next straight down), so finding a point is a
 * lookup here instead of a call into the browser, which measures the whole path again every time.
 */
function flatten(all: Pt[]): Along[] {
  const out: Along[] = [{ ...all[0], at: 0 }];
  let at = 0;
  for (let i = 1; i < all.length; i++) {
    const q = all[i - 1], p = all[i], mid = (q.y + p.y) / 2;
    for (let s = 1; s <= 24; s++) {
      const t = s / 24, u = 1 - t;
      const x = (u * u * u + 3 * u * u * t) * q.x + (3 * u * t * t + t * t * t) * p.x;
      const y = u * u * u * q.y + 3 * u * t * mid + t * t * t * p.y;
      const last = out[out.length - 1];
      at += Math.hypot(x - last.x, y - last.y);
      out.push({ x, y, at });
    }
  }
  return out;
}

/** The first index whose value reaches `v`, or the length when none does. */
function reach(list: Along[], v: number, key: "at" | "y") {
  let lo = 0, hi = list.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (list[m][key] < v) lo = m + 1;
    else hi = m;
  }
  return lo;
}

function Mark({ stop }: { stop: Stop }) {
  if (stop.medal) return <div className="stop-mark flex justify-center"><MedalArt medal={stop.medal} /></div>;
  if (stop.image) return <div className="stop-mark stop-round"><img src={stop.image} alt="" width={480} height={320} loading="lazy" className="h-full w-full object-cover" /></div>;
  return <div className="stop-mark">{stop.patch && <Patch name={stop.patch} />}</div>;
}

/**
 * From junior high to this year as one flight path. The path runs down the page from stop to stop; scrolling flies
 * the jet along it, leaving its contrails behind, and each stop comes up as the jet reaches it.
 */
export function Journey() {
  const { lang } = useLanguage();
  const { t } = useTranslation();
  const stops = getJourney(lang);
  const { certificates: shelf, ribbons } = getAwards(lang);
  // one shelf for all of them: the awards first, newest first, then the training and the committees
  const won = stops.flatMap((s) => s.medal?.certificate ?? []).reverse();
  const all = [...won, ...shelf];
  const [open, setOpen] = useState<number | null>(null);
  const route = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = route.current;
    if (!box) return;
    const svg = box.querySelector("svg.route")!, jet = box.querySelector<HTMLElement>(".route-jet")!;
    const [ahead, left, right] = [...svg.querySelectorAll<SVGPathElement>("path")];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rows: HTMLElement[] = [], total = 1, table: Along[] = [], centres: number[] = [];
    let at = -1, bank = 0, raf = 0, before = 0;

    /** The path goes through the middle of every mark, leaving each one straight down. */
    const layOut = () => {
      rows = [...box.querySelectorAll<HTMLElement>(".stop")];
      const b = box.getBoundingClientRect();
      // below 1024px the marks stand in one column on the left, and the path stays there to the end
      const narrow = window.innerWidth < 1024;
      const points = rows.map((r) => {
        const m = r.querySelector(".stop-mark")!.getBoundingClientRect();
        return { x: m.left + m.width / 2 - b.left, y: m.top + m.height / 2 - b.top };
      });
      centres = points.map((p) => p.y);
      const end = { x: narrow ? points[points.length - 1].x : b.width / 2, y: b.height };
      const all = [{ x: points[0].x, y: narrow ? 6 : -40 }, ...points, end];
      const d = all.map((p, i) => {
        if (i === 0) return `M${p.x.toFixed(1)} ${p.y}`;
        const q = all[i - 1], mid = (q.y + p.y) / 2;
        return `C${q.x.toFixed(1)} ${mid.toFixed(1)} ${p.x.toFixed(1)} ${mid.toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      }).join("");
      svg.setAttribute("viewBox", `0 0 ${b.width} ${b.height}`);
      for (const p of [ahead, left, right]) p.setAttribute("d", d);
      total = ahead.getTotalLength();
      table = flatten(all);
      // stretch the lookup to the browser's own length, so the contrails end exactly at the jet
      const scale = total / Math.max(1, table[table.length - 1].at);
      for (const p of table) p.at *= scale;
      for (const p of [left, right]) p.style.strokeDasharray = `${total} ${total}`;
      at = -1;
      wake();
    };

    const pointAt = (d: number): Pt => {
      const i = Math.min(table.length - 1, Math.max(1, reach(table, d, "at")));
      const a = table[i - 1], b = table[i], k = Math.min(1, Math.max(0, (d - a.at) / Math.max(0.001, b.at - a.at)));
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    };

    const frame = (now: number) => {
      if (!table.length) { raf = 0; return; }
      const dt = Math.min(0.05, (now - before) / 1000 || 0.016);
      before = now;
      const y = window.innerHeight * EYE - box.getBoundingClientRect().top;
      const found = reach(table, y, "y"), i = found < table.length ? found : -1;
      const b = table[i < 0 ? table.length - 1 : i], a = table[Math.max(0, (i < 0 ? table.length : i) - 1)];
      const goal = y <= table[0].y ? 0 : i < 0 ? total : a.at + (b.at - a.at) * ((y - a.y) / Math.max(0.01, b.y - a.y));
      if (at < 0 || reduced || Math.abs(goal - at) < 0.4) at = goal;
      else at += (goal - at) * (1 - Math.exp(-dt * 9));

      const p = pointAt(at), q = pointAt(Math.min(total, at + 6)), o = pointAt(Math.max(0, at - 6));
      const way = Math.atan2(q.y - o.y, q.x - o.x);
      const far = pointAt(Math.min(total, at + 90)), near = pointAt(Math.min(total, at + 70));
      let turn = Math.atan2(far.y - near.y, far.x - near.x) - way;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      bank += (Math.max(-1, Math.min(1, turn * 1.6)) - bank) * (1 - Math.exp(-dt * 6));
      jet.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) rotate(${way + Math.PI / 2}rad)`;
      jet.style.backgroundPositionX = `${(Math.round((bank + 1) / 2 * (FRAMES - 1)) / (FRAMES - 1)) * 100}%`;
      for (const s of [left, right]) s.style.strokeDashoffset = String(total - at);
      rows.forEach((r, k) => r.toggleAttribute("data-flown", reduced || p.y > centres[k] - 70));
      raf = at === goal ? 0 : requestAnimationFrame(frame);
    };
    function wake() {
      if (raf) return;
      before = performance.now();
      raf = requestAnimationFrame(frame);
    }
    layOut();
    const size = new ResizeObserver(layOut);
    size.observe(box);
    window.addEventListener("scroll", wake, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      window.removeEventListener("scroll", wake);
    };
  }, [lang, stops.length]);

  const link = "mt-3 inline-block font-medium underline decoration-1 underline-offset-[5px] hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

  return (
    <>
      <SectionTitle sectionId="experience" className="!text-white" />
      <div>
        <p className="hint !text-[#dbe8ff]">{t("sectionExperience")}</p>
      </div>
      <div ref={route} className="journey relative mt-8 lg:mt-12">
        <svg className="route pointer-events-none absolute inset-0 h-full w-full overflow-visible" fill="none" aria-hidden>
          <path className="route-ahead" />
          <path className="route-trail" transform="translate(-6 0)" />
          <path className="route-trail" transform="translate(6 0)" />
        </svg>
        <ol className="relative">
          {stops.map((s) => (
            <li key={s.title} className="stop">
              <Mark stop={s} />
              <div className="stop-words">
                <p className="text-base text-[#cfe0ff]">{s.date}</p>
                <h3 className="mt-1 text-[clamp(1.45rem,2.1vw,2rem)] leading-[1.08]">{s.title}</h3>
                {s.org && <p className="mt-1 text-lg text-[#dbe8ff]">{s.org}</p>}
                <p className="mt-2.5 text-base leading-relaxed lg:text-[17px]">{s.text}</p>
                {s.medal?.certificate && (
                  <button type="button" onClick={() => setOpen(won.findIndex((c) => c.file === s.medal!.certificate!.file))} className={`${link} cursor-pointer ${s.link ? "mx-3 first:ml-0" : ""}`}>{t("certificateSee")}</button>
                )}
                {s.link && (s.link.href.startsWith("/")
                  ? <Link href={s.link.href} className={link}>{s.link.label}</Link>
                  : <a href={s.link.href} target="_blank" rel="noopener noreferrer" className={link}>{s.link.label}</a>)}
              </div>
            </li>
          ))}
        </ol>
        <div aria-hidden className="route-jet" />
      </div>
      <div>
        <CertificateShelf all={all} onOpen={setOpen} />
        <h3 className="mt-14 text-xl">{t("alsoTitle")}</h3>
        <ul className="mt-5 flex flex-col gap-x-14 gap-y-4 md:flex-row md:flex-wrap">
          {ribbons.map((i) => (
            <li key={i.name} className="flex items-center gap-4">
              <Ribbon stripes={i.stripes} />
              <span className="leading-snug">
                <span className="block font-medium">{i.name}</span>
                <span className="block text-[#dbe8ff]">{i.note}</span>
              </span>
            </li>
          ))}
        </ul>
        <CertificateViewer all={all} open={open} onChange={setOpen} />
      </div>
    </>
  );
}
