import * as THREE from "three";
import { clamp01, smoothStep } from "../npcLifeRules";
const _fire = { kneel: 0, recline: 0 };

/** Shared resting rule: bake upper-back and hip contacts once per pose kind, then only read the table. */
export type RestKind = "fire" | "nap" | "bed";
export interface RestBody {
  geos: Partial<Record<string, THREE.BufferGeometry>>;
  rest: THREE.Vector3[];
  soleY: number;
}
export const COTTAGE_MATTRESS_TOP = 0.64;
const SINK = 0.015;
const N = 40;
const J = {
  root: 0,
  torso: 1,
  head: 2,
  armL: 3,
  armR: 4,
  foreL: 5,
  foreR: 6,
  handL: 7,
  handR: 8,
  legL: 9,
  legR: 10,
  shinL: 11,
  shinR: 12,
  footL: 13,
  footR: 14,
  fistL: 19,
  fistR: 20,
  skirt: 21,
};
const MAIN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 21];

export interface RestContact {
  kind: RestKind;
  active: boolean;
  u: number;
  outer: { current: THREE.Object3D | null };
  /** Height of the surface under the outer group. */
  surfaceY: number;
  yaw: number;
  /** Terrain gradients in world space. */
  gx: number;
  gz: number;
  hop: number;
  kickL: number;
  kickR: number;
  lean: number;
  twitch: number;
  /** Cached terrain sample location. */
  tx: number;
  tz: number;
  tyaw: number;
  place: THREE.Group | null;
  table: Float32Array | null;
  K: number;
  soleY: number;
  /** Horizontal offset inside the outer group (bed). */
  shiftZ: number;
  /** Yaw actually combined in Euler XYZ by the napper; see resolveRestContact. */
  basePos: THREE.Vector3;
  baseQuat: THREE.Quaternion;
  applied: boolean;
  current: boolean;
  heightAt: ((x: number, z: number) => number) | null;
  terrainTable: Float32Array | null;
  terrainBase: Float32Array | null;
  terrainDone: Uint8Array;
}

const contacts = new Map<string, RestContact>();
export function createRestContact(
  kind: RestKind,
  outer: { current: THREE.Object3D | null },
): RestContact {
  const c: RestContact = {
    kind,
    active: false,
    u: 0,
    outer,
    surfaceY: 0,
    yaw: 0,
    gx: 0,
    gz: 0,
    hop: 0,
    lean: 0,
    twitch: 0,
    kickL: 0,
    kickR: 0,
    tx: NaN,
    tz: NaN,
    tyaw: NaN,
    place: null,
    table: null,
    K: 1,
    soleY: 0,
    shiftZ: 0,
    basePos: new THREE.Vector3(),
    baseQuat: new THREE.Quaternion(),
    applied: false,
    current: false,
    heightAt: null,
    terrainTable: null,
    terrainBase: null,
    terrainDone: new Uint8Array(N + 1),
  };
  return c;
}
export function registerRestContact(id: string, c: RestContact) {
  contacts.set(id, c);
  return () => {
    if (contacts.get(id) === c) {
      contacts.delete(id);
      blankets.get(c)?.group.removeFromParent();
      blankets.delete(c);
    }
  };
}
export function getRestContact(id?: string): RestContact | undefined {
  return id ? contacts.get(id) : undefined;
}

/** Fit a plane to the ground under the resting body; resample only after the spot or facing changes. */
export function setRestGround(
  c: RestContact,
  x: number,
  z: number,
  yaw: number,
  heightAt: (x: number, z: number) => number,
) {
  c.yaw = yaw;
  if (Math.abs(x - c.tx) < 0.001 && Math.abs(z - c.tz) < 0.001 && Math.abs(yaw - c.tyaw) < 0.01)
    return;
  c.tx = x;
  c.tz = z;
  c.tyaw = yaw;
  c.heightAt = heightAt;
  c.terrainDone.fill(0);
  const scale = c.K > 0 && c.table ? c.K / 1.2 : 1;
  // Local forward (+z) for a person reclining by the fire; local -x for the napper.
  let sn = 0,
    sa = 0,
    sb = 0,
    sh = 0,
    saa = 0,
    sbb = 0,
    sab = 0,
    sah = 0,
    sbh = 0;
  const co = Math.cos(yaw),
    si = Math.sin(yaw);
  for (let i = 0; i < 5; i++) {
    for (let j = -1; j <= 1; j++) {
      const along = i / 4;
      const lx = c.kind === "nap" ? (0.15 - along * 1.9) * scale : j * 0.4 * scale;
      const lz = c.kind === "nap" ? j * 0.4 * scale : (-0.25 + along * 1.9) * scale;
      const dx = co * lx + si * lz,
        dz = -si * lx + co * lz;
      const h = heightAt(x + dx, z + dz);
      sn++;
      sa += dx;
      sb += dz;
      sh += h;
      saa += dx * dx;
      sbb += dz * dz;
      sab += dx * dz;
      sah += dx * h;
      sbh += dz * h;
    }
  }
  const xx = saa - (sa * sa) / sn,
    zz = sbb - (sb * sb) / sn,
    xz = sab - (sa * sb) / sn;
  const xh = sah - (sa * sh) / sn,
    zh = sbh - (sb * sh) / sn;
  const det = xx * zz - xz * xz;
  c.gx = (xh * zz - zh * xz) / det;
  c.gz = (zh * xx - xh * xz) / det;
  c.surfaceY = heightAt(x, z);
}

const _e = new THREE.Euler(0, 0, 0, "XYZ");
const _q = new THREE.Quaternion();
function set(b: THREE.Bone[], j: number, x: number, y: number, z: number, w: number) {
  _q.setFromEuler(_e.set(x, y, z, "XYZ"));
  if (w >= 1) b[j]!.quaternion.copy(_q);
  else if (w > 0) b[j]!.quaternion.slerp(_q, w);
}

// Farmhand lies head-west (-x), with his face (-z in the rig) turned up.
const _napUp = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, -1, 0),
  ),
);
// Bed head stays at local -z; roll the body around that axis so the face points up.
const _napOut = new THREE.Quaternion();
const _identity = new THREE.Quaternion();

/** Outer rotation of the whole body (fire uses the rig's root bone instead). */
export function restBodyRotation(
  c: Pick<RestContact, "kind" | "lean" | "twitch">,
  u: number,
  out: THREE.Quaternion,
) {
  if (c.kind === "nap") {
    const roll = smoothStep(clamp01((u - 0.4) / 0.6));
    out.setFromEuler(_e.set(c.lean * (1 - roll), 0, c.twitch, "XYZ"));
    _napOut.copy(_identity).slerp(_napUp, roll);
    return out.multiply(_napOut);
  }
  if (c.kind === "bed") {
    if (u < 0) return out.setFromEuler(_e.set(-u, 0, 0, "XYZ"));
    // Turn toward the pillow early, then lean back onto the mattress, face up.
    const turn = smoothStep(u / 0.35);
    const lean = smoothStep((u - 0.12) / 0.88);
    out.setFromAxisAngle(_localY, Math.PI * turn);
    _bedTmp.setFromAxisAngle(_localX, (Math.PI / 2) * lean);
    return out.multiply(_bedTmp);
  }
  return out.identity();
}

