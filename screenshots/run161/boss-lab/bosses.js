// Run 161 BRIEF20 boss concept renders (design only, not game code). Original procedural models in the game's
// smooth low-poly style: Ashmaw (fire), Brinecoil (water), Thornmantis (forest). ?boss=wolf|serpent|mantis
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const W = 1200, H = 900;
const q = new URLSearchParams(location.search);
const BOSS = q.get("boss") || "wolf";

// ---------- deterministic random ----------
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + (b - a) * rnd();
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- helpers ----------
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...o });
const glow = (color, k = 2) => new THREE.MeshStandardMaterial({ color: "#000", emissive: color, emissiveIntensity: k, roughness: 1 });
function mesh(geo, mat, p, s, parent) {
  const m = new THREE.Mesh(geo, mat);
  if (p) m.position.copy(p);
  if (s) m.scale.set(s[0], s[1], s[2]);
  m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
const SPH = new THREE.SphereGeometry(1, 32, 22);
function ell(parent, mat, p, r) { return mesh(SPH, mat, p, r, parent); }
/** Tapered limb between a and b with round ends. */
function limb(parent, mat, a, b, r1, r2, seg = 18) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r2, r1, len, seg, 1, true);
  const m = mesh(g, mat, a.clone().addScaledVector(d, 0.5), null, parent);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
  ell(parent, mat, a, [r1, r1, r1]);
  ell(parent, mat, b, [r2, r2, r2]);
  return m;
}
/** Rock chunk: jittered icosphere, faceted. */
function rockGeo(r, jit = 0.28, det = 1) {
  const g = new THREE.IcosahedronGeometry(r, det);
  const p = g.attributes.position;
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!map.has(k)) map.set(k, 1 + (rnd() - 0.5) * jit * 2);
    const s = map.get(k);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  return g;
}
/** Plates hugging an ellipsoid (centre c, radii r), leaving cracks of whatever is under them. */
function plateEllipsoid(parent, mats, c, r, n, size, keep = () => true) {
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const dir = V(s * Math.cos(th), u, s * Math.sin(th));
    if (!keep(dir)) continue;
    const p = V(c.x + dir.x * r[0], c.y + dir.y * r[1], c.z + dir.z * r[2]);
    const nrm = V(dir.x / r[0], dir.y / r[1], dir.z / r[2]).normalize();
    const sz = size * rr(0.75, 1.25);
    const m = mesh(rockGeo(sz, 0.22, 0), mats[i % mats.length], p, [1, 0.38, 1], parent);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), nrm);
    m.rotateY(rnd() * 6.28);
  }
}
/** Plates around a limb segment. */
function plateLimb(parent, mats, a, b, r1, r2, rings, per, size) {
  const d = new THREE.Vector3().subVectors(b, a);
  const ax = d.clone().normalize();
  const up = Math.abs(ax.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
  const s1 = new THREE.Vector3().crossVectors(ax, up).normalize();
  const s2 = new THREE.Vector3().crossVectors(ax, s1).normalize();
  for (let i = 0; i < rings; i++) {
    const t = (i + 0.5) / rings;
    const r = r1 + (r2 - r1) * t;
    for (let j = 0; j < per; j++) {
      const th = (j / per) * Math.PI * 2 + i * 0.7 + rnd() * 0.3;
      const nrm = s1.clone().multiplyScalar(Math.cos(th)).addScaledVector(s2, Math.sin(th));
      const p = a.clone().addScaledVector(d, t).addScaledVector(nrm, r);
      const m = mesh(rockGeo(size * rr(0.8, 1.2), 0.22, 0), mats[(i + j) % mats.length], p, [1, 0.4, 1.25], parent);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), nrm);
    }
  }
}
/** Tube with varying radius and per-vertex colour by angle (back vs belly). */
function taperTube(curve, n, radial, rad, colFn) {
  const pos = [], col = [], idx = [];
  const frames = curve.computeFrenetFrames(n, false);
  const c = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const P = curve.getPointAt(t);
    const N = frames.normals[i], B = frames.binormals[i];
    const r = rad(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const nx = Math.cos(a), ny = Math.sin(a);
      const dir = N.clone().multiplyScalar(nx).addScaledVector(B, ny);
      pos.push(P.x + dir.x * r, P.y + dir.y * r, P.z + dir.z * r);
      colFn(c, t, dir);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geo: g, frames };
}
function flameMat(a = "#ff4a08", b = "#ffe27a", op = 0.9) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { a: { value: new THREE.Color(a) }, b: { value: new THREE.Color(b) }, op: { value: op } },
    vertexShader: "varying float vy; void main(){ vy = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "uniform vec3 a; uniform vec3 b; uniform float op; varying float vy; void main(){ vec3 c = mix(a,b,smoothstep(0.0,0.9,vy)); float f = (1.0-smoothstep(0.55,1.0,vy)); gl_FragColor = vec4(c*1.6, op*f*(0.55+0.45*(1.0-vy))); }",
  });
}
function shaftMat(color, op = 0.18) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { c: { value: new THREE.Color(color) }, op: { value: op } },
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "uniform vec3 c; uniform float op; varying vec2 v; void main(){ float e = sin(v.x*3.14159*2.0)*0.0; float f = smoothstep(0.0,0.6,v.y)*(1.0-smoothstep(0.85,1.0,v.y)); gl_FragColor = vec4(c, op*f); }",
  });
}
function noiseTex(w, h, paint) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d"); paint(g, w, h);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- hero for scale (kid, green tunic, wooden heater shield, sword) ----------
function hero(parent, p, yaw) {
  const g = new THREE.Group(); g.position.copy(p); g.rotation.y = yaw; parent.add(g);
  const skin = std("#e8b898"), tunic = std("#2f7a38"), pants = std("#3a5a88"), boot = std("#6a4a28"), hair = std("#c9963a"), sash = std("#c9a227");
  limb(g, pants, V(-0.12, 0.62, 0), V(-0.14, 0.12, 0.04), 0.085, 0.07);
  limb(g, pants, V(0.12, 0.62, 0), V(0.16, 0.12, -0.06), 0.085, 0.07);
  ell(g, boot, V(-0.14, 0.08, 0.08), [0.09, 0.08, 0.15]);
  ell(g, boot, V(0.16, 0.08, -0.02), [0.09, 0.08, 0.15]);
  limb(g, tunic, V(0, 0.68, 0), V(0, 1.05, 0), 0.2, 0.17);
  ell(g, tunic, V(0, 0.68, 0), [0.24, 0.12, 0.2]);
  mesh(new THREE.TorusGeometry(0.19, 0.03, 8, 20), sash, V(0, 0.78, 0), null, g).rotation.x = Math.PI / 2;
  ell(g, skin, V(0, 1.27, 0), [0.17, 0.19, 0.17]);
  ell(g, hair, V(0, 1.36, -0.03), [0.185, 0.14, 0.18]);
  for (let i = 0; i < 6; i++) { const m = mesh(new THREE.ConeGeometry(0.05, 0.16, 6), hair, V(-0.12 + i * 0.05, 1.42, 0.12), null, g); m.rotation.x = 1.2; }
  // sword arm forward, shield arm raised
  limb(g, tunic, V(0.2, 1.02, 0), V(0.3, 0.86, 0.22), 0.055, 0.05);
  limb(g, skin, V(0.3, 0.86, 0.22), V(0.33, 0.9, 0.42), 0.045, 0.04);
  const blade = mesh(new THREE.BoxGeometry(0.05, 0.02, 0.75), std("#d8dde2", { metalness: 0.7, roughness: 0.3 }), V(0.34, 0.95, 0.82), null, g);
  blade.rotation.x = -0.35;
  mesh(new THREE.BoxGeometry(0.22, 0.04, 0.05), std("#c9a227", { metalness: 0.6, roughness: 0.4 }), V(0.34, 0.91, 0.45), null, g);
  limb(g, tunic, V(-0.2, 1.02, 0), V(-0.32, 0.92, 0.18), 0.055, 0.05);
  // wooden heater shield
  const sh = new THREE.Shape();
  sh.moveTo(-0.22, 0.24); sh.quadraticCurveTo(0, 0.18, 0.22, 0.24); sh.quadraticCurveTo(0.24, -0.06, 0, -0.32); sh.quadraticCurveTo(-0.24, -0.06, -0.22, 0.24);
  const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
  const s = mesh(sg, std("#8a5a30"), V(-0.36, 0.92, 0.3), null, g); s.rotation.y = -0.2;
  mesh(new THREE.CircleGeometry(0.07, 16), std("#c9a227", { metalness: 0.6, emissive: "#3a2a00" }), V(-0.355, 0.94, 0.37), null, g).rotation.y = -0.2;
  return g;
}

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(2);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 400);

