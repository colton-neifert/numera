/**
 * Run 470 RUSTBACKS: original low-poly models for the soldier weapons and shields (style reference: Payton's
 * "Enemy Weapons" sheet; shapes are our own). Each weapon is ONE merged, vertex-coloured geometry with the grip at the
 * origin and the shaft running up +Y; `len` is where the striking end is (the swipe trail runs from 45% to 100%).
 * Shields face +Z, centred on the origin. Built once per id and shared by every copy.
 */
import * as THREE from "three";
import { blob, horn, lathe, merge, paint, petal, surf } from "../compendium/foeGeo";
import type { FoeWeaponId } from "./foeWeapons";
export type WeaponModelId = FoeWeaponId | "fallen_stick" | "giant_glowing_sword";

type G = THREE.BufferGeometry;
const T = (g: G, x: number, y: number, z: number) => (g.translate(x, y, z), g);
const R = (g: G, x: number, y: number, z: number) => (g.rotateX(x), g.rotateY(y), g.rotateZ(z), g);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d, 1, 1, 1);
const cyl = (r0: number, r1: number, h: number, s = 8) => new THREE.CylinderGeometry(r0, r1, h, s, 1);
const GLOWK = [1, 0, 2.4] as const;
const ICE = "#bfe6f4", ICE_G = "#8fe0ff", ICEK = [0.2, 0.1, 0.5] as const;
const BARK = "#5a4028", LEAF_G = "#5ea83c", THORN = "#d8c89a";
const WOOD = "#6e4a2a", WOOD_D = "#4a3018", IRON = "#6c6e72", IRON_D = "#3e4044", RUST = "#8a4a26", LEATHER = "#3a2414", BONE = "#e6dcc2", BRASS = "#b08a3a";

function handle(len: number, r = 0.032, col = WOOD): G[] {
  const h = surf(paint(T(cyl(r, r * 1.1, len), 0, len / 2 - 0.12, 0), col, 0.12, 3), "wood");
  const wrap = surf(paint(T(cyl(r * 1.25, r * 1.25, 0.2), 0, -0.02, 0), LEATHER, 0.08, 4), "leather");
  const pommel = surf(paint(T(blob(r * 1.5, r * 1.2, r * 1.5, 2, 0), 0, -0.14, 0), IRON_D, 0.05, 5), "metal");
  return [h, wrap, pommel];
}

function spikes(n: number, r: number, y: number, len: number, col = IRON): G[] {
  const out: G[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = surf(paint(new THREE.ConeGeometry(len * 0.32, len, 5), col, 0.06, 10 + i), "metal");
    c.translate(0, len / 2, 0);
    c.rotateZ(-Math.PI / 2);
    c.rotateY(a);
    c.translate(Math.cos(a) * r, y, -Math.sin(a) * r);
    out.push(c);
  }
  return out;
}

export type WeaponModel = { geo: G; len: number };

