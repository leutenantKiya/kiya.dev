"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/** Weighted, eased scrolling on desktop: the wheel glides instead of stepping. Touch screens keep their
 *  native scrolling, and reduced motion keeps the browser's own scroll. Lenis moves the real window
 *  scroll, so everything that reads scrollY (the hero drift, the room's camera) keeps working. */
export function SmoothScroll() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (reduced || touch) return;

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.085,
      wheelMultiplier: 0.9,
      // In-page links (#work, #contact) glide too; the sections' scroll-margin keeps them below the navbar.
      anchors: true,
    });
    return () => lenis.destroy();
  }, []);

  return null;
}
