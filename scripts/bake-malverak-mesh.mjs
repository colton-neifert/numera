#!/usr/bin/env node
/**
 * Offline SDF sculptor & mesher for King Malverak (NUM-201).
 * Evaluates signed distance fields with smooth unions and carved creases,
 * extracts watertight meshes via Surface Nets + SDF Newton projection,
 * simplifies via QEM edge collapse, bakes analytical normals + SDF AO cel
 * vertex colors, and writes compact quantized data to src/game/world3d/malverakBaked.ts.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(__dirname, "../src/game/world3d/malverakBaked.ts");

/* ===================== SDF Math Primitives ===================== */
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Polynomial smooth min (union)
function smin(a, b, k) {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

// Polynomial smooth max (intersection / subtraction via smax(a, -b, k))
function smax(a, b, k) {
  return -smin(-a, -b, k);
}

function sdSphere(px, py, pz, cx, cy, cz, r) {
  const dx = px - cx, dy = py - cy, dz = pz - cz;
  return Math.hypot(dx, dy, dz) - r;
}

function sdEllipsoid(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const dx = px - cx, dy = py - cy, dz = pz - cz;
  const k0 = Math.hypot(dx / rx, dy / ry, dz / rz);
  if (k0 < 1e-6) return -Math.min(rx, ry, rz);
  const k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz));
  return (k0 * (k0 - 1.0)) / k1;
}

function sdCapsule(px, py, pz, ax, ay, az, bx, by, bz, r) {
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const ba2 = bax * bax + bay * bay + baz * baz;
  const h = ba2 > 1e-9 ? clamp((pax * bax + pay * bay + paz * baz) / ba2, 0, 1) : 0;
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - r;
}

function sdTaperedCapsule(px, py, pz, ax, ay, az, bx, by, bz, ra, rb) {
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const ba2 = bax * bax + bay * bay + baz * baz;
  const h = ba2 > 1e-9 ? clamp((pax * bax + pay * bay + paz * baz) / ba2, 0, 1) : 0;
  const d = Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h);
  return d - mix(ra, rb, h);
}

function sdRoundBox(px, py, pz, cx, cy, cz, bx, by, bz, r) {
  const qx = Math.abs(px - cx) - bx;
  const qy = Math.abs(py - cy) - by;
  const qz = Math.abs(pz - cz) - bz;
  const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
  return Math.hypot(ox, oy, oz) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - r;
}

// Rotate point around X then Y then Z (inverse rotation to transform p into box local frame)
function sdRotBox(px, py, pz, cx, cy, cz, rx, ry, rz, bx, by, bz, rad) {
  let x = px - cx, y = py - cy, z = pz - cz;
  if (rz !== 0) {
    const c = Math.cos(-rz), s = Math.sin(-rz);
    const nx = x * c - y * s, ny = x * s + y * c;
    x = nx; y = ny;
  }
  if (ry !== 0) {
    const c = Math.cos(-ry), s = Math.sin(-ry);
    const nx = x * c + z * s, nz = -x * s + z * c;
    x = nx; z = nz;
  }
  if (rx !== 0) {
    const c = Math.cos(-rx), s = Math.sin(-rx);
    const ny = y * c - z * s, nz = y * s + z * c;
    y = ny; z = nz;
  }
  const qx = Math.abs(x) - bx, qy = Math.abs(y) - by, qz = Math.abs(z) - bz;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - rad;
}

function sdRotEllipsoid(px, py, pz, cx, cy, cz, rx, ry, rz, ex, ey, ez) {
  let x = px - cx, y = py - cy, z = pz - cz;
  if (rz !== 0) {
    const c = Math.cos(-rz), s = Math.sin(-rz);
    const nx = x * c - y * s, ny = x * s + y * c;
    x = nx; y = ny;
  }
  if (ry !== 0) {
    const c = Math.cos(-ry), s = Math.sin(-ry);
    const nx = x * c + z * s, nz = -x * s + z * c;
    x = nx; z = nz;
  }
  if (rx !== 0) {
    const c = Math.cos(-rx), s = Math.sin(-rx);
    const ny = y * c - z * s, nz = y * s + z * c;
    y = ny; z = nz;
  }
  const k0 = Math.hypot(x / ex, y / ey, z / ez);
  if (k0 < 1e-6) return -Math.min(ex, ey, ez);
  const k1 = Math.hypot(x / (ex * ex), y / (ey * ey), z / (ez * ez));
  return (k0 * (k0 - 1.0)) / k1;
}

/* ===================== Surface Nets Mesher ===================== */
const CUBE_EDGES = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