function build(id: WeaponModelId): WeaponModel {
  switch (id) {
    case "rusty_cleaver": {
      const blade = surf(paint(T(box(0.3, 0.46, 0.035), 0.12, 0.62, 0), RUST, 0.18, 21), "rust");
      const edge = surf(paint(T(box(0.04, 0.46, 0.02), 0.28, 0.62, 0), "#b8b4aa", 0.05, 22), "metal");
      const notch = surf(paint(T(box(0.08, 0.06, 0.04), 0.27, 0.78, 0), RUST, 0.1, 23), "rust");
      const hole = surf(paint(T(R(cyl(0.035, 0.035, 0.045, 8), Math.PI / 2, 0, 0), 0.06, 0.8, 0), "#2a1a10", 0.02, 24), "rust");
      return { geo: merge([...handle(0.48), blade, edge, notch, hole]), len: 0.85 };
    }
    case "scrap_hammer": {
      const a = surf(paint(T(box(0.38, 0.22, 0.24), 0, 0.72, 0), IRON, 0.14, 31), "metal");
      const b = surf(paint(T(box(0.16, 0.27, 0.27), -0.13, 0.72, 0), RUST, 0.2, 32), "rust");
      const strap = surf(paint(T(box(0.06, 0.26, 0.26), 0.07, 0.72, 0), LEATHER, 0.08, 33), "leather");
      const rivets: G[] = [-1, 1].flatMap((s) => [0.66, 0.78].map((y, k) => surf(paint(T(blob(0.022, 0.022, 0.022, k, 0, 5, 4), 0.14, y, s * 0.125), IRON_D, 0, 34), "metal")));
      return { geo: merge([...handle(0.7), a, b, strap, ...rivets]), len: 0.85 };
    }
    case "tusk_club": {
      const tusk = surf(paint(horn(0.1, 0.78, 0.35, 8), BONE, 0.08, 41), "bone");
      tusk.translate(0, 0.12, 0);
      const ring = surf(paint(T(cyl(0.09, 0.09, 0.07), 0, 0.2, 0), BRASS, 0.06, 42), "metal");
      const studs = spikes(5, 0.07, 0.55, 0.08, "#c8bca0");
      return { geo: merge([...handle(0.3, 0.04, LEATHER), tusk, ring, ...studs]), len: 0.9 };
    }
    case "iron_spiked_ram": {
      const head = surf(paint(T(cyl(0.15, 0.17, 0.42, 10), 0, 0.82, 0), IRON_D, 0.1, 51), "metal");
      const bands = [0.66, 0.98].map((y, k) => surf(paint(T(cyl(0.18, 0.18, 0.05, 10), 0, y, 0), RUST, 0.12, 52 + k), "rust"));
      const cap = surf(paint(T(blob(0.15, 0.06, 0.15, 3, 0), 0, 1.03, 0), IRON, 0.06, 55), "metal");
      return { geo: merge([...handle(0.72, 0.04), head, ...bands, cap, ...spikes(6, 0.15, 0.82, 0.16), ...spikes(6, 0.14, 0.92, 0.12)]), len: 1.05 };
    }
    case "gear_axe": {
      const gear = surf(paint(T(R(cyl(0.24, 0.24, 0.04, 14), Math.PI / 2, 0, 0), 0.14, 0.7, 0), BRASS, 0.1, 61), "metal");
      const teeth: G[] = [];
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i / 8) * Math.PI;
        teeth.push(surf(paint(T(R(box(0.07, 0.08, 0.045), 0, 0, a), 0.14 + Math.cos(a) * 0.27, 0.7 + Math.sin(a) * 0.27, 0), BRASS, 0.08, 62 + i), "metal"));
      }
      const hub = surf(paint(T(R(cyl(0.06, 0.06, 0.07, 8), Math.PI / 2, 0, 0), 0, 0.7, 0), IRON_D, 0.05, 72), "metal");
      return { geo: merge([...handle(0.78), gear, ...teeth, hub]), len: 0.98 };
    }
    case "bone_harpoon": {
      const tip = surf(paint(T(new THREE.ConeGeometry(0.06, 0.32, 6), 0, 1.36, 0), BONE, 0.06, 81), "bone");
      const barbs: G[] = [-1, 1].map((s) => surf(paint(T(R(new THREE.ConeGeometry(0.025, 0.16, 5), 0, 0, s * 2.5), s * 0.06, 1.18, 0), BONE, 0.05, 82), "bone"));
      const lash = surf(paint(T(cyl(0.045, 0.045, 0.1), 0, 1.16, 0), LEATHER, 0.08, 83), "leather");
      return { geo: merge([...handle(1.32, 0.03, WOOD_D), tip, ...barbs, lash]), len: 1.5 };
    }
    // ---- Run 475 FROSTMAW weapons (ice, tusk, frosted wood) ----
    case "ice_fang": {
      const fang = surf(paint(T(R(horn(0.075, 0.6, 0.35, 7), 0, 0, 0), 0.0, 0.2, 0), ICE, 0.05, 231), ICEK);
      const core = surf(paint(T(R(horn(0.03, 0.5, 0.35, 5), 0, 0, 0), 0.0, 0.24, 0.012), ICE_G, 0.03, 232), GLOWK);
      const guard = surf(paint(T(box(0.18, 0.04, 0.06), 0, 0.18, 0), IRON_D, 0.06, 233), "metal");
      return { geo: merge([...handle(0.26, 0.032, "#e8f0f4"), fang, core, guard]), len: 0.85 };
    }
    case "glacier_hammer": {
      const head = surf(paint(T(box(0.46, 0.32, 0.32), 0, 0.86, 0), ICE, 0.08, 241), ICEK);
      const band = surf(paint(T(box(0.12, 0.36, 0.36), 0, 0.86, 0), "#3a5a78", 0.06, 242), "metal");
      const faces: G[] = [-1, 1].map((sd) => surf(paint(T(box(0.03, 0.26, 0.26), sd * 0.24, 0.86, 0), ICE_G, 0.04, 243), GLOWK));
      const shards: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.05, 0.22, 5), 0, 0, k * 0.4), k * 0.12, 1.1, 0), ICE, 0.05, 244 + k), ICEK));
      return { geo: merge([...handle(0.85, 0.042, "#e8f0f4"), head, band, ...faces, ...shards]), len: 1.05 };
    }
    case "frost_spear": {
      const shaft = surf(paint(T(cyl(0.024, 0.03, 1.4, 6), 0, 0.55, 0), "#dfe8ee", 0.08, 251), "wood");
      const blade = surf(paint(T(new THREE.ConeGeometry(0.08, 0.5, 4), 0, 1.5, 0), ICE, 0.05, 252), ICEK);
      blade.scale(1, 1, 0.5);
      const sides: G[] = [-1, 1].map((sd) => surf(paint(T(R(new THREE.ConeGeometry(0.04, 0.24, 4), 0, 0, sd * 0.5), sd * 0.1, 1.28, 0), ICE, 0.05, 253), ICEK));
      const collar = surf(paint(T(cyl(0.05, 0.05, 0.1), 0, 1.22, 0), ICE_G, 0.04, 254), GLOWK);
      return { geo: merge([shaft, blade, ...sides, collar]), len: 1.74 };
    }
    case "frozen_club": {
      const body = surf(paint(T(cyl(0.13, 0.085, 0.74, 8), 0, 0.62, 0), ICE, 0.08, 261), ICEK);
      const band = surf(paint(T(cyl(0.145, 0.145, 0.06, 8), 0, 0.5, 0), ICE_G, 0.04, 262), GLOWK);
      const frost: G[] = spikes(7, 0.13, 0.8, 0.14, "#d8f2fa");
      return { geo: merge([...handle(0.3, 0.04, "#e8f0f4"), body, band, ...frost]), len: 0.98 };
    }
    case "tusk_blade": {
      const blade = surf(paint(T(R(horn(0.1, 1.0, 0.55, 8), 0, 0, 0), 0, 0.2, 0), "#f4ecd6", 0.05, 271), "bone");
      const edge = surf(paint(T(R(horn(0.03, 0.9, 0.55, 5), 0, 0, 0), 0, 0.24, 0.05), "#ffffff", 0.03, 272), "bone");
      const rings: G[] = [0.34, 0.5].map((y, k) => surf(paint(T(cyl(0.1 - k * 0.02, 0.1 - k * 0.02, 0.04, 8), 0, y, 0.0), BRASS, 0.05, 273 + k), "metal"));
      return { geo: merge([...handle(0.3, 0.04, "#2a3a4a"), blade, edge, ...rings]), len: 1.05 };
    }
    // ---- Run 475 HOLLOW KNIGHT weapons (steel, gold, ghost glow) ----
    case "knight_sword": {
      const blade = surf(paint(T(box(0.1, 0.78, 0.03), 0, 0.62, 0), "#c8d0d8", 0.05, 281), "metal");
      const tipc = surf(paint(T(R(new THREE.ConeGeometry(0.07, 0.16, 4), 0, Math.PI / 4, 0), 0, 1.09, 0), "#c8d0d8", 0.05, 282), "metal");
      tipc.scale(1, 1, 0.3);
      const fuller = surf(paint(T(box(0.025, 0.6, 0.036), 0, 0.6, 0), "#5a626a", 0.04, 283), "metal");
      const guard = surf(paint(T(box(0.34, 0.05, 0.07), 0, 0.2, 0), "#8a8f98", 0.05, 284), "metal");
      return { geo: merge([...handle(0.3, 0.03, "#2a2a30"), blade, tipc, fuller, guard]), len: 1.12 };
    }
    case "lance": {
      const shaft = surf(paint(T(cyl(0.032, 0.04, 1.7, 8), 0, 0.7, 0), "#8a6a44", 0.1, 291), "wood");
      const head = surf(paint(T(new THREE.ConeGeometry(0.075, 0.5, 8), 0, 1.78, 0), "#c8d0d8", 0.05, 292), "metal");
      const vamp = surf(paint(T(new THREE.ConeGeometry(0.15, 0.2, 10, 1, true), 0, 0.3, 0), "#8a8f98", 0.06, 293), "metal");
      const pennant = surf(paint(T(R(petal(0.1, 0.4, 0.1, 4), 0, 0, -Math.PI / 2), 0.2, 1.45, 0), "#c8d0d8", 0.08, 294), "cloth");
      return { geo: merge([shaft, head, vamp, pennant]), len: 2.0 };
    }
    case "royal_halberd": {
      const shaft = surf(paint(T(cyl(0.03, 0.036, 1.5, 8), 0, 0.6, 0), "#4a4a52", 0.08, 301), "metal");
      const axe = surf(paint(T(box(0.34, 0.4, 0.04), 0.2, 1.3, 0), "#c8d0d8", 0.05, 302), "metal");
      const edge = surf(paint(T(box(0.04, 0.46, 0.05), 0.38, 1.3, 0), "#eef2f6", 0.04, 303), "metal");
      const spike = surf(paint(T(new THREE.ConeGeometry(0.06, 0.34, 6), 0, 1.64, 0), "#c8d0d8", 0.05, 304), "metal");
      const back = surf(paint(T(R(new THREE.ConeGeometry(0.04, 0.22, 5), 0, 0, Math.PI / 2), -0.15, 1.3, 0), "#8a8f98", 0.05, 305), "metal");
      const tassel = surf(paint(T(R(petal(0.04, 0.3, 0.2, 4), Math.PI, 0, 0), 0, 1.18, 0.05), "#c8a040", 0.06, 306), "cloth");
      return { geo: merge([shaft, axe, edge, spike, back, tassel]), len: 1.84 };
    }
    case "holy_blade": {
      const blade = surf(paint(T(box(0.13, 0.82, 0.03), 0, 0.64, 0), "#fff6cc", 0.03, 311), GLOWK);
      const tipc = surf(paint(T(R(new THREE.ConeGeometry(0.09, 0.2, 4), 0, Math.PI / 4, 0), 0, 1.16, 0), "#fff6cc", 0.03, 312), GLOWK);
      tipc.scale(1, 1, 0.25);
      const guard = surf(paint(T(box(0.4, 0.06, 0.08), 0, 0.2, 0), "#c8a040", 0.05, 313), "metal");
      const wings: G[] = [-1, 1].map((sd) => surf(paint(T(R(new THREE.ConeGeometry(0.05, 0.16, 4), 0, 0, sd * 0.6), sd * 0.22, 0.27, 0), "#c8a040", 0.05, 314), "metal"));
      return { geo: merge([...handle(0.3, 0.03, "#f0e8d0"), blade, tipc, guard, ...wings]), len: 1.25 };
    }
    case "soul_mace": {
      const cage: G[] = [0, 1, 2, 3, 4, 5].map((k) => surf(paint(T(box(0.2, 0.05, 0.1), 0.0, 0.92, 0), "#3a3446", 0.05, 321), "metal").rotateY((k / 6) * Math.PI * 2));
      const orb = surf(paint(T(blob(0.12, 0.12, 0.12, 322, 0, 8, 6), 0, 0.92, 0), "#c070ff", 0.03, 322), GLOWK);
      const flanges: G[] = [0, 1, 2, 3, 4, 5].map((k) => {
        const g = surf(paint(T(R(new THREE.ConeGeometry(0.05, 0.2, 4), 0, 0, -Math.PI / 2), 0.17, 0.92, 0), "#4a4258", 0.05, 323), "metal");
        return g.rotateY((k / 6) * Math.PI * 2 + 0.5);
      });
      const cap = surf(paint(T(new THREE.ConeGeometry(0.07, 0.2, 6), 0, 1.15, 0), "#3a3446", 0.05, 324), "metal");
      return { geo: merge([...handle(0.72, 0.036, "#241f30"), ...cage, orb, ...flanges, cap]), len: 1.1 };
    }
    case "tower_shield": {
      const slab = surf(paint(T(box(0.62, 1.0, 0.07), 0, 0, 0), "#7a8290", 0.07, 331), "metal");
      const top = surf(paint(T(new THREE.CylinderGeometry(0.31, 0.31, 0.07, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2), 0, 0.5, 0), "#7a8290", 0.07, 332), "metal");
      const rimC = "#3e4450";
      const rimL: G[] = [-1, 1].map((sd) => surf(paint(T(box(0.045, 1.0, 0.1), sd * 0.31, 0, 0.0), rimC, 0.05, 333), "metal"));
      const rimB = surf(paint(T(box(0.66, 0.05, 0.1), 0, -0.5, 0), rimC, 0.05, 334), "metal");
      const crossV = surf(paint(T(box(0.1, 0.74, 0.05), 0, 0.02, 0.06), "#f0e8d0", 0.03, 335), "bone");
      const crossH = surf(paint(T(box(0.44, 0.1, 0.05), 0, 0.2, 0.06), "#f0e8d0", 0.03, 336), "bone");
      const boss = surf(paint(T(blob(0.07, 0.07, 0.04, 337, 0, 7, 5), 0, 0.2, 0.1), "#c8a040", 0.04, 337), "metal");
      const rivets: G[] = [-0.2, 0.2].flatMap((x) => [-0.4, 0.4].map((y, k) => surf(paint(T(blob(0.02, 0.02, 0.015, 338 + k, 0, 5, 4), x, y, 0.05), "#c8a040", 0.03, 338), "metal")));
      return { geo: merge([slab, top, ...rimL, rimB, crossV, crossH, boss, ...rivets]), len: 0 };
    }
    // ---- Run 474 DUNE JACKAL weapons (curved bright steel, brass, blue cloth) ----
    case "sand_scimitar":
    case "hook_blade": {
      const hook = id === "hook_blade";
      const Rr = hook ? 0.46 : 0.8, A = hook ? 2.0 : 1.15, y0 = 0.2;
      const arc = (rr: number, tube: number, col: string, k: number, kind: "metal" | "bone") => {
        const g = new THREE.TorusGeometry(Rr, tube, 4, 16, A).scale(1, 1, rr);
        g.rotateZ(Math.PI - A);
        g.translate(Rr, y0, 0);
        return surf(paint(g, col, 0.04, k), kind);
      };
      const blade = arc(0.28, 0.05, "#cfd6dc", 201, "metal");
      const edge = arc(0.18, 0.018, "#ffffff", 202, "metal");
      edge.translate(0.025, 0, 0);
      const back = arc(0.4, 0.016, "#6a727a", 203, "metal");
      back.translate(-0.045, 0, 0);
      const guard = surf(paint(T(box(0.2, 0.04, 0.05), 0.02, 0.19, 0), BRASS, 0.05, 204), "metal");
      const wrap = surf(paint(T(cyl(0.032, 0.032, 0.22), 0, 0.04, 0), "#2a6ad0", 0.06, 205), "cloth");
      const pom = surf(paint(T(blob(0.04, 0.04, 0.04, 206, 0, 6, 4), 0, -0.1, 0), BRASS, 0.05, 206), "metal");
      const tip = hook ? [surf(paint(T(R(new THREE.ConeGeometry(0.035, 0.14, 4), 0, 0, 0.5), Rr - Rr * Math.cos(A) + 0.0, y0 + Rr * Math.sin(A) + 0.02, 0), "#cfd6dc", 0.04, 207), "metal")] : [];
      return { geo: merge([wrap, guard, pom, blade, edge, back, ...tip]), len: hook ? 0.8 : 1.0 };
    }
    case "raider_spear": {
      const shaft = surf(paint(T(cyl(0.024, 0.03, 1.4, 6), 0, 0.55, 0), "#8a6a3a", 0.1, 211), "wood");
      const tip = surf(paint(T(new THREE.ConeGeometry(0.06, 0.34, 4), 0, 1.42, 0), "#cfd6dc", 0.04, 212), "metal");
      tip.scale(1, 1, 0.45);
      const collar = surf(paint(T(cyl(0.04, 0.04, 0.08), 0, 1.22, 0), BRASS, 0.05, 213), "metal");
      const tassel: G[] = [-1, 0, 1].map((k) => surf(paint(T(R(petal(0.03, 0.26, 0.2, 4), Math.PI, 0, k * 0.3), k * 0.04, 1.2, 0), "#2a6ad0", 0.08, 214 + k), "cloth"));
      return { geo: merge([shaft, tip, collar, ...tassel]), len: 1.58 };
    }
    case "bandit_dagger": {
      const blade = surf(paint(T(new THREE.ConeGeometry(0.05, 0.42, 4), 0.01, 0.4, 0), "#e6ebef", 0.04, 221), "metal");
      blade.scale(1, 1, 0.3);
      const guard = surf(paint(T(box(0.16, 0.035, 0.05), 0, 0.17, 0), BRASS, 0.05, 222), "metal");
      const wrap = surf(paint(T(cyl(0.028, 0.028, 0.2), 0, 0.06, 0), "#2a6ad0", 0.06, 223), "cloth");
      const gem = surf(paint(T(blob(0.03, 0.03, 0.03, 224, 0, 6, 4), 0, -0.07, 0), "#ffcf3a", 0.03, 224), GLOWK);
      return { geo: merge([wrap, guard, gem, blade]), len: 0.62 };
    }
    // ---- Run 473 CINDERJAW weapons (charred iron with glowing hot edges) ----
    case "ember_blade": {
      const blade = surf(paint(T(new THREE.SphereGeometry(0.1, 8, 6).scale(0.8, 4.4, 0.16), 0.04, 0.62, 0), "#2e2a2c", 0.08, 161), "metal");
      const edge = surf(paint(T(new THREE.SphereGeometry(0.04, 6, 5).scale(0.9, 12, 0.7), 0.13, 0.62, 0), "#ff8a2a", 0.04, 162), GLOWK);
      const guard = surf(paint(T(box(0.3, 0.05, 0.06), 0, 0.14, 0), IRON_D, 0.06, 163), "metal");
      const flame = surf(paint(T(R(new THREE.ConeGeometry(0.07, 0.3, 5), 0, 0, 0), 0, 0.2, 0.04), "#ffc23a", 0.04, 164), GLOWK);
      return { geo: merge([...handle(0.3), blade, edge, guard, flame]), len: 1.0 };
    }
    case "fire_spear": {
      const shaft = surf(paint(T(cyl(0.024, 0.03, 1.4, 6), 0, 0.55, 0), "#2a1e1a", 0.1, 171), "wood");
      const tip = surf(paint(T(new THREE.ConeGeometry(0.07, 0.36, 5), 0, 1.4, 0), "#ff8a2a", 0.05, 172), GLOWK);
      const collar = surf(paint(T(cyl(0.05, 0.05, 0.1), 0, 1.2, 0), IRON_D, 0.06, 173), "metal");
      const wings: G[] = [-1, 1].map((sd) => surf(paint(T(R(new THREE.ConeGeometry(0.03, 0.18, 4), 0, 0, sd * 1.9), sd * 0.1, 1.24, 0), "#d84a1a", 0.05, 174), GLOWK));
      return { geo: merge([shaft, tip, collar, ...wings]), len: 1.56 };
    }
    case "charred_axe": {
      const head = surf(paint(T(box(0.34, 0.34, 0.05), 0.2, 0.7, 0), "#2a2628", 0.1, 181), "metal");
      const bit = surf(paint(T(box(0.08, 0.46, 0.06), 0.4, 0.7, 0), "#ff8a2a", 0.04, 182), GLOWK);
      const spike = surf(paint(T(R(new THREE.ConeGeometry(0.05, 0.2, 5), 0, 0, Math.PI / 2), -0.12, 0.7, 0), IRON_D, 0.06, 183), "metal");
      const cracks: G[] = [0.6, 0.72, 0.84].map((y, k) => surf(paint(T(box(0.22, 0.03, 0.07), 0.2, y, 0), "#ff6a1a", 0.03, 184 + k), GLOWK));
      return { geo: merge([...handle(0.8, 0.036, "#2a1e1a"), head, bit, spike, ...cracks]), len: 0.98 };
    }
    case "blazing_hammer": {
      const head = surf(paint(T(box(0.4, 0.26, 0.26), 0, 0.82, 0), "#2a2628", 0.1, 191), "metal");
      const faces: G[] = [-1, 1].map((sd) => surf(paint(T(box(0.04, 0.22, 0.22), sd * 0.22, 0.82, 0), "#ff7a1a", 0.04, 192), GLOWK));
      const band = surf(paint(T(box(0.1, 0.3, 0.3), 0, 0.82, 0), "#5a2a1a", 0.08, 193), "rust");
      const crown = surf(paint(T(new THREE.ConeGeometry(0.1, 0.2, 5), 0, 1.05, 0), "#ffb23a", 0.05, 194), GLOWK);
      return { geo: merge([...handle(0.85, 0.04, "#2a1e1a"), head, ...faces, band, crown]), len: 1.0 };
    }
    // ---- Run 472 THORNKIN weapons (living wood, thorns, leaves) ----
    case "giant_glowing_sword": {
      // NUM-97: Farmer Barnaby's Corn Maze prize — a noticeably larger, radiant golden greatsword with glowing edges.
      const grip = surf(paint(T(cyl(0.036, 0.042, 0.34), 0, 0.02, 0), "#4a2a14", 0.08, 971), "leather");
      const wrap = surf(paint(T(cyl(0.045, 0.045, 0.18), 0, 0.02, 0), "#d8a832", 0.05, 972), "metal");
      const pommel = surf(paint(T(blob(0.075, 0.075, 0.075, 973, 0, 8, 6), 0, -0.18, 0), "#fff08a", 0.03, 973), GLOWK);
      const guard = surf(paint(T(box(0.46, 0.085, 0.1), 0, 0.22, 0), "#e8b838", 0.05, 974), "metal");
      const wingL = surf(paint(T(R(new THREE.ConeGeometry(0.055, 0.2, 5), 0, 0, Math.PI * 0.42), -0.26, 0.25, 0), "#ffe26a", 0.04, 975), GLOWK);
      const wingR = surf(paint(T(R(new THREE.ConeGeometry(0.055, 0.2, 5), 0, 0, -Math.PI * 0.42), 0.26, 0.25, 0), "#ffe26a", 0.04, 976), GLOWK);
      const bladeCore = surf(paint(T(box(0.16, 1.12, 0.042), 0, 0.82, 0), "#f6cf4e", 0.04, 977), "metal");
      const edgeL = surf(paint(T(box(0.045, 1.12, 0.05), -0.095, 0.82, 0), "#fff49e", 0.02, 978), GLOWK);
      const edgeR = surf(paint(T(box(0.045, 1.12, 0.05), 0.095, 0.82, 0), "#fff49e", 0.02, 979), GLOWK);
      const fuller = surf(paint(T(box(0.045, 0.86, 0.056), 0, 0.78, 0), "#ffffff", 0.01, 980), GLOWK);
      const tip = surf(paint(T(new THREE.ConeGeometry(0.14, 0.34, 4), 0, 1.54, 0), "#fff49e", 0.02, 981), GLOWK);
      const gem = surf(paint(T(blob(0.055, 0.07, 0.06, 982, 0, 6, 5), 0, 0.22, 0.055), "#fffbe0", 0.02, 982), GLOWK);
      return { geo: merge([grip, wrap, pommel, guard, wingL, wingR, bladeCore, edgeL, edgeR, fuller, tip, gem]), len: 1.65 };
    }
    case "fallen_stick": {
      // NUM-96: rare fallen wooden stick/twig found tucked beneath oak trees (gnarled bark + 2 snapped offshoots)
      const shaft = surf(paint(T(R(cyl(0.018, 0.032, 0.9, 6), 0, 0, 0.03), 0, 0.44, 0), "#6b4728", 0.14, 961), "wood");
      const stub1 = surf(paint(T(R(cyl(0.009, 0.016, 0.22, 5), 0.15, 0, 0.62), 0.08, 0.56, 0.02), "#5c3b20", 0.12, 962), "wood");
      const stub2 = surf(paint(T(R(cyl(0.008, 0.014, 0.18, 5), -0.1, 0, -0.55), -0.06, 0.74, -0.01), "#785130", 0.12, 963), "wood");
      // NUM-233: a pale, whittled point turns the wooden stick into a simple spear.
      const tip = surf(paint(T(R(new THREE.ConeGeometry(0.043, 0.27, 6), 0, 0, 0.03), -0.014, 0.965, 0), "#e8cfa0", 0.06, 964), "wood");
      const lash = surf(paint(T(R(cyl(0.029, 0.031, 0.075, 6), 0, 0, 0.03), -0.011, 0.82, 0), "#8b9b45", 0.08, 965), "wood");
      return { geo: merge([shaft, stub1, stub2, tip, lash]), len: 1.1 };
    }
    case "living_branch": {
      const shaft = surf(paint(T(cyl(0.03, 0.055, 0.95, 7), 0, 0.36, 0), BARK, 0.14, 111), "wood");
      const twigs: G[] = [[0.45, 0.6], [0.7, -0.7], [0.82, 0.4]].map(([y, a], k) => surf(paint(T(R(cyl(0.012, 0.02, 0.2, 5), 0, 0, a!), Math.sin(a!) * -0.09, y!, 0), BARK, 0.1, 112 + k), "wood"));
      const leaves: G[] = [[0.12, 0.74, 0.9], [-0.1, 0.56, -0.9], [0.06, 0.88, 0.4], [-0.04, 0.82, -0.3]].map(([x, y, a], k) =>
        surf(paint(T(R(new THREE.SphereGeometry(0.06, 6, 4).scale(0.6, 1.3, 0.25), 0, 0, a!), x!, y!, 0), LEAF_G, 0.14, 116 + k), [0.8, 0, 0] as const));
      const knob = surf(paint(T(blob(0.075, 0.08, 0.075, 7, 0.2), 0, 0.84, 0), BARK, 0.12, 120), "wood");
      return { geo: merge([shaft, ...twigs, ...leaves, knob]), len: 0.92 };
    }
    case "thorn_spear": {
      const shaft = surf(paint(T(cyl(0.024, 0.03, 1.4, 6), 0, 0.55, 0), BARK, 0.12, 121), "wood");
      const tip = surf(paint(T(new THREE.ConeGeometry(0.05, 0.3, 5), 0, 1.38, 0), THORN, 0.06, 122), "bone");
      const vine = surf(paint(T(new THREE.TorusGeometry(0.035, 0.012, 4, 8).rotateX(Math.PI / 2), 0, 1.2, 0), LEAF_G, 0.1, 123), "cloth");
      const barbs: G[] = [0.4, 0.75, 1.05].map((y, k) => surf(paint(T(R(new THREE.ConeGeometry(0.014, 0.07, 4), 0, 0, (k % 2 ? 1 : -1) * 1.2), (k % 2 ? -1 : 1) * 0.04, y, 0), THORN, 0.05, 124 + k), "bone"));
      return { geo: merge([shaft, tip, vine, ...barbs]), len: 1.52 };
    }
    case "root_hammer": {
      const shaft = surf(paint(T(cyl(0.035, 0.04, 0.8, 7), 0, 0.28, 0), BARK, 0.12, 131), "wood");
      const head = surf(paint(T(R(blob(0.24, 0.15, 0.16, 9, 0.22), 0, 0, 0.1), 0, 0.74, 0), BARK, 0.16, 132), "wood");
      const roots: G[] = [-1, 1].flatMap((sd) => [0, 1].map((k) => surf(paint(T(R(new THREE.ConeGeometry(0.03, 0.18, 4), 0, 0, sd * (1.9 + k * 0.4)), sd * 0.22, 0.7 + k * 0.08, 0), "#3a2a1a", 0.1, 133 + k), "wood")));
      const moss = surf(paint(T(blob(0.16, 0.05, 0.12, 11, 0.2), 0, 0.88, 0), "#4f7a2c", 0.14, 137), "cloth");
      return { geo: merge([shaft, head, ...roots, moss]), len: 0.86 };
    }
    case "leafblade": {
      const grip = surf(paint(T(cyl(0.028, 0.03, 0.22, 6), 0, 0, 0), BARK, 0.1, 141), "wood");
      const guard = surf(paint(T(R(blob(0.11, 0.035, 0.04, 3, 0.15), 0, 0, 0), 0, 0.12, 0), "#4f7a2c", 0.1, 142), "cloth");
      const blade = surf(paint(T(new THREE.SphereGeometry(0.1, 8, 6).scale(1, 3.6, 0.18), 0, 0.5, 0), "#4e9a3a", 0.1, 143), [0.6, 0, 0.12] as const);
      const vein = surf(paint(T(box(0.012, 0.66, 0.03), 0, 0.5, 0), "#c8e070", 0.05, 144), [0.6, 0, 0.3] as const);
      return { geo: merge([grip, guard, blade, vein]), len: 0.86 };
    }
    case "iron_shield":
    case "wooden_shield":
    case "spiked_shield":
    case "relic_shield":
      return { geo: shield(id), len: 0 };
    default: {
      // kinds not built yet borrow a plain club
      return { geo: merge([...handle(0.7)]), len: 0.6 };
    }
  }
}

