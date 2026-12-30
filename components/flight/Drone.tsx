"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, useGLTF } from "@react-three/drei";
import * as THREE from "three";

/** The drone from Capung, exported from its workspace: one mesh per part, in metres, with Z up. */
export const DRONE_SPAN = 0.32;

/** How far each part rises when the drone is pulled apart, in metres. */
const LIFT: [string, number][] = [["esc", 0.024], ["fc", 0.056], ["top-plate", 0.086], ["battery", 0.122], ["motor", 0.03], ["prop", 0.07]];
const liftOf = (name: string) => LIFT.find(([k]) => name.startsWith(k))?.[1] ?? 0;

/** What the labels say, the point on the part each one belongs to, and the side it stands on. */
const NAMES: { part: string; text: string; at: [number, number, number]; side: "left" | "right" | "over" | "under" }[] = [
  { part: "battery", text: "Battery, 6S 1100 mAh", at: [0, 0, 0.044], side: "over" },
  { part: "fc", text: "Flight controller", at: [0.012, 0.012, 0], side: "right" },
  { part: "esc", text: "ESC, 45 A", at: [-0.012, -0.012, 0], side: "left" },
  { part: "motor-RR", text: "Motor, 1900 KV", at: [0, 0, 0], side: "under" },
  { part: "prop-FL", text: "Prop, 5.1 inch", at: [0, 0, 0.012], side: "over" },
  { part: "frame", text: "Frame, 220 mm", at: [0.045, -0.045, -0.008], side: "right" },
];

type Read = () => number;

export function Drone({ url, apart, speed, words }: {
  url: string;
  /** 0 assembled, 1 pulled apart. Read on every frame, like the rest. Without it the drone is drawn plainly, for a small one. */
  apart?: Read;
  /** Radians per second of the props. */
  speed: Read;
  /** How visible the labels may be, 0 to 1. None without it. */
  words?: Read;
}) {
  const { scene } = useGLTF(url, false, false);
  const shown = useRef(apart?.() ?? 0);
  const plain = !apart;
  const root = useRef<THREE.Group>(null);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);

  const drone = useMemo(() => {
    const line = new THREE.LineBasicMaterial({ color: "#1b1420", transparent: true, opacity: 0.55 });
    const wires = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, transparent: true });
    const body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05 });
    const parts = new Map<string, { mesh: THREE.Mesh; z: number; lift: number }>();
    for (const child of scene.children) {
      const source = child as THREE.Mesh;
      const mesh = new THREE.Mesh(source.geometry, child.name === "wires" ? wires : body);
      mesh.position.copy(child.position);
      if (!plain && child.name !== "wires") mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(source.geometry, 38), line));
      parts.set(child.name, { mesh, z: child.position.z, lift: liftOf(child.name) });
    }
    return { parts, wires };
  }, [scene, plain]);
  useEffect(() => () => {
    drone.parts.forEach(({ mesh }) => mesh.children.forEach((c) => { if (c instanceof THREE.LineSegments) c.geometry.dispose(); }));
  }, [drone]);

  useFrame(({ invalidate }, delta) => {
    const dt = Math.min(delta, 0.05);
    const goal = apart?.() ?? 0;
    shown.current = Math.abs(goal - shown.current) < 0.001 ? goal : THREE.MathUtils.damp(shown.current, goal, 9, dt);
    const open = shown.current;
    // everything rises, so the whole sinks to stay in the middle of the view
    root.current!.position.y = -0.055 * open;
    drone.parts.forEach((p, name) => {
      p.mesh.position.z = p.z + p.lift * open;
      // neighbouring props turn against each other
      if (name.startsWith("prop")) p.mesh.rotation.z += (name === "prop-FR" || name === "prop-RL" ? 1 : -1) * speed() * dt;
    });
    // the wires would stretch, so they go first
    const left = Math.max(0, 1 - open * 7);
    drone.wires.opacity = left;
    drone.parts.get("wires")!.mesh.visible = left > 0.01;
    const seen = String(THREE.MathUtils.smoothstep(open, 0.45, 0.85) * (words?.() ?? 0));
    for (const el of labels.current) if (el && el.style.opacity !== seen) el.style.opacity = seen;
    if (open !== goal) invalidate();
  });

  return (
    <group ref={root} rotation-x={-Math.PI / 2}>
      {[...drone.parts].map(([name, { mesh }]) => <primitive key={name} object={mesh}>{
        words && NAMES.map((n, i) => n.part === name && (
          <Html key={n.text} position={n.at} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
            <span ref={(el) => { labels.current[i] = el; }} className={`part-name part-${n.side}`} style={{ opacity: 0 }}>{n.text}</span>
          </Html>
        ))
      }</primitive>)}
    </group>
  );
}