function surfaceNets(sdf, bounds, res) {
  const [minX, minY, minZ, maxX, maxY, maxZ] = bounds;
  const [nx, ny, nz] = res;
  const dx = (maxX - minX) / (nx - 1);
  const dy = (maxY - minY) / (ny - 1);
  const dz = (maxZ - minZ) / (nz - 1);

  // Sample grid
  const field = new Float32Array(nx * ny * nz);
  const gIdx = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) {
    const z = minZ + k * dz;
    for (let j = 0; j < ny; j++) {
      const y = minY + j * dy;
      const base = (k * ny + j) * nx;
      for (let i = 0; i < nx; i++) {
        field[base + i] = sdf(minX + i * dx, y, z);
      }
    }
  }

  const cx = nx - 1, cy = ny - 1, cz = nz - 1;
  const cellVert = new Int32Array(cx * cy * cz).fill(-1);
  const pos = [];
  const cIdx = (i, j, k) => (k * cy + j) * cx + i;

  const vals = new Float32Array(8);
  const cornerX = [0, 1, 0, 1, 0, 1, 0, 1];
  const cornerY = [0, 0, 1, 1, 0, 0, 1, 1];
  const cornerZ = [0, 0, 0, 0, 1, 1, 1, 1];

  for (let k = 0; k < cz; k++) {
    for (let j = 0; j < cy; j++) {
      for (let i = 0; i < cx; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const v = field[gIdx(i + cornerX[c], j + cornerY[c], k + cornerZ[c])];
          vals[c] = v;
          if (v < 0) mask |= (1 << c);
        }
        if (mask === 0 || mask === 255) continue;

        let sx = 0, sy = 0, sz = 0, cnt = 0;
        for (let e = 0; e < 12; e++) {
          const a = CUBE_EDGES[e][0], b = CUBE_EDGES[e][1];
          const va = vals[a], vb = vals[b];
          if ((va < 0) === (vb < 0)) continue;
          const t = va / (va - vb);
          sx += cornerX[a] + t * (cornerX[b] - cornerX[a]);
          sy += cornerY[a] + t * (cornerY[b] - cornerY[a]);
          sz += cornerZ[a] + t * (cornerZ[b] - cornerZ[a]);
          cnt++;
        }
        const vi = pos.length / 3;
        cellVert[cIdx(i, j, k)] = vi;
        pos.push(
          minX + (i + sx / cnt) * dx,
          minY + (j + sy / cnt) * dy,
          minZ + (k + sz / cnt) * dz
        );
      }
    }
  }

  const tris = [];
  const pushQuad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) {
      tris.push(a, c, b, a, d, c);
    } else {
      tris.push(a, b, c, a, c, d);
    }
  };

  // Emit quads for each interior sign-changing grid edge
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const v0 = field[gIdx(i, j, k)] < 0;
        // X-edge (i -> i+1)
        if (i < nx - 1) {
          const v1 = field[gIdx(i + 1, j, k)] < 0;
          if (v0 !== v1) {
            const q0 = cellVert[cIdx(i, j - 1, k - 1)];
            const q1 = cellVert[cIdx(i, j, k - 1)];
            const q2 = cellVert[cIdx(i, j, k)];
            const q3 = cellVert[cIdx(i, j - 1, k)];
            pushQuad(q0, q1, q2, q3, !v0);
          }
        }
        // Y-edge (j -> j+1)
        if (j < ny - 1) {
          const v1 = field[gIdx(i, j + 1, k)] < 0;
          if (v0 !== v1) {
            const q0 = cellVert[cIdx(i - 1, j, k - 1)];
            const q1 = cellVert[cIdx(i - 1, j, k)];
            const q2 = cellVert[cIdx(i, j, k)];
            const q3 = cellVert[cIdx(i, j, k - 1)];
            pushQuad(q0, q1, q2, q3, !v0);
          }
        }
        // Z-edge (k -> k+1)
        if (k < nz - 1) {
          const v1 = field[gIdx(i, j, k + 1)] < 0;
          if (v0 !== v1) {
            const q0 = cellVert[cIdx(i - 1, j - 1, k)];
            const q1 = cellVert[cIdx(i, j - 1, k)];
            const q2 = cellVert[cIdx(i, j, k)];
            const q3 = cellVert[cIdx(i - 1, j, k)];
            pushQuad(q0, q1, q2, q3, !v0);
          }
        }
      }
    }
  }

  const verts = new Float32Array(pos);
  const idx = new Uint32Array(tris);

  // Taubin smoothing (preserves volume) + Newton projection onto sdf(p)=0
  const nV = verts.length / 3;
  const adjSum = new Float32Array(verts.length);
  const adjCnt = new Uint32Array(nV);
  const laplacianStep = (lambda) => {
    adjSum.fill(0);
    adjCnt.fill(0);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      const addE = (u, v) => {
        adjSum[u * 3] += verts[v * 3];
        adjSum[u * 3 + 1] += verts[v * 3 + 1];
        adjSum[u * 3 + 2] += verts[v * 3 + 2];
        adjCnt[u]++;
      };
      addE(a, b); addE(b, a);
      addE(b, c); addE(c, b);
      addE(c, a); addE(a, c);
    }
    for (let i = 0; i < nV; i++) {
      const c = adjCnt[i];
      if (!c) continue;
      const i3 = i * 3;
      verts[i3] += lambda * (adjSum[i3] / c - verts[i3]);
      verts[i3 + 1] += lambda * (adjSum[i3 + 1] / c - verts[i3 + 1]);
      verts[i3 + 2] += lambda * (adjSum[i3 + 2] / c - verts[i3 + 2]);
    }
  };

  const projectToSDF = () => {
    const eps = Math.min(dx, dy, dz) * 0.25;
    for (let i = 0; i < nV; i++) {
      const i3 = i * 3;
      let x = verts[i3], y = verts[i3 + 1], z = verts[i3 + 2];
      const d = sdf(x, y, z);
      const gx = sdf(x + eps, y, z) - sdf(x - eps, y, z);
      const gy = sdf(x, y + eps, z) - sdf(x, y - eps, z);
      const gz = sdf(x, y, z + eps) - sdf(x, y, z - eps);
      const gl = Math.hypot(gx, gy, gz);
      if (gl > 1e-6) {
        const step = clamp(d, -eps * 3, eps * 3);
        verts[i3] = x - (gx / gl) * step;
        verts[i3 + 1] = y - (gy / gl) * step;
        verts[i3 + 2] = z - (gz / gl) * step;
      }
    }
  };

  for (let it = 0; it < 2; it++) {
    laplacianStep(0.35);
    laplacianStep(-0.36);
    projectToSDF();
  }

  return { verts, idx };
}

