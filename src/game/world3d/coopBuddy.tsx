/**
 * NUM-45 SPLIT_COOP + NUM-114 + NUM-120 + NUM-131: Real Player 2 Hero in the world.
 * Player 2 is NOT a hand-coded puppet or fake look: it renders the EXACT same real Hero (<Humanoid hero /> ->
 * <AuthoredHeroPart /> -> <HeroProposalRig />) as Player 1, bracketed by <P2LiveSwapIn /> and <P2LiveSwapOut />
 * so Player 1's real walk, run, sprint, jump, landing squash, dodge roll, swim, guard, and 3-hit sword combo
 * animations run directly on Player 2 using Player 2's own movement and real save-slot profile.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { checkFallRescue, makeSafeSpot, recordSafeGround } from "./fallRescue";
import { sweepCamera3D } from "./camTerrain";
import { roofAt, clampHouseCam } from "./house";
import { heightAt, mainPondSwimY, bigLakeSwimY, seaSwimY, pondWetU, standingInWater } from "./field";
import { onSurface } from "./realms";
import { isHeld } from "../input";
import { sfx, heroVoice } from "../audio";
import { BOY_LOOK, GIRL_LOOK, type HeroLookPick } from "../looks";
import { heroOutfitById } from "../heroOutfits";
import { Humanoid, SUIT_LOOK, type HumanLook } from "./actors";
import { SquareBomb } from "./heroes";
import { HeroLookCtx } from "./heroLookCtx";
import { splitCoop, readP2Pad, notifySplit, subscribeSplit } from "./splitCoop";
import { p2EquippedMelee, p2EquippedBow } from "./p2GearRules";
import {
  applyP2ToLive,
  createP2AnimScratch,
  p2HeldState,
  restoreP1Live,
  type P2AnimScratch,
  type P2LiveSnapshot,
} from "./p2LiveBridge";
import { applyBombCmd, bounceSolid, cancelHeld, stepBombBall } from "../bombBall";
import { bowShot, TRIPLE_SPREAD } from "../heroGear";
import { puffAt, sparkAt } from "./fx";
import { updateP2SaveSlot } from "../saves";
import {
  canOfferPartnerEmote,
  isPlayerInputBlocked,
  isPlayerTagFrozen,
  partnerEmoteDef,
  samplePartnerEmotePoses,
  stepPartnerEmote,
  stepSplitRespawn,
  stepTagMode,
  tagFreezeCountdown,
  p2VisualOutfitId,
  consumeP2Arrow,
  type P2ProfileInfo,
} from "./partnerTagRules";
import { cam2 } from "./splitCoopRender";
import {
  pushP2FromNpcs,
  NO_INPUT,
  P2_TUNE,
  cam2Clamp,
  cam2Keep,
  cam2Pose,
  easeKeep,
  p2SlashAt,
  p2SwimFloor,
  type Water,
  freshP2,
  keysToInput,
  mergeInput,
  needsResync,
  roomKey,
  spawnBeside,
  stepCam2,
  sanitizeP2Transform,
  stepP2,
  stepCoopTether,
  type Collide,
} from "./splitCoopRules";

/** NUM-93: Player 1 / Player 2 bump radius (m). */
export const P2_BUMP_R = 0.72;
const _dir = new THREE.Vector3();

