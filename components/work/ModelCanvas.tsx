"use client";

import { Suspense, useEffect, type RefObject } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Drone, DRONE_SPAN } from "@/components/flight/Drone";
import { quietShaders } from "@/lib/gl";

/** Lets the slider ask for a frame, keeps vertical swipes for the page, and fits the drone to a narrow view. */
function Setup({ wake }: { wake: RefObject<(() => void) | null> }) {
  const { invalidate, gl, camera, size } = useThree();
  useEffect(() => {
    wake.current = invalidate;
    gl.domElement.style.touchAction = "pan-y";
    return () => { wake.current = null; };
  }, [wake, invalidate, gl]);
  useEffect(() => {
    camera.position.setLength(size.width / size.height < 1.4 ? 31 : 26);
    invalidate();
  }, [camera, size, invalidate]);
  return null;
}

export default function ModelCanvas({ url, apart, wake }: { url: string; apart: RefObject<number>; wake: RefObject<(() => void) | null> }) {
  return (
    <Canvas onCreated={quietShaders} flat frameloop="demand" dpr={[1, 2]} camera={{ fov: 36, near: 1, far: 100, position: [13, 11, 18] }}>
      <hemisphereLight args={["#ffffff", "#6f86bd", 2.2]} />
      <directionalLight position={[8, 16, 10]} intensity={2.2} />
      <directionalLight position={[-12, 5, -10]} intensity={1.2} color="#9fc0ff" />
      <Suspense fallback={null}>
        <group scale={17 / DRONE_SPAN} position-y={-1.8}>
          <Drone url={url} apart={() => apart.current} speed={() => 0} words={() => 1} />
        </group>
      </Suspense>
      <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={0.35} maxPolarAngle={1.75} />
      <Setup wake={wake} />
    </Canvas>
  );
}
