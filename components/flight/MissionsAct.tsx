"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { featured as projects } from "@/lib/projects";
import { Drone, DRONE_SPAN } from "./Drone";
import { buildJet } from "./jet";
import { Clouds, SmokeMesh, cloud, layTrail, seeded, useJitter, type Blob } from "./parts";
import { flight } from "./store";

const GAP = 78; // how far apart the projects hang along the route
const HOLD = 31; // the camera reads a screen from here
const FOV = 40;
const TRAIL = 110;
const N = projects.length;

/** Two pictures each, or all the screens of a project whose slider goes through them. */
const shots = projects.map((p) => p.screens?.map((s) => s.src) ?? (p.previews?.length ? p.previews : Array.isArray(p.preview) ? p.preview : p.preview ? [p.preview] : []).slice(0, 2));
/** The first project hangs on the right, the next on the left, and so on. Missions.tsx puts the words opposite. */
const sideOf = (i: number) => (i % 2 === 0 ? 1 : -1);

/** Projects to distance flown: slows down in front of each screen, speeds up between them. */
function along(at: number) {
  const k = Math.floor(at + 0.5);
  const f = at - k;
  return (k + Math.sign(f) * 0.5 * Math.pow(Math.abs(f) * 2, 2.1)) * GAP;
}

/** A panel with two cut corners, like the page's own buttons. The picture is stretched to its box. */
function panelShape(w: number, h: number, cut: number) {
  const x = w / 2, y = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-x, y); s.lineTo(x - cut, y); s.lineTo(x, y - cut); s.lineTo(x, -y); s.lineTo(-x + cut, -y); s.lineTo(-x, -y + cut); s.closePath();
  return s;
}
function screenGeometry(w: number, h: number) {
  const g = new THREE.ShapeGeometry(panelShape(w, h, 1.1));
  const p = g.getAttribute("position"), uv = g.getAttribute("uv");
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}

const corner = new THREE.Vector3();

/** Tells the page where the screen in front is, so that a link can lie exactly over it. */
function report(index: number, g: THREE.Object3D, w: number, h: number, camera: THREE.Camera, size: { width: number; height: number }) {
  if (Math.round(flight.project) !== index || !flight.frame) return;
  if (Math.abs(flight.project - index) > 0.3) return flight.frame(index, null);
  g.updateWorldMatrix(true, false);
  let l = Infinity, r = -Infinity, top = Infinity, b = -Infinity;
  for (const [x, y] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
    corner.set((x * w) / 2, (y * h) / 2, 0).applyMatrix4(g.matrixWorld).project(camera);
    const px = (corner.x * 0.5 + 0.5) * size.width, py = (0.5 - corner.y * 0.5) * size.height;
    l = Math.min(l, px); r = Math.max(r, px); top = Math.min(top, py); b = Math.max(b, py);
  }
  flight.frame(index, { x: l, y: top, w: r - l, h: b - top });
}

/** Where the jet is, for the small drones to keep clear of. */
const jetAt = new THREE.Vector3(0, -1e4, 0);
/** Half the jet's length at full size. */
const JET = 9.5;
const DRONES = 3;
/** Their ring around the screens, in the screens' own units: a slant from the top left to the bottom right,
 *  in front of the pictures one way and behind them the other. Wide enough to miss both pictures' edges. */
const RING = { middle: new THREE.Vector3(0, -0.8, 0), slant: new THREE.Vector3(6.5, -9, 0), depth: 11.5 };
const onRing = (a: number, v: THREE.Vector3) => v.copy(RING.slant).multiplyScalar(Math.cos(a)).add(RING.middle).setZ(Math.sin(a) * RING.depth);

