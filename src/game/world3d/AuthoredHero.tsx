import { useHeroLookCtx } from "./heroLookCtx";
import { HeroFlippers } from "./flipperModel";
import { HeldGear } from "./HeldGear";
import { useGLTF } from "@react-three/drei";
import { createPortal, useFrame } from "@react-three/fiber";
import { Fragment, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { RefObject } from "react";
import {
  FireSword,
  HeroBomb,
  SquareBomb,
  HeroBoom,
  HeroPole,
  HeroShield,
  HeroSword,
  IceSword,
  ThrowKnife,
} from "./heroes";
import { HookModel } from "./hookshot";
import { ShinySword, NightfallSword } from "./treasureModels";
import { HeroCrown } from "./lakeTreasureArt";
import { GroundBlob } from "./mats";
import { HeroProposalRig } from "./people/heroProposal";
import { KiteGlider } from "./kiteGlider";
import { BOW_DEPTH, BOW_HALF } from "../bowAim";
import { live } from "./live";
import { harpPluck, pluckAge } from "../harpPluck";
import { useGame } from "../store";
import { heroWearShown } from "../freshStart";
import { useFreshHero } from "./freshHero";
import { buildFor, heroAgeOf } from "../timeSkip";

/** Payton approved the new hero as the default (2026-11-25). ?oldhero=1 shows the previous skinned mesh. */
const NEW_HERO = typeof window === "undefined" || new URLSearchParams(window.location.search).get("oldhero") !== "1";

/** Smooth skinned cartoon adventurer. Continuous limbs via armature; bones driven by Humanoid anchors. */
type GroupRef = RefObject<THREE.Group | null>;
type MeshRef = RefObject<THREE.Mesh | null>;
type Props = {
  refs: {
    standLift: GroupRef;
    root: GroupRef;
    bodyLift: GroupRef;
    torso: GroupRef;
    chest: GroupRef;
    blob: GroupRef;
    head: GroupRef;
    hairSwing: GroupRef;
    lArm: GroupRef;
    rArm: GroupRef;
    lFore: GroupRef;
    rFore: GroupRef;
    lHand: GroupRef;
    rHand: GroupRef;
    lLeg: GroupRef;
    rLeg: GroupRef;
    lShin: GroupRef;
    rShin: GroupRef;
    lBoot: GroupRef;
    rBoot: GroupRef;
    blade: GroupRef;
  };
  legacy: {
    axe: GroupRef;
    bow: GroupRef;
    sling: GroupRef;
    boom: GroupRef;
    bomb: GroupRef;
    pole: GroupRef;
    bottle: GroupRef;
    hook: GroupRef;
    shield: GroupRef;
    shieldUp: GroupRef;
    sheath: GroupRef;
    flute: GroupRef;
    rock: MeshRef;
    nocked: GroupRef;
    strA: MeshRef;
    strB: MeshRef;
    bottleIn: RefObject<(THREE.Object3D | null)[]>;
  };
};

const BONE_TO_REF = [
  ["torso", "torso"],
  ["head", "head"],
  ["lArm", "lArm"],
  ["rArm", "rArm"],
  ["lFore", "lFore"],
  ["rFore", "rFore"],
  ["lHand", "lHand"],
  ["rHand", "rHand"],
  ["lLeg", "lLeg"],
  ["rLeg", "rLeg"],
  ["lShin", "lShin"],
  ["rShin", "rShin"],
  ["lBoot", "lBoot"],
  ["rBoot", "rBoot"],
] as const;

type RefKey = (typeof BONE_TO_REF)[number][1];

const GLB = "/game/hero-skinned.glb?v=197";

export function AuthoredHeroPart({ refs, legacy }: Props) {
  const { scene } = useGLTF(GLB);
  const skinnedRoot = useMemo(() => {
    const root = cloneSkinned(scene);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.frustumCulled = false;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          if (mat && "roughness" in mat) {
            // Match in-game lambert-ish look a bit more closely.
            (mat as THREE.MeshStandardMaterial).roughness = 0.92;
            (mat as THREE.MeshStandardMaterial).metalness = 0.02;
          }
        }
      }
    });
    return root;
  }, [scene]);

  const skinnedMeshes = useMemo(() => {
    const list: THREE.SkinnedMesh[] = [];
    skinnedRoot.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) list.push(o as THREE.SkinnedMesh);
    });
    return list;
  }, [skinnedRoot]);

  // Bones stay inside the skinned armature (no reparenting, GLTF inverse binds untouched). Each frame, just
  // before drawing, the Humanoid anchor rotations are copied onto the matching bones as world-space deltas.
  const rig = useMemo(() => {
    const list: {
      bone: THREE.Bone;
      refKey: RefKey | null;
      restRel: THREE.Quaternion;
      parentBone: THREE.Bone | null;
      parentRestRel: THREE.Quaternion;
    }[] = [];
    const rel = new Map<THREE.Object3D, THREE.Quaternion>();
    skinnedRoot.updateMatrixWorld(true);
    const rootInv = new THREE.Quaternion();
    skinnedRoot.getWorldQuaternion(rootInv).invert();
    const q = new THREE.Quaternion();
    skinnedRoot.traverse((o) => {
      o.getWorldQuaternion(q);
      rel.set(o, rootInv.clone().multiply(q));
    });
    const keyOf = new Map<string, RefKey>(BONE_TO_REF.map(([n, k]) => [n, k]));
    skinnedRoot.traverse((o) => {
      if (!(o as THREE.Bone).isBone) return;
      const par = o.parent;
      list.push({
        bone: o as THREE.Bone,
        refKey: keyOf.get(o.name) ?? null,
        restRel: rel.get(o)!.clone(),
        parentBone: par && (par as THREE.Bone).isBone ? (par as THREE.Bone) : null,
        parentRestRel: par ? rel.get(par)!.clone() : new THREE.Quaternion(),
      });
    });
    return list;
  }, [skinnedRoot]);

  // Run 249: Swim Flippers ride on the skinned foot bones (the boot anchors sit where the rest pose had them, not
  // where the skinned feet end up). The child group undoes the bone's rest rotation so the fin is in the anchor's
  // frame (toe = -z, sole down), and its scale undoes the armature's scale.
  const footMounts = useMemo(() => {
    skinnedRoot.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    return rig
      .filter((x) => x.refKey === "lBoot" || x.refKey === "rBoot")
      .map((x) => {
        x.bone.getWorldScale(v);
        return { bone: x.bone, key: x.refKey as string, inv: x.restRel.clone().invert(), s: 1 / (v.x || 1) };
      });
  }, [rig, skinnedRoot]);

  useLayoutEffect(() => {
    const qA = new THREE.Quaternion();
    const rootQ = new THREE.Quaternion();
    const qRel = new THREE.Quaternion();
    const newRel = new Map<THREE.Bone, THREE.Quaternion>();
    const sc = new THREE.Vector3();
    const ps = new THREE.Vector3();
    const rest = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("rest");
    const apply = () => {
      if (rest) return;
      skinnedRoot.getWorldQuaternion(rootQ);
      rootQ.invert();
      newRel.clear();
      for (const r of rig) {
        const g = r.refKey ? refs[r.refKey].current : null;
        const out = new THREE.Quaternion();
        if (g) {
          g.updateWorldMatrix(true, false);
          g.matrixWorld.decompose(ps, qA, sc);
          qRel.copy(rootQ).multiply(qA);
          out.copy(qRel).multiply(r.restRel);
        } else out.copy(r.restRel);
        newRel.set(r.bone, out);
        const parentQ = r.parentBone ? newRel.get(r.parentBone)! : r.parentRestRel;
        r.bone.quaternion.copy(parentQ).invert().multiply(out);
      }
      skinnedRoot.updateMatrixWorld(true);
    };
    for (const m of skinnedMeshes) m.onBeforeRender = apply;
    apply();
  }, [rig, skinnedMeshes, skinnedRoot, refs]);

  // The gear the new hero carries on his own joints.
  const heroGear = useMemo(() => ({ hand: refs.rHand, bowHand: refs.lHand, blade: refs.blade, shieldUp: legacy.shieldUp, shield: legacy.shield, sheath: legacy.sheath }), [refs, legacy]);
  return (
    <group ref={refs.standLift}>
      <group ref={refs.root} scale={1.1}>
        <group ref={refs.blob}>
          <GroundBlob radius={0.5} opacity={0.32} y={0.02} />
        </group>
        <group ref={refs.bodyLift} position={[0, 0.04, 0]}>
          {/* Continuous skinned body; armature driven by the anchors below. */}
          <primitive object={skinnedRoot} visible={!NEW_HERO} />
          {/* Payton's new hero riding these same anchors. ?oldhero=1 restores the previous skinned mesh. */}
          {NEW_HERO ? (
            <HeroProposalRig refs={refs} gear={heroGear} />
          ) : null}
          {footMounts.map((f) => (
            <Fragment key={f.key}>
              {createPortal(
                <group quaternion={f.inv} scale={f.s}>
                  <HeroFlippers />
                </group>,
                f.bone,
              )}
            </Fragment>
          ))}
          <group ref={refs.torso} name="heroTorso">
            <group ref={refs.chest} name="heroChest">
              {/* NUM-116: the hero's Harp rides the chest anchor (moved onto his torso by HeroProposalRig). */}
              <HeroHarp ref={legacy.flute} />
            </group>
            {/* Run 332: pop-out wooden kite glider (Payton). */}
            <KiteGlider />
            <group ref={refs.head} name="heroHead">
              <group ref={refs.hairSwing} />
              <HeroCrown />
            </group>
            {([-1, 1] as const).map((side) => (
              <group
                key={side}
                ref={side < 0 ? refs.lArm : refs.rArm}
                position={[side * 0.228, 0.415, 0.01]}
              >
                <group ref={side < 0 ? refs.lFore : refs.rFore} position={[0, -0.295, 0.01]}>
                  {/* Run 197: shield only on the LEFT forearm (both sides shared one ref, so it showed on the sword arm). */}
                  {side < 0 && <LegacyShield ref={legacy.shieldUp} side={side} />}
                  <group
                    ref={side < 0 ? refs.lHand : refs.rHand}
                    name={side < 0 ? "heroHandL" : "heroHandR"}
                    position={[side * -0.008, -0.262, 0.025]}
                  >
                    {side < 0 ? (
                      <>
                        <mesh ref={legacy.rock} visible={false}>
                          <dodecahedronGeometry args={[0.1, 0]} />
                          <meshLambertMaterial color="#7a7468" />
                        </mesh>
                        {/* Run 357: longbow lives in the LEFT hand; the right fist still holds sword and the other tools. */}
                        <LegacyBow ref={legacy.bow} arrowRef={legacy.nocked} strA={legacy.strA} strB={legacy.strB} />
                      </>
                    ) : (
                      <HeldEquipment refs={refs} legacy={legacy} />
                    )}
                  </group>
                </group>
              </group>
            ))}
            <group
              ref={legacy.shield}
              visible={false}
              position={[0.025, 0.205, 0.232]}
              rotation={[0.1, 0, -0.15]}
              scale={0.4}
            >
              <HeroShield />
            </group>
            <group
              ref={legacy.sheath}
              visible={false}
              position={[0.14, 0.21, 0.22]}
              rotation={[-0.2, 0, -0.65]}
            >
              <mesh position={[0, -0.16, 0]}>
                <boxGeometry args={[0.055, 0.55, 0.09]} />
                <meshLambertMaterial color="#4a3220" />
              </mesh>
            </group>
          </group>
          {([-1, 1] as const).map((side) => (
            <group key={side} ref={side < 0 ? refs.lLeg : refs.rLeg} position={[side * 0.14, 0.52, 0]}>
              <group ref={side < 0 ? refs.lShin : refs.rShin} position={[0, -0.32, 0]}>
                <group ref={side < 0 ? refs.lBoot : refs.rBoot} position={[0, -0.33, -0.02]} />
              </group>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}


/** Run 365 RIDE_LEAN: a short slim leather riding crop in the right fist while on the horse (not on the bike). */
function ridingCropGeo() {
  const pts: [number, number][] = [
    [0.0, -0.01],
    [0.011, 0.0],
    [0.012, 0.02],
    [0.011, 0.07],
    [0.008, 0.085],
    [0.006, 0.12],
    [0.0045, 0.22],
    [0.0032, 0.32],
    [0.0026, 0.36],
    [0.0, 0.365],
  ];
  const path = pts.map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(path, 8);
  g.computeVertexNormals();
  return g;
}
function ridingCropPopperGeo() {
  const pts: [number, number][] = [
    [0.0, 0.0],
    [0.007, 0.004],
    [0.011, 0.014],
    [0.008, 0.03],
    [0.003, 0.042],
    [0.0, 0.046],
  ];
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 8);
  g.computeVertexNormals();
  return g;
}
const CROP_SHAFT = ridingCropGeo();
const CROP_POPPER = ridingCropPopperGeo();

function RidingCrop() {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const on = Boolean((live.mounted || live.mountT > 0 || live.dismountT > 0) && live.rideKind !== "bike");
    if (!ref.current) return;
    ref.current.visible = on;
    const u = on && live.horseWhip > 0 ? 1 - live.horseWhip / 0.35 : 0;
    const tap = u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0;
    // Tip the crop down and a little back so the mid-tap meets the flank.
    ref.current.rotation.set(2.25 + tap * 0.85, 0.12, -0.15 - tap * 0.35);
  });
  return (
    <group ref={ref} visible={false} position={[0.004, -0.04, 0.012]} rotation={[2.25, 0.12, -0.15]}>
      <mesh geometry={CROP_SHAFT} castShadow>
        <meshLambertMaterial color="#6b4428" />
      </mesh>
      {/* Leather popper at the tip (lathed flap, no ball/box primitives). */}
      <mesh geometry={CROP_POPPER} position={[0, 0.42, 0]} castShadow>
        <meshLambertMaterial color="#2c1a0e" />
      </mesh>
    </group>
  );
}

