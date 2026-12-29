import * as THREE from "three";

export type GroundFn = (x: number, z: number) => number;
export type RockSeat = { position: THREE.Vector3; quaternion: THREE.Quaternion; rotation: THREE.Euler; matrix: THREE.Matrix4; normal: THREE.Vector3 };

const UP = new THREE.Vector3(0, 1, 0);
const lowerCache = new WeakMap<THREE.BufferGeometry, THREE.Vector3[]>();

/** Distinct vertices of the underside and lower rim. */
export function rockLowerPoints(geo: THREE.BufferGeometry): THREE.Vector3[] {
  const hit = lowerCache.get(geo);
  if (hit) return hit;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const limit = bb.min.y + (bb.max.y - bb.min.y) * 0.16;
  const p = geo.getAttribute("position");
  const seen = new Set<string>();
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y > limit) continue;
    const k = x.toFixed(4) + "," + y.toFixed(4) + "," + z.toFixed(4);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(new THREE.Vector3(x, y, z));
  }
  lowerCache.set(geo, out);
  return out;
}

/** Visual seating only. Fits the slope over the whole footprint and lowers the rock until its underside
 * and lower rim are beneath every sampled ground point. Collision and gameplay positions are untouched. */
export function seatRock(
  geo: THREE.BufferGeometry,
  x: number,
  z: number,
  scale: number | readonly [number, number, number],
  yaw: number,
  ground: GroundFn,
): RockSeat {
  const sc = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(scale[0], scale[1], scale[2]);
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const rx = Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x)) * Math.abs(sc.x);
  const rz = Math.max(Math.abs(bb.min.z), Math.abs(bb.max.z)) * Math.abs(sc.z);
  const c0 = ground(x, z);
  const h = (px: number, pz: number) => {
    const v = ground(px, pz);
    return Number.isFinite(v) ? v : Number.isFinite(c0) ? c0 : 0;
  };
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  // Least-squares plane y = c + gx * dx + gz * dz.
  let n = 1, sx = 0, sz = 0, sy = h(x, z), sxx = 0, szz = 0, sxz = 0, sxy = 0, szy = 0;
  for (const ring of [0.5, 1]) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const lx = Math.cos(a) * rx * ring, lz = Math.sin(a) * rz * ring;
      const dx = lx * cos + lz * sin, dz = -lx * sin + lz * cos;
      const y = h(x + dx, z + dz);
      n++; sx += dx; sz += dz; sy += y;
      sxx += dx * dx; szz += dz * dz; sxz += dx * dz;
      sxy += dx * y; szy += dz * y;
    }
  }
  const ax = sxx - sx * sx / n, az = szz - sz * sz / n, axz = sxz - sx * sz / n;
  const bx = sxy - sx * sy / n, bz = szy - sz * sy / n;
  const det = ax * az - axz * axz;
  let gx = Math.abs(det) > 1e-9 ? (bx * az - bz * axz) / det : 0;
  let gz = Math.abs(det) > 1e-9 ? (bz * ax - bx * axz) / det : 0;
  const slope = Math.hypot(gx, gz);
  if (slope > 1.5) { gx *= 1.5 / slope; gz *= 1.5 / slope; }
  const normal = new THREE.Vector3(-gx, 1, -gz).normalize();
  const quaternion = new THREE.Quaternion().setFromUnitVectors(UP, normal)
    .multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
  const bury = Math.max(0.035, Math.min(0.18, Math.abs(sc.y) * 0.08));
  let y0 = h(x, z) - bb.min.y * Math.abs(sc.y) - bury;
  let required = -Infinity;
  const v = new THREE.Vector3();
  const lower = rockLowerPoints(geo);
  const check = (px: number, py: number, pz: number) => {
    required = Math.min(required, h(px, pz) - py - bury);
  };
  required = Infinity;
  for (const q of lower) {
    v.copy(q).multiply(sc).applyQuaternion(quaternion);
    check(x + v.x, y0 + v.y, z + v.z);
  }
  // Check inside the base as well, in case the terrain dips between rim samples.
  const bottom = new THREE.Vector3(0, bb.min.y * sc.y, 0).applyQuaternion(quaternion);
  check(x + bottom.x, y0 + bottom.y, z + bottom.z);
  for (let i = 0; i < 8; i++) {
    const q = lower[Math.floor(i * lower.length / 8)];
    if (!q) continue;
    v.set(q.x * 0.55, bb.min.y, q.z * 0.55).multiply(sc).applyQuaternion(quaternion);
    check(x + v.x, y0 + v.y, z + v.z);
  }
  if (Number.isFinite(required)) y0 += Math.min(0, required);
  const position = new THREE.Vector3(x, y0, z);
  const rotation = new THREE.Euler().setFromQuaternion(quaternion);
  const matrix = new THREE.Matrix4().compose(position, quaternion, sc);
  return { position, quaternion, rotation, matrix, normal };
}

export function seatProps(s: RockSeat) {
  return {
    position: [s.position.x, s.position.y, s.position.z] as [number, number, number],
    quaternion: s.quaternion,
  };
}

const seats = new Map<string, RockSeat>();
const geoIds = new WeakMap<THREE.BufferGeometry, number>();
let nextGeo = 0;
const groundIds = new WeakMap<GroundFn, number>();
let nextGround = 0;

/** Reuse seating across renders and scatter rebuilds. */
export function cachedSeat(geo: THREE.BufferGeometry, x: number, z: number, scale: number | readonly [number, number, number], yaw: number, ground: GroundFn): RockSeat {
  let id = geoIds.get(geo);
  if (id === undefined) { id = nextGeo++; geoIds.set(geo, id); }
  let gid = groundIds.get(ground);
  if (gid === undefined) { gid = nextGround++; groundIds.set(ground, gid); }
  const sc = typeof scale === "number" ? String(scale) : scale.join(",");
  const key = [id, gid, x, z, sc, yaw].join("|");
  const hit = seats.get(key);
  if (hit) return hit;
  const out = seatRock(geo, x, z, scale, yaw, ground);
  if (seats.size >= 6000) seats.delete(seats.keys().next().value!);
  seats.set(key, out);
  return out;
}
