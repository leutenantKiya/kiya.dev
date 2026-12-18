"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { flight } from "./store";

/** Repeatable randomness, so the live scene lines up with the snapshot shown before it. */
export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export type Blob = { x: number; y: number; z: number; r: number };

/** A cloud is a heap of balls: a few large ones along a line, smaller ones around them. */
export function cloud(rand: () => number, x: number, y: number, z: number, size: number): Blob[] {
  const out: Blob[] = [];
  const n = 4 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0 : i / (n - 1) - 0.5;
    const r = size * (0.62 - Math.abs(f) * 0.5 + rand() * 0.16);
    out.push({ x: x + f * size * 2.5, y: y + r * 0.35 + (rand() - 0.5) * size * 0.15, z: z + (rand() - 0.5) * size * 0.7, r });
  }
  for (let i = 0; i < 4; i++) {
    out.push({ x: x + (rand() - 0.5) * size * 2.2, y: y - size * 0.1, z: z + (rand() - 0.2) * size * 0.8, r: size * (0.26 + rand() * 0.18) });
  }
  return out;
}

/** Tileable-enough value noise, drawn once, shared by every puff on the page. */
let noise: THREE.DataTexture | null = null;
function noiseTexture() {
  if (noise) return noise;
  const N = 128;
  const rand = seeded(99);
  const layers = [8, 16, 32, 64].map((n) => ({ n, grid: Array.from({ length: n * n }, rand) }));
  const data = new Uint8Array(N * N * 4);
  const ease = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let v = 0, w = 0.5;
      for (const { n, grid } of layers) {
        const fx = (x / N) * n, fy = (y / N) * n;
        const ix = Math.floor(fx), iy = Math.floor(fy);
        const tx = ease(fx - ix), ty = ease(fy - iy);
        const g = (i: number, j: number) => grid[(j % n) * n + (i % n)];
        v += w * ((g(ix, iy) * (1 - tx) + g(ix + 1, iy) * tx) * (1 - ty) + (g(ix, iy + 1) * (1 - tx) + g(ix + 1, iy + 1) * tx) * ty);
        w *= 0.5;
      }
      const o = (y * N + x) * 4;
      data[o] = data[o + 1] = data[o + 2] = Math.round((v / 0.9375) * 255);
      data[o + 3] = 255;
    }
  }
  noise = new THREE.DataTexture(data, N, N);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;
  return noise;
}

/**
 * One soft puff: a sprite shaded as if it were a lumpy ball lit from above. Clouds and airshow smoke
 * are both heaps of these. The puff turns itself to the camera in the vertex shader.
 */
