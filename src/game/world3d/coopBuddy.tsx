/**
 * NUM-45 SPLIT_COOP (Run 545): Player 2 in the world. A friendly companion hero in an emerald-teal tunic with a warm
 * amber scarf (so the two players can tell themselves apart at a glance), a little teal gem floating over the head
 * (easy to spot in Player 1's view), and a wooden-hilted sword. Original, low-poly, about 20 draw calls.
 *
 * Mounted only while split screen is on. It steps Player 2 with the pure rules in splitCoopRules (same collision and
 * ground as Player 1, passed in from WorldCanvas), keeps Player 2 near Player 1 and in the same room, and flies
 * Player 2's camera (splitCoopRender.cam2) behind them.
 */
import { useEffect, useMemo, useRef, useState } from "react";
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
import { splitCoop, readP2Pad, notifySplit, subscribeSplit } from "./splitCoop";
import { p2EquippedMelee, p2EquippedBow } from "./p2GearRules";
import { applyBombCmd, bounceSolid, cancelHeld, stepBombBall, BOMB_HALF } from "../bombBall";
import { bowShot, TRIPLE_SPREAD } from "../heroGear";
import { FOE_MAT } from "./compendium/foeMats";
import { weaponModel } from "./soldiers/soldierWeaponModels";
import { sparkAt } from "./fx";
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
  stepCoopTether,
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

/** NUM-114: Player 2's own rechargeable square bomb in 3D (held overhead or tumbling in the world). */
function P2BombMesh() {
  const g = useRef<THREE.Group>(null);
  const pulseMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#4af0ff", toneMapped: false }), []);
  useEffect(() => () => pulseMat.dispose(), [pulseMat]);
  useFrame(({ clock }) => {
    const grp = g.current;
    if (!grp) return;
    const bs = splitCoop.p2Bomb;
    if (!splitCoop.on || (bs.phase !== "held" && bs.phase !== "world")) {
      grp.visible = false;
      return;
    }
    grp.visible = true;
    const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 11);
    pulseMat.color.setRGB(0.2 + pulse * 0.45, 0.85 + pulse * 0.15, 1.0);
    if (bs.phase === "held") {
      const p2 = splitCoop.p2;
      grp.position.set(p2.x, p2.y + 2.05, p2.z);
      grp.rotation.set(0, p2.yaw + clock.elapsedTime * 1.4, 0);
    } else if (bs.bomb) {
      grp.position.set(bs.bomb.x, bs.bomb.y, bs.bomb.z);
      grp.rotation.set(bs.bomb.rx, bs.bomb.ry, bs.bomb.rz);
    }
  });
  const s = BOMB_HALF * 2;
  return (
    <group ref={g} visible={false} name="p2-bomb-cube">
      <mesh castShadow>
        <boxGeometry args={[s, s, s]} />
        <meshLambertMaterial color="#1f4c7a" emissive="#12385c" emissiveIntensity={0.35} />
      </mesh>
      <mesh material={pulseMat}>
        <boxGeometry args={[s * 1.04, s * 0.18, s * 1.04]} />
      </mesh>
      <mesh material={pulseMat}>
        <boxGeometry args={[s * 0.18, s * 1.04, s * 1.04]} />
      </mesh>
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

/** NUM-114: Player 2's real equipped melee gear weapon (or standard Hero's Sword). */
function P2HeldWeapon({ swordG }: { swordG: React.RefObject<THREE.Group | null> }) {
  const prof = splitCoop.p2Profile;
  const equipped = p2EquippedMelee(prof);
  if (prof && !prof.hasSword && !equipped) return null;
  if (equipped) {
    const m = weaponModel(equipped.model);
    const isGiant = equipped.id === "giant_glowing_sword";
    const k = isGiant ? 1.06 : Math.min(1.1, 1.05 / Math.max(0.5, m.len));
    return (
      <group ref={swordG} position={[0, -0.04, 0]} rotation={[Math.PI / 2, 0, 0]} scale={k}>
        <mesh geometry={m.geo} material={FOE_MAT} castShadow />
        {equipped.glow ? (
          <mesh geometry={m.geo} scale={isGiant ? 1.08 : 1.06}>
            <meshBasicMaterial color={equipped.glow} transparent opacity={isGiant ? 0.36 : 0.28} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        ) : null}
      </group>
    );
  }
  return (
    <group ref={swordG} position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.92}>
      <mesh castShadow>
        <cylinderGeometry args={[0.024, 0.024, 0.18, 6]} />
        <meshLambertMaterial color="#5c381f" />
      </mesh>
      <mesh position={[0, 0.1, 0]} castShadow>
        <boxGeometry args={[0.24, 0.04, 0.055]} />
        <meshLambertMaterial color="#d4ae4e" />
      </mesh>
      <mesh position={[0, 0.48, 0]} castShadow>
        <boxGeometry args={[0.068, 0.72, 0.02]} />
        <meshLambertMaterial color="#e6eef6" />
      </mesh>
    </group>
  );
}

