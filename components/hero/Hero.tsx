"use client";

import { useEffect, useRef } from "react";
import { flight } from "@/components/flight/store";
import { CV_FILE, profile } from "@/lib/profile";
import { useTranslation } from "@/hooks/useTranslation";

/**
 * The first screen is a window onto the flight (components/flight/HeroAct): the name, the portrait and
 * the jet are in the 3D scene and its snapshot. Only the words live here, on the cloud bank below.
 */
export function Hero() {
  const { t } = useTranslation();
  const words = useRef<HTMLDivElement>(null);

  // The scene behind has to know where the words begin: on a phone they take as much room as they need,
  // in either language, and the name and portrait are fitted into what is left above them.
  useEffect(() => {
    const el = words.current, hero = el?.closest("section");
    if (!el || !hero) return;
    const measure = () => {
      flight.words = el.getBoundingClientRect().top - hero.getBoundingClientRect().top;
      document.documentElement.style.setProperty("--words", `${flight.words}px`);
    };
    measure();
    const size = new ResizeObserver(measure);
    size.observe(el);
    size.observe(hero);
    return () => size.disconnect();
  }, []);

  return (
    <section id="hero" data-act="hero" className="relative z-10 flex h-svh min-h-[600px] flex-col justify-end">
      <div className="mx-auto w-full max-w-[1440px] px-5 pb-8 sm:px-8 lg:px-12 lg:pb-10">
        <div ref={words} className="hero-words flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-6">
          <h1 className="hero-in max-w-[25ch] [text-wrap:balance] text-[clamp(1.7rem,2.9vw,3rem)] leading-[0.98] text-text">
            <span className="sr-only">Kiya. </span>
            {t("heroHeadline")}
          </h1>
          <div className="hero-in max-w-[44ch] lg:pb-1" style={{ ["--i" as string]: 1 }}>
            <p className="text-base font-medium leading-normal text-text [text-wrap:pretty] lg:text-lg">{t("heroIntro")}</p>
            <div className="mt-5 flex gap-3 max-sm:[&>.btn]:flex-1 max-sm:[&>.btn]:whitespace-nowrap max-sm:[&>.btn]:!px-2">
              <a href="#work" className="btn btn-sun cut cut-sm">{t("ctaProjects")}</a>
              {profile.resume && <a href={profile.resume} download={CV_FILE} className="btn btn-ink cut cut-sm">{t("ctaCv")}</a>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
