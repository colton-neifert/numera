/**
 * Run 470 RUSTBACKS: shared soldier effects (three.js, no React):
 *  - the awareness badge textures: a "?" that fills red from the bottom like a loading bar, then an orange "!"
 *  - the defeat dust: a pooled Points cloud seeded from the body's own vertices (so the black shape breaks up in
 *    place) that blows away on the wind and fades
 *  - a short swipe ribbon behind a swinging weapon (same idea as the hero's SwordTrail, one draw call)
 */
import * as THREE from "three";

// ---------- awareness badges ----------
const LEVELS = 10;
let badgeTex: THREE.CanvasTexture[] | null = null;
function drawBadge(fill: number, bang: boolean) {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 96;
  const g = c.getContext("2d")!;
  g.font = "900 82px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const ch = bang ? "!" : "?";
  g.lineJoin = "round";
  g.lineWidth = 12;
  g.strokeStyle = "#1a1010";
  g.strokeText(ch, 32, 84);
  g.fillStyle = bang ? "#ff9a1a" : "#f4ece0";
  g.fillText(ch, 32, 84);
  if (!bang && fill > 0) {
    g.save();
    const top = 84 - 72 * fill;
    g.beginPath();
    g.rect(0, top, 64, 96 - top);
    g.clip();
    g.fillStyle = "#e8281e";
    g.fillText(ch, 32, 84);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** index 0..LEVELS = "?" filled that much; LEVELS + 1 = "!" */
export function badgeTextures() {
  if (!badgeTex) {
    badgeTex = [];
    for (let i = 0; i <= LEVELS; i++) badgeTex.push(drawBadge(i / LEVELS, false));
    badgeTex.push(drawBadge(1, true));
  }
  return badgeTex;
}
export function badgeIndex(meter: number, bang: boolean) {
  return bang ? LEVELS + 1 : Math.max(1, Math.min(LEVELS, Math.round(meter * LEVELS)));
}

// ---------- defeat dust ----------
const MAXP = 1400;
export class DustPool {
  geo = new THREE.BufferGeometry();
  pos = new Float32Array(MAXP * 3);
  vel = new Float32Array(MAXP * 3);
  life = new Float32Array(MAXP);
  age = new Float32Array(MAXP);
  alpha = new Float32Array(MAXP);
  grey = new Float32Array(MAXP);
  next = 0;
  live = 0;
  points: THREE.Points;
  constructor() {
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("alpha", new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("grey", new THREE.BufferAttribute(this.grey, 1));
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { size: { value: 46 } },
      vertexShader: `attribute float alpha; attribute float grey; varying float vA; varying float vG; uniform float size;
        void main(){ vA = alpha; vG = grey; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * (0.35 + alpha*0.65) / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; varying float vG;
        void main(){ vec2 q = gl_PointCoord - 0.5; float d = dot(q,q); if (d > 0.25) discard; gl_FragColor = vec4(vec3(vG), vA * (1.0 - d*3.2)); }`,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }
  /** Seed dust from a set of world-space points, blowing toward (wx, wz). */
  burst(pts: THREE.Vector3[], wx: number, wz: number) {
    for (const p of pts) {
      const i = this.next;
      this.next = (this.next + 1) % MAXP;
      this.pos[i * 3] = p.x;
      this.pos[i * 3 + 1] = p.y;
      this.pos[i * 3 + 2] = p.z;
      const r = Math.random();
      this.vel[i * 3] = wx * (0.3 + r * 0.8) + (Math.random() - 0.5) * 0.5;
      this.vel[i * 3 + 1] = 0.15 + Math.random() * 0.55;
      this.vel[i * 3 + 2] = wz * (0.3 + r * 0.8) + (Math.random() - 0.5) * 0.5;
      this.life[i] = 1.1 + Math.random() * 1.3;
      // a short hold so the black shape stands a beat before it blows apart (higher points leave first)
      this.age[i] = -Math.max(0, 0.45 - (p.y % 2) * 0.12) * Math.random();
      this.grey[i] = 0.06 + Math.random() * 0.22;
      this.alpha[i] = 1;
    }
    this.live = Math.max(this.live, 3);
  }
  step(dt: number) {
    if (this.live <= 0) return;
    let any = false;
    for (let i = 0; i < MAXP; i++) {
      if (this.life[i]! <= 0) continue;
      this.age[i]! += dt;
      const a = this.age[i]!;
      if (a >= this.life[i]!) {
        this.life[i] = 0;
        this.alpha[i] = 0;
        continue;
      }
      any = true;
      if (a < 0) continue;
      const u = a / this.life[i]!;
      const k = Math.min(1, a * 1.6);
      this.pos[i * 3]! += this.vel[i * 3]! * dt * k;
      this.pos[i * 3 + 1]! += this.vel[i * 3 + 1]! * dt * k;
      this.pos[i * 3 + 2]! += this.vel[i * 3 + 2]! * dt * k;
      this.vel[i * 3]! *= 1 + dt * 0.6;
      this.vel[i * 3 + 2]! *= 1 + dt * 0.6;
      this.grey[i] = Math.min(0.62, this.grey[i]! + dt * 0.25); // ash lightens as it drifts
      this.alpha[i] = 1 - u * u;
    }
    (this.geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute("alpha") as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute("grey") as THREE.BufferAttribute).needsUpdate = true;
    if (!any) this.live--;
  }
}

/** World-space sample points from every mesh under `root` (about `n` in total). */
export function samplePoints(root: THREE.Object3D, n: number): THREE.Vector3[] {
  const meshes: THREE.Mesh[] = [];
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.visible) meshes.push(o as THREE.Mesh);
  });
  let total = 0;
  for (const m of meshes) total += m.geometry.getAttribute("position").count;
  const out: THREE.Vector3[] = [];
  for (const m of meshes) {
    const p = m.geometry.getAttribute("position");
    const k = Math.max(4, Math.round((n * p.count) / Math.max(1, total)));
    for (let j = 0; j < k; j++) {
      const i = Math.floor(Math.random() * p.count);
      out.push(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(m.matrixWorld));
    }
  }
  return out;
}

