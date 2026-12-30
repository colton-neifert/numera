/**
 * Run 470 RUSTBACKS (Payton t1378u "add enemies"): soldier camps. Phase 1 = the Rustbacks of Sun Meadow, the king's
 * badger soldiers, in groups of four round a campfire. Everything here is kind-agnostic (the brain, the "?"/"!" meter,
 * the health bar, the swipe trail, the crumble-to-dust defeat, weapon drops), so the other five kinds only add a rig
 * builder + their camps.
 *
 * iPad: a camp is simulated and drawn only within ACTIVE_R of the hero; each soldier is 8 meshes sharing the
 * game's foe material program (one material per soldier so it can flash and char black), plus a sprite badge and a
 * health bar that only show when needed; the dust is one pooled Points cloud for every camp; the campfire has no
 * real light (no shader rebuilds).
 * Bloodless: a defeated soldier topples over, turns black keeping its shape, and blows away as dust.
 * Sounds: placeholders from the existing set only (swing, hit, block, foeDown) until Payton picks real ones.
 */
import { currentMeleeId } from "../meleeFeel";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useGame, shieldFacing } from "../../store";
import { sfx, playClip, foeHitSfx, hopBoingSfx } from "../../audio";
import { soldierHitSound, soldierGuardSound } from "../../hitSounds";
import { live } from "../live";
import { sneakFoes, soldierUnaware, canRollKind } from "../combatFeel557";
import { offerPickup, autoEquipIfHandsEmpty } from "../../groundPickup";
import { heightAt, standingInWater } from "../field";
import { sparkAt, puffAt, heroShieldSpark } from "../fx";
import { npcSolidAt } from "../npcSolid";
import { Flame } from "../actors";
import { ShadowClone, ShadowEyes, spawnShadowCloud } from "../shadowCloneLook";
import { foeDeathBoom } from "../../enemyVoices";
import { FOE_MAT } from "../compendium/foeMats";
import { blob, lathe, merge, paint, paint2, petal, surf } from "../compendium/foeGeo";
import { CAMPS, kindOf, type Camp } from "./soldierDefs";
import { publishSoldierCamps } from "./soldierAlert";

import { stunSoldier, hitSoldierFrom } from "./soldierBrain";
import { splitCoop, damageSplit } from "../splitCoop";
import { p2SlashHits } from "../splitCoopRules";
import { HOP_S, ROLL_S, SIGHT_MAX } from "./soldierBrain";
import { heroAloftForFoe } from "../glideRules";
import { CHAR_S, FALL_S, RISE_S, isDead, makeSoldier, soldierScale, rollSoldierDrop, stepCamp, takeLaidWeapon, ROCK_DMG, HURL_S, type Soldier, type SoldierHero } from "./soldierBrain";
import { FOE_WEAPONS, gearKey, type FoeWeaponId } from "./foeWeapons";
import { bounceArrow } from "../ArcheryRange";
import { soldierRegistry } from "../VillagerReact";
import { villagerKills, villagerReload, makePatrol, stepPatrol, PATROL_SPOT } from "../villagerReact";
import { makeArcherArrow, arrowHitsHero, archerDrawU, ARCHER_DMG, type ArcherArrow } from "./archerRules";
import { wearHit, swordHitMult, gearAttackMult, meleeGear } from "../../weaponWear";
import { GEAR, CAMP_LEGEND, RARE_DROP_CHANCE, addGear, pickRareDrop, type GearPower } from "../../heroGear";
import { playerMaxHp } from "../../content";
import { rustbackRig, type SoldierRig } from "./rustbackModel";
import { thornkinRig } from "./thornkinModel";
import { cinderjawRig } from "./cinderjawModel";
import { dunejackalRig } from "./dunejackalModel";
import { frostmawRig } from "./frostmawModel";
import { hollowknightRig } from "./hollowknightModel";
import { bandPaint } from "./soldierPaint";
import { barkShield, frostShield, weaponModel } from "./soldierWeaponModels";
import { DustPool, SwipeTrail, badgeIndex, badgeTextures, samplePoints } from "./soldierFx";
import { fillRed, healRed, keepYellow } from "../../kitchen106";
import { soldierPart } from "../../loot";

const ACTIVE_R = 72;
/** Run 506 LAZY_CAMPS: soldier models mount within this distance of their camp (see Soldiers). */
const MODEL_R = ACTIVE_R + 28;
const RESPAWN_S = 240;
const TRACK_R = 40;

/** `?rustbacks=0` turns the soldier camps off (testing); they are on by default, unlike the old retired foes. */
let on: boolean | null = null;
export function soldiersOn(): boolean {
  if (on === null) {
    on = true;
    try {
      const q = new URLSearchParams(window.location.search).get("rustbacks");
      if (q === "0" || q === "off") on = false;
    } catch {
      /* no window */
    }
  }
  return on;
}

const lockId = (s: Soldier) => "cf-rb-" + s.id;

type Parts = { inner?: THREE.Group; body?: THREE.Group; head?: THREE.Group; armL?: THREE.Group; armR?: THREE.Group; legL?: THREE.Group; legR?: THREE.Group; weapon?: THREE.Group; badge?: THREE.Sprite; bar?: THREE.Group; barFill?: THREE.Mesh };
type Unit = { fur?: { mat: THREE.MeshStandardMaterial; u: { t: { value: number }; sway: { value: number } } }; s: Soldier; root: THREE.Group | null; p: Parts; mat: THREE.MeshStandardMaterial; flash: number; trail: SwipeTrail; goneT: number; seed: number; voiceT?: number; snoreT?: number; losT?: number; los?: boolean };
type CampRt = { camp: Camp; units: Unit[]; active: boolean };
type GroundWeapon = { key: string; id: FoeWeaponId; x: number; z: number; yaw: number; t: number; /** Run 503: a hero gear id (legendary, bow) shown with the id's model */ gear?: string };

/** Run 503 HERO_GEAR: the toughest camp of each kind keeps a legendary weapon by its fire until he takes it. */
const LEGEND_CAMPS: { camp: Camp; gear: string }[] = (() => {
  const best = new Map<string, Camp>();
  for (const c of CAMPS) {
    const sum = (x: Camp) => x.tiers.reduce<number>((a, b) => a + b, 0);
    const cur = best.get(c.kind);
    if (!cur || sum(c) > sum(cur)) best.set(c.kind, c);
  }
  const out: { camp: Camp; gear: string }[] = [];
  for (const [kind, camp] of best) if (CAMP_LEGEND[kind]) out.push({ camp, gear: CAMP_LEGEND[kind]! });
  return out;
})();
const campLegendFlag = (kind: string) => "gearCamp_" + kind;
let soldierLifeHits = 0;

/** Run 503: a legendary power when a sword hit lands on a soldier. Splash on other soldiers never finishes them. */
function soldierPower(pw: GearPower, s: Soldier, all: Soldier[]) {
  const near = (r: number) => all.filter((o) => o !== s && !isDead(o) && o.hp > 0 && Math.hypot(o.x - s.x, o.z - s.z) < r);
  const nick = (o: Soldier, n: number) => {
    o.hp = Math.max(0.5, o.hp - n);
    stunSoldier(o, 0.6);
  };
  const gy = heightAt(s.x, s.z);
  if (pw === "frost") { stunSoldier(s, 1.6); sfx.frost(); }
  else if (pw === "time") { stunSoldier(s, 2.2); for (const o of near(4)) stunSoldier(o, 1.3); sfx.frost(); }
  else if (pw === "fire") { if (s.hp > 0) s.hp = Math.max(0.5, s.hp - 1); sparkAt(s.x, gy + 1, s.z, 14, s.x - live.x, s.z - live.z); sfx.ember(); }
  else if (pw === "thunder") {
    stunSoldier(s, 0.9);
    const o = near(5).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
    if (o) { sparkAt((s.x + o.x) / 2, gy + 1.1, (s.z + o.z) / 2, 16, o.x - s.x, o.z - s.z); nick(o, 1); }
    playClip("thunder", 0.3, { rate: 1.4 });
  } else if (pw === "wind") {
    const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
    for (let k = 1; k <= 4; k++) puffAt(live.x + fx * k * 1.1, live.z + fz * k * 1.1, undefined, false);
    for (const o of [s, ...near(3.5)]) { o.kx = fx * 4; o.kz = fz * 4; if (o !== s) nick(o, 1); else stunSoldier(o, 0.6); }
    playClip("wind-1", 0.55, { rate: 1.25 });
  } else if (pw === "quake") {
    for (let k = 0; k < 6; k++) puffAt(live.x + Math.cos(k * 1.047) * 1.6, live.z + Math.sin(k * 1.047) * 1.6, undefined, true);
    for (const o of all) if (o !== s && !isDead(o) && o.hp > 0 && Math.hypot(o.x - live.x, o.z - live.z) < 3.6) nick(o, 1);
    stunSoldier(s, 0.6);
    live.trauma = Math.min(1, live.trauma + 0.35);
    playClip("hit-rock", 0.8, { rate: 0.7 });
  } else if (pw === "life") {
    soldierLifeHits++;
    if (soldierLifeHits % 3 === 0) {
      const g = useGame.getState();
      const max = playerMaxHp(g.xp, g.outfit, g.heartsExtra ?? 0);
      if (g.hp < max) { useGame.setState({ hp: healRed(g.hp, max, 1) }); live.hint = "Lifebringer heals you!"; playClip("heart-pick", 0.7); }
    }
  } else if (pw === "shadow") {
    if (live.playT > live.shadowT + 6) { live.shadowT = live.playT + 4; puffAt(live.x, live.z, live.y + 0.8, false); live.hint = "Shadowfang hides you from enemy eyes!"; }
  }
}

function soldierMat(): THREE.MeshStandardMaterial {
  const m = FOE_MAT.clone();
  m.onBeforeCompile = FOE_MAT.onBeforeCompile;
  m.customProgramCacheKey = FOE_MAT.customProgramCacheKey;
  return m;
}

