/**
 * Run 329 ROUND_CITY art: Ringhold's pale cement-stone ring wall with walkway crenellations and round towers, two
 * grand gatehouses whose big plank doors swing open as you come up, cobbled streets and plaza (no grass, no dirt),
 * a tiered fountain, glowing lanterns, and about a hundred half-timbered townhouses.
 *
 * iPad: every house, the wall and the towers are baked into a handful of merged meshes (one per material: plaster,
 * roof, stone, timber, window glow), so the whole city is ~25 draw calls. Windows and lanterns share one glow
 * material that brightens at night.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { live } from "./live";
import { lamb } from "./mats";
import { worldTex } from "./tex";
import { cobbleMaterial } from "./lush/cobble";
import { onSurface } from "./realms";
import { N64Person, type HumanLook } from "./actors";
import {
  CITY,
  CITY_NAME,
  CITY_Y,
  CITY_R,
  WALL_T,
  WALL_H,
  WALL_IN,
  WALL_OUT,
  PLAZA_R,
  FOUNTAIN_R,
  GATE_HW,
  GATE_DEPTH,
  GATE_TOWER_R,
  GATES,
  WALL_TOWERS,
  WALL_TOWER_R,
  RING_ROADS,
  RADIALS,
  GROUND_H,
  FLOOR_H,
  APRON_R,
  angDiff,
  cityHouses,
  cityLamps,
  cityRoutes,
  type CityHouse,
} from "./cityShape";

type Bucket = "plaster" | "roof" | "stone" | "wood" | "glow";
const TILE: Record<Bucket, number> = { plaster: 2.4, roof: 2.0, stone: 3.4, wood: 1.6, glow: 1 };

/** Collects transformed, vertex-coloured pieces per material and merges them once. */
class Builder {
  parts: Record<Bucket, THREE.BufferGeometry[]> = { plaster: [], roof: [], stone: [], wood: [], glow: [] };
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private c = new THREE.Color();
  add(b: Bucket, geo: THREE.BufferGeometry, color: string, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], parent?: THREE.Matrix4) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    this.e.set(rot[0], rot[1], rot[2], "YXZ");
    this.q.setFromEuler(this.e);
    this.m.compose(new THREE.Vector3(...pos), this.q, new THREE.Vector3(1, 1, 1));
    if (parent) this.m.premultiply(parent);
    g.applyMatrix4(this.m);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    this.c.set(color); // ColorManagement already takes the hex into linear working space
    for (let i = 0; i < n; i++) {
      col[i * 3] = this.c.r;
      col[i * 3 + 1] = this.c.g;
      col[i * 3 + 2] = this.c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    // world-scale box-mapped UVs so textures keep their size on long walls and small trims alike
    const P = g.attributes.position!;
    const N = g.attributes.normal!;
    const uv = new Float32Array(n * 2);
    const t = TILE[b];
    for (let i = 0; i < n; i++) {
      const nx = Math.abs(N.getX(i));
      const ny = Math.abs(N.getY(i));
      const nz = Math.abs(N.getZ(i));
      const x = P.getX(i);
      const y = P.getY(i);
      const z = P.getZ(i);
      if (ny >= nx && ny >= nz) {
        uv[i * 2] = x / t;
        uv[i * 2 + 1] = z / t;
      } else if (nx >= nz) {
        uv[i * 2] = z / t;
        uv[i * 2 + 1] = y / t;
      } else {
        uv[i * 2] = x / t;
        uv[i * 2 + 1] = y / t;
      }
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv" && k !== "color") g.deleteAttribute(k);
    this.parts[b].push(g);
    if (g !== geo && geo.index) {
      // toNonIndexed made a copy; nothing to dispose on the shared source
    }
    g = null as unknown as THREE.BufferGeometry;
  }
  build() {
    const out: Partial<Record<Bucket, THREE.BufferGeometry>> = {};
    for (const b of Object.keys(this.parts) as Bucket[]) {
      const list = this.parts[b];
      if (!list.length) continue;
      const g = mergeGeometries(list, false);
      for (const p of list) p.dispose();
      if (g) {
        g.computeBoundingSphere();
        out[b] = g;
      }
    }
    return out;
  }
}

// shared unit shapes (scaled copies are made per piece)
const boxCache = new Map<string, THREE.BufferGeometry>();
function box(w: number, h: number, d: number) {
  const k = `${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}`;
  let g = boxCache.get(k);
  if (!g) {
    g = new THREE.BoxGeometry(w, h, d);
    boxCache.set(k, g);
  }
  return g;
}
function cyl(rt: number, rb: number, h: number, seg = 16, open = false) {
  return new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
}