const _bedTmp = new THREE.Quaternion();
const _localY = new THREE.Vector3(0, 1, 0);
const _localX = new THREE.Vector3(1, 0, 0);

/** Canonical limb pose, so the displayed body matches the baked one. */
export function applyRestLimbs(
  kind: RestKind,
  u: number,
  b: THREE.Bone[],
  _tSec = 0,
  rest?: THREE.Vector3[],
  table?: Float32Array | null,
) {
  const w = smoothStep(Math.abs(u) / 0.16);
  for (let i = 0; i < MAIN.length; i++) {
    const j = MAIN[i]!;
    _base[i]!.copy(b[j]!.quaternion);
    b[j]!.quaternion.identity();
  }
  let kn = 0, lie = 0;
  if (kind === "fire") {
    const c = _fire;
    c.kneel = smoothStep(Math.max(0, u) / 0.42);
    c.recline = smoothStep((u - 0.38) / 0.44);
    kn = c.kneel * (1 - c.recline);
    lie = smoothStep((u - 0.38) / 0.62);
    set(b, J.root, (c.recline * Math.PI) / 2, 0, 0, 1);
  } else if (kind === "nap") {
    kn = smoothStep(Math.min(1, u / 0.4)) * (1 - smoothStep((u - 0.4) / 0.6));
    lie = smoothStep((u - 0.4) / 0.6);
  } else {
    lie = Math.max(0, u);
  }
  // Straight, level back. Relax the left leg and slightly bend the right knee.
  set(b, J.torso, -0.18 * kn, 0, 0, 1);
  set(b, J.head, 0, 0, 0, 1);
  const knee = 0.12 * lie;
  set(b, J.legL, 1.35 * kn, 0, 0, 1);
  set(b, J.shinL, -1.65 * kn, 0, 0, 1);
  set(b, J.legR, 1.35 * kn + knee, 0, 0, 1);
  set(b, J.shinR, -1.65 * kn - knee * 1.7, 0, 0, 1);
  set(b, J.footL, -0.3 * kn, 0, 0, 1);
  set(b, J.footR, -0.3 * kn + knee * 0.7, 0, 0, 1);
  if (rest) {
    // Spread each arm slightly toward its own side of the body.
    for (const [arm, fore] of [[J.armL, J.foreL], [J.armR, J.foreR]] as const) {
      const outward = Math.sign(rest[arm]!.x) || (arm === J.armL ? 1 : -1);
      set(b, arm, 0.15 * kn - 0.04 * lie, 0, outward * 0.16, 1);
      set(b, fore, 0.12, 0, 0, 1);
    }
    const t = b[J.torso]!;
    t.position.copy(rest[J.torso]!).sub(rest[J.root]!);
  } else {
    set(b, J.armL, 0, 0, -0.16, 1);
    set(b, J.armR, 0, 0, 0.16, 1);
    set(b, J.foreL, 0.12, 0, 0, 1);
    set(b, J.foreR, 0.12, 0, 0, 1);
  }
  const fit = table ? fitCache.get(table) : undefined;
  if (fit && lie > 0) {
    const l = lyingWeight(kind, u);
    b[J.head]!.quaternion.setFromAxisAngle(_fitX, fit.head * l);
    if (fit.pillow) b[J.torso]!.quaternion.setFromAxisAngle(_fitX, -0.10 * l);
    const add = (j: number, angle: number) => {
      _fitQ.setFromAxisAngle(_fitX, angle * l);
      b[j]!.quaternion.premultiply(_fitQ);
    };
    add(J.legL, fit.leg[0]);
    add(J.legR, fit.leg[1]);
    add(J.armL, fit.arm[0]);
    add(J.armR, fit.arm[1]);
  }
  if (w < 1) {
    for (let i = 0; i < MAIN.length; i++) {
      const j = MAIN[i]!;
      _q.copy(b[j]!.quaternion);
      b[j]!.quaternion.copy(_base[i]!).slerp(_q, w);
    }
  }
}
const _base = MAIN.map(() => new THREE.Quaternion());

// Cache vertex subsets: for a rigid part, directional extremes are enough to find its bottom in any pose.
type PointSet = { data: Float32Array; count: number };
const pointCache = new WeakMap<RestBody, PointSet>();
const tableCache = new WeakMap<
  RestBody,
  Partial<Record<RestKind, { K: number; table: Float32Array }>>
>();