function sun(color, k, p, target = V(0, 2, 0)) {
  const l = new THREE.DirectionalLight(color, k); l.position.copy(p); l.target.position.copy(target);
  l.castShadow = true; l.shadow.mapSize.set(2048, 2048);
  const c = l.shadow.camera; c.left = -16; c.right = 16; c.top = 16; c.bottom = -16; c.near = 1; c.far = 80; l.shadow.bias = -0.0005;
  scene.add(l, l.target); return l;
}
function skyGrad(top, bottom) {
  scene.background = noiseTex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
}

// =====================================================================================
// 1. ASHMAW, THE CINDER WOLF (fire)
// =====================================================================================
function buildWolf() {
  skyGrad("#1a0604", "#5a1a08");
  scene.fog = new THREE.Fog("#3a1206", 18, 60);
  scene.add(new THREE.HemisphereLight("#ffc8a0", "#2a0a04", 0.55));
  sun("#ffd2a8", 1.6, V(-8, 16, 10), V(0, 2, 0));
  const lavaL = new THREE.PointLight("#ff5a14", 8, 14, 1.8); lavaL.position.set(3, 0.6, 3); scene.add(lavaL);
  const fill = new THREE.PointLight("#ff7a30", 10, 20, 1.8); fill.position.set(4, 3, 6); scene.add(fill);

  // ground: basalt island ringed by lava
  const lavaTex = noiseTex(512, 512, (g, w, h) => {
    g.fillStyle = "#ff5a10"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const x = rnd() * w, y = rnd() * h, r = rr(4, 26); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() < 0.5 ? "rgba(255,230,120,0.9)" : "rgba(120,20,0,0.7)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.strokeStyle = "rgba(60,10,0,0.75)"; g.lineWidth = 5;
    for (let i = 0; i < 60; i++) { g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rr(-40, 40); y += rr(-40, 40); g.lineTo(x, y); } g.stroke(); }
  });
  lavaTex.repeat.set(6, 6);
  const lava = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: "#000", emissive: "#ffffff", emissiveMap: lavaTex, emissiveIntensity: 1.25 }));
  lava.rotation.x = -Math.PI / 2; lava.position.y = -0.35; scene.add(lava);
  const isle = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10.5, 1.2, 40, 1), std("#2e211c"));
  isle.position.y = -0.6; isle.receiveShadow = true; scene.add(isle);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9.5, 48), std("#3a2a22", { roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.0; floor.receiveShadow = true; scene.add(floor);
  // glowing cracks in the floor
  const crackM = glow("#ff6a1a", 2.2);
  for (let i = 0; i < 14; i++) {
    const a = rnd() * 6.28, d = rr(3, 9);
    const m = mesh(new THREE.BoxGeometry(rr(0.8, 2.4), 0.02, 0.07), crackM, V(Math.cos(a) * d, 0.012, Math.sin(a) * d), null, scene);
    m.rotation.y = rnd() * 6.28; m.castShadow = false;
  }
  // rim rocks + pillars
  const rockM = [std("#3a2a22"), std("#2a1e18"), std("#4a3428")];
  for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.28 + rr(-0.05, 0.05); const r = rr(9, 10.2); mesh(rockGeo(rr(0.6, 1.3)), rockM[i % 3], V(Math.cos(a) * r, rr(-0.1, 0.3), Math.sin(a) * r), [1, rr(0.6, 1), 1], scene); }
  for (const [x, z, h] of [[-9, -8, 12], [10, -9, 14], [-15, -2, 10], [15, 1, 11], [-6, -16, 16], [6, -17, 15]]) {
    for (let k = 0; k < 5; k++) mesh(rockGeo(rr(1.4, 2.2)), rockM[k % 3], V(x + rr(-0.6, 0.6), k * h / 5, z + rr(-0.6, 0.6)), [1, 1.3, 1], scene);
  }

  // ---- the wolf ----
  const wolf = new THREE.Group(); scene.add(wolf);
  wolf.position.set(-1.6, 0, -0.6); wolf.rotation.y = 1.3;
  const core = glow("#ff520c", 1.7);
  const plates = [std("#4a3a32", { roughness: 0.85 }), std("#5a463a", { roughness: 0.85 }), std("#3a2e2a", { roughness: 0.85 })];
  const dark = std("#2e2422", { roughness: 0.85 });
  // magma core shapes (slightly smaller), then plates on top
  const body = [
    { c: V(0, 3.05, 1.2), r: [1.45, 1.55, 1.65], n: 95 },
    { c: V(0, 2.95, -0.35), r: [1.1, 1.18, 1.4], n: 55 },
    { c: V(0, 2.85, -1.75), r: [1.25, 1.3, 1.3], n: 70 },
  ];
  for (const b of body) { ell(wolf, core, b.c, b.r.map((v) => v * 0.97)); plateEllipsoid(wolf, plates, b.c, b.r, b.n, 0.4); }
  // neck + head
  const neckA = V(0, 3.7, 2.1), neckB = V(0, 4.45, 3.0);
  limb(wolf, core, neckA, neckB, 0.95, 0.75); plateLimb(wolf, plates, neckA, neckB, 0.95, 0.75, 4, 11, 0.38);
  const headC = V(0, 4.65, 3.45);
  ell(wolf, core, headC, [0.92, 0.8, 0.98]); plateEllipsoid(wolf, plates, headC, [0.95, 0.83, 1.0], 34, 0.28);
  // snout (upper) + open jaw (lower), stone teeth
  const snA = V(0, 4.45, 3.95), snB = V(0, 4.1, 5.7);
  limb(wolf, dark, snA, snB, 0.55, 0.3);
  ell(wolf, std("#0e0a0a"), V(0, 4.18, 5.88), [0.24, 0.18, 0.18]);
  const jwA = V(0, 3.9, 3.8), jwB = V(0, 3.2, 5.2);
  limb(wolf, dark, jwA, jwB, 0.4, 0.24);
  // mouth glow (inner fire, not gore)
  ell(wolf, glow("#ffb030", 3.2), V(0, 3.82, 4.6), [0.3, 0.2, 0.85]);
  const tooth = std("#d8cbb0", { roughness: 0.6 });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    const t = i / 4;
    const up = mesh(new THREE.ConeGeometry(0.07, 0.32 - t * 0.1, 6), tooth, V(s * (0.36 - t * 0.12), 4.0 - t * 0.22, 4.0 + t * 1.5), null, wolf); up.rotation.x = Math.PI;
    mesh(new THREE.ConeGeometry(0.06, 0.24 - t * 0.08, 6), tooth, V(s * (0.3 - t * 0.1), 3.72 - t * 0.5, 4.05 + t * 1.05), null, wolf);
  }
  // eyes (glowing, slanted brow rocks)
  for (const s of [-1, 1]) {
    ell(wolf, glow("#fff090", 7), V(s * 0.5, 4.86, 4.3), [0.2, 0.11, 0.14]);
    const br = mesh(rockGeo(0.24, 0.15, 0), dark, V(s * 0.5, 5.08, 4.15), [1.4, 0.45, 0.8], wolf); br.rotation.z = s * 0.45;
    // ears
    const ear = mesh(new THREE.ConeGeometry(0.34, 1.3, 5), plates[0], V(s * 0.55, 5.55, 3.05), null, wolf);
    ear.rotation.set(-0.55, 0, s * -0.3);
  }
  // legs
  const legs = [
    [V(1.0, 3.0, 1.7), V(1.15, 1.75, 2.25), V(1.1, 1.15, 3.0), V(1.1, 0.95, 3.35)], // raised front paw (stalking)
    [V(-1.0, 3.0, 1.6), V(-1.12, 1.6, 1.85), V(-1.08, 0.5, 2.05), V(-1.08, 0.25, 2.35)],
    [V(0.95, 3.0, -1.9), V(1.08, 1.9, -1.1), V(1.06, 0.95, -2.35), V(1.06, 0.25, -2.05)],
    [V(-0.95, 3.0, -1.9), V(-1.08, 1.85, -1.2), V(-1.06, 0.95, -2.4), V(-1.06, 0.25, -2.1)],
  ];
  for (const [a, b, c, d] of legs) {
    limb(wolf, core, a, b, 0.66, 0.44); plateLimb(wolf, plates, a, b, 0.66, 0.44, 5, 10, 0.4);
    limb(wolf, core, b, c, 0.42, 0.3); plateLimb(wolf, plates, b, c, 0.42, 0.3, 4, 9, 0.3);
    limb(wolf, dark, c, d, 0.32, 0.3);
    ell(wolf, dark, d, [0.48, 0.26, 0.62]);
    for (let k = -1; k <= 1; k++) { const cl = mesh(new THREE.ConeGeometry(0.08, 0.38, 6), tooth, V(d.x + k * 0.2, d.y - 0.05, d.z + 0.62), null, wolf); cl.rotation.x = Math.PI / 2 + 0.35; }
  }
  // spine spikes
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const p = V(0, 4.6 - t * 1.0 + Math.sin(t * 3.1) * 0.2, 2.2 - t * 4.6);
    const sp = mesh(new THREE.ConeGeometry(0.22, 0.9 - t * 0.4, 6), dark, p, null, wolf); sp.rotation.x = -0.7;
  }
  // flame mane along neck + shoulders, swept back
  const fm = flameMat();
  for (let i = 0; i < 46; i++) {
    const t = rnd();
    const p = V(rr(-0.9, 0.9) * (1 - t * 0.4), 4.95 - t * 0.8 + rr(-0.1, 0.2), 3.0 - t * 2.4);
    const f = mesh(new THREE.ConeGeometry(rr(0.18, 0.34), rr(1.0, 2.1), 8, 1, true), fm, p, null, wolf);
    f.castShadow = false; f.receiveShadow = false;
    f.rotation.set(-1.0 + rr(-0.3, 0.25), 0, rr(-0.5, 0.5) * Math.sign(p.x || 1));
    f.translateY(0.5);
  }
  // tail with flame tip
  const tc = new THREE.CatmullRomCurve3([V(0, 3.2, -2.8), V(0, 3.9, -3.9), V(0.3, 3.6, -5.0), V(0.5, 4.3, -5.8)]);
  const tt = taperTube(tc, 40, 14, (t) => 0.5 - t * 0.36, (c) => c.set("#2b211d"));
  mesh(tt.geo, std("#ffffff", { vertexColors: true, roughness: 0.9 }), null, null, wolf);
  for (let i = 0; i < 8; i++) { const p = tc.getPointAt(0.82 + i * 0.022); const f = mesh(new THREE.ConeGeometry(0.24, 1.4, 8, 1, true), fm, p, null, wolf); f.castShadow = false; f.rotation.set(rr(-0.4, 0.4), 0, rr(-0.4, 0.4)); f.translateY(0.5); }

  // embers
  const ep = [];
  for (let i = 0; i < 500; i++) ep.push(rr(-14, 14), rr(0, 12), rr(-14, 10));
  const eg = new THREE.BufferGeometry(); eg.setAttribute("position", new THREE.Float32BufferAttribute(ep, 3));
  scene.add(new THREE.Points(eg, new THREE.PointsMaterial({ color: "#ffa040", size: 0.09, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })));

  hero(scene, V(4.7, 0, 3.6), Math.atan2(-6.3, -4.2));
  const rim = new THREE.DirectionalLight("#ffb070", 1.4); rim.position.set(-6, 6, -10); scene.add(rim);
  const key = new THREE.PointLight("#ffe0c0", 30, 25, 1.4); key.position.set(6, 8, 8); scene.add(key);
  camera.position.set(5.2, 2.3, 11.6);
  camera.lookAt(0.6, 3.1, -0.2);
}

