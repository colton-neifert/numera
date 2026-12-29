import { live } from "./live";
import {
  FAR_POND, TREE_HD, TREE_HOUSE_H, TREE_HW, WILD_POND,
  bigLakeSurfAt, farPondQ, farPondY, fieldHeight, heightAt, inBigLake, inIslandSea,
  inMainPondBasin, pondSurfaceY, wildPondQ, wildPondY,
} from "./field";
import { sampleH } from "./lush/grid";
import { rainWaterSurfaceAt } from "./lush/waterRuns";
import { ISLAND_ON, SEA_Y, marshPuddles } from "./island/islandShape";
import { WAYSTONES } from "./island/waystoneRules";
import { edgeSD } from "./worldEdgeRules";
import { HOUSES, houseLive, roofLift } from "./house";
import { houseTallOf } from "./houseLook";
import { roofDims } from "./roofGeo";
import { RAIN_GROUND, RAIN_NONE, RAIN_ROOF, RAIN_WATER, type RainSurface, type RainSurfaces } from "./rainImpact";

export function rainOutdoors() {
  return !live.house && !live.dungeon && !live.under && (!live.realm || live.realm === "surface");
}

type Roof = {
  h: (typeof HOUSES)[number];
  x: number; z: number; hw: number; hd: number;
  cos: number; sin: number; base: number;
  tall: number; half: number; yE: number; yR: number;
  kind: string;
};
let roofs: Roof[] | null = null;
let puddles: { x: number; y: number; z: number; rx: number; rz: number; yaw: number; cos: number; sin: number }[] | null = null;

function initRoofs() {
  if (roofs) return roofs;
  roofs = [];
  for (const h of HOUSES) {
    if (h.world !== "meadow" || h.kind === "shrine" || h.kind === "eatery" || h.id === "jail") continue;
    const w = h.w ?? 10.8, d = h.d ?? 9.6;
    // Keep existing standable roof dimensions for special buildings; ordinary roofs extend to their eaves.
    const yaw = h.yaw ?? 0;
    const dims = roofDims(d);
    const tall = houseTallOf(h.id);
    const special = h.kind === "mill" || h.kind === "tree" || h.kind === "keep";
    roofs.push({
      h, x: h.x, z: h.z,
      hw: h.kind === "mill" ? 2.8 : h.kind === "tree" ? TREE_HW + 0.2 : h.kind === "keep" ? w * 0.4 : w * 0.5 + 0.45,
      hd: h.kind === "mill" ? 2.8 : h.kind === "tree" ? TREE_HD + 0.2 : h.kind === "keep" ? d * 0.4 : dims.half,
      cos: special ? 1 : Math.cos(yaw), sin: special ? Math.sin(yaw) : Math.sin(yaw),
      base: fieldHeight(h.x, h.z), tall, half: dims.half,
      yE: special ? (h.kind === "tree" ? TREE_HOUSE_H : roofLift(h)) : dims.yE,
      yR: special ? (h.kind === "tree" ? TREE_HOUSE_H : roofLift(h)) : dims.yR,
      kind: h.kind,
    });
  }
  return roofs;
}

function initPuddles() {
  if (puddles) return puddles;
  puddles = [];
  for (const p of marshPuddles()) {
    if (WAYSTONES.some((w) => Math.hypot(p.x - w.x, p.z - w.z) < Math.max(p.rx, p.rz) + 4)) continue;
    const y = Math.max(
      sampleH(p.x, p.z),
      sampleH(p.x + p.rx * 0.6, p.z),
      sampleH(p.x - p.rx * 0.6, p.z),
      sampleH(p.x, p.z + p.rz * 0.6),
      sampleH(p.x, p.z - p.rz * 0.6),
    ) + 0.07;
    puddles.push({ ...p, y, cos: Math.cos(p.yaw), sin: Math.sin(p.yaw) });
  }
  return puddles;
}

const nearby: Roof[] = [];
let nearX = Infinity, nearZ = Infinity;

function water(out: RainSurface, y: number) {
  if (Number.isFinite(y) && y > out.y) {
    out.y = y;
    out.kind = RAIN_WATER;
  }
}