function supportPoints(body: RestBody): PointSet {
  const hit = pointCache.get(body);
  if (hit) return hit;
  // 42 directions on a sphere.
  const dirs: number[] = [];
  const D = 42;
  for (let i = 0; i < D; i++) {
    const y = 1 - (2 * (i + 0.5)) / D;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963229728653;
    dirs.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  const nb = body.rest.length;
  const best = new Float32Array(nb * D).fill(Infinity);
  const groups = new Map<number, { mesh: number; i: number }>();
  const meshes = Object.entries(body.geos).filter(
    ([m, g]) => g && m !== "eyeL" && m !== "eyeR" && m !== "brow",
  );
  const picked: number[] = [];
  const selected = new Set<string>();
  const blended: number[] = [];

  meshes.forEach(([, g], mi) => {
    const p = g!.attributes.position!,
      si = g!.attributes.skinIndex!,
      sw = g!.attributes.skinWeight!;
    for (let i = 0; i < p.count; i++) {
      const j0 = si.getX(i),
        j1 = si.getY(i),
        w0 = sw.getX(i),
        w1 = sw.getY(i);
      // Alternate mouths and fists overlap; use the normally visible ones.
      if (j0 === 24 || j0 === 25 || j0 === 26 || j0 === 19 || j0 === 20) continue;
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      if (w1 > 0.001) {
        if (i % 8 === 0) blended.push(x, y, z, j0, j1, w0, w1);
        continue;
      }
      for (let d = 0; d < D; d++) {
        const v = x * dirs[d * 3]! + y * dirs[d * 3 + 1]! + z * dirs[d * 3 + 2]!;
        const k = j0 * D + d;
        if (v < best[k]!) {
          best[k] = v;
          groups.set(k, { mesh: mi, i });
        }
      }
    }
  });
  for (const { mesh, i } of groups.values()) {
    const key = mesh + ":" + i;
    if (selected.has(key)) continue;
    selected.add(key);
    const g = meshes[mesh]![1]!;
    const p = g.attributes.position!,
      si = g.attributes.skinIndex!;
    picked.push(p.getX(i), p.getY(i), p.getZ(i), si.getX(i), si.getX(i), 1, 0);
  }
  const data = new Float32Array(picked.length + blended.length);
  data.set(picked, 0);
  data.set(blended, picked.length);
  const out = { data, count: data.length / 7 };
  pointCache.set(body, out);
  return out;
}

/** Body region used for resting contact; matches the skinned garment and body vertices. */
export function restRegion(
  rest: readonly THREE.Vector3[],
  j: number,
  y: number,
): "back" | "hips" | "head" | "heelL" | "heelR" | null {
  // Keep the shoulder blades and pelvis distinct so the two contacts span the trunk.
  const t = (y - rest[J.torso]!.y) / Math.max(0.001, rest[J.head]!.y - rest[J.torso]!.y);
  if (j === J.torso) {
    if (t <= 0.22) return "hips";
    if (t >= 0.45 && t <= 0.95) return "back";
    return null;
  }
  if (j === J.root || j === J.skirt) return "hips";
  if (j === J.head) return "head";
  if (j === J.footL) return "heelL";
  if (j === J.footR) return "heelR";
  return null;
}
type RegionPoint = { p: THREE.Vector3; joints: number[]; weights: number[] };
const regionCache = new WeakMap<RestBody, [RegionPoint[], RegionPoint[]]>();
function regionPoints(body: RestBody): [RegionPoint[], RegionPoint[]] {
  const hit = regionCache.get(body);
  if (hit) return hit;
  // Keep directional extremes separately for the upper back and the hips.
  const dirs: THREE.Vector3[] = [];
  for (let i = 0; i < 64; i++) {
    const y = 1 - (2 * (i + 0.5)) / 64;
    const r = Math.sqrt(1 - y * y);
    dirs.push(new THREE.Vector3(Math.cos(i * 2.399963229728653) * r, y, Math.sin(i * 2.399963229728653) * r));
  }
  const keys = new Map<string, { best: number[]; pts: RegionPoint[] }>();
  const out: [RegionPoint[], RegionPoint[]] = [[], []];
  const temp = new THREE.Vector3();
  for (const [name, g] of Object.entries(body.geos)) {
    if (!g || name === "eyeL" || name === "eyeR" || name === "brow") continue;
    const p = g.attributes.position!, si = g.attributes.skinIndex!, sw = g.attributes.skinWeight!;
    for (let i = 0; i < p.count; i++) {
      let dominant = si.getX(i), bw = sw.getX(i);
      for (let k = 1; k < 4; k++) {
        const w = sw.getComponent(i, k);
        if (w > bw) { bw = w; dominant = si.getComponent(i, k); }
      }
      const region = restRegion(body.rest, dominant, p.getY(i));
      if (region !== "back" && region !== "hips") continue;
      const ri = region === "back" ? 0 : 1;
      temp.fromBufferAttribute(p, i);
      let blended = 0;
      for (let k = 1; k < 4; k++) blended += sw.getComponent(i, k);
      const point: RegionPoint = {
        p: temp.clone(),
        joints: [0, 1, 2, 3].map(k => si.getComponent(i, k)),
        weights: [0, 1, 2, 3].map(k => sw.getComponent(i, k)),
      };
      if (blended > 0.001) {
        if (i % 4 === 0) out[ri]!.push(point);
        continue;
      }
      const key = ri + ":" + dominant;
      let group = keys.get(key);
      if (!group) {
        group = { best: new Array(dirs.length).fill(Infinity), pts: [] };
        keys.set(key, group);
      }
      for (let d = 0; d < dirs.length; d++) {
        const value = temp.dot(dirs[d]!);
        if (value < group.best[d]!) {
          group.best[d] = value;
          group.pts[d] = point;
        }
      }
    }
  }
  for (const [key, group] of keys) {
    const unique = new Set(group.pts);
    for (const point of unique) out[Number(key[0]) as 0 | 1]!.push(point);
  }
  regionCache.set(body, out);
  return out;
}

const _regionTmp = new THREE.Vector3();
const _regionSum = new THREE.Vector3();
function lowestRegion(points: RegionPoint[], skin: THREE.Matrix4[], fallback: THREE.Vector3): THREE.Vector3 {
  const low = fallback.clone();
  let min = Infinity;
  for (const point of points) {
    _regionSum.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const w = point.weights[k]!;
      if (w <= 0) continue;
      _regionTmp.copy(point.p).applyMatrix4(skin[point.joints[k]!]!);
      _regionSum.addScaledVector(_regionTmp, w);
    }
    if (_regionSum.y < min) {
      min = _regionSum.y;
      low.copy(_regionSum);
    }
  }
  return low;
}

type Contacts = { back: THREE.Vector3; hips: THREE.Vector3 };
const contactCache = new WeakMap<Float32Array, Contacts[]>();

/** How far the body has moved from standing/kneeling to lying down. */
function lyingWeight(kind: RestKind, u: number): number {
  if (u <= 0) return 0;
  if (kind === "fire") return smoothStep((u - 0.5) / 0.32);
  if (kind === "nap") return smoothStep((u - 0.6) / 0.4);
  return smoothStep((u - 0.3) / 0.7);
}

type Fit = { head: number; pillow?: boolean; leg: [number, number]; arm: [number, number] };
const fitCache = new WeakMap<Float32Array, Fit>();
const bodyFitCache = new WeakMap<RestBody, { K: number; fit: Fit }>();
const _fitX = new THREE.Vector3(1, 0, 0);
const _fitQ = new THREE.Quaternion();

