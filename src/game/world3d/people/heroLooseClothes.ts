import * as THREE from "three";

// NUM-171: separate everyday clothes for the hero. The shared body stays as it is for villagers and suits.
const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

function signedVolume(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position");
  const ix = g.index!;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  g.computeBoundingBox();
  const o = g.boundingBox!.getCenter(new THREE.Vector3());
  let vol = 0;
  for (let i = 0; i < ix.count; i += 3) {
    a.fromBufferAttribute(p, ix.getX(i)).sub(o);
    b.fromBufferAttribute(p, ix.getX(i + 1)).sub(o);
    c.fromBufferAttribute(p, ix.getX(i + 2)).sub(o);
    vol += a.dot(b.cross(c)) / 6;
  }
  return vol;
}

/** Closed or open tube through ordered rings. Both ends face outward. */
function tube(rows: THREE.Vector3[][], start = true, end = true) {
  const n = rows[0]!.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const row of rows) for (const p of row) pos.push(p.x, p.y, p.z);
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * n + i, b = j * n + (i + 1) % n;
      const c = (j + 1) * n + i, d = (j + 1) * n + (i + 1) % n;
      idx.push(a, b, c, b, d, c);
    }
  }
  const cap = (row: number, reverse: boolean) => {
    const c = new THREE.Vector3();
    for (const p of rows[row]!) c.add(p);
    c.multiplyScalar(1 / n);
    const k = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    for (let i = 0; i < n; i++) {
      const a = row * n + i, b = row * n + (i + 1) % n;
      if (reverse) idx.push(b, a, k);
      else idx.push(a, b, k);
    }
  };
  if (start) cap(0, true);
  if (end) cap(rows.length - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  if (signedVolume(g) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2]!, idx[i + 1]!];
    g.setIndex(idx);
  }
  g.computeVertexNormals();
  return g;
}

type JointArm = { upper: THREE.BufferGeometry; fore: THREE.BufferGeometry; bracer: THREE.BufferGeometry; sh: THREE.Vector3; el: THREE.Vector3; wr: THREE.Vector3 };
type JointLeg = { hip: THREE.Vector3; knee: THREE.Vector3; ank: THREE.Vector3 };

function legCenter(l: JointLeg, y: number) {
  if (y >= l.knee.y) {
    const t = (l.hip.y - y) / (l.hip.y - l.knee.y);
    return l.hip.clone().lerp(l.knee, Math.min(1, t));
  }
  return l.knee.clone().lerp(l.ank, Math.min(1, (l.knee.y - y) / (l.knee.y - l.ank.y)));
}

function denimPoint(l: JointLeg, sd: number, y: number, ph: number, lower: boolean) {
  const full = sm(0.87, 0.755, y);
  // Heavy straight-cut denim: full from the thigh through the knee, then gathered above the boot.
  let rx = mix(0.068 - 0.002 * sm(0.88, 0.84, y), 0.088, full);
  let rz = mix(0.069, 0.092, full);
  // Heavy fabric hangs straight and blouses a little above the boots.
  const blouse = Math.exp(-(((y - 0.405) / 0.023) ** 2));
  rx += 0.004 * blouse;
  rz += 0.004 * blouse;

  // Soft horizontal creases around the knee and gentle lengthwise folds down the thigh.
  const kneeZone = Math.exp(-(((y - 0.49) / 0.065) ** 2));
  const ankleZone = Math.exp(-(((y - 0.411) / 0.027) ** 2));
  let fold =
    full * (0.0026 * Math.sin(3 * ph + y * 9 + sd) + 0.0014 * Math.cos(5 * ph - y * 12)) +
    kneeZone * 0.0034 * Math.sin((y - 0.45) * 145 + 0.9 * Math.sin(ph + sd * 0.4)) +
    ankleZone * 0.0036 * Math.sin((y - 0.39) * 310 + 1.1 * Math.cos(2 * ph));

  // A little puff just above the boot, followed by a quick gather into its cuff.
  if (lower) {
    // Rounded top stays hidden inside the thigh when the knee bends.
    const top = sm(0.492, 0.443, y);
    const round = Math.sqrt(Math.max(0.015, 1 - (1 - top) ** 2));
    const tuck = mix(0.975, 1.012, sm(0.46, 0.444, y));
    rx *= round * tuck;
    rz *= round * tuck;
    fold *= top;
  } else {
    // The thigh rounds inward below the knee, inside the lower leg.
    const bottom = sm(0.414, 0.458, y);
    const round = y >= 0.458 ? 1 : mix(0.12, 1, Math.sqrt(bottom)) * mix(0.97, 1, sm(0.454, 0.458, y));
    rx *= round;
    rz *= round;
    fold *= bottom;
  }

  let c = legCenter(l, y);
  c.y = y;
  // Favor the outside so the two legs keep a clear inseam.
  c.x += sd * 0.011 * full;
  // Limit inward growth near the crotch and along the whole leg.
  const out = sd * Math.sin(ph);
  const outerScale = out < 0 ? 0.93 : 1;
  const innerK = mix(1, outerScale, full);

  let dx = Math.sin(ph) * (rx + fold) * innerK;
  let dz = -Math.cos(ph) * (rz + fold);
  if (lower && y < 0.397) {
    const k = sm(0.397, 0.374, y);
    const gather = Math.sin(k * Math.PI) * 0.002 * Math.sin(8 * ph);
    const tx = mix(c.x + dx, l.ank.x + Math.sin(ph) * 0.036, k) + Math.sin(ph) * gather;
    const tz = mix(c.z + dz, l.ank.z - Math.cos(ph) * 0.036, k) - Math.cos(ph) * gather;
    return V(tx, y, tz);
  }
  return V(c.x + dx, y, c.z + dz);
}

