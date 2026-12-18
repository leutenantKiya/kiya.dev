"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
 * the jet turns to the part that stands for it. Choosing a title scrolls to that skill.
 */
export function Hangar() {
  const { lang } = useLanguage();
  const { t } = useTranslation();
  const skills = getSkills(lang);
  const last = skills.length - 1;
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [still, setStill] = useState(false);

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

  const go = useCallback((i: number) => {
    const el = root.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY + (REST + i * STEP) * window.innerHeight;
    window.scrollTo({ top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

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
        <div className="mx-auto flex h-full max-w-[1440px] flex-col px-5 pt-[84px] sm:px-8 lg:px-12 lg:pt-28 [@media(max-height:760px)]:lg:pt-24">
          <SectionTitle sectionId="skills" className="!text-white" />
          <p className="hint !text-[#cfdcf7]">{t("sectionSkills")}</p>

          {/* on a phone the aircraft shows in the gap between the heading and the words */}
          <ul className="mt-[29svh] [@media(max-height:700px)]:max-lg:mt-[16svh] flex w-full flex-col lg:mt-12 lg:w-[44%] lg:max-w-[590px] [@media(max-height:760px)]:lg:mt-7">
            {skills.map((s, i) => {
              const on = active === i;
              return (
                <li key={s.id}>
                  <h3 className="text-[1.3rem] leading-tight lg:text-[clamp(1.6rem,2.3vw,2.2rem)]">
                    <button
                      type="button"
                      aria-current={on ? "true" : undefined}
                      onClick={() => go(i)}
                      className={`w-full py-2.5 text-left [@media(max-height:700px)]:max-lg:py-1.5 transition-colors duration-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white lg:py-3 ${on ? "text-white" : "text-[#8fa3cf] hover:text-white"}`}
                    >
                      {s.title}
                    </button>
                  </h3>
                  <div className={`skill-fold ${on ? "skill-open" : ""}`}>
                    <div className="min-h-0 overflow-hidden">
                      <p className="text-base leading-normal lg:text-lg lg:leading-normal [@media(max-height:700px)]:max-lg:text-[15px] [@media(max-height:700px)]:max-lg:leading-snug">{s.summary}</p>
                      <p className="mt-2 text-[15px] leading-snug text-[#bccae8] lg:mt-3 lg:text-base">{s.tools.join(", ")}</p>
                      <p className="mt-4 hidden pb-5 text-base leading-normal lg:block [@media(max-height:760px)]:lg:hidden"><strong className="font-semibold">{s.part}.</strong> {s.why}</p>
                      <div className="h-4 lg:hidden [@media(max-height:760px)]:lg:block" />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