function shield(id: FoeWeaponId): G {
  const r = 0.42;
  const disc = R(cyl(r, r, 0.06, 18), Math.PI / 2, 0, 0);
  const parts: G[] = [];
  if (id === "wooden_shield") {
    // planks: colour by x band
    const p = disc.getAttribute("position");
    const col = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const band = Math.floor((p.getX(i) + r) / 0.14);
      c.set(band % 2 ? "#7a5230" : "#8e623a").multiplyScalar(0.92 + ((band * 37) % 10) / 60);
      col.set([c.r, c.g, c.b], i * 3);
    }
    disc.setAttribute("color", new THREE.BufferAttribute(col, 3));
    parts.push(surf(disc, "wood"));
    // a simple three-point crown in yellow paint (the king's soldiers)
    const band = surf(paint(T(box(0.24, 0.05, 0.02), 0, -0.04, 0.035), "#d8b040", 0.05, 91), "cloth");
    const pts = [-0.1, 0, 0.1].map((x, k) => surf(paint(T(new THREE.ConeGeometry(0.035, k === 1 ? 0.13 : 0.1, 4), x, k === 1 ? 0.045 : 0.03, 0.035), "#d8b040", 0.05, 92 + k), "cloth"));
    parts.push(band, ...pts);
  } else {
    parts.push(surf(paint(disc, id === "spiked_shield" ? IRON_D : id === "relic_shield" ? "#3a4a6a" : IRON, 0.1, 95), "metal"));
  }
  const rim = surf(paint(new THREE.TorusGeometry(r, 0.03, 5, 20), id === "relic_shield" ? BRASS : IRON_D, 0.06, 96), "metal");
  parts.push(rim);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push(surf(paint(T(blob(0.022, 0.022, 0.02, i, 0, 5, 4), Math.cos(a) * (r - 0.06), Math.sin(a) * (r - 0.06), 0.035), "#2a2a2c", 0, 97), "metal"));
  }
  if (id === "spiked_shield") {
    const big = surf(paint(T(R(new THREE.ConeGeometry(0.07, 0.22, 6), Math.PI / 2, 0, 0), 0, 0, 0.14), IRON, 0.05, 98), "metal");
    parts.push(big);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      parts.push(surf(paint(T(R(new THREE.ConeGeometry(0.03, 0.1, 5), Math.PI / 2, 0, 0), Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0.08), "#9a9a9e", 0.05, 99), "metal"));
    }
  } else if (id === "relic_shield") {
    // an oak leaf emblem (no triangle marks anywhere)
    const leaf = surf(paint(T(R(new THREE.ConeGeometry(0.1, 0.32, 6), 0, 0, 0), 0, 0, 0.04), "#c8a040", 0.06, 100), "metal");
    leaf.scale(1, 1, 0.25);
    parts.push(leaf);
  } else {
    parts.push(surf(paint(T(blob(0.08, 0.08, 0.05, 4, 0), 0, id === "wooden_shield" ? -0.2 : 0, 0.04), IRON, 0.06, 101), "metal"));
  }
  return merge(parts);
}

