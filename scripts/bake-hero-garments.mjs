#!/usr/bin/env node
/**
 * Bakes continuous skinned hero garments (shirt + trousers) for young and teen builds
 * using 3D signed-distance fields + Surface Nets + Taubin smoothing + smooth Laplacian-blended skin weights.
 *
 * Output: src/game/world3d/people/heroGarmentsData.ts (compact base64 binary)
 */
import fs from "node:fs";
import path from "node:path";

const HIP_Y = 0.84;
const LEG_K = 0.932;
const TORSO_K = 0.9757333333333335;

const torsoPt = (x, y, z) => [x, HIP_Y * LEG_K + (y - HIP_Y) * TORSO_K, z];
const legPt = (x, y, z) => [x, y * LEG_K, z];

const AGES = {
  young: { shoulder: 1, chest: 1, chestDepth: 1, arm: 1, leg: 1, hip: 1 },
  teen:  { shoulder: 1.13, chest: 1.12, chestDepth: 1.07, arm: 1.12, leg: 1.07, hip: 1.05 },
};

// Bind-pose arm splay (radians around Z: arm 0 = -BIND_ARM_Z, arm 1 = +BIND_ARM_Z)
export const BIND_ARM_Z = 0.70; // ~40 degrees outward

function rotZ(p, pivot, ang) {
  const dx = p[0] - pivot[0], dy = p[1] - pivot[1];
  const c = Math.cos(ang), s = Math.sin(ang);
  return [pivot[0] + dx * c - dy * s, pivot[1] + dx * s + dy * c, p[2]];
}

// --- SDF primitives ---
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
function smax(a, b, k) {
  return -smin(-a, -b, k);
}
function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function sdEllipsoid(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const x = px - cx, y = py - cy, z = pz - cz;
  const k0 = Math.hypot(x / rx, y / ry, z / rz);
  if (k0 < 1e-8) return -Math.min(rx, ry, rz);
  const k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return (k0 * (k0 - 1)) / k1;
}

// Segment closest parameter t in [0, 1] and distance
function segParam(px, py, pz, a, b) {
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2];
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const denom = bax * bax + bay * bay + baz * baz;
  const t = denom > 1e-12 ? clamp((pax * bax + pay * bay + paz * baz) / denom, 0, 1) : 0;
  const dx = pax - bax * t, dy = pay - bay * t, dz = paz - baz * t;
  return { t, d: Math.hypot(dx, dy, dz), dx, dy, dz };
}

function sdTaperCapsule(px, py, pz, a, b, r0, r1) {
  const { t, d } = segParam(px, py, pz, a, b);
  return d - (r0 + (r1 - r0) * t);
}