function wrapAng(a: number): number {
  let d = a % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** NUM-94 + NUM-120: Joyful 3D sparkle burst at the midpoint of an active partner emote. */
function PartnerEmoteFx() {
  const g = useRef<THREE.Group>(null);
  const items = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        ang: (i / 16) * Math.PI * 2,
        speed: 0.9 + (i % 3) * 0.45,
        lift: 0.8 + (i % 4) * 0.32,
        phase: (i * 0.37) % 1,
      })),
    [],
  );
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffd54a", toneMapped: false, transparent: true, opacity: 0.92 }), []);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(() => {
    const grp = g.current;
    if (!grp) return;
    const em = splitCoop.emote;
    if (!em || !em.active) {
      grp.visible = false;
      return;
    }
    grp.visible = true;
    const def = partnerEmoteDef(em.id);
    mat.color.set(def.accent);
    const u = Math.max(0, Math.min(1, em.elapsed / Math.max(0.01, em.duration)));
    grp.position.set(em.midX, em.midY + 1.15, em.midZ);
    mat.opacity = Math.sin(u * Math.PI) * 0.95;
    grp.children.forEach((child, i) => {
      const it = items[i]!;
      const wave = (u * 1.4 + it.phase) % 1;
      const r = 0.25 + wave * 1.35 * it.speed;
      const a = it.ang + u * 4.5;
      child.position.set(Math.cos(a) * r, Math.sin(wave * Math.PI) * it.lift, Math.sin(a) * r);
      const sc = Math.max(0.01, Math.sin(wave * Math.PI) * 0.14);
      child.scale.setScalar(sc);
      child.rotation.y = a * 2;
      child.rotation.x = wave * Math.PI * 2;
    });
  });
  return (
    <group ref={g} visible={false} name="partner-emote-fx">
      {items.map((_, i) => (
        <mesh key={i} material={mat}>
          <octahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
    </group>
  );
}

/** NUM-114 + NUM-131: Player 2's thrown square bomb in the world (held bomb rides on the real Hero's hand!). */
function P2BombMesh() {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const grp = g.current;
    if (!grp) return;
    const bs = splitCoop.p2Bomb;
    if (!splitCoop.on || bs.phase !== "world" || !bs.bomb) {
      grp.visible = false;
      return;
    }
    grp.visible = true;
    // Blink the orange fuse spark identically to P1's bomb in WorldCanvas.tsx
    const sq = grp.children[0];
    const spark = sq?.children[sq.children.length - 1] as THREE.Mesh | undefined;
    const sm = spark?.material as THREE.MeshLambertMaterial | undefined;
    if (sm && "emissiveIntensity" in sm) {
      sm.emissiveIntensity = 0.6 + Math.sin(clock.elapsedTime * 14) * 0.4;
    }
    grp.position.set(bs.bomb.x, bs.bomb.y, bs.bomb.z);
    grp.rotation.set(bs.bomb.rx, bs.bomb.ry, bs.bomb.rz);
  });
  return (
    <group ref={g} visible={false} name="p2-bomb-cube">
      <SquareBomb scale={1.0} />
    </group>
  );
}

/** NUM-114: Subtle glowing co-op tether beam between P1 and P2 when P2 is being pulled back toward P1. */
function CoopTetherBeam() {
  const m = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#5ef2d6", transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock }) => {
    const mesh = m.current;
    if (!mesh) return;
    if (!splitCoop.on || !splitCoop.tether.active) {
      mesh.visible = false;
      return;
    }
    const p1x = live.x, p1y = live.y + 1.0, p1z = live.z;
    const p2x = splitCoop.p2.x, p2y = splitCoop.p2.y + 1.0, p2z = splitCoop.p2.z;
    const dx = p1x - p2x, dy = p1y - p2y, dz = p1z - p2z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.5) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.position.set((p1x + p2x) * 0.5, (p1y + p2y) * 0.5, (p1z + p2z) * 0.5);
    mesh.scale.set(0.06 + splitCoop.tether.strength * 0.08, 0.06 + splitCoop.tether.strength * 0.08, len);
    mesh.lookAt(p1x, p1y, p1z);
    mat.opacity = (0.22 + splitCoop.tether.strength * 0.42) * (0.8 + 0.2 * Math.sin(clock.elapsedTime * 8));
  });
  return (
    <mesh ref={m} visible={false} material={mat} name="coop-tether-beam">
      <boxGeometry args={[1, 1, 1]} />
    </mesh>
  );
}