const PLASTERS = ["#efe4cc", "#e8d6b0", "#e4c9a8", "#dcd2bf", "#f0dcc0", "#d9c3a0", "#cfd6d4", "#e6cfc4", "#e9dcb4"];
const ROOFS = ["#9a4a32", "#7a4a36", "#8a5a3a", "#a8583a", "#6a5446", "#5d6470", "#7a3a2e", "#8e6a48"];
const TIMBER = ["#5a3c24", "#4a3220", "#3e2a18", "#6a4428"];
const SHUTTERS = ["#4f6a46", "#3a5a88", "#8a3a30", "#5a4a70", "#3f6a68", "#a0782c"];
const DOORS = ["#5a3a22", "#6a4a2a", "#3a4a5a", "#6a2e26", "#3e5a3a"];
const STONE_GROUND = ["#a89e8c", "#9c937f", "#b0a692"];
const WALL_STONE = ["#d8d1c2", "#d2cbbb", "#ddd6c8", "#cfc7b6"];

function houseInto(B: Builder, h: CityHouse, low: boolean) {
  const r = (k: number) => {
    const v = Math.sin(h.seed * 0.001 + k * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };
  const pick = <T,>(arr: readonly T[], k: number) => arr[Math.floor(r(k) * arr.length) % arr.length]!;
  const M = new THREE.Matrix4().compose(
    new THREE.Vector3(h.x, CITY_Y, h.z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, h.yaw, 0)),
    new THREE.Vector3(1, 1, 1),
  );
  const { w, d, floors } = h;
  const plaster = pick(PLASTERS, 1);
  const roof = pick(ROOFS, 2);
  const timber = pick(TIMBER, 3);
  const shut = pick(SHUTTERS, 4);
  const stoneFloor = r(5) < 0.45;
  const stoneCol = pick(STONE_GROUND, 6);
  const G = GROUND_H;
  const F = FLOOR_H;
  const top = G + (floors - 1) * F;
  const jd = floors > 1 ? 0.4 : 0; // upper floors jut out front and back
  const fz = d / 2;
  // plinth and ground storey
  B.add("stone", box(w + 0.14, 0.45, d + 0.14), stoneCol, [0, 0.22, 0], undefined, M);
  B.add(stoneFloor ? "stone" : "plaster", box(w, G, d), stoneFloor ? stoneCol : plaster, [0, G / 2, 0], undefined, M);
  // upper storeys (jettied) with a timber band at each floor line
  for (let f = 1; f < floors; f++) {
    const y0 = G + (f - 1) * F;
    B.add("plaster", box(w, F, d + jd), plaster, [0, y0 + F / 2, 0], undefined, M);
    B.add("wood", box(w + 0.06, 0.24, d + jd + 0.08), timber, [0, y0 + 0.02, 0], undefined, M);
    // corner posts, studs and braces on the street face
    const zf = (d + jd) / 2 + 0.03;
    for (const sx of [-1, 1]) {
      B.add("wood", box(0.2, F, 0.08), timber, [sx * (w / 2 - 0.1), y0 + F / 2, zf], undefined, M);
      B.add("wood", box(0.2, F, 0.08), timber, [sx * (w / 2 - 0.1), y0 + F / 2, -zf], undefined, M);
    }
    if (!low) {
      const studs = w > 6.4 ? [-w * 0.18, w * 0.18] : [0];
      for (const sx of studs) B.add("wood", box(0.15, F, 0.07), timber, [sx, y0 + F / 2, zf], undefined, M);
      // diagonal braces from each corner post up to the window line
      const bl = Math.hypot(0.9, F * 0.62);
      const ba = Math.atan2(0.9, F * 0.62);
      for (const sx of [-1, 1]) {
        B.add("wood", box(0.13, bl, 0.06), timber, [sx * (w / 2 - 0.62), y0 + F * 0.36, zf + 0.005], [0, 0, sx * ba], M);
      }
      // a mid rail under the windows
      B.add("wood", box(w, 0.12, 0.06), timber, [0, y0 + 0.82, zf], undefined, M);
    }
    // windows: 2 or 3 per floor on the street face
    const nWin = w > 6.6 ? 3 : 2;
    for (let k = 0; k < nWin; k++) {
      const x = nWin === 3 ? (k - 1) * (w * 0.31) : (k ? 1 : -1) * w * 0.24;
      const y = y0 + 1.45;
      B.add("glow", box(0.72, 0.92, 0.04), "#ffffff", [x, y, zf + 0.02], undefined, M);
      B.add("wood", box(0.9, 0.1, 0.1), timber, [x, y + 0.52, zf + 0.04], undefined, M);
      B.add("stone", box(0.96, 0.09, 0.2), "#a49a86", [x, y - 0.5, zf + 0.07], undefined, M);
      B.add("wood", box(0.05, 0.86, 0.05), timber, [x, y, zf + 0.05], undefined, M);
      if (!low && (k + f) % 2 === 0) {
        for (const sd of [-1, 1]) B.add("wood", box(0.32, 0.92, 0.05), shut, [x + sd * 0.56, y, zf + 0.05], undefined, M);
      }
      // back windows too (they face the other street on the outer rings)
      if (k < 2) B.add("glow", box(0.68, 0.86, 0.04), "#ffffff", [x, y, -zf - 0.02], undefined, M);
    }
  }
  // ground floor: door, step, lintel, shop/house windows
  B.add("wood", box(1.2, 2.15, 0.12), pick(DOORS, 7), [0, 1.08 + 0.45, fz + 0.04], undefined, M);
  B.add("wood", box(1.5, 0.16, 0.16), timber, [0, 2.3 + 0.45, fz + 0.07], undefined, M);
  B.add("stone", box(1.7, 0.2, 0.7), "#9a907c", [0, 0.1, fz + 0.38], undefined, M);
  B.add("wood", box(0.07, 0.07, 0.1), "#c9a227", [0.42, 1.5, fz + 0.12], undefined, M);
  for (const sx of [-1, 1]) {
    const x = sx * Math.min(w * 0.3, w / 2 - 0.9);
    B.add("glow", box(0.86, 1.0, 0.04), "#ffffff", [x, 1.75, fz + 0.02], undefined, M);
    B.add("wood", box(1.04, 0.12, 0.12), timber, [x, 2.32, fz + 0.05], undefined, M);
    B.add("stone", box(1.08, 0.1, 0.24), "#a49a86", [x, 1.2, fz + 0.09], undefined, M);
    if (!low) B.add("wood", box(0.92, 0.2, 0.26), "#6a4a2c", [x, 1.05, fz + 0.2], undefined, M);
  }
  // roof: plaster gable triangle + two shingled slabs with eaves (ridge along the street)
  const span = d + jd;
  const rh = 2.1 + span * 0.16;
  const tri = new THREE.Shape();
  tri.moveTo(-span / 2, 0);
  tri.lineTo(span / 2, 0);
  tri.lineTo(0, rh);
  tri.closePath();
  const gable = new THREE.ExtrudeGeometry(tri, { depth: w - 0.04, bevelEnabled: false });
  gable.translate(0, 0, -(w - 0.04) / 2);
  B.add("plaster", gable, plaster, [0, top, 0], [0, Math.PI / 2, 0], M);
  gable.dispose();
  const half = span / 2 + 0.5;
  const slope = Math.hypot(half, rh + 0.35);
  const ang = Math.atan2(rh + 0.35, half);
  for (const sz of [-1, 1]) {
    B.add("roof", box(w + 0.5, 0.2, slope), roof, [0, top + (rh + 0.35) / 2 - 0.2, sz * (half / 2)], [sz * ang, 0, 0], M);
  }
  B.add("roof", box(w + 0.55, 0.22, 0.32), roof, [0, top + rh + 0.12, 0], undefined, M);
  // a front cross-gable on some houses
  if (r(8) < 0.35 && w > 5.4) {
    const g2 = new THREE.Shape();
    g2.moveTo(-1.3, 0);
    g2.lineTo(1.3, 0);
    g2.lineTo(0, 1.5);
    g2.closePath();
    const cg = new THREE.ExtrudeGeometry(g2, { depth: 1.6, bevelEnabled: false });
    B.add("plaster", cg, plaster, [0, top, span / 2 - 1.5], undefined, M);
    cg.dispose();
    const sl = Math.hypot(1.55, 1.7);
    const a2 = Math.atan2(1.7, 1.55);
    for (const sx of [-1, 1]) B.add("roof", box(0.16, sl, 1.9), roof, [sx * 0.68, top + 0.8, span / 2 - 0.62], [0, 0, sx * (Math.PI / 2 - a2)], M);
    B.add("glow", box(0.5, 0.6, 0.04), "#ffffff", [0, top + 0.5, span / 2 + 0.12], undefined, M);
  }
  // chimney
  const cx = (r(9) < 0.5 ? -1 : 1) * w * 0.28;
  B.add("stone", box(0.62, 2.6, 0.62), stoneCol, [cx, top + rh * 0.55 + 0.9, -span * 0.12], undefined, M);
  B.add("stone", box(0.78, 0.14, 0.78), "#8a8070", [cx, top + rh * 0.55 + 2.25, -span * 0.12], undefined, M);
}