// --- Surface Nets ---
function surfaceNets(sdf, bounds, cell, jx = 0.0013, jy = 0.0017, jz = 0.0011) {
  const [minX, minY, minZ, maxX, maxY, maxZ] = bounds;
  const nx = Math.ceil((maxX - minX) / cell) + 2;
  const ny = Math.ceil((maxY - minY) / cell) + 2;
  const nz = Math.ceil((maxZ - minZ) / cell) + 2;
  const ox = minX - cell + jx, oy = minY - cell + jy, oz = minZ - cell + jz;

  const strideY = nx;
  const strideZ = nx * ny;
  const vals = new Float32Array(nx * ny * nz);

  for (let k = 0; k < nz; k++) {
    const z = oz + k * cell;
    const kz = k * strideZ;
    for (let j = 0; j < ny; j++) {
      const y = oy + j * cell;
      const jy = kz + j * strideY;
      for (let i = 0; i < nx; i++) {
        const v = sdf(ox + i * cell, y, z); vals[jy + i] = v === 0 ? 1e-7 : v;
      }
    }
  }

  // Cell vertex map
  const cxN = nx - 1, cyN = ny - 1, czN = nz - 1;
  const cellVert = new Int32Array(cxN * cyN * czN).fill(-1);
  const pos = [];

  // 12 edges of a unit cube as [c0, c1] where corner index = (dx) + (dy<<1) + (dz<<2)
  const EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const CORNERS = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
    [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  const cVal = new Float32Array(8);

  for (let k = 0; k < czN; k++) {
    for (let j = 0; j < cyN; j++) {
      for (let i = 0; i < cxN; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const [dx, dy, dz] = CORNERS[c];
          const v = vals[(k + dz) * strideZ + (j + dy) * strideY + (i + dx)];
          cVal[c] = v;
          if (v < 0) mask |= (1 << c);
        }
        if (mask === 0 || mask === 255) continue;

        let sx = 0, sy = 0, sz = 0, cnt = 0;
        for (let e = 0; e < 12; e++) {
          const [a, b] = EDGES[e];
          const va = cVal[a], vb = cVal[b];
          if ((va < 0) === (vb < 0)) continue;
          const t = va / (va - vb);
          const ca = CORNERS[a], cb = CORNERS[b];
          sx += ca[0] + (cb[0] - ca[0]) * t;
          sy += ca[1] + (cb[1] - ca[1]) * t;
          sz += ca[2] + (cb[2] - ca[2]) * t;
          cnt++;
        }
        const vid = pos.length / 3;
        cellVert[(k * cyN + j) * cxN + i] = vid;
        pos.push(
          ox + (i + sx / cnt) * cell,
          oy + (j + sy / cnt) * cell,
          oz + (k + sz / cnt) * cell,
        );
      }
    }
  }

  const idx = [];
  const getV = (i, j, k) => cellVert[(k * cyN + j) * cxN + i];

  const usedEdges = new Set();
  const eKey = (a, b) => (a < b ? a * 100000 + b : b * 100000 + a);
  function addQuad(v0, v1, v2, v3, flip) {
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return;
    const d02 =
      (pos[v0 * 3] - pos[v2 * 3]) ** 2 +
      (pos[v0 * 3 + 1] - pos[v2 * 3 + 1]) ** 2 +
      (pos[v0 * 3 + 2] - pos[v2 * 3 + 2]) ** 2;
    const d13 =
      (pos[v1 * 3] - pos[v3 * 3]) ** 2 +
      (pos[v1 * 3 + 1] - pos[v3 * 3 + 1]) ** 2 +
      (pos[v1 * 3 + 2] - pos[v3 * 3 + 2]) ** 2;
    let use02 = d02 <= d13;
    if (use02 && usedEdges.has(eKey(v0, v2)) && !usedEdges.has(eKey(v1, v3))) use02 = false;
    else if (!use02 && usedEdges.has(eKey(v1, v3)) && !usedEdges.has(eKey(v0, v2))) use02 = true;
    usedEdges.add(eKey(v0, v1)); usedEdges.add(eKey(v1, v2));
    usedEdges.add(eKey(v2, v3)); usedEdges.add(eKey(v3, v0));
    usedEdges.add(use02 ? eKey(v0, v2) : eKey(v1, v3));
    if (!flip) {
      if (use02) idx.push(v0, v1, v2, v0, v2, v3);
      else idx.push(v0, v1, v3, v1, v2, v3);
    } else {
      if (use02) idx.push(v0, v2, v1, v0, v3, v2);
      else idx.push(v0, v3, v1, v1, v3, v2);
    }
  }

  // Emit quads for interior grid edges that cross the isosurface
  for (let k = 1; k < czN; k++) {
    for (let j = 1; j < cyN; j++) {
      for (let i = 1; i < cxN; i++) {
        const v0 = vals[k * strideZ + j * strideY + i];
        // X-edge: (i,j,k) -> (i+1,j,k)
        if (i < cxN - 1) {
          const v1 = vals[k * strideZ + j * strideY + (i + 1)];
          if ((v0 < 0) !== (v1 < 0)) {
            addQuad(getV(i, j - 1, k - 1), getV(i, j, k - 1), getV(i, j, k), getV(i, j - 1, k), v0 > 0);
          }
        }
        // Y-edge: (i,j,k) -> (i,j+1,k)
        if (j < cyN - 1) {
          const v1 = vals[k * strideZ + (j + 1) * strideY + i];
          if ((v0 < 0) !== (v1 < 0)) {
            addQuad(getV(i - 1, j, k - 1), getV(i - 1, j, k), getV(i, j, k), getV(i, j, k - 1), v0 > 0);
          }
        }
        // Z-edge: (i,j,k) -> (i,j,k+1)
        if (k < czN - 1) {
          const v1 = vals[(k + 1) * strideZ + j * strideY + i];
          if ((v0 < 0) !== (v1 < 0)) {
            addQuad(getV(i - 1, j - 1, k), getV(i, j - 1, k), getV(i, j, k), getV(i - 1, j, k), v0 > 0);
          }
        }
      }
    }
  }

  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}

function buildAdjacency(nVerts, idx) {
  const sets = Array.from({ length: nVerts }, () => new Set());
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    sets[a].add(b); sets[a].add(c);
    sets[b].add(a); sets[b].add(c);
    sets[c].add(a); sets[c].add(b);
  }
  return sets.map((s) => Array.from(s));
}

function taubinSmooth(pos, adj, iters = 3, lambda = 0.5, mu = -0.53) {
  const n = pos.length / 3;
  const tmp = new Float32Array(pos.length);
  const step = (w) => {
    for (let i = 0; i < n; i++) {
      const nb = adj[i];
      if (!nb.length) {
        tmp[i * 3] = pos[i * 3]; tmp[i * 3 + 1] = pos[i * 3 + 1]; tmp[i * 3 + 2] = pos[i * 3 + 2];
        continue;
      }
      let ax = 0, ay = 0, az = 0;
      for (const j of nb) {
        ax += pos[j * 3]; ay += pos[j * 3 + 1]; az += pos[j * 3 + 2];
      }
      const inv = 1 / nb.length;
      tmp[i * 3] = pos[i * 3] + w * (ax * inv - pos[i * 3]);
      tmp[i * 3 + 1] = pos[i * 3 + 1] + w * (ay * inv - pos[i * 3 + 1]);
      tmp[i * 3 + 2] = pos[i * 3 + 2] + w * (az * inv - pos[i * 3 + 2]);
    }
    pos.set(tmp);
  };
  for (let it = 0; it < iters; it++) {
    step(lambda);
    step(mu);
  }
}

