import * as THREE from "three";
import { clamp01, lieCrossedCurve, smoothStep } from "../npcLifeRules";

/** Shared resting rule: bake each body's lowest point once per pose kind, then only read the table. */
export type RestKind = "fire" | "nap" | "bed";
export interface RestBody {
  geos: Partial<Record<string, THREE.BufferGeometry>>;
  rest: THREE.Vector3[];
  soleY: number;
}
export const COTTAGE_MATTRESS_TOP = 0.64;
const SINK = 0.015;
const N = 40;
const J = { root: 0, torso: 1, head: 2, armL: 3, armR: 4, foreL: 5, foreR: 6, handL: 7, handR: 8, legL: 9, legR: 10, shinL: 11, shinR: 12, footL: 13, footR: 14, eyes: 15, mouth: 16, openL: 17, openR: 18, fistL: 19, fistR: 20, skirt: 21 };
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
  hop: number; kickL: number; kickR: number;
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
}

const contacts = new Map<string, RestContact>();
export function createRestContact(kind: RestKind, outer: { current: THREE.Object3D | null }): RestContact {
  const c: RestContact = {
    kind, active: false, u: 0, outer, surfaceY: 0, yaw: 0, gx: 0, gz: 0, hop: 0, lean: 0, twitch: 0,
    kickL: 0, kickR: 0, tx: NaN, tz: NaN, tyaw: NaN, place: null, table: null, K: 1, soleY: 0, shiftZ: 0,
    basePos: new THREE.Vector3(), baseQuat: new THREE.Quaternion(), applied: false, current: false,
  };
  return c;
}
export function registerRestContact(id: string, c: RestContact) {
  contacts.set(id, c);
  return () => { if (contacts.get(id) === c) contacts.delete(id); };
}
export function getRestContact(id?: string): RestContact | undefined {
  return id ? contacts.get(id) : undefined;
}

/** Fit a plane to the ground around the resting spot; resample only after the spot or facing changes. */
export function setRestGround(c: RestContact, x: number, z: number, yaw: number, heightAt: (x: number, z: number) => number) {
  c.yaw = yaw;
  if (Math.abs(x - c.tx) < 0.001 && Math.abs(z - c.tz) < 0.001 && Math.abs(yaw - c.tyaw) < 0.01) {
    return;
  }
  c.tx = x; c.tz = z; c.tyaw = yaw;
  const h = heightAt(x, z);
  // The villagers rest head-first along -x (napper) or toward the outer side; sample both sides of the spot.
  const ax = -Math.cos(yaw), az = Math.sin(yaw);
  const bx = Math.sin(yaw), bz = Math.cos(yaw);
  const d = 0.85;
  // World-axis differences give the same least-squares plane for an orthogonal pair.
  const a = (heightAt(x + ax * d, z + az * d) - heightAt(x - ax * d, z - az * d)) / (2 * d);
  const b = (heightAt(x + bx * d, z + bz * d) - heightAt(x - bx * d, z - bz * d)) / (2 * d);
  c.gx = a * ax + b * bx;
  c.gz = a * az + b * bz;
  c.surfaceY = h;
}

const _e = new THREE.Euler(0, 0, 0, "XYZ");
const _q = new THREE.Quaternion();
function set(b: THREE.Bone[], j: number, x: number, y: number, z: number, w: number) {
  _q.setFromEuler(_e.set(x, y, z, "XYZ"));
  if (w >= 1) b[j]!.quaternion.copy(_q);
  else if (w > 0) b[j]!.quaternion.slerp(_q, w);
}

/** Outer rotation of the whole body (fire uses the rig's root bone instead). */
export function restBodyRotation(c: Pick<RestContact, "kind" | "lean" | "twitch">, u: number, out: THREE.Quaternion) {
  if (c.kind === "nap") {
    const roll = clamp01((u - 0.4) / 0.6);
    // Same order as the napper's Object3D: cancel its yaw below by using the stored rotation.
    return out.setFromEuler(_e.set(c.lean, 0, smoothStep(roll) * Math.PI / 2 + c.twitch, "XYZ"));
  }
  if (c.kind === "bed") {
    const angle = u < 0 ? -u : -u * Math.PI * 0.48;
    return out.setFromEuler(_e.set(angle, 0, 0, "XYZ"));
  }
  return out.identity();
}

