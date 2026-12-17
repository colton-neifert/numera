import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "../live";
import { softDot } from "../softDot";
import { useDisposable } from "../useDisposable";
import { blendMotes, weatherZoneNow, type MoteLook } from "./weatherZoneRules";

/**
 * Run 538 WEATHER_ZONES particles: one lightweight Points draw of drifting air motes that wraps round the camera.
 * The look (colour, size, drift, wind, ground-hugging sand wisps, twinkle) is blended every frame from the eased
 * zone weights in weatherZoneRules, so crossing a biome border fades one look into the next over ~2.5 s.
 *   meadow / valley : faint warm sunlit motes drifting on a light breeze
 *   coast           : pale sea-breeze specks streaming sideways
 *   forest / Hush   : soft green-gold pollen by day, blinking fireflies at night
 *   desert          : low golden sand wisps streaking along the wind
 * Snow and volcano fade this layer out: their falling snow, glints and ash/embers are already drawn by weatherFx.
 * All motion is in the vertex shader (no per-frame CPU loops). Low tier draws half as many.
 */
const BOX = 48;
const N = 760;

const VS = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
uniform float uTime;
uniform vec3 uCam;
uniform float uGroundY;
uniform float uFall;
uniform float uSway;
uniform vec2 uWind;
uniform float uLow;
uniform float uSize;
uniform float uScale;
uniform float uStreak;
uniform float uTwinkle;
attribute vec4 aSeed;
varying float vA;
varying float vT;
varying vec2 vDir;
void main() {
  vec3 p = position;
  float t = uTime;
  p.x += t * uWind.x + sin(t * 0.6 + aSeed.y * 30.0) * uSway;
  p.z += t * uWind.y + cos(t * 0.45 + aSeed.z * 30.0) * uSway;
  p.y -= t * uFall * (0.7 + aSeed.x * 0.6);
  p.y += sin(t * 0.8 + aSeed.w * 20.0) * 0.25;
  // Wrap inside a box centred on the camera.
  vec3 rel = mod(p - uCam + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
  // Sand wisps hug the ground: squash the vertical span and keep them just above the hero's ground.
  float lowY = uGroundY + 0.15 + aSeed.w * 1.5 + sin(t * 1.3 + aSeed.x * 12.0) * 0.2;
  vec3 wp = uCam + rel;
  wp.y = mix(wp.y, lowY, uLow);
  rel.y = wp.y - uCam.y;
  vA = 1.0 - smoothstep(${(BOX * 0.3).toFixed(1)}, ${(BOX * 0.5).toFixed(1)}, length(rel.xz));
  vA *= 1.0 - smoothstep(${(BOX * 0.35).toFixed(1)}, ${(BOX * 0.6).toFixed(1)}, abs(rel.y));
  float tw = pow(max(0.0, sin(t * (1.2 + aSeed.x * 2.2) + aSeed.z * 60.0)), 6.0);
  vT = mix(1.0, 0.15 + 0.85 * tw, uTwinkle);
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float dist = max(1.0, -mvPosition.z);
  // Fade motes that are very close to the camera so they never blob over the view.
  vA *= smoothstep(1.2, 3.5, dist);
  gl_PointSize = uSize * (1.0 + uStreak * 0.9) * uScale / dist;
  vDir = vec2(1.0, 0.0);
}`;
const FS = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uMap;
uniform vec3 uColor;
uniform float uAlpha;
uniform float uStreak;
varying float vA;
varying float vT;
varying vec2 vDir;
void main() {
  vec2 pc = gl_PointCoord - 0.5;
  // Streak: squash the round dot vertically so sand wisps read as thin low ribbons.
  pc.y *= 1.0 + uStreak * 3.2;
  float m = texture2D(uMap, pc + 0.5).a;
  if (abs(pc.y) > 0.5) m = 0.0;
  float a = m * vA * uAlpha * vT;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

function makeGeo(lite: boolean) {
  const n = Math.round(N * (lite ? 0.5 : 1));
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n * 4);
  let r = 11;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    pos.set([rnd() * BOX, rnd() * BOX, rnd() * BOX], i * 3);
    seed.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  return g;
}

function makeMat() {
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uCam: { value: new THREE.Vector3() },
        uGroundY: { value: 0 },
        uFall: { value: 0 },
        uSway: { value: 0.5 },
        uWind: { value: new THREE.Vector2() },
        uLow: { value: 0 },
        uSize: { value: 0.2 },
        uScale: { value: 600 },
        uStreak: { value: 0 },
        uTwinkle: { value: 0 },
        uMap: { value: null },
        uColor: { value: new THREE.Color("#fff3c4") },
        uAlpha: { value: 0 },
      },
    ]),
    vertexShader: VS,
    fragmentShader: FS,
    transparent: true,
    depthWrite: false,
    fog: true,
  });
  m.customProgramCacheKey = () => "weather-zones-538-motes";
  return m;
}

const look: MoteLook = { alpha: 0, color: [1, 1, 1], size: 0.2, fall: 0, sway: 0, windX: 0, windZ: 0, low: 0, twinkle: 0, streak: 0 };

export function WeatherZones() {
  const lite = live.quality === "low";
  const geo = useDisposable(() => makeGeo(lite), [lite]);
  const mat = useDisposable(() => makeMat(), []);
  const ref = useRef<THREE.Points>(null);
  useFrame(({ clock, camera, size }) => {
    const outdoor = live.realm === "surface" && !live.house && !live.dungeon;
    // The eased weights are stepped once a frame by weatherZoneAtmos (WorldCanvas, right after climateGrade).
    blendMotes(weatherZoneNow, live.night ? 0 : 1, look);
    const a = outdoor ? look.alpha : 0;
    if (ref.current) ref.current.visible = a > 0.015;
    if (a <= 0.015) return;
    mat.uniforms.uMap!.value = softDot();
    const u = mat.uniforms;
    u.uTime!.value = clock.elapsedTime;
    (u.uCam!.value as THREE.Vector3).copy(camera.position);
    u.uGroundY!.value = live.y;
    u.uScale!.value = size.height;
    u.uAlpha!.value = a;
    u.uSize!.value = look.size;
    u.uFall!.value = look.fall;
    u.uSway!.value = look.sway;
    (u.uWind!.value as THREE.Vector2).set(look.windX, look.windZ);
    u.uLow!.value = look.low;
    u.uTwinkle!.value = look.twinkle;
    u.uStreak!.value = look.streak;
    (u.uColor!.value as THREE.Color).setRGB(look.color[0], look.color[1], look.color[2]);
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />;
}