/** NUM-120 + NUM-131: Crisp slash arc ribbon matching Player 1's sword swing feedback (only when P2 owns a sword/melee weapon). */
function P2SlashArc() {
  const m = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#e8f6ff",
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  );
  const geo = useMemo(() => new THREE.RingGeometry(0.62, 1.38, 18, 1, -Math.PI * 0.42, Math.PI * 0.84), []);
  useEffect(
    () => () => {
      mat.dispose();
      geo.dispose();
    },
    [mat, geo],
  );
  useFrame(() => {
    const mesh = m.current;
    if (!mesh) return;
    const p2 = splitCoop.p2;
    const prof = splitCoop.p2Profile;
    const eq = p2EquippedMelee(prof);
    const hasMelee = Boolean(prof && (prof.hasSword || eq));
    if (!splitCoop.on || !hasMelee || p2.swingT <= 0 || splitCoop.p2Bomb.phase === "held" || splitCoop.ui.p2.dead) {
      mesh.visible = false;
      return;
    }
    const u = Math.max(0, Math.min(1, 1 - p2.swingT / P2_TUNE.swingS));
    const isGiant = eq?.id === "giant_glowing_sword";
    mesh.visible = u > 0.14 && u < 0.96;
    if (!mesh.visible) return;
    const s = (u - 0.14) / 0.82;
    const fade = Math.sin(s * Math.PI);
    mat.opacity = fade * 0.68;
    mat.color.set(eq?.glow || "#e8f6ff");
    mesh.position.set(p2.x + Math.sin(p2.yaw) * 0.35, p2.y + 1.05, p2.z + Math.cos(p2.yaw) * 0.35);
    const tilt = p2.combo === 0 ? 0.25 : p2.combo === 1 ? -0.25 : Math.PI * 0.48;
    const sweep = p2.combo === 1 ? -0.6 + s * 1.4 : 0.6 - s * 1.4;
    mesh.rotation.set(Math.PI / 2 + tilt, p2.yaw + sweep, 0, "YXZ");
    mesh.scale.setScalar(isGiant ? 1.42 : 1.0);
  });
  return <mesh ref={m} geometry={geo} material={mat} visible={false} name="p2-slash-arc" />;
}

type BridgeBox = {
  snap: P2LiveSnapshot | null;
  bladeMode: "gear" | "steel";
  bombHeld: boolean;
  scratch: P2AnimScratch;
};

/**
 * Mounted BEFORE <Humanoid hero /> so its useFrame runs first: steps Player 2's physics, combat, bombs, bow, tether,
 * emotes, and Camera 2, then swaps P2's movement & save-profile state into `live` so the real Hero animates P2.
 */
