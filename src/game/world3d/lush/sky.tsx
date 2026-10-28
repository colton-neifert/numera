import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { atmo, gfxLevel } from "./atmo";
import { useDisposable } from "../useDisposable";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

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
  if (uDusk > 0.35 && d.y > 0.22) {
    float night = smoothstep(0.35, 0.82, uDusk);
    vec2 sp = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0))) * vec2(36.0, 22.0);
    float h = hash(floor(sp));
    float tw = 0.55 + 0.45 * hash(vec2(h, floor(uTime * 2.2 + h * 9.0)));
    float star = smoothstep(0.994, 0.9992, h) * tw * night * smoothstep(0.22, 0.4, d.y);
    sky += vec3(0.9, 0.94, 1.0) * star * 0.7;
    vec3 moonDir = normalize(vec3(0.42, 0.72, -0.48));
    float md = max(dot(d, moonDir), 0.0);
    float disc = smoothstep(0.9986, 0.9995, md);
    float halo = pow(md, 64.0) * 0.12;
    sky += vec3(0.96, 0.97, 0.9) * disc * night;
    sky += vec3(0.42, 0.5, 0.72) * halo * night;
  }
`;

const FRAG_LOW = /* glsl */ `
  ${FRAG_HEAD}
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
    sky = mix(sky, uHorizon, smoothstep(0.0, -0.08, d.y));
    ${FRAG_NIGHT}
    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const FRAG_HIGH = /* glsl */ `
  ${FRAG_HEAD}
  float noise(vec2 p){
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
  }
  float fbm(vec2 p){
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.0, 9.0); a *= 0.5; }
    return v;
  }
  float clouds(vec2 p){
    float base = fbm(p * 0.55 + vec2(uTime * 0.006, 0.0));
    float detail = fbm(p * 1.9 - vec2(uTime * 0.011, uTime * 0.004));
    return smoothstep(0.4, 0.74, base * 0.8 + detail * 0.34);
  }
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
    if (d.y > 0.015) {
      vec2 cp = d.xz / (d.y + 0.16) * 1.35;
      float c = clouds(cp);
      vec2 toSun = normalize(uSunDir.xz + 0.0001) * 0.22;
      float lit = clamp(c - clouds(cp + toSun) + 0.55, 0.0, 1.0);
      vec3 cc = mix(uShade, uCloud, lit);
      cc += uSunColor * pow(sd, 3.0) * 0.45 * lit;
      float horizonFade = smoothstep(0.015, 0.2, d.y);
      float nightCut = 1.0 - smoothstep(0.2, 0.55, uDusk);
      sky = mix(sky, cc, c * horizonFade * 0.9 * nightCut);
    }
    sky = mix(sky, uHorizon, smoothstep(0.0, -0.08, d.y));
    ${FRAG_NIGHT}
    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Painted golden-hour sky. Low gfx skips the fbm cloud deck so SwiftShader can keep a playable frame. */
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
 * Run 158 BRIEF19_CLOUDS: soft cumulus on a far ring around the camera (was chunky faceted icosahedrons). Each cloud
 * is a heap of smooth, noise-lumped puffs piled higher in the middle, all cut to one flat underside, shaded white on
 * top to a cool grey belly by vertex colour. Still one merged mesh, one draw call; faded out at night.
 */
export function LowPolyClouds() {
  const ref = useRef<THREE.Mesh>(null);
  const geo = useDisposable(() => {
    let seed = 11;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const top = new THREE.Color("#ffffff");
    const belly = new THREE.Color("#c3cedb");
    const tmp = new THREE.Color();
    const v = new THREE.Vector3();
    for (let c = 0; c < 14; c++) {
      const a = (c / 14) * Math.PI * 2 + rnd() * 0.3;
      const r = 900 + rnd() * 500;
      const y = 150 + rnd() * 150;
      const cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;
      const big = 30 + rnd() * 26;
      const n = 6 + Math.floor(rnd() * 4);
      const base = y - big * 0.18;
      for (let k = 0; k < n; k++) {
        const t = n === 1 ? 0 : k / (n - 1) - 0.5; // -0.5..0.5 along the cloud
        const mid = 1 - Math.abs(t) * 1.3;
        const s = big * (0.45 + mid * 0.55) * (0.8 + rnd() * 0.35);
        const along = t * big * 3.2 + (rnd() - 0.5) * big * 0.3;
        const side = (rnd() - 0.5) * big * 0.9;
        const px = cx - Math.sin(a) * along + Math.cos(a) * side;
        const pz = cz + Math.cos(a) * along + Math.sin(a) * side;
        const py = base + s * (0.35 + mid * 0.35) + rnd() * s * 0.15;
        let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 2);
        g.deleteAttribute("normal");
        g.deleteAttribute("uv");
        g = mergeVertices(g);
        const P = g.getAttribute("position") as THREE.BufferAttribute;
        const ph = rnd() * 10;
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i);
          const bump = 1 + 0.12 * Math.sin(v.x * 3.1 + ph) * Math.sin(v.y * 2.7 + ph * 1.3) * Math.sin(v.z * 3.3 - ph) + 0.06 * Math.sin(v.x * 7 + v.z * 5 + ph);
          v.multiplyScalar(bump);
          v.set(px + v.x * s * 1.25, py + v.y * s * 0.82, pz + v.z * s);
          if (v.y < base) v.y = base + (v.y - base) * 0.04;
          P.setXYZ(i, v.x, v.y, v.z);
        }
        g.computeVertexNormals();
        const ng = g.toNonIndexed();
        g.dispose();
        const NP = ng.getAttribute("position");
        const NN = ng.getAttribute("normal");
        for (let i = 0; i < NP.count; i++) {
          const yy = NP.getY(i);
          pos.push(NP.getX(i), yy, NP.getZ(i));
          nor.push(NN.getX(i), NN.getY(i), NN.getZ(i));
          const h = Math.min(1, Math.max(0, (yy - base) / (big * 0.9)));
          tmp.copy(belly).lerp(top, Math.pow(h, 0.7));
          col.push(tmp.r, tmp.g, tmp.b);
        }
        ng.dispose();
      }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }, []);
  const mat = useMemo(
    () => new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, emissive: "#c8d4e0", emissiveIntensity: 0.55, fog: false, transparent: true, opacity: 0.97, depthWrite: true }),
    [],
  );
  useFrame(({ camera, clock }) => {
    const m = ref.current;
    if (!m) return;
    m.position.set(camera.position.x, 0, camera.position.z);
    m.rotation.y = clock.elapsedTime * 0.0035;
    const night = Math.min(1, atmo.dusk * 1.4);
    mat.opacity = 0.97 * (1 - night * 0.75);
    // Bright white puffs by day; the shared cloud tint only takes over toward dusk.
    mat.emissive.setRGB(0.95, 0.97, 1).lerp(atmo.cloud, Math.min(1, atmo.dusk * 2)).multiplyScalar(0.66);
    m.visible = mat.opacity > 0.05;
  });
  return <mesh ref={ref} geometry={geo} material={mat} renderOrder={-900} frustumCulled={false} />;
}