type PatchSurface = (ph: number, y: number, offset: number) => THREE.Vector3;

/** Project onto the actual triangles, so cloth and stitches follow every fold. */
function projector(g: THREE.BufferGeometry, l: JointLeg, y0: number, y1: number): PatchSurface {
  const p = g.getAttribute("position");
  const ix = g.index!;
  const tris: number[][] = [];
  for (let i = 0; i < ix.count; i += 3) {
    const t: number[] = [];
    for (let k = 0; k < 3; k++) {
      const v = ix.getX(i + k);
      t.push(p.getX(v), p.getY(v), p.getZ(v));
    }
    if (Math.max(t[1]!, t[4]!, t[7]!) < y0 || Math.min(t[1]!, t[4]!, t[7]!) > y1) continue;
    tris.push(t);
  }
  return (ph, y, offset) => {
    const c = legCenter(l, y);
    c.y = y;
    c.x += Math.sign(l.hip.x) * 0.011 * sm(0.87, 0.755, y);
    const dx = Math.sin(ph), dz = -Math.cos(ph);
    let best = -1;
    // Cut each triangle with the horizontal plane, then intersect that segment with the outward ray.
    for (const t of tris) {
      let n = 0;
      let ax = 0, az = 0, bx = 0, bz = 0;
      for (let e = 0; e < 3; e++) {
        const a = e * 3, b = ((e + 1) % 3) * 3;
        const ya = t[a + 1]!, yb = t[b + 1]!;
        if ((ya >= y) === (yb >= y)) continue;
        const f = (y - ya) / (yb - ya);
        const x = mix(t[a]!, t[b]!, f), z = mix(t[a + 2]!, t[b + 2]!, f);
        if (n === 0) { ax = x; az = z; } else { bx = x; bz = z; }
        n++;
      }
      if (n < 2) continue;
      const ex = bx - ax, ez = bz - az;
      const den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-12) continue;
      const qx = ax - c.x, qz = az - c.z;
      const r = (qx * ez - qz * ex) / den;
      const u = (qx * dz - qz * dx) / den;
      if (r > 0 && u >= -1e-5 && u <= 1 + 1e-5) best = Math.max(best, r);
    }
    if (!(best > 0)) {
      // Exact ring heights can graze a vertex; use the analytic surface there.
      const v = denimPoint(l, Math.sign(l.hip.x), y, ph, false);
      return v.add(V(dx * offset, 0, dz * offset));
    }
    return V(c.x + dx * (best + offset), y, c.z + dz * (best + offset));
  };
}

export type DenimPatch = { name: string; color: string; cloth: THREE.BufferGeometry; stitches: THREE.BufferGeometry };

function merge(gs: THREE.BufferGeometry[]) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const g of gs) {
    const p = g.getAttribute("position"), n = g.getAttribute("normal"), ix = g.index!;
    const base = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i));
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}