function P2LiveSwapIn({
  root,
  worldId,
  collide,
  paused,
  bridgeRef,
}: {
  root: React.RefObject<THREE.Group | null>;
  worldId: string;
  collide: Collide;
  paused: boolean;
  bridgeRef: React.RefObject<BridgeBox>;
}) {
  const { camera } = useThree();
  const floorY = useRef(0);
  const t = useRef(0);
  const lastDustT = useRef(0);
  const lastTagSec = useRef(0);
  const lastRespSec = useRef("");
  const lastTetherKey = useRef("");
  const lastBombPhase = useRef("");
  const jumpStretch = useRef(0);
  const p2Safe = useRef(makeSafeSpot(0, 0, 0));

  const ground = useMemo(() => (x: number, z: number) => (live.house || !onSurface() ? floorY.current : heightAt(x, z)), []);
  const water = useMemo<Water>(
    () => (x, z) => {
      if (live.house || live.dungeon || !onSurface()) return { swimY: null, wade: false };
      const bed = heightAt(x, z);
      if (worldId === "meadow") {
        const surf = mainPondSwimY(x, z) ?? bigLakeSwimY(x, z) ?? seaSwimY(x, z);
        return { swimY: p2SwimFloor(surf, bed), wade: standingInWater(x, z) };
      }
      const wet = pondWetU(x, z);
      return { swimY: wet > 0.62 && 0.22 > bed + 0.02 ? 0.22 : null, wade: wet > 0.3 };
    },
    [worldId],
  );
  const blocked = useMemo(
    () => (x: number, z: number) => {
      const h = collide(x, z);
      return Boolean(h && (Math.abs(h.x - x) > 0.06 || Math.abs(h.z - z) > 0.06));
    },
    [collide],
  );

  // Safety cleanup: never leave P1's live state swapped if unmounted mid-frame
  useEffect(
    () => () => {
      const b = bridgeRef.current;
      if (b.snap) {
        restoreP1Live(live as unknown as Record<string, unknown>, b.snap, b.scratch);
        b.snap = null;
      }
    },
    [bridgeRef],
  );

  useFrame((_, rawDt) => {
    const prof = splitCoop.p2Profile;
    if (!splitCoop.on || !prof) return;
    const dt = Math.min(0.05, Math.max(0, rawDt));
    t.current += dt;
    const key = roomKey(worldId, live.house, live.realm);
    const p1 = { x: live.x, z: live.z, yaw: live.yaw };
    let snap = false;
    if (needsResync(splitCoop.room, key, p1, splitCoop.p2, Infinity)) {
      floorY.current = live.y;
      const sp = spawnBeside(p1);
      const c = collide(sp.x, sp.z) ?? sp;
      camera.getWorldDirection(_dir);
      const yaw = Math.atan2(_dir.x, _dir.z);
      splitCoop.p2 = freshP2(c.x, ground(c.x, c.z), c.z, yaw);
      splitCoop.cam2 = { yaw, pitch: 0.32 };
      splitCoop.room = key;
      splitCoop.p2Synced = true;
      splitCoop.syncs += 1;
      snap = true;
    }

    // Independent per-player death/respawn timer stepping
    {
      const resp = stepSplitRespawn(splitCoop.ui, dt);
      if (resp.state !== splitCoop.ui) {
        splitCoop.ui = resp.state;
        if (resp.respawned.includes("p1")) splitCoop.p1NeedRespawnWarp = true;
        if (resp.respawned.includes("p2")) splitCoop.p2NeedRespawnWarp = true;
        const rk = `${Math.ceil(resp.state.p1.respawnTimer)}:${Math.ceil(resp.state.p2.respawnTimer)}:${resp.state.p1.dead}:${resp.state.p2.dead}`;
        if (rk !== lastRespSec.current || resp.respawned.length > 0) {
          lastRespSec.current = rk;
          notifySplit();
        }
      }
      if (splitCoop.p2NeedRespawnWarp) {
        splitCoop.p2NeedRespawnWarp = false;
        const sp = spawnBeside(p1);
        const c = collide(sp.x, sp.z) ?? sp;
        splitCoop.p2 = freshP2(c.x, ground(c.x, c.z), c.z, splitCoop.cam2.yaw);
        sfx.respawn();
        snap = true;
      }
    }

    const p2Blocked = isPlayerInputBlocked(splitCoop.ui, "p2") || isPlayerTagFrozen(splitCoop.tag, "p2") || Boolean(splitCoop.emote);
    const frozen = paused || live.paused || Boolean(live.cine) || Boolean(live.talking) || p2Blocked;
    const inp = frozen ? NO_INPUT : mergeInput(readP2Pad(), keysToInput(isHeld), splitCoop.testInput);
    splitCoop.lastInput = inp;
    const prev = splitCoop.p2;
    let next = stepP2(prev, inp, splitCoop.cam2.yaw, dt, ground, collide, P2_TUNE, water);
    if (!live.house) next = pushP2FromNpcs(next, Object.values(live.npcPos), collide);

    // Solid player-to-player bump separation (outside emotes; emotes enforce their own non-clipping choreography)
    if (!splitCoop.emote) {
      const dx = next.x - p1.x, dz = next.z - p1.z, d = Math.hypot(dx, dz);
      if (d < P2_BUMP_R && Math.abs(next.y - live.y) < 1.6) {
        const ux = d > 1e-4 ? dx / d : Math.sin(next.yaw), uz = d > 1e-4 ? dz / d : Math.cos(next.yaw);
        const c = collide(p1.x + ux * P2_BUMP_R, p1.z + uz * P2_BUMP_R) ?? { x: p1.x + ux * P2_BUMP_R, z: p1.z + uz * P2_BUMP_R };
        next = { ...next, x: c.x, z: c.z };
      }
    }

    const meleeEq = p2EquippedMelee(prof);
    const hasMelee = Boolean(prof.hasSword || meleeEq);

    if (next.swings > prev.swings && hasMelee) {
      sfx.swing();
      heroVoice("swing", 0.55, 2);
      if (next.combo === 2) {
        sparkAt(next.x + Math.sin(next.yaw) * 1.1, next.y + 1.0, next.z + Math.cos(next.yaw) * 1.1, 6, Math.sin(next.yaw), Math.cos(next.yaw));
      }
    }
    if (next.rollT > 0 && prev.rollT <= 0 && !snap) {
      sfx.jump();
      heroVoice("jump", 0.45, 2);
    }
    if (next.jumps > prev.jumps && !snap) {
      heroVoice("jump", 0.55, 2);
      jumpStretch.current = 1;
    } else {
      jumpStretch.current = Math.max(0, jumpStretch.current - dt * 4);
    }
    if (next.swim && !prev.swim && !snap) sfx.splash();

    // Sprint dust puffs (matching P1's stride dust when sprinting on ground!)
    if (next.sprinting && next.grounded && !next.swim && t.current - lastDustT.current > 0.16) {
      lastDustT.current = t.current;
      puffAt(next.x - Math.sin(next.yaw) * 0.25, next.z - Math.cos(next.yaw) * 0.25, next.y + 0.05, true);
    }

    // Rechargeable square bombs (only when P2's own save has bombs)
    {
      const bs = splitCoop.p2Bomb;
      const bombBlocked = Boolean(live.house) || next.swim;
      if (bs.phase === "held" && bombBlocked) cancelHeld(bs);
      const bombPress = Boolean(inp.bomb) && !prev.bombWas;
      next.bombWas = Boolean(inp.bomb);
      const p2BombPose = { x: next.x, y: next.y, z: next.z, yaw: next.yaw + Math.PI, speed: next.speed };
      if (!frozen && !bombBlocked && prof.hasBombs) {
        if (bombPress) {
          const cmd = bs.phase === "held" ? "throw" : "lb";
          const res = applyBombCmd(bs, cmd, p2BombPose, ground);
          if (res.event === "spawn") sfx.pick();
          else if (res.event === "throw") sfx.throw();
          else if (res.event === "detonate" && res.blast) {
            splitCoop.p2BlastCb?.(res.blast.x, res.blast.y, res.blast.z);
          }
        } else if (bs.phase === "held" && next.swings > prev.swings) {
          if (applyBombCmd(bs, "throw", p2BombPose, ground).event === "throw") sfx.throw();
        }
      }
      stepBombBall(bs, dt, ground);
      if (bs.phase === "world" && bs.bomb) {
        const h = collide(bs.bomb.x, bs.bomb.z);
        if (h) {
          bs.bomb.x = h.x;
          bs.bomb.z = h.z;
          bounceSolid(bs.bomb);
        }
      }
      const bk = `${bs.phase}:${Math.ceil(bs.cool * 10)}`;
      if (bk !== lastBombPhase.current) {
        lastBombPhase.current = bk;
        notifySplit();
      }
    }

    // Real Bow & Arrows (uses P2's own save arrow count & equipped bow gear)
    {
      const bowPress = Boolean(inp.bow) && !prev.bowWas;
      next.bowWas = Boolean(inp.bow);
      if (!frozen && bowPress && (prof.hasBow || p2EquippedBow(prof)) && next.bowCool <= 0) {
        const eqBow = p2EquippedBow(prof);
        const shotSpec = bowShot(eqBow?.id ?? null);
        const spent = consumeP2Arrow(prof, shotSpec.cost);
        if (spent.ok) {
          splitCoop.p2Profile = spent.profile;
          updateP2SaveSlot(spent.profile.slotIndex, { arrows: spent.profile.arrows });
          const fx = Math.sin(next.yaw);
          const fz = Math.cos(next.yaw);
          const count = shotSpec.shots;
          for (let si = 0; si < count; si++) {
            const ang = next.yaw + (si - (count - 1) * 0.5) * TRIPLE_SPREAD;
            const ax = Math.sin(ang);
            const az = Math.cos(ang);
            live.arrows.push({
              x: next.x + fx * 0.65,
              y: next.y + 1.25,
              z: next.z + fz * 0.65,
              vx: ax * 26,
              vy: 1.8,
              vz: az * 26,
              age: 0,
              kind: "arrow",
              dmg: shotSpec.dmg,
            });
          }
          next.bowCool = 0.35;
          sfx.throw();
          notifySplit();
        } else {
          sfx.miss();
        }
      }
    }

    // Smooth Co-op Distance Pull Tether
    if (!live.house && !splitCoop.emote && !splitCoop.ui.p2.dead) {
      const tr = stepCoopTether(
        { x: live.x, y: live.y, z: live.z, yaw: live.yaw },
        next,
        dt,
        ground,
        collide,
        { tagActive: splitCoop.tag.active, water },
      );
      next = tr.state;
      if (tr.warped) {
        snap = true;
        sfx.ok();
      }
      splitCoop.tether = { active: tr.tether.active, dist: tr.tether.dist, strength: tr.tether.strength };
      const tk = tr.tether.active ? `1:${Math.round(tr.tether.dist)}` : "0";
      if (tk !== lastTetherKey.current) {
        lastTetherKey.current = tk;
        notifySplit();
      }
    } else if (splitCoop.tether.active) {
      splitCoop.tether = { active: false, dist: 0, strength: 0 };
      lastTetherKey.current = "0";
      notifySplit();
    }

    // Endless-fall rescue floor for Player 2
    if (!live.house && !live.dungeon && (!live.realm || live.realm === "surface")) {
      const g2 = ground(next.x, next.z);
      recordSafeGround(p2Safe.current, next.x, next.y, next.z, g2, Boolean(next.grounded && !next.swim));
      const r2 = checkFallRescue(next, g2, p2Safe.current, ground);
      if (r2) next = { ...next, x: r2.x, y: r2.y, z: r2.z, vy: 0, grounded: true };
    }

    // Sanitize P2 transform
    {
      const safe = sanitizeP2Transform(next, { x: p1.x + 1.5, y: live.y, z: p1.z, yaw: 0 });
      if (safe.x !== next.x || safe.y !== next.y || safe.z !== next.z || safe.yaw !== next.yaw) {
        next = { ...next, x: safe.x, y: safe.y, z: safe.z, yaw: safe.yaw };
      }
    }
    splitCoop.p2 = next;

    // Tag Mode stepping
    if (splitCoop.tag.active && !splitCoop.ui.p1.dead && !splitCoop.ui.p2.dead) {
      const tr = stepTagMode(
        splitCoop.tag,
        { p1: { x: live.x, y: live.y, z: live.z }, p2: { x: next.x, y: next.y, z: next.z } },
        dt,
      );
      if (tr.state !== splitCoop.tag) {
        splitCoop.tag = tr.state;
        const sec = tagFreezeCountdown(tr.state, tr.state.frozenPlayer ?? "");
        if (tr.tagged || sec !== lastTagSec.current) {
          lastTagSec.current = sec;
          if (tr.tagged) {
            try { sfx.hit(); sfx.ok(); } catch { /* ignore */ }
          }
          notifySplit();
        }
      }
    }

    // Partner Emote proximity + synced animation stepping
    {
      const near = canOfferPartnerEmote(
        { x: live.x, y: live.y, z: live.z },
        { x: next.x, y: next.y, z: next.z },
        { aDead: splitCoop.ui.p1.dead, bDead: splitCoop.ui.p2.dead, activeEmote: Boolean(splitCoop.emote) },
      );
      if (near !== splitCoop.emoteNear) {
        splitCoop.emoteNear = near;
        notifySplit();
      }
      if (splitCoop.emote) {
        const er = stepPartnerEmote(splitCoop.emote, dt);
        splitCoop.emote = er.session;
        if (er.burstEvent) {
          try {
            if (er.burstEvent === "highfive") sfx.ok();
            else if (er.burstEvent === "backflip_over") sfx.jump();
            else sfx.collect();
          } catch { /* ignore */ }
        }
        if (er.completed) notifySplit();
      }
    }

    // Player 2 sword hit circle (only when P2 actually owns a sword/melee weapon)
    splitCoop.p2Slash = frozen || !hasMelee ? null : p2SlashAt(next, splitCoop.p2Slash);
    if (splitCoop.p2Slash && meleeEq?.id === "giant_glowing_sword") {
      splitCoop.p2Slash.r += 0.65;
    }

    // Camera 2
    splitCoop.cam2 = stepCam2(splitCoop.cam2, inp, next.yaw, next.speed > 0.3, dt);
    const pose = cam2Pose(next, splitCoop.cam2.yaw, splitCoop.cam2.pitch);
    const want = live.house ? 1 : cam2Keep(next, pose, blocked, ground);
    splitCoop.cam2Keep = snap ? want : easeKeep(splitCoop.cam2Keep, want, dt);
    const spot = cam2Clamp(next, pose, splitCoop.cam2Keep, ground);
    const k = snap ? 1 : 1 - Math.exp(-9 * dt);
    cam2.position.set(
      cam2.position.x + (spot.x - cam2.position.x) * k,
      cam2.position.y + (spot.y - cam2.position.y) * k,
      cam2.position.z + (spot.z - cam2.position.z) * k,
    );
    if (!live.house && blocked(cam2.position.x, cam2.position.z)) cam2.position.set(spot.x, Math.max(spot.y, cam2.position.y), spot.z);
    if (live.house) clampHouseCam(cam2);
    if (!live.house && !live.dungeon) {
      const swept2 = sweepCamera3D(
        { x: next.x, y: next.y + 1.35, z: next.z },
        cam2.position,
        ground,
        (px, pz) => blocked(px, pz),
        worldId === "meadow" ? (px, pz) => roofAt(px, pz, worldId) : undefined,
      );
      cam2.position.set(swept2.x, swept2.y, swept2.z);
    } else {
      cam2.position.y = Math.max(cam2.position.y, ground(cam2.position.x, cam2.position.z) + 0.45);
    }
    cam2.lookAt(pose.lx, pose.ly, pose.lz);
    splitCoop.cam2Pos = { x: cam2.position.x, y: cam2.position.y, z: cam2.position.z };

    // Position the real Hero root in the world (Humanoid + HeroProposalRig animate all joints below!)
    const r = root.current;
    if (r) {
      r.visible = splitCoop.p2Synced && !splitCoop.ui.p2.dead;
      if (splitCoop.emote) {
        const ep = samplePartnerEmotePoses(splitCoop.emote);
        const mine = splitCoop.emote.initiator === "p2" ? ep.a : ep.b;
        r.position.set(mine.x, mine.y, mine.z);
        r.rotation.set(0, mine.yaw, 0);
      } else {
        r.position.set(next.x, next.y, next.z);
        r.rotation.set(0, next.yaw, 0);
      }
    }

    // Feed P2's own movement, combat, and save-profile state into `live` for the real Hero's useFrame pass
    const bombHeld = splitCoop.p2Bomb.phase === "held";
    const held = p2HeldState(prof, bombHeld, next.swingT);
    const yawRate = dt > 1e-4 ? wrapAng(next.yaw - prev.yaw) / dt : 0;
    const hurtT = Math.max(0, 0.45 - (live.playT - splitCoop.p2HurtT));
    const b = bridgeRef.current;
    b.bladeMode = held.bladeMode;
    b.bombHeld = bombHeld;
    b.snap = applyP2ToLive(live as unknown as Record<string, unknown>, next, prof, b.scratch, {
      bombHeld,
      yawRate,
      jumpStretch: jumpStretch.current,
      hurtT,
    });
  });

  return null;
}