/** Run 472 THORNKIN bark shield: a slab of curved bark lashed with vine, leaf tufts by tier (spring, autumn, crimson). */
const barkCache = new Map<number, G>();
export function barkShield(tier: number): G {
  let g = barkCache.get(tier);
  if (g) return g;
  const leaf = ["#5ea83c", "#d8862a", "#a8283a"][tier] ?? "#5ea83c";
  const slab = surf(paint(blob(0.3, 0.36, 0.07, 151, 0.1), BARK, 0.18, 151), "wood");
  const ridges: G[] = [-0.16, 0, 0.16].map((x, k) => surf(paint(T(box(0.035, 0.56, 0.03), x, 0, 0.06 - Math.abs(x) * 0.08), "#3a2a1a", 0.1, 152 + k), "wood"));
  const vines: G[] = [-0.18, 0.18].map((y, k) => surf(paint(T(box(0.58, 0.035, 0.05), 0, y, 0.06), "#4f7a2c", 0.1, 156 + k), "cloth"));
  const tufts: G[] = [[0.22, 0.26], [-0.24, -0.22], [0.0, 0.3]].map(([x, y], k) => surf(paint(T(new THREE.SphereGeometry(0.07, 6, 4).scale(1, 0.6, 0.4), x!, y!, 0.08), leaf, 0.14, 158 + k), [0.8, 0, 0] as const));
  g = merge([slab, ...ridges, ...vines, ...tufts]);
  barkCache.set(tier, g);
  return g;
}

