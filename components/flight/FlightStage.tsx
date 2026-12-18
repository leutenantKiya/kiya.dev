"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { hasWebGL } from "@/components/seasonal/Seasonal3D";
import { flight, skyAt, type Act } from "./store";

// Start downloading the 3D scene as soon as this module runs, not after the page has hydrated.
const load = () => import("./FlightCanvas");
if (typeof window !== "undefined") void load();
const FlightCanvas = dynamic(load, { ssr: false });

/**
 * The one sky behind the home page. It is fixed; sections marked data-act are windows onto it and the
 * rest cover it. The scroll listener decides which act shows and how far along it is. Until the first
 * 3D frame, and on machines without WebGL, a snapshot of the hero stands in.
 */
export function FlightStage() {
  const { resolvedTheme } = useTheme();
  const root = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const [webgl, setWebgl] = useState(false);
  const [ready, setReady] = useState(false);
  const [covered, setCovered] = useState(false);
  const [running, setRunning] = useState(true);
  const [act, setAct] = useState<Act>("hero");
  // The scenes below the hero wait for the hero, then for a quiet moment.
  const [beyond, setBeyond] = useState(false);

  useEffect(() => {
    const ok = hasWebGL();
    setWebgl(ok);
    if (!ok) document.documentElement.dataset.flight = "off";
  }, []);
  useEffect(() => {
    if (!ready) return;
    const cover = window.setTimeout(() => setCovered(true), 600);
    const rest = window.setTimeout(() => setBeyond(true), window.scrollY > 200 ? 0 : 700);
    return () => {
      window.clearTimeout(cover);
      window.clearTimeout(rest);
    };
  }, [ready]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    flight.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const windows = [...document.querySelectorAll<HTMLElement>("[data-act]")];
    const sky: [string, string, string] = ["", "", ""];
    let painted = "";
    let raf = 0;

    const read = () => {
      raf = 0;
      // Leaving the page takes the elements away a moment before this listener is removed.
      if (!veil.current) return;
      const vh = window.innerHeight;
      let best: HTMLElement | null = null;
      let most = 0;
      for (const w of windows) {
        const r = w.getBoundingClientRect();
        const seen = Math.min(vh, r.bottom) - Math.max(0, r.top);
        if (seen > most) { most = seen; best = w; }
      }
      // Where two scenes meet, the first clears to plain sky as you scroll and the next comes up out of it,
      // so the change of scene happens while there is nothing to see.
      let clear = 1;
      for (let i = 1; i < windows.length; i++) {
        const top = windows[i].getBoundingClientRect().top / vh;
        const meets = windows[i].previousElementSibling === windows[i - 1] && windows[i].dataset.act !== windows[i - 1].dataset.act;
        if (meets && top > 0 && top < 1) clear = Math.min(1, Math.max(0, (Math.abs(top - 0.5) - 0.05) / 0.3));
      }
      veil.current.style.opacity = String(clear * clear * (3 - 2 * clear));
      setRunning(Boolean(best) && !document.hidden);
      if (best) {
        const next = best.dataset.act as Act;
        const r = best.getBoundingClientRect();
        // data-step: how many screens of scroll one step of the act takes (one by default).
        // data-u: the section decides the step itself, whatever the scroll.
        // data-from / data-until: the step at the section's top, or the one its bottom edge lands on.
        const step = Number(best.dataset.step ?? 1) * vh;
        flight.act = next;
        flight.u = best.dataset.u ? Number(best.dataset.u) : best.dataset.until ? Number(best.dataset.until) - r.bottom / step : Number(best.dataset.from ?? 0) - r.top / step;
        setAct(next);
      }
      paint();
    };
    const paint = () => {
      if (flight.act === "missions") flight.u = flight.way * 2;
      skyAt(flight.act, flight.u, flight.night, sky);
      flight.fog.set(sky[2]).lerp(flight.fog.clone().set(sky[1]), 0.35);
      const key = sky.join();
      if (key === painted) return;
      painted = key;
      el.style.setProperty("--sky-a", sky[0]);
      el.style.setProperty("--sky-b", sky[1]);
      el.style.setProperty("--sky-c", sky[2]);
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(read); };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      goal.x = (e.clientX / window.innerWidth) * 2 - 1;
      goal.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const goal = { x: 0, y: 0 };
    // The sky follows the theme's slow day/night blend, and the pointer lean is smoothed here too.
    let tick = 0;
    const loop = () => {
      tick = requestAnimationFrame(loop);
      if (flight.reduced) return paint();
      flight.px += (goal.x - flight.px) * 0.05;
      flight.py += (goal.y - flight.py) * 0.05;
      paint();
    };
    read();
    tick = requestAnimationFrame(loop);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", schedule);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(tick);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, []);

  // Without the canvas nothing eases the night value, so the sky takes the theme directly.
  useEffect(() => {
    if (!webgl) flight.night = resolvedTheme === "dark" ? 1 : 0;
  }, [webgl, resolvedTheme]);

  const onReady = useCallback(() => {
    setReady(true);
  }, []);
  useEffect(() => () => void delete document.documentElement.dataset.flight, []);

  return (
    <div ref={root} aria-hidden className="flight-sky pointer-events-none fixed inset-x-0 top-0 z-0">
      <div ref={veil} className="absolute inset-0">
        {(!covered || !webgl) && act === "hero" && <div className="flight-still absolute inset-0" />}
        {!webgl && act === "skills" && <div className="flight-still-hangar absolute inset-0" />}
        {webgl && (
          <div className={`absolute inset-0 transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`}>
            <FlightCanvas running={running} beyond={beyond} onReady={onReady} />
          </div>
        )}
      </div>
    </div>
  );
}