export const worldRainSurfaces: RainSurfaces = {
  sample(x, z, out) {
    const list = initRoofs();
    if (Math.abs(x - nearX) > 24 || Math.abs(z - nearZ) > 24) {
      nearX = x; nearZ = z;
      nearby.length = 0;
      for (let i = 0; i < list.length; i++) {
        const r = list[i]!;
        const reach = Math.max(r.hw, r.hd) * 1.5 + 90;
        if (Math.abs(r.x - x) <= reach && Math.abs(r.z - z) <= reach) nearby.push(r);
      }
    }
    const terrain = sampleH(x, z);
    out.y = terrain;
    out.kind = RAIN_GROUND;

    // Bridges and raised walkways sit above the rendered terrain.
    const walk = heightAt(x, z);
    let deck = false;
    if (walk > terrain + 0.12) {
      const natural = fieldHeight(x, z);
      if (walk > natural + 0.04) {
        out.y = walk;
        deck = true;
      }
    }

    if (!deck) {
      if (inMainPondBasin(x, z)) water(out, pondSurfaceY());
      if (inBigLake(x, z)) {
        const lake = bigLakeSurfAt(x, z);
        if (lake != null) water(out, lake);
      }
      if (ISLAND_ON && out.y < SEA_Y && inIslandSea(x, z)) water(out, SEA_Y);
      if (Math.abs(x - WILD_POND.x) < 21 && Math.abs(z - WILD_POND.z) < 21 && wildPondQ(x, z) < 1) water(out, wildPondY());
      if (Math.abs(x - FAR_POND.x) < 14 && Math.abs(z - FAR_POND.z) < 14 && farPondQ(x, z) < 1) water(out, farPondY());
      const river = rainWaterSurfaceAt(x, z);
      if (river !== -Infinity) water(out, river);
      if (ISLAND_ON && x < -300 && x > -1450 && z < -300 && z > -1450) {
        const ps = initPuddles();
        for (let i = 0; i < ps.length; i++) {
          const p = ps[i]!;
          const dx = x - p.x, dz = z - p.z;
          if (Math.abs(dx) > p.rx * 1.3 + p.rz * 0.3 && Math.abs(dz) > p.rz * 1.3 + p.rx * 0.3) continue;
          const lx = dx * p.cos - dz * p.sin;
          const lz = dx * p.sin + dz * p.cos;
          const boundary = Math.max(p.rx, p.rz) * 0.2;
          if (Math.abs(lx) > p.rx + boundary || Math.abs(lz) > p.rz + boundary) continue;
          const a = Math.atan2(lz / p.rz, lx / p.rx);
          const edge = 1 + 0.12 * Math.sin(a * 3 + p.x) + 0.07 * Math.sin(a * 5 + p.z);
          const u = lx / p.rx, v = lz / p.rz;
          if (u * u + v * v <= edge * edge) water(out, p.y);
        }
      }
    }

    for (let i = 0; i < nearby.length; i++) {
      const r = nearby[i]!;
      const dx = x - r.x, dz = z - r.z;
      const reach = r.hw + r.hd;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      const lx = dx * r.cos - dz * r.sin;
      const lz = dx * r.sin + dz * r.cos;
      if (Math.abs(lx) > r.hw || Math.abs(lz) > r.hd || !houseLive(r.h)) continue;
      let roof: number;
      if (r.kind === "mill" || r.kind === "tree" || r.kind === "keep") roof = r.base + r.yE;
      else {
        // Match the pitched roof used by roofStandY, extended across the outer eaves.
        const u = Math.min(1, Math.abs(lz) / Math.max(0.25, r.half * 0.85));
        roof = r.base + (r.yR + (r.yE - r.yR) * u) * r.tall + 0.15;
      }
      if (roof > out.y) {
        out.y = roof;
        out.kind = RAIN_ROOF;
      }
    }
    if (ISLAND_ON && out.kind === RAIN_GROUND && edgeSD(x, z) > 0) out.kind = RAIN_NONE;
    return out;
  },
};

