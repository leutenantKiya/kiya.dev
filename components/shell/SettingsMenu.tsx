"use client";

import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { LangToggle } from "@/components/ui/LangToggle";
import { MusicToggle, SeasonToggle } from "@/components/seasonal/SeasonToggles";
import { useLanguage } from "@/components/providers/LanguageProvider";

/** Theme, language, music and the holiday layer behind one button, so the navbar holds only the way around. */
export function SettingsMenu() {
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const label = lang === "id" ? "Pengaturan" : "Settings";

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const rows: [string, React.ReactNode][] = [
    [lang === "id" ? "Tema" : "Theme", <ThemeToggle key="t" />],
    [lang === "id" ? "Bahasa" : "Language", <LangToggle key="l" />],
    [lang === "id" ? "Musik" : "Music", <MusicToggle key="m" showLabel />],
    [lang === "id" ? "Musim liburan" : "Holiday", <SeasonToggle key="s" showLabel />],
  ];

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
        className={`flex h-9 items-center gap-2 rounded-full border px-3 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent ${
          open ? "border-text-2 text-text" : "border-line text-text-2 hover:border-text-2 hover:text-text"
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="10" cy="17" r="2" />
        </svg>
        <span className="hidden sm:inline">{label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={label}
          className="absolute right-0 top-[calc(100%+10px)] w-72 rounded-2xl border border-line bg-bg/95 p-2 shadow-2xl shadow-black/30 backdrop-blur-md"
        >
          {rows.map(([name, control]) => (
            <div key={name} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5">
              <span className="text-sm text-text-2">{name}</span>
              {control}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