/** Small drones circling the project's screens. */
function Escort({ url, scale, tall }: { url: string; scale: number; tall: boolean }) {
  // half a drone's width, and the air it keeps to the jet: both less on a phone, where there is less room
  const wide = tall ? 1.1 : 1.35, air = tall ? 0.4 : 0.7;
  const root = useRef<THREE.Group>(null);
  const each = useRef<(THREE.Group | null)[]>([]);
  const v = useMemo(() => ({ at: new THREE.Vector3(), next: new THREE.Vector3(), off: new THREE.Vector3() }), []);
  useFrame(({ clock, camera }) => {
    if (flight.act !== "missions") return;
    const g = root.current!;
    g.updateWorldMatrix(true, false);
    const t = flight.reduced ? 0 : clock.elapsedTime;
    each.current.forEach((drone, k) => {
      if (!drone) return;
      const a = t * 0.42 + (k / DRONES) * Math.PI * 2 + 0.5;
      onRing(a, v.at); onRing(a + 0.05, v.next).sub(v.at);
      // nose along the ring, leaning into it, tipped a little so that the props show
      drone.rotation.set(0.42 + Math.sin(t * 1.7 + k) * 0.05, Math.atan2(-v.next.z, v.next.x), -0.16);
      g.localToWorld(v.at);
      v.at.y += Math.sin(t * 1.3 + k * 2) * 0.15;
      // Give way to the jet as the visitor sees it: where it covers the sky at this drone's distance from the
      // camera, the drone moves aside. Apart in the picture means apart in space as well.
      const far = camera.position.z - jetAt.z;
      if (far > 1) {
        const by = (camera.position.z - v.at.z) / far;
        v.off.set(v.at.x - camera.position.x - (jetAt.x - camera.position.x) * by, v.at.y - camera.position.y - (jetAt.y - camera.position.y) * by, 0);
        const gap = Math.max(v.off.length(), 0.001);
        const clear = JET * (tall ? 0.2 : 0.28) * by + wide * scale + air;
        if (gap < clear) v.at.addScaledVector(v.off, (clear - gap) / gap);
      }
      drone.position.copy(g.worldToLocal(v.at));
    });
  });
  return (
    <group ref={root}>
      {Array.from({ length: DRONES }, (_, k) => (
        <group key={k} ref={(n) => { each.current[k] = n; }} rotation-order="YXZ" scale={(wide * 2) / DRONE_SPAN}>
          <Drone url={url} speed={() => (flight.reduced || flight.act !== "missions" ? 0 : 22)} />
        </group>
      ))}
    </group>
  );
}

