"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { LangToggle } from "@/components/ui/LangToggle";
import { CV_FILE, getSections, profile } from "@/lib/profile";
import { getProjects } from "@/lib/projects";
import { Raptor } from "@/components/ui/Raptor";
import { CursorJet } from "@/components/flight/CursorJet";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { SantaHat } from "@/components/seasonal/Garland";
import { MusicToggle, SeasonToggle } from "@/components/seasonal/SeasonToggles";
import { Footer } from "@/components/shell/Footer";
import { SettingsMenu } from "@/components/shell/SettingsMenu";

/** The page's parts in order, and the menu entry each belongs to. */
const PARTS: [string, string][] = [
  ["work", "work"], ["lab", "work"], ["skills", "skills"], ["about", "about"], ["room", "about"],
  ["experience", "experience"], ["contact", "contact"], ["notes", "contact"],
];

/** Where a menu link stops: this many pixels above its part, which leaves room for the bar. */
const BAR = 64;

/**
 * Where the visitor is. Returns the menu entry of the part in view, and flies the jet in the navbar: it is
 * under an entry when that part of the page begins, and on its way to the next one in between. Without the
 * links (on a phone) it crosses the bar over the length of the page.
 */
function useFlightPath(pathname: string, path: RefObject<HTMLElement | null>, lang: string) {
  const [here, setHere] = useState<string | null>(null);
  useEffect(() => {
    const box = path.current;
    if (!box) return;
    const jet = box.querySelector<HTMLElement>("[data-jet]")!, trail = box.querySelector<HTMLElement>("[data-trail]")!;
    const line = trail.parentElement!, home = pathname === "/";
    let raf = 0;
    const read = () => {
      raf = 0;
      const track = line.getBoundingClientRect();
      const vh = window.innerHeight, end = Math.max(1, document.documentElement.scrollHeight - vh), y = window.scrollY;
      const links = new Map([...box.querySelectorAll<HTMLElement>("a[data-entry]")].map((a) => {
        const r = a.getBoundingClientRect();
        return [a.dataset.entry!, r.width ? r.left + r.width / 2 - track.left : null] as const;
      }));
      let found: string | null = home ? null : pathname.startsWith("/work/") ? "work" : null;
      const stops: [number, number][] = [[0, 0]];
      if (home) {
        for (const [id, entry] of PARTS) {
          const el = document.getElementById(id);
          if (!el || !el.getClientRects().length) continue;
          const top = el.getBoundingClientRect().top + y;
          if (top - vh * 0.36 <= y) found = entry;
          const x = links.get(entry);
          if (x != null && id === PARTS.find(([, e]) => e === entry)![0]) stops.push([Math.min(end - 1, top - BAR), x]);
        }
      }
      const wide = [...links.values()].some((x) => x !== null);
      stops.push([end, track.width]);
      let x = (y / end) * track.width;
      if (wide && !home) x = (found && links.get(found)) || 0;
      else if (wide) {
        const i = Math.max(1, stops.findIndex(([at]) => at > y));
        const [from, x0] = stops[i - 1], [to, x1] = stops[i] ?? stops[i - 1];
        x = y >= end ? track.width : x0 + (x1 - x0) * Math.min(1, Math.max(0, (y - from) / Math.max(1, to - from)));
      }
      jet.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      trail.style.transform = `scaleX(${(x / track.width).toFixed(4)})`;
      setHere(found);
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    const size = new ResizeObserver(schedule);
    size.observe(box);
    size.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      window.removeEventListener("scroll", schedule);
    };
  }, [pathname, path, lang]);
  return here;
}

