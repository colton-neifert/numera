import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { atmo, gfxLevel } from "./atmo";
import { stormLook } from "../stormState";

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
  uniform vec2 uRes; uniform float uStorm; uniform float uFlash; uniform mat4 uInvProj; uniform mat4 uInvView;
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
    // Look pass 2 (Payton: "night with a realistic moon"). Run 310 (Payton 11-24: realistic night, realistic moon and
    // sky, painterly not photoreal): a moonlit navy sky that is brighter low on the horizon and brightest under the
    // moon, a cratered moon with a soft corona, a fine starfield that fades near the moon, and moonlit clouds.
    float night = smoothstep(0.35, 0.82, uDusk);
    float upN = max(d.y, 0.0);
    vec3 moonDir = normalize(vec3(0.981, 0.087, 0.172)); // MOON_DIR (WorldCanvas night key); look pass 3f: ~5 deg up in the east, over the low skyline: the default chase frame top is only +7..+12 deg (pitch -18..-13, fov 50), and at 7 deg the disc was cut by the edge
    float md = dot(d, moonDir);
    float ang = sqrt(max(0.0, 2.0 - 2.0 * md)); // ~angle (rad) from the moon
    float mAz = max(dot(normalize(d.xz + vec2(0.0001)), normalize(moonDir.xz)), 0.0);
    // Deep navy overhead, steel blue near the horizon, a pale moonlit glow on the horizon under the moon.
    vec3 nGrad = mix(vec3(0.07, 0.095, 0.18), vec3(0.008, 0.016, 0.052), pow(smoothstep(0.0, 0.75, upN), 0.62));
    nGrad += vec3(0.08, 0.1, 0.16) * pow(mAz, 5.0) * exp(-upN * 4.0);
    sky = mix(sky, nGrad, night * 0.9 * smoothstep(-0.05, 0.05, d.y));
    // Moon glare: a broad aureole that lifts the sky around the moon and washes the stars out near it.
    float aure = exp(-ang * 6.0);
    sky += vec3(0.1, 0.13, 0.22) * aure * night * 0.55;
    float glare = smoothstep(0.05, 0.5, ang);
    // A soft, mottled milky band.
    vec3 bandN = normalize(vec3(0.35, 0.25, 0.9));
    float band = exp(-pow(dot(d, bandN) / 0.17, 2.0));
    vec2 bp = vec2(atan(d.z, d.x) * 3.0, d.y * 6.0);
    float bandTex = smoothstep(0.25, 0.85, fbm(bp * 1.7)) * (0.6 + 0.4 * noise(bp * 6.0));
    float bandDark = smoothstep(0.55, 0.75, noise(bp * 2.3 + 4.0)); // dust lanes
    sky += vec3(0.13, 0.13, 0.2) * band * bandTex * (1.0 - bandDark * 0.6) * night * smoothstep(0.05, 0.35, d.y) * glare * 0.6;
    // Stars: three layers (dense faint dust, ordinary stars, a few bright ones), small soft points, gentle twinkle.
    for (int L = 0; L < 3; L++) {
      float sc = L == 0 ? 1.0 : (L == 1 ? 2.3 : 3.6);
      vec2 sp = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0))) * vec2(180.0, 110.0) * sc;
      vec2 cell = floor(sp);
      float h = hash(cell + float(L) * 37.0);
      vec2 ctr = vec2(0.3) + 0.4 * vec2(hash(cell + 17.3), hash(cell + 41.9));
      float rad = L == 0 ? 0.13 : (L == 1 ? 0.1 : 0.12);
      float pt = smoothstep(rad, 0.0, length(fract(sp) - ctr));
      float tw = 0.75 + 0.25 * sin(uTime * (1.3 + h * 2.5) + h * 40.0);
      float thr = L == 0 ? 0.982 : (L == 1 ? 0.95 : 0.9);
      float star = smoothstep(thr, thr + 0.012, h) * pt * tw * night * smoothstep(0.04, 0.3, d.y) * glare;
      vec3 sc3 = mix(vec3(0.72, 0.8, 1.0), vec3(1.0, 0.88, 0.74), hash(cell + 3.1));
      sky += sc3 * star * (L == 0 ? 1.15 : (L == 1 ? 0.55 : 0.32 + band * 0.4)) * (1.0 + band * 0.6);
    }
    // The moon: a ~3.4 deg disc with maria (dark seas), small rimmed craters, fine mottling and limb darkening.
    float R = 0.0295;
    vec3 mx = normalize(cross(moonDir, vec3(0.0, 1.0, 0.0)));
    vec3 my = cross(mx, moonDir);
    vec2 mp = vec2(dot(d, mx), dot(d, my)) / R;
    float mr = length(mp);
    float disc = 0.0;
    if (md > 0.0) {
      disc = 1.0 - smoothstep(0.955, 1.0, mr);
      float limb = sqrt(max(0.0, 1.0 - mr * mr));
      float seas = 0.0;
      seas += 1.0 - smoothstep(0.16, 0.44, length((mp - vec2(-0.26, 0.24)) * vec2(1.0, 1.25)));
      seas += (1.0 - smoothstep(0.1, 0.34, length(mp - vec2(0.2, 0.34)))) * 0.85;
      seas += (1.0 - smoothstep(0.08, 0.3, length(mp - vec2(0.03, -0.28)))) * 0.7;
      seas += (1.0 - smoothstep(0.05, 0.22, length(mp - vec2(0.44, -0.06)))) * 0.65;
      seas += (1.0 - smoothstep(0.06, 0.26, length(mp - vec2(-0.46, -0.18)))) * 0.5;
      seas *= 0.75 + 0.5 * noise(mp * 5.0 + 3.0);
      float crat = 0.0;
      float rims = 0.0;
      for (int i = 0; i < 9; i++) {
        float fi = float(i);
        vec2 cp = vec2(hash(vec2(fi, 2.7)), hash(vec2(fi, 8.1))) * 1.5 - 0.75;
        float cr = 0.05 + 0.09 * hash(vec2(fi, 5.3));
        float cd = length(mp - cp) / cr;
        crat += (1.0 - smoothstep(0.6, 1.0, cd)) * 0.55;
        rims += smoothstep(0.75, 1.0, cd) * (1.0 - smoothstep(1.0, 1.25, cd));
      }
      // Tycho-like bright crater with faint rays in the south.
      vec2 ty = mp - vec2(-0.12, -0.6);
      float tyd = length(ty);
      float rays = pow(abs(sin(atan(ty.y, ty.x) * 7.0)), 18.0) * exp(-tyd * 3.5) * 0.35;
      float mott = noise(mp * 11.0) * 0.6 + noise(mp * 23.0) * 0.4;
      vec3 moonC = vec3(0.93, 0.93, 0.87);
      moonC *= 1.0 - clamp(seas, 0.0, 1.0) * 0.34;
      moonC *= 1.0 - crat * 0.22 + rims * 0.12;
      moonC *= 0.9 + 0.16 * mott;
      moonC += vec3(0.08) * (rays + (1.0 - smoothstep(0.0, 0.08, tyd)));
      moonC *= 0.66 + 0.34 * limb;
      sky = mix(sky, moonC * 1.05, disc * night);
      // Corona: a tight bright ring of light hugging the disc and a wider soft cool glow.
      float o = max(mr - 1.0, 0.0);
      float glow = exp(-o * 0.6) * 0.16 + exp(-o * 2.6) * 0.3;
      sky += vec3(0.58, 0.64, 0.86) * glow * (1.0 - disc) * night;
    }
    // Moonlit clouds: a few soft drifting banks. Dark blue-grey bodies hide the stars; the sides toward the moon and
    // anything near it catch a silver edge.
    if (d.y > 0.015) {
      vec2 cpN = d.xz / (d.y + 0.12) * 0.85;
      float cN = clouds(cpN * 0.8 + vec2(9.0, -3.0));
      cN = smoothstep(0.08, 0.9, cN);
      if (cN > 0.002) {
        vec2 toMoon = normalize(moonDir.xz) * 0.3;
        float litN = clamp(cN - smoothstep(0.08, 0.9, clouds((cpN + toMoon) * 0.8 + vec2(9.0, -3.0))) * 0.9 + 0.35, 0.0, 1.0);
        float nearMoon = exp(-ang * 4.0);
        vec3 body = vec3(0.05, 0.065, 0.11);
        vec3 silver = vec3(0.42, 0.47, 0.6) * (0.25 + 1.6 * nearMoon);
        vec3 ccN = mix(body, silver, litN * (0.45 + 0.55 * nearMoon));
        ccN = mix(ccN, nGrad * 1.3, (1.0 - smoothstep(0.02, 0.3, d.y)) * 0.45);
        float aN = cN * smoothstep(0.015, 0.08, d.y) * night * 0.82;
        // Thin edges over the moon let it glow through.
        aN *= 1.0 - disc * (1.0 - smoothstep(0.3, 0.8, cN)) * 0.8;
        sky = mix(sky, ccN, aN);
      }
    }
    // Low cloud heaps along the horizon as soft dark moonlit silhouettes with pale tops.
    if (d.y > 0.02 && d.y < 0.5) {
      float hlN;
      float hcN = heaps(d, hlN);
      if (hcN > 0.001) {
        vec3 hN = mix(vec3(0.045, 0.06, 0.1), vec3(0.2, 0.24, 0.34) * (0.6 + 1.2 * pow(mAz, 4.0)), smoothstep(0.35, 1.0, hlN));
        sky = mix(sky, hN, hcN * 0.7 * night);
      }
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
    // NUM-87 SKY_SEAMS: each octave is turned ~37 deg (and shifted) so the value-noise lattice never lines up into squares.
    const mat2 R = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < ${oct}; i++) { v += a * noise(p); p = R * p * 2.03 + vec2(17.0, 9.0); a *= 0.5; }
    return v;
  }
  // Look pass 2: big soft cumulus. Broad billows with a lumpy top, bright sunlit side, cool blue-grey underside.
  float clouds(vec2 p){
    float base = fbm(p * 0.32 + vec2(uTime * 0.005, 0.0));
    float detail = fbm(p * 1.35 - vec2(uTime * 0.009, uTime * 0.003));
    return smoothstep(0.36, 0.8, base * 0.85 + detail * 0.3); // Run 311 SOFT_CLOUD: wider ramp so cloud edges feather out instead of cutting hard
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
    float c = smoothstep(0.0, 0.03, top - e) * smoothstep(base - 0.012, base + 0.03, e) * smoothstep(0.0, 0.02, h);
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
    vec3 sky = mix(uHorizon, uZenith, pow(smoothstep(0.0, mix(0.4, 0.82, uGlow), up), mix(0.6, 0.85, uGlow))); // Run 148 SKY_BLUE + 377b: by day, blue sooner above the horizon; at golden hour the gold holds higher so mid-sky does not flip lilac
    float sd = max(dot(d, uSunDir), 0.0);
    {
      // Run 377b SUNSET_EVENING: gold/amber burn around and below the low sun, hottest on the sun's
      // side. The old pink band at up~0.34 was winning and left oak-vista peach-lilac; mid-sky stays gold.
      // Off by day and at night (uGlow = 0).
      vec2 dh = normalize(d.xz + vec2(0.0001));
      vec2 sh = normalize(uSunDir.xz + vec2(0.0001));
      float az = max(dot(dh, sh), 0.0);
      float low = exp(-up * 1.7);
      vec3 burn = mix(vec3(0.96, 0.34, 0.06), vec3(1.0, 0.74, 0.22), az * az);
      sky = mix(sky, burn, uGlow * low * (0.84 + 0.16 * az));
      // Wide gold halo around the low sun (the disc itself is added below).
      sky += vec3(1.0, 0.64, 0.18) * pow(az, 3.2) * exp(-up * 1.9) * 0.72 * uGlow;
      // Amber shoulder instead of the lilac/pink band.
      float goldB = exp(-pow((up - 0.26) / 0.22, 2.0));
      sky = mix(sky, vec3(1.0, 0.6, 0.16), uGlow * goldB * (0.2 + 0.22 * az));
    }
    float day = 1.0 - uDusk;
    // Evening core stays yellow-white; the corona goes gold, not deep orange.
    vec3 sunC = mix(uSunColor, vec3(1.0, 0.82, 0.4), uGlow * 0.45);
    sky += sunC * (pow(sd, 5.0) * 0.6 + pow(sd, 24.0) * 1.05) * (0.35 + day * 0.65);
    // Brighter disc at glow — tight, not a huge bloom that blows out the frame.
    sky += mix(uSunColor, vec3(1.0, 0.96, 0.82), uGlow * 0.85) * smoothstep(0.99955 - uGlow * 0.0004, 0.9999, sd) * (3.0 * day * (1.0 - uGlow * 0.35) + uGlow * 2.4);
    sky = cloudDeck(sky, d, sd);
    sky = mix(sky, uHorizon, 1.0 - smoothstep(-0.08, 0.0, d.y));
    ${FRAG_NIGHT}
    // Run 494 STORM_SKY (NUM-65): while it rains the painted sky turns to a dark blue-grey storm deck, heavier overhead;
    // a lightning flash briefly lights it up pale blue-white.
    if (uStorm > 0.001) {
      float stormUp = clamp(d.y, 0.0, 1.0);
      vec3 stormC = mix(vec3(0.013, 0.016, 0.022), vec3(0.040, 0.049, 0.068), smoothstep(0.0, 0.55, stormUp)); // Run 495: darker slate horizon, top ~rgb(40,46,58)
      float lum = dot(sky, vec3(0.299, 0.587, 0.114));
      stormC *= 0.82 + 0.36 * lum; // keep a little of the cloud shading so the deck still reads as clouds
      sky = mix(sky, stormC, uStorm);
      sky = mix(sky, vec3(0.86, 0.9, 1.0), uFlash * 0.8);
    }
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
    vec3 sky = mix(uHorizon, uZenith, pow(smoothstep(0.0, mix(0.4, 0.82, uGlow), up), mix(0.6, 0.85, uGlow))); // Run 148 SKY_BLUE + 377b: by day, blue sooner above the horizon; at golden hour the gold holds higher so mid-sky does not flip lilac
    float sd = max(dot(d, uSunDir), 0.0);
    {
      // Run 377b SUNSET_EVENING: gold/amber burn around and below the low sun, hottest on the sun's
      // side. The old pink band at up~0.34 was winning and left oak-vista peach-lilac; mid-sky stays gold.
      // Off by day and at night (uGlow = 0).
      vec2 dh = normalize(d.xz + vec2(0.0001));
      vec2 sh = normalize(uSunDir.xz + vec2(0.0001));
      float az = max(dot(dh, sh), 0.0);
      float low = exp(-up * 1.7);
      vec3 burn = mix(vec3(0.96, 0.34, 0.06), vec3(1.0, 0.74, 0.22), az * az);
      sky = mix(sky, burn, uGlow * low * (0.84 + 0.16 * az));
      // Wide gold halo around the low sun (the disc itself is added below).
      sky += vec3(1.0, 0.64, 0.18) * pow(az, 3.2) * exp(-up * 1.9) * 0.72 * uGlow;
      // Amber shoulder instead of the lilac/pink band.
      float goldB = exp(-pow((up - 0.26) / 0.22, 2.0));
      sky = mix(sky, vec3(1.0, 0.6, 0.16), uGlow * goldB * (0.2 + 0.22 * az));
    }
    float day = 1.0 - uDusk;
    // Evening core stays yellow-white; the corona goes gold, not deep orange.
    vec3 sunC = mix(uSunColor, vec3(1.0, 0.82, 0.4), uGlow * 0.45);
    sky += sunC * (pow(sd, 5.0) * 0.6 + pow(sd, 24.0) * 1.05) * (0.35 + day * 0.65);
    // Brighter disc at glow — tight, not a huge bloom that blows out the frame.
    sky += mix(uSunColor, vec3(1.0, 0.96, 0.82), uGlow * 0.85) * smoothstep(0.99955 - uGlow * 0.0004, 0.9999, sd) * (3.0 * day * (1.0 - uGlow * 0.35) + uGlow * 2.4);
    sky = cloudDeck(sky, d, sd);
    sky = mix(sky, uHorizon, 1.0 - smoothstep(-0.08, 0.0, d.y));
    ${FRAG_NIGHT}
    // Run 494 STORM_SKY (NUM-65): while it rains the painted sky turns to a dark blue-grey storm deck, heavier overhead;
    // a lightning flash briefly lights it up pale blue-white.
    if (uStorm > 0.001) {
      float stormUp = clamp(d.y, 0.0, 1.0);
      vec3 stormC = mix(vec3(0.013, 0.016, 0.022), vec3(0.040, 0.049, 0.068), smoothstep(0.0, 0.55, stormUp)); // Run 495: darker slate horizon, top ~rgb(40,46,58)
      float lum = dot(sky, vec3(0.299, 0.587, 0.114));
      stormC *= 0.82 + 0.36 * lum; // keep a little of the cloud shading so the deck still reads as clouds
      sky = mix(sky, stormC, uStorm);
      sky = mix(sky, vec3(0.86, 0.9, 1.0), uFlash * 0.8);
    }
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
          uStorm: { value: 0 },
          uFlash: { value: 0 },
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
    // NUM-93 SPLIT_SKY (Kal t1487u): centre the dome and set the view matrices per draw from whichever camera is
    // rendering, so one player turning never spins the other split-screen half's sky.
    const dome = mesh.current;
    if (dome && dome.userData.obr !== mat) {
      dome.userData.obr = mat;
      dome.onBeforeRender = (_r, _s, cam) => {
        dome.position.copy(cam.position);
        dome.updateMatrixWorld();
        mat.uniforms.uInvProj.value.copy(cam.projectionMatrixInverse);
        mat.uniforms.uInvView.value.copy(cam.matrixWorld);
      };
    }
    mat.uniforms.uTime.value = clock.elapsedTime;
    mat.uniforms.uDusk.value = atmo.dusk;
    mat.uniforms.uStorm.value = stormLook.k;
    mat.uniforms.uFlash.value = stormLook.flash;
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