function wallInto(B: Builder) {
  const N = 112;
  const step = (Math.PI * 2) / N;
  const chord = 2 * CITY_R * Math.sin(step / 2) + 0.08;
  const gateHalf = GATE_HW + GATE_TOWER_R * 2;
  for (let i = 0; i < N; i++) {
    const a = (i + 0.5) * step;
    if (GATES.some((g) => Math.abs(angDiff(a, g.a)) * CITY_R < gateHalf + chord * 0.5 - 0.6)) continue;
    const M = new THREE.Matrix4().compose(
      new THREE.Vector3(CITY.x + Math.sin(a) * CITY_R, CITY_Y, CITY.z + Math.cos(a) * CITY_R),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)),
      new THREE.Vector3(1, 1, 1),
    );
    const col = WALL_STONE[i % WALL_STONE.length]!;
    // battered foot, main face, string course, walkway parapets and merlons (outside = local +z)
    B.add("stone", box(chord, 1.6, WALL_T + 1.1), "#c6bfae", [0, 0.8, 0], undefined, M);
    B.add("stone", box(chord, WALL_H, WALL_T), col, [0, WALL_H / 2, 0], undefined, M);
    B.add("stone", box(chord, 0.32, WALL_T + 0.3), "#c2bba9", [0, WALL_H - 0.7, 0], undefined, M);
    B.add("stone", box(chord, 1.15, 0.55), col, [0, WALL_H + 0.57, WALL_T / 2 - 0.27], undefined, M);
    B.add("stone", box(chord, 0.65, 0.4), col, [0, WALL_H + 0.32, -WALL_T / 2 + 0.2], undefined, M);
    if (i % 2 === 0) B.add("stone", box(chord * 0.5, 0.95, 0.6), col, [0, WALL_H + 1.6, WALL_T / 2 - 0.27], undefined, M);
    // slit windows on the outer face every few segments
    if (i % 4 === 1) B.add("wood", box(0.28, 1.4, 0.06), "#1f1a14", [0, WALL_H * 0.62, WALL_T / 2 + 0.02], undefined, M);
  }
  for (const a of WALL_TOWERS) towerInto(B, CITY.x + Math.sin(a) * CITY_R, CITY.z + Math.cos(a) * CITY_R, WALL_TOWER_R, WALL_H + 4.5);
}

