import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "../live";
import { softDot } from "../softDot";
import { useDisposable } from "../useDisposable";
import { climateNow } from "./climate";
import { RainDrops } from "../rainImpact";
import { RainSplats, rainSurfaces } from "../RainSplats";
import { rainOutdoors } from "../rainSurface";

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

const MARSH_VS = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute float aFade;
varying float vA;
void main() {
  vA = aFade;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const MARSH_FS = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform vec3 uColor;
uniform float uAlpha;
varying float vA;
void main() {
  float a = vA * uAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** World-anchored marsh rain: each streak ends where it actually meets the ground, water or a roof. */
function MarshRain() {
  const k = KINDS.rain;
  const lite = live.quality === "low";
  const fx = useMemo(() => {
    const n = Math.round(k.n * (lite ? 0.5 : 1));
    const drops = new RainDrops({
      count: n, box: BOX, height: 32,
      minSpeed: k.fall * 0.8, maxSpeed: k.fall * 1.2,
      windX: 0.025, windZ: 0.01,
      minLen: k.streak, maxLen: k.streak,
    }, rainSurfaces());
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage);
    const fade = new THREE.BufferAttribute(new Float32Array(n * 2), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", pos);
    geo.setAttribute("aFade", fade);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uColor: { value: new THREE.Color(k.color) },
        uAlpha: { value: 0 },
      }]),
      vertexShader: MARSH_VS, fragmentShader: MARSH_FS,
      transparent: true, depthWrite: false, fog: true,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.name = "marsh-rain";
    lines.frustumCulled = false;
    lines.renderOrder = 5;
    lines.visible = false;
    return { drops, geo, pos, fade, mat, lines };
  }, [k, lite]);
  useEffect(() => () => {
    fx.geo.dispose();
    fx.mat.dispose();
  }, [fx]);
  const active = useRef(false);
  useFrame(({ camera }, raw) => {
    const dt = Math.min(0.05, Math.max(0, raw));
    const outdoor = rainOutdoors() && live.realm === "surface";
    const w = outdoor ? climateNow.rain : 0;
    const on = w > 0.04;
    fx.lines.visible = on;
    if (!on) {
      if (outdoor) {
        fx.drops.pool.step(dt);
        if (active.current && fx.drops.pool.count === 0) {
          fx.drops.reset();
          active.current = false;
        }
      } else {
        fx.drops.reset();
        active.current = false;
      }
      return;
    }
    active.current = true;
    const c = camera.position;
    const d = fx.drops;
    d.step(dt, c.x, c.z, c.x, c.y, c.z);
    fx.mat.uniforms.uAlpha!.value = k.alpha * Math.min(1, (w - 0.04) * 1.6);
    const p = fx.pos.array as Float32Array;
    const f = fx.fade.array as Float32Array;
    for (let i = 0; i < d.options.count; i++) {
      const x = d.x[i]!, y = d.y[i]!, z = d.z[i]!;
      const o = i * 6;
      const len = d.len[i]!;
      p[o] = x; p[o + 1] = y; p[o + 2] = z;
      p[o + 3] = x - d.options.windX * len;
      p[o + 4] = y + len;
      p[o + 5] = z - d.options.windZ * len;
      const dist = Math.sqrt((x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2);
      f[i * 2] = f[i * 2 + 1] = 1 - THREE.MathUtils.smoothstep(dist, BOX * 0.32, BOX / 2);
    }
    fx.pos.needsUpdate = true;
    fx.fade.needsUpdate = true;
  });
  return (
    <>
      <primitive object={fx.lines} />
      <RainSplats pool={fx.drops.pool} />
    </>
  );
}


export function WeatherFx() {
  return (
    <>
      <Fall kind="snow" />
      <MarshRain />
      <Fall kind="ash" />
      <Fall kind="glint" />
    </>
  );
}
