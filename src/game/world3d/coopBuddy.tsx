/**
 * NUM-45 SPLIT_COOP (Run 545): Player 2 in the world. A friendly companion hero in an emerald-teal tunic with a warm
 * amber scarf (so the two players can tell themselves apart at a glance), a little teal gem floating over the head
 * (easy to spot in Player 1's view), and a wooden-hilted sword. Original, low-poly, about 20 draw calls.
 *
 * Mounted only while split screen is on. It steps Player 2 with the pure rules in splitCoopRules (same collision and
 * ground as Player 1, passed in from WorldCanvas), keeps Player 2 near Player 1 and in the same room, and flies
 * Player 2's camera (splitCoopRender.cam2) behind them.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { checkFallRescue, makeSafeSpot, recordSafeGround } from "./fallRescue";
import { sweepCamera3D } from "./camTerrain";
import { roofAt } from "./house";
import { heightAt, mainPondSwimY, bigLakeSwimY, seaSwimY, pondWetU, standingInWater } from "./field";
import { onSurface } from "./realms";
import { isHeld } from "../input";
import { sfx, heroVoice } from "../audio";
import { useGame } from "../store";
import { distinctP2Look, type HeroLookPick } from "../looks";
import { LookHead } from "./heroes";
import { HeroProposalRig, type HeroRigRefs, type HeroRigGear } from "./people/heroProposal";
import { HeroLookCtx } from "./heroLookCtx";
import { splitCoop, readP2Pad, notifySplit } from "./splitCoop";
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
} from "./partnerTagRules";
import { cam2 } from "./splitCoopRender";
import { clampHouseCam } from "./house";
import { pushP2FromNpcs,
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
  type Collide,
} from "./splitCoopRules";

export const P2_COLORS = {
  tunic: "#1f9d85",
  tunicDark: "#167566",
  scarf: "#f0a43a",
  belt: "#6b4226",
  buckle: "#f2c94c",
  pants: "#4a3a5c",
  boot: "#5a3b22",
  skin: "#f1c9a5",
  hair: "#7a4526",
  eye: "#24345e",
  blade: "#dfe7ef",
  gem: "#3fe0c0",
} as const;

type Mats = Record<keyof typeof P2_COLORS, THREE.Material>;
function darker(hex: string, k: number) {
  return `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
}
/**
 * NUM-45 Run 547 CUSTOMIZER: Player 2's colours come from Player 2's own customized look (tunic, trousers, boots,
 * skin, hair, eyes); the scarf, belt, blade and marker gem stay Player 2's.
 */
export function p2Colors(look: HeroLookPick): Record<keyof typeof P2_COLORS, string> {
  return {
    ...P2_COLORS,
    tunic: look.tunic,
    tunicDark: darker(look.tunic, 0.76),
    pants: look.pants,
    boot: look.boots,
    skin: look.skin,
    hair: look.hair,
    eye: look.eyes,
  };
}
function makeMats(cols: Record<keyof typeof P2_COLORS, string>): Mats {
  const m = {} as Mats;
  for (const k of Object.keys(cols) as (keyof typeof P2_COLORS)[]) {
    m[k] =
      k === "gem"
        ? new THREE.MeshBasicMaterial({ color: cols[k] })
        : new THREE.MeshLambertMaterial({ color: cols[k], emissive: k === "eye" ? "#000000" : cols[k], emissiveIntensity: k === "eye" ? 0 : 0.08 });
  }
  return m;
}

/** Player 2's look as worn in the world: their own pick, never a twin of Player 1. */
export function useP2Look() {
  const p1 = useGame((s) => s.heroLook);
  const p2 = useGame((s) => s.p2Look);
  const gender = useGame((s) => s.p2Gender);
  const picked = useGame((s) => s.p2Picked);
  const prof = splitCoop.p2Profile;
  const look = useMemo(() => (prof ? prof.heroLook : picked ? p2 : distinctP2Look(p1, p2)), [prof, p1, p2, picked]);
  return { look, gender: prof ? prof.heroGender : gender };
}

