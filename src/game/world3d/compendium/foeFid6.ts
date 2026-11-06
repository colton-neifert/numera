/**
 * Run 177 FIDELITY pass, part 6: the bats — Flitwing (Keese card), Frostwing (Blue Keese), Cinderwing (Red Keese).
 * A furry sculpted head-body with tall pointed ears, glaring glowing eyes, a gaping fanged mouth; wings are a thin
 * scalloped membrane stretched over sculpted finger bones. Same part names / pivots as the batch model.
 */
import * as THREE from "three";
import { blob, horn, merge, paint, petal, surf } from "./foeGeo";
import { sculpt, ell, cone, type Prim } from "./foeSculpt";
import { both } from "./foeFid1";
import type { ModelDef } from "./foeModels";

type G = THREE.BufferGeometry;
type V3 = [number, number, number];
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);

type BatPal = { fur: string; furD: string; belly: string; mem0: string; mem1: string; bone: string; eye: string; ear: string; mouth: string };
const PAL: Record<"flitwing" | "frostwing" | "cinderwing", BatPal> = {
  flitwing: { fur: "#24205a", furD: "#120f30", belly: "#3a3480", mem0: "#2a1c60", mem1: "#7a4cc8", bone: "#140f2c", eye: "#ffd020", ear: "#8a3c8a", mouth: "#d0182a" },
  frostwing: { fur: "#1a38a8", furD: "#0c1a5a", belly: "#3a68d0", mem0: "#1a2c90", mem1: "#4a8af0", bone: "#0c1648", eye: "#ffb020", ear: "#4a6ad0", mouth: "#d0182a" }, // FROST_FID: warmer glow eyes, deeper blue
  cinderwing: { fur: "#c8401a", furD: "#6a1a0a", belly: "#f08a3a", mem0: "#b83010", mem1: "#ff8a2a", bone: "#5a1808", eye: "#ffe030", ear: "#ffa060", mouth: "#9a0c10" },
};

function flip(g: G): G {
  const ix = g.index;
  if (ix) { const a = ix.array as Uint16Array | Uint32Array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } return g; }
  for (const name of Object.keys(g.attributes)) {
    const at = g.getAttribute(name) as THREE.BufferAttribute; const n = at.itemSize; const arr = at.array as Float32Array;
    for (let i = 0; i + 2 < at.count; i += 3) for (let k = 0; k < n; k++) { const t = arr[(i + 1) * n + k]; arr[(i + 1) * n + k] = arr[(i + 2) * n + k]; arr[(i + 2) * n + k] = t; }
  }
  return g;
}