/** Canonical limb pose, so the displayed body matches the baked one. */
export function applyRestLimbs(kind: RestKind, u: number, b: THREE.Bone[], tSec = 0, rest?: THREE.Vector3[]) {
  const w = smoothStep(Math.abs(u) / 0.16);
  if (kind === "fire") {
    const c = lieCrossedCurve(u);
    const breath = Math.sin(tSec * 1.35) * 0.025 * c.recline;
    const kn = c.kneel * (1 - c.recline);
    const cr = c.crossLegs;
    // Determine the full pose from a fixed neutral stance, then blend into it.
    for (let i = 0; i < MAIN.length; i++) {
      const j = MAIN[i]!;
      _base[i]!.copy(b[j]!.quaternion);
      b[j]!.quaternion.identity();
    }
    set(b, J.root, c.recline * 1.28, 0, 0, 1);
    set(b, J.torso, -c.kneel * (1 - c.recline) * 0.25 - c.recline * 0.36 + breath, 0, 0, 1);
    set(b, J.head, -c.recline * 0.42, Math.sin(tSec * 0.55) * 0.18 * c.recline, 0, 1);
    set(b, J.legL, 1.35 * kn + 0.38 * c.recline, 0.08 * cr, 0.16 * cr, 1);
    set(b, J.shinL, -1.65 * kn - 0.58 * c.recline, 0, 0, 1);
    set(b, J.legR, 1.35 * kn + 0.68 * c.recline + 0.22 * cr, 0.46 * cr, -0.34 * cr, 1);
    set(b, J.shinR, -1.65 * kn - 0.72 * c.recline - 0.45 * cr, 0, -0.28 * cr, 1);
    set(b, J.armL, -0.35 * c.recline + 0.35 * kn, 0.15 * c.recline, 0.12 + 0.36 * c.recline, 1);
    set(b, J.foreL, 0.95 * c.recline, 0, 0.2 * c.recline, 1);
    set(b, J.armR, 0.25 * c.recline + 0.35 * kn, -0.15 * c.recline, -0.12 - 0.16 * c.recline, 1);
    set(b, J.foreR, 0.85 * c.recline, 0, -0.2 * c.recline, 1);
    set(b, J.footL, 0, 0, 0, 1);
    set(b, J.footR, 0, 0, 0, 1);
  } else {
    for (let i = 0; i < MAIN.length; i++) {
      const j = MAIN[i]!;
      _base[i]!.copy(b[j]!.quaternion);
      b[j]!.quaternion.identity();
    }
    if (kind === "nap") {
      const kn = Math.min(1, u / 0.4);
      const kneel = smoothStep(kn) * (1 - smoothStep((u - 0.4) / 0.6));
      const lie = smoothStep((u - 0.4) / 0.6);
      set(b, J.legL, 1.25 * kneel + 0.18 * lie, 0, 0, 1);
      set(b, J.legR, 1.25 * kneel + 0.28 * lie, 0, 0, 1);
      set(b, J.shinL, -1.55 * kneel - 0.28 * lie, 0, 0, 1);
      set(b, J.shinR, -1.55 * kneel - 0.35 * lie, 0, 0, 1);
      set(b, J.footL, -0.3 * kneel, 0, 0, 1);
      set(b, J.footR, -0.3 * kneel, 0, 0, 1);
      set(b, J.torso, -0.12 * kneel, 0, 0, 1);
      set(b, J.armL, 0.25 + 0.65 * lie, 0, 0.1, 1);
      set(b, J.armR, 0.25 + 0.75 * lie, 0, -0.1, 1);
      set(b, J.foreL, 0.25 + 0.9 * lie, 0, 0, 1);
      set(b, J.foreR, 0.25 + 0.9 * lie, 0, 0, 1);
    } else {
      const lie = Math.max(0, u);
      set(b, J.armL, 0.05 * lie, 0, 0.12, 1);
      set(b, J.armR, 0.05 * lie, 0, -0.12, 1);
      set(b, J.foreL, 0.2, 0, 0, 1);
      set(b, J.foreR, 0.2, 0, 0, 1);
      set(b, J.head, -0.08 * lie, 0, 0, 1);
    }
  }
  if (w < 1) {
    for (let i = 0; i < MAIN.length; i++) {
      const j = MAIN[i]!;
      _q.copy(b[j]!.quaternion);
      b[j]!.quaternion.copy(_base[i]!).slerp(_q, w);
    }
  }
  if (rest) {
    const t = b[J.torso]!;
    t.position.copy(rest[J.torso]!).sub(rest[J.root]!);
  }
}
const _base = MAIN.map(() => new THREE.Quaternion());