function towerInto(B: Builder, x: number, z: number, r: number, h: number) {
  const M = new THREE.Matrix4().makeTranslation(x, CITY_Y, z);
  B.add("stone", cyl(r + 0.5, r + 0.9, 1.6, 20), "#c6bfae", [0, 0.8, 0], undefined, M);
  B.add("stone", cyl(r, r + 0.15, h, 20), "#d6cfc0", [0, h / 2, 0], undefined, M);
  B.add("stone", cyl(r + 0.45, r, 1.0, 20), "#cdc6b5", [0, h + 0.2, 0], undefined, M);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    B.add("stone", box(0.95, 1.0, 0.5), "#d6cfc0", [Math.sin(a) * (r + 0.2), h + 1.15, Math.cos(a) * (r + 0.2)], [0, a, 0], M);
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.4;
    B.add("wood", box(0.3, 1.3, 0.06), "#1f1a14", [Math.sin(a) * (r + 0.13), h * 0.6, Math.cos(a) * (r + 0.13)], [0, a, 0], M);
  }
  const cone = new THREE.ConeGeometry(r + 0.9, r * 1.35, 20);
  B.add("roof", cone, "#5d6470", [0, h + 0.7 + (r * 1.35) / 2, 0], undefined, M);
  cone.dispose();
}

function archShape(hw: number, spring: number, top: number) {
  const s = new THREE.Shape();
  s.moveTo(-hw - 0.01, spring);
  s.absarc(0, spring, hw, Math.PI, 0, true);
  s.lineTo(hw + 0.01, top);
  s.lineTo(-hw - 0.01, top);
  s.closePath();
  return s;
}
const SPRING = 5.2;
const GATE_TOP = 14.5;

function gateInto(B: Builder, a: number) {
  const M = new THREE.Matrix4().compose(
    new THREE.Vector3(CITY.x + Math.sin(a) * CITY_R, CITY_Y, CITY.z + Math.cos(a) * CITY_R),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)),
    new THREE.Vector3(1, 1, 1),
  );
  const pierW = GATE_TOWER_R * 2;
  const D = GATE_DEPTH;
  for (const sx of [-1, 1]) {
    B.add("stone", box(pierW, GATE_TOP, D), "#d4cdbd", [sx * (GATE_HW + pierW / 2), GATE_TOP / 2, 0], undefined, M);
    // big round towers flanking the gate, standing proud of the outer face
    const tM = new THREE.Matrix4().multiplyMatrices(M, new THREE.Matrix4().makeTranslation(sx * (GATE_HW + GATE_TOWER_R), 0, D / 2 - GATE_TOWER_R + 1.2));
    const tx = new THREE.Vector3().setFromMatrixPosition(tM);
    towerInto(B, tx.x, tx.z, GATE_TOWER_R, GATE_TOP + 3);
  }
  // arch over the passage and the solid lintel above it
  const arch = new THREE.ExtrudeGeometry(archShape(GATE_HW, SPRING, GATE_TOP), { depth: D, bevelEnabled: false, curveSegments: 14 });
  arch.translate(0, 0, -D / 2);
  B.add("stone", arch, "#d0c9b8", [0, 0, 0], undefined, M);
  arch.dispose();
  // a lighter voussoir ring on both faces
  const ring = new THREE.TorusGeometry(GATE_HW + 0.3, 0.38, 6, 18, Math.PI);
  for (const sz of [-1, 1]) B.add("stone", ring, "#e6e0d2", [0, SPRING, sz * (D / 2 + 0.05)], undefined, M);
  ring.dispose();
  // walkway parapet and merlons across the gate top (outer side)
  B.add("stone", box(GATE_HW * 2 + pierW * 2, 1.0, 0.6), "#d4cdbd", [0, GATE_TOP + 0.5, D / 2 - 0.3], undefined, M);
  for (let k = -5; k <= 5; k++) B.add("stone", box(1.0, 1.0, 0.62), "#d4cdbd", [k * 1.7, GATE_TOP + 1.5, D / 2 - 0.3], undefined, M);
  B.add("stone", box(GATE_HW * 2 + pierW * 2, 0.7, 0.45), "#d4cdbd", [0, GATE_TOP + 0.35, -D / 2 + 0.22], undefined, M);
  // a carved round crest over the arch (a plain sun-wheel, not a symbol of anything)
  const disc = new THREE.CylinderGeometry(1.25, 1.25, 0.25, 24);
  B.add("stone", disc, "#c9a227", [0, SPRING + GATE_HW + 2.2, D / 2 + 0.14], [Math.PI / 2, 0, 0], M);
  disc.dispose();
}