function Screens({ index, tall, half }: { index: number; tall: boolean; half: number }) {
  const own = shots[index];
  const side = sideOf(index);
  const maps = useTexture(own);
  const root = useRef<THREE.Group>(null);
  const near = useRef(0);
  const faces = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const { screens, model } = projects[index];
  const scale = tall ? half * 0.096 : Math.min(1.05, half / 19.4);
  const built = useMemo(
    () =>
      own.slice(0, 2).map((_, i) => {
        const img = maps[i].image as { width: number; height: number };
        const w = i === 0 ? 18.5 : 8;
        const h = w / (img.width / img.height);
        return {
          w, h,
          face: screenGeometry(w, h),
          back: new THREE.ExtrudeGeometry(panelShape(w + 0.6, h + 0.6, 1.25), { depth: 0.6, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 1 }),
        };
      }),
    [own, maps],
  );
  useEffect(() => {
    for (const t of maps) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
    }
    return () => built.forEach((b) => { b.face.dispose(); b.back.dispose(); });
  }, [maps, built]);

  useFrame(({ clock, camera, size }, delta) => {
    if (flight.act !== "missions") return;
    const t = flight.reduced ? 0 : clock.elapsedTime;
    const g = root.current!;
    const front = Math.round(flight.project) === index;
    near.current = THREE.MathUtils.damp(near.current, front && flight.hover ? 1 : 0, 7, Math.min(delta, 0.05));
    g.position.y = (tall ? 3.7 : 1.1) + Math.sin(t * 0.7 + index) * 0.2;
    // the slider picks the large picture, and the small one shows what comes next
    if (screens) faces.current.forEach((m, i) => { if (m) m.map = maps[(flight.screen + i) % maps.length]; });
    g.position.z = -index * GAP + near.current * 1.4;
    g.rotation.y = (tall ? 0 : -side * (0.2 - near.current * 0.08)) + flight.px * 0.05;
    g.rotation.x = flight.py * 0.03;

    report(index, g, built[0].w, built[0].h, camera, size);
  });

  return (
    <group ref={root} position={[tall ? 0 : side * half * 0.475, 0, -index * GAP]} scale={scale}>
      {built.map((b, i) => (
        // the second picture hangs off the outer corner, nearer than the first
        <group key={own[i]} position={i === 0 ? [0, 0, 0] : [side * 6.6, -4.4, 3.6]}>
          <mesh geometry={b.back} position-z={-0.74}>
            <meshLambertMaterial color="#f4f8fd" emissive="#a9bddb" emissiveIntensity={0.25} />
          </mesh>
          <mesh geometry={b.face} position-z={0.02}>
            <meshBasicMaterial ref={(m) => { faces.current[i] = m; }} map={maps[i]} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {model && <Escort url={model} scale={scale} tall={tall} />}
    </group>
  );
}

/**
 * The projects as a flight: the camera follows the jet forward through the clouds, and each project's screen
 * comes up out of the haze, on the right and the left in turn. It slows down in front of a screen, then
 * swings past it to the next. Components/work/Missions writes how far along it is (flight.project).
 */
export function MissionsAct() {
  const root = useRef<THREE.Group>(null);
  const smoke = useRef<THREE.InstancedMesh>(null);
  const last = useRef({ d: 0, swing: 0, speed: 0, lean: 0 });
  const { size } = useThree();
  const aspect = size.width / size.height;
  const tall = aspect < 0.95;
  // half of what the camera sees across, at a screen's distance
  const half = HOLD * Math.tan((FOV * Math.PI) / 360) * aspect;
  const jet = useMemo(() => buildJet(), []);
  useEffect(() => () => jet.dispose(), [jet]);
  const jitter = useJitter(TRAIL, 31);

  const blobs = useMemo(() => {
    const rand = seeded(5);
    const out: Blob[] = [];
    for (let z = 190; z > -(N + 4) * GAP; z -= 16) {
      const s = rand() > 0.5 ? 1 : -1;
      const far = 26 + rand() * 34;
      // past the last project the sky stays clear above the horizon: the room's words stand on it
      const high = z > -N * GAP ? -14 + rand() * 30 : -22 + rand() * 6;
      out.push(...cloud(rand, s * far, high, z, 6 + rand() * 7));
      // a floor of cloud to skim over
      out.push(...cloud(rand, (rand() - 0.5) * 90, -24 - rand() * 5, z - 6, 15));
      out.push(...cloud(rand, (rand() - 0.5) * 130, -27, z - 12, 18));
    }
    return out;
  }, []);

  // Where the aircraft is for a given distance: weaving from one side of the route to the other, down over
  // the cloud tops in front of a screen and up through the middle on the way across.
  const route = useMemo(() => {
    return (d: number, v: THREE.Vector3) => {
      const s = d / GAP;
      // it comes to the first project in level flight, so its own smoke stays below it
      const wave = Math.cos(Math.max(0, s) * Math.PI);
      const between = 1 - Math.abs(wave);
      return v.set(tall ? wave * 1.4 : wave * 3.6, (tall ? -1.4 : -5.6) + between * (tall ? 5 : 7) + Math.sin(s * 5.1) * 0.3, -d);
    };
  }, [tall]);

  const a = useMemo(() => new THREE.Vector3(), []), b = useMemo(() => new THREE.Vector3(), []), f = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera, clock }, delta) => {
    const on = flight.act === "missions";
    root.current!.visible = on;
    if (!on) return;
    const dt = Math.min(delta, 0.05);
    const at = flight.project;
    const d = along(at);
    const t = flight.reduced ? 0 : clock.elapsedTime;

    // swing wide of the screen being left behind, instead of flying through it
    const leg = THREE.MathUtils.clamp(d / GAP, 0, N - 0.5);
    const from = Math.floor(leg);
    const arc = Math.pow(Math.sin((leg - from) * Math.PI), 1.4);
    const swing = tall ? 0 : -sideOf(from) * arc * 9;
    const lift = tall ? arc * -7 : 0;

    const l = last.current;
    const jump = Math.abs(d - l.d) > GAP; // a link that lands further down the route is not speed
    l.speed = THREE.MathUtils.damp(l.speed, jump || flight.reduced ? 0 : THREE.MathUtils.clamp(Math.abs(d - l.d) / Math.max(delta, 0.008) / 130, 0, 1), 4, dt);
    l.lean = THREE.MathUtils.damp(l.lean, jump || flight.reduced ? 0 : THREE.MathUtils.clamp((swing - l.swing) / Math.max(delta, 0.008) / 40, -1, 1), 4, dt);
    l.d = d; l.swing = swing;

    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = FOV + l.speed * 7; // the view opens a little with speed
    cam.clearViewOffset();
    cam.position.set(swing + flight.px * 2, 1 + lift - flight.py * 1.2, HOLD - d);
    cam.lookAt(swing * 0.55 + flight.px * 0.6, 0.6 + lift * 0.6, HOLD - d - 60);
    cam.rotateZ(-l.lean * 0.07);
    cam.updateProjectionMatrix();

    // just in front of the screen being shown (beyond it on a phone, where the screen fills the view); after
    // the last one it opens up and leaves
    const ahead = (tall ? d + 15 : d - 5) + Math.pow(Math.max(0, at - (N - 1) - 0.25), 1.5) * 170;
    route(ahead, a); route(ahead + 3, b); route(ahead + 9, f);
    const g = jet.group;
    g.position.copy(a);
    g.position.y += Math.sin(t * 1.3) * 0.22;
    jetAt.copy(g.position);
    f.sub(b); b.sub(a); // direction now, and where the turn is going
    g.rotation.set(0, 0, 0);
    g.lookAt(a.x + b.x * 1.6, g.position.y + b.y, a.z + b.z);
    g.rotateZ(THREE.MathUtils.clamp((f.x / 6 - b.x / 3) * 9 - b.x * 0.42, -1.1, 1.1) + Math.sin(t * 0.9) * 0.05);
    g.scale.setScalar(tall ? 0.2 : 0.28);
    jet.flames.scale.z = 0.85 + l.speed * 0.6 + Math.sin(t * 34) * 0.1;

    layTrail(smoke.current!, 0, TRAIL, (k, v) => {
      route(ahead - 2.2 - k * 0.3, v);
      const j = jitter[k];
      const age = k / TRAIL;
      const spread = 0.08 + age * 0.8;
      v.x += j.x * spread; v.y += j.y * spread - age * 1.2; v.z += j.z * spread;
      const near = v.z - (HOLD - d); // thin out before it reaches the lens
      return (tall ? 0.6 : 1) * (0.2 + age * 0.6) * j.r * (1 - (tall ? THREE.MathUtils.smoothstep(near, -HOLD - 5, -HOLD - 1.5) : THREE.MathUtils.smoothstep(near, -17, -8)));
    });
    smoke.current!.instanceMatrix.needsUpdate = true;
    jet.group.visible = smoke.current!.visible = at < N + 0.2;
  });

  return (
    <group ref={root}>
      <Clouds blobs={blobs} />
      {projects.map((p, i) => (shots[i].length ? <Screens key={p.slug} index={i} tall={tall} half={half} /> : null))}
      <primitive object={jet.group} />
      <SmokeMesh meshRef={smoke} count={TRAIL} />
    </group>
  );
}

useTexture.preload(shots.flat());