function HeldEquipment({ refs, legacy }: Props) {
  return (
    <>
      <RidingCrop />
      <group ref={legacy.axe} visible={false} position={[0, -0.06, 0]}>
        <mesh position={[0, -0.27, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.55, 6]} />
          <meshLambertMaterial color="#6a4a28" />
        </mesh>
      </group>
      {/* NUM-126: the slingshot is gone; the empty group stays because actors.tsx passes and drives this ref. */}
      <group ref={legacy.sling} visible={false} position={[0, -0.06, 0]} />
      <group ref={legacy.boom} visible={false}>
        <HeroBoom scale={0.6} />
      </group>
      <group ref={legacy.bomb} name="heroHeldBomb" visible={false}>
        <SquareBomb scale={1.0} />
      </group>
      <group ref={legacy.pole} visible={false}>
        <HeroPole />
      </group>
      <group ref={legacy.bottle} visible={false}>
        <Bottle bottleIn={legacy.bottleIn} />
      </group>
      <group ref={legacy.hook} visible={false} rotation={[1.2, 0, 0]}>
        <HookModel />
        <group name="heroHookTip" position={[0, 0.245, 0]} />
      </group>
      <group
        ref={refs.blade}
        name="heroBlade"
        visible={false}
        position={[-0.006, -0.055, -0.02]}
        rotation={[1.15, 0.05, 0.08]}
        scale={0.72}
      >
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
        {/* Run 229: treasure-room blades. */}
        <group name="shiny">
          <ShinySword />
        </group>
        <group name="nightfall" scale={1.18}>
          <NightfallSword />
        </group>
        <group name="gear">
          <HeldGear />
        </group>
      </group>
    </>
  );
}