/** Run 557 FUR_TUFTS: one material per furry beast whose vertex shader sways the spike tips (tuftW) with time and motion. */
function furMat(base: THREE.MeshStandardMaterial): { mat: THREE.MeshStandardMaterial; u: { t: { value: number }; sway: { value: number } } } {
  const mat = base.clone();
  const u = { t: { value: 0 }, sway: { value: 0.3 } };
  mat.onBeforeCompile = (sh) => {
    FOE_MAT.onBeforeCompile(sh, null as unknown as THREE.WebGLRenderer);
    sh.uniforms.uTuftT = u.t;
    sh.uniforms.uTuftSway = u.sway;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float tuftW;\nuniform float uTuftT;\nuniform float uTuftSway;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float tw = tuftW * tuftW;
        transformed.x += sin(uTuftT * 7.0 + position.y * 9.0 + position.z * 5.0) * 0.05 * tw * uTuftSway;
        transformed.z += cos(uTuftT * 5.3 + position.x * 8.0 + position.y * 6.0) * 0.04 * tw * uTuftSway;
        transformed.y -= abs(sin(uTuftT * 6.1 + position.x * 7.0)) * 0.015 * tw * uTuftSway;`,
      );
  };
  mat.customProgramCacheKey = () => "foe-pbr-furtufts";
  return { mat, u };
}

/** Run 477 VARIANTS: golden rigs = the same geometry with gold trim: bright / saturated parts (trim, cloth, shields,
 * weapons) turn rich gold, the body takes a warm golden tint. One cached copy per kind + tier, no extra draw calls. */
const goldCache = new Map<string, SoldierRig>();
const _gc = new THREE.Color();
const _gh = { h: 0, s: 0, l: 0 };
// Run 477b: brighter, more yellow gold so the golden Dune Jackal and Thornkin read as real gold, not orange
const GOLD = new THREE.Color("#ffd83a");
const GOLD_DEEP = new THREE.Color("#e0a81c");
function goldGeo(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const c = g.clone();
  const col = c.getAttribute("color") as THREE.BufferAttribute | undefined;
  if (!col) return c;
  for (let i = 0; i < col.count; i++) {
    _gc.setRGB(col.getX(i), col.getY(i), col.getZ(i));
    _gc.getHSL(_gh);
    if (_gh.l < 0.07) continue; // eyes, noses, dark gaps stay dark
    if (_gh.s > 0.35 || _gh.l > 0.55) _gc.copy(_gh.l > 0.32 ? GOLD : GOLD_DEEP).multiplyScalar(0.9 + _gh.l * 0.35);
    else _gc.lerp(GOLD, 0.8).multiplyScalar(1.1);
    col.setXYZ(i, _gc.r, _gc.g, _gc.b);
  }
  const pbr = c.getAttribute("pbr") as THREE.BufferAttribute | undefined;
  if (pbr) for (let i = 0; i < pbr.count; i++) { pbr.setY(i, Math.min(0.85, pbr.getY(i) + 0.6)); pbr.setX(i, Math.min(pbr.getX(i), 0.32)); } // metal shine + glossier gold for a stronger specular highlight
  return c;
}
const goldWpnCache = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
function goldWeapon(g: THREE.BufferGeometry): THREE.BufferGeometry {
  let c = goldWpnCache.get(g);
  if (!c) { c = goldGeo(g); goldWpnCache.set(g, c); }
  return c;
}
function goldenRig(s: Soldier): SoldierRig {
  const key = s.kind + s.tier;
  let r = goldCache.get(key);
  if (!r) {
    const b = baseRig(s);
    r = { ...b, body: goldGeo(b.body), head: goldGeo(b.head), armL: goldGeo(b.armL), armR: goldGeo(b.armR), legL: goldGeo(b.legL), legR: goldGeo(b.legR), fur: b.fur ? goldGeo(b.fur) : undefined };
    goldCache.set(key, r);
  }
  return r;
}
function rigFor(s: Soldier): SoldierRig {
  return s.variant === "golden" ? goldenRig(s) : baseRig(s);
}
function baseRig(s: Soldier): SoldierRig {
  return s.kind === "thornkin" ? thornkinRig(s.tier) : s.kind === "cinderjaw" ? cinderjawRig(s.tier) : s.kind === "dunejackal" ? dunejackalRig(s.tier) : s.kind === "frostmaw" ? frostmawRig(s.tier) : s.kind === "hollowknight" ? hollowknightRig(s.tier) : rustbackRig(s.tier);
}

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const BLACK = new THREE.Color("#120e0c");
const WHITE = new THREE.Color("#ffffff");
const smooth = (u: number) => {
  const c = Math.min(1, Math.max(0, u));
  return c * c * (3 - 2 * c);
};

/**
 * Run 475 HOLLOW KNIGHT defeat: nobody inside, so instead of toppling the six plates burst apart (head, arms with their
 * sword and shield, legs, breastplate), fly out on little arcs, bounce once and lie on the ground until the dust takes them.
 */
/** rest = height of the part's pivot above the ground once it lies there (parts are centred on their pivots). */
const SCATTER: Record<string, { dx: number; dz: number; up: number; rx: number; ry: number; rz: number; rest: number }> = {
  head: { dx: 0.35, dz: 1.15, up: 1.9, rx: 1.45, ry: 0.8, rz: 0.5, rest: 0.21 },
  armL: { dx: 1.3, dz: 0.45, up: 1.1, rx: 0.0, ry: 0.7, rz: -1.5, rest: 0.12 },
  armR: { dx: -1.25, dz: 0.55, up: 1.3, rx: 0.0, ry: -0.6, rz: 1.5, rest: 0.12 },
  legL: { dx: 0.75, dz: -1.05, up: 0.9, rx: 0.0, ry: 1.1, rz: -1.5, rest: 0.13 },
  legR: { dx: -0.85, dz: -0.85, up: 1.0, rx: 0.0, ry: -1.0, rz: 1.5, rest: 0.13 },
  body: { dx: 0.05, dz: -0.3, up: 0.35, rx: -1.5, ry: 0.25, rz: 0.0, rest: 0.3 },
};
const _sv = new THREE.Vector3();
const _sq = new THREE.Quaternion();
const _sq2 = new THREE.Quaternion();
const _se = new THREE.Euler();
function scatter(u: Unit, topple: number, k: number) {
  const rig = hollowknightRig(u.s.tier);
  const side = u.s.fallSide || 1;
  const bodyY = place(u, rig, "body", SCATTER.body!, k, side, 0);
  for (const nm of ["head", "armL", "armR", "legL", "legR"] as const) place(u, rig, nm, SCATTER[nm]!, k, side, bodyY);
  u.p.inner!.rotation.x = 0;
  u.p.inner!.position.y = 0;
  void topple;
}
/** Positions one plate in the INNER group's space, then converts to its own parent space (head and arms hang off the body). Returns that inner-space height. */
function place(u: Unit, rig: SoldierRig, nm: "body" | "head" | "armL" | "armR" | "legL" | "legR", d: { dx: number; dz: number; up: number; rx: number; ry: number; rz: number; rest: number }, k: number, side: number, bodyY: number) {
  const o = u.p[nm];
  if (!o) return 0;
  const child = nm !== "body" && nm !== "legL" && nm !== "legR";
  const base = rig.at[nm];
  const bx = child ? base[0] + rig.at.body[0] : base[0];
  const by = child ? base[1] + rig.at.body[1] : base[1];
  const bz = child ? base[2] + rig.at.body[2] : base[2];
  const e = smooth(k);
  // arc: rises then falls back; a small damped bounce as it lands
  const arc = d.up * Math.sin(Math.PI * Math.min(1, k)) * 0.5;
  const bounce = k > 0.8 ? Math.abs(Math.sin((k - 0.8) / 0.2 * Math.PI)) * 0.12 * (1 - (k - 0.8) / 0.2) * (d.up > 0.5 ? 1 : 0.4) : 0;
  const y = by + (d.rest - by) * e + arc + bounce;
  const x = bx + d.dx * e * side;
  const z = bz + d.dz * e;
  if (child) {
    // the body plate tips over, so undo its rotation for the pieces hanging off it
    const b = u.p.body!;
    _sv.set(x - b.position.x, y - b.position.y, z - b.position.z).applyQuaternion(_sq.copy(b.quaternion).invert());
    o.position.copy(_sv);
    o.quaternion.copy(b.quaternion).invert().multiply(_sq2.setFromEuler(_se.set(d.rx * e, d.ry * e, d.rz * e * side)));
  } else {
    o.position.set(x, y, z);
    o.rotation.set(d.rx * e, d.ry * e, d.rz * e * side);
  }
  return y;
}

/** Bones for this frame from the brain state. Forward is +Z; arm/leg rotation.x < 0 swings them forward / up. */
function pose(u: Unit, t: number) {
  const { s, p } = u;
  if (!p.body || !p.armL || !p.armR || !p.legL || !p.legR || !p.head || !p.inner) return;
  const heavy = FOE_WEAPONS[s.weapon]?.heavy ?? false;
  const walk = Math.sin(s.stride * 2.6);
  const moving = Math.min(1, s.spd / 2.5);
  const breathe = Math.sin(t * 1.7 + u.seed) * 0.03;
  let sitK = s.st === "sit" || s.st === "sleep" ? 1 : s.st === "rise" ? 1 - smooth(s.age / (RISE_S * 1.2)) : 0;
  if (s.st === "home") sitK = 0;
  if (s.st === "search" && s.wasSeated) sitK = 1 - smooth(s.age / (RISE_S * 1.2)); // Run 515: stands up to go look
  let rollK = -1;
  // defaults: standing guard, shield half up, weapon held forward-up
  let bodyX = 0.08 + breathe, bodyY = 0, bodyZ = 0, headX = -0.05, headY = 0;
  let aRx = -0.55, aRy = 0, aRz = 0.12, aLx = -0.75, aLy = 0.25, aLz = -0.35;
  let lLx = walk * 0.55 * moving, lRx = -walk * 0.55 * moving;
  aRx += -walk * 0.25 * moving;
  aLx += walk * 0.15 * moving;
  let lift = Math.abs(Math.sin(s.stride * 2.6)) * 0.05 * moving;
  // Run 557 (Kal ~t1627): jumpy lizards. Cinderjaws bound along with springy hops instead of a flat walk.
  if (s.kind === "cinderjaw" && moving > 0) lift = Math.abs(Math.sin(s.stride * 2.6)) ** 0.7 * 0.3 * moving;
  // NUM-111 (Kal): forest goblins (Thornkin) are jumpy: bouncy hops while patrolling / searching / chasing
  if (s.kind === "thornkin" && moving > 0 && s.st !== "hop") lift = Math.abs(Math.sin(s.stride * 2.6)) ** 0.7 * 0.26 * moving;
  switch (s.st) {
    case "windup": {
      const k = smooth(s.age / Math.max(0.1, s.age + s.t));
      aRx = -0.55 - k * 2.35;
      aRz = 0.12 + k * 0.25;
      bodyX = 0.08 - k * 0.22;
      bodyY = k * 0.35;
      aLx = -0.9;
      if (heavy) {
        aLx = -0.55 - k * 2.2;
        aLz = -0.1;
      }
      break;
    }
    case "swing": {
      const k = smooth(s.age / 0.2);
      aRx = -2.9 + k * 2.7;
      aRz = 0.37 - k * 0.5;
      bodyX = -0.14 + k * 0.45;
      bodyY = 0.35 - k * 0.7;
      if (heavy) aLx = -2.75 + k * 2.6;
      lLx = -0.35 * k;
      lRx = 0.3 * k;
      break;
    }
    case "recover": {
      const k = smooth(s.age / 0.6);
      aRx = -0.2 - k * 0.35;
      aRz = -0.13 + k * 0.25;
      bodyX = 0.31 - k * 0.23;
      bodyY = -0.35 * (1 - k);
      break;
    }
    case "block": {
      aLx = -1.45;
      aLy = 0.55;
      aLz = -0.65;
      bodyX = 0.0;
      bodyY = -0.25;
      break;
    }
    case "stagger": {
      const k = Math.sin(Math.min(1, s.age / 0.5) * Math.PI);
      bodyX = -0.35 * k;
      aRx = -0.9 - k * 0.4;
      aLx = -0.9 - k * 0.5;
      aRz = 0.5 * k;
      aLz = -0.6 * k;
      headX = -0.3 * k;
      break;
    }
    case "dig": {
      // Run 483: crouched, scooping at the ground with the right hand
      const k = Math.min(1, s.age / 0.25);
      const scoop = Math.sin(s.age * 14) * 0.25;
      bodyX = 0.08 + 0.75 * k;
      lLx = -0.9 * k;
      lRx = -0.9 * k;
      aRx = -0.3 - 0.9 * k + scoop * k;
      aLx = -0.4 - 0.4 * k;
      headX = 0.35 * k;
      lift = -0.32 * k;
      break;
    }
    case "hurl": {
      // rock raised behind the head, then thrown forward
      const up = smooth(Math.min(1, s.age / (HURL_S * 0.55)));
      const go = smooth(Math.max(0, (s.age - HURL_S * 0.6) / (HURL_S * 0.3)));
      aRx = -0.55 - up * 2.3 + go * 2.6;
      bodyX = 0.08 - up * 0.25 + go * 0.4;
      bodyY = up * 0.35 - go * 0.6;
      break;
    }
    case "home": {
      aLx = -0.25;
      aLz = -0.15;
      aRx = -0.3 - walk * 0.3;
      break;
    }
    // ---- Run 515 (Kal t1438u) ----
    case "search": {
      // confused: head turning this way and that; half scratch their head, half shade their eyes
      headY = Math.sin(t * 1.4 + u.seed) * 0.55;
      headX = -0.12;
      if (Math.sin(u.seed * 7.1) > 0) {
        aLx = -2.5; aLy = 0.2; aLz = -0.9 + Math.sin(t * 9) * 0.12;
      } else {
        aLx = -2.2; aLy = 0.6; aLz = -0.4;
      }
      bodyX = 0.12;
      break;
    }
    case "backoff": {
      aLx = -1.3; aLy = 0.5; aLz = -0.55; // shield up while stepping back
      bodyX = -0.05;
      break;
    }
    case "hop": {
      const k = Math.sin(Math.min(1, s.age / HOP_S) * Math.PI);
      const spring = s.kind === "cinderjaw" ? 1.35 : 1;
      lLx = -0.75 * spring * k; lRx = -0.55 * spring * k;
      aRx = -0.9 - 0.65 * spring * k; aLx = -1.25 - 0.3 * (spring - 1) * k;
      bodyX = (s.kind === "cinderjaw" ? 0.24 : -0.18) * k;
      break;
    }
    case "roll": {
      rollK = Math.min(1, s.age / ROLL_S);
      lLx = lRx = -1.9; aRx = -1.4; aLx = -1.5; aLz = -0.2; aRz = 0.2;
      headX = 0.5; bodyX = 0.5;
      break;
    }
    case "taunt": {
      const a = Math.max(0, s.age - s.tauntDelay);
      if (s.taunt === 0 && s.acted) {
        // leans in, hands behind its back, face pushed out, yelling (head bobbing)
        const k = smooth(Math.min(1, a / 0.35));
        bodyX = 0.08 + 0.5 * k + Math.sin(a * 11) * 0.04 * k;
        headX = -0.05 - 0.55 * k + Math.sin(a * 13) * 0.1 * k;
        headY = Math.sin(a * 5) * 0.18 * k;
        aRx = -0.55 + 1.45 * k; aRz = 0.12 - 0.3 * k;
        aLx = -0.75 + 1.55 * k; aLy = 0.25 - 0.25 * k; aLz = -0.35 + 0.5 * k;
      } else if (s.taunt === 1 && s.age > s.tauntDelay) {
        aRx = -2.8 + Math.sin(a * 9) * 0.35; aRz = 0.3; // weapon pumped in the air
        headX = -0.35; bodyX = -0.06;
      } else if (s.taunt === 2 && s.age > s.tauntDelay) {
        lift += Math.abs(Math.sin(a * 6.5)) * 0.22; // jeering hops, both arms up
        aRx = -2.5; aLx = -2.5; aLz = -0.5; aRz = 0.5;
        headX = -0.3;
      } else if (s.taunt === 3 && s.age > s.tauntDelay) {
        const k = Math.sin(Math.min(1, a / 1.2) * Math.PI); // shrug
        aRz = 0.12 + 0.7 * k; aLz = -0.35 - 0.6 * k; aRx = -0.3; aLx = -0.3;
        headY = 0.25 * k;
      }
      break;
    }
  }
  if (sitK > 0) {
    // on a log by the fire: legs out front, forearms on knees, weapon resting upright
    const k = sitK;
    lLx = lLx * (1 - k) - 1.35 * k;
    lRx = lRx * (1 - k) - 1.35 * k;
    bodyX = bodyX * (1 - k) + 0.22 * k;
    aRx = aRx * (1 - k) - 0.9 * k;
    aLx = aLx * (1 - k) - 0.7 * k;
    aLz = aLz * (1 - k) - 0.05 * k;
    if (s.st === "sleep") {
      headX = 0.55;
      bodyX = 0.38;
      headY = Math.sin(t * 0.3 + u.seed) * 0.05;
    } else {
      // a sitter that heard something turns its head toward the noise
      headY = Math.sin(t * 0.4 + u.seed) * 0.35 * (1 - s.meter) + s.meter * 0.6 * Math.sign(Math.sin(u.seed));
      headX = -0.05 + Math.sin(t * 0.9 + u.seed) * 0.04;
    }
    lift = -0.3 * k;
  }
  if (s.archer && (s.st === "windup" || s.st === "chase" || s.st === "recover")) {
    // NUM-165: bow arm straight out front, draw arm pulls back to the cheek, held through the aim
    const u = s.st === "windup" ? archerDrawU(s.age) : s.st === "recover" && s.age < 0.25 ? 1 - s.age / 0.25 : 0;
    aLx = -1.5; aLy = 0.1; aLz = -0.15;
    aRx = -1.35 + 0.25 * u; aRy = -0.2 - 0.9 * u; aRz = 0.25 + 0.55 * u;
    bodyY = -0.25 * u;
  }
  p.body.rotation.set(bodyX, bodyY, bodyZ);
  p.head.rotation.set(headX, headY, 0);
  p.armR.rotation.set(aRx, aRy, aRz);
  p.armL.rotation.set(aLx, aLy, aLz);
  p.legL.rotation.set(lLx, 0, 0);
  p.legR.rotation.set(lRx, 0, 0);
  // defeat: topple onto its back, then char black (the colour is set by the caller)
  let topple = 0;
  if (s.st === "fall") topple = smooth(s.age / (FALL_S * 0.6));
  else if (s.st === "char" || s.st === "crumble") topple = 1;
  if (s.kind === "hollowknight" && topple > 0) {
    scatter(u, topple, s.st === "fall" ? smooth(s.age / (FALL_S * 0.55)) : 1);
    return;
  }
  const knockTilt = s.knockY > 0.04 ? Math.min(0.5, s.knockY * 0.45) : 0;
  p.inner.rotation.x = -topple * 1.45 - knockTilt;
  p.inner.rotation.z = 0;
  p.inner.position.y = lift + topple * 0.22;
  p.inner.position.z = 0;
  if (s.kbPhase && topple === 0) {
    // NUM-96 Slow-Mo V2: launched -> spinning tumble in the air, rolling along the ground, then pushing back up
    const h = rigFor(s).height * 0.3 * soldierScale(s);
    let spin = s.kbSpin;
    let side = s.kbSide * 0.35;
    if (s.kbPhase === 3) {
      const k = smooth(Math.min(1, s.kbT / Math.max(0.05, s.kbGetupS)));
      spin = s.kbSpin * (1 - k);
      side = s.kbSide * 0.35 * (1 - k);
    }
    p.inner.rotation.x = -spin - (s.kbPhase === 1 ? knockTilt : 0);
    p.inner.rotation.z = side * Math.sin(Math.min(spin, Math.PI));
    p.inner.position.y = h * (1 - Math.cos(spin)) * 0.6 + (s.kbPhase === 3 ? 0 : 0.05);
  }
  if (rollK >= 0) {
    // Run 515 DODGE_ROLL: a forward tuck roll round the body's middle (it faces the roll direction)
    const th = smooth(rollK) * Math.PI * 2;
    const h = rigFor(s).height * 0.38 * soldierScale(s);
    p.inner.rotation.x = th;
    p.inner.position.y = h * (1 - Math.cos(th)) * 0.85 - 0.15 * Math.sin(rollK * Math.PI);
    p.inner.position.z = -h * Math.sin(th);
  }
  if (topple > 0) {
    p.armR.rotation.set(-2.6 * topple, 0, 0.5);
    p.armL.rotation.set(-2.4 * topple, 0, -0.6);
    p.legL.rotation.set(-0.3 * topple, 0, 0.15);
    p.legR.rotation.set(-0.1 * topple, 0, -0.15);
    p.head.rotation.set(0.2, 0.4 * u.s.fallSide, 0);
  }
}

function SoldierView({ u, scene }: { u: Unit; scene: THREE.Scene }) {
  const rig = useMemo(() => rigFor(u.s), [u.s.kind, u.s.tier]); // eslint-disable-line react-hooks/exhaustive-deps
  const gold = u.s.variant === "golden";
  const wpn = useMemo(() => { const w = weaponModel(u.s.weapon); return gold ? { ...w, geo: goldWeapon(w.geo) } : w; }, [u.s.weapon, gold]);
  const shield = useMemo(
    () => {
      const sh = u.s.kind === "thornkin" ? { geo: barkShield(u.s.tier), len: 0 } : u.s.kind === "frostmaw" ? { geo: frostShield(u.s.tier), len: 0 } : weaponModel(kindOf(u.s.kind).shields[u.s.tier] ?? "wooden_shield");
      return gold ? { ...sh, geo: goldWeapon(sh.geo) } : sh;
    },
    [u.s.kind, u.s.tier, gold],
  );
  const tex = useMemo(() => badgeTextures(), []);
  // Run 506 LAZY_CAMPS: forget the model when its camp unmounts, so the draw code never touches a removed group.
  useEffect(() => () => {
    u.root = null;
    u.p = {};
  }, [u]);
  useEffect(() => {
    scene.add(u.trail.mesh);
    return () => {
      scene.remove(u.trail.mesh);
    };
  }, [scene, u]);
  const ref = (k: keyof Parts) => (o: THREE.Object3D | null) => {
    if (o) (u.p as Record<string, THREE.Object3D>)[k] = o;
  };
  const m = u.mat;
  const fm = useMemo(() => (rig.fur ? furMat(u.mat) : null), [rig, u.mat]);
  const fur = rig.fur && fm ? { geo: rig.fur, fm } : null;
  u.fur = fm ?? undefined;
  return (
    <group ref={(g) => { u.root = g; }} visible={false} name={"soldier-" + u.s.id}>
      <ShadowClone seed={u.seed} hideSmile>
      <group ref={ref("inner")} name="soldier-inner" scale={soldierScale(u.s)}>
        <group position={rig.at.legL} ref={ref("legL")}><mesh geometry={rig.legL} material={m} castShadow /></group>
        <group position={rig.at.legR} ref={ref("legR")}><mesh geometry={rig.legR} material={m} castShadow /></group>
        <group position={rig.at.body} ref={ref("body")}>
          <mesh geometry={rig.body} material={m} castShadow />
          {fur ? <mesh geometry={fur.geo} material={fur.fm.mat} castShadow /> : null}
          <group position={rig.at.head} ref={ref("head")}><mesh geometry={rig.head} material={m} castShadow /><ShadowEyes head={rig.head} size={0.035 * 1} /></group>
          <group position={rig.at.armR} ref={ref("armR")}>
            <mesh geometry={rig.armR} material={m} castShadow />
            <group position={rig.handR} rotation={[1.35, 0, 0]} ref={ref("weapon")} visible={u.s.armed && !u.s.archer}>
              <mesh geometry={wpn.geo} material={m} castShadow />
            </group>
          </group>
          <group position={rig.at.armL} ref={ref("armL")}>
            <mesh geometry={rig.armL} material={m} />
            {u.s.archer ? (
              <group position={rig.handL} rotation={[1.5, 0, 0]}>
                {/* NUM-165: undo the raised arm so the limbs stand up and down; slide back so the hand holds the grip */}
                <mesh geometry={BOW_GEO} material={m} castShadow position={[0, 0, -0.55]} />
              </group>
            ) : (
              <group position={rig.handL} rotation={[0, 1.2, 0]}>
                <mesh geometry={shield.geo} material={m} castShadow />
              </group>
            )}
          </group>
        </group>
      </group>
      </ShadowClone>
      <sprite ref={ref("badge")} position={[0, rig.height + 0.6, 0]} scale={[0.38, 0.57, 1]} visible={false} renderOrder={6}>
        <spriteMaterial map={tex[1]} transparent depthTest={false} depthWrite={false} toneMapped={false} />
      </sprite>
      <group ref={ref("bar")} position={[0, rig.height + 0.37, 0]} visible={false} renderOrder={6}>
        <mesh renderOrder={6}>
          <planeGeometry args={[0.92, 0.12]} />
          <meshBasicMaterial color="#1a1010" transparent opacity={0.8} depthTest={false} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh ref={ref("barFill")} position={[-0.43, 0, 0.001]} renderOrder={7}>
          <planeGeometry args={[0.86, 0.07]} />
          <meshBasicMaterial color="#e83a2a" depthTest={false} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

/** Logs to sit on, a little firewood stack and a hide lean-to, merged into one mesh per camp. */
function campGeo(c: Camp): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const y0 = heightAt(c.x, c.z);
  const gy = (x: number, z: number) => heightAt(c.x + x, c.z + z) - y0;
  c.tiers.forEach((_, i) => {
    const n = c.tiers.length;
    const a = c.tentA + Math.PI + ((i - (n - 1) / 2) * (Math.PI * 1.55)) / Math.max(1, n - 1);
    const r = 2.25 + 0.12;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const forest = c.kind === "thornkin";
    const volc = c.kind === "cinderjaw";
    const desert = c.kind === "dunejackal";
    const frost = c.kind === "frostmaw";
    const hollow = c.kind === "hollowknight";
    const log = frost
      ? surf(paint(blob(0.62, 0.3, 0.38, 40 + i, 0.14), "#bfe6f4", 0.1, 40 + i), [0.2, 0.1, 0.5] as const)
      : hollow
      ? surf(paint(new THREE.BoxGeometry(1.1, 0.34, 0.5), "#6a6a72", 0.12, 40 + i), "stone")
      : desert
      ? surf(bandPaint(new THREE.CylinderGeometry(0.2, 0.2, 1.1, 10, 6), "#e8d8b0", "#2f6fe0", 1, 0.3, 0.3, 40 + i), "cloth")
      : volc
      ? surf(paint(new THREE.CylinderGeometry(0.22, 0.24, 1.05, 6, 1), "#3a3638", 0.12, 40 + i), "stone")
      : surf(paint(new THREE.CylinderGeometry(0.17, 0.19, 1.15, 8, 1), forest ? "#4e5a2e" : "#6a4a2c", 0.14, 40 + i), "wood");
    log.rotateZ(Math.PI / 2);
    log.rotateY(-a + Math.PI / 2);
    log.translate(x, gy(x, z) + 0.14, z);
    parts.push(log);
  });
  // fire ring of stones + firewood
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const st = surf(paint(blob(0.16, 0.1, 0.13, 50 + i, 0.15), i % 2 ? "#7a7670" : "#8a857c", 0.1, 50 + i), "stone");
    st.translate(Math.cos(a) * 0.62, gy(0, 0) + 0.05, Math.sin(a) * 0.62);
    parts.push(st);
  }
  for (let i = 0; i < 4; i++) {
    const w = surf(paint(new THREE.CylinderGeometry(0.06, 0.07, 0.8, 6, 1), "#4a3018", 0.1, 60 + i), "wood");
    w.rotateZ(1.1);
    w.rotateY((i / 4) * Math.PI * 2);
    w.translate(0, gy(0, 0) + 0.18, 0);
    parts.push(w);
  }
  if (c.kind === "cinderjaw") {
    // volcanic camp: obsidian spike arch over a charred hide, glowing ember crystals, lava-cracked stones, a bone pile
    const tx = Math.cos(c.tentA) * 4.6, tz = Math.sin(c.tentA) * 4.6;
    const f: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + i * 0.45;
      const spike = surf(paint(new THREE.ConeGeometry(0.28 - Math.abs(i - 2) * 0.04, 2.6 - Math.abs(i - 2) * 0.4, 5), "#1c181c", 0.1, 120 + i), "stone");
      spike.translate(0, 1.2, 0);
      spike.rotateZ(-a * 0.35);
      spike.translate(a * 1.4, 0, 0.3);
      f.push(spike);
    }
    const hide = surf(paint(new THREE.BoxGeometry(3.0, 0.05, 2.2, 4, 1, 4), "#4a2018", 0.16, 130), "leather");
    hide.rotateX(-0.7);
    hide.translate(0, 1.25, -0.2);
    f.push(hide);
    const stripe = surf(paint(new THREE.BoxGeometry(2.9, 0.06, 0.3), "#d8481e", 0.06, 131), "ember");
    stripe.rotateX(-0.7);
    stripe.translate(0, 1.3, 0.2);
    f.push(stripe);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.9 + 0.5, d = 1.8 + (i % 3) * 0.5;
      const h = 0.35 + (i % 3) * 0.18;
      const cr = surf(paint(new THREE.ConeGeometry(0.09, h, 5), i % 2 ? "#ff8a2a" : "#ffb23a", 0.05, 132 + i), "ember");
      cr.translate(Math.cos(a) * d + 1.4, h / 2, Math.sin(a) * d);
      f.push(cr);
    }
    for (let i = 0; i < 3; i++) {
      const rk = surf(paint(blob(0.26, 0.16, 0.22, 140 + i, 0.2), "#2a2628", 0.1, 140 + i), "stone");
      rk.translate(-1.4 + i * 0.7, 0.1, 1.5 + (i % 2) * 0.4);
      f.push(rk);
      const gl = surf(paint(new THREE.BoxGeometry(0.2, 0.012, 0.02), "#ff6a1a", 0.03, 145 + i), "ember");
      gl.translate(-1.4 + i * 0.7, 0.24, 1.5 + (i % 2) * 0.4);
      f.push(gl);
    }
    for (let i = 0; i < 4; i++) {
      const rib = surf(paint(new THREE.TorusGeometry(0.2, 0.025, 4, 8, Math.PI), "#d8ccb0", 0.05, 150 + i), "bone");
      rib.rotateY(0.3);
      rib.translate(1.2 + i * 0.14, 0.02, -1.4);
      f.push(rib);
    }
    // a basalt outcrop behind the camp: tall hex columns with glowing cracks and big dark boulders, so the shot has rock character
    const oa = c.tentA + Math.PI;
    const ox = Math.cos(oa) * 7.5, oz = Math.sin(oa) * 7.5;
    const og: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const ca = i * 1.1, cd = 0.6 + (i % 3) * 1.3;
      const hgt = 1.8 + ((i * 7) % 5) * 0.55;
      const col = surf(bandPaint(new THREE.CylinderGeometry(0.42, 0.5, hgt, 6, 4), "#2c282c", "#4a3a38", 1, 0.55, 0.3, 160 + i), "stone");
      col.translate(Math.cos(ca) * cd, hgt / 2 - 0.2, Math.sin(ca) * cd);
      og.push(col);
      const crack = surf(paint(new THREE.BoxGeometry(0.05, hgt * 0.6, 0.05), "#ff7a22", 0.03, 170 + i), [1, 0, 2.2] as const);
      crack.translate(Math.cos(ca) * cd + 0.3, hgt * 0.45, Math.sin(ca) * cd + 0.28);
      og.push(crack);
    }
    for (let i = 0; i < 4; i++) {
      const bd = surf(paint(blob(0.9 + (i % 2) * 0.4, 0.7, 0.8, 180 + i, 0.22), "#262226", 0.1, 180 + i), "stone");
      bd.translate(-2.6 + i * 1.8, 0.35, 2.8 + (i % 2) * 0.8);
      og.push(bd);
    }
    const om = new THREE.Matrix4().setPosition(ox, gy(ox, oz), oz);
    for (const q of og) parts.push(q.applyMatrix4(om));
    const mt = new THREE.Matrix4().makeRotationY(-c.tentA + Math.PI / 2).setPosition(tx, gy(tx, tz), tz);
    for (const q of f) parts.push(q.applyMatrix4(mt));
    return merge(parts);
  }
  if (c.kind === "frostmaw") {
    // frozen camp: a mammoth-hide tent over bone ribs, ice crystals, a snow-dusted fur bed, stacked walrus tusks, fish racks
    const tx = Math.cos(c.tentA) * 4.6, tz = Math.sin(c.tentA) * 4.6;
    const f: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const rib = surf(paint(new THREE.CylinderGeometry(0.035, 0.05, 2.7, 6, 1), "#efe6cf", 0.06, 220 + i), "bone");
      rib.translate(0, 1.3, 0);
      rib.rotateZ(0.5);
      rib.rotateY(a);
      rib.translate(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
      f.push(rib);
    }
    const hide = surf(paint2(new THREE.ConeGeometry(1.75, 2.3, 10, 1, true), "#7a6a58", "#d8d2c8", 0.0, 2.3, 226), "fur");
    hide.translate(0, 1.2, 0);
    f.push(hide);
    const snowCap = surf(paint(blob(0.3, 0.28, 0.3, 227, 0.08), "#f4fbff", 0.05, 227), "cloth");
    snowCap.translate(0, 2.2, 0);
    f.push(snowCap);
    const bed = surf(paint(blob(1.0, 0.12, 0.6, 228, 0.1), "#c4b8a8", 0.1, 228), "fur");
    bed.translate(1.8, 0.08, 0.5);
    f.push(bed);
    for (let i = 0; i < 6; i++) {
      const h = 0.9 + ((i * 5) % 4) * 0.35;
      const cr = surf(paint2(new THREE.ConeGeometry(0.17 + (i % 2) * 0.07, h, 5), "#7fc8e8", "#e8f8ff", 0.0, h, 230 + i), [0.2, 0.1, 0.55] as const);
      cr.rotateZ((i % 3 - 1) * 0.14);
      cr.translate(-2.4 + i * 0.35, h / 2, -2.4 + (i % 2) * 0.5);
      f.push(cr);
    }
    for (let i = 0; i < 3; i++) {
      const tusk = surf(paint(new THREE.ConeGeometry(0.07, 1.4, 6), "#f4ecd6", 0.04, 240 + i), "bone");
      tusk.rotateZ(1.2 + i * 0.1);
      tusk.rotateY(i * 0.6);
      tusk.translate(-1.9, 0.12 + i * 0.1, 1.9);
      f.push(tusk);
    }
    for (const sd of [-1, 1]) {
      const post = surf(paint(new THREE.CylinderGeometry(0.04, 0.05, 1.6, 5, 1), "#8a7a62", 0.08, 244), "wood");
      post.translate(1.6 + sd * 0.7, 0.8, -1.9);
      f.push(post);
    }
    const bar = surf(paint(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5, 1), "#8a7a62", 0.08, 245), "wood");
    bar.rotateZ(Math.PI / 2);
    bar.translate(1.6, 1.5, -1.9);
    f.push(bar);
    for (let i = 0; i < 3; i++) {
      const fish = surf(paint(blob(0.05, 0.26, 0.02, 246 + i, 0.08), "#9ab4c4", 0.06, 246 + i), "wet");
      fish.translate(1.15 + i * 0.45, 1.3, -1.9);
      f.push(fish);
    }
    // snow drifts hug the ground all round the camp (placed on the terrain, half buried, so the camp reads as snowy)
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4 + 0.3, d = 2.4 + (i % 6) * 0.95;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const sn = surf(paint(blob(0.6 + (i % 3) * 0.2, 0.22, 0.55 + (i % 2) * 0.25, 250 + i, 0.25), i % 3 ? "#f2f8fc" : "#dcecf6", 0.05, 250 + i), "cloth");
      sn.translate(x, gy(x, z) + 0.02, z);
      parts.push(sn);
    }
    const mt = new THREE.Matrix4().makeRotationY(-c.tentA + Math.PI / 2).setPosition(tx, gy(tx, tz), tz);
    for (const q of f) parts.push(q.applyMatrix4(mt));
    return merge(parts);
  }
  if (c.kind === "hollowknight") {
    // ruined chapel camp: a broken arch of pale stone, cracked pillars, a toppled statue head, spirit braziers, torn banners, an empty helm on a stake
    const tx = Math.cos(c.tentA) * 4.8, tz = Math.sin(c.tentA) * 4.8;
    const f: THREE.BufferGeometry[] = [];
    for (const sd of [-1, 1]) {
      const h = sd < 0 ? 3.4 : 2.1;
      const pil = surf(bandPaint(new THREE.CylinderGeometry(0.34, 0.4, h, 8, 4), "#8c8a94", "#6a6872", 1, 0.5, 0.3, 260 + sd), "stone");
      pil.translate(sd * 1.7, h / 2, 0);
      f.push(pil);
      const cap = surf(paint(new THREE.BoxGeometry(0.9, 0.2, 0.9), "#a09ea8", 0.1, 262 + sd), "stone");
      cap.translate(sd * 1.7, h + 0.1, 0);
      f.push(cap);
    }
    const lintel = surf(paint(new THREE.BoxGeometry(1.6, 0.4, 0.7), "#8c8a94", 0.1, 264), "stone");
    lintel.rotateZ(-0.35);
    lintel.translate(-0.9, 3.55, 0);
    f.push(lintel);
    for (let i = 0; i < 5; i++) {
      const rub = surf(paint(blob(0.3 + (i % 3) * 0.15, 0.2, 0.28, 266 + i, 0.2), "#7a7880", 0.1, 266 + i), "stone");
      rub.translate(0.2 + i * 0.5 - 1, 0.1, 0.9 + (i % 2) * 0.6);
      f.push(rub);
    }
    const stHead = surf(paint(blob(0.38, 0.42, 0.34, 272, 0.1), "#9a98a2", 0.1, 272), "stone");
    stHead.rotateZ(0.6);
    stHead.translate(2.4, 0.32, 1.7);
    f.push(stHead);
    for (const [bx, bz] of [[-2.7, 1.8], [2.8, -1.2]] as const) {
      const bowl = surf(paint(lathe([[0, 0], [0.18, 0], [0.22, 0.5], [0.34, 0.78], [0.2, 0.8]], 8), "#4a4852", 0.08, 273), "stone");
      bowl.translate(bx, 0, bz);
      f.push(bowl);
      for (let k = 0; k < 3; k++) {
        const fl = surf(paint(new THREE.ConeGeometry(0.1 - k * 0.02, 0.5 - k * 0.1, 5), "#7ad0ff", 0.03, 274 + k), [1, 0, 2.4] as const);
        fl.translate(bx + (k - 1) * 0.1, 1.0 + k * 0.05, bz + (k % 2 ? 0.05 : -0.05));
        f.push(fl);
      }
    }
    for (const sd of [-1, 1]) {
      const ban = surf(paint(petal(0.4, 1.5, 0.12, 4), "#4a4660", 0.1, 280 + sd), "cloth");
      ban.rotateX(Math.PI);
      ban.translate(sd * 1.7, 3.0 + (sd > 0 ? -1.2 : 0), 0.42);
      f.push(ban);
    }
    const stake = surf(paint(new THREE.CylinderGeometry(0.035, 0.045, 1.3, 5, 1), "#4a3a28", 0.08, 284), "wood");
    stake.translate(-1.2, 0.65, -1.9);
    f.push(stake);
    const hh = surf(paint(lathe([[0, 0], [0.15, 0], [0.18, 0.12], [0.17, 0.24], [0.12, 0.33], [0, 0.37]], 8), "#8e9aaa", 0.08, 285), "metal");
    hh.translate(-1.2, 1.3, -1.9);
    f.push(hh);
    const slit = surf(paint(new THREE.BoxGeometry(0.16, 0.03, 0.04), "#58e0ff", 0.02, 286), [1, 0, 2.4] as const);
    slit.translate(-1.2, 1.5, -1.76);
    f.push(slit);
    const mt = new THREE.Matrix4().makeRotationY(-c.tentA + Math.PI / 2).setPosition(tx, gy(tx, tz), tz);
    for (const q of f) parts.push(q.applyMatrix4(mt));
    return merge(parts);
  }
  if (c.kind === "dunejackal") {
    // desert camp: a striped cloth canopy on four poles, clay jars, crates, a saddle blanket, a small cactus, sand-coloured stones
    const tx = Math.cos(c.tentA) * 4.6, tz = Math.sin(c.tentA) * 4.6;
    const f: THREE.BufferGeometry[] = [];
    for (const [px, pz] of [[-1.4, -1.0], [1.4, -1.0], [-1.4, 1.0], [1.4, 1.0]]) {
      const pole = surf(paint(new THREE.CylinderGeometry(0.05, 0.06, pz < 0 ? 2.5 : 1.8, 6, 1), "#7a5a30", 0.1, 190), "wood");
      pole.translate(px!, pz! < 0 ? 1.25 : 0.9, pz!);
      f.push(pole);
    }
    const canopy = surf(bandPaint(new THREE.BoxGeometry(3.2, 0.05, 2.5, 8, 1, 2), "#f0e2bc", "#2f6fe0", 0, 0.5, 0.5, 191), "cloth");
    canopy.rotateX(0.3);
    canopy.translate(0, 2.15, 0);
    f.push(canopy);
    const fringe = surf(bandPaint(new THREE.BoxGeometry(3.2, 0.2, 0.03, 8, 1, 1), "#f0e2bc", "#2f6fe0", 0, 0.5, 0.5, 192), "cloth");
    fringe.translate(0, 1.93, -1.28);
    f.push(fringe);
    const rug = surf(bandPaint(new THREE.BoxGeometry(2.4, 0.03, 1.6, 6, 1, 1), "#c8402e", "#e8c860", 0, 0.4, 0.3, 193), "cloth");
    rug.translate(0, 0.03, 0);
    f.push(rug);
    for (let i = 0; i < 3; i++) {
      const jar = surf(paint(lathe([[0, 0], [0.2, 0.03], [0.26, 0.22], [0.2, 0.42], [0.12, 0.5], [0.14, 0.58]], 9), i === 1 ? "#a8553a" : "#c47a4a", 0.1, 194 + i), "stone");
      jar.translate(-2.0 + i * 0.5, 0, 1.4 - (i % 2) * 0.3);
      f.push(jar);
    }
    for (let i = 0; i < 2; i++) {
      const crate = surf(paint(new THREE.BoxGeometry(0.6, 0.5, 0.6), "#8a6a3a", 0.12, 198 + i), "wood");
      crate.translate(1.9 + i * 0.4, 0.25 + i * 0.5, 1.2 - i * 0.1);
      f.push(crate);
    }
    // saguaro: a ribbed rounded trunk with a dome top and two up-turned arms that leave sideways and curve up
    const gcol = "#4f8f48", gdk = "#3c7438";
    const trunk = surf(paint2(lathe([[0, 0], [0.2, 0.0], [0.23, 0.15], [0.22, 1.0], [0.19, 1.65], [0.1, 1.95], [0, 2.02]], 10), gdk, gcol, 0.0, 2.0, 202), "cloth");
    trunk.translate(-2.6, 0, -1.8);
    f.push(trunk);
    for (let rI = 0; rI < 5; rI++) {
      const ra = (rI / 5) * Math.PI * 2;
      const rib = surf(paint(new THREE.CylinderGeometry(0.018, 0.022, 1.7, 4, 1), gdk, 0.04, 203 + rI), "cloth");
      rib.translate(-2.6 + Math.cos(ra) * 0.2, 0.9, -1.8 + Math.sin(ra) * 0.2);
      f.push(rib);
    }
    for (const [sd, h, up] of [[1, 0.85, 0.7], [-1, 1.15, 0.55]] as const) {
      const elbow = surf(paint2(lathe([[0, 0], [0.11, 0.0], [0.13, 0.1], [0.13, 0.35], [0.12, 0.55], [0.06, up + 0.0], [0, up + 0.06]], 8), gdk, gcol, 0.0, up, 210 + sd), "cloth");
      elbow.translate(-2.6 + sd * 0.55, h + 0.2, -1.8);
      const bridge = surf(paint(new THREE.CylinderGeometry(0.1, 0.11, 0.42, 8, 1), gcol, 0.06, 212 + sd), "cloth");
      bridge.rotateZ(Math.PI / 2);
      bridge.translate(-2.6 + sd * 0.3, h + 0.2, -1.8);
      const knee = surf(paint(blob(0.12, 0.12, 0.12, 214 + sd, 0, 7, 5), gcol, 0.06, 214 + sd), "cloth");
      knee.translate(-2.6 + sd * 0.53, h + 0.2, -1.8);
      f.push(elbow, bridge, knee);
    }
    for (let i = 0; i < 4; i++) {
      const st = surf(paint(blob(0.3 + (i % 2) * 0.15, 0.18, 0.26, 204 + i, 0.2), "#c8aa78", 0.1, 204 + i), "stone");
      st.translate(2.6 - i * 0.7, 0.1, -2.0 - (i % 2) * 0.5);
      f.push(st);
    }
    const mt = new THREE.Matrix4().makeRotationY(-c.tentA + Math.PI / 2).setPosition(tx, gy(tx, tz), tz);
    for (const q of f) parts.push(q.applyMatrix4(mt));
    return merge(parts);
  }
  if (c.kind === "thornkin") {
    // forest camp: a leafy branch teepee, glowing-cap mushrooms, seed pods and a woven basket
    const tx = Math.cos(c.tentA) * 4.4, tz = Math.sin(c.tentA) * 4.4;
    const f: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pole = surf(paint(new THREE.CylinderGeometry(0.03, 0.05, 2.3, 5, 1), "#4a3420", 0.12, 80 + i), "wood");
      pole.translate(0, 1.15, 0);
      pole.rotateZ(0.42);
      pole.rotateY(a);
      pole.translate(Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55);
      f.push(pole);
      const lf = surf(paint(petal(0.5, 1.1, 0.12, 4), i % 2 ? "#4f8a30" : "#6aa83c", 0.14, 90 + i), [0.8, 0, 0] as const);
      lf.rotateX(-0.3);
      lf.rotateY(a + 0.5);
      lf.translate(Math.cos(a + 0.5) * 0.7, 0.35, -Math.sin(a + 0.5) * 0.7);
      f.push(lf);
    }
    const mound = surf(paint(blob(0.9, 0.12, 0.9, 99, 0.1), "#3f5a28", 0.12, 99), [0.9, 0, 0] as const);
    mound.translate(0, 0.05, 0);
    f.push(mound);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.7 + 0.4, d = 1.6 + (i % 3) * 0.35;
      const stem = surf(paint(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 5, 1), "#e8e0c8", 0.05, 100 + i), "cloth");
      stem.translate(Math.cos(a) * d + 1.2, 0.14, Math.sin(a) * d);
      const cap = surf(paint(blob(0.15, 0.08, 0.15, 104 + i, 0.05), i % 2 ? "#d86a3a" : "#e8b84a", 0.06, 104 + i), [0.7, 0, 0.5] as const);
      cap.translate(Math.cos(a) * d + 1.2, 0.3, Math.sin(a) * d);
      f.push(stem, cap);
    }
    for (let i = 0; i < 3; i++) {
      const pod = surf(paint(blob(0.12, 0.17, 0.12, 110 + i, 0.12), "#7a5a2a", 0.1, 110 + i), "wood");
      pod.translate(-1.3 + i * 0.28, 0.17, 1.4 + (i % 2) * 0.3);
      f.push(pod);
    }
    const basket = surf(paint(lathe([[0, 0], [0.22, 0.02], [0.3, 0.2], [0.26, 0.34]], 8), "#8a6a3a", 0.12, 115), "wood");
    basket.translate(1.1, 0, -1.2);
    f.push(basket);
    const mt = new THREE.Matrix4().makeRotationY(-c.tentA + Math.PI / 2).setPosition(tx, gy(tx, tz), tz);
    for (const q of f) parts.push(q.applyMatrix4(mt));
    return merge(parts);
  }
  // lean-to: two posts, a ridge pole and a sloped patched hide, behind the seats
  const tx = Math.cos(c.tentA) * 4.6, tz = Math.sin(c.tentA) * 4.6;
  const lean = new THREE.Group();
  const g: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const post = surf(paint(new THREE.CylinderGeometry(0.07, 0.08, 2.1, 6, 1), "#5a3e24", 0.1, 70), "wood");
    post.translate(s * 1.3, 1.05, 0.7);
    g.push(post);
  }
  const ridge = surf(paint(new THREE.CylinderGeometry(0.06, 0.06, 2.9, 6, 1), "#5a3e24", 0.1, 71), "wood");
  ridge.rotateZ(Math.PI / 2);
  ridge.translate(0, 2.05, 0.7);
  g.push(ridge);
  const hide = surf(paint(new THREE.BoxGeometry(2.8, 0.05, 2.5, 4, 1, 4), "#8a6440", 0.16, 72), "leather");
  hide.rotateX(-0.72);
  hide.translate(0, 1.15, -0.25);
  g.push(hide);
  const patchA = surf(paint(new THREE.BoxGeometry(0.6, 0.06, 0.5), "#6a4a30", 0.1, 73), "leather");
  patchA.rotateX(-0.72);
  patchA.translate(0.5, 1.3, -0.05);
  g.push(patchA);
  const bed = surf(paint(blob(0.9, 0.08, 0.5, 74, 0.08), "#7a2e22", 0.1, 74), "cloth");
  bed.translate(-0.3, 0.06, -0.2);
  g.push(bed);
  const crate = surf(paint(new THREE.BoxGeometry(0.55, 0.45, 0.55), "#7a5634", 0.14, 75), "wood");
  crate.translate(1.0, 0.22, 0.2);
  g.push(crate);
  const pot = surf(paint(lathe([[0, 0], [0.2, 0.02], [0.24, 0.16], [0.18, 0.3], [0.2, 0.34]], 8), "#3a3634", 0.08, 76), "metal");
  pot.translate(-1.0, 0, 0.5);
  g.push(pot);
  const m = new THREE.Matrix4().makeRotationY(-c.tentA + Math.PI / 2).setPosition(tx, gy(tx, tz), tz);
  for (const q of g) parts.push(q.applyMatrix4(m));
  void lean;
  return merge(parts);
}

function CampProps({ c }: { c: Camp }) {
  const geo = useMemo(() => campGeo(c), [c]);
  const y = heightAt(c.x, c.z);
  return (
    <group position={[c.x, y, c.z]} name={"camp-" + c.id}>
      <mesh geometry={geo} material={FOE_MAT} receiveShadow castShadow />
      <group position={[0, 0.08, 0]}>
        <Flame scale={0.85} light={false} />
      </group>
    </group>
  );
}

/** Run 483 ROCK_THROW: one shared lumpy rock geometry for every thrown rock. */
type Rock = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number };
const BOW_GEO = (() => {
  // NUM-165: simple curved bow (arc + string) held by archer soldiers
  const arc = new THREE.TorusGeometry(0.55, 0.035, 5, 14, Math.PI * 1.15);
  arc.rotateZ(-Math.PI * 0.575);
  arc.rotateY(-Math.PI / 2); // belly of the bow faces +z (forward)
  const str = new THREE.CylinderGeometry(0.008, 0.008, 1.07, 4);
  str.translate(0, 0, -0.128); // joins the arc's two ends
  return merge([arc, str]);
})();
const ARROW_GEO = (() => {
  const shaft = new THREE.CylinderGeometry(0.018, 0.018, 0.8, 5);
  shaft.rotateX(Math.PI / 2);
  const tip = new THREE.ConeGeometry(0.045, 0.14, 5);
  tip.rotateX(Math.PI / 2);
  tip.translate(0, 0, 0.46);
  const g = merge([shaft, tip]);
  // NUM-165: bigger, and painted pale wood with a bright tip so the arrow reads in flight against the purple archer
  g.scale(1.9, 1.9, 1.6);
  const n = g.getAttribute("position").count;
  const col = new Float32Array(n * 3), pbr = new Float32Array(n * 3);
  const wood = new THREE.Color("#f3dfa6"), head = new THREE.Color("#fff6dc");
  const pos = g.getAttribute("position");
  for (let i = 0; i < n; i++) {
    const c = pos.getZ(i) > 0.62 ? head : wood;
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    pbr[i * 3] = 0.8; pbr[i * 3 + 1] = 0; pbr[i * 3 + 2] = 0.15;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("pbr", new THREE.BufferAttribute(pbr, 3));
  return g;
})();
const ROCK_GEO = (() => {
  const g = new THREE.DodecahedronGeometry(0.17, 0);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const k = 0.85 + 0.3 * Math.abs(Math.sin(pos.getX(i) * 31 + pos.getY(i) * 17 + pos.getZ(i) * 23));
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * 0.85, pos.getZ(i) * k);
  }
  g.computeVertexNormals();
  const n = pos.count;
  const col = new Float32Array(n * 3), pbr = new Float32Array(n * 3);
  const c = new THREE.Color("#7d756c");
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; pbr[i * 3] = 0.9; pbr[i * 3 + 1] = 0; pbr[i * 3 + 2] = 0; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("pbr", new THREE.BufferAttribute(pbr, 3));
  return g;
})();
const _rockM = new THREE.Matrix4(), _rockP = new THREE.Vector3(), _rockQ = new THREE.Quaternion(), _rockE = new THREE.Euler(), _rockS = new THREE.Vector3();
const _arrowFwd = new THREE.Vector3(0, 0, 1), _arrowDir = new THREE.Vector3();

function GroundWeaponView({ w }: { w: GroundWeapon }) {
  const g = useRef<THREE.Group>(null);
  const geo = useMemo(() => weaponModel(w.id).geo, [w.id]);
  useFrame(({ clock }) => {
    if (!g.current) return;
    g.current.position.set(w.x, heightAt(w.x, w.z) + 0.12 + Math.sin(clock.elapsedTime * 2 + w.t) * 0.03, w.z);
  });
  return (
    <group ref={g}>
      <group rotation={[Math.PI / 2, 0, w.yaw]}>
        <mesh geometry={geo} material={FOE_MAT} castShadow />
      </group>
      {w.gear && GEAR[w.gear]?.glow ? (
        // Run 503: a legendary lying on the ground glows softly in its colour
        <mesh position={[0, 0.1, 0]} scale={[0.75, 0.3, 0.75]}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshBasicMaterial color={GEAR[w.gear]!.glow} transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ) : null}
    </group>
  );
}

export const soldierStats = { alerts: 0, hurt: 0, blockedByHero: 0, guards: 0, struck: 0, defeated: 0, gaveUp: 0, picked: 0, rolls: 0, taunts: 0, searches: 0 };

export function Soldiers() {
  const { scene } = useThree();
  const camps = useMemo<CampRt[]>(
    () =>
      CAMPS.map((camp, ci) => ({
        camp,
        active: false,
        units: camp.tiers.map((_, i) => {
          const seed = ci * 10 + i + 1.37;
          return { s: makeSoldier(camp, i, seed), root: null, p: {}, mat: soldierMat(), flash: 0, trail: new SwipeTrail("#ffc878"), goneT: 0, seed };
        }),
      })),
    [],
  );
  const dust = useMemo(() => new DustPool(), []);
  /** Run 506 LAZY_CAMPS (iPad memory): a camp's soldier models (about 2-3 MB each) mount only when the hero comes
   * within MODEL_R (a bit before ACTIVE_R, where they start being drawn) and unmount again past MODEL_R + 24. */
  const [near, setNear] = useState<boolean[]>(() => CAMPS.map((c) => Math.hypot(c.x - live.x, c.z - live.z) < MODEL_R));
  const nearRef = useRef(near);
  useFrame(() => {
    const cur = nearRef.current;
    let next: boolean[] | null = null;
    for (let i = 0; i < camps.length; i++) {
      const c = camps[i]!.camp;
      const dc = Math.hypot(c.x - live.x, c.z - live.z);
      const want = cur[i] ? dc < MODEL_R + 24 : dc < MODEL_R;
      if (want !== cur[i]) {
        next ??= cur.slice();
        next[i] = want;
      }
    }
    if (next) {
      nearRef.current = next;
      setNear(next);
    }
  });
  const [ground, setGround] = useState<GroundWeapon[]>([]);
  const [legends, setLegends] = useState<GroundWeapon[]>([]);
  const legendKey = useRef("");
  /** Run 483 LAID_WEAPONS: weapons lying beside sitting soldiers (drawn like dropped weapons). */
  const [laid, setLaid] = useState<GroundWeapon[]>([]);
  const laidKey = useRef("");
  /** Run 483 ROCK_THROW: rocks in flight (plain data + one instanced mesh, iPad-cheap). */
  const rocks = useRef<Rock[]>([]);
  const rockMesh = useRef<THREE.InstancedMesh>(null);
  /** NUM-165: archer arrows in flight (plain data + one instanced mesh). */
  const foeArrows = useRef<ArcherArrow[]>([]);
  const patrol = useRef(makePatrol(1));
  const patrolHome = useRef<{ x: number; z: number } | null>(null);
  const arrowMesh = useRef<THREE.InstancedMesh>(null);
  const groundRef = useRef<GroundWeapon[]>([]);
  groundRef.current = ground;
  const told = useRef(false);
  /** Run 477: soldier loot on the ground (drop id -> position), to play the loot pickup sound when the hero takes it. */
  const lootWatch = useRef(new Map<string, { x: number; z: number }>());
  const last = useRef({ x: live.x, z: live.z, noise: 0 });
  useEffect(() => {
    scene.add(dust.points);
    const w = window as unknown as { __soldiers?: unknown };
    w.__soldiers = { camps, stats: soldierStats, dust };
    soldierRegistry.camps = camps as unknown as typeof soldierRegistry.camps;
    // NUM-165: a loaded game starts with no village visit; the visitor (and anyone villagers had just beaten) is back at camp.
    const resetScare = (killed: Set<string>) => {
      patrol.current = makePatrol(1);
      patrolHome.current = null;
      for (const c of camps) c.units.forEach((u, i) => {
        const visitor = c.camp.id === "vp1" && i === 0;
        if (visitor || killed.has(u.s.id)) {
          Object.assign(u.s, makeSoldier(c.camp, i, u.seed));
          u.goneT = 0;
          delete live.foeTrack[lockId(u.s)];
          sneakFoes.delete(u.s.id);
        }
        delete u.s.villagerHold;
      });
    };
    villagerReload.hooks.add(resetScare);
    publishSoldierCamps(camps); // Run 515 ENEMY_MUSIC: the music check reads which soldiers are alerted
    return () => {
      villagerReload.hooks.delete(resetScare);
      scene.remove(dust.points);
      delete w.__soldiers;
      publishSoldierCamps(null);
      for (const c of camps) for (const u of c.units) { delete live.foeTrack[lockId(u.s)]; sneakFoes.delete(u.s.id); }
    };
  }, [camps, dust, scene]);

  useFrame(({ camera, clock }, raw) => {
    const real = Math.min(0.05, raw);
    const dt = real; // NUM-96 Slow-Mo V2: raw is the shared clock delta, already scaled by live.timeScale (no double-scaling)
    const t = clock.elapsedTime;
    dust.step(dt);
    const frozen = live.paused || Boolean(live.cine) || Boolean(live.house) || Boolean(live.dungeon);
    const gs = useGame.getState();
    const gy = heightAt(live.x, live.z);
    // hero noise: how fast he moves (crouch-walking is quiet), sword swings are loud
    const sp = Math.hypot(live.x - last.current.x, live.z - last.current.z) / Math.max(1e-3, real);
    last.current.x = live.x;
    last.current.z = live.z;
    const want = Math.min(1, sp / 7) + (live.swinging ? 0.5 : 0);
    last.current.noise += (Math.min(1, want) - last.current.noise) * Math.min(1, real * 6);
    const alive = gs.hp > 0 && !live.passedOut;
    for (const c of camps) {
      const dc = Math.hypot(c.camp.x - live.x, c.camp.z - live.z);
      // Run 515 LONG_CHASE: a camp whose soldiers are still out chasing / walking home stays awake past ACTIVE_R
      const out = c.active && dc < MODEL_R + 18 && c.units.some((u) => !isDead(u.s) && u.s.st !== "sit" && u.s.st !== "sleep");
      const act = (dc < ACTIVE_R || out) && !live.house && !live.dungeon;
      if (!act) {
        if (c.active) {
          // walked away: the camp settles back down round its fire
          for (const u of c.units) {
            delete live.foeTrack[lockId(u.s)];
            sneakFoes.delete(u.s.id); // Run 557
            if (!isDead(u.s)) Object.assign(u.s, makeSoldier(c.camp, c.units.indexOf(u), u.seed));
          }
        }
        c.active = false;
        for (const u of c.units) {
          if (u.root) u.root.visible = false;
          if (u.s.st === "gone") {
            u.goneT += dt;
            if (u.goneT > RESPAWN_S && dc > ACTIVE_R + 8) {
              Object.assign(u.s, makeSoldier(c.camp, c.units.indexOf(u), u.seed + u.goneT));
              u.goneT = 0;
            }
          }
        }
        continue;
      }
      c.active = true;
      if (!frozen) {
        const hero: SoldierHero = {
          x: live.x,
          z: live.z,
          y: Math.max(0, live.y - gy),
          noise: last.current.noise,
          crouch: Boolean(live.crouch),
          shieldBlocks: false,
          slash: live.slash && !live.mounted ? { x: live.slash.x, z: live.slash.z, r: live.slash.r ?? 2 } : null,
          shot: 0,
          power: live.spinning ? 1 : live.swingKind >= 2 ? 0.5 : 0,
          // Run 502 LAST_HITS: checked before the hit wears the sword; Run 503: times the held gear's attack
          dmgMult: swordHitMult() * gearAttackMult(),
          spin: Boolean(live.spinning),
          alive,
          swinging: Boolean(live.swinging),
          slam: Boolean(live.jumpAtk) && !live.sneakStrike, // Run 557
          meleeId: live.swinging && !live.spinning ? currentMeleeId() : undefined,
        };
        // per-soldier inputs (shield facing, arrows) differ, so step the camp with a per-soldier hero view
        const list = c.units.map((u) => u.s);
        const views = new Map<Soldier, SoldierHero>();
        const shotIds = new Set<string>(); // NUM-111: soldiers hit by an arrow this frame (spark burst on arrow hits)
        for (const u of c.units) {
          const s = u.s;
          if (isDead(s)) continue;
          let shot = 0;
          for (let i = live.arrows.length - 1; i >= 0; i--) {
            const a = live.arrows[i]!;
            if (Math.hypot(a.x - s.x, a.z - s.z) < 0.85 && Math.abs(a.y - (heightAt(s.x, s.z) + 1.0)) < 1.0) {
              live.arrows.splice(i, 1);
              // Run 488 ARCHERY: a metal shield held up in front turns a hero arrow away (it drops to the ground to pick up)
              if (a.kind === "arrow" && metalShieldStops(s, a.vx, a.vz)) {
                bounceArrow(a, Math.sin(s.yaw), Math.cos(s.yaw));
                break;
              }
              shot = 2 * (a.dmg ?? 1); // Run 503: bow gear damage
              shotIds.add(s.id);
              break;
            }
          }
          // Run 503: Dragon's Bane hits giants three times as hard; Shadowfang hides him (no line of sight)
          // NUM-129 (Kal): camp soldiers do not notice a hero gliding / falling high overhead.
          const aloft = Boolean(live.balloonRide || live.zipping || live.cheatFly || live.dragonRide || heroAloftForFoe(live.y, heightAt(s.x, s.z), Boolean(live.gliding)));
          const bane = live.holding === "sword" && GEAR[meleeGear() ?? ""]?.power === "dragon" && s.variant === "giant" ? 3 : 1;
          views.set(s, { ...hero, aloft, sneak: Boolean(live.sneakStrike) && live.sneakTargetId === s.id, shot, dmgMult: (hero.dmgMult ?? 1) * bane, shieldBlocks: Boolean(gs.hasShield) && live.shieldUp && shieldFacing(s.x, s.z), los: aloft || live.playT < live.shadowT ? false : unitSight(u, live.x, live.z, live.y, t) });
        }
        const evs = stepCampWith(list, dt, views, hero);
        // NUM-94: active camp soldiers can also hurt Player 2 independently in 2P split-screen (with invuln window).
        if (splitCoop.on && splitCoop.p2Synced && !splitCoop.ui.p2.dead && live.playT - splitCoop.p2HurtT > 1.4) {
          const p2 = splitCoop.p2;
          for (const u of c.units) {
            const s = u.s;
            if (isDead(s) || s.st !== "swing") continue;
            const d = Math.hypot(s.x - p2.x, s.z - p2.z);
            if (d < kindOf(s.kind).r * soldierScale(s) + 1.05 && Math.abs(p2.y - live.y) < 2.2) {
              splitCoop.p2HurtT = live.playT;
              damageSplit("p2", 2);
              sfx.hit();
              break;
            }
          }
        }
        // NUM-45 split-screen: Player 2's sword hits camp soldiers too (p2Slash is always null in 1-player).
        const s2 = splitCoop.p2Slash;
        if (s2) {
          const p2 = splitCoop.p2;
          c.units.forEach((u, i) => {
            const s = u.s;
            if (isDead(s)) return;
            const id = "sol-" + s.id;
            if (!p2SlashHits(s2, id, s.x, s.z, kindOf(s.kind).r * soldierScale(s), live.playT, splitCoop.p2FoeHitT)) return;
            const ev2 = hitSoldierFrom(s, p2.x, p2.z, 1 /* P2_SLASH.dmg: steel damage */);
            if (!ev2.length) return;
            if (ev2.some((e) => e.k === "struck")) splitCoop.p2Hits += 1;
            (evs[i] ??= []).push(...ev2.map((e) => (e.k === "struck" ? { ...e, byP2: true } : e)));
          });
        }
        // Run 515: each soldier's own voice pitch, so a camp never sounds like one recording
        c.units.forEach((u, i) => {
          const s = u.s;
          // a sleeper snores softly every few seconds (only heard up close)
          if (s.st === "sleep" && live.playT - (u.snoreT ?? -9) > 3.4 + (u.seed % 1) * 1.2) {
            u.snoreT = live.playT;
            foeClip(soundsOf(s.kind).snore, s.x, s.z, 0.45);
          }
          for (const e of evs[i] ?? []) {
            if (e.k === "alert" || e.k === "called") {
              soldierStats.alerts++;
              // Run 515 (Kal t1438u): each kind shouts with its own voice, each soldier at its own pitch; campmates who
              // were called in only sometimes shout, so they don't all yell the same thing at once
              if (e.k === "alert" || Math.random() < 0.4) foeVoice(u, soundsOf(s.kind).alert, 0.75);
              if (!told.current) {
                told.current = true;
                if (!live.hint) live.hint = kindOf(s.kind).tip;
              }
            } else if (e.k === "windup") foeClip(soundsOf(s.kind).windup, s.x, s.z, 0.7, s.tier === 2 ? 0.9 : 1);
            else if (e.k === "swing") foeClip(soundsOf(s.kind).swing, s.x, s.z, 0.8, 0.92 + s.tier * 0.04);
            else if (e.k === "hurtHero") {
              soldierStats.hurt++;
              gs.hurtField(e.n, false, { x: e.fromX, z: e.fromZ });
            } else if (e.k === "dig") {
              foeClip("rock-dig", s.x, s.z, 0.8);
            } else if (e.k === "throwRock") {
              foeClip("rock-throw", s.x, s.z, 0.8);
              const sc = soldierScale(s);
              const sx = s.x + Math.sin(s.yaw) * 0.5 * sc, sz = s.z + Math.cos(s.yaw) * 0.5 * sc;
              const sy = heightAt(s.x, s.z) + 1.7 * sc;
              const ty = heightAt(e.tx, e.tz) + e.ty + 0.9;
              const dist = Math.hypot(e.tx - sx, e.tz - sz);
              const T = Math.max(0.45, Math.min(1.3, dist / 11));
              const g = 14;
              rocks.current.push({ x: sx, y: sy, z: sz, vx: (e.tx - sx) / T, vy: (ty - sy) / T + 0.5 * g * T, vz: (e.tz - sz) / T, t: 0 });
              if (rocks.current.length > 12) rocks.current.shift();
            } else if (e.k === "shootArrow") {
              // NUM-165: arrow leaves toward where the hero was at release
              foeClip("bow-release", s.x, s.z, 0.85); // NUM-165 stage 3A: bow release was silent
              const sc = soldierScale(s);
              const sx = s.x + Math.sin(s.yaw) * 0.5 * sc, sz = s.z + Math.cos(s.yaw) * 0.5 * sc;
              const sy = heightAt(s.x, s.z) + 1.35 * sc;
              const ty = heightAt(e.tx, e.tz) + e.ty + 1.0;
              foeArrows.current.push(makeArcherArrow(sx, sy, sz, e.tx, ty, e.tz));
              if (foeArrows.current.length > 12) foeArrows.current.shift();
            } else if (e.k === "blockedByHero") {
              soldierStats.blockedByHero++;
              sfx.block();
              heroShieldSpark((s.x + live.x) / 2, gy + 1.0, (s.z + live.z) / 2);
            } else if (e.k === "guard") {
              soldierStats.guards++;
              {
                const sh = kindOf(s.kind).shields[s.tier] ?? "wooden_shield";
                const n = 1 + Math.floor(Math.random() * 2);
                // Run 499 SIMPLE_SPARKS (NUM-42): a metal shield rings with the sword clang; wood keeps its wooden thud.
                const guardSound = soldierGuardSound(s.kind, sh);
                if (guardSound === "metal") foeClip("sword-clang", s.x, s.z, 0.95);
                else if (guardSound === "wood") foeClip("shield-wood-" + n, s.x, s.z, 0.9);
                else foeHitSfx(guardSound, false, hitDistance(s.x, s.z));
                // Run 499: wooden shield = tiny spark; metal shield = big bright burst.
                sparkAt(s.x + Math.sin(s.yaw) * 0.6, heightAt(s.x, s.z) + 1.0, s.z + Math.cos(s.yaw) * 0.6, 8, live.x - s.x, live.z - s.z, soldierGuardSound(s.kind, sh) === "metal" ? "metalShield" : "woodShield");
              }
            } else if (e.k === "struck") {
              soldierStats.struck++;
              {
                // Run 503 HERO_GEAR: legendary power on a sword hit (read before the hit wears the weapon)
                const pw = live.holding === "sword" ? (GEAR[meleeGear() ?? ""]?.power ?? null) : null;
                if (pw && !e.byP2) soldierPower(pw, s, list);
              }
              if (!e.byP2) wearHit(); // Run 488 DURABILITY (Player 2's hits never wear Player 1's sword)
              u.flash = 0.12;
              {
                const snd = soundsOf(s.kind);
                if (s.hp > 0 && live.playT - (u.voiceT ?? -9) > 0.6) {
                  u.voiceT = live.playT;
                  foeClip(snd.hurt, s.x, s.z, 0.6, 1 - s.tier * 0.05);
                }
              }
              live.hitStop = Math.max(live.hitStop, 0.05);
              {
                // NUM-111 (Kal): way bigger, sparkier hits; strong / finishing blows and arrow hits get the heavy burst
                const died = (evs[i] ?? []).some((x) => x.k === "died");
                const heavy = Boolean(e.strong) || died || shotIds.has(s.id) || Boolean(live.sneakStrike && live.slash);
                sparkAt(s.x - Math.sin(s.yaw) * 0.1, heightAt(s.x, s.z) + 1.0, s.z, heavy ? 22 : 12, s.x - live.x, s.z - live.z, heavy ? "heavy" : "hit");
                const heavySound = Boolean(e.strong) || died || Boolean(live.sneakStrike && live.slash);
                foeHitSfx(soldierHitSound(s.kind, e.front ?? true), heavySound, hitDistance(s.x, s.z));
              }
              if (e.strong || (live.sneakStrike && live.slash) || (evs[i] ?? []).some((x) => x.k === "died")) {
                live.trauma = Math.min(1, live.trauma + 0.3);
                if (live.sneakStrike) {
                  live.hitStop = Math.max(live.hitStop, 0.11);
                  sparkAt(s.x, heightAt(s.x, s.z) + 1.2, s.z, 22, s.x - live.x, s.z - live.z, "heavy");
                  puffAt(s.x, s.z, heightAt(s.x, s.z) + 0.1, true);
                }
              }
            } else if (e.k === "tumbleLand") {
              // NUM-96 Slow-Mo V2: dust puff as the launched enemy hits the ground and starts rolling
              puffAt(s.x, s.z, heightAt(s.x, s.z) + 0.1, true);
            } else if (e.k === "died") {
              soldierStats.defeated++;
              // Run 477: each kind's own defeat sound (falls back to the shared one)
              const down = DOWN_SOUNDS[s.kind];
              if (down) foeClip(down, s.x, s.z, 0.95, s.variant === "giant" ? 0.78 : 1);
              else sfx.foeDown();
              if (s.kind === "hollowknight") foeClip("hk-break", s.x, s.z, 1);
            } else if (e.k === "crumble") {
              if (u.root) {
                // wind blows the dust away from the hero
                const wx = s.x - live.x, wz = s.z - live.z;
                const wl = Math.hypot(wx, wz) || 1;
                // NUM-155: purple cloud burst with the low bomb boom instead of the dust
                spawnShadowCloud(s.x, heightAt(s.x, s.z) + 0.8, s.z, 1.1 * soldierScale(s));
                try { foeDeathBoom(s.x, s.z); } catch { /* ignore */ } // NUM-165 stage 3A: recorded boom, no rumble
                u.root.visible = false;
              }
              const y = heightAt(s.x, s.z);
              puffAt(s.x, s.z, y + 0.3, true);
              // NUM-165 stage 2: an enemy beaten by a villager drops nothing (no free loot, no quest credit)
              const byVillager = villagerKills.has(s.id);
              villagerKills.delete(s.id);
              const drop = byVillager ? { extra: null, coins: 0, weapon: null } as unknown as ReturnType<typeof rollSoldierDrop> : rollSoldierDrop(s, Math.random(), Math.random());
              const stamp = live.playT.toFixed(2);
              if (!byVillager) live.drops.push({ id: "rb-" + s.id + "-m-" + stamp, kind: soldierPart(s.kind, Math.random()), x: s.x + 0.4, z: s.z, y: 0.55, n: 1 });
              if (drop.extra === "heart") live.drops.push({ id: "rb-" + s.id + "-h-" + stamp, kind: "heart", x: s.x - 0.4, z: s.z + 0.3, y: 0.55, n: 1 });
              if (drop.extra === "coin") live.drops.push({ id: "rb-" + s.id + "-c-" + stamp, kind: "coin", x: s.x - 0.3, z: s.z - 0.4, y: 0.55, n: drop.coins });
              if (drop.weapon && s.armed) {
                // Run 503: never the Ice Shard Bow (Kal): a Frostmaw drops its Frost Spear instead
                const wid: FoeWeaponId = drop.weapon === "ice_shard_bow" ? "frost_spear" : drop.weapon;
                const gw: GroundWeapon = { key: s.id + stamp, id: wid, x: s.x + Math.sin(s.yaw) * 0.9, z: s.z + Math.cos(s.yaw) * 0.9, yaw: s.yaw, t: live.playT };
                setGround((g) => [...g, gw]);
              }
              // Run 503: golden and giant soldiers sometimes drop a legendary (one he doesn't have yet first)
              if (!byVillager && Math.random() < (s.variant ? RARE_DROP_CHANCE.variant : RARE_DROP_CHANCE.normal)) {
                const gid = pickRareDrop(useGame.getState().quests, Math.random());
                const gg = GEAR[gid]!;
                const lw: GroundWeapon = { key: s.id + stamp + "-leg", id: gg.model as FoeWeaponId, gear: gid, x: s.x - Math.sin(s.yaw) * 0.9, z: s.z - Math.cos(s.yaw) * 0.9, yaw: s.yaw + 1, t: live.playT };
                setGround((g) => [...g, lw]);
              }
            } else if (e.k === "gaveUp") soldierStats.gaveUp++;
            else if (e.k === "roll") { soldierStats.rolls++; foeClip(soundsOf(s.kind).roll, s.x, s.z, 0.75, 0.9 + Math.random() * 0.2); puffAt(s.x, s.z, heightAt(s.x, s.z) + 0.15, false); }
            else if (e.k === "hop") {
              foeClip(soundsOf(s.kind).hop, s.x, s.z, 0.5, 1.1);
              // NUM-111: jumpy forest goblins (Thornkin) boing softly when they hop nearby
              if (s.kind === "thornkin") hopBoingSfx(s.x, s.z, live.x, live.z, 0.24, 1.08);
            }
            else if (e.k === "taunt") { soldierStats.taunts++; foeVoice(u, soundsOf(s.kind).taunt, 0.9); }
            if (s.st === "taunt" && s.taunt === 0) live.foeTauntUntil = Math.max(live.foeTauntUntil, live.playT + (s.acted ? Math.max(0, s.t) : 0.3));
            else if (e.k === "cheer") { if (Math.random() < 0.6) foeVoice(u, soundsOf(s.kind).cheer, 0.6); }
            else if (e.k === "search") { soldierStats.searches++; const q = soundsOf(s.kind).search; if (q) foeVoice(u, q, 0.45); }
          }
        });
      }
      // draw
      for (const u of c.units) {
        const s = u.s;
        const g = u.root;
        if (!g) continue;
        const show = s.st !== "gone" && s.st !== "crumble";
        g.visible = show;
        if (!show) {
          delete live.foeTrack[lockId(s)];
          u.trail.step(dt);
          continue;
        }
        // Run 515 + NUM-96: hop arc (Cinderjaw lizards spring noticeably higher) + knockback air-pop arc (s.knockY)
        const hopMul = s.kind === "cinderjaw" ? 1.55 : s.kind === "thornkin" ? 1.35 : 1; // NUM-111: Thornkin hop high too
        const hopY = s.st === "hop" ? Math.sin(Math.min(1, s.age / HOP_S) * Math.PI) * 0.55 * hopMul * soldierScale(s) : 0;
        g.position.set(s.x, heightAt(s.x, s.z) + hopY + s.knockY, s.z);
        g.rotation.y = s.yaw;
        pose(u, t);
        u.flash = Math.max(0, u.flash - real);
        const charK = 0 * (s.st === "char" ? smooth(s.age / (CHAR_S * 0.8)) : s.st === "fall" ? smooth((s.age - FALL_S * 0.55) / (FALL_S * 0.45)) * 0.35 : 0) * (s.kind === "hollowknight" ? 0.55 : 1);
        u.mat.color.copy(WHITE).lerp(BLACK, charK);
        u.mat.emissive.setScalar(u.flash > 0 ? 1 : 0);
        u.mat.emissiveIntensity = u.flash > 0 ? 0.55 : 1;
        if (u.fur) {
          // Run 557 FUR_TUFTS: sway with time, faster and wider while moving / rolling
          u.fur.u.t.value = t + u.seed;
          const mv = Math.min(1, s.spd / 3);
          u.fur.u.sway.value = 0.35 + mv * 1.1 + (s.st === "roll" ? 1.2 : 0) + Math.abs(Math.sin(t * 1.7 + u.seed)) * 0.15;
          u.fur.mat.color.copy(u.mat.color);
          u.fur.mat.emissive.copy(u.mat.emissive);
          u.fur.mat.emissiveIntensity = u.mat.emissiveIntensity;
        }
        // awareness badge: "?" filling red, then "!" for a moment
        const b = u.p.badge;
        if (b) {
          const bang = s.alerted && s.alertAge < 1.3 && !isDead(s);
          const q = !s.alerted && s.meter > 0.02 && !isDead(s);
          b.visible = bang || q;
          if (b.visible) {
            const tex = badgeTextures()[badgeIndex(s.meter, bang)]!;
            const m = b.material as THREE.SpriteMaterial;
            if (m.map !== tex) {
              m.map = tex;
              m.needsUpdate = true;
            }
            const pop = bang ? 1 + Math.max(0, 0.35 - s.alertAge) * 1.4 : 1;
            b.scale.set(0.38 * pop, 0.57 * pop, 1);
            b.position.y = rigFor(s).height * soldierScale(s) + (s.st === "sit" || s.st === "sleep" ? 0.25 : 0.6);
          }
        }
        // health bar once it's been hit; hides when it gives up
        const bar = u.p.bar;
        if (bar) {
          bar.visible = s.engaged && !isDead(s);
          if (bar.visible) {
            bar.quaternion.copy(camera.quaternion);
            // the bar's parent turns with the soldier: undo it
            bar.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -s.yaw));
            const f = Math.max(0.001, s.hp / s.maxHp);
            if (u.p.barFill) {
              u.p.barFill.scale.x = f;
              u.p.barFill.position.x = -0.43 + 0.43 * f;
            }
          }
        }
        // swipe trail along the weapon during the swing
        if (u.p.weapon && (s.st === "swing" || (s.st === "recover" && s.age < 0.06))) {
          const len = weaponModel(s.weapon).len;
          u.p.weapon.localToWorld(v1.set(0, len * 0.45, 0));
          u.p.weapon.localToWorld(v2.set(0, len, 0));
          u.trail.push(v1, v2);
        }
        u.trail.step(dt);
        // Run 557 SNEAK_STRIKE: publish who is unaware / sleeping so the attack button can pick a sneak strike
        if (!isDead(s)) sneakFoes.set(s.id, { id: s.id, x: s.x, z: s.z, unaware: soldierUnaware(s), dead: false });
        else sneakFoes.delete(s.id);
        if (!isDead(s) && Math.hypot(s.x - live.x, s.z - live.z) < TRACK_R) {
          live.foeTrack[lockId(s)] = { x: s.x, z: s.z };
          live.foeHp[lockId(s)] = s.hp;
        } else delete live.foeTrack[lockId(s)];
      }
    }
    // NUM-165 stage 2: vp1 patrol. Now and then one weak Rustback walks from its camp to the village edge, stays a
    // short while, then walks back. It walks by moving its "seat" and letting the normal walk-home state carry it.
    {
      const pc = camps.find((c) => c.camp.id === "vp1");
      const u = pc?.units[0];
      if (pc && u) {
        const ps = patrol.current;
        const s = u.s;
        const blocked = frozen || Boolean(live.talking) || Boolean(live.storybook);
        const gone = isDead(s) || s.st === "gone";
        const home = patrolHome.current;
        const tgt = ps.phase === "back" ? home : PATROL_SPOT;
        const arrived = tgt ? Math.hypot(s.x - tgt.x, s.z - tgt.z) < 1.5 : false;
        const before = ps.phase;
        const phase = pc.active ? stepPatrol(ps, dt, blocked, arrived, gone) : ps.phase;
        if (!gone && !s.alerted && pc.active) {
          if (phase === "out" || phase === "back") {
            if (!home) patrolHome.current = { x: s.seatX, z: s.seatZ };
            const goal = phase === "out" ? PATROL_SPOT : patrolHome.current!;
            if (Math.hypot(s.seatX - goal.x, s.seatZ - goal.z) > 0.1) { s.seatX = goal.x; s.seatZ = goal.z; }
            if (s.st === "sit" || s.st === "rise") { s.st = "home"; s.t = 0; }
          } else if (phase === "wait" && before === "back" && patrolHome.current) {
            s.seatX = patrolHome.current.x; s.seatZ = patrolHome.current.z;
          }
        }
        if (gone && patrolHome.current) { /* respawn uses the camp seat from makeSoldier */ }
      }
    }
    // Run 477: loot pickup sound when a soldier drop (id "rb-...") is taken by the hero
    {
      const seen = lootWatch.current;
      const now = new Set<string>();
      for (const d of live.drops) if (typeof d.id === "string" && d.id.startsWith("rb-")) { now.add(d.id); seen.set(d.id, { x: d.x, z: d.z }); }
      for (const [id, pos] of seen) if (!now.has(id)) {
        seen.delete(id);
        if (Math.hypot(pos.x - live.x, pos.z - live.z) < 1.6) playClip("loot-pick", 0.8, { rate: 0.96 + Math.random() * 0.08 });
      }
    }
    // NUM-165 ARCHERS: fly arrows straight to the aimed spot; hit the hero only if he is still there
    {
      const as = foeArrows.current;
      const gs3 = useGame.getState();
      for (let i = as.length - 1; i >= 0; i--) {
        const a = as[i]!;
        a.t += dt;
        a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
        if (arrowHitsHero(a, { x: live.x, y: live.y, z: live.z })) {
          gs3.hurtField(ARCHER_DMG, false, { x: a.x, z: a.z });
          as.splice(i, 1);
          continue;
        }
        if (a.t >= a.T + 0.05 || a.y <= heightAt(a.x, a.z) + 0.05) {
          sparkAt(a.x, Math.max(a.y, heightAt(a.x, a.z) + 0.1), a.z, 3);
          as.splice(i, 1);
        }
      }
      const am = arrowMesh.current;
      if (am) {
        for (let i = 0; i < 12; i++) {
          const a = as[i];
          if (a) {
            _rockP.set(a.x, a.y, a.z);
            _rockQ.setFromUnitVectors(_arrowFwd, _arrowDir.set(a.vx, a.vy, a.vz).normalize());
            _rockS.setScalar(1);
          } else {
            _rockP.set(0, -999, 0); _rockQ.identity(); _rockS.setScalar(0.0001);
          }
          _rockM.compose(_rockP, _rockQ, _rockS);
          am.setMatrixAt(i, _rockM);
        }
        am.instanceMatrix.needsUpdate = true;
      }
    }
    // Run 483 ROCK_THROW: fly the rocks in an arc; hit the hero for small damage, puff dust where they land
    {
      const rs = rocks.current;
      const gs2 = useGame.getState();
      for (let i = rs.length - 1; i >= 0; i--) {
        const r = rs[i]!;
        r.t += dt;
        r.vy -= 14 * dt;
        r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
        const heroD = Math.hypot(r.x - live.x, r.z - live.z);
        if (heroD < 0.75 && r.y > live.y + 0.2 && r.y < live.y + 1.9) {
          gs2.hurtField(ROCK_DMG, false, { x: r.x, z: r.z });
          foeClip("hit-rock", r.x, r.z, 0.7);
          rs.splice(i, 1);
          continue;
        }
        if (r.y <= heightAt(r.x, r.z) + 0.1 || r.t > 3) {
          sparkAt(r.x, heightAt(r.x, r.z) + 0.15, r.z, 5);
          foeClip("hit-rock", r.x, r.z, 0.35, 1.2);
          rs.splice(i, 1);
        }
      }
      const m = rockMesh.current;
      if (m) {
        for (let i = 0; i < 12; i++) {
          const r = rs[i];
          _rockM.compose(r ? _rockP.set(r.x, r.y, r.z) : _rockP.set(0, -999, 0), _rockQ.setFromEuler(_rockE.set(r ? r.t * 9 : 0, r ? r.t * 6 : 0, 0)), _rockS.setScalar(r ? 1 : 0.0001));
          m.setMatrixAt(i, _rockM);
        }
        m.instanceMatrix.needsUpdate = true;
      }
    }
    // Run 483 LAID_WEAPONS: show the weapons lying beside sitting soldiers; the hero can grab one before its owner does
    {
      const list: GroundWeapon[] = [];
      for (const c of camps) for (const u of c.units) {
        const s = u.s;
        if (s.laid && !isDead(s)) list.push({ key: "laid-" + s.id, id: s.weapon, x: s.laidX, z: s.laidZ, yaw: s.seatYaw + 1.4, t: -10 });
      }
      const key = list.map((w) => w.key).join(",");
      if (key !== laidKey.current) {
        laidKey.current = key;
        setLaid(list);
      }
      // NUM-80: press the action button to take it.
      if (!frozen) for (const w of list) {
        if (Math.hypot(w.x - live.x, w.z - live.z) < 1.7) {
          const lw = w;
          offerPickup({
            key: w.key, x: w.x, z: w.z, r: 1.7, verb: "Take",
            name: FOE_WEAPONS[w.id === "ice_shard_bow" ? "frost_spear" : w.id].name,
            take: () => {
          const owner = camps.flatMap((c) => c.units).find((u) => "laid-" + u.s.id === lw.key);
          if (owner && takeLaidWeapon(owner.s)) {
            const wid: FoeWeaponId = owner.s.weapon === "ice_shard_bow" ? "frost_spear" : owner.s.weapon; // Run 503: never the Ice Shard Bow
            const gkey = gearKey(wid);
            const q = useGame.getState().quests ?? {};
            useGame.getState().setQuest(gkey, (q[gkey] ?? 0) + 1);
            const inHand = autoEquipIfHandsEmpty(wid);
            live.hint = "Got: " + FOE_WEAPONS[wid].name + "!" + (inHand ? " It's in your hands." : "");
            sfx.get();
            playClip("loot-pick", 0.6, { rate: 0.9 });
            soldierStats.picked++;
          }
            },
          });
        }
      }
    }
    // Run 503 HERO_GEAR: the legendary by the toughest camp's fire
    if (!frozen) {
      const q = useGame.getState().quests ?? {};
      const show: GroundWeapon[] = [];
      for (const L of LEGEND_CAMPS) {
        if (q[campLegendFlag(L.camp.kind)]) continue;
        const x = L.camp.x + Math.cos(L.camp.tentA + Math.PI) * 1.7, z = L.camp.z + Math.sin(L.camp.tentA + Math.PI) * 1.7;
        const gw: GroundWeapon = { key: "legend-" + L.camp.id, id: GEAR[L.gear]!.model as FoeWeaponId, gear: L.gear, x, z, yaw: L.camp.tentA, t: -10 };
        show.push(gw);
        if (Math.hypot(x - live.x, z - live.z) < 1.7) {
          const LL = L;
          offerPickup({
            key: gw.key, x, z, r: 1.7, verb: "Take", name: GEAR[L.gear]!.name,
            take: () => {
          const qq = { ...(useGame.getState().quests ?? {}) };
          if (qq[campLegendFlag(LL.camp.kind)]) return;
          qq[campLegendFlag(LL.camp.kind)] = 1;
          addGear(qq, LL.gear);
          useGame.setState({ quests: qq });
          const inHand = autoEquipIfHandsEmpty(LL.gear);
          live.banner = "Legendary! You got the " + GEAR[LL.gear]!.name + (inHand ? ". It's in your hands!" : ". Equip it from your backpack.");
          sfx.get();
          playClip("loot-pick", 0.7, { rate: 0.85 });
            },
          });
        }
      }
      const k = show.map((w) => w.key).join(",");
      if (k !== legendKey.current) {
        legendKey.current = k;
        setLegends(show);
      }
    }
    // NUM-80: weapon pickups: press the action button by a dropped weapon to take it
    const gw = groundRef.current;
    if (gw.length && !frozen) {
      for (const w of gw) {
        if (Math.hypot(w.x - live.x, w.z - live.z) < 1.7 && live.playT - w.t > 0.8) {
          const dw = w;
          offerPickup({
            key: "gw-" + w.key, x: w.x, z: w.z, r: 1.7, verb: "Take",
            name: w.gear ? GEAR[w.gear]!.name : FOE_WEAPONS[w.id].name,
            take: () => {
          const w = dw;
          if (!groundRef.current.includes(w)) return;
          const q = { ...(useGame.getState().quests ?? {}) };
          addGear(q, w.gear ?? w.id); // Run 503: same "gear_<id>" count as before
          useGame.setState({ quests: q });
          const gname = w.gear ? GEAR[w.gear]!.name : FOE_WEAPONS[w.id].name;
          const inHand = autoEquipIfHandsEmpty(w.gear ?? w.id);
          if (w.gear) live.banner = "Legendary! You got the " + gname + (inHand ? ". It's in your hands!" : ". Equip it from your backpack.");
          else live.hint = "Got: " + gname + "!" + (inHand ? " It's in your hands." : "");
          sfx.get();
          playClip("loot-pick", 0.6, { rate: 0.9 });
          soldierStats.picked++;
          setGround((g) => g.filter((x) => x !== w));
            },
          });
        }
      }
    }
  });
  return (
    <group name="soldier-camps">
      {CAMPS.map((c) => (
        <CampProps key={c.id} c={c} />
      ))}
      {camps.flatMap((c, i) => (near[i] ? c.units.map((u) => <SoldierView key={u.s.id} u={u} scene={scene} />) : []))}
      {ground.map((w) => (
        <GroundWeaponView key={w.key} w={w} />
      ))}
      <instancedMesh ref={rockMesh} args={[ROCK_GEO, FOE_MAT, 12]} frustumCulled={false} castShadow />
      <instancedMesh ref={arrowMesh} args={[ARROW_GEO, FOE_MAT, 12]} frustumCulled={false} castShadow />
      {laid.map((w) => (
        <GroundWeaponView key={w.key} w={w} />
      ))}
      {legends.map((w) => (
        <GroundWeaponView key={w.key} w={w} />
      ))}
    </group>
  );
}

/** Run 472 SOLDIER_SOUNDS: recorded ElevenLabs clips per kind (slightly cartoony; picked by us, Kal doesn't pick).
 * hitByTier = the sound of a sword on that tier's armour (leather thwack, then iron clangs). Kinds without their own
 * clips fall back to the Rustback set. Volume fades with distance from the hero. */
/** Run 515 (Kal t1438u): per-kind hooks for the new moves. alert = the shout on "!", taunt = the lean-in yell when the
 * hero falls, cheer = the others' reaction, roll = the dodge roll, hop = the jump back, search = an optional "huh?" on
 * the "?" (none yet). Until Round 2 adds dedicated clips, kinds reuse their own voice clips at their own pitch, and
 * the roll / hop use the shared dirt-scuff clip. */
/** Run 519 NUM-79 Round 2: dedicated ElevenLabs clips (slightly cartoony, encoded with scripts/encode-sfx.py). Each kind
 * has its own alert shout, taunt yell, cheer and confused "huh?" in its own voice; the dodge roll and the jump back use
 * the shared foe-roll swoosh / tumble and foe-hop clips instead of the enemy-dust / step-grass placeholders. */
export type KindSounds = { hurt: string; windup: string; swing: string; snore: string; hitByTier: string[]; alert: string; taunt: string; cheer: string; roll: string; hop: string; search?: string };
const MOVE = { roll: "foe-roll", hop: "foe-hop" };
export const SOUNDS: Partial<Record<string, KindSounds>> = {
  frostmaw: { hurt: "fm-hurt", windup: "fm-windup", swing: "fm-swing", snore: "rb-snore", hitByTier: ["hit-thump-1", "hit-thump-2", "hit-thump-3"], alert: "fm-alert", taunt: "fm-taunt", cheer: "fm-cheer", search: "fm-search", ...MOVE },
  hollowknight: { hurt: "hk-hurt", windup: "hk-windup", swing: "hk-swing", snore: "hk-hurt", hitByTier: ["hit-metal", "hit-metal", "hit-metal"], alert: "hk-alert", taunt: "hk-taunt", cheer: "hk-cheer", search: "hk-search", ...MOVE },
  dunejackal: { hurt: "dj-hurt", windup: "dj-windup", swing: "dj-swing", snore: "rb-snore", hitByTier: ["hit-thump-1", "hit-thump-2", "hit-thump-3"], alert: "dj-alert", taunt: "dj-taunt", cheer: "dj-cheer", search: "dj-search", ...MOVE },
  cinderjaw: { hurt: "cj-hurt", windup: "cj-windup", swing: "cj-swing", snore: "rb-snore", hitByTier: ["hit-thump-1", "hit-thump-2", "hit-thump-3"], alert: "cj-alert", taunt: "cj-taunt", cheer: "cj-cheer", search: "cj-search", ...MOVE },
  thornkin: { hurt: "tk-hurt", windup: "tk-windup", swing: "tk-swing", snore: "rb-snore", hitByTier: ["hit-thump-1", "hit-thump-2", "hit-thump-3"], alert: "tk-alert", taunt: "tk-taunt", cheer: "tk-cheer", search: "tk-search", ...MOVE },
  rustback: { hurt: "rb-hurt", windup: "rb-windup", swing: "rb-swing", snore: "rb-snore", hitByTier: ["hit-thump-1", "hit-thump-2", "hit-thump-3"], alert: "rb-alert", taunt: "rb-taunt", cheer: "rb-cheer", search: "rb-search", ...MOVE },
};
/** Run 477: enemy-specific defeat sounds (ElevenLabs, encoded with scripts/encode-sfx.py). */
const DOWN_SOUNDS: Partial<Record<string, string>> = {
  rustback: "rb-down", thornkin: "tk-down", cinderjaw: "cj-down", dunejackal: "dj-down", frostmaw: "fm-down", hollowknight: "hk-down",
};
const soundsOf = (kind: string): KindSounds => SOUNDS[kind] ?? SOUNDS.rustback!;
function hitDistance(sx: number, sz: number) {
  const d = Math.hypot(sx - live.x, sz - live.z);
  const k = Math.max(0, 1 - d / 34);
  return k <= 0.02 ? 0 : (0.35 + 0.65 * k) * k ** 0.5;
}
function foeClip(name: string, sx: number, sz: number, vol: number, rate = 1) {
  const d = Math.hypot(sx - live.x, sz - live.z);
  const k = Math.max(0, 1 - d / 34);
  if (k <= 0.02) return;
  playClip(name, vol * (0.35 + 0.65 * k) * k ** 0.5, { rate: rate * (0.95 + Math.random() * 0.1) });
}
/** Run 515: a soldier's own voice (pitch from its seed, low for giants), at most one line per 0.5 s per soldier. */
function foeVoice(u: Unit, name: string, vol: number) {
  if (live.playT - (u.voiceT ?? -9) < 0.5) return;
  u.voiceT = live.playT;
  const pitch = 0.88 + (Math.abs(Math.sin(u.seed * 12.9898)) % 1) * 0.26;
  foeClip(name, u.s.x, u.s.z, vol, pitch * (u.s.variant === "giant" ? 0.8 : 1) * (1 - u.s.tier * 0.04));
}
const isMetalShield = (id: string) => id !== "wooden_shield" && id !== "bark_shield";
/** stepCamp with a per-soldier hero view (shield facing and arrows differ per soldier); world solids + no wading. */
/** Run 483: clear line of sight from a soldier's eyes to the hero's chest: no solid (rock, wall, house, tree) and no hill between. */
/** Run 488: iron / spiked shields (and Hollow Knights' steel) stop arrows from the front while the soldier is up and fighting. */
const METAL_SHIELDS = new Set<string>(["iron_shield", "spiked_shield"]);
function metalShieldStops(s: Soldier, vx: number, vz: number) {
  if (s.st === "sit" || s.st === "sleep" || s.st === "rise" || s.st === "stagger" || s.st === "dig" || s.st === "hurl" || s.st === "swing") return false;
  const sh = kindOf(s.kind).shields[s.tier] ?? "";
  if (!METAL_SHIELDS.has(sh) && s.kind !== "hollowknight") return false;
  // the arrow flies toward the soldier's face side
  const v = Math.hypot(vx, vz) || 1;
  return (vx / v) * Math.sin(s.yaw) + (vz / v) * Math.cos(s.yaw) < -0.5;
}

/** Run 515 HILL_STEALTH: the sight line now reaches as far as the soldier can see (SIGHT_MAX), so a hill between
 * you blocks the "?" too; samples every ~0.6 m close in, coarser far out (at most 40 terrain samples). */
function clearSight(s: Soldier, hx: number, hz: number, hy: number): boolean {
  const d = Math.hypot(hx - s.x, hz - s.z);
  if (d > SIGHT_MAX + 2) return false;
  if (d < 0.3) return true;
  const sc = soldierScale(s);
  const eye = heightAt(s.x, s.z) + 1.45 * sc;
  const chest = hy + 1.0;
  const n = Math.max(2, Math.min(40, Math.ceil(d / 0.6)));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = s.x + (hx - s.x) * t, z = s.z + (hz - s.z) * t;
    if (npcSolidAt(x, z)) return false;
    if (heightAt(x, z) > eye + (chest - eye) * t + 0.3) return false;
  }
  return true;
}

/** Run 515: the sight line is re-checked about 8 times a second per soldier (iPad: up to 40 heightAt calls each). */
function unitSight(u: Unit, hx: number, hz: number, hy: number, t: number): boolean {
  if (u.los === undefined || t - (u.losT ?? -9) > 0.12 + (u.seed % 1) * 0.04) {
    u.losT = t;
    u.los = clearSight(u.s, hx, hz, hy);
  }
  return u.los;
}

function stepCampWith(list: Soldier[], dt: number, views: Map<Soldier, SoldierHero>, base: SoldierHero) {
  return stepCamp(list, dt, base, (x, z) => npcSolidAt(x, z) ?? (standingInWater(x, z) ? { x: NaN, z: NaN } : null), views);
}