// ---------- swipe ribbon ----------
const TS = 12;
export class SwipeTrail {
  geo = new THREE.BufferGeometry();
  pos = new Float32Array(TS * 2 * 3);
  col = new Float32Array(TS * 2 * 3);
  ages: number[] = [];
  base: THREE.Vector3[] = [];
  tip: THREE.Vector3[] = [];
  mesh: THREE.Mesh;
  constructor(color = "#ffd090") {
    const idx: number[] = [];
    for (let i = 0; i < TS - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    this.geo.setIndex(idx);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.tint = new THREE.Color(color);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 4;
  }
  tint: THREE.Color;
  push(b: THREE.Vector3, t: THREE.Vector3) {
    this.base.unshift(b.clone());
    this.tip.unshift(t.clone());
    this.ages.unshift(0);
    if (this.ages.length > TS) {
      this.ages.length = TS;
      this.base.length = TS;
      this.tip.length = TS;
    }
  }
  step(dt: number) {
    for (let i = 0; i < this.ages.length; i++) this.ages[i]! += dt;
    while (this.ages.length && this.ages[this.ages.length - 1]! > 0.2) {
      this.ages.pop();
      this.base.pop();
      this.tip.pop();
    }
    const n = this.ages.length;
    this.mesh.visible = n >= 2;
    if (n < 2) return;
    for (let i = 0; i < TS; i++) {
      const j = Math.min(i, n - 1);
      const b = this.base[j]!, t = this.tip[j]!;
      this.pos.set([b.x, b.y, b.z, t.x, t.y, t.z], i * 6);
      const f = i < n ? Math.max(0, 1 - this.ages[j]! / 0.2) * (1 - i / TS) : 0;
      this.col.set([this.tint.r * f * 0.25, this.tint.g * f * 0.25, this.tint.b * f * 0.25, this.tint.r * f, this.tint.g * f, this.tint.b * f], i * 6);
    }
    (this.geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
  }
}