type LimbPoint = { p: THREE.Vector3; j: number };
/** Adjust relaxed limbs to each villager's build without bending the spine. */
function fitLimbs(body: RestBody, parent: readonly number[], K: number): Fit {
  const cached = bodyFitCache.get(body);
  if (cached && cached.K === K) return cached.fit;
  const bones = body.rest.map((p, j) => {
    const b = new THREE.Bone();
    b.position.copy(p);
    if (parent[j]! >= 0) b.position.sub(body.rest[parent[j]!]!);
    return b;
  });
  bones.forEach((b, j) => { if (parent[j]! >= 0) bones[parent[j]!]!.add(b); });
  applyRestLimbs("fire", 1, bones, 0, body.rest);
  const skin = bones.map(() => new THREE.Matrix4());
  const inv = body.rest.map(p => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(0, -body.soleY * K, 0), new THREE.Quaternion(), new THREE.Vector3(K, K, K),
  );
  const update = () => {
    bones[0]!.updateMatrixWorld(true);
    for (let j = 0; j < bones.length; j++)
      skin[j]!.multiplyMatrices(m, bones[j]!.matrixWorld).multiply(inv[j]!);
  };
  update();

  // Sample limb surfaces in 1.5 cm cells; retain extremes to keep the underside accurate.
  const groups = new Map<number, LimbPoint[]>();
  const cells = new Map<string, Record<string, LimbPoint>>();
  for (const [name, g] of Object.entries(body.geos)) {
    if (!g || name === "eyeL" || name === "eyeR" || name === "brow") continue;
    const pos = g.attributes.position!, si = g.attributes.skinIndex!, sw = g.attributes.skinWeight!;
    for (let i = 0; i < pos.count; i++) {
      let j = si.getX(i), bw = sw.getX(i);
      for (let k = 1; k < 4; k++) {
        if (sw.getComponent(i, k) > bw) { bw = sw.getComponent(i, k); j = si.getComponent(i, k); }
      }
      if (j < 2 || j > 14 && j !== 17 && j !== 18) continue;
      if (j === 9 || j === 10) {
        if (pos.getY(i) > body.rest[J.legL]!.y - 0.15) continue;
      }
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const key = j + ":" + Math.floor(x / .04) + ":" + Math.floor(y / .04);
      let cell = cells.get(key);
      if (!cell) { cell = {}; cells.set(key, cell); }
      const old = cell.back;
      if (!old || z > old.p.z) {
        if (old) old.p.set(x, y, z);
        else cell.back = { p: new THREE.Vector3(x, y, z), j };
      }
    }
  }
  for (const cell of cells.values()) {
    const p = cell.back!;
    let g = groups.get(p.j);
    if (!g) { g = []; groups.set(p.j, g); }
    g.push(p);
  }
  const regions = regionPoints(body);
  const fit: Fit = { head: 0, leg: [0, 0], arm: [0, 0] };
  const tmpTable = new Float32Array(0);
  fitCache.set(tmpTable, fit);
  const tmp = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const origin = new THREE.Vector3();
  const plane = () => {
    const back = lowestRegion(regions[0], skin, new THREE.Vector3());
    const hips = lowestRegion(regions[1], skin, new THREE.Vector3());
    normal.copy(back).sub(hips).setX(0).normalize();
    normal.set(0, normal.z, -normal.y).normalize();
    origin.copy(hips);
  };
  const low = (joints: number[]) => {
    let min = Infinity;
    for (const j of joints) {
      for (const p of groups.get(j) ?? []) {
        tmp.copy(p.p).applyMatrix4(skin[j]!).sub(origin);
        min = Math.min(min, tmp.dot(normal));
      }
    }
    return min;
  };
  const pose = () => {
    for (const b of bones) b.quaternion.identity();
    applyRestLimbs("fire", 1, bones, 0, body.rest, tmpTable);
    update();
  };

  for (let iter = 0; iter < 2; iter++) {
    plane();
    let best = Infinity;
    for (let a = -0.9; a <= 0.6001; a += 0.03) {
      fit.head = a;
      pose();
      const h = low([J.head]);
      const score = Math.abs(h - 0.01) + Math.max(0, -0.005 - h) * 10 + Math.abs(a) * 0.006;
      if (score < best) { best = score; selected = a; }
    }
    fit.head = selected;

    for (let side = 0; side < 2; side++) {
      best = Infinity;
      const foot = side === 0 ? J.footL : J.footR;
      const shin = side === 0 ? J.shinL : J.shinR;
      const leg = side === 0 ? J.legL : J.legR;
      for (let a = -0.24; a <= 0.2401; a += 0.01) {
        fit.leg[side] = a;
        pose();
        const h = low([foot]);
        const other = low([shin, leg]);
        const score = Math.abs(h - (side === 0 ? 0.008 : 0.018))
          + Math.max(0, -0.012 - other) * 8 + Math.abs(a) * 0.012;
        if (score < best) { best = score; selected = a; }
      }
      fit.leg[side] = selected;

      if (iter === 1) {
        best = Infinity;
        const arm = side === 0 ? J.armL : J.armR;
        const chain = [arm, arm + 2, arm + 4];
        for (let a = -0.4; a <= 0.3001; a += 0.02) {
          fit.arm[side] = a;
          pose();
          const h = low(chain);
          const score = Math.abs(h - 0.012) + Math.max(0, -0.005 - h) * 10 + Math.abs(a) * 0.008;
          if (score < best) { best = score; selected = a; }
        }
        fit.arm[side] = selected;
      }
    }
  }
  // A large head would otherwise force the neck forward to reach the ground.
  // Keep the neck relaxed and support the head with a rolled blanket instead.
  if (fit.head < -0.35) {
    fit.head = -0.32;
    fit.pillow = true;
  }
  bodyFitCache.set(body, { K, fit });
  return fit;
}
let selected = 0;