function LegacyShield({ ref, side }: { ref: GroupRef; side: number }) {
  return (
    <group
      ref={ref}
      visible={false}
      name="heroShieldUp"
      position={[side * 0.019, -0.161, 0.073]}
      rotation={[0.38, -0.045, 1.8]}
      scale={0.7}
    >
      <HeroShield burnable />
    </group>
  );
}

/** NUM-150 HARP_SHAPE: geometries for the nicer gold harp (built once). Harp-local units, same footprint as before. */
function harpTube(pts: [number, number][], radius: number | ((t: number) => number), tubular = 40, radial = 10) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  if (typeof radius === "number") return new THREE.TubeGeometry(curve, tubular, radius, radial, false);
  // tapered tube: build the tube, then push each ring vertex out/in by the radius profile
  const g = new THREE.TubeGeometry(curve, tubular, 1, radial, false);
  const pos = g.getAttribute("position");
  const frames = curve.computeFrenetFrames(tubular, false);
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    curve.getPointAt(t, c);
    const r = radius(t);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  void frames;
  g.computeVertexNormals();
  return g;
}
function harpBoardGeo(inset: number, depth: number) {
  // Soundboard: rounded, leaning, wider at the foot, narrowing toward the neck.
  const sh = new THREE.Shape();
  const L = -0.165 + inset, R = -0.085 - inset * 0.6;
  const yb = -0.205 + inset, yt = 0.215 - inset * 1.2;
  sh.moveTo(L + 0.02, yb);
  sh.quadraticCurveTo(L - 0.012, yb + 0.02, L - 0.006, yb + 0.12);
  sh.quadraticCurveTo(L + 0.0, 0.05, L + 0.035, yt - 0.01);
  sh.quadraticCurveTo(L + 0.05, yt + 0.02, R - 0.005, yt - 0.005);
  sh.quadraticCurveTo(R + 0.012, 0.02, R + 0.004, yb + 0.1);
  sh.quadraticCurveTo(R + 0.0, yb + 0.01, R - 0.02, yb);
  sh.quadraticCurveTo((L + R) / 2, yb - 0.018, L + 0.02, yb);
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 3, curveSegments: 14 });
  g.translate(0, 0, -depth / 2);
  return g;
}
const HARP_BOARD = harpBoardGeo(0, 0.05);
const HARP_BOARD_FACE = harpBoardGeo(0.014, 0.006);
// Neck: starts at the top of the soundboard, rises, sweeps over and dips to the pillar top (classic harp S-curve).
const HARP_NECK_PTS: [number, number][] = [
  [-0.125, 0.19],
  [-0.1, 0.265],
  [-0.045, 0.305],
  [0.02, 0.3],
  [0.075, 0.27],
  [0.115, 0.235],
  [0.135, 0.215],
];
const HARP_NECK = harpTube(HARP_NECK_PTS, (t) => 0.024 - 0.008 * t, 44, 12);
// Front pillar: slim, gently bowed outward.
const HARP_PILLAR = harpTube(
  [
    [0.118, -0.2],
    [0.134, -0.1],
    [0.142, 0.02],
    [0.142, 0.12],
    [0.135, 0.215],
  ],
  (t) => 0.015 - 0.003 * t,
  30,
  10,
);
const HARP_JOINTS: { p: [number, number, number]; s: [number, number, number] }[] = [
  { p: [-0.125, 0.195, 0], s: [0.032, 0.028, 0.03] },
  { p: [0.136, 0.214, 0], s: [0.026, 0.024, 0.026] },
  { p: [0.118, -0.2, 0], s: [0.026, 0.018, 0.026] },
  { p: [-0.12, -0.205, 0], s: [0.05, 0.02, 0.036] },
];
function neckYAt(x: number) {
  const c = new THREE.CatmullRomCurve3(HARP_NECK_PTS.map(([px, py]) => new THREE.Vector3(px, py, 0)));
  const pts = c.getPoints(200);
  let best = pts[0]!;
  for (const p of pts) if (Math.abs(p.x - x) < Math.abs(best.x - x)) best = p;
  return best.y;
}

