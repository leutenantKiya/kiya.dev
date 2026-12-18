"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import type Matter from "matter-js";
import { useLanguage } from "@/components/providers/LanguageProvider";

type Note = {
  id: string;
  category: "Kritik" | "Saran" | "Apresiasi" | string;
  author: string;
  message: string;
  timestamp: string;
  drawingDataUrl?: string | null;
};

interface NoteBody extends Matter.Body {
  note?: Note;
  /** Until when a freshly posted note is ringed, so it is easy to spot in the pile. */
  ringUntil?: number;
}

const KINDS = [
  { id: "Apresiasi", en: "Praise", idn: "Apresiasi", colour: "#ffc83d" },
  { id: "Saran", en: "Suggestion", idn: "Saran", colour: "#8cc6ee" },
  { id: "Kritik", en: "Criticism", idn: "Kritik", colour: "#f3a0b8" },
];
const INKS = [
  { value: "#0e1a3a", en: "Navy", idn: "Biru tua" },
  { value: "#1b74ee", en: "Blue", idn: "Biru" },
  { value: "#f0a81c", en: "Gold", idn: "Emas" },
  { value: "#e5484d", en: "Red", idn: "Merah" },
  { value: "#22a06b", en: "Green", idn: "Hijau" },
  { value: "#8b5cf6", en: "Purple", idn: "Ungu" },
];
const PENS = [
  { size: 4, en: "Thin", idn: "Tipis" },
  { size: 8, en: "Medium", idn: "Sedang" },
  { size: 16, en: "Thick", idn: "Tebal" },
];
const PAPER = "#ffffff", INK = "#0e1a3a", SOFT = "#46547a";
const PAD_W = 800, PAD_H = 600;

const COPY = {
  en: {
    title: "Wall of fame", line: "Everyone who leaves a note gets a place here.", sofar: (n: number) => ` ${n} so far.`,
    toss: "Toss them", others: "Show others", leave: "Leave a note", hint: "Drag a note to move it, click it to read it.", hintTouch: "Hold a note to move it, tap it to read it.",
    empty: "The wall is waiting for its first note.", failed: "The notes couldn't be loaded just now.", posted: "Your note is on the wall.",
    form: "Leave a note", kind: "Kind of note", sheet: "Draw something", tapFirst: "Draw here", clear: "Clear", ink: "Ink", pen: "Line",
    name: "Your name", message: "Your message", send: "Put it on the wall", sending: "Sending", error: "It didn't save. Try again in a moment.",
    close: "Close", board: "Wall actions", list: "Notes on the wall", drawing: (n: string) => `Drawing by ${n}`,
  },
  id: {
    title: "Papan apresiasi", line: "Semua yang meninggalkan catatan dapat tempat di sini.", sofar: (n: number) => ` Sudah ada ${n}.`,
    toss: "Kocok", others: "Tampilkan lainnya", leave: "Tinggalkan catatan", hint: "Seret catatan untuk memindahkannya, klik untuk membaca.", hintTouch: "Tahan catatan untuk memindahkannya, ketuk untuk membaca.",
    empty: "Papannya menunggu catatan pertama.", failed: "Catatannya belum bisa dimuat sekarang.", posted: "Catatanmu sudah di papan.",
    form: "Tinggalkan catatan", kind: "Jenis catatan", sheet: "Gambar sesuatu", tapFirst: "Gambar di sini", clear: "Hapus", ink: "Tinta", pen: "Garis",
    name: "Namamu", message: "Pesanmu", send: "Tempel di papan", sending: "Mengirim", error: "Belum tersimpan. Coba lagi sebentar lagi.",
    close: "Tutup", board: "Aksi papan", list: "Catatan di papan", drawing: (n: string) => `Gambar dari ${n}`,
  },
};