/** NUM-114: Player 2's real equipped shield (mounted on forearm while guarding, stowed on back otherwise). */
function P2ShieldMesh() {
  return (
    <group scale={0.78}>
      <mesh castShadow>
        <boxGeometry args={[0.42, 0.52, 0.06]} />
        <meshLambertMaterial color="#275e96" />
      </mesh>
      <mesh position={[0, 0, 0.036]}>
        <boxGeometry args={[0.46, 0.56, 0.02]} />
        <meshLambertMaterial color="#c9a24a" />
      </mesh>
      <mesh position={[0, 0, 0.05]}>
        <octahedronGeometry args={[0.1, 0]} />
        <meshLambertMaterial color="#ffd866" />
      </mesh>
    </group>
  );
}

export function CoopP2({ worldId, collide, paused }: { worldId: string; collide: Collide; paused: boolean }) {
  const { camera } = useThree();
  const [, setSplitRev] = useState(0);
  useEffect(() => subscribeSplit(() => setSplitRev((n) => n + 1)), []);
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
  const shieldUpRef = useRef<THREE.Group>(null);
  const shieldBackRef = useRef<THREE.Group>(null);
  const gear = useMemo(
    () => ({ hand: handHold, bowHand: { current: null }, blade: swordG, shieldUp: shieldUpRef, shield: shieldBackRef, sheath: { current: null } }) as unknown as HeroRigGear,
    [],
  );
  const floorY = useRef(0);
  const t = useRef(0);
  const lastTagSec = useRef(0);
  const lastRespSec = useRef("");
  const lastTetherKey = useRef("");
  const lastBombPhase = useRef("");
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
      // NUM-114: crisp hit-spark shimmer at blade arc on heavy/combo finisher
      if (next.combo === 2) {
        sparkAt(next.x + Math.sin(next.yaw) * 1.1, next.y + 1.0, next.z + Math.cos(next.yaw) * 1.1, 6, Math.sin(next.yaw), Math.cos(next.yaw));
      }
    }
    if (next.rollT > 0 && prev.rollT <= 0 && !snap) {
      sfx.jump();
      heroVoice("jump", 0.45, 2);
    }
    if (next.jumps > prev.jumps && !snap) heroVoice("jump", 0.55, 2); // NUM-99: Player 2's jump voice
    if (next.swim && !prev.swim && !snap) sfx.splash();

    // NUM-114: Player 2 rechargeable square bombs (1.2s cooldown, infinite, NO numeric bomb count)
    {
      const bs = splitCoop.p2Bomb;
      const bombBlocked = Boolean(live.house) || next.swim;
      if (bs.phase === "held" && bombBlocked) cancelHeld(bs);
      const bombPress = Boolean(inp.bomb) && !prev.bombWas;
      next.bombWas = Boolean(inp.bomb);
      // Note: bombBall.heroForward(yaw) uses (-sin, -cos), while P2 faces (+sin, +cos), so pass yaw + PI
      const p2BombPose = { x: next.x, y: next.y, z: next.z, yaw: next.yaw + Math.PI, speed: next.speed };
      if (!frozen && !bombBlocked && (splitCoop.p2Profile?.hasBombs !== false)) {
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

    // NUM-114: Player 2 real Bow & Arrows (uses P2's own save arrow count & equipped bow gear)
    {
      const bowPress = Boolean(inp.bow) && !prev.bowWas;
      next.bowWas = Boolean(inp.bow);
      const prof = splitCoop.p2Profile;
      if (!frozen && bowPress && prof && prof.hasBow && next.bowCool <= 0) {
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

    // NUM-114: Smooth Co-op Distance Pull Tether (Kal t1804u) — pulls P2 toward P1 beyond ~45m, safe catch-up beyond ~85m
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
    if (splitCoop.p2Slash && p2EquippedMelee(splitCoop.p2Profile)?.id === "giant_glowing_sword") {
      splitCoop.p2Slash.r += 0.65;
    }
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
    const rolling = next.rollT > 0;
    const rollU = rolling ? 1 - next.rollT / P2_TUNE.rollS : 0;
    r.rotation.x = rolling ? rollU * Math.PI * 2 : next.swim ? Math.min(1, next.speed / 1.6) * 0.75 : 0;
    const run = Math.min(1, next.speed / P2_TUNE.walk);
    const sw = Math.sin(next.walkPhase) * 0.78 * run;
    const air = next.grounded ? 0 : 1;
    const holdingBomb = splitCoop.p2Bomb.phase === "held";
    if (next.swim) {
      // flutter kick + overhead stroke
      const st = t.current * (2.4 + run * 2.6);
      if (refs.lLeg.current) refs.lLeg.current.rotation.x = Math.sin(st * 2) * 0.35;
      if (refs.rLeg.current) refs.rLeg.current.rotation.x = -Math.sin(st * 2) * 0.35;
      if (refs.lArm.current) refs.lArm.current.rotation.x = -1.6 + Math.sin(st) * 1.1;
      if (refs.rArm.current) refs.rArm.current.rotation.x = -1.6 - Math.sin(st) * 1.1;
      if (refs.body.current) refs.body.current.position.y = 0;
    } else {
      if (refs.lLeg.current) refs.lLeg.current.rotation.x = rolling ? -0.9 : air ? -0.55 : sw;
      if (refs.rLeg.current) refs.rLeg.current.rotation.x = rolling ? -0.9 : air ? 0.35 : -sw;
      if (refs.lArm.current) refs.lArm.current.rotation.x = holdingBomb ? -2.9 : next.guard ? -1.45 : -sw * 0.85 - air * 0.55;
      if (refs.rArm.current) refs.rArm.current.rotation.x = holdingBomb ? -2.9 : sw * 0.85 - air * 0.55;
      if (refs.body.current) refs.body.current.position.y = next.grounded && !rolling ? Math.abs(Math.cos(next.walkPhase)) * 0.055 * run : 0;
    }
    // NUM-114: Copy solved pose onto HeroProposalRig anchors (rig faces -Z: +rotX = forward/up, -rotX = back)
    {
      const A = anchors;
      A.lLeg.current!.rotation.x = -refs.lLeg.current!.rotation.x;
      A.rLeg.current!.rotation.x = -refs.rLeg.current!.rotation.x;
      A.lArm.current!.rotation.set(-refs.lArm.current!.rotation.x, next.guard ? 0.45 : 0, next.guard ? 0.2 : -0.26);
      A.lFore.current!.rotation.x = next.guard ? 0.95 : 0.26;
      A.torso.current!.position.y = 0.58 + refs.body.current!.position.y;
      A.torso.current!.rotation.set(0, 0, 0);
      if (next.swingT > 0 && !holdingBomb) {
        // Fast snappy 3-hit forward sword combo (diagonal cut -> backhand -> overhead chop)
        const u = Math.max(0, Math.min(1, 1 - next.swingT / P2_TUNE.swingS));
        const e = u < 0.22 ? u / 0.22 : 1; // crisp windup, explosive slash
        const s = u < 0.22 ? 0 : (u - 0.22) / 0.78;
        if (next.combo === 0) {
          A.rArm.current!.rotation.set(2.05 - s * 1.45, -0.9 + s * 1.75, 0.35 - s * 0.55);
          A.rFore.current!.rotation.x = 0.22 + (1 - s) * 0.35;
          A.torso.current!.rotation.y = 0.34 - s * 0.68;
        } else if (next.combo === 1) {
          A.rArm.current!.rotation.set(1.6 - s * 0.95, 0.9 - s * 1.75, -0.2 + s * 0.55);
          A.rFore.current!.rotation.x = 0.25 + e * 0.2;
          A.torso.current!.rotation.y = -0.34 + s * 0.68;
        } else {
          // Overhead finisher chop straight forward-down
          A.rArm.current!.rotation.set(2.7 - s * 2.25, 0, 0.12);
          A.rFore.current!.rotation.x = 0.18 + (1 - s) * 0.4;
          A.torso.current!.rotation.x = -0.1 + s * 0.32;
        }
      } else {
        A.rArm.current!.rotation.set(-refs.rArm.current!.rotation.x, 0, 0.26);
        A.rFore.current!.rotation.x = 0.3;
      }
    }
    // Toggle P2's shield between forearm (guarding) and back (stowed)
    const hasSh = Boolean(splitCoop.p2Profile?.hasShield);
    if (shieldUpRef.current) shieldUpRef.current.visible = hasSh && next.guard;
    if (shieldBackRef.current) shieldBackRef.current.visible = hasSh && !next.guard;
    if (refs.gem.current) {
      refs.gem.current.position.y = 2.15 + Math.sin(t.current * 2.4) * 0.06;
      refs.gem.current.rotation.y = t.current * 1.6;
    }
  });
  const p2OutfitOverride = p2VisualOutfitId(splitCoop.p2Profile);
  return (
    <>
    <PartnerEmoteFx />
    <P2BombMesh />
    <CoopTetherBeam />
    <group ref={root} name="coopP2-nhRoot" visible={false} userData={{ noCull: true }}>
      {/* NUM-93 + NUM-114: Full-height hero rig wearing P2's own customized look, real equipped outfit, real sword/gear, and shield. */}
      <group rotation={[0, Math.PI, 0]}>
        <group position={[0, 0.165, 0]}>
          <group scale={1.1}>
            <group position={[0, 0.04, 0]}>
              <HeroLookCtx.Provider value={{ look: p2.look, gender: p2.gender, plainLook: true, outfitOverride: p2OutfitOverride }}>
                <HeroProposalRig refs={anchors} gear={gear} puppet />
              </HeroLookCtx.Provider>
              <group ref={handHold}>
                <P2HeldWeapon swordG={swordG} />
              </group>
              <group ref={shieldUpRef} visible={false}>
                <P2ShieldMesh />
              </group>
              <group ref={shieldBackRef} visible={false}>
                <P2ShieldMesh />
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