/** Height offset (metres, along the surface normal) for a body at progress u. */
export function restTable(
  body: RestBody,
  parent: readonly number[],
  K: number,
  kind: RestKind,
): Float32Array {
  let byKind = tableCache.get(body);
  if (!byKind) {
    byKind = {};
    tableCache.set(body, byKind);
  }
  const hit = byKind[kind];
  if (hit && hit.K === K) return hit.table;

  const pts = supportPoints(body);
  const regions = regionPoints(body);
  const bakedContacts: Contacts[] = [];
  const bones = body.rest.map((p, j) => {
    const b = new THREE.Bone();
    b.position.copy(p);
    if (parent[j]! >= 0) b.position.sub(body.rest[parent[j]!]!);
    return b;
  });
  bones.forEach((b, j) => {
    if (parent[j]! >= 0) bones[parent[j]!]!.add(b);
  });
  const skin = bones.map(() => new THREE.Matrix4());
  const inv = body.rest.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  const place = new THREE.Matrix4().compose(
    new THREE.Vector3(0, -body.soleY * K, 0),
    new THREE.Quaternion(),
    new THREE.Vector3(K, K, K),
  );
  const rot = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const m = new THREE.Matrix4();
  const table = new Float32Array(N + 1);
  fitCache.set(table, fitLimbs(body, parent, K));
  const underside: number[][] = [];
  const tmp = { kind, lean: 0, twitch: 0 };
  for (let n = 0; n <= N; n++) {
    const u = n / N;
    for (const b of bones) b.quaternion.identity();
    applyRestLimbs(kind, u, bones, 0, body.rest, table);
    bones[0]!.updateMatrixWorld(true);
    rot.makeRotationFromQuaternion(restBodyRotation(tmp, u, q));
    m.multiplyMatrices(rot, place);
    for (let j = 0; j < bones.length; j++)
      skin[j]!.multiplyMatrices(m, bones[j]!.matrixWorld).multiply(inv[j]!);
    let lo = Infinity;
    const cells = new Map<number, number[]>();
    const d = pts.data;
    for (let i = 0; i < pts.count; i++) {
      const o = i * 7,
        x = d[o]!,
        y = d[o + 1]!,
        z = d[o + 2]!;
      const a = skin[d[o + 3]!]!.elements;
      const w0 = d[o + 5]!,
        w1 = d[o + 6]!;
      let px = (a[0]! * x + a[4]! * y + a[8]! * z + a[12]!) * w0;
      let h = (a[1]! * x + a[5]! * y + a[9]! * z + a[13]!) * w0;
      let pz = (a[2]! * x + a[6]! * y + a[10]! * z + a[14]!) * w0;
      if (w1 > 0) {
        const b = skin[d[o + 4]!]!.elements;
        px += (b[0]! * x + b[4]! * y + b[8]! * z + b[12]!) * w1;
        h += (b[1]! * x + b[5]! * y + b[9]! * z + b[13]!) * w1;
        pz += (b[2]! * x + b[6]! * y + b[10]! * z + b[14]!) * w1;
      }
      if (h < lo) lo = h;
      const key = (Math.floor(px / 0.1) + 100) * 1000 + Math.floor(pz / 0.1) + 100;
      const cell = cells.get(key);
      if (!cell) cells.set(key, [px, h, pz]);
      else if (h < cell[1]!) {
        cell[0] = px;
        cell[1] = h;
        cell[2] = pz;
      }
    }
    underside.push(Array.from(cells.values()).flat());
    const back = lowestRegion(regions[0], skin, new THREE.Vector3(0, lo, 0.3));
    const hips = lowestRegion(regions[1], skin, new THREE.Vector3(0, lo, -0.3));
    bakedContacts.push({ back, hips });
    // Standing and kneeling keep the full body above ground; lying uses back and hips.
    const lw = lyingWeight(kind, u);
    const twoContact = -(back.y + hips.y) / 2 - 0.002;
    const target = (-lo - SINK) * (1 - lw) + twoContact * lw;
    const w = smoothStep(u / 0.075);
    table[n] = 0.005 + (target - 0.005) * w;
  }
  underCache.set(
    table,
    underside.map((p) => new Float32Array(p)),
  );
  contactCache.set(table, bakedContacts);
  tableBody.set(table, body);
  byKind[kind] = { K, table };
  return table;
}

// Lower surface of each baked pose, used once per location to adjust for uneven ground.
const underCache = new WeakMap<Float32Array, Float32Array[]>();

function terrainCorrection(c: RestContact, n: number): number {
  if (!c.heightAt || !c.table) return 0;
  if (c.terrainBase !== c.table) {
    c.terrainBase = c.table;
    c.terrainDone.fill(0);
    if (!c.terrainTable) c.terrainTable = new Float32Array(N + 1);
  }
  if (c.terrainDone[n]) return c.terrainTable![n]!;
  const pts = underCache.get(c.table)?.[n];
  let correction = 0;
  if (pts && n > 0) {
    const u = n / N;
    const amount = smoothStep(u / 0.075);
    const gx = c.gx * amount,
      gz = c.gz * amount;
    _normal.set(-gx, 1, -gz).normalize();
    _tilt.setFromUnitVectors(UP, _normal);
    _yaw.setFromAxisAngle(UP, c.tx === c.tx ? c.tyaw : c.yaw);
    _worldQ.copy(_tilt).multiply(_yaw);
    const off = c.table[n]!;
    let lo = Infinity;
    for (let i = 0; i < pts.length; i += 3) {
      _v.set(pts[i]!, pts[i + 1]! + off, pts[i + 2]!).applyQuaternion(_worldQ);
      const wx = c.tx + _v.x,
        wz = c.tz + _v.z;
      const gap = c.surfaceY + _v.y - c.heightAt(wx, wz);
      if (gap < lo) lo = gap;
    }
    const target = -SINK;
    // Blend to the existing standing contact at the beginning.
    const desired = n / N < 0.075 ? 0.005 + (target - 0.005) * amount : target;
    correction = (desired - lo) / Math.max(0.5, _normal.y);
  }
  c.terrainTable![n] = correction;
  c.terrainDone[n] = 1;
  return correction;
}

function correctedOffset(c: RestContact, u: number): number {
  const base = restOffset(c.table!, u);
  if (!c.heightAt || u <= 0) return base;
  const f = clamp01(u) * N;
  const i = Math.min(N - 1, Math.floor(f));
  const a = terrainCorrection(c, i),
    b = terrainCorrection(c, i + 1);
  return base + a + (b - a) * (f - i);
}

export function restOffset(table: Float32Array, u: number) {
  const f = clamp01(u) * N;
  const i = Math.min(N - 1, Math.floor(f));
  return table[i]! + (table[i + 1]! - table[i]!) * (f - i);
}

const _basePlacement = new THREE.Vector3(), _origin = new THREE.Vector3(),
  _back = new THREE.Vector3(), _hips = new THREE.Vector3(),
  _a = new THREE.Vector3(), _b = new THREE.Vector3(),
  _trans = new THREE.Vector3(), _dir = new THREE.Vector3(),
  _wantDir = new THREE.Vector3(), _axis = new THREE.Vector3(),
  _mid = new THREE.Vector3(), _fittedPos = new THREE.Vector3();
const _frame = new THREE.Quaternion(), _adjust = new THREE.Quaternion(), _fittedQ = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const _savedQ = new THREE.Quaternion();
const _normal = new THREE.Vector3();
const _tilt = new THREE.Quaternion(),
  _yaw = new THREE.Quaternion(),
  _body = new THREE.Quaternion(),
  _worldQ = new THREE.Quaternion();
const _pos = new THREE.Vector3(),
  _scale = new THREE.Vector3(),
  _actualScale = new THREE.Vector3(),
  _v = new THREE.Vector3();
const _want = new THREE.Matrix4(),
  _parentInv = new THREE.Matrix4(),
  _local = new THREE.Matrix4();

/** Called at the start of each rig frame to restore the unaugmented visual root. */
export function beginRestFrame(c: RestContact | undefined, place: THREE.Group | null) {
  if (!c || !place) return;
  restoreTerrainLimbs(c);
  if (c.applied && c.place === place) {
    place.position.copy(c.basePos);
    place.quaternion.copy(c.baseQuat);
  }
  c.applied = false;
  c.current = true;
}

/**
 * Place the visual rig on the surface. Idempotent: both the rig and its owner call it,
 * so the result is correct whichever of their frame callbacks runs last.
 */
