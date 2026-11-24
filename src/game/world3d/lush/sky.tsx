import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { atmo, gfxLevel } from "./atmo";

const VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG_HEAD = /* glsl */ `
  uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uHorizon; uniform vec3 uZenith;
  uniform vec3 uCloud; uniform vec3 uShade; uniform float uTime; uniform float uDusk; uniform float uGlow;
  uniform vec2 uRes; uniform mat4 uInvProj; uniform mat4 uInvView;
  varying vec3 vDir;
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec3 skyDir() {
    vec2 ndc = gl_FragCoord.xy / max(uRes, vec2(1.0)) * 2.0 - 1.0;
    vec4 view = uInvProj * vec4(ndc, 1.0, 1.0);
    vec3 dirV = view.xyz / max(abs(view.w), 0.0001);
    vec3 world = (uInvView * vec4(dirV, 0.0)).xyz;
    float len2 = dot(world, world);
    if (len2 < 1e-5) return normalize(vDir);
    return normalize(world);
  }
`;

const FRAG_NIGHT = /* glsl */ `
  if (uDusk > 0.35) {
    // Look pass 2 (Payton: "night with a realistic moon"; reference: deep blue-purple night, big glowing moon).
    float night = smoothstep(0.35, 0.82, uDusk);
    float upN = max(d.y, 0.0);
    // Deep violet-blue overhead, a faint purple glow low on the horizon.
    vec3 nGrad = mix(vec3(0.11, 0.09, 0.2), vec3(0.012, 0.016, 0.06), pow(smoothstep(0.0, 0.7, upN), 0.7));
    sky = mix(sky, nGrad, night * 0.85 * smoothstep(-0.05, 0.05, d.y));
    // A soft milky band of faint light across the sky.
    vec3 bandN = normalize(vec3(0.35, 0.25, 0.9));
    float band = exp(-pow(dot(d, bandN) / 0.16, 2.0));
    float bandTex = 0.55 + 0.45 * sin(d.x * 23.0 + d.z * 17.0) * sin(d.y * 31.0 - d.x * 9.0);
    sky += vec3(0.16, 0.15, 0.26) * band * bandTex * night * smoothstep(0.05, 0.35, d.y) * 0.5;
    // Stars: two layers (many faint, a few bright), each a small soft point in its cell, gently twinkling.
    for (int L = 0; L < 2; L++) {
      float sc = L == 0 ? 1.0 : 2.3;
      vec2 sp = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0))) * vec2(180.0, 110.0) * sc;
      vec2 cell = floor(sp);
      float h = hash(cell + float(L) * 37.0);
      vec2 ctr = vec2(0.3) + 0.4 * vec2(hash(cell + 17.3), hash(cell + 41.9));
      float rad = L == 0 ? 0.13 : 0.1;
      float pt = smoothstep(rad, 0.0, length(fract(sp) - ctr));
      float tw = 0.6 + 0.4 * hash(vec2(h, floor(uTime * 2.2 + h * 9.0)));
      float thr = L == 0 ? 0.982 : 0.955;
      float star = smoothstep(thr, thr + 0.012, h) * pt * tw * night * smoothstep(0.04, 0.3, d.y);
      vec3 sc3 = mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.9, 0.78), hash(cell + 3.1));
      sky += sc3 * star * (L == 0 ? 1.1 : 0.5) * (1.0 + band * 0.6);
    }
    // The moon: a big disc (~3.4 deg) with darker seas, limb darkening, a soft wide glow and a tight bright halo.
    vec3 moonDir = normalize(vec3(0.981, 0.087, 0.172)); // MOON_DIR (WorldCanvas night key); look pass 3f: ~5 deg up in the east, over the low skyline: the default chase frame top is only +7..+12 deg (pitch -18..-13, fov 50), and at 7 deg the disc was cut by the edge
    float md = dot(d, moonDir);
    float R = 0.0295;
    vec3 mx = normalize(cross(moonDir, vec3(0.0, 1.0, 0.0)));
    vec3 my = cross(mx, moonDir);
    vec2 mp = vec2(dot(d, mx), dot(d, my)) / R;
    float mr = length(mp);
    if (md > 0.0) {
      float disc = smoothstep(1.0, 0.965, mr);
      float limb = sqrt(max(0.0, 1.0 - mr * mr));
      float seas = 0.0;
      seas += smoothstep(0.42, 0.18, length(mp - vec2(-0.25, 0.22)));
      seas += smoothstep(0.34, 0.12, length(mp - vec2(0.22, 0.32))) * 0.8;
      seas += smoothstep(0.3, 0.1, length(mp - vec2(0.05, -0.3))) * 0.7;
      seas += smoothstep(0.22, 0.05, length(mp - vec2(0.42, -0.08))) * 0.6;
      float grain = hash(floor(mp * 14.0)) * 0.08;
      vec3 moonC = vec3(0.98, 0.97, 0.9) * (1.0 - clamp(seas, 0.0, 1.0) * 0.32 - grain) * (0.62 + 0.38 * limb);
      sky = mix(sky, moonC * 1.25, disc * night);
      float glow = exp(-max(mr - 1.0, 0.0) * 0.55) * 0.18 + exp(-max(mr - 1.0, 0.0) * 3.0) * 0.28;
      sky += vec3(0.55, 0.6, 0.85) * glow * (1.0 - disc) * night;
    }
  }
`;

