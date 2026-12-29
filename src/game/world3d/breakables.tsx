import { cachedSeat } from "./rockSeating";
import { rockGround } from "./rockGround";
import { useMemo, useRef } from "react";
import { fieldRockMaterial, rockGeo } from "./rockMat";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { splitCoop } from "./splitCoop";
import { lamb } from "./mats";
import { LushTree, treeInstances } from "./lush/trees";
import { heightAt, pondSurfaceY, pondU, vPull } from "./field";
import { waterFlowAt, waterSurfaceAt } from "./lush/waterRuns";
import { BUSH_REGROW_S, bushDropsCoins, stepLeafClipping } from "./num95bRules";
import { waterEntry } from "./townPolish";
import { isChestOpen, markChestOpen } from "./puzzles";
import { sfx } from "../audio";
import { useGame } from "../store";
import { playerMaxHp } from "../content";
import { consumeTalkOrSpare } from "../input";
import { debrisGeo, woodDebrisShape } from "./debrisShapes";

/**
 * Brief 9: breakable pots and crates, cuttable bushes (meadow, around the spawn path and the village edge).
 * Pots/crates shatter into low-poly shards on a sword hit, drop once (saved in openedChests, like chests),
 * and leave no collision. Bushes burst into leaves, give a coin the first time, and regrow.
 */
type Kind = "pot" | "crate" | "bush" | "rock";
type Spot = { id: string; kind: Kind; x: number; z: number; drop: "coin" | "heart" | "arrows" | "seeds" };

export const BREAKABLES: Spot[] = [
  { id: "p1", kind: "pot", ...vPull(18.2, -55.6), drop: "coin" },
  { id: "p2", kind: "pot", ...vPull(21.6, -54.6), drop: "heart" },
  { id: "p3", kind: "pot", ...vPull(18.4, -59.4), drop: "arrows" },
  { id: "c1", kind: "crate", ...vPull(9.4, -61.2), drop: "seeds" },
  { id: "c2", kind: "crate", ...vPull(9.8, -65.4), drop: "coin" },
  { id: "p4", kind: "pot", ...vPull(-6.2, -30.4), drop: "coin" },
  { id: "p5", kind: "pot", ...vPull(-5.6, -26.6), drop: "heart" },
  { id: "b1", kind: "bush", ...vPull(6.4, -53.8), drop: "seeds" },
  { id: "b2", kind: "bush", ...vPull(6.8, -49.6), drop: "seeds" },
  { id: "b3", kind: "bush", ...vPull(22.4, -62.2), drop: "seeds" },
  { id: "b4", kind: "bush", ...vPull(24.6, -66.0), drop: "seeds" },
  // Run 556: riverside bushes so sword-cut leaf clippings scatter into the river & cove and drift downstream.
  { id: "b5", kind: "bush", x: 82.0, z: -26.0, drop: "seeds" },
  { id: "b6", kind: "bush", x: 84.5, z: -60.0, drop: "seeds" },
  { id: "b7", kind: "bush", x: 89.2, z: -94.0, drop: "seeds" },
  { id: "b8", kind: "bush", x: 185.5, z: 205.0, drop: "seeds" },
  // Run 152 HEART_GRASS (item G): rocks you can lift and throw; they crack where they land. Most hide a heart.
  { id: "r1", kind: "rock", ...vPull(26.5, -43.5), drop: "heart" },
  { id: "r2", kind: "rock", x: 39.5, z: -26.0, drop: "coin" },
  { id: "r3", kind: "rock", x: 61.5, z: -36.5, drop: "heart" },
  { id: "r4", kind: "rock", x: 70.0, z: -59.5, drop: "heart" },
  { id: "r5", kind: "rock", x: 28.0, z: 9.5, drop: "coin" },
  { id: "r6", kind: "rock", x: 56.5, z: 24.0, drop: "heart" },
  { id: "r7", kind: "rock", x: 66.5, z: 15.5, drop: "heart" },
  { id: "r8", kind: "rock", ...vPull(-25.5, -39.0), drop: "heart" },
  { id: "r9", kind: "rock", x: 85.5, z: -15.0, drop: "coin" },
  { id: "r10", kind: "rock", ...vPull(12.0, -52.0), drop: "heart" },
];
const R: Record<Kind, number> = { pot: 0.42, crate: 0.66, bush: 0, rock: 0.4 };
const REGROW = BUSH_REGROW_S;
const saveId = (s: Spot) => `meadow:break-${s.id}`;
const cutAt: Record<string, number> = {};