export function resolveRestContact(c: RestContact) {
  const place = c.place,
    outer = c.outer.current;
  if (!place || !outer || !c.table || !c.current || !place.parent) return;
  restoreTerrainLimbs(c);
  if (c.applied) {
    place.position.copy(c.basePos);
    place.quaternion.copy(c.baseQuat);
    c.applied = false;
  }
  if (!c.active) {
    const blanket = blankets.get(c);
    if (blanket) blanket.group.visible = false;
    return;
  }

  c.basePos.copy(place.position);
  c.baseQuat.copy(place.quaternion);
  const u = c.u;
  const amount = smoothStep(Math.abs(u) / 0.075);
  _normal.set(-c.gx * amount, 1, -c.gz * amount).normalize();
  _tilt.setFromUnitVectors(UP, _normal);
  restBodyRotation(c, u, _body);
  _yaw.setFromAxisAngle(UP, c.yaw);
  _worldQ.copy(_tilt).multiply(_yaw).multiply(_body);

  _pos.set(outer.position.x, c.surfaceY, outer.position.z);
  if (c.shiftZ !== 0) {
    _v.set(0, 0, c.shiftZ).applyAxisAngle(UP, c.yaw);
    _pos.add(_v);
  }
  _savedQ.copy(_worldQ);
  const off = u < 0 ? restOffset(c.table, 0) : correctedOffset(c, u);
  _worldQ.copy(_savedQ);
  _normal.set(-c.gx * amount, 1, -c.gz * amount).normalize();
  _v.copy(_normal).multiplyScalar(off);
  _pos.add(_v);
  _v.set(0, -c.soleY * c.K, 0).applyQuaternion(_worldQ);
  _basePlacement.copy(_v).add(_pos);

  const contacts = contactCache.get(c.table);
  const lw = lyingWeight(c.kind, u);
  if (contacts && lw > 0) {
    const f = clamp01(u) * N;
    const i = Math.min(N - 1, Math.floor(f));
    const t = f - i;
    _back.lerpVectors(contacts[i]!.back, contacts[i + 1]!.back, t);
    _hips.lerpVectors(contacts[i]!.hips, contacts[i + 1]!.hips, t);

    _origin.set(outer.position.x, c.surfaceY, outer.position.z);
    if (c.shiftZ !== 0) {
      _v.set(0, 0, c.shiftZ).applyAxisAngle(UP, c.yaw);
      _origin.add(_v);
    }
    _frame.copy(_tilt).multiply(_yaw);
    _trans.set(0, 0, 0);
    const surface = (x: number, z: number) =>
      c.heightAt ? c.heightAt(x, z) - c.surfaceY : c.gx * (x - outer.position.x) + c.gz * (z - outer.position.z);

    // Rotate the line between the hips and upper back until both follow the surface.
    for (let it = 0; it < 3; it++) {
      _a.copy(_hips).applyQuaternion(_frame).add(_trans);
      _b.copy(_back).applyQuaternion(_frame).add(_trans);
      const ha = surface(_origin.x + _a.x, _origin.z + _a.z);
      const hb = surface(_origin.x + _b.x, _origin.z + _b.z);
      _dir.copy(_b).sub(_a);
      _wantDir.copy(_dir);
      _wantDir.y = hb - ha;
      const angle = _dir.angleTo(_wantDir);
      if (angle > 1e-6) {
        _axis.crossVectors(_dir, _wantDir);
        if (_axis.lengthSq() > 1e-12) {
          _axis.normalize();
          _adjust.setFromAxisAngle(_axis, angle);
          _mid.copy(_a).add(_b).multiplyScalar(0.5);
          _frame.premultiply(_adjust);
          _trans.sub(_mid).applyQuaternion(_adjust).add(_mid);
        }
      }
    }
    _a.copy(_hips).applyQuaternion(_frame).add(_trans);
    _b.copy(_back).applyQuaternion(_frame).add(_trans);
    const ga = _a.y - surface(_origin.x + _a.x, _origin.z + _a.z);
    const gb = _b.y - surface(_origin.x + _b.x, _origin.z + _b.z);
    _trans.y += -0.002 - (ga + gb) / 2;

    _fittedQ.copy(_frame).multiply(_body);
    _v.set(0, -c.soleY * c.K, 0).applyQuaternion(_fittedQ);
    _fittedPos.copy(_origin).add(_trans).add(_v);
    _pos.lerpVectors(_basePlacement, _fittedPos, lw);
    _worldQ.slerp(_fittedQ, lw);
  } else {
    _pos.copy(_basePlacement);
  }
  _pos.y += c.hop;

  _scale.set(c.K, c.K, c.K);
  _want.compose(_pos, _worldQ, _scale);
  if (outer.parent) {
    outer.parent.updateWorldMatrix(true, false);
    _want.premultiply(outer.parent.matrixWorld);
  }
  place.parent.updateWorldMatrix(true, false);
  _parentInv.copy(place.parent.matrixWorld).invert();
  _local.multiplyMatrices(_parentInv, _want);
  _local.decompose(_pos, _worldQ, _actualScale);

  place.position.lerpVectors(c.basePos, _pos, amount);
  place.quaternion.copy(c.baseQuat).slerp(_worldQ, amount);
  c.applied = true;
  adjustTerrainLimbs(c);
  updateHeadBlanket(c);
}

// Uneven ground can rise under the head or feet even when the back and hips fit.
const tableBody = new WeakMap<Float32Array, RestBody>();
type TerrainLimb = { j: number; local: THREE.Vector3; primary: boolean };
const terrainLimbCache = new WeakMap<RestBody, TerrainLimb[][]>();
type LimbSave = { bone: THREE.Bone; original: THREE.Quaternion; result: THREE.Quaternion };
type TerrainState = {
  saved: LimbSave[];
  key?: string;
  table?: Float32Array;
  heightAt?: RestContact["heightAt"];
  angles: number[];
};
const terrainStates = new WeakMap<RestContact, TerrainState>();

const headLifts = new WeakMap<RestContact, { bone: THREE.Bone; original: THREE.Vector3; result: THREE.Vector3 }>();
function restoreTerrainLimbs(c: RestContact) {
  const lift = headLifts.get(c);
  if (lift) {
    if (lift.bone.position.equals(lift.result)) lift.bone.position.copy(lift.original);
    headLifts.delete(c);
  }
  const state = terrainStates.get(c);
  if (!state) return;
  for (const saved of state.saved) {
    if (saved.bone.quaternion.equals(saved.result)) saved.bone.quaternion.copy(saved.original);
  }
  state.saved.length = 0;
}