let PLANK: THREE.Texture | null = null;
function doorLeafGeo(hw: number) {
  // left leaf, hinge at x = 0, leaf spans x 0..hw, top follows the arch
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw, SPRING + hw - 0.02);
  s.absarc(hw, SPRING, hw, Math.PI / 2, Math.PI, false);
  s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -0.14);
  return g;
}

function GateDoors({ a }: { a: number }) {
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const open = useRef(0);
  const leaf = useMemo(() => doorLeafGeo(GATE_HW - 0.02), []);
  const strap = useMemo(() => new THREE.BoxGeometry(GATE_HW - 0.3, 0.16, 0.06), []);
  if (!PLANK) PLANK = worldTex("/game/world/wood.jpg", 0.6, 1.4);
  const gx = CITY.x + Math.sin(a) * (CITY_R + GATE_DEPTH / 2 + 2);
  const gz = CITY.z + Math.cos(a) * (CITY_R + GATE_DEPTH / 2 + 2);
  useFrame((_, dt) => {
    const near = Math.hypot(live.x - gx, live.z - gz) < 30 || Math.hypot(live.x - CITY.x, live.z - CITY.z) < CITY_R + 4;
    const target = near ? 1 : 0;
    open.current += Math.sign(target - open.current) * Math.min(Math.abs(target - open.current), dt * 0.7);
    const e = open.current * open.current * (3 - 2 * open.current);
    if (left.current) left.current.rotation.y = e * 1.62;
    if (right.current) right.current.rotation.y = -e * 1.62;
  });
  const u = CITY_R + GATE_DEPTH / 2 - 0.7;
  const parts = (sd: 1 | -1) => (
    <group scale={[sd, 1, 1]}>
      <mesh geometry={leaf} castShadow>
        {lamb("#7a5232", { kind: "wood", map: PLANK })}
      </mesh>
      {[1.0, 2.6, 4.2].map((y) => (
        <mesh key={y} geometry={strap} position={[(GATE_HW - 0.3) / 2 + 0.1, y, 0.17]}>
          {lamb("#2e2a26", { kind: "metal" })}
        </mesh>
      ))}
      <mesh position={[GATE_HW - 0.45, 2.3, 0.22]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.2, 0.04, 6, 14]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
    </group>
  );
  // hinge posts at the passage sides; the leaves swing inward (toward the city = local -z)
  return (
    <group position={[CITY.x + Math.sin(a) * u, CITY_Y, CITY.z + Math.cos(a) * u]} rotation={[0, a, 0]}>
      <group ref={left} position={[-GATE_HW, 0, 0]}>
        {parts(1)}
      </group>
      <group ref={right} position={[GATE_HW, 0, 0]}>
        {parts(-1)}
      </group>
    </group>
  );
}