function computeNormals(pos, idx) {
  const nor = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const abx = pos[b] - pos[a], aby = pos[b + 1] - pos[a + 1], abz = pos[b + 2] - pos[a + 2];
    const acx = pos[c] - pos[a], acy = pos[c + 1] - pos[a + 1], acz = pos[c + 2] - pos[a + 2];
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    nor[a] += nx; nor[a + 1] += ny; nor[a + 2] += nz;
    nor[b] += nx; nor[b + 1] += ny; nor[b + 2] += nz;
    nor[c] += nx; nor[c + 1] += ny; nor[c + 2] += nz;
  }
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l;
  }
  return nor;
}

function checkTopology(nVerts, idx) {
  const edgeMap = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t], idx[t + 1], idx[t + 2]];
    for (let e = 0; e < 3; e++) {
      const a = tri[e], b = tri[(e + 1) % 3];
      const key = a < b ? a * 100000 + b : b * 100000 + a;
      edgeMap.set(key, (edgeMap.get(key) || 0) + 1);
    }
  }
  let boundary = 0, nonManifold = 0;
  for (const c of edgeMap.values()) {
    if (c === 1) boundary++;
    else if (c !== 2) nonManifold++;
  }
  // Connected components
  const adj = buildAdjacency(nVerts, idx);
  const vis = new Uint8Array(nVerts);
  let comps = 0;
  for (let i = 0; i < nVerts; i++) {
    if (vis[i] || adj[i].length === 0) continue;
    comps++;
    const q = [i];
    vis[i] = 1;
    while (q.length) {
      const u = q.pop();
      for (const v of adj[u]) if (!vis[v]) { vis[v] = 1; q.push(v); }
    }
  }
  // Signed volume to verify outward winding
  let vol = 0;
  return { boundary, nonManifold, comps };
}

function signedVolume(pos, idx) {
  let vol = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    vol +=
      pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) +
      pos[a + 1] * (pos[b + 2] * pos[c] - pos[b] * pos[c + 2]) +
      pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  return vol / 6;
}

// Smooth skin weights over mesh neighbors (nBones small, e.g. 11)
function smoothWeights(rawW, adj, nBones, iters = 5, alpha = 0.5) {
  const n = adj.length;
  let cur = new Float32Array(rawW);
  let nxt = new Float32Array(rawW.length);
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < n; i++) {
      const nb = adj[i];
      const base = i * nBones;
      if (!nb.length) {
        for (let b = 0; b < nBones; b++) nxt[base + b] = cur[base + b];
        continue;
      }
      const inv = 1 / nb.length;
      for (let b = 0; b < nBones; b++) {
        let sum = 0;
        for (const j of nb) sum += cur[j * nBones + b];
        nxt[base + b] = cur[base + b] * (1 - alpha) + (sum * inv) * alpha;
      }
    }
    const tmp = cur; cur = nxt; nxt = tmp;
  }
  // Keep top 4 per vertex and normalize
  const si = new Uint8Array(n * 4);
  const sw = new Uint8Array(n * 4);
  const pairs = [];
  for (let i = 0; i < n; i++) {
    const base = i * nBones;
    pairs.length = 0;
    for (let b = 0; b < nBones; b++) {
      const w = cur[base + b];
      if (w > 1e-5) pairs.push([b, w]);
    }
    pairs.sort((a, b) => b[1] - a[1]);
    const top = pairs.slice(0, 4);
    let sum = 0;
    for (const p of top) sum += p[1];
    if (sum < 1e-6) {
      si[i * 4] = 0; sw[i * 4] = 255;
      continue;
    }
    let qSum = 0;
    for (let k = 0; k < top.length; k++) {
      si[i * 4 + k] = top[k][0];
      const q = Math.round((top[k][1] / sum) * 255);
      sw[i * 4 + k] = q;
      qSum += q;
    }
    // Fix rounding so sum === 255
    sw[i * 4] = clamp(sw[i * 4] + (255 - qSum), 0, 255);
  }
  return { si, sw };
}

