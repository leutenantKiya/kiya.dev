"use client";

import { useRef, type PointerEvent } from "react";
import { getAbout } from "@/lib/about";
import { getProfile } from "@/lib/profile";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { SectionTitle } from "@/components/ui/SectionTitle";

/** The squadron ID. It tilts towards the pointer, with the portrait standing off the card. */
function IdCard() {
  const { lang } = useLanguage();
  const about = getAbout(lang);
  const profile = getProfile(lang);
  const card = useRef<HTMLDivElement>(null);

  function tilt(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    card.current?.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 22}deg`);
    card.current?.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - 0.5) * -16}deg`);
  }
  function rest() {
    card.current?.style.removeProperty("--ry");
    card.current?.style.removeProperty("--rx");
  }

  return (
    <div className="id-stage mx-auto w-full max-w-[430px] lg:mx-0" onPointerMove={tilt} onPointerLeave={rest}>
      <div ref={card} className="id-card">
        <div className="cut bg-ink text-white" style={{ ["--cut" as string]: "30px" }}>
          <div className="relative h-[270px] overflow-hidden bg-[#4b9cf2]">
            {/* contrails */}
            <svg viewBox="0 0 430 270" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
              {[0.85, 0.5, 0.24].map((o, i) => (
                <path key={o} d={`M-20 ${168 + i * 34} C 120 ${168 + i * 34}, 190 ${78 + i * 34}, 450 ${-16 + i * 34}`} fill="none" stroke="#fff" strokeOpacity={o} strokeWidth="13" />
              ))}
            </svg>
            <p className="wide absolute left-6 top-5 text-[1.9rem] leading-none text-white sm:text-[2.6rem]">Lt. Kiya</p>
          </div>
          <div className="px-6 pb-8 pt-5">
            <p className="text-lg font-bold">{profile.full_name}</p>
            <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-4 text-[15px] leading-snug">
              {about.card.map((row) => (
                <div key={row.label}>
                  <dt className="text-[#9fb2ff]">{row.label}</dt>
                  <dd className="mt-0.5 font-semibold">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <img src="/me.webp" alt={`Portrait of ${profile.name}`} width={520} height={848} loading="lazy" className="id-man" />
      </div>
    </div>
  );
}

export function About() {
  const { lang } = useLanguage();
  const about = getAbout(lang);
  const [first, ...rest] = about.paragraphs;

  return (
    <>
      <SectionTitle sectionId="about" />
      <div>
        <div className="mt-10 grid gap-12 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_430px] lg:gap-20">
          <div className="max-w-[62ch]">
            <p className="text-[clamp(1.35rem,2vw,1.85rem)] leading-[1.34] tracking-[-0.012em] text-text">{first}</p>
            {rest.map((p) => (
              <p key={p} className="mt-6 text-lg leading-relaxed text-text">{p}</p>
            ))}
            <h3 className="mt-12 text-xl text-text lg:text-2xl">{about.courses.title}</h3>
            <p className="mt-3 text-lg leading-relaxed text-text">{about.courses.items.join(", ")}.</p>
          </div>
          <IdCard />
        </div>
      </div>
    </>
  );
}