function terrainLimbPoints(body: RestBody): TerrainLimb[][] {
  const hit = terrainLimbCache.get(body);
  if (hit) return hit;
  const chains = [
    { pivot: J.head, joints: [J.head], primary: [J.head] },
    { pivot: J.legL, joints: [J.shinL, J.footL], primary: [J.footL] },
    { pivot: J.legR, joints: [J.shinR, J.footR], primary: [J.footR] },
    { pivot: J.armL, joints: [J.armL, J.foreL, J.handL, J.fistL], primary: [J.foreL, J.handL, J.fistL] },
    { pivot: J.armR, joints: [J.armR, J.foreR, J.handR, J.fistR], primary: [J.foreR, J.handR, J.fistR] },
  ];
  const dirs: THREE.Vector3[] = [];
  for (let i = 0; i < 32; i++) {
    const y = 1 - 2 * (i + .5) / 32, r = Math.sqrt(1 - y * y);
    dirs.push(new THREE.Vector3(Math.cos(i * 2.399963) * r, y, Math.sin(i * 2.399963) * r));
  }
  const best = new Map<number, { values: number[]; points: THREE.Vector3[] }>();
  const v = new THREE.Vector3();
  for (const [name, g] of Object.entries(body.geos)) {
    if (!g || name === "eyeL" || name === "eyeR" || name === "brow") continue;
    const pos = g.attributes.position!, si = g.attributes.skinIndex!, sw = g.attributes.skinWeight!;
    for (let i = 0; i < pos.count; i++) {
      let j = si.getX(i), bw = sw.getX(i);
      for (let k = 1; k < 4; k++) {
        if (sw.getComponent(i, k) > bw) { bw = sw.getComponent(i, k); j = si.getComponent(i, k); }
      }
      if (![2, 3, 4, 5, 6, 7, 8, 11, 12, 13, 14, 19, 20].includes(j)) continue;
      v.fromBufferAttribute(pos, i);
      let group = best.get(j);
      if (!group) {
        group = { values: new Array(dirs.length).fill(Infinity), points: [] };
        best.set(j, group);
      }
      for (let d = 0; d < dirs.length; d++) {
        const value = v.dot(dirs[d]!);
        if (value < group.values[d]!) {
          group.values[d] = value;
          group.points[d] = v.clone();
        }
      }
    }
  }
  const out = chains.map(chain => {
    const points: TerrainLimb[] = [];
    for (const j of chain.joints) {
      const unique = new Set((best.get(j)?.points ?? []).map(p => p.toArray().join(",")));
      for (const key of unique) {
        const [x, y, z] = key.split(",").map(Number);
        points.push({
          j,
          local: new THREE.Vector3(x, y, z).sub(body.rest[j]!),
          primary: chain.primary.includes(j),
        });
      }
    }
    return points;
  });
  terrainLimbCache.set(body, out);
  return out;
}

function adjustTerrainLimbs(c: RestContact) {
  const place = c.place;
  if (!place || !c.table || !c.heightAt || !c.active) return;
  if (lyingWeight(c.kind, c.u) <= 0) return;
  const body = tableBody.get(c.table);
  if (!body) return;
  let bones: THREE.Bone[] | null = null;
  place.traverse(o => {
    if (!bones && (o as THREE.SkinnedMesh).isSkinnedMesh) {
      const sk = (o as THREE.SkinnedMesh).skeleton;
      if (sk.bones.length === body.rest.length) bones = sk.bones;
    }
  });
  if (!bones) return;
  const bs: THREE.Bone[] = bones;
  let state = terrainStates.get(c);
  if (!state) {
    state = { saved: [], angles: [0, 0, 0, 0, 0] };
    terrainStates.set(c, state);
  }
  const outer = c.outer.current!;
  // During a transition, and once per settled location, fit the head and legs to the ground.
  const key = [outer.position.x, outer.position.y, outer.position.z, c.yaw, c.u, c.twitch].join(",");
  place.updateWorldMatrix(true, true);
  const heightAt = c.heightAt;
  const pivots = [J.head, J.legL, J.legR, J.armL, J.armR];
  const recompute = state.key !== key || state.table !== c.table || state.heightAt !== c.heightAt;
  const limbs = recompute ? terrainLimbPoints(body) : null;

  for (let n = 0; n < pivots.length; n++) {
    const bone = bs[pivots[n]!]!;
    if (recompute && limbs) {
      const pivot = bone.getWorldPosition(new THREE.Vector3());
      const parentQ = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
      const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(parentQ).normalize();
      const points = limbs[n]!.map(p => ({
        p: p.local.clone().applyMatrix4(bs[p.j]!.matrixWorld),
        primary: p.primary,
      }));
      const q = new THREE.Quaternion();
      const v = new THREE.Vector3();
      const measure = (angle: number) => {
        q.setFromAxisAngle(axis, angle);
        let primary = Infinity, all = Infinity;
        for (const point of points) {
          v.copy(point.p).sub(pivot).applyQuaternion(q).add(pivot);
          const gap = v.y - c.hop - heightAt(v.x, v.z);
          if (point.primary) primary = Math.min(primary, gap);
          all = Math.min(all, gap);
        }
        return { primary, all };
      };
      const current = measure(0);
      const supportedHead = n === 0 && !!fitCache.get(c.table)?.pillow;
      if (supportedHead) {
        state.angles[n] = 0;
        continue;
      }
      const upper = supportedHead ? Infinity : n === 0 ? 0.075 : n >= 3 ? Infinity : 0.05;
      let angle = 0;
      if (current.all < -0.02 || current.primary > upper) {
        let best = Infinity;
        // Head rises with a negative rotation; legs rise with a positive rotation.
        const min = supportedHead ? -0.15 : n === 0 ? -0.45 : n >= 3 ? 0 : -0.25;
        const max = supportedHead ? 0 : n === 0 ? 0.6 : n >= 3 ? 0.6 : 0.3;
        for (let a = min; a <= max + 1e-6; a += .015) {
          const h = measure(a);
          const score = Math.abs(h.primary - .012)
            + Math.max(0, -.01 - h.all) * 12
            + Math.abs(a) * .008;
          if (score < best) { best = score; angle = a; }
        }
      }
      state.angles[n] = angle;
    }
    const angle = state.angles[n]!;
    if (Math.abs(angle) > 1e-6) {
      const original = bone.quaternion.clone();
      bone.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(_fitX, angle));
      state.saved.push({ bone, original, result: bone.quaternion.clone() });
    }
  }
  state.key = key;
  state.table = c.table;
  state.heightAt = c.heightAt;
}

type HeadBlanket = { group: THREE.Group; roll: THREE.Group; head?: THREE.Bone };
const blankets = new WeakMap<RestContact, HeadBlanket>();
let blanketParts: {
  cylinder: THREE.CylinderGeometry;
  band: THREE.CylinderGeometry;
  ring: THREE.TorusGeometry;
  cloth: THREE.MeshLambertMaterial;
  stripe: THREE.MeshLambertMaterial;
  dark: THREE.MeshLambertMaterial;
} | null = null;

