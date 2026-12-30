"use client";

import { ViewTransition, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { getProject, getProjects } from "@/lib/projects";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { dictionary } from "@/lib/dictionary";
import { ModelViewer } from "./ModelViewer";
import { ScreenSlider } from "./ScreenSlider";
import { CaseStudyTree } from "@/components/seasonal/Seasonal3D";

export function En({ children }: { children: ReactNode }) {
  const { lang } = useLanguage();
  if (lang !== "en") return null;
  return <>{children}</>;
}

export function Id({ children }: { children: ReactNode }) {
  const { lang } = useLanguage();
  if (lang !== "id") return null;
  return <>{children}</>;
}

/** The dark button of the way back, light on the night theme. */
const dark = "btn cut cut-sm bg-ink !pl-4 text-white hover:bg-[#26386e] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white dark:bg-white dark:text-ink dark:hover:bg-[#dbe6f4] dark:focus-visible:outline-ink";

function BackArrow() {
  return (
    <svg aria-hidden width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square">
      <path d="M15 9H4M8.5 4 3.5 9l5 5" />
    </svg>
  );
}

type AnchorRef = RefObject<HTMLAnchorElement | null>;

/**
 * The way back between the two fixed ones: up once the link at the top has scrolled away, gone again
 * when the one at the bottom comes into view. Where it would cover the text (below 1280px) it only
 * comes up while the reader scrolls back up.
 */
function BackFloat({ href, label, top, bottom }: { href: string; label: string; top: AnchorRef; bottom: AnchorRef }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const first = top.current, last = bottom.current;
    if (!first || !last) return;
    const wide = window.matchMedia("(min-width: 1280px)");
    let past = false, near = false, up = false, before = window.scrollY;
    const update = () => {
      const y = window.scrollY;
      if (Math.abs(y - before) > 6) { up = y < before; before = y; }
      setOn(past && !near && (wide.matches || up));
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === first) past = !e.isIntersecting && e.boundingClientRect.top < 0;
        else near = e.isIntersecting || e.boundingClientRect.top < 0;
      }
      update();
    });
    io.observe(first);
    io.observe(last);
    window.addEventListener("scroll", update, { passive: true });
    return () => { io.disconnect(); window.removeEventListener("scroll", update); };
  }, [top, bottom]);

  return (
    <Link
      href={href}
      data-on={on || undefined}
      aria-hidden={!on}
      tabIndex={on ? 0 : -1}
      className={`back-float ${dark}`}
    >
      <BackArrow />
      {label}
    </Link>
  );
}