const CLOUDS = (oct: number) => /* glsl */ `
  float noise(vec2 p){
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
  }
  float fbm(vec2 p){
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < ${oct}; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.0, 9.0); a *= 0.5; }
    return v;
  }
  // Look pass 2: big soft cumulus. Broad billows with a lumpy top, bright sunlit side, cool blue-grey underside.
  float clouds(vec2 p){
    float base = fbm(p * 0.32 + vec2(uTime * 0.005, 0.0));
    float detail = fbm(p * 1.35 - vec2(uTime * 0.009, uTime * 0.003));
    return smoothstep(0.43, 0.74, base * 0.85 + detail * 0.3);
  }
  // Look pass 3: a ring of big cumulus heaps standing on the horizon (flat grey bases, sunlit billowing tops), so
  // clouds show in ordinary third-person frames that only see the lowest ~20 degrees of sky.
  float heaps(vec3 d, out float lit){
    float e = d.y;
    vec2 ring = normalize(d.xz + 1e-4);
    float big = fbm(ring * 2.4 + vec2(uTime * 0.0015, 5.0));
    float h = max(0.0, big - 0.36) * 0.9;
    float base = 0.07 + 0.04 * noise(ring * 6.0 + 3.0);
    float rough = fbm(vec2(ring.x * 21.0 + ring.y * 9.0, e * 46.0) + ring * 11.0);
    float top = base + h * (0.7 + 0.6 * rough);
    float c = smoothstep(0.0, 0.01, top - e) * smoothstep(base - 0.006, base + 0.012, e) * smoothstep(0.0, 0.02, h);
    lit = clamp((e - base) / max(0.012, top - base), 0.0, 1.0);
    return c;
  }
  vec3 cloudDeck(vec3 sky, vec3 d, float sd){
    float nightK = 1.0 - smoothstep(0.2, 0.55, uDusk);
    if (d.y > 0.02 && d.y < 0.5) {
      float hl;
      float hc = heaps(d, hl);
      if (hc > 0.001) {
        vec3 hs = mix(uShade, vec3(0.6, 0.66, 0.78), 0.5 * (1.0 - uGlow));
        vec3 hcc = mix(hs, uCloud * 1.06, smoothstep(0.05, 0.85, hl));
        hcc += uSunColor * pow(sd, 3.0) * 0.45 * hl;
        hcc = mix(hcc, uHorizon, 0.3);
        sky = mix(sky, hcc, hc * 0.95 * nightK);
      }
    }
    if (d.y <= 0.015) return sky;
    vec2 cp = d.xz / (d.y + 0.12) * 0.85;
    float c = clouds(cp);
    if (c <= 0.001) return sky;
    vec2 toSun = normalize(uSunDir.xz + 0.0001) * 0.3;
    float lit = clamp(c - clouds(cp + toSun) * 0.9 + 0.5, 0.0, 1.0);
    vec3 shade = mix(uShade, vec3(0.55, 0.62, 0.74), 0.5 * (1.0 - uGlow));
    vec3 cc = mix(shade, uCloud * 1.05, lit);
    cc += uSunColor * pow(sd, 4.0) * 0.5 * lit;
    // Aerial perspective: low clouds melt into the horizon haze.
    float far = 1.0 - smoothstep(0.02, 0.35, d.y);
    cc = mix(cc, uHorizon, far * 0.4);
    float horizonFade = smoothstep(0.02, 0.1, d.y);
    float nightCut = 1.0 - smoothstep(0.2, 0.55, uDusk);
    return mix(sky, cc, c * horizonFade * 0.92 * nightCut);
  }
`;