/**
 * Run 34: lift and throw. Pots (only pots: crates are too heavy, bushes are rooted) can be picked up with
 * A/F, carried overhead, and thrown with A/F again. A thrown pot flies a short arc and shatters where it
 * lands, dropping its prize there (once, saved like a sword break).
 */
type Fly = { id: string; x: number; y: number; z: number; vx: number; vy: number; vz: number };
let flying: Fly | null = null;
const loose = (s: Spot) => live.potHeld === s.id || flying?.id === s.id;

/** Run 94: a broken pot or crate comes back after a while (and only when you are not watching up close),
 *  like pots in old adventure games. Its first prize is still saved once; a rebuilt one may hold a small treat. */
const REBUILD = 120;
const brokeAt: Record<string, number> = {};
function gone(s: Spot) {
  if (s.kind === "bush") return cutAt[s.id] != null && live.playT - cutAt[s.id]! < REGROW;
  const t = brokeAt[s.id];
  if (t == null) return false;
  if (live.playT - t < REBUILD || Math.hypot(live.x - s.x, live.z - s.z) < 12) return true;
  delete brokeAt[s.id];
  return false;
}

function hurt() {
  const g = useGame.getState();
  return g.hp < playerMaxHp(g.xp, g.outfit, g.heartsExtra ?? 0);
}

/** Coins and hearts pop out as pickups you walk over (shown in the world); arrows and seeds go straight to the bag. */
let dropX = 0;
let dropZ = 0;
function dropAt(s: Spot, kind: "coin" | "heart", n: number) {
  live.drops.push({ id: `break-${s.id}-${live.playT.toFixed(2)}`, kind, x: dropX + (Math.random() - 0.5) * 0.3, y: 0.3, z: dropZ + (Math.random() - 0.5) * 0.3, n });
  sfx.coin();
}

/** Solid only while whole: a broken pot leaves nothing to bump. */
let _pot: THREE.BufferGeometry | null = null;
function potGeo() {
  if (_pot) return _pot;
  const prof = [[0.001, 0], [0.17, 0], [0.2, 0.04], [0.29, 0.22], [0.31, 0.34], [0.27, 0.5], [0.17, 0.6], [0.14, 0.66], [0.16, 0.7]];
  _pot = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 16);
  return _pot;
}

/** Run 489 CLIMB_PROPS: is this breakable gone right now (broken, waiting to come back)? */
export function breakableGone(id: string) {
  const s = BREAKABLES.find((b) => b.id === id);
  return s ? gone(s) : false;
}

export function collideBreakables(nx: number, nz: number): { x: number; z: number } | null {
  let x = nx;
  let z = nz;
  let hit = false;
  for (const s of BREAKABLES) {
    const r = R[s.kind] + 0.38;
    if (!r || s.kind === "bush" || gone(s) || loose(s)) continue;
    // Run 490 PROP_TOPOUT: standing on top of a crate, it does not push him off.
    if (s.kind === "crate" && live.y >= heightAt(s.x, s.z) + 0.68) continue;
    const dx = x - s.x;
    const dz = z - s.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r && d2 > 1e-6) {
      const d = Math.sqrt(d2);
      x = s.x + (dx / d) * r;
      z = s.z + (dz / d) * r;
      hit = true;
    }
  }
  return hit ? { x, z } : null;
}