/* ===================== Fast QEM Mesh Simplifier ===================== */
function simplifyQEM(vertsIn, idxIn, targetTris) {
  const nV = vertsIn.length / 3;
  const nT = idxIn.length / 3;
  if (nT <= targetTris) return { verts: vertsIn, idx: idxIn };

  // Vertex positions & 10-element symmetric 4x4 quadrics
  const vx = new Float64Array(nV);
  const vy = new Float64Array(nV);
  const vz = new Float64Array(nV);
  for (let i = 0; i < nV; i++) {
    vx[i] = vertsIn[i * 3];
    vy[i] = vertsIn[i * 3 + 1];
    vz[i] = vertsIn[i * 3 + 2];
  }
  const Q = new Float64Array(nV * 10);
  const addQuad = (vi, a, b, c, d) => {
    const o = vi * 10;
    Q[o] += a * a; Q[o + 1] += a * b; Q[o + 2] += a * c; Q[o + 3] += a * d;
    Q[o + 4] += b * b; Q[o + 5] += b * c; Q[o + 6] += b * d;
    Q[o + 7] += c * c; Q[o + 8] += c * d;
    Q[o + 9] += d * d;
  };

  const tA = new Int32Array(nT);
  const tB = new Int32Array(nT);
  const tC = new Int32Array(nT);
  const tAlive = new Uint8Array(nT).fill(1);
  const vTris = Array.from({ length: nV }, () => []);

  for (let t = 0; t < nT; t++) {
    const a = idxIn[t * 3], b = idxIn[t * 3 + 1], c = idxIn[t * 3 + 2];
    tA[t] = a; tB[t] = b; tC[t] = c;
    vTris[a].push(t); vTris[b].push(t); vTris[c].push(t);
    const e1x = vx[b] - vx[a], e1y = vy[b] - vy[a], e1z = vz[b] - vz[a];
    const e2x = vx[c] - vx[a], e2y = vy[c] - vy[a], e2z = vz[c] - vz[a];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const nl = Math.hypot(nx, ny, nz);
    if (nl > 1e-12) {
      nx /= nl; ny /= nl; nz /= nl;
      const d = -(nx * vx[a] + ny * vy[a] + nz * vz[a]);
      addQuad(a, nx, ny, nz, d);
      addQuad(b, nx, ny, nz, d);
      addQuad(c, nx, ny, nz, d);
    }
  }

  const evalQ = (o1, o2, x, y, z) => {
    const q0 = Q[o1] + Q[o2], q1 = Q[o1 + 1] + Q[o2 + 1], q2 = Q[o1 + 2] + Q[o2 + 2], q3 = Q[o1 + 3] + Q[o2 + 3];
    const q4 = Q[o1 + 4] + Q[o2 + 4], q5 = Q[o1 + 5] + Q[o2 + 5], q6 = Q[o1 + 6] + Q[o2 + 6];
    const q7 = Q[o1 + 7] + Q[o2 + 7], q8 = Q[o1 + 8] + Q[o2 + 8], q9 = Q[o1 + 9] + Q[o2 + 9];
    return q0 * x * x + 2 * q1 * x * y + 2 * q2 * x * z + 2 * q3 * x
      + q4 * y * y + 2 * q5 * y * z + 2 * q6 * y
      + q7 * z * z + 2 * q8 * z + q9;
  };

  // Min-heap of candidate edges
  const heapErr = [];
  const heapU = [];
  const heapV = [];
  const heapX = [];
  const heapY = [];
  const heapZ = [];

  const pushHeap = (err, u, v, x, y, z) => {
    let i = heapErr.length;
    heapErr.push(err); heapU.push(u); heapV.push(v); heapX.push(x); heapY.push(y); heapZ.push(z);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapErr[p] <= heapErr[i]) break;
      [heapErr[p], heapErr[i]] = [heapErr[i], heapErr[p]];
      [heapU[p], heapU[i]] = [heapU[i], heapU[p]];
      [heapV[p], heapV[i]] = [heapV[i], heapV[p]];
      [heapX[p], heapX[i]] = [heapX[i], heapX[p]];
      [heapY[p], heapY[i]] = [heapY[i], heapY[p]];
      [heapZ[p], heapZ[i]] = [heapZ[i], heapZ[p]];
      i = p;
    }
  };

  const popHeap = () => {
    const res = [heapErr[0], heapU[0], heapV[0], heapX[0], heapY[0], heapZ[0]];
    const last = heapErr.length - 1;
    if (last > 0) {
      heapErr[0] = heapErr[last]; heapU[0] = heapU[last]; heapV[0] = heapV[last];
      heapX[0] = heapX[last]; heapY[0] = heapY[last]; heapZ[0] = heapZ[last];
    }
    heapErr.pop(); heapU.pop(); heapV.pop(); heapX.pop(); heapY.pop(); heapZ.pop();
    let i = 0;
    const n = heapErr.length;
    while (true) {
      let l = i * 2 + 1, r = l + 1, m = i;
      if (l < n && heapErr[l] < heapErr[m]) m = l;
      if (r < n && heapErr[r] < heapErr[m]) m = r;
      if (m === i) break;
      [heapErr[m], heapErr[i]] = [heapErr[i], heapErr[m]];
      [heapU[m], heapU[i]] = [heapU[i], heapU[m]];
      [heapV[m], heapV[i]] = [heapV[i], heapV[m]];
      [heapX[m], heapX[i]] = [heapX[i], heapX[m]];
      [heapY[m], heapY[i]] = [heapY[i], heapY[m]];
      [heapZ[m], heapZ[i]] = [heapZ[i], heapZ[m]];
      i = m;
    }
    return res;
  };

  const scoreEdge = (u, v) => {
    const o1 = u * 10, o2 = v * 10;
    const mx = 0.5 * (vx[u] + vx[v]), my = 0.5 * (vy[u] + vy[v]), mz = 0.5 * (vz[u] + vz[v]);
    const eMid = evalQ(o1, o2, mx, my, mz);
    const eU = evalQ(o1, o2, vx[u], vy[u], vz[u]);
    const eV = evalQ(o1, o2, vx[v], vy[v], vz[v]);
    // Also slightly penalize very long edges so triangles stay evenly shaped
    const len2 = (vx[u] - vx[v]) ** 2 + (vy[u] - vy[v]) ** 2 + (vz[u] - vz[v]) ** 2;
    const pen = len2 * 1e-4;
    if (eMid <= eU && eMid <= eV) return [Math.max(0, eMid) + pen, mx, my, mz];
    if (eU <= eV) return [Math.max(0, eU) + pen, vx[u], vy[u], vz[u]];
    return [Math.max(0, eV) + pen, vx[v], vy[v], vz[v]];
  };

  // Seed unique edges
  const seen = new Set();
  for (let t = 0; t < nT; t++) {
    const vs = [tA[t], tB[t], tC[t]];
    for (let e = 0; e < 3; e++) {
      let u = vs[e], v = vs[(e + 1) % 3];
      if (u > v) { const tmp = u; u = v; v = tmp; }
      const key = u * nV + v;
      if (seen.has(key)) continue;
      seen.add(key);
      const [err, x, y, z] = scoreEdge(u, v);
      pushHeap(err, u, v, x, y, z);
    }
  }

  const vAlive = new Uint8Array(nV).fill(1);
  let aliveTris = nT;

  while (aliveTris > targetTris && heapErr.length > 0) {
    const [, u, v, nx, ny, nz] = popHeap();
    if (!vAlive[u] || !vAlive[v] || u === v) continue;

    // Check for normal flips on triangles adjacent to u or v
    let flip = false;
    const checkList = (w, other) => {
      const list = vTris[w];
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (!tAlive[t]) continue;
        const a = tA[t], b = tB[t], c = tC[t];
        if (a === other || b === other || c === other) continue;
        // old normal
        const ox1 = vx[b] - vx[a], oy1 = vy[b] - vy[a], oz1 = vz[b] - vz[a];
        const ox2 = vx[c] - vx[a], oy2 = vy[c] - vy[a], oz2 = vz[c] - vz[a];
        const onx = oy1 * oz2 - oz1 * oy2, ony = oz1 * ox2 - ox1 * oz2, onz = ox1 * oy2 - oy1 * ox2;
        // new positions
        const ax = a === w ? nx : vx[a], ay = a === w ? ny : vy[a], az = a === w ? nz : vz[a];
        const bx = b === w ? nx : vx[b], by = b === w ? ny : vy[b], bz = b === w ? nz : vz[b];
        const cx2 = c === w ? nx : vx[c], cy2 = c === w ? ny : vy[c], cz2 = c === w ? nz : vz[c];
        const nx1 = bx - ax, ny1 = by - ay, nz1 = bz - az;
        const nx2 = cx2 - ax, ny2 = cy2 - ay, nz2 = cz2 - az;
        const nnx = ny1 * nz2 - nz1 * ny2, nny = nz1 * nx2 - nx1 * nz2, nnz = nx1 * ny2 - ny1 * nx2;
        if (onx * nnx + ony * nny + onz * nnz <= 0) return true;
      }
      return false;
    };
    if (checkList(u, v) || checkList(v, u)) continue;

    // Collapse v -> u
    vAlive[v] = 0;
    vx[u] = nx; vy[u] = ny; vz[u] = nz;
    const ou = u * 10, ov = v * 10;
    for (let k = 0; k < 10; k++) Q[ou + k] += Q[ov + k];

    const vList = vTris[v];
    for (let i = 0; i < vList.length; i++) {
      const t = vList[i];
      if (!tAlive[t]) continue;
      if (tA[t] === v) tA[t] = u;
      if (tB[t] === v) tB[t] = u;
      if (tC[t] === v) tC[t] = u;
      if (tA[t] === tB[t] || tB[t] === tC[t] || tC[t] === tA[t]) {
        tAlive[t] = 0;
        aliveTris--;
      } else {
        vTris[u].push(t);
      }
    }
    vTris[v] = [];

    // Re-score neighbors of u
    const nb = new Set();
    const uList = vTris[u];
    const clean = [];
    for (let i = 0; i < uList.length; i++) {
      const t = uList[i];
      if (!tAlive[t]) continue;
      clean.push(t);
      if (tA[t] !== u) nb.add(tA[t]);
      if (tB[t] !== u) nb.add(tB[t]);
      if (tC[t] !== u) nb.add(tC[t]);
    }
    vTris[u] = clean;
    for (const w of nb) {
      if (!vAlive[w]) continue;
      const [err, ex, ey, ez] = scoreEdge(u, w);
      pushHeap(err, u, w, ex, ey, ez);
    }
  }

  // Compact surviving vertices & triangles
  const remap = new Int32Array(nV).fill(-1);
  const outPos = [];
  const outIdx = [];
  for (let t = 0; t < nT; t++) {
    if (!tAlive[t]) continue;
    const vs = [tA[t], tB[t], tC[t]];
    for (let k = 0; k < 3; k++) {
      let id = remap[vs[k]];
      if (id < 0) {
        id = outPos.length / 3;
        remap[vs[k]] = id;
        outPos.push(vx[vs[k]], vy[vs[k]], vz[vs[k]]);
      }
      outIdx.push(id);
    }
  }
  return { verts: new Float32Array(outPos), idx: new Uint32Array(outIdx) };
}