function makePatch(g: THREE.BufferGeometry, l: JointLeg, o: { name: string; color: string; y: number; ph: number; w: number; h: number; tilt: number; seed: number }): DenimPatch {
  const surf = projector(g, l, o.y - o.h, o.y + o.h);
  const at = (u: number, v: number, off: number) => {
    const x = u * Math.cos(o.tilt) - v * Math.sin(o.tilt);
    const y = u * Math.sin(o.tilt) + v * Math.cos(o.tilt);
    return surf(o.ph + x / 0.083, o.y + y, off);
  };
  // Rounded, slightly uneven square, parameterized around its perimeter.
  const outline = (a: number): [number, number] => {
    const c = Math.cos(a), s = Math.sin(a);
    const x = Math.sign(c) * Math.pow(Math.abs(c), 0.43);
    const y = Math.sign(s) * Math.pow(Math.abs(s), 0.43);
    return [
      x * o.w * 0.5 * (1 + 0.07 * y + 0.035 * Math.sin(o.seed + 2 * a)),
      y * o.h * 0.5 * (1 - 0.06 * x + 0.04 * Math.cos(o.seed * 1.7 + 3 * a)),
    ];
  };

  const N = 32, R = 16;
  const pos: number[] = [], idx: number[] = [];
  const center = at(0, 0, 0.0026);
  pos.push(center.x, center.y, center.z);
  for (let r = 1; r <= R; r++) {
    // Concentrate rings near the edge, where the fabric turns down onto the jeans.
    const f = r <= 13 ? (r / 13) * 0.9 : [0.94, 0.975, 1][r - 14]!;
    const off = r === R ? 0.0005 : r === R - 1 ? 0.0016 : 0.0026;
    for (let i = 0; i < N; i++) {
      const [u, v] = outline((i / N) * TAU);
      const p = at(u * f, v * f, off);
      pos.push(p.x, p.y, p.z);
    }
  }
  const id = (r: number, i: number) => 1 + (r - 1) * N + (i % N);
  for (let i = 0; i < N; i++) idx.push(0, id(1, i), id(1, i + 1));
  for (let r = 1; r < R; r++) {
    for (let i = 0; i < N; i++) {
      const a = id(r, i), b = id(r, i + 1), c = id(r + 1, i), d = id(r + 1, i + 1);
      idx.push(a, c, b, b, c, d);
    }
  }
  const outward = V(Math.sin(o.ph), 0, -Math.cos(o.ph));
  const p0 = V(pos[0]!, pos[1]!, pos[2]!);
  const p1 = V(pos[idx[1]! * 3]!, pos[idx[1]! * 3 + 1]!, pos[idx[1]! * 3 + 2]!);
  const p2 = V(pos[idx[2]! * 3]!, pos[idx[2]! * 3 + 1]!, pos[idx[2]! * 3 + 2]!);
  if (p1.sub(p0).cross(p2.sub(p0)).dot(outward) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2]!, idx[i + 1]!];
  }
  const fabric = new THREE.BufferGeometry();
  fabric.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  fabric.setIndex(idx);
  fabric.computeVertexNormals();

  // Space the chunky stitches evenly by distance around the inset edge.
  const samples: [number, number][] = [];
  const lengths = [0];
  const M = 240;
  for (let i = 0; i <= M; i++) {
    const [u, v] = outline((i / M) * TAU);
    samples.push([u * 0.83, v * 0.83]);
    if (i > 0) {
      const a = samples[i - 1]!, b = samples[i]!;
      lengths.push(lengths[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
  }
  const total = lengths[M]!;
  const sample = (s: number): [number, number] => {
    const d = ((s % total) + total) % total;
    let k = 0;
    while (k < M - 1 && lengths[k + 1]! < d) k++;
    const t = (d - lengths[k]!) / Math.max(1e-9, lengths[k + 1]! - lengths[k]!);
    return [mix(samples[k]![0], samples[k + 1]![0], t), mix(samples[k]![1], samples[k + 1]![1], t)];
  };
  const count = Math.max(10, Math.round(total / 0.017));
  const stitches: THREE.BufferGeometry[] = [];
  for (let k = 0; k < count; k++) {
    const s0 = ((k + 0.2) / count) * total, s1 = ((k + 0.76) / count) * total;
    const a = sample(s0), b = sample(s1);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nu = -(b[1] - a[1]) / len, nv = (b[0] - a[0]) / len;
    const rows: THREE.Vector3[][] = [];
    for (let j = 0; j <= 3; j++) {
      const t = j / 3;
      const taper = j === 0 || j === 3 ? 0.55 : 1;
      const u = mix(a[0], b[0], t), v = mix(a[1], b[1], t);
      const row: THREE.Vector3[] = [];
      for (let q = 0; q < 6; q++) {
        const ang = (q / 6) * TAU;
        const w = Math.cos(ang) * 0.0023 * taper;
        row.push(at(u + nu * w, v + nv * w, 0.0031 + Math.sin(ang) * 0.0011 * taper));
      }
      rows.push(row);
    }
    stitches.push(tube(rows));
  }
  return { name: o.name, color: o.color, cloth: fabric, stitches: merge(stitches) };
}

function makeArm(a: JointArm, sd: number, torsoK: number) {
  const { sh, el, wr } = a;
  const N = 20;

  // Upper sleeve: keep the original shoulder seam, then become full toward the elbow.
  const upperCurve = new THREE.CatmullRomCurve3(
    [V(sd * 0.1, 1.228, 0), V(sd * 0.142, 1.215, 0), V(sd * 0.175, 1.195, 0), sh, el],
    false,
    "centripetal",
  );
  const upperRows: THREE.Vector3[][] = [];
  const US = 28;
  for (let j = 0; j <= US; j++) {
    // Stop the main tube just at the elbow; the rounded end is added below.
    const t = j / US;
    const c = upperCurve.getPointAt(t);
    const T = upperCurve.getTangentAt(t);
    const n = new THREE.Vector3().crossVectors(V(0, 0, 1), T).normalize();
    const b = new THREE.Vector3().crossVectors(T, n).normalize();
    const original = 0.034 - 0.008 * t + 0.0035 * (1 - sm(0, 0.3, t));
    const full = sm(1.205, 1.12, c.y);
    const back = Math.exp(-(((c.y - 0.95) / 0.055) ** 2));
    c.z += 0.006 * back * full;
    c.x += sd * 0.004 * full;
    const row: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) {
      const th = (i / N) * TAU;
      const dir = n.clone().multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th));
      const loose = 0.053 + 0.003 * sm(1.1, 0.95, c.y)
        + 0.0018 * Math.sin(3 * th + t * 15)
        + back * 0.0024 * Math.sin(c.y * 150 + Math.cos(th));
      const r = mix(original, loose, full);
      const p = c.clone().addScaledVector(dir, r);
      if (p.y > 1.16) p.y = 1.16 + (p.y - 1.16) / torsoK;
      row.push(p);
    }
    upperRows.push(row);
  }
  // Close the upper sleeve with a dome under the elbow.
  {
    const c = el.clone();
    c.z += 0.006 * Math.exp(-(((0.92 - 0.95) / 0.055) ** 2));
    c.x += sd * 0.004;
    const last = upperRows[upperRows.length - 1]!;
    for (const k of [0.25, 0.5, 0.72, 0.88, 0.97]) {
      const ang = (k * Math.PI) / 2;
      upperRows.push(last.map((p) => {
        const q = p.clone().sub(c).multiplyScalar(Math.cos(ang)).add(c);
        q.y -= Math.sin(ang) * 0.031;
        return q;
      }));
    }
  }
  const upper = tube(upperRows, false, true);

  // Forearm: rounded hidden start above the elbow, loose middle, snug cuff at the wrist.
  const dir = wr.clone().sub(el);
  const foreRows: THREE.Vector3[][] = [];
  const T = dir.clone().normalize();
  const n = new THREE.Vector3().crossVectors(V(0, 0, 1), T).normalize();
  const b = new THREE.Vector3().crossVectors(T, n).normalize();

  // Parameter s is the fraction from elbow (0) to wrist (1).
  const fs: number[] = [];
  for (let j = 0; j <= 32; j++) fs.push(mix(-0.14, 1, j / 32));
  for (const s of fs) {
    const c = el.clone().addScaledVector(dir, s);
    const drape = Math.exp(-(((s - 0.04) / 0.16) ** 2));
    c.z += 0.005 * drape;
    let r = 0.054 - 0.003 * sm(0.1, 0.5, s);
    // gather into the bracer, which sits at the wrist
    const gather = sm(0.57, 0.735, s);
    r = mix(r, 0.032, gather);
    const top = sm(-0.14, 0.07, s);
    const round = Math.sqrt(Math.max(0.012, 1 - (1 - top) ** 2));
    const row: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) {
      const th = (i / N) * TAU;
      const fold =
        (1 - gather) * (0.0017 * Math.sin(3 * th + s * 12) + drape * 0.0022 * Math.sin(s * 34 + Math.cos(th))) +
        Math.sin(gather * Math.PI) * 0.0018 * Math.sin(5 * th);
      const rr = (r + fold) * round;
      row.push(c.clone().addScaledVector(n, Math.cos(th) * rr).addScaledVector(b, Math.sin(th) * rr));
    }
    foreRows.push(row);
  }
  const fore = tube(foreRows);

  // Keep the leather bracer and its wrist end, but leave the upper forearm free for the loose sleeve.
  const bracerRows: THREE.Vector3[][] = [];
  for (let j = 0; j <= 16; j++) {
    const t = j / 16;
    const c = el.clone().lerp(wr, mix(0.71, 1.07, t));
    const r = 0.043 - 0.005 * t + 0.002 * Math.exp(-(((t - 0.05) ** 2) / 0.003)) + 0.002 * Math.exp(-(((t - 0.95) ** 2) / 0.003));
    const row: THREE.Vector3[] = [];
    for (let i = 0; i < 20; i++) {
      const th = (i / 20) * TAU;
      row.push(c.clone().addScaledVector(n, Math.cos(th) * r).addScaledVector(b, Math.sin(th) * r));
    }
    bracerRows.push(row);
  }
  return { upper, fore, bracer: tube(bracerRows) };
}

