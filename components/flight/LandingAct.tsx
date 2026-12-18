"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildJet } from "./jet";
import { Clouds, SmokeMesh, cloud, fly, layTrail, seeded, useJitter, type Blob } from "./parts";
import { flight, PROJECT_COLOURS } from "./store";

const JETS = 5;
const TRAIL = 70;

/** The finale: five jets, one per project, climb out of the cloud and break apart. The only place the five colours fly together. */
export function LandingAct() {
  const root = useRef<THREE.Group>(null);
  const smoke = useRef<THREE.InstancedMesh>(null);
  const eased = useRef<number | null>(null);
  const { size } = useThree();
  const tall = size.width / size.height < 0.95;
  const jets = useMemo(() => Array.from({ length: JETS }, () => buildJet({ detail: false })), []);
  useEffect(() => () => jets.forEach((j) => j.dispose()), [jets]);
  const jitter = useJitter(JETS * TRAIL, 13);

  const { back, front } = useMemo(() => {
    const rand = seeded(17);
    const back: Blob[] = [], front: Blob[] = [];
    for (let x = -260; x <= 260; x += 36) back.push(...cloud(rand, x + rand() * 14, -34 - rand() * 6, -150 - rand() * 30, 30));
    for (let x = -170; x <= 170; x += 24) back.push(...cloud(rand, x + rand() * 8, -33 - rand() * 4, -60 - rand() * 20, 19));
    for (let x = -100; x <= 100; x += 20) front.push(...cloud(rand, x + rand() * 6, -38 - rand() * 4, 0, 15));
    return { back, front };
  }, []);
  const tint = useMemo(
    () => ({ litDay: new THREE.Color("#fffaf0"), shadeDay: new THREE.Color("#d9c9c4"), litNight: new THREE.Color("#46578f"), shadeNight: new THREE.Color("#141f4a") }),
    [],
  );

  useEffect(() => {
    const c = new THREE.Color();
    for (let j = 0; j < JETS; j++) {
      c.set(PROJECT_COLOURS[j]);
      for (let k = 0; k < TRAIL; k++) smoke.current!.setColorAt(j * TRAIL + k, c);
    }
    smoke.current!.instanceColor!.needsUpdate = true;
  }, []);

  // Together first, then fanning out. `t` is how far up the climb a jet is, 0 to 1.
  const paths = useMemo(
    () =>
      Array.from({ length: JETS }, (_, j) => {
        const lane = j - (JETS - 1) / 2;
        return (t: number, v: THREE.Vector3) => {
          const open = Math.max(0, t - 0.34);
          const spread = lane * (2.6 + open * open * (tall ? 62 : 150));
          const arc = Math.cos(lane * 0.5) * open * open * 70;
          return v.set(spread, -46 + t * 78 + arc * 0.9 - Math.abs(lane) * open * 12, 12 - t * 70);
        };
      }),
    [tall],
  );

  useFrame(({ camera, clock }, delta) => {
    const on = flight.act === "landing";
    root.current!.visible = on;
    if (!on) { eased.current = null; return; }
    const goal = flight.u;
    eased.current = eased.current === null || flight.reduced ? goal : THREE.MathUtils.damp(eased.current, goal, 3.2, Math.min(delta, 0.05));
    const time = flight.reduced ? 0 : clock.elapsedTime;
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = tall ? 48 : 36;
    // while the section is still scrolling in, the horizon comes up with its words and never crosses them
    const below = THREE.MathUtils.clamp(-flight.u, 0, 1);
    if (below > 0) cam.setViewOffset(size.width, size.height, 0, -below * size.height, size.width, size.height);
    else cam.clearViewOffset();
    // the lean pivots on the formation itself, which stays under the words
    cam.position.set(flight.px * 5, 2 - flight.py * 3, 104);
    cam.lookAt(0, tall ? 27 : 15, 0);
    cam.updateProjectionMatrix();

    // The burst plays with the scroll, then keeps climbing very slowly while the page rests.
    const p = THREE.MathUtils.clamp(0.56 + eased.current * 0.75, 0.05, 0.98) + Math.sin(time * 0.35) * 0.012;
    jets.forEach((jet, j) => {
      fly(jet.group, paths[j], p, 0.012, 0.000004);
      jet.flames.scale.z = 1 + Math.sin(time * 30 + j) * 0.1;
      layTrail(smoke.current!, j * TRAIL, TRAIL, (k, v) => {
        const age = 0.016 + k * 0.0105;
        paths[j](p - age, v);
        const n = jitter[j * TRAIL + k];
        const spread = 0.2 + age * 3.4;
        v.x += n.x * spread; v.y += n.y * spread; v.z += n.z * spread;
        return (0.75 + age * 5.2) * n.r * (1 - THREE.MathUtils.smoothstep(k / TRAIL, 0.8, 1));
      });
    });
    smoke.current!.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={root}>
      <mesh position={[0, tall ? -8 : -19, -260]}>
        <circleGeometry args={[tall ? 34 : 46, 72]} />
        <meshBasicMaterial color="#fff1c9" fog={false} />
      </mesh>
      <Clouds blobs={back} tint={tint} />
      {jets.map((jet, i) => <primitive key={i} object={jet.group} scale={tall ? 0.5 : 0.62} />)}
      <SmokeMesh meshRef={smoke} count={JETS * TRAIL} order={2} />
      <Clouds blobs={front} order={4} tint={tint} />
    </group>
  );
}
