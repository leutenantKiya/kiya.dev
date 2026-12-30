"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getSkills } from "@/lib/skills";
import { flight } from "@/components/flight/store";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { SectionTitle } from "@/components/ui/SectionTitle";

/** Screens of scroll from one skill to the next, and the rest before the first and after the last. */
const STEP = 0.48;
const REST = 0.12;
/** The 3D scene holds each part a little past its step (components/flight/SkillsAct), so it runs this far
 *  ahead of the list: the aircraft is half way round exactly when the next skill opens. */
const LEAD = 0.245;

/**
 * Skills as parts of the aircraft: the section pins, and scrolling opens one skill after the other while
 * the jet turns to the part that stands for it. Every skill has a label on its part (the 3D scene says where
 * that is); choosing one scrolls to that skill. The panel shows what was built with it.
 */
export function Hangar() {
  const { lang } = useLanguage();
  const { t } = useTranslation();
  const skills = getSkills(lang);
  const last = skills.length - 1;
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [still, setStill] = useState(false);
  const tags = useRef<(HTMLButtonElement | null)[]>([]);
  const leads = useRef<(SVGLineElement | null)[]>([]);
  const places = useRef<{ x: number; y: number }[]>([]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    let raf = 0;
    const read = () => {
      raf = 0;
      const at = (-el.getBoundingClientRect().top / window.innerHeight - REST) / STEP;
      setActive(Math.min(last, Math.max(0, Math.round(at))));
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [last]);

  // With reduced motion the aircraft doesn't follow the scroll, it only changes with the list.
  useEffect(() => {
    if (still && flight.act === "skills") flight.u = active + 0.12;
  }, [still, active]);

  // Each label floats above its part, keeps clear of the panel, and moves up when it would cover another one.
  useEffect(() => {
    flight.pins = (at) => {
      const w = window.innerWidth, h = window.innerHeight;
      const cx = at.reduce((n, p) => n + p.x, 0) / at.length, cy = at.reduce((n, p) => n + p.y, 0) / at.length;
      const goal = at.map((p, i) => {
        const half = (tags.current[i]?.offsetWidth ?? 180) / 2;
        // outwards from the middle of the aircraft, and always a good way up or down, off the metal
        const away = Math.hypot(p.x - cx, p.y - cy) || 1;
        const dx = ((p.x - cx) / away) * 90, dy = p.y > cy + 40 ? 120 : -130;
        return { x: Math.min(w - half - 24, Math.max(w * 0.5 + half, p.x + dx)), y: Math.min(h - 60, Math.max(150, p.y + dy)), half };
      });
      const order = goal.map((_, i) => i).sort((a, b) => goal[b].y - goal[a].y);
      order.forEach((i, n) => {
        for (const j of order.slice(0, n)) {
          if (Math.abs(goal[i].x - goal[j].x) < goal[i].half + goal[j].half + 12 && goal[j].y - goal[i].y < 56) goal[i].y = goal[j].y - 56;
        }
      });
      goal.forEach((g, i) => {
        const now = (places.current[i] ??= { x: g.x, y: g.y });
        now.x += (g.x - now.x) * 0.16;
        now.y += (g.y - now.y) * 0.16;
        const tag = tags.current[i], lead = leads.current[i];
        if (!tag || !lead) return;
        tag.style.transform = `translate(${now.x.toFixed(1)}px, ${now.y.toFixed(1)}px) translate(-50%, -50%)`;
        tag.style.visibility = "visible";
        lead.setAttribute("x1", now.x.toFixed(1));
        lead.setAttribute("y1", (now.y + (at[i].y > now.y ? 22 : -22)).toFixed(1));
        lead.setAttribute("x2", at[i].x.toFixed(1));
        lead.setAttribute("y2", at[i].y.toFixed(1));
      });
    };
    return () => { flight.pins = null; };
  }, []);

  const go = useCallback((i: number) => {
    const el = root.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY + (REST + i * STEP) * window.innerHeight;
    window.scrollTo({ top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

  const arrow = "flex h-11 w-11 items-center justify-center bg-white text-ink transition-colors duration-200 hover:bg-[#dbe6f4] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ink disabled:opacity-35 disabled:hover:bg-white";

  return (
    <section
      ref={root}
      id="skills"
      data-act="skills"
      data-step={STEP}
      data-from={LEAD - REST / STEP}
      data-u={still ? active + 0.12 : undefined}
      className="relative z-10 text-white"
      style={{ height: `${(1 + REST * 2 + last * STEP) * 100}svh` }}
    >
      <div className="sticky top-0 h-svh overflow-clip">
        <div aria-hidden className="pointer-events-none absolute inset-0 max-lg:hidden">
          <svg className="h-full w-full">
            {skills.map((s, i) => <line key={s.id} ref={(n) => { leads.current[i] = n; }} stroke={active === i ? "#ffc83d" : "#8fa3cf"} strokeWidth={active === i ? 2 : 1} />)}
          </svg>
        </div>
        <div role="group" aria-label={t("skillsParts")} className="max-lg:hidden">
          {skills.map((s, i) => (
            <button key={s.id} ref={(n) => { tags.current[i] = n; }} type="button" aria-current={active === i ? "true" : undefined} onClick={() => go(i)} className="skill-tag cut cut-sm">
              {s.title}
            </button>
          ))}
        </div>

        <div className="pointer-events-none mx-auto flex h-full max-w-[1440px] flex-col px-5 pt-[84px] sm:px-8 lg:px-12 lg:pt-28 [@media(max-height:760px)]:lg:pt-24">
          <SectionTitle sectionId="skills" className="!text-white" />
          <p className="hint !text-[#cfdcf7]">{t("sectionSkills")}</p>

          {/* on a phone the aircraft shows in the gap between the heading and the panel */}
          <div className="pointer-events-auto mt-auto pb-5 lg:mt-9 lg:w-[47%] lg:max-w-[640px] lg:pb-0 [@media(max-height:760px)]:lg:mt-5">
            <div className="mb-3 flex items-center justify-end gap-2">
              <p className="mr-2 text-base tabular-nums">{active + 1} / {skills.length}</p>
              <button type="button" aria-label={t("skillPrev")} disabled={active === 0} onClick={() => go(active - 1)} className={arrow}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M15 4 7 12l8 8" /></svg>
              </button>
              <button type="button" aria-label={t("skillNext")} disabled={active === last} onClick={() => go(active + 1)} className={arrow}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m9 4 8 8-8 8" /></svg>
              </button>
            </div>
            <div className="skill-panel cut">
              {skills.map((s, i) => (
                <article key={s.id} inert={active !== i} className={`skill-page ${active === i ? "skill-page-on" : ""}`}>
                  <h3 className="text-[1.45rem] leading-tight text-sun lg:text-[clamp(1.6rem,2.3vw,2.1rem)]">{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-snug lg:text-[17px] lg:leading-normal">{s.summary}</p>
                  <p className="mt-2 text-base leading-snug text-[#cfdcf7] max-lg:hidden [@media(max-height:860px)]:hidden"><strong className="font-semibold text-white">{s.part}.</strong> {s.why}</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5 lg:mt-4 lg:gap-2">
                    {s.tools.map((tool) => <li key={tool} className="bg-[#2a4088] px-2 py-0.5 text-sm lg:px-2.5 lg:py-1 lg:text-[15px]">{tool}</li>)}
                  </ul>
                  <ul className="mt-4 grid grid-cols-3 gap-2.5 lg:mt-5 lg:gap-4">
                    {s.work.map((w) => {
                      const inside = (
                        <>
                          <span className="skill-shot"><img src={w.image} alt="" width={320} height={200} loading="lazy" /></span>
                          <span className="mt-2 block text-[15px] font-semibold leading-tight lg:text-[17px]">{w.title}</span>
                          <span className="mt-0.5 block text-sm leading-snug text-[#cfdcf7] max-lg:hidden [@media(max-height:760px)]:hidden">{w.line}</span>
                        </>
                      );
                      return (
                        <li key={w.title}>
                          {w.href.startsWith("/")
                            ? <Link href={w.href} className="skill-work">{inside}</Link>
                            : <a href={w.href} target="_blank" rel="noopener noreferrer" className="skill-work">{inside}</a>}
                        </li>
                      );
                    })}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
