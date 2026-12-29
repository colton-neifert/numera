import type React from "react";
import { live } from "./live";
import { RainDrops } from "./rainImpact";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SPLAT_LIFE, SplatPool, CachedRainSurfaces } from "./rainImpact";
import { rainOutdoors, worldRainSurfaces } from "./rainSurface";

let sharedSurfaces: CachedRainSurfaces | null = null;
export function rainSurfaces() {
  return (sharedSurfaces ??= new CachedRainSurfaces(worldRainSurfaces));
}

const VS = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute vec4 aSplat;
attribute vec4 aShape;
attribute vec3 aLocal;
varying float vAge;
varying float vPart;
varying vec2 vRing;
varying float vWater;
void main() {
  float t = aSplat.w;
  float part = aLocal.z;
  vec3 p = vec3(0.0);
  float water = aShape.z;
  float size = 0.85 + aShape.w * 0.3;
  if (part < 0.5) {
    float radius = (0.035 + (water > 0.5 ? 0.29 : 0.205) * (1.0 - (1.0 - t) * (1.0 - t))) * size;
    p = vec3(aLocal.x * radius, 0.018, aLocal.y * radius);
  } else {
    float c = clamp(t / 0.58, 0.0, 1.0);
    float rise = sin(c * 3.14159265);
    float radius = (0.025 + 0.115 * c) * size;
    float h = aLocal.y * rise * (water > 0.5 ? 0.09 : 0.125) * size;
    p = vec3(cos(aLocal.x + aShape.w * 6.28318) * radius * (1.0 + aLocal.y * 0.38),
             0.012 + h,
             sin(aLocal.x + aShape.w * 6.28318) * radius * (1.0 + aLocal.y * 0.38));
  }
  p.y += p.x * aShape.x + p.z * aShape.y;
  vAge = t;
  vPart = part;
  vRing = aLocal.xy;
  vWater = water;
  vec4 mvPosition = modelViewMatrix * vec4(aSplat.xyz + p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FS = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform vec3 uColor;
varying float vAge;
varying float vPart;
varying vec2 vRing;
varying float vWater;
void main() {
  float a;
  if (vPart < 0.5) {
    float r = length(vRing);
    float width = mix(0.22, 0.13, vAge);
    a = 1.0 - smoothstep(width * 0.35, width, abs(r - 0.78));
    // A small flattened spot remains inside the ring at the first instant.
    a = max(a, (1.0 - smoothstep(0.15, 0.55, r)) * (1.0 - smoothstep(0.0, 0.3, vAge)) * 0.65);
    a *= (1.0 - smoothstep(0.25, 1.0, vAge)) * (vWater > 0.5 ? 0.85 : 0.74);
  } else {
    a = (1.0 - smoothstep(0.25, 0.58, vAge)) * 0.88;
  }
  if (a < 0.015) discard;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function makeSplatMesh(pool: SplatPool, color = "#d5e8f2") {
  const local: number[] = [];
  // A flat quad carries the expanding ring.
  local.push(-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0);
  // Six separate little rising droplets form a crown.
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const da = 0.20;
    const peak = i % 2 === 0 ? 1 : 0.72;
    local.push(
      a - da, 0, 1, a + da, 0, 1, a + da * 0.8, peak * 0.72, 1,
      a - da, 0, 1, a + da * 0.8, peak * 0.72, 1, a, peak, 1,
    );
  }
  const g = new THREE.InstancedBufferGeometry();
  const pos = new Float32Array(local.length);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aLocal", new THREE.Float32BufferAttribute(local, 3));
  const splat = new THREE.InstancedBufferAttribute(new Float32Array(pool.capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const shape = new THREE.InstancedBufferAttribute(new Float32Array(pool.capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("aSplat", splat);
  g.setAttribute("aShape", shape);
  g.instanceCount = 0;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(color) } }]),
    vertexShader: VS, fragmentShader: FS,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = "rain-splats";
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.visible = false;
  // The wrapper objects must not be mutated; keep a stable owner for effects cleanup.
  return { mesh, g, m, splat, shape };
}

export function RainSplats({ pool, color }: { pool: SplatPool; color?: string }) {
  const fx = useMemo(() => makeSplatMesh(pool, color), [pool, color]);
  useFrame(() => {
    if (!rainOutdoors()) {
      pool.clear();
      fx.g.instanceCount = 0;
      fx.mesh.visible = false;
      return;
    }
    const a = fx.splat.array as Float32Array;
    const b = fx.shape.array as Float32Array;
    const n = pool.count;
    for (let i = 0; i < n; i++) {
      const j = i * 4;
      a[j] = pool.x[i]!; a[j + 1] = pool.y[i]!; a[j + 2] = pool.z[i]!;
      a[j + 3] = pool.age[i]! / SPLAT_LIFE;
      b[j] = pool.slopeX[i]!; b[j + 1] = pool.slopeZ[i]!;
      b[j + 2] = pool.kind[i] === 1 ? 1 : 0;
      b[j + 3] = pool.seed[i]!;
    }
    fx.g.instanceCount = n;
    fx.mesh.visible = n > 0;
    if (n > 0) {
      fx.splat.needsUpdate = true;
      fx.shape.needsUpdate = true;
    }
  });
  useEffectDispose(fx);
  return <primitive object={fx.mesh} />;
}

function useEffectDispose(fx: ReturnType<typeof makeSplatMesh>) {
  useEffect(() => () => {
    fx.g.dispose();
    fx.m.dispose();
  }, [fx]);
}

/** Drives the older near-hero rain layer with the same world-space impacts. */
export function useLegacyRain(group: React.RefObject<THREE.Group | null>) {
  const drops = useMemo(() => new RainDrops({
    count: 40, box: 11, height: 6,
    minSpeed: 8, maxSpeed: 8,
    windX: 0, windZ: 0, minLen: 0.35, maxLen: 0.35,
  }, rainSurfaces()), []);
  useFrame(({ camera }, raw) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(0.05, Math.max(0, raw));
    const on = (live.rainT > 0 || live.raining) && !live.house;
    g.visible = on && rainOutdoors();
    if (!rainOutdoors()) {
      drops.reset();
      return;
    }
    if (!g.visible) {
      drops.pool.step(dt);
      if (!drops.pool.count) drops.reset();
      return;
    }
    drops.step(dt, live.x, live.z, camera.position.x, camera.position.y, camera.position.z);
    g.position.set(0, 0, 0);
    const children = g.children;
    for (let i = 0; i < 40; i++) {
      const c = children[i];
      if (c) c.position.set(drops.x[i]!, drops.y[i]! + 0.175, drops.z[i]!);
    }
  });
  return drops;
}