/* ===================== Analytical Normals & Cel Vertex Color Baker ===================== */
const PALETTE = {
  // Hand-painted comic purple Hulk palette matched to Kal's reference
  deep: [0x16 / 255, 0x06 / 255, 0x30 / 255],
  mid:  [0x3c / 255, 0x16 / 255, 0x74 / 255],
  base: [0x58 / 255, 0x24 / 255, 0xa0 / 255],
  hi:   [0x7c / 255, 0x42 / 255, 0xc8 / 255],
  bootDeep: [0x14 / 255, 0x08 / 255, 0x26 / 255],
  bootBase: [0x2c / 255, 0x14 / 255, 0x4e / 255],
  bootHi:   [0x48 / 255, 0x24 / 255, 0x76 / 255],
};

function bakeNormalsAndColors(verts, sdf, colorFn, eps = 0.004) {
  const nV = verts.length / 3;
  const norms = new Float32Array(verts.length);
  const cols = new Uint8Array(verts.length);

  for (let i = 0; i < nV; i++) {
    const i3 = i * 3;
    const x = verts[i3], y = verts[i3 + 1], z = verts[i3 + 2];
    let gx = sdf(x + eps, y, z) - sdf(x - eps, y, z);
    let gy = sdf(x, y + eps, z) - sdf(x, y - eps, z);
    let gz = sdf(x, y, z + eps) - sdf(x, y, z - eps);
    const gl = Math.hypot(gx, gy, gz) || 1;
    gx /= gl; gy /= gl; gz /= gl;
    norms[i3] = gx; norms[i3 + 1] = gy; norms[i3 + 2] = gz;

    // Multi-scale SDF Ambient Occlusion (finds every muscle valley naturally!)
    let occ = 0;
    const steps = [0.012, 0.028, 0.055, 0.10];
    const wts = [0.45, 0.30, 0.16, 0.09];
    for (let s = 0; s < steps.length; s++) {
      const t = steps[s];
      const d = sdf(x + gx * t, y + gy * t, z + gz * t);
      occ += wts[s] * clamp((t - d) / t, 0, 1);
    }
    const ao = clamp(1 - occ * 1.55, 0, 1);

    const [r, g, b] = colorFn(x, y, z, gx, gy, gz, ao);
    cols[i3] = Math.round(clamp(r, 0, 1) * 255);
    cols[i3 + 1] = Math.round(clamp(g, 0, 1) * 255);
    cols[i3 + 2] = Math.round(clamp(b, 0, 1) * 255);
  }
  return { norms, cols };
}

function skinShade(nx, ny, nz, ao, extraCrease = 0) {
  // Combine geometric SDF AO with optional subtle painted comic-line crease darkening
  const effAo = clamp(ao - extraCrease * 0.85, 0, 1);
  const crease = smoothstep(0.12, 0.92, effAo);
  // Upward + slightly forward top-plane highlight for hand-painted cel look
  const topLight = clamp(ny * 0.68 + nz * 0.25 + 0.22, 0, 1);
  const hiMix = smoothstep(0.42, 0.90, topLight) * crease;

  let r = mix(PALETTE.deep[0], PALETTE.base[0], crease);
  let g = mix(PALETTE.deep[1], PALETTE.base[1], crease);
  let b = mix(PALETTE.deep[2], PALETTE.base[2], crease);

  r = mix(r, PALETTE.hi[0], hiMix * 0.68);
  g = mix(g, PALETTE.hi[1], hiMix * 0.68);
  b = mix(b, PALETTE.hi[2], hiMix * 0.68);
  return [r, g, b];
}

function torsoColor(x, y, z, nx, ny, nz, ao) {
  const ax = Math.abs(x);
  let c = 0;
  if (z > 0.05) {
    // Painted comic-book sternum cleavage & under-pec shadow
    if (y > 0.38 && y < 0.65) c = Math.max(c, Math.exp(-((ax / 0.030) ** 2)) * 0.95);
    if (ax < 0.42) c = Math.max(c, Math.exp(-(((y - (0.37 + ax * 0.06)) / 0.028) ** 2)) * 1.0);
    // Painted 6-pack lines
    if (y > -0.05 && y < 0.36 && ax < 0.19) {
      c = Math.max(c, Math.exp(-((ax / 0.025) ** 2)) * 0.75);
      for (const gy of [0.24, 0.125, 0.01]) {
        c = Math.max(c, Math.exp(-(((y - gy) / 0.020) ** 2)) * 0.65);
      }
    }
    // Semilunaris (side of abs)
    if (y > -0.06 && y < 0.34) {
      c = Math.max(c, Math.exp(-(((ax - 0.185) / 0.025) ** 2)) * 0.55);
    }
  }
  if (z < -0.08 && y > -0.12 && y < 0.58) {
    // Subtle spine furrow shading down back
    c = Math.max(c, Math.exp(-((ax / 0.035) ** 2)) * 0.50);
  }
  return skinShade(nx, ny, nz, ao, c);
}