// --- SHIRT SDF + SKINNING ---
function buildShirt(ageName) {
  const AB = AGES[ageName];
  const armJoints = [-1, 1].map((sd) => {
    const dx = torsoPt(sd * 0.188, 1.19, 0)[0] * (AB.shoulder - 1);
    const map = (x, y, z) => {
      const p = torsoPt(x, y, z);
      return [p[0] + dx, p[1], p[2]];
    };
    const sh = map(sd * 0.188, 1.19, 0);
    const el0 = map(sd * 0.200, 0.92, 0.004);
    const wr0 = map(sd * 0.192, 0.68, -0.004);
    const ang = sd * BIND_ARM_Z;
    const el = rotZ(el0, sh, ang);
    const wr = rotZ(wr0, sh, ang);
    // Bracer starts at t=0.42 from el->wr; sleeve ends inside bracer at t=0.52
    const cuffEnd = [
      el[0] + (wr[0] - el[0]) * 0.52,
      el[1] + (wr[1] - el[1]) * 0.52,
      el[2] + (wr[2] - el[2]) * 0.52,
    ];
    // Arm basis for folds & patches
    const uAxis = [el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]];
    const uLen = Math.hypot(...uAxis);
    const uDir = uAxis.map((v) => v / uLen);
    const fAxis = [cuffEnd[0] - el[0], cuffEnd[1] - el[1], cuffEnd[2] - el[2]];
    const fLen = Math.hypot(...fAxis);
    const fDir = fAxis.map((v) => v / fLen);
    return { sd, sh, el, wr, cuffEnd, uDir, uLen, fDir, fLen };
  });

  const cx = AB.chest, cz = AB.chestDepth, ar = AB.arm;

  function sdf(x, y, z) {
    // 1. Natural slim torso tucked snugly into waistband & behind bib / back straps
    // Hug closely (~1-1.5 cm) behind bib (-0.122*cz), back straps (+0.124*cz) and belt
    const dChest = sdEllipsoid(x, y, z, 0, 1.065, 0.005 * cz, 0.146 * cx, 0.142, 0.111 * cz);
    const dWaist = sdEllipsoid(x, y, z, 0, 0.905, 0.004 * cz, 0.145 * cx, 0.126, 0.101 * cz);
    // Natural sloped trapezius/shoulder line into neck collar
    const dTrap = sdEllipsoid(x, y, z, 0, 1.172, 0.004 * cz, 0.098 * cx, 0.050, 0.076 * cz);
    let dTorso = smin(dChest, dWaist, 0.055);
    dTorso = smin(dTorso, dTrap, 0.045);
    // Keep front just behind bib inner face (-0.106 * cz) so bib hugs shirt closely without poke-through
    dTorso = smax(dTorso, (-0.106 * cz) - z, 0.008);
    // Clean tuck at bottom (y >= 0.805) and top neck cutoff (y <= 1.204)
    dTorso = smax(dTorso, 0.805 - y, 0.015);
    dTorso = smax(dTorso, y - 1.204, 0.012);

    // 2. Both sleeves (sloped shoulder + baggy upper/elbow/forearm + soft gathered folds into bracer)
    let d = dTorso;
    for (let i = 0; i < 2; i++) {
      const A = armJoints[i];
      // Sloped shoulder bridge from inner chest into shoulder joint (slightly lower outer cap so standing has a natural slope)
      const shIn = [A.sd * 0.105 * cx, 1.142, 0.004 * cz];
      const shLo = [A.sh[0], A.sh[1] - 0.006, A.sh[2]];
      const dBridge = sdTaperCapsule(x, y, z, shIn, shLo, 0.042 * ar, 0.036 * ar);

      // Upper sleeve: sh -> el, gently widening from shoulder into a baggy elbow
      const su = segParam(x, y, z, shLo, A.el);
      const uAngle = Math.atan2(su.dz, su.dx * A.uDir[1] - su.dy * A.uDir[0]);
      const rUpper = (0.037 + 0.016 * smoothstep(0.10, 0.95, su.t)) * ar;
      const uFold = 0.0018 * Math.sin(uAngle * 3 + su.t * 12) * smoothstep(0.5, 1.0, su.t);
      // Raised cloth patch on right upper sleeve (i === 1)
      let uPatch = 0;
      if (i === 1) {
        const pt = Math.abs(su.t - 0.54);
        const pa = Math.abs(Math.atan2(Math.sin(uAngle - 0.25), Math.cos(uAngle - 0.25)));
        if (pt < 0.15 && pa < 0.58) {
          uPatch = 0.0046 * (1 - smoothstep(0.09, 0.15, pt)) * (1 - smoothstep(0.38, 0.58, pa));
        }
      }
      const dUpper = su.d - (rUpper + uFold + uPatch);

      // Forearm sleeve: el -> cuffEnd (bracer top is at sf.t = 0.808)
      const sf = segParam(x, y, z, A.el, A.cuffEnd);
      const fAngle = Math.atan2(sf.dz, sf.dx * A.fDir[1] - sf.dy * A.fDir[0]);
      // Baggy fullness around elbow & forearm, gathered puff right above bracer (sf.t ~ 0.65),
      // tightening right at and inside the bracer (0.78..0.95) so no narrow neck shows above bracer
      const puff = 0.007 * Math.exp(-((sf.t - 0.64) ** 2) / 0.045);
      const tighten = smoothstep(0.77, 0.94, sf.t);
      const rForeBase = (0.052 + puff) * (1 - tighten) + 0.030 * tighten;
      const gatherWave =
        0.0020 * Math.sin(sf.t * 30 + Math.sin(fAngle * 2) * 0.6) * Math.exp(-((sf.t - 0.68) ** 2) / 0.020) * (1 - tighten) +
        0.0016 * Math.sin(fAngle * 4 + sf.t * 10) * (1 - tighten);
      // Raised cloth patch on left forearm/elbow (i === 0)
      let fPatch = 0;
      if (i === 0) {
        const pt = Math.abs(sf.t - 0.34);
        const pa = Math.abs(Math.atan2(Math.sin(fAngle + 0.35), Math.cos(fAngle + 0.35)));
        if (pt < 0.16 && pa < 0.60) {
          fPatch = 0.0046 * (1 - smoothstep(0.10, 0.16, pt)) * (1 - smoothstep(0.40, 0.60, pa));
        }
      }
      const dFore = sf.d - (rForeBase * ar + gatherWave + fPatch);

      // Join upper & forearm smoothly at elbow (3.0 cm blend)
      const dSleeve = smin(smin(dBridge, dUpper, 0.026), dFore, 0.030);
      // Join sleeve to torso with 4.2 cm smooth union at shoulder/armpit
      d = smin(d, dSleeve, 0.042);
    }
    return d;
  }

  const bounds = [
    -0.64 * cx, 0.55, -0.24 * cz,
     0.64 * cx, 1.28,  0.24 * cz,
  ];
  const cell = 0.0185; // ~1.45 cm cells -> ~7-8k tris, <100 KB packed
  let pos, idx, topo;
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = surfaceNets(sdf, bounds, cell, 0.0013 + attempt * 0.0019, 0.0017 + attempt * 0.0013, 0.0011 + attempt * 0.0023);
    topo = checkTopology(res.pos.length / 3, res.idx);
    pos = res.pos; idx = res.idx;
    if (topo.boundary === 0 && topo.nonManifold === 0 && topo.comps === 1) break;
  }
  const nVerts = pos.length / 3;
  const adj = buildAdjacency(nVerts, idx);
  taubinSmooth(pos, adj, 3, 0.5, -0.53);

  // Verify outward winding
  if (signedVolume(pos, idx) < 0) {
    for (let t = 0; t < idx.length; t += 3) {
      const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp;
    }
  }
  const nor = computeNormals(pos, idx);

  // Skin weights (11 bones):
  // 0: torso
  // 1,2,3: help[0][0..2], 4: arm[0], 5: fore[0]
  // 6,7,8: help[1][0..2], 9: arm[1], 10: fore[1]
  const nBones = 11;
  const rawW = new Float32Array(nVerts * nBones);

  for (let v = 0; v < nVerts; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const base = v * nBones;

    // Pick closer arm side
    const side = x < 0 ? 0 : 1;
    const A = armJoints[side];
    const bOff = side === 0 ? 1 : 6; // help0, help1, help2, arm, fore

    // Project onto arm direction starting from shoulder
    const relX = x - A.sh[0], relY = y - A.sh[1], relZ = z - A.sh[2];
    const projU = relX * A.uDir[0] + relY * A.uDir[1] + relZ * A.uDir[2];
    const perpU = Math.hypot(relX - A.uDir[0] * projU, relY - A.uDir[1] * projU, relZ - A.uDir[2] * projU);

    // Distance along torso-to-shoulder transition:
    // Inner shoulder is around |x| = 0.115 * cx; sh is at |x| = A.sd * A.sh[0]
    // Also check if vertex is well below the armpit on the torso side
    const armProx = 1 - smoothstep(0.055 * ar, 0.115 * ar, perpU);
    // Normalized progression from inner shoulder (-0.065) to upper arm (+0.085)
    const uChain = clamp((projU + 0.065) / 0.145, 0, 1);

    // Check if vertex is below the shoulder along the torso (not on the arm)
    const onArm = projU > -0.075 && armProx > 0.01;
    if (!onArm) {
      rawW[base + 0] = 1;
      continue;
    }

    // Weight along [torso, help0, help1, help2, arm]
    const chain = [0, bOff, bOff + 1, bOff + 2, bOff + 3];
    const s = uChain * 4;
    const seg = Math.min(3, Math.floor(s));
    const f = s - seg;
    const wArmChain = armProx;
    const wTorsoFallback = 1 - wArmChain;

    // Elbow blend: around projU = A.uLen (elbow)
    const foreBlend = smoothstep(A.uLen - 0.045, A.uLen + 0.045, projU);

    rawW[base + 0] += wTorsoFallback;
    if (foreBlend < 0.001) {
      rawW[base + chain[seg]] += wArmChain * (1 - f);
      rawW[base + chain[seg + 1]] += wArmChain * f;
    } else {
      rawW[base + chain[seg]] += wArmChain * (1 - f) * (1 - foreBlend);
      rawW[base + chain[seg + 1]] += wArmChain * f * (1 - foreBlend);
      rawW[base + bOff + 4] += wArmChain * foreBlend;
    }
  }

  const { si, sw } = smoothWeights(rawW, adj, nBones, 6, 0.5);
  topo = checkTopology(nVerts, idx);
  return { pos, nor, si, sw, idx, nVerts, nTris: idx.length / 3, topo };
}