/** Run 475 FROSTMAW shields: a tusk-crossed hide shield, a snowflake shield and a big glowing snowflake shield (by tier). */
const frostCache = new Map<number, G>();
export function frostShield(tier: number): G {
  let g = frostCache.get(tier);
  if (g) return g;
  const parts: G[] = [];
  const r = 0.4 + tier * 0.03;
  if (tier === 0) {
    const disc = surf(paint(T(R(cyl(r, r, 0.07, 14), Math.PI / 2, 0, 0), 0, 0, 0), "#8a6a4c", 0.12, 341), "fur");
    const rim = surf(paint(new THREE.TorusGeometry(r, 0.035, 5, 18), "#5a4030", 0.08, 342), "leather");
    parts.push(disc, rim);
    for (const sd of [-1, 1]) {
      const t = surf(paint(T(R(new THREE.ConeGeometry(0.055, 0.95, 6), 0, 0, sd * 0.8), 0, 0, 0.07), "#f4ecd6", 0.04, 343), "bone");
      parts.push(t);
    }
    parts.push(surf(paint(T(blob(0.09, 0.09, 0.05, 344, 0, 7, 5), 0, 0, 0.06), "#f4ecd6", 0.04, 344), "bone"));
  } else {
    const disc = surf(paint(T(R(cyl(r, r, 0.06, 6), Math.PI / 2, 0, 0), 0, 0, 0), tier === 1 ? "#a8d4ea" : "#7fb8e0", 0.08, 345), ICEK);
    const rim = surf(paint(T(R(new THREE.TorusGeometry(r, 0.03, 4, 6), 0, 0, 0), 0, 0, 0), "#e8f6ff", 0.05, 346), ICEK);
    parts.push(disc, rim);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      const arm = surf(paint(T(R(box(0.06, r * 1.7, 0.04), 0, 0, a), 0, 0, 0.05), "#ffffff", 0.03, 347 + i), tier === 2 ? GLOWK : ICEK);
      parts.push(arm);
    }
    parts.push(surf(paint(T(blob(0.08, 0.08, 0.05, 355, 0, 7, 5), 0, 0, 0.08), ICE_G, 0.03, 355), GLOWK));
    if (tier === 2) for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      parts.push(surf(paint(T(R(new THREE.ConeGeometry(0.04, 0.16, 4), Math.PI / 2, 0, 0), Math.cos(a) * r, Math.sin(a) * r, 0.06), ICE, 0.04, 356), ICEK));
    }
  }
  g = merge(parts);
  frostCache.set(tier, g);
  return g;
}

const cache = new Map<WeaponModelId, WeaponModel>();
export function weaponModel(id: WeaponModelId): WeaponModel {
  let m = cache.get(id);
  if (!m) {
    m = build(id);
    cache.set(id, m);
  }
  return m;
}