function skinColor(x, y, z, nx, ny, nz, ao) {
  // Dark comic creases between the bicep, tricep and forearm masses (arm space).
  let c = 0;
  if (y < 0.05 && y > -0.95) {
    const bicepSplit = Math.exp(-(((z - 0.01) / 0.028) ** 2)) * (y < -0.08 && y > -0.46 ? 0.85 : 0);
    const elbow = Math.exp(-(((y + 0.46) / 0.030) ** 2)) * 0.7;
    const fore = Math.exp(-(((z - 0.02) / 0.026) ** 2)) * (y < -0.50 && y > -0.86 ? 0.65 : 0);
    c = Math.max(bicepSplit, elbow, fore);
  }
  return skinShade(nx, ny, nz, ao, c);
}

function fistColor(x, y, z, nx, ny, nz, ao) {
  const [wx, wy, wz] = WRIST_IN_FIST;
  const fx = x - (wx + 0.01);
  const fy = y - (wy - 0.13);
  const fz = z - (wz + 0.02);
  let c = 0;
  // Crisp painted comic lines between the 4 folded fingers & knuckles
  if (fy < 0.01 && fx > -0.09) {
    for (const gz of [0.081, 0.000, -0.081]) {
      c = Math.max(c, Math.exp(-(((fz - gz) / 0.013) ** 2)) * 0.72);
    }
  }
  return skinShade(nx, ny, nz, ao, c);
}

function headColor(x, y, z, nx, ny, nz, ao) {
  const ax = Math.abs(x);
  let c = 0;
  if (z > 0.08) {
    // Deep angry eye socket shadow
    const eDist = Math.hypot((ax - 0.064) / 0.044, (y - 0.138) / 0.028);
    if (eDist < 1.35) c = Math.max(c, (1 - eDist / 1.35) * 0.95);
    // Angry scowl / brow furrow between eyebrows
    if (y > 0.145 && y < 0.215) c = Math.max(c, Math.exp(-((ax / 0.014) ** 2)) * 0.75);
    // Nasolabial snarl crease from nose wings to mouth corners
    const nl = Math.abs((ax - 0.036) * 0.75 + (y - 0.090) * 0.66);
    if (ax > 0.030 && ax < 0.105 && y > 0.015 && y < 0.100) {
      c = Math.max(c, Math.exp(-((nl / 0.012) ** 2)) * 0.65);
    }
    // Deep yelling mouth cavity dark interior
    const mDist = Math.hypot(ax / 0.085, (y - 0.022) / 0.044);
    if (mDist < 1.05 && z > 0.115) c = Math.max(c, (1 - mDist / 1.05) * 1.1);
  }
  return skinShade(nx, ny, nz, ao, c);
}

function bootColor(x, y, z, nx, ny, nz, ao) {
  const topLight = clamp(ny * 0.6 + nz * 0.3 + 0.2, 0, 1);
  const crease = smoothstep(0.22, 0.85, ao);
  let r = mix(PALETTE.bootDeep[0], PALETTE.bootBase[0], crease);
  let g = mix(PALETTE.bootDeep[1], PALETTE.bootBase[1], crease);
  let b = mix(PALETTE.bootDeep[2], PALETTE.bootBase[2], crease);
  r = mix(r, PALETTE.bootHi[0], topLight * crease * 0.6);
  g = mix(g, PALETTE.bootHi[1], topLight * crease * 0.6);
  b = mix(b, PALETTE.bootHi[2], topLight * crease * 0.6);
  return [r, g, b];
}