// =====================================================================================
// 2. BRINECOIL, THE TIDE SERPENT (water)
// =====================================================================================
function buildSerpent() {
  skyGrad("#061a2a", "#1d5a78");
  scene.fog = new THREE.Fog("#12425a", 16, 58);
  scene.add(new THREE.HemisphereLight("#a8e0ff", "#06202c", 0.9));
  sun("#e0f4ff", 1.7, V(-6, 18, 8), V(0, 3, 0));
  const lureL = new THREE.PointLight("#7af0ff", 30, 14, 1.6); scene.add(lureL);
  const fill = new THREE.PointLight("#5ac8ff", 25, 20, 1.8); fill.position.set(6, 4, 8); scene.add(fill);

  // water
  const wg = new THREE.PlaneGeometry(160, 160, 160, 160);
  const wp = wg.attributes.position;
  for (let i = 0; i < wp.count; i++) { const x = wp.getX(i), y = wp.getY(i); wp.setZ(i, Math.sin(x * 0.55 + y * 0.2) * 0.08 + Math.sin(y * 0.8 - x * 0.3) * 0.06 + Math.sin((x * x + y * y) ** 0.5 * 1.6) * 0.05 * Math.exp(-((x * x + y * y) ** 0.5) / 8)); }
  wg.computeVertexNormals();
  const water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: "#1f6f8f", roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.93 }));
  water.rotation.x = -Math.PI / 2; water.receiveShadow = true; scene.add(water);
  // temple pillars and walls rising from the water
  const stone = [std("#5a7480"), std("#4a6470"), std("#6a848c")];
  const moss = std("#3a7a5a");
  for (const [x, z, h] of [[-11, -10, 13], [11, -12, 13], [-17, 0, 12], [17, -1, 12], [-5, -20, 15], [6, -21, 15]]) {
    const p = mesh(new THREE.CylinderGeometry(1.1, 1.3, h, 14), stone[0], V(x, h / 2 - 0.5, z), null, scene);
    for (let k = 0; k < 4; k++) mesh(new THREE.TorusGeometry(1.22, 0.12, 8, 20), stone[2], V(x, 1 + k * h / 4, z), null, scene).rotation.x = Math.PI / 2;
    ell(scene, moss, V(x, 0.2, z), [1.6, 0.35, 1.6]);
  }
  // platforms
  for (const [x, z, r] of [[5.2, 6.2, 2.1], [-6, 4, 1.7], [-2, 9.5, 1.5], [8.5, -1, 1.6]]) {
    mesh(new THREE.CylinderGeometry(r, r * 1.08, 1.0, 22), stone[1], V(x, -0.2, z), null, scene);
    mesh(new THREE.CylinderGeometry(r * 0.98, r, 0.06, 22), std("#7a949a"), V(x, 0.31, z), null, scene);
    for (let k = 0; k < 5; k++) { const a = rnd() * 6.28; ell(scene, moss, V(x + Math.cos(a) * r * 0.95, 0.15, z + Math.sin(a) * r * 0.95), [0.4, 0.2, 0.4]); }
  }
  // light shafts
  const sm = shaftMat("#bfefff", 0.16);
  for (const [x, z] of [[-3, -2], [3, 3], [-8, -6]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.4, 22, 20, 1, true), sm); s.position.set(x, 11, z); s.rotation.z = 0.18; scene.add(s); }

  // ---- the serpent ----
  const sp = new THREE.Group(); scene.add(sp); sp.position.set(-1.2, 0, -1.6);
  const curve = new THREE.CatmullRomCurve3([V(0.6, -2.2, -3.4), V(0.2, 0.6, -2.0), V(-0.4, 3.4, -0.6), V(0.2, 6.0, 0.2), V(0.7, 7.6, 1.6), V(0.6, 8.0, 3.0)]);
  const back = new THREE.Color("#1f7a8c"), belly = new THREE.Color("#b8f0dc"), band = new THREE.Color("#124a5a");
  const tube = taperTube(curve, 120, 28, (t) => 1.15 - t * 0.35 + Math.sin(t * 40) * 0.015, (c, t, dir) => {
    const up = V(0, 0, 1);
    // back = side facing away from camera-ish (+N), belly = the other
    const k = THREE.MathUtils.smoothstep(dir.dot(V(0.75, -0.1, 0.65).normalize()), 0.15, 0.7);
    c.copy(back).lerp(belly, k);
    if (Math.sin(t * 46) > 0.75 && k < 0.5) c.lerp(band, 0.6);
  });
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.15 });
  mesh(tube.geo, skin, null, null, sp);
  // humps of the body further back
  for (const [x, z, r, s] of [[-6.2, -6.5, 2.4, 0.95], [5.0, -9.0, 2.0, 0.85]]) {
    const hc = new THREE.CatmullRomCurve3([V(x - r, -1, z), V(x - r * 0.6, r * 0.75, z + 0.4), V(x, r, z + 0.6), V(x + r * 0.6, r * 0.75, z + 0.4), V(x + r, -1, z)]);
    mesh(taperTube(hc, 60, 22, () => s, (c, t, dir) => c.copy(back).lerp(belly, THREE.MathUtils.smoothstep(-dir.y, -0.1, 0.6))).geo, skin, V(0, 0, 0), null, sp);
    for (let k = 0; k < 7; k++) { const p = hc.getPointAt(0.15 + k * 0.11); const f = mesh(new THREE.ConeGeometry(0.16, 0.9, 6), std("#e07a4a", { roughness: 0.5 }), p.clone().add(V(0, s * 0.9, 0)), null, sp); }
    mesh(new THREE.TorusGeometry(s * 1.25, 0.08, 6, 30), new THREE.MeshBasicMaterial({ color: "#d8f6ff", transparent: true, opacity: 0.7 }), V(x - r, 0.05, z), null, sp).rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(s * 1.25, 0.08, 6, 30), new THREE.MeshBasicMaterial({ color: "#d8f6ff", transparent: true, opacity: 0.7 }), V(x + r, 0.05, z), null, sp).rotation.x = Math.PI / 2;
  }
  // foam where it breaks the surface
  const foam = new THREE.MeshBasicMaterial({ color: "#e6fbff", transparent: true, opacity: 0.75 });
  for (let k = 0; k < 3; k++) mesh(new THREE.TorusGeometry(1.5 + k * 0.6, 0.07, 6, 40), foam, V(0.3, 0.04, -2.2), null, sp).rotation.x = Math.PI / 2;
  for (let i = 0; i < 40; i++) { const a = rnd() * 6.28, d = rr(1.2, 2.4); ell(sp, foam, V(0.3 + Math.cos(a) * d, rr(0.1, 1.4), -2.2 + Math.sin(a) * d), [0.07, 0.07, 0.07]); }
  // armour shells with glowing hook rings down its back
  const shell = std("#3e6272", { roughness: 0.45, metalness: 0.2 }), gold = std("#d8b040", { metalness: 0.75, roughness: 0.3 });
  for (let i = 0; i < 9; i++) {
    const t = 0.2 + i * 0.075;
    const P = curve.getPointAt(t);
    const T = curve.getTangentAt(t);
    const n = V(0, 0, -1).projectOnPlane(T).normalize(); // dorsal side faces away (-z)
    const r = 1.15 - t * 0.35;
    const p = P.clone().addScaledVector(n, r * 0.82);
    const m = mesh(SPH, shell, p, [r * 0.55, 0.2, r * 0.45], sp);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), n);
    if (i % 3 === 1) {
      const ring = mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 20), gold, p.clone().addScaledVector(n, 0.3), null, sp);
      ring.quaternion.setFromUnitVectors(V(0, 0, 1), n);
      ell(sp, glow("#6af4ff", 4), p.clone().addScaledVector(n, 0.32), [0.16, 0.16, 0.16]);
    }
  }
  // dorsal fin spines (orange accent)
  for (let i = 0; i < 18; i++) {
    const t = 0.12 + i * 0.042; const P = curve.getPointAt(t); const T = curve.getTangentAt(t);
    const n = V(-1, 0, -0.3).normalize().projectOnPlane(T).normalize(); const r = 1.15 - t * 0.35;
    const f = mesh(new THREE.ConeGeometry(0.12, 0.8, 5), std("#e07a4a", { roughness: 0.5 }), P.clone().addScaledVector(n, r + 0.25), null, sp);
    f.quaternion.setFromUnitVectors(V(0, 1, 0), n);
  }
  // head
  const end = curve.getPointAt(1), tan = curve.getTangentAt(1);
  const head = new THREE.Group(); sp.add(head); head.position.copy(end);
  head.lookAt(end.clone().add(V(0.35, -0.55, 1)));
  const hs = std("#1f7a8c", { roughness: 0.38, metalness: 0.15 }), hb = std("#a8e2cf", { roughness: 0.4 });
  ell(head, hs, V(0, 0.2, 0.3), [1.0, 0.8, 1.35]);
  limb(head, hs, V(0, 0.25, 0.8), V(0, 0.05, 2.3), 0.72, 0.42);
  ell(head, hs, V(0, 0.08, 2.35), [0.5, 0.36, 0.42]);
  // lower jaw, open; dark-teal mouth (no red)
  const jaw = new THREE.Group(); head.add(jaw); jaw.position.set(0, -0.35, 0.7); jaw.rotation.x = 0.55;
  limb(jaw, hs, V(0, 0, 0), V(0, -0.05, 1.55), 0.6, 0.34);
  ell(head, std("#0d2a33"), V(0, -0.25, 1.35), [0.55, 0.3, 0.9]);
  const fang = std("#eef6f0", { roughness: 0.4 });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const f = mesh(new THREE.ConeGeometry(0.07, 0.42 - i * 0.07, 6), fang, V(s * (0.38 - i * 0.05), -0.18, 1.0 + i * 0.4), null, head); f.rotation.x = Math.PI;
  }
  for (const s of [-1, 1]) {
    ell(head, glow("#c8fbff", 3), V(s * 0.66, 0.5, 1.05), [0.2, 0.14, 0.18]);
    ell(head, std("#082028"), V(s * 0.72, 0.5, 1.12), [0.05, 0.11, 0.06]);
    const br = mesh(SPH, hs, V(s * 0.6, 0.72, 1.0), [0.34, 0.12, 0.3], head); br.rotation.z = s * 0.4;
    // frill: fan of spines with membrane
    for (let k = 0; k < 7; k++) {
      const a = -0.35 + k * 0.3;
      const dir = V(s * Math.cos(a), Math.sin(a) + 0.3, -0.6).normalize();
      const len = 2.3 - Math.abs(k - 3) * 0.22;
      const sp2 = mesh(new THREE.ConeGeometry(0.07, len, 6), std("#e07a4a"), V(s * 0.8, 0.4, -0.1).addScaledVector(dir, len / 2), null, head);
      sp2.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    }
    const shp = new THREE.Shape(); shp.moveTo(0, 0);
    for (let k = 0; k < 7; k++) { const a = -0.35 + k * 0.3; const len = 2.25 - Math.abs(k - 3) * 0.22; shp.lineTo(Math.cos(a) * len, (Math.sin(a) + 0.3) * len * 0.85); if (k < 6) { const a2 = a + 0.15; shp.lineTo(Math.cos(a2) * len * 0.62, (Math.sin(a2) + 0.3) * len * 0.53); } }
    shp.lineTo(0, 0);
    const mem = mesh(new THREE.ShapeGeometry(shp), new THREE.MeshStandardMaterial({ color: "#ff5a1a", transparent: true, opacity: 0.9, side: THREE.DoubleSide, roughness: 0.6, emissive: "#401000" }), V(s * 0.8, 0.4, -0.1), null, head);
    mem.scale.x = s; mem.rotation.y = s * -0.55;
    // barbels
    const bc = new THREE.CatmullRomCurve3([V(s * 0.4, -0.1, 2.2), V(s * 0.7, -0.6, 2.1), V(s * 0.9, -1.2, 1.7), V(s * 1.0, -1.7, 1.9)]);
    mesh(new THREE.TubeGeometry(bc, 20, 0.05, 6), hb, null, null, head);
  }
  // lure on a stalk from the forehead
  const lc = new THREE.CatmullRomCurve3([V(0, 0.9, 0.6), V(0, 1.9, 0.9), V(0, 2.4, 1.9), V(0, 2.1, 2.9)]);
  mesh(new THREE.TubeGeometry(lc, 30, 0.07, 8), hs, null, null, head);
  const lp = V(0, 2.05, 3.0);
  ell(head, glow("#7af4ff", 3.2), lp, [0.28, 0.28, 0.28]);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 14), new THREE.MeshBasicMaterial({ color: "#5ae0ff", transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.copy(lp); head.add(halo);
  head.updateMatrixWorld(true);
  lureL.position.copy(head.localToWorld(lp.clone()));

  hero(scene, V(5.2, 0.33, 6.2), Math.PI + 0.75);
  camera.position.set(12.5, 2.6, 15.5);
  camera.lookAt(0.0, 4.6, 0);
}

// =====================================================================================
// 3. THORNMANTIS (forest)
// =====================================================================================
function buildMantis() {
  skyGrad("#0c1a0a", "#3c5a24");
  scene.fog = new THREE.Fog("#24401c", 16, 52);
  scene.add(new THREE.HemisphereLight("#d8f0a0", "#0c1806", 0.85));
  sun("#fff0b0", 2.0, V(-5, 18, 6), V(0, 3, 0));
  const coreL = new THREE.PointLight("#c8ff50", 25, 10, 1.6); scene.add(coreL);
  const fill = new THREE.PointLight("#ffd070", 18, 18, 1.8); fill.position.set(6, 5, 8); scene.add(fill);

  const groundTex = noiseTex(256, 256, (g, w, h) => { g.fillStyle = "#3d5a26"; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { g.fillStyle = rnd() < 0.5 ? "rgba(80,120,40,0.5)" : "rgba(30,50,18,0.5)"; g.beginPath(); g.arc(rnd() * w, rnd() * h, rr(1, 6), 0, 6.28); g.fill(); } });
  groundTex.repeat.set(10, 10);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const bark = std("#6e5032"), bark2 = std("#523a22"), mossM = std("#5a8a2e"), mossD = std("#355a1e");
  // giant trunks with roots, hanging vines
  for (const [x, z, r] of [[-10, -9, 2.2], [11, -11, 2.6], [-16, 1, 1.8], [16, -2, 2.0], [-4, -19, 2.8], [6, -20, 2.4]]) {
    mesh(new THREE.CylinderGeometry(r * 0.8, r * 1.1, 30, 18), bark, V(x, 15, z), null, scene);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.28 + rnd(); limb(scene, bark2, V(x + Math.cos(a) * r * 0.8, 2.4, z + Math.sin(a) * r * 0.8), V(x + Math.cos(a) * r * 2.2, 0, z + Math.sin(a) * r * 2.2), r * 0.32, r * 0.12, 10); }
    for (let k = 0; k < 4; k++) ell(scene, mossM, V(x + rr(-r, r) * 0.7, rr(1, 10), z + r * 0.85), [0.7, 0.4, 0.3]);
  }
  for (let i = 0; i < 26; i++) {
    const x = rr(-14, 14), z = rr(-14, 4), y0 = rr(9, 16), len = rr(4, 9);
    const c = new THREE.CatmullRomCurve3([V(x, y0, z), V(x + rr(-0.5, 0.5), y0 - len * 0.5, z + rr(-0.4, 0.4)), V(x + rr(-0.6, 0.6), y0 - len, z)]);
    mesh(new THREE.TubeGeometry(c, 16, 0.05, 5), mossD, null, null, scene);
    for (let k = 0; k < 6; k++) { const p = c.getPointAt(k / 6); const lf = mesh(new THREE.CircleGeometry(0.16, 6), mossM, p, [1, 0.55, 1], scene); lf.rotation.set(rnd() * 3, rnd() * 3, 0); lf.material.side = THREE.DoubleSide; }
  }
  // ferns
  const fernM = new THREE.MeshStandardMaterial({ color: "#5a8a30", side: THREE.DoubleSide, roughness: 0.8 });
  const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.bezierCurveTo(0.9, 0.6, 1.0, 2.6, 0, 4.2); fs.bezierCurveTo(-1.0, 2.6, -0.9, 0.6, 0, 0);
  const fernGeo = new THREE.ShapeGeometry(fs, 8);
  for (let i = 0; i < 40; i++) {
    const x = rr(-14, 14), z = rr(-12, 12);
    if (Math.hypot(x, z) < 5 || Math.hypot(x - 3.5, z - 6) < 1.5) continue;
    for (let k = 0; k < 7; k++) { const lf = new THREE.Mesh(fernGeo, fernM); lf.position.set(x, 0.02, z); lf.rotation.set(0, (k / 7) * 6.28, 0); lf.rotateX(-1.0); lf.scale.setScalar(rr(0.25, 0.38)); scene.add(lf); }
  }
  // sun shafts
  const sm = shaftMat("#fff2b0", 0.17);
  for (const [x, z] of [[-2, -3], [4, 2], [-7, 3]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 2.0, 24, 20, 1, true), sm); s.position.set(x, 12, z); s.rotation.z = 0.2; scene.add(s); }

  // ---- the mantis ----
  const M = new THREE.Group(); scene.add(M); M.position.set(-0.5, 0, -0.8); M.rotation.y = 0.45;
  const thorn = std("#3a2814", { roughness: 0.7 });
  const thorns = (a, b, n, len = 0.35, side = V(0, 1, 0)) => {
    for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, (i + 0.5) / n); const t = mesh(new THREE.ConeGeometry(0.06, len, 5), thorn, p, null, M); t.quaternion.setFromUnitVectors(V(0, 1, 0), side.clone().add(V(rr(-0.4, 0.4), rr(-0.2, 0.2), rr(-0.4, 0.4))).normalize()); t.translateY(len * 0.3); }
  };
  // abdomen (curled up behind), leaf wings over it
  const abC = V(0, 3.0, -2.6);
  const ab = ell(M, bark, abC, [1.25, 1.05, 2.2]); ab.rotation.x = -0.35;
  for (let i = 0; i < 18; i++) ell(M, i % 2 ? mossM : mossD, V(rr(-0.9, 0.9), rr(3.4, 4.0), rr(-4, -1.4)), [rr(0.2, 0.4), 0.15, rr(0.2, 0.4)]);
  const leafShape = new THREE.Shape(); leafShape.moveTo(0, 0); leafShape.bezierCurveTo(0.9, 0.6, 1.0, 2.6, 0, 4.2); leafShape.bezierCurveTo(-1.0, 2.6, -0.9, 0.6, 0, 0);
  const wingM = new THREE.MeshStandardMaterial({ color: "#7ab83a", transparent: true, opacity: 0.88, side: THREE.DoubleSide, roughness: 0.6, emissive: "#1a3008" });
  for (const s of [-1, 1]) {
    const w = mesh(new THREE.ShapeGeometry(leafShape, 16), wingM, V(s * 0.35, 4.4, -0.9), null, M);
    w.quaternion.setFromUnitVectors(V(0, 1, 0), V(s * 0.45, 0.75, -1).normalize()); w.rotateY(s * 1.1); w.scale.set(1.25, 1.2, 1);
    const vein = mesh(new THREE.BoxGeometry(0.05, 4.0, 0.03), std("#4a7a20"), V(0, 0, 0), null, w); vein.position.set(0, 2.0, 0.02);
  }
  // thorax (upright), the glowing seed core in a bramble cage
  const thA = V(0, 3.4, -0.6), thB = V(0, 5.3, 1.0);
  limb(M, bark, thA, thB, 0.62, 0.42);
  thorns(thA, thB, 6, 0.4, V(0, 0.4, -1));
  const coreP = V(0, 4.3, -0.95);
  ell(M, glow("#d8ff5a", 4.5), coreP, [0.42, 0.42, 0.42]);
  for (let k = 0; k < 5; k++) { const t = mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 20), bark2, coreP, null, M); t.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); }
  coreL.position.copy(coreP).applyMatrix4(M.matrixWorld);
  M.updateMatrixWorld(true); coreL.position.copy(M.localToWorld(coreP.clone()));
  // head: wide wedge with one big amber eye + two small
  const hC = V(0, 6.0, 1.5);
  const hd = ell(M, bark, hC, [0.95, 0.62, 0.62]);
  const jawM = ell(M, bark2, V(0, 5.6, 1.85), [0.5, 0.42, 0.45]);
  ell(M, glow("#ffb020", 5), V(0, 6.05, 2.05), [0.34, 0.34, 0.22]);
  ell(M, std("#2a1400"), V(0, 6.05, 2.25), [0.08, 0.2, 0.05]);
  mesh(new THREE.TorusGeometry(0.38, 0.08, 8, 20), bark2, V(0, 6.05, 2.06), null, M);
  for (const s of [-1, 1]) {
    ell(M, glow("#ff9a10", 2.6), V(s * 0.78, 6.2, 1.6), [0.2, 0.24, 0.2]);
    const md = mesh(new THREE.ConeGeometry(0.12, 0.7, 6), bark2, V(s * 0.25, 5.25, 2.1), null, M); md.rotation.set(Math.PI - 0.4, 0, s * 0.5);
    const ac = new THREE.CatmullRomCurve3([V(s * 0.3, 6.5, 1.7), V(s * 0.8, 7.6, 2.2), V(s * 1.6, 8.2, 1.6), V(s * 2.2, 8.0, 0.8)]);
    mesh(new THREE.TubeGeometry(ac, 20, 0.04, 5), bark2, null, null, M);
    const lf = mesh(new THREE.ShapeGeometry(leafShape, 8), wingM, V(s * 2.2, 8.0, 0.8), [0.12, 0.12, 0.12], M); lf.rotation.set(0.5, s, 0);
    const hornT = mesh(new THREE.ConeGeometry(0.16, 0.9, 6), bark2, V(s * 0.75, 6.55, 1.3), null, M); hornT.rotation.set(-0.4, 0, s * -0.6);
  }
  // four walking legs (jointed, thorny)
  const legs = [
    [V(0.55, 3.6, 0.0), V(2.6, 4.6, 1.1), V(3.4, 0.05, 2.0)],
    [V(-0.55, 3.6, 0.0), V(-2.6, 4.6, 1.0), V(-3.3, 0.05, 2.1)],
    [V(0.6, 3.3, -1.1), V(2.9, 4.3, -1.8), V(3.8, 0.05, -2.8)],
    [V(-0.6, 3.3, -1.1), V(-2.9, 4.3, -1.8), V(-3.7, 0.05, -2.9)],
  ];
  for (const [a, b, c] of legs) {
    limb(M, bark, a, b, 0.32, 0.24); limb(M, bark2, b, c, 0.22, 0.1);
    thorns(a, b, 3, 0.3); thorns(b, c, 4, 0.28, V(0, 0, 1));
    ell(M, mossM, b, [0.26, 0.2, 0.26]);
  }
  // scythe arms raised: femur up, curved bramble blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0.2); bladeShape.quadraticCurveTo(1.7, -0.1, 1.25, -3.0); bladeShape.quadraticCurveTo(0.75, -1.2, -0.05, -0.45); bladeShape.lineTo(0, 0.2);
  const bladeG = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 16 });
  const edge = std("#8a6a3a", { roughness: 0.55 });
  for (const s of [-1, 1]) {
    const sh = V(s * 0.45, 5.0, 1.05), el = V(s * 1.35, 6.7, 2.2);
    limb(M, bark, sh, el, 0.36, 0.28); thorns(sh, el, 4, 0.32, V(s, 0.3, 0.6));
    const bl = mesh(bladeG, edge, el, [1.15, 1.15, 1], M);
    bl.rotation.set(0, -Math.PI / 2 + s * 0.75, 0);
    for (let k = 0; k < 6; k++) { const t = mesh(new THREE.ConeGeometry(0.07, 0.42, 5), thorn, V(0.2 + k * 0.12, -0.5 - k * 0.36, 0.08), null, bl); t.rotation.z = Math.PI / 2 + 0.5; }
    // vines draped off the arms
    const vc = new THREE.CatmullRomCurve3([el, el.clone().add(V(s * 0.2, -1.2, 0.2)), el.clone().add(V(s * 0.1, -2.4, -0.1))]);
    mesh(new THREE.TubeGeometry(vc, 12, 0.04, 5), mossD, null, null, M);
  }
  // spores drifting
  const ep = [];
  for (let i = 0; i < 300; i++) ep.push(rr(-12, 12), rr(0.5, 10), rr(-12, 9));
  const eg = new THREE.BufferGeometry(); eg.setAttribute("position", new THREE.Float32BufferAttribute(ep, 3));
  scene.add(new THREE.Points(eg, new THREE.PointsMaterial({ color: "#e8ff9a", size: 0.07, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })));

  hero(scene, V(5.4, 0, 3.4), Math.atan2(-5.9, -4.2));
  const key = new THREE.PointLight("#fff4d0", 40, 30, 1.4); key.position.set(5, 7, 9); scene.add(key);
  camera.position.set(12.5, 3.0, 9.5);
  camera.lookAt(-0.3, 4.2, -0.6);
}

({ wolf: buildWolf, serpent: buildSerpent, mantis: buildMantis })[BOSS]();
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.45, 0.45, 0.88));
composer.addPass(new OutputPass());
composer.render();
composer.render();
window.__done = true;