// Bind-pose leg splay (radians around Z: leg 0 = -BIND_LEG_Z, leg 1 = +BIND_LEG_Z)
export const BIND_LEG_Z = 0.22; // ~12.6 degrees outward so inner baggy thighs don't fuse

// --- TROUSERS SDF + SKINNING ---
function buildTrousers(ageName) {
  const AB = AGES[ageName];
  const legJoints = [-1, 1].map((sd) => {
    const dx = legPt(sd * 0.095, 0.84, 0)[0] * (AB.hip - 1);
    const map = (x, y, z) => {
      const p = legPt(x, y, z);
      return [p[0] + dx, p[1], p[2]];
    };
    const hip = map(sd * 0.095, 0.84, 0.0);
    const knee0 = map(sd * 0.092, 0.45, -0.012);
    const ank0 = map(sd * 0.094, 0.11, 0.004);
    // Boot cuff top is at y_prop = 0.375 -> y_root = 0.3495; end trousers cleanly inside boot at y_prop = 0.32 -> y_root = 0.298
    const bootEnd0 = map(sd * 0.094, 0.315, 0.000);
    const ang = sd * BIND_LEG_Z;
    const knee = rotZ(knee0, hip, ang);
    const ank = rotZ(ank0, hip, ang);
    const bootEnd = rotZ(bootEnd0, hip, ang);

    const tAxis = [knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]];
    const tLen = Math.hypot(...tAxis);
    const tDir = tAxis.map((v) => v / tLen);

    const sAxis = [bootEnd[0] - knee[0], bootEnd[1] - knee[1], bootEnd[2] - knee[2]];
    const sLen = Math.hypot(...sAxis);
    const sDir = sAxis.map((v) => v / sLen);

    return { sd, hip, knee, ank, bootEnd, tDir, tLen, sDir, sLen };
  });

  const cx = AB.chest, cz = AB.chestDepth, lg = AB.leg, hp = AB.hip;

  function sdf(x, y, z) {
    // 1. High waist & rounded hips/seat (tucked up to y=0.865 inside waistband/bib/shirt hem)
    // Waistband is at y=0.846 (rx=0.15*cx, rz=0.09*cz). Keep waist slightly inside it so it never pokes through.
    // Tuck trousers top snugly inside the belt/waistband (y=0.841..0.846) with no hoop gap
    const dWaist = sdEllipsoid(x, y, z, 0, 0.836, 0.003 * cz, 0.144 * cx, 0.066, 0.092 * cz);
    // Natural rounded hips & seat (slightly fuller in back +z, smooth bottom, NO bowl or V-piece)
    const dHips = sdEllipsoid(x, y, z, 0, 0.768, 0.010 * cz, 0.148 * hp, 0.072, 0.096 * cz);
    let dPelvis = smin(dWaist, dHips, 0.040);
    // Clean top tucked inside waistband/belt (y <= 0.864) and front behind bib (-0.102 * cz)
    dPelvis = smax(dPelvis, y - 0.864, 0.012);
    dPelvis = smax(dPelvis, (-0.102 * cz) - z, 0.010);

    // 2. Both baggy thick jean legs (fuller thigh & knee, bunched folds above boot, tight into boot cuff)
    let d = dPelvis;
    for (let i = 0; i < 2; i++) {
      const L = legJoints[i];
      // Upper leg (thigh): hip -> knee
      const st = segParam(x, y, z, L.hip, L.knee);
      const tAngle = Math.atan2(st.dz, st.dx * L.tDir[1] - st.dy * L.tDir[0]);
      // Baggy thick denim: fuller at mid-thigh (~0.075*lg) and knee (~0.068*lg)
      const rThigh = (0.076 - 0.008 * st.t + 0.004 * Math.sin(st.t * Math.PI)) * lg;
      // Soft diagonal denim drape folds
      const tFold = 0.0020 * Math.sin(tAngle * 3 + st.t * 10) * smoothstep(0.15, 0.9, st.t);
      // Raised cloth patch on right thigh (i === 1)
      let tPatch = 0;
      if (i === 1) {
        const pt = Math.abs(st.t - 0.48);
        // Front-outer face of right thigh
        const pa = Math.abs(Math.atan2(Math.sin(tAngle + 1.15), Math.cos(tAngle + 1.15)));
        if (pt < 0.14 && pa < 0.52) {
          tPatch = 0.0048 * (1 - smoothstep(0.08, 0.14, pt)) * (1 - smoothstep(0.34, 0.52, pa));
        }
      }
      const dThigh = st.d - (rThigh + tFold + tPatch);

      // Lower leg (knee -> bootEnd inside boot cuff):
      // Boot cuff top is at y_root = 0.3495 -> along knee(0.4194)->bootEnd(0.2936), t_cuff = (0.4194-0.3495)/(0.4194-0.2936) = 0.556
      const ss = segParam(x, y, z, L.knee, L.bootEnd);
      const sAngle = Math.atan2(ss.dz, ss.dx * L.sDir[1] - ss.dy * L.sDir[0]);
      // Natural loose taper from knee (0.064) to gathered cuff above boot (0.056) -> tight inside boot (0.031)
      // No round bulb: 3 soft horizontal/slightly-angled gathered folds stepping cleanly into the boot rim
      const tighten = smoothstep(0.52, 0.76, ss.t);
      const rLoose = 0.064 - 0.008 * smoothstep(0.0, 0.52, ss.t);
      const rShinBase = rLoose * (1 - tighten) + 0.031 * tighten;
      const foldEnv = smoothstep(0.16, 0.30, ss.t) * (1 - smoothstep(0.48, 0.62, ss.t));
      const bunchWave =
        0.0038 * Math.sin(ss.t * 50 + Math.sin(sAngle * 2) * 0.85) * foldEnv +
        0.0018 * Math.sin(sAngle * 3 + ss.t * 12) * (1 - tighten);
      // Raised cloth patch on left knee (i === 0)
      let sPatch = 0;
      if (i === 0) {
        const pt = Math.abs(ss.t - 0.14);
        const pa = Math.abs(Math.atan2(Math.sin(sAngle + 1.45), Math.cos(sAngle + 1.45)));
        if (pt < 0.16 && pa < 0.55) {
          sPatch = 0.0048 * (1 - smoothstep(0.09, 0.16, pt)) * (1 - smoothstep(0.36, 0.55, pa));
        }
      }
      const dShin = ss.d - (rShinBase * lg + bunchWave + sPatch);

      // Smoothly join thigh & lower leg at knee (3.0 cm blend)
      const dLeg = smin(dThigh, dShin, 0.030);
      // Smoothly join leg to hips/pelvis at crotch & hip (3.8 cm blend)
      d = smin(d, dLeg, 0.038);
    }
    return d;
  }

  const bounds = [
    -0.36 * hp, 0.24, -0.18 * cz,
     0.36 * hp, 0.90,  0.18 * cz,
  ];
  const cell = 0.0175;
  let pos, idx, topo;
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = surfaceNets(sdf, bounds, cell, 0.0013 + attempt * 0.0019, 0.0017 + attempt * 0.0013, 0.0011 + attempt * 0.0023);
    topo = checkTopology(res.pos.length / 3, res.idx);
    pos = res.pos; idx = res.idx;
    if (topo.boundary === 0 && topo.nonManifold === 0 && topo.comps === 1) break;
  }
  const nVerts = pos.length / 3;
  const adj = buildAdjacency(nVerts, idx);
  taubinSmooth(pos, adj, 3, 0.5, -0.53);

  if (signedVolume(pos, idx) < 0) {
    for (let t = 0; t < idx.length; t += 3) {
      const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp;
    }
  }
  const nor = computeNormals(pos, idx);

  // Skin weights (5 bones): 0: torso, 1: leg[0], 2: leg[1], 3: shin[0], 4: shin[1]
  const nBones = 5;
  const rawW = new Float32Array(nVerts * nBones);

  for (let v = 0; v < nVerts; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const base = v * nBones;

    // Waistband region (y >= 0.815) stays solidly on torso so no waist gap ever opens
    const wTorso = smoothstep(0.725, 0.820, y);
    const wLegTotal = 1 - wTorso;

    // Left vs right leg weight (smooth blend across center line near crotch)
    const wRight = smoothstep(-0.025, 0.025, x);
    const wLeft = 1 - wRight;

    rawW[base + 0] = wTorso;
    const sides = [[0, wLeft], [1, wRight]];
    for (const [side, swSide] of sides) {
      if (swSide < 1e-4) continue;
      const L = legJoints[side];
      const relX = x - L.hip[0], relY = y - L.hip[1], relZ = z - L.hip[2];
      const projT = relX * L.tDir[0] + relY * L.tDir[1] + relZ * L.tDir[2];
      const shinBlend = smoothstep(L.tLen - 0.045, L.tLen + 0.045, projT);
      rawW[base + 1 + side] += wLegTotal * swSide * (1 - shinBlend);
      rawW[base + 3 + side] += wLegTotal * swSide * shinBlend;
    }
  }

  const { si, sw } = smoothWeights(rawW, adj, nBones, 6, 0.5);
  topo = checkTopology(nVerts, idx);
  return { pos, nor, si, sw, idx, nVerts, nTris: idx.length / 3, topo };
}