/** Breaks text to a width, at most `lines` lines, with an ellipsis when it doesn't all fit. */
function wrap(g: CanvasRenderingContext2D, text: string, width: number, lines: number) {
  const out: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    let rest = word;
    while (rest) {
      const next = line ? `${line} ${rest}` : rest;
      if (g.measureText(next).width <= width) { line = next; break; }
      if (line) { out.push(line); line = ""; continue; }
      let cut = rest.length; // one word longer than the line
      while (cut > 1 && g.measureText(rest.slice(0, cut)).width > width) cut--;
      out.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
  }
  if (line) out.push(line);
  if (out.length <= lines) return out;
  let last = out[lines - 1];
  while (last && g.measureText(`${last}…`).width > width) last = last.slice(0, -1);
  return [...out.slice(0, lines - 1), `${last.trimEnd()}…`];
}

const HOLD = 180; // ms a finger rests on a note before it is picked up
const EDGE = 16; // room around a note for its shadow

/** A note as a sheet of paper, drawn once at screen resolution and then only moved and turned. */
function paintNote(note: Note, w: number, h: number, dpr: number, family: string, drawing: HTMLImageElement | null) {
  const c = document.createElement("canvas");
  c.width = (w + EDGE * 2) * dpr; c.height = (h + EDGE * 2) * dpr;
  const g = c.getContext("2d")!;
  g.scale(dpr, dpr);
  g.translate(EDGE, EDGE);
  const cut = w * 0.09;
  const sheet = () => {
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(w - cut, 0); g.lineTo(w, cut); g.lineTo(w, h); g.lineTo(cut, h); g.lineTo(0, h - cut);
    g.closePath();
  };
  g.shadowColor = "rgba(8, 20, 60, 0.28)";
  g.shadowBlur = 10 * dpr; g.shadowOffsetY = 4 * dpr;
  g.fillStyle = PAPER;
  sheet(); g.fill();
  g.shadowColor = "transparent";
  g.save();
  sheet(); g.clip();

  const pad = w * 0.08, small = w > 170;
  const picture = (w * 3) / 4;
  if (drawing) g.drawImage(drawing, 0, 0, w, picture);
  g.fillStyle = KINDS.find((k) => k.id === note.category)?.colour ?? "#cfdcec";
  if (drawing) g.fillRect(0, picture, w, 5); else g.fillRect(0, 0, w, 8);

  g.textBaseline = "top";
  g.fillStyle = INK;
  const size = drawing ? (small ? 16 : 14) : small ? 25 : 20;
  g.font = `700 ${size}px ${family}`;
  const top = drawing ? picture + 14 : 8 + pad;
  wrap(g, note.message, w - pad * 2, drawing ? 1 : 4).forEach((l, i) => g.fillText(l, pad, top + i * size * 1.16));
  g.fillStyle = SOFT;
  g.font = `500 ${small ? 14 : 13}px ${family}`;
  g.fillText(wrap(g, note.author, w - pad * 2 - cut, 1)[0] ?? "", pad + (drawing ? 0 : cut * 0.4), h - (small ? 27 : 24));
  g.restore();
  return c;
}

/**
 * The wall of fame: notes from visitors as sheets of paper that fall, pile up and can be thrown around.
 * Click one to read it, toss them, bring in others, or add one with a drawing.
 */
