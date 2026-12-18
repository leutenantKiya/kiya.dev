"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Suspense, useEffect, useRef } from "react";
import * as THREE from "three";
import { HeroAct } from "./HeroAct";
import { LandingAct } from "./LandingAct";
import { MissionsAct } from "./MissionsAct";
import { SkillsAct } from "./SkillsAct";
import { flight, type Act } from "./store";
import { quietShaders } from "@/lib/gl";

const HAZE: Record<Act, [number, number]> = { hero: [190, 900], missions: [60, 210], skills: [120, 400], landing: [160, 700] };

/** Sun, sky light and haze, shared by every act and eased between day and night. */
function Weather() {
  const sun = useRef<THREE.DirectionalLight>(null);
  const sky = useRef<THREE.HemisphereLight>(null);
  const { scene } = useThree();
  const first = useRef(true);
  const c = useRef({
    sunDay: new THREE.Color("#fff1d0"), sunNight: new THREE.Color("#d3dfff"),
    upDay: new THREE.Color("#ffffff"), upNight: new THREE.Color("#a6b9e4"),
    downDay: new THREE.Color("#cfe0f5"), downNight: new THREE.Color("#3c5190"),
  }).current;
  useEffect(() => {
    scene.fog = new THREE.Fog("#bfe6ff", 150, 420);
  }, [scene]);
  useFrame((_, delta) => {
    // read from the page itself: the attribute is right before the first paint, the React value is not
    const target = document.documentElement.dataset.theme === "dark" ? 1 : 0;
    if (first.current || flight.reduced) flight.night = target;
    else flight.night = THREE.MathUtils.damp(flight.night, target, 2.2, Math.min(delta, 0.05));
    first.current = false;
    const n = flight.night;
    const hangar = flight.act === "skills" ? 1 : 0;
    sun.current!.color.copy(c.sunDay).lerp(c.sunNight, n);
    sun.current!.intensity = hangar ? 0.9 : THREE.MathUtils.lerp(2.5, 1.7, n);
    sky.current!.color.copy(c.upDay).lerp(c.upNight, Math.max(n, hangar));
    sky.current!.groundColor.copy(c.downDay).lerp(c.downNight, n);
    sky.current!.intensity = hangar ? 1 : THREE.MathUtils.lerp(1.75, 1.35, n);
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color.copy(flight.fog);
      fog.near = HAZE[flight.act][0];
      fog.far = HAZE[flight.act][1];
    }
  });
  return (
    <>
      <hemisphereLight ref={sky} />
      <directionalLight ref={sun} position={[-40, 60, 60]} />
    </>
  );
}

/** Tells the page when the first real frame is on screen, so the snapshot can fade out. */
function Ready({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let live = true;
    let raf = 0;
    void gl.compileAsync(scene, camera).then(() => {
      if (!live) return;
      raf = requestAnimationFrame(() => requestAnimationFrame(() => live && onReady()));
    });
    return () => {
      live = false;
      cancelAnimationFrame(raf);
    };
  }, [gl, scene, camera, onReady]);
  return null;
}

/**
 * Uploads the later scenes before they are needed. The first draw of a scene compiles its shaders and
 * sends its textures, which would otherwise stall the scroll as it comes into view. The shaders compile
 * in the background, the pictures go up one per frame, then each scene is drawn once into a single
 * pixel, one per frame, while the hero is still showing.
 */
function Warm() {
  const { gl, scene, camera } = useThree();
  const acts = useRef<THREE.Group>(null);
  useEffect(() => {
    let live = true;
    let raf = 0;
    const groups = [...acts.current!.children];
    const pictures = new Set<THREE.Texture>();
    for (const g of groups) g.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
        const fields = [...Object.values(mat), ...Object.values((mat as THREE.ShaderMaterial).uniforms ?? {}).map((u) => u.value)];
        for (const v of fields) if (v instanceof THREE.Texture) pictures.add(v);
      }
    });
    const queue = [...pictures];
    const next = () => {
      if (!live) return;
      const picture = queue.shift();
      if (picture) {
        if (flight.act === "hero") gl.initTexture(picture);
        raf = requestAnimationFrame(next);
        return;
      }
      const g = groups.shift();
      if (!g) return;
      if (flight.act === "hero") {
        const shown = g.visible;
        const culled: THREE.Object3D[] = [];
        g.visible = true;
        g.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
        gl.setScissor(0, 0, 1, 1);
        gl.setScissorTest(true);
        gl.render(scene, camera);
        gl.setScissorTest(false);
        culled.forEach((o) => { o.frustumCulled = true; });
        g.visible = shown;
      }
      raf = requestAnimationFrame(() => { raf = requestAnimationFrame(next); });
    };
    void gl.compileAsync(scene, camera).then(() => { if (live) raf = requestAnimationFrame(next); });
    return () => {
      live = false;
      cancelAnimationFrame(raf);
    };
  }, [gl, scene, camera]);
  return (
    <group ref={acts}>
      <MissionsAct />
      <SkillsAct />
      <LandingAct />
    </group>
  );
}

export default function FlightCanvas({ running, beyond, onReady }: { running: boolean; beyond: boolean; onReady: () => void }) {
  return (
    <Canvas
      onCreated={quietShaders}
      flat
      dpr={[1, 1.5]}
      frameloop={running ? "always" : "never"}
      camera={{ fov: 32, near: 1, far: 900, position: [0, 4, 140] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ pointerEvents: "none" }}
    >
      <Weather />
      <Environment resolution={128} frames={1} environmentIntensity={0.45}>
        <color attach="background" args={["#8fc4ff"]} />
        <Lightformer intensity={4} position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[14, 6, 1]} />
        <Lightformer intensity={2.5} color="#ffd9a0" position={[-8, 2, 4]} rotation-y={Math.PI / 2} scale={[10, 3, 1]} />
        <Lightformer intensity={1.2} color="#a9c8f2" position={[0, -6, 0]} rotation-x={-Math.PI / 2} scale={[20, 20, 1]} />
      </Environment>
      <Suspense fallback={null}>
        <HeroAct />
        <Ready onReady={onReady} />
      </Suspense>
      {/* The rest of the flight loads once the hero is up, so the first screen never waits for it. */}
      {beyond && (
        <Suspense fallback={null}>
          <Warm />
        </Suspense>
      )}
    </Canvas>
  );
}