/* ===================== PART 1: TORSO + NECK + TRAPS + PELVIS ===================== */
// Organic comic-book Hulk anatomy — NO boxy primitives, NO deep hole-cutting trenches!
function sdfTorso(x, y, z) {
  const ax = Math.abs(x);

  // 1. Ribcage & V-taper trunk (smooth heroic hourglass/V from chest to narrow waist)
  const chestCore = sdEllipsoid(ax, y, z, 0.0, 0.48, -0.02, 0.42, 0.29, 0.23);
  const midTrunk = sdTaperedCapsule(ax, y, z, 0.0, -0.14, -0.02, 0.0, 0.44, -0.02, 0.23, 0.33);
  let d = smin(chestCore, midTrunk, 0.14);

  // 2. Broad flaring Lats (V-taper wings from waist up behind armpits)
  const lats = sdTaperedCapsule(ax, y, z, 0.20, 0.04, -0.06, 0.46, 0.49, -0.07, 0.11, 0.19);
  d = smin(d, lats, 0.11);

  // 3. Traps: thick heroic slope rising to lower-mid neck (leaves strong vertical neck visible!)
  const traps = sdTaperedCapsule(ax, y, z, 0.13, 0.77, -0.05, 0.48, 0.63, -0.04, 0.12, 0.14);
  d = smin(d, traps, 0.08);

  // 4. Strong vertical muscular NECK + sternocleidomastoid V-tendons
  const neck = sdTaperedCapsule(ax, y, z, 0.0, 0.66, -0.01, 0.0, 0.96, 0.00, 0.175, 0.145);
  d = smin(d, neck, 0.065);
  const scm = sdTaperedCapsule(ax, y, z, 0.045, 0.69, 0.135, 0.12, 0.89, 0.03, 0.038, 0.046);
  d = smin(d, scm, 0.028);

  // 5. Torso Deltoid Roots (broad rounded shoulders reaching x = +-0.74, passing max.x >= 0.7)
  const delt = sdEllipsoid(ax, y, z, 0.54, 0.57, -0.01, 0.22, 0.18, 0.18);
  d = smin(d, delt, 0.075);

  // 6. TWO ORGANIC SLAB PECS (curved heroic muscle plates, NOT bricks!)
  // Built from overlapping rounded ellipsoids angled gracefully toward the shoulder
  const pecMain = sdRotEllipsoid(ax, y, z, 0.245, 0.525, 0.145, 0.05, -0.20, 0.04, 0.215, 0.152, 0.138);
  const pecLower = sdRotEllipsoid(ax, y, z, 0.225, 0.455, 0.165, 0.08, -0.18, 0.06, 0.185, 0.092, 0.128);
  const pecOuter = sdRotEllipsoid(ax, y, z, 0.37, 0.54, 0.09, 0.0, -0.35, 0.15, 0.14, 0.13, 0.11);
  let pec = smin(pecMain, pecLower, 0.05);
  pec = smin(pec, pecOuter, 0.06);
  d = smin(d, pec, 0.045);

  // 7. SIX-PACK ABS (rounded organic muscle pads with natural valleys between them!)
  const ab1 = sdEllipsoid(ax, y, z, 0.088, 0.30, 0.185, 0.082, 0.062, 0.078);
  const ab2 = sdEllipsoid(ax, y, z, 0.084, 0.185, 0.190, 0.078, 0.060, 0.076);
  const ab3 = sdEllipsoid(ax, y, z, 0.076, 0.072, 0.180, 0.072, 0.058, 0.072);
  const ab4 = sdEllipsoid(ax, y, z, 0.058, -0.045, 0.160, 0.072, 0.075, 0.068);
  let abs = smin(ab1, ab2, 0.018);
  abs = smin(abs, ab3, 0.018);
  abs = smin(abs, ab4, 0.025);
  d = smin(d, abs, 0.032);

  // 8. Obliques (thick organic side-waist muscles tapering into the hips)
  const oblique = sdRotEllipsoid(ax, y, z, 0.235, 0.05, 0.065, 0.0, -0.35, 0.20, 0.105, 0.165, 0.115);
  d = smin(d, oblique, 0.045);

  // 9. Side Ribs / Serratus Anterior (3 organic diagonal muscle ridges along the ribcage)
  for (let r = 0; r < 3; r++) {
    const ry = 0.31 - r * 0.072;
    const rx = 0.33 - r * 0.025;
    const rib = sdCapsule(ax, y, z, rx - 0.08, ry - 0.025, 0.135, rx + 0.06, ry + 0.025, 0.00, 0.036);
    d = smin(d, rib, 0.022);
  }

  // 10. Sculpted Back (broad rhomboids, rear deltoid blend, strong erector spinae — solid thick back!)
  const backCore = sdEllipsoid(ax, y, z, 0.0, 0.32, -0.10, 0.34, 0.34, 0.16);
  const backUpper = sdEllipsoid(ax, y, z, 0.22, 0.50, -0.15, 0.22, 0.18, 0.14);
  const backLower = sdCapsule(ax, y, z, 0.105, -0.08, -0.14, 0.125, 0.34, -0.16, 0.10);
  d = smin(d, backCore, 0.08);
  d = smin(d, backUpper, 0.07);
  d = smin(d, backLower, 0.06);

  // 11. Smooth organic Pelvis & Hips (NO step at waist — smooth continuous blend into legs!)
  const pelvis = sdEllipsoid(ax, y, z, 0.0, -0.16, 0.00, 0.30, 0.20, 0.20);
  const hipBridge = sdTaperedCapsule(ax, y, z, 0.20, -0.02, 0.0, 0.20, -0.32, 0.0, 0.14, 0.165);
  const glute = sdEllipsoid(ax, y, z, 0.14, -0.20, -0.10, 0.165, 0.16, 0.145);
  d = smin(d, pelvis, 0.09);
  d = smin(d, hipBridge, 0.07);
  d = smin(d, glute, 0.065);

  // Natural cleavage & spine furrow come from the bilateral muscle bellies + cel shading (no slit cuts!)

  return d;
}

/* ===================== PART 2: RIGHT ARM (mirrored for left) ===================== */
// Coiled-power Hulk bent-elbow stance:
// Huge round deltoid -> bicep/tricep curving OUT to elbow -> thick forearm bending slightly IN & FORWARD!
function sdfArmR(x, y, z) {
  // 1. Massive round Deltoid cap (overlapping shoulder root, max.y ~0.24 > 0.15)
  const deltMain = sdEllipsoid(x, y, z, 0.10, 0.06, 0.00, 0.22, 0.20, 0.20);
  const deltFront = sdEllipsoid(x, y, z, 0.14, 0.02, 0.075, 0.15, 0.15, 0.14);
  const deltBack = sdEllipsoid(x, y, z, 0.13, 0.03, -0.075, 0.15, 0.15, 0.14);
  let d = smin(deltMain, deltFront, 0.06);
  d = smin(d, deltBack, 0.06);

  // 2. Upper arm core curving OUT to bent elbow at (0.31, -0.45, -0.05)
  const upperCore = sdTaperedCapsule(x, y, z, 0.13, 0.00, 0.00, 0.31, -0.45, -0.05, 0.155, 0.132);
  d = smin(d, upperCore, 0.07);

  // 3. Separate round BICEP peak (front-inner of upper arm)
  const bicep = sdRotEllipsoid(x, y, z, 0.21, -0.24, 0.085, 0.08, 0.0, 0.34, 0.12, 0.175, 0.118);
  d = smin(d, bicep, 0.038);

  // 4. Separate TRICEP bulge (back-outer of upper arm)
  const tricep = sdRotEllipsoid(x, y, z, 0.27, -0.22, -0.095, -0.06, 0.0, 0.34, 0.125, 0.185, 0.115);
  d = smin(d, tricep, 0.038);

  // 5. Outer brachialis ridge
  const brach = sdCapsule(x, y, z, 0.26, -0.14, -0.01, 0.33, -0.44, -0.04, 0.082);
  d = smin(d, brach, 0.035);

  // 6. Thick muscular FOREARM bending slightly forward & gently inward toward hips!
  // Elbow (0.31, -0.45, -0.05) -> Wrist (0.33, -0.88, +0.09)
  const forearmCore = sdTaperedCapsule(x, y, z, 0.31, -0.45, -0.05, 0.33, -0.88, 0.09, 0.155, 0.115);
  const brachioRad = sdRotEllipsoid(x, y, z, 0.35, -0.57, 0.04, -0.30, 0.0, 0.05, 0.125, 0.175, 0.125);
  const flexor = sdRotEllipsoid(x, y, z, 0.28, -0.60, -0.03, -0.30, 0.0, 0.05, 0.115, 0.165, 0.115);
  d = smin(d, forearmCore, 0.055);
  d = smin(d, brachioRad, 0.042);
  d = smin(d, flexor, 0.042);

  return d;
}