export default function FeedbackJar() {
  const { lang } = useLanguage();
  const id = lang === "id";
  const c = COPY[id ? "id" : "en"];
  const wall = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  /** matter-js, fetched once the wall is near. */
  const lib = useRef<typeof Matter | null>(null);
  const engine = useRef<Matter.Engine | null>(null);
  const bodies = useRef<NoteBody[]>([]);
  const walls = useRef<Matter.Body[]>([]);
  const size = useRef({ w: 0, h: 0, dpr: 1 });
  const pictures = useRef(new Map<string, HTMLImageElement>());
  const sprites = useRef(new Map<string, HTMLCanvasElement>());

  const [notes, setNotes] = useState<Note[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [writing, setWriting] = useState(false);
  const [reading, setReading] = useState<Note | null>(null);
  const [posted, setPosted] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  const noteSize = () => (size.current.w < 600 ? { w: 148, h: 172 } : { w: 204, h: 224 });

  /** How many notes fit while still reading as a pile and not a heap. */
  const room = useCallback(() => {
    const { w, h } = size.current;
    const n = noteSize();
    return Math.max(3, Math.min(8, Math.floor(((w || 440) * (h || 480) * 0.55) / (n.w * n.h))));
  }, []);

  const drop = useCallback((note: Note, x: number, y: number) => {
    const M = lib.current;
    if (!engine.current || !M) return;
    const n = noteSize();
    const body: NoteBody = M.Bodies.rectangle(x, y, n.w, n.h, {
      label: "note", friction: 0.85, frictionStatic: 1, frictionAir: 0.05, restitution: 0.08, density: 0.0008, angle: (Math.random() - 0.5) * 0.3,
    });
    body.note = note;
    bodies.current.push(body);
    M.Composite.add(engine.current.world, body);
    return body;
  }, []);

  const show = useCallback((list: Note[]) => {
    const M = lib.current;
    if (!engine.current || !M) return;
    bodies.current.forEach((b) => M.Composite.remove(engine.current!.world, b));
    bodies.current = [];
    setNotes(list);
    const { w } = size.current;
    const n = noteSize();
    // spread along the wall and released one above the other, so they land next to each other
    list.forEach((note, i) => {
      const lanes = Math.max(1, Math.floor(w / (n.w + 14)));
      const x = ((i % lanes) + 0.5) * (w / lanes);
      drop(note, Math.min(w - n.w / 2, Math.max(n.w / 2, x)), n.h * 0.5 - Math.floor(i / lanes) * n.h * 0.4 + (i % 2) * 30);
    });
  }, [drop]);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const res = await fetch(`/api/feedback?limit=${room()}`, { cache: "no-store" });
      const data = await res.json();
      if (!data.success || !Array.isArray(data.cards)) throw new Error("no notes");
      setTotal(data.total ?? data.cards.length);
      show(data.cards);
      setStatus("ready");
    } catch {
      setStatus("failed");
    }
  }, [room, show]);

  // The physics and the drawing loop. The library and the notes are only fetched once the wall is a couple of
  // screens away, so the first visit never pays for them, and both rest while the wall is off screen.
  useEffect(() => {
    const el = canvas.current, box = wall.current;
    const g = el?.getContext("2d");
    if (!el || !box || !g) return;
    let stop: (() => void) | undefined, gone = false;

    const start = (M: typeof Matter) => {
      lib.current = M;
      const { Engine, Runner, Mouse, MouseConstraint, Composite, Bodies, Query } = M;
      const family = getComputedStyle(document.body).fontFamily || "sans-serif";
      const eng = Engine.create({ positionIterations: 10, velocityIterations: 10, gravity: { x: 0, y: 0.7, scale: 0.001 } });
      engine.current = eng;

      const fit = () => {
        const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
        if (w === size.current.w && h === size.current.h && dpr === size.current.dpr) return;
        size.current = { w, h, dpr };
        el.width = w * dpr; el.height = h * dpr;
        el.setAttribute("data-pixel-ratio", String(dpr));
        sprites.current.clear();
        Composite.remove(eng.world, walls.current);
        const fixed = { isStatic: true, friction: 0.9 };
        // The ceiling sits above the frame: notes fall in, but can't be thrown out.
        walls.current = [
          Bodies.rectangle(w / 2, h + 100, w * 3, 200, fixed),
          Bodies.rectangle(-100, h / 2, 200, h * 6, fixed),
          Bodies.rectangle(w + 100, h / 2, 200, h * 6, fixed),
          Bodies.rectangle(w / 2, -h - 400, w * 3, 200, fixed),
        ];
        Composite.add(eng.world, walls.current);
        for (const b of bodies.current) M.Body.setPosition(b, { x: Math.min(w - 60, Math.max(60, b.position.x)), y: Math.min(h - 60, b.position.y) });
      };
      fit();

      const mouse = Mouse.create(el);
      const grip = MouseConstraint.create(eng, { mouse, constraint: { stiffness: 0.2, damping: 0.12, render: { visible: false } } });
      Composite.add(eng.world, grip);
      // Matter swallows every wheel and touch on its element, which traps the page's own scroll. Give the wheel
      // back entirely. On a phone the notes fill the wall, so a swipe always scrolls the page, and a note is only
      // picked up after it has been held for a moment.
      const raw = mouse as unknown as Record<"mousewheel" | "mousedown" | "mousemove" | "mouseup", EventListener>;
      el.removeEventListener("wheel", raw.mousewheel);
      el.removeEventListener("touchstart", raw.mousedown);
      el.removeEventListener("touchmove", raw.mousemove);
      el.removeEventListener("touchend", raw.mouseup);

      const under = (x: number, y: number) => {
        const r = el.getBoundingClientRect();
        return Query.point(bodies.current, { x: x - r.left, y: y - r.top }).at(-1) as NoteBody | undefined;
      };
      let press: { x: number; y: number; t: number; body: NoteBody } | null = null;
      const begin = (x: number, y: number) => { const body = under(x, y); press = body ? { x, y, t: performance.now(), body } : null; return Boolean(body); };
      const finish = (x: number, y: number) => {
        if (press && Math.hypot(x - press.x, y - press.y) < 8 && performance.now() - press.t < 400) setReading(press.body.note ?? null);
        press = null;
      };
      let held = false;
      let hold = 0;
      const touchStart = (e: TouchEvent) => {
        window.clearTimeout(hold);
        const p = e.changedTouches[0];
        if (e.touches.length > 1 || !begin(p.clientX, p.clientY)) return;
        hold = window.setTimeout(() => { held = true; raw.mousedown(e); }, HOLD);
      };
      const touchMove = (e: TouchEvent) => {
        if (held) { raw.mousemove(e); return; }
        const p = e.changedTouches[0];
        if (press && Math.hypot(p.clientX - press.x, p.clientY - press.y) > 8) { window.clearTimeout(hold); press = null; }
      };
      const touchEnd = (e: TouchEvent) => {
        window.clearTimeout(hold);
        if (held) raw.mouseup(e);
        held = false;
        if (!press) return;
        e.preventDefault(); // no second, simulated click
        const p = e.changedTouches[0];
        finish(p.clientX, p.clientY);
      };
      const touchCancel = () => { window.clearTimeout(hold); held = false; press = null; mouse.button = -1; };
      const noMenu = (e: Event) => { if (press) e.preventDefault(); }; // holding is how a note is picked up
      const mouseDown = (e: MouseEvent) => void begin(e.clientX, e.clientY);
      const mouseUp = (e: MouseEvent) => finish(e.clientX, e.clientY);
      const release = () => { mouse.button = -1; };
      el.addEventListener("touchstart", touchStart, { passive: false });
      el.addEventListener("touchmove", touchMove, { passive: false });
      el.addEventListener("touchend", touchEnd, { passive: false });
      el.addEventListener("touchcancel", touchCancel);
      el.addEventListener("contextmenu", noMenu);
      el.addEventListener("mousedown", mouseDown);
      el.addEventListener("mouseup", mouseUp);
      window.addEventListener("mouseup", release);

      const picture = (note: Note) => {
        const src = note.drawingDataUrl;
        if (!src?.startsWith("data:image/")) return null;
        let img = pictures.current.get(note.id);
        if (!img) {
          img = new Image();
          img.onload = () => sprites.current.delete(note.id);
          img.src = src;
          pictures.current.set(note.id, img);
        }
        return img.complete && img.naturalWidth ? img : null;
      };

      const runner = Runner.create();
      let frame = 0;
      const draw = () => {
        frame = requestAnimationFrame(draw);
        const { w, h, dpr } = size.current;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, w, h);
        const n = noteSize();
        for (const b of bodies.current) {
          if (!b.note) continue;
          let sprite = sprites.current.get(b.note.id);
          if (!sprite) { sprite = paintNote(b.note, n.w, n.h, dpr, family, picture(b.note)); sprites.current.set(b.note.id, sprite); }
          g.save();
          g.translate(b.position.x, b.position.y);
          g.rotate(b.angle);
          g.drawImage(sprite, -n.w / 2 - EDGE, -n.h / 2 - EDGE, n.w + EDGE * 2, n.h + EDGE * 2);
          const left = (b.ringUntil ?? 0) - Date.now();
          if (left > 0) {
            g.globalAlpha = Math.min(1, left / 1200);
            g.strokeStyle = "#ffc83d";
            g.lineWidth = 4;
            g.strokeRect(-n.w / 2 - 5, -n.h / 2 - 5, n.w + 10, n.h + 10);
          }
          g.restore();
        }
      };
      const watch = new IntersectionObserver(([e]) => {
        cancelAnimationFrame(frame);
        Runner.stop(runner);
        if (e.isIntersecting) { Runner.run(runner, eng); draw(); }
      });
      watch.observe(box);
      const resize = new ResizeObserver(fit);
      resize.observe(box);
      void load();

      return () => {
        watch.disconnect();
        resize.disconnect();
        cancelAnimationFrame(frame);
        Runner.stop(runner);
        Engine.clear(eng);
        el.removeEventListener("touchstart", touchStart);
        el.removeEventListener("touchmove", touchMove);
        el.removeEventListener("touchend", touchEnd);
        window.clearTimeout(hold);
        el.removeEventListener("touchcancel", touchCancel);
        el.removeEventListener("contextmenu", noMenu);
        el.removeEventListener("mousedown", mouseDown);
        el.removeEventListener("mouseup", mouseUp);
        el.removeEventListener("mousemove", raw.mousemove);
        el.removeEventListener("mousedown", raw.mousedown);
        el.removeEventListener("mouseup", raw.mouseup);
        window.removeEventListener("mouseup", release);
        bodies.current = [];
        walls.current = [];
        size.current = { w: 0, h: 0, dpr: 1 };
        engine.current = null;
      };
    };

    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      import("matter-js").then(({ default: M }) => { if (!gone) stop = start(M); }, () => setStatus("failed"));
    }, { rootMargin: "200% 0px" });
    near.observe(box);
    return () => {
      gone = true;
      near.disconnect();
      stop?.();
      lib.current = null;
    };
  }, [load]);

  const toss = () => {
    const M = lib.current;
    if (!M) return;
    for (const b of bodies.current) {
      M.Body.setVelocity(b, { x: (Math.random() - 0.5) * 16, y: -10 - Math.random() * 8 });
      M.Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.16);
    }
  };

  // The wall holds a fixed number of notes: a new one takes the oldest down.
  const pin = (note: Note) => {
    const limit = room();
    while (bodies.current.length >= limit && engine.current && lib.current) {
      const old = bodies.current.shift();
      if (old) lib.current.Composite.remove(engine.current.world, old);
    }
    setNotes((list) => [note, ...list].slice(0, limit));
    setTotal((n) => n + 1);
    setStatus("ready");
    const body = drop(note, size.current.w / 2 + Math.random() * 60 - 30, -noteSize().h);
    if (body) body.ringUntil = Date.now() + 4000;
    setWriting(false);
    setPosted(true);
  };
  useEffect(() => {
    if (!posted) return;
    const t = window.setTimeout(() => setPosted(false), 5000);
    return () => window.clearTimeout(t);
  }, [posted]);

  const closeForm = useCallback(() => { setWriting(false); opener.current?.focus(); }, []);
  const closeNote = useCallback(() => setReading(null), []);
  const bare = notes.length === 0;
  const quiet = "cut cut-sm min-h-12 bg-surface-2 px-5 text-base font-bold text-text transition-colors duration-150 hover:bg-line focus-visible:outline-2 focus-visible:outline-text disabled:opacity-50";

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div>
          <h2 className="text-[clamp(2.1rem,4.4vw,4.3rem)] leading-[0.98]">{c.title}</h2>
          <p className="mt-4 text-lg font-medium lg:text-xl">{c.line}{total > 0 && c.sofar(total)}</p>
        </div>
        <div role="group" aria-label={c.board} className="flex flex-wrap gap-2">
          {!bare && <button type="button" onClick={toss} className={quiet}>{c.toss}</button>}
          {!bare && <button type="button" onClick={() => void load()} disabled={status === "loading"} className={quiet}>{c.others}</button>}
          <button ref={opener} type="button" onClick={() => setWriting(true)} className="btn btn-sun cut cut-sm">{c.leave}</button>
        </div>
      </div>

      <div ref={wall} className="cut relative mt-8 h-[440px] w-full overflow-hidden bg-[#4b9cf2] dark:bg-[#1a2754] sm:h-[500px]">
        {/* contrails, as on the ID card */}
        <svg viewBox="0 0 1344 500" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full dark:opacity-25" fill="none" stroke="#fff" aria-hidden>
          <path d="M-40 420C380 420 760 250 1420-40" strokeWidth="26" strokeOpacity=".5" />
          <path d="M-40 510C430 510 850 330 1480 30" strokeWidth="26" strokeOpacity=".28" />
          <path d="M-40 600C480 600 940 410 1540 110" strokeWidth="26" strokeOpacity=".14" />
        </svg>
        <canvas ref={canvas} data-cue={bare ? undefined : id ? "Geser atau buka" : "Move or open"} className={`absolute inset-0 h-full w-full select-none [-webkit-touch-callout:none] ${bare ? "pointer-events-none" : "cursor-grab active:cursor-grabbing"}`} aria-hidden />
        {bare && status !== "loading" && (
          <p className="absolute inset-0 flex items-center justify-center px-8 text-center text-2xl font-bold text-ink [text-wrap:balance] dark:text-white">
            {status === "failed" ? c.failed : c.empty}
          </p>
        )}
        <ul className="sr-only" aria-label={c.list}>
          {notes.map((n) => <li key={n.id}>{n.author}: {n.message}</li>)}
        </ul>
      </div>
      <p role="status" className="mt-4 min-h-6 text-base text-text-2">{posted ? c.posted : bare ? "" : <><span className="pointer-coarse:hidden">{c.hint}</span><span className="hidden pointer-coarse:inline">{c.hintTouch}</span></>}</p>

      {writing && <NoteForm copy={c} id={id} onClose={closeForm} onSaved={pin} />}
      {reading && <NoteReader copy={c} id={id} note={reading} onClose={closeNote} />}
    </div>
  );
}