function giveDrop(s: Spot, x = s.x, z = s.z) {
  const g = useGame.getState();
  dropX = x;
  dropZ = z;
  if (s.kind !== "bush") {
    if (isChestOpen(saveId(s))) {
      // Already paid out once (this visit or an old save): a small, random treat.
      const r = Math.random();
      // Run 176 COLORED_COINS: green 1, blue 5, red 20, gold 50; rare blue heart (full heal).
      if (s.kind === "rock") {
        const r2 = Math.random();
        if (r2 < 0.08) return dropAt(s, "heart", 4); // blue heart
        if (r2 < 0.55) return dropAt(s, "heart", 1);
        if (r2 < 0.75) return dropAt(s, "coin", 5);
        if (r2 < 0.92) return dropAt(s, "coin", 1);
        return dropAt(s, "coin", 20);
      }
      if (r < 0.05) return dropAt(s, "heart", 4);
      if (r < 0.12) return dropAt(s, "coin", 20);
      if (r < 0.28) return dropAt(s, "coin", 5);
      if (r < 0.45) dropAt(s, "coin", 1);
      return;
    }
    markChestOpen(saveId(s));
    if (s.drop === "coin") {
      const r = Math.random();
      if (r < 0.08) return dropAt(s, "coin", 50); // gold
      if (r < 0.22) return dropAt(s, "coin", 20); // red
      if (r < 0.55) return dropAt(s, "coin", 5); // blue
      return dropAt(s, "coin", 1); // green
    }
    // Run 152 HEART_GRASS: only rocks (and the pink grass) give hearts; a heart pot gives coins now.
    // Run 176: rare blue heart from a heart-marked rock.
    if (s.drop === "heart") return s.kind === "rock" ? dropAt(s, "heart", Math.random() < 0.12 ? 4 : 1) : dropAt(s, "coin", Math.random() < 0.35 ? 5 : 3);
  }
  // Run 556: cutting bushes NEVER drops coins or gems.
  if (s.kind === "bush" && !bushDropsCoins()) return;
  if (s.drop === "heart") {
    const before = g.hp;
    g.healGrass();
    if (useGame.getState().hp > before) {
      sfx.heart();
      live.hint = "A heart!";
      return;
    }
  }
  if (s.drop === "arrows" && g.hasBow) {
    g.addArrows(5);
    live.hint = "Five arrows.";
  } else if (s.drop === "seeds") {
    g.addSeeds(5);
    live.hint = "Five seeds.";
  } else {
    g.addCoins(3);
    live.hint = "Three coins.";
  }
  sfx.coin();
}

const SHARDS = 144;
type Shard = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; r: number; leaf: boolean; floating: boolean; wood?: boolean; stone?: boolean; /** NUM-110: crate debris alternates planks and splinters */ splinter?: boolean };
const MAX_WORLD_STUMPS = 48;
type CutWorldBush = { key: string; x: number; y: number; z: number; s: number; cutAt: number };