// --- PACKING ---
// Format per mesh:
// Header: uint32 nVerts, uint32 nIdx, float32 minX, minY, minZ, scale (pos quantized to uint16)
// pos: Uint16Array(nVerts * 3)
// nor: Int8Array(nVerts * 3)
// si:  Uint8Array(nVerts * 2)  (2 nibbles per byte -> 4 bone indices 0..15)
// sw:  Uint8Array(nVerts * 4)
// idx: Uint16Array(nIdx)
function packMesh(m) {
  const { pos, nor, si, sw, idx, nVerts } = m;
  const nIdx = idx.length;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < nVerts; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const scale = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 1e-4) / 65535;
  const headerBytes = 24;
  const posBytes = nVerts * 6;
  const norBytes = nVerts * 3;
  const siBytes = nVerts * 2;
  const swBytes = nVerts * 4;
  const idxBytes = nIdx * 2;
  const pad = (4 - ((posBytes + norBytes + siBytes + swBytes) % 4)) % 4;
  const total = headerBytes + posBytes + norBytes + siBytes + swBytes + pad + idxBytes;
  const buf = new ArrayBuffer(total);
  const dv = new DataView(buf);
  dv.setUint32(0, nVerts, true);
  dv.setUint32(4, nIdx, true);
  dv.setFloat32(8, minX, true);
  dv.setFloat32(12, minY, true);
  dv.setFloat32(16, minZ, true);
  dv.setFloat32(20, scale, true);

  let off = headerBytes;
  const pArr = new Uint16Array(buf, off, nVerts * 3);
  for (let i = 0; i < nVerts; i++) {
    pArr[i * 3] = Math.round((pos[i * 3] - minX) / scale);
    pArr[i * 3 + 1] = Math.round((pos[i * 3 + 1] - minY) / scale);
    pArr[i * 3 + 2] = Math.round((pos[i * 3 + 2] - minZ) / scale);
  }
  off += posBytes;

  const nArr = new Int8Array(buf, off, nVerts * 3);
  for (let i = 0; i < nVerts * 3; i++) nArr[i] = clamp(Math.round(nor[i] * 127), -127, 127);
  off += norBytes;

  const siArr = new Uint8Array(buf, off, nVerts * 2);
  for (let i = 0; i < nVerts; i++) {
    siArr[i * 2] = (si[i * 4] & 0x0f) | ((si[i * 4 + 1] & 0x0f) << 4);
    siArr[i * 2 + 1] = (si[i * 4 + 2] & 0x0f) | ((si[i * 4 + 3] & 0x0f) << 4);
  }
  off += siBytes;

  const swArr = new Uint8Array(buf, off, nVerts * 4);
  swArr.set(sw);
  off += swBytes + pad;

  const iArr = new Uint16Array(buf, off, nIdx);
  for (let i = 0; i < nIdx; i++) iArr[i] = idx[i];

  return Buffer.from(buf).toString("base64");
}