const FRAG_LOW = /* glsl */ `
  ${FRAG_HEAD}
  ${CLOUDS(3)}
  void main() {
    vec3 d = skyDir();
    float up = max(d.y, 0.0);
    vec3 sky = mix(uHorizon, uZenith, pow(smoothstep(0.0, mix(0.4, 0.62, uGlow), up), mix(0.6, 0.7, uGlow))); // Run 148 SKY_BLUE: blue sooner above the horizon (was 0.62 / 0.7: a pale cream sky in the usual view); golden hour (uGlow) keeps the old wide band so the sunset pink is not squeezed
    float sd = max(dot(d, uSunDir), 0.0);
    {
      // Golden hour: an orange horizon that burns hottest under the sun, a pink band above it fading
      // into the violet-blue zenith. Off by day and at night (uGlow = 0).
      vec2 dh = normalize(d.xz + vec2(0.0001));
      vec2 sh = normalize(uSunDir.xz + vec2(0.0001));
      float az = max(dot(dh, sh), 0.0);
      float low = exp(-up * 6.5);
      vec3 burn = mix(vec3(0.9, 0.24, 0.07), vec3(1.0, 0.48, 0.12), az * az);
      sky = mix(sky, burn, uGlow * low * (0.55 + 0.45 * az));
      float pinkB = exp(-pow((up - 0.2) / 0.13, 2.0));
      sky = mix(sky, vec3(0.66, 0.2, 0.34), uGlow * pinkB * (0.42 + 0.2 * az));
    }
    float day = 1.0 - uDusk;
    vec3 sunC = mix(uSunColor, vec3(1.0, 0.42, 0.1), uGlow * 0.8);
    sky += sunC * (pow(sd, 6.0) * 0.38 + pow(sd, 48.0) * 0.55) * (0.35 + day * 0.65);
    sky += mix(uSunColor, vec3(1.0, 0.5, 0.16), uGlow) * smoothstep(0.9994 - uGlow * 0.0012, 0.9998 - uGlow * 0.0009, sd) * (3.0 * day * (1.0 - uGlow * 0.75) + uGlow * 0.6);
    sky = cloudDeck(sky, d, sd);
    sky = mix(sky, uHorizon, smoothstep(0.0, -0.08, d.y));
    ${FRAG_NIGHT}
    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const FRAG_HIGH = /* glsl */ `
  ${FRAG_HEAD}
  ${CLOUDS(5)}
  void main() {
    vec3 d = skyDir();
    float up = max(d.y, 0.0);
    vec3 sky = mix(uHorizon, uZenith, pow(smoothstep(0.0, mix(0.4, 0.62, uGlow), up), mix(0.6, 0.7, uGlow))); // Run 148 SKY_BLUE: blue sooner above the horizon (was 0.62 / 0.7: a pale cream sky in the usual view); golden hour (uGlow) keeps the old wide band so the sunset pink is not squeezed
    float sd = max(dot(d, uSunDir), 0.0);
    {
      // Golden hour: an orange horizon that burns hottest under the sun, a pink band above it fading
      // into the violet-blue zenith. Off by day and at night (uGlow = 0).
      vec2 dh = normalize(d.xz + vec2(0.0001));
      vec2 sh = normalize(uSunDir.xz + vec2(0.0001));
      float az = max(dot(dh, sh), 0.0);
      float low = exp(-up * 6.5);
      vec3 burn = mix(vec3(0.9, 0.24, 0.07), vec3(1.0, 0.48, 0.12), az * az);
      sky = mix(sky, burn, uGlow * low * (0.55 + 0.45 * az));
      float pinkB = exp(-pow((up - 0.2) / 0.13, 2.0));
      sky = mix(sky, vec3(0.66, 0.2, 0.34), uGlow * pinkB * (0.42 + 0.2 * az));
    }
    float day = 1.0 - uDusk;
    vec3 sunC = mix(uSunColor, vec3(1.0, 0.42, 0.1), uGlow * 0.8);
    sky += sunC * (pow(sd, 6.0) * 0.38 + pow(sd, 48.0) * 0.55) * (0.35 + day * 0.65);
    sky += mix(uSunColor, vec3(1.0, 0.5, 0.16), uGlow) * smoothstep(0.9994 - uGlow * 0.0012, 0.9998 - uGlow * 0.0009, sd) * (3.0 * day * (1.0 - uGlow * 0.75) + uGlow * 0.6);
    sky = cloudDeck(sky, d, sd);
    sky = mix(sky, uHorizon, smoothstep(0.0, -0.08, d.y));
    ${FRAG_NIGHT}
    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Painted sky. Low gfx draws a 3-octave cloud deck (look pass 2), high a 5-octave one. */
export function LushSky() {
  const mesh = useRef<THREE.Mesh>(null);
  const { gl, camera, size } = useThree();
  const high = gfxLevel(gl) === "high";
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        uniforms: {
          uSunDir: { value: atmo.sunDir },
          uSunColor: { value: atmo.sunColor },
          uHorizon: { value: atmo.horizon },
          uZenith: { value: atmo.zenith },
          uCloud: { value: atmo.cloud },
          uShade: { value: atmo.cloudShade },
          uTime: { value: 0 },
          uDusk: { value: 0 },
          uGlow: { value: 0 },
          uRes: { value: new THREE.Vector2(1, 1) },
          uInvProj: { value: new THREE.Matrix4() },
          uInvView: { value: new THREE.Matrix4() },
        },
        vertexShader: VERT,
        fragmentShader: high ? FRAG_HIGH : FRAG_LOW,
      }),
    [high],
  );
  useFrame(({ camera, clock }) => {
    if (mesh.current) mesh.current.position.copy(camera.position);
    mat.uniforms.uTime.value = clock.elapsedTime;
    mat.uniforms.uDusk.value = atmo.dusk;
    mat.uniforms.uGlow.value = atmo.glow;
    mat.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
    mat.uniforms.uInvView.value.copy(camera.matrixWorld);
    const pr = gl.getPixelRatio();
    mat.uniforms.uRes.value.set(Math.max(1, size.width * pr), Math.max(1, size.height * pr));
  });
  return (
    <mesh ref={mesh} material={mat} renderOrder={-1000} frustumCulled={false}>
      <sphereGeometry args={high ? [2000, 48, 32] : [2000, 36, 24]} />
    </mesh>
  );
}

/**
 * Run 277: Payton asked to take away the fake cartoony puffy mesh clouds and keep the
 * painted realistic sky behind them. This export stays so WorldCanvas can still mount
 * it; it draws nothing at any time of day. Sunset colour, shader stars, and the fbm
 * cloud deck in LushSky are unchanged.
 */
export function LowPolyClouds() {
  return null;
}