function Fountain() {
  const basin = useMemo(() => {
    const R = FOUNTAIN_R;
    const pts = [
      [R - 0.45, 0],
      [R + 0.1, 0],
      [R + 0.18, 0.6],
      [R + 0.1, 0.8],
      [R - 0.35, 0.8],
      [R - 0.4, 0.25],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(pts, 32);
  }, []);
  const column = useMemo(() => {
    const pts = [
      [0.8, 0],
      [0.7, 0.25],
      [0.42, 0.45],
      [0.36, 1.6],
      [0.5, 1.75],
      [0.42, 1.9],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(pts, 20);
  }, []);
  const bowl = useMemo(() => {
    const pts = [
      [0.25, 0],
      [0.6, 0.08],
      [1.5, 0.42],
      [1.65, 0.58],
      [1.55, 0.62],
      [0.5, 0.4],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(pts, 24);
  }, []);
  const spray = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = spray.current;
    if (!g) return;
    const t = clock.elapsedTime;
    g.children.forEach((m, i) => {
      const u = (t * 0.55 + i / g.children.length) % 1;
      m.scale.set(1 + u * 1.5, 1, 1 + u * 1.5);
      ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - u);
    });
  });
  return (
    <group position={[CITY.x, CITY_Y, CITY.z]}>
      <mesh geometry={basin} castShadow receiveShadow>
        {lamb("#b4aa98", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0.6, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[FOUNTAIN_R - 0.38, 40]} />
        {lamb("#5f93ad", { kind: "water" })}
      </mesh>
      <mesh geometry={column} position={[0, 0.25, 0]} castShadow>
        {lamb("#a89f8c", { kind: "stone" })}
      </mesh>
      <mesh geometry={bowl} position={[0, 2.1, 0]} castShadow>
        {lamb("#b4aa98", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 2.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.42, 28]} />
        {lamb("#6fa6c0", { kind: "water" })}
      </mesh>
      <mesh position={[0, 2.95, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.22, 0.7, 10]} />
        {lamb("#a89f8c", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 3.5, 0]}>
        <cylinderGeometry args={[0.05, 0.12, 0.7, 8, 1, true]} />
        <meshBasicMaterial color="#cfe8f4" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1.65, 0]}>
        <cylinderGeometry args={[1.55, 1.8, 1.0, 28, 1, true]} />
        <meshBasicMaterial color="#cfe8f4" transparent opacity={0.25} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <group ref={spray} position={[0, 0.63, 0]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.8, 1.92, 36]} />
            <meshBasicMaterial color="#e8f6ff" transparent opacity={0.3} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Ground() {
  const plaza = cobbleMaterial("#cbc1ad", CITY, [FOUNTAIN_R + 1.4, 8, 12.5, PLAZA_R - 0.4]);
  const floor = cobbleMaterial("#b9af9b");
  const road = cobbleMaterial("#a99f8c");
  const radials = useMemo(() => {
    return RADIALS.map((s) => {
      const len = WALL_IN - PLAZA_R + 0.5;
      const mid = PLAZA_R + len / 2 - 0.2;
      return { s, len, mid };
    });
  }, []);
  for (const m of [plaza, floor, road]) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -2;
  }
  return (
    <group position={[CITY.x, CITY_Y, CITY.z]}>
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={floor}>
        <circleGeometry args={[WALL_OUT + 1.2, 96]} />
      </mesh>
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={plaza}>
        <circleGeometry args={[PLAZA_R + 0.3, 64]} />
      </mesh>
      {RING_ROADS.map((rr, i) => (
        <mesh key={i} position={[0, 0.055, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={road}>
          <ringGeometry args={[rr.r0, rr.r1, 128, 1]} />
        </mesh>
      ))}
      {radials.map(({ s, len, mid }, i) => (
        <mesh key={`r${i}`} position={[Math.sin(s.a) * mid, 0.058, Math.cos(s.a) * mid]} rotation={[-Math.PI / 2, 0, s.a]} receiveShadow material={road}>
          <planeGeometry args={[s.hw * 2, len]} />
        </mesh>
      ))}
      {/* paved approaches out of each gate */}
      {GATES.map((g) => {
        // from inside the gatehouse out past its towers: the passage and its front step are cobbled too
        const r0 = CITY_R - GATE_DEPTH / 2 - 0.5;
        const r1 = APRON_R;
        const r = (r0 + r1) / 2;
        return (
          <mesh key={g.id} position={[Math.sin(g.a) * r, 0.062, Math.cos(g.a) * r]} rotation={[-Math.PI / 2, 0, g.a]} receiveShadow material={road}>
            <planeGeometry args={[GATE_HW * 2 + 2.4, r1 - r0]} />
          </mesh>
        );
      })}
    </group>
  );
}

function Lamps({ glow }: { glow: THREE.Material }) {
  const pts = cityLamps();
  const post = useRef<THREE.InstancedMesh>(null);
  const cage = useRef<THREE.InstancedMesh>(null);
  const bulb = useRef<THREE.InstancedMesh>(null);
  const geos = useMemo(
    () => ({
      post: new THREE.CylinderGeometry(0.06, 0.09, 3.3, 8),
      cage: new THREE.CylinderGeometry(0.11, 0.13, 0.12, 6),
      cap: new THREE.ConeGeometry(0.26, 0.24, 6),
      bulb: new THREE.CylinderGeometry(0.19, 0.14, 0.46, 8),
    }),
    [],
  );
  const capRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    pts.forEach((p, i) => {
      m.makeTranslation(p.x, CITY_Y + 1.65, p.z);
      post.current?.setMatrixAt(i, m);
      m.makeTranslation(p.x, CITY_Y + 3.3, p.z);
      cage.current?.setMatrixAt(i, m);
      m.makeTranslation(p.x, CITY_Y + 3.6, p.z);
      bulb.current?.setMatrixAt(i, m);
      m.makeTranslation(p.x, CITY_Y + 3.92, p.z);
      capRef.current?.setMatrixAt(i, m);
    });
    for (const r of [post, cage, bulb, capRef]) if (r.current) {
      r.current.instanceMatrix.needsUpdate = true;
      r.current.computeBoundingSphere();
    }
  }, [pts]);
  return (
    <group>
      <instancedMesh ref={post} args={[geos.post, undefined, pts.length]} castShadow>
        {lamb("#2c2a28", { kind: "metal" })}
      </instancedMesh>
      <instancedMesh ref={cage} args={[geos.cage, undefined, pts.length]}>
        {lamb("#2c2a28", { kind: "metal" })}
      </instancedMesh>
      <instancedMesh ref={capRef} args={[geos.cap, undefined, pts.length]}>
        {lamb("#2c2a28", { kind: "metal" })}
      </instancedMesh>
      <instancedMesh ref={bulb} args={[geos.bulb, glow, pts.length]} />
      {live.quality === "high" ? <PlazaLights /> : null}
    </group>
  );
}

