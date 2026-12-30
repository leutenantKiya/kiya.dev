"use client";

import { ViewTransition, useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import Link from "next/link";
import { getProjects } from "@/lib/projects";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { flight } from "@/components/flight/store";
import { ScreenPicker } from "./ScreenPicker";

/** Screens of scroll from one project to the next, and the rest before the first and after the last. */
const STEP = 0.8;
const REST = 0.22;

/**
 * The flight past the projects. Scrolling flies the visitor forward behind the jet (the scene itself is
 * components/flight/MissionsAct); here are the words for the project in front, on whichever side of the
 * screen is open sky, and a link that lies exactly over its picture.
 */
export function Missions() {
  const { lang } = useLanguage();
  const { t } = useTranslation();
  const projects = getProjects(lang).filter((p) => p.featured);
  const last = projects.length - 1;
  const section = useRef<HTMLElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [active, setActive] = useState(0);
  const [held, setHeld] = useState(true);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, before = 0, pos: number | null = null;
    const frame = (now: number) => {
      // leaving the page takes the elements away a moment before this loop is stopped
      const head = title.current;
      if (!head || !el.isConnected) { raf = 0; return; }
      const dt = Math.min(0.12, (now - before) / 1000 || 0.016);
      before = now;
      const raw = (-el.getBoundingClientRect().top / window.innerHeight - REST) / STEP;
      const goal = reduced ? Math.round(Math.min(last, Math.max(0, raw))) : Math.min(last + 1.5, Math.max(-1.5, raw));
      // the flight lags the scroll a little, so it glides even when the wheel steps
      if (pos === null || reduced || Math.abs(goal - pos) < 0.0006) pos = goal;
      else pos += (goal - pos) * (1 - Math.exp(-dt * 5.5));
      flight.project = pos;
      flight.way = last > 0 ? Math.min(1, Math.max(0, pos / last)) : 0;
      const near = Math.min(last, Math.max(0, Math.round(pos)));
      setActive(near);
      setHeld(Math.abs(pos - near) < 0.36);
      // the heading belongs to the first stretch; after that the sky is the projects'
      const come = Math.min(1, Math.max(0, (pos + 0.85) / 0.4)), gone = Math.min(1, Math.max(0, (pos - 0.3) / 0.25));
      head.style.opacity = String(Math.min(come, 1 - gone));
      head.style.transform = `translateY(${-gone * 18}px)`;
      raf = pos === goal ? 0 : requestAnimationFrame(frame);
    };
    const wake = () => {
      if (raf) return;
      before = performance.now();
      raf = requestAnimationFrame(frame);
    };
    wake();
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    flight.frame = (i, box) => {
      const a = links.current[i];
      if (!a) return;
      a.style.visibility = box ? "visible" : "hidden";
      if (!box) {
        flight.hover = false;
        return;
      }
      a.style.transform = `translate(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px)`;
      a.style.width = `${box.w.toFixed(1)}px`;
      a.style.height = `${box.h.toFixed(1)}px`;
    };
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      flight.frame = null;
    };
  }, [last]);

  const go = useCallback((i: number) => {
    const el = section.current;
    if (!el || i < 0 || i > last) return;
    const top = el.getBoundingClientRect().top + window.scrollY + (REST + i * STEP) * window.innerHeight;
    window.scrollTo({ top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [last]);

  const onTouchEnd = (e: TouchEvent) => {
    const from = swipe.current;
    swipe.current = null;
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.x, dy = e.changedTouches[0].clientY - from.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) go(active + (dx < 0 ? 1 : -1));
  };

  const link = "font-medium underline decoration-1 underline-offset-[5px] hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text";
  const arrow = "flex h-12 w-12 items-center justify-center bg-ink text-white transition-colors duration-200 hover:bg-[#26386e] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white disabled:opacity-35 disabled:hover:bg-ink dark:bg-white dark:text-ink dark:hover:bg-[#dbe6f4] dark:focus-visible:outline-ink dark:disabled:hover:bg-white";

  return (
    <section ref={section} id="work" data-act="missions" className="relative z-10" style={{ height: `${(1 + REST * 2 + last * STEP) * 100}svh` }}>
      {/* where each project rests, so /#work-<slug> (the case study's way back) lands in front of it */}
      {projects.map((p, i) => (
        <span key={p.slug} id={`work-${p.slug}`} aria-hidden className="pointer-events-none absolute left-0 h-px w-px" style={{ top: `${(REST + i * STEP) * 100}svh` }} />
      ))}
      <div
        className="sticky top-0 h-svh overflow-clip [touch-action:pan-y]"
        onTouchStart={(e) => { swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={onTouchEnd}
      >
        {projects.map((p, i) => {
          const still = p.previews?.[0] ?? (Array.isArray(p.preview) ? p.preview[0] : p.preview);
          return (
            <Link
              key={p.slug}
              ref={(n) => { links.current[i] = n; }}
              href={`/work/${p.slug}`}
              aria-hidden
              tabIndex={-1}
              data-cue={`${t("cueOpen")} ${p.title}`}
              data-on={active === i || undefined}
              data-left={i % 2 === 1 || undefined}
              onPointerEnter={() => { flight.hover = true; }}
              onPointerLeave={() => { flight.hover = false; }}
              className="shot"
            >
              {still && <img src={still} alt="" width={1280} height={800} loading="lazy" />}
            </Link>
          );
        })}

        <div ref={title} className="pointer-events-none absolute inset-x-0 top-0 mx-auto max-w-[1440px] px-5 pt-[88px] text-white sm:px-8 lg:px-12 lg:pt-28">
          <SectionTitle sectionId="work" className="!text-white" />
          <p className="hint !text-white">{t("sectionWork")}</p>
        </div>

        <div className="pointer-events-none absolute inset-0 mx-auto max-w-[1440px] text-text">
          {projects.map((p, i) => {
            const on = active === i && held;
            return (
              <div
                key={p.slug}
                inert={!on}
                className={`caption absolute bottom-[104px] left-5 right-5 sm:left-8 lg:bottom-[12svh] lg:right-auto ${i % 2 === 0 ? "lg:left-12 lg:w-[min(45vw,520px)]" : "lg:left-[57%] lg:w-[min(39vw,520px)]"} ${on ? "caption-on" : ""}`}
              >
                <ViewTransition name={`folder-${p.slug}`}>
                  <div>
                    <h3 className="text-[clamp(2rem,3.9vw,3.6rem)] leading-none">{p.title}</h3>
                    <p className="mt-3 max-w-[30ch] text-lg leading-snug lg:mt-4 lg:text-[1.45rem] lg:leading-snug">{p.tagline}</p>
                    {p.mine && <p className="mt-2 max-w-[46ch] text-base leading-snug lg:mt-3 lg:text-lg lg:leading-snug">{p.mine}</p>}
                  </div>
                </ViewTransition>
                {p.screens && <ScreenPicker names={p.screens.map((s) => s.title)} className="pull-sky pointer-events-auto mt-4 max-w-[360px] lg:mt-6" onChange={(n) => { flight.screen = n; }} />}
                <div className="pointer-events-auto mt-6 hidden flex-wrap items-center gap-x-6 gap-y-3 lg:flex">
                  <Link href={`/work/${p.slug}`} className="btn btn-sun cut cut-sm">{t("folderOpen")}</Link>
                  {p.demo && <a href={p.demo} target="_blank" rel="noopener noreferrer" className={link}>{t("folderLive")}</a>}
                  {!p.demo && p.video && <a href={p.video} target="_blank" rel="noopener noreferrer" className={link}>{t("folderDemo")}</a>}
                  {p.repo && <a href={p.repo} target="_blank" rel="noopener noreferrer" className={link}>{t("projectCode")}</a>}
                </div>
              </div>
            );
          })}
          {/* always in the same corner, so it can be pressed again and again */}
          <div className="pointer-events-auto absolute bottom-7 left-5 right-5 flex items-center justify-end gap-2 sm:left-8 sm:right-8 lg:bottom-10 lg:left-auto lg:right-12">
            <Link href={`/work/${projects[active].slug}`} className="btn btn-sun cut cut-sm mr-auto lg:!hidden">{t("folderOpen")}</Link>
            <p className="mr-3 text-base tabular-nums max-sm:hidden">{active + 1} / {projects.length}</p>
            <button type="button" aria-label={t("workPrev")} disabled={active === 0} onClick={() => go(active - 1)} className={arrow}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M15 4 7 12l8 8" /></svg>
            </button>
            <button type="button" aria-label={t("workNext")} disabled={active === last} onClick={() => go(active + 1)} className={arrow}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m9 4 8 8-8 8" /></svg>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
