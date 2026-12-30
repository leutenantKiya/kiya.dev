"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";

/** What is inside the project, one screen at a time. Swipe it, scroll it sideways, or use the arrows. */
export function ScreenSlider({ screens, label }: { screens: { src: string; title: string; text: string }[]; label: string }) {
  const { t } = useTranslation();
  const list = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const read = () => {
      // the last ones can't reach the left edge, so the end of the strip counts as the last screen
      const end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4;
      const step = (el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft;
      setAt(end ? el.children.length - 1 : Math.round(el.scrollLeft / step));
    };
    el.addEventListener("scroll", read, { passive: true });
    return () => el.removeEventListener("scroll", read);
  }, []);

  const go = (i: number) => {
    const el = list.current;
    if (!el) return;
    const left = (el.children[i] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft;
    el.scrollTo({ left, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const arrow = "flex h-12 w-12 items-center justify-center bg-ink text-white transition-colors duration-200 hover:bg-[#26386e] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white disabled:opacity-35 dark:bg-white dark:text-ink dark:focus-visible:outline-ink";
  return (
    <section aria-label={label} className="mx-auto mt-10 max-w-[1120px] px-5 sm:px-8 lg:mt-14">
      <ul ref={list} tabIndex={0} aria-label={label} className="screens focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text">
        {screens.map((s, i) => (
          <li key={s.src} data-on={at === i || undefined}>
            <img src={s.src} alt="" width={1600} height={1000} loading="lazy" className="cut w-full bg-surface" />
            <p className="mt-4 text-lg leading-snug"><strong className="font-semibold">{s.title}.</strong> {s.text}</p>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex items-center justify-end gap-2">
        <p className="mr-3 text-base tabular-nums">{at + 1} / {screens.length}</p>
        <button type="button" aria-label={t("screenPrev")} disabled={at === 0} onClick={() => go(at - 1)} className={arrow}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M15 4 7 12l8 8" /></svg>
        </button>
        <button type="button" aria-label={t("screenNext")} disabled={at === screens.length - 1} onClick={() => go(at + 1)} className={arrow}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m9 4 8 8-8 8" /></svg>
        </button>
      </div>
    </section>
  );
}
