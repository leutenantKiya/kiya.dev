"use client";

import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { LangToggle } from "@/components/ui/LangToggle";
import { MusicToggle, SeasonToggle } from "@/components/seasonal/SeasonToggles";
import { useSeasonal } from "@/components/providers/SeasonalProvider";
import { useLanguage } from "@/components/providers/LanguageProvider";

/** Theme, language, music and the holiday layer behind one button, so the navbar holds only the way around. */
export function SettingsMenu() {
  const { lang } = useLanguage();
  const { mounted, festive } = useSeasonal();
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
    [lang === "id" ? "Musim liburan" : "Holiday", <SeasonToggle key="s" showLabel />],
  ];
  // the music belongs to the holiday layer
  if (mounted && festive) rows.push([lang === "id" ? "Musik" : "Music", <MusicToggle key="m" showLabel />]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 items-center gap-2 px-3.5 text-base font-semibold text-[#b4c3e3] transition-colors duration-150 hover:text-white aria-expanded:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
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
          className="absolute right-0 top-[calc(100%+20px)] w-80 rounded-md bg-bg p-2 text-text shadow-xl shadow-black/25"
        >
          {rows.map(([name, control]) => (
            <div key={name} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <span className="text-[15px] font-semibold text-text">{name}</span>
              {control}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
