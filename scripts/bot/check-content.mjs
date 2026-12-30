#!/usr/bin/env node
// Checks the portfolio's content files before the bot opens a pull request: required fields in both
// languages, links, images that exist in public/, and a case study page for every featured project.
// Exit 0 when clean, 1 with one line per problem.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const problems = [];
const fail = (where, msg) => problems.push(`${where}: ${msg}`);

function load(file) {
  try {
    return JSON.parse(readFileSync(join(ROOT, "content", file), "utf8"));
  } catch (err) {
    fail(`content/${file}`, `not valid JSON (${err.message})`);
    return null;
  }
}

const text = (v) => typeof v === "string" && v.trim().length > 0;
const url = (v) => typeof v === "string" && /^https:\/\/\S+$/.test(v);
const urlOrNull = (v) => v === null || v === undefined || url(v);
const asset = (p) => typeof p === "string" && p.startsWith("/") && existsSync(join(ROOT, "public", p));

const projects = load("projects.json");
if (Array.isArray(projects)) {
  const slugs = new Set();
  for (const [i, p] of projects.entries()) {
    const at = `projects[${i}] ${p.slug ?? "?"}`;
    for (const f of ["slug", "title", "tagline", "tagline_id", "summary", "summary_id", "year", "status", "status_id", "role", "role_id"]) {
      if (!text(p[f])) fail(at, `missing ${f}`);
    }
    if (p.slug && !/^[a-z0-9-]+$/.test(p.slug)) fail(at, "slug must be lowercase letters, digits and dashes");
    if (slugs.has(p.slug)) fail(at, "duplicate slug");
    slugs.add(p.slug);
    if (!Array.isArray(p.stack) || p.stack.length === 0) fail(at, "stack must be a non-empty list");
    if (!urlOrNull(p.repo)) fail(at, "repo must be an https URL, or null while the code is private");
    if (!urlOrNull(p.demo)) fail(at, "demo must be an https URL or null");
    if (!urlOrNull(p.video)) fail(at, "video must be an https URL or null");
    if (!asset(p.preview)) fail(at, `preview ${p.preview} is not a file in public/`);
    for (const img of p.previews ?? []) if (!asset(img)) fail(at, `preview ${img} is not a file in public/`);
    for (const file of p.files ?? []) if (!text(file.name) || !text(file.kind) || !text(file.size)) fail(at, "each file needs name, kind and size");
    if (p.slug && !existsSync(join(ROOT, "app", "work", p.slug, "page.mdx"))) fail(at, `no case study at app/work/${p.slug}/page.mdx`);
  }
  const featured = projects.filter((p) => p.featured === true).length;
  if (featured < 2 || featured > 6) fail("projects.json", `has ${featured} featured projects; the flight on the home page is designed for 2 to 6`);
  if (projects.length < 3 || projects.length > 6) fail("projects.json", `has ${projects.length} projects; the grid is designed for 3 to 6`);
}

const LAB_TYPES = new Set(["bot", "experiment", "site", "tool", "visualization"]);
const LAB_STATUS = new Set(["active", "archived", "done"]);
const lab = load("lab.json");
if (Array.isArray(lab)) {
  const names = new Set();
  for (const [i, l] of lab.entries()) {
    const at = `lab[${i}] ${l.name ?? "?"}`;
    for (const f of ["name", "year", "purpose", "purpose_id", "insight", "insight_id"]) if (!text(l[f])) fail(at, `missing ${f}`);
    if (!LAB_TYPES.has(l.type)) fail(at, `type must be one of ${[...LAB_TYPES].join(", ")}`);
    if (!LAB_STATUS.has(l.status)) fail(at, `status must be one of ${[...LAB_STATUS].join(", ")}`);
    if (!Array.isArray(l.stack) || l.stack.length === 0) fail(at, "stack must be a non-empty list");
    if (!urlOrNull(l.repo)) fail(at, "repo must be an https URL or null");
    if (!urlOrNull(l.demo)) fail(at, "demo must be an https URL or null");
    if (names.has(l.name)) fail(at, "duplicate name");
    names.add(l.name);
  }
}

const experience = load("experience.json");
if (Array.isArray(experience)) {
  for (const [i, e] of experience.entries()) {
    const at = `experience[${i}] ${e.org ?? "?"}`;
    for (const f of ["org", "role", "start", "type", "summary", "summary_id"]) if (!text(e[f])) fail(at, `missing ${f}`);
  }
}

for (const file of ["skills.json", "about.json", "profile.json"]) load(file);

if (problems.length) {
  console.error(`${problems.length} problem(s):\n` + problems.map((p) => `- ${p}`).join("\n"));
  process.exit(1);
}
console.log("content ok");