function puffMaterial(soft: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      map: { value: noiseTexture() },
      lit: { value: new THREE.Color("#ffffff") },
      shade: { value: new THREE.Color("#bcd4ef") },
      fogColour: { value: new THREE.Color("#bfe6ff") },
      fogNear: { value: 150 },
      fogFar: { value: 460 },
      opacity: { value: 1 },
      soft: { value: soft },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vTint; varying float vSeed; varying float vDepth;
      void main() {
        vUv = uv * 2.0 - 1.0;
        #ifdef USE_INSTANCING_COLOR
          vTint = instanceColor;
        #else
          vTint = vec3(1.0);
        #endif
        vSeed = fract(float(gl_InstanceID) * 0.6180339);
        vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float r = length(instanceMatrix[0].xyz);
        float s = length(instanceMatrix[1].xyz);
        c.xy += position.xy * 2.0 * vec2(r, s);
        vDepth = -c.z;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform vec3 lit; uniform vec3 shade; uniform vec3 fogColour;
      uniform float fogNear; uniform float fogFar; uniform float opacity; uniform float soft;
      varying vec2 vUv; varying vec3 vTint; varying float vSeed; varying float vDepth;
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        vec2 o = vec2(vSeed * 7.3, vSeed * 3.1);
        float n = texture2D(map, vUv * 0.17 + o).r;
        float fine = texture2D(map, vUv * 0.42 + o.yx).r;
        float nx = texture2D(map, (vUv + vec2(0.09, 0.0)) * 0.17 + o).r - n;
        float ny = texture2D(map, (vUv + vec2(0.0, 0.09)) * 0.17 + o).r - n;
        float body = 1.0 - r + (n - 0.5) * 0.85 + (fine - 0.5) * 0.28;
        float a = smoothstep(0.12, 0.12 + soft, body) * smoothstep(0.0, 0.16, 1.0 - r);
        vec3 normal = normalize(vec3(vUv - vec2(nx, ny) * 6.0, sqrt(max(0.0, 1.0 - r * r)) + 0.25));
        float light = dot(normal, normalize(vec3(-0.45, 0.85, 0.42)));
        vec3 colour = mix(shade, lit, smoothstep(-0.35, 0.72, light)) * vTint;
        colour = mix(colour, fogColour, smoothstep(fogNear, fogFar, vDepth) * 0.85);
        gl_FragColor = vec4(colour, a * opacity);
        #include <colorspace_fragment>
      }`,
  });
}

const CLOUD = {
  litDay: new THREE.Color("#ffffff"), shadeDay: new THREE.Color("#bcd4ef"),
  litNight: new THREE.Color("#33477f"), shadeNight: new THREE.Color("#101b44"),
};

function weather(m: THREE.ShaderMaterial, fog: THREE.Fog | THREE.FogExp2 | null) {
  if (!(fog instanceof THREE.Fog)) return;
  m.uniforms.fogColour.value.copy(fog.color);
  m.uniforms.fogNear.value = fog.near;
  m.uniforms.fogFar.value = fog.far;
}

/** Cloud banks. `order` decides whether they sit behind or in front of the portrait. */
type Tint = { litDay: THREE.Color; shadeDay: THREE.Color; litNight: THREE.Color; shadeNight: THREE.Color };
export function Clouds({ blobs, order = 1, tint = CLOUD }: { blobs: Blob[]; order?: number; tint?: Tint }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => puffMaterial(0.3), []);
  useEffect(() => () => mat.dispose(), [mat]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    // far to near, so the soft edges stack in the right order
    [...blobs].sort((a, b) => a.z - b.z).forEach((b, i) => mesh.current!.setMatrixAt(i, m.makeScale(b.r * 1.75, b.r * 1.45, 1).setPosition(b.x, b.y, b.z)));
    mesh.current!.instanceMatrix.needsUpdate = true;
  }, [blobs]);
  useFrame(({ scene }) => {
    mat.uniforms.lit.value.copy(tint.litDay).lerp(tint.litNight, flight.night);
    mat.uniforms.shade.value.copy(tint.shadeDay).lerp(tint.shadeNight, flight.night);
    weather(mat, scene.fog);
  });
  return (
    <instancedMesh key={blobs.length} ref={mesh} args={[undefined, undefined, blobs.length]} material={mat} renderOrder={order} frustumCulled={false}>
      <planeGeometry />
    </instancedMesh>
  );
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
const f = new THREE.Vector3(), up = new THREE.Vector3(), right = new THREE.Vector3(), acc = new THREE.Vector3();
const basis = new THREE.Matrix4();

/**
 * Puts an aircraft on a path the way a real one flies it: nose along the path, and rolled so that "up"
 * points into the turn. `agility` sets how hard it banks.
 */
export function fly(obj: THREE.Object3D, path: (t: number, out: THREE.Vector3) => THREE.Vector3, t: number, dt: number, agility: number) {
  path(t - dt, p0); path(t, p1); path(t + dt, p2);
  f.subVectors(p2, p0);
  if (f.lengthSq() < 1e-8) return;
  f.normalize();
  acc.copy(p2).add(p0).addScaledVector(p1, -2).multiplyScalar(agility / (dt * dt));
  up.copy(WORLD_UP).add(acc);
  right.crossVectors(up, f).normalize();
  up.crossVectors(f, right).normalize();
  obj.position.copy(p1);
  obj.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, f));
}

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), at = new THREE.Vector3();
/**
 * Airshow smoke: balls left along the path behind the aircraft. Position and size come from the path
 * alone, so the trail is whole on the first frame and still when the page is still.
 */
export function layTrail(
  mesh: THREE.InstancedMesh,
  from: number,
  count: number,
  place: (k: number, out: THREE.Vector3) => number, // writes the position of puff k (0 at the jet), returns its radius
) {
  for (let i = 0; i < count; i++) {
    const r = place(i, at);
    m4.compose(at, q.identity(), s3.setScalar(Math.max(0.0001, r)));
    mesh.setMatrixAt(from + i, m4);
  }
}

/** Fixed per-puff wobble, so the trail is lumpy instead of a tube. */
export function useJitter(count: number, seed = 7) {
  return useMemo(() => {
    const rand = seeded(seed);
    return Array.from({ length: count }, () => ({ x: rand() - 0.5, y: rand() - 0.5, z: rand() - 0.5, r: 0.75 + rand() * 0.5 }));
  }, [count, seed]);
}

const SMOKE_LIT = new THREE.Color("#ffffff"), SMOKE_SHADE = new THREE.Color("#b4c8e2");
/** Coloured smoke. Each puff takes its colour from the instance, lit white from above. */
export function SmokeMesh({ meshRef, count, order = 3 }: { meshRef: RefObject<THREE.InstancedMesh | null>; count: number; order?: number }) {
  const mat = useMemo(() => {
    const m = puffMaterial(0.42);
    m.uniforms.lit.value.copy(SMOKE_LIT).multiplyScalar(1.12);
    m.uniforms.shade.value.copy(SMOKE_SHADE);
    return m;
  }, []);
  useEffect(() => () => mat.dispose(), [mat]);
  useLayoutEffect(() => {
    // the colour attribute must exist before the shader compiles
    const m = meshRef.current!;
    if (!m.instanceColor) m.setColorAt(0, SMOKE_LIT);
  }, [meshRef]);
  useFrame(({ scene }) => weather(mat, scene.fog));
  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} material={mat} renderOrder={order} frustumCulled={false}>
      <planeGeometry />
    </instancedMesh>
  );
}
