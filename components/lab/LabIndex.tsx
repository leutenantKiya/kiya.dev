"use client";

import { useMemo, useRef, useState } from "react";
import { getLabEntries, type Artifact } from "@/lib/lab";
import { getAbout } from "@/lib/about";
import { profile } from "@/lib/profile";
import { useTranslation } from "@/hooks/useTranslation";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { SectionTitle } from "@/components/ui/SectionTitle";

const VISIBLE = 6;

const DOT: Record<Artifact["status"], string> = {
  active: "bg-[#1b74ee]",
  done: "bg-text-2",
  archived: "bg-line",
};

function LabCard({ artifact: a }: { artifact: Artifact }) {
  const { t } = useTranslation();
  const href = a.demo ?? a.repo;
  return (
    <div className="group relative flex h-full flex-col rounded-xl bg-surface p-5 dark:bg-surface-2 transition-colors duration-150 has-[a:hover]:bg-[#f3f7fd] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-text dark:has-[a:hover]:bg-[#25356b] lg:p-6">
      <div className="flex items-center gap-2.5 text-[15px] text-text-2">
        <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[a.status]}`} title={a.status} />
        <span>{a.year}, {a.type}</span>
        {href && (
          <svg viewBox="0 0 24 24" className="ml-auto h-4.5 w-4.5 transition-transform duration-200 group-has-[a:hover]:translate-x-0.5 group-has-[a:hover]:-translate-y-0.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M7 17 17 7M9 7h8v8" />
          </svg>
        )}
      </div>
      <h3 className="mt-3 text-xl leading-tight text-text lg:text-[1.4rem]">
        {href ? <a href={href} target="_blank" rel="noopener noreferrer" data-cue={t("cueOpen")} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none">{a.name}</a> : a.name}
      </h3>
      <p className="mt-2 text-base leading-snug text-text">{a.purpose}</p>
      <p className="mt-2 text-base leading-snug text-[#1459c6] dark:text-[#9cc4ff]">{a.insight}</p>
      <p className="mt-auto pt-4 text-[15px] text-text-2">{a.stack.join(", ")}</p>
    </div>
  );
}

/** Every smaller build, as cards with a filter. On a phone the cards lie in one row that moves sideways,
 *  so all of them are there and the button to show more isn't needed. */
export function LabIndex() {
  const { lang } = useLanguage();
  const id = lang === "id";
  const entries = getLabEntries(lang);
  const github = profile.socials.find((s) => s.platform === "GitHub")?.url;
  const [type, setType] = useState("all");
  const [showAll, setShowAll] = useState(false);
  const list = useRef<HTMLUListElement>(null);

  const types = useMemo(() => {
    const counts = new Map<string, number>();
    entries.forEach((e) => counts.set(e.type, (counts.get(e.type) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [entries]);

  const filtered = (type === "all" ? entries : entries.filter((e) => e.type === type))
    .slice()
    .sort((a, b) => Number(b.year) - Number(a.year));
  const more = filtered.length - VISIBLE;

  const chip = (value: string, label: string, count: number) => (
    <button
      key={value}
      type="button"
      aria-pressed={type === value}
      onClick={() => {
        setType(value);
        setShowAll(false);
        list.current?.scrollTo({ left: 0 });
      }}
      className={`min-h-11 rounded-lg px-4 text-base font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text ${
        type === value ? "bg-ink text-white dark:bg-white dark:text-ink" : "bg-surface text-text hover:bg-surface-2 dark:bg-surface-2 dark:hover:bg-line"
      }`}
    >
      {label} <span className="font-medium opacity-75">{count}</span>
    </button>
  );

  return (
    <>
      <SectionTitle sectionId="lab" />
      <div>
        <p className="hint">{getAbout(lang).labLine}</p>
        <div role="group" aria-label={id ? "Saring berdasarkan jenis" : "Filter by type"} className="mt-8 flex flex-wrap gap-2">
          {chip("all", id ? "semua" : "all", entries.length)}
          {types.map(([name, n]) => chip(name, name, n))}
        </div>

        <ul
          ref={list}
          id="lab-cards"
          className="reveal-grid mt-4 grid gap-3 [scrollbar-width:none] sm:grid-cols-2 max-sm:-mx-5 max-sm:flex max-sm:snap-x max-sm:overflow-x-auto max-sm:px-5 max-sm:[scroll-padding-inline:20px]"
        >
          {filtered.map((a, i) => (
            <li key={a.name} className={`max-sm:w-[80vw] max-sm:shrink-0 max-sm:snap-start ${i >= VISIBLE && !showAll ? "sm:hidden" : ""}`}>
              <LabCard artifact={a} />
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          {more > 0 && (
            <button
              type="button"
              aria-expanded={showAll}
              aria-controls="lab-cards"
              onClick={() => setShowAll((v) => !v)}
              className="min-h-12 rounded-lg bg-ink px-5 text-base font-bold text-white transition-colors duration-150 hover:bg-[#26386e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text dark:bg-surface-2 dark:hover:bg-line max-sm:hidden"
            >
              {showAll ? (id ? "Tampilkan lebih sedikit" : "Show fewer") : id ? `Tampilkan ${more} lagi` : `Show ${more} more`}
            </button>
          )}
          {github && (
            <a href={github} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-base font-semibold text-text underline decoration-2 underline-offset-4 hover:decoration-4">
              {id ? "Semua repositori di GitHub" : "All repositories on GitHub"}
            </a>
          )}
        </div>
      </div>
    </>
  );
}