/** The companion hero. Built facing +z (its forward), so rotation.y = yaw points it along (sin yaw, cos yaw). */
export function BuddyModel({ refs, look, gender }: { look: HeroLookPick; gender: "boy" | "girl"; refs: { lLeg: React.RefObject<THREE.Group | null>; rLeg: React.RefObject<THREE.Group | null>; lArm: React.RefObject<THREE.Group | null>; rArm: React.RefObject<THREE.Group | null>; body: React.RefObject<THREE.Group | null>; gem: React.RefObject<THREE.Mesh | null> } }) {
  const m = useMemo(() => makeMats(p2Colors(look)), [look]);
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m]);
  const g = useMemo(
    () => ({
      limb: new THREE.CapsuleGeometry(0.068, 0.36, 4, 8),
      arm: new THREE.CapsuleGeometry(0.056, 0.32, 4, 8),
      hand: new THREE.SphereGeometry(0.065, 10, 8),
      boot: new THREE.BoxGeometry(0.15, 0.12, 0.24),
      torso: new THREE.CylinderGeometry(0.19, 0.25, 0.5, 12),
      skirt: new THREE.CylinderGeometry(0.25, 0.31, 0.2, 12, 1, true),
      belt: new THREE.TorusGeometry(0.235, 0.035, 6, 16),
      buckle: new THREE.BoxGeometry(0.08, 0.07, 0.03),
      scarf: new THREE.TorusGeometry(0.16, 0.055, 8, 16),
      grip: new THREE.CylinderGeometry(0.022, 0.022, 0.16, 6),
      guard: new THREE.BoxGeometry(0.2, 0.035, 0.05),
      blade: new THREE.BoxGeometry(0.06, 0.62, 0.018),
      gem: new THREE.OctahedronGeometry(0.11, 0),
    }),
    [],
  );
  return (
    <group ref={refs.body}>
      {/* legs (pivot at the hip) */}
      {([[-0.1, refs.lLeg], [0.1, refs.rLeg]] as const).map(([x, r], i) => (
        <group key={i} ref={r} position={[x, 0.74, 0]}>
          <mesh geometry={g.limb} material={m.pants} position={[0, -0.3, 0]} />
          <mesh geometry={g.boot} material={m.boot} position={[0, -0.66, 0.04]} />
        </group>
      ))}
      {/* tunic, skirt, belt, scarf */}
      <mesh geometry={g.torso} material={m.tunic} position={[0, 1.0, 0]} />
      <mesh geometry={g.skirt} material={m.tunicDark} position={[0, 0.7, 0]} />
      <mesh geometry={g.belt} material={m.belt} position={[0, 0.8, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <mesh geometry={g.buckle} material={m.buckle} position={[0, 0.8, 0.255]} />
      <mesh geometry={g.scarf} material={m.scarf} position={[0, 1.24, 0]} rotation={[Math.PI / 2, 0, 0]} />
      {/* arms (pivot at the shoulder); the right hand holds the sword */}
      <group ref={refs.lArm} position={[-0.25, 1.18, 0]}>
        <mesh geometry={g.arm} material={m.tunic} position={[0, -0.22, 0]} />
        <mesh geometry={g.hand} material={m.skin} position={[0, -0.46, 0]} />
      </group>
      <group ref={refs.rArm} position={[0.25, 1.18, 0]}>
        <mesh geometry={g.arm} material={m.tunic} position={[0, -0.22, 0]} />
        <mesh geometry={g.hand} material={m.skin} position={[0, -0.46, 0]} />
        <group position={[0, -0.48, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh geometry={g.grip} material={m.belt} />
          <mesh geometry={g.guard} material={m.buckle} position={[0, 0.09, 0]} />
          <mesh geometry={g.blade} material={m.blade} position={[0, 0.41, 0]} />
        </group>
      </group>
      {/* Run 547: Player 2's real customized head (sculpted face, eye shape, freckles, blush and 3D hair). Head space
          faces -Z with the skull centre at (0, 0.8, 0.02); the buddy faces +Z, so it is turned round and sized onto
          the neck. */}
      <group position={[0, 1.47 - 0.8 * P2_HEAD_K, 0]} rotation={[0, Math.PI, 0]} scale={P2_HEAD_K}>
        <LookHead look={look} girl={gender === "girl"} />
      </group>
      {/* Player 2 marker gem */}
      <mesh ref={refs.gem} geometry={g.gem} material={m.gem} position={[0, 2.0, 0]} />
      {/* soft ground shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} renderOrder={-1}>
        <circleGeometry args={[0.4, 14]} />
        <meshBasicMaterial color="#1a140c" transparent opacity={0.28} depthWrite={false} />
      </mesh>
    </group>
  );
}

const P2_HEAD_K = 0.7;
/** NUM-93: Player 1 / Player 2 bump radius (m). */
export const P2_BUMP_R = 0.72;
const _dir = new THREE.Vector3();


/** NUM-94: Joyful 3D sparkle burst at the midpoint of an active partner emote (16 tiny diamonds, 1 draw-light group). */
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

export function CoopP2({ worldId, collide, paused }: { worldId: string; collide: Collide; paused: boolean }) {
  const { camera } = useThree();
  const p2 = useP2Look();
  const root = useRef<THREE.Group>(null);
  // NUM-93 P2_HERO (Kal t1486u): the pose is solved on plain (unrendered) groups as before, then copied onto the anchors
  // the real full-height hero rig (HeroProposalRig, puppet mode) rides, wearing Player 2's own customized look.
  const refs = {
    lLeg: useRef<THREE.Group>(new THREE.Group()),
    rLeg: useRef<THREE.Group>(new THREE.Group()),
    lArm: useRef<THREE.Group>(new THREE.Group()),
    rArm: useRef<THREE.Group>(new THREE.Group()),
    body: useRef<THREE.Group>(new THREE.Group()),
    gem: useRef<THREE.Mesh>(null),
  };
  const anchors = useMemo<HeroRigRefs>(() => {
    const g = () => ({ current: new THREE.Group() as THREE.Group | null });
    const a = { root: g(), torso: g(), head: g(), lArm: g(), rArm: g(), lFore: g(), rFore: g(), lHand: g(), rHand: g(), lLeg: g(), rLeg: g(), lShin: g(), rShin: g(), lBoot: g(), rBoot: g() };
    a.torso.current!.position.y = 0.58;
    return a as unknown as HeroRigRefs;
  }, []);
  const handHold = useRef<THREE.Group>(null);
  const swordG = useRef<THREE.Group>(null);
  const gear = useMemo(() => ({ hand: handHold, bowHand: { current: null }, blade: swordG, shieldUp: { current: null }, shield: { current: null }, sheath: { current: null } }) as unknown as HeroRigGear, []);
  const floorY = useRef(0);
  const t = useRef(0);
  const lastTagSec = useRef(0);
  const lastRespSec = useRef("");
  const p2Safe = useRef(makeSafeSpot(0, 0, 0));
  const ground = useMemo(() => (x: number, z: number) => (live.house || !onSurface() ? floorY.current : heightAt(x, z)), []);
  // Run 546: the same water Player 1 swims in: the woods lake, the big lakes and the island sea (open meadow), and the
  // little ponds elsewhere. Indoors, in a dungeon or under the surface there is none.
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
  useFrame((_, rawDt) => {
    if (!splitCoop.on) return;
    const dt = Math.min(0.05, Math.max(0, rawDt));
    t.current += dt;
    const key = roomKey(worldId, live.house, live.realm);
    const p1 = { x: live.x, z: live.z, yaw: live.yaw };
    let snap = false;
    // NUM-93 (Kal t1514u): no distance limit: only a room change (house, realm, world) brings Player 2 over.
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
    // NUM-94: Independent per-player death/respawn timer stepping (never pauses the other player)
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
    // NUM-89 SOLID_NPCS: Player 2 is pushed clear of villagers every frame (standing still or walking slowly).
    if (!live.house) next = pushP2FromNpcs(next, Object.values(live.npcPos), collide);
    // NUM-93 (Kal t1514u): the distance leash is gone, the players roam freely. (Kal t1507u) Players are solid: a
    // soft cylinder push keeps Player 2 from walking through Player 1.
    {
      const dx = next.x - p1.x, dz = next.z - p1.z, d = Math.hypot(dx, dz);
      if (d < P2_BUMP_R && Math.abs(next.y - live.y) < 1.6) {
        const ux = d > 1e-4 ? dx / d : Math.sin(next.yaw), uz = d > 1e-4 ? dz / d : Math.cos(next.yaw);
        const c = collide(p1.x + ux * P2_BUMP_R, p1.z + uz * P2_BUMP_R) ?? { x: p1.x + ux * P2_BUMP_R, z: p1.z + uz * P2_BUMP_R };
        next = { ...next, x: c.x, z: c.z };
      }
    }
    if (next.swings > prev.swings) {
      sfx.swing();
      heroVoice("swing", 0.55, 2); // NUM-99: Player 2's own swing voice (p2Gender + age)
    }
    if (next.jumps > prev.jumps && !snap) heroVoice("jump", 0.55, 2); // NUM-99: Player 2's jump voice
    if (next.swim && !prev.swim && !snap) sfx.splash();
    // Run 553 NUM-90: ironclad endless-fall rescue floor for Player 2.
    if (!live.house && !live.dungeon && (!live.realm || live.realm === "surface")) {
      const g2 = ground(next.x, next.z);
      recordSafeGround(p2Safe.current, next.x, next.y, next.z, g2, Boolean(next.grounded && !next.swim));
      const r2 = checkFallRescue(next, g2, p2Safe.current, ground);
      if (r2) next = { ...next, x: r2.x, y: r2.y, z: r2.z, vy: 0, grounded: true };
    }
    // NUM-94 Part 5: sanitize P2 transform so NaN/runaway values can never place P2 onto P1's near plane
    {
      const safe = sanitizeP2Transform(next, { x: p1.x + 1.5, y: live.y, z: p1.z, yaw: 0 });
      if (safe.x !== next.x || safe.y !== next.y || safe.z !== next.z || safe.yaw !== next.yaw) {
        next = { ...next, x: safe.x, y: safe.y, z: safe.z, yaw: safe.yaw };
      }
    }
    splitCoop.p2 = next;
    // NUM-94 Part 4: Tag Mode stepping (touch transfers glowing red eyes + 5s freeze countdown)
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
    // NUM-94 Part 3: Partner Emote proximity + synced animation stepping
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
    // Run 546: Player 2's sword hit circle (FoeBody reads it; once per swing per foe).
    splitCoop.p2Slash = frozen ? null : p2SlashAt(next, splitCoop.p2Slash);
    splitCoop.cam2 = stepCam2(splitCoop.cam2, inp, next.yaw, next.speed > 0.3, dt);
    // camera
    const pose = cam2Pose(next, splitCoop.cam2.yaw, splitCoop.cam2.pitch);
    // Run 546: pull the camera in front of walls, buildings, dungeon walls and cliff faces, and keep it above the
    // ground (the old clamp only checked the ground right under the lens, so it slid through walls).
    const want = live.house ? 1 : cam2Keep(next, pose, blocked, ground);
    splitCoop.cam2Keep = snap ? want : easeKeep(splitCoop.cam2Keep, want, dt);
    const spot = cam2Clamp(next, pose, splitCoop.cam2Keep, ground);
    const k = snap ? 1 : 1 - Math.exp(-9 * dt);
    cam2.position.set(cam2.position.x + (spot.x - cam2.position.x) * k, cam2.position.y + (spot.y - cam2.position.y) * k, cam2.position.z + (spot.z - cam2.position.z) * k);
    // The lag must not drag the lens back through a wall: re-check the smoothed spot and snap it in if it is blocked.
    if (!live.house && blocked(cam2.position.x, cam2.position.z)) cam2.position.set(spot.x, Math.max(spot.y, cam2.position.y), spot.z);
    if (live.house) clampHouseCam(cam2);
    // Run 553 NUM-90: smart 3D camera sweep for P2 against terrain, walls, roofs and cliffs.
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
    // model
    const r = root.current;
    if (!r) return;
    r.visible = splitCoop.p2Synced && !splitCoop.ui.p2.dead;
    if (splitCoop.emote) {
      const ep = samplePartnerEmotePoses(splitCoop.emote);
      const mine = splitCoop.emote.initiator === "p2" ? ep.a : ep.b;
      r.position.set(mine.x, mine.y, mine.z);
      r.rotation.y = mine.yaw;
      r.rotation.x = mine.pitch;
      const A = anchors;
      A.lLeg.current!.rotation.x = -mine.lLegX;
      A.rLeg.current!.rotation.x = -mine.rLegX;
      A.lArm.current!.rotation.set(-mine.lArmX, 0, mine.lArmZ);
      A.rArm.current!.rotation.set(-mine.rArmX, 0, mine.rArmZ);
      A.lFore.current!.rotation.x = 0.22;
      A.rFore.current!.rotation.x = 0.22;
      A.torso.current!.position.y = 0.58 + mine.torsoBob;
      if (refs.gem.current) {
        refs.gem.current.position.y = 2.15 + Math.sin(t.current * 2.4) * 0.06;
        refs.gem.current.rotation.y = t.current * 1.6;
      }
      return;
    }
    // Run 546: swimming, the body floats chest-deep at the surface with a gentle bob, tipped forward into a stroke.
    const swimLift = next.swim ? 0.62 + Math.sin(t.current * 2.2) * 0.05 : 0;
    r.position.set(next.x, next.y + swimLift, next.z);
    r.rotation.y = next.yaw;
    r.rotation.x = next.swim ? Math.min(1, next.speed / 1.6) * 0.75 : 0;
    const run = Math.min(1, next.speed / 3.8);
    const sw = Math.sin(next.walkPhase) * 0.65 * run;
    const air = next.grounded ? 0 : 1;
    if (next.swim) {
      // flutter kick + overhead stroke
      const st = t.current * (2.4 + run * 2.6);
      if (refs.lLeg.current) refs.lLeg.current.rotation.x = Math.sin(st * 2) * 0.35;
      if (refs.rLeg.current) refs.rLeg.current.rotation.x = -Math.sin(st * 2) * 0.35;
      if (refs.lArm.current) refs.lArm.current.rotation.x = -1.6 + Math.sin(st) * 1.1;
      if (refs.rArm.current) refs.rArm.current.rotation.x = next.swingT > 0 ? -2.6 + (1 - next.swingT / 0.34) * 2.3 : -1.6 - Math.sin(st) * 1.1;
      if (refs.body.current) refs.body.current.position.y = 0;
    } else {
    if (refs.lLeg.current) refs.lLeg.current.rotation.x = air ? -0.5 : sw;
    if (refs.rLeg.current) refs.rLeg.current.rotation.x = air ? 0.3 : -sw;
    if (refs.lArm.current) refs.lArm.current.rotation.x = next.guard ? -1.3 : -sw * 0.8 - air * 0.6;
    if (refs.rArm.current) {
      if (next.swingT > 0) {
        const u = 1 - next.swingT / 0.34;
        refs.rArm.current.rotation.x = -2.6 + u * 2.3;
      } else refs.rArm.current.rotation.x = sw * 0.8 - air * 0.6;
    }
    if (refs.body.current) refs.body.current.position.y = next.grounded ? Math.abs(Math.cos(next.walkPhase)) * 0.04 * run : 0;
    }
    // copy the solved pose onto the hero rig's anchors (the rig faces -Z: forward swings flip sign)
    {
      const A = anchors;
      A.lLeg.current!.rotation.x = -refs.lLeg.current!.rotation.x;
      A.rLeg.current!.rotation.x = -refs.rLeg.current!.rotation.x;
      A.lArm.current!.rotation.set(-refs.lArm.current!.rotation.x, 0, -0.26);
      A.rArm.current!.rotation.set(-refs.rArm.current!.rotation.x, 0, 0.26);
      A.lFore.current!.rotation.x = 0.22;
      A.rFore.current!.rotation.x = 0.3;
      A.torso.current!.position.y = 0.58 + refs.body.current!.position.y;
    }
    if (refs.gem.current) {
      refs.gem.current.position.y = 2.15 + Math.sin(t.current * 2.4) * 0.06;
      refs.gem.current.rotation.y = t.current * 1.6;
    }
  });
  return (
    <>
    <PartnerEmoteFx />
    <group ref={root} name="coopP2-nhRoot" visible={false} userData={{ noCull: true }}>
      {/* NUM-93: the same full-height hero as Player 1 (soles at 0: stand lift 0.165, root 1.1, body lift 0.04), turned
          to face +Z like the rest of Player 2's rules, in Player 2's look with the clean starting outfit + sword. */}
      <group rotation={[0, Math.PI, 0]}>
        <group position={[0, 0.165, 0]}>
          <group scale={1.1}>
            <group position={[0, 0.04, 0]}>
              <HeroLookCtx.Provider value={{ look: p2.look, gender: p2.gender, plainLook: true }}>
                <HeroProposalRig refs={anchors} gear={gear} puppet />
              </HeroLookCtx.Provider>
              <group ref={handHold}>
                <group ref={swordG} position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.8}>
                  <mesh castShadow>
                    <cylinderGeometry args={[0.022, 0.022, 0.16, 6]} />
                    <meshLambertMaterial color="#6b4226" />
                  </mesh>
                  <mesh position={[0, 0.09, 0]} castShadow>
                    <boxGeometry args={[0.2, 0.035, 0.05]} />
                    <meshLambertMaterial color="#c9a24a" />
                  </mesh>
                  <mesh position={[0, 0.41, 0]} castShadow>
                    <boxGeometry args={[0.06, 0.62, 0.018]} />
                    <meshLambertMaterial color="#dfe7ef" />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
      <mesh ref={refs.gem} position={[0, 2.15, 0]}>
        <octahedronGeometry args={[0.11, 0]} />
        <meshBasicMaterial color={P2_COLORS.gem} />
      </mesh>
    </group>
    </>
  );
}
