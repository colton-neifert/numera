import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "../live";
import { softDot } from "../softDot";
import { useDisposable } from "../useDisposable";
import { climateNow } from "./climate";

/**
 * Run 330 CLIMATE particles: falling snow, rain streaks and drifting volcano ash/embers in a box that wraps round
 * the camera. All motion is in the vertex shader (no per-frame CPU loops); each kind is one draw call and is hidden
 * entirely when its weather weight is ~0. Low tier draws about half as many.
 */
const BOX = 56;

const VS = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
uniform float uTime;
uniform vec3 uCam;
uniform float uFall;
uniform float uSway;
uniform float uSize;
uniform float uScale;
uniform float uStreak;
uniform float uTwinkle;
attribute vec4 aSeed;
varying float vA;
varying float vE;
varying float vT;
void main() {
  vec3 p = position;
  float t = uTime;
  // Fall and wrap inside a box centred on the camera.
  p.y -= t * uFall * (0.8 + aSeed.x * 0.4);
  p.x += sin(t * 0.7 + aSeed.y * 30.0) * uSway + t * uSway * 0.6;
  p.z += cos(t * 0.5 + aSeed.z * 30.0) * uSway;
  // Streak lines: the second vertex of each pair sits a little above the first (rain).
  p.y += aSeed.w * uStreak;
  vec3 rel = mod(p - uCam + ${BOX / 2}.0, ${BOX}.0) - ${BOX / 2}.0;
  vec3 wp = uCam + rel;
  vA = 1.0 - smoothstep(${BOX * 0.32}, ${BOX / 2}.0, length(rel));
  vE = step(0.93, aSeed.y);
  // Glint kind: each speck blinks on its own beat (sharp, mostly dark) like sun on fresh snow.
  vT = uTwinkle > 0.5 ? pow(max(0.0, sin(t * (1.5 + aSeed.x * 2.5) + aSeed.z * 60.0)), 8.0) : 1.0;
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = uSize * uScale / max(1.0, -mvPosition.z);
  #include <fog_vertex>
}`;
const FS = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uMap;
uniform vec3 uColor;
uniform vec3 uEmber;
uniform float uAlpha;
uniform float uPoints;
varying float vA;
varying float vE;
varying float vT;
void main() {
  float m = uPoints > 0.5 ? texture2D(uMap, gl_PointCoord).a : 1.0;
  vec3 col = mix(uColor, uEmber, vE);
  float a = m * vA * uAlpha * vT;
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

type Kind = { twinkle?: boolean; fall: number; sway: number; size: number; color: string; ember: string; alpha: number; streak: number; points: boolean; n: number };
const KINDS: Record<"snow" | "rain" | "ash" | "glint", Kind> = {
  glint: { twinkle: true, fall: 0.06, sway: 0.15, size: 0.34, color: "#8fd3ff", ember: "#ffe9a0", alpha: 1, streak: 0, points: true, n: 500 },
  snow: { fall: 2.2, sway: 0.9, size: 0.32, color: "#ffffff", ember: "#ffffff", alpha: 0.9, streak: 0, points: true, n: 1400 },
  rain: { fall: 19, sway: 0.1, size: 0, color: "#b8c8d8", ember: "#b8c8d8", alpha: 0.42, streak: 0.9, points: false, n: 1600 },
  ash: { fall: 0.8, sway: 1.4, size: 0.22, color: "#5a504a", ember: "#ff8a30", alpha: 0.85, streak: 0, points: true, n: 900 },
};

function makeGeo(k: Kind, lite: boolean) {
  const n = Math.round(k.n * (lite ? 0.5 : 1));
  const per = k.points ? 1 : 2;
  const pos = new Float32Array(n * per * 3);
  const seed = new Float32Array(n * per * 4);
  let r = 7;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const x = rnd() * BOX;
    const y = rnd() * BOX;
    const z = rnd() * BOX;
    const a = rnd();
    const b = rnd();
    const c = rnd();
    for (let j = 0; j < per; j++) {
      const o = i * per + j;
      pos.set([x, y, z], o * 3);
      seed.set([a, b, c, j], o * 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  return g;
}

function Fall({ kind }: { kind: "snow" | "rain" | "ash" | "glint" }) {
  const k = KINDS[kind];
  const lite = live.quality === "low";
  const geo = useDisposable(() => makeGeo(k, lite), [lite]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([
          THREE.UniformsLib.fog,
          {
            uTime: { value: 0 },
            uCam: { value: new THREE.Vector3() },
            uFall: { value: k.fall },
            uSway: { value: k.sway },
            uSize: { value: k.size },
            uScale: { value: 600 },
            uStreak: { value: k.streak },
            uTwinkle: { value: k.twinkle ? 1 : 0 },
            uMap: { value: null },
            uColor: { value: new THREE.Color(k.color) },
            uEmber: { value: new THREE.Color(k.ember) },
            uAlpha: { value: 0 },
            uPoints: { value: k.points ? 1 : 0 },
          },
        ]),
        vertexShader: VS,
        fragmentShader: FS,
        transparent: true,
        depthWrite: false,
        fog: true,
      }),
    [k],
  );
  mat.uniforms.uMap!.value = softDot();
  const ref = useRef<THREE.Object3D>(null);
  useFrame(({ clock, camera, size }) => {
    const w = live.realm === "surface" && !live.house && !live.dungeon ? climateNow[kind === "ash" ? "volcano" : kind === "glint" ? "snow" : kind] : 0;
    if (ref.current) ref.current.visible = w > 0.04;
    if (w <= 0.04) return;
    mat.uniforms.uTime!.value = clock.elapsedTime;
    (mat.uniforms.uCam!.value as THREE.Vector3).copy(camera.position);
    mat.uniforms.uScale!.value = size.height;
    mat.uniforms.uAlpha!.value = k.alpha * Math.min(1, (w - 0.04) * 1.6);
  });
  return k.points ? (
    <points ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />
  ) : (
    <lineSegments ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />
  );
}

export function WeatherFx() {
  return (
    <>
      <Fall kind="snow" />
      <Fall kind="rain" />
      <Fall kind="ash" />
      <Fall kind="glint" />
    </>
  );
}