/** High tier only: four warm lamps light the plaza cobbles at night (point lights are costly on iPad). */
function PlazaLights() {
  const refs = useRef<(THREE.PointLight | null)[]>([]);
  useFrame(() => {
    const on = live.night && Math.hypot(live.x - CITY.x, live.z - CITY.z) < 90;
    for (const l of refs.current) if (l) l.intensity = on ? 9 : 0;
  });
  return (
    <group>
      {[0.5, 2.5, 4.5, 6.5].map((k, i) => {
        const a = k * (Math.PI / 4);
        return (
          <pointLight
            key={i}
            ref={(l) => {
              refs.current[i] = l;
            }}
            position={[CITY.x + Math.sin(a) * (PLAZA_R - 1.6), CITY_Y + 3.4, CITY.z + Math.cos(a) * (PLAZA_R - 1.6)]}
            color="#ffb860"
            intensity={0}
            distance={14}
            decay={1.6}
          />
        );
      })}
    </group>
  );
}

const FOLK: HumanLook[] = [
  { tunic: "#3a5a88", sash: "#c9a227", hair: "#4a3220", skin: "#e8c4a0", pants: "#4a3a30", boots: "#3a2818", eyes: "#3a6aa8" },
  { tunic: "#8a3a30", sash: "#e8d6b0", hair: "#c89a50", skin: "#f0d0b0", pants: "#3a3a40", boots: "#2a2018", eyes: "#4a8a4a", longHair: true },
  { tunic: "#4f6a46", sash: "#5a3a28", hair: "#2a2018", skin: "#c49a74", pants: "#5a4a38", boots: "#3a2818", eyes: "#6a4a2a" },
  { tunic: "#a0782c", sash: "#3a5a88", hair: "#8a4a2a", skin: "#f2d4b8", pants: "#3e3a34", boots: "#2a2018", eyes: "#7a6a3a", longHair: true },
  { tunic: "#5a4a70", sash: "#d8c49a", hair: "#d8d0c0", skin: "#e8c4a0", pants: "#4a4038", boots: "#3a2818", eyes: "#4a6a8a", elder: true },
  { tunic: "#3f6a68", sash: "#8a3a30", hair: "#3a2a1a", skin: "#a87858", pants: "#2e3440", boots: "#2a2018", eyes: "#5a3a20" },
  { tunic: "#c8b090", sash: "#4f6a46", hair: "#6a4428", skin: "#f0d0b0", pants: "#5a4a38", boots: "#3a2818", eyes: "#3a7a6a", longHair: true },
  { tunic: "#6a2e26", sash: "#c9a227", hair: "#1e1810", skin: "#8a5a3c", pants: "#3a3a40", boots: "#2a2018", eyes: "#4a3020" },
];

function Folk({ on }: { on: boolean }) {
  const routes = useMemo(() => cityRoutes(), []);
  if (!on) return null;
  return (
    <group>
      {routes.map((r, i) => (
        <N64Person key={i} id={`ring-folk-${i}`} look={FOLK[i % FOLK.length]!} x={r[0]!.x} z={r[0]!.z} seed={i * 7 + 3} floorY={CITY_Y} stroll={r} />
      ))}
    </group>
  );
}