export function Breakables() {
  const whole = useRef<Record<string, THREE.Group | null>>({});
  const stumps = useRef<Record<string, THREE.Group | null>>({});
  const worldStumpMesh = useRef<THREE.InstancedMesh>(null);
  const cutWorld = useRef<Map<string, CutWorldBush>>(new Map());
  const zeroMat = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), []);
  const shardMesh = useRef<THREE.InstancedMesh>(null);
  const leafMesh = useRef<THREE.InstancedMesh>(null);
  const woodMesh = useRef<THREE.InstancedMesh>(null);
  const splinterMesh = useRef<THREE.InstancedMesh>(null);
  const stoneMesh = useRef<THREE.InstancedMesh>(null);
  const shards = useRef<Shard[]>(Array.from({ length: SHARDS }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, t: 9, r: 0, leaf: false, floating: false })));
  const next = useRef(0);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const e = useMemo(() => new THREE.Euler(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const sc = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const ys = useMemo(() => BREAKABLES.map((s) => heightAt(s.x, s.z)), []);
  const rockSeats = useMemo(() => BREAKABLES.map((s, i) => s.kind === "rock"
    ? cachedSeat(rockGeo(1, i % 6), s.x, s.z, [0.42, 0.32, 0.38], i * 1.7, rockGround)
    : null), []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const show = !live.house && (!live.realm || live.realm === "surface");
    // Pick up / throw.
    if (show && !live.talking && !live.climbing && !live.swim && !live.mounted) {
      if (live.potHeld) {
        if (consumeTalkOrSpare()) {
          const fx = -Math.sin(live.yaw);
          const fz = -Math.cos(live.yaw);
          flying = { id: live.potHeld, x: live.x + fx * 0.3, y: live.y + 1.75, z: live.z + fz * 0.3, vx: fx * 7.5, vy: 3.6, vz: fz * 7.5 };
          live.potHeld = null;
          live.potThrowT = 0.35;
          sfx.throw();
        }
      } else if (flying) live.nearPot = false;
      else if (!live.carry) {
        const fx = -Math.sin(live.yaw);
        const fz = -Math.cos(live.yaw);
        const near = BREAKABLES.find((s) => (s.kind === "pot" || s.kind === "rock") && !gone(s) && Math.hypot(s.x - live.x, s.z - live.z) < 1.25 && (s.x - live.x) * fx + (s.z - live.z) * fz > 0.1);
        live.nearPot = Boolean(near);
        if (near && consumeTalkOrSpare()) {
          live.potHeld = near.id;
          sfx.pick();
        }
      }
    } else live.nearPot = false;
    if (live.potThrowT > 0) live.potThrowT = Math.max(0, live.potThrowT - dt);
    const hit = live.slash || live.spinning ? { x: live.spinning ? live.x : live.slash!.x, z: live.spinning ? live.z : live.slash!.z, r: live.spinning ? (live.slash?.r ?? 2.3) : (live.slash?.r ?? 1.2) } : splitCoop.p2Slash ? { x: splitCoop.p2Slash.x, z: splitCoop.p2Slash.z, r: splitCoop.p2Slash.r } : null;
    BREAKABLES.forEach((s, i) => {
      const g = whole.current[s.id];
      const isGone = gone(s);
      if (g) g.visible = show && !isGone;
      const stg = stumps.current[s.id];
      if (stg) stg.visible = show && isGone;
      if (g && !isGone) {
        // Held overhead, flying, or at rest.
        if (live.potHeld === s.id) {
          g.position.set(live.x, live.y + 1.7, live.z);
          g.rotation.set(0, live.yaw, 0);
        } else if (flying?.id === s.id) {
          const f = flying;
          f.vy -= 14 * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.z += f.vz * dt;
          g.position.set(f.x, f.y - 0.3, f.z);
          g.rotation.x += dt * 9;
          const floor = heightAt(f.x, f.z);
          // Shatters on a foe it flies into (body height), and the hit is handed to the combat code.
          let foeHit = false;
          for (const id in live.foeTrack) {
            const t = live.foeTrack[id];
            if (!t || !Number.isFinite(t.x)) continue;
            if ((live.foeHp[id] ?? 1) <= 0) continue;
            if (Math.hypot(t.x - f.x, t.z - f.z) < 1.1 && f.y - floor < 2.8) {
              foeHit = true;
              break;
            }
          }
          if (foeHit) live.potHits.push({ x: f.x, z: f.z });
          // Into a pond: splash, ripple, and it breaks on the water.
          const inPond = !foeHit && pondU(f.x, f.z) > 0.28 && f.y - 0.3 <= pondSurfaceY();
          if (inPond) waterEntry(f.x, f.z, true);
          if (foeHit || inPond || f.y - 0.3 <= floor) {
            flying = null;
            g.position.set(s.x, ys[i]!, s.z);
            g.rotation.set(0, 0, 0);
            shatter(s, f.x, floor + 0.3, f.z);
            return;
          }
        } else {
          const seat = rockSeats[i];
          if (seat) {
            g.position.copy(seat.position);
            g.quaternion.copy(seat.quaternion);
          } else {
            g.position.set(s.x, ys[i]!, s.z);
            g.rotation.set(0, 0, 0);
          }
        }
      }
      if (!show || isGone || !hit || loose(s) || s.kind === "rock") return; // a sword doesn't crack a rock
      if (Math.hypot(s.x - hit.x, s.z - hit.z) > hit.r + R[s.kind] + 0.2) return;
      shatter(s, s.x, ys[i]! + 0.4, s.z);
    });
    function shatter(s: Spot, sx: number, sy: number, sz: number) {
      if (s.kind === "bush") {
        cutAt[s.id] = live.playT;
        sfx.rustle();
      } else {
        brokeAt[s.id] = live.playT;
        if (s.kind === "rock") sfx.material("stone", true);
        sfx.smash();
        giveDrop(s, sx, sz);
      }
      live.broken = (live.broken ?? 0) + 1;
      const n = s.kind === "bush" ? 10 : s.kind === "crate" ? 10 : 8;
      for (let k = 0; k < n; k++) {
        const sh = shards.current[next.current]!;
        next.current = (next.current + 1) % SHARDS;
        const a = Math.random() * Math.PI * 2;
        const sp = 1.2 + Math.random() * 2;
        Object.assign(sh, { x: sx, y: sy, z: sz, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 2.4 + Math.random() * 2.2, t: 0, r: Math.random() * 6, leaf: s.kind === "bush", floating: false, wood: s.kind === "crate", stone: s.kind === "rock", splinter: s.kind === "crate" && woodDebrisShape(k) === "splinter" });
      }
    }
    // Run 556: world LushTrees bushes are cuttable too — leave a neat stump, scatter water-drifting leaf clippings, regrow cleanly, NO coins/gems.
    if (show && hit) {
      for (const [k, inst] of treeInstances) {
        if (inst.kind !== "bush" || cutWorld.current.has(k)) continue;
        if (Math.hypot(inst.x - hit.x, inst.z - hit.z) > hit.r + 0.95) continue;
        inst.im.setMatrixAt(inst.i, zeroMat);
        inst.im.instanceMatrix.needsUpdate = true;
        const by = heightAt(inst.x, inst.z);
        cutWorld.current.set(k, { key: k, x: inst.x, y: by, z: inst.z, s: inst.s, cutAt: live.playT });
        sfx.rustle();
        live.broken = (live.broken ?? 0) + 1;
        for (let c = 0; c < 10; c++) {
          const sh = shards.current[next.current]!;
          next.current = (next.current + 1) % SHARDS;
          const a = Math.random() * Math.PI * 2;
          const sp = 1.3 + Math.random() * 2.2;
          Object.assign(sh, { x: inst.x, y: by + 0.55, z: inst.z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 2.2 + Math.random() * 2.0, t: 0, r: Math.random() * 6, leaf: true, floating: false, wood: false, stone: false });
        }
      }
    }
    const wsm = worldStumpMesh.current;
    if (wsm) {
      let wi2 = 0;
      for (const [k, cb] of cutWorld.current) {
        if (live.playT - cb.cutAt >= BUSH_REGROW_S) {
          const inst = treeInstances.get(k);
          if (inst) {
            inst.im.setMatrixAt(inst.i, inst.m0);
            inst.im.instanceMatrix.needsUpdate = true;
          }
          cutWorld.current.delete(k);
          continue;
        }
        if (show && wi2 < MAX_WORLD_STUMPS) {
          v.set(cb.x, cb.y - 0.02, cb.z);
          e.set(0, (cb.x * 3.1 + cb.z * 1.7) % 6.28, 0);
          q.setFromEuler(e);
          sc.setScalar(0.85 * cb.s);
          m4.compose(v, q, sc);
          wsm.setMatrixAt(wi2++, m4);
        }
      }
      wsm.count = wi2;
      wsm.instanceMatrix.needsUpdate = true;
    }
    // Shards & leaf clippings: leaves float and drift downstream if they land in water!
    const sm = shardMesh.current;
    const lm = leafMesh.current;
    const wm = woodMesh.current;
    const spm = splinterMesh.current;
    const stm = stoneMesh.current;
    if (!sm || !lm || !wm || !spm || !stm) return;
    let sti = 0;
    let si = 0;
    let li = 0;
    let wi = 0;
    let spi = 0;
    for (const sh of shards.current) {
      if (sh.leaf) {
        const floor = heightAt(sh.x, sh.z);
        const wSurf = waterSurfaceAt(sh.x, sh.z) ?? (pondU(sh.x, sh.z) > 0.25 ? pondSurfaceY() : null);
        const flow = wSurf != null ? waterFlowAt(sh.x, sh.z) : null;
        const step = stepLeafClipping(sh, dt, floor, wSurf, flow);
        if (!step.alive) continue;
        // NUM-110: leaves flutter as they fall (gentle wobble), lie flat when floating.
        e.set(sh.floating ? -Math.PI / 2 : sh.r * 0.6 + Math.sin(sh.t * 9 + sh.r) * 0.5, sh.r * 0.7, Math.sin(sh.t * 7 + sh.r) * 0.5);
        q.setFromEuler(e);
        v.set(sh.x, sh.y, sh.z);
        sc.setScalar(step.scale * 0.24);
        m4.compose(v, q, sc);
        lm.setMatrixAt(li++, m4);
        continue;
      }
      if (sh.t > 1.1) continue;
      sh.t += dt;
      sh.vy -= 14 * dt;
      sh.x += sh.vx * dt;
      sh.z += sh.vz * dt;
      sh.y += sh.vy * dt;
      const floor = heightAt(sh.x, sh.z) + 0.04;
      if (sh.y < floor) {
        sh.y = floor;
        sh.vy = Math.abs(sh.vy) * 0.3;
        sh.vx *= 0.5;
        sh.vz *= 0.5;
      }
      sh.r += dt * 8;
      const s = Math.max(0, 1 - Math.max(0, sh.t - 0.6) / 0.5);
      // NUM-110: pieces tumble along their own shape (planks spin end over end, sherds flip), sized per shape.
      if (sh.wood) e.set(sh.r * 0.8, sh.r * 0.35, sh.r * 0.5);
      else e.set(sh.r * 0.7, sh.r * 0.5, sh.r * 0.3);
      q.setFromEuler(e);
      v.set(sh.x, sh.y, sh.z);
      const size = sh.wood ? (sh.splinter ? 0.3 : 0.42) : sh.stone ? 0.2 : 0.3;
      sc.setScalar(s * size);
      m4.compose(v, q, sc);
      if (sh.wood && sh.splinter) spm.setMatrixAt(spi++, m4);
      else if (sh.wood) wm.setMatrixAt(wi++, m4);
      else if (sh.stone) stm.setMatrixAt(sti++, m4);
      else sm.setMatrixAt(si++, m4);
    }
    sm.count = si;
    lm.count = li;
    wm.count = wi;
    spm.count = spi;
    spm.instanceMatrix.needsUpdate = true;
    stm.count = sti;
    stm.instanceMatrix.needsUpdate = true;
    sm.instanceMatrix.needsUpdate = true;
    lm.instanceMatrix.needsUpdate = true;
    wm.instanceMatrix.needsUpdate = true;
  });

  const clay = lamb("#b0623a");
  const clayDark = lamb("#7a3e22");
  const wood = lamb("#8a5a2e");
  const woodDark = lamb("#5a3a1c");
  const woodMid = lamb("#7a4e28");
  return (
    <group>
      {BREAKABLES.map((s, i) => (
        <group key={s.id} ref={(g) => { whole.current[s.id] = g; }} position={[s.x, ys[i]!, s.z]} userData={s.kind === "crate" ? { grapple: "wood" } : undefined}>
          {s.kind === "pot" ? (
            <>
              {/* Pass 5: a thrown clay jar (lathe profile: foot, belly, shoulder, neck, rolled lip), not two 7-sided cans. */}
              <mesh geometry={potGeo()} castShadow>{clay}</mesh>
              <mesh position={[0, 0.69, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.15, 0.03, 6, 16]} />{clayDark}</mesh>
            </>
          ) : s.kind === "rock" ? (
            <>
              <mesh geometry={rockGeo(1, i % 6)} material={fieldRockMaterial("#777066")} scale={[0.42, 0.32, 0.38]} castShadow receiveShadow />
            </>
          ) : s.kind === "crate" ? (
            <>
              {/* Pass 5: a slatted crate (dark inside showing through the gaps, three slats a side, corner posts,
                  a diagonal brace) instead of one flat box with two painted stripes. */}
              <mesh position={[0, 0.45, 0]}><boxGeometry args={[0.8, 0.86, 0.8]} />{woodDark}</mesh>
              {[0, 1, 2, 3].map((f) => (
                <group key={f} rotation={[0, (f * Math.PI) / 2, 0]}>
                  {[-0.29, 0, 0.29].map((sx, k) => (
                    <mesh key={k} position={[sx, 0.45, 0.42]} rotation={[0, 0, ((f + k) % 3 - 1) * 0.008]}>
                      <boxGeometry args={[0.25, 0.84, 0.035]} />
                      {k === 1 ? woodMid : wood}
                    </mesh>
                  ))}
                  <mesh position={[0, 0.45, 0.445]} rotation={[0, 0, f % 2 ? Math.PI / 4 : -Math.PI / 4]}>
                    <boxGeometry args={[1.08, 0.09, 0.025]} />
                    {woodDark}
                  </mesh>
                  <mesh position={[0.44, 0.45, 0.44]}><cylinderGeometry args={[0.045, 0.045, 0.9, 6]} />{woodDark}</mesh>
                </group>
              ))}
              {[-0.27, 0, 0.27].map((sz, k) => (
                <mesh key={`t${k}`} position={[0, 0.9, sz]}><boxGeometry args={[0.86, 0.035, 0.24]} />{k === 1 ? wood : woodMid}</mesh>
              ))}
            </>
          ) : (
            <>
              {/* Run 158 BRIEF19_BUSHES: the same leafy shrub as the world's bushes (was two green gems). */}
              <LushTree kind="bush" variant={i} scale={[0.62, 0.9, 0.62]} />
            </>
          )}
        </group>
      ))}
      {/* NUM-110 (Kal): broken clay jars / pots burst into curved terracotta potsherds, not blocky bits. */}
      <instancedMesh ref={shardMesh} args={[debrisGeo("clay"), undefined, SHARDS]} frustumCulled={false}>
        <meshLambertMaterial color="#c0703f" vertexColors side={THREE.DoubleSide} />
      </instancedMesh>
      {/* Run 94: a crate breaks into wooden planks, not clay bits. */}
      {/* NUM-110: crates / boxes break into long thin planks with splintered ends plus jagged splinters, not boxes. */}
      <instancedMesh ref={woodMesh} args={[debrisGeo("plank"), undefined, SHARDS]} frustumCulled={false}>
        <meshLambertMaterial color="#a8703a" vertexColors side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={splinterMesh} args={[debrisGeo("splinter"), undefined, SHARDS]} frustumCulled={false}>
        <meshLambertMaterial color="#c08a4a" vertexColors side={THREE.DoubleSide} />
      </instancedMesh>
      {/* NUM-110: thrown rocks crack into faceted irregular stone chips. */}
      <instancedMesh geometry={debrisGeo("chip")} ref={stoneMesh} args={[undefined, undefined, SHARDS]} frustumCulled={false}>
        <meshLambertMaterial color="#8e8e88" vertexColors flatShading />
      </instancedMesh>
      {BREAKABLES.filter((s) => s.kind === "bush").map((s) => {
        const idx = BREAKABLES.indexOf(s);
        return (
          <group key={"st-" + s.id} ref={(g) => { stumps.current[s.id] = g; }} position={[s.x, ys[idx]!, s.z]} visible={false}>
            <mesh position={[0, 0.11, 0]} castShadow>
              <cylinderGeometry args={[0.13, 0.2, 0.24, 7]} />
              {woodDark}
            </mesh>
            <mesh position={[0, 0.23, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.12, 7]} />
              {lamb("#c8a878")}
            </mesh>
            <mesh position={[0.11, 0.18, 0.05]} rotation={[0.3, 0.2, -0.55]}>
              <cylinderGeometry args={[0.02, 0.032, 0.18, 5]} />
              {woodDark}
            </mesh>
            <mesh position={[-0.1, 0.16, -0.06]} rotation={[-0.35, 0.1, 0.6]}>
              <cylinderGeometry args={[0.018, 0.03, 0.16, 5]} />
              {woodDark}
            </mesh>
          </group>
        );
      })}
      <instancedMesh ref={worldStumpMesh} args={[undefined, undefined, MAX_WORLD_STUMPS]} frustumCulled={false}>
        <cylinderGeometry args={[0.14, 0.22, 0.24, 7]} />
        {woodDark}
      </instancedMesh>
      {/* NUM-110: cut bushes scatter pointed leaves, not little rectangles. */}
      <instancedMesh ref={leafMesh} args={[debrisGeo("leaf"), undefined, SHARDS]} frustumCulled={false}>
        <meshLambertMaterial color="#4f9a34" vertexColors side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