/** Small rolled blanket under heads that would otherwise need an uncomfortable bend. */
function updateHeadBlanket(c: RestContact) {
  const place = c.place, outer = c.outer.current;
  if (!place || !outer || !c.table) return;
  const fit = fitCache.get(c.table);
  let blanket = blankets.get(c);
  const lw = c.active ? lyingWeight(c.kind, c.u) : 0;
  if (!fit?.pillow || lw <= 0.05) {
    if (blanket) blanket.group.visible = false;
    return;
  }
  const body = tableBody.get(c.table);
  if (!body) return;
  if (!blanket) {
    if (!blanketParts) {
      const cylinder = new THREE.CylinderGeometry(1, 1, 1, 20);
      const band = new THREE.CylinderGeometry(1.015, 1.015, 0.07, 20, 1, true);
      const ring = new THREE.TorusGeometry(0.58, 0.065, 6, 20);
      cylinder.rotateZ(Math.PI / 2);
      band.rotateZ(Math.PI / 2);
      ring.rotateY(Math.PI / 2);
      blanketParts = {
        cylinder, band, ring,
        cloth: new THREE.MeshLambertMaterial({ color: "#b96448" }),
        stripe: new THREE.MeshLambertMaterial({ color: "#ecdcb4" }),
        dark: new THREE.MeshLambertMaterial({ color: "#85452f" }),
      };
    }
    const group = new THREE.Group();
    group.name = "sleeper-rolled-blanket";
    const roll = new THREE.Group();
    group.add(roll);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.x = x;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.raycast = () => {};
      roll.add(mesh);
    };
    add(blanketParts.cylinder, blanketParts.cloth, 0);
    for (const side of [-1, 1]) {
      add(blanketParts.band, blanketParts.stripe, side * 0.32);
      add(blanketParts.ring, blanketParts.dark, side * 0.505);
      const inner = new THREE.Mesh(blanketParts.ring, blanketParts.stripe);
      inner.position.x = side * 0.508;
      inner.scale.set(1, 0.45, 0.45);
      inner.raycast = () => {};
      roll.add(inner);
    }
    blanket = { group, roll };
    blankets.set(c, blanket);
  }
  let attached = false;
  for (let o: THREE.Object3D | null = blanket.head ?? null; o; o = o.parent) {
    if (o === place) { attached = true; break; }
  }
  if (!blanket.head || !attached) {
    let found: THREE.Bone | undefined;
    place.traverse(o => {
      const sk = (o as THREE.SkinnedMesh).skeleton;
      if (!found && sk && sk.bones.length === body.rest.length) found = sk.bones[J.head];
    });
    blanket.head = found;
  }
  const head = blanket.head;
  if (!head) return;
  if (blanket.group.parent !== outer) outer.add(blanket.group);

  place.updateWorldMatrix(true, true);
  outer.updateWorldMatrix(true, false);
  // Work in the same space as resolveRestContact (the outer group's parent).
  const inverse = new THREE.Matrix4();
  if (outer.parent) inverse.copy(outer.parent.matrixWorld).invert();
  const toSpace = new THREE.Matrix4().multiplyMatrices(inverse, head.matrixWorld);
  const points = terrainLimbPoints(body)[0]!;
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  // Raise a relaxed head onto the roll instead of bending the neck.
  let gap = Infinity;
  for (const point of points) {
    v.copy(point.local).applyMatrix4(toSpace);
    const h = c.heightAt
      ? c.heightAt(v.x, v.z)
      : c.surfaceY + c.gx * (v.x - outer.position.x) + c.gz * (v.z - outer.position.z);
    gap = Math.min(gap, v.y - h - c.hop);
  }
  const target = 0.025 * lw;
  if (Number.isFinite(gap) && head.parent) {
    // Follow the lie-down transition so the head settles onto the blanket gradually.
    const raise = Math.max(0, target - gap) * lw;
    if (raise > 0) {
      const original = head.position.clone();
      const wp = head.getWorldPosition(new THREE.Vector3());
      const offset = new THREE.Vector3(-c.gx * raise, raise, -c.gz * raise);
      // Bring the raised head slightly back toward the shoulders so the neck stays joined.
      const shoulder = head.parent.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse);
      const currentHead = head.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse);
      shoulder.sub(currentHead);
      shoulder.y = 0;
      if (shoulder.lengthSq() > 1e-8) {
        shoulder.normalize().multiplyScalar(Math.min(0.035, raise * 0.55));
        offset.add(shoulder);
      }
      const offsetLength = offset.length();
      if (outer.parent) offset.transformDirection(outer.parent.matrixWorld).multiplyScalar(offsetLength);
      wp.add(offset);
      head.parent.worldToLocal(wp);
      head.position.copy(wp);
      headLifts.set(c, { bone: head, original, result: head.position.clone() });
      head.updateMatrixWorld(true);
      toSpace.multiplyMatrices(inverse, head.matrixWorld);
    }
  }
  for (const point of points) box.expandByPoint(v.copy(point.local).applyMatrix4(toSpace));

  const pivot = new THREE.Vector3().setFromMatrixPosition(toSpace);
  const center = box.getCenter(new THREE.Vector3());
  // Put the roll beneath the middle of the head, slightly toward the neck.
  const x = center.x + (pivot.x - center.x) * 0.15;
  const z = center.z + (pivot.z - center.z) * 0.15;
  const ground = c.heightAt
    ? c.heightAt(x, z)
    : c.surfaceY + c.gx * (x - outer.position.x) + c.gz * (z - outer.position.z);

  // Find the lowest part of the head near the centre of the roll.
  let low = Infinity;
  const near = 0.16;
  for (const point of points) {
    v.copy(point.local).applyMatrix4(toSpace);
    if (Math.hypot(v.x - x, v.z - z) < near) low = Math.min(low, v.y);
  }
  if (!Number.isFinite(low)) low = box.min.y;
  const height = Math.max(0.015, low - ground + 0.004);
  const width = Math.max(0.22, Math.min(0.42, Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 1.25));
  const normal = new THREE.Vector3(-c.gx, 1, -c.gz).normalize();
  const world = new THREE.Matrix4().compose(
    new THREE.Vector3(x, ground, z).addScaledVector(normal, height / 2),
    new THREE.Quaternion().setFromUnitVectors(UP, normal).multiply(
      new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(pivot.x - center.x, pivot.z - center.z)),
    ),
    new THREE.Vector3(1, 1, 1),
  );
  if (outer.parent) world.premultiply(outer.parent.matrixWorld);
  world.premultiply(new THREE.Matrix4().copy(outer.matrixWorld).invert());
  world.decompose(blanket.group.position, blanket.group.quaternion, blanket.group.scale);
  const appear = smoothStep((lw - 0.05) / 0.6);
  blanket.roll.scale.set(width * appear + 0.001, Math.max(0.001, height / 2 * appear), Math.max(0.09, height * 0.85) * appear + 0.001);
  // Keep the bottom on the surface while the blanket appears.
  blanket.roll.position.y = -height / 2 + (height / 2) * appear;
  blanket.group.visible = true;
}
