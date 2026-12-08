"use client";

import { useEffect, useRef, useState } from "react";
import { getProfile, profile } from "@/lib/profile";
import { useTranslation } from "@/hooks/useTranslation";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Garland } from "@/components/seasonal/Garland";
import { HeroScene } from "./HeroScene";

function HeroIntro({ align = "center" }: { align?: "center" | "left" }) {
  const { t } = useTranslation();
  const center = align === "center";
  return (
    <>
      <p className={`text-base leading-relaxed text-text [text-wrap:pretty] lg:text-lg ${center ? "text-center" : ""}`}>{t("heroIntro")}</p>
      <div className={`mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 ${center ? "justify-center" : ""}`}>
        <a
          href="#work"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-6 text-sm font-semibold text-bg transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {t("ctaProjects")} →
        </a>
        <a
          href={`mailto:${profile.email}`}
          className="inline-flex min-h-11 items-center text-sm font-medium text-text underline-offset-4 transition-colors duration-200 hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {t("ctaEmail")}
        </a>
      </div>
    </>
  );
}

export function Hero({ portraitSrc }: { portraitSrc: string | null }) {
  const { lang } = useLanguage();
  const profile = getProfile(lang);

  const heroRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef(null);
  const greeting = lang === "id" ? "Halo, saya" : "Hi, I'm";
  const half = Math.ceil(profile.name.length / 2);
  const halves = [profile.name.slice(0, half), profile.name.slice(half)];

  // As the hero scrolls away, the two halves of the name drift apart.
  // One CSS variable (--hp, 0 to 1) drives it; reduced motion leaves it at 0.
  useEffect(() => {
    const el = heroRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const p = Math.min(1, Math.max(0, window.scrollY / (el.offsetHeight * 0.8)));
      el.style.setProperty("--hp", p.toFixed(3));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
    };
  }, []);

  // The opening sequence (valley push-in, name, portrait, intro) is CSS: see "Hero opening" in globals.css.

  return (
    <>
    {/* Below lg the scene holds only the name and the portrait (a bit shorter than the screen, so the
        intro peeks in below); the intro sits under it instead of over the photo. */}
    <section
      ref={heroRef}
      id="hero"
      className="hero-layers relative flex h-[88dvh] min-h-[600px] w-full flex-col justify-between bg-bg overflow-hidden select-none lg:h-dvh lg:min-h-[720px]"
    >
      <HeroScene />
      <Garland />

      <div className="relative z-30 flex flex-1 flex-col items-center justify-start px-5 pt-28 text-center lg:pt-24">
        {/* Phones and tablets: greeting and name together in the flow. From lg the visible pair moves to
            the layered name below, and this heading stays for screen readers only. */}
        <h1 className="hero-open-name flex flex-col items-center lg:sr-only">
          <span className="text-3xl font-semibold tracking-tight text-text">{greeting}</span>
          <span className="mt-1 text-[22vw] sm:text-[7.5rem] font-extrabold uppercase leading-[0.8] tracking-[-0.04em] text-text">
            {profile.name}
          </span>
        </h1>

        <p className="hero-open-late relative z-30 mt-3 text-base text-text-2 lg:hidden">
          {profile.title}, Yogyakarta
        </p>

      </div>

      {/* The name, split around the portrait's head so every letter shows, between the back layer
          (scenery, garland) and the front layer (portrait) */}
      <div ref={nameRef} aria-hidden className="hero-name pointer-events-none absolute z-[15] hidden lg:block">
        <span className="hero-greeting absolute bottom-full left-1/2 mb-[0.35em] -translate-x-1/2 whitespace-nowrap text-5xl font-semibold tracking-tight text-text">
          {greeting}
        </span>
        <span className="hero-name-row text-text">
          <span className="hero-half hero-half-left">{halves[0]}</span>
          <span className="hero-half hero-half-right">{halves[1]}</span>
        </span>
        {/* On the ice: a blurred, fading mirror of the name, holiday mode only */}
        <span className="hero-name-row hero-name-reflect absolute left-0 top-full text-text">
          <span className="hero-half hero-half-left">{halves[0]}</span>
          <span className="hero-half hero-half-right">{halves[1]}</span>
        </span>
      </div>

      {portraitSrc ? (
        <div
          ref={imageRef}
          className="absolute bottom-0 left-1/2 z-20 -translate-x-1/2 pointer-events-none flex items-end justify-center"
        >
          <img
            src={portraitSrc}
            fetchPriority="high"
            alt={`Portrait of ${profile.name}`}
            className="hero-portrait h-[min(54vh,calc(88dvh-19rem))] sm:h-[min(58vh,calc(88dvh-19rem))] lg:h-[60vh] max-h-[680px] w-auto max-w-[90vw] object-contain object-bottom drop-shadow-2xl"
          />
        </div>
      ) : (
        <div className="absolute bottom-16 left-1/2 z-20 -translate-x-1/2 flex h-64 w-64 items-center justify-center gap-2 text-text-2">
          <span className="text-4xl">☺</span>
          <span className="font-mono text-xs">add /public/me.png</span>
        </div>
      )}

      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-48 bg-gradient-to-t from-bg via-bg/60 to-transparent lg:h-80 lg:via-bg/70"
      />

      <div className="hero-open-late absolute bottom-14 left-[max(3rem,calc((100vw-1200px)/2+3rem))] z-30 hidden max-w-sm text-left lg:block">
        <HeroIntro align="left" />
      </div>

      <a
        href="#work"
        aria-label="Scroll to work"
        className="absolute bottom-6 left-1/2 z-30 hidden -translate-x-1/2 font-mono text-xs lg:block text-text-2 transition-colors duration-150 hover:text-accent"
      >
        ↓
      </a>
    </section>

    <div className="hero-open-late px-5 pb-12 pt-4 lg:hidden">
      <div className="mx-auto max-w-[460px]">
        <HeroIntro />
      </div>
    </div>
    </>
  );
}
