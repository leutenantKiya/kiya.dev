import { Color } from "three";

/**
 * What the one fixed sky behind the home page is showing. The scroll listener in FlightStage writes it,
 * the 3D scene reads it every frame; no React state, so scrolling never re-renders anything.
 */
export type Act = "hero" | "missions" | "skills" | "landing";

export const flight = {
  act: "hero" as Act,
  /** Progress through the act's section, in screens: 0 when its top meets the top of the screen. */
  u: 0,
  /** Where the flight past the projects is: 0 in front of the first, 1 in front of the second, and a little
   *  before and beyond them. Written by Missions. */
  project: 0,
  /** The same from 0 to 1, for the colour of the sky. */
  way: 0,
  /** The pointer is on the screen in front. */
  hover: false,
  /** Told on every frame where the screen in front is on the page, or null while it is on the move. */
  frame: null as null | ((index: number, box: { x: number; y: number; w: number; h: number } | null) => void),
  /** Which of its screens the project with a slider shows. */
  screen: 0,
  /** Told on every frame where the parts of the aircraft that stand for a skill are on the page. */
  pins: null as null | ((at: { x: number; y: number }[]) => void),
  /** Where the hero's words begin, in pixels from its top. On a phone the portrait has to end there. */
  words: 0,
  /** Pointer, -1 to 1 from the centre of the screen. */
  px: 0,
  py: 0,
  /** 0 = day, 1 = night. Eased towards the theme. */
  night: 0,
  reduced: false,
  fog: new Color("#bfe6ff"),
};

/** On a phone: pixels per unit of the hero scene, so that the name and the portrait (86 units tall together)
 *  fit between the navbar and the words, and the name never gets wider than the screen. */
export const tallFit = (width: number, words: number) => Math.min(width / 100, Math.max(150, words - 84) / 86);

/** One soft colour per jet in the finale. Nowhere else. */
export const PROJECT_COLOURS = ["#ffc83d", "#f3a0b8", "#8bd3b4", "#f7b08a", "#8cc6ee"] as const;

type Sky = [string, string, string];
// top, middle, horizon
const DAY: Record<Act, Sky[]> = {
  hero: [["#1b74ee", "#62b4ff", "#e3f2ff"]],
  // a little deeper than the hero's, for the white lines that stand on it
  missions: [
    ["#0d52bd", "#3a8be4", "#e3f2ff"],
    ["#0d50b8", "#3a87dd", "#dceeff"],
    ["#0f4bb0", "#3a80d6", "#f4ead8"],
  ],
  skills: [["#0c1738", "#122250", "#1d3474"]],
  landing: [["#1a4fae", "#376ebd", "#ffe0ae"]],
};
const NIGHT: Record<Act, Sky[]> = {
  hero: [["#050a1f", "#0e1c4a", "#2a3f7c"]],
  missions: [
    ["#050a1f", "#0e1c4a", "#2a3f7c"],
    ["#050a1f", "#0f1d4d", "#2d4484"],
    ["#050a1f", "#111f50", "#3a4a86"],
  ],
  skills: [["#060c24", "#0b1638", "#152657"]],
  landing: [["#060c26", "#1a2c62", "#8a6f6a"]],
};

const a = new Color(), b = new Color(), c = new Color(), d = new Color();
/** The sky for an act at a point along it, blended between day and night. Writes three CSS colours. */
export function skyAt(act: Act, u: number, night: number, out: [string, string, string]) {
  const day = DAY[act], dark = NIGHT[act];
  const t = Math.min(day.length - 1, Math.max(0, u));
  const i = Math.min(day.length - 2 < 0 ? 0 : day.length - 2, Math.floor(t));
  const j = Math.min(day.length - 1, i + 1);
  const f = t - i;
  for (let k = 0; k < 3; k++) {
    a.set(day[i][k]).lerp(b.set(day[j][k]), f);
    c.set(dark[i][k]).lerp(d.set(dark[j][k]), f);
    a.lerp(c, night);
    out[k] = `#${a.getHexString()}`;
  }
  return out;
}
