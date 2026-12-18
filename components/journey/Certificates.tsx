"use client";

import { useEffect, useRef, useState } from "react";
import type { Certificate } from "@/lib/awards";
import { useTranslation } from "@/hooks/useTranslation";
import { Raptor } from "@/components/ui/Raptor";

const src = (c: Certificate, small = false) => `/certificates/${c.file}${small ? "-small" : ""}.webp`;

const arrow = "flex h-12 w-12 shrink-0 items-center justify-center bg-white text-ink transition-colors duration-200 hover:bg-[#dbe6f4] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ink disabled:opacity-35 disabled:hover:bg-white";
const Back = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M15 4 7 12l8 8" /></svg>;
const Forward = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m9 4 8 8-8 8" /></svg>;

/**
 * Every certificate in one row, hung on a shallow arc. It scrolls like any row (swipe, trackpad, keyboard), a
 * mouse can throw it, and the jet on the line below shows how far along it is.
 */
export function CertificateShelf({ all, onOpen }: { all: Certificate[]; onOpen: (i: number) => void }) {
  const { t } = useTranslation();
  const row = useRef<HTMLUListElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState<"start" | "end" | null>("start");

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cards = [...el.children] as HTMLElement[];
    let raf = 0, glide = 0, from: { x: number; left: number } | null = null, last = 0, speed = 0, dragged = false;

    const place = () => {
      raf = 0;
      const max = el.scrollWidth - el.clientWidth;
      const p = max > 0 ? el.scrollLeft / max : 0;
      line.current?.style.setProperty("--p", p.toFixed(4));
      setEdge(el.scrollLeft < 4 ? "start" : el.scrollLeft > max - 4 ? "end" : null);
      if (still) return;
      const middle = el.scrollLeft + el.clientWidth / 2, reach = Math.max(el.clientWidth / 2, 420);
      for (const c of cards) {
        const d = Math.max(-1.3, Math.min(1.3, (c.offsetLeft + c.offsetWidth / 2 - middle) / reach));
        c.style.transform = `translateY(${(d * d * 26).toFixed(1)}px) rotate(${(d * 3.4).toFixed(2)}deg)`;
      }
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(place); };

    const down = (e: PointerEvent) => {
      dragged = false;
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      cancelAnimationFrame(glide);
      from = { x: e.clientX, left: el.scrollLeft };
      last = e.clientX;
      speed = 0;
    };
    const move = (e: PointerEvent) => {
      if (!from) return;
      if (Math.abs(e.clientX - from.x) > 6) dragged = true;
      if (!dragged) return;
      speed = speed * 0.6 + (last - e.clientX) * 0.4;
      last = e.clientX;
      el.scrollLeft = from.left - (e.clientX - from.x);
    };
    const up = () => {
      if (!from) return;
      from = null;
      if (still || !dragged) return;
      const coast = () => {
        speed *= 0.94;
        el.scrollLeft += speed;
        if (Math.abs(speed) > 0.4) glide = requestAnimationFrame(coast);
      };
      glide = requestAnimationFrame(coast);
    };
    // letting go of a throw is not a click on the certificate under the pointer
    const click = (e: MouseEvent) => {
      if (!dragged) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    };
    place();
    const size = new ResizeObserver(wake);
    size.observe(el);
    el.addEventListener("scroll", wake, { passive: true });
    el.addEventListener("pointerdown", down);
    el.addEventListener("click", click, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(glide);
      size.disconnect();
      el.removeEventListener("scroll", wake);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("click", click, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [all.length]);

  const step = (way: number) => {
    const el = row.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: way * Math.max(280, el.clientWidth * 0.6), behavior: still ? "auto" : "smooth" });
  };

  return (
    <>
      <div className="mt-20 flex items-end justify-between gap-6 lg:mt-24">
        <div>
          <h3 className="text-[clamp(1.7rem,2.8vw,2.6rem)] leading-none">{t("certificates")}</h3>
          <p className="hint !text-[#dbe8ff]">{t("certificatesHint")}</p>
        </div>
        <div className="hidden gap-2 sm:flex">
          <button type="button" aria-label={t("certificatePrev")} disabled={edge === "start"} onClick={() => step(-1)} className={arrow}><Back /></button>
          <button type="button" aria-label={t("certificateNext")} disabled={edge === "end"} onClick={() => step(1)} className={arrow}><Forward /></button>
        </div>
      </div>
      <ul ref={row} data-cue={t("cueShelf")} className="cert-shelf">
        {all.map((c, i) => (
          <li key={c.file}>
            <button type="button" onClick={() => onOpen(i)} aria-label={`${t("certificateOpen")}: ${c.name}`} className="cert">
              <img src={src(c, true)} alt="" width={c.w} height={c.h} loading="lazy" draggable={false} />
            </button>
            <p className="mt-4 font-medium leading-snug">{c.name}</p>
            <p className="leading-snug text-[#dbe8ff]">{c.note}</p>
          </li>
        ))}
      </ul>
      <div ref={line} aria-hidden className="cert-line"><Raptor className="w-8" /></div>
    </>
  );
}

/** One certificate at a time, as large as the screen allows. The browser's own dialog: Escape closes it and the focus goes back. */
export function CertificateViewer({ all, open, onChange }: { all: Certificate[]; open: number | null; onChange: (i: number | null) => void }) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const c = open === null ? null : all[open];

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open !== null && !d.open) d.showModal();
    if (open === null && d.open) d.close();
  }, [open]);

  const step = (by: number) => open !== null && onChange((open + by + all.length) % all.length);

  return (
    <dialog
      ref={dialog}
      data-lenis-prevent
      aria-label={c?.name}
      onClose={() => onChange(null)}
      onClick={(e) => { if (e.target === e.currentTarget) onChange(null); }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
      }}
      className="cert-view"
    >
      {c && (
        <div>
          <img key={c.file} src={src(c)} alt={c.name} width={c.w} height={c.h} style={{ backgroundImage: `url(${src(c, true)})` }} />
          <div className="mt-4 flex items-center gap-2">
            <div className="mr-auto min-w-0 pr-3 text-left">
              <p className="text-lg font-medium leading-snug">{c.name}</p>
              <p className="leading-snug text-[#cfe0ff]">{c.note}</p>
              {c.href && <a href={c.href} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block py-1 font-medium underline decoration-1 underline-offset-[5px] hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{t("certificateBadge")}</a>}
            </div>
            <button type="button" aria-label={t("certificatePrev")} onClick={() => step(-1)} className={arrow}><Back /></button>
            <button type="button" aria-label={t("certificateNext")} onClick={() => step(1)} className={arrow}><Forward /></button>
            <button type="button" aria-label={t("certificateClose")} onClick={() => onChange(null)} className={arrow}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m5 5 14 14M19 5 5 19" /></svg>
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