export function Shell({
  portraitSrc,
  children,
}: {
  portraitSrc: string | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { lang } = useLanguage();
  const sections = getSections(lang);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);
  const path = useRef<HTMLDivElement>(null);
  const here = useFlightPath(pathname, path, lang);
  const hereLabel = sections.find((s) => s.id === here)?.label;

  return (
    <>

      {/* The navbar is one panel of the aircraft, hung from the top edge and cut at the same angle. */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center">
        <div className="nav pointer-events-auto relative h-[60px] w-full max-w-[1180px] text-white lg:h-[66px]">
          <div aria-hidden className="nav-edge absolute inset-0" />
          <div aria-hidden className="nav-skin absolute inset-0" />
          <div className="relative flex h-full items-stretch justify-between pr-[calc(var(--slant)+10px)]">
            <Link href="/" className="group flex shrink-0 items-stretch gap-3 text-[17px] font-extrabold focus-visible:outline-none lg:text-lg">
              {portraitSrc && <img src={portraitSrc} alt="" width={96} height={66} className="nav-portrait h-full object-cover object-[50%_8%]" />}
              <span className="wide relative self-center !font-semibold group-focus-visible:underline group-focus-visible:decoration-2 group-focus-visible:underline-offset-4">
                <SantaHat />
                kiya.dev
              </span>
            </Link>

            <div ref={path} className="max-lg:absolute max-lg:left-[104px] max-lg:right-[calc(var(--slant)+18px)] max-lg:bottom-0 max-lg:top-0 max-lg:pointer-events-none lg:relative lg:px-9">
              <nav aria-label="Primary" className="hidden h-full lg:block">
                <ul className="flex h-full">
                  {sections.map((section) => (
                    <li key={section.id}>
                      <Link
                        href={`/#${section.id}`}
                        data-entry={section.id}
                        aria-current={here === section.id ? "location" : undefined}
                        className={`flex h-full items-start px-[18px] pt-3 text-base font-semibold transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white ${here === section.id ? "text-white" : "text-[#b4c3e3]"}`}
                      >
                        {section.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              {/* the flight path: still to fly, already flown, and the jet */}
              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[9px] h-[2px] bg-[#3a4d85] lg:bottom-[17px] lg:left-6">
                <div data-trail className="nav-trail absolute inset-x-0 -top-px h-1 origin-left" style={{ transform: "scaleX(0)" }} />
                <div data-jet className="absolute left-0 top-1/2 w-0">
                  <Raptor className="absolute -left-[13px] -top-[9.4px] h-[18.7px] w-[26px] lg:-left-[16px] lg:-top-[11.5px] lg:h-[23px] lg:w-8" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {hereLabel && <span className="mr-2 text-base font-semibold lg:hidden">{hereLabel}</span>}
              <div className="hidden lg:block">
                <SettingsMenu />
              </div>
              {profile.resume && (
                <a
                  href={profile.resume}
                  download={CV_FILE}
                  aria-label={lang === "id" ? "Unduh CV" : "Download CV"}
                  className="cut cut-sm hidden h-10 items-center bg-white px-5 text-base font-bold text-ink transition-colors duration-150 hover:bg-[#dbe6f4] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ink lg:flex"
                >
                  CV
                </a>
              )}

              <button
                type="button"
                aria-label={lang === "id" ? (menuOpen ? "Tutup menu" : "Buka menu") : menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
                className="flex h-11 w-11 items-center justify-center text-white focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white lg:hidden"
              >
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden>
                  <path className="origin-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ transform: menuOpen ? "translateY(4px) rotate(45deg)" : "none" }} d="M3 8h18" />
                  <path className="origin-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ transform: menuOpen ? "translateY(-4px) rotate(-45deg)" : "none" }} d="M3 16h18" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div data-lenis-prevent className="nav-menu fixed inset-x-0 top-0 z-40 max-h-dvh overflow-y-auto bg-bg px-5 pb-8 pt-[84px] text-text lg:hidden">
          <nav aria-label="Mobile Navigation">
            <ul className="flex flex-col">
              {sections.map((section) => (
                <li key={section.id}>
                  <Link
                    href={`/#${section.id}`}
                    onClick={() => setMenuOpen(false)}
                    aria-current={here === section.id ? "location" : undefined}
                    className="wide flex min-h-12 items-center gap-4 text-[1.75rem] leading-tight"
                  >
                    {section.label}
                    {here === section.id && <span className="rounded-full bg-ink px-2.5 py-1.5 dark:bg-surface-2"><Raptor className="h-[18px] w-[25px]" /></span>}
                  </Link>
                </li>
              ))}
            </ul>

            {profile.resume && (
              <a href={profile.resume} download={CV_FILE} className="btn btn-sun cut cut-sm mt-5">{lang === "id" ? "Unduh CV" : "Download CV"}</a>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <ThemeToggle compact />
              <LangToggle />
              <MusicToggle showLabel />
              <SeasonToggle showLabel />
            </div>

            <p className="mt-7 text-base font-bold">{lang === "id" ? "Studi kasus" : "Case studies"}</p>
            <ul className="mt-1 flex flex-col">
              {getProjects(lang).map((p) => (
                <li key={p.slug}>
                  <Link href={`/work/${p.slug}`} onClick={() => setMenuOpen(false)} className="block py-2">
                    <span className="font-semibold">{p.title}</span>
                    <span className="block text-[15px] leading-snug text-text-2">{p.tagline}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}

      <main className={pathname === "/" ? "" : "pt-24"}>
        {children}
      </main>
      <Footer />
      <CursorJet />
    </>
  );
}
