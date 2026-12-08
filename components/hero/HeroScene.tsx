/**
 * The cozy backdrop behind the hero: the three.js valley (three/SkyScene), where a theme switch plays a
 * sunset or sunrise. Until its first frame is drawn, a snapshot of that same valley shows instead
 * (public/hero/valley-*.webp, captured from the live scene at a 2.8:1 frame so it lines up with the
 * camera on any screen), so the 3D look is there from the first paint. Browsers without WebGL keep
 * the snapshot. Light theme is day, dark theme is night; holiday mode adds snow.
 */

"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { hasWebGL } from "@/components/seasonal/Seasonal3D";

// Start downloading the 3D scene as soon as this module runs, not after the page has hydrated.
const loadSky = () => import("./three/SkyScene");
if (typeof window !== "undefined") void loadSky();
const SkyScene = dynamic(loadSky, { ssr: false });

export function HeroScene() {
  const [webgl, setWebgl] = useState(false);
  const [ready, setReady] = useState(false);
  // The snapshot stays under the canvas until the canvas has faded in, so nothing flashes between them.
  const [covered, setCovered] = useState(false);
  // A real context test (cached, shared with the room scene): a browser can know WebGL and still have
  // it blocked for its GPU, and then only the snapshot should show.
  useEffect(() => setWebgl(hasWebGL()), []);
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setCovered(true), 400);
    return () => window.clearTimeout(t);
  }, [ready]);

  return (
    <div aria-hidden className="hero-scene pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <div className={`valley-shot valley-day ${covered ? "invisible" : ""}`} />
      <div className={`valley-shot valley-night ${covered ? "invisible" : ""}`} />
      {webgl && (
        <div className={`absolute inset-0 transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-0"}`}>
          <SkyScene onReady={() => setReady(true)} />
        </div>
      )}
    </div>
  );
}
