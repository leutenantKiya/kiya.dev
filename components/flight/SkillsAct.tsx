"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildJet, type JetPart } from "./jet";
import { flight } from "./store";

/**
 * The hangar: each skill is a part of the aircraft. The cockpit is the interface, the engines are the
 * backend, the nose holds the radar (machine learning), and the skin is the stealth (the hidden
 * blockchain), where the aircraft itself goes transparent.
 */
type Stop = { from: [number, number, number]; at: [number, number, number]; part: JetPart[]; glow: string };
const STOPS: Stop[] = [
  { from: [9.5, 6.2, 17], at: [0, 0.6, 3.4], part: ["canopy"], glow: "#ffc83d" },
  { from: [-13, 5.4, -18.5], at: [0, 0.2, -4.6], part: ["engines"], glow: "#ffc83d" },
  { from: [-7.5, 2.2, 22], at: [0, -0.1, 4.6], part: ["nose"], glow: "#ffc83d" },
  { from: [17, 14, 15], at: [0, 0, -0.6], part: [], glow: "#bcd4ff" },
];

/** Where each skill's label points: canopy, engines, nose, and the skin of the wing. */
const PINS = [[0, 1.5, 3.6], [0, 0.5, -7.6], [0, -0.1, 8.6], [5.2, 0.2, -2.4]].map((p) => new THREE.Vector3(...(p as [number, number, number])));
const pinned = PINS.map(() => ({ x: 0, y: 0 }));

