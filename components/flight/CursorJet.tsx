"use client";

import { useEffect, useRef } from "react";

// Seven views of the 3D jet from above, rolled from hard left to hard right, in one strip
// (public/flight/cursor-jet.webp, rendered from components/flight/jet.ts).
const FRAMES = 7;
const SIZE = 84;
const TRAIL = 46;

type Puff = { x: number; y: number; age: number };

/**
 * The jet that follows the cursor. It flies like one: it turns towards the pointer, banks into the turn
 * and leaves a thin trail. Over anything marked data-cue a small label says what a click or a drag does
 * there. Mouse only; off for touch and reduced motion.
 */
export function CursorJet() {
  const jet = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cue = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = jet.current, cv = canvas.current, tag = cue.current;
    const g = cv?.getContext("2d");
    if (!el || !cv || !g || !tag) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let x = -200, y = -200, heading = -0.6, roll = 0, speed = 0;
    let tx = x, ty = y, seen = false, raf = 0, last = 0, carry = 0;
    const puffs: Puff[] = [];

    const resize = () => {
      cv.width = window.innerWidth;
      cv.height = window.innerHeight;
    };
    const frame = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
      last = now;
      // hold station just behind the pointer, so the jet never covers what is being pointed at
      const dx = tx - x, dy = ty - y;
      const dist = Math.hypot(dx, dy);
      const want = Math.min(1150, Math.max(0, dist - 62) * 4.6);
      speed += (want - speed) * Math.min(1, dt * 7);
      let turn = 0;
      if (dist > 66) {
        turn = Math.atan2(dy, dx) - heading;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        heading += turn * Math.min(1, dt * 6.5);
      }
      x += Math.cos(heading) * speed * dt;
      y += Math.sin(heading) * speed * dt;
      roll += (Math.max(-1, Math.min(1, turn * 1.5)) - roll) * Math.min(1, dt * 8);

      const f = Math.round((roll + 1) / 2 * (FRAMES - 1));
      el.style.transform = `translate3d(${x - SIZE / 2}px, ${y - SIZE / 2}px, 0) rotate(${heading + Math.PI / 2}rad)`;
      el.style.backgroundPosition = `${-f * SIZE}px 0`;

      carry += speed * dt;
      while (carry > 9) {
        carry -= 9;
        puffs.push({ x: x - Math.cos(heading) * 34, y: y - Math.sin(heading) * 34, age: 0 });
        if (puffs.length > TRAIL) puffs.shift();
      }
      g.clearRect(0, 0, cv.width, cv.height);
      for (const p of puffs) {
        p.age += dt;
        const life = p.age / 0.85;
        if (life >= 1) continue;
        g.globalAlpha = (1 - life) * 0.5;
        g.fillStyle = "#93b2e0";
        g.beginPath();
        g.arc(p.x, p.y, 1.6 + life * 5, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      while (puffs.length && puffs[0].age > 0.85) puffs.shift();

      // park the loop once the jet has arrived and its smoke is gone
      raf = speed < 4 && !puffs.length && Math.abs(roll) < 0.02 ? 0 : requestAnimationFrame(frame);
    };
    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      tx = e.clientX; ty = e.clientY;
      const says = (e.target as Element | null)?.closest?.("[data-cue]")?.getAttribute("data-cue") ?? "";
      if (says && tag.textContent !== says) tag.textContent = says;
      tag.style.opacity = says ? "1" : "0";
      const flip = tx > window.innerWidth - 190;
      tag.style.transform = `translate3d(${tx + (flip ? -16 : 16)}px, ${ty + 18}px, 0) translateX(${flip ? "-100%" : "0"})`;
      if (!seen) {
        seen = true;
        x = tx - 220; y = ty + 160;
        el.style.opacity = "1";
      }
      wake();
    };
    const leave = () => { el.style.opacity = tag.style.opacity = "0"; };
    const enter = () => { if (seen) el.style.opacity = "1"; };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("mouseleave", leave);
    document.documentElement.addEventListener("mouseenter", enter);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("mouseleave", leave);
      document.documentElement.removeEventListener("mouseenter", enter);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[45] hidden overflow-hidden [@media(hover:hover)_and_(pointer:fine)]:block">
      <canvas ref={canvas} className="absolute inset-0" />
      <div
        ref={jet}
        className="absolute left-0 top-0 opacity-0 transition-opacity duration-300"
        style={{ width: SIZE, height: SIZE, backgroundImage: "url(/flight/cursor-jet.webp)", backgroundSize: `${SIZE * FRAMES}px ${SIZE}px`, willChange: "transform" }}
      />
      <p ref={cue} className="absolute left-0 top-0 whitespace-nowrap bg-white px-3 py-1.5 text-[15px] font-medium leading-none text-ink opacity-0 shadow-sm shadow-ink/20 transition-opacity duration-200 will-change-transform" />
    </div>
  );
}
