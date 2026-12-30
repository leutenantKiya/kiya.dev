import projectsJson from "@/content/projects.json";
import type { Lang } from "@/components/providers/LanguageProvider";

export type Project = {
  slug: string;
  /** Flown past on the home page. The others are listed further down, and all have a case study. */
  featured: boolean;
  title: string;
  tagline: string;
  summary: string;
  year: string;
  status: string;
  stack: string[];
  /** null while the code is private: the pages then say so instead of linking to it. */
  repo: string | null;
  demo: string | null;
  role: string;
  preview: string | string[] | null;
  previews?: string[];
  video?: string | null;
  /** A 3D model that takes the place of the pictures, and can be pulled apart. */
  model?: string;
  /** What is inside, one screen at a time, for the slider in the case study. */
  screens?: { src: string; title: string; text: string }[];
  files?: { name: string; kind: string; size: string }[];
  /** What Kiya did on it, and, where they say something, a number or two. */
  mine?: string;
  facts?: { value: string; label: string }[];
};

export const projects: Project[] = projectsJson;
export const featured: Project[] = projects.filter((p) => p.featured);

export function getProjects(lang: Lang): Project[] {
  return projectsJson.map((p) => {
    const raw = p as Record<string, unknown>;
    return {
      ...p,
      tagline: lang === "id" && raw.tagline_id ? (raw.tagline_id as string) : p.tagline,
      summary: lang === "id" && raw.summary_id ? (raw.summary_id as string) : p.summary,
      status: lang === "id" && raw.status_id ? (raw.status_id as string) : p.status,
      role: lang === "id" && raw.role_id ? (raw.role_id as string) : p.role,
      mine: lang === "id" ? p.mine_id : p.mine,
      screens: p.screens?.map((s) => ({ src: s.src, title: lang === "id" ? s.title_id : s.title, text: lang === "id" ? s.text_id : s.text })),
      facts: p.facts?.map((f) => ({ value: lang === "id" ? f.value_id : f.value, label: lang === "id" ? f.label_id : f.label })),
    };
  });
}

export function getProject(slug: string, lang: Lang = "en"): Project {
  const all = getProjects(lang);
  const project = all.find((p) => p.slug === slug);
  if (!project) throw new Error(`Unknown project slug: ${slug}`);
  return project;
}