export function SkillsAct() {
  const root = useRef<THREE.Group>(null);
  const sweep = useRef<THREE.Group>(null);
  const eased = useRef<number | null>(null);
  const { size } = useThree();
  const aspect = size.width / size.height;
  const tall = aspect < 0.95;
  const jet = useMemo(() => {
    const j = buildJet();
    j.lines.color.set("#8fb4ff");
    // against the dark hangar the burners should glow
    j.flames.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).blending = THREE.AdditiveBlending; });
    return j;
  }, []);
  useEffect(() => () => jet.dispose(), [jet]);
  const glows = useMemo(() => STOPS.map((s) => new THREE.Color(s.glow)), []);
  const v = useMemo(() => ({ from: new THREE.Vector3(), to: new THREE.Vector3(), at: new THREE.Vector3(), at2: new THREE.Vector3(), black: new THREE.Color("#000") }), []);
  const ring = useMemo(() => new THREE.RingGeometry(9.1, 9.42, 96), []);
  const inner = useMemo(() => new THREE.RingGeometry(6.9, 7.02, 96), []);
  useEffect(() => () => { ring.dispose(); inner.dispose(); }, [ring, inner]);

  useFrame(({ camera, clock }, delta) => {
    const on = flight.act === "skills";
    root.current!.visible = on;
    if (!on) { eased.current = null; return; }
    const goal = THREE.MathUtils.clamp(flight.u - 0.12, -0.6, STOPS.length - 1);
    eased.current = eased.current === null || flight.reduced ? goal : THREE.MathUtils.damp(eased.current, goal, 5, Math.min(delta, 0.05));
    const u = Math.max(0, flight.reduced ? Math.round(goal) : eased.current);
    const i = Math.min(STOPS.length - 1, Math.floor(u));
    const j = Math.min(STOPS.length - 1, i + 1);
    // hold on each part, then move on
    const f = THREE.MathUtils.smootherstep(u - i, 0.3, 0.95);
    const t = flight.reduced ? 0 : clock.elapsedTime;

    v.from.set(...STOPS[i].from); v.to.set(...STOPS[j].from);
    // swing around the aircraft instead of through it
    const r = THREE.MathUtils.lerp(v.from.length(), v.to.length(), f) + Math.sin(f * Math.PI) * 5;
    v.from.lerp(v.to, f);
    if (v.from.lengthSq() < 60) v.from.x += 8 * Math.sin(f * Math.PI);
    v.from.normalize().multiplyScalar(r * (tall ? 2.6 : 1.42));
    v.at.set(...STOPS[i].at).lerp(v.at2.set(...STOPS[j].at), f);

    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = 36;
    cam.position.copy(v.from);
    cam.position.x += flight.px * 1.4;
    cam.position.y += -flight.py * 1 + Math.max(0, -eased.current) * 8;
    cam.lookAt(v.at);
    // the words sit on the left (below, on a phone), so the aircraft is framed in what is left
    const w = size.width, h = size.height;
    cam.setViewOffset(w, h, tall ? 0 : -w * 0.185, h * (tall ? 0.085 : 0.02), w, h);
    cam.updateProjectionMatrix();

    const near = f < 0.5 ? i : j;
    const strength = Math.abs(f - 0.5) * 2 * (0.75 + Math.sin(t * 2.6) * 0.25);
    const s = i === 2 && f > 0.5 ? (f - 0.5) * 2 : i === 3 ? 1 : 0;
    for (const [name, mats] of Object.entries(jet.parts) as [JetPart, THREE.MeshStandardMaterial[]][]) {
      const lit = STOPS[near].part.includes(name);
      for (const m of mats) {
        m.emissive.copy(v.black).lerp(glows[near], lit ? 0.75 * strength : 0);
        const clear = s > 0.02;
        if (m.transparent !== clear) { m.transparent = clear; m.depthWrite = !clear; m.needsUpdate = true; }
        m.opacity = 1 - s * 0.93;
      }
    }
    jet.lines.opacity = 0.3 + s * 0.7;
    jet.lines.color.set("#8fb4ff").lerp(glows[3], s);
    jet.burners.color.set(near === 1 ? "#ffe9a0" : "#b24a1c");
    jet.flames.visible = near === 1;
    jet.flames.scale.set(1.15, 1.5, (0.7 + 0.9 * strength) * (1 + Math.sin(t * 33) * 0.07));
    jet.flames.position.z = jet.flames.scale.z * 7.7 - 7.7; // grow from the nozzle, not from the centre

    jet.group.position.y = Math.sin(t * 0.9) * 0.12;
    jet.group.rotation.z = Math.sin(t * 0.6) * 0.012;

    // the radar: rings travelling out from the nose
    const radar = near === 2 ? strength : 0;
    sweep.current!.visible = radar > 0.02;
    sweep.current!.children.forEach((ring, k) => {
      const pulse = (t * 0.32 + k / 4) % 1;
      ring.scale.setScalar(0.6 + pulse * 5);
      ring.position.z = 9.6 + pulse * 9;
      ((ring as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.sin(pulse * Math.PI) * 0.9 * radar;
    });
    jet.decals.visible = s < 0.4;

    if (!flight.pins || tall) return;
    cam.updateMatrixWorld();
    PINS.forEach((p, k) => {
      v.at.copy(p).add(jet.group.position).project(cam);
      pinned[k].x = (v.at.x * 0.5 + 0.5) * w;
      pinned[k].y = (0.5 - v.at.y * 0.5) * h;
    });
    flight.pins(pinned);
  });

  return (
    <group ref={root}>
      <directionalLight position={[14, 16, 10]} intensity={0.9} color="#bcd0ff" />
      <directionalLight position={[-16, 4, -14]} intensity={1.5} color="#9fc0ff" />
      <directionalLight position={[10, -6, 18]} intensity={0.8} color="#cfe0ff" />
      <primitive object={jet.group} />
      <group ref={sweep}>
        {[0, 1, 2, 3].map((k) => (
          <mesh key={k}>
            <torusGeometry args={[0.5, 0.012, 6, 72]} />
            <meshBasicMaterial color="#ffc83d" transparent depthWrite={false} />
          </mesh>
        ))}
      </group>
      {/* the apron: a disc of light with the taxi line painted through it */}
      <group position-y={-4.4} rotation-x={-Math.PI / 2}>
        <mesh>
          <circleGeometry args={[9.42, 96]} />
          <meshBasicMaterial color="#182a5c" transparent opacity={0.85} />
        </mesh>
        <mesh geometry={ring} position-z={0.02}><meshBasicMaterial color="#8ea9dc" /></mesh>
        <mesh geometry={inner} position-z={0.02}><meshBasicMaterial color="#3d578f" /></mesh>
        <mesh position-z={0.02}><planeGeometry args={[0.16, 18.2]} /><meshBasicMaterial color="#ffc83d" /></mesh>
      </group>
    </group>
  );
}