export function RoundCity() {
  const root = useRef<THREE.Group>(null);
  const lowQ = live.quality === "low";
  const wasIn = useRef(false);
  const geos = useMemo(() => {
    const B = new Builder();
    for (const h of cityHouses()) houseInto(B, h, lowQ);
    wallInto(B);
    for (const g of GATES) gateInto(B, g.a);
    return B.build();
  }, [lowQ]);
  const maps = useMemo(
    () => ({
      plaster: worldTex("/game/world/plaster.jpg"),
      roof: worldTex("/game/world/roof.jpg"),
      stone: worldTex("/game/world/plaster.jpg"),
    }),
    [],
  );
  for (const t of [maps.plaster, maps.roof, maps.stone]) if (t) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const glow = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#f0d090", emissive: "#f0b040", emissiveIntensity: 0.12, vertexColors: true, roughness: 0.6 });
    return m;
  }, []);
  useFrame(() => {
    const g = root.current;
    if (!g) return;
    const d = Math.hypot(live.x - CITY.x, live.z - CITY.z);
    g.visible = onSurface() && !live.house && d < 520;
    // area sign: crossing in through a gate names the city
    const inNow = g.visible && d < WALL_IN;
    if (inNow && !wasIn.current) {
      live.banner = CITY_NAME;
      live.bannerMs = 2600;
    }
    wasIn.current = inNow;
    const lit = live.night;
    glow.color.set(lit ? "#ffd890" : "#c8b088");
    glow.emissiveIntensity = lit ? 1.4 : 0.08;
  });
  return (
    <group ref={root}>
      <Ground />
      {geos.plaster ? (
        <mesh geometry={geos.plaster} castShadow receiveShadow>
          {lamb("#ffffff", { kind: "plaster", map: maps.plaster, vertexColors: true })}
        </mesh>
      ) : null}
      {geos.roof ? (
        <mesh geometry={geos.roof} castShadow receiveShadow>
          {lamb("#ffffff", { kind: "shingle", map: maps.roof, vertexColors: true })}
        </mesh>
      ) : null}
      {geos.stone ? (
        <mesh geometry={geos.stone} castShadow receiveShadow>
          {lamb("#ffffff", { kind: "stone", map: maps.stone, vertexColors: true })}
        </mesh>
      ) : null}
      {geos.wood ? (
        <mesh geometry={geos.wood} castShadow receiveShadow>
          {lamb("#ffffff", { kind: "wood", vertexColors: true })}
        </mesh>
      ) : null}
      {geos.glow ? <mesh geometry={geos.glow} material={glow} /> : null}
      {GATES.map((g) => (
        <GateDoors key={g.id} a={g.a} />
      ))}
      <Fountain />
      <Lamps glow={glow} />
      <NearFolk />
      <CamProxies />
    </group>
  );
}

/**
 * The follow camera only pulls in front of meshes smaller than ~24 m (bigger ones are treated as terrain), and the
 * merged city spans 130 m. So each house, wall run and tower near the hero gets an invisible-to-the-eye stand-in box
 * (no colour writes) the camera rays can hit; only the ones within ~34 m are switched on.
 */
function CamProxies() {
  const list = useMemo(() => {
    const out: { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number }[] = [];
    for (const h of cityHouses()) out.push({ x: h.x, y: CITY_Y + h.h / 2, z: h.z, yaw: h.yaw, sx: h.w - 0.3, sy: h.h, sz: h.d - 0.3 });
    const N = 112;
    const step = (Math.PI * 2) / N;
    const chord = 2 * CITY_R * Math.sin(step / 2);
    for (let i = 0; i < N; i++) {
      const a = (i + 0.5) * step;
      if (GATES.some((g) => Math.abs(angDiff(a, g.a)) * CITY_R < GATE_HW + GATE_TOWER_R * 2)) continue;
      out.push({ x: CITY.x + Math.sin(a) * CITY_R, y: CITY_Y + WALL_H / 2, z: CITY.z + Math.cos(a) * CITY_R, yaw: a, sx: chord, sy: WALL_H, sz: WALL_T - 0.3 });
    }
    for (const g of GATES) {
      for (const sd of [-1, 1]) {
        const v = sd * (GATE_HW + GATE_TOWER_R);
        out.push({
          x: CITY.x + CITY_R * Math.sin(g.a) + v * Math.cos(g.a),
          y: CITY_Y + GATE_TOP / 2,
          z: CITY.z + CITY_R * Math.cos(g.a) - v * Math.sin(g.a),
          yaw: g.a,
          sx: GATE_TOWER_R * 2 - 0.3,
          sy: GATE_TOP,
          sz: GATE_DEPTH - 0.3,
        });
      }
    }
    return out;
  }, []);
  const unit = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true }), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current -= dt;
    if (t.current > 0) return;
    t.current = 0.35;
    for (let i = 0; i < list.length; i++) {
      const m = refs.current[i];
      if (!m) continue;
      const p = list[i]!;
      m.visible = Math.hypot(live.x - p.x, live.z - p.z) < 34;
    }
  });
  return (
    <group>
      {list.map((p, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m;
          }}
          geometry={unit}
          material={mat}
          position={[p.x, p.y, p.z]}
          rotation={[0, p.yaw, 0]}
          scale={[p.sx, p.sy, p.sz]}
          visible={false}
          renderOrder={-1}
        />
      ))}
    </group>
  );
}

/** Townsfolk only mount when you are near the city (keeps far-off frames free of their thinking). */
function NearFolk() {
  const [on, setOn] = useState(false);
  const cur = useRef(false);
  useFrame(() => {
    const want = Math.hypot(live.x - CITY.x, live.z - CITY.z) < 150;
    if (want !== cur.current) {
      cur.current = want;
      setOn(want);
    }
  });
  return <Folk on={on} />;
}