/** Right wing (+X): membrane in the XZ plane (+Z = forward), scalloped trailing edge, finger bones on top. */
function batWing(p: BatPal): G {
  const W: [number, number] = [0.38, 0.26];
  const tips: [number, number][] = [[1.0, 0.4], [0.92, -0.1], [0.64, -0.34], [0.32, -0.34]];
  const s = new THREE.Shape();
  s.moveTo(0, 0.06);
  s.quadraticCurveTo(0.18, 0.22, W[0], W[1]);
  s.quadraticCurveTo(0.7, 0.42, tips[0][0], tips[0][1]);
  let prev = tips[0];
  for (let i = 1; i < tips.length; i++) {
    const t = tips[i];
    // scallop: control point pulled in toward the wrist
    const mx = (prev[0] + t[0]) / 2, mz = (prev[1] + t[1]) / 2;
    s.quadraticCurveTo(mx + (W[0] - mx) * 0.32, mz + (W[1] - mz) * 0.32, t[0], t[1]);
    prev = t;
  }
  s.quadraticCurveTo(0.14, -0.2, 0.02, -0.2);
  s.lineTo(0, 0.06);
  const th = 0.012;
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 12 });
  g.deleteAttribute("uv");
  g.translate(0, 0, -th / 2);
  // membrane colour: dark at the body, glowing-thin toward the tips, darker veins near the bones
  const pos = g.getAttribute("position");
  const col = new Float32Array(pos.count * 3);
  const c0 = new THREE.Color(p.mem0), c1 = new THREE.Color(p.mem1), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getY(i);
    const d = Math.min(1, Math.hypot(x, z * 0.8) / 0.95);
    // distance to the nearest bone segment (wrist -> tip) for vein shading
    let vb = 9;
    for (const t of tips) {
      const ax = t[0] - W[0], az = t[1] - W[1];
      const u = Math.max(0, Math.min(1, ((x - W[0]) * ax + (z - W[1]) * az) / (ax * ax + az * az)));
      vb = Math.min(vb, Math.hypot(x - W[0] - ax * u, z - W[1] - az * u));
    }
    const vein = Math.max(0, 1 - vb / 0.06) * 0.35;
    c.copy(c0).lerp(c1, Math.pow(d, 1.3) * 0.85).multiplyScalar(1 - vein);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  surf(g, "leather");
  // bones: upper arm + forearm along the leading edge, fingers from the wrist, a hooked thumb claw
  const y = 0.012;
  const bp: Prim[] = [
    cone([0, 0.04, y], [W[0], W[1], y + 0.01], 0.045, 0.03, p.bone, { pbr: "leather" }),
    ell([W[0], W[1], y + 0.01], [0.035, 0.035, 0.03], p.bone, { k: 0.02 }),
    ...tips.map((t, i): Prim => cone([W[0], W[1], y + 0.01], [t[0], t[1], y], 0.026 - i * 0.003, 0.009, p.bone, { k: 0.015, pbr: "leather" })),
  ];
  const bones = sculpt(bp, 0.011);
  const thumb = surf(paint(horn(0.018, 0.1, 0.5, 5), "#f0e6d0", 0.03, 3), "tooth");
  R(thumb, 0.3, 0, -0.4);
  T(thumb, W[0] + 0.01, W[1] + 0.04, y + 0.02);
  const out = merge([g, bones, thumb]);
  out.rotateY(0.4); // swept back
  return out;
}

