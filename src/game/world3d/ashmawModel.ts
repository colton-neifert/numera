import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Brief 20 phase 7: Ashmaw's body, built from the approved concept (screenshots/run161/boss-wolf.png): cooled lava
 * rock plates over a glowing magma body, stone teeth, glowing eyes, a fire mane down the neck and a fire-tipped
 * tail. Faces +z. Every moving part is ONE merged geometry per material (rock = flat-shaded vertex colours, glow =
 * unlit vertex colours, flame = additive), so the whole wolf is ~16 draw calls and no lights.
 */
export type PartGeo = { rock: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null; flame: THREE.BufferGeometry | null };
export type WolfGeo = {
  body: PartGeo;
  head: PartGeo;
  jaw: PartGeo;
  legs: PartGeo[];
  core: THREE.BufferGeometry;
  /** pivots (model space) */
  neck: THREE.Vector3;
  jawAt: THREE.Vector3;
  hips: THREE.Vector3[];
  mouth: THREE.Vector3;
  coreAt: THREE.Vector3;
};

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function buildWolfGeo(): WolfGeo {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const rr = (a: number, b: number) => a + (b - a) * rnd();
  type Bin = { rock: THREE.BufferGeometry[]; glow: THREE.BufferGeometry[]; flame: THREE.BufferGeometry[] };
  const bin = (): Bin => ({ rock: [], glow: [], flame: [] });
  const col = new THREE.Color();
  const m4 = new THREE.Matrix4();
  const one = V(1, 1, 1);
  /** Bake a primitive into a bin: non-indexed, position + colour only, moved by (pos, quat, scale) minus `origin`. */
  function put(list: THREE.BufferGeometry[], geo: THREE.BufferGeometry, color: string | ((y: number) => string), pos: THREE.Vector3, scale?: THREE.Vector3, quat?: THREE.Quaternion, origin?: THREE.Vector3) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position") g.deleteAttribute(k);
    const p = g.attributes.position as THREE.BufferAttribute;
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      col.set(typeof color === "string" ? color : color(p.getY(i)));
      c[i * 3] = col.r;
      c[i * 3 + 1] = col.g;
      c[i * 3 + 2] = col.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    m4.compose(origin ? pos.clone().sub(origin) : pos, quat ?? new THREE.Quaternion(), scale ?? one);
    g.applyMatrix4(m4);
    list.push(g);
  }
  const SPH = new THREE.SphereGeometry(1, 10, 7);
  function rockGeo(r: number, jit = 0.25) {
    const g = new THREE.IcosahedronGeometry(r, 0);
    const p = g.attributes.position as THREE.BufferAttribute;
    const map = new Map<string, number>();
    for (let i = 0; i < p.count; i++) {
      const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!map.has(k)) map.set(k, 1 + (rnd() - 0.5) * jit * 2);
      const s = map.get(k)!;
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
    }
    return g;
  }
  const PLATE = ["#4a3a32", "#5a463a", "#3a2e2a"];
  const DARK = "#2e2422";
  const TOOTH = "#d8cbb0";
  const MAGMA = "#ff520c";
  const ell = (b: Bin, color: string, c: THREE.Vector3, r: number[], o?: THREE.Vector3) => put(b.glow, SPH, color, c, V(r[0]!, r[1]!, r[2]!), undefined, o);
  const ellRock = (b: Bin, color: string, c: THREE.Vector3, r: number[], o?: THREE.Vector3) => put(b.rock, SPH, color, c, V(r[0]!, r[1]!, r[2]!), undefined, o);
  function limb(list: THREE.BufferGeometry[], color: string, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, o?: THREE.Vector3) {
    const d = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(r2, r1, d.length(), 8, 1, true);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
    put(list, g, color, a.clone().addScaledVector(d, 0.5), undefined, q, o);
    put(list, SPH, color, a, V(r1, r1, r1), undefined, o);
    put(list, SPH, color, b, V(r2, r2, r2), undefined, o);
  }
  function plateEll(b: Bin, c: THREE.Vector3, r: number[], n: number, size: number, o?: THREE.Vector3) {
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1;
      const th = rnd() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const dir = V(s * Math.cos(th), u, s * Math.sin(th));
      const p = V(c.x + dir.x * r[0]!, c.y + dir.y * r[1]!, c.z + dir.z * r[2]!);
      const nrm = V(dir.x / r[0]!, dir.y / r[1]!, dir.z / r[2]!).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), nrm);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), rnd() * 6.28));
      put(b.rock, rockGeo(size * rr(0.75, 1.25), 0.22), PLATE[i % 3]!, p, V(1, 0.38, 1), q, o);
    }
  }
  function plateLimb(b: Bin, a: THREE.Vector3, e: THREE.Vector3, r1: number, r2: number, rings: number, per: number, size: number, o?: THREE.Vector3) {
    const d = e.clone().sub(a);
    const ax = d.clone().normalize();
    const up = Math.abs(ax.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    const s1 = new THREE.Vector3().crossVectors(ax, up).normalize();
    const s2 = new THREE.Vector3().crossVectors(ax, s1).normalize();
    for (let i = 0; i < rings; i++) {
      const t = (i + 0.5) / rings;
      const r = r1 + (r2 - r1) * t;
      for (let k = 0; k < per; k++) {
        const an = (k / per) * Math.PI * 2 + rr(-0.2, 0.2) + i * 0.4;
        const nrm = s1.clone().multiplyScalar(Math.cos(an)).addScaledVector(s2, Math.sin(an));
        const p = a.clone().addScaledVector(d, t).addScaledVector(nrm, r);
        const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), nrm);
        put(b.rock, rockGeo(size * rr(0.75, 1.2), 0.22), PLATE[(i + k) % 3]!, p, V(1, 0.4, 1), q, o);
      }
    }
  }
  /** Flame tongue: open cone, pale at the tip (the material colour tints it orange, or blue-white in phase 2). */
  function flame(list: THREE.BufferGeometry[], p: THREE.Vector3, r: number, h: number, rx: number, rz: number, o?: THREE.Vector3) {
    const g = new THREE.ConeGeometry(r, h, 6, 1, true);
    g.translate(0, h / 2, 0);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz));
    put(list, g, (y) => (y > h * 0.5 ? "#ffffff" : y > h * 0.15 ? "#d8d8d8" : "#a0a0a0"), p, undefined, q, o);
  }

  // ---- body (torso, spine, tail): pivot at the model origin
  const body = bin();
  const torso = [
    { c: V(0, 3.05, 1.2), r: [1.45, 1.55, 1.65], n: 80 },
    { c: V(0, 2.95, -0.35), r: [1.1, 1.18, 1.4], n: 48 },
    { c: V(0, 2.85, -1.75), r: [1.25, 1.3, 1.3], n: 60 },
  ];
  for (const t of torso) {
    ell(body, MAGMA, t.c, t.r.map((v) => v * 0.97));
    plateEll(body, t.c, t.r, t.n, 0.42);
  }
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const p = V(0, 4.25 - t * 0.9 + Math.sin(t * 3.1) * 0.2, 1.6 - t * 4.0);
    put(body.rock, new THREE.ConeGeometry(0.22, 0.9 - t * 0.4, 5), DARK, p, undefined, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0, 0)));
  }
  const tail = new THREE.CatmullRomCurve3([V(0, 3.2, -2.8), V(0, 3.9, -3.9), V(0.3, 3.6, -5.0), V(0.5, 4.3, -5.8)]);
  for (let i = 0; i < 8; i++) {
    const a = tail.getPointAt(i / 8);
    const b = tail.getPointAt((i + 1) / 8);
    limb(body.rock, i % 2 ? "#2b211d" : "#3a2e2a", a, b, 0.5 - (i / 8) * 0.34, 0.5 - ((i + 1) / 8) * 0.34);
  }
  for (let i = 0; i < 7; i++) flame(body.flame, tail.getPointAt(0.84 + i * 0.022), 0.26, 1.4, rr(-0.4, 0.4), rr(-0.4, 0.4));
  // the core on its back: a bright magma heart under a gap in the plates (hit it when he is down)
  const coreAt = V(0, 4.15, -0.4);

  // ---- head + neck + mane: pivot at the neck root
  const neck = V(0, 3.7, 2.1);
  const head = bin();
  const nA = V(0, 3.7, 2.1);
  const nB = V(0, 4.45, 3.0);
  limb(head.glow, MAGMA, nA, nB, 0.95, 0.75, neck);
  plateLimb(head, nA, nB, 0.95, 0.75, 4, 10, 0.38, neck);
  const hc = V(0, 4.65, 3.45);
  ell(head, MAGMA, hc, [0.92, 0.8, 0.98], neck);
  plateEll(head, hc, [0.95, 0.83, 1.0], 30, 0.28, neck);
  limb(head.rock, DARK, V(0, 4.45, 3.95), V(0, 4.1, 5.7), 0.55, 0.3, neck);
  ellRock(head, "#0e0a0a", V(0, 4.18, 5.88), [0.24, 0.18, 0.18], neck);
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1]) {
      const t = i / 4;
      put(head.rock, new THREE.ConeGeometry(0.07, 0.32 - t * 0.1, 5), TOOTH, V(s * (0.36 - t * 0.12), 4.0 - t * 0.22, 4.0 + t * 1.5), undefined, new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)), neck);
    }
  for (const s of [-1, 1]) {
    ell(head, "#fff090", V(s * 0.5, 4.86, 4.3), [0.2, 0.11, 0.14], neck);
    put(head.rock, rockGeo(0.24, 0.15), DARK, V(s * 0.5, 5.08, 4.15), V(1.4, 0.45, 0.8), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, s * 0.45)), neck);
    put(head.rock, new THREE.ConeGeometry(0.34, 1.3, 5), PLATE[0]!, V(s * 0.55, 5.55, 3.05), undefined, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0, s * -0.3)), neck);
  }
  for (let i = 0; i < 40; i++) {
    const t = rnd();
    const p = V(rr(-0.9, 0.9) * (1 - t * 0.4), 4.95 - t * 0.8 + rr(-0.1, 0.2), 3.0 - t * 2.4);
    // mane runs from the head back down the neck onto the shoulders (the shoulder end still rides the head pivot)
    flame(head.flame, p, rr(0.18, 0.34), rr(1.0, 2.0), -1.0 + rr(-0.3, 0.25), rr(-0.5, 0.5) * Math.sign(p.x || 1), neck);
  }

  // ---- lower jaw: pivot at the jaw hinge (inside the head pivot)
  const jawAt = V(0, 3.9, 3.8);
  const jaw = bin();
  limb(jaw.rock, DARK, V(0, 3.9, 3.8), V(0, 3.45, 5.3), 0.4, 0.24, jawAt);
  ell(jaw, "#ffb030", V(0, 3.86, 4.6), [0.3, 0.2, 0.85], jawAt);
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1]) {
      const t = i / 4;
      put(jaw.rock, new THREE.ConeGeometry(0.06, 0.24 - t * 0.08, 5), TOOTH, V(s * (0.3 - t * 0.1), 3.95 - t * 0.38, 4.0 + t * 1.15), undefined, undefined, jawAt);
    }
  const mouth = V(0, 4.0, 5.4);

  // ---- legs: pivot at each hip
  const LEGS: THREE.Vector3[][] = [
    [V(1.0, 3.0, 1.65), V(1.12, 1.6, 1.85), V(1.08, 0.5, 2.05), V(1.08, 0.25, 2.35)],
    [V(-1.0, 3.0, 1.65), V(-1.12, 1.6, 1.85), V(-1.08, 0.5, 2.05), V(-1.08, 0.25, 2.35)],
    [V(0.95, 3.0, -1.9), V(1.08, 1.85, -1.2), V(1.06, 0.95, -2.4), V(1.06, 0.25, -2.1)],
    [V(-0.95, 3.0, -1.9), V(-1.08, 1.85, -1.2), V(-1.06, 0.95, -2.4), V(-1.06, 0.25, -2.1)],
  ];
  const legs = LEGS.map(([a, b, c, d]) => {
    const L = bin();
    limb(L.glow, MAGMA, a!, b!, 0.66, 0.44, a);
    plateLimb(L, a!, b!, 0.66, 0.44, 4, 9, 0.4, a);
    limb(L.glow, MAGMA, b!, c!, 0.42, 0.3, a);
    plateLimb(L, b!, c!, 0.42, 0.3, 3, 8, 0.3, a);
    limb(L.rock, DARK, c!, d!, 0.32, 0.3, a);
    ellRock(L, DARK, d!, [0.48, 0.26, 0.62], a);
    for (let k = -1; k <= 1; k++)
      put(L.rock, new THREE.ConeGeometry(0.08, 0.38, 5), TOOTH, V(d!.x + k * 0.2, d!.y - 0.05, d!.z + 0.62), undefined, new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + 0.35, 0, 0)), a);
    return L;
  });

  const merge = (b: Bin): PartGeo => {
    const f = (l: THREE.BufferGeometry[], normals: boolean) => {
      if (!l.length) return null;
      const g = mergeGeometries(l, false);
      l.forEach((x) => x.dispose());
      if (g && normals) g.computeVertexNormals(); // non-indexed: flat facets, the low-poly look
      return g;
    };
    return { rock: f(b.rock, true), glow: f(b.glow, false), flame: f(b.flame, false) };
  };
  const coreGeo = new THREE.OctahedronGeometry(0.62, 0);
  coreGeo.scale(1, 1.35, 1);
  return {
    body: merge(body),
    head: merge(head),
    jaw: merge(jaw),
    legs: legs.map(merge),
    core: coreGeo,
    neck,
    jawAt,
    hips: LEGS.map((l) => l[0]!.clone()),
    mouth,
    coreAt,
  };
}