/**
 * NUM-116 HERO_HARP: where the hero's Harp sits, in live-torso units (the chest mount on HeroProposalRig maps a
 * live-torso point p onto his torso joint as J = backY + p / RIG_K). Held upright in front of the chest, tilted a
 * little, clear of the chin for young and older heroes.
 */
export const HARP_POS: [number, number, number] = [0.0, 0.32, -0.27];
export const HARP_ROT: [number, number, number] = [-0.12, 0.42, -0.08];
/** NUM-150: a little bigger than the old 0.58. The hand grips are in harp-local units, so they grow with it. */
export const HARP_SCALE = 0.74;
/** String x positions in harp-local units (low A on the left ... high H on the right). */
export const HARP_STRING_X = [-0.075, -0.047, -0.019, 0.009, 0.037, 0.065];
const HARP_STRINGS = HARP_STRING_X.map((x) => ({ x, y0: -0.19, y1: neckYAt(x) - 0.012 }));
const HARP_PEGS = HARP_STRINGS.map((s) => [s.x, s.y1 + 0.004, 0.0] as [number, number, number]);
const HARP_NOTE_COLS = ["#ffb3c7", "#9fd4ff", "#b4efb9", "#ffe08a", "#d6c1ff", "#ffd0a0"];

function HeroHarp({ ref }: { ref: GroupRef }) {
  const plainLook = Boolean(useHeroLookCtx()?.plainLook);
  const strings = useRef<(THREE.Mesh | null)[]>([]);
  const notes = useRef<(THREE.Group | null)[]>([]);
  const glow = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const seen = useRef(0);
  const born = useRef<number[]>([-1e9, -1e9, -1e9, -1e9, -1e9]);
  const bornStr = useRef<number[]>([2, 2, 2, 2, 2]);
  const slot = useRef(0);
  useFrame(({ camera }) => {
    if (harpPluck.seq !== seen.current) {
      seen.current = harpPluck.seq;
      const k = slot.current;
      slot.current = (k + 1) % born.current.length;
      born.current[k] = harpPluck.at;
      bornStr.current[k] = harpPluck.string;
    }
    // plucked strings shimmer: a fast decaying sideways vibration
    for (let i = 0; i < HARP_STRING_X.length; i++) {
      const m = strings.current[i];
      if (!m) continue;
      const age = harpPluck.string === i ? pluckAge(harpPluck.at) : 99;
      const vib = age < 0.9 ? Math.sin(age * 95) * Math.exp(-age * 6) : 0;
      m.rotation.z = vib * 0.09;
      m.scale.x = 1 + Math.abs(vib) * 1.6;
      const g = glow.current[i];
      if (g) g.opacity = age < 0.9 ? Math.exp(-age * 5) * 0.9 : 0;
    }
    for (let k = 0; k < born.current.length; k++) {
      const n = notes.current[k];
      if (!n) continue;
      const age = pluckAge(born.current[k]!);
      if (age > 1.3) {
        n.visible = false;
        continue;
      }
      const t = age / 1.3;
      n.visible = true;
      const sx = HARP_STRING_X[bornStr.current[k]!] ?? 0;
      n.position.set(sx + t * 0.1 + Math.sin(age * 6 + k) * 0.02, 0.2 + t * 0.42, 0.05 + t * 0.04);
      n.scale.setScalar(0.55 + Math.min(1, t * 5) * 0.45);
      n.getWorldQuaternion(_harpQ).invert().multiply(camera.quaternion);
      const op = t < 0.1 ? t / 0.1 : 1 - Math.pow((t - 0.1) / 0.9, 2);
      n.traverse((o) => {
        const mm = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (mm && "opacity" in mm) (mm as THREE.MeshBasicMaterial).opacity = op;
      });
    }
  });
  if (plainLook) return null;
  return (
    <group ref={ref} name="heroHarp" visible={false} position={HARP_POS} rotation={HARP_ROT} scale={HARP_SCALE}>
      {/* NUM-150: a real lever-harp shape - rounded soundboard on his left, a neck that sweeps up and over in an
          S-curve, a slim curved front pillar, rounded joints. Gold (Phong + warm emissive, since the scene has no
          environment map) with white strings. */}
      <mesh geometry={HARP_BOARD} castShadow>
        <meshPhongMaterial color="#e2ad3c" specular="#fff0b8" shininess={70} emissive="#5a3c08" />
      </mesh>
      <mesh geometry={HARP_BOARD_FACE} position={[0, 0, 0.026]}>
        <meshPhongMaterial color="#f3cc66" specular="#fff6d0" shininess={60} emissive="#6a480c" />
      </mesh>
      <mesh geometry={HARP_NECK} castShadow>
        <meshPhongMaterial color="#e8b644" specular="#fff2c0" shininess={80} emissive="#5e3f08" />
      </mesh>
      <mesh geometry={HARP_PILLAR} castShadow>
        <meshPhongMaterial color="#e0aa38" specular="#fff0b8" shininess={80} emissive="#5a3c08" />
      </mesh>
      {/* rounded joints: neck meets soundboard, neck meets pillar, pillar foot */}
      {HARP_JOINTS.map((j, i) => (
        <mesh key={i} position={j.p} scale={j.s}>
          <sphereGeometry args={[1, 14, 10]} />
          <meshPhongMaterial color="#f0c258" specular="#fff6d0" shininess={90} emissive="#664408" />
        </mesh>
      ))}
      {/* little tuning pegs where each string meets the neck */}
      {HARP_PEGS.map((p, i) => (
        <mesh key={i} position={p} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.07, 8]} />
          <meshPhongMaterial color="#fff1c8" specular="#ffffff" shininess={90} emissive="#6a5420" />
        </mesh>
      ))}
      {/* white strings from the soundboard up to the curved neck + a shimmer glow copy per string */}
      {HARP_STRINGS.map((st, i) => (
        <group key={i} position={[st.x, (st.y0 + st.y1) / 2, 0.012]}>
          <mesh ref={(el) => void (strings.current[i] = el)}>
            <cylinderGeometry args={[0.0032, 0.0032, st.y1 - st.y0, 6]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0, 0, 0.004]}>
            <boxGeometry args={[0.011, st.y1 - st.y0, 0.003]} />
            <meshBasicMaterial
              ref={(el) => void (glow.current[i] = el)}
              color="#fff4b0"
              transparent
              opacity={0}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
      {/* floating notes popped by each pluck */}
      {[0, 1, 2, 3, 4].map((k) => (
        <group key={k} ref={(el) => void (notes.current[k] = el)} visible={false}>
          <mesh position={[0, 0.03, 0]}>
            <sphereGeometry args={[0.022, 8, 6]} />
            <meshBasicMaterial color={HARP_NOTE_COLS[k]} transparent opacity={0} depthWrite={false} />
          </mesh>
          <mesh position={[0.018, 0.075, 0]}>
            <boxGeometry args={[0.007, 0.08, 0.007]} />
            <meshBasicMaterial color={HARP_NOTE_COLS[k]} transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
const _harpQ = new THREE.Quaternion();
function Bottle({ bottleIn }: { bottleIn: Props["legacy"]["bottleIn"] }) {
  return (
    <>
      <mesh>
        <cylinderGeometry args={[0.043, 0.045, 0.11, 8]} />
        <meshLambertMaterial color="#9dc5b1" transparent opacity={0.65} />
      </mesh>
      <group
        ref={(m) => {
          bottleIn.current[0] = m;
        }}
      />
      <mesh
        ref={(m) => {
          bottleIn.current[1] = m;
        }}
        visible={false}
      >
        <sphereGeometry args={[0.025, 8, 6]} />
        <meshBasicMaterial color="#ff3f71" />
      </mesh>
      <mesh
        ref={(m) => {
          bottleIn.current[2] = m;
        }}
        visible={false}
        scale={[1, 0.45, 0.35]}
      >
        <sphereGeometry args={[0.036, 8, 6]} />
        <meshLambertMaterial color="#f08d30" />
      </mesh>
      <mesh
        ref={(m) => {
          bottleIn.current[3] = m;
        }}
        visible={false}
      >
        <meshLambertMaterial color="#e0a040" transparent opacity={0.8} />
      </mesh>
    </>
  );
}
/**
 * Run 357 BOW_LEFT: a wooden longbow almost as tall as the hero, gripped in the left hand.
 * Frame (actors.tsx aligns it to the aim each frame): grip at the origin, limbs along +-Y, shallow D-belly
 * toward -X (the way the arrow flies), string in the x = BOW_DEPTH plane, nock drawn back along +X.
 * The arrow group points along local +Y (actors turns it onto -X).
 */
function longbowStaveGeo(half: number, depth: number) {
  const N = 36, S = 8;
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const rings: { p: THREE.Vector3; t: THREE.Vector3 }[] = [];
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const y = (u * 2 - 1) * half;
    const t = y / half;
    // Shallow parabola: tips at (depth, +-half), grip at the origin.
    const x = depth * t * t;
    // Slight side flattening so the belly is a D, not a round tube.
    const a = Math.abs(t);
    const r = 0.01 + 0.016 * (1 - a * 0.72) * (a < 0.1 ? 1.35 : 1);
    const p = new THREE.Vector3(x, y, 0);
    // Tangent along the stave.
    const dt = 0.02;
    const t2 = Math.min(1, Math.max(-1, t + dt));
    const p2 = new THREE.Vector3(depth * t2 * t2, t2 * half, 0);
    const tang = p2.sub(p).normalize();
    rings.push({ p, t: tang });
    // Will fill after we have a normal frame.
    void r;
  }
  // Parallel-transport a normal.
  const Ns: THREE.Vector3[] = [];
  const Bs: THREE.Vector3[] = [];
  const ref = Math.abs(rings[0]!.t.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  Ns.push(ref.clone().cross(rings[0]!.t).normalize());
  for (let i = 1; i < N; i++) {
    const prev = Ns[i - 1]!;
    const ti = rings[i]!.t;
    Ns.push(prev.clone().addScaledVector(ti, -prev.dot(ti)).normalize());
  }
  for (let i = 0; i < N; i++) Bs.push(rings[i]!.t.clone().cross(Ns[i]!).normalize());
  const rad = (t: number) => {
    const a = Math.abs(t);
    return 0.01 + 0.016 * (1 - a * 0.72) * (a < 0.1 ? 1.35 : 1);
  };
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1) * 2 - 1;
    const r = rad(t);
    for (let j = 0; j <= S; j++) {
      const th = (j / S) * Math.PI * 2;
      // Flatten slightly in Z so the stave reads as a carved limb, not a round dowel.
      const sz = 0.78 + 0.22 * Math.abs(Math.cos(th));
      const dir = Ns[i]!.clone().multiplyScalar(Math.cos(th)).addScaledVector(Bs[i]!, Math.sin(th) * sz);
      const q = rings[i]!.p.clone().addScaledVector(dir, r);
      pos.push(q.x, q.y, q.z);
      nor.push(dir.x, dir.y, dir.z);
    }
  }
  for (let i = 0; i < N - 1; i++) {
    for (let j = 0; j < S; j++) {
      const a = i * (S + 1) + j;
      const b = a + S + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function longbowWrapGeo(half: number) {
  // Leather wrap around the grip, a short plump band along the stave.
  const N = 8, S = 10;
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const y = (u - 0.5) * 0.13;
    const r = 0.026 * (0.78 + 0.22 * Math.sin(u * Math.PI));
    for (let j = 0; j <= S; j++) {
      const th = (j / S) * Math.PI * 2;
      const x = Math.cos(th) * r * 0.7;
      const z = Math.sin(th) * r;
      pos.push(x, y, z);
      const nx = Math.cos(th), nz = Math.sin(th);
      nor.push(nx, 0, nz);
    }
  }
  for (let i = 0; i < N - 1; i++) {
    for (let j = 0; j < S; j++) {
      const a = i * (S + 1) + j;
      const b = a + S + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const LONGBOW_STAVE = longbowStaveGeo(BOW_HALF, BOW_DEPTH);
const LONGBOW_WRAP = longbowWrapGeo(BOW_HALF);

function LegacyBow({
  ref,
  arrowRef,
  strA,
  strB,
}: {
  ref: GroupRef;
  arrowRef: GroupRef;
  strA: MeshRef;
  strB: MeshRef;
}) {
  return (
    <group ref={ref} visible={false} position={[0.03, -0.04, 0.01]}>
      <mesh geometry={LONGBOW_STAVE} castShadow>
        <meshLambertMaterial color="#6a4a28" />
      </mesh>
      <mesh geometry={LONGBOW_WRAP} castShadow>
        <meshLambertMaterial color="#3a2614" />
      </mesh>
      {/* Horn nocks: small carved tips where the string sits. */}
      {([-1, 1] as const).map((s) => (
        <mesh key={s} geometry={LONGBOW_NOCK} position={[BOW_DEPTH, s * BOW_HALF, 0]} rotation={[s * 0.2, 0, 0]}><meshLambertMaterial color="#d8c4a0" /></mesh>
      ))}
      <group ref={arrowRef} visible={false}>
        <mesh position={[0, 0.46, 0]}>
          <cylinderGeometry args={[0.0085, 0.0085, 0.92, 6]} />
          <meshLambertMaterial color="#c4a06a" />
        </mesh>
        <mesh position={[0, 0.94, 0]}>
          <coneGeometry args={[0.022, 0.08, 6]} />
          <meshLambertMaterial color="#aab0b8" />
        </mesh>
        {[0, 1, 2].map((k) => (
          <mesh key={k} position={[0, 0.07, 0]} rotation={[0, (k * Math.PI * 2) / 3, 0]}>
            <planeGeometry args={[0.04, 0.1]} />
            <meshBasicMaterial color={k ? "#e8e4dc" : "#b03030"} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
      <mesh ref={strA}>
        <cylinderGeometry args={[0.0045, 0.0045, 1, 4]} />
        <meshBasicMaterial color="#e8e0c8" />
      </mesh>
      <mesh ref={strB}>
        <cylinderGeometry args={[0.0045, 0.0045, 1, 4]} />
        <meshBasicMaterial color="#e8e0c8" />
      </mesh>
    </group>
  );
}

function longbowNockGeo() {
  const N = 6, S = 6;
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const y = (u - 0.5) * 0.045;
    const r = 0.011 * (1 - u * 0.45);
    for (let j = 0; j <= S; j++) {
      const th = (j / S) * Math.PI * 2;
      const x = Math.cos(th) * r, z = Math.sin(th) * r;
      pos.push(x, y, z);
      nor.push(Math.cos(th), 0.15, Math.sin(th));
    }
  }
  for (let i = 0; i < N - 1; i++) {
    for (let j = 0; j < S; j++) {
      const a = i * (S + 1) + j;
      const b = a + S + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const LONGBOW_NOCK = longbowNockGeo();

useGLTF.preload(GLB);