function batFid(kind: "flitwing" | "frostwing" | "cinderwing"): ModelDef {
  const p = PAL[kind];
  // body = the whole head: a furry ball, lighter chest, heavy angry brow, snout, gaping mouth
  const prims: Prim[] = [
    ell([0, 0, 0], [0.28, 0.27, 0.25], p.fur, { lump: 0.007, freq: 31, groove: 0.4, pbr: "fur" }),
    ell([0, -0.2, -0.02], [0.2, 0.14, 0.18], p.fur, { k: 0.08, lump: 0.007, freq: 31, groove: 0.4, pbr: "fur" }),
    ell([0, -0.12, 0.16], [0.18, 0.16, 0.1], p.belly, { paint: true, k: 0.06 }),
    // FLIT_FID2: no angry brow ridges (Keese card is soft curious face)
    ell([0, 0.02, 0.24], [0.07, 0.05, 0.05], p.fur, { k: 0.04 }),
    ...both([ell([0.025, 0.03, 0.285], [0.012, 0.012, 0.012], "#05030a", { sub: true, k: 0.005 })]),
    // mouth: a wide open snarl
    ell([0, -0.1, 0.24], [0.11, 0.055, 0.08], p.mouth, { sub: true, k: 0.02 }),
    ell([0, -0.1, 0.2], [0.12, 0.065, 0.11], p.mouth, { paint: true, k: 0.02 }),
    ell([0, -0.13, 0.2], [0.06, 0.02, 0.05], "#ff6a70", { paint: true, k: 0.02 }),
    // ears: tall, pointed, flared out, pink inside
    ...both([
      cone([0.13, 0.16, 0], [0.24, 0.5, -0.03], 0.1, 0.012, p.fur, { k: 0.05, pbr: "leather" }),
      ell([0.19, 0.32, 0.06], [0.05, 0.13, 0.04], p.ear, { paint: true, k: 0.02, rot: [0, 0, -0.35] }),
      ell([0.19, 0.32, 0.075], [0.035, 0.1, 0.03], p.ear, { sub: true, k: 0.02, rot: [0, 0, -0.35] }),
    ]),
    // tiny hind legs with grasping toes
    ...both([cone([0.08, -0.3, -0.04], [0.1, -0.42, 0.0], 0.035, 0.022, p.furD, { k: 0.03 })]),
  ];
  // FROST_FID: no white frost tuft (card is solid deep blue)
  const body = sculpt(prims, 0.012);
  // FROST_FID2: Ice Keese pupil-less glow. FLIT_FID3: round yellow orbs + clear pupils (no lids). Cinder keeps lids.
  const eyes = [-1, 1].flatMap((s) => {
    if (kind === "flitwing") {
      const orb = surf(paint(sculpt([ell([0, 0, 0], [0.085, 0.085, 0.055], p.eye, { k: 0.03, pbr: "glow" })], 0.01), p.eye, 0.02, 6 + s), "glow");
      const pupil = surf(paint(sculpt([ell([0, 0, 0.04], [0.032, 0.038, 0.02], "#100604", { k: 0.012 })], 0.008), "#100604", 0.01, 8 + s), "wet");
      return [T(orb, s * 0.11, 0.08, 0.22), T(pupil, s * 0.11, 0.08, 0.22)];
    }
    const er = kind === "frostwing" ? 0.078 : 0.068;
    const w = surf(paint(blob(er, er * 0.88, 0.038, 6 + s, 0, 12, 8), p.eye, 0.03, 6), "glow");
    const parts: G[] = [w];
    if (kind !== "frostwing") {
      const pu = surf(paint(blob(0.014, 0.045, 0.012, 7, 0, 8, 6), "#100604", 0.02, 7), "wet");
      T(pu, 0, 0, 0.03);
      parts.push(pu);
    }
    if (kind === "cinderwing") {
      const lid = paint(blob(0.08, 0.026, 0.045, 8 + s, 0, 10, 6), p.furD, 0.03, 8);
      R(lid, 0, 0, s * 0.45);
      T(lid, s * -0.01, 0.04, 0.016);
      parts.push(lid);
    }
    return parts.map((g) => T(R(g, 0, s * 0.38, 0), s * 0.105, 0.075, 0.215));
  });
  const fangs = [-1, 1].flatMap((s) => {
    const up = surf(paint(horn(0.022, 0.1, 0, 5), "#fff8ea", 0.02, 8), "tooth");
    R(up, Math.PI, 0, 0);
    const lo = surf(paint(horn(0.014, 0.05, 0, 5), "#fff8ea", 0.02, 9), "tooth");
    return [T(up, s * 0.06, -0.055, 0.28), T(lo, s * 0.045, -0.15, 0.27)];
  });
  const toes = [-1, 1].flatMap((s) => [-0.3, 0, 0.3].map((a) => T(R(surf(paint(horn(0.01, 0.06, 0.6, 4), "#e8dcc0", 0.02, 3), "tooth"), Math.PI * 0.85, a, 0), s * 0.1, -0.42, 0.02)));
  const extra: G[] = [];
  // FROST_FID: no ice-horn crown — Ice Keese card is clean deep-blue bat
  // CINDER_FID2: Fire Keese card — two small pointed ears only (no flame crown spikes)
  if (kind === "cinderwing") {
    /* ears already in body prims; skip ember crown */
  }
  const bodyG = merge([body, ...eyes, ...fangs, ...toes, ...extra]);
  const wingR = batWing(p);
  R(wingR, 0, 0, 0.1);
  const wingL = wingR.clone();
  wingL.scale(-1, 1, 1);
  flip(wingL);
  const nL = wingL.getAttribute("normal");
  if (nL) for (let i = 0; i < nL.count; i++) nL.setX(i, -nL.getX(i));
  return {
    height: 0.9,
    parts: [
      { name: "body", geo: bodyG, at: [0, 0, 0] },
      { name: "wingR", geo: wingR, at: [0.2, 0.05, 0], parent: "body" },
      { name: "wingL", geo: wingL, at: [-0.2, 0.05, 0], parent: "body" },
    ],
  };
}
export { batFid };