/**
 * Mounted AFTER <Humanoid hero /> so its useFrame runs immediately after the real Hero finishes animating Player 2:
 * ensures P2's own sword blade variant & held bomb visibility match P2's save, then restores Player 1's `live`.
 */
function P2LiveSwapOut({
  root,
  bridgeRef,
}: {
  root: React.RefObject<THREE.Group | null>;
  bridgeRef: React.RefObject<BridgeBox>;
}) {
  const bladeRef = useRef<THREE.Object3D | null>(null);
  const bombRef = useRef<THREE.Object3D | null>(null);

  useFrame(() => {
    const b = bridgeRef.current;
    if (!b.snap) return;
    const r = root.current;
    if (r) {
      if (!bladeRef.current) bladeRef.current = r.getObjectByName("heroBlade") ?? null;
      if (bladeRef.current) {
        for (const child of bladeRef.current.children) {
          if (child.name) child.visible = child.name === b.bladeMode;
        }
      }
      if (!bombRef.current) bombRef.current = r.getObjectByName("heroHeldBomb") ?? null;
      if (bombRef.current) {
        bombRef.current.visible = b.bombHeld;
      }
    }
    restoreP1Live(live as unknown as Record<string, unknown>, b.snap, b.scratch);
    b.snap = null;
  });

  return null;
}

