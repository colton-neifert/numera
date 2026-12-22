/**
 * NUM-45 SPLIT_COOP + NUM-114 + NUM-120: Real Player 2 Hero in the world.
 * Uses the EXACT same HeroProposalRig, HeroSword, HeroShield, scabbard, SquareBomb, real save-slot profile
 * (appearance, outfit, age/build, equipped melee/bow, shield, arrows), full multi-joint locomotion (walk, run,
 * sprint with forward lean + knee bend + bent-elbow pump + dust puffs, jump, landing squash, dodge roll, guard,
 * 3-hit sword combo with slash arc, bomb carry, swimming), and full multi-bone partner emotes — with NO overhead
 * floating diamond marker!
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
import { HeroShield, HeroSword, LookHead, SquareBomb } from "./heroes";
import { HeroProposalRig, type HeroRigRefs, type HeroRigGear } from "./people/heroProposal";
import { HeroLookCtx } from "./heroLookCtx";
import { splitCoop, readP2Pad, notifySplit, subscribeSplit } from "./splitCoop";
import { p2EquippedMelee, p2EquippedBow } from "./p2GearRules";
import { applyBombCmd, bounceSolid, cancelHeld, stepBombBall } from "../bombBall";
import { bowShot, TRIPLE_SPREAD } from "../heroGear";
import { FOE_MAT } from "./compendium/foeMats";
import { weaponModel } from "./soldiers/soldierWeaponModels";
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
} from "./partnerTagRules";
import { cam2 } from "./splitCoopRender";
import { clampHouseCam } from "./house";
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
    m[k] = new THREE.MeshLambertMaterial({
      color: cols[k],
      emissive: k === "eye" ? "#000000" : cols[k],
      emissiveIntensity: k === "eye" ? 0 : 0.08,
    });
  }
  return m;
}

/** Player 2's look as worn in the world: loaded from P2's real save profile when available. */
export function useP2Look() {
  const p1 = useGame((s) => s.heroLook);
  const p2 = useGame((s) => s.p2Look);
  const gender = useGame((s) => s.p2Gender);
  const picked = useGame((s) => s.p2Picked);
  const prof = splitCoop.p2Profile;
  const look = useMemo(() => (prof ? prof.heroLook : picked ? p2 : distinctP2Look(p1, p2)), [prof, p1, p2, picked]);
  return { look, gender: prof ? prof.heroGender : gender };
}