/* ===================== PART 3: LEG (Strong Muscular Purple Thigh + Knee) ===================== */
function sdfLeg(x, y, z) {
  // Thick, powerful Hulk thighs tapering cleanly inside the boot shaft below y=-0.42 (zero Z-fighting at boot edge!)
  const hipTuck = sdTaperedCapsule(x, y, z, 0.0, 0.24, 0.0, 0.0, 0.00, 0.0, 0.140, 0.202);
  const thighCore = sdTaperedCapsule(x, y, z, 0.0, 0.02, 0.0, 0.0, -0.42, 0.0, 0.202, 0.146);
  const shinTuck = sdTaperedCapsule(x, y, z, 0.0, -0.42, 0.0, 0.0, -0.58, 0.0, 0.115, 0.095);
  // Massive sculpted quads (rectus femoris + vastus lateralis/medialis) & hamstrings
  const quadFront = sdEllipsoid(x, y, z, 0.0, -0.14, 0.108, 0.146, 0.27, 0.132);
  const quadSide = sdEllipsoid(Math.abs(x), y, z, 0.105, -0.16, 0.028, 0.132, 0.26, 0.132);
  const ham = sdEllipsoid(x, y, z, 0.0, -0.17, -0.102, 0.155, 0.25, 0.125);
  const knee = sdEllipsoid(x, y, z, 0.0, -0.43, 0.088, 0.095, 0.075, 0.082);

  let d = smin(hipTuck, thighCore, 0.05);
  d = smin(d, shinTuck, 0.03);
  d = smin(d, quadFront, 0.045);
  d = smin(d, quadSide, 0.045);
  d = smin(d, ham, 0.045);
  d = smin(d, knee, 0.035);

  return d;
}

/* ===================== PART 4: BOOT (Organic Muscular Shin + Royal Boot) ===================== */
function sdfBoot(x, y, z) {
  const shaft = sdTaperedCapsule(x, y, z, 0.0, 0.15, 0.0, 0.0, -0.23, 0.01, 0.158, 0.122);
  const calf = sdEllipsoid(x, y, z, 0.0, -0.02, -0.068, 0.125, 0.14, 0.102);
  // Crisp royal cuffed boot top cleanly enveloping the lower knee
  const cuff = sdTaperedCapsule(x, y, z, 0.0, 0.11, 0.0, 0.0, 0.155, 0.008, 0.164, 0.168);
  const kneeGuard = sdEllipsoid(x, y, z, 0.0, 0.165, 0.085, 0.088, 0.068, 0.068);
  // Organic rounded royal boot foot (NOT a square Minecraft box!)
  const footBridge = sdTaperedCapsule(x, y, z, 0.0, -0.245, -0.02, 0.0, -0.265, 0.175, 0.105, 0.092);
  const instep = sdEllipsoid(x, y, z, 0.0, -0.215, 0.075, 0.095, 0.075, 0.115);
  const heel = sdEllipsoid(x, y, z, 0.0, -0.265, -0.045, 0.102, 0.068, 0.085);

  let d = smin(shaft, calf, 0.045);
  d = smin(d, cuff, 0.022);
  d = smin(d, kneeGuard, 0.028);
  d = smin(d, footBridge, 0.04);
  d = smin(d, instep, 0.035);
  d = smin(d, heel, 0.03);

  // Clean flat boot sole at y = -0.33 (world y = 0.00)
  d = smax(d, -(y + 0.33), 0.012);
  return d;
}

/* ===================== PART 5: RIGHT FIST (Aligned to new bent-elbow wrist!) ===================== */
// Arm wrist is at (0.33, -0.88, 0.09).
// In fo space (origin (0,-0.55,0), rotX=+0.25):
//   dx = 0.33, dy = -0.33, dz = 0.09
//   y_fo = -0.33*0.968912 + 0.09*0.247404 = -0.29747
//   z_fo =  0.33*0.247404 + 0.09*0.968912 = +0.16885
// In fist-local space (at [0, -0.55, 0] inside fo):
//   wrist = (0.33, +0.2525, +0.1689)
export const WRIST_IN_FIST = [0.33, 0.2525, 0.1689];

function sdfFistR(x, y, z) {
  const [wx, wy, wz] = WRIST_IN_FIST;
  const fx = x - (wx + 0.024);
  const fy = y - (wy - 0.172);
  const fz = z - (wz + 0.028);

  // Wrist bridge overlapping forearm (max.y ~0.35 > 0.10)
  const wrist = sdCapsule(x, y, z, wx, wy + 0.03, wz, wx + 0.024, wy - 0.10, wz + 0.024, 0.128);

  // HUGE Hulk palm & back of hand (~0.37 m across — truly giant fists!)
  const palm = sdEllipsoid(fx, fy, fz, 0.0, 0.032, 0.0, 0.168, 0.160, 0.184);
  let d = smin(wrist, palm, 0.052);

  // 4 massive distinct knuckle domes + thick folded fingers curling inward (-X)
  for (let fi = 0; fi < 4; fi++) {
    const fzOff = 0.122 - fi * 0.081;
    const lenScale = fi === 3 ? 0.88 : fi === 1 ? 1.05 : 1.0;
    const knuck = sdSphere(fx, fy, fz, 0.108, -0.028, fzOff, 0.066);
    const prox = sdCapsule(fx, fy, fz, 0.108, -0.032, fzOff, 0.094, -0.150 * lenScale, fzOff, 0.058);
    const curl = sdCapsule(fx, fy, fz, 0.094, -0.150 * lenScale, fzOff, -0.075, -0.144 * lenScale, fzOff, 0.055);
    d = smin(d, knuck, 0.018);
    d = smin(d, prox, 0.018);
    d = smin(d, curl, 0.015);
  }

  // Massive thumb wrapped over the front of the curled fingers
  const thumbMeta = sdEllipsoid(fx, fy, fz, -0.090, 0.028, 0.132, 0.090, 0.102, 0.086);
  const thumbProx = sdCapsule(fx, fy, fz, -0.102, -0.020, 0.156, -0.074, -0.105, 0.196, 0.066);
  const thumbTip = sdCapsule(fx, fy, fz, -0.074, -0.105, 0.196, 0.066, -0.118, 0.168, 0.060);
  d = smin(d, thumbMeta, 0.032);
  d = smin(d, thumbProx, 0.024);
  d = smin(d, thumbTip, 0.020);

  return d;
}

