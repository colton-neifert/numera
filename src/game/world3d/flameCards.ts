/**
 * Run 399 FIRE_LOOK: soft flame cards. One instanced quad per flame, drawn as a camera-facing card whose shape is made in the
 * fragment shader (no mesh silhouette): a hot white-yellow core, orange body, red tips that fade to nothing, licking sideways
 * and stretching up and down with per-flame noise seeded from where the flame stands. iPad-safe: instanced draws only, no
 * textures, no post-processing. Used by the Fire Ring and by grass fires.
 */
import * as THREE from "three";

const CARD_VERT = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vSeed;
void main() {
  vUv = position.xy + vec2(0.5, 0.0);
  vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float sx = length(instanceMatrix[0].xyz);
  float sy = length(instanceMatrix[1].xyz);
  float seed = fract(sin(dot(c.xz, vec2(12.9898, 78.233))) * 43758.5453);
  vSeed = seed;
  float fl = 1.0 + 0.26 * sin(uTime * (7.0 + seed * 6.0) + seed * 40.0) + 0.13 * sin(uTime * 17.0 + seed * 91.0);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  right.y = 0.0;
  right = normalize(right + vec3(1e-5));
  float lean = sin(uTime * 2.6 + seed * 30.0) * 0.16 * position.y * position.y;
  vec3 world = c + right * (position.x * sx + lean * sx * 2.0) + vec3(0.0, 1.0, 0.0) * (position.y * sy * fl);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const FLAME_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vSeed;
void main() {
  float y = vUv.y;
  float x = vUv.x - 0.5;
  x += sin(y * 7.0 - uTime * 9.0 + vSeed * 40.0) * 0.07 * y + sin(y * 13.0 - uTime * 14.0 + vSeed * 17.0) * 0.035 * y;
  float w = 0.48 * pow(max(1.0 - y, 0.0), 0.7) * (0.86 + 0.14 * sin(uTime * 11.0 + vSeed * 20.0));
  float d = abs(x);
  float body = 1.0 - smoothstep(w * 0.15, w, d);
  float up = pow(max(1.0 - y, 0.0), 0.9);
  float a = body * up;
  float core = (1.0 - smoothstep(0.0, w * 0.75, d)) * clamp(1.0 - y * 1.25, 0.0, 1.0);
  vec3 col = mix(vec3(0.78, 0.07, 0.02), vec3(1.0, 0.46, 0.06), smoothstep(0.0, 0.55, a * 1.5));
  col = mix(col, vec3(1.0, 0.9, 0.45), clamp(core * 1.3, 0.0, 1.0));
  col += vec3(0.45, 0.42, 0.3) * pow(clamp(core, 0.0, 1.0), 3.0);
  float alpha = clamp(a * 1.15, 0.0, 1.0) * smoothstep(0.0, 0.16, y);
  // Premultiplied "mostly additive": bright where flames overlap, still soft on any background.
  gl_FragColor = vec4(col * alpha * 1.35, alpha * 0.55);
}
`;

const SMOKE_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vInfo;
void main() {
  vUv = position.xy * 2.0;
  vInfo = instanceColor;
  vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float s = length(instanceMatrix[0].xyz);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 upv = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 world = c + (right * position.x + upv * position.y) * s;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;
const SMOKE_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vInfo;
void main() {
  float r = length(vUv);
  float soft = 1.0 - smoothstep(0.15, 1.0, r);
  vec3 col = mix(vec3(0.13, 0.12, 0.12), vec3(0.86, 0.88, 0.9), vInfo.g);
  float alpha = soft * soft * vInfo.r;
  gl_FragColor = vec4(col * alpha, alpha);
}
`;
const EMBER_VERT = /* glsl */ `
attribute float aLife;
varying float vLife;
void main() {
  vLife = aLife;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(34.0 * (1.0 - aLife * 0.7) / max(-mv.z, 1.0), 1.5, 9.0);
}
`;
const EMBER_FRAG = /* glsl */ `
varying float vLife;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.2, 1.0, r)) * (1.0 - vLife);
  vec3 col = mix(vec3(1.0, 0.82, 0.35), vec3(1.0, 0.3, 0.05), vLife);
  gl_FragColor = vec4(col * a, a * 0.9);
}
`;

/** A unit card, bottom edge at y = 0, so instance scale is (width, height, 1) from the ground up. */
export function flameCardGeo() {
  const g = new THREE.PlaneGeometry(1, 1);
  g.translate(0, 0.5, 0);
  return g;
}
/** A unit soft disc (smoke / steam), centred. */
export function softDiscGeo() {
  return new THREE.PlaneGeometry(1, 1);
}

function premult(m: THREE.ShaderMaterial) {
  m.transparent = true;
  m.depthWrite = false;
  m.blending = THREE.CustomBlending;
  m.blendEquation = THREE.AddEquation;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.side = THREE.DoubleSide;
  return m;
}
export function makeFlameMaterial() {
  return premult(new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: CARD_VERT, fragmentShader: FLAME_FRAG }));
}
export function makeSmokeMaterial() {
  return premult(new THREE.ShaderMaterial({ vertexShader: SMOKE_VERT, fragmentShader: SMOKE_FRAG }));
}
export function makeEmberMaterial() {
  const m = new THREE.ShaderMaterial({ vertexShader: EMBER_VERT, fragmentShader: EMBER_FRAG });
  m.transparent = true;
  m.depthWrite = false;
  m.blending = THREE.AdditiveBlending;
  return m;
}
