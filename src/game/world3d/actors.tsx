import { bombBall } from "../bombBall";
import { kidScale } from "../timeSkip";
import { heroOutfitById } from "../heroOutfits";
import { heroWearShown } from "../freshStart";
import { useFreshHero } from "./freshHero";
import { poseKneel } from "./KneeBall";
import { onKneePoseReset } from "./kneeBallActs";
import { applyHeroKnee, heroKneeActive, heroKneeTransition, resetKneeRoot, restoreKneeRoot, type HeroKneeRefs, type KneePoser } from "./kneeHeroPose";
import { useHeroLookCtx } from "./heroLookCtx";
import { HeldGear } from "./HeldGear";
import { equippedGear } from "../heroGear";
import { OutfitGear, outfitHidesBoot, outfitHidesHair, outfitSkirt } from "./outfitGear";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { payOnce } from "./discovery";
import { isSwingHeld } from "../input";
import { aimDirection, BOW_DEPTH, BOW_DRAW_LEN, BOW_HALF } from "../bowAim";
import { BladeGlow } from "./swordTrail";
import { HurricaneSpinFx, DizzyBirdsRing } from "./hurricaneSpinFx";
import { RoleGear } from "./roleGear";
import { gestureFor, isYes, nextGesture, talkPose, type GestureKind } from "./talkGesture";
import { moodOf, npcVoice, playBabble } from "../babble";
import { SCENE_POSE } from "../sceneFolk";
import { defendPoseOf, isDefending, react } from "./reactions";
import { idleSeed } from "./idleSeed";
import { StaticMerge } from "./staticMerge";
import { pleat } from "./clothFx";
import { npcRole, roleHair, roleHat, roleKit } from "./roleStyle";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { BOY_LOOK, type HeroLookPick } from "../looks";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { softSkinMat } from "./people/softSkin";
import { SoftHand, drapeGeo, sleeveFolds } from "./people/softBody";
import { legwearFor } from "./people/legwear";
import { NEW_FACES } from "./people/peopleSwitch";
import { useGame } from "../store";
import { HeroLookCtx } from "./heroLookCtx";
import { HookModel } from "./hookshot";
import { callSpeed, deepForHorse, horseGround } from "./horseCall";
import { heightAt, SNOW_AT, vWorld, VX, VZ, ORCHARD_TREE, ORCHARD_LADDER, ORCHARD_LADDER_YAW, ORCHARD_STAND, pondU, BELL_AT, TREE_TRUNK, footKind, standingInWater } from "./field";
import { applesLeft, treeKey } from "./n64";
import { gameClock, live } from "./live";
import { harpPluck, pluckAge, pluckFlick, teacherInstrument } from "../harpPluck";
import { GRAB_DROP, GRAB_POSE, grabBend } from "./grabPose";
import { GROW_POSE, growCastPose } from "./growRules";
import { LIGHT_POSE, lightCastPose } from "./lightRules";
import { DASH_POSE, dashCastPose } from "./dashRules";
import { SPARK_POSE, sparkCastPose } from "./sparkRules";
import { lineExpr } from "./expression";
import { heroGaze } from "./heroFace";
import { npcErrand } from "./npcLife";
import { villagerOrders, villagerReload } from "./villagerReact";
import { npcBody, npcFace } from "./npcBody";
import { collideHouses, collideSheep, doorOutSpot, HOUSES, houseLive, interiorHalf } from "./house";
import { homeRoute, homeStep, inVillage, openNpcDoor, type HomeRoute } from "./villageNight";
import { collideVillage } from "./village";
import { gaitFor, hoofHits } from "../sfxSched";
import { sfx, blockCount } from "../audio";
import { revealItem } from "../items";
import { HP_PER_HEART } from "../components/Hud";
import { puffAt, splashAt } from "./fx";
import {
  HeroStyleHair,
  HandFingers,
  HeroBelt,
  HeroPendant,
  HeroCape,
  HeroBoom,
  HeroSling,
  HeroBomb,
  SquareBomb,
  HeroBoot,
  HeroBracer,
  HeroHead,
  ZeldaEar,
  StoryFace,
  HeroShield,
  HeroSword,
  FireSword,
  IceSword,
  ThrowKnife,
  HeroPole,
  NpcHair,
  NpcOutfit,
  NpcProp,
  CREAM_SHIRT,
  lamb as heroLamb,
} from "./heroes";
import { npcSolidAt } from "./npcSolid";
import { GroundBlob, lamb as matLamb } from "./mats";
import { heroShadow, SHADOW_LIFT } from "./num95Rules";
/** Run 554A: scratch for the world-pinned hero shadow. */
const _shFeet = new THREE.Vector3();
const _shPos = new THREE.Vector3();
const _shQ = new THREE.Quaternion();
const _shS = new THREE.Vector3();
import { swingCurve } from "./swingCurve";
import { heavyPose, solveTwoBone } from "./heavySword";
import { applySpearPose, applyTiredPose, createSpearRig, isHeldSpear } from "./spearPose";
import { BREATH_S, spearFlurry, spearFlurryP2 } from "./spearFlurry";
import { applyJumpArms, createJumpArms, stepJumpArms } from "./jumpArms";
import { stabCurve } from "./meleeFeel";
import { freshVary, idleEnv, stepVary } from "./heroVary";
/** Run 294 HEAVY_SWORD scratch: the left-hand grip point and the left elbow's pole (out, down and back). */
const HEAVY_GRIP = new THREE.Vector3();
const HEAVY_POLE = new THREE.Vector3(-0.8, -0.5, 0.35);
import { doorReach } from "./reachPose";
import { shopLeftHand, shopPush } from "./shopDoorCine";
import { CHEST_TIMES, chestKindOf, chestPose, chestPosing } from "./chestFeel";
import { pocketPose } from "./pocketTuck";
import { stepTurnStop, turnStopInit } from "./turnStop";
import { FLIP_AIR, FLIP_PRE, FLIP_RFOOT, backflipPose } from "./heroFlip";
import { AuthoredHeroPart } from "./AuthoredHero";
import { FOLK_ON, FolkKeep, FolkRig, folkAdopt, hideOld, type FolkLink } from "./people/folkRig";
import { folkSpec } from "./people/folkSpec";
import { DADDY_POSE } from "./bigDaddyPose";
import { horseBodyGeo, horseHeadGeo, horseLowerLegGeo, horseManeGeo, horseNeckGeo, horseTailGeo, horseUpperLegGeo } from "./horseGeo";
import { BIKE_REAR_Z, BIKE_WHEEL_R } from "./bikeGeo";
import { chaseStep, makeChase } from "./animalCalm";
import { ladderClimbPose } from "./climbPose";
import { zipPose } from "./zipPose";
import { divePose, isMainSwimHero, readSwimBody, setSwimSplashRoot, surfaceSwimPose, swimBlend, swimBreath, type SwimPose } from "./swimPose";
/** Run 177 ANIMAL_CALM: the horse's run-at tracker (she only bolts from a long unbroken run straight at her). */
const horseChase = makeChase();

/** Run 50: can a villager at (ax, az) see the hero at (bx, bz)? False when a house wall sits between them
 *  (samples the line every ~0.5 m, skipping the ends) or the hero is indoors. Keeps heads from turning to stare through walls. */
/** Run 158 DRAW_STOW: seconds for the reach-behind draw or stow. */
const DRAW_T_BASE = 0.36;
/** QA: window.__drawT stretches the reach so a slow headless shot can catch it (screenshots/_r158carry.mjs). */
const drawT = () => (typeof window !== "undefined" && (window as unknown as { __drawT?: number }).__drawT) || DRAW_T_BASE;

export function sightClear(ax: number, az: number, bx: number, bz: number) {
  if (live.house) return false;
  const d = Math.hypot(bx - ax, bz - az);
  const n = Math.ceil(d / 0.5);
  for (let i = 1; i < n; i++) {
    const k = i / n;
    if (collideHouses(ax + (bx - ax) * k, az + (bz - az) * k, "meadow", true)) return false;
  }
  return true;
}

/** Run 69: StaticMerge for villagers only; the hero's chest keeps separate meshes (sheath, pack, scarf toggles). */
function NpcMerge({ on, children }: { on: boolean; children: React.ReactNode }) {
  return on ? <StaticMerge>{children}</StaticMerge> : <>{children}</>;
}

/** Run 150: how far each walking villager still is from where it is heading (stuck probe, _r150stuck.mjs). */
export const npcGoal: Record<string, number> = {};
if (typeof window !== "undefined") (window as unknown as { __npcGoal?: unknown }).__npcGoal = npcGoal;

/** Run 148 NPC_STARTLE: a startled villager's little hop (m), written by its Humanoid, applied by N64Person. */
const npcHop: Record<string, number> = {};
if (typeof window !== "undefined") (window as unknown as { __npcHop?: unknown }).__npcHop = npcHop;

/** Run 150: how close (m) a villager lets the hero come before stepping aside. */
const NPC_HERO_GAP = 0.95;

function blockNpc(px: number, pz: number, selfId?: string, solid = true) {
  let x = px;
  let z = pz;
  // Run 139: someone standing inside the room you are in (Pip at home, Nana in the cabin) is not pushed out of
  // that house's walls; the outside footprint push had shoved both Pips into the wall, behind the back door.
  const room = live.house ? HOUSES.find((r) => r.id === live.house) : null;
  const ri = room ? interiorHalf(room) : null;
  const inRoom = Boolean(room && ri && Math.abs(x - room.x) < ri.hx && Math.abs(z - room.z) < ri.hz);
  const h = inRoom ? null : collideHouses(x, z, "meadow", true);
  if (h) {
    x = h.x;
    z = h.z;
  }
  const v = collideVillage(x, z);
  if (v) {
    x = v.x;
    z = v.z;
  }
  const sh = collideSheep(x, z);
  if (sh) {
    x = sh.x;
    z = sh.z;
  }
  // Run 150: the hero's own outdoor solids too (trees, fences, stalls, carts, fountain, rocks...). Villagers used to
  // check only houses, village props and sheep, so they walked through everything else.
  if (solid && !inRoom && !live.house) {
    const w = npcSolidAt(x, z);
    if (w) {
      x = w.x;
      z = w.z;
    }
  }
  // Run 150: keep a polite gap from the hero (outdoors, not the one you're talking to or carrying).
  if (!live.house && selfId && live.talkNpc !== selfId && live.carryKid !== selfId) {
    const hx = x - live.x;
    const hz = z - live.z;
    const hd = Math.hypot(hx, hz);
    if (hd < NPC_HERO_GAP && hd > 1e-4) {
      x = live.x + (hx / hd) * NPC_HERO_GAP;
      z = live.z + (hz / hd) * NPC_HERO_GAP;
    }
  }
  for (const [oid, p] of Object.entries(live.npcPos)) {
    if (!p || oid === selfId) continue;
    if (oid.startsWith("sign") || oid === "well" || oid === "rook") continue;
    const dx = x - p.x;
    const dz = z - p.z;
    const d2 = dx * dx + dz * dz;
    const rad = 0.85;
    if (d2 < rad * rad && d2 > 1e-5) {
      const d = Math.sqrt(d2);
      x = p.x + (dx / d) * rad;
      z = p.z + (dz / d) * rad;
    }
  }
  if (x === px && z === pz) return null;
  return { x, z };
}

export type FighterAct = "idle" | "hop" | "slam" | "hurt";

export type HumanLook = {
  /** Run 161 SHIRT_OFF: boy hero with the tunic off (skin torso, no skirt/collar/sleeves). */
  bare?: boolean;
  tunic: string;
  sash: string;
  cap?: string;
  hair: string;
  skin: string;
  boots: string;
  pants: string;
  longHair?: boolean;
  eyes?: string;
  eyeShape?: string;
  lashes?: string;
  mouth?: string;
  nose?: string;
  /** Named skull: broad, long, deep, round, square, fine. */
  face?: "broad" | "long" | "deep" | "round" | "square" | "fine";
  brows?: string;
  blush?: string;
  blushAmt?: number;
  stoop?: number;
  elder?: boolean;
  /** Body silhouette: height / width, not just shirt colour. */
  build?: "tall" | "stocky" | "slim" | "heavy";
  beard?: boolean;
  /** Long hanging wizard beard (Mossbeard). */
  beardLong?: boolean;
  /** Soft white brow clouds (Mossbeard). */
  bushyBrows?: boolean;
  /** Run 220: extra whole-body size for a few NPCs (Mossbeard ~1.25). */
  size?: number;
  /** Extra width on top of build (Mossbeard's chubby look). */
  wide?: number;
  /** Little stars on a robe or wizard hat. */
  stars?: boolean;
  shirt?: string;
  /** Run 46: villager wears `pants` as given (villagers otherwise share the blue trousers). */
  pantsOwn?: boolean;
  /** Run 293 LEGWEAR: a named preset from people/legwear.ts (Payton's pants sheet). */
  legwear?: string;
  apron?: string;
  hairStyle?: string;
  /** Run 547 CUSTOMIZER (hero): freckles and the cheek-blush toggle. */
  freckles?: boolean;
  blushOn?: boolean;
  kit?: "apron" | "overalls" | "vest" | "robe" | "cloak" | "guard" | "pinafore" | "dress" | "scholar" | "coat" | "smock" | "sweater" | "cape" | "tunic" | "suspenders";
  /** A draped shoulder shawl (Gran). */
  shawl?: string;
  prop?: "lamb" | "flowers" | "pitchfork" | "flute" | "bread" | "net" | "scroll" | "veggies" | "herbs" | "cloth" | "spear" | "book" | "can" | "hammer" | "stick" | "basket";
  kerchief?: string;
  scarf?: string;
  glasses?: boolean;
  mustache?: boolean;
  hat?: string;
};

export const HERO_LOOK: HumanLook = {
  // Run 177 HERO_FID (Payton concept): matte earth palette sampled from concept render — brown eyes, forest tunic, dark trousers, cream shirt, brown cloak kit.
  tunic: "#3a6a32",
  sash: "#b8963a",
  hair: "#d5ae6d",
  skin: "#e8b898",
  boots: "#5a3a22",
  pants: "#3b2a20", /* Run 177 HERO_BODY: dark brown trousers */
  shirt: "#e8dcc4", /* Run 177 HERO_BODY: cream sleeves */
  mouth: "cat",
  brows: "neutral",
  eyes: "#4a2e18",
  eyeShape: "keen",
  nose: "hero",
  blush: "#e8a090",
  blushAmt: 0.06,
  hairStyle: "parted", // maps to center-part bangs for hero
};

/** Run 158 b30: seated LEFT-hand rein hold (upper-arm pitch / yaw / roll, forearm bend), radians.
 *  Run 365: the right arm is held out crop-ready; these numbers are the left-hand reins only. */
export const RIDE_ARM = { pitch: 0.55, yaw: 0.05, roll: 0.26, fore: 0.95 };
export const RIDE_WHIP = 0.35;

function lamb(color: string, opts?: { emissive?: string; emit?: number; map?: THREE.Texture | null; kind?: import("./mats").MatKind; flat?: boolean; side?: THREE.Side }) {
  // Run 291 REAL_FOLK: villager cloth gets a painted fabric grain (soft tonal mottling over a fine weave), so a
  // tunic reads as linen or wool in the light instead of flat plastic. One shared 128 px texture for everyone.
  if (opts?.kind === "cloth" && !opts.map && typeof document !== "undefined") return heroLamb(color, { ...opts, map: fabricTex() });
  // Run 292 PEOPLE_PASS2: smooth skin (necks, bare arms, legs) shares the soft skin material (wrap light, warm rim).
  if (opts?.kind === "skin" && !opts.flat && !opts.map && !opts.emit) return <primitive object={softSkinMat(color)} attach="material" dispose={null} />;
  return heroLamb(color, opts);
}

let _fabric: THREE.CanvasTexture | null = null;
function fabricTex() {
  if (_fabric) return _fabric;
  const n = 128;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  const img = g.createImageData(n, n);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647), (seed - 1) / 2147483646);
  // coarse painterly mottling: a few soft value blotches, wrapped so the tile repeats without a seam
  const blots = Array.from({ length: 14 }, () => ({ x: rnd() * n, y: rnd() * n, r: 14 + rnd() * 26, v: (rnd() - 0.5) * 0.07 }));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let v = 0.95;
      for (const b of blots) {
        const dx = Math.min(Math.abs(x - b.x), n - Math.abs(x - b.x));
        const dy = Math.min(Math.abs(y - b.y), n - Math.abs(y - b.y));
        const d = Math.hypot(dx, dy) / b.r;
        if (d < 1) v += b.v * (1 - d * d);
      }
      // fine weave: warp and weft threads, a soft twill diagonal, and a little fibre noise
      const warp = Math.sin((x / n) * Math.PI * 2 * 32) * 0.016;
      const weft = Math.sin((y / n) * Math.PI * 2 * 32) * 0.016;
      const twill = Math.sin(((x + y) / n) * Math.PI * 2 * 16) * 0.015;
      v += warp * (y % 2 ? 1 : -1) + weft + twill + (rnd() - 0.5) * 0.03;
      const k = Math.max(0, Math.min(255, Math.round(v * 255)));
      const i = (y * n + x) * 4;
      img.data[i] = k;
      img.data[i + 1] = Math.round(k * 0.985);
      img.data[i + 2] = Math.round(k * 0.96);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  _fabric = t;
  return t;
}

function HeroPointedCap({ color }: { color: string }) {
  const tail = useRef<THREE.Group>(null);
  const flop = useRef(0);
  const sway = useRef(0);
  useFrame((_, dt) => {
    const walk = live.speed > 0.2;
    flop.current += ((walk ? 1 : 0) - flop.current) * Math.min(1, dt * 3.2);
    const t = performance.now() * 0.001;
    const want = Math.sin(t * 2.05) * flop.current * 0.22;
    sway.current += (want - sway.current) * Math.min(1, dt * 3.4);
    if (tail.current) {
      tail.current.rotation.x = 2.68 + Math.sin(t * 2.05) * flop.current * 0.04;
      tail.current.rotation.y = -0.05;
      tail.current.rotation.z = 0.12 + sway.current;
    }
  });
  return (
    <group position={[0, 1.04, 0.02]}>
      <mesh position={[0, 0.02, 0.02]} scale={[1.14, 0.78, 1.18]} castShadow>
        <sphereGeometry args={[0.24, 14, 12]} />
        {lamb(color)}
      </mesh>
      <mesh position={[0.02, 0.12, 0.06]} scale={[0.88, 0.62, 0.92]} castShadow>
        <sphereGeometry args={[0.2, 12, 10]} />
        {lamb(color)}
      </mesh>
      <group ref={tail} position={[0.03, 0.1, 0.08]} rotation={[2.68, -0.05, 0.12]}>
        <mesh position={[0, 0.04, 0]} castShadow>
          <sphereGeometry args={[0.16, 12, 10]} />
          {lamb(color)}
        </mesh>
        <mesh position={[0, 0.2, 0]} rotation={[0.06, 0, 0]} castShadow>
          <capsuleGeometry args={[0.135, 0.18, 4, 10]} />
          {lamb(color)}
        </mesh>
        <mesh position={[0, 0.44, 0]} rotation={[0.05, 0, 0]} castShadow>
          <capsuleGeometry args={[0.11, 0.26, 4, 10]} />
          {lamb(color)}
        </mesh>
        <mesh position={[0, 0.74, 0]} rotation={[0.04, 0, 0]} castShadow>
          <capsuleGeometry args={[0.085, 0.32, 4, 10]} />
          {lamb(color)}
        </mesh>
        <mesh position={[0, 1.08, 0]} rotation={[0.03, 0, 0]} castShadow>
          <capsuleGeometry args={[0.062, 0.34, 4, 10]} />
          {lamb(color)}
        </mesh>
        <mesh position={[0, 1.42, 0]} rotation={[0.02, 0, 0]} castShadow>
          <capsuleGeometry args={[0.042, 0.32, 4, 8]} />
          {lamb(color)}
        </mesh>
        <mesh position={[0, 1.68, 0]} rotation={[0.02, 0, 0]} castShadow>
          <capsuleGeometry args={[0.026, 0.16, 3, 8]} />
          {lamb(color)}
        </mesh>
      </group>
    </group>
  );
}

function FaceEyes({ shape, color, whites, lids, skin }: { shape: string; color: string; whites: React.RefObject<THREE.Group | null>; lids: React.RefObject<THREE.Group | null>; skin: string }) {
  const a = shape === "narrow" ? 1.22 : shape === "wide" ? 1.5 : shape === "sharp" ? 1.38 : 1.34;
  const o = shape === "narrow" ? 0.72 : shape === "wide" ? 1.34 : shape === "sharp" ? 0.82 : 1.06;
  return (
    <>
      <group ref={whites}>
        <mesh position={[-0.096, 0.812, -0.3]} scale={[a, o, 0.68]}>
          <sphereGeometry args={[0.058, 8, 6]} />
          {lamb("#fff8f0")}
        </mesh>
        <mesh position={[0.096, 0.812, -0.3]} scale={[a, o, 0.68]}>
          <sphereGeometry args={[0.058, 8, 6]} />
          {lamb("#fff8f0")}
        </mesh>
        <mesh position={[-0.096, 0.81, -0.33]} scale={[1.02, 1.12, 0.82]}>
          <sphereGeometry args={[0.034, 8, 6]} />
          {lamb(color)}
        </mesh>
        <mesh position={[0.096, 0.81, -0.33]} scale={[1.02, 1.12, 0.82]}>
          <sphereGeometry args={[0.034, 8, 6]} />
          {lamb(color)}
        </mesh>
        <mesh position={[-0.096, 0.81, -0.348]}>
          <sphereGeometry args={[0.02, 6, 5]} />
          {lamb("#1a1410")}
        </mesh>
        <mesh position={[0.096, 0.81, -0.348]}>
          <sphereGeometry args={[0.02, 6, 5]} />
          {lamb("#1a1410")}
        </mesh>
        <mesh position={[-0.082, 0.826, -0.354]}>
          <sphereGeometry args={[0.011, 5, 4]} />
          {lamb("#ffffff")}
        </mesh>
        <mesh position={[0.11, 0.826, -0.354]}>
          <sphereGeometry args={[0.011, 5, 4]} />
          {lamb("#ffffff")}
        </mesh>
      </group>
      <group ref={lids} visible={false}>
        <mesh position={[-0.096, 0.812, -0.31]} scale={[a, 0.45, 0.7]}>
          <sphereGeometry args={[0.055, 8, 6]} />
          {lamb(skin)}
        </mesh>
        <mesh position={[0.096, 0.812, -0.31]} scale={[a, 0.45, 0.7]}>
          <sphereGeometry args={[0.055, 8, 6]} />
          {lamb(skin)}
        </mesh>
      </group>
    </>
  );
}

function FaceNose({ kind, skin }: { kind: string; skin: string }) {
  if (kind === "line") {
    return (
      <mesh position={[0, 0.732, -0.318]} rotation={[0.55, 0, 0]}>
        <boxGeometry args={[0.016, 0.052, 0.012]} />
        {lamb("#3a241c")}
      </mesh>
    );
  }
  if (kind === "pointy") {
    return (
      <mesh position={[0, 0.728, -0.3]} rotation={[-Math.PI / 2.15, 0, 0]} castShadow>
        <coneGeometry args={[0.03, 0.072, 6]} />
        {lamb(skin)}
      </mesh>
    );
  }
  return (
    <mesh position={[0, 0.726, -0.312]} scale={[0.82, 0.88, 1.2]} castShadow>
      <sphereGeometry args={[0.036, 7, 6]} />
      {lamb(skin)}
    </mesh>
  );
}

function FaceBrows({ kind, bushy }: { kind: string; bushy: boolean }) {
  if (kind === "none") return null;
  const y = kind === "mad" ? 0.868 : kind === "raised" ? 0.892 : kind === "worried" ? 0.88 : kind === "sad" ? 0.876 : 0.872;
  const x = kind === "mad" ? 0.09 : 0.1;
  let lz = -0.12;
  let rz = 0.12;
  if (kind === "mad") {
    lz = -0.48;
    rz = 0.48;
  } else if (kind === "sad") {
    lz = 0.42;
    rz = -0.42;
  } else if (kind === "worried") {
    lz = 0.32;
    rz = -0.32;
  } else if (kind === "raised") {
    lz = 0.18;
    rz = -0.18;
  }
  const h = bushy ? (kind === "mad" ? 0.04 : 0.034) : kind === "mad" ? 0.02 : 0.016;
  const w = bushy ? 0.112 : 0.094;
  const d = bushy ? 0.028 : 0.018;
  return (
    <group>
      <mesh position={[-x, y, -0.305]} rotation={[0.08, 0.1, lz]}>
        <boxGeometry args={[w, h, d]} />
        {lamb("#2a1c14")}
      </mesh>
      <mesh position={[x, y, -0.305]} rotation={[0.08, -0.1, rz]}>
        <boxGeometry args={[w, h, d]} />
        {lamb("#2a1c14")}
      </mesh>
    </group>
  );
}

function FaceMouth({ kind }: { kind: string }) {
  if (kind === "none") return null;
  if (kind === "smile") {
    return (
      <mesh position={[0, 0.638, -0.3]} rotation={[1.15, 0, 0]} scale={[1.2, 0.42, 1]}>
        <torusGeometry args={[0.038, 0.007, 5, 10, Math.PI]} />
        {lamb("#3a241c")}
      </mesh>
    );
  }
  if (kind === "frown") {
    return (
      <mesh position={[0, 0.66, -0.3]} rotation={[-1.15, 0, Math.PI]} scale={[1.15, 0.42, 1]}>
        <torusGeometry args={[0.034, 0.007, 5, 10, Math.PI]} />
        {lamb("#3a241c")}
      </mesh>
    );
  }
  return (
    <mesh position={[0, 0.648, -0.305]} rotation={[-0.08, 0, 0]}>
      <boxGeometry args={[0.07, 0.01, 0.014]} />
      {lamb("#3a241c")}
    </mesh>
  );
}

function OldRoundShield() {
  return <HeroShield />;
}

const _listenQ = new THREE.Quaternion();
const _soleV = new THREE.Vector3();
const _soleS = new THREE.Vector3();
/** Run 121: lowest hero sole vertex vs live.y standing still (m). */
const HERO_SOLE_REST = -0.1386; // New authored boot lowest joint-local vertex.
const _lookE = new THREE.Euler();
const _lookQ = new THREE.Quaternion();

function tintHex(hex: string, amt: number) {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color("#fff6c8"), amt);
  return `#${c.getHexString()}`;
}

function lathe(profile: [number, number][], segs = 8) {
  // Profiles are written collar-to-hem; lathe wants them bottom-up for outward faces.
  const g = new THREE.LatheGeometry(
    [...profile].reverse().map(([r, y]) => new THREE.Vector2(r, y)),
    segs,
  );
  g.computeVertexNormals();
  return g;
}

/** A limb with some anatomy: rounded at the joint, tapering to the wrist/ankle. Hangs down from y = 0. */
function limb(r0: number, r1: number, len: number, belly = 0.06) {
  const pts: [number, number][] = [];
  const n = 10;
  // hemispherical top
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    pts.push([Math.sin(a) * r0, r0 * 0.9 * Math.cos(a)]);
  }
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const r = r0 + (r1 - r0) * u + Math.sin(u * Math.PI) * belly * r0 * (1 - u * 0.5);
    pts.push([r, -len * u]);
  }
  pts.push([r1 * 0.6, -len - r1 * 0.35], [0.001, -len - r1 * 0.45]);
  return lathe(pts, 6);
}

/**
 * Run 40: limbs with real shape, smooth (16 sides, not 6). `pts` are [u (0 joint .. 1 far end), radius] keys,
 * eased between, so a thigh swells at the quads and narrows to the knee, a shin has a calf, an arm a deltoid,
 * bicep and a slim wrist. Rounded cap at the joint, rounded end. Hangs down from y = 0 like `limb`.
 */
function shapedLimb(len: number, pts: [number, number][]) {
  const at = (u: number) => {
    let i = 0;
    while (i < pts.length - 2 && u > pts[i + 1]![0]) i++;
    const [u0, r0] = pts[i]!, [u1, r1] = pts[i + 1]!;
    const k = Math.min(1, Math.max(0, (u - u0) / (u1 - u0)));
    return r0 + (r1 - r0) * k * k * (3 - 2 * k);
  };
  const r0 = pts[0]![1], rEnd = pts[pts.length - 1]![1];
  const prof: [number, number][] = [];
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    prof.push([Math.max(0.001, Math.sin(a) * r0), r0 * 0.85 * Math.cos(a)]);
  }
  const n = 18;
  for (let i = 1; i <= n; i++) prof.push([at(i / n), -len * (i / n)]);
  prof.push([rEnd * 0.75, -len - rEnd * 0.3], [rEnd * 0.4, -len - rEnd * 0.5], [0.001, -len - rEnd * 0.56]);
  return lathe(prof, 16);
}
/** Run 177 HERO_FID2: crisp faceted limbs — flat ends, 6 radial planes, no rounded joint caps. */
function shapedLimbFlat(len: number, pts: [number, number][], segs = 6) {
  const at = (u: number) => {
    let i = 0;
    while (i < pts.length - 2 && u > pts[i + 1]![0]) i++;
    const [u0, r0] = pts[i]!, [u1, r1] = pts[i + 1]!;
    const k = Math.min(1, Math.max(0, (u - u0) / (u1 - u0)));
    return r0 + (r1 - r0) * k;
  };
  const r0 = pts[0]![1], rEnd = pts[pts.length - 1]![1];
  const prof: [number, number][] = [];
  // Flat top disk (no hemisphere bulb)
  prof.push([0.001, 0.002], [r0, 0.002], [r0, 0]);
  const n = 10;
  for (let i = 1; i <= n; i++) prof.push([at(i / n), -len * (i / n)]);
  // Flat tip
  prof.push([rEnd, -len], [0.001, -len]);
  const g = lathe(prof, segs);
  // FlatShading-friendly: recompute hard-ish normals by not smoothing across radial edges —
  // LatheGeometry already gives faceted look at low segs when material flatShading is on.
  return g;
}
/** Run 40: everything above the hips rides up this much so the longer legs (thigh +0.02, shin +0.02) still land. */
const BODY_LIFT = 0.04;
const GROUND_SIT_DROP = 0.31; // Run 419: how far a ground-seated hero sinks so his seat touches the terrain (Run 424: 0.36 -> 0.31, the hips sit ~0.07 m lower on the shorter legs)
/** Run 147x: the hero's soles sat ~23 cm under the ground (hip 0.56 - legs 0.64 - sole 0.14, x1.1), in charlab and
 * in the world. On foot the whole hero is lifted to stand on the ground; ride/zip/swim/climb/faint keep their tuned heights. */
const NPC_LIFT = 0.214;
const NPC_KID_LIFT = 0.178;
const HERO_STAND_LIFT = 0.165; // Authored joint coordinates preserve existing hero world scale.
/** Run 101: how far the body sinks at the bottom of the faint kneel (knees and shins just on the ground). */
const FAINT_DROP = -0.11;
/** Run 103: share of the faint drop allowed at shin fold s (0..1), from the measured lowest leg point with no
 * drop at all: the folding shins tip the toes down, so the body waits until s 0.57 and then sinks onto the knees. */
const FAINT_SINK: [number, number][] = [[0.571, 0], [0.714, 0.1], [0.857, 0.48], [1, 1]];
function faintSinkAt(s: number) {
  if (s <= FAINT_SINK[0][0]) return 0;
  for (let i = 1; i < FAINT_SINK.length; i++) {
    const [s1, p1] = FAINT_SINK[i];
    const [s0, p0] = FAINT_SINK[i - 1];
    if (s <= s1) return p0 + ((s - s0) / (s1 - s0)) * (p1 - p0);
  }
  return 1;
}
/** Run 101: the push brace lifts the body so both feet stay planted on the ground instead of in it. */
const PUSH_LIFT = 0.05;
/** Run 106: how far the pulling body sits back toward the stone (m, along the controller's back). */
const PULL_REACH = 0.34;
/** Run 41: short, snug sleeves so the shoulder and upper-arm shape shows below them. */
const SLEEVE_TRIM: [number, number, number] = [0.9, 0.62, 0.9];
/** Run 292 PEOPLE_PASS2: villager upper arms were 16 cm across (thicker than a thigh); slimmer arms and the
 *  over-sleeve hugging them, so shoulders stop reading as puffed balloons. */
const NPC_ARM_SLIM: [number, number, number] = [0.84, 1, 0.84];
const NPC_SLEEVE_TRIM: [number, number, number] = [0.8, 0.66, 0.8];
const THIGH_LEN = 0.32;
const SHIN_LEN = 0.3;
const UPPER_ARM_GEO = shapedLimb(0.27, [[0, 0.08], [0.14, 0.072], [0.4, 0.071], [0.62, 0.06], [0.85, 0.049], [1, 0.05]]);
const FOREARM_GEO = shapedLimb(0.24, [[0, 0.048], [0.16, 0.055], [0.45, 0.045], [0.82, 0.034], [1, 0.035]]);
/** Run 159 NPC_CLOTH: villagers' long sleeves end in a turned-back cuff at the wrist; short sleeves (dresses) end in
 *  a flared hem above the elbow, so arms read as sleeves over limbs, not plain tubes. */
const NPC_SLEEVE_FORE_GEO = shapedLimb(0.24, [[0, 0.05], [0.16, 0.056], [0.45, 0.047], [0.72, 0.04], [0.76, 0.05], [0.9, 0.049], [0.93, 0.036], [1, 0.035]]);
const NPC_SHORT_SLEEVE_GEO = shapedLimb(0.27, [[0, 0.08], [0.14, 0.074], [0.4, 0.073], [0.7, 0.07], [0.86, 0.078], [0.93, 0.074], [0.97, 0.056], [1, 0.05]]);
/** Run 147z15 HERO_COLLAR_FOLD: one fold-over collar point (flat triangle, tip down and out); L is the mirror. */
const collarPt = (sd: number) => {
  // Run 147z16: bigger and with thickness (a thin extruded triangle).
  const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(sd * 0.1, 0), new THREE.Vector2(sd * 0.072, -0.09)]);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false });
  g.translate(0, 0, -0.012);
  return g;
};
const COLLAR_PT_R = collarPt(1);
const COLLAR_PT_L = collarPt(-1);
/** Run 147z18 HERO_STANCE (ref front view): at rest the hero stands with his feet apart (legs open ~3 deg each). */
const HERO_STANCE = -0.055;
const _npcP = new THREE.Vector3(); // Run 148 NPC_CADENCE
/** Run 148 / 176 SONG_PROPS: teachers pick an instrument — ocarina, harp, trumpet, or flute. */
// NUM-116: which instrument each teacher plays comes from the shared teacherInstrument() (also picks the lesson sound).
/** Run 147z5 HERO_ELBOW: the hero forearm has no bulge under the elbow, so the arm reads as one smooth limb (ref). */
const HERO_FOREARM_GEO = shapedLimbFlat(0.24, [[0, 0.048], [0.25, 0.046], [0.55, 0.04], [0.85, 0.034], [1, 0.032]], 6);
const HERO_UPPER_ARM_GEO = shapedLimbFlat(0.27, [[0, 0.072], [0.2, 0.068], [0.5, 0.06], [0.85, 0.05], [1, 0.048]], 6);
const THIGH_GEO = shapedLimb(THIGH_LEN, [[0, 0.112], [0.2, 0.118], [0.5, 0.098], [0.84, 0.072], [1, 0.068]]);
/** Run 99: the hero's hip end is 1.5 cm slimmer so it stays inside the belt and skirt (it poked out blue). */
// Run 158 b16: fuller above the knee so the leg reads as one limb into the knee, not a neck under the shorts.
const POUCH_GEO = new RoundedBoxGeometry(0.085, 0.08, 0.05, 2, 0.018);
const POUCH_FLAP_GEO = new RoundedBoxGeometry(0.09, 0.04, 0.012, 2, 0.005);
const HERO_THIGH_GEO = shapedLimbFlat(THIGH_LEN, [[0, 0.09], [0.25, 0.095], [0.55, 0.088], [0.85, 0.078], [1, 0.072]], 6);
const HERO_SHIN_GEO = shapedLimbFlat(SHIN_LEN, [[0, 0.07], [0.2, 0.074], [0.45, 0.062], [0.8, 0.048], [1, 0.044]], 6);
const SHIN_GEO = shapedLimb(SHIN_LEN, [[0, 0.07], [0.1, 0.078], [0.28, 0.09], [0.55, 0.068], [0.86, 0.047], [1, 0.05]]);
/** Run 41: oval legs (narrower side to side than front to back) and a knee cap at the top of each shin. */
const LEG_OVAL: [number, number, number] = [0.86, 1, 1.04];
/** Run 177 HERO_BODY: no thigh lengthen (joints keep length). */
const HERO_THIGH_EXTRA = 0;
/** Run 177 HERO_BODY: thicker concept thighs (not stick / not stump). */
const HERO_LEG_OVAL: [number, number, number] = [1.08, 1, 1.14];
/** Run 147z3: slimmer hero arms (ref-link-full: thin arms); hands keep their size so grips are unchanged. */
/** Run 177 HERO_BODY: head ~1/5.5 total (Payton lock 0.62–0.7). Do NOT restore 0.93. */
const HERO_HEAD_K = 0.62; // Run 177 HERO_BODY: lock bottom — less chibi vs 0.65/0.68
const HERO_CHIN_Y = 0.55;
/**
 * Run 291 REAL_FOLK (Payton: "realistic, not cartoon"; painterly fantasy, natural proportions): villager heads were
 * 1.02 (adults) and 1.1 (kids), about a quarter of their height. Natural proportions: an adult head is ~1/7 of the
 * body, a child's ~1/5. Grown about the chin (NPC_CHIN_Y) so the jaw still meets the neck. Villagers only; the hero
 * renders through AuthoredHeroPart and is untouched.
 */
const NPC_HEAD_K = NEW_FACES ? 0.74 : 0.66; // Run 293 FRIENDLY_FACE (?faces=new): head a touch larger than real
const NPC_KID_HEAD_K = NEW_FACES ? 0.92 : 0.86;
const NPC_CHIN_Y = 0.6;
const HERO_ARM_SLIM: [number, number, number] = [0.88, 1.12, 0.88]; // Run 147z27: fuller forearms (ref). Run 147z5: 1.12 long so the wrist reaches the hand (was a 3 cm gap)
/** Run 147z3: longer hero upper arms (ref: hands hang to mid-thigh); the elbow moves down 4 cm with it. */
const HERO_UPPER_ARM: [number, number, number] = [0.8, 1.15, 0.8];
/** Run 177 HERO_BODY: baseline shin extra — sturdy length, not stretch and not stump. */
const HERO_SHIN_EXTRA = 0.03;
/** Run 177 HERO_BODY: taller folded-cuff boots to below knee (scale, not longer legs). */
const HERO_BOOT_SCALE: [number, number, number] = [1.12, 1.32, 1.1];
const HERO_SHIN_OVAL: [number, number, number] = [1.1, (SHIN_LEN + HERO_SHIN_EXTRA) / SHIN_LEN, 1.14];
void limb;
/** Short set-in sleeve: a soft cap that flares to an open cuff. */
/** Run 292 PEOPLE_PASS2: the villager over-sleeve tapers down the arm (shoulder cap, then hugging, a small
 *  turned hem) instead of a bell that puffed the shoulder out. */
const SLEEVE_GEO = lathe(
  [
    // Run 324 SAME_WORLD: a sloped, hugging shoulder cap that grows out of the shirt (like the new hero),
    // not a puffed pad standing off the torso.
    [0.001, 0.036],
    [0.05, 0.03],
    [0.074, 0.012],
    [0.08, -0.006],
    [0.078, -0.055],
    [0.072, -0.11],
    [0.076, -0.122],
    [0.068, -0.108],
  ],
  24,
);

/** Run 95: the hero's sleeve hugs the upper arm (UPPER_ARM_GEO is r 0.08 at the joint, ~0.071 by the bicep):
 *  a low cap over the joint, then a near-straight tube a few mm proud, ending above the elbow. */
const HERO_SLEEVE_GEO = lathe(
  [
    [0.001, 0.058],
    [0.05, 0.054],
    [0.078, 0.034],
    [0.088, 0.004],
    [0.086, -0.05],
    [0.082, -0.09],
    [0.074, -0.093],
    [0.07, -0.08],
  ],
  18,
); // Run 147z11 HERO_SLEEVE_SHORT: 3 cm shorter, lower and flatter over the shoulder (ref)

/** Run 40: torso profiles (below) have a chest that swells under the shoulders and a waist that nips in above
 *  the belt, 24 sides instead of 8. Hero tunic: rounded shoulders, nipped waist, a skirt that kicks out over the hips. */
const TUNIC_GEO = lathe([
  [0.001, 0.575],
  [0.09, 0.57],
  [0.165, 0.535],
  [0.212, 0.47],
  [0.236, 0.37],
  [0.236, 0.24],
  [0.226, 0.1],
  [0.232, 0.03],
  [0.258, -0.07],
  [0.288, -0.14],
  [0.306, -0.19],
  [0.292, -0.196],
  [0.262, -0.16],
]);
/** Run 161 SHIRT_OFF: the boy hero's bare torso under the tunic - a little slimmer than the cloth (which stands
 *  proud of the body), soft shoulders, a slight chest, a kid's straight waist into the shorts at the belt. */
const BARE_TORSO_GEO = lathe([
  [0.001, 0.57],
  [0.085, 0.565],
  [0.158, 0.532],
  [0.204, 0.474],
  [0.231, 0.4],
  [0.233, 0.33],
  [0.217, 0.24],
  [0.2, 0.15],
  [0.203, 0.09],
  [0.21, 0.04],
  [0.198, -0.01],
], 28);
/** Collarbones and a breastbone groove, traced on BARE_TORSO_GEO's front (x 0.96, z 0.74, +0.02 z) a hair proud. */
function bareFront(x: number, y: number) {
  const P: [number, number][] = [[0.085, 0.565], [0.158, 0.532], [0.204, 0.474], [0.231, 0.4], [0.233, 0.33], [0.217, 0.24]];
  let r = P[P.length - 1]![0];
  for (let i = 0; i < P.length - 1; i++) {
    const [r0, y0] = P[i]!, [r1, y1] = P[i + 1]!;
    if (y <= y0 && y >= y1) r = r0 + ((y0 - y) / (y0 - y1)) * (r1 - r0);
  }
  const c = Math.max(0, r * r - (x / 0.96) ** 2);
  return new THREE.Vector3(x, y, 0.02 - 0.74 * Math.sqrt(c) - 0.001);
}
const BARE_LINES = [
  ...[-1, 1].map((sd) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0.025, 0.06, 0.1, 0.14].map((x, i) => bareFront(sd * x, 0.512 + [0, 0.006, 0.01, 0.006][i]!))), 10, 0.0065, 5, false)),
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0.47, 0.42, 0.36, 0.31].map((y) => bareFront(0, y))), 8, 0.004, 4, false),
];
function BareChest({ skin }: { skin: string }) {
  return (
    <>
      {BARE_LINES.map((g, i) => (
        <mesh key={`bare${i}`} geometry={g}>
          {lamb(tintHex(skin, i < 2 ? 0.06 : -0.08), { kind: "skin" })}
        </mesh>
      ))}
    </>
  );
}
/** The hero tunic in two parts so the skirt can swing on its own (secondary motion): bodice down to the belt,
 *  skirt from just above the belt (the overlap hides under it) to the hem. Same profile as TUNIC_GEO. */
const TUNIC_TOP_GEO = lathe([
  [0.001, 0.575],
  [0.09, 0.57],
  [0.165, 0.538],
  [0.214, 0.478],
  [0.244, 0.4],
  [0.246, 0.33],
  [0.228, 0.24],
  [0.206, 0.15],
  [0.21, 0.09],
  [0.229, 0.04],
  [0.2, 0.0],
], 24);
/** Run 99 (Payton): blue jeans showed at the hips between the belt pouches and under the hem. The skirt now
 *  flares out right under the belt (still inside the belt band above y 0.004) to clear the hips by ~2 cm, and
 *  runs 4.5 cm longer (hem at -0.18). The hero's thighs are a touch slimmer at the hip (HERO_THIGH_GEO). */
const TUNIC_SKIRT_GEO = lathe([
  [0.2, 0.11],
  [0.226, 0.1],
  [0.232, 0.03],
  [0.236, 0.004],
  [0.262, -0.025],
  [0.272, -0.07],
  [0.292, -0.12],
  [0.335, -0.2],
  [0.362, -0.3],
  [0.35, -0.308],
  [0.318, -0.28],
], 24); // Run 147z39 HERO_TUNIC_LEN (Payton): 5 cm longer, to mid-thigh like the ref. Run 147z9: 5 cm shorter, A-line flare at the hem so the cream shorts show (ref). Run 147x: 3 cm longer with the longer legs. Run 147s: tunic skirt longer and more flared, to mid-thigh (ref)
/** Run 50: stitched seams on the hero bodice (both sides and down the back) so the tunic reads as sewn panels,
 *  not one moulded shell. Each seam is a thin tube that follows TUNIC_TOP_GEO's profile at one angle, a hair proud. */
const TUNIC_PROFILE: [number, number][] = [[0.214, 0.478], [0.244, 0.4], [0.246, 0.33], [0.228, 0.24], [0.206, 0.15], [0.21, 0.09]];
function seamGeo(a: number) {
  const pts = TUNIC_PROFILE.map(([r, y]) => new THREE.Vector3(Math.sin(a) * (r + 0.004), y, Math.cos(a) * (r + 0.004)));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0045, 4, false);
}
const SEAM_GEOS = [Math.PI / 2, -Math.PI / 2, 0].map(seamGeo);
/** Run 99 (Payton): a laced V-neck that looks cut into the shirt, not stuck on. Everything is built ON the
 *  bodice's own front surface (TUNIC_TOP_GEO as drawn: x * 0.96, z * 0.74, shifted +0.02 z), so it lies flush:
 *  a cream undershirt V 2 mm proud, a darker green edge along both sides of the cut, and two leather laces
 *  criss-crossing the opening (two X's), each a thin tube a few mm proud. */
const V_TOP = 0.538, V_BOT = 0.39, V_HALF = 0.066; // Run 147z38 HERO_VCOLLAR: deeper, wider cream V (ref)
function bodiceFront(x: number, y: number, off: number) {
  const P: [number, number][] = [[0.09, 0.57], [0.165, 0.538], [0.214, 0.478], [0.244, 0.4]];
  let r = P[P.length - 1]![0];
  for (let i = 0; i < P.length - 1; i++) {
    const [r0, y0] = P[i]!, [r1, y1] = P[i + 1]!;
    if (y <= y0 && y >= y1) r = r0 + ((y0 - y) / (y0 - y1)) * (r1 - r0);
  }
  const c = Math.max(0, r * r - (x / 0.96) ** 2);
  return new THREE.Vector3(x, y, 0.02 - 0.74 * Math.sqrt(c) - off);
}
const vHalf = (u: number) => V_HALF * Math.pow(1 - u, 0.92) + 0.003;
const vAt = (u: number, side: number, inset: number, off: number) => bodiceFront(side * vHalf(u) * inset, V_TOP - u * (V_TOP - V_BOT), off);
const VNECK_GEO = (() => {
  const rows = 10, cols = 4, pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let k = 0; k <= cols; k++) {
      const v = vAt(j / rows, (k / cols) * 2 - 1, 1, 0.002);
      pos.push(v.x, v.y, v.z);
    }
  for (let j = 0; j < rows; j++)
    for (let k = 0; k < cols; k++) {
      const a = j * (cols + 1) + k, b = a + cols + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
})();
const VNECK_EDGE_GEOS = [-1, 1].map(
  (sd) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => vAt(i / 8, sd, 1.08, 0.0035))), 16, 0.0042, 5, false),
);
const VNECK_LACE_GEOS = [[0.16, 0.46], [0.46, 0.76]].flatMap(([u0, u1]) =>
  [-1, 1].map((sd) => {
    const a = vAt(u0!, sd, 0.82, 0.005), b = vAt(u1!, -sd, 0.82, 0.005);
    const mid = vAt((u0! + u1!) / 2, 0, 1, 0.0075);
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, b]), 10, 0.0032, 5, false);
  }),
);
/** Run 50: the hero wears brown leather gloves (the bracers already sit on the wrist). */
const HERO_GLOVE = "#7b5232";

/** Run 96: side-blown flute hold. The flute lies across the lips in the head frame (Run 85 placement); these arm,
 *  forearm and wrist angles were solved offline (screenshots/run96/_solve.mjs, same rig numbers) so each fist's
 *  grip lands on the flute (< 1 mm) with the knuckles along it and the fingers on top: the left hand near the
 *  mouth end, the right further out. The head turns a touch to the left, as flute players do, and the left
 *  shoulder comes 2.5 cm in and 5 cm forward so the crossing arm reaches. [arm xyz, fore xyz, hand xyz] */
const FLUTE_HEAD_YAW = 0.28;
const FLUTE_L_SHOULDER: [number, number] = [-0.26, -0.03];
const FLUTE_L = [2.308, -0.26, 0.641, 0.761, -0.019, -0.016, -0.915, 0.285, -0.557];
/** Right hand at two spots along the flute (s 0.11 and 0.19 from its middle); the pose slides between them. */
const FLUTE_R_NEAR = [1.727, -0.105, -0.165, 1.328, 0.027, 0.005, -0.922, 0.014, 0.035];
const FLUTE_R_FAR = [1.729, -0.064, 0.126, 1.298, -0.08, -0.042, -0.905, -0.088, -0.093];

/** Run 176 SONG_POSE: Mira cradles the harp at her chest and plucks with the right hand (not the side-blown flute hold). */
const HARP_L = [1.35, 0.55, 0.55, 0.78, 0.28, -0.2, -0.5, 0.45, -0.3];
const HARP_R_REST = [1.15, -0.2, -0.4, 0.9, -0.02, 0.18, -0.55, -0.28, 0.25];
const HARP_R_PLUCK = [1.28, -0.3, -0.6, 1.0, 0.05, 0.25, -0.35, -0.42, 0.38];
/** Run 176 SONG_POSE: Tallow/Bram trumpet blow — both hands extended onto the tube (flute-like forearms, not cheek-folded). */
const TRUMP_L = [1.85, 0.12, 0.42, 0.72, 0.06, -0.08, -0.7, 0.28, -0.25];
const TRUMP_R = [1.8, -0.12, -0.35, 0.75, 0.06, 0.08, -0.65, -0.25, 0.22];

/** Run 96: a quaver (filled oval head, stem, one curled flag), about 10 cm tall, centred. Built once. */
const QUAVER_GEO = (() => {
  const head = new THREE.Shape();
  head.absellipse(0, 0, 0.027, 0.019, 0, Math.PI * 2, false, 0.4);
  const stem = new THREE.Shape();
  stem.moveTo(0.017, 0.006);
  stem.lineTo(0.027, 0.004);
  stem.lineTo(0.027, 0.105);
  stem.lineTo(0.017, 0.105);
  stem.closePath();
  const flag = new THREE.Shape();
  flag.moveTo(0.02, 0.105);
  flag.quadraticCurveTo(0.034, 0.08, 0.06, 0.066);
  flag.quadraticCurveTo(0.072, 0.045, 0.06, 0.022);
  flag.quadraticCurveTo(0.064, 0.05, 0.027, 0.074);
  flag.closePath();
  const g = new THREE.ShapeGeometry([head, stem, flag], 8);
  g.translate(-0.022, -0.05, 0);
  return g;
})();
const NOTE_COLS = ["#ffb3c7", "#9fd4ff", "#b4efb9", "#ffe08a", "#d6c1ff"];
const NOTE_LIFE = 1.8;
const _noteQ = new THREE.Quaternion();

/** Run 96: little notes floating up off the far end of the flute while it is played, then fading. A fixed pool
 *  of five (one material pair each, made once), billboarded to the camera; nothing allocated per frame. */
function FluteNotes() {
  const g = useRef<THREE.Group>(null);
  const items = useRef<(THREE.Group | null)[]>([]);
  const t = useRef(0);
  const mats = useMemo(
    () =>
      NOTE_COLS.map((c) => ({
        fill: new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
        edge: new THREE.MeshBasicMaterial({ color: "#3d2b44", transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      })),
    [],
  );
  useEffect(() => () => mats.forEach((m) => (m.fill.dispose(), m.edge.dispose())), [mats]);
  useFrame(({ camera }, dt) => {
    if (!g.current) return;
    const on = live.ocarina;
    g.current.visible = on;
    if (!on) {
      t.current = 0;
      return;
    }
    t.current += Math.min(dt, 0.05);
    g.current.getWorldQuaternion(_noteQ).invert().multiply(camera.quaternion);
    for (let i = 0; i < NOTE_COLS.length; i++) {
      const it = items.current[i];
      if (!it) continue;
      const age = t.current - i * (NOTE_LIFE / NOTE_COLS.length) - 0.25;
      if (age < 0) {
        it.visible = false;
        continue;
      }
      const cyc = Math.floor(age / NOTE_LIFE);
      const k = age / NOTE_LIFE - cyc;
      const side = (((i * 3 + cyc * 2) % 5) - 2) * 0.025;
      it.visible = true;
      it.position.set(0.05 + k * 0.12 + side + Math.sin(k * 7 + i * 2) * 0.03, k * 0.55, 0);
      it.quaternion.copy(_noteQ);
      it.scale.setScalar(0.75 + Math.min(1, k * 5) * 0.55);
      const op = k < 0.12 ? k / 0.12 : 1 - Math.pow((k - 0.12) / 0.88, 2);
      mats[i]!.fill.opacity = op;
      mats[i]!.edge.opacity = op * 0.85;
    }
  });
  return (
    <group ref={g} visible={false}>
      {mats.map((m, i) => (
        <group key={i} ref={(el) => void (items.current[i] = el)} visible={false}>
          <mesh geometry={QUAVER_GEO} material={m.edge} scale={1.28} position={[0.002, -0.003, -0.002]} renderOrder={4} />
          <mesh geometry={QUAVER_GEO} material={m.fill} renderOrder={5} />
        </group>
      ))}
    </group>
  );
}

/** Run 96: three fingers on top of the flute in each fist that lift off and press back down on their own
 *  little rhythm while playing (hidden otherwise). Pivot at the knuckle; +x rotation lifts the tip. */
function FluteFingers({ seed, skin }: { seed: number; skin?: string }) {
  const g = useRef<THREE.Group>(null);
  const f = useRef<(THREE.Group | null)[]>([]);
  const t = useRef(0);
  useFrame((_, dt) => {
    if (!g.current) return;
    const on = live.ocarina;
    g.current.visible = on;
    if (!on) {
      t.current = 0;
      return;
    }
    t.current += Math.min(dt, 0.05);
    const b = t.current / 0.36 + seed;
    const beat = Math.floor(b);
    const env = Math.sin(Math.min(1, (b - beat) * 1.3) * Math.PI);
    for (let i = 0; i < 3; i++) {
      const fi = f.current[i];
      if (fi) fi.rotation.x = (beat * 5 + i * 3 + seed * 7) % 4 === 0 ? env * 0.95 : 0;
    }
  });
  return (
    <group ref={g} visible={false}>
      {[-0.026, 0, 0.026].map((x, i) => (
        <group key={x} ref={(el) => void (f.current[i] = el)} position={[x, -0.028, -0.05]}>
          <mesh position={[0, -0.02, -0.004]} /* Run 148 HAND_ROUND: bare rounded fingertips, matching the new fist */>
            <capsuleGeometry args={[0.0105, 0.024, 3, 8]} />
            {skin ? lamb(skin, { kind: "skin" }) : lamb(tintHex(HERO_GLOVE, -0.06), { kind: "leather" })}
          </mesh>
        </group>
      ))}
    </group>
  );
}
/** Waist pivot (chest space) the skirt swings about: the belt line. */
const SKIRT_PIVOT_Y = 0.05;
/** Head centre (head space) the hair rotates about, so the locks slide over the skull instead of through it. */
const HAIR_PIVOT: [number, number, number] = [0, 0.8, 0.02];
const secClamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
/** Damped spring velocity step (semi-implicit Euler). */
const secSpring = (p: number, v: number, t: number, k: number, d: number, dt: number) => v + ((t - p) * k - v * d) * dt;

/** Lighter band sewn round the hem. */
const HEM_GEO = lathe([
  [0.352, -0.272],
  [0.363, -0.301],
  [0.351, -0.31],
], 24); // Run 147z39 HERO_TUNIC_LEN: follows the longer skirt. Run 147z9: follows the shorter, flared skirt
/** Run 147l (Payton's ref sheet): the hero's hem is only SLIGHTLY ragged, a few small V notches cut up into the
 *  skirt and its hem band (every 6th lathe segment, ~2.4 cm). */
function notchHem(g: THREE.BufferGeometry, below: number) {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y > below) continue;
    const seg = Math.round(((Math.atan2(p.getX(i), p.getZ(i)) + Math.PI * 2) % (Math.PI * 2)) / ((Math.PI * 2) / 24));
    if (seg % 3 === 1) p.setY(i, y + 0.025); // Run 147z9: tiny notches (~2.5 cm). Run 147o: 8 notches
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
}
notchHem(TUNIC_SKIRT_GEO, -0.292); // Run 147z39 HERO_TUNIC_LEN
notchHem(HEM_GEO, -0.292); // Run 147z9: follows the shorter hem
/** Villager shirt: same build, shorter hem. */
const SHIRT_GEO = lathe([
  [0.001, 0.575],
  [0.09, 0.57],
  [0.165, 0.538],
  [0.214, 0.478],
  [0.246, 0.4],
  [0.247, 0.32],
  [0.23, 0.22],
  [0.214, 0.13],
  [0.228, 0.05],
  [0.244, 0.0],
  [0.262, -0.09],
  [0.25, -0.1],
  [0.22, -0.06],
], 24);
/** A-line dress. Run 159 NPC_CLOTH: round (32 sides, was 8) with soft pleats deepening to a wavy hem. */
const DRESS_GEO = pleat(lathe([
  [0.2, 0.2],
  [0.224, 0.08],
  [0.25, -0.02],
  [0.31, -0.18],
  [0.372, -0.36],
  [0.384, -0.41],
  [0.36, -0.415],
  [0.3, -0.36],
], 32), 0.02, -0.415, 11, 0.06);
const BODICE_GEO = lathe([
  // Run 173 CHIN (Payton: a stripe on his chin): the shoulder cap round the neck dips 3 cm lower in the middle, so
  // when he nods the underside of his jaw no longer cuts through it (the collar band covers the dip).
  [0.001, 0.545],
  [0.08, 0.55],
  [0.125, 0.548],
  [0.165, 0.535],
  [0.21, 0.478],
  [0.236, 0.39],
  [0.226, 0.27],
  [0.208, 0.16],
], 24);

/** Run 292 PEOPLE_PASS2 (Payton: clothes with folds, not boxes): soft drape on villager shirts and dresses
 *  (deepening toward the hem), compression folds at elbows, cuffs and knees. Villager-only geometries. */
drapeGeo(SHIRT_GEO, 0.16, -0.1, 0.009, 6, 0.7);
drapeGeo(DRESS_GEO, 0.12, -0.415, 0.016, 6, 1.9);
drapeGeo(SLEEVE_GEO, 0.0, -0.152, 0.006, 5, 0.3);
sleeveFolds(UPPER_ARM_GEO, 0.27, [0.6, 0.9], 0.0035);
sleeveFolds(NPC_SLEEVE_FORE_GEO, 0.24, [0.12, 0.62], 0.003);
sleeveFolds(THIGH_GEO, THIGH_LEN, [0.92], 0.003);
sleeveFolds(SHIN_GEO, SHIN_LEN, [0.08, 0.8], 0.0028);

const _bX = new THREE.Vector3(), _bY = new THREE.Vector3(), _bZ = new THREE.Vector3();
const _bM = new THREE.Matrix4(), _bQ = new THREE.Quaternion(), _bP = new THREE.Quaternion();
/** Draw-arm keys [pull, armX, armY, armZ, foreX, foreY]: rest, hand on the string, mid-arc, cheek anchor. */
const DRAW_KEYS: number[][] = [
  [0, 0.2, 0.1, 0.12, -0.3, 0.1],
  [0.3, 0.604, 0.372, 1.107, -0.049, 0],
  [0.65, 0.326, 1.387, 1.591, -1.579, 0],
  [1, 0.449, 1.542, 1.754, -1.642, 0],
];
const _dk = [0, 0, 0, 0, 0];
function drawKey(p: number) {
  let i = 0;
  while (i < DRAW_KEYS.length - 2 && p > DRAW_KEYS[i + 1]![0]!) i++;
  const a = DRAW_KEYS[i]!;
  const b = DRAW_KEYS[i + 1]!;
  const u = Math.min(1, Math.max(0, (p - a[0]!) / (b[0]! - a[0]!)));
  for (let k = 0; k < 5; k++) _dk[k] = a[k + 1]! + (b[k + 1]! - a[k + 1]!) * u;
  return _dk;
}
const _bowHand = new THREE.Vector3();
const _bowTip = new THREE.Vector3();
const _bowDir = new THREE.Vector3();
const _bowUp = new THREE.Vector3(0, 1, 0);

/** Hero's surface, re-sampled a few times a second (footKind walks the path network). */
const heroSurf = { kind: "grass" as "grass" | "stone" | "dirt" | "wood" | "water" | "snow", t: 0 };
function sampleHeroSurface(dt: number) {
  heroSurf.t -= dt;
  if (heroSurf.t > 0) return heroSurf.kind;
  heroSurf.t = 0.25;
  const k = footKind(live.x, live.z, Boolean(live.house), live.dungeon);
  heroSurf.kind = k === "grass" && !live.house && !live.dungeon && Math.hypot(live.x - SNOW_AT.x, live.z - SNOW_AT.z) < 78 ? "snow" : k;
  return heroSurf.kind;
}

const _handV = new THREE.Vector3();
const _reinA = new THREE.Vector3();
const _reinB = new THREE.Vector3();
const _reinM = new THREE.Vector3();
const _reinD = new THREE.Vector3();
const _reinZ = new THREE.Vector3(0, 0, 1);

/** Hero gait speed: the smaller of what the stick asks for and what the hero actually covered, so legs stop
 *  cycling against a wall and the stride cadence tracks the ground under the feet instead of the intent. */
function heroMove() {
  // Run 177 ZTARGET_STRAFE: a locked-on sidestep is a real gait too (it used to read 0 and slide him sideways).
  return Math.min(Math.max(Math.abs(live.speed), Math.abs(live.strafe)), live.groundSpeed);
}

/** Child build: legs 84% of an adult's (relative), narrower frame, overall a bit taller than the old 0.78 shrink. */
const KID_LEG = 0.84;
const KID_DROP = (0.52 + 0.04) * (1 - KID_LEG);
/** Run 291 REAL_FOLK: adult villagers stand on longer legs (legs ~half the height, not a third). The body rises
 *  by what the legs gained, the same way kids drop by what theirs lost. Thighs/shins stretch, width stays. */
const NPC_LEG = 1.16;
const NPC_LEG_SCALE: [number, number, number] = [0.98, NPC_LEG, 0.98];
const NPC_LEG_RAISE = (0.52 + 0.04) * (NPC_LEG - 1);
/** Run 324: villager shoulders sit in the shirt (hero proposal shoulder is ~0.188). The old ±0.285 / z 0.02
 *  left a gap and angled the arms back off the torso. Hero joints stay on the live 0.285 anchors. */
const NPC_ARM_X = 0.222;
const NPC_ARM_Z = -0.008;
const HERO_ARM_X = 0.285;
const HERO_ARM_Z = 0.02;
const KID_TALL = 0.84;
const KID_WIDE = 0.72;

/** Run 115: the rider's pose ran before the horse's frame and sat on last frame's saddle height (the ground lock
 *  moves it every frame), so at a gallop the hip-to-saddle gap swung 10 cm (-15..-5). The rider notes what it used
 *  this frame; the horse, if it runs later in the same frame, corrects the rider by the difference. */
const riderSync = { root: null as THREE.Group | null, t: -1, now: -2, bob: 0, rock: 0 };

/** Run 148 SIT_HUG: seconds the hero has sat still (drives the knees-up hug). */
let heroSitT = 0;


export function Humanoid({
  look: lookIn,
  hero,
  act,
  kid,
  chore,
  gait,
  scare,
  talking,
  wave,
  mad,
  sitPose,
  warm,
  moodId,
  holdTray,
  offer,
  hang,
  sleep,
  crouch,
  activity,
  handTool,
}: {
  look: HumanLook;
  hero?: boolean;
  /** Run 416 ALIVE_FOLK: a whole-body chore or fright pose (folkRules FolkAct); "idle"/null = the normal layers. */
  activity?: { current: string | null };
  /** Run 416: something held in the right fist (hoe, broom, basket). */
  handTool?: ReactNode;
  /** Run 158 LEAP_CROUCH: a real jointed crouch (leapfrog kid), no squash scaling. */
  crouch?: { current: boolean };
  act?: FighterAct;
  kid?: boolean;
  chore?: "pick" | "wipe" | "hammer";
  gait?: { current: boolean };
  scare?: { current: boolean };
  hang?: { current: boolean };
  talking?: boolean;
  wave?: { current: boolean };
  mad?: { current: boolean };
  sitPose?: { current: boolean };
  warm?: { current: boolean };
  sleep?: { current: boolean };
  stomp?: { current: boolean };
  moodId?: string;
  climb?: { current: number };
  holdSword?: boolean;
  swordSwing?: { current: number };
  swordSpin?: { current: boolean };
  holdTray?: boolean;
  offer?: boolean;
}) {
  // Run 318 VILLAGER_VARIETY: plain villagers get a stable outfit (vest, cape, coat, sweater, tunic, cloak).
  const look = useMemo(() => {
    if (hero || kid || !moodId || lookIn.kit) return lookIn;
    const kit = roleKit(moodId, lookIn, npcRole(moodId, lookIn, kid)) as HumanLook["kit"];
    return kit ? { ...lookIn, kit } : lookIn;
  }, [lookIn, hero, kid, moodId]);
  const freshHero = useFreshHero();
  const heroOutfitNow = useGame((s) => {
    const w = heroWearShown(s, freshHero);
    return hero && !w.wearSuit ? w.heroOutfit : "";
  });
  const root = useRef<THREE.Group>(null);
  const standLift = useRef<THREE.Group>(null);
  const bodyLift = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const chest = useRef<THREE.Group>(null);
  const lArm = useRef<THREE.Group>(null);
  const rArm = useRef<THREE.Group>(null);
  const lFore = useRef<THREE.Group>(null);
  const rFore = useRef<THREE.Group>(null);
  const lLeg = useRef<THREE.Group>(null);
  const rLeg = useRef<THREE.Group>(null);
  const lShin = useRef<THREE.Group>(null);
  /** Run 177 BACKFLIP_REAL: boot (ankle) groups, tilted only by the backflip pose to keep soles flat on bent knees. */
  const lBoot = useRef<THREE.Group>(null);
  const rBoot = useRef<THREE.Group>(null);
  const bootTilt = useRef(false);
  const rShin = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const blade = useRef<THREE.Group>(null);
  const axe = useRef<THREE.Group>(null);
  const bow = useRef<THREE.Group>(null);
  const lHand = useRef<THREE.Group>(null);
  const strA = useRef<THREE.Mesh>(null);
  const strB = useRef<THREE.Mesh>(null);
  const nocked = useRef<THREE.Group>(null);
  const sling = useRef<THREE.Group>(null);
  const boom = useRef<THREE.Group>(null);
  const bomb = useRef<THREE.Group>(null);
  const poleG = useRef<THREE.Group>(null);
  const bottleG = useRef<THREE.Group>(null);
  const hookG = useRef<THREE.Group>(null);
  const bottleIn = useRef<(THREE.Object3D | null)[]>([]);
  const shield = useRef<THREE.Group>(null);
  const shieldUpG = useRef<THREE.Group>(null);
  const blockSeen = useRef(blockCount());
  const blockKick = useRef(0);
  // Run 158 DRAW_STOW (Payton): the sword is drawn from / put back over the right shoulder (t counts up, 0..DRAW_T).
  const drawAnim = useRef<{ t: number; dir: "draw" | "stow" } | null>(null);
  const prevSword = useRef<boolean | null>(null);
  // Run 158 SHIELD_ARM: 0..1 ease into the sword-out stance (shield on the forearm, side-turned when standing).
  const armCarry = useRef(0);
  const sideTurn = useRef(0);
  const sheath = useRef<THREE.Group>(null);
  const lHandIn = useRef<THREE.Group>(null);
  const rHandIn = useRef<THREE.Group>(null);
  const flute = useRef<THREE.Group>(null);
  const rockG = useRef<THREE.Mesh>(null);
  const whites = useRef<THREE.Group>(null);
  const lids = useRef<THREE.Group>(null);
  const blinkShown = useRef(false);
  const rHand = useRef<THREE.Group>(null);
  const fluteT = useRef(0);
  const blob = useRef<THREE.Group>(null);
  const seed = useMemo(() => idleSeed(hero ? undefined : moodId), [hero, moodId]);
  const phase = useRef(seed.phase);
  const npcMove = useRef({ x: 0, z: 0, v: 0, ok: false }); // Run 148 NPC_CADENCE
  const teachWas = useRef(false); // Run 148 SONG_LESSON
  const npcPropG = useRef<THREE.Group>(null); // Run 148 SONG_PROPS
  const ocarinaG = useRef<THREE.Group>(null); // Run 148 SONG_PROPS
  const harpG = useRef<THREE.Group>(null); // Run 176
  const trumpetG = useRef<THREE.Group>(null); // Run 176
  const talkG = useRef<{ line: string; t: number; kind: GestureKind; yes: boolean }>({ line: "", t: 0, kind: "explain", yes: false });
  const hopY = useRef(0);
  const folkWas = useRef(false); // Run 416 ALIVE_FOLK
  const armLerp = useRef(0);
  /** Run 103: the faint's shin fold as shown (eased like the joints), which sets how far the body may drop. */
  const faintSink = useRef(0);
  const pushStep = useRef({ par: 0, u: 0 }); // Run 148 PUSH_STEP
  const pullZ = useRef(0);
  const blink = useRef(2.4);
  const skirt = useRef<THREE.Group>(null);
  const hairSwing = useRef<THREE.Group>(null);
  // Secondary motion springs: skirt pitch/roll/twist/flare and hair pitch/roll (position, velocity pairs).
  const sec = useRef({ sx: 0, vsx: 0, sz: 0, vsz: 0, sy: 0, vsy: 0, fl: 0, vfl: 0, hx: 0, vhx: 0, hz: 0, vhz: 0, sp: 0, land: 0, air: 0, wasG: true });

  const hatOn = Boolean(look.cap && look.cap !== "none");
  void hatOn;
  const dress = look.kit === "overalls" ? false : (Boolean(look.longHair) || look.kit === "dress" || look.kit === "pinafore");
  const build = look.build ?? (look.elder ? "slim" : undefined);
  // Brief 7: stable per-villager hairstyle and role (accessories, farmer straw hats); explicit look fields win.
  const role = useMemo(() => npcRole(moodId, look, kid), [moodId, look, kid]);
  const styled = useMemo(() => (hero ? look : { ...look, hairStyle: roleHair(moodId, look, kid), hat: roleHat(moodId, look, role) }), [hero, look, moodId, kid, role]);
  // Run 324 SAME_WORLD: slim is skinny, not short; tall folk get most of their height from longer legs.
  const bodyScale = kid
    ? 0.78
    : hero
      ? 1.1
      : build === "tall"
        ? 1.08
        : build === "stocky"
          ? 0.96
          : build === "heavy"
            ? 1.02
            : build === "slim"
              ? 0.98
              : 1;
  const sized = bodyScale * (hero ? 1 : (look.size ?? 1));
  const bodyWide = (build === "stocky" ? 1.16 : build === "heavy" ? 1.2 : build === "slim" || look.elder ? 0.82 : 1) * (look.wide ?? 1);
  const fig = useMemo(() => npcBody(hero || kid ? undefined : moodId, look), [hero, kid, moodId, look]);
  // Run 422 FOLK_RIG: villagers are built from the hero's own sculpted parts (people/folkRig.tsx). Mossbeard (long beard, stars) keeps his old wizard body for now.
  const folk = useMemo(() => (FOLK_ON && !hero ? folkSpec(look, moodId, Boolean(kid), role, styled.hairStyle, styled.hat) : null), [hero, kid, look, moodId, role, styled]);
  const folkLink = useRef<FolkLink>({ followers: [] });
  // After every commit (StaticMerge rebuilds its baked copies in its own layout effect, which runs before this one), the old body stays hidden.
  useLayoutEffect(() => {
    if (folk && root.current) hideOld(root.current);
  });
  useLayoutEffect(() => {
    if (!folk) return;
    return folkAdopt(folkLink.current, [[flute.current, "head"], [ocarinaG.current, "head"], [harpG.current, "head"], [trumpetG.current, "head"], [npcPropG.current, "rFore"]]);
  }, [folk]);
  const npcLeg = hero || kid ? 1 : fig.legK;
  const npcLimb = hero || kid ? 1 : fig.limbSlim;
  const npcLegScale: [number, number, number] = [0.98 * npcLimb, npcLeg, 0.98 * npcLimb];
  const npcLegRaise = (0.52 + 0.04) * (npcLeg - 1);
  const armX = hero ? HERO_ARM_X : NPC_ARM_X;
  const armZ = hero ? HERO_ARM_Z : NPC_ARM_Z;
  const armSlim: [number, number, number] = hero ? NPC_ARM_SLIM : [NPC_ARM_SLIM[0] * npcLimb, NPC_ARM_SLIM[1], NPC_ARM_SLIM[2] * npcLimb];
  const shirtCol = hero ? look.tunic : look.shirt ?? look.tunic;
  const bare = Boolean(hero && look.bare);
  const bodyCloth = bare ? look.skin : shirtCol;
  const topKind = bare ? "skin" : "cloth";
  // Run 239: named pants always win. The old default navy made vest-and-shirt men look identical.
  const lw = hero || !NEW_FACES ? undefined : legwearFor(look.legwear); // Run 293 PEOPLE_SWITCH: ?faces=new only
  const pantsCol = lw?.color ?? look.pants ?? (dress ? look.tunic : "#3a5a88");
  // Run 293 LEGWEAR: shorts, kilts and skirts leave the shins (kilt/skirt: the knees too) bare.
  const shinCol = lw && (lw.cut === "shorts" || lw.cut === "kilt" || lw.cut === "skirt") ? look.skin : pantsCol;
  const thighCol = lw && (lw.cut === "kilt" || lw.cut === "skirt") ? look.skin : pantsCol;
  const legFull = lw?.full ?? 1;
  const sleeveCol = look.shirt && look.shirt !== look.tunic ? look.shirt : bodyCloth;
  const longSleeve = !dress;

  // Pose blend: the climb/swim/ride/ground branches each write absolute joint angles, so switching between them
  // popped. For a short window after the state changes, ease every joint from what was on screen last frame.
  const swimOwner = useRef<THREE.Group | null>(null);
  const blendRef = useRef<{ key: string; t: number; rate?: number; prev: Float32Array | null; z?: number; swim?: boolean }>({ key: "", t: 0, prev: null });
  const blendPose = (dt: number) => {
    const b = blendRef.current;
    // Run 158 SHIELD_EASE (Payton): raising and dropping the shield snapped the arm, torso and legs in one frame.
    // Guard is its own pose key now, so the shared joint blend eases both into the block and back out of it.
    const key = live.bigDaddy ? "daddy" : live.mounted || live.wildRide >= 0 || live.mountT > 0 || live.dismountT > 0 || live.dragonRide ? "ride" : live.zipping ? "zip" : live.swim ? "swim" : live.climbing ? "climb" : live.shieldUp && live.hasShield ? (live.shieldKneel ? "kneel" : "guard") : "base";
    // Leaving the guard eases out a little slower (0.4 s), so the shield comes back down rather than dropping.
    const leaveGuard = (b.key === "guard" || b.key === "kneel") && key === "base";
    const swimChange = b.key !== "" && (b.key === "swim") !== (key === "swim");
    if (b.key && key !== b.key) {
      b.t = leaveGuard ? 0.42 : swimChange ? 0.36 : 0.26;
      b.rate = leaveGuard ? 8 : swimChange ? 12 : 15;
      b.swim = swimChange;
    } else if (b.t <= 0) b.swim = false;
    b.key = key;
    const joints = [root.current, torso.current, head.current, lArm.current, rArm.current, lFore.current, rFore.current, lLeg.current, rLeg.current, lShin.current, rShin.current];
    if (!b.prev) b.prev = new Float32Array(joints.length * 4);
    const p = b.prev;
    const k = b.t > 0 ? 1 - Math.exp(-dt * (b.rate ?? 15)) : 1;
    for (let n = 0; n < joints.length; n++) {
      const o = joints[n];
      if (!o) continue;
      const q = n * 4;
      if (k < 1) {
        o.rotation.x = p[q] + (o.rotation.x - p[q]) * k;
        o.rotation.y = p[q + 1] + (o.rotation.y - p[q + 1]) * k;
        o.rotation.z = p[q + 2] + (o.rotation.z - p[q + 2]) * k;
        if (n < 2) o.position.y = p[q + 3] + (o.position.y - p[q + 3]) * k;
      }
      p[q] = o.rotation.x;
      p[q + 1] = o.rotation.y;
      p[q + 2] = o.rotation.z;
      p[q + 3] = o.position.y;
    }
    // Swimming shifts the root forward/back too; ease that offset into and out of the water.
    if (root.current) {
      if (b.swim && k < 1 && b.z !== undefined) {
        root.current.position.z = b.z + (root.current.position.z - b.z) * k;
      }
      b.z = root.current.position.z;
    }
    if (b.t > 0) b.t -= dt;
  };
  /** Run 50: hand the pose code the head WITHOUT last frame's look turn. Some branches nudge the head relatively
   *  (the villager roll decay `rotation.z *= 0.85`); acting on the looked head, that baked the look into the pose and
   *  it compounded every frame, so a held head turn (listening, reacting to the hero) twisted the head right off. */
  const headPreLook = () => {
    const h = head.current;
    const j = h ? eased.current.get(h) : undefined;
    if (h && j?.pre && Math.abs(h.quaternion.dot(j.written)) > 1 - 1e-9) h.quaternion.copy(j.pre);
  };
  const turnStop = useRef(turnStopInit());
  /** Run 294 SPRINT / WINDED blends (0..1), eased so the lean and the puffing come and go smoothly. */
  const dashW = useRef(0);
  const windW = useRef(0);
  /** Run 294 ALIVE_MOTION: per-step / per-jump / idle-gesture variation (heroVary.ts). */
  const vary = useRef(freshVary());
  const poseFrame = (dt: number) => {
    if (!root.current) return;
    // Run 177 BACKFLIP_REAL: the ankles are only tilted by the backflip block below; level them every other frame.
    if (bootTilt.current) {
      bootTilt.current = false;
      lBoot.current?.rotation.set(0, 0, 0);
      rBoot.current?.rotation.set(0, 0, 0);
    }
    headPreLook();
    if (spearWrist.active) {
      lHand.current?.quaternion.copy(spearWrist.l);
      rHand.current?.quaternion.copy(spearWrist.r);
      spearWrist.active = false;
    }
    if (!live.passedOut && !(live.reviveT > 0)) faintSink.current = 0;
    // Blinks run before any pose branch: swimming, climbing, talking, sitting, aiming and the rest all return
    // early, and the eyes used to stay open (blink counter frozen) the whole time.
    blink.current -= dt;
    if (lids.current && whites.current) {
      let closed = false;
      if (blink.current <= 0 && !live.noBlink) {
        // At low frame rates one frame can step right over the 0.11 s closed window, so the lids never showed
        // (the counter ticked, the eyes stayed open). Always show them for at least one frame.
        closed = blink.current > -0.11 || !blinkShown.current;
        if (closed) blinkShown.current = true;
        else {
          blinkShown.current = false;
          // Varied rhythm: mostly 1.5–6 s apart (skewed short), one in five a quick double blink, and a startle
          // (surprise face) blinks straight away.
          const r = Math.random();
          blink.current = r < 0.2 ? 0.16 : 1.5 + Math.random() * Math.random() * 4.5;
          if (hero) live.blinkN = (live.blinkN ?? 0) + 1;
        }
      }
      // Run 148 SONG_LESSON: eyes shut while playing the flute (hero, or a villager teaching).
      if ((hero && live.ocarina) || (!hero && moodId && live.lesson?.teacher === moodId && live.lesson.phase === "teach")) closed = true;
      lids.current.visible = closed;
      whites.current.visible = !closed;
      for (const m of lids.current.children) m.visible = true;
      for (const m of whites.current.children) m.visible = true;
    }
    // Run 176/177 AIM_WINK: set outside the lids gate so LushEyes always sees it (bow/sling sight — left eye shut).
    if (hero) {
      live.aimWink = Boolean(
        !live.ocarina &&
          (live.holding === "bow" || live.holding === "sling") &&
          live.slingPull > 0.25 &&
          !live.mounted,
      );
    }
    const riding = Boolean(hero && (live.mounted || live.wildRide >= 0 || live.zipping));
    const view = Boolean(hero && live.charView);
    const viewA = view ? live.viewerAnim : "";
    const walk =
      !act &&
      !riding &&
      ((hero && (view ? viewA === "walk" || viewA === "run" || viewA === "sprint" : heroMove() > 0.4) && !live.rolling && live.grounded) ||
        Boolean(gait?.current) ||
        viewA === "walk" ||
        viewA === "run" ||
        viewA === "sprint");
    const hold = hero
      ? viewA === "boom"
        ? "boom"
        : viewA === "bomb"
          ? "bomb"
          : viewA === "bow"
            ? "bow"
            : viewA === "block"
              ? "shield"
              : live.holding
      : "";
    const swing = Boolean((hero && live.swinging && !act) || viewA === "swing");
    const swim = Boolean(hero && live.swim && !act);
    const scared = Boolean(scare?.current && !act && !hero);

    const tumbling = Boolean(hero && live.rolling);
    // Run 32: bracing on a push block puts the sword away (back sheath) so both palms are on the stone.
    // Run 106: also while pulling (both hands are on the stone), so the sword goes to the back sheath.
    // Run 148 HERO_SIT_STOW (Payton): seated, the sword goes back in its sheath and the hands are empty (it lay
    // across the lap through the hands and skirt).
    // Run 148 LESSON_STOW: through a song lesson the sword sits in its back sheath (it stayed in the fist at Bram's).
    const braced = Boolean(hero && !riding && (live.pushBrace || live.pushing || live.pulling || live.gripStow || live.sit || live.lesson || live.climbing || live.itemsAway || live.bigDaddy)); // Run 148 CLIMB_STOW: both hands on the rungs, sword on the back
    // Run 113: gripStow covers the grab pause between pull steps (pulling is false there; the blade flashed).
    if (blade.current) {
      // Run 378b: both hands are on the kite bar, so the sword stays in the back sheath while gliding.
      blade.current.visible = Boolean(hero) && !riding && !tumbling && !braced && !live.gliding && !live.ocarina && !live.getItem && !chestPosing() && !(live.doorUse && live.doorUse.dir === "in" && live.doorUse.t < 0.9) && hold === "sword" && !live.bombCarry;
      if (hero) {
        // Run 158 DRAW_STOW: a real switch to / from the sword (not a brace, sit or door hiding it) plays the reach.
        // drawn = holding the sword with items out (itemStow.ts); a brace, sit, climb or lesson hides it without a reach
        const braceOther = Boolean(live.pushBrace || live.pushing || live.pulling || live.gripStow || live.sit || live.lesson || live.climbing);
        const nowSword = live.hasSword && live.holding === "sword" && !live.itemsAway;
        if (prevSword.current !== null && nowSword !== prevSword.current && !riding && !tumbling && !braceOther && !live.swim && !live.getItem)
          // B draws and cuts in one press (OoT): that draw is the swing itself, so no reach then
          drawAnim.current = nowSword && (live.swinging || isSwingHeld()) ? null : { t: 0, dir: nowSword ? "draw" : "stow" };
        prevSword.current = nowSword;
        const da = drawAnim.current;
        if (da) {
          da.t += dt;
          if (da.t >= drawT() || riding || tumbling || braceOther || act) drawAnim.current = null;
          else {
            const u = da.t / drawT();
            // drawing: the blade stays in the sheath until the hand reaches the hilt; stowing: it stays in the hand
            // until the hand is back up at the shoulder
            if (da.dir === "draw") blade.current.visible = blade.current.visible && u > 0.42;
            else blade.current.visible = u < 0.55 && !live.getItem && !live.ocarina;
          }
        }
      }
      // Run 503 HERO_GEAR: a held gear weapon replaces the sword model
      const mode = equippedGear(useGame.getState().quests, "melee") ? "gear" : live.blade === "fire" ? "fire" : live.blade === "ice" ? "ice" : live.blade === "knife" ? "knife" : live.blade === "shiny" ? "shiny" : live.blade === "nightfall" ? "nightfall" : "steel";
      for (const child of blade.current.children) if (child.name) child.visible = child.name === mode; // the unnamed BladeGlow runs itself
      // Default grip (blade up and forward from the fist); the spin attack swings it out along the arm.
      // Run 199: relaxed idle carry, tip angled down along the leg; in a fight/charge/lock-on it is the ready grip.
      const ready = live.charging || live.swinging || live.spinning || Boolean(live.lock) || live.shieldUp;
      blade.current.rotation.set(ready ? 1.15 : 0.4, 0.05, ready ? 0.08 : 0.1);
    }
    // Run 98: every held item is stowed while the hands reach into a chest (the sword already was): the axe
    // showed in the fist and got waved about once the item card was dismissed (getItem cleared mid-reach).
    const stow = Boolean(chestPosing() || live.sit || live.lesson || live.climbing || live.bigDaddy || (hero && live.ocarina) || (hero && live.itemsAway && hold !== "pole")); // Run 149 ITEM_STOW; NUM-115 FLUTE_STOW: held tools leave the hands while playing // Run 148 HERO_SIT_STOW, LESSON_STOW
    if (axe.current) axe.current.visible = Boolean(hero) && !riding && !tumbling && !live.getItem && !stow && hold === "axe";
    // Run 357: Payton — the longbow is only visible when it is in the left hand (taken out). It is never
    // worn on the back; putting it away or switching tools hides it completely.
    if (bow.current) bow.current.visible = Boolean(hero) && !riding && !tumbling && !live.getItem && !stow && hold === "bow";
    if (sling.current) sling.current.visible = Boolean(hero) && !riding && !tumbling && !live.getItem && !stow && hold === "sling";
    if (boom.current) boom.current.visible = Boolean(hero) && !riding && !tumbling && !live.getItem && !stow && hold === "boom" && live.booms.length === 0;
    if (bomb.current) bomb.current.visible = Boolean(hero) && !riding && !tumbling && !live.getItem && !stow && (hold === "bomb" || live.bombCarry) && bombBall.phase !== "world";
    if (poleG.current) poleG.current.visible = Boolean(hero) && !riding && !tumbling && !live.getItem && !stow && hold === "pole";
    if (hookG.current) hookG.current.visible = Boolean(hero) && !riding && !tumbling && !live.getItem && !stow && hold === "hook";
    // Run 152 BOTTLE_HAND: the bottle in his fist, showing what's in it; a quick scoop on each swing.
    if (hero) live.bottleLook = Math.max(0, live.bottleLook - dt);
    if (bottleG.current) {
      const on = Boolean(hero) && !riding && !tumbling && !live.getItem && !stow && hold === "bottle";
      bottleG.current.visible = on;
      if (on) {
        const q = useGame.getState().quests ?? {};
        // 0 empty, 1 heart/reviver, 2 fish, 3 drink; water/butterfly/frog reuse empty glass tint
        const c = q.bottleIn === 3 || q.bottleIn === 4 ? 1 : q.bottleIn === 2 ? 2 : (q.tonic ?? 0) >= 2 ? 3 : 0;
        bottleIn.current.forEach((m, i) => {
          if (m) m.visible = i === c;
        });
        live.bottleSwish = Math.max(0, live.bottleSwish - dt);
        const u = live.bottleSwish > 0 ? 1 - live.bottleSwish / 0.55 : 0;
        // Run 176: bigger scoop swipe, then tip the bottle toward his face while he looks in.
        const look = live.bottleLook > 0 ? Math.min(1, live.bottleLook / 0.5) : 0;
        bottleG.current.rotation.set(0.2 + Math.sin(u * Math.PI) * 1.85 - look * 0.85, look * 0.35, 0.1);
      }
    }
    if (sheath.current) {
      // Run 158 SHEATH_ALWAYS (Payton): the sword vanished whenever it wasn't in the fist (empty hands, another
      // item held). It now rides in its back sheath any time he owns it and it isn't drawn.
      sheath.current.visible = Boolean(hero && !tumbling && live.hasSword && !blade.current?.visible);
      if (hero) {
        const restR = !blade.current?.visible && !axe.current?.visible && !bow.current?.visible && !poleG.current?.visible && !hookG.current?.visible && !bottleG.current?.visible && !boom.current?.visible && !bomb.current?.visible && !live.getItem && !riding && !live.pushBrace && !live.pushing && !live.pulling && !live.climbing;
        const restL = !shieldUpG.current?.visible && !bow.current?.visible && !live.getItem && !riding && !live.pushBrace && !live.pushing && !live.pulling && !live.climbing;
        if (rHandIn.current) rHandIn.current.rotation.y = restR ? 1.35 : 0;
        if (lHandIn.current) lHandIn.current.rotation.y = restL ? -1.35 : 0;
      }
      // Riding: worn at the left hip, hilt forward and blade trailing back-down. The over-the-shoulder carry
      // put the hilt right in front of the face once the rider leaned into the reins.
      if (riding) {
        sheath.current.position.set(-0.26, 0.02, -0.04);
        sheath.current.rotation.set(-1.0, 0, 0.12);
      } else {
        // Run 158 SHEATH_SIDE (Payton): z -0.2 was the FRONT of the chest (the pack and back shield sit at +z), so the
        // stowed sword hid inside the tunic. Now on the back, hilt over the right shoulder.
        // Run 159: the bigger plank shield hangs over the scabbard (OoT-style), so it no longer crosses the gold mark.
        const under = live.hasShield && !live.shieldUp;
        sheath.current.position.set(0.16, 0.5, under ? 0.2 : 0.3);
        sheath.current.rotation.set(under ? 0.12 : -0.2, 0, -0.72);
      }
    }
    // Run 158 SHIELD_ARM: also on the forearm (not the back) while the sword is out; armCarry > 0.5 so the swap
    // happens once the arm has come round.
    // Run 378b: while gliding the shield stays on his back (both hands are on the bar), never on the forearm.
    const onArm = Boolean(hero && !swim && !riding && !tumbling && !live.gliding && live.hasShield && !live.shieldUp && armCarry.current > 0.5);
    // NUM-115 FLUTE_STOW: while playing the flute the arm shield goes back on his back, never up by the face / flute.
    if (shieldUpG.current) shieldUpG.current.visible = Boolean(hero && !swim && !riding && !tumbling && live.hasShield && (live.shieldUp || onArm) && !live.ocarina);
    if (hero && shieldUpG.current) {
      // Run 50: block deflect feedback. Each shield clang knocks the raised shield back and up for ~0.2 s, then it settles.
      const n = blockCount();
      if (n !== blockSeen.current) {
        blockSeen.current = n;
        blockKick.current = 1;
      }
      blockKick.current = Math.max(0, blockKick.current - dt * 5);
      const k = Math.sin(blockKick.current * Math.PI * 0.5);
      // Run 92: solved in CharLab so the raised shield's face looks straight ahead (toward -z), tipped back a little and
      // turned slightly out to the left; it used to face down and behind once the arm came forward.
      // Run 158 SHIELD_STRAP: strapped on the forearm, face forward, tipped back a little; a clang knocks it back.
      if (live.shieldUp || !onArm) {
        shieldUpG.current.rotation.set(0.38 - k * 0.25, -0.045, 1.8 + k * 0.1);
        shieldUpG.current.position.set(-0.019, -0.161 + k * 0.02, 0.073 + k * 0.03);
      } else {
        // carried: along the outside of the forearm, face out to his left, top toward the elbow
        shieldUpG.current.rotation.set(0.05, -Math.PI / 2 + 0.25, 0);
        shieldUpG.current.position.set(-0.0, -0.13, 0.0);
      }
    }
    if (shield.current) shield.current.visible = Boolean(hero && !tumbling && live.hasShield && (swim || (!live.shieldUp && !onArm) || riding || live.gliding || (live.ocarina && !riding)));
    // Run 148 SONG_LESSON: the teacher plays while teaching (and when a wrong note makes him play it again).
    const teaching = Boolean(!hero && moodId && live.lesson && live.lesson.teacher === moodId && (live.lesson.phase === "teach" || live.lesson.phase === "wrong"));
    // Run 148 SONG_PROPS: some teachers play an ocarina instead of the flute, and anything they carry is put down.
    const songInst = teaching ? teacherInstrument(moodId) : null;
    const oca = songInst === "ocarina";
    const harp = songInst === "harp";
    const trump = songInst === "trumpet";
    if (flute.current) flute.current.visible = Boolean((hero && live.ocarina) || (teaching && !oca && !harp && !trump));
    if (ocarinaG.current) ocarinaG.current.visible = oca;
    if (harpG.current) harpG.current.visible = harp;
    if (trumpetG.current) trumpetG.current.visible = trump;
    if (npcPropG.current) npcPropG.current.visible = !teaching;

    // Per-surface gait (subtle): wading and snow lift the knees and slow the cadence a touch; stone and boards
    // are crisper with less bob.
    const surf = hero ? sampleHeroSurface(dt) : "grass";
    const surfCad = surf === "water" ? 0.86 : surf === "snow" ? 0.93 : 1;
    const surfKnee = surf === "water" ? 0.36 : surf === "snow" ? 0.2 : 0;
    const surfBob = surf === "stone" || surf === "wood" ? 0.8 : surf === "water" ? 0.7 : 1;
    // Run 148 NPC_CADENCE (Payton: "real movement"): a walking villager's steps follow how fast they actually move
    // over the ground (measured from the root's world position, smoothed), so feet stop sliding at slow or fast paces.
    let npcV = kid ? 3.2 : 2.5;
    if (!hero && root.current) {
      const m = npcMove.current;
      root.current.getWorldPosition(_npcP);
      if (m.ok && dt > 0) {
        const v = Math.min(12, Math.hypot(_npcP.x - m.x, _npcP.z - m.z) / dt);
        m.v += (v - m.v) * (1 - Math.exp(-dt * 6));
      }
      m.x = _npcP.x; m.z = _npcP.z; m.ok = true;
      if (walk && m.v > 0.3) npcV = Math.min(8, m.v);
    }
    const mover = hero ? heroMove() : walk ? npcV : 0;
    // Run 148 NPC_GAIT: per-villager walk (from their idle seed): a quick short-stepper, a slow long-strider,
    // a bouncy one, a stiff-armed one. Cadence and stride trade off so the feet still cover the same ground.
    if (hero) {
      const standing = !walk && !act && !swing && live.grounded && !live.mounted && !live.talking && !live.charging && !live.spinning && Math.abs(live.speed) < 0.1 && !live.swim && !live.climbing && !live.crouch && !live.shieldUp && !live.sit && !live.ocarina && !live.winded;
      stepVary(vary.current, dt, phase.current, walk && mover > 0.4, live.grounded, standing, live.landSquash);
      if (typeof window !== "undefined") (window as unknown as { __heroVary?: unknown }).__heroVary = vary.current; // QA
    }
    const hv = vary.current;
    const gv = hero ? 0.5 : Math.min(1, Math.max(0, (seed.tempo - 0.85) / 0.3));
    const ga = hero ? 0.5 : (seed.phase * 0.37) % 1;
    const gb = hero ? 0.5 : (seed.phase * 1.73) % 1;
    const gCad = hero ? 1 : 0.88 + gv * 0.24;
    const gStride = hero ? hv.stride : 1 / gCad; // Run 294 ALIVE_MOTION: the hero's stride, arm swing and bounce vary step to step
    const gArm = hero ? hv.arm : 0.7 + ga * 0.6;
    const gBob = hero ? hv.bob : 1.3 + gb * 0.9;
    const cadence = riding
      ? 10.8
      : scared
        ? 11.5
        : !walk
          ? 1.45 * seed.tempo
          : viewA === "sprint"
            ? 16
            : viewA === "run"
              ? 13
              : viewA === "walk"
                ? 8.2
                : hero
                  ? // Run 434 RUN_REAL (Payton t1275u): the hero's stride rate follows ground speed, so the planted foot
                    // stays put instead of skating (about 0.62 m of ground per step at a run).
                    Math.max(4.2, 3.0 + mover * 1.45) * surfCad
                  : (7.0 + mover * 0.95) * gCad; // Run 176 OOT_FEEL: a touch snappier stride vs ground speed
    phase.current += dt * cadence * (hero && live.speed < -0.2 && walk ? -1 : 1);
    if (hero) live.footPhase = phase.current;
    const ce = walk ? Math.sin(phase.current) : 0;
    const breath = Math.sin(phase.current) * (walk ? 0.012 : 0.055);
    const hopping = act === "hop" || viewA === "jump";
    const slam = act === "slam" || viewA === "land";
    const hurt = act === "hurt" || Boolean(hero && live.heroFlash > 0.4) || viewA === "hurt";
    hopY.current += ((hopping ? 0.92 : slam ? 0 : hurt ? 0.08 : 0) - hopY.current) * (1 - Math.exp(-dt * (slam ? 22 : 10)));
    // Run 147y: villagers share the skeleton, so their soles sat under the ground too (adult -22.4, kid -18.8 cm local).
    // Standing/walking they are lifted inside the root (scales with body size); seated poses keep their tuned height.
    if (!hero && bodyLift.current) {
      const npcSit = Boolean(sitPose?.current);
      bodyLift.current.position.y = BODY_LIFT - (kid ? KID_DROP : 0) + (npcSit ? 0 : kid ? NPC_KID_LIFT : NPC_LIFT + npcLegRaise);
    }
    if (hero && standLift.current) {
      // Run 147z: on the horse the lift follows the mount pose blend (0 standing beside her .. 1 seated), so the walk
      // to the stirrup and the step down stay on the ground instead of sinking 25 cm the moment the mount starts.
      const riding = live.mounted || live.wildRide >= 0 || live.mountT > 0 || live.dismountT > 0;
      const rideT = live.mounted || live.wildRide >= 0 ? 1 : live.dismountT > 0 ? 1 - Math.min(1, live.dismountT) : live.mountT > 0 ? Math.min(1, live.mountPose) : 0;
      const offFoot = live.zipping || live.swim || live.climbing || live.passedOut || live.reviveT > 0 || live.sit || live.bed || live.bigDaddy || live.dragonRide;
      const want = offFoot ? 0 : HERO_STAND_LIFT * (1 - rideT);
      const sl = standLift.current.position;
      if (riding && !offFoot) sl.y = want;
      else sl.y += (want - sl.y) * (1 - Math.exp(-Math.min(dt, 0.05) * 12));
      live.standLift = sl.y;
    }
    const wantArm = hopping ? -2.35 : slam ? 1.25 : hurt ? 0.4 : ce * 1.05;
    armLerp.current += (wantArm - armLerp.current) * (1 - Math.exp(-dt * 16));

    // Lower-body walk layer for upper-body actions (sword swing, charge): the action owns arms/torso, the legs
    // keep stepping with the ground speed. Before, the swing/charge poses set static legs, so attacking on the
    // move slid the hero along with planted feet.
    // Run 92: shin pitch is NEGATIVE for a bent knee on this rig (the foot swings back, toward +z, behind the knee);
    // every shin pose was written positive, which bent the knees backwards like a bird's. All negated.
    const walkLegs = () => {
      if (!hero || !walk) return;
      const st = Math.cos(phase.current);
      const amp = heroMove() > 5.4 ? 0.62 : 0.5;
      if (lLeg.current) lLeg.current.rotation.set(ce * amp, 0, 0.04);
      if (rLeg.current) rLeg.current.rotation.set(-ce * amp, 0, -0.04);
      if (lShin.current) lShin.current.rotation.x = -(Math.max(0, st) * 0.75 + 0.08);
      if (rShin.current) rShin.current.rotation.x = -(Math.max(0, -st) * 0.75 + 0.08);
    };
    const setArms = (lx: number, ly: number, lz: number, rx: number, ry: number, rz: number) => {
      if (lArm.current) lArm.current.rotation.set(lx, ly, lz);
      if (rArm.current) rArm.current.rotation.set(rx, ry, rz);
    };
    // Run 176 BOTTLE: after a catch he peers into the glass (chin down toward the bottle).
    if (hero && live.bottleLook > 0 && head.current && !live.ocarina) {
      const k = Math.min(1, live.bottleLook / 0.45);
      head.current.rotation.set(-0.55 * k, 0.12 * k, 0);
    }
        // Run 148 SONG_LESSON: the flute hold (hero playing, or a villager teaching a song), shared by both.
    const fluteHold = () => {
      fluteT.current += dt;
      const ft = fluteT.current;
      const sway = Math.sin(ft * 1.7);
      const u = 0.5 + 0.5 * Math.max(-1, Math.min(1, Math.sin(ft * 1.31) * 2.6));
      const L = FLUTE_L, A = FLUTE_R_NEAR, B = FLUTE_R_FAR;
      const r = (i: number) => A[i]! + (B[i]! - A[i]!) * u;
      setArms(L[0]!, L[1]!, L[2]!, r(0), r(1), r(2));
      if (lFore.current) lFore.current.rotation.set(L[3]!, L[4]!, L[5]!);
      if (rFore.current) rFore.current.rotation.set(r(3), r(4), r(5));
      if (lHand.current) lHand.current.rotation.set(L[6]!, L[7]!, L[8]!);
      if (rHand.current) rHand.current.rotation.set(r(6), r(7), r(8));
      if (lArm.current) (lArm.current.position.x = FLUTE_L_SHOULDER[0]), (lArm.current.position.z = FLUTE_L_SHOULDER[1]);
      // Run 148 SONG_LESSON: eyes shut, he leans into the phrase: a slow nod and the head tips with the sway.
      if (head.current) head.current.rotation.set(Math.sin(ft * 1.1) * 0.05, FLUTE_HEAD_YAW, sway * 0.06);
      if (flute.current) flute.current.visible = !(ocarinaG.current?.visible || harpG.current?.visible || trumpetG.current?.visible); // SONG_PROPS
      if (torso.current) {
        torso.current.rotation.z = sway * 0.05;
        torso.current.position.y = 0.58 + Math.sin(ft * 3.4) * 0.004;
      }
      if (lLeg.current) lLeg.current.rotation.z = 0.035 + sway * 0.03;
      if (rLeg.current) rLeg.current.rotation.z = -0.035 + sway * 0.03;
      if (root.current) root.current.rotation.z = sway * 0.07;
    };
    // Run 176 SONG_POSE: Mira cradles harp left, right hand plucks (slides rest↔pluck).
    const harpHold = () => {
      fluteT.current += dt;
      const ft = fluteT.current;
      const sway = Math.sin(ft * 1.4);
      // NUM-116: the pluck follows each demo note (teacher pluck pulse) instead of a free-running sway.
      const u = pluckFlick(pluckAge(harpPluck.teacherAt));
      const L = HARP_L, A = HARP_R_REST, B = HARP_R_PLUCK;
      const r = (i: number) => A[i]! + (B[i]! - A[i]!) * u;
      setArms(L[0]!, L[1]!, L[2]!, r(0), r(1), r(2));
      if (lFore.current) lFore.current.rotation.set(L[3]!, L[4]!, L[5]!);
      if (rFore.current) rFore.current.rotation.set(r(3), r(4), r(5));
      if (lHand.current) lHand.current.rotation.set(L[6]!, L[7]!, L[8]!);
      if (rHand.current) rHand.current.rotation.set(r(6), r(7), r(8));
      if (lArm.current) (lArm.current.position.x = -0.255), (lArm.current.position.z = -0.05);
      if (head.current) head.current.rotation.set(0.08 + Math.sin(ft * 1.05) * 0.04, -0.12, sway * 0.04);
      if (torso.current) {
        torso.current.rotation.z = sway * 0.03;
        torso.current.position.y = 0.58 + Math.sin(ft * 2.8) * 0.003;
      }
      if (root.current) root.current.rotation.z = sway * 0.04;
    };
    // Run 176 SONG_POSE: trumpet at the lips, both hands steady on the tube, gentle blow sway.
    const trumpHold = () => {
      fluteT.current += dt;
      const ft = fluteT.current;
      const sway = Math.sin(ft * 1.55);
      const L = TRUMP_L, R = TRUMP_R;
      setArms(L[0]!, L[1]!, L[2]!, R[0]!, R[1]!, R[2]!);
      if (lFore.current) lFore.current.rotation.set(L[3]!, L[4]!, L[5]!);
      if (rFore.current) rFore.current.rotation.set(R[3]!, R[4]!, R[5]!);
      if (lHand.current) lHand.current.rotation.set(L[6]!, L[7]!, L[8]!);
      if (rHand.current) rHand.current.rotation.set(R[6]!, R[7]!, R[8]!);
      if (lArm.current) (lArm.current.position.x = -0.25), (lArm.current.position.z = -0.06);
      if (rArm.current) (rArm.current.position.x = 0.25), (rArm.current.position.z = -0.05);
      if (head.current) head.current.rotation.set(0.12 + Math.sin(ft * 2.2) * 0.03, 0.08, sway * 0.03);
      if (torso.current) {
        torso.current.rotation.z = sway * 0.025;
        torso.current.position.y = 0.58 + Math.sin(ft * 3.1) * 0.004;
      }
      if (root.current) root.current.rotation.z = sway * 0.035;
    };
    if (!hero && teachWas.current && !teaching) {
      // The teacher lowers the instrument: undo the wrist bend and the shoulder shift (villagers have no per-frame reset).
      if (lHand.current) lHand.current.rotation.set(0, 0, 0);
      if (rHand.current) rHand.current.rotation.set(0, 0, 0);
      if (lArm.current) (lArm.current.position.x = -armX), (lArm.current.position.z = armZ);
      if (rArm.current) (rArm.current.position.x = armX), (rArm.current.position.z = armZ);
      fluteT.current = 0;
    }
    teachWas.current = teaching;
    if (teaching) {
      if (harp) harpHold();
      else if (trump) trumpHold();
      else fluteHold();
      return;
    }

    if (hero) {
      // Neutral baseline every frame: a pose branch that only sets some joints (item, charge, spin)
      // must never inherit a stale limb from whatever the hero was doing before.
      if (lLeg.current) {
        lLeg.current.position.set(-0.15, 0.52, 0);
        lLeg.current.rotation.set(0.06, 0, 0.035);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.15, 0.52, 0);
        rLeg.current.rotation.set(0.05, 0, -0.035);
      }
      if (lShin.current) lShin.current.rotation.x = -0.06;
      if (rShin.current) rShin.current.rotation.x = -0.06;
      if (lFore.current) lFore.current.rotation.set(-0.16, 0.04, 0.05);
      if (rFore.current) rFore.current.rotation.set(-0.16, -0.04, -0.05);
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(0, 0, 0);
      }
      if (head.current) head.current.rotation.set(0, 0, 0);
      // Run 96: the flute hold bends the wrists and brings the left shoulder forward; undo both every frame.
      if (lHand.current) lHand.current.rotation.set(0, 0, 0);
      if (rHand.current) rHand.current.rotation.set(0, 0, 0);
      if (lArm.current) (lArm.current.position.x = -0.285), (lArm.current.position.z = 0.02);
      root.current.rotation.set(0, 0, 0);
      root.current.position.y = hopY.current;
      // Run 106: the pull shifts the body back toward the stone (the controller keeps him a stride off its face).
      pullZ.current += ((live.pulling && live.grounded && !live.mounted ? PULL_REACH : 0) - pullZ.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 10));
      root.current.position.z = pullZ.current;
    }

    if (hero && live.bigDaddy && !act) {
      // Run 309 BIG_DADDY_POSE (Payton): tight criss-cross sit, shins crossed and tucked in, hands palm-up on the
      // knees in the "inner peace" circle (the circle hands are in heroProposal). Solved on the new hero's rig.
      const D = DADDY_POSE;
      const rs = (o: THREE.Object3D | null, e: readonly [number, number, number]) => o?.rotation.set(e[0], e[1], e[2]);
      rs(lArm.current, D.lArm);
      rs(rArm.current, D.rArm);
      rs(lFore.current, D.lFore);
      rs(rFore.current, D.rFore);
      rs(lHand.current, D.lHand);
      rs(rHand.current, D.rHand);
      if (lLeg.current) lLeg.current.position.set(-0.14, 0.52, 0);
      if (rLeg.current) rLeg.current.position.set(0.14, 0.52, 0);
      rs(lLeg.current, D.lLeg);
      rs(rLeg.current, D.rLeg);
      if (lShin.current) lShin.current.rotation.set(D.lShin, 0, 0);
      if (rShin.current) rShin.current.rotation.set(D.rShin, 0, 0);
      rs(lBoot.current, D.lBoot);
      rs(rBoot.current, D.rBoot);
      bootTilt.current = true;
      if (torso.current) {
        torso.current.position.y = D.torsoY;
        rs(torso.current, D.torso);
      }
      rs(head.current, D.head);
      root.current.rotation.set(0, 0, 0);
      root.current.position.y = 0.02;
      return;
    }

    if (hero && (live.mounted || live.mountT > 0 || live.dismountT > 0) && live.rideKind === "bike" && !live.zipping && !act) {
      const t = live.mounted ? 1 : live.dismountT > 0 ? 1 - Math.min(1, live.dismountT) : Math.min(1, live.mountPose);
      const settle = t < 0.55 ? Math.min(1, t / 0.55) : 1;
      const lean = live.mounted ? live.horseLean : 0;
      const buzz = live.mounted ? Math.sin(live.playT * 42) * (0.006 + Math.min(1, Math.abs(live.speed) / 30) * 0.01) : 0;
      // Sport tuck: chest over the tank, hands on the low clip-ons, feet on the rearset pegs.
      // On this rig +x pitch tips the shoulders BACK, so the tuck uses negative torso/root pitch.
      // Arm pitch 1.15 swung the hands up in front of the face; a milder reach plus bent
      // forearms puts the fists down on the gold bars.
      setArms(0.12 + settle * 0.48, -0.06 * settle, 0.08 * settle, 0.12 + settle * 0.48, 0.06 * settle, -0.08 * settle);
      if (lFore.current) lFore.current.rotation.set(0.2 + settle * 0.58, 0.05, 0);
      if (rFore.current) rFore.current.rotation.set(0.2 + settle * 0.58, -0.05, 0);
      if (lHand.current) lHand.current.rotation.set(0.2, 0.1, -0.15);
      if (rHand.current) rHand.current.rotation.set(0.2, -0.1, 0.15);
      if (lLeg.current) {
        lLeg.current.position.set(-0.13, 0.48, 0.02);
        lLeg.current.rotation.set(0.7 + settle * 0.28, 0.08, 0.32);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.13, 0.48, 0.02);
        rLeg.current.rotation.set(0.7 + settle * 0.28, -0.08, -0.32);
      }
      if (lShin.current) lShin.current.rotation.x = -0.55 - settle * 0.95;
      if (rShin.current) rShin.current.rotation.x = -0.55 - settle * 0.95;
      if (lBoot.current) lBoot.current.rotation.set(0.22, 0, 0);
      if (rBoot.current) rBoot.current.rotation.set(0.22, 0, 0);
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(-0.06 - settle * 0.34, 0, lean * 0.35);
      }
      // Chin up a little relative to the tucked chest so he looks down the road, not at the tank.
      if (head.current) head.current.rotation.set(0.18, 0, -lean * 0.4);
      const bp = live.mounted ? live.bikePitch : 0;
      root.current.rotation.set(-0.1 * settle + bp, 0, lean * 0.85);
      // Stand-lift is removed while mounted, and the new hero's hips already sit ~0.9 m above root.
      // The old 0.46 lift left him floating ~0.8 m over the 0.66 m saddle; a negative root Y seats the butt.
      const baseY = -0.11 + buzz;
      const baseZ = 0.16;
      const pivY = BIKE_WHEEL_R.rear;
      const pivZ = BIKE_REAR_Z;
      const c = Math.cos(bp);
      const s = Math.sin(bp);
      // Rigid follow of the saddle: rotate about the same rear axle the bike uses during a wheelie.
      root.current.position.y = pivY + (baseY - pivY) * c - (baseZ - pivZ) * s;
      root.current.position.z = pivZ + (baseY - pivY) * s + (baseZ - pivZ) * c;
      return;
    }

    if (hero && live.dragonRide && !act) {
      // NUM-5: astride Sapphire's neck: thighs out round her shoulders, shins down her sides, both hands forward on
      // her neck ridge, leaning in a little; a slow sway with her wing beats.
      const sway = Math.sin(live.playT * 3.4) * 0.03;
      setArms(0.95, -0.12, 0.18, 0.95, 0.12, -0.18);
      if (lFore.current) lFore.current.rotation.set(0.55, 0, 0.08);
      if (rFore.current) rFore.current.rotation.set(0.55, 0, -0.08);
      if (lLeg.current) {
        lLeg.current.position.set(-0.24, 0.46, 0.02);
        lLeg.current.rotation.set(1.05, 0.1, -0.55);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.24, 0.46, 0.02);
        rLeg.current.rotation.set(1.05, -0.1, 0.55);
      }
      if (lShin.current) lShin.current.rotation.x = -1.25;
      if (rShin.current) rShin.current.rotation.x = -1.25;
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(0.32 + sway, 0, 0);
      }
      if (head.current) head.current.rotation.set(0.3, 0, 0);
      root.current.rotation.set(0.04, 0, 0);
      root.current.position.y = 0.21 + sway;
      root.current.position.z = 0;
      return;
    }

    if (hero && (live.mounted || live.wildRide >= 0 || live.mountT > 0 || live.dismountT > 0) && !live.zipping && !act) {
      const t = live.mounted || live.wildRide >= 0 ? 1 : live.dismountT > 0 ? 1 - Math.min(1, live.dismountT) : Math.min(1, live.mountPose);
      const reach = Math.min(1, t / 0.34);
      const rise = t < 0.34 ? 0 : Math.min(1, (t - 0.34) / 0.36);
      const settle = t < 0.7 ? 0 : (t - 0.7) / 0.3;
      const trot = Math.min(1, Math.max(0, (Math.abs(live.speed) - 0.4) / 2.4));
      // Sit with the saddle: ride the horse's own bob (gallop rise, trot bounce) and absorb a little of it in the knees.
      const bob = live.mounted ? live.horseBob * 0.92 : 0;
      const rideRock = live.mounted ? live.horseRock : 0;
      const rear = live.horseRear;
      const lean = live.mounted ? live.horseLean : 0;
      const settleBack = live.mounted ? live.horseSettle : 0;
      // Run 61: seated rein hands held a little further forward and less tucked in (were z ±0.63 seated, which put
      // the right fist inside the belly and the left in the hip once the torso turns 0.35 to the reins).
      // Run 92: mirrored front-to-back (the rig faces -z, so +pitch is forward): the rein hands were behind the shoulders.
      // Run 158 b30 REIN_HOLD (Payton: hands "up in the air", forearms crossed at the belt): upper arms hang a little
      // forward, elbows by the ribs, forearms reach forward and down so both fists sit side by side, low over the
      // withers just in front of the saddle horn (RIDE_ARM tunes it). No torso twist once seated, so nothing crosses.
      const A = RIDE_ARM;
      // Run 365 RIDE_LEAN: lean farther forward at a gallop/boost, a little at a walk; head stays up, looking ahead.
      const gallop = live.horseGallop ? 1 : Math.min(1, Math.max(0, (Math.abs(live.speed) - 6) / 8));
      const fwd = settle * (0.14 + trot * 0.08 + gallop * 0.2);
      // Crop tap: 0.35 s, peaks mid-swing, then returns to the ready pose. Light tap, no harm.
      if (hero && live.mounted && live.horseWhip > 0) live.horseWhip = Math.max(0, live.horseWhip - dt);
      const u = live.mounted && live.horseWhip > 0 ? 1 - live.horseWhip / RIDE_WHIP : 0;
      const tap = u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0;
      // Left hand stays on the reins; the right is out, slightly forward and down, ready to tap the flank.
      setArms(
        0.15 + reach * (A.pitch - 0.15),
        -A.yaw * settle,
        A.roll,
        0.15 - tap * 0.15,
        0.2 * settle - tap * 0.1,
        1.15 * settle - tap * 0.85,
      );
      if (lFore.current) lFore.current.rotation.set(0.2 + settle * (A.fore - 0.2), 0, 0);
      if (rFore.current) rFore.current.rotation.set(0.45 + tap * 0.75, 0, -0.12);
      if (lLeg.current) {
        // Seated: thighs forward and splayed out around the barrel, shins hanging down the horse's sides.
        lLeg.current.position.set(-0.21 - settle * 0.04, 0.46, 0.02);
        lLeg.current.rotation.set(0.15 + reach * 1.15 - settle * 0.35, 0.08, 0.12 - settle * 0.72);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.21 + settle * 0.04, 0.46, 0.02);
        rLeg.current.rotation.set(0.12 + settle * 0.73, -0.1, -0.12 - rise * 0.7 + settle * 1.42);
      }
      // Negative shin = knee bends so the lower leg hangs down the flank (positive folds it up into a tuck).
      if (lShin.current) lShin.current.rotation.x = 0.25 + reach * 0.95 - settle * 2.1;
      if (rShin.current) rShin.current.rotation.x = 0.15 - settle * 1.25 + rise * 0.2;
      if (torso.current) {
        torso.current.position.y = 0.58 + rise * 0.08;
        torso.current.rotation.set(0.22 - settle * 0.1 - fwd - rear * 0.42 + trot * 0.06 - settleBack * 0.2, reach * 0.35 * (1 - settle), lean * 0.4);
      }
      // Chin up against the tucked chest so he looks down the road, not at the mane.
      if (head.current) head.current.rotation.set(settle * (0.32 + gallop * 0.14) + settleBack * 0.12, 0, -lean * 0.5);
      // Pitch with the horse's back (slopes, gallop rock), the torso counter-leaning half of it to stay balanced.
      root.current.rotation.x = 0.12 * reach - settle * 0.16 - rear * 0.38 - settleBack * 0.06 + rideRock;
      if (torso.current && live.mounted) torso.current.rotation.x += -rideRock * 0.5 - live.horseGallopW * 0.1;
      root.current.rotation.y = 0;
      root.current.rotation.z = lean * 0.7;
      // Seat on the saddle (top ~1.41): low enough that the pelvis meets the leather with no air gap. Hero scale 1.1.
      // Run 365: sit a little toward the cantle so a forward torso lean doesn't leave the pad empty behind him.
      root.current.position.y = rise * 0.54 + settle * 0.21 + bob;
      root.current.position.z = settle * 0.48;
      if (live.mounted) Object.assign(riderSync, { root: root.current, t: riderSync.now, bob, rock: rideRock });
      return;
    }

    if (hero && live.zipping && !act) {
      const p = zipPose(Math.sin(live.playT * 9.4));
      // NUM-168: chest toward travel, hands overhead and slightly in front, legs trailing behind.
      setArms(p.armX, 0, 0.12, p.armX, 0, -0.12);
      if (lFore.current) lFore.current.rotation.set(p.foreX, 0, 0);
      if (rFore.current) rFore.current.rotation.set(p.foreX, 0, 0);
      if (lLeg.current) {
        lLeg.current.position.set(-0.12, 0.5, 0.04);
        lLeg.current.rotation.set(p.lLegX, 0.08, 0.08);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.12, 0.5, 0.04);
        rLeg.current.rotation.set(p.rLegX, -0.08, -0.08);
      }
      if (lShin.current) lShin.current.rotation.x = p.shinX;
      if (rShin.current) rShin.current.rotation.x = p.shinX;
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(p.torsoX, 0, 0);
      }
      root.current.rotation.x = p.rootX;
      root.current.position.y = hopY.current;
      root.current.position.z = p.rootZ;
      return;
    }

    if (hero && live.swim && !act) {
      const u = live.diveU ?? 0;
      let p: SwimPose;
      if (u > 0.5) {
        // Diving: a breaststroke, face down.
        p = divePose(u, phase.current, Math.min(1, Math.abs(live.speed) / 2.6));
      } else {
        // Surface: front crawl blended with treading water by speed. live.swimPhase drives it; a hand enters the
        // water every π (waterFx keys its entry sprays, kicks and bubbles off the same phase).
        const spd = Math.abs(live.speed);
        const m = swimBlend(spd); // 0 tread .. 1 crawl
        live.swimPhase = (live.swimPhase ?? 0) + Math.min(dt, 0.1) * (1.1 + 3.1 * Math.min(1, spd / 6));
        const sw = live.swimPhase;
        // Use this hero's visible size for both the limbs and the root's height relative to the water.
        p = surfaceSwimPose(m, sw, phase.current, readSwimBody(root.current, bodyLift.current));
        live.swimBreath = swimBreath(m, sw);
      }
      setArms(p.lArm[0], p.lArm[1], p.lArm[2], p.rArm[0], p.rArm[1], p.rArm[2]);
      if (lFore.current) lFore.current.rotation.set(...p.lFore);
      if (rFore.current) rFore.current.rotation.set(...p.rFore);
      if (lLeg.current) lLeg.current.rotation.set(...p.lLeg);
      if (rLeg.current) rLeg.current.rotation.set(...p.rLeg);
      if (lShin.current) lShin.current.rotation.x = p.lShin;
      if (rShin.current) rShin.current.rotation.x = p.rShin;
      if (torso.current) {
        torso.current.rotation.set(...p.torso);
        torso.current.position.set(0, 0.58, 0);
      }
      if (head.current) head.current.rotation.set(...p.head);
      // Relax the ankles along the extended legs while swimming horizontally.
      const stretch = u > 0.5 ? u : swimBlend(live.speed);
      if (lBoot.current) lBoot.current.rotation.set(-0.65 * stretch, 0, 0);
      if (rBoot.current) rBoot.current.rotation.set(-0.65 * stretch, 0, 0);
      bootTilt.current = true;
      // The neutral baseline at the start of each hero frame resets root z when he leaves the water.
      root.current.rotation.x = p.rootX;
      root.current.position.y = hopY.current + p.rootY;
      root.current.position.z = p.rootZ;
      return;
    }

    if (hero && live.climbing && !act) {
      const e = Math.sin(live.climbPhase);
      const moving = Math.abs(live.climbV) > 0.12;
      const reach = moving ? e : 0.35;
      // Run 148 CLIMB_REACH: a bigger hand-over-hand: the reaching arm goes higher and straightens, the pulling
      // arm comes down with the elbow folded (was +-0.95 at the shoulder, +-0.35 at the elbow).
      // NUM-168: lean toward the ladder, hands on the rungs in front, knees bent with feet toward it (climbPose.ts).
      const cp = ladderClimbPose(reach, moving, e);
      setArms(cp.lArm, 0.18, 0.28, cp.rArm, -0.18, -0.28);
      if (lFore.current) lFore.current.rotation.set(cp.lFore, 0.08, 0.18);
      if (rFore.current) rFore.current.rotation.set(cp.rFore, -0.08, -0.18);
      if (lLeg.current) {
        lLeg.current.position.set(-0.12, 0.5, 0.08);
        lLeg.current.rotation.set(cp.lLeg, 0.1, 0.1);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.12, 0.5, 0.08);
        rLeg.current.rotation.set(cp.rLeg, -0.1, -0.1);
      }
      if (lShin.current) lShin.current.rotation.x = cp.lShin;
      if (rShin.current) rShin.current.rotation.x = cp.rShin;
      if (torso.current) {
        torso.current.position.y = cp.torsoY;
        torso.current.rotation.set(cp.torsoX, reach * 0.12, 0);
      }
      root.current.rotation.x = cp.rootX;
      root.current.position.y = hopY.current + (moving ? Math.sin(live.climbPhase) * 0.05 : 0);
      if (live.climbing === "cliff") {
        // Run 419 CLIMB_ANYTHING pose: chest INTO the rock. On this rig a NEGATIVE root pitch tips the shoulders
        // FORWARD (toward what he faces: the wall) and positive tips them BACK (Run 177 RUN_LEAN); the Run 419
        // side-view shot showed +0.4 leaning him away from the face with his hands in the air. Pitch forward by
        // about the wall's own tilt, arms up on the holds, thighs forward and shins folded back (shin bend is
        // negative) so the boots press on the face.
        const t = live.playT;
        const shake = Math.sin(t * 27) * 0.5 + Math.sin(t * 41 + 1.3) * 0.5;
        const into = 0.2 + live.cliffLean * 0.7;
        root.current.rotation.x = -into;
        if (torso.current) {
          torso.current.rotation.x = -0.06;
          torso.current.rotation.z = reach * 0.06 + shake * 0.03;
        }
        if (head.current) head.current.rotation.set(0.3 + shake * 0.03, reach * 0.12, 0);
        // Arms up: shoulders swung forward-up, elbows a little bent, hands on the rock.
        setArms(-2.75 + reach * 0.35, 0.1, 0.22, -2.75 - reach * 0.35, -0.1, -0.22);
        if (lFore.current) lFore.current.rotation.set(-0.45 - reach * 0.25, 0.05, 0.12);
        if (rFore.current) rFore.current.rotation.set(-0.45 + reach * 0.25, -0.05, -0.12);
        // Legs: knees bent and out, one foot higher pushing, the other lower.
        if (lLeg.current) {
          lLeg.current.position.set(-0.15, 0.5, 0.02);
          lLeg.current.rotation.set(0.7 + reach * 0.45, 0.05, 0.28);
        }
        if (rLeg.current) {
          rLeg.current.position.set(0.15, 0.5, 0.02);
          rLeg.current.rotation.set(0.7 - reach * 0.45, -0.05, -0.28);
        }
        if (lShin.current) lShin.current.rotation.x = -(1.0 - reach * 0.35);
        if (rShin.current) rShin.current.rotation.x = -(1.0 + reach * 0.35);
        root.current.position.y = hopY.current; // Run 423: no bob: the planted hands and feet must not slide
        if (torso.current) torso.current.position.y = 0.58;
        const lp = live.cliffLeap;
        if (lp > 0 && lp < 1) {
          const k = Math.sin(lp * Math.PI);
          setArms(-3.0, 0.08, 0.16, -3.0, -0.08, -0.16);
          if (lFore.current) lFore.current.rotation.set(-0.1, 0.05, 0.1);
          if (rFore.current) rFore.current.rotation.set(-0.1, -0.05, -0.1);
          if (lLeg.current) lLeg.current.rotation.x = -0.2;
          if (rLeg.current) rLeg.current.rotation.x = -0.9 * k - 0.2;
          if (lShin.current) lShin.current.rotation.x = 0.4;
          if (rShin.current) rShin.current.rotation.x = 1.3 * k;
          root.current.position.y += k * 0.18;
        }
      }
      return;
    }

    // Run 175/176 LEDGE_CLIMB (Payton OoT-feel): readable arms/feet, snappy timing. hop = tucked hop; mantle =
    // hands-on-lip then knee plant; grab = overhead reach, hang, elbow pull, knee over.
    if (hero && live.ledge && !act) {
      const c = live.ledge;
      const u = Math.min(1, c.t / c.dur);
      const sm = (a: number, b: number) => {
        const k = Math.max(0, Math.min(1, (u - a) / (b - a)));
        return k * k * (3 - 2 * k);
      };
      const mix = (a: number, b: number, k: number) => a + (b - a) * k;
      let sh = 0, el = 0, lt = 0, ls = 0, rt = 0, rs = 0, lean = 0, bob = 0;
      if (c.kind === "hop") {
        // crouch → spring → land plant (knees tuck mid-air, arms swing back then settle)
        const spring = Math.sin(Math.PI * Math.min(1, u / 0.82));
        const land = sm(0.72, 1);
        sh = mix(-0.55 * spring, 0.35, land);
        el = mix(-0.85 * spring, -0.25, land);
        lt = mix(1.25 * spring, 0.35 * land, land);
        rt = mix(1.4 * spring, 0.45 * land, land);
        ls = mix(-1.7 * spring, -0.55 * land, land);
        rs = mix(-1.85 * spring, -0.6 * land, land);
        lean = mix(-0.22 * spring, 0.08 * land, land);
        bob = 0.04 * spring - 0.03 * land;
      } else if (c.kind === "mantle") {
        const a = sm(0, 0.22), b = sm(0.22, 0.68), d = sm(0.68, 1);
        // palms plant on the lip, elbows press, right knee comes up onto the edge, then step in
        sh = mix(mix(mix(0, 1.7, a), 0.35, b), 0.05, d);
        el = (-0.35 * a - 1.45 * Math.sin(Math.PI * b)) * (1 - d * 0.85);
        const rk = sm(0.38, 0.66) * (1 - d);
        rt = 0.25 * a * (1 - b) + 1.95 * rk;
        rs = -0.4 * a * (1 - b) - 2.15 * rk;
        lt = 0.45 * b * (1 - d) + 0.55 * d;
        ls = -0.55 * b * (1 - d) - 0.35 * d;
        lean = -0.58 * Math.sin(Math.PI * Math.min(1, u / 0.85)) + 0.12 * d;
        bob = 0.03 * a - 0.02 * d;
      } else {
        const a = sm(0, 0.2), b = sm(0.4, 0.78), d = sm(0.78, 1);
        const hang = u > 0.2 && u < 0.42 ? Math.sin((u - 0.2) * 26) : 0;
        // jump: arms swing up past the shoulders; hang: hold the lip; pull: elbows bend hard; knee over
        sh = mix(mix(mix(0, -3.05, a), 0.35, b), 0.05, d);
        el = (-0.4 * a - 1.95 * Math.sin(Math.PI * b)) * (1 - d * 0.9);
        const rk = sm(0.58, 0.84) * (1 - d);
        lt = 0.15 + hang * 0.1 + 0.45 * b * (1 - d) + 0.4 * d;
        rt = 0.08 - hang * 0.1 + 1.85 * rk;
        ls = -0.3 - 0.55 * b * (1 - d) - 0.35 * d;
        rs = -0.25 - 2.05 * rk;
        lean = -0.52 * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.15) / 0.7))) + 0.08 * hang + 0.1 * d;
        bob = 0.02 * hang - 0.025 * d;
      }
      setArms(sh, 0.12, 0.18 + 0.12 * Math.min(1, Math.abs(sh)), sh, -0.12, -0.18 - 0.12 * Math.min(1, Math.abs(sh))); // + pitch = forward on this rig
      if (lFore.current) lFore.current.rotation.set(el, 0.06, 0.12);
      if (rFore.current) rFore.current.rotation.set(el, -0.06, -0.12);
      if (lLeg.current) {
        lLeg.current.position.set(-0.12, 0.5, 0.08);
        lLeg.current.rotation.set(lt, 0.06, 0.06);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.12, 0.5, 0.08);
        rLeg.current.rotation.set(rt, -0.06, -0.06);
      }
      if (lShin.current) lShin.current.rotation.x = ls;
      if (rShin.current) rShin.current.rotation.x = rs;
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(lean, 0, 0);
      }
      root.current.rotation.x = 0;
      root.current.position.y = hopY.current + bob;
      return;
    }

    // Run 340 DEEP_LAVA (Payton): sinking in deep lava. He struggles (arms flailing, legs kicking, head up), then one
    // hand reaches up last as he goes under. Bloodless: just sinking, a glow and bubbles, then the fade.
    if (hero && live.lavaSink && !act) {
      const t = live.lavaSink.t;
      const last = Math.max(0, Math.min(1, (t - 1.35) / 0.5)); // 0 flailing .. 1 one hand up
      const fl = 1 - last;
      const sw = (f: number, ph = 0) => Math.sin(t * f + ph);
      setArms(2.0 + 0.8 * sw(11) * fl + 0.2 * last, 0.1, 0.55 + 0.45 * sw(8.5, 1) * fl + 0.3 * last, 2.2 + 0.7 * sw(10, 2) * fl + 0.8 * last, -0.1, -0.5 - 0.4 * sw(9, 0.5) * fl - 0.05 * last);
      if (lFore.current) lFore.current.rotation.set(-0.4 * fl - 0.1, 0, 0);
      if (rFore.current) rFore.current.rotation.set(-0.3 * fl, 0, 0);
      if (lLeg.current) {
        lLeg.current.position.set(-0.13, 0.52, 0.04);
        lLeg.current.rotation.set(0.5 * sw(9) * fl, 0, 0.1);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.13, 0.52, 0.04);
        rLeg.current.rotation.set(-0.5 * sw(9) * fl, 0, -0.1);
      }
      if (lShin.current) lShin.current.rotation.x = -0.5 * (0.5 + 0.5 * sw(9, 1)) * fl;
      if (rShin.current) rShin.current.rotation.x = -0.5 * (0.5 + 0.5 * sw(9, 3)) * fl;
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(0.12 + 0.1 * sw(7) * fl, 0, 0.12 * sw(5) * fl);
      }
      if (head.current) head.current.rotation.set(0.35 + 0.15 * sw(6, 2) * fl, 0.2 * sw(4) * fl, 0);
      root.current.rotation.x = 0;
      root.current.position.y = 0;
      return;
    }

    // Faint: knees give, slump forward, arms limp. Holds while passedOut (controls are frozen in WorldCanvas).
    if (hero && (live.passedOut || live.reviveT > 0) && !act) {
      // Run 151 BOTTLE: the revive reuses the faint, then plays it back up as the heart lands.
      const rt = live.reviveT;
      const f = rt > 0 ? (rt < 0.55 ? rt / 0.55 : rt < 2.0 ? 1 : Math.max(0, 1 - (rt - 2.0) / 0.6)) : Math.min(1, live.wakeT / 0.55);
      // Run 103: going down, the toes went up to 19 cm into the ground (the shins folded back with the thighs and
      // tipped the toes down, and the body dropped from the first frame). Now the thighs come forward first (done
      // at f 0.6), the shins fold after (from f 0.3), and the body only drops as far as the folded shins allow
      // (FAINT_SINK, measured lowest leg point per shin fold), so he goes down onto his toes, then his knees.
      // The drop follows the shins as they are shown: eased like the joint slerp (rate 16, dt capped at 0.05).
      const ft = Math.min(1, f / 0.6);
      const fsh = Math.max(0, (f - 0.3) / 0.7);
      faintSink.current += (fsh - faintSink.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 16));
      const p = faintSinkAt(faintSink.current);
      setArms(0.2 * f, 0.1, 0.25 * f, 0.2 * f, -0.1, -0.25 * f);
      if (lFore.current) lFore.current.rotation.set(-0.2, 0, 0);
      if (rFore.current) rFore.current.rotation.set(-0.2, 0, 0);
      if (lLeg.current) {
        lLeg.current.position.set(-0.13, 0.52 - 0.14 * p, 0.04);
        lLeg.current.rotation.set(0.75 * ft, 0.05, 0.06);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.13, 0.52 - 0.14 * p, 0.04);
        rLeg.current.rotation.set(0.72 * ft, -0.05, -0.06);
      }
      // Run 98/101 (audit): the thighs went out flat (1.3) with straight shins and the body dropped 0.32, so both
      // legs sank 9-22 cm into the ground. Now a real kneel: thighs forward 0.75, shins folded back flat on the
      // ground (shin pitch = -(pi/2 + thigh)), and the body drops only until the knees and shins touch the ground
      // (FAINT_DROP, measured in game: lowest leg point within a few mm of the standing sole height).
      if (lShin.current) lShin.current.rotation.x = -2.2 * fsh;
      if (rShin.current) rShin.current.rotation.x = -2.17 * fsh;
      // Run 92: negative pitch tips forward on this rig; the faint used to slump BACKWARD with the face to the sky.
      if (torso.current) {
        torso.current.position.y = 0.58 - 0.18 * p;
        torso.current.rotation.set(-0.5 * f, 0, 0.08 * f);
      }
      if (head.current) head.current.rotation.set(-0.3 * f, 0.15 * f, 0);
      root.current.rotation.x = -0.15 * f;
      root.current.position.y = FAINT_DROP * p;
      return;
    }

    // Hurt flinch: lean back from the hit, arms flung, head snapped back.
    // Own 0.35 s timer (heroFlash > 0.25 lasted ~0.23 s: too quick to read). Full for 0.25 s, then eases out.
    if (hero && live.hurtT > 0 && !live.mounted && !live.swim && !act) {
      const f = Math.min(1, live.hurtT / 0.1);
      setArms(-0.9 * f, 0.2, 0.7 * f, -0.8 * f, -0.2, -0.7 * f);
      // Run 102 (audit): the forearms were bent -0.5, which hyperextends the elbows backwards, and root + torso +
      // head tipped back 0.92 in all, so the head lay almost flat. Now the elbows bend forward and it is a short
      // flinch: the body rocks back a little and the head only a little more.
      if (lFore.current) lFore.current.rotation.set(0.5 * f, 0, 0);
      if (rFore.current) rFore.current.rotation.set(0.5 * f, 0, 0);
      if (torso.current) torso.current.rotation.set(0.18 * f, 0, 0);
      if (head.current) head.current.rotation.set(0.12 * f, 0, 0);
      root.current.rotation.x = 0.1 * f;
      root.current.position.y = 0.02;
      return;
    }

    // Run 57: chest open — bend and reach down to the lid, then lift it with both hands; the hold-it-high
    // pose (getItem, below) takes over once the lid is up.
    if (hero && chestPosing() && !act) {
      // Run 154 OOT_CHESTS: big chest = two-hand heave then a hop with the legs kicked out; small = a kick.
      const co = live.chestOpen!;
      const c = chestPose(chestKindOf(co), co.t);
      setArms(c.arm, 0.06, 0.16, c.arm, -0.06, -0.16);
      if (lFore.current) lFore.current.rotation.set(c.fore, 0, 0);
      if (rFore.current) rFore.current.rotation.set(c.fore, 0, 0);
      if (torso.current) torso.current.rotation.set(c.lean, 0, 0);
      if (head.current) head.current.rotation.set(c.lean * 0.6, 0, 0);
      if (lLeg.current) {
        lLeg.current.position.set(-0.13, 0.5, 0);
        lLeg.current.rotation.set(c.legL, 0, c.splay);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.13, 0.5, 0);
        rLeg.current.rotation.set(c.legR, 0, -c.splay);
      }
      root.current.rotation.x = 0;
      root.current.position.y = 0.02 - c.knee * 0.05 + c.hop;
      return;
    }

    // Run 448 SHOP_DOOR_CINE: outside, his LEFT hand reaches for the knob, grips and pulls the door; inside, after he has turned
    // to the door, his right hand pushes it shut. Between the two he walks normally (falls through).
    if (hero && live.shopDoor && !act) {
      const sd = live.shopDoor;
      const lh = shopLeftHand(sd.c);
      if (lh.reach > 0.001 || lh.pull > 0.001) {
        // Shoulder pitch: forward to the knob (1.3), then drawn back with the elbow bent as the door comes toward him.
        const a = -0.1 + lh.reach * 1.4 - lh.pull * 0.35;
        const f = lh.reach * 0.25 + lh.pull * 0.75;
        setArms(a, 0.1 * lh.reach, 0.04, -0.1 * lh.reach, -0.05, -0.1);
        if (lFore.current) lFore.current.rotation.set(f, 0, 0);
        if (rFore.current) rFore.current.rotation.set(0.15, 0, 0);
        if (torso.current) torso.current.rotation.set(-0.1 * lh.reach, -0.12 * lh.reach, 0);
        root.current.rotation.x = -0.05 * lh.reach;
        root.current.position.y = 0.02;
        return;
      }
      const pu = shopPush(sd.c);
      if (pu > 0.001) {
        setArms(0.05, 0, 0.1, -0.1 + pu * 1.4, 0, -0.1);
        if (rFore.current) rFore.current.rotation.set(0.2 * pu, 0, 0);
        if (torso.current) torso.current.rotation.set(-0.08 * pu, 0.1 * pu, 0);
        root.current.position.y = 0.02;
        return;
      }
    }

    // Door push: both palms forward on the door as it swings (doorUse, walking in). Run 57: they rise to it
    // over the first 0.25 s (doorReach) instead of snapping there.
    if (hero && live.doorUse && live.doorUse.dir === "in" && live.doorUse.t < 0.9 && !act && !live.shopDoor) {
      const d = doorReach(live.doorUse.t);
      setArms(d.arm, 0.05, 0.12, d.arm, -0.05, -0.12);
      if (lFore.current) lFore.current.rotation.set(d.fore, 0, 0);
      if (rFore.current) rFore.current.rotation.set(d.fore, 0, 0);
      if (torso.current) torso.current.rotation.set(d.lean, 0, 0);
      root.current.rotation.x = d.lean * 0.62;
      root.current.position.y = 0.02;
      return;
    }

    // Run 32 Zelda block push: braced lean, both palms flat on the stone, one leg planted back. Each 0.5 m step
    // surges forward a touch; the pause between steps settles back into the brace.
    if (hero && (live.pushBrace || (live.pushing && !live.pulling)) && !live.mounted && !act) {
      const u = live.pushU;
      const surge = Math.sin(Math.min(1, u) * Math.PI);
      setArms(1.38, 0.08, 0.16, 1.42, -0.08, -0.16);
      if (lFore.current) lFore.current.rotation.set(0.42 - surge * 0.1, 0, 0);
      if (rFore.current) rFore.current.rotation.set(0.42 - surge * 0.1, 0, 0);
      if (torso.current) {
        torso.current.position.y = 0.56;
        torso.current.rotation.set(-0.34 - surge * 0.06, 0, 0);
      }
      // Run 148 PUSH_STEP (OoT block push): the legs stood in one fixed stagger for the whole shove. Now each push
      // stroke trades the feet (the back foot comes through as the block slides), knee lifted mid-step.
      const ps = pushStep.current;
      if (u < ps.u - 0.3) ps.par = 1 - ps.par; // stroke ended (pushU resets between strokes, while pushing is off)
      ps.u = u;
      const k = live.pushing ? Math.min(1, Math.max(0, u)) : 0;
      const sm = k * k * (3 - 2 * k);
      const w = ps.par ? 1 - sm : sm;
      const lift = live.pushing ? Math.sin(k * Math.PI) * 0.35 : 0;
      const legA = -0.32 + surge * 0.2, legB = 0.62 - surge * 0.22, shA = -0.42 - surge * 0.25, shB = -0.12;
      if (lLeg.current) {
        lLeg.current.position.set(-0.13, 0.5, 0.04);
        lLeg.current.rotation.set(legA * (1 - w) + legB * w, 0, 0.03);
      }
      // Run 101: the back knee folds a little more on each surge, so that toe stays on the ground too.
      if (lShin.current) lShin.current.rotation.set(shA * (1 - w) + shB * w - (w > 0.1 && w < 0.9 ? lift : 0), 0, 0);
      if (rLeg.current) {
        rLeg.current.position.set(0.13, 0.5, 0.04);
        rLeg.current.rotation.set(legB * (1 - w) + legA * w, 0, -0.04);
      }
      if (rShin.current) rShin.current.rotation.set(shB * (1 - w) + shA * w - (w > 0.1 && w < 0.9 ? lift : 0), 0, 0);
      if (head.current) head.current.rotation.set(0.18, 0, 0);
      root.current.rotation.x = -0.26;
      root.current.position.y = -0.03 + PUSH_LIFT;
      return;
    }

    // Run 106: grab-pull. The controller turns the hero to face where he walks, so pulling had him walk away from
    // the stone with swinging arms, nothing in his hands. The body now turns back to face the stone (root yaw pi,
    // eased), leans back against it, both hands forward on its top edge, and takes short steps backwards.
    if (hero && live.pulling && live.grounded && !live.mounted && !act) {
      const st = Math.sin(phase.current);
      const lift = Math.cos(phase.current);
      setArms(1.05, 0.06, 0.12, 1.05, -0.06, -0.12);
      if (lFore.current) lFore.current.rotation.set(0.06 - st * 0.04, 0, 0);
      if (rFore.current) rFore.current.rotation.set(0.06 + st * 0.04, 0, 0);
      if (torso.current) {
        torso.current.position.y = 0.56;
        torso.current.rotation.set(0.1, 0, 0);
      }
      if (head.current) head.current.rotation.set(-0.12, 0, 0);
      if (lLeg.current) {
        lLeg.current.position.set(-0.14, 0.5, 0.02);
        lLeg.current.rotation.set(0.28 + st * 0.22, 0, 0.04);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.14, 0.5, 0.02);
        rLeg.current.rotation.set(0.28 - st * 0.22, 0, -0.04);
      }
      if (lShin.current) lShin.current.rotation.x = -(0.22 + Math.max(0, lift) * 0.45);
      if (rShin.current) rShin.current.rotation.x = -(0.22 + Math.max(0, -lift) * 0.45);
      root.current.rotation.y = Math.PI;
      // Euler XYZ: x tips in the controller's frame, which faces away from the stone here, so -x leans back.
      root.current.rotation.x = -0.2;
      root.current.position.y = 0.035;
      return;
    }

    // Run 393 SPARK: a high leap, arms reaching up and forward, in the air. Same -z facing rule:
    // NEGATIVE torso/root pitch leans him FORWARD; POSITIVE arm pitch reaches in front and up.
    if (hero && live.sparkCast && !live.mounted && !act) {
      const f = sparkCastPose(live.sparkCast.t);
      if (f > 0) {
        setArms(SPARK_POSE.arm * f, 0.1 * f, 0.22 * f, SPARK_POSE.arm * f, -0.1 * f, -0.22 * f);
        if (lFore.current) lFore.current.rotation.set(SPARK_POSE.fore * f, 0, 0.08 * f);
        if (rFore.current) rFore.current.rotation.set(SPARK_POSE.fore * f, 0, -0.08 * f);
        if (torso.current) torso.current.rotation.set(SPARK_POSE.torso * f, 0, 0);
        if (head.current) head.current.rotation.set(SPARK_POSE.head * f, 0, 0);
        root.current.rotation.x = SPARK_POSE.root * f;
        return;
      }
    }

    // Run 391 DASH: a forward lean with trailing arms, in the air or on the pads. Same -z facing rule as Grow/Light:
    // NEGATIVE torso/root pitch leans him FORWARD; NEGATIVE arm pitch trails the hands behind.
    if (hero && live.dashCast && !live.mounted && !act) {
      const f = dashCastPose(live.dashCast.t);
      if (f > 0) {
        setArms(DASH_POSE.arm * f, 0.12 * f, 0.2 * f, DASH_POSE.arm * f, -0.12 * f, -0.2 * f);
        if (lFore.current) lFore.current.rotation.set(DASH_POSE.fore * f, 0, 0.08 * f);
        if (rFore.current) rFore.current.rotation.set(DASH_POSE.fore * f, 0, -0.08 * f);
        if (torso.current) torso.current.rotation.set(DASH_POSE.torso * f, 0, 0);
        if (head.current) head.current.rotation.set(DASH_POSE.head * f, 0, 0);
        root.current.rotation.x = DASH_POSE.root * f;
        return;
      }
    }

    // Run 390 LIGHT: a short forward reach, hands lifted toward the dark mouth. Same -z facing rule as Grow.
    if (hero && live.lightCast && live.grounded && !live.mounted && !act) {
      const f = lightCastPose(live.lightCast.t);
      if (f > 0) {
        setArms(LIGHT_POSE.arm * f, 0.08 * f, 0.18 * f, LIGHT_POSE.arm * f, -0.08 * f, -0.18 * f);
        if (lFore.current) lFore.current.rotation.set(LIGHT_POSE.fore * f, 0, 0.06 * f);
        if (rFore.current) rFore.current.rotation.set(LIGHT_POSE.fore * f, 0, -0.06 * f);
        if (torso.current) torso.current.rotation.set(LIGHT_POSE.torso * f, 0, 0);
        if (head.current) head.current.rotation.set(LIGHT_POSE.head * f, 0, 0);
        root.current.rotation.x = LIGHT_POSE.root * f;
        return;
      }
    }

    // Run 389 GROW: a short forward reach toward the sleeping plant. Hero faces -z, so negative torso/root
    // pitch bows him FORWARD; positive arm pitch reaches out in front (same sign rule as the 388 flower stoop).
    if (hero && live.growCast && live.grounded && !live.mounted && !act) {
      const f = growCastPose(live.growCast.t);
      if (f > 0) {
        setArms(GROW_POSE.arm * f, 0.1 * f, 0.22 * f, GROW_POSE.arm * f, -0.1 * f, -0.22 * f);
        if (lFore.current) lFore.current.rotation.set(GROW_POSE.fore * f, 0, 0.08 * f);
        if (rFore.current) rFore.current.rotation.set(GROW_POSE.fore * f, 0, -0.08 * f);
        if (torso.current) torso.current.rotation.set(GROW_POSE.torso * f, 0, 0);
        if (head.current) head.current.rotation.set(GROW_POSE.head * f, 0, 0);
        root.current.rotation.x = GROW_POSE.root * f;
        return;
      }
    }

    // Crouch-grab for deliberate pickups (sweet flowers, fruit, fallen apples, the tally board). Never locks input.
    // Run 387: slower, eased in/out with a short hold in the stoop (see grabPose.ts).
    if (hero && live.grabT > 0 && live.grounded && !live.mounted && Math.abs(live.speed) < 3 && !act) {
      // Run 388 FLOWER_POSE fix: the hero faces -z, so a NEGATIVE x pitch tips the torso/root FORWARD (the 387 values
      // were positive and he leaned back). Arms hang from the torso, so they pitch POSITIVE (forward) to reach down in
      // front of his toes; thighs come forward and shins fold back so he stoops instead of sitting back.
      const f = grabBend(live.grabT);
      setArms(GRAB_POSE.lArm * f, 0.05, 0.15, GRAB_POSE.rArm * f, -0.05, -0.12);
      if (rFore.current) rFore.current.rotation.set(0.3 * f, 0, 0);
      if (lLeg.current) {
        lLeg.current.position.set(-0.14, 0.52 - 0.06 * f, 0.02);
        lLeg.current.rotation.set(GRAB_POSE.lThigh * f, 0, 0.05);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.14, 0.52 - 0.06 * f, -0.04);
        rLeg.current.rotation.set(GRAB_POSE.rThigh * f, 0, -0.05);
      }
      if (lShin.current) lShin.current.rotation.x = GRAB_POSE.lShin * f;
      if (rShin.current) rShin.current.rotation.x = GRAB_POSE.rShin * f;
      if (torso.current) torso.current.rotation.set(GRAB_POSE.torso * f, 0, 0);
      root.current.rotation.x = GRAB_POSE.root * f;
      root.current.position.y = -GRAB_DROP * f;
      return;
    }

    // Run 416 ALIVE_FOLK (Payton): villagers sit on the ground, squat, dig, sweep, tend crops, cower and get knocked
    // down. Every joint is set here (front is -z: + pitch swings a limb forward, - shin bends the knee).
    const folkAct = !hero && activity?.current && activity.current !== "idle" && !act && !(live.talking && live.talkNpc === moodId) ? activity.current : null;
    if (!folkAct && folkWas.current) {
      // Leaving a chore pose: put every joint the pose wrote back to standing, so no sit/lean is left behind.
      folkWas.current = false;
      for (const [g, x] of [[lLeg, -0.15], [rLeg, 0.15]] as const) if (g.current) { g.current.position.set(x, 0.52, 0); g.current.rotation.set(0, 0, 0); }
      for (const g of [lShin, rShin, lFore, rFore, lHand, rHand, head]) g.current?.rotation.set(0, 0, 0);
      if (torso.current) { torso.current.position.y = 0.58; torso.current.rotation.set(0, 0, 0); }
      root.current.position.y = 0;
      root.current.rotation.set(look.stoop ?? 0, 0, 0);
    }
    if (folkAct) {
      folkWas.current = true;
      const ft = performance.now() / 1000 + seed.phase * 3.1;
      const legs = (lx: number, rx: number, ls: number, rs: number, y: number, spread: number, z = 0) => {
        if (lLeg.current) { lLeg.current.position.set(-0.14, y, z); lLeg.current.rotation.set(lx, 0.06, spread); }
        if (rLeg.current) { rLeg.current.position.set(0.14, y, z); rLeg.current.rotation.set(rx, -0.06, -spread); }
        if (lShin.current) lShin.current.rotation.x = ls;
        if (rShin.current) rShin.current.rotation.x = rs;
      };
      const fores = (l: number, r: number) => {
        if (lFore.current) lFore.current.rotation.set(l, 0, 0.04);
        if (rFore.current) rFore.current.rotation.set(r, 0, -0.04);
      };
      const torsoAt = (y: number, x: number, ty = 0, tz = 0) => {
        if (torso.current) { torso.current.position.y = y; torso.current.rotation.set(x, ty, tz); }
      };
      if (lHand.current) lHand.current.rotation.set(0, 0, 0);
      if (rHand.current) rHand.current.rotation.set(0, 0, 0);
      if (head.current) head.current.rotation.set(0, 0, 0);
      root.current.rotation.set(look.stoop ?? 0, 0, 0);
      if (folkAct === "sitGround" || folkAct === "down") {
        const down = folkAct === "down";
        const b = Math.sin(ft * 1.3) * 0.03;
        legs(1.5, 1.42, -0.12, -0.32, 0.42, 0.12, 0.04);
        torsoAt(0.36, down ? 0.36 : 0.1 + b);
        setArms(-0.55, 0.0, 0.32, -0.55, 0.0, -0.32);
        fores(0.25, 0.25);
        if (head.current) head.current.rotation.set(down ? -0.25 : -0.06, down ? Math.sin(ft * 9) * 0.12 : Math.sin(ft * 0.4) * 0.25, 0);
        root.current.rotation.x = down ? 0.3 : 0;
        root.current.position.y = -0.5;
        return;
      }
      if (folkAct === "squat" || folkAct === "tend" || folkAct === "cower") {
        const cower = folkAct === "cower";
        const tr = cower ? Math.sin(ft * 31) * 0.035 : 0;
        legs(1.95, 1.9, -2.25, -2.2, 0.48, 0.26, 0.02);
        torsoAt(0.5, cower ? -0.6 : -0.45, 0, tr);
        if (cower) {
          setArms(-2.35, 0.1, 0.42, -2.35, -0.1, -0.42);
          fores(-1.5, -1.5);
          if (head.current) head.current.rotation.set(-0.45, 0, 0);
        } else {
          const pat = folkAct === "tend" ? Math.max(0, Math.sin(ft * 3.4)) * 0.35 : Math.sin(ft * 1.1) * 0.08;
          setArms(0.95, 0.05, 0.12, 1.05 + pat, -0.05, -0.12);
          fores(0.55, 0.45 - pat * 0.5);
          if (head.current) head.current.rotation.set(-0.3, 0, 0);
        }
        root.current.position.y = -0.64;
        return;
      }
      if (folkAct === "dig") {
        // A chop with the hoe every ~1.4 s: lift over the shoulder, strike down, a small tug back.
        const p = (ft / 1.4) % 1;
        const up = p < 0.55 ? p / 0.55 : p < 0.7 ? 1 - (p - 0.55) / 0.15 : 0;
        const e = up * up * (3 - 2 * up);
        legs(0.32, -0.22, -0.42, -0.12, 0.52, 0.1);
        torsoAt(0.56, -0.38 + e * 0.3);
        setArms(0.55 + e * 1.35, 0.25, 0.1, 0.65 + e * 1.35, -0.3, -0.05);
        fores(0.7 - e * 0.3, 0.6 - e * 0.3);
        if (head.current) head.current.rotation.set(-0.3 + e * 0.2, 0, 0);
        root.current.position.y = -0.04;
        return;
      }
      if (folkAct === "sweep") {
        const sw = Math.sin(ft * 2.6);
        legs(0.18, -0.12, -0.25, -0.1, 0.52, 0.08);
        torsoAt(0.57, -0.24, sw * 0.28, 0);
        setArms(0.55, 0.3, 0.12 + sw * 0.1, 0.85, -0.25, -0.05 + sw * 0.1);
        fores(0.6, 0.35);
        if (head.current) head.current.rotation.set(-0.3, -sw * 0.15, 0);
        root.current.position.y = -0.02;
        return;
      }
      if (folkAct === "carry") {
        legs(0.04, 0.02, -0.06, -0.08, 0.52, 0.05);
        torsoAt(0.58, 0.06 + Math.sin(ft * 1.5) * 0.02);
        setArms(0.95, 0.35, 0.22, 0.95, -0.35, -0.22);
        fores(0.95, 0.95);
        root.current.position.y = 0;
        return;
      }
    }

    // Run 87: sit is read live each frame. It was read at render, so the hero who sat down on a seat kept standing
    // (in the seat) until something else re-rendered him. The arms were also mirrored: the hero faces -z, so a
    // negative shoulder pitch put the hands behind him, through the chair back. Hands now rest on the lap (or reach
    // to the fire when it is warm), and the shins hang down from the knees instead of sticking out straight.
    const sit = (hero && live.sit) || Boolean(sitPose?.current);
    // Run 148 HERO_SIT_KNEE: the kneecaps hide while seated (they poked up through the skirt); toggled on change only.
    if (hero && lShin.current && lShin.current.userData.kneeHid !== (sit && !act)) {
      const hid = sit && !act;
      for (const lg of [lShin.current, rShin.current]) { if (!lg) continue; lg.userData.kneeHid = hid; const k = lg.getObjectByName("heroKnee"); if (k) k.visible = !hid; }
      for (const lg of [lLeg.current, rLeg.current]) { const k = lg?.getObjectByName("heroShorts"); if (k) k.visible = !hid; }
    }
    const warming = sit && ((hero && Boolean(live.sitAt?.warm)) || Boolean(warm?.current));
    if (sit && !act) {
      if (warming) setArms(1.05, -0.08, 0.22, 1.02, 0.08, -0.22);
      // Run 148 HERO_SIT_POSE (Payton): thighs level and forward, shins straight down, feet a little apart; the
      // hands rest on the thighs near the knees instead of hanging as fists in the lap.
      else setArms(0.3, -0.08, 0.2, 0.28, 0.08, -0.2);
      if (lFore.current) lFore.current.rotation.set(warming ? 0.3 : 1.05, 0, 0.05);
      if (rFore.current) rFore.current.rotation.set(warming ? 0.28 : 1.02, 0, -0.05);
      // HERO_SIT_POSE: wrists bend so the hands lie flat on the thighs, fingers toward the knees (not fists end-on).
      if (!warming && lHand.current) lHand.current.rotation.set(0.55, 0, 0);
      if (!warming && rHand.current) rHand.current.rotation.set(0.55, 0, 0);
      if (lShin.current) lShin.current.rotation.x = -1.42;
      if (rShin.current) rShin.current.rotation.x = -1.38;
      if (lLeg.current) {
        lLeg.current.position.set(-0.13, 0.42, 0.06);
        lLeg.current.rotation.set(1.42, 0.1, 0.06);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.13, 0.42, 0.06);
        rLeg.current.rotation.set(1.38, -0.1, -0.06);
      }
      if (torso.current) torso.current.position.y = 0.36;
      root.current.rotation.x = 0.12;
      // Run 419 GROUND_SIT: sitting on open ground (not a chair/bench, which set their own height) drops the whole
      // body so the seat and boots rest ON the terrain; before, he hovered ~0.4 m up with his shadow below him.
      root.current.position.y = hero && live.groundSit ? 0.02 - GROUND_SIT_DROP : 0.02;
      // Run 148 SIT_HUG (Payton: natural sitting, knees up / hugging knees): sat still a few seconds (not warming
      // at the fire), the hero draws his knees up to his chest and wraps his arms round his shins, chin down, the
      // way a kid sits on a low stump. Eased in over ~0.8 s; standing up drops it.
      if (hero && !warming) {
        heroSitT += Math.min(dt, 0.05);
        const u = Math.max(0, Math.min(1, (heroSitT - 4) / 0.8));
        const e = u * u * (3 - 2 * u);
        if (e > 0) {
          const mix = (a0: number, a1: number) => a0 + (a1 - a0) * e;
          if (lLeg.current) lLeg.current.rotation.set(mix(1.42, 2.0), 0.1, mix(0.06, 0.1));
          if (rLeg.current) rLeg.current.rotation.set(mix(1.38, 1.98), -0.1, mix(-0.06, -0.1));
          if (lShin.current) lShin.current.rotation.x = mix(-1.42, -2.02);
          if (rShin.current) rShin.current.rotation.x = mix(-1.38, -2.0);
          setArms(mix(0.3, 1.25), mix(-0.08, -0.3), mix(0.2, 0.1), mix(0.28, 1.25), mix(0.08, 0.3), mix(-0.2, -0.1));
          if (lFore.current) lFore.current.rotation.set(mix(1.05, 0.55), mix(0, 0.6), 0.05);
          if (rFore.current) rFore.current.rotation.set(mix(1.02, 0.55), mix(0, -0.6), -0.05);
          if (lHand.current) lHand.current.rotation.set(mix(0.55, 0.2), 0, 0);
          if (rHand.current) rHand.current.rotation.set(mix(0.55, 0.2), 0, 0);
          if (head.current) head.current.rotation.x += -0.18 * e;
          root.current.rotation.x = mix(0.12, 0.3);
        }
      }
      return;
    }
    if (hero) heroSitT = 0;

    if (
      hero &&
      live.getItem &&
      !act &&
      live.chestOpen &&
      chestKindOf(live.chestOpen) === "big" &&
      !live.ceremony
    ) {
      // NUM-124 POCKET (Payton): big chest find - he holds it up in front of him, brings his right hand down to the
      // front of his right hip, tucks it into his pocket and pulls the empty hand back out.
      const pk = pocketPose(Math.max(0, live.chestOpen.t - CHEST_TIMES.big.reveal));
      setArms(...pk.lArm, ...pk.rArm);
      if (lFore.current) lFore.current.rotation.set(pk.lFore, 0.05, 0.04);
      if (rFore.current) rFore.current.rotation.set(pk.rFore, -0.05, -0.04);
      if (lLeg.current) {
        lLeg.current.position.set(-0.15, 0.52, 0);
        lLeg.current.rotation.set(0.02, 0, 0.08);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.15, 0.52, 0);
        rLeg.current.rotation.set(0.02, 0, -0.08);
      }
      if (torso.current) {
        torso.current.position.y = 0.6;
        torso.current.rotation.set(pk.lean, 0.12 * Math.max(0, Math.min(1, pk.tucked)), 0);
      }
      if (head.current) head.current.rotation.set(pk.head, 0.18 * pk.tucked, 0);
      root.current.rotation.x = 0;
      root.current.position.y = 0.02;
      return;
    }

    if ((hero && live.getItem && !act) || viewA === "item") {
      // Hold it high: feet planted apart, chest lifted, a small arch instead of tipping over backwards.
      setArms(-2.88, -0.12, -0.2, -2.92, 0.12, 0.2);
      if (lFore.current) lFore.current.rotation.set(-0.12, 0.05, 0.04);
      if (rFore.current) rFore.current.rotation.set(-0.12, -0.05, -0.04);
      if (lLeg.current) {
        lLeg.current.position.set(-0.17, 0.52, 0);
        lLeg.current.rotation.set(0.04, 0, 0.13);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.17, 0.52, 0);
        rLeg.current.rotation.set(0.04, 0, -0.13);
      }
      if (torso.current) {
        torso.current.position.y = 0.61;
        torso.current.rotation.set(-0.14, 0, 0);
      }
      if (head.current) head.current.rotation.set(0.3, 0, 0); // Run 148 GET_LOOKUP: chin up at the held item (-0.32 bowed it to the ground)
      root.current.rotation.x = -0.1;
      root.current.position.y = 0.02;
      return;
    }

    // Run 34: a carried pot uses the same two-hands-overhead pose as a held bomb.
    if (hero && (hold === "bomb" || live.bombCarry || live.potHeld) && !act && !swing) {
      // bombWind runs 0..0.34 s; normalise so the wind-up reaches its full arc, then follow through.
      // Run 34b: a carried pot ignores the bomb's wind/follow timers (a stale follow-through left the arms low)
      // and lifts both hands a little higher, straight up under the pot.
      const pot = Boolean(live.potHeld);
      const w0 = pot ? 0 : Math.min(1, Math.max(0, live.bombWind / 0.34));
      const wind = w0 * w0 * (3 - 2 * w0);
      const f = pot ? 0 : live.bombFollow;
      const ff = f * f * (3 - 2 * f);
      const mix = (a: number, b: number) => a + (b - a) * ff;
      if (lLeg.current) {
        lLeg.current.position.set(-0.14, 0.52, 0);
        lLeg.current.rotation.set(walk ? Math.sin(phase.current) * 0.7 : mix(0.1 - wind * 0.18, -0.32), 0, 0.04);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.14, 0.52, 0);
        rLeg.current.rotation.set(walk ? -Math.sin(phase.current) * 0.7 : mix(0.08 + wind * 0.22, 0.3), 0, -0.04);
      }
      if (lShin.current) lShin.current.rotation.x = -(walk ? 0.2 : mix(0.06 + wind * 0.12, 0.08));
      if (rShin.current) rShin.current.rotation.x = -(walk ? 0.2 : mix(0.06 + wind * 0.2, 0.32));
      // Run 34c: z must open OUTWARD (left -, right +); the old +z on the left folded both hands into the head.
      if (pot) setArms(-3.12, 0.1, -0.16, -3.12, -0.1, 0.16);
      else setArms(
        mix(-2.72 - wind * 0.28, -5.9),
        mix(0.12 + wind * 0.2, 0.2),
        mix(0.35 + wind * 0.45, 0.3),
        mix(-2.72 - wind * 0.95, -5.4),
        mix(-0.18, -0.12),
        mix(-0.35 - wind * 0.85, -0.2),
      );
      if (lFore.current) lFore.current.rotation.set(mix(-0.35 - wind * 0.15, -0.3), 0.15, 0.2);
      if (rFore.current) rFore.current.rotation.set(mix(-0.35 - wind * 0.55, -0.12), -0.15, mix(-0.2 - wind * 0.35, -0.06));
      if (pot) {
        // Elbows nearly straight so both hands visibly reach up to the pot.
        if (lFore.current) lFore.current.rotation.set(-0.12, 0, 0.1);
        if (rFore.current) rFore.current.rotation.set(-0.12, 0, -0.1);
      }
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(mix(-0.08 - wind * 0.22, 0.22), mix(0, 0.12), mix(wind * 0.18, -0.06));
      }
      root.current.rotation.x = mix(-0.06 - wind * 0.12, 0.08);
      root.current.position.y = 0;
      return;
    }

    // NUM-233: charged spear pose and the hands-on-knees recovery. Each co-op player has a separate state.
    const myFlurry = kneeCtx?.playerId === "p2" ? spearFlurryP2 : spearFlurry;
    if (
      hero && !act && myFlurry.phase !== "idle" && myFlurry.phase !== "flurry" && !live.swinging &&
      !live.mounted && !live.rolling && !live.swim && !live.climbing && !live.passedOut && !live.knock
    ) {
      if (myFlurry.phase === "breath") {
        const t = myFlurry.t;
        const env = Math.max(0, Math.min(1, t / 0.18, (BREATH_S - t) / 0.22));
        const breath = Math.sin((t / BREATH_S) * Math.PI * 4);
        if (torso.current) {
          torso.current.position.y = 0.58;
          torso.current.rotation.set(-(1.3 + 0.05 * breath) * env, 0, 0);
        }
        if (head.current) head.current.rotation.set(0.55 * env, 0, 0);
        root.current.rotation.set(0, 0, 0);
        root.current.position.y = hopY.current - 0.12 * env;
        for (const [leg, shin, side] of [[lLeg.current, lShin.current, -1], [rLeg.current, rShin.current, 1]] as const) {
          if (leg) {
            leg.position.set(side * 0.16, 0.52, 0);
            leg.rotation.set(0.75 * env, 0, -side * 0.07);
          }
          if (shin) shin.rotation.x = -1.05 * env;
        }
        return;
      }
      if (hold === "sword" && isHeldSpear(blade.current)) {
        if (torso.current) {
          torso.current.position.y = 0.57;
          torso.current.rotation.set(0.06, -0.28, 0);
        }
        if (head.current) head.current.rotation.set(0, 0.2, 0);
        root.current.rotation.set(0, 0, 0);
        root.current.position.y = hopY.current;
        if (walk) walkLegs();
        else {
          if (lLeg.current) {
            lLeg.current.position.set(-0.16, 0.52, 0);
            lLeg.current.rotation.set(0.25, 0, 0.06);
          }
          if (rLeg.current) {
            rLeg.current.position.set(0.16, 0.52, 0);
            rLeg.current.rotation.set(-0.18, 0, -0.06);
          }
          if (lShin.current) lShin.current.rotation.x = -0.25;
          if (rShin.current) rShin.current.rotation.x = -0.2;
        }
        return;
      }
    }
    // NUM-233: spear attacks are straight forward jabs. The arms are solved later, after easing.
    if (hero && hold === "sword" && isHeldSpear(blade.current) && swing && live.swinging && !live.spinning) {
      const c = stabCurve(live.swingU);
      const push = Math.max(0, c.thrust);
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(-0.04 - 0.16 * push, -0.08 + 0.12 * push, 0);
      }
      if (head.current) head.current.rotation.set(0, 0, 0);
      root.current.rotation.set(0, 0, 0);
      root.current.position.y = hopY.current - 0.025 * push;
      if (walk) walkLegs();
      else {
        if (lLeg.current) {
          lLeg.current.position.set(-0.16, 0.52, 0);
          lLeg.current.rotation.set(0.22 + 0.25 * push, 0, 0.06);
        }
        if (rLeg.current) {
          rLeg.current.position.set(0.16, 0.52, 0);
          rLeg.current.rotation.set(-0.12 - 0.18 * push, 0, -0.06);
        }
        if (lShin.current) lShin.current.rotation.x = -0.22 - 0.12 * push;
        if (rShin.current) rShin.current.rotation.x = -0.18;
      }
      return;
    }
    // Run 294 HEAVY_SWORD: the two-handed 3-cut combo (heavySword.ts). The right arm, chest, hips and legs follow
    // the cut's keys; the left hand is solved onto the hilt under the right one, so both hands hold the grip.
    const qaSw = hero ? live.qaSwing : null;
    if (hero && hold === "sword" && live.blade !== "knife" && ((swing && live.swinging && live.swingKind <= 3) || qaSw)) {
      const step = qaSw ? qaSw.step : live.swingKind;
      const p = heavyPose(step, qaSw ? qaSw.t : live.swingU, qaSw ? (qaSw.seed ?? 0) : live.heavySeed);
      if (rArm.current) rArm.current.rotation.set(p.rArm[0], p.rArm[1], p.rArm[2]);
      if (rFore.current) rFore.current.rotation.set(p.rFore, -0.04, -0.05);
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(p.torso[0], p.torso[1], p.torso[2]);
      }
      if (head.current) head.current.rotation.set(p.head[0], p.head[1], 0);
      root.current.rotation.set(p.rootX, p.rootY, 0);
      root.current.position.y = hopY.current - p.drop;
      if (walk) walkLegs();
      else {
        if (lLeg.current) {
          lLeg.current.position.set(-0.16, 0.52, 0);
          lLeg.current.rotation.set(p.lLeg[0], 0, p.lLeg[1]);
        }
        if (rLeg.current) {
          rLeg.current.position.set(0.16, 0.52, 0);
          rLeg.current.rotation.set(p.rLeg[0], 0, p.rLeg[1]);
        }
        if (lShin.current) lShin.current.rotation.x = p.lShin;
        if (rShin.current) rShin.current.rotation.x = p.rShin;
      }
      if (torso.current && blade.current && lArm.current && lFore.current) {
        torso.current.updateMatrixWorld(true);
        HEAVY_GRIP.set(0, 0.125, 0);
        blade.current.localToWorld(HEAVY_GRIP);
        torso.current.worldToLocal(HEAVY_GRIP);
        solveTwoBone(lArm.current, lFore.current, HEAVY_GRIP, 0.295, 0.317, HEAVY_POLE);
      }
      return;
    }
    if (swing) {
      const t = viewA === "swing" && !live.swinging ? Math.sin(phase.current * 1.7) * 0.5 + 0.5 : live.swingU;
      const kind = viewA === "swing" && !live.swinging ? 0 : live.swingKind;
      // Run 50: anticipation, cut, follow-through overshoot and recovery (see swingCurve).
      const { wind, ease } = swingCurve(t);
      const flip = live.combo % 2 === 0 ? 1 : -1;
      if (kind === 3) {
        const up = t < 0.28 ? t / 0.28 : 1;
        const down = t < 0.28 ? 0 : Math.min(1, (t - 0.28) / 0.3);
        const e = down * down * (3 - 2 * down);
        if (rArm.current) rArm.current.rotation.set(-0.35 - up * 2.55 + e * 4.15, 0.08, 0.2);
        if (lArm.current) lArm.current.rotation.set(-0.25 - up * 1.7 + e * 2.6, -0.08, -0.18);
        if (rFore.current) rFore.current.rotation.set(-0.15 - up * 0.7 + e * 0.35, 0, 0);
        if (lFore.current) lFore.current.rotation.set(-0.2 - up * 0.4, 0, 0);
        if (lLeg.current) lLeg.current.rotation.set(-0.25 + e * 0.55, 0, 0.04);
        if (rLeg.current) rLeg.current.rotation.set(-0.2 + e * 0.5, 0, -0.04);
        if (torso.current) torso.current.rotation.set(-0.4 + e * 1.05, 0, 0);
        root.current.rotation.x = -0.18 + e * 0.55;
        root.current.rotation.y = 0;
        root.current.position.y = Math.sin(Math.min(1, t / 0.5) * Math.PI) * 0.62;
        if (torso.current) torso.current.position.y = 0.58;
        return;
      } else if (kind >= 2) {
        if (rArm.current) rArm.current.rotation.set(-0.15 - wind * 1.25 + ease * 2.55, -0.15 + ease * 0.35, 0.4 - ease * 1.15);
        if (lArm.current) lArm.current.rotation.set(-0.35 - ease * 0.45, 0.22, 0.62);
        if (rFore.current) rFore.current.rotation.set(-0.4 - wind * 0.45 + ease * 0.25, 0, 0);
        if (lFore.current) lFore.current.rotation.set(-0.45, 0.08, 0.1);
        if (lLeg.current) lLeg.current.rotation.set(0.28 + ease * 0.5, 0.04, 0.06);
        if (rLeg.current) rLeg.current.rotation.set(-0.12 - ease * 0.62, -0.04, -0.05);
        if (lShin.current) lShin.current.rotation.x = -(0.12 + wind * 0.15);
        if (rShin.current) rShin.current.rotation.x = -(0.18 + ease * 0.4);
        if (torso.current) torso.current.rotation.set(0.06 + ease * 0.32, -0.4 + ease * 1.05, 0.04);
        root.current.rotation.y = -0.22 + ease * 0.62;
        root.current.rotation.x = 0.05 + ease * 0.14;
      } else if (kind === 1) {
        if (rArm.current) rArm.current.rotation.set(-2.35 + ease * 3.15, -0.12, 0.18 - ease * 0.1);
        if (lArm.current) lArm.current.rotation.set(-0.85 - wind * 0.35, 0.28, -0.22);
        if (rFore.current) rFore.current.rotation.set(-0.95 + ease * 0.75, 0, 0);
        if (lFore.current) lFore.current.rotation.set(-0.4, 0.1, 0.08);
        if (lLeg.current) lLeg.current.rotation.set(0.12 + ease * 0.18, 0, 0.05);
        if (rLeg.current) rLeg.current.rotation.set(0.2 + wind * 0.15, 0, -0.04);
        if (lShin.current) lShin.current.rotation.x = -0.16;
        if (rShin.current) rShin.current.rotation.x = -(0.22 + ease * 0.28);
        if (torso.current) torso.current.rotation.set(-0.28 + ease * 0.62, ease * 0.28, 0);
        root.current.rotation.y = ease * 0.18;
        root.current.rotation.x = -0.1 + ease * 0.26;
      } else {
        if (rArm.current) rArm.current.rotation.set(-0.55 - wind * 0.85 + ease * 2.45, (-1.25 + ease * 2.4) * flip, (1.05 - ease * 1.85) * flip);
        if (lArm.current) lArm.current.rotation.set(-0.35 - ease * 0.55, 0.28 * flip, -0.42 * flip);
        if (rFore.current) rFore.current.rotation.set(-0.7 - wind * 0.55 + ease * 0.85, 0, 0);
        if (lFore.current) lFore.current.rotation.set(-0.38, 0, 0);
        if (lLeg.current) lLeg.current.rotation.set(0.1 + (flip > 0 ? ease * 0.22 : 0.06), 0, 0.05);
        if (rLeg.current) rLeg.current.rotation.set(0.08 + (flip < 0 ? ease * 0.22 : 0.06), 0, -0.05);
        if (lShin.current) lShin.current.rotation.x = -(0.14 + wind * 0.1);
        if (rShin.current) rShin.current.rotation.x = -0.16;
        if (torso.current) torso.current.rotation.set(0.04, (-0.5 + ease * 1.15) * flip, 0.04 * flip);
        root.current.rotation.y = (-0.28 + ease * 0.78) * flip;
        root.current.rotation.x = 0.03;
      }
      if (torso.current) torso.current.position.y = 0.58;
      root.current.position.y = hopY.current;
      if (kind !== 3) walkLegs();
      return;
    }

    if (hero && live.charging && !act) {
      const c = Math.min(1, live.chargeU);
      const shake = Math.sin(live.playT * 47) * 0.012 * c;
      if (rArm.current) rArm.current.rotation.set(0.85 + c * 0.4 + shake, -0.55, 1.15);
      if (lArm.current) lArm.current.rotation.set(0.45, 0, -0.35);
      if (rFore.current) rFore.current.rotation.set(-0.32, -0.04, -0.05);
      if (lFore.current) lFore.current.rotation.set(-0.42, 0.04, 0.05);
      if (lLeg.current) {
        lLeg.current.position.set(-0.17, 0.52, 0);
        lLeg.current.rotation.set(0.34 + c * 0.1, 0, 0.12);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.17, 0.52, 0);
        rLeg.current.rotation.set(-0.18, 0, -0.12);
      }
      if (lShin.current) lShin.current.rotation.x = -(0.36 + c * 0.12);
      if (rShin.current) rShin.current.rotation.x = -(0.22 + c * 0.08);
      if (torso.current) {
        torso.current.position.y = 0.55 - c * 0.02;
        torso.current.rotation.set(0.1, -0.3, 0);
      }
      root.current.rotation.y = -0.45;
      root.current.rotation.z = shake * 0.5;
      root.current.position.y = -0.03 - c * 0.03;
      walkLegs();
      return;
    }

    if (hero && live.spinning && !act) {
      // NUM-113: Quick spin = 3 turns; long crazy Hurricane Spin = 10-14 rapid wild turns with tornado lean!
      const u = Math.min(1, live.spinU);
      const hurricane = Boolean(live.spinHurricane);
      const turns = Math.max(3, live.spinTurns || 3);
      const turn = hurricane ? (u < 0.82 ? (u / 0.82) * 0.9 : 0.9 + 0.1 * (1 - Math.pow(1 - (u - 0.82) / 0.18, 2))) : 1 - Math.pow(1 - u, 2.4);
      const settle = Math.max(0, (u - 0.82) / 0.18);
      const wobble = hurricane ? Math.sin(live.playT * 24) * 0.11 * (1 - settle) : 0;
      if (rArm.current) rArm.current.rotation.set(-0.2 - settle * 0.3, 0, 1.42 - settle * 0.95);
      if (lArm.current) lArm.current.rotation.set(0.35, 0, (hurricane ? -0.95 : -0.6) + settle * 0.5);
      if (rFore.current) rFore.current.rotation.set(-0.08, 0, 0);
      // Blade continues the arm's line out to the side (edge leading), so the spin sweeps a wide flat ring;
      // it tips back to the forward grip as the spin settles.
      if (blade.current) blade.current.rotation.set(0.18 + settle * 0.97, 0.05, 0.08 - (1 - settle) * 0.1);
      if (lLeg.current) {
        lLeg.current.position.set(-0.18, 0.52, 0);
        lLeg.current.rotation.set(0.22, 0, 0.22 - settle * 0.1);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.18, 0.52, 0);
        rLeg.current.rotation.set(-0.12, 0, -0.22 + settle * 0.1);
      }
      if (lShin.current) lShin.current.rotation.x = -0.32;
      if (rShin.current) rShin.current.rotation.x = -0.22;
      if (torso.current) {
        torso.current.position.y = 0.55;
        torso.current.rotation.set(hurricane ? 0.2 : 0.14, 0, wobble);
      }
      root.current.rotation.y = turn * Math.PI * 2 * turns;
      root.current.rotation.x = hurricane ? 0.1 : 0.06;
      root.current.rotation.z = wobble * 0.8;
      root.current.position.y = Math.sin(u * Math.PI) * (hurricane ? 0.24 : 0.18);
      return;
    }

    if (hero && live.dizzyT > 0 && !act && !live.mounted && !live.swim && !live.climbing) {
      // NUM-113: Wobbly cartoon dizzy recovery sway right after a long Hurricane Spin.
      const fade = Math.min(1, live.dizzyT / 0.45);
      const t = live.playT;
      const swayZ = Math.sin(t * 7.5) * 0.22 * fade;
      const swayX = Math.cos(t * 5.8) * 0.14 * fade;
      if (torso.current) {
        torso.current.position.y = 0.54;
        torso.current.rotation.set(swayX * 0.7, Math.sin(t * 4.2) * 0.18 * fade, swayZ);
      }
      if (head.current) {
        head.current.rotation.set(Math.sin(t * 6.5) * 0.16 * fade, Math.cos(t * 5.2) * 0.28 * fade, -swayZ * 1.15);
      }
      if (rArm.current) rArm.current.rotation.set(-0.35 + swayX, 0, 0.55 + Math.sin(t * 7.5) * 0.25 * fade);
      if (lArm.current) lArm.current.rotation.set(-0.35 - swayX, 0, -0.55 + Math.sin(t * 7.5) * 0.25 * fade);
      if (rFore.current) rFore.current.rotation.set(-0.45, 0, 0);
      if (lFore.current) lFore.current.rotation.set(-0.45, 0, 0);
      root.current.rotation.z = swayZ * 0.45;
      walkLegs();
      return;
    }

    if (hang?.current) {
      const e = Math.sin(phase.current * 2.6);
      setArms(-3.08, 0.14, 0.12, -3.08, -0.14, -0.12);
      if (lFore.current) lFore.current.rotation.set(0.04, 0.08, 0.06);
      if (rFore.current) rFore.current.rotation.set(0.04, -0.08, -0.06);
      if (lLeg.current) {
        lLeg.current.position.set(-0.13, 0.5, 0.02);
        lLeg.current.rotation.set(0.42 + e * 0.28, 0.1, 0.14);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.13, 0.5, 0.02);
        rLeg.current.rotation.set(0.5 - e * 0.24, -0.1, -0.14);
      }
      if (lShin.current) lShin.current.rotation.x = -(0.55 + e * 0.16);
      if (rShin.current) rShin.current.rotation.x = -(0.62 - e * 0.14);
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(0.06, 0, e * 0.05);
      }
      if (head.current) head.current.rotation.set(0.22, 0, e * 0.04);
      if (blob.current) blob.current.visible = false;
      root.current.position.y = 0;
      root.current.rotation.x = 0.02;
      root.current.rotation.z = e * 0.1;
      return;
    }
    if (blob.current) blob.current.visible = true;

    if (scared) {
      const e = Math.sin(phase.current);
      setArms(-2.95, -0.15, 0.22, -2.95, 0.15, -0.22);
      if (lLeg.current) lLeg.current.rotation.x = e * 1.15;
      if (rLeg.current) rLeg.current.rotation.x = -e * 1.15;
      root.current.position.y = Math.abs(e) * 0.06;
      return;
    }

    if (offer && !act) {
      setArms(-2.45, 0.38, 0.1, -2.45, -0.38, -0.1);
      if (lFore.current) lFore.current.rotation.set(-0.4, 0.1, 0.06);
      if (rFore.current) rFore.current.rotation.set(-0.4, -0.1, -0.06);
      if (head.current) head.current.rotation.set(-0.45, 0, 0);
      return;
    }

    if (hero && live.talking && !act) {
      const nod = Math.sin(phase.current * 1.25) * 0.05;
      setArms(0.18, 0.04, -0.16, 0.22, -0.06, 0.18);
      if (lFore.current) lFore.current.rotation.set(-0.22, 0, 0.04);
      if (rFore.current) rFore.current.rotation.set(-0.28, 0, -0.04);
      if (lLeg.current) lLeg.current.rotation.set(0.08, 0, 0.04);
      if (rLeg.current) rLeg.current.rotation.set(0.16, 0, -0.03);
      if (lShin.current) lShin.current.rotation.x = -0.1;
      if (rShin.current) rShin.current.rotation.x = -0.2;
      if (head.current) head.current.rotation.set(0.1 + nod, 0, 0);
      root.current.rotation.x = 0.04;
      return;
    }

    // Run 71: read who is talking live each frame; the talking prop only refreshes when the parent re-renders.
    const talkNow = Boolean(talking) || Boolean(!hero && moodId && live.talking && live.talkNpc === moodId);
    if ((talkNow || viewA === "talk") && !act) {
      // Run 71: the gesture follows the line being said (talkGesture.ts): hand to chest on a sad line, open
      // hands on a happy one, a point for directions, clasped hands when worried, one explaining hand otherwise,
      // with soft beats and nods. A new line eases in from rest.
      const line = talkNow ? live.talkLine : "";
      if (line !== talkG.current.line) {
        // Run 430: a new pose for every new line (never the same as the last), and one babble chunk in this
        // person's own voice and the line's mood (silent until Payton picks the clips).
        const prevK = talkG.current.line ? talkG.current.kind : null;
        talkG.current = { line, t: 0, kind: line ? nextGesture(line, lineExpr(line), prevK, !talkG.current.line) : "explain", yes: isYes(line) };
        if (line && !hero && moodId) playBabble(npcVoice(moodId, { kid: Boolean(kid), fem: Boolean(look.longHair) || look.kit === "dress" || look.kit === "pinafore" }), moodOf(line));
      }
      talkG.current.t += dt;
      const g = talkPose(viewA === "talk" ? gestureFor(live.talkLine, lineExpr(live.talkLine)) : talkG.current.kind, viewA === "talk" ? phase.current : talkG.current.t, seed.phase, viewA !== "talk" && talkG.current.yes);
      if (lLeg.current) lLeg.current.rotation.set(0.08, 0, 0.04);
      if (rLeg.current) rLeg.current.rotation.set(0.14, 0, -0.02);
      if (lShin.current) lShin.current.rotation.x = -0.1;
      if (rShin.current) rShin.current.rotation.x = -0.18;
      if (rArm.current) rArm.current.rotation.set(...g.rArm);
      if (lArm.current) lArm.current.rotation.set(...g.lArm);
      if (rFore.current) rFore.current.rotation.set(...g.rFore);
      if (lFore.current) lFore.current.rotation.set(...g.lFore);
      if (head.current) head.current.rotation.set(...g.head);
      root.current.rotation.x = (look.stoop ?? 0) + g.lean;
      return;
    }

    // Brief 7 body language, driven by the same moods as the face (heroFace.ts cheer hooks, scares, talk).
    // Standing villagers only: the leg stride is posed further down, so an early return here would freeze a walker.
    const bodyMood = !hero && moodId && !walk && !act ? live.npcMood[moodId] : undefined;
    // The thinking head-tilt eases back out once the mood ends.
    if (!hero && head.current && bodyMood !== "curious" && bodyMood !== "confused") head.current.rotation.z *= 0.85;
    if (bodyMood === "excited") {
      // Celebrate: both fists up, pumping out of step, a little bounce in the chest.
      const c = phase.current * 9;
      if (rArm.current) rArm.current.rotation.set(-2.7 + Math.sin(c) * 0.25, 0, -0.32);
      if (lArm.current) lArm.current.rotation.set(-2.7 + Math.sin(c + 1.6) * 0.25, 0, 0.32);
      if (rFore.current) rFore.current.rotation.set(-0.5, 0, 0);
      if (lFore.current) lFore.current.rotation.set(-0.5, 0, 0);
      if (torso.current) torso.current.rotation.set(-0.08 + Math.abs(Math.sin(c)) * 0.04, 0, 0);
      return;
    }
    if (bodyMood === "surprised" || bodyMood === "scared") {
      // NUM-122: defensive arms (was: hands snap up in front of the chest). Positive pitch = up in front.
      // The startle overlay below adds the hop / head jolt; it leaves the arms alone while defending.
      if (moodId && defendPoseOf(moodId) === "face") {
        // Forearm over the face: left forearm up across the eyes, right hand out a little in front.
        if (lArm.current) lArm.current.rotation.set(0.95, 0, -0.55);
        if (lFore.current) lFore.current.rotation.set(2.25, 0, 0.35);
        if (rArm.current) rArm.current.rotation.set(1.15, 0, -0.3);
        if (rFore.current) rFore.current.rotation.set(0.45, 0, 0);
      } else {
        // Hands out: both arms pushed forward toward the scare, palms out, elbows soft.
        if (lArm.current) lArm.current.rotation.set(1.45, 0, 0.28);
        if (rArm.current) rArm.current.rotation.set(1.45, 0, -0.28);
        if (lFore.current) lFore.current.rotation.set(0.3, 0, 0);
        if (rFore.current) rFore.current.rotation.set(0.3, 0, 0);
      }
      if (torso.current) torso.current.rotation.set(-0.12, 0, 0);
      return;
    }
    if (bodyMood === "curious" || bodyMood === "confused") {
      // Thinking: hand to the chin, head tipped.
      if (rArm.current) rArm.current.rotation.set(-1.1, 0, 0.25);
      if (rFore.current) rFore.current.rotation.set(-1.75, 0, 0);
      if (lArm.current) lArm.current.rotation.set(0.12, 0, 0.18);
      if (head.current) head.current.rotation.z = bodyMood === "confused" ? -0.2 : 0.16;
      return;
    }
    if (bodyMood === "happy" && !talking) {
      // Greeting wave.
      if (rArm.current) rArm.current.rotation.set(-2.15, 0.2, -0.15 + Math.sin(phase.current * 7) * 0.45);
      if (lArm.current) lArm.current.rotation.set(0.15, 0, 0.22);
      return;
    }
    if (wave?.current && !act) {
      if (rArm.current) rArm.current.rotation.set(-2.15, 0.2, -0.15 + Math.sin(phase.current * 7) * 0.45);
      if (lArm.current) lArm.current.rotation.set(0.15, 0, 0.22);
      return;
    }

    if (mad?.current && !act) {
      setArms(-1.15, 0.35, 0.55, -1.15, -0.35, -0.55);
      return;
    }

    const shotLineup = Boolean(
      !hero &&
      moodId &&
      typeof window !== "undefined" &&
      (window as unknown as { __npcLineup?: { ids?: string[] } }).__npcLineup?.ids?.includes(moodId),
    );
    if (chore === "pick" && !shotLineup) {
      if (rArm.current) rArm.current.rotation.set(-2.05 + Math.sin(phase.current * 1.4) * 0.35, 0, 0.15);
      if (lArm.current) lArm.current.rotation.set(0.4, 0, 0.2);
      return;
    }
    const tNow = performance.now() / 1000 + (look.hair?.length ?? 0) * 1.3;
    // Shopkeeper wiping the counter: slow circles with the right hand, left hand resting on the board.
    if (chore === "wipe" && !walk && !act && !talking && !shotLineup) {
      const c = tNow * 2.2;
      if (rArm.current) rArm.current.rotation.set(-0.95 + Math.sin(c) * 0.12, 0, 0.18 + Math.cos(c) * 0.16);
      if (rFore.current) rFore.current.rotation.set(-0.5, 0, 0);
      if (lArm.current) lArm.current.rotation.set(-0.7, 0, -0.12);
      if (lFore.current) lFore.current.rotation.set(-0.35, 0, 0);
      if (torso.current) torso.current.rotation.set(0.14, Math.sin(c) * 0.05, 0);
      return;
    }
    // Craftsman at work: a raise and a quick strike every ~1.1 s, with a small lean into it.
    if (chore === "hammer" && !walk && !act && !talking && !shotLineup) {
      const p = (tNow / 1.1) % 1;
      const up = p < 0.7 ? p / 0.7 : 1 - (p - 0.7) / 0.08;
      const a = Math.max(0, Math.min(1, up));
      if (rArm.current) rArm.current.rotation.set(-0.6 - a * 1.5, 0, 0.12);
      if (rFore.current) rFore.current.rotation.set(-0.4 - a * 0.5, 0, 0);
      if (lArm.current) lArm.current.rotation.set(-0.55, 0, -0.1);
      if (torso.current) torso.current.rotation.set(0.12 - a * 0.06, 0, 0);
      return;
    }
    // Idle villagers gesture now and then (a short open-hand wave of the right arm), never while walking.
    if (!hero && !walk && !act && !chore) {
      const g = (tNow % 11) / 11;
      if (g > 0.86) {
        const w = Math.sin(((g - 0.86) / 0.14) * Math.PI);
        if (rArm.current) rArm.current.rotation.set(-w * 1.1, 0, 0.2 + w * 0.35);
        if (rFore.current) rFore.current.rotation.set(-w * 0.9, 0, 0);
      }
    }

    if (hero && hold === "boom" && !act && !swing) {
      if (lLeg.current) {
        lLeg.current.position.set(-0.14, 0.52, 0);
        lLeg.current.rotation.set(walk ? Math.sin(phase.current) * 0.55 : 0.08, 0, 0.04);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.14, 0.52, 0);
        rLeg.current.rotation.set(walk ? -Math.sin(phase.current) * 0.55 : 0.06, 0, -0.04);
      }
      setArms(-0.42, 0.12, 0.32, -1.95, -0.28, -0.62);
      if (lFore.current) lFore.current.rotation.set(-0.18, 0, 0);
      if (rFore.current) rFore.current.rotation.set(-0.55, -0.12, -0.18);
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(-0.06, 0, 0.08);
      }
      root.current.rotation.x = -0.04;
      root.current.position.y = hopY.current;
      return;
    }

    // Run 175 HOOK_AIM (Payton: "the laser comes out of his hips"): the grapple is held out in front at shoulder
    // height, arm straight, spike pointing where he faces, so the laser visibly leaves the hook's tip.
    if (hero && hold === "hook" && !act && !swing && !live.climbing && !live.ledge && !live.swim) {
      if (lLeg.current) {
        lLeg.current.position.set(-0.14, 0.52, 0);
        lLeg.current.rotation.set(walk ? Math.sin(phase.current) * 0.55 : 0.06, 0, 0.04);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.14, 0.52, 0);
        rLeg.current.rotation.set(walk ? -Math.sin(phase.current) * 0.55 : 0.04, 0, -0.04);
      }
      if (lShin.current) lShin.current.rotation.x = walk ? -Math.max(0, Math.sin(phase.current + 1.2)) * 0.7 : -0.05;
      if (rShin.current) rShin.current.rotation.x = walk ? -Math.max(0, -Math.sin(phase.current + 1.2)) * 0.7 : -0.05;
      const kick = live.hook && live.hook.phase === "out" ? Math.max(0, 1 - live.hook.t * 6) * 0.12 : 0;
      setArms(0.15 + (walk ? -Math.sin(phase.current) * 0.35 : 0), 0.05, 0.14, 1.52 + kick, -0.04, -0.06);
      if (lFore.current) lFore.current.rotation.set(-0.35, 0, 0.05);
      if (rFore.current) rFore.current.rotation.set(-0.04, 0, 0);
      if (rHand.current) rHand.current.rotation.set(0, 0, 0);
      if (hookG.current) hookG.current.rotation.set(Math.PI, 0, 0);
      if (torso.current) {
        torso.current.position.y = 0.58 + (walk ? Math.abs(Math.sin(phase.current)) * 0.02 : 0);
        torso.current.rotation.set(-0.05, 0.12, 0);
      }
      root.current.rotation.x = -0.03;
      root.current.position.y = hopY.current;
      return;
    }

    if (hero && hold === "sling" && !act && !swing) {
      const pull = live.slingPull;
      if (lLeg.current) {
        lLeg.current.position.set(-0.14, 0.52, 0);
        lLeg.current.rotation.set(0.12, 0, 0.06);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.14, 0.52, 0);
        rLeg.current.rotation.set(0.08, 0, -0.06);
      }
      // Run 175 SLING_FRONT: the slingshot was held out BEHIND him (negative arm pitch swings back), fork toward the
      // camera. Now it is held in front like the bow: the right hand pushes the fork out level at eye height and
      // the left hand draws the pouch back to the cheek along the bow's draw arc (drawKey). The fork counter-rotates
      // against the arm so it stays upright.
      const pe = pull * (2 - pull);
      const rax = 0.3 + pe * 1.78;
      const rfx = 0.3 - pe * 0.35;
      const dk = drawKey(pe);
      setArms(dk[0], dk[1], dk[2], rax, -0.1 + pe * 0.1, 0.2 + pe * 0.18);
      if (lFore.current) lFore.current.rotation.set(dk[3], dk[4], 0.08);
      if (rFore.current) rFore.current.rotation.set(rfx, 0, 0);
      if (sling.current) sling.current.rotation.set(0.05 - (rax + rfx), 0.1, 0.12 - pe * 0.1);
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(-0.04, 0.1 * pe, 0.04);
      }
      root.current.rotation.x = -0.04;
      root.current.rotation.y = 0.08 * pe;
      root.current.position.y = hopY.current;
      return;
    }

    if (hero && hold === "bow" && !act && !swing) {
      if (lLeg.current) {
        lLeg.current.position.set(-0.14, 0.52, 0);
        lLeg.current.rotation.set(walk ? Math.sin(phase.current) * 0.5 : 0.08, 0, 0.04);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.14, 0.52, 0);
        rLeg.current.rotation.set(walk ? -Math.sin(phase.current) * 0.5 : 0.06, 0, -0.04);
      }
      // Run 357 BOW_LEFT (Payton): the bow arm is now the LEFT, coming up level and pointing at the target,
      // while the right hand pulls the string back to the right cheek and the shoulders turn side-on.
      // live.slingPull runs 0..1 while held. (Positive arm x swings an arm forward.)
      const p0 = Math.min(1, Math.max(0, live.slingPull));
      const pull = p0 * (2 - p0);
      const quiver = p0 > 0.98 ? Math.sin(live.playT * 31) * 0.01 : 0;
      // The left hand holds the grip out in front of the chest; the bow is aligned to the aim in the world
      // (below). On this rig, positive upper-arm X reaches forward. At full draw the right hand comes back
      // toward the string (slightly behind the head).
      const lax = 0.85 + pull * 0.5 + quiver + (hero ? live.aimPitch * 0.5 * pull : 0);
      const lfz = -0.1 - pull * 0.05;
      const lfx = 0.05 - pull * 0.15;
      const rax = -0.3 - pull * 0.85;
      const ray = -0.05 - pull * 0.2;
      const raz = -0.2 - pull * 0.25;
      const rfx = -0.2 - pull * 0.3;
      setArms(lax, 0.1, lfz, rax, ray, raz);
      if (lFore.current) lFore.current.rotation.set(lfx, 0, 0);
      if (rFore.current) rFore.current.rotation.set(rfx, 0, -0.08);
      // Run 341 BOW_AIM_PLAY: the bow is aligned to the AIM in the world (limbs upright, bulging forward along the aim
      // yaw + tilt), whatever the arm solve does, so the arrow on the string always points where the shot will go.
      if (bow.current) {
        const F = aimDirection(live.yaw, live.aimPitch);
        _bX.set(-F.x, -F.y, -F.z);
        _bY.set(0, 1, 0).addScaledVector(_bX, -_bX.y).normalize();
        _bZ.crossVectors(_bX, _bY);
        _bM.makeBasis(_bX, _bY, _bZ);
        _bQ.setFromRotationMatrix(_bM);
        bow.current.parent?.updateWorldMatrix(true, false);
        bow.current.parent?.getWorldQuaternion(_bP);
        bow.current.quaternion.copy(_bP.invert().multiply(_bQ));
      }
      // Where the arrow leaves from (WorldCanvas reads it on release): the nock on the string, not the grip.
      if (bow.current) {
        bow.current.updateWorldMatrix(true, false);
        const nx0 = BOW_DEPTH + BOW_DRAW_LEN * pull;
        _bowHand.set(nx0, 0, 0).applyMatrix4(bow.current.matrixWorld);
        live.bowAt = { x: _bowHand.x, y: _bowHand.y, z: _bowHand.z, t: live.playT };
        live.bowOff.x = _bowHand.x - live.x;
        live.bowOff.y = _bowHand.y - live.y;
        live.bowOff.z = _bowHand.z - live.z;
      }
      // String and arrow: the nock rides back along the bow's own axis (+X) as the string is drawn.
      if (bow.current) {
        const nx = BOW_DEPTH + BOW_DRAW_LEN * pull;
        _bowHand.set(nx, 0, 0);
        [strA.current, strB.current].forEach((m, k) => {
          if (!m) return;
          _bowTip.set(BOW_DEPTH, k ? -BOW_HALF : BOW_HALF, 0);
          _bowDir.subVectors(_bowHand, _bowTip);
          const len = _bowDir.length();
          m.position.copy(_bowTip).addScaledVector(_bowDir, 0.5);
          m.quaternion.setFromUnitVectors(_bowUp, _bowDir.normalize());
          m.scale.set(1, len, 1);
        });
        if (nocked.current) {
          nocked.current.visible = pull > 0.08;
          nocked.current.position.copy(_bowHand);
          // From the nock out past the grip.
          _bowDir.set(-1, 0, 0);
          nocked.current.quaternion.setFromUnitVectors(_bowUp, _bowDir);
        }
      }
      if (!walk && lLeg.current) lLeg.current.rotation.set(0.06 - pull * 0.1, 0, 0.04 + pull * 0.06);
      if (!walk && rLeg.current) rLeg.current.rotation.set(0.08 + pull * 0.16, 0, -0.04 - pull * 0.08);
      if (torso.current) {
        torso.current.position.y = 0.58 - pull * 0.015;
        torso.current.rotation.set(-0.05, -0.08 - pull * 0.18, -0.04);
      }
      if (head.current) head.current.rotation.set(0, pull * 0.3, 0);
      root.current.rotation.x = -0.04 - pull * 0.03;
      root.current.position.y = hopY.current;
      return;
    }

    // Run 96 (Payton): the flute floated in front of the face while the arms hung back at the chest (negative
    // pitch is backward on this rig). Now both hands hold it (FLUTE_* above). The flute rides the head and the
    // hands the torso, and neither moves against the other, so it can never float: the sway rocks the whole body,
    // and the right hand slides between two solved spots along the flute every couple of seconds.
    if ((hero && live.ocarina) || teaching) { // Run 148 SONG_LESSON: same hold for a teaching villager
      fluteHold();
      return;
    }
    fluteT.current = 0;


    if (lFore.current) lFore.current.rotation.set(-0.18, 0, 0);
    if (rFore.current) rFore.current.rotation.set(-0.18, 0, 0);

    if ((riding && !act) || viewA === "ride") {
      const rear = Math.min(1, live.horseRear * 1.2);
      if (lLeg.current) {
        lLeg.current.position.set(-0.34, 0.5, 0.04);
        lLeg.current.rotation.set(0.98, 0.08, -0.78);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.34, 0.5, 0.04);
        rLeg.current.rotation.set(0.98, -0.08, 0.78);
      }
      // Run 365: left on the reins, right arm out; a little more forward lean (same seat height).
      setArms(0.78 + rear * 0.4, -0.42, 0.12, 0.45, 0.22, 0.12);
      if (rFore.current) rFore.current.rotation.set(0.55, 0, -0.1);
      if (torso.current) torso.current.rotation.set(-0.28, 0, 0);
      if (head.current) head.current.rotation.set(0.28, 0, 0);
      root.current.position.y = 0.82 + rear * 0.32;
      root.current.rotation.x = -0.22 - rear * 0.55;
      return;
    }

    if (hero && live.gliding && !act) {
      const bank = Math.sin(phase.current * 0.8) * 0.06;
      // Run 378: both arms raised nearly straight up (this rig's arm hangs along -Y; +rx
      // swings it toward -Z, the facing direction — so rx ≈ π is vertical, a little under
      // π tips the hands slightly forward onto the bar). Past bug: 1.72 put the arms
      // almost horizontal in front, so the kite looked held out ahead and the hands missed the bar.
      setArms(2.88, 0.02, 0.16, 2.88, -0.02, -0.16);
      if (lFore.current) lFore.current.rotation.set(0.18, 0.02, 0.04);
      if (rFore.current) rFore.current.rotation.set(0.18, -0.02, -0.04);
      if (lLeg.current) lLeg.current.rotation.set(0.42, 0.04, 0.06);
      if (rLeg.current) rLeg.current.rotation.set(0.28, -0.04, -0.06);
      if (lShin.current) lShin.current.rotation.x = -0.18;
      if (rShin.current) rShin.current.rotation.x = -0.32;
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(-0.04, 0, bank);
      }
      // Mild back-lean so the body hangs under the kite, not a big recline that throws the kite forward.
      root.current.rotation.x = 0.1;
      root.current.rotation.z = bank;
      root.current.position.y = hopY.current;
      return;
    }

    if (hero && !live.grounded && !live.swim && !live.climbing && !live.rolling && !act) {
      const up = live.airVy > 0.45 || live.jumpStretch > 0.35;
      // Launch: the first beat off the ground is a full extension (toes pushing off) before the knees tuck,
      // so take-off reads as a push rather than a pop into the tuck. Falling: legs reach for the ground.
      const launch = live.jumpStretch > 0.72;
      // Run 430 JUMP_TUCK (Payton t1246u): near the top of the jump (slow vertical speed, in the air) he pulls his
      // legs up a bit more: thighs a little further forward, shins folded a little more under him.
      const apex = !launch && !live.grounded ? Math.max(0, 1 - Math.abs(live.airVy) / 2.6) : 0;
      // Run 106 (audit): the rising tuck kicked the thighs BACK (-0.25/-0.05) with the shins folded behind, so the
      // knees trailed the hips by 7-14 cm and the toes pointed down. Now a real tuck: thighs forward (0.8/0.6),
      // shins folded under (-1.8/-1.6): boots 5-9 cm higher than standing (were 2-6 cm lower, toes down).
      const reach = !up && live.airVy < -3 ? Math.min(1, (-live.airVy - 3) / 6) : 0;
      // Run 148 JUMP_OOT: arms spread out to the sides for balance (a little forward), not flung back overhead with
      // the sword; falling, they lift a touch higher, reaching for balance.
      setArms(up ? 0.35 : 0.2, 0.1, up ? 1.05 : 1.25, up ? 0.35 : 0.2, -0.1, up ? -1.05 : -1.25);
      if (lFore.current) lFore.current.rotation.set(up ? 0.45 : 0.3, 0, 0.06);
      if (rFore.current) rFore.current.rotation.set(up ? 0.45 : 0.3, 0, -0.06);
      if (lLeg.current) {
        lLeg.current.position.set(-0.15, 0.52, 0);
        lLeg.current.rotation.set((launch ? 0.1 : up ? 0.8 : 0.12 - reach * 0.18) + apex * 0.12, 0, 0.05);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.15, 0.52, 0);
        rLeg.current.rotation.set((launch ? 0.32 : up ? 0.6 : 0.48 - reach * 0.3) + apex * 0.12, 0, -0.05);
      }
      if (lShin.current) lShin.current.rotation.x = -(launch ? 0.12 : up ? 1.8 : 0.28 - reach * 0.12) - apex * 0.14;
      if (rShin.current) rShin.current.rotation.x = -(launch ? 0.3 : up ? 1.6 : 0.48 - reach * 0.22) - apex * 0.14;
      if (torso.current) {
        torso.current.position.y = 0.58;
        torso.current.rotation.set(up ? -0.06 : 0.1, 0, 0);
      }
      root.current.rotation.x = up ? -0.16 : 0.2;
      root.current.rotation.z = 0;
      root.current.position.y = hopY.current;
      // Run 294 ALIVE_MOTION: each jump picks an air pose (mirrored at random): 0 balance arms (above), 1 one arm
      // reaching forward and up, the other swung back, 2 a compact tuck with the arms in front.
      const jv = vary.current;
      if (jv.jumpPose === 1) {
        const fwd = jv.jumpSide > 0 ? rArm.current : lArm.current;
        const back = jv.jumpSide > 0 ? lArm.current : rArm.current;
        if (fwd) fwd.rotation.set(up ? 2.2 : 1.7, 0, (jv.jumpSide > 0 ? 1 : -1) * 0.35);
        if (back) back.rotation.set(-0.55, 0, (jv.jumpSide > 0 ? -1 : 1) * 0.55);
        root.current.rotation.z = jv.jumpSide * 0.06;
      } else if (jv.jumpPose === 2) {
        setArms(0.95, 0.15, 0.3, 0.95, -0.15, -0.3);
        if (lFore.current) lFore.current.rotation.set(1.15, 0, 0.06);
        if (rFore.current) rFore.current.rotation.set(1.15, 0, -0.06);
        if (up) {
          const hi = jv.jumpSide > 0 ? lLeg.current : rLeg.current;
          if (hi) hi.rotation.x += 0.25;
        }
        root.current.rotation.x += up ? -0.08 : 0;
      }
      return;
    }

    if ((hero && live.crouch && live.grounded && !act) || (!hero && crouch?.current)) {
      const sneak = hero && Math.abs(live.speed) > 0.35;
      // Leapfrog back (the kid): hands braced on the knees, back flat and low so the hero can vault him.
      const frog = !hero || Boolean(live.leap);
      const s = sneak ? Math.sin(phase.current) : 0;
      const c = sneak ? Math.cos(phase.current) : 1;
      // Run 158 CROUCH polish: the frog is a real squat (knees out a little, deep knee bend), back flat, head up to
      // look ahead rather than tipped back at the sky.
      const thigh = frog ? 1.25 : 0.95;
      const knee = frog ? 1.55 : 1.12;
      if (lLeg.current) {
        lLeg.current.position.set(-0.16, 0.48, 0.04);
        lLeg.current.rotation.set(thigh + s * 0.2, 0, frog ? 0.2 : 0.08);
      }
      if (rLeg.current) {
        rLeg.current.position.set(0.16, 0.48, 0.04);
        rLeg.current.rotation.set(thigh - s * 0.2, 0, frog ? -0.2 : -0.08);
      }
      if (lShin.current) lShin.current.rotation.x = -(knee - Math.max(0, c) * 0.12);
      if (rShin.current) rShin.current.rotation.x = -(knee - Math.max(0, -c) * 0.12);
      // The head rides on the torso; tip it back up so the eyes look ahead, not at the ground.
      if (head.current) head.current.rotation.set(frog ? 0.3 : 0.12, 0, 0);
      // Arms are in the torso's frame: + swings them forward, so against the lean they hang down to the knees.
      if (frog) setArms(1.0, 0.1, 0.22, 1.0, -0.1, -0.22);
      else setArms(-0.62, 0.16, 0.38, -0.48, -0.12, -0.32);
      if (lFore.current) lFore.current.rotation.set(frog ? -0.2 : -0.45, 0, 0.06);
      if (rFore.current) rFore.current.rotation.set(frog ? -0.2 : -0.4, 0, -0.06);
      if (torso.current) {
        torso.current.position.y = 0.46;
        // Run 158: on this rig a +x torso pitch tips the shoulders BACK (thighs +x swing the feet forward), so a
        // forward lean is negative.
        torso.current.rotation.set(frog ? -0.7 : -0.3, -s * 0.1, 0);
      }
      root.current.rotation.x = frog ? 0.1 : 0.1;
      root.current.rotation.z = sneak ? -s * 0.04 : 0;
      root.current.position.y = frog ? -0.3 : -0.18;
      return;
    }

    // Run 177 BACKFLIP_REAL (Payton): the locked-on backflip is a real move now, not a stiff body spinning: crouch,
    // push off, legs apart with the LEFT knee tucked higher, arms swing; the left boot lands first, the right a beat
    // later, then a small knee-bend give. Pose curve in heroFlip.ts; the body spin itself is on the hero group.
    if (hero && !act && !view) {
      const qa = live.qaFlip;
      const flipping = live.hop?.kind === "back";
      const landing = !flipping && live.flipLand >= 0 && live.grounded && !(walk && live.flipLand > FLIP_RFOOT);
      if (qa != null || flipping || landing) {
        const p = qa != null ? backflipPose(qa) : flipping ? backflipPose(Math.min(live.hop!.t, FLIP_PRE + FLIP_AIR - 0.001)) : backflipPose(0, live.flipLand);
        if (lLeg.current) {
          lLeg.current.position.set(-0.15, 0.52, 0);
          lLeg.current.rotation.set(p.lThigh[0], p.lThigh[1], p.lThigh[2]);
        }
        if (rLeg.current) {
          rLeg.current.position.set(0.15, 0.52, 0);
          rLeg.current.rotation.set(p.rThigh[0], p.rThigh[1], p.rThigh[2]);
        }
        if (lShin.current) lShin.current.rotation.set(p.lShin, 0, 0);
        if (rShin.current) rShin.current.rotation.set(p.rShin, 0, 0);
        // Ankles: a bent knee on this rig pitches the boot toe-down; on the ground (and reaching for it) the boots
        // level out so the sole meets the grass flat. Pointed toes stay in the tuck.
        if (lBoot.current) lBoot.current.rotation.set(-(p.lThigh[0] + p.lShin) * p.lFlat, 0, 0);
        if (rBoot.current) rBoot.current.rotation.set(-(p.rThigh[0] + p.rShin) * p.rFlat, 0, 0);
        bootTilt.current = true;
        if (lArm.current) lArm.current.rotation.set(p.lArm[0], p.lArm[1], p.lArm[2]);
        if (rArm.current) rArm.current.rotation.set(p.rArm[0], p.rArm[1], p.rArm[2]);
        if (lFore.current) lFore.current.rotation.set(p.lFore, 0.04, 0.05);
        if (rFore.current) rFore.current.rotation.set(p.rFore, -0.04, -0.05);
        if (torso.current) {
          torso.current.position.y = 0.58;
          torso.current.rotation.set(p.torsoX, 0, 0);
        }
        sideTurn.current = 0;
        root.current.rotation.set(look.stoop ?? 0, 0, 0);
        // the hero root is scaled 1.1 inside a parent that is not, and drop is in metres
        root.current.position.y = -p.drop;
        if (blob.current) {
          blob.current.position.y = -(root.current.position.y + (standLift.current?.position.y ?? 0)) / 1.1;
          blob.current.rotation.set(0, 0, 0);
        }
        return;
      }
    }
    if (lLeg.current) lLeg.current.position.set(-0.15, 0.52, walk ? ce * 0.04 : 0);
    if (rLeg.current) rLeg.current.position.set(0.15, 0.52, walk ? -ce * 0.04 : 0);
    const gaitSpd = hero ? heroMove() : 0;
    const sprinting = walk && (viewA === "sprint" || (hero && (live.sprintBoost || gaitSpd > 13))); // Run 294: the hero's sprint is the LB / Shift dash now (a plain run is a run)
    // Run 551 RUNNERS: a villager moving at a run (the running kids) uses the real running stride too.
    const running = walk && (sprinting || viewA === "run" || (hero && gaitSpd > 5.4) || (!hero && npcV > 3.3));
    // Run 177 RUN_LEAN: forward-biased stride (strong reach, soft trail) so feet don't kick up behind; natural knee cycle.
    const stride = walk ? (kid ? 0.4 : 0.55) * (sprinting ? 1.55 : running ? 1.28 : 1) * gStride : 0;
    const kneeLift = walk ? (sprinting ? 1.05 : running ? 0.78 : kid ? 0.58 : 0.66) + surfKnee : 0;
    const step = Math.cos(phase.current);
    const land = hero ? live.landSquash * vary.current.landK : 0; // Run 294: each landing a little deeper or lighter
    // Run 105 (audit): the landing squash dropped the body 8 cm and only bent the shins back (toes down), so the
    // boots went 11.6 cm into the ground on touchdown (walking landings too, with no bend at all). Now the knees
    // come forward (thighs +0.3, shins -0.6), and the body drops only the 3 cm the bend makes room for (none while
    // walking): lowest leg point -0.8 cm at full squash, measured.
    const weight = walk ? 0 : Math.sin(phase.current * 0.32);
    const lAir = Math.max(0, step);
    const rAir = Math.max(0, -step);
    // Run 177 ZTARGET_STRAFE (OoT): locked on and moving sideways = a sidestep walk. The thighs swing out to the side
    // (the lead leg reaches, the trail leg closes up to it) instead of forward, the feet turn a touch toward the
    // step, the body stays square to the target and leans a little into the step.
    const sideK = hero && walk && !hopping && !slam && live.lock ? Math.min(1, Math.max(0, (Math.abs(live.strafe) - Math.abs(live.speed) * 0.6) / Math.max(0.5, Math.abs(live.strafe)))) : 0;
    const sideDir = live.strafe >= 0 ? 1 : -1;
    const sideA = sideK * (running ? 0.55 : 0.44);
    // Lateral hip reach: lead thigh steps out, trail closes; forward bob fades as sideK rises.
    if (lLeg.current) lLeg.current.position.set(-0.15 + sideK * sideDir * (0.04 - ce * 0.07), 0.52, walk ? ce * 0.04 * (1 - sideK) : 0);
    if (rLeg.current) rLeg.current.position.set(0.15 + sideK * sideDir * (0.04 + ce * 0.07), 0.52, walk ? -ce * 0.04 * (1 - sideK) : 0);
    // Forward reach gets full stride; trailing leg only folds a little (no high back-kick).
    const lSwing = ce * stride * (1 - sideK * 0.9);
    const rSwing = -ce * stride * (1 - sideK * 0.9);
    const lThigh = lSwing > 0 ? lSwing * 1.12 : lSwing * 0.42;
    const rThigh = rSwing > 0 ? rSwing * 1.12 : rSwing * 0.42;
    if (lLeg.current) lLeg.current.rotation.set(hopping ? -0.45 : slam ? 0.22 : walk ? lThigh : 0.06 + Math.max(0, weight) * 0.08 + land * 0.3, sideK * sideDir * 0.18, hero && !walk ? HERO_STANCE : 0.035 + sideK * (0.09 - ce * sideDir * sideA));
    if (rLeg.current) rLeg.current.rotation.set(hopping ? -0.2 : slam ? 0.28 : walk ? rThigh : 0.05 + Math.max(0, -weight) * 0.08 + land * 0.3, sideK * sideDir * 0.18, hero && !walk ? -HERO_STANCE : -0.035 - sideK * (0.09 + ce * sideDir * sideA));
    // Planted shin loads the heel; swing shin lifts the knee in front (not a mule-kick behind).
    if (lShin.current) lShin.current.rotation.x = -(hopping ? 0.95 : slam ? 0.35 + land * 0.4 : walk ? lAir * kneeLift + Math.max(0, -step) * 0.28 : 0.06 + land * 0.6);
    if (rShin.current) rShin.current.rotation.x = -(hopping ? 0.7 : slam ? 0.42 + land * 0.35 : walk ? rAir * kneeLift + Math.max(0, step) * 0.28 : 0.06 + land * 0.6);
    // Standing across a slope: sample the ground under each foot, drop the pelvis to the lower foot and bend the
    // uphill knee so neither boot hovers or sinks. Only on bare terrain (the hero's y is the terrain there).
    // Run 42: also while walking (each foot sampled where the stride puts it), soles tilt part-way to the slope
    // (clamped to 17 deg), and the contact shadow lies on the ground instead of cutting into hills.
    let pelvisDrop = 0;
    let onTerrain = false;
    let gradX = 0;
    let gradZ = 0;
    if (hero && !hopping && !slam && live.grounded && !live.mounted && !live.swim && !live.climbing && !live.house && !live.dungeon) {
      const hc = heightAt(live.x, live.z);
      if (Math.abs(live.y - hc) < 0.06) {
        onTerrain = true;
        gradX = (heightAt(live.x + 0.25, live.z) - heightAt(live.x - 0.25, live.z)) / 0.5;
        gradZ = (heightAt(live.x, live.z + 0.25) - heightAt(live.x, live.z - 0.25)) / 0.5;
        const rx = Math.cos(live.yaw) * 0.165;
        const rz = -Math.sin(live.yaw) * 0.165;
        const fx = -Math.sin(live.yaw);
        const fz = -Math.cos(live.yaw);
        // Where each boot is along the facing: the thigh swings it forward/back (leg ~0.57 m at hero scale). Run 92: the
        // foot-plant bend now folds the thigh forward and the shin back (it bent the knee backwards before).
        // Run 92: +thigh pitch swings the boot FORWARD (toward -z, the facing), so the sign here is +.
        const lf = walk && lLeg.current ? Math.sin(lLeg.current.rotation.x) * 0.57 : 0;
        const rf = walk && rLeg.current ? Math.sin(rLeg.current.rotation.x) * 0.57 : 0;
        let dl = heightAt(live.x - rx + fx * lf, live.z - rz + fz * lf) - hc;
        let dr = heightAt(live.x + rx + fx * rf, live.z + rz + fz * rf) - hc;
        if (Math.abs(dl) > 0.3 || Math.abs(dr) > 0.3) dl = dr = 0;
        // A walking foot in the air only needs lifting if the ground under it would rise past its swing height.
        const la = walk ? lAir * 0.12 : 0;
        const ra = walk ? rAir * 0.12 : 0;
        pelvisDrop = Math.max(0, -Math.min(dl - la, dr - ra));
        const bend = (rise: number) => Math.acos(Math.max(0.2, 1 - rise / 1.1 / 0.52));
        if (pelvisDrop + dl - la > 0.01 && lLeg.current && lShin.current) {
          const a = bend(pelvisDrop + dl - la);
          lLeg.current.rotation.x += a;
          lShin.current.rotation.x -= a * 2;
        }
        if (pelvisDrop + dr - ra > 0.01 && rLeg.current && rShin.current) {
          const a = bend(pelvisDrop + dr - ra);
          rLeg.current.rotation.x += a;
          rShin.current.rotation.x -= a * 2;
        }
        // Soles follow the slope along the facing, only part-way and clamped (about 17 degrees).
        const pitch = Math.max(-0.3, Math.min(0.3, Math.atan(gradX * fx + gradZ * fz) * 0.6));
        if (!walk && lShin.current && rShin.current) {
          lShin.current.rotation.x += pitch; // Run 92: +pitch lifts the toe (-z) on this rig
          rShin.current.rotation.x += pitch;
        }
      }
    }
    const armAmp = walk ? (hero ? (sprinting ? 0.92 : running ? 0.78 : 0.6) : sprinting ? 1.08 : running ? 0.82 : kid ? 0.7 : 0.48) * gArm : 0; // Run 197: hero pumps with bent arms (hands up by the chest), not straight reaches // Run 177 RUN_FEEL: bigger sprint arm pump
    // Run 148 NATURAL_ELBOW (Payton: "real movement"): + bends the elbow forward on this rig (see the hurt flinch);
    // the gait used -0.22..-0.6, which bent every walker's elbows backwards. Now a soft bend at rest, more as the
    // arm swings forward, and runners carry their forearms high.
    const elbowBase = walk ? (hero ? (sprinting ? 1.4 : running ? 1.3 : 0.4) : sprinting ? 1.15 : running ? 0.95 : 0.3) : hero ? 0.5 + breath * 0.6 : NEW_FACES ? 0.34 + breath * 0.3 : 0.14; // Run 293 FRIENDLY_FACE (?faces=new): villagers rest with softly bent elbows (was a stiff 0.14) // Run 197 HERO_LOOSE: softer elbows (Payton: arms looked stiff) // Run 148 HERO_IDLE: relaxed elbows that ease with the breath
    const elbowSw = walk ? (hero && running ? 0.3 : running ? 0.35 : 0.42) : 0;
    if (lFore.current) lFore.current.rotation.set(elbowBase + Math.max(0, -ce) * elbowSw, 0.04, 0.05);
    if (rFore.current) rFore.current.rotation.set(elbowBase + Math.max(0, ce) * elbowSw, -0.04, -0.05);
    // Run 324 SAME_WORLD (Payton: arms twisted behind backs / sticking out; hang like the new hero).
    // On this rig a small +x tips the hanging arm back, so rest uses a slight negative x (down and a little forward),
    // with a narrower hang (closer to the hips, like the hero's ARM_IN) and a gentle breath sway. Never behind the back.
    const hangSway = Math.sin(phase.current * 0.55);
    const hangX = -0.05 + hangSway * 0.03;
    const hangZ = kid && !hero ? 0.16 : hero && !walk ? 0.15 : hero && running ? 0.2 : hero ? 0.12 : 0.08;
    if (lArm.current) {
      lArm.current.rotation.z = hero || walk || hopping || slam ? (kid && !hero ? -0.22 : hero && !walk ? -0.15 : hero && running ? -0.2 : -0.12) : -hangZ;
      lArm.current.rotation.y = 0.03;
      lArm.current.rotation.x = hopping ? -0.85 : slam ? 0.35 : walk ? -ce * armAmp : hero ? 0.14 + hangSway * 0.03 : hangX;
    }
    if (!hero && look.prop && rArm.current) {
      const two = look.prop === "lamb" || look.prop === "bread" || look.prop === "flowers" || look.prop === "veggies" || look.prop === "herbs" || look.prop === "book" || look.prop === "basket";
      const pole = look.prop === "pitchfork" || look.prop === "spear" || look.prop === "net";
      // Hold in front of the waist: -x swings the arm toward the facing, elbows already bent by elbowBase.
      // Run 422d FOLK_RIG: on the folk rig (hero parts) +x swings the arm forward, so the hold poses flip sign there;
      // with the old body (?folk=old) they stay exactly as they were.
      const hx = folk ? -1 : 1;
      if (pole) {
        rArm.current.rotation.set(hx * (walk ? -0.35 - ce * 0.12 : -0.4), 0.06, 0.1);
      } else if (two) {
        rArm.current.rotation.set(hx * -0.62, -0.05, 0.12);
        if (lArm.current) lArm.current.rotation.set(hx * -0.58, 0.05, -0.12);
        if (lFore.current) lFore.current.rotation.set(0.85, 0.04, 0.05);
        if (rFore.current) rFore.current.rotation.set(0.85, -0.04, -0.05);
      } else {
        rArm.current.rotation.set(hx * (walk ? ce * armAmp * 0.35 - 0.45 : -0.5), 0.04, 0.1);
      }
    } else if (rArm.current) {
      // Run 63: walking or running with the sword drawn, the sword arm swings 0.1 further out so the blade clears the thigh.
      rArm.current.rotation.z = hero || walk || hopping || slam ? (kid && !hero ? 0.22 : hero && walk && hold === "sword" ? 0.22 : hero && !walk ? 0.15 : hero && running ? 0.2 /* Run 177 HERO_BODY A-pose; Run 197 a touch wider */ : 0.12) : hangZ;
      rArm.current.rotation.y = -0.03;
      rArm.current.rotation.x = hopping ? -0.85 : slam ? 0.35 : walk ? ce * armAmp : hero ? 0.08 + Math.sin(phase.current * 0.55 + 0.6) * 0.035 : hangX + 0.02;
    }
    if (hero && live.heldRock && lArm.current) {
      lArm.current.rotation.x = -1.15;
      lArm.current.rotation.z = 0.4;
    }
    if (hero && live.shieldUp && !act && !live.heldRock && lArm.current) {
      // Run 92: mirrored front-to-back: the raised shield was held up behind the shoulder.
      // Run 158 SHIELD_STRAP (Payton): the fist gripped the shield's bottom edge and held it up by the face. Now the
      // shield is strapped to the forearm: upper arm forward and down, forearm level across the chest (solved in
      // screenshots/_r158solveShield.mjs), so the shield covers his front.
      lArm.current.rotation.set(0.81 + live.shieldTilt * 0.3, 0, -0.08);
      if (lFore.current) lFore.current.rotation.set(2.3, -0.3, 1.27);
      if (live.shieldKneel && lLeg.current && rLeg.current) {
        // Run 150 SHIELD_KNEEL: down on the right knee, left foot planted forward, crouched behind the shield.
        lLeg.current.rotation.set(1.45, 0.05, 0.06);
        rLeg.current.rotation.set(-0.15, -0.02, -0.04);
        if (lShin.current) lShin.current.rotation.x = -1.45;
        if (rShin.current) rShin.current.rotation.x = -1.5;
        // (body drop applied after the bob below)
      } else if (!walk && lLeg.current && rLeg.current) {
        lLeg.current.rotation.set(0.28, 0.04, 0.06);
        rLeg.current.rotation.set(0.08, -0.02, -0.04);
      }
    }
    // Run 158 SHIELD_ARM (Payton's combat brief 2): with the sword out and a shield owned, the shield comes off the
    // back onto the left forearm (outer side) and, standing, he turns a little side-on behind it, left foot forward,
    // like a guard at the ready. Eased in and out; the walk keeps its gait with a steadier shield arm.
    {
      const want = hero && live.hasShield && blade.current?.visible && !live.shieldUp && !act && !live.heldRock && !riding && !live.gliding && !live.swim && !live.climbing && !tumbling ? 1 : 0;
      armCarry.current += (want - armCarry.current) * Math.min(1, dt * 9);
      const c = armCarry.current;
      if (hero && c > 0.01 && !live.shieldUp && lArm.current && lFore.current) {
        const st = walk ? 0 : c;
        lArm.current.rotation.x = lArm.current.rotation.x * (1 - c * 0.6) + c * (walk ? 0.12 : 0.32);
        lArm.current.rotation.z = lArm.current.rotation.z * (1 - c) + c * -0.3;
        lFore.current.rotation.set(lFore.current.rotation.x * (1 - c) + c * (walk ? 0.7 : 0.9), 0, 0.05 * (1 - c) - 0.12 * c);
        if (st > 0 && lLeg.current && rLeg.current) {
          lLeg.current.rotation.x += 0.2 * st;
          rLeg.current.rotation.x -= 0.14 * st;
          lLeg.current.rotation.z += 0.05 * st;
          rLeg.current.rotation.z -= 0.06 * st;
        }
        sideTurn.current = st;
      } else sideTurn.current = 0;
    }
    // Run 158 DRAW_STOW: the right hand goes up behind the right shoulder to the hilt, then brings the blade round
    // to the ready (draw), or the reverse (stow). Blended over whatever the base pose wants for the arm.
    if (hero && drawAnim.current && rArm.current && rFore.current) {
      const u = drawAnim.current.t / drawT();
      const up = drawAnim.current.dir === "draw" ? (u < 0.42 ? u / 0.42 : 1 - (u - 0.42) / 0.58) : u < 0.55 ? u / 0.55 : 1 - (u - 0.55) / 0.45;
      const e = up * up * (3 - 2 * up);
      const bx = rArm.current.rotation.x, by = rArm.current.rotation.y, bz = rArm.current.rotation.z;
      rArm.current.rotation.set(bx + (2.75 - bx) * e, by + (0.35 - by) * e, bz + (0.42 - bz) * e);
      const fx = rFore.current.rotation.x;
      rFore.current.rotation.set(fx + (1.75 - fx) * e, rFore.current.rotation.y * (1 - e), rFore.current.rotation.z * (1 - e));
      if (torso.current) torso.current.rotation.y -= 0.12 * e;
    }
    if (rockG.current) rockG.current.visible = Boolean(hero && live.heldRock);
    if (torso.current) {
      const bob = walk ? (1 - Math.abs(ce)) * (running ? 0.06 : 0.026) * surfBob : 0; // Run 434: a bit more vertical bob when running
      const guard = hero && live.shieldUp;
      torso.current.position.y = (guard ? 0.54 : 0.58) + bob - land * 0.06;
      torso.current.rotation.set(
        // Run 197 RUN_LEAN: on this rig +x tips the shoulders BACK; the hero's chest now leans INTO the run (the
        // root lean is smaller so the legs stay under him instead of trailing).
        (hero ? (sprinting ? -0.2 : running ? -0.15 : walk ? -0.03 : Math.sin(phase.current * 0.45) * 0.02) : running ? 0.16 : walk ? 0.045 : Math.sin(phase.current * 0.45) * 0.02) + (guard ? 0.08 : 0),
        (walk ? -ce * (running ? 0.16 : 0.1) : Math.sin(phase.current * 0.4) * 0.03) + (guard ? -0.16 : 0),
        (walk ? -ce * 0.05 : weight * 0.02) + (guard ? -0.05 : 0),
      );
    }
    if (!hero && !walk && look.prop === "hammer" && rArm.current) {
      const swing = Math.max(0, Math.sin(phase.current * 3.2));
      rArm.current.rotation.set(-0.28 - swing * 1.5, 0.18, -0.22);
      if (rFore.current) rFore.current.rotation.set(-0.3 - swing * 0.6, 0, -0.06);
      if (torso.current) torso.current.rotation.x = 0.1 + swing * 0.24;
    }
    if (!hero && !walk && look.prop === "pitchfork" && rArm.current) {
      const dig = Math.max(0, Math.sin(phase.current * 1.6));
      rArm.current.rotation.set((folk ? -1 : 1) * (-0.42 - dig * 0.9), 0.1, 0.16);
      if (torso.current) torso.current.rotation.x = (look.stoop ?? 0) + 0.14 + dig * 0.22;
    }
    if (!hero && !walk && look.prop === "bread" && rArm.current && lArm.current) {
      const knead = Math.sin(phase.current * 2.3) * 0.14;
      // Folk rig: upper arms only ~0.5 forward so, with the elbows' bend, the hands knead at the waist, not up by the face.
      rArm.current.rotation.set(folk ? 0.5 - knead : -1.02 + knead, -0.08, -0.14);
      lArm.current.rotation.set(folk ? 0.46 + knead : -0.96 - knead, 0.1, 0.14);
    }
    if (chest.current) chest.current.scale.set(1 + breath * 0.45, 1 + breath, 1 + breath * 0.22);
    // Run 177 RUN_LEAN (Payton: run leaned back / kicked feet up): on this rig +x on root tips the shoulders BACK
    // (hop uses -0.14; sneak crouch's +0.32 reads as a fold, not a run lean). Lean FORWARD with negative pitch,
    // harder as he speeds up; shoulders still counter-twist against the hips.
    const gaitLean = walk ? (hero ? -(sprinting ? 0.34 : running ? 0.25 : 0.08) : -(sprinting ? 0.42 : running ? 0.32 : 0.11) - (gb - 0.5) * 0.06) : 0; // Run 197: hero splits the lean root/chest (see torso pitch)
    root.current.rotation.x = (look.stoop ?? 0) + (hurt ? 0.22 : hopping ? -0.14 : slam || land > 0.2 ? 0.12 : walk ? gaitLean : Math.sin(phase.current * 0.5) * 0.015);
    root.current.rotation.y = walk ? ce * (running ? 0.07 : 0.05) : -0.42 * sideTurn.current; // Run 158 SHIELD_ARM: side-on behind the shield
    if (!walk && sideTurn.current > 0 && torso.current) torso.current.rotation.y += 0.14 * sideTurn.current; // shoulders a touch back to the front
    root.current.rotation.z = walk ? -ce * (running ? 0.07 : 0.04) * (1 - sideK * 0.5) - sideDir * sideK * 0.11 : weight * (hero ? 0.04 : 0.02); // Run 148 HERO_IDLE; Run 177: lean harder into a locked sidestep
    if (walk && torso.current) torso.current.rotation.y = -ce * (sprinting ? 0.2 : running ? 0.16 : 0.1);
    root.current.position.y = hopY.current + (walk ? (1 - Math.abs(ce)) * (running ? 0.05 : 0.028) * gBob - Math.min(lAir, rAir) * 0.02 : 0) - (walk ? 0 : land * 0.03) - pelvisDrop;
    if (hero && live.shieldKneel) root.current.position.y -= 0.36; // Run 150 SHIELD_KNEEL: down on one knee
    // Run 294 SPRINT (Payton: "leaning forward while sprinting"): the dash tips the whole body into the run, the
    // chest down, chin level, forearms bent past square and pumping hard from the shoulder, a longer stride.
    // WINDED: out of stamina he hunches and puffs (fast shoulder heave); standing still he braces hands on knees.
    if (hero) {
      const ok = !hopping && !slam && live.grounded && !live.mounted && !live.swim && !live.climbing && !act;
      const k = Math.min(1, dt * 6);
      dashW.current += ((ok && walk && sprinting && live.sprintBoost ? 1 : 0) - dashW.current) * k;
      windW.current += ((ok && live.winded ? 1 : 0) - windW.current) * Math.min(1, dt * 4);
      const d = dashW.current;
      if (d > 0.01) {
        root.current.rotation.x -= 0.17 * d;
        if (torso.current) torso.current.rotation.x -= 0.1 * d;
        if (head.current) head.current.rotation.x += 0.2 * d;
        const pump = 1 + 0.55 * d;
        if (lArm.current) lArm.current.rotation.x = lArm.current.rotation.x * pump - 0.12 * d;
        if (rArm.current) rArm.current.rotation.x = rArm.current.rotation.x * pump - 0.12 * d;
        if (lArm.current) lArm.current.rotation.z += 0.08 * d;
        if (rArm.current) rArm.current.rotation.z -= 0.08 * d;
        if (lFore.current) lFore.current.rotation.x += 0.25 * d;
        if (rFore.current) rFore.current.rotation.x += 0.25 * d;
        if (lLeg.current) lLeg.current.rotation.x *= 1 + 0.18 * d;
        if (rLeg.current) rLeg.current.rotation.x *= 1 + 0.18 * d;
        root.current.position.y -= 0.025 * d;
      }
      // Run 294 ALIVE_MOTION: the walk's lean drifts a touch step to step; standing, the idle gestures.
      if (walk && ok) root.current.rotation.x -= vary.current.lean;
      const ie = ok && !walk ? idleEnv(vary.current) : 0;
      if (vary.current.kickDust) {
        // Run 419 HERO_IDLES: the kick's dust cloud, out in front of the kicking boot.
        vary.current.kickDust = false;
        if (ie > 0.05) {
          const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
          const rx = Math.cos(live.yaw), rz = -Math.sin(live.yaw);
          const sx = -vary.current.idleSide * 0.12;
          puffAt(live.x + fx * 0.5 + rx * sx, live.z + fz * 0.5 + rz * sx, live.y + 0.05, true);
          live.idleKicks = (live.idleKicks ?? 0) + 1;
        }
      }
      if (ie > 0.001 && vary.current.idle) {
        const sd = vary.current.idleSide;
        const it = vary.current.idleT;
        const kind = vary.current.idle;
        if (kind === "glance") {
          if (head.current) head.current.rotation.y += sd * 0.7 * ie;
          if (torso.current) torso.current.rotation.y += sd * 0.28 * ie;
          root.current.rotation.y += sd * 0.08 * ie;
        } else if (kind === "shift") {
          const bent = sd > 0 ? lLeg.current : rLeg.current;
          const bentShin = sd > 0 ? lShin.current : rShin.current;
          if (bent) bent.rotation.x += 0.14 * ie;
          if (bentShin) bentShin.rotation.x -= 0.3 * ie;
          root.current.rotation.z += -sd * 0.05 * ie;
          if (torso.current) torso.current.rotation.z += sd * 0.06 * ie;
          root.current.position.y -= 0.015 * ie;
        } else if (kind === "shoulders") {
          const roll = Math.sin((it / 1.6) * Math.PI * 2);
          if (torso.current) torso.current.rotation.x += roll * 0.07 * ie;
          if (lArm.current) lArm.current.rotation.z -= (0.1 + roll * 0.06) * ie;
          if (rArm.current) rArm.current.rotation.z += (0.1 + roll * 0.06) * ie;
          if (head.current) head.current.rotation.x -= 0.1 * ie;
        } else if (kind === "scuff") {
          const leg = sd > 0 ? lLeg.current : rLeg.current;
          const shin = sd > 0 ? lShin.current : rShin.current;
          if (head.current) head.current.rotation.x += 0.35 * ie;
          if (torso.current) torso.current.rotation.x -= 0.06 * ie;
          if (leg) leg.rotation.x += (0.12 + Math.sin(it * 7) * 0.18) * ie;
          if (shin) shin.rotation.x -= 0.18 * ie;
        } else if (kind === "sneeze") {
          // Run 419 HERO_IDLES: ah... ah... (head back, chest up, a hand to the nose) CHOO (snaps forward), then a
          // little shake of the head.
          const up = Math.min(1, it / 1.0);
          const snap = it > 1.0 && it < 1.4 ? Math.sin(((it - 1.0) / 0.4) * Math.PI) : 0;
          const after = it >= 1.4 ? Math.sin((it - 1.4) * 14) * Math.max(0, 1 - (it - 1.4) / 0.8) : 0;
          const back = it < 1.0 ? up * up : Math.max(0, 1 - (it - 1.0) / 0.15);
          if (head.current) {
            head.current.rotation.x += (0.38 * back - 0.55 * snap) * ie;
            head.current.rotation.y += after * 0.22 * ie;
          }
          if (torso.current) torso.current.rotation.x += (0.1 * back - 0.3 * snap) * ie;
          root.current.rotation.x -= 0.1 * snap * ie;
          if (rArm.current) rArm.current.rotation.set(rArm.current.rotation.x + (1.25 - rArm.current.rotation.x) * ie, rArm.current.rotation.y, rArm.current.rotation.z + (-0.35 - rArm.current.rotation.z) * ie);
          if (rFore.current) rFore.current.rotation.x += (1.75 - rFore.current.rotation.x) * ie;
          if (lArm.current) lArm.current.rotation.z -= 0.1 * snap * ie;
          root.current.position.y += 0.015 * back * ie;
        } else if (kind === "kick") {
          // Run 419 HERO_IDLES: a bored kick at the dirt: boot swings back, then scuffs forward through the ground
          // and a little dust cloud goes up (raised once, below).
          const leg = sd > 0 ? lLeg.current : rLeg.current;
          const shin = sd > 0 ? lShin.current : rShin.current;
          const wind = it < 0.5 ? Math.sin((it / 0.5) * Math.PI * 0.5) : Math.max(0, 1 - (it - 0.5) / 0.12);
          const swing = it >= 0.5 && it < 1.0 ? Math.sin(((it - 0.5) / 0.5) * Math.PI) : 0;
          // Run 419 bigger kick: the boot cocks well back (knee bent), then the whole leg swings up and forward
          // (about 55 degrees of thigh, shin straightening) so it reads from across the screen.
          if (leg) leg.rotation.x += (-0.75 * wind + 1.25 * swing) * ie;
          if (shin) shin.rotation.x -= (1.3 * wind + 0.05 * swing) * ie;
          const stand = sd > 0 ? rShin.current : lShin.current;
          if (stand) stand.rotation.x -= (0.18 * wind + 0.22 * swing) * ie;
          if (head.current) head.current.rotation.x -= 0.3 * ie;
          if (torso.current) torso.current.rotation.x += (0.08 * wind - 0.12 * swing) * ie;
          (sd > 0 ? rArm.current : lArm.current)?.rotation.set(
            (sd > 0 ? rArm.current : lArm.current)!.rotation.x - 0.25 * swing * ie,
            (sd > 0 ? rArm.current : lArm.current)!.rotation.y,
            (sd > 0 ? rArm.current : lArm.current)!.rotation.z,
          );
          root.current.position.y += 0.02 * swing * ie;
        } else if (kind === "tug") {
          // Run 419 HERO_IDLES: shifts about in his clothes: both hands tug the tunic hem down and straight, a
          // wriggle of the shoulders, then a little pat.
          const w = Math.sin(it * 9) * Math.min(1, it / 0.6);
          if (lArm.current) lArm.current.rotation.set(lArm.current.rotation.x + (0.45 - lArm.current.rotation.x) * ie, lArm.current.rotation.y, lArm.current.rotation.z + (0.28 - lArm.current.rotation.z) * ie);
          if (rArm.current) rArm.current.rotation.set(rArm.current.rotation.x + (0.45 - rArm.current.rotation.x) * ie, rArm.current.rotation.y, rArm.current.rotation.z + (-0.28 - rArm.current.rotation.z) * ie);
          if (lFore.current) lFore.current.rotation.x += (0.75 + w * 0.12 - lFore.current.rotation.x) * ie;
          if (rFore.current) rFore.current.rotation.x += (0.75 - w * 0.12 - rFore.current.rotation.x) * ie;
          if (torso.current) {
            torso.current.rotation.z += w * 0.07 * ie;
            torso.current.rotation.x += 0.08 * ie;
          }
          if (head.current) head.current.rotation.x -= 0.32 * ie;
          root.current.position.y += Math.abs(w) * 0.012 * ie;
        } else if (kind === "lookabout") {
          // Run 419 HERO_IDLES: a proper look around: one way, then the other, then back to the front.
          const u = it / 3.6;
          const turn = u < 0.4 ? Math.sin((u / 0.4) * Math.PI * 0.5) : u < 0.75 ? Math.cos(((u - 0.4) / 0.35) * Math.PI) : -Math.cos(((u - 0.75) / 0.25) * Math.PI * 0.5);
          if (head.current) {
            head.current.rotation.y += sd * 0.85 * turn * ie;
            head.current.rotation.x += 0.08 * ie;
          }
          if (torso.current) torso.current.rotation.y += sd * 0.32 * turn * ie;
          root.current.rotation.y += sd * 0.12 * turn * ie;
        } else {
          // breath: a big slow breath in and out (chest lifts, shoulders open, chin up a little)
          const b = Math.sin(Math.min(1, it / 2) * Math.PI);
          if (torso.current) torso.current.rotation.x += 0.06 * b * ie;
          if (lArm.current) lArm.current.rotation.z -= 0.08 * b * ie;
          if (rArm.current) rArm.current.rotation.z += 0.08 * b * ie;
          if (head.current) head.current.rotation.x -= 0.1 * b * ie;
          root.current.position.y += 0.01 * b * ie;
        }
      }
      const w = windW.current;
      if (w > 0.01) {
        const heave = Math.sin(live.playT * 9.5);
        if (walk) {
          root.current.rotation.x -= 0.1 * w;
          if (torso.current) {
            torso.current.rotation.x -= 0.14 * w;
            torso.current.position.y += heave * 0.012 * w;
          }
          if (head.current) head.current.rotation.x += 0.1 * w + heave * 0.04 * w;
          if (lArm.current) lArm.current.rotation.x *= 1 - 0.45 * w;
          if (rArm.current) rArm.current.rotation.x *= 1 - 0.45 * w;
          if (lFore.current) lFore.current.rotation.x *= 1 - 0.4 * w;
          if (rFore.current) rFore.current.rotation.x *= 1 - 0.4 * w;
        } else {
          // Hands on knees: hips back, chest down over bent knees, arms reaching down to the thighs, puffing.
          const mixR = (o: THREE.Object3D | null, x: number, y: number, z: number) => {
            if (!o) return;
            o.rotation.set(o.rotation.x + (x - o.rotation.x) * w, o.rotation.y + (y - o.rotation.y) * w, o.rotation.z + (z - o.rotation.z) * w);
          };
          mixR(lLeg.current, 0.42, 0, 0.12);
          mixR(rLeg.current, 0.36, 0, -0.12);
          if (lShin.current) lShin.current.rotation.x += (-0.62 - lShin.current.rotation.x) * w;
          if (rShin.current) rShin.current.rotation.x += (-0.56 - rShin.current.rotation.x) * w;
          mixR(torso.current, -0.62 + heave * 0.035, 0, 0);
          mixR(head.current, 0.42 + heave * 0.05, 0, 0);
          mixR(lArm.current, 0.42, 0.1, -0.22);
          mixR(rArm.current, 0.42, -0.1, 0.22);
          mixR(lFore.current, 0.25, 0.04, 0.05);
          mixR(rFore.current, 0.25, -0.04, -0.05);
          root.current.rotation.x += (0.12 - root.current.rotation.x) * w;
          root.current.position.y -= 0.1 * w;
        }
      }
    }
    // Run 60: turn and stop accents on top of the gait (visual only; see turnStop.ts).
    if (hero && !hopping && !slam && live.grounded && !live.mounted && !live.swim && !live.climbing) {
      const o = stepTurnStop(turnStop.current, Math.min(dt, 0.05), heroMove(), live.yawRate || 0);
      root.current.rotation.x += o.pitch;
      root.current.rotation.z += o.bank;
      root.current.position.y -= o.dip;
      if (torso.current) torso.current.rotation.y += o.twist;
      if (lShin.current) lShin.current.rotation.x -= o.dip * 3;
      if (rShin.current) rShin.current.rotation.x -= o.dip * 3;
      live.turnStopFx = o;
    }
    // Run 42: the hero's contact shadow sits on the terrain (undo the body bob/drop/lean, tilt to the slope).
    if (hero && blob.current) {
      if (onTerrain) {
        const sx = gradX * Math.cos(live.yaw) - gradZ * Math.sin(live.yaw);
        const sz = gradX * Math.sin(live.yaw) + gradZ * Math.cos(live.yaw);
        blob.current.position.y = -(root.current.position.y + (standLift.current?.position.y ?? 0)) / 1.1 + 0.02 + Math.min(0.12, Math.hypot(sx, sz) * 0.04);
        blob.current.rotation.set(-root.current.rotation.x - Math.atan(sz), 0, -root.current.rotation.z + Math.atan(sx));
      } else {
        blob.current.position.y = -(standLift.current?.position.y ?? 0) / 1.1;
        blob.current.rotation.set(0, 0, 0);
      }
    }
  };
  // Run 379: while airborne (glide, jump, fall) the contact shadow is projected onto the ground
  // below and shrinks/fades with height, instead of sitting under the boots.
  const placeHeroShadow = () => {
    if (!hero || !blob.current) return;
    if (hang?.current || (hero && live.climbing === "cliff")) {
      // Run 419: a flat disc on a steep rock face reads as a floor under a hanging hero; no contact shadow while climbing.
      blob.current.visible = false;
      blob.current.scale.set(1, 1, 1);
      return;
    }
    const lift = standLift.current?.position.y ?? 0;
    const rootY = root.current?.position.y ?? 0;
    const bob = -(rootY + lift) / 1.1;
    // Run 554A (Kal t1603u): measure from this rig's own world spot (P1 or P2), and pin the shadow in WORLD space on
    // the ground under him, so a jump or backflip (the whole rig tips and lifts) never carries it up under his feet.
    const place = standLift.current?.parent ?? root.current?.parent?.parent ?? null;
    if (place) place.getWorldPosition(_shFeet);
    else _shFeet.set(live.x, live.y, live.z);
    const gy = heightAt(_shFeet.x, _shFeet.z);
    const airH = _shFeet.y - gy;
    const airborne = (!live.grounded || Boolean(live.hop)) && !live.mounted && !live.swim && !live.climbing && !live.house && airH > 0.12;
    const setOp = (op: number) => {
      blob.current!.traverse((o) => {
        const mat = (o as THREE.Mesh).material;
        if (mat && !Array.isArray(mat) && "opacity" in mat) (mat as THREE.MeshBasicMaterial).opacity = op;
      });
    };
    if (airborne) {
      const sh = heroShadow(gy, _shFeet.y);
      const par = blob.current.parent;
      if (par) {
        par.updateWorldMatrix(true, false);
        _shPos.set(_shFeet.x, sh.y, _shFeet.z);
        par.worldToLocal(_shPos);
        blob.current.position.copy(_shPos);
        par.getWorldQuaternion(_shQ);
        blob.current.quaternion.copy(_shQ.invert());
        par.getWorldScale(_shS);
        blob.current.scale.set(sh.scale / (_shS.x || 1), sh.scale / (_shS.y || 1), sh.scale / (_shS.z || 1));
      } else {
        blob.current.position.y = bob - airH / 1.1 + SHADOW_LIFT;
        blob.current.scale.setScalar(sh.scale);
      }
      setOp(sh.opacity);
      blob.current.visible = sh.visible;
      return;
    }
    blob.current.scale.set(1, 1, 1);
    setOp(0.32);
    blob.current.visible = true;
    const onTerrain = Boolean(
      live.grounded && !live.mounted && !live.swim && !live.climbing && !live.house && !live.dungeon && Math.abs(airH) < 0.06 && root.current,
    );
    if (onTerrain && root.current) {
      const gradX = (heightAt(live.x + 0.25, live.z) - heightAt(live.x - 0.25, live.z)) / 0.5;
      const gradZ = (heightAt(live.x, live.z + 0.25) - heightAt(live.x, live.z - 0.25)) / 0.5;
      const sx = gradX * Math.cos(live.yaw) - gradZ * Math.sin(live.yaw);
      const sz = gradX * Math.sin(live.yaw) + gradZ * Math.cos(live.yaw);
      blob.current.position.y = bob + 0.02 + Math.min(0.12, Math.hypot(sx, sz) * 0.04);
      blob.current.rotation.set(-root.current.rotation.x - Math.atan(sz), 0, -root.current.rotation.z + Math.atan(sx));
    } else {
      blob.current.position.y = -lift / 1.1;
      blob.current.rotation.set(0, 0, 0);
    }
  };
  // NUM-186: hand the normal animation its own pose back before it runs; the kneeling layer goes on last.
  const kneeCtx = useHeroLookCtx();
  const kneeHero = Boolean(hero && kneeCtx?.playerId !== "p2" && !kneeCtx?.plainLook);
  const kneeRoot = useRef<THREE.Group | null>(null);
  useEffect(() => {
    if (!kneeHero) return;
    const reset = (immediate: boolean) => {
      if (immediate) resetKneeRoot(kneeRoot.current);
      else restoreKneeRoot(kneeRoot.current);
    };
    const off = onKneePoseReset(reset);
    return () => {
      off();
      restoreKneeRoot(kneeRoot.current, true);
    };
  }, [kneeHero]);
  useFrame((st, dt) => {
    if (kneeHero) {
      if (kneeRoot.current && kneeRoot.current !== root.current) restoreKneeRoot(kneeRoot.current, true);
      kneeRoot.current = root.current;
      restoreKneeRoot(kneeRoot.current);
    }
    if (hero) riderSync.now = st.clock.elapsedTime;
    poseFrame(dt);
    if (hero && root.current) blendPose(dt);
    placeHeroShadow();
    if (hero && root.current) {
      if (live.swim && !act && isMainSwimHero(root.current)) { swimOwner.current = root.current; setSwimSplashRoot(root.current); }
      else setSwimSplashRoot(null, root.current);
    }
  });
  // Secondary motion (hero): the skirt and hair lag behind accelerations, swing out on turns and bounce on
  // landings, then settle on under-damped springs. Pure numbers on refs; no allocation.
  useFrame((_, dtRaw) => {
    if (!hero) return;
    const dt = Math.min(dtRaw, 0.05);
    if (dt <= 0) return;
    const q = sec.current;
    const sp = live.mounted ? 0 : live.speed;
    // Momentum: a change of speed kicks the cloth and hair the other way (a stop throws them forward).
    const dv = Math.max(-18, Math.min(18, sp - q.sp));
    q.sp = sp;
    const turn = Math.max(-6, Math.min(6, live.yawRate || 0));
    const swim = live.swim || live.mounted || live.climbing;
    // Landing: on the grounded edge after real air time, flare the skirt and bounce the hair.
    if (!live.grounded) q.air += dt;
    if (live.grounded && !q.wasG && q.air > 0.15 && !swim) { const k = Math.min(1, q.air / 0.6); q.vfl += 1.1 + 1.2 * k; q.vsx += 0.6 * k; q.vhx -= 0.9 + 0.8 * k; }
    if (live.grounded) q.air = 0;
    q.wasG = live.grounded;
    if (!swim) { q.vsx -= 0.1 * dv; q.vhx += 0.045 * dv; }
    // Targets: trail back with speed, swing forward on a stop (acc < 0), out on a turn (v x yaw rate).
    const tsx = swim ? 0 : secClamp(-0.006 * sp, 0.26);
    const tsz = swim ? 0 : secClamp(0.012 * turn * Math.abs(sp), 0.24);
    const tsy = swim ? 0 : secClamp(-0.05 * turn, 0.18);
    const thx = secClamp(-0.002 * sp, 0.09);
    const thz = secClamp(-0.005 * turn * Math.abs(sp), 0.08);
    q.vsx = secSpring(q.sx, q.vsx, tsx, 85, 8, dt); q.sx += q.vsx * dt;
    q.vsz = secSpring(q.sz, q.vsz, tsz, 85, 8, dt); q.sz += q.vsz * dt;
    q.vsy = secSpring(q.sy, q.vsy, tsy, 70, 8, dt); q.sy += q.vsy * dt;
    q.vfl = secSpring(q.fl, q.vfl, 0, 110, 7, dt); q.fl += q.vfl * dt;
    q.vhx = secSpring(q.hx, q.vhx, thx, 60, 6, dt); q.hx += q.vhx * dt;
    q.vhz = secSpring(q.hz, q.vhz, thz, 60, 6, dt); q.hz += q.vhz * dt;
    if (skirt.current) {
      // Run 102: a thigh swung forward (stride, sitting, riding) pushed straight through the longer skirt. The
      // forward thigh now lifts the skirt: it tips forward (+x swings the hem toward -z, the front) and flares a
      // little with the leg, as cloth would ride up over a knee. In the saddle the legs splay to the sides, so
      // there it only flares.
      const thigh = Math.max(0, lLeg.current ? lLeg.current.rotation.x : 0, rLeg.current ? rLeg.current.rotation.x : 0);
      // Run 106: climbing, one thigh is far forward while the other is back, so tipping the skirt forward pushed
      // the back thigh through it (up to 26 cm). On the wall it hangs straight and only flares (0.26), like the saddle.
      // Run 148 HERO_SIT_SKIRT (Payton): seated, the skirt front lies over the level thighs instead of the knees and
      // cream shorts poking through it.
      const lift = live.mounted || live.climbing ? 0 : live.sit ? 0.66 : Math.min(0.5, thigh * 0.34);
      skirt.current.rotation.set(q.sx + lift, q.sy, q.sz);
      // Run 105: flare 0.12 -> 0.155 per radian of thigh: seated thighs poked 1.6-1.9 cm through, now 0.8-1.0.
      const f = 1 + Math.max(-0.05, Math.min(0.14, q.fl)) + (live.mounted ? 0.2 : live.climbing ? 0.26 : live.sit ? 0.16 : Math.min(0.18, thigh * 0.155)); // HERO_SIT_SKIRT
      skirt.current.scale.set(f, live.sit ? 0.86 : 1 - (f - 1) * 0.35, f); // HERO_SIT_SKIRT: seated cloth bunches up on the lap
    }
    if (hairSwing.current) hairSwing.current.rotation.set(secClamp(q.hx, 0.12), 0, secClamp(q.hz, 0.1));
    live.hemLag = Math.hypot(q.sx, q.sz, q.sy) + Math.abs(q.fl);
    live.hairLag = Math.hypot(q.hx, q.hz);
  });

  // Motion polish: the pose code above snaps joints straight to their targets. Ease every joint toward
  // its target so stance changes blend, then layer a little life on the head (idle glances, and staying
  // level against the torso's twist while walking). Reads the pose without changing what it means.
  const _rootV = useMemo(() => new THREE.Vector4(), []);
  const spearWrist = useMemo(() => ({ active: false, l: new THREE.Quaternion(), r: new THREE.Quaternion(), rig: createSpearRig() }), []);
  const eased = useRef(new Map<THREE.Object3D, { shown: THREE.Quaternion; target: THREE.Quaternion; written: THREE.Quaternion; pre?: THREE.Quaternion }>());
  // The hero's root (body lean, turn and hip height) was never eased, so leaving a swing, a spin or the
  // item pose snapped the whole body. Ease it too; yaw takes the short way round and follows a spin 1:1.
  const rootE = useRef<{ s: THREE.Vector4; t: THREE.Vector4; w: THREE.Vector4 } | null>(null);
  const listenYaw = useRef(0);
  // Run 32e: talking-body cues (sad shoulder drop, nervous glance) and the hero's small victory pump.
  const sadAmt = useRef(0);
  const armBase = useRef<[number, number] | null>(null);
  const startleT = useRef(0);
  const cheerN = useRef(0); // Run 148 NPC_REACT
  const duckT = useRef(0); // Run 148 NPC_DUCK
  const lookHold = useRef(0);
  const headAdd = useRef(new THREE.Vector3());
  const lookSeed = useMemo(() => (look.hair?.length ?? 3) * 1.7 + (look.tunic?.charCodeAt(2) ?? 0) * 0.13, [look.hair, look.tunic]);
  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const snappy = Boolean(hero && (live.rolling || live.spinning || live.knock || live.hop?.kind === "back" || live.flipLand >= 0)); // Run 177 BACKFLIP_REAL: the flip's limbs keep up
    const striking = Boolean(hero && live.swinging);
    // Run 108: striking eased at 14, so the shown blade crossed the front ~150 ms after the button and never got
    // past ~75% of its follow-through before the recovery pulled it back. 22: front at ~134 ms, full arc.
    // Run 148 HERO_SNAP: OoT-style snappier hero joints (16 -> 22 base, 22 -> 28 striking); villagers keep 16.
    const k = 1 - Math.exp(-dt * (snappy ? 36 : striking ? (hero ? 28 : 22) : hero ? 22 : 16));
    // Run 105: on touchdown the legs leave the air tuck (shins folded back, toes pointing down) fast, so the boots
    // are under him by the time the squash lands instead of toe-first in the ground for three or four frames.
    const kLeg = hero && live.grounded && live.landSquash > 0.05 ? 1 - Math.exp(-dt * 40) : k;
    const r = root.current;
    if (hero && r) {
      const cur = _rootV.set(r.rotation.x, r.rotation.y, r.rotation.z, r.position.y);
      let e = rootE.current;
      if (!e) {
        e = { s: cur.clone(), t: cur.clone(), w: cur.clone() };
        rootE.current = e;
      } else {
        if (!cur.equals(e.w)) e.t.copy(cur);
        const kr = 1 - Math.exp(-dt * (striking ? 38 : 28));
        const kp = 1 - Math.exp(-dt * 40);
        e.s.x += (e.t.x - e.s.x) * kr;
        e.s.z += (e.t.z - e.s.z) * kr;
        if (live.spinning) e.s.y = e.t.y;
        else {
          let d = e.t.y - e.s.y;
          d = d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;
          e.s.y += d * kr;
        }
        e.s.w += (e.t.w - e.s.w) * kp;
        r.rotation.set(e.s.x, e.s.y, e.s.z);
        r.position.y = e.s.w;
        e.w.set(r.rotation.x, r.rotation.y, r.rotation.z, r.position.y);
      }
    }
    for (const ref of [torso, lArm, rArm, lFore, rFore, lLeg, rLeg, lShin, rShin, head]) {
      const obj = ref.current;
      if (!obj) continue;
      let j = eased.current.get(obj);
      if (!j) {
        j = { shown: obj.quaternion.clone(), target: obj.quaternion.clone(), written: obj.quaternion.clone() };
        eased.current.set(obj, j);
        continue;
      }
      // Run 50: "unchanged" within float noise (blendPose's Euler round trip nudges the quaternion ~1e-16). The head
      // is compared with its pre-look pose, which poseFrame restores before the pose code runs (see headPreLook).
      if (Math.abs(obj.quaternion.dot(j.pre ?? j.written)) < 1 - 1e-9) j.target.copy(obj.quaternion);
      j.shown.slerp(j.target, ref === lLeg || ref === rLeg || ref === lShin || ref === rShin ? kLeg : k);
      obj.quaternion.copy(j.shown);
      if (ref === head) {
        const moving = hero ? heroMove() > 0.4 : Boolean(gait?.current);
        const busy = Boolean(act) || Boolean(talking) || (hero && (live.swinging || live.ocarina || Boolean(live.getItem) || live.bed));
        const t = clock.elapsedTime + lookSeed;
        const calm = moving || busy ? 0 : 1;
        // Slow glances left and right with the odd tilt; none while walking, talking or fighting.
        const glance = hero ? live.glance : 0;
        if (hero && live.glance > 0) live.glance = Math.max(0, live.glance - dt);
        const back = glance > 0 ? Math.sin((1 - glance / 0.9) * Math.PI) * 1.35 : 0;
        // The head leads a turn a little (looks where the body is about to go).
        const turnLead = hero && !live.mounted ? Math.max(-0.32, Math.min(0.32, live.yawRate * 0.07)) : 0;
        const yaw = (hero && !busy && !live.swim ? heroGaze.a : 0) + calm * (hero && heroGaze.target ? 0.3 : 1) * (Math.sin(t * 0.37) * 0.2 + Math.sin(t * 0.91 + 1.3) * 0.08) - (torso.current ? torso.current.rotation.y * 0.7 : 0) + back + turnLead;
        // Run 32c: villagers standing near a conversation turn their head toward whoever is speaking (the
        // hero when the villager talks, the villager when the hero does: both are a few metres apart anyway,
        // so look at the nearer of the pair). Eased, capped at ~40°, never while walking.
        let listen = 0;
        if (!hero && moodId && !moving && live.talking && live.talkNpc && live.talkNpc !== moodId && r) {
          const me = live.npcPos[moodId];
          const spk = live.npcPos[live.talkNpc];
          if (me && spk && Math.hypot(spk.x - me.x, spk.z - me.z) < 5.5) {
            const tx = (spk.x + live.x) * 0.5, tz = (spk.z + live.z) * 0.5;
            r.getWorldQuaternion(_listenQ);
            _lookE.setFromQuaternion(_listenQ, "YXZ");
            const want = Math.atan2(-(tx - me.x), -(tz - me.z)) - _lookE.y;
            listen = Math.max(-0.7, Math.min(0.7, Math.atan2(Math.sin(want), Math.cos(want))));
          }
        } else if (!hero && moodId && !moving && !live.talking && r) {
          // Run 50: react on approach. A standing villager turns their head to the hero walking up (within
          // ~3.6 m), only with a clear line of sight, and lets go once the hero leaves.
          const me = live.npcPos[moodId];
          const dh = me ? Math.hypot(live.x - me.x, live.z - me.z) : 99;
          // Run 148: a hero running past within 6 m gets a quick look that follows him for a second after.
          if (me && Math.abs(live.speed) > 4 && dh < 6) lookHold.current = 1.1;
          lookHold.current = Math.max(0, lookHold.current - dt);
          if (me && (dh < 3.6 || (lookHold.current > 0 && dh < 10)) && sightClear(me.x, me.z, live.x, live.z)) {
            r.getWorldQuaternion(_listenQ);
            _lookE.setFromQuaternion(_listenQ, "YXZ");
            const want = Math.atan2(-(live.x - me.x), -(live.z - me.z)) - _lookE.y;
            listen = Math.max(-0.7, Math.min(0.7, Math.atan2(Math.sin(want), Math.cos(want))));
          }
        }
        listenYaw.current += (listen - listenYaw.current) * (1 - Math.exp(-dt * (lookHold.current > 0 ? 9 : 3)));
        if (!hero && moodId) live.npcListen[moodId] = listenYaw.current;
        // Run 32e: the speaker's line also moves the body a little. Sad: head and shoulders sink. Worried
        // ("nervous"): a quick glance off to the side every couple of seconds, then back.
        const said = !hero && moodId && live.talking && live.talkNpc === moodId ? lineExpr(live.talkLine) : null;
        sadAmt.current += ((said === "sad" || said === "forced" ? 1 : 0) - sadAmt.current) * (1 - Math.exp(-dt * 2.5));
        const nerv = said === "worried" ? Math.pow(Math.max(0, Math.sin(t * 1.9)), 8) * 0.42 * (Math.sin(t * 0.7) > 0 ? 1 : -1) : 0;
        if (moodId) live.npcBody[moodId] = { sad: sadAmt.current, nerv };
        const cheer = hero && live.cheerT > 0 ? Math.sin((1 - live.cheerT / 0.9) * Math.PI) : 0;
        const pitch = calm * Math.sin(t * 0.53 + 0.7) * 0.05 + sadAmt.current * 0.16 - cheer * 0.12;
        const roll = calm * Math.sin(t * 0.29 + 2.1) * 0.04;
        _lookE.set(pitch + headAdd.current.x, yaw + listenYaw.current + nerv + headAdd.current.y, roll + headAdd.current.z);
        _lookQ.setFromEuler(_lookE);
        (j.pre ??= new THREE.Quaternion()).copy(obj.quaternion);
        obj.quaternion.multiply(_lookQ);
      }
      j.written.copy(obj.quaternion);
    }
    // Run 32e: sad shoulders drop a touch; after a big find the hero gives one small fist pump.
    if (lArm.current && rArm.current) {
      if (!armBase.current) armBase.current = [lArm.current.position.y, rArm.current.position.y];
      const drop = sadAmt.current * 0.03;
      lArm.current.position.y = armBase.current[0] - drop;
      rArm.current.position.y = armBase.current[1] - drop;
      // Run 98: the pump was written with the old sign (negative pitch is BACKWARD on this rig), so the fist, and
      // the axe in it, swung back behind the hero. Now it comes up in front. It waits until the hands are out of
      // the chest (dismissing the item card mid-reach used to start it there).
      if (hero && live.cheerT > 0 && !chestPosing()) {
        const c = Math.sin((1 - live.cheerT / 0.9) * Math.PI);
        live.cheerT = Math.max(0, live.cheerT - dt);
        _lookE.set(1.25 * c, 0, -0.25 * c);
        _lookQ.setFromEuler(_lookE);
        rArm.current.quaternion.multiply(_lookQ);
        if (rFore.current) {
          _lookE.set(1.1 * c, 0, 0);
          _lookQ.setFromEuler(_lookE);
          rFore.current.quaternion.multiply(_lookQ);
        }
      }
    }
    // Run 420 CUTSCENES: story cutscenes can hold his right hand up in front of him (looking at the glowing Spark mark).
    // Absolute pose (set, not multiplied), so holding it for seconds never compounds.
    if (hero && live.storyHand > 0.01 && rArm.current) {
      const k = Math.min(1, live.storyHand);
      // Positive pitch brings the arm up IN FRONT on this rig (Run 98 note above).
      rArm.current.rotation.set(1.15 * k - 0.4 * (1 - k), -0.35 * k, -0.2 * k);
      if (rFore.current) rFore.current.rotation.set(0.95 * k, 0, 0);
    }
    // Run 148: head offsets from the fidget/startle go through the head-look euler next frame (multiplying the head
    // quaternion here compounded every frame, since the eased head keeps what it was given: heads spun into the body).
    headAdd.current.set(0, 0, 0);
    // Run 148 NPC_STARTLE: a roll (or a sprint) right past a standing villager makes them jump: lean back, hands up,
    // then settle. Runs past within ~6 m also pull their head round (see the approach look above).
    if (!hero && moodId && !talking && !sitPose?.current && lArm.current && rArm.current) {
      const me = live.npcPos[moodId];
      const d = me ? Math.hypot(live.x - me.x, live.z - me.z) : 99;
      // Run 161 SHIRT_OFF: a remark about the bare-chested hero (shirtReact.ts) makes them jump and gasp.
      if (live.npcPoke[moodId]) { delete live.npcPoke[moodId]; if (startleT.current <= 0 && duckT.current <= 0) startleT.current = 0.75; }
      if (startleT.current <= 0 && d < 1.9 && (live.rolling || live.sprinting || Math.abs(live.speed) > 6.5) && !live.mounted) startleT.current = 0.75;
      // Run 148 NPC_REACT: a sword swing close by makes them flinch the same way.
      if (startleT.current <= 0 && duckT.current <= 0 && d < 2.8 && live.swinging && !live.mounted) startleT.current = 0.75;
      // ...and when the hero celebrates a find nearby, villagers within 10 m cheer with him: both arms up, a hop.
      if (live.cheerT > 0.5 && d < 10 && cheerN.current <= 0 && startleT.current <= 0 && duckT.current <= 0) cheerN.current = 1.3;
      if (cheerN.current > 0) {
        cheerN.current = Math.max(0, cheerN.current - dt);
        const u = 1 - cheerN.current / 1.3;
        const w = Math.sin(Math.min(1, u * 5) * Math.PI * 0.5) * Math.min(1, (1 - u) * 4);
        const pump = Math.abs(Math.sin(u * Math.PI * 4));
        headAdd.current.x += 0.25 * w;
        npcHop[moodId] = pump * 0.12 * w;
        _lookE.set((3.05 + pump * 0.2) * w, 0, 0.22 * w);
        _lookQ.setFromEuler(_lookE);
        lArm.current.quaternion.multiply(_lookQ);
        _lookE.set((3.05 + pump * 0.2) * w, 0, -0.22 * w);
        _lookQ.setFromEuler(_lookE);
        rArm.current.quaternion.multiply(_lookQ);
      }
      // Run 148 NPC_DUCK: a thrown hen coming down within ~1.8 m: duck and cover (crouch, arms over the head), then
      // by temperament (from the id) either shake a fist at the hero or double over laughing.
      if (me && duckT.current <= 0 && live.throws.some((t) => t.kind === "cucco" && !t.broken && t.vy < 0 && Math.hypot(t.x - me.x, t.z - me.z) < 1.8)) {
        duckT.current = 2.4;
        cheerN.current = 0;
        startleT.current = 0;
      }
      if (duckT.current > 0) {
        duckT.current = Math.max(0, duckT.current - dt);
        const t = 2.4 - duckT.current;
        const lr = (moodId.charCodeAt(0) + moodId.length) % 2 === 0; // true: laugh, false: fist
        const dw = Math.min(1, t / 0.15) * (t < 0.8 ? 1 : Math.max(0, 1 - (t - 0.8) / 0.25));
        const rw = t < 0.8 ? 0 : Math.min(1, (t - 0.8) / 0.25) * Math.min(1, duckT.current / 0.3);
        npcHop[moodId] = -0.22 * dw + (lr ? Math.abs(Math.sin(t * 11)) * 0.075 * rw : 0);
        headAdd.current.x += -0.5 * dw + (lr ? 0.45 + Math.sin(t * 11) * 0.15 : 0.05) * rw;
        // The fist goes up on the left arm, out to the side so it clears the head, and shakes.
        const fl = !lr; // always the left: staffs, spears and tools ride in the right hand
        const fist = lr ? 0 : rw;
        const shake = Math.sin(t * 18) * 0.35;
        // Laughing: both hands come in onto the belly (upper arms forward and in, forearms folded across).
        const lg = lr ? rw : 0;
        _lookE.set(2.9 * dw + (fl ? 2.7 * fist : 0) - 0.55 * lg, 0, 0.5 * dw + (fl ? (0.6 + shake) * fist : 0) - 0.2 * lg);
        _lookQ.setFromEuler(_lookE);
        lArm.current.quaternion.multiply(_lookQ);
        _lookE.set(2.9 * dw + (fl ? 0 : 2.7 * fist) - 0.55 * lg, 0, -0.5 * dw + (fl ? 0 : (-0.3 - shake) * fist) + 0.2 * lg);
        _lookQ.setFromEuler(_lookE);
        rArm.current.quaternion.multiply(_lookQ);
        if (lFore.current && rFore.current) {
          _lookE.set(1.9 * dw + (lr ? 0 : fl ? (1.4 + shake) * fist : 0), lr ? 1.2 * rw : 0, lr ? -0.9 * rw : 0);
          _lookQ.setFromEuler(_lookE);
          lFore.current.quaternion.multiply(_lookQ);
          _lookE.set(1.9 * dw + (lr ? 0 : fl ? 0 : (1.4 + shake) * fist), lr ? -1.2 * rw : 0, lr ? 0.9 * rw : 0);
          _lookQ.setFromEuler(_lookE);
          rFore.current.quaternion.multiply(_lookQ);
        }
        if (!lr) headAdd.current.x -= 0.12 * rw; // glare down the arm
        // QA: window.__qaArm = id publishes that villager's arm directions (world y of each arm's down axis; 1 = straight up).
        const qa = typeof window !== "undefined" ? (window as unknown as { __qaArm?: string; __qaArmOut?: unknown[] }) : null;
        if (qa && qa.__qaArm === moodId) {
          const up = (o: THREE.Object3D) => { o.updateWorldMatrix(true, false); return new THREE.Vector3(0, -1, 0).transformDirection(o.matrixWorld).y; };
          (qa.__qaArmOut ??= []).push([+t.toFixed(2), +up(lArm.current).toFixed(2), +up(rArm.current).toFixed(2)]);
        }
      }
      if (startleT.current <= 0 && cheerN.current <= 0 && duckT.current <= 0) npcHop[moodId] = 0;
      // Run 148 NPC_MOUTHS: publish the reaction for the face (heroes.tsx pickFace).
      {
        const dt2 = 2.4 - duckT.current;
        const lr2 = (moodId.charCodeAt(0) + moodId.length) % 2 === 0;
        const r = duckT.current > 0 ? (dt2 < 0.85 ? "duck" : lr2 ? "grin" : "shout") : startleT.current > 0 ? "o" : cheerN.current > 0 ? "grin" : "";
        if (r) live.npcReact[moodId] = r;
        else if (live.npcReact[moodId]) delete live.npcReact[moodId];
      }
      if (startleT.current > 0) {
        startleT.current = Math.max(0, startleT.current - dt);
        const u = 1 - startleT.current / 0.75;
        const w = Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * (1 - u * u);
        headAdd.current.x += 0.35 * w; // chin up and back (+x is chin up)
        headAdd.current.z += 0.12 * w;
        npcHop[moodId] = Math.max(0, Math.sin(Math.min(1, u * 2) * Math.PI)) * 0.14;
        // NUM-122: while the scared / startled reaction shows, the body pose already holds the defensive arms.
        const defending = isDefending(moodId);
        if (!defending) {
        _lookE.set(2.3 * w, 0, 0.6 * w);
        _lookQ.setFromEuler(_lookE);
        lArm.current.quaternion.multiply(_lookQ);
        _lookE.set(2.3 * w, 0, -0.6 * w);
        _lookQ.setFromEuler(_lookE);
        rArm.current.quaternion.multiply(_lookQ);
        if (lFore.current && rFore.current) {
          _lookE.set(1.5 * w, 0, 0);
          _lookQ.setFromEuler(_lookE);
          lFore.current.quaternion.multiply(_lookQ);
          rFore.current.quaternion.multiply(_lookQ);
        }
        }
      }
    }
    // Run 148 NPC_FIDGET: a standing villager does a small idle gesture every ~8-12 s (own rhythm from its id):
    // scratch the head, stretch, hands on hips, or shift the weight and look about. Never walking, talking or sat.
    if (!hero && moodId && !act && !talking && !gait?.current && !sitPose?.current && lArm.current && rArm.current) {
      const legBent = Math.abs(lLeg.current?.rotation.x ?? 0) > 0.3 || Math.abs(rLeg.current?.rotation.x ?? 0) > 0.3;
      const per = 8 + seed.tempo * 4;
      const tt = clock.elapsedTime + seed.phase * 3;
      const n = Math.floor(tt / per);
      const u = tt - n * per;
      const dur = 2.6;
      const w = legBent || u > dur ? 0 : Math.sin(Math.min(1, u / 0.55) * Math.PI * 0.5) * Math.min(1, (dur - u) / 0.6);
      if (w > 0.001) {
        const kind = (n * 7 + Math.floor(seed.phase * 10)) % 4;
        const rot = (o: THREE.Object3D | null, x: number, y: number, z: number) => {
          if (!o) return;
          _lookE.set(x * w, y * w, z * w);
          _lookQ.setFromEuler(_lookE);
          o.quaternion.multiply(_lookQ);
        };
        if (kind === 0) {
          const sc = Math.sin(u * 13) * 0.12;
          rot(rArm.current, 2.5 + sc, 0, -0.35);
          rot(rFore.current, 1.5, 0, 0);
          headAdd.current.set(-0.05 * w, 0, -0.12 * w);
        } else if (kind === 1) {
          rot(lArm.current, 2.8, 0, 0.25);
          rot(rArm.current, 2.8, 0, -0.25);
          headAdd.current.set(0.22 * w, 0, 0);
        } else if (kind === 2) {
          rot(lArm.current, 0.25, 0, 0.55);
          rot(rArm.current, 0.25, 0, -0.55);
          rot(lFore.current, 1.35, 0.5, 0);
          rot(rFore.current, 1.35, -0.5, 0);
        } else {
          const lr = Math.sin(u * 2.4);
          headAdd.current.set(0, lr * 0.7 * w, 0);
          rot(lArm.current, 0, 0, 0.08);
        }
      }
    }
    // Run 148 ARM_SYNC: the startle / fidget / pump offsets above are multiplied onto the eased arms after they were
    // recorded as written. Where the pose code does not rewrite a joint every frame (props, held poses), the next
    // frame took the offset arm for a new pose target, so offsets compounded and the arm stuck (Fern's sat at -1.15).
    // Recording the offset result as written keeps the target on the real pose.
    for (const o of [lArm.current, rArm.current, lFore.current, rFore.current]) {
      const j = o ? eased.current.get(o) : undefined;
      if (o && j) j.written.copy(o.quaternion);
    }
    if (hero) {
      // Publish the rider's hands (hero-group local) for the reins. Local to the hero group, so the horse can
      // place them with this frame's position and yaw and they never trail a frame behind at a gallop.
      let ok = false;
      if (live.mounted && lHand.current && rFore.current) {
        let top: THREE.Object3D | null = root.current;
        while (top && !top.userData.heroRoot) top = top.parent;
        if (top) {
          lHand.current.updateWorldMatrix(true, false);
          _handV.setFromMatrixPosition(lHand.current.matrixWorld);
          top.worldToLocal(_handV);
          live.reinHands[0] = _handV.x;
          live.reinHands[1] = _handV.y;
          live.reinHands[2] = _handV.z;
          rFore.current.updateWorldMatrix(true, false);
          _handV.set(-0.006, -0.262, 0.035).applyMatrix4(rFore.current.matrixWorld);
          top.worldToLocal(_handV);
          live.reinHands[3] = _handV.x;
          live.reinHands[4] = _handV.y;
          live.reinHands[5] = _handV.z;
          ok = Number.isFinite(_handV.x) && Number.isFinite(live.reinHands[0]!);
        }
      }
      live.reinOk = ok;
    }
  });
  // Run 121: soles never below the ground on a landing. Easing out of the air tuck, the shins swing past the
  // thighs for a frame or two (toes down) while the squash drops the body: a short hop dipped the boots 4.6 cm
  // into the grass. While landing, lift the body by however far the lowest sole is under where it stands still.
  useFrame(() => {
    // Run 147x: also while moving on foot (a planted stride dipped the soles up to 15 cm on flat grass).
    if (kneeHero && (heroKneeActive() || heroKneeTransition(root.current))) return;
    if (!hero || !root.current || !lLeg.current || !rLeg.current || (live.landSquash <= 0.01 && Math.abs(live.groundSpeed ?? 0) < 0.3)) return;
    if (!live.grounded || live.mounted || live.swim || live.climbing || live.crouch || live.sit || live.bed || live.passedOut || act) return;
    const hc = heightAt(live.x, live.z);
    const onTerrain = Math.abs(live.y - hc) < 0.06;
    let worst = Infinity;
    for (const leg of [lLeg.current, rLeg.current]) {
      leg.updateWorldMatrix(true, true);
      let low = Infinity;
      let lx = 0;
      let lz = 0;
      leg.traverse((q) => {
        const m = q as THREE.Mesh;
        if (!m.isMesh || !m.visible) return;
        // Real vertices (the box corners of a tilted boot sit up to 1.5 cm off its lowest point); landing frames only.
        const pos = m.geometry.attributes.position;
        for (let c = 0; c < pos.count; c++) {
          _soleV.fromBufferAttribute(pos, c).applyMatrix4(m.matrixWorld);
          if (_soleV.y < low) {
            low = _soleV.y;
            lx = _soleV.x;
            lz = _soleV.z;
          }
        }
      });
      // The hero's own floor plus the slope under that foot (heightAt can sit a few cm off live.y even on terrain).
      const ground = live.y + (onTerrain ? heightAt(lx, lz) - hc : 0);
      worst = Math.min(worst, low - ground);
    }
    // Standing still the lowest sole vertex is 22.3 cm under live.y on this rig (hero scale 1.1, measured on flat
    // grass); learning it at runtime picked up warp/house frames (-2.2 m) and the idle weight shift (-0.9 cm).
    const sink = HERO_SOLE_REST + (standLift.current?.position.y ?? 0) - worst; // Run 147x: rest moves up with the stand lift
    if (import.meta.env.DEV) (window as unknown as { __sole?: number[] }).__sole = [HERO_SOLE_REST, worst, sink];
    if (sink > 0.002 && root.current.parent) {
      root.current.parent.getWorldScale(_soleS);
      root.current.position.y += sink / (_soleS.y || 1);
      root.current.updateMatrixWorld(true);
      const e = rootE.current;
      if (e) e.w.w = root.current.position.y;
    }
  });

  useEffect(() => () => { if (swimOwner.current) setSwimSplashRoot(null, swimOwner.current); }, []);

  // The controller can change its floor as the hero crosses the swimming boundary. Keep that change visual-only,
  // and ease the displayed body over it; live.y and the movement rules stay as they are.
  const swimMove = useRef({ init: false, swim: false, x: 0, y: 0, z: 0, window: 0, offset: 0 });
  const swimMoveV = useMemo(() => new THREE.Vector3(), []);
  const swimMoveScale = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dtRaw) => {
    const r = root.current;
    const place = standLift.current?.parent ?? r?.parent;
    if (!hero || !r || !place) return;
    const s = swimMove.current;
    place.getWorldPosition(swimMoveV);
    const swimming = Boolean(live.swim);
    if (s.init && s.swim !== swimming) s.window = 0.12;
    if (s.init && s.window > 0) {
      const dy = swimMoveV.y - s.y;
      const horizontal = Math.hypot(swimMoveV.x - s.x, swimMoveV.z - s.z);
      if (horizontal < 1.5 && Math.abs(dy) > 0.18 && Math.abs(dy) < 1.8) {
        s.offset -= dy;
      } else s.offset *= Math.exp(-Math.min(dtRaw, 0.05) * 12);
      s.window -= dtRaw;
    } else {
      s.offset *= Math.exp(-Math.min(dtRaw, 0.05) * 12);
    }
    if (Math.abs(s.offset) < 0.0005) s.offset = 0;
    if (s.offset) r.position.y += s.offset / (r.parent?.getWorldScale(swimMoveScale).y || 1);
    s.init = true; s.swim = swimming;
    s.x = swimMoveV.x; s.y = swimMoveV.y; s.z = swimMoveV.z;
  });
  // NUM-240: the jump itself is never delayed; only the arms show a very short wind-up.
  const jumpArms = useRef(createJumpArms());
  useFrame((_, dtRaw) => {
    if (!hero || !root.current || !torso.current) return;
    const flurry = kneeCtx?.playerId === "p2" ? spearFlurryP2 : spearFlurry;
    const knee = Boolean(kneeHero && (heroKneeActive() || heroKneeTransition(root.current)));
    const h = live.holding;
    const heldTool = !live.itemsAway && (h === "bow" || h === "hook" || h === "pole" || h === "bomb" || h === "bottle");
    const blocked = Boolean(
      act || live.charView || knee || live.swim || live.climbing || live.ledge || hang?.current ||
      live.mounted || live.wildRide >= 0 || live.mountT > 0 || live.dismountT > 0 || live.dragonRide ||
      live.zipping || live.gliding || live.rolling || live.passedOut || live.reviveT > 0 ||
      live.knock || live.hurtT > 0 || live.swinging || live.charging || live.spinning || live.jumpAtk ||
      flurry.phase !== "idle" || live.shieldUp || live.shieldKneel ||
      live.heldRock || live.heldWood || live.carry || live.ocarina || live.bombCarry || live.potHeld ||
      live.storyHand > 0.01 || live.cheerT > 0 || live.getItem || live.titlePose || live.bigDaddy ||
      live.sit || live.bed || sitPose?.current || sleep?.current || live.talking ||
      live.hop?.kind === "back" || live.flipLand >= 0 || live.qaFlip != null ||
      live.sled || live.raft >= 0 || live.pigRide > 0 || live.balloonRide || live.lavaSink ||
      live.dashCast || live.sparkCast || live.lightCast || live.growCast || live.dizzyT > 0 ||
      drawAnim.current || heldTool
    );
    const leapBase = Boolean(live.leap);
    const j = stepJumpArms(jumpArms.current, {
      dt: dtRaw, grounded: live.grounded, airVy: live.airVy, jumpStretch: live.jumpStretch,
      blocked: blocked || (leapBase && live.grounded),
      crouch: live.grounded && live.crouch && !leapBase,
      paused: live.paused,
    });
    root.current.userData.jumpArmsW = j.weight;
    root.current.userData.jumpArmsPhase = j.phase;
    if (j.weight <= 0) return;

    const changed: THREE.Object3D[] = [];
    if (j.phase === "windup") {
      // A quick visual dip; physics has already started the jump.
      torso.current.rotation.x -= 0.18;
      changed.push(torso.current);
      for (const [leg, shin] of [[lLeg.current, lShin.current], [rLeg.current, rShin.current]] as const) {
        if (leg) { leg.rotation.x = 0.48; changed.push(leg); }
        if (shin) { shin.rotation.x = -0.96; changed.push(shin); }
      }
    }
    applyJumpArms(j, {
      root: root.current, torso: torso.current,
      arms: [lArm.current, rArm.current], fores: [lFore.current, rFore.current],
    });
    for (const o of [lArm.current, rArm.current, lFore.current, rFore.current]) if (o) changed.push(o);
    for (const o of changed) {
      const e = eased.current.get(o);
      if (e) {
        e.shown.copy(o.quaternion);
        e.written.copy(o.quaternion);
      }
    }
  });

  // NUM-233: two-handed spear grip, applied after the eased animation layers.
  useFrame(() => {
    const b = blade.current;
    if (!hero || !b) return;
    const knee = Boolean(kneeHero && (heroKneeActive() || heroKneeTransition(root.current)));
    const jumpFree = Boolean(root.current && Number(root.current.userData.jumpArmsW ?? 0) > 0 &&
      (kneeCtx?.playerId === "p2" ? spearFlurryP2 : spearFlurry).phase === "idle");
    const on = Boolean(
      !jumpFree && isHeldSpear(b) && b.visible && live.holding === "sword" && root.current && torso.current &&
      !act && !drawAnim.current && !knee && !hang?.current && !sleep && !sitPose &&
      !live.mounted && !(live.wildRide >= 0) && !live.zipping && !live.rolling && !live.swim &&
      !live.climbing && !live.shieldUp && !live.spinning && !live.gliding && !live.passedOut &&
      !live.knock && !live.heldRock && !live.heldWood && !live.carry && !(live.storyHand > 0.01) &&
      !live.titlePose && !(live.dizzyT > 0) && !live.bigDaddy
    );
    const myFlurry = kneeCtx?.playerId === "p2" ? spearFlurryP2 : spearFlurry;
    const tired = Boolean(
      myFlurry.phase === "breath" && root.current && torso.current && !act && !knee && !live.mounted &&
      !live.rolling && !live.swim && !live.climbing && !live.passedOut && !live.knock
    );
    b.userData.spearTired = tired;
    b.userData.spearPose = on && !tired;
    const stab = on && live.swinging && !live.spinning ? stabCurve(live.swingU) : null;
    const drawnBack = on && myFlurry.phase === "charge" && !live.swinging;
    b.userData.spearThrust = drawnBack ? -1 : stab ? stab.thrust : 0;
    b.userData.spearLevel = drawnBack ? 1 : stab ? stab.level : 0;
    if (live.swinging && (!b.userData.meleeSwinging || live.swingU < Number(b.userData.trailU ?? 0))) {
      b.userData.trailSeq = Number(b.userData.trailSeq ?? 0) + 1;
    }
    b.userData.trailU = live.swingU;
    b.userData.meleeSwinging = live.swinging;
    if ((!on && !tired) || !root.current || !torso.current) return;
    // The default hero's visible rig sets the final pose on its own joints and the shared blade.
    if (b.parent !== rHand.current) return;
    if (!lArm.current || !lFore.current || !lHand.current || !rArm.current || !rFore.current || !rHand.current) return;
    spearWrist.l.copy(lHand.current.quaternion);
    spearWrist.r.copy(rHand.current.quaternion);
    spearWrist.active = true;
    const rig = spearWrist.rig;
    rig.facing = root.current.parent ?? root.current;
    rig.torso = torso.current;
    rig.blade = b;
    rig.left.arm = lArm.current;
    rig.left.fore = lFore.current;
    rig.left.hand = lHand.current;
    rig.left.grip = lHand.current;
    rig.left.center ??= new THREE.Vector3(0.006, -0.055, -0.02);
    rig.right.arm = rArm.current;
    rig.right.fore = rFore.current;
    rig.right.hand = rHand.current;
    rig.right.grip = b;
    if (tired) {
      if (lShin.current && rShin.current) applyTiredPose(rig, lShin.current, rShin.current);
    } else applySpearPose(rig, b.userData.spearThrust as number, b.userData.spearLevel as number);
    for (const o of [lArm.current, lFore.current, rArm.current, rFore.current]) {
      const j = eased.current.get(o);
      if (j) {
        j.shown.copy(o.quaternion);
        j.written.copy(o.quaternion);
      }
    }
  });

  // NUM-186 KNEE BALL: last animation step, after every other layer has set the hero's joints.
  useFrame((st, dt) => {
    if (!kneeHero || !root.current || (!heroKneeActive() && !heroKneeTransition(root.current))) return;
    kneeRoot.current = root.current;
    const refs: HeroKneeRefs = { root, torso, head, lArm, rArm, lFore, rFore, lHand, rHand, lLeg, rLeg, lShin, rShin, lBoot, rBoot, chest, blob };
    applyHeroKnee(refs, [blade, axe, bow, nocked, strA, strB, sling, boom, bomb, poleG, bottleG, hookG, shield, shieldUpG, sheath, flute, rockG], poseKneel as unknown as KneePoser, st.clock.elapsedTime, dt);
  });

  if (hero) return <AuthoredHeroPart refs={{ standLift, root, bodyLift, torso, chest, blob, head, hairSwing, lArm, rArm, lFore, rFore, lHand, rHand, lLeg, rLeg, lShin, rShin, lBoot, rBoot, blade }} legacy={{ axe, bow, nocked, strA, strB, sling, boom, bomb, pole: poleG, bottle: bottleG, hook: hookG, shield, shieldUp: shieldUpG, sheath, flute, rock: rockG, bottleIn }} />;
  return (
    <group ref={standLift} userData={{ noCamHit: true, noCamFade: true }}> {/* Run 452 (Payton t1304u): camera fade never fades villagers */}
    <group ref={root} scale={folk ? [1, 1, 1] : [kid ? KID_WIDE * sized * (look.wide ?? 1) : hero ? 1.1 : sized * bodyWide, kid ? KID_TALL * sized : hero ? 1.1 : sized, kid ? KID_WIDE * sized * (look.wide ?? 1) : hero ? 1.1 : sized * (bodyWide * 0.92 + 0.08)]} rotation={[look.stoop ?? 0, 0, 0]}>
        {hero ? <HurricaneSpinFx /> : null}
      <group ref={blob} userData={{ folkSkip: true }}>
        <GroundBlob radius={hero ? 0.5 : 0.4} opacity={0.32} y={0.02} />
      </group>
      {/* Kids: shorter legs (the whole body drops by what the legs lost), narrower build, a head that's only a
          little big for the body. Not a shrunken adult. */}
      <group ref={bodyLift} position={[0, BODY_LIFT - (kid ? KID_DROP : 0), 0]}>
      {folk ? (
        <FolkRig spec={folk} refs={{ root, torso, head, lArm, rArm, lFore, rFore, lHand, rHand, lLeg, rLeg, lShin, rShin, lBoot, rBoot }} link={folkLink} lift={bodyLift} talking={talking} sleep={sleep} hideRoot={root} moodId={hero ? undefined : moodId} />
      ) : null}
      <group ref={torso} name={hero ? "heroTorso" : undefined} position={[0, 0.58, 0]}>
        <group ref={chest} name={hero ? "heroChest" : undefined}>
          {hero ? <OutfitGear slot="chest" /> : null /* Run 163 OUTFITS_V2 */}
          {/* One smooth garment from collar to hem instead of stacked cans. */}
          {!dress ? (
            <mesh position={[0, -0.06, 0.02]} scale={[0.9, 1, 0.8]} castShadow>
              <cylinderGeometry args={[0.2, 0.2, 0.24, 16]} />
              {lamb(pantsCol, { kind: "cloth" })}
            </mesh>
          ) : null}
          <mesh geometry={dress ? DRESS_GEO : hero ? (bare ? BARE_TORSO_GEO : TUNIC_TOP_GEO) : SHIRT_GEO} position={[0, 0, 0.02]} scale={[0.96, 1, 0.74]} castShadow receiveShadow>
            {lamb(dress ? look.tunic : bodyCloth, { kind: dress ? "cloth" : topKind, flat: Boolean(hero) })}
          </mesh>
          {dress ? (
            <mesh geometry={BODICE_GEO} position={[0, 0, 0.02]} scale={[0.975, 1, 0.755]} castShadow>
              {lamb(bodyCloth, { kind: "cloth", flat: Boolean(hero) })}
            </mesh>
          ) : null}
          {hero && !dress ? (
            <>
              {/* Skirt: swings about the belt line on a spring (stops, turns, landings); see the secondary-motion frame. */}
              <group position={[0, SKIRT_PIVOT_Y, 0]} visible={!bare && outfitSkirt(heroOutfitNow) > 0} scale={[1, outfitSkirt(heroOutfitNow) || 1, 1] /* Run 165 OUTFITS_V4: shorter or hidden under some outfits so their trousers show */}>
                <group ref={skirt}>
                  {/* Run 148 HERO_MERGE (iPad): skirt, hem, folds and vent swing as one; one draw per look. */}
                  <StaticMerge>
                  <group position={[0, -SKIRT_PIVOT_Y, 0]}>
                    <mesh geometry={TUNIC_SKIRT_GEO} position={[0, 0, 0.02]} scale={[0.96, 1, 0.74]} castShadow receiveShadow>
                      {lamb(bodyCloth, { kind: "cloth", flat: Boolean(hero) })}
                    </mesh>
                    <mesh geometry={HEM_GEO} position={[0, 0, 0.02]} scale={[0.965, 1, 0.745]}>
                      {lamb(tintHex(bodyCloth, 0.22), { kind: "cloth" })}
                    </mesh>
                      {/* Skirt folds: shallow ridges that run down the flare and catch light (low-poly creases). */}
                      {[0.5, 1.25, 2.0, 2.75, 3.55, 4.3, 5.05, 5.8].map((a) => (
                        <mesh
                          key={`fold${a}`}
                          position={[Math.sin(a) * 0.278 * 0.96, -0.1, -Math.cos(a) * 0.278 * 0.74 + 0.02]}
                          rotation={[-Math.cos(a) * 0.42, a, Math.sin(a) * 0.42]}
                          castShadow
                        >
                          <boxGeometry args={[0.02, 0.12, 0.02]} />
                          {lamb(tintHex(bodyCloth, -0.1), { kind: "cloth" })}
                        </mesh>
                      ))}
                      {/* Front vent: the skirt is split up from the hem so it reads as a cut garment. */}
                      <mesh position={[0, -0.14, -0.199]} rotation={[0.2, 0, 0]}>
                        <boxGeometry args={[0.014, 0.08, 0.01]} />
                        {lamb(tintHex(bodyCloth, -0.18), { kind: "cloth", flat: Boolean(hero) })}
                      </mesh>
                  </group>
                  </StaticMerge>
                </group>
              </group>
              {/* Run 148 HERO_MERGE (iPad): seams, V-neck, collar edges and the baldric never move on the chest. */}
              <StaticMerge key={bare ? "bare" : "tunic"}>
              {bare ? <BareChest skin={look.skin} /> : null}
              {/* Run 50: side and back seams plus a yoke seam across the shoulders, darker thread-green. */}
              {/* Run 95: the back seam read as a stray crack down the back; only the side seams stay. */}
              {(bare ? [] : SEAM_GEOS.slice(0, 2)).map((g, i) => (
                <mesh key={`seam${i}`} geometry={g} position={[0, 0, 0.02]} scale={[0.96, 1, 0.74]}>
                  {lamb(tintHex(bodyCloth, -0.28), { kind: "cloth", flat: Boolean(hero) })}
                </mesh>
              ))}
              {/* Run 95 (Payton): the yoke-seam ring floated off the chest as a loose line, the laced V-neck read as a
                  white paper tag with sticks, and the fold-over collar flaps stuck out as dark spikes: all gone. The
                  cream neck ring below is the undershirt showing at the collar. */}
              {/* Run 99: the laced V-neck is back, built flush on the bodice front (see VNECK_GEO). */}
              {bare ? null : (
              <mesh geometry={VNECK_GEO}>
                {lamb(CREAM_SHIRT, { kind: "cloth", flat: Boolean(hero) })}
              </mesh>
              )}
              {(bare ? [] : VNECK_EDGE_GEOS).map((g, i) => (
                <mesh key={`vedge${i}`} geometry={g} scale={[1, 1, 1]} /* Run 147z38 HERO_VCOLLAR */>
                  {lamb(tintHex(bodyCloth, -0.12), { kind: "cloth", flat: Boolean(hero) })}
                </mesh>
              ))}
              {/* Run 147z38 HERO_VCOLLAR (Payton): no laces; the green collar frames a plain cream V (ref). */}
              {VNECK_LACE_GEOS.filter(() => false).map((g, i) => (
                <mesh key={`vlace${i}`} geometry={g}>
                  {lamb("#5a3a22", { kind: "leather" })}
                </mesh>
              ))}
              {/* Run 177 HERO_FID: no baldric — Payton concept is pendant on a cord only (no diagonal chest strap). */}
              </StaticMerge>
            </>
          ) : null}
          {hero && !dress && false /* Run 177 HERO_FID: concept belt has hanging strap, not pouches */
            ? [-0.15, 0.15].map((x) => (
                <group key={`pouch${x}`} position={[x, -0.02, -0.176]} rotation={[0.1, 0, 0]} /* Run 158 b16: soft leather pouch with a flap + stud (was a hard box) */>
                  <mesh geometry={POUCH_GEO} castShadow>
                    {lamb("#5a3a22", { kind: "leather" })}
                  </mesh>
                  <mesh geometry={POUCH_FLAP_GEO} position={[0, 0.026, -0.022]} rotation={[0.18, 0, 0]}>
                    {lamb("#46291a", { kind: "leather" })}
                  </mesh>
                  <mesh position={[0, 0.008, -0.034]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.009, 0.009, 0.008, 8]} />
                    {lamb("#b08a3e", { kind: "metal" })}
                  </mesh>
                </group>
              ))
            : null}
          {hero && !bare ? (
            <mesh position={[0, 0.518, 0.0]} rotation={[Math.PI / 2 + 0.1, 0, 0]} scale={[0.82, 0.62, 0.42]} /* Run 177 HERO_BODY: collar clears neck/face */>
              <torusGeometry args={[0.1, 0.04, 8, 20]} />
              {lamb(tintHex(bodyCloth, -0.06), { kind: "cloth", flat: true }) /* Run 177 HERO_FID2: faceted collar */}
            </mesh>
          ) : null}
          {hero && !bare
            ? [-1, 1].map((sd) => (
                <mesh key={`collar${sd}`} geometry={sd > 0 ? COLLAR_PT_R : COLLAR_PT_L} position={[sd * 0.008, 0.512, -0.12]} rotation={[-0.45, 0, 0]} scale={0.85} castShadow /* Run 177 HERO_BODY collar fold */>
                  {lamb(tintHex(bodyCloth, -0.06), { kind: "cloth", flat: true }) /* Run 177 HERO_FID2: faceted lapels */}
                </mesh>
              ))
            : null}
          {hero ? (
            <>
              <group position={[0, 0.02, 0.02]}><HeroCape /></group>
              <HeroPendant />
              <group position={[0, 0.04, 0]}><HeroBelt /></group>
            </>
          ) : (
            <NpcMerge on>
              {/* Run 159 NPC_CLOTH: a real belt (thicker band, rolled edges, a buckle at the front), not a painted ring. */}
              <mesh position={[0, 0.05, 0.02]} scale={[0.96, 1, 0.74]} castShadow>
                <cylinderGeometry args={[0.24, 0.246, 0.075, 28, 1, true]} />
                {lamb(look.sash, { kind: dress ? "cloth" : "leather" })}
              </mesh>
              {[0.0875, 0.0125].map((y) => (
                <mesh key={`be${y}`} position={[0, y, 0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[0.96 * 1.0, 0.74, 1]}>
                  <torusGeometry args={[0.243, 0.006, 4, 28]} />
                  {lamb(tintHex(look.sash, -0.25), { kind: "leather" })}
                </mesh>
              ))}
              {!dress ? (
                <>
                  <mesh position={[0, 0.05, 0.02 - 0.246 * 0.74 - 0.006]}>
                    <boxGeometry args={[0.07, 0.06, 0.014]} />
                    {lamb("#b8923a", { kind: "leather" })}
                  </mesh>
                  <mesh position={[0, 0.05, 0.02 - 0.246 * 0.74 - 0.012]}>
                    <boxGeometry args={[0.042, 0.034, 0.008]} />
                    {lamb(look.sash, { kind: "leather" })}
                  </mesh>
                </>
              ) : null}
            </NpcMerge>
          )}
          {/* Run 41: a defined chest in front and shoulder blades behind, under the garment colour. */}
          {/* Run 69 (iPad perf): a villager's chest build, outfit and role gear never move on their own: bake them. */}
          <NpcMerge on={!hero}>
          {/* Run 95 (Payton): on the hero these read as floating green teardrops on the chest and back; villagers keep them. */}
          {!dress && !kid && !hero
            ? [-1, 1].map((sd) => (
                <group key={`build${sd}`}>
                  <mesh position={[sd * 0.082, 0.36, -0.12]} rotation={[0.12, sd * 0.3, 0]} scale={[1.6, 0.66, 0.2]} castShadow>
                    <sphereGeometry args={[0.085, 14, 10]} />
                    {lamb(bodyCloth, { kind: "cloth", flat: Boolean(hero) })}
                  </mesh>
                  <mesh position={[sd * 0.092, 0.39, 0.128]} rotation={[-0.15, sd * -0.3, sd * 0.2]} scale={[1.3, 1, 0.24]} castShadow>
                    <sphereGeometry args={[0.08, 12, 10]} />
                    {lamb(bodyCloth, { kind: "cloth", flat: Boolean(hero) })}
                  </mesh>
                </group>
              ))
            : null}
          {/* Run 159 NPC_CLOTH: a turned-down shirt collar and a button placket on plain shirts (no cloak, robe or guard). */}
          {!hero && !dress && !kid && !["guard", "cloak", "robe", "scholar", "overalls"].includes(look.kit ?? "")
            ? [-1, 1].map((sd) => (
                <mesh key={`ncol${sd}`} geometry={sd > 0 ? COLLAR_PT_R : COLLAR_PT_L} position={[sd * 0.008, 0.535, -0.128]} rotation={[-0.55, 0, 0]} scale={0.92} castShadow>
                  {lamb(tintHex(sleeveCol, 0.12), { kind: "cloth" })}
                </mesh>
              ))
            : null}
          {!hero && !dress && !["guard", "cloak", "robe", "scholar", "overalls", "apron"].includes(look.kit ?? "")
            ? [[0.42, 0.212], [0.3, 0.247], [0.18, 0.222]].map(([y, r]) => (
                <mesh key={`nbtn${y}`} position={[0, y!, 0.02 - r! * 0.74 - 0.004]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.012, 0.012, 0.008, 8]} />
                  {lamb(tintHex(bodyCloth, -0.45), { kind: "cloth" })}
                </mesh>
              ))
            : null}
          {!hero ? <NpcOutfit look={look} /> : null}
          {!hero ? <RoleGear role={role} part="torso" longHair={Boolean(look.longHair)} scarf={Boolean(look.scarf)} /> : null}
          </NpcMerge>
        </group>
        {/* Carried gear rides the torso, outside the breathing chest, so only the body breathes. */}
        {/* Run 159 (Payton): no backpack on his back; the stowed shield is big enough to cover most of it, centred
            between the shoulder blades, point down, face out. */}
        {hero ? (
          <group ref={shield} visible={false} position={[0, 0.17, 0.3]} rotation={[0.1, 0, 0]} scale={0.74}>
            <StaticMerge>{/* Run 148 HERO_MERGE: the back shield is rigid (its group still toggles) */}<HeroShield /></StaticMerge>
          </group>
        ) : null}
        {hero ? <OutfitGear slot="back" /> : null}
        {/* Run 40: a real neck. Slimmer, longer, with the head lifted onto it (below) so it shows above the collar. */}
        <mesh position={[0, 0.6, 0.004]} scale={[1, 1, 0.92]} castShadow>
          <cylinderGeometry args={hero ? [0.048, 0.07, 0.2, 12] : [0.058, 0.074, 0.2, 16]} />{/* Run 147n: hero neck slimmer, tapered (ref) */}
          {lamb(look.skin, { kind: "skin" })}
        </mesh>
        {/* Brief 7: slightly larger cartoon heads, grown about the neck so the chin still meets the collar.
            Run 82: the hero's sat 3.6 cm low, so from the front his chin rested on the collar and the Run 40 neck
            never showed; lifted 4 cm so a short neck reads above the V-neck (same head, hair and ears). */}
        <group scale={kid ? NPC_KID_HEAD_K : hero ? HERO_HEAD_K : NPC_HEAD_K} position={[0, kid ? -0.008 + (1.1 - NPC_KID_HEAD_K) * NPC_CHIN_Y : hero ? 0.004 + (1.07 - HERO_HEAD_K) * HERO_CHIN_Y : -0.037 + (1.02 - NPC_HEAD_K) * NPC_CHIN_Y, 0]} ref={head} name={hero ? "heroHead" : undefined}>
          {hero ? (
            <>
              <HeroHead look={look} girl={false} whites={whites} lids={lids} />
              <DizzyBirdsRing />
              <group position={HAIR_PIVOT}>
                <group ref={hairSwing} name={hero ? "heroHair" : undefined} visible={!outfitHidesHair(heroOutfitNow)}>
                  <group position={[-HAIR_PIVOT[0], -HAIR_PIVOT[1], -HAIR_PIVOT[2]]}>
                    <HeroStyleHair color={look.hair} style={look.hairStyle || "wavy"} />
                  </group>
                </group>
              </group>
            </>
          ) : (
            <>
              <HeroHead
                look={look}
                girl={Boolean(look.longHair)}
                whites={whites}
                lids={lids}
                npc={{ talking, scare, mad, wave, sit: sitPose, moodId, sleep, kid }}
              />
              {/* Run 292: hair wears the same per-villager skull fit as the face (npcFace head scale), so the
                  sculpted hair shell hugs the head instead of sinking under a taller or wider skull. */}
              <group scale={npcFace(moodId, look.nose, look.face).head}>
                <NpcHair look={styled} seed={(look.tunic?.length ?? 0) + (look.hair?.length ?? 0)} />
              </group>
              <RoleGear role={role} part="head" longHair={Boolean(look.longHair)} />
            </>
          )}
          {hero || moodId /* Run 148 SONG_LESSON: villagers who teach a song take out a flute too */ ? (
            // Run 85: the flute stood almost upright beside the right cheek, half inside the head; it now lies across the lips (just under the nose, face front ~-0.27 here) and runs out to the right, a little down and back.
            <group ref={flute} name={hero ? "heroFlute" : undefined} visible={false} position={hero ? [0.21, 0.7, -0.26] : [0.21, 0.62, -0.27] /* Run 148 SONG_LESSON: at a villager's lips */} rotation={[0, -0.16, -0.1]}>
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.018, 0.015, 0.52, 10]} />
                {lamb("#d8c48a")}
              </mesh>
              {/* Run 96: notes leave the far end (the flute runs along its local x, half-length 0.26). */}
              {hero ? (
                <group position={[0.27, 0.02, 0]}>
                  <FluteNotes />
                </group>
              ) : null}
            </group>
          ) : null}
          {!hero && moodId ? (
            // Run 148 SONG_PROPS: a clay ocarina at the lips (egg body, mouthpiece, finger holes).
            <group ref={ocarinaG} visible={false} position={[0.04, 0.6, -0.3]} rotation={[0.2, 0, 0]}>
              <mesh scale={[1.25, 0.8, 0.95]} castShadow>
                <sphereGeometry args={[0.07, 12, 9]} />
                {lamb("#5b7fa8")}
              </mesh>
              <mesh position={[0.075, 0.02, 0.0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.018, 0.022, 0.06, 8]} />
                {lamb("#4a6a90")}
              </mesh>
              {[-0.04, -0.012, 0.016, 0.044].map((x) => (
                <mesh key={x} position={[x, 0.052, -0.02]}>
                  <sphereGeometry args={[0.009, 6, 4]} />
                  {lamb("#1d2430")}
                </mesh>
              ))}
            </group>
          ) : null}
          {!hero && moodId ? (
            // Run 176: Mira's small harp at the chest (frame + strings).
            <group ref={harpG} visible={false} position={[0.02, 0.22, -0.28]} rotation={[0.25, -0.45, 0.1]} scale={kid ? 1.25 : 1.16}>
              <mesh position={[0, 0.14, 0]} castShadow>
                <torusGeometry args={[0.2, 0.024, 6, 18, Math.PI * 1.15]} />
                {lamb("#c9a06a")}
              </mesh>
              <mesh position={[0.02, -0.02, 0]} rotation={[0, 0, 0.15]} castShadow>
                <boxGeometry args={[0.05, 0.34, 0.038]} />
                {lamb("#a87840")}
              </mesh>
              {[-0.08, -0.03, 0.02, 0.07].map((x, i) => (
                <mesh key={i} position={[x, 0.1, 0.014]}>
                  <boxGeometry args={[0.008, 0.24 - Math.abs(x) * 0.45, 0.008]} />
                  {lamb("#efe6d4")}
                </mesh>
              ))}
            </group>
          ) : null}
          {!hero && moodId ? (
            // Run 176: Tallow/Bram trumpet at the lips.
            <group ref={trumpetG} visible={false} position={[0.2, kid ? 0.56 : 0.62, -0.36]} rotation={[0.04, -0.12, -0.06]} scale={kid ? 1.3 : 1.2}>
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.026, 0.018, 0.42, 10]} />
                {lamb("#e0b030")}
              </mesh>
              <mesh position={[0.24, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.07, 0.024, 0.1, 12]} />
                {lamb("#f0d050")}
              </mesh>
              <mesh position={[-0.17, 0.045, 0]} rotation={[0.4, 0, 0]}>
                <torusGeometry args={[0.05, 0.014, 6, 12]} />
                {lamb("#e0b030")}
              </mesh>
            </group>
          ) : null}
          {/* Run 82: hats and masks sit on the head, lifted with it (see the head group below). */}
          {hero ? (
            <group position={[0, 0.04, 0]}>
              <HeroHats />
            </group>
          ) : null}
          {hero ? <OutfitGear slot="head" /> : null}
        </group>

        <group ref={lArm} name={hero ? "heroArmL" : undefined} position={[-armX, 0.41, armZ]}>
          {hero ? <OutfitGear slot="arm" sd={-1} /> : null}
          <mesh geometry={hero ? HERO_UPPER_ARM_GEO : longSleeve ? UPPER_ARM_GEO : NPC_SHORT_SLEEVE_GEO} position={[0, 0.0, 0]} rotation={[0.06, 0, 0.04]} scale={hero ? HERO_UPPER_ARM : armSlim} castShadow>
            {lamb(hero ? (look.shirt ?? "#e8dcc4") : sleeveCol, { kind: "cloth", flat: Boolean(hero) }) /* Run 177 HERO_BODY: faceted cream sleeves */}
          </mesh>
          {/* Run 177 HERO_FID: no bicep sphere under sleeve */}
          {/* Run 95 (Payton): the hero's sleeve was a wide bell set off the arm with a cream lump bulging under it, so
              the shoulder looked puffed and detached. Now a snug sleeve on the arm itself, ending in a green hem. */}
          {hero ? null /* Run 177 HERO_FID3: sleeveless green tunic over cream longs (concept) */ : (
            <mesh geometry={SLEEVE_GEO} position={[0.018, 0.0, 0]} rotation={[0, 0, 0.04]} scale={[NPC_SLEEVE_TRIM[0] * npcLimb, NPC_SLEEVE_TRIM[1], NPC_SLEEVE_TRIM[2] * npcLimb]} castShadow>
              {lamb(bodyCloth, { kind: "cloth" })}
            </mesh>
          )}
          <group ref={lFore} name={hero ? "heroForeL" : undefined} position={[0, hero ? -0.295 : -0.28, 0.01]}>
            {hero ? <OutfitGear slot="fore" sd={-1} /> : null}
            {/* Run 177 HERO_FID: no sphere elbow joint (concept is clean faceted limbs) */}
            <mesh geometry={hero ? HERO_FOREARM_GEO : longSleeve ? NPC_SLEEVE_FORE_GEO : FOREARM_GEO} position={[0, 0.01, 0.005]} rotation={[0.1, 0, 0]} scale={hero ? HERO_ARM_SLIM : undefined} castShadow>
              {lamb(hero ? (look.shirt ?? "#efe6d4") : longSleeve ? sleeveCol : look.skin, { kind: hero || longSleeve ? "cloth" : "skin", flat: Boolean(hero) }) /* Run 177 HERO_FID2: faceted cream sleeves */}
            </mesh>
            {hero ? (
              <group position={[0, -0.155, -0.011]}>
                <group><HeroBracer color="#5a3a22" /></group>
              </group>
            ) : null}
            <group ref={lHand} name={hero ? "heroHandL" : undefined} position={[0.006, -0.262, 0.035]} scale={hero ? 1.12 : 0.94} /* Run 147z37: bigger fists (ref) */>
              {hero ? <OutfitGear slot="hand" sd={-1} /> : null}
              {/* Run 158 HAND_MIRROR (Payton): both fists used the same right-hand mesh, so the left thumb sat on the
                  outside. The left fist is now mirrored; empty fists also turn palm-in, thumb forward (lHandIn). */}
              <group ref={lHandIn} scale={hero ? [-1, 1, 1] : undefined}>
                {hero ? <HandFingers skin={look.skin} round={false} /* Run 177 HERO_FID2: faceted fists, no lumpy spheres */ /> : <SoftHand skin={look.skin} side={-1} /* Run 292: real villager hands */ />}
                {hero ? <FluteFingers seed={0.37} skin={look.skin} /> : null}
              </group>
            </group>
            {hero ? (
              <mesh ref={rockG} visible={false} position={[0.02, -0.3, 0.06]} castShadow>
                <dodecahedronGeometry args={[0.11, 0]} />
                {lamb("#7a7468")}
              </mesh>
            ) : null}
            {hero ? (
              <group ref={shieldUpG} name="heroShieldUp" visible={false} position={[-0.019, -0.161, 0.073]} rotation={[0.38, -0.045, 1.8]} scale={0.7}>
                <group position={[0, 0, 0.1]}>{/* Run 158 SHIELD_STRAP: face stands off the forearm so the fist stays behind it */}<HeroShield burnable /></group>
              </group>
            ) : null}
          </group>
        </group>

        <group ref={rArm} name={hero ? "heroArmR" : undefined} position={[armX, 0.41, armZ]}>
          {hero ? <OutfitGear slot="arm" sd={1} /> : null}
          <mesh geometry={hero ? HERO_UPPER_ARM_GEO : longSleeve ? UPPER_ARM_GEO : NPC_SHORT_SLEEVE_GEO} position={[0, 0.0, 0]} rotation={[0.06, 0, -0.04]} scale={hero ? HERO_UPPER_ARM : armSlim} castShadow>
            {lamb(hero ? (look.shirt ?? "#e8dcc4") : sleeveCol, { kind: "cloth", flat: Boolean(hero) }) /* Run 177 HERO_BODY: faceted cream sleeves */}
          </mesh>
          {/* Run 177 HERO_FID: no bicep sphere under sleeve */}
          {/* Run 95 (Payton): the hero's sleeve was a wide bell set off the arm with a cream lump bulging under it, so
              the shoulder looked puffed and detached. Now a snug sleeve on the arm itself, ending in a green hem. */}
          {hero ? null /* Run 177 HERO_FID3: sleeveless green tunic over cream longs (concept) */ : (
            <mesh geometry={SLEEVE_GEO} position={[-0.018, 0.0, 0]} rotation={[0, 0, -0.04]} scale={[NPC_SLEEVE_TRIM[0] * npcLimb, NPC_SLEEVE_TRIM[1], NPC_SLEEVE_TRIM[2] * npcLimb]} castShadow>
              {lamb(bodyCloth, { kind: "cloth" })}
            </mesh>
          )}
          <group ref={rFore} name={hero ? "heroForeR" : undefined} position={[0, hero ? -0.295 : -0.28, 0.01]}>
            {hero ? <OutfitGear slot="fore" sd={1} /> : null}
            {/* Run 177 HERO_FID: no sphere elbow joint (concept is clean faceted limbs) */}
            <mesh geometry={hero ? HERO_FOREARM_GEO : longSleeve ? NPC_SLEEVE_FORE_GEO : FOREARM_GEO} position={[0, 0.01, 0.005]} rotation={[0.1, 0, 0]} scale={hero ? HERO_ARM_SLIM : undefined} castShadow>
              {lamb(hero ? (look.shirt ?? "#efe6d4") : longSleeve ? sleeveCol : look.skin, { kind: hero || longSleeve ? "cloth" : "skin", flat: Boolean(hero) }) /* Run 177 HERO_FID2: faceted cream sleeves */}
            </mesh>
            {hero ? (
              <group position={[0, -0.155, -0.011]}>
                <group><HeroBracer color="#5a3a22" /></group>
              </group>
            ) : null}
            <group ref={rHand} name={hero ? "heroHandR" : undefined} position={[-0.006, -0.262, 0.035]} scale={hero ? 1.12 : 0.94} /* Run 147z37: bigger fists (ref) */>
              {hero ? <OutfitGear slot="hand" sd={1} /> : null}
              {handTool ? <FolkKeep link={folk ? folkLink : null} slot="rHand">{handTool}</FolkKeep> : null}
              <group ref={rHandIn}>
                {hero ? <HandFingers skin={look.skin} round={false} /* Run 177 HERO_FID2: faceted fists, no lumpy spheres */ /> : <SoftHand skin={look.skin} side={1} /* Run 292: real villager hands */ />}
                {hero ? <FluteFingers seed={1.81} skin={look.skin} /> : null}
              </group>
            </group>
            {hero ? (
              <group ref={axe} visible={false} position={[-0.026, -0.26, 0.05]} rotation={[0.35, 0.2, 0.45]}>
                <mesh position={[0, -0.28, 0]} castShadow>
                  <cylinderGeometry args={[0.028, 0.034, 0.7, 6]} />
                  {lamb("#6a4a28")}
                </mesh>
                <mesh position={[0.08, -0.58, 0]} rotation={[0, 0, 0.15]} castShadow>
                  <boxGeometry args={[0.28, 0.16, 0.04]} />
                  {lamb("#8a9098")}
                </mesh>
              </group>
            ) : null}
            {hero ? (
              <group ref={blade} name={hero ? "heroBlade" : undefined} visible={false} position={[-0.006, -0.317, 0.012]} rotation={[1.15, 0.05, 0.08]}>
                <group name="steel">
                  <HeroSword />
                </group>
                <group name="fire">
                  <FireSword />
                </group>
                <group name="ice">
                  <IceSword />
                </group>
                <group name="knife">
                  <ThrowKnife />
                </group>
                <group name="gear">
                  <HeldGear />
                </group>
                <BladeGlow />
              </group>
            ) : null}
            {hero ? (
              <group ref={hookG} visible={false} position={[0.03, -0.12, 0.05]} rotation={[1.2, 0, 0]} scale={1.3}>
                <HookModel />
                {/* Run 175 HOOK_AIM: the spike's tip, where the aim laser starts (hookshot.tsx HookFx). */}
                <group name="heroHookTip" position={[0, 0.245, 0]} />
              </group>
            ) : null}
            {hero ? (
              <group ref={bottleG} visible={false} position={[0.06, -0.16, 0.1]} rotation={[0.2, 0, 0.1]} scale={1.35}>
                <mesh position={[0, 0.02, 0]}>
                  <cylinderGeometry args={[0.065, 0.07, 0.17, 10]} />
                  <meshStandardMaterial color="#cfe8ff" transparent opacity={0.6} roughness={0.15} depthWrite={false} />
                </mesh>
                <mesh position={[0, 0.13, 0]}>
                  <cylinderGeometry args={[0.03, 0.05, 0.06, 8]} />
                  <meshStandardMaterial color="#cfe8ff" transparent opacity={0.5} roughness={0.15} depthWrite={false} />
                </mesh>
                <mesh position={[0, 0.175, 0]}>
                  <cylinderGeometry args={[0.032, 0.028, 0.035, 8]} />
                  <meshLambertMaterial color="#a8784a" />
                </mesh>
                <group ref={(m) => { bottleIn.current[0] = m; }} />
                <mesh ref={(m) => { bottleIn.current[1] = m; }} position={[0, 0.02, 0]}>
                  <sphereGeometry args={[0.045, 10, 8]} />
                  <meshStandardMaterial color="#ff4a7a" emissive="#ff3a6a" emissiveIntensity={1.2} />
                </mesh>
                <mesh ref={(m) => { bottleIn.current[2] = m; }} position={[0, 0.02, 0]} rotation={[0, 0, 0.4]} scale={[1, 0.45, 0.35]}>
                  <sphereGeometry args={[0.055, 8, 6]} />
                  <meshLambertMaterial color="#f08a30" />
                </mesh>
                <mesh ref={(m) => { bottleIn.current[3] = m; }} position={[0, -0.01, 0]}>
                  <cylinderGeometry args={[0.058, 0.062, 0.1, 10]} />
                  <meshStandardMaterial color="#e0a040" transparent opacity={0.85} />
                </mesh>
              </group>
            ) : null}
            {hero ? (
              <group ref={poleG} visible={false} position={[0.04, -0.12, 0.02]} rotation={[0.55, 0.15, 0.35]}>
                <HeroPole />
              </group>
            ) : null}
            {hero ? (
              <group ref={bow} visible={false} position={[0.04, -0.18, 0.04]} rotation={[0.2, 0, 0.4]}>
                {/* Grip (middle of the stave) sits at the origin; tips at (BOW_DEPTH, ±BOW_HALF). */}
                <group position={[BOW_DEPTH, 0, 0]}>
                  <mesh rotation={[0, 0, Math.PI / 2]}>
                    <torusGeometry args={[BOW_HALF, 0.028, 5, 12, Math.PI]} />
                    {lamb("#6a4a28", { kind: "wood" })}
                  </mesh>
                  <mesh rotation={[0, 0, Math.PI / 2]} position={[0, 0, 0.01]}>
                    <torusGeometry args={[BOW_HALF, 0.012, 4, 12, Math.PI]} />
                    {lamb("#c4a06a", { kind: "wood" })}
                  </mesh>
                </group>
                <mesh position={[-0.004, 0, 0]}>
                  <boxGeometry args={[0.05, 0.11, 0.05]} />
                  {lamb("#3a2614", { kind: "cloth" })}
                </mesh>
                {/* String: two segments, tip to nock; the nock follows the draw hand. */}
                {[strA, strB].map((r, k) => (
                  <mesh key={k} ref={r}>
                    <cylinderGeometry args={[0.0055, 0.0055, 1, 4]} />
                    <meshBasicMaterial color="#e8e0c8" />
                  </mesh>
                ))}
                <group ref={nocked} visible={false}>
                  <mesh position={[0, 0.36, 0]}>
                    <cylinderGeometry args={[0.009, 0.009, 0.72, 5]} />
                    {lamb("#c09060", { kind: "wood" })}
                  </mesh>
                  <mesh position={[0, 0.75, 0]}>
                    <coneGeometry args={[0.024, 0.07, 4]} />
                    {lamb("#9aa0a8", { kind: "metal" })}
                  </mesh>
                  {[0, 1, 2].map((k) => (
                    <mesh key={k} position={[0, 0.06, 0]} rotation={[0, (k * Math.PI * 2) / 3, 0]}>
                      <boxGeometry args={[0.002, 0.09, 0.04]} />
                      <meshBasicMaterial color={k ? "#e8e4dc" : "#b03030"} side={THREE.DoubleSide} />
                    </mesh>
                  ))}
                </group>
              </group>
            ) : null}
            {hero ? (
              <group ref={sling} visible={false} position={[0.02, -0.28, 0.1]} rotation={[1.05, 0.15, 0.08]}>
                <HeroSling scale={1.15} />
              </group>
            ) : null}
            {hero ? (
              <group ref={boom} visible={false} position={[0.1, -0.32, 0.08]} rotation={[0.15, 0.55, 1.22]}>
                {/* Was 1.72: the boomerang spanned ~1.6 m in hand, wider than the hero is tall. ~0.6 m now. */}
                <HeroBoom scale={0.65} />
              </group>
            ) : null}
            {hero ? (
              <group ref={bomb} name="heroHeldBomb" visible={false} position={[0.02, -0.06, 0.04]}>
                {/* Held overhead it sat hidden behind the head (only the fuse spark showed). Bigger and lifted so it crowns the head. */}
                <SquareBomb scale={1.0} />
              </group>
            ) : (
              <group ref={npcPropG} /* Run 148 SONG_PROPS: put down while teaching a song */>
                <NpcProp kind={look.prop} />
              </group>
            )}
          </group>
        </group>
        {hero ? (
          <group ref={sheath} visible={false} position={[0.16, 0.5, 0.34]} rotation={[-0.2, 0, -0.72]}>
            <mesh position={[0, -0.28, 0]} castShadow>
              <boxGeometry args={[0.055, 0.58, 0.09]} />
              {lamb("#4a3220")}
            </mesh>
            <mesh position={[0, 0.08, 0]}>
              <boxGeometry args={[0.14, 0.045, 0.11]} />
              {lamb("#c9a227")}
            </mesh>
          </group>
        ) : null}
      </group>
      {lw && (lw.cut === "kilt" || lw.cut === "skirt") ? (
        <group position={[0, 0.6, 0]} scale={kid ? [KID_LEG, KID_LEG, KID_LEG] : [1, npcLeg, 1]}>
          <PleatSkirt color={lw.color} len={lw.cut === "kilt" ? 0.27 : 0.36} pleats={lw.pleats ?? 16} trim={lw.trim} belt={lw.belt} />
        </group>
      ) : null}
      <group ref={lLeg} name={hero ? "heroLegL" : "npcLegL"} position={[-0.14, 0.52, 0]} scale={kid ? KID_LEG : hero ? 1 : npcLegScale}>
        {hero ? <OutfitGear slot="thigh" /> : null}
        <mesh geometry={hero ? HERO_THIGH_GEO : THIGH_GEO} position={[0, 0.02, 0]} scale={hero ? HERO_LEG_OVAL : [LEG_OVAL[0] * legFull * npcLimb, LEG_OVAL[1], LEG_OVAL[2] * legFull * npcLimb]} castShadow>
          {lamb(thighCol, { kind: thighCol === look.skin ? "skin" : "cloth", flat: Boolean(hero) })}
        </mesh>
        {lw?.cut === "shorts" ? <LegBand y={-THIGH_LEN * 0.82} r={0.074 * legFull} color={lw.cuff ?? tintHex(pantsCol, -0.1)} h={0.03} /> : null}
        {hero ? (
          <mesh name="heroShorts" position={[0, -0.15, 0.005]} scale={[0.92, 1, 1]} castShadow /* Run 148 HERO_SIT_KNEE hides it seated. Run 147z9 HERO_SHORTS: baggy cream shorts peeking below the tunic (ref) */>
            <cylinderGeometry args={[0.098, 0.115, 0.24, 6]} />
            {lamb(tintHex(pantsCol, -0.06), { kind: "cloth", flat: Boolean(hero) })}
          </mesh>
        ) : null}
        <group ref={lShin} position={[0, -THIGH_LEN, 0]}>
          {hero ? <OutfitGear slot="shin" /> : null}
          <mesh geometry={hero ? HERO_SHIN_GEO : SHIN_GEO} position={[0, 0.02, 0]} scale={hero ? HERO_SHIN_OVAL : [LEG_OVAL[0] * (shinCol === look.skin ? 0.9 : legFull) * npcLimb, LEG_OVAL[1], LEG_OVAL[2] * (shinCol === look.skin ? 0.9 : legFull) * npcLimb]} castShadow>
            {lamb(shinCol, { kind: shinCol === look.skin ? "skin" : "cloth", flat: Boolean(hero) })}
          </mesh>
          {lw?.gather ? <LegBand y={lw.cut === "knickers" ? -SHIN_LEN * 0.18 : -SHIN_LEN * 0.82} r={0.062 * legFull} color={lw.gather} h={0.016} /> : null}
          {lw?.shinStrap ? <LegBand y={-SHIN_LEN * 0.55} r={0.05} color={lw.shinStrap} h={0.018} buckle /> : null}
          {hero ? (
            <mesh name="heroKnee" position={[0, 0.01, -0.028]} rotation={[0.2, 0, 0]} castShadow /* Run 177 HERO_FID2: flat knee plate, no ball joint */>
              <boxGeometry args={[0.07, 0.055, 0.04]} />
              {lamb(pantsCol, { kind: "cloth", flat: true })}
            </mesh>
          ) : (
            <mesh position={[0, 0.012, -0.05]} scale={[0.9, 1, 0.55]} castShadow>
              <sphereGeometry args={[0.048, 12, 10]} />
              {lamb(lw?.cut === "kilt" || lw?.cut === "skirt" ? look.skin : pantsCol, { kind: "cloth" })}
            </mesh>
          )}
          <group ref={lBoot} position={[0, -SHIN_LEN - (hero ? HERO_SHIN_EXTRA : 0), -0.02]} scale={hero ? HERO_BOOT_SCALE : undefined}>
            {hero && outfitHidesBoot(heroOutfitNow) ? null : <HeroBoot color={look.boots} hero={hero} />}
            {hero ? <OutfitGear slot="boot" /> : null}
          </group>
        </group>
      </group>
      <group ref={rLeg} name={hero ? "heroLegR" : "npcLegR"} position={[0.14, 0.52, 0]} scale={kid ? KID_LEG : hero ? 1 : npcLegScale}>
        {hero ? <OutfitGear slot="thigh" /> : null}
        <mesh geometry={hero ? HERO_THIGH_GEO : THIGH_GEO} position={[0, 0.02, 0]} scale={hero ? HERO_LEG_OVAL : [LEG_OVAL[0] * legFull * npcLimb, LEG_OVAL[1], LEG_OVAL[2] * legFull * npcLimb]} castShadow>
          {lamb(thighCol, { kind: thighCol === look.skin ? "skin" : "cloth", flat: Boolean(hero) })}
        </mesh>
        {lw?.cut === "shorts" ? <LegBand y={-THIGH_LEN * 0.82} r={0.074 * legFull} color={lw.cuff ?? tintHex(pantsCol, -0.1)} h={0.03} /> : null}
        {hero ? (
          <mesh name="heroShorts" position={[0, -0.15, 0.005]} scale={[0.92, 1, 1]} castShadow /* Run 148 HERO_SIT_KNEE hides it seated. Run 147z9 HERO_SHORTS: baggy cream shorts peeking below the tunic (ref) */>
            <cylinderGeometry args={[0.098, 0.115, 0.24, 6]} />
            {lamb(tintHex(pantsCol, -0.06), { kind: "cloth", flat: Boolean(hero) })}
          </mesh>
        ) : null}
        <group ref={rShin} position={[0, -THIGH_LEN, 0]}>
          {hero ? <OutfitGear slot="shin" /> : null}
          <mesh geometry={hero ? HERO_SHIN_GEO : SHIN_GEO} position={[0, 0.02, 0]} scale={hero ? HERO_SHIN_OVAL : [LEG_OVAL[0] * (shinCol === look.skin ? 0.9 : legFull) * npcLimb, LEG_OVAL[1], LEG_OVAL[2] * (shinCol === look.skin ? 0.9 : legFull) * npcLimb]} castShadow>
            {lamb(shinCol, { kind: shinCol === look.skin ? "skin" : "cloth", flat: Boolean(hero) })}
          </mesh>
          {lw?.gather ? <LegBand y={lw.cut === "knickers" ? -SHIN_LEN * 0.18 : -SHIN_LEN * 0.82} r={0.062 * legFull} color={lw.gather} h={0.016} /> : null}
          {lw?.shinStrap ? <LegBand y={-SHIN_LEN * 0.55} r={0.05} color={lw.shinStrap} h={0.018} buckle /> : null}
          {hero ? (
            <mesh name="heroKnee" position={[0, 0.01, -0.028]} rotation={[0.2, 0, 0]} castShadow /* Run 177 HERO_FID2: flat knee plate, no ball joint */>
              <boxGeometry args={[0.07, 0.055, 0.04]} />
              {lamb(pantsCol, { kind: "cloth", flat: true })}
            </mesh>
          ) : (
            <mesh position={[0, 0.012, -0.05]} scale={[0.9, 1, 0.55]} castShadow>
              <sphereGeometry args={[0.048, 12, 10]} />
              {lamb(lw?.cut === "kilt" || lw?.cut === "skirt" ? look.skin : pantsCol, { kind: "cloth" })}
            </mesh>
          )}
          <group ref={rBoot} position={[0, -SHIN_LEN - (hero ? HERO_SHIN_EXTRA : 0), -0.02]} scale={hero ? HERO_BOOT_SCALE : undefined}>
            {hero && outfitHidesBoot(heroOutfitNow) ? null : <HeroBoot color={look.boots} hero={hero} />}
            {hero ? <OutfitGear slot="boot" /> : null}
          </group>
        </group>
      </group>
      </group>
    </group>
    </group>
  );
}



function HeroHats() {
  const kite = useRef<THREE.Group>(null);
  const mask = useRef<THREE.Group>(null);
  const pumpkin = useRef<THREE.Group>(null);
  const giant = useRef<THREE.Group>(null);
  const pot = useRef<THREE.Group>(null);
  const leaf = useRef<THREE.Group>(null);
  const bloom = useRef<THREE.Group>(null);
  useFrame(() => {
    const h = live.hat;
    if (kite.current) kite.current.visible = h === "kite";
    if (mask.current) mask.current.visible = h === "mask";
    if (pumpkin.current) pumpkin.current.visible = h === "pumpkin";
    if (giant.current) giant.current.visible = h === "giant";
    if (pot.current) pot.current.visible = h === "pot";
    if (leaf.current) leaf.current.visible = h === "leaf";
    if (bloom.current) bloom.current.visible = live.flowerHat;
  });
  return (
    <group>
      <group ref={kite} visible={false} position={[0, 1.12, 0.02]} rotation={[0.35, 0.2, 0.15]}>
        <mesh castShadow>
          <planeGeometry args={[0.55, 0.7]} />
          <meshLambertMaterial color="#3a6a88" side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, -0.42, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.4, 4]} />
          <meshLambertMaterial color="#efe6d4" />
        </mesh>
      </group>
      {/* Run 87: the festival mask was a skin-coloured ball; now a flat white face plate in front of the face (ears
          poke out past it), fierce slanted eye holes, red and blue war-paint stripes, a stitched black grin and two little red horns. */}
      <group ref={mask} visible={false} position={[0, 0.82, -0.19]}>
        <mesh position={[0, 0, -0.05]} scale={[0.95, 1.15, 0.32]} castShadow>
          <sphereGeometry args={[0.2, 10, 8]} />
          <meshLambertMaterial color="#f6f2ea" />
        </mesh>
        {[-1, 1].map((sd) => (
          <group key={sd}>
            <mesh position={[sd * 0.075, 0.03, -0.1]} rotation={[0, 0, sd * -0.4]} scale={[1.3, 0.75, 0.4]}>
              <sphereGeometry args={[0.045, 8, 6]} />
              <meshLambertMaterial color="#120c0c" />
            </mesh>
            <mesh position={[sd * 0.11, -0.04, -0.1]} rotation={[0, sd * -0.5, sd * 0.3]}>
              <boxGeometry args={[0.09, 0.022, 0.02]} />
              <meshLambertMaterial color="#d2232a" />
            </mesh>
            <mesh position={[sd * 0.105, -0.075, -0.098]} rotation={[0, sd * -0.5, sd * 0.3]}>
              <boxGeometry args={[0.08, 0.02, 0.02]} />
              <meshLambertMaterial color="#2a6fd6" />
            </mesh>
            <mesh position={[sd * 0.1, 0.25, -0.04]} rotation={[0, 0, sd * -0.35]}>
              <coneGeometry args={[0.035, 0.11, 6]} />
              <meshLambertMaterial color="#c81e26" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.15, -0.095]} rotation={[-0.4, 0, 0]}>
          <boxGeometry args={[0.035, 0.12, 0.02]} />
          <meshLambertMaterial color="#d2232a" />
        </mesh>
        <mesh position={[0, -0.09, -0.104]} rotation={[0, 0, Math.PI]} scale={[1, 1, 0.5]}>
          <torusGeometry args={[0.07, 0.012, 4, 10, Math.PI]} />
          <meshLambertMaterial color="#120c0c" />
        </mesh>
        {[-0.05, -0.025, 0, 0.025, 0.05].map((x) => (
          <mesh key={x} position={[x, -0.09 - Math.sqrt(0.0049 - x * x) * 0.92, -0.103]}>
            <boxGeometry args={[0.008, 0.04, 0.012]} />
            <meshLambertMaterial color="#120c0c" />
          </mesh>
        ))}
      </group>
      <group ref={pumpkin} visible={false} position={[0, 1.08, 0]}>
        <mesh scale={[1.15, 1, 1.1]} castShadow>
          <sphereGeometry args={[0.38, 10, 8]} />
          <meshLambertMaterial color="#c45c38" />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <cylinderGeometry args={[0.03, 0.04, 0.12, 5]} />
          <meshLambertMaterial color="#3d8a68" />
        </mesh>
        <mesh position={[-0.1, 0.04, -0.32]}>
          <sphereGeometry args={[0.05, 6, 5]} />
          <meshLambertMaterial color="#1a1410" />
        </mesh>
        <mesh position={[0.1, 0.04, -0.32]}>
          <sphereGeometry args={[0.05, 6, 5]} />
          <meshLambertMaterial color="#1a1410" />
        </mesh>
      </group>
      <group ref={giant} visible={false} position={[0, 1.08, 0]} rotation={[-0.18, 0, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.85, 1.25, 0.22, 12]} />
          <meshLambertMaterial color="#c9a227" />
        </mesh>
        <mesh position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.48, 0.55, 0.5, 10]} />
          <meshLambertMaterial color="#d8b84a" />
        </mesh>
      </group>
      <group ref={pot} visible={false} position={[0, 1.12, 0]} rotation={[0.12, 0.2, 0]}>
        <mesh rotation={[Math.PI, 0, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.28, 0.32, 8]} />
          <meshLambertMaterial color="#6a5a48" />
        </mesh>
        <mesh position={[0.2, 0.02, 0]} rotation={[0, 0, 1.2]}>
          <torusGeometry args={[0.08, 0.018, 5, 10]} />
          <meshLambertMaterial color="#5a4a38" />
        </mesh>
      </group>
      {/* Run 85: the leaf and the flower sat inside the hair (its top is ~1.33 here), so neither showed; both now
          rest on the hair: leaf on the crown, flower tucked at the front right. */}
      <group ref={leaf} visible={false} position={[0, 1.3, 0.04]} rotation={[0.4, 0.2, 0.5]}>
        <mesh castShadow>
          <sphereGeometry args={[0.16, 6, 4]} />
          <meshLambertMaterial color="#3d8a42" />
        </mesh>
        <mesh position={[0, -0.08, 0]} scale={[0.6, 0.2, 1.1]}>
          <sphereGeometry args={[0.12, 5, 4]} />
          <meshLambertMaterial color="#2e6a32" />
        </mesh>
      </group>
      <group ref={bloom} visible={false} position={[0.1, 1.29, 0.08]}>
        <mesh>
          <sphereGeometry args={[0.07, 6, 5]} />
          <meshLambertMaterial color="#c45c38" />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <sphereGeometry args={[0.03, 5, 4]} />
          <meshLambertMaterial color="#e8d48a" />
        </mesh>
      </group>
    </group>
  );
}

export const SUIT_LOOK = {
  water: { tunic: "#2a8a86", sash: "#a8e4d4", pants: "#1c4e5a", boots: "#2a3e48" },
  heat: { tunic: "#b0302a", sash: "#f09a48", pants: "#4a1812", boots: "#2a1a14" },
};

/**
 * The player's hero. NUM-45 Run 547 CUSTOMIZER: `look` overrides the store pick (Player 2's preview),
 * and `preview` shows the plain customized clothes (no temple suit or outfit from an old file).
 */
export function N64Hero({ act, look: lookOver, preview }: { act?: FighterAct; look?: HeroLookPick; preview?: boolean } = {}) {
  const storePick = useGame((s) => s.heroLook);
  const pick = lookOver ?? storePick;
  // Every field falls back to the official boy hero look,
  // the same values the creator starts from, so world and creator always agree; a picked colour wins.
  const base = BOY_LOOK;
  const fresh = useFreshHero() || Boolean(preview); // NUM-88: the title screen (and Run 547 customizer preview) always shows the clean starting outfit
  const wear = useGame((s) => heroWearShown(s, fresh).wearSuit);
  const shirtOff = useGame((s) => heroWearShown(s, fresh).shirtOff) && !wear;
  // Temple suits recolour the whole outfit so they read at a glance: Water Suit blue-green with a pale
  // sea-foam sash, Heat Suit brick red with an ember-orange sash. The hero's own colours come back when taken off.
  const outfitId = useGame((s) => heroWearShown(s, fresh).heroOutfit) as Parameters<typeof heroOutfitById>[0];
  // Run 158 b36: a picked outfit recolours the same real hero model (face, hair and body stay his own).
  const suit = wear === "water" ? SUIT_LOOK.water : wear === "heat" ? SUIT_LOOK.heat : heroOutfitById(outfitId);
  // Run 547 CUSTOMIZER: the new hero rig reads the picked look (own tunic colour unless a suit / outfit is worn).
  const ctxLook: HeroLookPick = {
    ...base,
    ...(pick ?? {}),
    tunic: suit?.tunic ?? pick?.tunic ?? base.tunic,
    pants: suit?.pants ?? pick?.pants ?? base.pants,
    boots: suit?.boots ?? pick?.boots ?? base.boots,
  };
  return (
    <HeroLookCtx.Provider value={{ look: ctxLook, plainLook: Boolean(preview) }}>
      <Humanoid
        look={{
          tunic: suit?.tunic ?? pick?.tunic ?? base.tunic,
          sash: suit?.sash ?? "#c9a227",
          cap: undefined,
          hair: pick?.hair || base.hair,
          skin: pick?.skin ?? base.skin,
          boots: suit?.boots ?? pick?.boots ?? base.boots,
          pants: suit?.pants ?? pick?.pants ?? base.pants,
          shirt: "#e8dcc4", /* Run 177 HERO_BODY: cream sleeves */
          longHair: false,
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
          bare: shirtOff,
        }}
        hero
        moodId="hero"
        act={act}
      />
    </HeroLookCtx.Provider>
  );
}


/**
 * Run 436 NIGHT_VILLAGE: each villager's home door (nearest live village house). Run 551 NIGHT_HOMES: the village test
 * is villageNight.inVillage (Oakstead's hill, the old green, Hearth town, Oddwick), not 70 m round the old green.
 */
function bedHash(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}
const bedHomes = new Map<string, HomeRoute>();
function bedHome(id: string, x: number, z: number): HomeRoute {
  const hit = bedHomes.get(id);
  if (hit) return hit;
  let best: HomeRoute | null = null, bd = Infinity;
  for (const h of HOUSES) {
    if (h.world && h.world !== "meadow") continue;
    if (!houseLive(h) || h.id === "yours" || h.kind === "keep" || h.kind === "shrine" || h.locked) continue;
    const d = Math.hypot(h.x - x, h.z - z);
    if (d < bd) {
      bd = d;
      const door = doorOutSpot(h);
      // Just inside the doorway: from the doorstep toward the house middle, past the door face.
      const ix = h.x - door.x, iz = h.z - door.z, il = Math.hypot(ix, iz) || 1;
      best = homeRoute(h.id, { x: door.x, z: door.z }, { x: door.x + (ix / il) * 2.1, z: door.z + (iz / il) * 2.1 });
    }
  }
  const out = best ?? homeRoute("", { x, z }, { x, z });
  bedHomes.set(id, out);
  return out;
}

export function N64Person({
  look,
  x,
  z,
  seed = 0,
  facing = 0,
  chore,
  id,
  kid,
  stay,
  hearth,
  sit,
  floorY,
  holdTray,
  stroll,
  strollAt: strollAtProp,
  runs,
  children,
}: {
  look: HumanLook;
  x: number;
  z: number;
  seed?: number;
  facing?: number;
  chore?: "pick" | "wipe" | "hammer";
  id?: string;
  kid?: boolean;
  stay?: boolean;
  hearth?: { x: number; z: number; yaw: number; lighter?: boolean };
  sit?: boolean;
  floorY?: number;
  holdTray?: boolean;
  /** Run 329 ROUND_CITY: walk this closed loop of points forever (townsfolk on the city streets). */
  stroll?: { x: number; z: number }[];
  /** Optional shared index so a remount (or a long trade route) keeps its place on the loop. */
  strollAt?: { current: number };
  /** Run 551 RUNNERS (Kal t1520u): this villager runs (real running stride) instead of strolling. */
  runs?: boolean;
  children?: ReactNode;
}) {
  const root = useRef<THREE.Group>(null);
  const strollAtLocal = useRef(1);
  const strollAt = strollAtProp ?? strollAtLocal;
  const wasLined = useRef(false);
  const climbDown = useRef(0); // Run 148 MIRA_CLIMB
  const body = useMemo(() => npcBody(kid ? undefined : id, look), [id, kid, look]);
  // NUM-59: seven years on, the village kids are taller (visual only, so their games still work).
  const grownK = useGame((s) => kidScale(s.quests, Boolean(kid)));
  const shownLook = useMemo(() => {
    // Run 46: a look built from HERO_LOOK (e.g. the years kid) keeps the hero's cream undershirt as `shirt`, which a
    // villager wears as its body colour, so the tunic colour was lost. Such a look wears its tunic and its own trousers.
    const heroish = !look.kit && look.shirt === HERO_LOOK.shirt;
    const base = heroish ? { ...look, shirt: look.tunic, pantsOwn: true } : look;
    return kid || !id ? base : { ...base, build: body.build, stoop: body.stoop };
  }, [kid, id, look, body]);
  const pos = useRef(id && live.npcPos[id] ? { ...live.npcPos[id]! } : { x, z });
  const scareLoadSeen = useRef(villagerReload.epoch);
  // A remount (LOD/area swap) resumes the last shown heading, like pos, instead of snapping back to `facing`.
  const lastYaw = id ? live.npcPos[id]?.yaw : undefined;
  const yaw = useRef(typeof lastYaw === "number" ? lastYaw : facing);
  const shownYaw = useRef(typeof lastYaw === "number" ? lastYaw : facing);
  const gait = useRef(false);
  const scare = useRef(false);
  const wave = useRef(false);
  const mad = useRef(false);
  const sitPose = useRef(Boolean(sit));
  const seenBoom = useRef<object | null>(null);
  const bedT = useRef(0);
  /** Run 551: 0..1.6 s through the doorway (door swings open, step inside, gone); counts back down at dawn. */
  const inT = useRef(0);
  const flinch = useRef({ x: 0, z: 0, t: 0 });
  const moodHold = useRef(0);
  const warm = useRef(false);
  const wait = useRef(2 + (seed % 4));
  const dest = useRef({ x, z });
  const punch = useRef(0);
  const tag = useRef(0);
  const detour = useRef(seed % 2 ? 1 : -1);
  const detA = useRef(0);
  const detT = useRef(0);
  const prog = useRef({ d: Infinity, t: 0 });
  const flips = useRef(0);
  const parked = useRef<{ x: number; z: number } | null>(null);
  const farAcc = useRef(0);
  const farN = useRef(seed % 4);
  useFrame((st, dt0) => {
    // NUM-165: loaded during a scare while this villager stayed on screen: back to where the scare began.
    if (scareLoadSeen.current !== villagerReload.epoch) {
      const back = id ? villagerReload.places[id] : undefined;
      if (id && back && back.epoch > scareLoadSeen.current) {
        pos.current = { x: back.x, z: back.z };
        dest.current = { x: back.x, z: back.z };
        yaw.current = facing;
        shownYaw.current = facing;
        parked.current = null;
        detT.current = 0;
        prog.current = { d: Infinity, t: 0 };
        flips.current = 0;
        wait.current = 1;
        bedT.current = 0;
        inT.current = 0;
        gait.current = false;
        delete npcGoal[id];
      }
      scareLoadSeen.current = villagerReload.epoch;
    }
    if (!root.current) return;
    let dt = dt0;
    const talking = Boolean(id && live.talkNpc === id && live.talking);
    // Run 150: villagers far from the hero (>55 m) think every 4th frame with the summed dt (cheap on iPad).
    if (!talking && live.carryKid !== id && id !== "gale" && Math.hypot(live.x - pos.current.x, live.z - pos.current.z) > 55) {
      farAcc.current += dt0;
      farN.current = (farN.current + 1) % 4;
      if (farN.current) return;
      dt = Math.min(0.25, farAcc.current);
      farAcc.current = 0;
    } else farAcc.current = 0;
    const scenePose = id ? SCENE_POSE[id] : undefined;
    sitPose.current = Boolean(sit) || Boolean(scenePose?.sit);
    // Run 442: a posted (stay) villager still walks home at night, so keep the walked position then.
    // NUM-165 stage 2: a posted (stay) villager told to flee, fight or return keeps its walked position instead of
    // being put back on its spot every frame.
    const bedStay = stay && bedT.current <= 0 && !(id && villagerOrders[id]);
    let px = bedStay ? x : pos.current.x;
    let pz = bedStay ? z : pos.current.z;
    const px0 = px, pz0 = pz;
    const runK = runs ? 3.0 : 1;
    if (stroll && stroll.length > 1 && !talking && bedT.current <= 0 && inT.current <= 0) {
      // Run 329 ROUND_CITY: a townsperson strolling a loop round the streets.
      const tgt = stroll[strollAt.current % stroll.length]!;
      const dx = tgt.x - px;
      const dz = tgt.z - pz;
      const d = Math.hypot(dx, dz);
      if (d < 0.6) strollAt.current = (strollAt.current + 1) % stroll.length;
      else {
        const sp = 1.25 * runK * body.pace * dt;
        px += (dx / d) * Math.min(d, sp);
        pz += (dz / d) * Math.min(d, sp);
        yaw.current = Math.atan2(-dx, -dz);
      }
      gait.current = true;
    } else if (stroll && talking) {
      gait.current = false;
      yaw.current = Math.atan2(-(live.x - px), -(live.z - pz));
    } else if (id === "bram" && !live.house && live.carryKid !== "bram") {
      const homeD = Math.hypot(live.x - TREE_TRUNK.x, live.z - TREE_TRUNK.z);
      if (homeD > 6.5 && Math.abs(live.speed) > 4.5) {
        const tx = live.x - Math.sin(live.yaw + 1.05) * 1.9;
        const tz = live.z - Math.cos(live.yaw + 1.05) * 1.9;
        const d = Math.hypot(tx - px, tz - pz);
        if (d > 0.35) {
          px += ((tx - px) / d) * Math.min(d, 8.4 * dt);
          pz += ((tz - pz) / d) * Math.min(d, 8.4 * dt);
          yaw.current = Math.atan2(-(tx - px), -(tz - pz));
          gait.current = true;
        } else gait.current = false;
        if (!live.smashed.bramfollow) {
          live.smashed.bramfollow = true;
          payOnce("actors#1", 5);
        }
      }
    } else if (id === "ash" && live.ashFollow && !live.house) {
      const tx = live.x - Math.sin(live.yaw + 0.8) * 1.6;
      const tz = live.z - Math.cos(live.yaw + 0.8) * 1.6;
      const d = Math.hypot(tx - px, tz - pz);
      if (d > 0.4) {
        px += ((tx - px) / d) * Math.min(d, 7.2 * dt);
        pz += ((tz - pz) / d) * Math.min(d, 7.2 * dt);
        yaw.current = Math.atan2(-(tx - px), -(tz - pz));
        gait.current = true;
      } else gait.current = false;
    } else if (id === "gale") {
      if (live.balloonRide) {
        px = live.x + 0.38;
        pz = live.z + 0.22;
        yaw.current = live.yaw + 0.4;
      } else {
        px = live.balloonX + 2.15;
        pz = live.balloonZ + 1.35;
        yaw.current = Math.atan2(-(live.x - px), -(live.z - pz));
      }
      gait.current = false;
    } else if (id === "mira" && chore === "pick") {
      px = ORCHARD_LADDER.x;
      pz = ORCHARD_LADDER.z;
      yaw.current = ORCHARD_LADDER_YAW;
      gait.current = false;
    } else if ((!stay || Boolean(id && villagerOrders[id])) && !talking && !sit && !hearth) {
      let job = id && !live.house ? npcErrand(id, x, z) : null;
      // Run 150: an errand spot it could not reach (the way round failed twice): stand and wait there until the
      // errand changes, instead of treading on the spot against a fence.
      if (job && parked.current && Math.hypot(job.x - parked.current.x, job.z - parked.current.z) < 0.5) job = null;
      else parked.current = null;
      if (job) {
        const dx = job.x - px;
        const dz = job.z - pz;
        const d = Math.hypot(dx, dz);
        if (d > 0.9) {
          const elder = id === "oak4" || id === "oak5" || id === "nell" || id === "gran";
          const fleeing = Boolean(id && villagerOrders[id]?.act === "flee");
          // NUM-165 stage 2: running away is a run (over 3.3 m/s shows the run stride), not a stroll.
          const sp = fleeing ? Math.max(4.0, (kid ? 2.35 : elder ? 1.15 : 1.85) * runK) * body.pace * dt : (kid ? 2.35 : elder ? 1.15 : 1.85) * runK * body.pace * dt;
          const step = Math.min(d, sp);
          const nx = px + (dx / d) * step;
          const nz = pz + (dz / d) * step;
          // Run 150: progress watch. No metre gained in 5 s means the detour side is a dead end: flip it.
          if (d < prog.current.d - 1 || d > prog.current.d + 3) {
            prog.current = { d, t: 0 };
            flips.current = 0;
          }
          else if ((prog.current.t += dt) > 5) {
            prog.current = { d, t: 0 };
            detour.current = -detour.current;
            detT.current = 0;
            if (++flips.current >= 2) {
              flips.current = 0;
              parked.current = { x: job.x, z: job.z };
            }
          }
          const cx = px + Math.sin(detA.current) * step;
          const cz = pz + Math.cos(detA.current) * step;
          if (detT.current > 0 && !blockNpc(cx, cz, id)) {
            // Keep walking the committed side-step for a moment so the villager clears the corner instead of
            // turning back into the obstacle every frame.
            detT.current -= dt;
            px = cx;
            pz = cz;
            yaw.current = Math.atan2(-Math.sin(detA.current), -Math.cos(detA.current));
            gait.current = true;
          } else if (!blockNpc(nx, nz, id)) {
            px = nx;
            pz = nz;
            yaw.current = Math.atan2(-dx, -dz);
            gait.current = true;
          } else if (!blockNpc(nx, pz, id)) {
            px = nx;
            yaw.current = Math.atan2(-dx, -dz);
            gait.current = true;
          } else if (!blockNpc(px, nz, id)) {
            pz = nz;
            yaw.current = Math.atan2(-dx, -dz);
            gait.current = true;
          } else {
            // Run 150: blocked head-on (a tree, cart or stall now solid): walk round it. Try turning 45/90/135 deg,
            // keeping the side that worked last time so the villager doesn't flip-flop at the obstacle.
            gait.current = false;
            const base = Math.atan2(dx, dz);
            for (const turn of [0.785, 1.571, 2.356]) {
              let moved = false;
              for (const sgn of [detour.current, -detour.current]) {
                const a = base + turn * sgn;
                const ax = px + Math.sin(a) * step;
                const az = pz + Math.cos(a) * step;
                if (!blockNpc(ax, az, id)) {
                  px = ax;
                  pz = az;
                  detour.current = sgn;
                  detA.current = a;
                  detT.current = 0.6 + turn * 0.4;
                  yaw.current = Math.atan2(-Math.sin(a), -Math.cos(a));
                  gait.current = true;
                  moved = true;
                  break;
                }
              }
              if (moved) break;
            }
          }
          if (detT.current > 0 && !gait.current) detT.current = 0;
          if (id) npcGoal[id] = d;
        } else {
          gait.current = false;
          if (id) delete npcGoal[id];
        }
      } else {
      wait.current -= dt;
      if (wait.current <= 0) {
        let picked = false;
        for (let n = 0; n < 8; n++) {
          const a = Math.random() * Math.PI * 2;
          const r = 1.4 + Math.random() * 2.4;
          const tx = x + Math.cos(a) * r;
          const tz = z + Math.sin(a) * r;
          if (!blockNpc(tx, tz, id)) {
            dest.current = { x: tx, z: tz };
            picked = true;
            break;
          }
        }
        if (!picked) dest.current = { x: px, z: pz };
        wait.current = 2.4 + Math.random() * 5;
      }
      const dx = dest.current.x - px;
      const dz = dest.current.z - pz;
      const d = Math.hypot(dx, dz);
      if (id) {
        if (d > 0.35) npcGoal[id] = d;
        else delete npcGoal[id];
      }
      if (d > 0.35) {
        const sp = 1.35 * runK * body.pace * dt;
        px += (dx / d) * sp;
        pz += (dz / d) * sp;
        const hit = blockNpc(px, pz, id);
        if (hit) {
          px = hit.x;
          pz = hit.z;
          dest.current = { x: px, z: pz };
          wait.current = 1.2 + Math.random() * 2;
          gait.current = false;
        } else {
          yaw.current = Math.atan2(-dx, -dz);
          gait.current = true;
        }
      } else gait.current = false;
      }
    } else {
      gait.current = false;
    }
    if (hearth && !talking) {
      px = hearth.x;
      pz = hearth.z;
      yaw.current = hearth.yaw;
      sitPose.current = true;
      warm.current = Boolean(hearth.lighter);
    } else if (id && live.sit && !talking && Math.hypot(live.x - px, live.z - pz) < 3.4) {
      sitPose.current = true;
    }
    // Brief 5 §4: a guard standing at a post watches the hero walk by (eased by the capped turn below).
    if (!talking && !gait.current && !sitPose.current && look.kit === "guard" && !live.house && Math.hypot(live.x - px, live.z - pz) < 9 && sightClear(px, pz, live.x, live.z)) {
      yaw.current = Math.atan2(-(live.x - px), -(live.z - pz));
    } else if (stay && !talking && look.kit === "guard" && live.bellT <= 0) {
      // Run 23: once the hero walks off, a posted guard turns back to his post instead of staring after them.
      yaw.current = facing;
    } else if (!talking && !gait.current && !sitPose.current && !stay && !hearth && look.kit !== "guard" && live.bellT <= 0) {
      // Run 324: walkers who arrived at a stall, wall or closed shop were left facing into it. If something solid
      // is right in front, ease them toward the village green (or just turn around if the green is also blocked).
      const fx = -Math.sin(yaw.current);
      const fz = -Math.cos(yaw.current);
      if (npcSolidAt(px + fx * 1.7, pz + fz * 1.7)) {
        let want = Math.atan2(-(VX - px), -(VZ - pz));
        const wx = -Math.sin(want);
        const wz = -Math.cos(want);
        if (npcSolidAt(px + wx * 1.7, pz + wz * 1.7)) want = yaw.current + Math.PI;
        let d = want - yaw.current;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        yaw.current += Math.max(-2.4 * dt, Math.min(2.4 * dt, d));
      }
    }
    if (talking || (id === "mossbeard" && live.cine?.kind === "moss") || (live.cine?.kind === "story" && live.storyNpc === id)) yaw.current = Math.atan2(-(live.x - px), -(live.z - pz));
    if (live.bellT > 0) yaw.current = Math.atan2(-(BELL_AT.x - px), -(BELL_AT.z - pz));
    punch.current = Math.max(0, punch.current - dt);
    tag.current = Math.max(0, tag.current - dt);
    if (id && tag.current > 0 && kid && !talking && live.carryKid !== id) {
      if (live.hideBarrel || live.sit) {
        if (!live.smashed.hidetag) {
          live.smashed.hidetag = true;
          payOnce("actors#2", 7);
          sfx.ok();
        }
        tag.current = 0;
      } else {
      const dx = live.x - px;
      const dz = live.z - pz;
      const d = Math.hypot(dx, dz) || 1;
      if (d > 0.9) {
        px += (dx / d) * 4.4 * dt;
        pz += (dz / d) * 4.4 * dt;
        yaw.current = Math.atan2(-dx, -dz);
        gait.current = true;
      } else if (!live.smashed.kidtag) {
        live.smashed.kidtag = true;
        payOnce("actors#3", 6);
        sfx.ok();
        tag.current = 0;
      }
      }
    }
    if (id && !live.house) {
      const pd = Math.hypot(live.x - px, live.z - pz);
      // Run 430 REACTIONS (Payton): a swing, bomb or arrow near a villager never hurts them and no longer starts a
      // chase; they flinch back, make a face and say a short line over their head (reactions.ts, with a cooldown).
      {
        let kind: "slash" | "boom" | "arrow" | null = null;
        let fx = live.x, fz = live.z;
        if (live.slash && Math.hypot(live.slash.x - px, live.slash.z - pz) < (live.slash.r ?? 1.9) + 0.4) kind = "slash";
        else if (live.blast && live.blast !== seenBoom.current && Math.hypot(live.blast.x - px, live.blast.z - pz) < 9) {
          seenBoom.current = live.blast;
          kind = "boom";
          fx = live.blast.x;
          fz = live.blast.z;
        } else {
          for (const a of live.arrows) {
            if (Math.hypot(a.x - px, a.z - pz) < 1.3) {
              kind = "arrow";
              fx = a.x - a.vx;
              fz = a.z - a.vz;
              break;
            }
          }
        }
        if (kind) {
          const r = react(id, kind, live.playT, kid);
          if (r) {
            live.npcMood[id] = r.mood === "mad" ? "mad" : r.mood === "scared" ? "scared" : r.mood === "happy" ? "laugh" : "surprised";
            moodHold.current = 2.2;
            const ax = px - fx, az = pz - fz, al = Math.hypot(ax, az) || 1;
            flinch.current = { x: ax / al, z: az / al, t: kind === "boom" ? 0.5 : 0.32 };
            if (!gait.current) yaw.current = Math.atan2(-(fx - px), -(fz - pz));
          }
        }
        if (flinch.current.t > 0) {
          const k = Math.min(flinch.current.t, dt);
          flinch.current.t -= dt;
          px += flinch.current.x * 2.2 * k;
          pz += flinch.current.z * 2.2 * k;
        }
        if (moodHold.current > 0) {
          moodHold.current -= dt;
          if (moodHold.current <= 0 && ["surprised", "mad", "scared", "laugh"].includes(live.npcMood[id] ?? "")) delete live.npcMood[id];
        }
      }
      if (kid && pd < 3.4 && Math.abs(live.speed) > 15 && tag.current <= 0) {
        tag.current = 12;
      }
      if (pd < 1.1 && Math.abs(live.speed) > 2.4 && !live.mounted && !live.sit) {
        // Run 150: step aside smoothly (sideways off the hero's path, ~3 m/s) instead of a 0.48 m shove every frame,
        // which made villagers jump and skid through walls. Annoyance builds 5x slower than before.
        const fx = -Math.sin(live.yaw);
        const fz = -Math.cos(live.yaw);
        const side = (px - live.x) * fz - (pz - live.z) * fx >= 0 ? 1 : -1;
        px += (fz * side * 0.8 + fx * 0.6) * 3 * dt;
        pz += (-fx * side * 0.8 + fz * 0.6) * 3 * dt;
        live.npcBumps[id] = (live.npcBumps[id] ?? 0) + dt;
        if (pondU(px, pz) > 0.36) {
          live.npcMad[id] = Math.max(live.npcMad[id] ?? 0, 7);
          live.npcMood[id] = "mad";
          live.npcTarget[id] = "hero";
          if (!live.smashed.pondpush) {
            live.smashed.pondpush = true;
            payOnce("actors#4", 8);
            sfx.ok();
          }
        } else if (kid && Math.abs(live.speed) > 8) {
          tag.current = 12;
        } else if ((live.npcBumps[id] ?? 0) > 2.4) {
          live.npcMad[id] = Math.max(live.npcMad[id] ?? 0, 6);
          live.npcTarget[id] = "hero";
        }
      }
      if (live.shieldUp && pd < 1.3 && Math.abs(live.speed) > 2.4 && !kid) {
        const fx = -Math.sin(live.yaw);
        const fz = -Math.cos(live.yaw);
        px += fx * 0.7;
        pz += fz * 0.7;
        live.npcMad[id] = Math.max(live.npcMad[id] ?? 0, 5);
        live.npcMood[id] = "mad";
        if (!live.smashed.shieldbash) {
          live.smashed.shieldbash = true;
          payOnce("actors#5", 6);
          sfx.thud();
        }
      }
      if (live.rolling && pd < 1.35 && !kid) {
        scare.current = true;
        live.npcMad[id] = Math.max(live.npcMad[id] ?? 0, 3);
        if (!live.smashed.rollscare) {
          live.smashed.rollscare = true;
          payOnce("actors#6", 6);
          sfx.ok();
        }
      }
      if (live.talking && live.talkNpc === id && (live.hat || live.flowerHat)) {
        live.npcMood[id] = kid ? "laugh" : live.hat === "pot" ? "scared" : "laugh";
        if (!live.smashed.hathaha) {
          live.smashed.hathaha = true;
          payOnce("actors#7", 6);
          sfx.ok();
        }
      }
      if (live.wetT > 0.4 && pd < 1.15 && Math.abs(live.speed) > 3) {
        live.hint = "You dripped on them.";
        if (!live.smashed.dripnpc) {
          live.smashed.dripnpc = true;
          payOnce("actors#8", 5);
          sfx.ok();
        }
      }
      const anger = live.npcMad[id] ?? 0;
      mad.current = anger > 0 && !kid;
      scare.current = (anger > 0 && kid) || (live.lastBoom != null && Math.hypot((live.lastBoom.x) - px, live.lastBoom.z - pz) < 8);
      if (anger > 0) {
        const tid = live.npcTarget[id] ?? "hero";
        let tx = live.x;
        let tz = live.z;
        const other = tid !== "hero" ? live.npcPos[tid] : null;
        if (other) {
          tx = other.x;
          tz = other.z;
        } else if (kid) {
          tx = px + (px - live.x);
          tz = pz + (pz - live.z);
        }
        const dx = tx - px;
        const dz = tz - pz;
        const d = Math.hypot(dx, dz) || 1;
        if (d > 0.75) {
          const sp = (kid ? 3.4 : 5.2) * dt;
          px += (dx / d) * sp;
          pz += (dz / d) * sp;
          yaw.current = Math.atan2(-dx, -dz);
          gait.current = true;
        } else if (!kid && tid === "hero" && punch.current <= 0 && pd < 1.2) {
          // Run 150: a cross villager only shoves the air now (no damage); 2-hp punches from a bumped villager read
          // as a glitch (Payton). Starting a real fight (sword) still makes them cross and chase.
          punch.current = 0.75;
          sfx.thud();
        } else if (!kid && other && d < 0.9) {
          live.hint = "They are arguing about something.";
        }
      }
      if (live.hat === "mask" && pd < 3.2 && kid) {
        scare.current = true;
        live.npcMood[id] = "scared";
        const dx = px - live.x;
        const dz = pz - live.z;
        const d = Math.hypot(dx, dz) || 1;
        px += (dx / d) * 3.8 * dt;
        pz += (dz / d) * 3.8 * dt;
        if (!live.smashed.maskkids) {
          live.smashed.maskkids = true;
          payOnce("actors#9", 6);
          sfx.ok();
        }
      }
      if (live.carry === "cucco" && pd < 2.2 && !kid) {
        scare.current = true;
        if (!live.smashed.chickennpc) {
          live.smashed.chickennpc = true;
          live.listen = "They backed up. The chicken is judging them.";
        }
      }
      if (live.carry === "crate" && pd < 0.95 && Math.abs(live.speed) > 3) {
        live.npcMad[id] = Math.max(live.npcMad[id] ?? 0, 4);
        live.knock = { vx: Math.sin(live.yaw) * 6, vz: Math.cos(live.yaw) * 6, t: 0.35 };
        if (!live.smashed.cratebonk) {
          live.smashed.cratebonk = true;
          payOnce("actors#10", 5);
        }
      }
      if (live.townSheep && pd < 2.4) {
        scare.current = true;
      }
      if (live.jumpStretch > 0.4 && pd < 1.5 && !kid) {
        wave.current = true;
        if (!live.smashed.highfive) {
          live.smashed.highfive = true;
          payOnce("actors#11", 5);
          sfx.ok();
        }
      }
      if (live.spinning && pd < 4.5 && anger <= 0) {
        wave.current = true;
        live.hint = "They waved back.";
      } else if (anger <= 0) wave.current = false;
      if (live.swim && pd < 2.2) live.hint = "You're dripping on them.";
    }
    // Posted people (stall keepers behind counters, guards) stay where they were placed; only movers get the solids.
    const stuck = blockNpc(px, pz, id, !stay);
    if (stuck) {
      // Run 150: ease out of a solid (at most ~4 m/s) instead of snapping metres in one frame (a big collider's
      // push-out read as a teleport).
      const sx = stuck.x - px;
      const sz = stuck.z - pz;
      const sd = Math.hypot(sx, sz);
      const cap = Math.max(0.06, 4 * dt);
      const k = sd > cap ? cap / sd : 1;
      px += sx * k;
      pz += sz * k;
    }
    // Run 148 NPC_SPACE (Payton: iPad playability): walkers keep ~1.3 m from the hero instead of brushing through or
    // parking against him (blocking his path and filling the camera). Eased (<= 2.5 m/s), never for the one he is
    // talking to, a carried kid, or posted people.
    if (id && !stay && live.carryKid !== id && !(live.talking && live.talkNpc === id) && !live.house) {
      const ox = px - live.x, oz = pz - live.z;
      const od = Math.hypot(ox, oz);
      const R = kid ? 1.05 : 1.3;
      if (od < R) {
        const step = Math.min(R - od, 2.5 * dt);
        const nx = od > 1e-3 ? ox / od : Math.sin(seed * 7.1), nz = od > 1e-3 ? oz / od : Math.cos(seed * 7.1);
        px += nx * step;
        pz += nz * step;
      }
    }
    if (id && live.carryKid === id) {
      const back = live.mounted ? 0.48 : 0.05;
      px = live.x + Math.sin(live.yaw) * back;
      pz = live.z + Math.cos(live.yaw) * back;
      yaw.current = live.yaw;
      gait.current = false;
      sitPose.current = true;
    }
    const lineup =
      typeof window !== "undefined"
        ? (window as unknown as {
            __npcLineup?: {
              x: number; y: number; z: number; spacing: number; cols?: number; ids: string[]; yaw?: number;
              slots?: { x: number; z: number; yaw?: number }[];
            };
          }).__npcLineup
        : undefined;
    const lined = Boolean(lineup && id && lineup.ids.includes(id));
    if (lined && lineup && id) {
      const i = lineup.ids.indexOf(id);
      const slot = lineup.slots?.[i];
      const cols = lineup.cols && lineup.cols > 0 ? lineup.cols : lineup.ids.length;
      px = slot ? slot.x : lineup.x + (i % cols) * lineup.spacing;
      pz = slot ? slot.z : lineup.z + Math.floor(i / cols) * lineup.spacing;
      yaw.current = slot?.yaw ?? lineup.yaw ?? 0;
      shownYaw.current = yaw.current;
      gait.current = false;
      sitPose.current = false;
      climbDown.current = 1;
      root.current.visible = true;
      root.current.userData.noCull = true;
    } else if (wasLined.current) {
      px = x;
      pz = z;
      yaw.current = facing;
      shownYaw.current = facing;
    }
    wasLined.current = lined;
    pos.current = { x: px, z: pz };
    if (id) live.npcPos[id] = { x: px, z: pz, yaw: shownYaw.current, kid: Boolean(kid) };
    // Lineup may pass a y, but live.y is often a stale/warp height; prefer the real ground under the slot.
    const gy = id && live.carryKid === id
      ? live.y + (live.mounted ? 0.78 : 1.18)
      : id === "gale" && live.balloonRide ? live.y : (floorY && !lined ? floorY : heightAt(px, pz));
    // Run 148 MIRA_CLIMB: talking to Mira waited on live.climbed, which nothing ever set, so her talk never opened
    // (the TALK prompt hung). She now hops down from the apple ledge first (0.5 s), then the talk opens.
    let climbY = id === "mira" && chore === "pick" && !lined ? 1.85 : 0;
    if (climbY > 0) {
      const down = live.talking && live.talkNpc === id;
      climbDown.current = Math.max(0, Math.min(1, climbDown.current + (down ? dt : -dt) * 2));
      climbY *= 1 - climbDown.current;
      if (down && climbDown.current >= 1) live.climbed = true;
    }
    // Run 436 NIGHT_VILLAGE (Payton): as night falls, Oakstead villagers walk home one by one (staggered) and go
    // inside, so the village empties; at dawn they come back out. Not while talking to them or in a lineup.
    let bedHide = false;
    let bedMoved = false;
    // Run 551 NIGHT_HOMES (Kal t1520u): in every village (Oakstead's hill too, villageNight.inVillage) they walk home by
    // the stairs (path -> stair foot -> stair top -> doorstep), the door swings open, they step inside and are gone; at
    // dawn the door opens again, they step out and walk back down the stairs to their day.
    if (id && !lined && !(live.talking && live.talkNpc === id) && live.carryKid !== id && !live.house && inVillage(x, z)) {
      const dusk = live.dusk;
      const hr = gameClock().t;
      const morning = hr >= 3 && hr < 12;
      const at = 0.4 + bedHash(id) * 0.5;
      const want = morning ? dusk > at - 0.1 : dusk > at;
      const bed = bedT.current;
      bedT.current = Math.max(0, Math.min(1, bed + (want ? dt : -dt) * 0.5));
      const home = bedHome(id, x, z);
      const now = st.clock.elapsedTime;
      const walkTo = (tx: number, tz: number, speed: number) => {
        px = px0;
        pz = pz0;
        const hx = tx - px, hz = tz - pz, hd = Math.hypot(hx, hz);
        if (hd > 0.05) {
          const sp = Math.min(hd, speed * dt);
          px += (hx / hd) * sp;
          pz += (hz / hd) * sp;
          yaw.current = Math.atan2(-hx, -hz);
        }
        gait.current = hd > 0.05;
        bedMoved = true;
        return hd;
      };
      if (want && bedT.current > 0) {
        const atDoor = inT.current > 0 || Math.hypot(home.door.x - px0, home.door.z - pz0) < 0.7;
        if (!atDoor) {
          const tgt = homeStep(px0, pz0, home, "in") ?? home.door;
          walkTo(tgt.x, tgt.z, (runs ? 3.4 : 1.7) * Math.min(1, 0.5 + bedT.current * 2)); // Run 443: a steady walk
        } else {
          // At the doorstep: the door swings open, a beat, then in through the doorway and gone.
          inT.current = Math.min(1.6, inT.current + dt);
          if (inT.current < 1.45) openNpcDoor(home.id, now);
          const tgt = inT.current < 0.45 ? home.door : home.inside;
          walkTo(tgt.x, tgt.z, 1.5);
          if (inT.current < 0.45) yaw.current = Math.atan2(-(home.inside.x - px), -(home.inside.z - pz));
          bedHide = inT.current > 1.15;
        }
      } else if (inT.current > 0) {
        // Morning: the door opens and they step back out onto the doorstep.
        inT.current = Math.max(0, inT.current - dt);
        openNpcDoor(home.id, now);
        if (inT.current > 1.15) {
          px = home.inside.x;
          pz = home.inside.z;
          bedMoved = true;
          bedHide = true;
        } else walkTo(home.door.x, home.door.z, 1.5);
      } else if (!talking) {
        // Still on their own terrace or stairs: down the stairs first, never off the terrace wall.
        const out = homeStep(px0, pz0, home, "out");
        if (out) walkTo(out.x, out.z, runs ? 3.4 : 1.7);
      }
    }
    // Run 440: remember where the walk home took them, or next frame's start position undid the step.
    if (bedMoved) pos.current = { x: px, z: pz };
    root.current.position.set(px, gy + (sitPose.current && live.carryKid !== id ? 0.28 + (scenePose?.lift ?? 0) : 0) + climbY + (id ? npcHop[id] ?? 0 : 0), pz);
    // Run 148 NPC_SPACE: a villager standing between the camera and the hero (and near the camera) hides, so he never
    // fills the screen or covers the hero on iPad. Not the one being talked to. (Fog culling uses layers, so .visible is ours.)
    {
      let hide = false;
      if (lined) {
        root.current.visible = true;
      } else if (id && !(live.talking && live.talkNpc === id) && live.carryKid !== id) {
        const c = st.camera.position;
        const hx = live.x - c.x, hz = live.z - c.z;
        const L2 = hx * hx + hz * hz;
        if (L2 > 1) {
          const t = ((px - c.x) * hx + (pz - c.z) * hz) / L2;
          if (t > -0.05 && t < 0.88) {
            const qx = c.x + hx * t - px, qz = c.z + hz * t - pz;
            hide = qx * qx + qz * qz < 0.6 * 0.6;
          }
        }
      }
      root.current.visible = !hide && !bedHide;
    }
    // Turn toward the wanted heading at a capped rate (short way round): no snapping to face you when a
    // talk starts, or back to the errand when it ends. A carried kid rides your yaw 1:1.
    if (id && live.carryKid === id) shownYaw.current = yaw.current;
    else {
      let dy = yaw.current - shownYaw.current;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      // Clamp the turn's dt: on a hitch frame (iPad tab switch, shader compile) the raw dt can be 0.3-0.5 s,
      // which let a talk-start swing ~3 rad in one frame. 0.07 s keeps any single frame under ~0.53 rad.
      const tdt = Math.min(dt, 0.07);
      const maxStep = (kid ? 7.5 : 5.5) * tdt;
      shownYaw.current += Math.max(-maxStep, Math.min(maxStep, dy * Math.min(1, tdt * 9)));
    }
    root.current.rotation.y = lined && lineup ? (lineup.slots?.[lineup.ids.indexOf(id!) ]?.yaw ?? lineup.yaw ?? 0) : shownYaw.current;
  });
  return (
    <group ref={root} name={id ? `npc-${id}` : undefined} userData={{ noCamHit: true, noCamFade: true }}> {/* Run 452: no camera fade on villagers */}
      <group scale={grownK}>
      <Humanoid
        look={shownLook}
        kid={kid}
        chore={chore}
        gait={gait}
        scare={scare}
        talking={Boolean(id && live.talkNpc === id && live.talking)}
        wave={wave}
        mad={mad}
        sitPose={sitPose}
        warm={warm}
        moodId={id}
        holdTray={holdTray}
      />
      </group>
      {children}
    </group>
  );
}

export function N64Horse({ x, z, ground }: { x: number; z: number; ground?: (x: number, z: number) => number }) {
  // Run 362 TITLE_RIDE: the title ride is its own set with its own ground; pitch/steep checks follow it, not the overworld.
  const H = ground ?? heightAt;
  const root = useRef<THREE.Group>(null);
  const lF = useRef<THREE.Group>(null);
  const rF = useRef<THREE.Group>(null);
  const lB = useRef<THREE.Group>(null);
  const rB = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const neck = useRef<THREE.Group>(null);
  const lFk = useRef<THREE.Group>(null);
  const rFk = useRef<THREE.Group>(null);
  const lBk = useRef<THREE.Group>(null);
  const rBk = useRef<THREE.Group>(null);
  const phase = useRef(0);
  const beat = useRef(-1);
  const wasFast = useRef(false);
  // Smoothed gait so trot -> stop and walk -> gallop blend instead of snapping legs and bob.
  const gaitS = useRef({ move: 0, amp: 0.32, gait: 6.5, knee: 0.7, yaw: null as number | null, lean: 0, spd: 0, settle: 0, pitch: 0, trot: 0, gallop: 0 });
  const ears = useRef<(THREE.Mesh | null)[]>([]);
  // Idle life: which hind hoof is resting, weight sway, ear flicks, graze dips, alarm.
  const idle = useRef({ shift: 0, shiftT: 0, hoof: 1, flick: [0, 0], flickT: [1.3, 2.4], graze: 0, grazeT: 4, alarm: 0, neighCool: 0 });
  const restReins = useRef<THREE.Group>(null);
  const reinSegs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((st, dtRaw) => {
    if (!root.current) return;
    const dt = Math.min(dtRaw, 0.05);
    if (live.horseX == null || live.horseZ == null) {
      live.horseX = x;
      live.horseZ = z;
    }
    // Pen radius: she grazes within this of home, or of wherever you left her.
    const lim = 4.3;
    if (live.mounted && live.rideKind !== "bike") {
      live.horseX = live.x;
      live.horseZ = live.z;
      live.horseYaw = live.yaw;
      // Wherever you get off (or warp away while riding) is where she waits, unless that's her paddock.
      live.horseLeft = Math.hypot(live.x - x, live.z - z) > lim + 2 ? { x: live.x, z: live.z } : null;
      live.horseCall = false;
      live.horseFlee = 0;
      const fx = -Math.sin(live.yaw);
      const fz = -Math.cos(live.yaw);
      const rise = H(live.x + fx * 1.15, live.z + fz * 1.15) - H(live.x, live.z);
      // Run 58: she halts at a steep rise and you stay up (as in the Player's look-ahead). At a full gallop on a
      // slow frame the look-ahead could be overrun and this threw you off mid-stride near the spawn hill.
      if (rise > 0.95 && live.speed > 0) {
        live.speed = 0;
        live.hint = "Too steep for the horse. Hop off here.";
      }
    } else {
      const dx = live.x - (live.horseX ?? x);
      const dz = live.z - (live.horseZ ?? z);
      const d = Math.hypot(dx, dz) || 0.001;
      // Run 177 ANIMAL_CALM: walking (or a short dash) up to her never spooks her, so you can always mount. She only
      // moves off when you RUN straight at her for ~1.5 s from 10+ m away, and then at a trot, not a gallop.
      const rushing = chaseStep(horseChase, dt, d, live.groundSpeed);
      // A foe close to her spooks her too: she bolts away from it (not just from you running at her).
      const hx0 = live.horseX ?? x;
      const hz0 = live.horseZ ?? z;
      let foe: { x: number; z: number } | null = null;
      // Run 148 CALL_BRAVE: with you at her side she only shies from a foe nearly touching her, so you can get up and
      // ride off (a foe 5 m off kept her bolting, Mount never showed).
      // Run 148 CALL_CALM: 2.5 still let a foe at your side (1.1 m from you, FOE_GAP) spook her right after she came.
      let foeD = d < 4 ? 1.0 : 6;
      for (const f of Object.values(live.foeTrack)) {
        if (!f) continue;
        const fd = Math.hypot(f.x - hx0, f.z - hz0);
        if (fd < foeD) {
          foeD = fd;
          foe = f;
        }
      }
      // Run 148 CALL_BRAVE: answering a call she keeps coming past a foe (one shy whinny), instead of bolting and
      // dropping the call; a foe right by you used to make Call fail every time.
      if (!live.horseCall) live.horseShied = false;
      if (foe && live.horseCall) {
        if (!live.horseShied) {
          live.horseShied = true;
          live.hint = "She shies, but keeps coming.";
        }
        foe = null;
      }
      if (rushing || foe) live.horseFlee = Math.min(1.4, live.horseFlee + dt * 2);
      else if (!rushing) live.horseFlee = Math.max(0, live.horseFlee - dt * 0.8);
      if (live.horseFlee > 0.05 && foe) {
        live.horseCall = false;
        const ax = hx0 - foe.x;
        const az = hz0 - foe.z;
        const ad = Math.hypot(ax, az) || 0.001;
        const sp = 12 * dt;
        live.horseX = hx0 + (ax / ad) * sp;
        live.horseZ = hz0 + (az / ad) * sp;
        live.horseYaw = Math.atan2(-ax, -az);
        if (d < 8 && Math.random() < dt) live.hint = "She shies from the fang.";
      } else if (live.horseFlee > 0.05 && d < 18) {
        live.horseCall = false;
        const sp = 5.2 * dt;
        live.horseX = (live.horseX ?? x) - (dx / d) * sp;
        live.horseZ = (live.horseZ ?? z) - (dz / d) * sp;
        live.horseYaw = Math.atan2(dx, dz);
        if (d < 8) live.hint = "She trots off. Walk up to her, don't run.";
      } else if (live.horseCall) {
        live.horseYaw = Math.atan2(-dx, -dz);
        // Run 148 CALL_REACH: she stopped at 2.15 m but the Mount prompt needs 2.05 (WorldCanvas nearHorse), so a called
        // horse parked just out of reach with no prompt. She comes to 1.8 m now.
        if (d < 1.8) {
          live.horseCall = false;
          const hx0 = live.horseX ?? x;
          const hz0 = live.horseZ ?? z;
          live.horseLeft = Math.hypot(hx0 - x, hz0 - z) > lim + 2 ? { x: hx0, z: hz0 } : null;
          // Run 148 CALL_FACE: she arrived nose-first wherever she came from (once into a fence row, so riding straight
          // off went nowhere). Of 16 headings she turns to the one with the longest clear run (to 6 m), preferring
          // her own heading on a tie, so a mount rides straight out into open ground.
          let bestYaw = live.horseYaw ?? 0;
          let bestRun = -1;
          for (let k = 0; k < 16; k++) {
            const yaw = (live.horseYaw ?? 0) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
            const fx = -Math.sin(yaw);
            const fz = -Math.cos(yaw);
            let run = 0;
            for (let m = 1; m <= 6; m++) {
              if (blockNpc(hx0 + fx * m, hz0 + fz * m, undefined, true)) break;
              // A rise she refuses ("Too steep for the horse", > 0.95 per 1.15 m) counts as blocked too.
              if (H(hx0 + fx * m, hz0 + fz * m) - H(hx0 + fx * (m - 1), hz0 + fz * (m - 1)) > 0.7) break;
              run = m;
            }
            if (run > bestRun) {
              bestRun = run;
              bestYaw = yaw;
            }
          }
          live.horseYaw = bestYaw;
          sfx.neigh();
          live.hint = "Bramble. She's here.";
        } else {
          // Run 397 HORSE_TROT_IN: gallop, canter in, trot the last metres.
          const sp = callSpeed(d) * dt;
          const cx = live.horseX ?? x;
          const cz = live.horseZ ?? z;
          const ux = dx / d;
          const uz = dz / d;
          // Puddles, fords and streams are fine; deep water (pond, moat) she will not swim: she stops on the bank.
          const look = Math.max(sp, 1.3);
          if (deepForHorse(cx + ux * look, cz + uz * look) && !deepForHorse(cx, cz)) {
            live.horseCall = false;
            live.horseLeft = { x: cx, z: cz };
            live.horseRear = 1;
            sfx.neigh();
            live.hint = "Bramble won't swim. She waits on the bank.";
          } else {
            live.horseX = cx + ux * sp;
            live.horseZ = cz + uz * sp;
          }
        }
      }
    }
    let hx = live.horseX ?? x;
    let hz = live.horseZ ?? z;
    // Stay near home (the paddock, or where she was left) unless she is answering a call. A bolt used to
    // run her out of the paddock; leaving her out in the field used to snap her back to it.
    if (!live.mounted && !live.horseCall) {
      const cx = live.horseLeft?.x ?? x;
      const cz = live.horseLeft?.z ?? z;
      const dxp = hx - cx;
      const dzp = hz - cz;
      const pen = Math.hypot(dxp, dzp);
      if (pen > lim + 2) {
        // Run 148 HORSE_STAY (touch playtest): a spook (a meadow foe near her) cancelled a call 4 m from you and this
        // leash snapped her 35 m home in one frame, so Call never got her to you. Out past the pen, she waits there.
        live.horseLeft = { x: hx, z: hz };
      } else if (pen > lim) {
        hx = cx + (dxp / pen) * lim;
        hz = cz + (dzp / pen) * lim;
        live.horseX = hx;
        live.horseZ = hz;
      }
    }
    // Run 58: ridden, she stands where the rider's ground is (bridge decks, terraces, mid-jump), not on bare terrain
    // under it: the rider used to float up to 4 m over her after a crest or a jump while her hooves stayed on the grass.
    const hy = live.mounted ? live.y : H(hx, hz);
    const spd = live.mounted
      ? Math.abs(live.speed)
      : live.horseCall
        ? callSpeed(Math.hypot(live.x - hx, live.z - hz)) // Run 397: her legs match the gallop -> canter -> trot
        : live.horseFlee > 0.05
          ? 8
          : 0;
    const moving = spd > 0.45 && live.horseRear < 0.2 && !live.talking;
    if (live.mounted && wasFast.current && spd < 0.35 && Math.random() < 0.22) {
      live.horseRear = 1;
      sfx.neigh();
    }
    wasFast.current = spd > 8;
    if (!live.talking) live.horseRear = Math.max(0, live.horseRear - dt * 0.55);
    const gs = gaitS.current;
    const fast = Math.min(1, Math.max(0, (spd - 3.5) / 9.5));
    const ease = (rate: number) => 1 - Math.exp(-dt * rate);
    gs.move += ((moving ? 1 : 0) - gs.move) * ease(moving ? 7 : 5);
    gs.amp += (0.32 + fast * 0.4 - gs.amp) * ease(4);
    gs.gait += (6.5 + fast * 9.5 - gs.gait) * ease(4);
    gs.knee += ((spd > 12 ? 1.05 : 0.7) - gs.knee) * ease(4);
    // Keep the legs cycling while she slows so they settle mid-stride rather than freezing.
    if (gs.move > 0.02) live.horsePhase += dt * gs.gait * Math.max(0.35, gs.move);
    phase.current = live.horsePhase;
    // Lean into turns and sit back on the haunches when pulled up from a run.
    let yawRate = 0;
    if (gs.yaw != null && dt > 0) {
      let d = live.horseYaw - gs.yaw;
      d = d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      yawRate = d / dt;
    }
    gs.yaw = live.horseYaw;
    const leanT = live.mounted ? Math.max(-0.16, Math.min(0.16, yawRate * Math.min(1, spd / 6) * 0.06)) : 0;
    gs.lean += (leanT - gs.lean) * ease(6);
    const decel = dt > 0 ? (gs.spd - spd) / dt : 0;
    gs.spd = spd;
    const settleT = live.mounted && decel > 4 && spd < 7 ? Math.min(1, decel / 18) : 0;
    gs.settle += (settleT - gs.settle) * ease(settleT > gs.settle ? 10 : 2.5);
    live.horseLean = gs.lean;
    live.horseSettle = gs.settle;
    const mv = gs.move;
    const amp = gs.amp;
    // Distinct gaits, blended by speed: a four-beat walk (LH, LF, RH, RF), a two-beat trot (diagonal pairs
    // together) and a gallop (hinds then fores, close together, with a rocking back). Offsets are fractions of
    // a stride; blending them keeps the legs continuous through each change of gait.
    const smooth = (a: number, b: number, v: number) => {
      const u = Math.min(1, Math.max(0, (v - a) / (b - a)));
      return u * u * (3 - 2 * u);
    };
    const gallopT = live.mounted ? smooth(11, 14, spd) : 0;
    const trotT = smooth(4.5, 7.5, spd) * (1 - gallopT);
    gs.gallop += (gallopT - gs.gallop) * ease(3);
    gs.trot += (trotT - gs.trot) * ease(3);
    const wG = gs.gallop;
    const wT = gs.trot;
    const wW = Math.max(0, 1 - wG - wT);
    live.horseGallopW = live.mounted ? wG : 0;
    const TAU = Math.PI * 2;
    //               walk  trot  gallop
    // Run 110: a hoof is down when its leg passes vertical (knee straight), at stride fraction 0.5 - offset. The
    // gallop offsets put the hinds at 0.4/0.5 and the fores at 0.05/0.15 while the hoofbeats play at 0, 0.13, 0.26
    // (hind, diagonal pair, leading fore): every gallop beat sounded with no hoof on the ground. Now RH 0, LH + RF
    // 0.13, LF 0.26, on the beats.
    const offLF = TAU * (0.25 * wW + 0.0 * wT + 0.24 * wG);
    const offRF = TAU * (0.75 * wW + 0.5 * wT + 0.37 * wG);
    const offLB = TAU * (0.0 * wW + 0.5 * wT + 0.37 * wG);
    const offRB = TAU * (0.5 * wW + 0.0 * wT + 0.5 * wG);
    const step = (offset: number) => Math.sin(live.horsePhase + offset) * amp * mv + 0.05 * (1 - mv);
    const rear = Math.min(1, live.horseRear);
    // Walk: a small double nod; trot: a firm bounce on each diagonal; gallop: one long rise per stride.
    const bob =
      (Math.abs(Math.sin(live.horsePhase * 2)) * (0.02 * wW + 0.045 * wT) + (0.5 + 0.5 * Math.sin(live.horsePhase + 0.6)) * 0.06 * wG) * mv;
    const rock = Math.sin(live.horsePhase + 2.2) * 0.07 * wG * mv;
    // Body follows the ground fore and aft, so all four hooves meet the slope instead of the front pair sinking.
    const fx0 = -Math.sin(live.horseYaw ?? 0);
    const fz0 = -Math.cos(live.horseYaw ?? 0);
    const hf = H(hx + fx0 * 0.75, hz + fz0 * 0.75);
    const hb = H(hx - fx0 * 0.75, hz - fz0 * 0.75);
    const pitchT = Math.abs(hf - hb) < 1.2 ? Math.max(-0.32, Math.min(0.32, Math.atan2(hf - hb, 1.5))) : 0;
    gs.pitch += (pitchT - gs.pitch) * ease(8);
    live.horseBob = live.mounted ? bob : 0;
    live.horseRock = live.mounted ? rock + gs.pitch : 0;
    // Run 113: the rear after a gallop stop pitched her nose DOWN 0.7 rad (the rig faces -z, so + is nose up): she
    // dived onto her chest with the forelegs swept back and the hinds 15-17 cm in the air, the rider 24 cm off the
    // saddle. Now nose up, pivoting at the saddle (shifted back along her heading) so the rider stays seated, forelegs
    // folded, hinds under her; blended in by rear instead of snapping at 0.15. Order YXZ so pitch and lean are in
    // her own frame (XYZ pitched about world X: at a 90 degree heading the slope pitch and the rear rolled her sideways).
    const ra = rear * 0.7;
    const rw = Math.min(1, rear * 1.5);
    const sy = Math.sin(live.horseYaw ?? 0);
    const cy = Math.cos(live.horseYaw ?? 0);
    root.current.position.set(hx - 1.41 * Math.sin(ra) * sy, hy, hz - 1.41 * Math.sin(ra) * cy);
    root.current.rotation.order = "YXZ";
    root.current.rotation.set(ra - gs.settle * 0.07 + gs.pitch + rock, live.horseYaw, gs.lean);
    const knee = (offset: number) => Math.max(0, Math.sin(live.horsePhase + offset)) * gs.knee * mv + 0.12 * (1 - mv);
    const mixR = (a: number, b: number) => a + (b - a) * rw;
    if (lF.current) lF.current.rotation.x = mixR(step(offLF), 0.25);
    if (rF.current) rF.current.rotation.x = mixR(step(offRF), 0.12);
    if (lB.current) lB.current.rotation.x = mixR(step(offLB), -ra - 0.22);
    if (rB.current) rB.current.rotation.x = mixR(step(offRB), -ra - 0.3);
    if (lFk.current) lFk.current.rotation.x = mixR(knee(offLF), -1.75);
    if (rFk.current) rFk.current.rotation.x = mixR(knee(offRF), -1.55);
    if (lBk.current) lBk.current.rotation.x = mixR(knee(offLB), 0.25);
    if (rBk.current) rBk.current.rotation.x = mixR(knee(offRB), 0.3);
    {
      // Run 110: ground lock. The body sat at a fixed height plus a scripted bob, so a hoof only met the ground with
      // its leg exactly vertical: at rest all four hovered 3-5 cm, at a trot no hoof was ever down, at a gallop the
      // hooves were 9-20 cm up on the beats, and a rear (or settle) swung the hind hooves into the ground. Now the
      // body sits so the lowest hoof (legs, knees and body pitch as posed this frame, over the slope) is on the
      // ground; the trot bounce and gallop rise come from the legs themselves.
      const P = root.current.rotation.x;
      const cp = Math.cos(P);
      const sp = Math.sin(P);
      const slope = Math.tan(pitchT);
      let minC = Infinity;
      const legs = [[lF, lFk, 0.88, -0.46], [rF, rFk, 0.88, -0.46], [lB, lBk, 0.9, 0.5], [rB, rBk, 0.9, 0.5]] as const;
      for (const [hip, kn, hipY, hipZ] of legs) {
        const th = hip.current?.rotation.x ?? 0;
        const tk = th + (kn.current?.rotation.x ?? 0);
        const y = hipY - 0.36 * Math.cos(th) - 0.49 * Math.cos(tk);
        const z = hipZ - 0.36 * Math.sin(th) - 0.49 * Math.sin(tk);
        const wy = y * cp - z * sp;
        const wz = y * sp + z * cp;
        // The hoof's rim dips below its centre when the leg is angled.
        minC = Math.min(minC, wy + slope * wz - 0.075 * Math.abs(Math.sin(tk + P)));
      }
      // Never sinks more than 6 cm below the rest height: with every leg swung out (the gallop's suspension, legs
      // stretched fore and aft) the lowest hoof is high, and following it dropped her belly 30 cm toward the grass.
      // Run 113: rearing pitches her back 0.7 rad on the hinds, which lifts both hind hooves 15-17 cm (probe after a
      // gallop stop); the -6 cm floor kept her hovering on them, so a rear may drop as far as the hinds need.
      const lock = Number.isFinite(minC) ? Math.max(-0.06 - 0.3 * rear, -minC) : 0;
      root.current.position.y = hy + lock;
      // Run 113: the saddle (1.41 up, the rear pivot) also sinks by 1.41 (1 - cos) as she pitches; the rider follows it.
      live.horseBob = live.mounted ? lock - 1.41 * (1 - Math.cos(ra)) : 0;
      // Run 115: rider already posed this frame with last frame's saddle: move it by the difference (see riderSync).
      if (live.mounted && riderSync.root && riderSync.t === st.clock.elapsedTime) {
        const nb = live.horseBob * 0.92;
        riderSync.root.position.y += nb - riderSync.bob;
        riderSync.root.rotation.x += live.horseRock - riderSync.rock;
        riderSync.bob = nb;
        riderSync.rock = live.horseRock;
      }
    }
    // Tail: a lazy swish at rest, carried a little higher and streaming at speed (restrained).
    if (tail.current) {
      tail.current.rotation.x = 0.35 + wG * 0.25 + Math.sin(live.horsePhase * 0.8) * (0.06 + 0.1 * mv);
      tail.current.rotation.y = Math.sin(live.playT * 0.9) * 0.08 * (1 - mv) + Math.sin(live.horsePhase * 0.5) * 0.05 * mv;
    }
    // Idle: weight shifts from one hind leg to the other (the resting hoof cocked), ears flick and swivel, and
    // left alone she drops her head to graze. A foe within 9 m or you rushing her: head up, ears pinned, a neigh.
    const id = idle.current;
    const still = 1 - mv;
    let threatD = 99;
    for (const f of Object.values(live.foeTrack)) if (f) threatD = Math.min(threatD, Math.hypot(f.x - hx, f.z - hz));
    const threat = !live.talking && (threatD < 9 || live.horseFlee > 0.05);
    id.alarm += ((threat ? 1 : 0) - id.alarm) * ease(threat ? 6 : 1.2);
    id.neighCool = Math.max(0, id.neighCool - dt);
    if (threat && id.alarm > 0.5 && id.neighCool <= 0) {
      sfx.neigh();
      id.neighCool = 7;
    }
    id.shiftT -= dt;
    if (id.shiftT <= 0) {
      id.hoof = -id.hoof;
      id.shiftT = 3.5 + Math.random() * 4;
    }
    id.shift += (id.hoof - id.shift) * ease(1.6);
    const heroNear = Math.hypot(live.x - hx, live.z - hz) < 4.5;
    id.grazeT -= dt;
    if (id.grazeT <= 0) id.grazeT = 7 + Math.random() * 6;
    const wantGraze = still > 0.9 && !live.mounted && !heroNear && id.alarm < 0.2 && id.grazeT < 3.2;
    id.graze += ((wantGraze ? 1 : 0) - id.graze) * ease(wantGraze ? 1.4 : 3);
    if (still > 0.05 && rear < 0.15) {
      // Rest the off hind: hip drops a touch, that knee bends, the body sways over the standing leg.
      root.current.rotation.z += id.shift * 0.025 * still;
      root.current.position.x += Math.cos(live.horseYaw ?? 0) * id.shift * 0.03 * still;
      root.current.position.z += -Math.sin(live.horseYaw ?? 0) * id.shift * 0.03 * still;
      if (lBk.current) lBk.current.rotation.x += Math.max(0, -id.shift) * 0.55 * still;
      if (rBk.current) rBk.current.rotation.x += Math.max(0, id.shift) * 0.55 * still;
    }
    for (let i = 0; i < 2; i++) {
      id.flickT[i]! -= dt;
      if (id.flickT[i]! <= 0) {
        id.flick[i] = 1;
        id.flickT[i] = 1.5 + Math.random() * 3.5;
      }
      id.flick[i] = Math.max(0, id.flick[i]! - dt * 5);
      const e = ears.current[i];
      if (e) {
        const sd = i === 0 ? -1 : 1;
        // Pricked forward when alert, pinned back in alarm, a quick twitch now and then, swivel toward you.
        const toward = heroNear && !live.mounted ? 0.35 : 0;
        e.rotation.set(-0.25 + id.alarm * 0.75 - id.flick[i]! * 0.5 - toward * 0.2, sd * (0.15 * id.flick[i]!), sd * (0.22 + id.alarm * 0.35));
      }
    }
    if (neck.current) {
      const gx = live.x - hx;
      const gz = live.z - hz;
      const gd = Math.hypot(gx, gz);
      const glance = !live.mounted && gd < 7 ? Math.atan2(gx, gz) - (live.horseYaw ?? 0) : 0;
      let wrapped = glance;
      while (wrapped > Math.PI) wrapped -= Math.PI * 2;
      while (wrapped < -Math.PI) wrapped += Math.PI * 2;
      neck.current.rotation.y = Math.max(-0.6, Math.min(0.6, wrapped)) * 0.7;
      neck.current.rotation.x = rear * -0.55 - gs.settle * 0.2 + Math.sin(live.horsePhase * 0.5) * 0.08 * mv + Math.sin(live.playT * 1.2) * 0.03 * (1 - mv)
      // Graze dip (head to the grass), alarm (head high, a little toss).
      neck.current.rotation.x += id.graze * 0.85 * still - id.alarm * 0.22 + Math.sin(live.playT * 7) * 0.04 * id.alarm;
    }
    // Reins: from the bit rings to the rider's actual hands while mounted (two sagging segments a side);
    // otherwise the resting pair loops back to the saddle.
    const live2 = live.mounted && live.reinOk && neck.current;
    if (restReins.current) restReins.current.visible = !live2;
    for (const m of reinSegs.current) if (m) m.visible = Boolean(live2);
    if (live2 && neck.current) {
      const r = root.current;
      r.updateWorldMatrix(true, false);
      neck.current.updateMatrix();
      const cy = Math.cos(live.yaw);
      const sy = Math.sin(live.yaw);
      for (let side = 0; side < 2; side++) {
        const o = side * 3;
        const lx = live.reinHands[o]!;
        const ly = live.reinHands[o + 1]!;
        const lz = live.reinHands[o + 2]!;
        _reinB.set(live.x + lx * cy + lz * sy, live.y + ly, live.z - lx * sy + lz * cy);
        r.worldToLocal(_reinB);
        _reinA.set(side === 0 ? -0.12 : 0.12, 0.42, -0.9).applyMatrix4(neck.current.matrix);
        const len = _reinA.distanceTo(_reinB);
        _reinM.addVectors(_reinA, _reinB).multiplyScalar(0.5);
        _reinM.y -= Math.min(0.12, len * 0.07);
        for (let k = 0; k < 2; k++) {
          const seg = reinSegs.current[side * 2 + k];
          if (!seg) continue;
          const p0 = k === 0 ? _reinA : _reinM;
          const p1 = k === 0 ? _reinM : _reinB;
          _reinD.subVectors(p1, p0);
          const l = _reinD.length();
          if (!(l > 0.001) || !Number.isFinite(l)) {
            seg.visible = false;
            continue;
          }
          seg.position.addVectors(p0, p1).multiplyScalar(0.5);
          seg.quaternion.setFromUnitVectors(_reinZ, _reinD.multiplyScalar(1 / l));
          seg.scale.set(1, 1, l);
        }
      }
    }
    if (moving) {
      // Hoofbeats land on each gait's own footfall pattern (walk 4-beat, trot 2-beat diagonal pairs, gallop 3-beat
      // then the suspension), surface-dependent. Standing still makes none.
      const gait = live.mounted && live.horseGallopW > 0.5 ? "gallop" : gs.trot > 0.5 ? "trot" : gaitFor(spd) === "gallop" ? "gallop" : "walk";
      const hits = hoofHits(beat.current, live.horsePhase, gait, spd);
      beat.current = live.horsePhase;
      if (hits.length) {
        const wet = standingInWater(hx, hz);
        if (wet) {
          splashAt(hx, hz, hy + 0.05, spd > 10);
          sfx.hoofOn("water", hits[0].accent);
        } else {
          const ground = live.dungeon ? "dungeon" : horseGround(hx, hz); // Run 397: rocky slopes ring as stone
          for (const h of hits) sfx.hoofOn(ground, h.accent * (spd > 12 ? 1.15 : 1));
        }
      }
    } else beat.current = live.horsePhase;
  });
  // Clover — dark brown with a white mane (Payton, 26 Nov).
  const coat = "#4a2c1a";
  const dark = "#1a1612";
  const mane = "#1a1410";
  const hoof = "#1a1410";
  const leather = "#4a2e18";
  const blanket = "#8a3038";
  // Run 158 b28: one vertex-coloured material for every sculpted part (coat, belly, socks, blaze, mane, tail).
  const hide = matLamb("#ffffff", { vertexColors: true, rim: true });
  const leg = (side: number, front: boolean) => {
    const ref = front ? (side < 0 ? lF : rF) : side < 0 ? lB : rB;
    const knee = front ? (side < 0 ? lFk : rFk) : side < 0 ? lBk : rBk;
    return (
      <group key={`${front ? "f" : "b"}${side}`} ref={ref} position={[side * 0.215, front ? 0.88 : 0.9, front ? -0.46 : 0.5]}>
        {/* Run 158 b28 SMOOTH_HORSE: a sculpted forearm / gaskin (one smooth sweep from inside the body to the joint). */}
        <mesh geometry={horseUpperLegGeo(front)} castShadow>
          {hide}
        </mesh>
        <group ref={knee} position={[0, -0.36, 0]}>
          {/* Cannon, fetlock and pastern in one piece; the off hind keeps its white sock. */}
          <mesh geometry={horseLowerLegGeo(side > 0 && !front)} castShadow>
            {hide}
          </mesh>
          {/* Run 133: 6 mm higher: the wider Run 131 hoof edge dipped to -2 cm on a tilted gallop frame. */}
          <mesh name="horseHoof" position={[0, -0.439, 0.02]} castShadow>
            <cylinderGeometry args={[0.078, 0.092, 0.09, 6]} />
            {lamb(hoof)}
          </mesh>
        </group>
      </group>
    );
  };
  return (
    <group ref={root} position={[x, H(x, z), z]} rotation={[0, 0.6, 0]}>
      <GroundBlob radius={0.9} opacity={0.28} y={0.02} />
      {/* Run 158 b28 SMOOTH_HORSE (Payton: "boxy"): one smooth sculpted body (deep chest, sprung barrel, round rump)
          replaces the faceted cylinder + two dodecahedra; same size, top still under the saddle. */}
      <mesh geometry={horseBodyGeo()} castShadow>
        {hide}
      </mesh>
      {/* saddle blanket, saddle, girth */}
      <mesh position={[0, 1.28, 0.02]} castShadow>
        <boxGeometry args={[0.62, 0.06, 0.7]} />
        {lamb(blanket)}
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={`flap${sd}`} position={[sd * 0.3, 1.15, 0.02]} rotation={[0, 0, sd * 0.18]}>
          <boxGeometry args={[0.04, 0.26, 0.66]} />
          {lamb(blanket)}
        </mesh>
      ))}
      <mesh position={[0, 1.28, 0.02]}>
        <boxGeometry args={[0.64, 0.025, 0.74]} />
        {lamb("#c9a24a")}
      </mesh>
      <mesh position={[0, 1.36, -0.02]} castShadow>
        <boxGeometry args={[0.34, 0.1, 0.42]} />
        {lamb(leather)}
      </mesh>
      <mesh position={[0, 1.44, -0.16]} rotation={[-0.5, 0, 0]} castShadow>
        <boxGeometry args={[0.32, 0.14, 0.08]} />
        {lamb("#3a2414")}
      </mesh>
      <mesh position={[0, 1.44, 0.16]} rotation={[0.45, 0, 0]} castShadow>
        <boxGeometry args={[0.3, 0.12, 0.08]} />
        {lamb("#3a2414")}
      </mesh>
      <mesh position={[0, 1.05, 0.02]} rotation={[0, 0, Math.PI / 2]}>
        <boxGeometry args={[0.04, 0.66, 0.06]} />
        {lamb(leather)}
      </mesh>
      {/* Stirrups: a leather from each side of the saddle down to a metal iron where the rider's boot sits. */}
      {[-1, 1].map((sd) => (
        <group key={`stir${sd}`} position={[sd * 0.335, 1.3, -0.04]} rotation={[0.22, 0, sd * 0.06]} name="stirrup">
          <mesh position={[0, -0.23, 0]}>
            <boxGeometry args={[0.022, 0.46, 0.04]} />
            {lamb("#3a2414")}
          </mesh>
          <mesh position={[0, -0.5, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.055, 0.011, 4, 8]} />
            {lamb("#8a8a90", { kind: "metal" })}
          </mesh>
          <mesh position={[0, -0.55, 0]}>
            <boxGeometry args={[0.03, 0.014, 0.1]} />
            {lamb("#6a6a70", { kind: "metal" })}
          </mesh>
        </group>
      ))}
      <group ref={neck} position={[0, 1.18, -0.62]}>
        {/* Run 158 b28 SMOOTH_HORSE: a curved, crested neck, a sculpted head (cheeks, long face, soft muzzle, the blaze
            painted in) and a flowing mane ribbon with a forelock, each one smooth sweep. */}
        <mesh geometry={horseNeckGeo()} castShadow>
          {hide}
        </mesh>
        <mesh geometry={horseManeGeo()}>
          {hide}
        </mesh>
        <mesh geometry={horseHeadGeo()} castShadow>
          {hide}
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={`nos${sd}`} position={[sd * 0.04, 0.36, -1.03]}>
            <boxGeometry args={[0.03, 0.03, 0.02]} />
            {lamb("#1a1008")}
          </mesh>
        ))}
        {[-1, 1].map((sd) => (
          <group key={`eye${sd}`} position={[sd * 0.127, 0.62, -0.64]}>
            <mesh>
              <sphereGeometry args={[0.034, 6, 5]} />
              {lamb("#1a1410")}
            </mesh>
            <mesh position={[sd * 0.012, 0.012, -0.018]}>
              <sphereGeometry args={[0.01, 4, 3]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
        {[-1, 1].map((sd) => (
          <mesh key={`ear${sd}`} ref={(m) => { ears.current[sd < 0 ? 0 : 1] = m; }} position={[sd * 0.08, 0.77, -0.5]} rotation={[-0.25, 0, sd * 0.22]} castShadow>
            <coneGeometry args={[0.045, 0.17, 7]} />
            {lamb(coat)}
          </mesh>
        ))}
        {/* bridle */}
        <mesh position={[0, 0.56, -0.72]}>
          <boxGeometry args={[0.27, 0.03, 0.03]} />
          {lamb(leather)}
        </mesh>
        <mesh position={[0, 0.44, -0.92]} rotation={[0.4, 0, 0]}>
          <boxGeometry args={[0.2, 0.03, 0.04]} />
          {lamb("#c9a24a")}
        </mesh>
        <group ref={restReins}>
          {[-1, 1].map((sd) => (
            <mesh key={`rein${sd}`} position={[sd * 0.09, 0.26, -0.55]} rotation={[0.9, 0, sd * 0.15]}>
              <boxGeometry args={[0.015, 0.02, 0.7]} />
              {lamb(leather)}
            </mesh>
          ))}
        </group>
      </group>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={`liveRein${i}`}
          name={`liveRein${i}`}
          visible={false}
          ref={(m) => {
            reinSegs.current[i] = m;
          }}
        >
          <boxGeometry args={[0.016, 0.014, 1]} />
          {lamb(leather)}
        </mesh>
      ))}
      <group ref={tail} position={[0, 1.18, 0.8]}>
        {/* Run 158 b28: a full tail arching off the dock and falling in one smooth switch. */}
        <mesh geometry={horseTailGeo()} castShadow>
          {hide}
        </mesh>
      </group>
      {[-1, 1].map((sd) => leg(sd, true))}
      {[-1, 1].map((sd) => leg(sd, false))}
    </group>
  );
}

export function AppleOrchard({ x, z }: { x?: number; z?: number } = {}) {
  const p = ORCHARD_TREE;
  const ox = x ?? p.x;
  const oz = z ?? p.z;
  const y = heightAt(ox, oz);
  const lx = ORCHARD_LADDER.x - ox;
  const lz = ORCHARD_LADDER.z - oz;
  return (
    <group position={[ox, y, oz]}>
      <mesh position={[0, 2.4, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.42, 4.8, 8]} />
        {lamb("#5a3d24")}
      </mesh>
      <mesh position={[0, 5.1, 0]} castShadow>
        <icosahedronGeometry args={[2.15, 0]} />
        {lamb("#2a6a28")}
      </mesh>
      <mesh position={[0.9, 4.6, 0.4]} castShadow>
        <icosahedronGeometry args={[1.35, 0]} />
        {lamb("#3d8a32")}
      </mesh>
      <group position={[lx, 0, lz]} rotation={[0, 0.2, 0]}>
        <mesh position={[0, 1.4, 0]} castShadow>
          <boxGeometry args={[0.08, 2.8, 0.08]} />
          {lamb("#6a4a28")}
        </mesh>
        <mesh position={[0.42, 1.4, 0]} castShadow>
          <boxGeometry args={[0.08, 2.8, 0.08]} />
          {lamb("#6a4a28")}
        </mesh>
        {[0.4, 0.9, 1.4, 1.9, 2.4].map((yy) => (
          <mesh key={yy} position={[0.21, yy, 0]}>
            <boxGeometry args={[0.5, 0.06, 0.08]} />
            {lamb("#5a3a20")}
          </mesh>
        ))}
      </group>
    </group>
  );
}

export type RupeeTint = "green" | "blue" | "red" | "gold";
// NUM-129: glimmers have their own look: a four-point sparkle star in amber / aqua / pink / sun-yellow by value
// (the tint keys stay as internal ids). Values per tint are unchanged.
const RUPEE_PALETTE: Record<RupeeTint, string> = { green: "#f2a33c", blue: "#35c4dc", red: "#f06ab0", gold: "#ffe27a" };
export function rupeeTintFor(n: number): RupeeTint {
  if (n >= 50) return "gold";
  if (n >= 20) return "red";
  if (n >= 5) return "blue";
  return "green";
}
// NUM-129: a glimmer is a four-point sparkle star (it used to be a long six-sided crystal).
const RUPEE_GEO = (() => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 2 - (i * Math.PI) / 4;
    const r = i % 2 === 0 ? 0.32 : 0.105;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) sh.moveTo(x, y);
    else sh.lineTo(x, y);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 2 });
  g.center();
  return g;
})();
export function RupeeMesh({ tint = "green", scale = 1, fog = true }: { tint?: RupeeTint; scale?: number; fog?: boolean }) {
  return (
    <mesh scale={scale} castShadow geometry={RUPEE_GEO}>
      <meshLambertMaterial color={RUPEE_PALETTE[tint]} emissive={RUPEE_PALETTE[tint]} emissiveIntensity={0.35} fog={fog} />
    </mesh>
  );
}
export function HeartContainerMesh({ scale = 1, fog = true, blue = false }: { scale?: number; fog?: boolean; /** Run 176: blue heart = full refill. */ blue?: boolean }) {
  const col = blue ? "#3a70c8" : "#c45c38";
  return (
    <group scale={scale}>
      <mesh position={[-0.12, 0.06, 0]} castShadow>
        <sphereGeometry args={[0.16, 8, 6]} />
        <meshLambertMaterial color={col} emissive={blue ? col : "#000000"} emissiveIntensity={blue ? 0.35 : 0} fog={fog} />
      </mesh>
      <mesh position={[0.12, 0.06, 0]} castShadow>
        <sphereGeometry args={[0.16, 8, 6]} />
        <meshLambertMaterial color={col} emissive={blue ? col : "#000000"} emissiveIntensity={blue ? 0.35 : 0} fog={fog} />
      </mesh>
      <mesh position={[0, -0.12, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
        <boxGeometry args={[0.22, 0.22, 0.18]} />
        <meshLambertMaterial color={col} emissive={blue ? col : "#000000"} emissiveIntensity={blue ? 0.35 : 0} fog={fog} />
      </mesh>
    </group>
  );
}

export function SongAura() {
  const g = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (!g.current) return;
    const a = live.songAura;
    if (!a) {
      g.current.visible = false;
      return;
    }
    a.t += dt;
    g.current.visible = true;
    g.current.position.set(live.x, live.y + 0.08, live.z);
    const u = Math.min(1, a.t / 2.2);
    g.current.scale.setScalar(1.2 + u * 6);
    const mat = g.current.material as THREE.MeshBasicMaterial;
    mat.color.set(a.color);
    mat.opacity = 0.45 * (1 - u);
    if (a.t > 2.2) live.songAura = null;
  });
  return (
    <mesh ref={g} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.6, 0.85, 24]} />
      <meshBasicMaterial color="#c9a227" transparent opacity={0.4} depthWrite={false} />
    </mesh>
  );
}

export function N64Sign({ x, z }: { x: number; z: number }) {
  const y = heightAt(x, z);
  const hit = useRef(false);
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (hit.current || live.house) {
      if (g.current && hit.current) g.current.rotation.set(0.35, 0.15, 0.4);
      return;
    }
    if (live.slash && Math.hypot(live.slash.x - x, live.slash.z - z) < 1.4) {
      hit.current = true;
      if (!live.smashed.signslash) {
        live.smashed.signslash = true;
        payOnce(`actors#12:${x},${z}`, 6);
        sfx.ok();
      }
    }
  });
  return (
    <group ref={g} position={[x, y, z]}>
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.05, 0.06, 1.1, 6]} />
        {lamb("#5a3a20")}
      </mesh>
      <mesh position={[0, 1.2, 0.04]}>
        <boxGeometry args={[0.7, 0.42, 0.06]} />
        {lamb("#6a4a28")}
      </mesh>
    </group>
  );
}

export function N64Note({ x, z }: { x: number; z: number }) {
  const y = heightAt(x, z);
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 1.15, 0.12]} rotation={[0, 0.2, 0.05]}>
        <planeGeometry args={[0.35, 0.28]} />
        <meshLambertMaterial color="#efe6d4" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 1.4, 0]}>
        <cylinderGeometry args={[0.08, 0.1, 2.8, 6]} />
        {lamb("#5a3d24")}
      </mesh>
    </group>
  );
}

export function N64Gossip({ x, z }: { x: number; z: number }) {
  const y = heightAt(x, z);
  const eye = useRef<THREE.Mesh>(null);
  const paid = useRef((useGame.getState().seenItems ?? []).includes(`s:gossip-${Math.round(x)}-${Math.round(z)}`));
  useFrame(({ clock }) => {
    if (eye.current) eye.current.scale.y = 0.7 + Math.sin(clock.elapsedTime * 2.2) * 0.15;
    if (paid.current || !live.songOk) return;
    if (Math.hypot(live.x - x, live.z - z) > 2.6) return;
    paid.current = true;
    if (useGame.getState().discover(`s:gossip-${Math.round(x)}-${Math.round(z)}`)) {
      const n = payOnce(`actors#13:${x},${z}`, 5);
      if (n > 0) revealItem("coin");
      live.hint = "The gold eye blinks. It leaves a glimmer.";
      sfx.get();
    }
  });
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <sphereGeometry args={[0.42, 10, 8]} />
        {lamb("#6a6560")}
      </mesh>
      <mesh ref={eye} position={[0, 0.62, 0.32]}>
        <sphereGeometry args={[0.08, 8, 6]} />
        {lamb("#c9a227", { emissive: "#c9a227", emit: 0.6 })}
      </mesh>
    </group>
  );
}

export function N64Well({ x, z }: { x: number; z: number }) {
  const y = heightAt(x, z);
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.72, 0.82, 0.56, 10]} />
        {lamb("#8a8a82")}
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <cylinderGeometry args={[0.52, 0.52, 0.12, 10]} />
        {lamb("#2a4a58")}
      </mesh>
    </group>
  );
}

/**
 * Low-poly campfire flame: a cluster of tongues in unlit fire colours (no emissive overdrive, so ACES never
 * blows them out to a white pyramid), a soft additive glow sprite and a warm pool on the ground.
 */
export function Flame({ scale = 1, light = true, floor = true }: { scale?: number; light?: boolean; floor?: boolean }) {
  const tongues = useRef<THREE.Group>(null);
  const sparks = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Sprite>(null);
  const tex = useMemo(() => flameGlowTex(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (tongues.current) {
      tongues.current.children.forEach((c, i) => {
        const b = FLAME_BITS[i]!;
        const flick = 0.82 + Math.sin(t * (7.5 + i * 1.9) + i * 1.3) * 0.14 + Math.sin(t * 17 + i * 4) * 0.06;
        c.scale.set(b.r * (0.94 + Math.sin(t * 11 + i) * 0.06), b.h * flick, b.r * (0.94 + Math.cos(t * 9 + i) * 0.06));
        c.position.y = b.y + b.h * flick * 0.5;
        c.rotation.y = i * 0.9 + Math.sin(t * 2.2 + i) * 0.25;
        c.rotation.z = b.lean + Math.sin(t * 3.1 + i * 2) * 0.06;
      });
    }
    if (glow.current) {
      const g = 1 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 13.1) * 0.03;
      glow.current.scale.set(1.9 * g, 1.9 * g, 1);
    }
    if (sparks.current) {
      sparks.current.children.forEach((c, i) => {
        const u = (t * 0.42 + i * 0.137) % 1;
        c.position.set(Math.sin(i * 2.5 + t * 0.7) * 0.18 * (0.4 + u), 0.35 + u * 1.5, Math.cos(i * 1.9 + t * 0.5) * 0.18 * (0.4 + u));
        c.scale.setScalar(Math.max(0.001, (1 - u) * 0.035));
      });
    }
  });
  return (
    <group scale={scale}>
      {light ? <pointLight color="#ff9a38" intensity={2.2 * scale} distance={7 * scale} decay={2} position={[0, 0.45, 0]} /> : null}
      {floor ? (
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
          <planeGeometry args={[2.6, 2.6]} />
          <meshBasicMaterial map={tex} color="#ff8a30" transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      ) : null}
      <group ref={tongues}>
        {FLAME_BITS.map((b, i) => (
          <mesh key={i} position={[b.x, b.y, b.z]}>
            <coneGeometry args={[1, 1, 6]} />
            <meshBasicMaterial color={b.c} transparent opacity={b.o} depthWrite={false} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <sprite ref={glow} position={[0, 0.55, 0]} renderOrder={3}>
        <spriteMaterial map={tex} color="#ff9440" transparent opacity={0.32} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <group ref={sparks}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i}>
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color="#ffb040" toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Tongues: deep red-orange outside and low, orange through the body, a yellow core poking out the top. */
const FLAME_BITS = [
  { x: 0.13, y: 0.1, z: 0.05, r: 0.15, h: 0.5, lean: -0.25, c: "#e0441a", o: 0.95 },
  { x: -0.12, y: 0.1, z: 0.07, r: 0.14, h: 0.46, lean: 0.25, c: "#d83c16", o: 0.95 },
  { x: 0.02, y: 0.1, z: -0.13, r: 0.15, h: 0.52, lean: 0.05, c: "#e65018", o: 0.95 },
  { x: 0, y: 0.1, z: 0, r: 0.24, h: 0.78, lean: 0, c: "#ff7a22", o: 0.9 },
  { x: 0.05, y: 0.14, z: 0.06, r: 0.14, h: 0.86, lean: -0.08, c: "#ffae36", o: 0.9 },
  { x: -0.04, y: 0.16, z: -0.02, r: 0.08, h: 0.92, lean: 0.06, c: "#ffe07a", o: 0.95 },
];

let flameTex: THREE.Texture | null = null;
function flameGlowTex() {
  if (flameTex) return flameTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.5)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  flameTex = new THREE.CanvasTexture(c);
  return flameTex;
}


/* Run 293 LEGWEAR helpers: a gathered band / strap round a limb, and a pleated skirt or kilt. */
const legBandGeos = new Map<string, THREE.BufferGeometry>();
function LegBand({ y, r, color, h, buckle }: { y: number; r: number; color: string; h: number; buckle?: boolean }) {
  const key = `${r.toFixed(4)},${h}`;
  let g = legBandGeos.get(key);
  if (!g) {
    const prof: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      prof.push([r * (1.05 + 0.08 * Math.sin(Math.PI * t)), h * (0.5 - t)]);
    }
    g = lathe(prof, 20);
    legBandGeos.set(key, g);
  }
  return (
    <group position={[0, y, 0]}>
      <mesh geometry={g} scale={LEG_OVAL} castShadow>
        {lamb(color, { kind: "leather" })}
      </mesh>
      {buckle ? (
        <mesh geometry={g} position={[r * 0.95, 0, 0]} scale={[0.18, 1.2, 0.3]}>
          {lamb("#c9a24a")}
        </mesh>
      ) : null}
    </group>
  );
}

const pleatGeos = new Map<string, THREE.BufferGeometry>();
function pleatSkirtGeo(len: number, pleats: number) {
  const key = `${len},${pleats}`;
  const hit = pleatGeos.get(key);
  if (hit) return hit;
  const segs = pleats * 6, rows = 10;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    const base = 0.25 + 0.06 * t;
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      // Knife pleats: a saw-tooth fold that deepens toward the hem.
      const ph = ((i % 6) / 6);
      const fold = (ph < 0.66 ? ph / 0.66 : (1 - ph) / 0.34) * (0.004 + 0.014 * t);
      const r = base + fold;
      pos.push(Math.sin(th) * r * 0.92, -len * t, Math.cos(th) * r * 0.82);
    }
  }
  const W = segs + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < segs; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  pleatGeos.set(key, g);
  return g;
}
function PleatSkirt({ color, len, pleats, trim, belt }: { color: string; len: number; pleats: number; trim?: string; belt: string }) {
  const g = pleatSkirtGeo(len, pleats);
  return (
    <group>
      <mesh geometry={g} castShadow receiveShadow>
        {lamb(color, { kind: "cloth", side: THREE.DoubleSide })}
      </mesh>
      {trim ? (
        <mesh geometry={g} position={[0, -len * 0.93, 0]} scale={[1.012, 0.08, 1.012]}>
          {lamb(trim, { side: THREE.DoubleSide })}
        </mesh>
      ) : null}
      <mesh geometry={g} position={[0, 0.012, 0]} scale={[1.03, 0.12, 1.03]} castShadow>
        {lamb(belt, { kind: "leather", side: THREE.DoubleSide })}
      </mesh>
    </group>
  );
}