// Cache vertex subsets: for a rigid part, directional extremes are enough to find its bottom in any pose.
type PointSet = { data: Float32Array; count: number };
const pointCache = new WeakMap<RestBody, PointSet>();
const tableCache = new WeakMap<RestBody, Partial<Record<RestKind, { K: number; table: Float32Array }>>>();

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
  const meshes = Object.entries(body.geos).filter(([m, g]) => g && m !== "eyeL" && m !== "eyeR" && m !== "brow");
  const picked: number[] = [];
  const selected = new Set<string>();
  const blended: number[] = [];

  meshes.forEach(([, g], mi) => {
    const p = g!.attributes.position!, si = g!.attributes.skinIndex!, sw = g!.attributes.skinWeight!;
    for (let i = 0; i < p.count; i++) {
      const j0 = si.getX(i), j1 = si.getY(i), w0 = sw.getX(i), w1 = sw.getY(i);
      // Alternate mouths and fists overlap; use the normally visible ones.
      if (j0 === 24 || j0 === 25 || j0 === 26 || j0 === 19 || j0 === 20) continue;
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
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
    const p = g.attributes.position!, si = g.attributes.skinIndex!;
    picked.push(p.getX(i), p.getY(i), p.getZ(i), si.getX(i), si.getX(i), 1, 0);
  }
  const data = new Float32Array(picked.length + blended.length);
  data.set(picked, 0);
  data.set(blended, picked.length);
  const out = { data, count: data.length / 7 };
  pointCache.set(body, out);
  return out;
}

/** Height offset (metres, along the surface normal) for a body at progress u. */
export function restTable(body: RestBody, parent: readonly number[], K: number, kind: RestKind): Float32Array {
  let byKind = tableCache.get(body);
  if (!byKind) { byKind = {}; tableCache.set(body, byKind); }
  const hit = byKind[kind];
  if (hit && hit.K === K) return hit.table;

  const pts = supportPoints(body);
  const bones = body.rest.map((p, j) => {
    const b = new THREE.Bone();
    b.position.copy(p);
    if (parent[j]! >= 0) b.position.sub(body.rest[parent[j]!]!);
    return b;
  });
  bones.forEach((b, j) => { if (parent[j]! >= 0) bones[parent[j]!]!.add(b); });
  const skin = bones.map(() => new THREE.Matrix4());
  const inv = body.rest.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  const place = new THREE.Matrix4().compose(new THREE.Vector3(0, -body.soleY * K, 0), new THREE.Quaternion(), new THREE.Vector3(K, K, K));
  const rot = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const m = new THREE.Matrix4();
  const table = new Float32Array(N + 1);
  const tmp = { kind, lean: 0, twitch: 0 };
  for (let n = 0; n <= N; n++) {
    const u = n / N;
    for (const b of bones) b.quaternion.identity();
    applyRestLimbs(kind, u, bones, 0, body.rest);
    bones[0]!.updateMatrixWorld(true);
    rot.makeRotationFromQuaternion(restBodyRotation(tmp, u, q));
    m.multiplyMatrices(rot, place);
    for (let j = 0; j < bones.length; j++) skin[j]!.multiplyMatrices(m, bones[j]!.matrixWorld).multiply(inv[j]!);
    let lo = Infinity;
    const d = pts.data;
    for (let i = 0; i < pts.count; i++) {
      const o = i * 7, x = d[o]!, y = d[o + 1]!, z = d[o + 2]!;
      const a = skin[d[o + 3]!]!.elements;
      let h = (a[1]! * x + a[5]! * y + a[9]! * z + a[13]!) * d[o + 5]!;
      if (d[o + 6]! > 0) {
        const b = skin[d[o + 4]!]!.elements;
        h += (b[1]! * x + b[5]! * y + b[9]! * z + b[13]!) * d[o + 6]!;
      }
      if (h < lo) lo = h;
    }
    // Stand unchanged at the start; reach full soft contact quickly.
    const target = -lo - SINK;
    const w = smoothStep(u / 0.16);
    table[n] = 0.005 + (target - 0.005) * w;
  }
  byKind[kind] = { K, table };
  return table;
}

export function restOffset(table: Float32Array, u: number) {
  const f = clamp01(u) * N;
  const i = Math.min(N - 1, Math.floor(f));
  return table[i]! + (table[i + 1]! - table[i]!) * (f - i);
}

const UP = new THREE.Vector3(0, 1, 0);
const _normal = new THREE.Vector3();
const _tilt = new THREE.Quaternion(), _yaw = new THREE.Quaternion(), _body = new THREE.Quaternion(), _worldQ = new THREE.Quaternion();
const _pos = new THREE.Vector3(), _scale = new THREE.Vector3(), _actualScale = new THREE.Vector3(), _v = new THREE.Vector3();
const _want = new THREE.Matrix4(), _parentInv = new THREE.Matrix4(), _local = new THREE.Matrix4();

/** Called at the start of each rig frame to restore the unaugmented visual root. */
export function beginRestFrame(c: RestContact | undefined, place: THREE.Group | null) {
  if (!c || !place) return;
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
  const place = c.place, outer = c.outer.current;
  if (!place || !outer || !c.table || !c.current || !place.parent) return;
  if (c.applied) {
    place.position.copy(c.basePos);
    place.quaternion.copy(c.baseQuat);
    c.applied = false;
  }
  if (!c.active) return;

  c.basePos.copy(place.position);
  c.baseQuat.copy(place.quaternion);
  const u = c.u;
  const amount = smoothStep(Math.abs(u) / 0.16);
  _normal.set(-c.gx * amount, 1, -c.gz * amount).normalize();
  _tilt.setFromUnitVectors(UP, _normal);
  restBodyRotation(c, u, _body);
  if (c.kind === "nap") {
    // Keep the napper's original Euler XYZ orientation while it turns head-west.
    const roll = clamp01((u - 0.4) / 0.6);
    _body.setFromEuler(_e.set(c.lean, c.yaw, smoothStep(roll) * Math.PI / 2 + c.twitch, "XYZ"));
    _worldQ.copy(_tilt).multiply(_body);
  } else {
    _yaw.setFromAxisAngle(UP, c.yaw);
    _worldQ.copy(_tilt).multiply(_yaw).multiply(_body);
  }

  _pos.set(outer.position.x, c.surfaceY, outer.position.z);
  if (c.shiftZ !== 0) {
    _v.set(0, 0, c.shiftZ).applyAxisAngle(UP, c.yaw);
    _pos.add(_v);
  }
  const off = u < 0 ? restOffset(c.table, 0) : restOffset(c.table, u);
  _v.copy(_normal).multiplyScalar(off);
  _pos.add(_v);
  _pos.y += c.hop;
  _v.set(0, -c.soleY * c.K, 0).applyQuaternion(_worldQ);
  _pos.add(_v);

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
}