type Copy = (typeof COPY)["en"];

/** The dark layer behind both dialogs: closes on Escape and on a click beside the dialog. */
function Layer({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      const stops = e.key === "Tab" && card.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input:checked, input:not([type=radio]), textarea");
      if (!stops || !stops.length) return;
      const first = stops[0], last = stops[stops.length - 1];
      if (document.activeElement !== (e.shiftKey ? first : last)) return;
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return createPortal(
    <div
      data-lenis-prevent
      className="note-layer fixed inset-0 z-[80] flex overflow-y-auto overflow-x-clip bg-[#0a1230]/75 p-4 sm:p-8"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div ref={card} role="dialog" aria-modal="true" aria-label={label} className="note-card m-auto">{children}</div>
    </div>,
    document.body,
  );
}

function Close({ label, onClose }: { label: string; onClose: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClose} autoFocus className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-text transition-colors duration-150 hover:bg-line focus-visible:outline-2 focus-visible:outline-text">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M5 5l14 14M19 5 5 19" /></svg>
    </button>
  );
}

function NoteReader({ copy: c, id, note, onClose }: { copy: Copy; id: boolean; note: Note; onClose: () => void }) {
  const kind = KINDS.find((k) => k.id === note.category);
  const drawing = note.drawingDataUrl?.startsWith("data:image/") ? note.drawingDataUrl : null;
  return (
    <Layer label={`${note.author}: ${note.message}`} onClose={onClose}>
      <div className="cut w-[min(92vw,520px)] bg-bg text-text">
        {drawing && <img src={drawing} alt={c.drawing(note.author)} width={800} height={600} className="aspect-[4/3] w-full bg-white object-cover" />}
        <div className="h-2" style={{ backgroundColor: kind?.colour ?? "#cfdcec" }} />
        <div className="flex items-start justify-between gap-5 p-6 sm:p-8">
          <div className="min-w-0">
            <p className="text-2xl font-bold leading-snug [overflow-wrap:anywhere]">{note.message}</p>
            <p className="mt-4 text-base text-text-2 [overflow-wrap:anywhere]">{note.author}{kind && `, ${(id ? kind.idn : kind.en).toLowerCase()}`}</p>
          </div>
          <Close label={c.close} onClose={onClose} />
        </div>
      </div>
    </Layer>
  );
}