/* ===================== PART 6: HEAD (Organic Heroic Hulk King Skull, refined further in Stage 2) ===================== */
function sdfHead(x, y, z) {
  const ax = Math.abs(x);
  // Heroic Hulk-king skull with clean planes & strong square jaw
  const cranium = sdEllipsoid(ax, y, z, 0.0, 0.168, -0.01, 0.150, 0.168, 0.158);
  const faceCore = sdEllipsoid(ax, y, z, 0.0, 0.055, 0.055, 0.132, 0.132, 0.128);
  const jawAngle = sdEllipsoid(ax, y, z, 0.098, -0.012, 0.032, 0.054, 0.062, 0.072);
  const chin = sdEllipsoid(ax, y, z, 0.0, -0.056, 0.105, 0.065, 0.044, 0.062);
  // Sleeker sculpted cheekbones (not puffy!)
  const cheek = sdEllipsoid(ax, y, z, 0.095, 0.094, 0.092, 0.052, 0.038, 0.052);
  // Fierce sharp V-angled brow ridge overhanging the glowing eyes
  const brow = sdCapsule(ax, y, z, 0.015, 0.152, 0.160, 0.118, 0.192, 0.124, 0.026);
  // Strong angry nose
  const nose = sdTaperedCapsule(ax, y, z, 0.0, 0.150, 0.156, 0.0, 0.095, 0.195, 0.020, 0.030);
  const nostril = sdSphere(ax, y, z, 0.025, 0.092, 0.178, 0.019);
  // Ears
  const ear = sdEllipsoid(ax, y, z, 0.154, 0.112, -0.008, 0.024, 0.052, 0.034);
  const neckJoin = sdTaperedCapsule(ax, y, z, 0.0, -0.068, -0.02, 0.0, 0.06, -0.01, 0.124, 0.132);

  let d = smin(cranium, faceCore, 0.055);
  d = smin(d, jawAngle, 0.034);
  d = smin(d, chin, 0.030);
  d = smin(d, cheek, 0.032);
  d = smin(d, brow, 0.018);
  d = smin(d, nose, 0.016);
  d = smin(d, nostril, 0.012);
  d = smin(d, ear, 0.018);
  d = smin(d, neckJoin, 0.04);

  // Deep angry eye sockets
  const eyeSocket = sdEllipsoid(ax, y, z, 0.062, 0.136, 0.164, 0.042, 0.023, 0.038);
  d = smax(d, -eyeSocket, 0.012);

  // Wide snarling/yelling mouth opening (wider than tall, matching Kal's reference!)
  const mouthCav = sdEllipsoid(ax, y, z, 0.0, 0.024, 0.166, 0.092, 0.040, 0.058);
  d = smax(d, -mouthCav, 0.010);

  return d;
}

/* ===================== Quantized Binary Packing ===================== */
function packMesh(verts, norms, cols, idx) {
  const nV = verts.length / 3;
  const nI = idx.length;
  if (nV > 65535) throw new Error("Too many verts for Uint16: " + nV);

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < nV; i++) {
    const x = verts[i * 3], y = verts[i * 3 + 1], z = verts[i * 3 + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const sx = (maxX - minX) || 1, sy = (maxY - minY) || 1, sz = (maxZ - minZ) || 1;

  const buf = Buffer.allocUnsafe(nV * 3 * 2 + nV * 3 + nV * 3 + nI * 2);
  let off = 0;
  for (let i = 0; i < nV; i++) {
    buf.writeUInt16LE(Math.round(clamp((verts[i * 3] - minX) / sx, 0, 1) * 65535), off); off += 2;
    buf.writeUInt16LE(Math.round(clamp((verts[i * 3 + 1] - minY) / sy, 0, 1) * 65535), off); off += 2;
    buf.writeUInt16LE(Math.round(clamp((verts[i * 3 + 2] - minZ) / sz, 0, 1) * 65535), off); off += 2;
  }
  for (let i = 0; i < nV * 3; i++) buf.writeInt8(Math.round(clamp(norms[i], -1, 1) * 127), off++);
  for (let i = 0; i < nV * 3; i++) buf.writeUInt8(cols[i], off++);
  for (let i = 0; i < nI; i++) { buf.writeUInt16LE(idx[i], off); off += 2; }

  return {
    v: nV,
    t: nI / 3,
    min: [+minX.toFixed(5), +minY.toFixed(5), +minZ.toFixed(5)],
    max: [+maxX.toFixed(5), +maxY.toFixed(5), +maxZ.toFixed(5)],
    b64: buf.toString("base64"),
  };
}

/* ===================== Build All Parts ===================== */
const PARTS = [
  { name: "torso", sdf: sdfTorso, color: torsoColor, bounds: [-0.82, -0.45, -0.38, 0.82, 1.04, 0.40], res: [70, 74, 42], targetTris: 6800 },
  { name: "arm",   sdf: sdfArmR,  color: skinColor,  bounds: [-0.18, -1.04, -0.28, 0.56, 0.30, 0.28], res: [42, 64, 36], targetTris: 2600 },
  { name: "fist",  sdf: sdfFistR, color: fistColor,  bounds: [0.02, -0.28, -0.16, 0.72, 0.40, 0.52],  res: [46, 46, 46], targetTris: 1800 },
  { name: "leg",   sdf: sdfLeg,   color: skinColor,  bounds: [-0.30, -0.66, -0.28, 0.30, 0.30, 0.30], res: [36, 54, 36], targetTris: 1400 },
  { name: "boot",  sdf: sdfBoot,  color: bootColor,  bounds: [-0.22, -0.38, -0.20, 0.22, 0.26, 0.32], res: [32, 44, 36], targetTris: 1000 },
  { name: "head",  sdf: sdfHead,  color: headColor,  bounds: [-0.24, -0.14, -0.24, 0.24, 0.38, 0.26], res: [56, 60, 56], targetTris: 3600 },
];

const t0 = performance.now();
const baked = {};
let uniqueTris = 0;

for (const p of PARTS) {
  const s0 = performance.now();
  const raw = surfaceNets(p.sdf, p.bounds, p.res);
  const simp = simplifyQEM(raw.verts, raw.idx, p.targetTris);
  const { norms, cols } = bakeNormalsAndColors(simp.verts, p.sdf, p.color);
  const packed = packMesh(simp.verts, norms, cols, simp.idx);
  baked[p.name] = packed;
  uniqueTris += packed.t;
  console.log(`[${p.name}] raw=${raw.idx.length / 3} -> simp=${packed.t} tris (${packed.v} verts), ${(packed.b64.length / 1024).toFixed(1)} KB, ${(performance.now() - s0).toFixed(0)} ms`);
}

const tsSource = `// Auto-generated by scripts/bake-malverak-mesh.mjs — do not edit by hand.
// Compact quantized SDF-sculpted body meshes for King Malverak (NUM-201).
export interface BakedPart {
  v: number;
  t: number;
  min: [number, number, number];
  max: [number, number, number];
  b64: string;
}

export const MALVERAK_BAKED: Record<"torso" | "arm" | "fist" | "leg" | "boot" | "head", BakedPart> = ${JSON.stringify(baked, null, 2)};
`;

fs.writeFileSync(OUT_FILE, tsSource, "utf8");
const bodyTris = baked.torso.t + baked.arm.t * 2 + baked.fist.t * 2 + baked.leg.t * 2 + baked.boot.t * 2 + baked.head.t;
console.log(`Wrote ${OUT_FILE} (${(tsSource.length / 1024).toFixed(1)} KB), unique tris=${uniqueTris}, full body tris=${bodyTris}, total=${(performance.now() - t0).toFixed(0)} ms`);
