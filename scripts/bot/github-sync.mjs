#!/usr/bin/env node
// Reports what changed on Kiya's public GitHub since the last run, measured against the portfolio's
// content files. It only reads: the bot decides what to write and opens the pull request.
//
//   node scripts/bot/github-sync.mjs                 # JSON report on stdout, state untouched
//   node scripts/bot/github-sync.mjs --update-state  # same, then remember this run as seen
//
// Needs the `gh` CLI signed in. State lives in .bot-state/github-sync.json (not committed), so the
// first run treats every featured repo as new activity and lists every unlisted repo.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OWNER = "leutenantKiya";
const STATE = join(ROOT, ".bot-state", "github-sync.json");
const IGNORE = JSON.parse(readFileSync(join(ROOT, "scripts", "bot", "ignore.json"), "utf8"));
const updateState = process.argv.includes("--update-state");

// `jq` trims each item to what the report needs, so large repositories stay small on the wire.
function gh(path, jq, { paginate = false } = {}) {
  const args = ["api", path, ...(paginate ? ["--paginate"] : []), ...(jq ? ["--jq", `[${jq}]`] : [])];
  try {
    const out = execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 32 * 1024 * 1024 });
    // --paginate with --jq prints one array per page; join them.
    return JSON.parse(`[${out.trim().split(/\n(?=\[)/).join(",")}]`).flat();
  } catch (err) {
    const msg = String(err.stderr || err.message);
    if (/HTTP 404|HTTP 409/.test(msg)) return null; // missing, private, or an empty repository
    throw new Error(`gh api ${path} failed: ${msg.trim()}`);
  }
}

function readme(repo) {
  try {
    const text = execFileSync("gh", ["api", `repos/${OWNER}/${repo}/readme`, "-H", "Accept: application/vnd.github.raw"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return text.replace(/<[^>]+>/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 1500);
  } catch {
    return null;
  }
}

/** True when the URL answers 2xx/3xx within 15 s; null when there is no URL. */
async function isLive(url) {
  if (!url) return null;
  try {
    const res = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(15000) });
    return res.ok;
  } catch {
    return false;
  }
}

const repoKey = (url) => (url || "").replace(/\/+$/, "").split("/").pop()?.toLowerCase();
const projects = JSON.parse(readFileSync(join(ROOT, "content", "projects.json"), "utf8"));
const lab = JSON.parse(readFileSync(join(ROOT, "content", "lab.json"), "utf8"));
const onSite = new Map();
for (const p of projects) if (p.repo) onSite.set(repoKey(p.repo), { where: "projects", id: p.slug, demo: p.demo ?? null });
for (const l of lab) if (l.repo) onSite.set(repoKey(l.repo), { where: "lab", id: l.name, demo: l.demo ?? null });

const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : { lastRun: null, repos: {} };
const ignored = new Set(IGNORE.repos.map((r) => r.toLowerCase()));

const REPO_FIELDS =
  ".[] | {name, html_url, description, language, topics, homepage, created_at, pushed_at, stargazers_count, size, archived, private, fork}";
const repos = (gh(`users/${OWNER}/repos?type=owner&per_page=100`, REPO_FIELDS, { paginate: true }) || []).filter((r) => !r.private && !r.fork);
const byKey = new Map(repos.map((r) => [r.name.toLowerCase(), r]));
const report = { owner: OWNER, generatedAt: new Date().toISOString(), lastRun: state.lastRun, items: [] };

for (const repo of repos) {
  const key = repo.name.toLowerCase();
  const seen = state.repos[key];
  const entry = onSite.get(key);

  if (!entry) {
    if (ignored.has(key) || repo.archived || repo.size === 0) continue;
    if (seen?.reportedNew) continue; // already proposed once; Kiya can ask for it by chat
    report.items.push({
      kind: "new-repo",
      repo: repo.name,
      url: repo.html_url,
      description: repo.description,
      language: repo.language,
      topics: repo.topics,
      homepage: repo.homepage || null,
      createdAt: repo.created_at,
      pushedAt: repo.pushed_at,
      stars: repo.stargazers_count,
      readme: readme(repo.name),
    });
    continue;
  }

  if (repo.homepage && repo.homepage !== entry.demo) {
    const [currentLive, homepageLive] = await Promise.all([isLive(entry.demo), isLive(repo.homepage)]);
    report.items.push({ kind: "demo-link", repo: repo.name, where: entry.where, id: entry.id, current: entry.demo, currentLive, homepage: repo.homepage, homepageLive });
  }

  if (!seen || repo.pushed_at > seen.pushedAt) {
    const since = seen?.pushedAt ?? new Date(Date.now() - 30 * 864e5).toISOString();
    const commits = (
      gh(
        `repos/${OWNER}/${repo.name}/commits?since=${since}&per_page=100`,
        '.[] | {date: .commit.author.date[0:10], author: (.author.login // .commit.author.name), subject: (.commit.message | split("\\n")[0] | .[0:160])}',
      ) || []
    );
    if (commits.length) {
      report.items.push({ kind: "activity", repo: repo.name, where: entry.where, id: entry.id, since, commitCount: commits.length, commits: commits.slice(0, 40) });
    }
  }

  const releases = (
    gh(`repos/${OWNER}/${repo.name}/releases?per_page=5`, ".[] | {tag_name, name, draft, published_at, body}") || []
  ).filter((r) => !r.draft && (!seen || r.published_at > seen.pushedAt));
  for (const r of releases) {
    report.items.push({ kind: "release", repo: repo.name, where: entry.where, id: entry.id, tag: r.tag_name, name: r.name, publishedAt: r.published_at, notes: (r.body || "").slice(0, 1200) });
  }
}

for (const [key, entry] of onSite) {
  const repo = byKey.get(key);
  if (!repo) report.items.push({ kind: "gone", where: entry.where, id: entry.id, note: "Repository is private, renamed or deleted, but the site still lists it." });
  else if (repo.archived) report.items.push({ kind: "archived", repo: repo.name, where: entry.where, id: entry.id });
}

if (updateState) {
  const next = { lastRun: report.generatedAt, repos: { ...state.repos } };
  for (const repo of repos) {
    const key = repo.name.toLowerCase();
    next.repos[key] = {
      pushedAt: repo.pushed_at,
      reportedNew: state.repos[key]?.reportedNew || report.items.some((i) => i.kind === "new-repo" && i.repo === repo.name),
    };
  }
  mkdirSync(dirname(STATE), { recursive: true });
  writeFileSync(STATE, JSON.stringify(next, null, 2) + "\n");
}

process.stdout.write(JSON.stringify(report, null, 2) + "\n");
