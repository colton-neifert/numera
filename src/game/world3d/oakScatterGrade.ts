// NUM-211: small earth approaches in front of the three hillside houses that are dug into the slope.
// The back of each house stays dug into the hill. The front gets a short, level place at the foot of its steps.
import { OAK_SCATTER, localToWorld, worldToLocal, scatterLocalBounds, scatterDoor, wingOf, type ScatterHouse } from "./oakScatterLayout";

type Base = (x: number, z: number) => number;
type Grade = { h: ScatterHouse; floor: number; hi: number; lo: number; rev: number };
const ids = new Set(["os-pair-a", "os-pair-b", "os-pond"]);
const houses = OAK_SCATTER.filter((h) => ids.has(h.id));
const cache = new Map<string, Grade>();

export function isGradedScatter(h: ScatterHouse) {
  return ids.has(h.id);
}

function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return 1 - u * u * (3 - 2 * u);
}

export function scatterGrade(h: ScatterHouse, base: Base, rev: number): Grade {
  const c = cache.get(h.id);
  if (c && c.rev === rev) return c;
  const b = scatterLocalBounds(h);
  let hi = -1e9, lo = 1e9;
  for (let lx = b.lx0 - 0.4; lx <= b.lx1 + 0.4; lx += 0.5)
    for (let lz = b.lz0 - 0.4; lz <= b.lz1 + 0.4; lz += 0.5) {
      const p = localToWorld(h, lx, lz);
      const y = base(p.x, p.z);
      hi = Math.max(hi, y);
      lo = Math.min(lo, y);
    }
  const e = scatterDoor(h, h.shape === "porch" ? wingOf(h)!.pd! : 0);
  // Same triangle interpolation as the rendered terrain, on the original ground.
  const cell = 1.5;
  const ix = Math.floor(e.x / cell), iz = Math.floor(e.z / cell);
  const ux = e.x / cell - ix, uz = e.z / cell - iz;
  const a = base(ix * cell, iz * cell), bb = base((ix + 1) * cell, iz * cell);
  const cc = base(ix * cell, (iz + 1) * cell), d = base((ix + 1) * cell, (iz + 1) * cell);
  const ground = ux + uz <= 1 ? a + (bb - a) * ux + (cc - a) * uz : d + (cc - d) * (1 - ux) + (bb - d) * (1 - uz);
  let floor = hi + 0.04;
  if (floor - ground > 0.9) floor = Math.min(floor, Math.max(hi - (h.h - 2.4), ground + 0.75));
  const r = { h, floor, hi, lo, rev };
  cache.set(h.id, r);
  return r;
}

export function gradeScatterTerrain(x: number, z: number, y: number, base: Base, rev: number): number {
  if (x < 45 || x > 260 || z < -470 || z > -360) return y;
  for (let i = 0; i < houses.length; i++) {
    const h = houses[i]!;
    const dx = x - h.x, dz = z - h.z;
    if (dx * dx + dz * dz > 400) continue;
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    const door = h.d / 2;
    const porch = h.shape === "porch";
    const front = door + (porch ? 3 : 0);
    if (lz < door - 1.5 || lz > front + 13 || Math.abs(lx) > 12) continue;
    const g = scatterGrade(h, base, rev);
    // Do not bury or cut into a neighbouring house.
    let keep = 1;
    for (const other of houses) {
      if (other === h) continue;
      const L = worldToLocal(other, x, z);
      const b = scatterLocalBounds(other);
      const ox = Math.max(b.lx0 - L.lx, 0, L.lx - b.lx1);
      const oz = Math.max(b.lz0 - L.lz, 0, L.lz - b.lz1);
      const d = Math.hypot(ox, oz);
      if (d < 4) {
        const t = Math.max(0, (d - 1) / 3);
        keep = Math.min(keep, t * t * (3 - 2 * t));
      }
    }
    if (keep <= 0) continue;
    const foot = front + (porch ? 0 : 0.85) + 1.5;
    let out = y;

    // Clear the lowered porch and doorway where the old ground would cover the deck.
    if (porch) {
      const side = smooth((Math.abs(lx) - (h.w - 1) / 2 - 0.8) / 4);
      const back = lz < door - 1.0 ? smooth((door - 1.0 - lz) / 0.5) : 1;
      const beyond = lz <= front + 1 ? 1 : smooth((lz - front - 1) / 3);
      const w = side * back * beyond;
      const cut = g.floor - 0.12;
      if (out > cut) out += (cut - out) * w;
    }

    // A modest earth bank brings the ground up to the bottom step.
    const ax = Math.abs(lx);
    const side = smooth((ax - 2.6) / 6.5);
    const start = lz < door ? smooth((door - lz) / 1.5) : 1;
    const beyond = lz <= foot + 1.2 ? 1 : smooth((lz - foot - 1.2) / 6.5);
    // Slope gently down beneath the steps, then remain level just past their foot.
    const first = front + (porch ? 0 : 0.85);
    let target: number;
    if (lz <= front) target = g.floor - 0.75;
    else if (lz <= first) target = g.floor - 0.75;
    else target = g.floor - 0.78;
    if (porch && lz < front) {
      // Keep fill under the porch below its deck; blend toward the entrance level at the front edge.
      const u = Math.max(0, Math.min(1, (lz - door) / 3));
      target = g.floor - 0.3 - 0.45 * u;
    }
    const w = side * start * beyond;
    if (w > 0 && target > out) {
      out += (target - out) * w;
    }
    y += (out - y) * keep;
  }
  return y;
}
