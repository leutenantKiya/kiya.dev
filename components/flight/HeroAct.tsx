"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildJet } from "./jet";
import { Clouds, SmokeMesh, cloud, fly, layTrail, seeded, useJitter, type Blob } from "./parts";
import { flight, tallFit } from "./store";

type Pt = [number, number];
// The name in block letters with cut corners, 32 units tall.
const LETTERS: Record<string, { w: number; outline: Pt[]; hole?: Pt[] }> = {
  K: { w: 26, outline: [[0, 0], [9.5, 0], [9.5, 8.6], [11.6, 11.4], [15.8, 0], [26, 0], [18, 17.6], [25.4, 32], [15.4, 32], [9.5, 20.4], [9.5, 32], [0, 32]] },
  I: { w: 9.8, outline: [[0, 0], [9.8, 0], [9.8, 32], [0, 32]] },
  Y: { w: 25, outline: [[7.7, 0], [17.3, 0], [17.3, 11.6], [25, 32], [15.4, 32], [12.5, 22], [9.6, 32], [0, 32], [7.7, 11.6]] },
  A: { w: 26, outline: [[0, 0], [9.6, 0], [10.6, 5], [15.4, 5], [16.4, 0], [26, 0], [17.9, 32], [8.1, 32]], hole: [[11.7, 11.4], [14.3, 11.4], [13, 19.2]] },
};

function letterGeometry(ch: string) {
  const { outline, hole } = LETTERS[ch];
  const v = (p: Pt[]) => p.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(v(outline));
  if (hole) shape.holes.push(new THREE.Path(v(hole)));
  return new THREE.ExtrudeGeometry(shape, { depth: 7.5, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.6, bevelSegments: 1 });
}

const LOOP_S = 19;
const PUFFS = 170;

// One lap through the name: across the front of K and I, behind the portrait, behind the Y, around the
// A and back over the top. It never crosses the face.
const WIDE: [number, number, number][] = [
  [-74, 16, 2], [-54, 2, 21], [-30, 3, 19], [-13, 8, -4], [8, 12, -16], [30, 14, -18], [56, 8, -16],
  [73, 10, 4], [56, 24, 21], [28, 31, 16], [-4, 31, 4], [-36, 31, -12], [-62, 28, -13],
];
const TALL: [number, number, number][] = [
  [-40, 40, 4], [-30, 22, 20], [-8, 26, 18], [14, 22, 18], [38, 34, 6], [34, 54, -10], [8, 60, -14], [-22, 58, -10],
];

