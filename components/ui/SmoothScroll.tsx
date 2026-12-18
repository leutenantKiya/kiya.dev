"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/** Weighted, eased scrolling on desktop: the wheel glides instead of stepping. Touch screens keep their
 *  native scrolling, and reduced motion keeps the browser's own scroll. Lenis moves the real window
 *  scroll, so everything that reads scrollY (the hero drift, the room's camera) keeps working. */
export function SmoothScroll() {
  const pathname = usePathname();
  const lenis = useRef<Lenis | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (reduced || touch) return;

    const l = new Lenis({
      autoRaf: true,
      lerp: 0.085,
      wheelMultiplier: 0.9,
      // In-page links (#work, #contact) glide too; the sections' scroll-margin keeps them below the navbar.
      anchors: true,
    });
    lenis.current = l;

    // A glide still running when the visitor leaves for another page would carry on there and pull the
    // new page down to where the old one was heading. Cut it short on the click and on back or forward.
    const halt = () => l.scrollTo(window.scrollY, { immediate: true, force: true });
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (a && a.origin === location.origin && a.pathname !== location.pathname) halt();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", halt);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", halt);
      l.destroy();
      lenis.current = null;
    };
  }, []);

  // On the new page, take over wherever Next.js put the scroll (the top, a #hash, or the spot to go back to).
  useEffect(() => {
    const l = lenis.current;
    if (!l) return;
    const id = requestAnimationFrame(() => {
      l.resize();
      l.scrollTo(window.scrollY, { immediate: true, force: true });
    });
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return null;
}