/** A sheet of paper with the folds of a paper plane marked on it. Sending folds it and it flies to the wall. */
function NoteForm({ copy: c, id, onClose, onSaved }: { copy: Copy; id: boolean; onClose: () => void; onSaved: (note: Note) => void }) {
  const pad = useRef<HTMLCanvasElement>(null);
  const pen = useRef<{ x: number; y: number } | null>(null);
  const [kind, setKind] = useState(KINDS[0].id);
  const [ink, setInk] = useState(INKS[0].value);
  const [width, setWidth] = useState(PENS[1].size);
  const [drawn, setDrawn] = useState(false);
  const [author, setAuthor] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "flying" | "failed">("idle");
  const busy = state === "sending" || state === "flying";

  const stroke = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const g = pad.current?.getContext("2d");
    if (!g) return;
    g.strokeStyle = ink;
    g.lineWidth = width;
    g.lineCap = g.lineJoin = "round";
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x + 0.01, b.y); g.stroke();
  };
  const at = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * PAD_W, y: ((e.clientY - r.top) / r.height) * PAD_H };
  };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (busy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pen.current = at(e);
    stroke(pen.current, pen.current);
    setDrawn(true);
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!pen.current) return;
    const p = at(e);
    stroke(pen.current, p);
    pen.current = p;
  };
  const lift = () => { pen.current = null; };
  const clear = () => { pad.current?.getContext("2d")?.clearRect(0, 0, PAD_W, PAD_H); setDrawn(false); };

  const picture = () => {
    const out = document.createElement("canvas");
    out.width = PAD_W / 2; out.height = PAD_H / 2;
    const g = out.getContext("2d")!;
    g.fillStyle = PAPER;
    g.fillRect(0, 0, out.width, out.height);
    g.imageSmoothingQuality = "high";
    g.drawImage(pad.current!, 0, 0, out.width, out.height);
    return out.toDataURL("image/webp", 0.8);
  };

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!author.trim() || !message.trim() || busy) return;
    const note: Note = {
      id: `card_${Date.now()}`, category: kind, author: author.trim(), message: message.trim(),
      timestamp: new Date().toISOString().slice(0, 10), drawingDataUrl: drawn ? picture() : undefined,
    };
    // Only claim success once it is stored: a failed save used to look fine and vanish on reload.
    setState("sending");
    try {
      const res = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(note) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) throw new Error("not saved");
    } catch {
      setState("failed");
      return;
    }
    setState("flying");
    window.setTimeout(() => onSaved(note), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1500);
  }

  const field = "mt-1.5 block w-full bg-surface-2 px-4 py-3 text-lg text-text outline-2 outline-transparent transition-[outline-color] duration-150 focus:outline-[#1b74ee]";
  const pick = (on: boolean) => `min-h-11 cursor-pointer px-3.5 text-base font-semibold transition-colors duration-150 ${on ? "bg-ink text-white dark:bg-white dark:text-ink" : "bg-surface-2 text-text hover:bg-line"}`;
  return (
    <Layer label={c.form} onClose={busy ? () => {} : onClose}>
      <form onSubmit={send} className="w-[min(92vw,980px)] bg-bg p-5 text-text sm:p-8">
        <div className="flex items-center justify-between gap-6">
          <h3 className="text-[clamp(1.7rem,3vw,2.6rem)] leading-none">{c.form}</h3>
          <Close label={c.close} onClose={onClose} />
        </div>
        <div className="mt-6 grid gap-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-10">
          <div>
            <div className={`sheet relative aspect-[4/3] w-full bg-white ${state === "flying" ? "sheet-go" : ""}`}>
              <svg viewBox="0 0 800 600" className="absolute inset-0 h-full w-full" fill="none" stroke="#d3dfee" strokeWidth="2" aria-hidden>
                <path d="M0 300H800M800 300 500 0M800 300 500 600M800 300 0 60M800 300 0 540" />
              </svg>
              {!drawn && <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-lg font-semibold text-[#46547a]"><span className="bg-white px-3">{c.tapFirst}</span></p>}
              <canvas ref={pad} width={PAD_W} height={PAD_H} role="img" aria-label={c.sheet} onPointerDown={down} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} className="absolute inset-0 h-full w-full cursor-crosshair touch-none" />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <div role="group" aria-label={c.ink} className="-ml-2 flex">
                {INKS.map((k) => (
                  <button key={k.value} type="button" aria-label={id ? k.idn : k.en} aria-pressed={ink === k.value} onClick={() => setInk(k.value)} className="flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-text">
                    <span className={`block rounded-full outline-offset-2 transition-[width,height] duration-150 ${ink === k.value ? "h-7 w-7 outline-2 outline-text" : "h-5 w-5"}`} style={{ backgroundColor: k.value }} />
                  </button>
                ))}
              </div>
              <div role="group" aria-label={c.pen} className="flex gap-1">
                {PENS.map((p) => <button key={p.size} type="button" aria-pressed={width === p.size} onClick={() => setWidth(p.size)} className={pick(width === p.size)}>{id ? p.idn : p.en}</button>)}
                <button type="button" onClick={clear} disabled={!drawn} className="ml-1 min-h-11 px-2 text-base font-semibold underline decoration-2 underline-offset-4 disabled:opacity-40">{c.clear}</button>
              </div>
            </div>
          </div>
          <div className="flex flex-col">
            <fieldset>
              <legend className="text-base font-semibold">{c.kind}</legend>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {KINDS.map((k) => (
                  <label key={k.id} className={`${pick(kind === k.id)} flex items-center gap-2.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-text`}>
                    <input type="radio" name="kind" value={k.id} checked={kind === k.id} onChange={() => setKind(k.id)} className="sr-only" />
                    <span className="h-3 w-3" style={{ backgroundColor: k.colour }} aria-hidden />
                    {id ? k.idn : k.en}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="mt-5 block text-base font-semibold">{c.name}<input className={field} value={author} onChange={(e) => setAuthor(e.target.value)} required maxLength={30} autoComplete="given-name" /></label>
            <label className="mt-5 block text-base font-semibold">{c.message}<textarea className={`${field} resize-none`} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} required maxLength={140} /></label>
            <button type="submit" disabled={busy} className="btn btn-sun cut cut-sm mt-6 justify-center disabled:opacity-60">{busy ? c.sending : c.send}</button>
            {state === "failed" && <p role="alert" className="mt-4 text-base font-semibold">{c.error}</p>}
          </div>
        </div>
      </form>
    </Layer>
  );
}