/** Legacy simple buddy model (unused in-world; kept without any overhead diamond marker). */
export function BuddyModel({
  refs,
  look,
  gender,
}: {
  refs: {
    lLeg: React.RefObject<THREE.Group | null>;
    rLeg: React.RefObject<THREE.Group | null>;
    lArm: React.RefObject<THREE.Group | null>;
    rArm: React.RefObject<THREE.Group | null>;
    body: React.RefObject<THREE.Group | null>;
  };
  look: HeroLookPick;
  gender: "boy" | "girl";
}) {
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
    }),
    [],
  );
  return (
    <group ref={refs.body}>
      {([[-0.1, refs.lLeg], [0.1, refs.rLeg]] as const).map(([x, r], i) => (
        <group key={i} ref={r} position={[x, 0.74, 0]}>
          <mesh geometry={g.limb} material={m.pants} position={[0, -0.3, 0]} />
          <mesh geometry={g.boot} material={m.boot} position={[0, -0.66, 0.04]} />
        </group>
      ))}
      <mesh geometry={g.torso} material={m.tunic} position={[0, 1.0, 0]} />
      <mesh geometry={g.skirt} material={m.tunicDark} position={[0, 0.7, 0]} />
      <mesh geometry={g.belt} material={m.belt} position={[0, 0.8, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <mesh geometry={g.buckle} material={m.buckle} position={[0, 0.8, 0.255]} />
      <mesh geometry={g.scarf} material={m.scarf} position={[0, 1.24, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <group ref={refs.lArm} position={[-0.25, 1.18, 0]}>
        <mesh geometry={g.arm} material={m.tunic} position={[0, -0.22, 0]} />
        <mesh geometry={g.hand} material={m.skin} position={[0, -0.46, 0]} />
      </group>
      <group ref={refs.rArm} position={[0.25, 1.18, 0]}>
        <mesh geometry={g.arm} material={m.tunic} position={[0, -0.22, 0]} />
        <mesh geometry={g.hand} material={m.skin} position={[0, -0.46, 0]} />
      </group>
      <group position={[0, 1.47 - 0.8 * P2_HEAD_K, 0]} rotation={[0, Math.PI, 0]} scale={P2_HEAD_K}>
        <LookHead look={look} girl={gender === "girl"} />
      </group>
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

/** NUM-114 + NUM-120: Player 2's rechargeable square bomb rendered with P1's EXACT SquareBomb 3D mesh & blinking spark! */
function P2BombMesh() {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const grp = g.current;
    if (!grp) return;
    const bs = splitCoop.p2Bomb;
    if (!splitCoop.on || (bs.phase !== "held" && bs.phase !== "world")) {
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
    if (bs.phase === "held") {
      const p2 = splitCoop.p2;
      grp.position.set(p2.x, p2.y + 2.02, p2.z);
      grp.rotation.set(0, p2.yaw, 0);
    } else if (bs.bomb) {
      grp.position.set(bs.bomb.x, bs.bomb.y, bs.bomb.z);
      grp.rotation.set(bs.bomb.rx, bs.bomb.ry, bs.bomb.rz);
    }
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

/** NUM-120: Crisp slash arc ribbon matching Player 1's sword swing feedback. */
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
    if (!splitCoop.on || p2.swingT <= 0 || splitCoop.p2Bomb.phase === "held" || splitCoop.ui.p2.dead) {
      mesh.visible = false;
      return;
    }
    const u = Math.max(0, Math.min(1, 1 - p2.swingT / P2_TUNE.swingS));
    const eq = p2EquippedMelee(splitCoop.p2Profile);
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

/** NUM-114 + NUM-120: Player 2's real equipped melee gear weapon OR P1's exact HeroSword! */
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
  // Exact same HeroSword mesh, mount offset, rotation, and scale as Player 1 in AuthoredHero.tsx!
  return (
    <group ref={swordG} position={[0, -0.02, -0.04]} rotation={[Math.PI / 2, 0, 0]} scale={0.72}>
      <HeroSword />
    </group>
  );
}

/** NUM-114 + NUM-120: Player 2's real HeroShield (exact same 3D shield mesh as Player 1 in AuthoredHero.tsx!). */
function P2ShieldMesh({ burnable = false }: { burnable?: boolean }) {
  return <HeroShield burnable={burnable} />;
}

export function CoopP2({ worldId, collide, paused }: { worldId: string; collide: Collide; paused: boolean }) {
  const { camera } = useThree();
  const [, setSplitRev] = useState(0);
  useEffect(() => subscribeSplit(() => setSplitRev((n) => n + 1)), []);
  const p2 = useP2Look();
  const root = useRef<THREE.Group>(null);

  // Full multi-joint HeroProposalRig anchors (exact same joint set as Player 1's AuthoredHero!).
  const anchors = useMemo<HeroRigRefs>(() => {
    const g = () => ({ current: new THREE.Group() as THREE.Group | null });
    const a = {
      root: g(),
      torso: g(),
      head: g(),
      lArm: g(),
      rArm: g(),
      lFore: g(),
      rFore: g(),
      lHand: g(),
      rHand: g(),
      lLeg: g(),
      rLeg: g(),
      lShin: g(),
      rShin: g(),
      lBoot: g(),
      rBoot: g(),
    };
    a.torso.current!.position.y = 0.58;
    return a as unknown as HeroRigRefs;
  }, []);
  const handHold = useRef<THREE.Group>(null);
  const swordG = useRef<THREE.Group>(null);
  const shieldUpRef = useRef<THREE.Group>(null);
  const shieldBackRef = useRef<THREE.Group>(null);
  const sheathRef = useRef<THREE.Group>(null);
  const gear = useMemo(
    () =>
      ({
        hand: handHold,
        bowHand: { current: null },
        blade: swordG,
        shieldUp: shieldUpRef,
        shield: shieldBackRef,
        sheath: sheathRef,
      }) as unknown as HeroRigGear,
    [],
  );

  const floorY = useRef(0);
  const t = useRef(0);
  const dashW = useRef(0);
  const lastDustT = useRef(0);
  const lastTagSec = useRef(0);
  const lastRespSec = useRef("");
  const lastTetherKey = useRef("");
  const lastBombPhase = useRef("");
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

  useFrame((_, rawDt) => {
    if (!splitCoop.on) return;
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
    if (next.swings > prev.swings) {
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
    if (next.jumps > prev.jumps && !snap) heroVoice("jump", 0.55, 2);
    if (next.swim && !prev.swim && !snap) sfx.splash();

    // Sprint dust puffs (matching P1's stride dust when sprinting on ground!)
    if (next.sprinting && next.grounded && !next.swim && t.current - lastDustT.current > 0.16) {
      lastDustT.current = t.current;
      puffAt(next.x - Math.sin(next.yaw) * 0.25, next.z - Math.cos(next.yaw) * 0.25, next.y + 0.05, true);
    }

    // Rechargeable square bombs (1.2s cooldown, infinite, P1's exact SquareBomb mesh + world explosion)
    {
      const bs = splitCoop.p2Bomb;
      const bombBlocked = Boolean(live.house) || next.swim;
      if (bs.phase === "held" && bombBlocked) cancelHeld(bs);
      const bombPress = Boolean(inp.bomb) && !prev.bombWas;
      next.bombWas = Boolean(inp.bomb);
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

    // Real Bow & Arrows (uses P2's own save arrow count & equipped bow gear)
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

    // Player 2 sword hit circle
    splitCoop.p2Slash = frozen ? null : p2SlashAt(next, splitCoop.p2Slash);
    if (splitCoop.p2Slash && p2EquippedMelee(splitCoop.p2Profile)?.id === "giant_glowing_sword") {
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

    // Hero model pose (EXACT P1-parity multi-joint HeroProposalRig animation!)
    const r = root.current;
    if (!r) return;
    r.visible = splitCoop.p2Synced && !splitCoop.ui.p2.dead;
    const A = anchors;

    // 1. Partner Emote full multi-bone pose
    if (splitCoop.emote) {
      const ep = samplePartnerEmotePoses(splitCoop.emote);
      const mine = splitCoop.emote.initiator === "p2" ? ep.a : ep.b;
      r.position.set(mine.x, mine.y, mine.z);
      r.rotation.set(mine.pitch, mine.yaw, 0, "YXZ");
      A.torso.current!.position.set(0, 0.58 + mine.torsoBob, 0);
      A.torso.current!.rotation.set(mine.torsoX, mine.torsoY, mine.torsoZ);
      A.head.current!.rotation.set(mine.headX, mine.headY, mine.headZ);
      A.lArm.current!.rotation.set(-mine.lArmX, mine.lArmY, mine.lArmZ);
      A.rArm.current!.rotation.set(-mine.rArmX, mine.rArmY, mine.rArmZ);
      A.lFore.current!.rotation.set(mine.lForeX, 0, 0);
      A.rFore.current!.rotation.set(mine.rForeX, 0, 0);
      A.lLeg.current!.rotation.set(-mine.lLegX, 0, 0);
      A.rLeg.current!.rotation.set(-mine.rLegX, 0, 0);
      A.lShin.current!.rotation.set(mine.lShinX, 0, 0);
      A.rShin.current!.rotation.set(mine.rShinX, 0, 0);
      A.lBoot.current!.rotation.set(mine.lBootX, 0, 0);
      A.rBoot.current!.rotation.set(mine.rBootX, 0, 0);
      if (shieldUpRef.current) shieldUpRef.current.visible = false;
      if (shieldBackRef.current) shieldBackRef.current.visible = Boolean(splitCoop.p2Profile?.hasShield);
      if (sheathRef.current) sheathRef.current.visible = Boolean(splitCoop.p2Profile?.hasSword ?? true);
      return;
    }

    // 2. Real P1-parity locomotion (idle / walk / run / sprint / jump / landing squash / roll / swim / sword / guard / bomb)
    const swimLift = next.swim ? 0.62 + Math.sin(t.current * 2.2) * 0.05 : 0;
    const rolling = next.rollT > 0;
    const rollU = rolling ? 1 - next.rollT / P2_TUNE.rollS : 0;
    const walking = next.grounded && !next.swim && !rolling && next.speed > 0.35;
    const running = walking && next.speed > P2_TUNE.walkCap * 1.1;
    dashW.current += ((walking && next.sprinting ? 1 : 0) - dashW.current) * Math.min(1, dt * 7);
    const d = dashW.current;

    const runRatio = Math.min(1.25, next.speed / P2_TUNE.walk);
    const ce = walking ? Math.sin(next.walkPhase) : 0;
    const stride = ce * (0.45 + Math.min(0.65, runRatio * 0.55)) * (1 + 0.18 * d);
    const holdingBomb = splitCoop.p2Bomb.phase === "held";
    const squash = next.grounded && !rolling ? (next.landSquash ?? 0) : 0;

    // Root placement + forward run/sprint lean (P2 root faces +Z: +rotation.x leans forward!)
    const gaitLean = walking ? (d > 0.05 ? 0.32 + 0.18 * d : running ? 0.24 : 0.08) : 0;
    const rootPitch = rolling
      ? rollU * Math.PI * 2
      : next.swim
        ? Math.min(1, next.speed / 1.6) * 0.78
        : !next.grounded
          ? Math.max(-0.18, Math.min(0.18, -next.vy * 0.016))
          : gaitLean - squash * 0.14;
    const rootRoll = walking ? -ce * (running ? 0.06 : 0.035) : 0;
    r.position.set(next.x, next.y + swimLift, next.z);
    r.rotation.set(rootPitch, next.yaw, rootRoll, "YXZ");

    // Reset ankles & head baseline
    A.lBoot.current!.rotation.set(squash * 0.35, 0, 0);
    A.rBoot.current!.rotation.set(squash * 0.35, 0, 0);

    if (next.swim) {
      const st = t.current * (2.4 + Math.min(1, runRatio) * 2.6);
      const kick = Math.sin(st * 2);
      A.torso.current!.position.set(0, 0.58, 0);
      A.torso.current!.rotation.set(-0.1, Math.sin(st) * 0.18, 0);
      A.head.current!.rotation.set(0.55, 0, 0);
      A.lLeg.current!.rotation.set(-0.2 + kick * 0.35, 0, 0);
      A.rLeg.current!.rotation.set(-0.2 - kick * 0.35, 0, 0);
      A.lShin.current!.rotation.set(-0.35 - Math.max(0, -kick) * 0.45, 0, 0);
      A.rShin.current!.rotation.set(-0.35 - Math.max(0, kick) * 0.45, 0, 0);
      A.lArm.current!.rotation.set(1.6 + Math.sin(st) * 1.1, 0, -0.35);
      A.rArm.current!.rotation.set(1.6 - Math.sin(st) * 1.1, 0, 0.35);
      A.lFore.current!.rotation.set(0.45, 0, 0);
      A.rFore.current!.rotation.set(0.45, 0, 0);
    } else if (rolling) {
      A.torso.current!.position.set(0, 0.46, 0);
      A.torso.current!.rotation.set(-0.35, 0, 0);
      A.head.current!.rotation.set(-0.45, 0, 0);
      A.lLeg.current!.rotation.set(1.25, 0, 0);
      A.rLeg.current!.rotation.set(1.25, 0, 0);
      A.lShin.current!.rotation.set(-1.65, 0, 0);
      A.rShin.current!.rotation.set(-1.65, 0, 0);
      A.lArm.current!.rotation.set(1.1, 0, -0.3);
      A.rArm.current!.rotation.set(1.1, 0, 0.3);
      A.lFore.current!.rotation.set(1.3, 0, 0);
      A.rFore.current!.rotation.set(1.3, 0, 0);
    } else if (!next.grounded) {
      // Midair jump pose: front knee tucked higher, back leg trailing, arms up for balance
      const rise = Math.max(-1, Math.min(1, next.vy / P2_TUNE.jump));
      A.torso.current!.position.set(0, 0.58, 0);
      A.torso.current!.rotation.set(-0.08 + rise * 0.1, 0, 0);
      A.head.current!.rotation.set(0.08, 0, 0);
      A.lLeg.current!.rotation.set(0.68 + rise * 0.18, 0, -0.06);
      A.rLeg.current!.rotation.set(-0.34 - rise * 0.12, 0, 0.06);
      A.lShin.current!.rotation.set(-1.05, 0, 0);
      A.rShin.current!.rotation.set(-0.48, 0, 0);
      if (holdingBomb) {
        A.lArm.current!.rotation.set(2.85, 0, -0.2);
        A.rArm.current!.rotation.set(2.85, 0, 0.2);
        A.lFore.current!.rotation.set(0.32, 0, 0);
        A.rFore.current!.rotation.set(0.32, 0, 0);
      } else {
        A.lArm.current!.rotation.set(0.55 + rise * 0.45, 0, -0.45);
        A.rArm.current!.rotation.set(-0.35 + rise * 0.35, 0, 0.45);
        A.lFore.current!.rotation.set(0.58, 0, 0);
        A.rFore.current!.rotation.set(0.58, 0, 0);
      }
    } else {
      // Grounded idle / walk / run / sprint (exact HeroProposalRig -Z convention: +thigh = forward, -shin = knee bend)
      const breath = Math.sin(t.current * 2.4) * 0.015;
      const bounce = walking ? (1 - Math.abs(ce)) * (running ? 0.055 : 0.028) : breath;
      const drop = squash * 0.18 + d * 0.03;
      A.torso.current!.position.set(0, 0.58 + bounce - drop, 0);
      A.torso.current!.rotation.set(
        -0.1 * d - squash * 0.16,
        walking ? -ce * (d > 0.2 ? 0.22 : running ? 0.16 : 0.09) : next.guard ? -0.35 : 0,
        0,
      );
      A.head.current!.rotation.set(0.2 * d + (walking ? 0.08 : 0), next.guard ? 0.28 : 0, 0);

      // Legs + real dynamic knee bend on recovery leg!
      const lLift = Math.max(0, ce);
      const rLift = Math.max(0, -ce);
      A.lLeg.current!.rotation.set(walking ? stride : squash * 0.42, 0, 0);
      A.rLeg.current!.rotation.set(walking ? -stride : squash * 0.42, 0, 0);
      const kneeBase = -0.08 - squash * 0.88;
      const kneeLiftMul = running || d > 0.1 ? 1.15 + 0.25 * d : 0.72;
      A.lShin.current!.rotation.set(walking ? kneeBase - lLift * kneeLiftMul : kneeBase, 0, 0);
      A.rShin.current!.rotation.set(walking ? kneeBase - rLift * kneeLiftMul : kneeBase, 0, 0);

      // Arms + bent elbows pumping on run/sprint
      if (holdingBomb) {
        A.lArm.current!.rotation.set(2.85, 0, -0.18);
        A.rArm.current!.rotation.set(2.85, 0, 0.18);
        A.lFore.current!.rotation.set(0.32, 0, 0);
        A.rFore.current!.rotation.set(0.32, 0, 0);
      } else {
        const armSwing = walking ? stride * (0.85 + 0.45 * d) : 0;
        const elbowBase = walking ? (running ? 0.72 : 0.42) + 0.35 * d : 0.24;
        if (next.guard) {
          A.lArm.current!.rotation.set(1.38, 0.45, 0.18);
          A.lFore.current!.rotation.set(1.05, 0, 0);
        } else {
          A.lArm.current!.rotation.set(-armSwing - 0.1 * d, 0, -0.22 + 0.08 * d);
          A.lFore.current!.rotation.set(elbowBase + Math.max(0, -ce) * 0.28, 0, 0);
        }
        A.rArm.current!.rotation.set(armSwing - 0.1 * d, 0, 0.22 - 0.08 * d);
        A.rFore.current!.rotation.set(elbowBase + Math.max(0, ce) * 0.28, 0, 0);
      }
    }

    // 3. Upper-body 3-hit sword combo overlay (keeps legs running underneath just like P1!)
    if (next.swingT > 0 && !holdingBomb && !rolling) {
      const u = Math.max(0, Math.min(1, 1 - next.swingT / P2_TUNE.swingS));
      const e = u < 0.22 ? u / 0.22 : 1;
      const s = u < 0.22 ? 0 : (u - 0.22) / 0.78;
      if (next.combo === 0) {
        A.rArm.current!.rotation.set(2.05 - s * 1.45, -0.9 + s * 1.75, 0.35 - s * 0.55);
        A.rFore.current!.rotation.set(0.22 + (1 - s) * 0.35, 0, 0);
        A.torso.current!.rotation.y = 0.34 - s * 0.68;
      } else if (next.combo === 1) {
        A.rArm.current!.rotation.set(1.6 - s * 0.95, 0.9 - s * 1.75, -0.2 + s * 0.55);
        A.rFore.current!.rotation.set(0.25 + e * 0.2, 0, 0);
        A.torso.current!.rotation.y = -0.34 + s * 0.68;
      } else {
        A.rArm.current!.rotation.set(2.7 - s * 2.25, 0, 0.12);
        A.rFore.current!.rotation.set(0.18 + (1 - s) * 0.4, 0, 0);
        A.torso.current!.rotation.x = -0.1 + s * 0.32;
      }
    }

    // Toggle P2's real HeroShield (forearm while guarding, stowed on back otherwise) and scabbard
    const hasSh = Boolean(splitCoop.p2Profile?.hasShield);
    if (shieldUpRef.current) shieldUpRef.current.visible = hasSh && next.guard;
    if (shieldBackRef.current) shieldBackRef.current.visible = hasSh && !next.guard;
    if (sheathRef.current) sheathRef.current.visible = Boolean(splitCoop.p2Profile?.hasSword ?? true);
  });

  const p2OutfitOverride = p2VisualOutfitId(splitCoop.p2Profile);
  return (
    <>
      <PartnerEmoteFx />
      <P2BombMesh />
      <P2SlashArc />
      <CoopTetherBeam />
      <group ref={root} name="coopP2-nhRoot" visible={false} userData={{ noCull: true }}>
        {/* NUM-120: Exact same HeroProposalRig, HeroSword, HeroShield, scabbard, and save-profile outfit/age as Player 1. No overhead diamond! */}
        <group rotation={[0, Math.PI, 0]}>
          <group position={[0, 0.165, 0]}>
            <group scale={1.1}>
              <group position={[0, 0.04, 0]}>
                <HeroLookCtx.Provider
                  value={{
                    look: p2.look,
                    gender: p2.gender,
                    plainLook: true,
                    outfitOverride: p2OutfitOverride,
                    questsOverride: splitCoop.p2Profile?.quests,
                  }}
                >
                  <HeroProposalRig refs={anchors} gear={gear} puppet />
                </HeroLookCtx.Provider>
                <group ref={handHold}>
                  <P2HeldWeapon swordG={swordG} />
                </group>
                {/* Exact LegacyShield forearm & back-shield mount offsets matching AuthoredHero.tsx */}
                <group
                  ref={shieldUpRef}
                  visible={false}
                  position={[-0.019, -0.161, 0.073]}
                  rotation={[0.38, -0.045, 1.8]}
                  scale={0.7}
                >
                  <P2ShieldMesh burnable />
                </group>
                <group
                  ref={shieldBackRef}
                  visible={false}
                  position={[0.025, 0.205, 0.232]}
                  rotation={[0.1, 0, -0.15]}
                  scale={0.4}
                >
                  <P2ShieldMesh />
                </group>
                <group ref={sheathRef} visible={false} position={[0.14, 0.21, 0.22]} rotation={[-0.2, 0, -0.65]}>
                  <mesh position={[0, -0.16, 0]}>
                    <boxGeometry args={[0.055, 0.55, 0.09]} />
                    <meshLambertMaterial color="#4a3220" />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </>
  );
}