const youngShirt = buildShirt("young");
const teenShirt = buildShirt("teen");
const youngTrousers = buildTrousers("young");
const teenTrousers = buildTrousers("teen");

for (const [label, m] of [
  ["youngShirt", youngShirt],
  ["teenShirt", teenShirt],
  ["youngTrousers", youngTrousers],
  ["teenTrousers", teenTrousers],
]) {
  console.log(label, "verts:", m.nVerts, "tris:", m.nTris, "topo:", m.topo);
  if (m.topo.boundary !== 0 || m.topo.nonManifold !== 0 || m.topo.comps !== 1) {
    throw new Error(`${label} topology check failed: ${JSON.stringify(m.topo)}`);
  }
}

const youngShirtB64 = packMesh(youngShirt);
const teenShirtB64 = packMesh(teenShirt);
const youngTrousersB64 = packMesh(youngTrousers);
const teenTrousersB64 = packMesh(teenTrousers);

const outTs = `// Auto-generated by scripts/bake-hero-garments.mjs — do not edit by hand.
export const BIND_ARM_Z = ${BIND_ARM_Z};
export const BIND_LEG_Z = ${BIND_LEG_Z};

export const HERO_SHIRT_B64 = {
  young: "${youngShirtB64}",
  teen: "${teenShirtB64}",
} as const;

export const HERO_TROUSERS_B64 = {
  young: "${youngTrousersB64}",
  teen: "${teenTrousersB64}",
} as const;
`;

const outPath = path.resolve(process.cwd(), "src/game/world3d/people/heroGarmentsData.ts");
fs.writeFileSync(outPath, outTs, "utf8");
console.log("Wrote", outPath, "bytes:", Buffer.byteLength(outTs, "utf8"));
