import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * The F-22, modelled in code from the aircraft's real proportions (1 unit = 1 metre, 18.9 long, 13.6 wide).
 * Nose points to +Z, up is +Y. Every part is its own mesh, so the skills section can light one part up.
 */

type P3 = [number, number, number];
export type JetPart = "hull" | "nose" | "canopy" | "wings" | "tails" | "engines" | "intakes";

// The paint is in two drawn skins (below); these only shade it, so the belly and the lips differ.
const SKIN = new THREE.Color(1, 1, 1);
const BELLY = new THREE.Color(0.8, 0.83, 0.88);
const LIP = new THREE.Color(1.42, 1.42, 1.38);
const NOZZLE = new THREE.Color("#4c525b");
const INK = new THREE.Color("#0a1230");

/** Joins rings of points into a skin of flat triangles, coloured per triangle by `paint`. */
function loft(rings: P3[][], paint: (c: THREE.Vector3, n: THREE.Vector3) => THREE.Color, caps = true) {
  const pos: number[] = [];
  const col: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const mid = new THREE.Vector3(), n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const tri = (p: P3, q: P3, r: P3) => {
    a.set(...p); b.set(...q); c.set(...r);
    e1.subVectors(b, a); e2.subVectors(c, a); n.crossVectors(e1, e2);
    if (n.lengthSq() < 1e-10) return;
    n.normalize();
    mid.copy(a).add(b).add(c).divideScalar(3);
    const colour = paint(mid, n);
    pos.push(...p, ...q, ...r);
    for (let i = 0; i < 3; i++) col.push(colour.r, colour.g, colour.b);
  };
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i], r1 = rings[i + 1];
    for (let j = 0; j < r0.length; j++) {
      const k = (j + 1) % r0.length;
      tri(r0[j], r1[j], r1[k]);
      tri(r0[j], r1[k], r0[k]);
    }
  }
  if (caps) {
    for (const ring of [rings[0], rings[rings.length - 1]]) {
      for (let j = 1; j < ring.length - 1; j++) tri(ring[0], ring[j], ring[j + 1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function merge(list: THREE.BufferGeometry[]) {
  const pos: number[] = [], col: number[] = [], nor: number[] = [];
  for (const g of list) {
    pos.push(...(g.getAttribute("position").array as Float32Array));
    col.push(...(g.getAttribute("color").array as Float32Array));
    nor.push(...(g.getAttribute("normal").array as Float32Array));
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

const mirror = (rings: P3[][]): P3[][] => rings.map((r) => r.map(([x, y, z]) => [-x, y, z] as P3));

/** One cross-section of the fuselage: a chined hexagon, softened on top and below. */
function bodyRing(z: number, cx: number, cy: number, top: number, bottom: number, flat = 0.5): P3[] {
  const half: [number, number][] = [
    [0, top],
    [cx * flat * 0.62, top - (top - cy) * 0.06],
    [cx * (flat + 0.22), cy + (top - cy) * 0.6],
    [cx, cy],
    [cx * 0.86, cy + (bottom - cy) * 0.55],
    [cx * 0.6, bottom + (cy - bottom) * 0.06],
  ];
  const right = half.map(([x, y]) => [x, y, z] as P3);
  const left = half.slice(1).reverse().map(([x, y]) => [-x, y, z] as P3);
  return [...right, [0, bottom, z] as P3, ...left];
}

/** A wing-like surface: diamond aerofoil sections at each station along the span. */
function surface(stations: { at: P3; le: number; te: number; t: number }[], up: P3 = [0, 1, 0]): P3[][] {
  return stations.map(({ at: [x, y], le, te, t }) => {
    const chord = le - te;
    const p = (f: number, s: number): P3 => [x + up[0] * t * s, y + up[1] * t * s, le - chord * f];
    return [p(0, 0), p(0.14, 0.8), p(0.42, 1), p(0.8, 0.55), p(1, 0), p(0.8, -0.55), p(0.42, -1), p(0.14, -0.8)];
  });
}

const shade = (c: THREE.Vector3) => (c.y < -0.08 ? BELLY : SKIN);

// Cross-sections from nose to tail, drawn out into a smooth body. The nose ends where the cockpit does.
const SECTIONS: P3[][] = [
  bodyRing(9.45, 0.02, -0.12, -0.1, -0.14),
  bodyRing(8.5, 0.33, -0.1, 0.12, -0.36),
  bodyRing(7.6, 0.58, -0.07, 0.32, -0.54),
  bodyRing(6.6, 0.79, -0.04, 0.46, -0.65),
  bodyRing(5.2, 0.98, 0, 0.64, -0.75),
  bodyRing(3.9, 1.12, 0.06, 0.8, -0.8),
  bodyRing(2.6, 1.45, 0.2, 0.96, -0.84),
  bodyRing(0.8, 2.2, 0.22, 1.02, -0.86, 0.42),
  bodyRing(-1.6, 2.42, 0.16, 0.98, -0.86, 0.42),
  bodyRing(-3.8, 2.4, 0.12, 0.86, -0.8, 0.44),
  bodyRing(-5.6, 2.1, 0.1, 0.66, -0.62, 0.5),
  bodyRing(-7.1, 1.66, 0.06, 0.44, -0.42, 0.6),
];
const NOSE_END = 5;
const FINE = 3;
function body(from: number, to: number) {
  const curves = SECTIONS[0].map((_, j) => new THREE.CatmullRomCurve3(SECTIONS.map((r) => new THREE.Vector3(...r[j]))));
  const out: P3[][] = [];
  for (let k = from * FINE; k <= to * FINE; k++) out.push(curves.map((c) => c.getPoint(k / ((SECTIONS.length - 1) * FINE)).toArray() as P3));
  return out;
}

function hullGeometry() {
  // tail booms, carrying the stabilators past the nozzles
  const boom: P3[][] = [
    [[1.5, 0.3, -4.6], [2.2, 0.14, -4.6], [2.2, -0.2, -4.6], [1.5, -0.4, -4.6]],
    [[1.56, 0.26, -6.8], [2.12, 0.12, -6.8], [2.12, -0.16, -6.8], [1.56, -0.3, -6.8]],
    [[1.64, 0.1, -8.35], [1.98, 0.04, -8.35], [1.98, -0.08, -8.35], [1.64, -0.1, -8.35]],
  ];
  return merge([loft(body(NOSE_END, SECTIONS.length - 1), shade), loft(boom, shade), loft(mirror(boom), shade)]);
}

const noseGeometry = () => loft(body(0, NOSE_END), shade, false);

function wingGeometry() {
  // 42 degree leading edge, forward-swept trailing edge, clipped tip
  const right = surface([
    { at: [2.1, 0.12, 0], le: 2.35, te: -5.35, t: 0.2 },
    { at: [4.4, 0.06, 0], le: 0.28, te: -4.72, t: 0.13 },
    { at: [6.05, 0.02, 0], le: -1.2, te: -4.22, t: 0.07 },
    { at: [6.78, 0, 0], le: -2.2, te: -3.35, t: 0.03 },
  ]);
  const stab = surface([
    { at: [1.95, 0, 0], le: -5.5, te: -8.75, t: 0.11 },
    { at: [3.55, 0, 0], le: -6.94, te: -9.4, t: 0.07 },
    { at: [4.42, 0, 0], le: -7.72, te: -8.55, t: 0.03 },
  ]);
  return merge([loft(right, shade), loft(mirror(right), shade), loft(stab, shade), loft(mirror(stab), shade)]);
}

const CANT = (28 * Math.PI) / 180;
function tailGeometry() {
  // Canted 28 degrees. Built along its own height, then leaned outwards.
  const sx = Math.sin(CANT), cy = Math.cos(CANT);
  const at = (h: number): P3 => [1.72 + h * sx, 0.3 + h * cy, 0];
  const side: P3 = [cy, -sx, 0];
  const right = surface(
    [
      { at: at(0), le: -2.75, te: -7.2, t: 0.12 },
      { at: at(2.2), le: -4.02, te: -6.5, t: 0.075 },
      { at: at(3.35), le: -4.72, te: -6.15, t: 0.03 },
    ],
    side,
  );
  const paint = () => SKIN;
  return merge([loft(right, paint), loft(mirror(right), paint)]);
}

function engineGeometry() {
  // Flat two-dimensional nozzles: an upper and a lower paddle that close towards the back.
  const top: P3[][] = [
    [[0.14, 0.42, -6.9], [1.58, 0.4, -6.9], [1.58, 0.28, -6.9], [0.14, 0.3, -6.9]],
    [[0.2, 0.24, -8.35], [1.44, 0.24, -8.35], [1.44, 0.17, -8.35], [0.2, 0.17, -8.35]],
    [[0.75, 0.14, -8.85], [0.89, 0.14, -8.85], [0.89, 0.11, -8.85], [0.75, 0.11, -8.85]],
  ];
  const low = top.map((r) => r.map(([x, y, z]) => [x, -y, z] as P3));
  const wall: P3[][] = [
    [[1.5, 0.36, -6.9], [1.58, 0.36, -6.9], [1.58, -0.36, -6.9], [1.5, -0.36, -6.9]],
    [[1.4, 0.2, -8.2], [1.46, 0.2, -8.2], [1.46, -0.2, -8.2], [1.4, -0.2, -8.2]],
  ];
  const inner = wall.map((r) => r.map(([x, y, z]) => [1.7 - x, y, z] as P3));
  const dark = () => NOZZLE;
  const parts = [top, low, wall, inner];
  return merge([...parts, ...parts.map(mirror)].map((r) => loft(r, dark)));
}

function intakeGeometry() {
  const duct: P3[][] = [
    [[1.16, 0.44, 4.35], [2.02, 0.34, 3.6], [1.84, -0.62, 2.95], [1.04, -0.76, 3.6]],
    [[1.1, 0.5, 2.2], [2.3, 0.26, 1.7], [2.06, -0.72, 1.4], [1.0, -0.84, 1.7]],
    [[1.0, 0.4, -1.4], [2.44, 0.14, -1.4], [2.2, -0.76, -1.4], [0.9, -0.88, -1.4]],
    [[0.6, 0.3, -5.4], [2.12, 0.1, -5.4], [1.9, -0.56, -5.4], [0.5, -0.66, -5.4]],
  ];
  const paint = (c: THREE.Vector3) => (c.z > 3.05 ? LIP : c.y < -0.2 ? BELLY : SKIN);
  return merge([loft(duct, paint, false), loft(mirror(duct), paint, false)]);
}

function quad(points: P3[]) {
  const g = new THREE.BufferGeometry();
  const [a, b, c, d] = points;
  g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.computeVertexNormals();
  return g;
}

/* ---------- paint ---------- */

const PAINT = { base: "#9aa0a5", dark: "#777e87", edge: "#d2d6d4", tail: "#49505a", line: "rgba(52, 58, 68, 0.55)" };
const SPAN = 7, LENGTH = 9.6; // metres the top skin covers, each way from the middle

/** Soft-edged patches: drawn tiny and scaled up twice, which blurs them in every browser. */
function patches(g: CanvasRenderingContext2D, w: number, h: number, list: [number, number, number][], colour: string) {
  const small = document.createElement("canvas");
  small.width = Math.round(w / 14); small.height = Math.round(h / 14);
  const s = small.getContext("2d")!;
  s.scale(small.width / w, small.height / h);
  s.fillStyle = colour;
  for (const [x, y, r] of list) { s.beginPath(); s.arc(x, y, r, 0, Math.PI * 2); s.fill(); }
  const mid = document.createElement("canvas");
  mid.width = Math.round(w / 4); mid.height = Math.round(h / 4);
  const m = mid.getContext("2d")!;
  m.imageSmoothingQuality = "high";
  m.drawImage(small, 0, 0, mid.width, mid.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(mid, 0, 0, w, h);
}

const finish = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** Seen from above: two greys in cloudy patches, with a pale border along every edge that faces the air. */
function topSkin() {
  const k = 72; // pixels per metre
  const c = document.createElement("canvas");
  c.width = SPAN * 2 * k; c.height = LENGTH * 2 * k;
  const g = c.getContext("2d")!;
  const X = (x: number) => (x + SPAN) * k, Z = (z: number) => (LENGTH - z) * k;
  g.fillStyle = PAINT.base;
  g.fillRect(0, 0, c.width, c.height);
  const spots: [number, number, number][] = [
    // a few large patches, each a run of overlapping discs: the wings, the spine, the nose, the stabilators
    [3.5, -1, 0.8], [4.3, -1.7, 1], [5.2, -2.6, 1], [4.3, -2.8, 0.95], [3.3, -2.1, 0.75], [5.9, -3, 0.6],
    [-3, -0.4, 0.7], [-3.8, -1.2, 0.95], [-4.7, -2, 1], [-5.6, -2.8, 0.85], [-4.4, -3, 0.8], [-3.3, -3.9, 0.7], [-2.5, -3.6, 0.75],
    [0.9, 3, 0.6], [1.3, 2.3, 0.75], [0.8, 1.6, 0.8], [0, 1.1, 0.6], [1.7, 1.2, 0.6],
    [-1.2, -0.6, 0.75], [-0.5, -1.2, 0.85], [0.4, -1.7, 0.8], [1.2, -2.3, 0.75],
    [-1.4, -4.7, 0.75], [-0.6, -5.2, 0.8], [0.3, -5.8, 0.7], [1.3, -5.4, 0.6],
    [0.4, 6.3, 0.5], [0.7, 5.7, 0.5], [0.6, 5, 0.45], [-0.8, 4.4, 0.45],
    [2.8, -7.3, 0.6], [3.4, -8, 0.6], [-2.7, -7.8, 0.6], [-3.4, -8.5, 0.5], [-3.3, -7.6, 0.5],
  ];
  patches(g, c.width, c.height, spots.map(([x, z, r]) => [X(x), Z(z), r * k]), PAINT.dark);

  const path = (points: [number, number][], side = 1) => {
    g.beginPath();
    points.forEach(([x, z], i) => (i ? g.lineTo(X(x * side), Z(z)) : g.moveTo(X(x * side), Z(z))));
  };
  // the radome
  g.fillStyle = PAINT.edge;
  path([[-1.2, 9.6], [1.2, 9.6], [1.2, 7.5], [0.36, 7.95], [0, 7.7], [-0.36, 7.95], [-1.2, 7.5]]);
  g.fill();

  g.lineJoin = "miter";
  for (const side of [1, -1]) {
    g.strokeStyle = PAINT.line;
    g.lineWidth = 2;
    // flaps, ailerons, access panels
    for (const l of [[[2.4, -3.9], [4.5, -3.5], [6.2, -2.95]], [[4.5, -3.5], [4.5, -4.8]], [[2.6, 1.2], [3, -3.8]], [[0.95, 3.4], [1.2, -0.4], [1.2, -5]], [[2.1, 0.9], [2.1, -5]], [[3.1, -6.8], [3.1, -9]]] as [number, number][][]) { path(l, side); g.stroke(); }
    g.strokeStyle = PAINT.edge;
    g.lineWidth = 0.62 * k; // half of it falls outside the part
    path([[1.9, 2.53], [6.05, -1.2], [6.78, -2.2], [6.78, -3.35]], side); g.stroke();
    path([[2.1, -5.55], [3.9, -7.15], [4.42, -7.72], [4.42, -8.55]], side); g.stroke();
    g.lineWidth = 0.34 * k;
    path([[6.78, -3.35], [6.05, -4.22], [4.4, -4.72], [2.1, -5.35]], side); g.stroke();
    path([[4.42, -8.55], [3.55, -9.4], [1.95, -8.75]], side); g.stroke();
    // the small pale panels and the dark sensor tiles
    g.fillStyle = PAINT.edge;
    g.fillRect(X(side * 2.75) - 14, Z(0.95), 28, 24);
    g.fillRect(X(side * 1.5) - 9, Z(-2.2), 18, 130);
    g.fillStyle = "#5f7180";
    path([[0.62, 3.5], [0.98, 3.7], [1.2, 3.3], [1.1, 2.9], [0.74, 2.95]], side); g.fill();
  }
  // air refuelling door on the spine
  g.strokeStyle = PAINT.edge;
  g.lineWidth = 5;
  path([[-0.46, 0.6], [-0.28, 1.5]]); g.stroke();
  path([[0.46, 0.6], [0.28, 1.5]]); g.stroke();
  g.fillStyle = PAINT.edge;
  for (const z of [0.7, 1, 1.3]) g.fillRect(X(-0.2), Z(z) - 5, 0.4 * k, 10);
  return finish(c);
}

const FIN = { back: -7.4, front: -2.5, low: -0.1, high: 3.5 };
/** The fins are the darkest part of the aircraft, inside the same pale border. */
function finSkin() {
  const k = 104;
  const c = document.createElement("canvas");
  c.width = (FIN.front - FIN.back) * k; c.height = (FIN.high - FIN.low) * k;
  const g = c.getContext("2d")!;
  const X = (z: number) => (z - FIN.back) * k, Y = (h: number) => (FIN.high - h) * k;
  g.fillStyle = PAINT.tail;
  g.fillRect(0, 0, c.width, c.height);
  patches(g, c.width, c.height, [[X(-6.4), Y(0.4), 70], [X(-3.4), Y(0.3), 60], [X(-5.6), Y(2.4), 50]], PAINT.dark);
  g.strokeStyle = PAINT.edge;
  g.lineWidth = 0.44 * k;
  g.beginPath();
  g.moveTo(X(-2.7), Y(-0.1)); g.lineTo(X(-4.72), Y(3.35)); g.lineTo(X(-6.15), Y(3.35)); g.lineTo(X(-6.5), Y(2.2)); g.lineTo(X(-7.24), Y(-0.1));
  g.stroke();
  return finish(c);
}

// One copy for every jet on the page, kept for as long as the page is open.
let skins: { top: THREE.Texture; fin: THREE.Texture } | null = null;
const getSkins = () => (skins ??= { top: topSkin(), fin: finSkin() });

/** Lays a part's triangles onto its skin: fins from the side, everything else from above. */
function project(g: THREE.BufferGeometry, fin: boolean) {
  const p = g.getAttribute("position");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    if (fin) {
      uv[i * 2] = (p.getZ(i) - FIN.back) / (FIN.front - FIN.back);
      uv[i * 2 + 1] = ((p.getY(i) - 0.3) / Math.cos(CANT) - FIN.low) / (FIN.high - FIN.low);
    } else {
      uv[i * 2] = (p.getX(i) + SPAN) / (SPAN * 2);
      uv[i * 2 + 1] = (p.getZ(i) + LENGTH) / (LENGTH * 2);
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/** "KY" and the year Kiya started university, on both tail fins. */
function tailDecal() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#cdd3d8";
  g.textAlign = "center";
  g.font = "900 150px Archivo, 'Arial Black', sans-serif";
  g.fillText("KY", 128, 140);
  g.font = "800 64px Archivo, 'Arial Black', sans-serif";
  g.fillText("2024", 128, 210);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export type Jet = {
  group: THREE.Group;
  /** Painted parts, each with its own material, so one can be lit without the others. */
  parts: Record<JetPart, THREE.MeshStandardMaterial[]>;
  lines: THREE.LineBasicMaterial;
  burners: THREE.MeshBasicMaterial;
  /** Afterburner cones, scaled by thrust. */
  flames: THREE.Group;
  /** Tail lettering. */
  decals: THREE.Group;
  dispose: () => void;
};

export function buildJet({ detail = true }: { detail?: boolean } = {}): Jet {
  const group = new THREE.Group();
  const trash: { dispose: () => void }[] = [];
  const parts = { hull: [], nose: [], canopy: [], wings: [], tails: [], engines: [], intakes: [] } as Jet["parts"];
  const lines = new THREE.LineBasicMaterial({ color: "#2c3442", transparent: true, opacity: 0.4 });
  trash.push(lines);

  const add = (part: JetPart, rough: THREE.BufferGeometry, opts: THREE.MeshStandardMaterialParameters = {}) => {
    // round where it curves, sharp where the aircraft has an edge
    const g = part === "canopy" ? rough : toCreasedNormals(rough, 0.5);
    if (g !== rough) rough.dispose();
    const painted = part !== "canopy" && part !== "engines";
    if (painted) project(g, part === "tails");
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true, map: painted ? (part === "tails" ? getSkins().fin : getSkins().top) : null, roughness: 0.56, metalness: 0.12, side: THREE.DoubleSide, transparent: false, ...opts,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.name = part;
    mesh.castShadow = true;
    group.add(mesh);
    parts[part].push(m);
    trash.push(g, m);
    if (detail && part !== "canopy") {
      const e = new THREE.EdgesGeometry(g, 30);
      group.add(new THREE.LineSegments(e, lines));
      trash.push(e);
    }
    return mesh;
  };

  add("hull", hullGeometry());
  add("nose", noseGeometry());
  add("wings", wingGeometry());
  add("tails", tailGeometry());
  add("engines", engineGeometry(), { metalness: 0.6, roughness: 0.4 });
  add("intakes", intakeGeometry());

  // The gold-tinted canopy, the Raptor's one piece of jewellery
  const dome = new THREE.SphereGeometry(1, 36, 20);
  dome.scale(0.56, 0.72, 1.95);
  dome.translate(0, 0.42, 5.25);
  add("canopy", dome, { vertexColors: false, color: "#e8a62e", roughness: 0.1, metalness: 0.85 });

  // Dark mouths of the intakes and nozzles
  const black = new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide });
  const burners = new THREE.MeshBasicMaterial({ color: "#ff8a2a", side: THREE.DoubleSide });
  trash.push(black, burners);
  for (const s of [1, -1]) {
    const mouth = quad([[1.22 * s, 0.36, 4.1], [1.95 * s, 0.28, 3.45], [1.79 * s, -0.56, 2.88], [1.1 * s, -0.68, 3.42]]);
    const jetpipe = quad([[0.2 * s, 0.28, -7.5], [1.5 * s, 0.28, -7.5], [1.5 * s, -0.28, -7.5], [0.2 * s, -0.28, -7.5]]);
    group.add(new THREE.Mesh(mouth, black), new THREE.Mesh(jetpipe, burners));
    trash.push(mouth, jetpipe);
  }

  const flames = new THREE.Group();
  const cone = new THREE.ConeGeometry(0.5, 1, 14, 1, true);
  cone.rotateX(-Math.PI / 2);
  cone.translate(0, 0, -0.5);
  const hot = new THREE.MeshBasicMaterial({ color: "#fff2b0", transparent: true, opacity: 0.95, depthWrite: false });
  const warm = new THREE.MeshBasicMaterial({ color: "#ff7a1a", transparent: true, opacity: 0.55, depthWrite: false });
  trash.push(cone, hot, warm);
  for (const s of [1, -1]) {
    const outer = new THREE.Mesh(cone, warm);
    outer.scale.set(1.15, 0.42, 4.2);
    outer.position.set(0.82 * s, 0, -7.7);
    const inner = new THREE.Mesh(cone, hot);
    inner.scale.set(0.8, 0.28, 2.4);
    inner.position.set(0.82 * s, 0, -7.7);
    flames.add(outer, inner);
  }
  group.add(flames);

  const decals = new THREE.Group();
  group.add(decals);
  if (detail) {
    const map = tailDecal();
    const ink = new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    const plane = new THREE.PlaneGeometry(1.7, 1.7);
    trash.push(map, ink, plane);
    for (const s of [1, -1]) {
      for (const face of [1, -1]) {
        const d = new THREE.Mesh(plane, ink);
        const h = 1.3;
        const out = 0.125 * face;
        d.position.set(s * (1.72 + h * Math.sin(CANT) + Math.cos(CANT) * out), 0.3 + h * Math.cos(CANT) - Math.sin(CANT) * out, -5.15);
        // Face sideways, then lean with the fin. The text must read left to right from each side.
        const basis = new THREE.Matrix4();
        const normal = new THREE.Vector3(s * Math.cos(CANT) * face, -Math.sin(CANT) * face, 0);
        const up = new THREE.Vector3(s * Math.sin(CANT), Math.cos(CANT), 0);
        const right = new THREE.Vector3().crossVectors(up, normal);
        basis.makeBasis(right, up, normal);
        d.quaternion.setFromRotationMatrix(basis);
        decals.add(d);
      }
    }
  }

  return { group, parts, lines, burners, flames, decals, dispose: () => trash.forEach((t) => t.dispose()) };
}