/** Builds the real HeroLookPick + HumanLook from Player 2's save profile (matching N64Hero in actors.tsx). */
function p2HeroLooks(prof: P2ProfileInfo): {
  gender: "boy" | "girl";
  ctxLook: HeroLookPick;
  humanLook: HumanLook;
  outfitOverride: string;
} {
  const gender: "boy" | "girl" = prof.heroGender === "girl" ? "girl" : "boy";
  const base = gender === "girl" ? GIRL_LOOK : BOY_LOOK;
  const pick = prof.heroLook;
  const suit =
    prof.wearSuit === "water"
      ? SUIT_LOOK.water
      : prof.wearSuit === "heat"
        ? SUIT_LOOK.heat
        : heroOutfitById(prof.heroOutfit as Parameters<typeof heroOutfitById>[0]);
  const ctxLook: HeroLookPick = {
    ...base,
    ...(pick ?? {}),
    tunic: suit?.tunic ?? pick?.tunic ?? base.tunic,
    pants: suit?.pants ?? pick?.pants ?? base.pants,
    boots: suit?.boots ?? pick?.boots ?? base.boots,
  };
  const humanLook: HumanLook = {
    tunic: suit?.tunic ?? pick?.tunic ?? base.tunic,
    sash: suit?.sash ?? (gender === "girl" ? "#c45c38" : "#c9a227"),
    cap: undefined,
    hair: pick?.hair || base.hair,
    skin: pick?.skin ?? base.skin,
    boots: suit?.boots ?? pick?.boots ?? base.boots,
    pants: suit?.pants ?? pick?.pants ?? base.pants,
    shirt: "#e8dcc4",
    longHair: false,
    heroGirl: gender === "girl",
    eyes: pick?.eyes ?? base.eyes,
    eyeShape: pick?.eyeShape ?? base.eyeShape,
    lashes: pick?.lashes ?? base.lashes,
    mouth: pick?.mouth ?? base.mouth,
    nose: pick?.nose ?? base.nose,
    brows: pick?.brows ?? base.brows,
    blush: pick?.blush ?? base.blush,
    blushAmt: pick?.blushAmt ?? 0.16,
    hairStyle: pick?.hairStyle ?? base.hairStyle,
    freckles: Boolean(pick?.freckles),
    blushOn: Boolean(pick?.blushOn),
    bare: false,
  };
  return { gender, ctxLook, humanLook, outfitOverride: p2VisualOutfitId(prof) };
}