export function HeroAct() {
  const root = useRef<THREE.Group>(null);
  const halves = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const smoke = useRef<THREE.InstancedMesh>(null);
  const man = useRef<THREE.MeshBasicMaterial>(null);
  const drift = useRef<THREE.Group>(null);
  const clock = useRef(0);
  const { size } = useThree();
  const aspect = size.width / size.height;
  const tall = aspect < 0.95;

  const portrait = useTexture("/me.webp");
  useEffect(() => {
    portrait.colorSpace = THREE.SRGBColorSpace;
    portrait.anisotropy = 8;
    portrait.needsUpdate = true;
  }, [portrait]);

  const geos = useMemo(() => ({ K: letterGeometry("K"), I: letterGeometry("I"), Y: letterGeometry("Y"), A: letterGeometry("A") }), []);
  // white faces, blue-grey sides: the same two greys as the aircraft
  const paint = useMemo(
    () => [
      new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#dfeaf8", emissiveIntensity: 0.35 }),
      new THREE.MeshLambertMaterial({ color: "#6f93c8", emissive: "#3d62a0", emissiveIntensity: 0.3 }),
    ],
    [],
  );
  const jet = useMemo(() => buildJet(), []);
  useEffect(() => () => { Object.values(geos).forEach((g) => g.dispose()); paint.forEach((m) => m.dispose()); jet.dispose(); }, [geos, paint, jet]);

  const curve = useMemo(
    () => new THREE.CatmullRomCurve3((tall ? TALL : WIDE).map((p) => new THREE.Vector3(...p)), true, "catmullrom", 0.5),
    [tall],
  );
  const jitter = useJitter(PUFFS);

  const { back, front } = useMemo(() => {
    const rand = seeded(tall ? 21 : 11);
    const back: Blob[] = [], front: Blob[] = [];
    const half = tall ? 46 : 120;
    // a sea of cloud that the letters stand in
    for (let x = -half * 1.5; x <= half * 1.5; x += 22) back.push(...cloud(rand, x + rand() * 8, -20 - rand() * 4, -34 - rand() * 26, 17));
    for (let x = -half * 2; x <= half * 2; x += 34) back.push(...cloud(rand, x, -26, -110, 30));
    // loose clouds up in the sky
    const high: [number, number, number, number][] = tall
      ? [[-34, 62, -60, 9], [36, 74, -80, 11], [30, -2, -50, 8]]
      : [[-96, 34, -70, 12], [92, 40, -90, 14], [-30, 50, -120, 10], [40, 56, -130, 9]];
    for (const [x, y, z, s] of high) back.push(...cloud(rand, x, y, z, s));
    for (let x = -half; x <= half; x += 18) {
      // a dip in the middle, so the portrait keeps its shoulders
      const dip = Math.abs(x) < 16 ? 10 : 0;
      front.push(...cloud(rand, x + rand() * 5, (tall ? -30 : -19) - dip - rand() * 3, 13 + rand() * 8, 11));
    }
    for (let x = -half; x <= half; x += 22) front.push(...cloud(rand, x, (tall ? -46 : -34), 24, 16));
    // a phone sees further down, so the cloud goes on under the words
    if (tall) for (const y of [-64, -84, -104]) for (let x = -half; x <= half; x += 22) front.push(...cloud(rand, x, y, 20, 18));
    return { back, front };
  }, [tall]);

  const faceDay = useMemo(() => new THREE.Color("#ffffff"), []);
  const faceNight = useMemo(() => new THREE.Color("#c3d2f0"), []);
  const manDay = useMemo(() => new THREE.Color("#ffffff"), []);
  const manNight = useMemo(() => new THREE.Color("#b9c2f2"), []);
  useFrame(({ camera }, delta) => {
    const on = flight.act === "hero";
    root.current!.visible = on;
    if (!on) return;
    if (!flight.reduced) clock.current += Math.min(delta, 0.05);
    const time = clock.current;
    const out = Math.max(0, flight.u);

    // camera: the name fills the width of the screen, and leaning on the pointer shows its depth
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = 32;
    // on a phone the portrait's lower edge (35 units down) is set on the first line of the words
    const px = tallFit(size.width, flight.words || size.height * 0.64);
    const visible = tall ? size.height / px : 122 / 0.87 / Math.min(aspect, 1.72);
    const dist = visible / 2 / Math.tan((16 * Math.PI) / 180);
    const cy = tall ? -35 + ((flight.words || size.height * 0.64) - size.height / 2) / px : 3;
    cam.clearViewOffset();
    cam.position.set(2 + flight.px * 9, cy + 1 - flight.py * 5 + out * 26, dist - out * 22);
    cam.lookAt(2 + flight.px * 1.5, cy + out * 10, 0);
    cam.updateProjectionMatrix();

    halves[0].current!.position.x = -out * 34;
    halves[1].current!.position.x = out * 34;

    const lap = (t: number, v: THREE.Vector3) => curve.getPointAt((((t / LOOP_S) % 1) + 1) % 1, v);
    const t = time + 4.1;
    fly(jet.group, lap, t, 0.12, 0.055);
    const pulse = 0.85 + Math.sin(time * 31) * 0.12;
    jet.flames.scale.set(1, 1, pulse);

    layTrail(smoke.current!, 0, PUFFS, (k, v) => {
      const age = 0.5 + k * 0.066;
      lap(t - age, v);
      const j = jitter[k];
      const spread = 0.12 + age * 0.13;
      v.x += j.x * spread * 2.2; v.y += j.y * spread * 2.2 - age * 0.12; v.z += j.z * spread * 2.2;
      const life = k / PUFFS;
      return (0.62 + age * 0.2) * j.r * (1 - THREE.MathUtils.smoothstep(life, 0.78, 1));
    });
    smoke.current!.instanceMatrix.needsUpdate = true;

    drift.current!.position.x = Math.sin(time * 0.08) * 3;
    paint[0].color.copy(faceDay).lerp(faceNight, flight.night);
    man.current!.color.copy(manDay).lerp(manNight, flight.night * 0.7);
  });

  const gap = tall ? 1.5 : 15.5;
  const letterY = tall ? 18 : -7;

  return (
    <group ref={root}>
      {/* the sun */}
      <mesh position={tall ? [3, 22, -150] : [3, 22, -170]}>
        <circleGeometry args={[tall ? 24 : 33, 64]} />
        <meshBasicMaterial color="#fff6d8" fog={false} />
      </mesh>
      <group ref={drift}>
        <Clouds blobs={back} />
      </group>

      <group position={[0, letterY, -3.75]}>
        <group ref={halves[0]}>
          <mesh geometry={geos.K} material={paint} position={[-gap - LETTERS.I.w - 3 - LETTERS.K.w, 0, 0]} />
          <mesh geometry={geos.I} material={paint} position={[-gap - LETTERS.I.w, 0, 0]} />
        </group>
        <group ref={halves[1]}>
          <mesh geometry={geos.Y} material={paint} position={[gap, 0, 0]} />
          <mesh geometry={geos.A} material={paint} position={[gap + LETTERS.Y.w - 3.6, 0, 0]} />
        </group>
      </group>

      <mesh position={tall ? [0, -8, 8] : [0, -12.5, 6]} renderOrder={2}>
        <planeGeometry args={tall ? [34, 55.4] : [31.5, 51.4]} />
        <meshBasicMaterial ref={man} map={portrait} transparent alphaTest={0.5} fog={false} />
      </mesh>

      <Clouds blobs={front} order={4} />
      <primitive object={jet.group} scale={tall ? 0.9 : 1.2} />
      <SmokeMesh meshRef={smoke} count={PUFFS} />
    </group>
  );
}