export function buildLooseClothes(body: { arms: JointArm[]; legs: JointLeg[] }, torsoK: number) {
  const arms = body.arms.map((a, i) => makeArm(a, i === 0 ? -1 : 1, torsoK));
  const legs = body.legs.map((l, i) => {
    const sd = i === 0 ? -1 : 1;
    const N = 28;
    const upperYs: number[] = [];
    for (let j = 0; j <= 52; j++) upperYs.push(mix(0.882, 0.414, j / 52));
    const lowerYs: number[] = [];
    for (let j = 0; j <= 36; j++) lowerYs.push(mix(0.492, 0.11, j / 36));
    // Add rings through the short visible calf and the gathering above the boot.
    for (let y = 0.365; y <= 0.445; y += 0.004) lowerYs.push(y);
    lowerYs.push(0.374, 0.397);
    const sortedLower = [...new Set(lowerYs)].sort((a, b) => b - a);
    const rows = (ys: number[], lower: boolean) => ys.map((y) => Array.from({ length: N }, (_, k) => denimPoint(l, sd, y, (k / N) * TAU, lower)));
    const trousers = tube(rows(upperYs, false));
    const trousersLo = tube(rows(sortedLower, true));
    const kneeCap = new THREE.SphereGeometry(0.071, 20, 14);
    kneeCap.scale(1.1, 0.9, 1.16);
    kneeCap.translate(l.knee.x + sd * 0.011, l.knee.y, l.knee.z);

    const patches: DenimPatch[] = [];
    if (i === 1) {
      // Entirely on the thigh, just above the knee, so bending cannot tear it.
      patches.push(makePatch(trousers, l, { name: "knee", color: "#8d6a43", y: 0.526, ph: 0.48, w: 0.083, h: 0.091, tilt: -0.10, seed: 0.7 }));
      patches.push(makePatch(trousers, l, { name: "back", color: "#76533a", y: 0.655, ph: Math.PI - 0.65, w: 0.061, h: 0.064, tilt: 0.12, seed: 2.1 }));
    } else {
      patches.push(makePatch(trousers, l, { name: "thigh", color: "#a48762", y: 0.704, ph: -0.43, w: 0.077, h: 0.086, tilt: 0.09, seed: 1.4 }));
    }
    return { trousers, trousersLo, kneeCap, patches };
  });
  return { arms, legs };
}