function P2RealHero({
  root,
  worldId,
  collide,
  paused,
  profile,
}: {
  root: React.RefObject<THREE.Group | null>;
  worldId: string;
  collide: Collide;
  paused: boolean;
  profile: P2ProfileInfo;
}) {
  const bridgeRef = useRef<BridgeBox>({
    snap: null,
    bladeMode: "steel",
    bombHeld: false,
    scratch: createP2AnimScratch(),
  });
  const { gender, ctxLook, humanLook, outfitOverride } = useMemo(() => p2HeroLooks(profile), [profile]);

  return (
    <>
      <P2LiveSwapIn root={root} worldId={worldId} collide={collide} paused={paused} bridgeRef={bridgeRef} />
      <group rotation={[0, Math.PI, 0]}>
        <HeroLookCtx.Provider
          value={{
            look: ctxLook,
            gender,
            plainLook: false,
            outfitOverride,
            questsOverride: profile.quests,
            playerId: "p2",
            p2Profile: profile,
          }}
        >
          <Humanoid look={humanLook} hero moodId="hero" />
        </HeroLookCtx.Provider>
      </group>
      <P2LiveSwapOut root={root} bridgeRef={bridgeRef} />
    </>
  );
}

export function CoopP2({ worldId, collide, paused }: { worldId: string; collide: Collide; paused: boolean }) {
  const [, setSplitRev] = useState(0);
  useEffect(() => subscribeSplit(() => setSplitRev((n) => n + 1)), []);
  const root = useRef<THREE.Group>(null);
  const prof = splitCoop.p2Profile;
  // NUM-131: never render a fake non-profile Player 2.
  if (!prof) return null;

  return (
    <>
      <PartnerEmoteFx />
      <P2BombMesh />
      <P2SlashArc />
      <CoopTetherBeam />
      <group ref={root} name="coopP2-nhRoot" visible={false} userData={{ noCull: true }}>
        <P2RealHero key={prof.slotIndex} root={root} worldId={worldId} collide={collide} paused={paused} profile={prof} />
      </group>
    </>
  );
}