export function CaseStudy({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const { lang } = useLanguage();
  const project = getProject(slug, lang);
  const all = getProjects(lang);
  const index = all.findIndex((p) => p.slug === slug);
  const next = all[(index + 1) % all.length];
  const link = "font-semibold underline decoration-2 underline-offset-4 hover:decoration-4";
  const t = dictionary[lang];
  // back to this project's own place in the flight on the home page (Missions puts an anchor there)
  const back = project.featured ? `/#work-${slug}` : "/#work";
  const top = useRef<HTMLAnchorElement>(null);
  const bottom = useRef<HTMLAnchorElement>(null);
  const still = project.previews?.[0] ?? (Array.isArray(project.preview) ? project.preview[0] : project.preview);
  // YouTube embeds in the page; anything else (an X post, say) is a link next to the repo.
  const youtube = project.video && /youtube\.com|youtu\.be/.test(project.video) ? project.video : null;
  const videoLink = project.video && !youtube ? project.video : null;

  return (
    // Shares its view-transition name with the project's caption on the home page, so the caption grows
    // into this header. Going back plays it in reverse.
    <>
    <ViewTransition name={`folder-${slug}`}>
    <div>
      <header className="field field-air -mt-24">
        <div className="mx-auto max-w-[1120px] px-5 pb-40 pt-32 sm:px-8 lg:pb-56 lg:pt-40">
          <Link ref={top} href={back} className={`${link} inline-flex min-h-11 items-center gap-2`}><BackArrow />{t.backToWork}</Link>
          <h1 className="mt-6 text-[clamp(2.6rem,8vw,7rem)] leading-[0.9]">{project.title}</h1>
          <p className="mt-5 max-w-[34ch] text-[clamp(1.25rem,2.2vw,1.9rem)] font-semibold leading-[1.2]">{project.tagline}</p>

          <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
            <div>
              {project.mine && <p className="text-lg font-semibold">{project.mine}</p>}
              <p className="mt-3 text-base font-medium">{project.role}. {project.status}. {project.year}.</p>
              <p className="mt-3 text-base font-medium">{project.stack.join(", ")}</p>
            </div>
            {project.facts && (
              <dl className="flex flex-wrap gap-x-10 gap-y-5">
                {project.facts.map((f) => (
                  <div key={f.label} className="flex flex-col-reverse justify-end">
                    <dt className="mt-1 max-w-[16ch] text-base font-medium leading-tight">{f.label}</dt>
                    <dd className="wide whitespace-nowrap text-[1.9rem] leading-none sm:text-[2.4rem]">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
            {project.demo && <a href={project.demo} target="_blank" rel="noopener noreferrer" className="btn btn-sun cut cut-sm">{t.folderLive}</a>}
            {videoLink && <a href={videoLink} target="_blank" rel="noopener noreferrer" className={link}>{t.folderDemo}</a>}
            {project.repo
              ? <a href={project.repo} target="_blank" rel="noopener noreferrer" className={project.demo ? link : "btn btn-sun cut cut-sm"}>{t.projectCode}</a>
              : <p className="font-medium">{t.projectPrivate}</p>}
          </div>
        </div>
      </header>

      {still && (
        <ViewTransition name={`still-${slug}`}>
          <figure className="mx-auto -mt-28 max-w-[1120px] px-5 sm:px-8 lg:-mt-40">
            {project.model
              ? <ModelViewer url={project.model} still={still} alt={`${project.title}: ${project.tagline}`} />
              : <img src={still} alt={`${project.title}: ${project.tagline}`} width={1280} height={800} className="cut w-full bg-surface" style={{ ["--cut" as string]: "34px" }} />}
          </figure>
        </ViewTransition>
      )}
      {project.screens && <ScreenSlider screens={project.screens} label={project.title} />}

      <div className="mx-auto max-w-[760px] px-5 pb-24 pt-12 sm:px-8 lg:pt-20">
      {youtube && (
        <div className="cut my-6">
          <iframe
            className="aspect-video w-full"
            src={
              youtube.includes("embed/")
                ? youtube
                : youtube.includes("youtu.be/")
                ? youtube.replace("youtu.be/", "www.youtube-nocookie.com/embed/").split("?")[0]
                : youtube.replace("watch?v=", "embed/")
            }
            title={`${project.title} preview`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      )}

      <article className="prose prose-lg dark:prose-invert mt-8 max-w-none prose-headings:text-text prose-h2:mt-16 prose-h2:text-[2rem] prose-h2:leading-[1.05] prose-p:text-text prose-li:text-text prose-strong:text-text prose-a:text-accent prose-a:no-underline hover:prose-a:underline prose-code:rounded prose-code:bg-surface-2 prose-code:px-1 prose-code:py-0.5 prose-code:font-mono prose-code:text-[13px] prose-code:text-text prose-code:before:content-none prose-code:after:content-none prose-pre:bg-surface-2 prose-pre:text-[13px] prose-pre:text-text prose-hr:border-line prose-table:text-sm prose-th:text-text prose-td:text-text">
        {children}
      </article>

      <footer className="mt-20">
        <p className="text-lg font-semibold text-text-2">{lang === "id" ? "Proyek berikutnya" : "Next project"}</p>
        <Link href={`/work/${next.slug}`} className="cut group mt-3 flex items-end justify-between gap-6 bg-surface-2 p-7 text-text transition-colors duration-200 hover:bg-sun hover:text-ink" style={{ ["--cut" as string]: "28px" }}>
          <span>
            <span className="wide block text-[clamp(1.8rem,5vw,3rem)] leading-none">{next.title}</span>
            <span className="mt-2 block text-base font-medium">{next.tagline}</span>
          </span>
        </Link>
        <Link ref={bottom} href={back} className={`${dark} mt-6`}><BackArrow />{t.backToWork}</Link>
      </footer>
      </div>
    </div>
    </ViewTransition>
    {/* outside the header's view transition, so neither morphs with the page */}
    <BackFloat href={back} label={t.backToWork} top={top} bottom={bottom} />
    <CaseStudyTree />
    </>
  );
}
