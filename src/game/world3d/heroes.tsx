import { exprFace, lineExpr, moodExpr, npcEyes, npcIris, HERO_EYES, type EyeStyle, type Expression, type FaceParts } from "./expression";
import { StaticMerge } from "./staticMerge";
import { idHash, npcFace } from "./npcBody";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { useGame } from "../store";
import { OakMark } from "./oakMark";
import { DekuShield } from "./dekuShield";
import { DragonScaleShield } from "./dragonShield";
import { carriedShield } from "../shieldDurability";
import { pleat } from "./clothFx";

type HairLook = {
  hair: string;
  skin: string;
  eyes?: string;
  eyeShape?: string;
  lashes?: string;
  mouth?: string;
  blush?: string;
  blushAmt?: number;
  cap?: string;
  longHair?: boolean;
  beard?: boolean;
  beardLong?: boolean;
  kerchief?: string;
  glasses?: boolean;
  mustache?: boolean;
  hat?: string;
  /** Robe / wizard-hat cloth colour, when the hat should match a tunic. */
  tunic?: string;
  stars?: boolean;
  hairStyle?: string;
  nose?: string;
  /** Named skull: broad, long, deep, round, square, fine. */
  face?: string;
  brows?: string;
  bushyBrows?: boolean;
};

import { HAIR_WIND, lamb as matLamb } from "./mats";
import { capGeo, hairGeos, heroCapGeo, heroLab, scalpAt, type HairStyle } from "./hairLocks";
const HERO_CAP_GEO = heroCapGeo();
import { SoftHair } from "./people/softHair";
import { buttonGeo, drapeGeo, strapGeo, thickPanelGeo } from "./people/softBody";
import * as NewFace from "./lush/face";
import * as LiveFace from "./lush/faceLive";
import { faceFor } from "./people/facePresets";
import { NEW_FACES } from "./people/peopleSwitch";
// Run 293 PEOPLE_SWITCH: the friendly-face pass only with ?faces=new; otherwise the live face, exactly as deployed.
const { FRIENDLY_EYE_RY, LushBlush, LushBrows, LushEyes, LushLids, LushMouth, LushSkull, SoftBrows, SoftEyes, SoftMouth, SoftShut } = (NEW_FACES ? NewFace : { ...NewFace, ...LiveFace }) as typeof NewFace;
import { useDisposable } from "./useDisposable";
import { updateHeroFace } from "./heroFace";

/** Shared storybook material — skin, cloth, metal, and wood react to light differently. */
export function lamb(
  color: string,
  opts?: { kind?: import("./mats").MatKind; emissive?: string; emit?: number; map?: THREE.Texture | null; side?: THREE.Side; flat?: boolean; wind?: boolean },
) {
  return matLamb(color, { ...opts, rim: true });
}

function shade(hex: string, amt: number) {
  const c = new THREE.Color(hex);
  if (amt >= 0) c.lerp(new THREE.Color("#ffffff"), amt);
  else c.lerp(new THREE.Color("#1a100c"), -amt);
  return `#${c.getHexString()}`;
}

const _starMaps = new Map<string, THREE.CanvasTexture>();
/** Purple (or any) cloth with little gold/cream stars, shared by Mossbeard's robe and hat. */
function starClothMap(base: string, star = "#f3e6a8") {
  const key = `${base}|${star}`;
  const hit = _starMaps.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  const dot = (x: number, y: number, r: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const star4 = (x: number, y: number, r: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const rad = i % 2 ? r * 0.42 : r;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  };
  // Mostly soft dots, plus a few chunky 4-point stars — thin needle points read as rectangles in SwiftShader.
  const dots: [number, number, number, number][] = [
    [28, 36, 4.5, 0], [70, 22, 3.2, 1], [110, 48, 3.8, 0], [168, 26, 3, 1], [214, 44, 4.2, 0],
    [40, 92, 3.4, 1], [96, 80, 4, 0], [148, 104, 3.2, 1], [200, 88, 3.6, 0], [236, 120, 3, 1],
    [22, 150, 3.5, 0], [78, 172, 4, 1], [132, 148, 3.2, 0], [188, 176, 3.8, 1], [230, 158, 3, 0],
    [52, 216, 3.6, 1], [108, 228, 3, 0], [164, 210, 4, 1], [220, 230, 3.4, 0],
  ];
  for (const [x, y, r, dim] of dots) dot(x, y, r, dim ? shade(star, -0.1) : star);
  for (const [x, y, r] of [[58, 58, 8], [176, 64, 7], [100, 190, 8], [210, 200, 7]] as [number, number, number][]) {
    star4(x, y, r, star);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.35, 1.35);
  tex.needsUpdate = true;
  _starMaps.set(key, tex);
  return tex;
}

let _wizardHatGeo: THREE.LatheGeometry | null = null;
function wizardHatGeo() {
  if (_wizardHatGeo) return _wizardHatGeo;
  // Hollow cone: the brim plane sits on the skull just above the brows, and the
  // opening stays open so the crown can go inside. The brim is nearly flat with a
  // slight downward lip, not curled up into a floating ring.
  const pts = [
    [0.000, 1.14],
    [0.018, 1.08],
    [0.055, 0.80],
    [0.105, 0.50],
    [0.155, 0.24],
    [0.198, 0.10],
    [0.218, 0.068],
    [0.226, 0.048],
    [0.30, 0.028],
    [0.38, 0.012],
    [0.42, 0.000],
    [0.41, -0.016],
    [0.30, -0.012],
    [0.25, 0.006],
    [0.26, 0.028],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  _wizardHatGeo = new THREE.LatheGeometry(pts, 22);
  return _wizardHatGeo;
}

/** Off-white wizard beard / brow / tuft hair. The underside and core stay a little darker. */
const BEARD_LIT = "#f4efe6";
const BEARD_DIM = "#d9d0c2";

/** A hanging, slightly flattened lock that tapers from root to tip along a curved path. */
function taperedStrandGeo(pts: THREE.Vector3[], r0: number, r1: number, radial = 6, flat = 0.62) {
  const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.18);
  const segs = Math.max(8, (pts.length - 1) * 5);
  const frames = curve.computeFrenetFrames(segs, false);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = curve.getPointAt(u);
    const n = frames.normals[i]!;
    const b = frames.binormals[i]!;
    const r = r0 * (1 - u) + r1 * u;
    for (let k = 0; k < radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      const ox = Math.cos(a) * r;
      const oy = Math.sin(a) * r * flat;
      pos.push(p.x + n.x * ox + b.x * oy, p.y + n.y * ox + b.y * oy, p.z + n.z * ox + b.z * oy);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let k = 0; k < radial; k++) {
      const k2 = (k + 1) % radial;
      const a = i * radial + k;
      const b0 = i * radial + k2;
      const c = (i + 1) * radial + k;
      const d = (i + 1) * radial + k2;
      idx.push(a, c, b0, b0, c, d);
    }
  }
  const tip = pos.length / 3;
  const pTip = curve.getPointAt(1);
  pos.push(pTip.x, pTip.y, pTip.z);
  const last = segs * radial;
  for (let k = 0; k < radial; k++) idx.push(last + k, tip, last + ((k + 1) % radial));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const _strandCache = new Map<string, THREE.BufferGeometry>();
function strandGeo(id: string, pts: [number, number, number][], r0: number, r1: number, radial = 6, flat = 0.62) {
  const key = `${id}:${radial}:${flat.toFixed(3)}`;
  const hit = _strandCache.get(key);
  if (hit) return hit;
  const g = taperedStrandGeo(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), r0, r1, radial, flat);
  _strandCache.set(key, g);
  return g;
}

function HairStrand({
  id,
  pts,
  r0,
  r1,
  color,
  flat = 0.62,
  radial = 8,
}: {
  id: string;
  pts: [number, number, number][];
  r0: number;
  r1: number;
  color: string;
  flat?: number;
  radial?: number;
}) {
  return (
    <mesh geometry={strandGeo(id, pts, r0, r1, radial, flat)} castShadow>
      {lamb(color, { kind: "hair" })}
    </mesh>
  );
}

/** Ridged hugging under-fill for the long wizard beard (hair space, front is -Z). It sits just behind the
 *  visible locks and follows the robe so gaps between tresses are not see-through purple, without a smooth
 *  floating bib or a full lathe that can wrap a white ring around the belly. */
let _wizardBeardVol: THREE.BufferGeometry | null = null;
function wizardBeardVolumeGeo() {
  if (_wizardBeardVol) return _wizardBeardVol;
  // Ridged hugging under-fill: each slice stays close to the robe (zB) with a front (zF) just behind the locks.
  // Strong front grooves so a peek still reads as hair, not a smooth plastic apron.
  const slices: { y: number; rx: number; zF: number; zB: number }[] = [
    { y: 0.62, rx: 0.050, zF: -0.20, zB: -0.10 },
    { y: 0.54, rx: 0.155, zF: -0.22, zB: -0.08 },
    { y: 0.42, rx: 0.225, zF: -0.26, zB: -0.10 },
    { y: 0.28, rx: 0.240, zF: -0.32, zB: -0.16 },
    { y: 0.12, rx: 0.220, zF: -0.38, zB: -0.24 },
    { y: -0.02, rx: 0.215, zF: -0.40, zB: -0.30 },
    { y: -0.14, rx: 0.160, zF: -0.37, zB: -0.28 },
    { y: -0.20, rx: 0.000, zF: -0.32, zB: -0.32 },
  ];
  const segs = 20;
  const pos: number[] = [];
  const idx: number[] = [];
  const rings: number[] = [];
  for (let s = 0; s < slices.length; s++) {
    const sl = slices[s]!;
    const start = pos.length / 3;
    rings.push(start);
    const tip = s === slices.length - 1 || sl.rx < 1e-5;
    if (tip) {
      pos.push(0, sl.y, sl.zF);
      continue;
    }
    const zMid = (sl.zF + sl.zB) * 0.5;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const sn = Math.sin(a);
      const cs = Math.cos(a);
      // Deep front grooves so a peek of the under-fill still reads as hair, not a smooth shell.
      const groove = sn >= 0 ? 1 - 0.18 * (0.5 + 0.5 * Math.cos(a * 9)) : 1;
      const zRipple = sn >= 0 ? 0.012 * Math.sin(a * 5) : 0;
      pos.push(sl.rx * cs * groove, sl.y, zMid + (sn >= 0 ? sl.zF - zMid : zMid - sl.zB) * sn + zRipple);
    }
  }
  // Side walls: rings go right → front → left → back (CCW from +Y). Outward winding is (A, A2, B).
  for (let s = 0; s < slices.length - 2; s++) {
    const a = rings[s]!;
    const b = rings[s + 1]!;
    for (let i = 0; i < segs; i++) {
      const i2 = (i + 1) % segs;
      idx.push(a + i, a + i2, b + i, a + i2, b + i2, b + i);
    }
  }
  const lastRing = rings[slices.length - 2]!;
  const tip = rings[slices.length - 1]!;
  for (let i = 0; i < segs; i++) {
    idx.push(lastRing + i, lastRing + ((i + 1) % segs), tip);
  }
  // Chin cap, slightly above the first ring so the core sits on the chin instead of starting under it.
  const cap = pos.length / 3;
  const topSl = slices[0]!;
  pos.push(0, topSl.y + 0.025, (topSl.zF + topSl.zB) * 0.5);
  const top = rings[0]!;
  for (let i = 0; i < segs; i++) {
    idx.push(cap, top + ((i + 1) % segs), top + i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  _wizardBeardVol = geo;
  return geo;
}

function irisInner(hex: string) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, hsl.s * 1.18 + 0.16), Math.max(0.34, Math.min(0.56, hsl.l + 0.24)));
  return `#${c.getHexString()}`;
}

function irisRim(hex: string) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, hsl.s + 0.12), Math.max(0.07, hsl.l * 0.42));
  return `#${c.getHexString()}`;
}

const CREAM = "#efe6d4";
const LEATHER = "#5a3a22";
const GOLD = "#c9a227";
const STEEL = "#d8e0ea";
const WOOD = "#c4a06a";
const BLADE_DARK = "#4b535f"; // Run 316: dark metal blade
const SILVER = "#d3dae4"; // Run 316: silver crossguard/pommel
const WOOD_DARK = "#6a4a28";

const BLADE_GEO = (() => {
  // Run 177 HERO_FID3: wider steel leaf blade (concept), diamond section, flat planes.
  const top = -0.1;
  const len = 0.7;
  const w = 0.062;
  const t = 0.014;
  const rows: [number, number][] = [
    [0, 1],
    [0.06, 1.06],
    [0.72, 0.92],
    [0.9, 0.6],
    [1, 0.0],
  ];
  const pos: number[] = [];
  const idx: number[] = [];
  rows.forEach(([u, k]) => {
    const y = top - len * u;
    pos.push(-w * k, y, 0, 0, y, -t * Math.max(k, 0.15), w * k, y, 0, 0, y, t * Math.max(k, 0.15));
  });
  for (let r = 0; r < rows.length - 1; r++) {
    for (let k = 0; k < 4; k++) {
      const a = r * 4 + k;
      const b2 = r * 4 + ((k + 1) % 4);
      idx.push(a, a + 4, b2, b2, a + 4, b2 + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
})();

export function HeroSword({ scale = 1 }: { scale?: number }) {
  // Run 177 HERO_FID3: Run 316 (Payton): dark metal blade, silver crossguard + diamond + pommel, blue grip.
  return (
    <group scale={scale}>
      <StaticMerge>
      <mesh geometry={BLADE_GEO} castShadow>
        {lamb(BLADE_DARK, { kind: "metal", side: THREE.DoubleSide, flat: true })}
      </mesh>
      {[-1, 1].map((f) => (
        <mesh key={f} position={[0, -0.38, f * 0.011]}>
          <boxGeometry args={[0.014, 0.5, 0.003]} />
          {lamb("#7d8896", { kind: "metal", flat: true })}
        </mesh>
      ))}
      <mesh position={[0, -0.085, 0]} castShadow>
        <boxGeometry args={[0.22, 0.038, 0.052]} />
        {lamb(SILVER, { kind: "metal", flat: true })}
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 0.13, -0.1, 0]} rotation={[0, 0, sd * -0.45]} castShadow>
          <boxGeometry args={[0.09, 0.034, 0.048]} />
          {lamb(SILVER, { kind: "metal", flat: true })}
        </mesh>
      ))}
      {/* Small gold diamond at guard center (concept) */}
      <mesh position={[0, -0.085, 0.028]} rotation={[0, 0, Math.PI / 4]} castShadow>
        <boxGeometry args={[0.028, 0.028, 0.012]} />
        {lamb("#eef2f8", { kind: "metal", flat: true })}
      </mesh>
      <mesh position={[0, 0.06, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.026, 0.22, 6]} />
        {lamb("#2a52a0", { kind: "leather", flat: true })}
      </mesh>
      {[-0.02, 0.03, 0.08, 0.13].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.025, 0.004, 4, 6]} />
          {lamb("#16306a", { kind: "leather", flat: true })}
        </mesh>
      ))}
      {/* Hexagonal gold pommel */}
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.038, 0.038, 0.036, 6]} />
        {lamb(SILVER, { kind: "metal", flat: true })}
      </mesh>
      </StaticMerge>
    </group>
  );
}

export function FireSword() {
  return (
    <group>
      <HeroSword />
      {[-0.55, -0.35, -0.15, 0.05].map((y, i) => (
        <mesh key={y} position={[i % 2 ? 0.045 : -0.045, y, 0]} rotation={[0, 0, i % 2 ? -0.4 : 0.4]}>
          <coneGeometry args={[0.03, 0.12, 5]} />
          {lamb("#ff7a28", { emissive: "#ff5a10", emit: 0.8 })}
        </mesh>
      ))}
      <mesh position={[0, -0.3, 0]}>
        <boxGeometry args={[0.02, 0.7, 0.01]} />
        {lamb("#ffd2a0", { emissive: "#ff9a40", emit: 0.55 })}
      </mesh>
    </group>
  );
}

export function IceSword() {
  return (
    <group>
      <HeroSword />
      {[-0.62, -0.42, -0.22, -0.02].map((y, i) => (
        <mesh key={y} position={[i % 2 ? 0.05 : -0.05, y, 0.01]} rotation={[0.2, 0, i % 2 ? -0.7 : 0.7]}>
          <coneGeometry args={[0.028, 0.16, 4]} />
          <meshLambertMaterial color="#eaf8ff" emissive="#9fd8ff" emissiveIntensity={0.45} transparent opacity={0.72} />
        </mesh>
      ))}
      <mesh position={[0, -0.08, 0]} scale={[1.15, 0.7, 1.15]}>
        <octahedronGeometry args={[0.05, 0]} />
        <meshLambertMaterial color="#d7f2ff" emissive="#b7e4ff" emissiveIntensity={0.4} transparent opacity={0.65} />
      </mesh>
    </group>
  );
}

export function ThrowKnife() {
  return (
    <group>
      <mesh position={[0, -0.22, 0]} castShadow>
        <boxGeometry args={[0.03, 0.42, 0.008]} />
        {lamb("#d0d6dc", { kind: "metal" })}
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.08, 0.02, 0.012]} />
        {lamb("#6a4a28", { kind: "wood" })}
      </mesh>
    </group>
  );
}

export function HeroPole({ scale = 1 }: { scale?: number }) {
  const geo = useDisposable(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(0.02, -0.28, 0.02),
      new THREE.Vector3(0.08, -0.7, 0.04),
      new THREE.Vector3(0.16, -1.12, 0.02),
      new THREE.Vector3(0.22, -1.48, -0.02),
    ]);
    return new THREE.TubeGeometry(curve, 12, 0.018, 5, false);
  }, []);
  return (
    <group scale={scale}>
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.038, 0.042, 0.22, 6]} />
        {lamb("#6a4a28", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.04, 0.008, 4, 8]} />
        {lamb("#3a2414", { kind: "leather" })}
      </mesh>
      <mesh position={[0.06, 0.08, 0.02]} rotation={[0.2, 0, 1.15]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.03, 8]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      <mesh position={[0.08, 0.08, 0.02]} rotation={[0.2, 0, 1.15]}>
        <torusGeometry args={[0.042, 0.01, 4, 8]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
      <mesh geometry={geo} castShadow>
        {lamb("#c4a06a", { kind: "wood" })}
      </mesh>
      <mesh position={[0.22, -1.5, -0.02]} rotation={[0.4, 0, 0.2]}>
        <cylinderGeometry args={[0.004, 0.004, 0.28, 4]} />
        {lamb("#efe6d4")}
      </mesh>
      <mesh position={[0.24, -1.66, -0.04]} rotation={[0.6, 0.2, 0.4]}>
        <torusGeometry args={[0.03, 0.006, 4, 8, Math.PI]} />
        {lamb("#8a9098", { kind: "metal" })}
      </mesh>
    </group>
  );
}

export function HeroShield({ scale = 1, burnable = false, metal }: { scale?: number; burnable?: boolean; metal?: boolean }) {
  // Run 159 (Payton's reference): Deku-style plank heater shield with a steel rim and the gold Oakstead mark.
  // Run 158 b17: once the Market's steel shield is bought (quests.metalShield) he carries that one instead.
  // Run 502: the steel shield only while it isn't broken (a broken one falls back to the wooden shield).
  const owned = useGame((s) => Boolean(s.quests?.metalShield) && !((s.quests?.dur_shield_metal ?? 1) <= 0));
  // NUM-5: Sapphire's Dragon-Scale Shield is carried first while it lasts.
  const dragon = useGame((s) => carriedShield({ hasShield: true, quests: s.quests }) === "dragon");
  if (dragon && metal == null) return (
    <group scale={scale}>
      <DragonScaleShield />
    </group>
  );
  return (
    <group scale={scale}>
      <DekuShield metal={metal ?? owned} burnable={burnable} />
    </group>
  );
}

/** Plain returning boomerang — curved wooden V, held big, spins in its own plane. */
export function HeroBoom({ scale = 1 }: { scale?: number }) {
  const geo = useDisposable(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.82, 0.38);
    s.bezierCurveTo(-0.86, 0.5, -0.72, 0.58, -0.58, 0.5);
    s.bezierCurveTo(-0.28, 0.32, -0.1, 0.12, 0, 0.02);
    s.bezierCurveTo(0.1, 0.12, 0.28, 0.32, 0.58, 0.5);
    s.bezierCurveTo(0.72, 0.58, 0.86, 0.5, 0.82, 0.38);
    s.bezierCurveTo(0.76, 0.28, 0.5, 0.12, 0.16, -0.08);
    s.bezierCurveTo(0.08, -0.14, -0.08, -0.14, -0.16, -0.08);
    s.bezierCurveTo(-0.5, 0.12, -0.76, 0.28, -0.82, 0.38);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.014,
      bevelSegments: 2,
      curveSegments: 8,
    });
    g.center();
    return g;
  }, []);
  return (
    <group scale={scale}>
      <mesh geometry={geo} castShadow>
        {lamb(WOOD, { kind: "wood" })}
      </mesh>
      <mesh position={[-0.42, 0.22, 0.03]} rotation={[0, 0, 0.55]} castShadow>
        <boxGeometry args={[0.28, 0.012, 0.02]} />
        {lamb("#8a6238", { kind: "wood" })}
      </mesh>
      <mesh position={[0.42, 0.22, 0.03]} rotation={[0, 0, -0.55]} castShadow>
        <boxGeometry args={[0.28, 0.012, 0.02]} />
        {lamb("#8a6238", { kind: "wood" })}
      </mesh>
      <mesh position={[-0.68, 0.4, 0.03]} rotation={[0, 0, 0.55]}>
        <boxGeometry args={[0.14, 0.018, 0.025]} />
        {lamb("#6a4a28", { kind: "wood" })}
      </mesh>
      <mesh position={[0.68, 0.4, 0.03]} rotation={[0, 0, -0.55]}>
        <boxGeometry args={[0.14, 0.018, 0.025]} />
        {lamb("#6a4a28", { kind: "wood" })}
      </mesh>
    </group>
  );
}

/** Wooden Y-fork slingshot. Pouch pulls back with live.slingPull. */
export function HeroSling({ scale = 1 }: { scale?: number }) {
  const pouch = useRef<THREE.Group>(null);
  const bandL = useRef<THREE.Mesh>(null);
  const bandR = useRef<THREE.Mesh>(null);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const pull = live.slingPull;
    const pz = 0.05 + pull * 0.42;
    const py = 0.12 - pull * 0.08;
    if (pouch.current) pouch.current.position.set(0, py, pz);
    const place = (mesh: THREE.Mesh | null, fx: number, fy: number, fz: number) => {
      if (!mesh) return;
      const mx = (fx + 0) * 0.5;
      const my = (fy + py) * 0.5;
      const mz = (fz + pz) * 0.5;
      mesh.position.set(mx, my, mz);
      dir.set(0 - fx, py - fy, pz - fz);
      const len = dir.length() || 0.01;
      mesh.scale.set(1, len / 0.22, 1);
      mesh.quaternion.setFromUnitVectors(up, dir.multiplyScalar(1 / len));
    };
    place(bandL.current, -0.13, 0.34, 0.02);
    place(bandR.current, 0.13, 0.34, 0.02);
  });
  return (
    <group scale={scale}>
      <mesh position={[0, -0.08, 0]} castShadow>
        <cylinderGeometry args={[0.028, 0.034, 0.28, 6]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      {[-0.04, 0.04].map((x) => (
        <mesh key={x} position={[x, -0.04, 0.018]}>
          <boxGeometry args={[0.012, 0.16, 0.01]} />
          {lamb("#3a2414", { kind: "leather" })}
        </mesh>
      ))}
      <mesh position={[-0.08, 0.2, 0]} rotation={[0.05, 0, 0.42]} castShadow>
        <cylinderGeometry args={[0.02, 0.026, 0.28, 5]} />
        {lamb(WOOD, { kind: "wood" })}
      </mesh>
      <mesh position={[0.08, 0.2, 0]} rotation={[0.05, 0, -0.42]} castShadow>
        <cylinderGeometry args={[0.02, 0.026, 0.28, 5]} />
        {lamb(WOOD, { kind: "wood" })}
      </mesh>
      <mesh position={[-0.13, 0.34, 0.02]} rotation={[0, 0, 0.4]}>
        <boxGeometry args={[0.04, 0.03, 0.03]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
      <mesh position={[0.13, 0.34, 0.02]} rotation={[0, 0, -0.4]}>
        <boxGeometry args={[0.04, 0.03, 0.03]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
      <mesh ref={bandL} position={[-0.08, 0.22, 0.08]}>
        <cylinderGeometry args={[0.008, 0.008, 0.22, 5]} />
        {lamb("#5a3a22", { kind: "leather" })}
      </mesh>
      <mesh ref={bandR} position={[0.08, 0.22, 0.08]}>
        <cylinderGeometry args={[0.008, 0.008, 0.22, 5]} />
        {lamb("#5a3a22", { kind: "leather" })}
      </mesh>
      <group ref={pouch} position={[0, 0.12, 0.05]}>
        <mesh castShadow>
          <boxGeometry args={[0.1, 0.06, 0.04]} />
          {lamb("#6a4a28", { kind: "leather" })}
        </mesh>
        <mesh position={[0, 0, 0.012]}>
          <boxGeometry args={[0.07, 0.04, 0.02]} />
          {lamb("#3a2414", { kind: "leather" })}
        </mesh>
      </group>
    </group>
  );
}

export function HeroBomb({ scale = 1 }: { scale?: number }) {
  return (
    <group scale={scale}>
      <mesh castShadow>
        <icosahedronGeometry args={[0.22, 0]} />
        {lamb("#2a2a28", { kind: "stone" })}
      </mesh>
      <mesh rotation={[0, 0.4, 0.2]}>
        <torusGeometry args={[0.16, 0.018, 5, 10]} />
        {lamb("#8a6a40", { kind: "leather" })}
      </mesh>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.05, 0.08, 6]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      <mesh position={[0.04, 0.32, 0]} rotation={[0, 0, 0.5]}>
        <cylinderGeometry args={[0.012, 0.012, 0.22, 5]} />
        {lamb("#c4a070")}
      </mesh>
      <mesh position={[0.08, 0.42, 0]}>
        <sphereGeometry args={[0.03, 6, 5]} />
        {lamb("#e07030", { emissive: "#e07030", emit: 0.9 })}
      </mesh>
    </group>
  );
}

/** Run 177 HERO_BODY: brown draped hooded cape (hood down), soft folds — concept #5a3d28. */
const CLOAK = "#5a3d28";
const CLOAK_IN = "#3e2a1a";
export function HeroCape() {
  // Soft shoulder drape + tapering back folds (not flat boards). Visible at sides from front.
  return (
    <group>
      {/* Hood down at nape */}
      <mesh position={[0, 0.54, 0.12]} rotation={[0.9, 0, 0]} castShadow>
        <boxGeometry args={[0.36, 0.12, 0.16]} />
        {lamb(CLOAK, { kind: "cloth", flat: true })}
      </mesh>
      <mesh position={[0, 0.47, 0.2]} rotation={[1.1, 0, 0]} castShadow>
        <boxGeometry args={[0.26, 0.08, 0.11]} />
        {lamb(shade(CLOAK, 0.08), { kind: "cloth", flat: true })}
      </mesh>
      {/* Soft shoulder wraps — read from front without huge pauldrons */}
      {([-1, 1] as const).map((sd) => (
        <mesh key={`sh${sd}`} position={[sd * 0.2, 0.46, -0.04]} rotation={[0.2, sd * 0.45, sd * -0.38]} castShadow>
          <boxGeometry args={[0.2, 0.12, 0.24]} />
          {lamb(shade(CLOAK, sd > 0 ? -0.05 : 0.04), { kind: "cloth", flat: true })}
        </mesh>
      ))}
      {/* Faceted back folds — thinner, slightly fanned */}
      {([-0.14, -0.05, 0.05, 0.14] as const).map((x, i) => (
        <mesh key={i} position={[x, -0.08, 0.17 + Math.abs(x) * 0.12]} rotation={[0.1, x * 0.5, x * 0.06]} castShadow>
          <boxGeometry args={[0.08, 0.98, 0.032]} />
          {lamb(shade(CLOAK, (i % 2 ? -0.08 : 0.05)), { kind: "cloth", flat: true })}
        </mesh>
      ))}
      {/* Lining */}
      <mesh position={[0, -0.08, 0.14]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[0.32, 0.94, 0.018]} />
        {lamb(CLOAK_IN, { kind: "cloth", flat: true })}
      </mesh>
      {/* Side wings — hang back/side so front view shows drape, not boards */}
      {([-1, 1] as const).map((sd) => (
        <mesh key={`side${sd}`} position={[sd * 0.28, -0.02, 0.02]} rotation={[0.08, sd * 0.85, sd * 0.12]} castShadow>
          <boxGeometry args={[0.14, 1.0, 0.04]} />
          {lamb(shade(CLOAK, sd > 0 ? -0.06 : 0.05), { kind: "cloth", flat: true })}
        </mesh>
      ))}
    </group>
  );
}

/** Run 177 HERO_FID: gold compass-star pendant on a dark cord (concept) — hangs on chest, not a sash. */
export function HeroPendant() {
  // Run 177 HERO_BODY: emissive gold compass-star (metal alone washed white under CharLab sun).
  return (
    <group position={[0, 0.36, -0.28]}>
      <mesh position={[0, 0.05, 0.01]} rotation={[1.15, 0, 0]}>
        <torusGeometry args={[0.1, 0.006, 4, 18, Math.PI]} />
        {lamb("#1a1410", { kind: "leather", flat: true })}
      </mesh>
      <group position={[0, -0.1, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.016, 8]} />
          {lamb("#d4a010", { kind: "default", flat: true, emissive: "#c09008", emit: 0.55 })}
        </mesh>
        {[0, 1, 2, 3].map((k) => (
          <mesh key={k} rotation={[0, (k * Math.PI) / 4, 0]} castShadow>
            <boxGeometry args={[0.016, 0.014, 0.095]} />
            {lamb("#f0c020", { kind: "default", flat: true, emissive: "#d0a010", emit: 0.6 })}
          </mesh>
        ))}
        <mesh position={[0, 0.012, 0]}>
          <boxGeometry args={[0.024, 0.014, 0.024]} />
          {lamb("#ffd860", { kind: "default", flat: true, emissive: "#e0b018", emit: 0.65 })}
        </mesh>
      </group>
    </group>
  );
}

export function HeroScarf() {
  return (
    <group>
      <mesh position={[0, 0.52, 0.02]} rotation={[0.35, 0, 0]} castShadow>
        <torusGeometry args={[0.2, 0.055, 5, 10]} />
        {lamb("#b85c38", { kind: "cloth" })}
      </mesh>
      <mesh position={[0.12, 0.22, -0.22]} rotation={[0.35, 0.4, 0.2]} castShadow>
        <boxGeometry args={[0.18, 0.55, 0.05]} />
        {lamb("#c45c38", { kind: "cloth" })}
      </mesh>
      <mesh position={[0.18, -0.08, -0.28]} rotation={[0.15, 0.5, 0.1]} castShadow>
        <boxGeometry args={[0.16, 0.28, 0.04]} />
        {lamb("#a84830", { kind: "cloth" })}
      </mesh>
    </group>
  );
}

/** Run 147z11 (ref-link-full): a wider, darker belt band and a bigger dull-brass square buckle. */
const BELT_DARK = "#3a2214";
export function HeroBelt({ gold = "#957436" }: { gold?: string }) {
  // Run 148 HERO_MERGE (iPad): the belt's ~19 parts never move against each other; bake them per look.
  return (
    <StaticMerge>
      <mesh position={[0, 0, 0.02]} scale={[0.96, 1, 0.74]}>
        <cylinderGeometry args={[0.242, 0.25, 0.115, 28, 1, true]} /* Run 147z27: wider band (ref) */ />
        {lamb(BELT_DARK, { kind: "leather", side: THREE.DoubleSide })}
      </mesh>
      <mesh position={[0, 0.005, -0.168]} castShadow>
        <boxGeometry args={[0.155, 0.13, 0.035]} /* Run 147z36: larger, gold (ref) */ />
        {lamb("#c99a3a", { kind: "leather" }) /* matte, so it does not blow out white in the sun */}
      </mesh>
      <mesh position={[0, 0.005, -0.186]}>
        <boxGeometry args={[0.095, 0.075, 0.012]} />
        {lamb(BELT_DARK)}
      </mesh>
      {/* The tail end comes through the buckle and is tucked down under the band, so the belt reads as one
          strap wrapped round, not a painted ring. Keeper loops and stitch rivets go all the way round. */}
      <mesh position={[0.075, -0.035, -0.176]} rotation={[0.08, 0, -0.12]} castShadow>
        <boxGeometry args={[0.07, 0.07, 0.016]} />
        {lamb(BELT_DARK, { kind: "leather" })}
      </mesh>
      {/* Run 177 HERO_FID: hanging strap below buckle (concept). */}
      <mesh position={[0.04, -0.12, -0.17]} rotation={[0.05, 0, 0.08]} castShadow>
        <boxGeometry args={[0.055, 0.22, 0.014]} />
        {lamb(BELT_DARK, { kind: "leather" })}
      </mesh>
      <mesh position={[0.04, -0.22, -0.17]} rotation={[0.05, 0, 0.08]}>
        <boxGeometry args={[0.06, 0.04, 0.016]} />
        {lamb(shade(BELT_DARK, 0.08), { kind: "leather" })}
      </mesh>
      {[0.9, 1.8, 2.6, 3.14, 3.68, 4.5, 5.4].map((a) => (
        <mesh key={a} position={[Math.sin(a) * 0.246 * 0.96, 0, -Math.cos(a) * 0.246 * 0.74 + 0.02]} rotation={[0, a, 0]}>
          <boxGeometry args={[0.018, a === 3.14 ? 0.09 : 0.02, 0.012]} />
          {lamb(a === 3.14 ? shade(LEATHER, -0.2) : gold, { kind: a === 3.14 ? "leather" : "metal" })}
        </mesh>
      ))}
    </StaticMerge>
  );
}

export function HeroPack() {
  // Origin is the face that rests on the back. +Z is away from the body.
  return (
    <group>
      <mesh position={[0, 0.02, 0.1]} castShadow>
        <boxGeometry args={[0.34, 0.4, 0.18]} />
        {lamb("#5a3a22", { kind: "leather" })}
      </mesh>
      <mesh position={[0, 0.2, 0.1]} castShadow>
        <boxGeometry args={[0.36, 0.08, 0.16]} />
        {lamb("#4a2e18", { kind: "leather" })}
      </mesh>
      <mesh position={[0, -0.02, 0.2]}>
        <boxGeometry args={[0.22, 0.14, 0.04]} />
        {lamb("#6a4a28", { kind: "leather" })}
      </mesh>
      <mesh position={[0, 0.08, 0.2]}>
        <boxGeometry args={[0.08, 0.06, 0.03]} />
        {lamb(GOLD, { kind: "metal" })}
      </mesh>
      {[-0.12, 0.12].map((x) => (
        <mesh key={x} position={[x, 0.16, 0.02]} rotation={[0.55, 0, x * 0.15]}>
          <boxGeometry args={[0.035, 0.28, 0.04]} />
          {lamb("#4a2e18", { kind: "leather" })}
        </mesh>
      ))}
    </group>
  );
}

export function HeroSatchel() {
  return (
    <group>
      <mesh position={[0, 0, 0]} rotation={[0.15, 0.35, 0.12]} castShadow>
        <boxGeometry args={[0.22, 0.18, 0.12]} />
        {lamb("#6a4a2c")}
      </mesh>
      <mesh position={[0.02, 0.1, 0.02]} rotation={[0.1, 0.35, 0.1]}>
        <boxGeometry args={[0.18, 0.05, 0.1]} />
        {lamb("#4a3220")}
      </mesh>
      <mesh position={[-0.08, 0.22, 0.16]} rotation={[0.8, 0.2, -0.4]}>
        <cylinderGeometry args={[0.012, 0.012, 0.42, 6]} />
        {lamb(LEATHER, { kind: "leather" })}
      </mesh>
      <mesh position={[0.04, -0.02, -0.02]}>
        <boxGeometry args={[0.04, 0.04, 0.03]} />
        {lamb(GOLD, { kind: "metal" })}
      </mesh>
    </group>
  );
}

export function HeroBracer({ color = LEATHER }: { color?: string }) {
  // Run 177 HERO_FID: brown leather bracer + fingerless glove cuff (concept), faceted flat planes.
  return (
    <group>
      <mesh rotation={[0.1, 0, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.066, 0.14, 6]} />
        {lamb(color, { kind: "leather", flat: true })}
      </mesh>
      {/* Wrist cuff band */}
      <mesh position={[0, -0.08, 0]} rotation={[0.1, 0, 0]} castShadow>
        <cylinderGeometry args={[0.072, 0.07, 0.035, 6]} />
        {lamb(shade(color, -0.12), { kind: "leather", flat: true })}
      </mesh>
      {/* Fingerless glove pad over the back of the hand */}
      <mesh position={[0, -0.13, -0.01]} rotation={[0.35, 0, 0]} scale={[1, 0.55, 1.05]} castShadow>
        <boxGeometry args={[0.1, 0.06, 0.08]} />
        {lamb(shade(color, 0.05), { kind: "leather", flat: true })}
      </mesh>
      {/* Strap buckle nub */}
      <mesh position={[0.055, 0.01, 0]} castShadow>
        <boxGeometry args={[0.02, 0.035, 0.04]} />
        {lamb("#b8963a", { kind: "metal", flat: true })}
      </mesh>
    </group>
  );
}

/** Flat decal layer that can never z-fight the skull or its neighbours, however far the camera is. */
function Decal({ r, segs = 18, color, z, lift, glow = 0, scale, pos }: { r: number; segs?: number; color: string; z: number; lift: number; glow?: number; scale?: [number, number, number]; pos?: [number, number] }) {
  return (
    <mesh position={[pos?.[0] ?? 0, pos?.[1] ?? 0, z]} rotation={[0, Math.PI, 0]} scale={scale} renderOrder={lift}>
      <circleGeometry args={[r, segs]} />
      <meshLambertMaterial color={color} emissive={color} emissiveIntensity={glow} polygonOffset polygonOffsetFactor={-lift * 2} polygonOffsetUnits={-lift * 2} />
    </mesh>
  );
}

function Eye({
  x,
  color,
  wide,
  lashes,
  z = -0.226,
}: {
  x: number;
  color: string;
  wide: number;
  lashes?: boolean;
  z?: number;
}) {
  const inner = irisInner(color);
  const rimC = irisRim(color);
  const w = 0.07 * wide;
  const side = x < 0 ? -1 : 1;
  return (
    <group position={[x, 0.842, z]} rotation={[0.2, side * -0.16, 0]}>
      {/* Big storybook eye: soft white, ringed iris, deep pupil, two catch-lights. */}
      <Decal r={w} segs={24} color="#fffdf6" z={0} lift={1} glow={0.32} scale={[0.92, 1.12, 1]} />
      <Decal r={w * 0.74} segs={20} color={rimC} z={-0.004} lift={2} glow={0.1} scale={[0.94, 1.1, 1]} pos={[side * -0.004, -0.006]} />
      <Decal r={w * 0.6} segs={20} color={inner} z={-0.008} lift={3} glow={0.3} scale={[0.94, 1.1, 1]} pos={[side * -0.004, -0.01]} />
      <Decal r={w * 0.34} segs={14} color="#140c0a" z={-0.012} lift={4} scale={[0.94, 1.1, 1]} pos={[side * -0.004, -0.006]} />
      <Decal r={w * 0.2} segs={10} color="#ffffff" z={-0.016} lift={5} glow={0.9} pos={[-0.018, 0.026]} />
      <Decal r={w * 0.1} segs={8} color="#ffffff" z={-0.016} lift={5} glow={0.9} pos={[0.016, -0.024]} />
      {/* Upper lash line gives the eye its shape. */}
      <mesh position={[0, 0.006, -0.006]} rotation={[0, 0, Math.PI * 0.14 + side * -0.06]} scale={[0.92, 1.12, 0.5]}>
        <torusGeometry args={[w, 0.0075, 5, 16, Math.PI * 0.72]} />
        <meshLambertMaterial color="#1a100c" />
      </mesh>
      {lashes ? (
        <>
          {[-0.034, 0.0, 0.034].map((lx, i) => (
            <mesh key={i} position={[lx, w * 1.12 + 0.012 - Math.abs(lx) * 0.3, -0.004]} rotation={[0.15, 0, lx * -7]} scale={[0.2, 0.55, 0.18]}>
              <capsuleGeometry args={[0.005, 0.024, 2, 4]} />
              <meshLambertMaterial color="#1a100c" />
            </mesh>
          ))}
        </>
      ) : null}
    </group>
  );
}

function mouthPts(kind: string): THREE.Vector3[] {
  if (kind === "bolt") {
    return [
      new THREE.Vector3(-0.054, -0.004, 0),
      new THREE.Vector3(-0.01, 0.026, 0),
      new THREE.Vector3(0.018, -0.022, 0),
      new THREE.Vector3(0.058, 0.02, 0),
    ];
  }
  if (kind === "cat") {
    return [
      new THREE.Vector3(-0.058, 0.012, 0),
      new THREE.Vector3(-0.032, -0.016, 0),
      new THREE.Vector3(-0.012, 0.004, 0),
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(0.012, 0.004, 0),
      new THREE.Vector3(0.032, -0.016, 0),
      new THREE.Vector3(0.058, 0.012, 0),
    ];
  }
  if (kind === "frown") {
    return [
      new THREE.Vector3(-0.05, -0.014, 0),
      new THREE.Vector3(0, 0.018, 0),
      new THREE.Vector3(0.05, -0.014, 0),
    ];
  }
  if (kind === "grin") {
    return [
      new THREE.Vector3(-0.072, 0.018, 0),
      new THREE.Vector3(-0.038, -0.01, 0),
      new THREE.Vector3(0, -0.028, 0),
      new THREE.Vector3(0.038, -0.01, 0),
      new THREE.Vector3(0.072, 0.018, 0),
    ];
  }
  if (kind === "line") {
    return [new THREE.Vector3(-0.044, 0, 0), new THREE.Vector3(0.044, 0, 0)];
  }
  // Default: a gentle smile, sampled finely so it reads as a curve and not a "V".
  return Array.from({ length: 9 }, (_, i) => {
    const t = i / 8 - 0.5;
    return new THREE.Vector3(t * 0.112, -0.024 + t * t * 0.15, 0);
  });
}

function boltPath() {
  const p = new THREE.CurvePath<THREE.Vector3>();
  const pts = mouthPts("bolt");
  p.add(new THREE.LineCurve3(pts[0]!, pts[1]!));
  p.add(new THREE.LineCurve3(pts[1]!, pts[2]!));
  p.add(new THREE.LineCurve3(pts[2]!, pts[3]!));
  return p;
}

function KawaiiMouth({ kind }: { kind: string }) {
  const geo = useDisposable(() => {
    if (kind === "none" || kind === "o") return null;
    const curve =
      kind === "bolt"
        ? boltPath()
        : new THREE.CatmullRomCurve3(mouthPts(kind), false, "catmullrom", 0.38);
    return new THREE.TubeGeometry(curve, 28, kind === "bolt" ? 0.0105 : 0.0105, 8, false);
  }, [kind]);
  if (kind === "none") return null;
  if (kind === "o") {
    return (
      <group position={[0, 0.655, -0.318]} rotation={[-0.42, 0, 0]}>
        <mesh>
          <torusGeometry args={[0.032, 0.015, 6, 14]} />
          {lamb("#4a1816")}
        </mesh>
      </group>
    );
  }
  if (!geo) return null;
  return (
    <group position={[0, 0.628, -0.322]} rotation={[-0.28, 0, 0]} scale={[0.92, 0.88, 1]}>
      <mesh geometry={geo}>
        {lamb("#6e2622")}
      </mesh>
    </group>
  );
}

function browTilt(kind: string | undefined, girl: boolean | undefined, side: number) {
  if (kind === "mad") return side * -0.42;
  if (kind === "sad" || kind === "worried") return side * 0.38;
  if (kind === "raised") return side * (side > 0 ? 0.22 : -0.08);
  return side * (girl ? 0.16 : -0.1);
}

export function pickFace(p: {
  hero?: boolean;
  talking?: boolean;
  scare?: boolean;
  mad?: boolean;
  wave?: boolean;
  sit?: boolean;
  id?: string;
  seed?: number;
  baseMouth?: string;
  baseBrows?: string;
}): FaceParts {
  const id = p.id;
  const mood = id ? live.npcMood[id] : undefined;
  const anger = id ? live.npcMad[id] ?? 0 : 0;
  const X = exprFace;
  if (p.hero) {
    if (live.heroExpr) return X(live.heroExpr as Expression);
    if (live.bed) return X("sleepy");
    if (live.ocarina) return { mouth: "o", brows: "raised", eyes: "happy" };
    if (live.getItem) return X("excited");
    if (live.dizzyT > 0) return X("confused");
    if (live.faceFx.t > 0) return live.faceFx.kind === "surprise" ? X("surprised") : X("laughing");
    if (live.house === "yours") return X("happy");
    if (live.night && !live.house) return { mouth: "line", brows: "brave", eyes: "open" }; // Run 158 HERO_BRAVE: alert, not worried
    if (live.cave) return { ...X("curious"), mouth: "line" };
    if (live.swim) return live.swimBreath > 0.3 ? { mouth: "o", brows: "neutral", eyes: "open" } : { mouth: "line", brows: "neutral", eyes: "open" };
    if (live.jumpStretch > 0.35) return X("surprised");
    if (live.rolling) return X("determined");
    if (live.knock && live.knock.t > 0) return { mouth: "frown", brows: "mad", eyes: "closed" };
    if (live.balloonRide) return X("excited");
    if (live.carry === "cucco") return X("laughing");
    if (live.carry === "frog") return X("surprised");
    if (live.sit) return X("happy");
    if (Math.abs(live.speed) > 14) return { mouth: "grin", brows: "mad", eyes: "open" };
    if (live.wetT > 2.5) return { mouth: "line", brows: "neutral", eyes: "open" }; // Run 158 HERO_BRAVE: shrugs off a soaking
    // Run 147p: the ref's resting face - level determined brows, small straight mouth.
    // Run 158 HERO_BRAVE (Payton: "he looks sad"): brave and confident - slightly determined brows, a small
    // almost-smile; in a fight (sword out, locked on, charging) the brows set harder and the mouth goes straight.
    if (!p.talking && !live.talking) {
      const fight = live.charging || live.swinging || Boolean(live.lock) || live.shieldUp || (!live.itemsAway && live.holding === "sword");
      return fight ? { mouth: "line", brows: "mad", eyes: "open" } : { mouth: "smirk", brows: "brave", eyes: "open" };
    }
  }
  const me = moodExpr(mood);
  // Run 148 NPC_MOUTHS: body reactions (actors.tsx) drive the face too.
  const react = id ? live.npcReact[id] : undefined;
  if (react === "o") return X("surprised");
  if (react === "grin") return X("laughing");
  if (react === "shout") return { mouth: "shout", brows: "mad", eyes: "squint" };
  if (react === "duck") return { mouth: "frown", brows: "worried", eyes: "closed" };
  if (p.talking || (p.id && live.talkNpc === p.id && live.talking) || mood === "talk") {
    // Talking: the mouth flaps, the eyes and brows keep the speaker's feeling (happy by default).
    const open = Math.sin(live.playT * 7.4) > 0.15;
    const base = X(me ?? (p.mad || anger > 0 ? "angry" : lineExpr(live.talkLine) ?? "happy"));
    // Run 148 NPC_MOUTHS: a bigger open "talk" mouth, closing to the speaker's own mouth (smile/frown) between syllables.
    const shut = base.mouth === "frown" || base.mouth === "smile" ? base.mouth : "line";
    return { ...base, mouth: open ? (base.mouth === "frown" ? "o" : "talk") : shut, eyes: base.eyes === "happy" ? "open" : base.eyes };
  }
  if (p.scare || mood === "scared") return X("surprised");
  if (p.mad || anger > 0) return X("angry");
  if (me) return X(me);
  if (p.wave) return X("happy");
  if (mood === "eat" || mood === "sip") return { mouth: Math.sin(live.playT * 10) > 0 ? "o" : "line", brows: "neutral", eyes: mood === "sip" ? "happy" : "open" };
  if (p.sit) return X("happy");
  // Run NUM-3: seed from the id hash, not the name length, so neighbours with 4-letter names don't blink and grin in sync.
  const seed = p.seed ?? (id ? idHash(id) : 0);
  const beat = Math.floor((live.playT + (seed % 97) * 0.37) / 2.6) % 5;
  if (p.hero) {
    const cycle = ["smile", "smile", "line", "smile", "grin"] as const;
    return { mouth: cycle[beat]!, brows: beat === 4 ? "raised" : "neutral", eyes: "open" };
  }
  // Idle villagers drift through gentle open-eyed states so the cute anime eyes stay visible. Laughing (closed arcs)
  // is reserved for a real laugh reaction, not the default loop.
  const cycle: Expression[] = ["neutral", "curious", "happy", "neutral", "happy"];
  const e = X(cycle[beat]!);
  return beat === 0 && (p.baseMouth || p.baseBrows) ? { ...e, mouth: p.baseMouth ?? e.mouth, brows: p.baseBrows ?? e.brows } : e;
}

export function ZeldaEar({
  skin,
  side,
}: {
  skin: string;
  side: number;
}) {
  const inner = shade(skin, -0.32);
  return (
    <group position={[side * 0.275, 0.84, 0.04]} rotation={[0.22, side * 0.62, side * 0.72]}>
      <mesh scale={[0.42, 1, 0.22]} castShadow>
        <coneGeometry args={[0.13, 0.26, 6]} />
        {lamb(skin, { kind: "skin" })}
      </mesh>
      <mesh position={[0, 0.015, 0.018]} scale={[0.26, 0.78, 0.1]}>
        <coneGeometry args={[0.13, 0.26, 6]} />
        {lamb(inner, { kind: "skin" })}
      </mesh>
    </group>
  );
}

/**
 * Run 291 REAL_FOLK (Payton: realistic, painterly fantasy, "no giant anime eyes"): villager eyes shrink toward a
 * natural size and turn almond: a touch narrower, much less tall, a smaller pupil and iris share. Kids keep a
 * little more height. The hero's face (HERO_EYES) is untouched.
 */
const NPC_EYE_K = NEW_FACES ? 1.06 : 0.84; // Run 293 FRIENDLY_FACE (?faces=new): eyes bigger than real
function realEyes(st: EyeStyle, kid: boolean): EyeStyle {
  return { ...st, sy: st.sy * (kid ? 0.74 : 0.62), tilt: st.tilt * 0.5, pupil: st.pupil * 0.86, iris: st.iris * 0.96, spark2: false, hl: (st.hl ?? 1) * 0.7 };
}

export function HeroHead({
  look,
  girl,
  whites,
  lids,
  npc,
}: {
  look: HairLook;
  girl: boolean;
  whites: React.RefObject<THREE.Group | null>;
  lids: React.RefObject<THREE.Group | null>;
  /** Villagers: who is wearing the face, so moods come from their state and not the hero's. */
  npc?: {
    talking?: boolean;
    scare?: { current: boolean };
    mad?: { current: boolean };
    wave?: { current: boolean };
    sit?: { current: boolean };
    sleep?: { current: boolean };
    moodId?: string;
    seed?: number;
    kid?: boolean;
  };
}) {
  const heroFace = !npc;
  // Run NUM-3: villager eye scale follows the authored shape (round/wide/keen/narrow/sharp) and sits in the
  // hero's cute anime size range. The hero's 1.1 wide is unchanged.
  const wide = heroFace
    ? 1.1
    : (look.eyeShape === "wide"
        ? 1.16
        : look.eyeShape === "narrow"
          ? 0.98
          : look.eyeShape === "keen" || look.eyeShape === "sharp"
            ? 1.08
            : look.eyeShape === "round"
              ? 1.14
              : 1.12) * (npc?.kid ? 1.08 : 1) * NPC_EYE_K;
  const showLashes = look.lashes ? look.lashes !== "none" : girl;
  const face = () =>
    npc?.sleep?.current
      ? ({ mouth: "line", brows: "none", eyes: "open" } as FaceParts)
      : npc
      ? pickFace({
          talking: npc.talking,
          scare: npc.scare?.current,
          mad: npc.mad?.current,
          wave: npc.wave?.current,
          sit: npc.sit?.current,
          id: npc.moodId,
          seed: npc.seed,
          baseMouth: look.mouth,
          baseBrows: look.brows,
        })
      : pickFace({ hero: true, talking: live.talking, sit: live.sit, baseMouth: look.mouth, baseBrows: look.brows });
  const [mood, setMood] = useState(face);
  useFrame((_, dt) => {
    if (heroFace) updateHeroFace(Math.min(0.1, dt));
    const next = face();
    if (next.mouth !== mood.mouth || next.brows !== mood.brows || next.eyes !== mood.eyes) setMood(next);
  });
  const asleep = mood.brows === "none" && mood.mouth === "line";
  // Run 291 REAL_FOLK: villager eyes are almond (wider than tall), not tall anime ovals.
  const eyeStyle = heroFace ? HERO_EYES : realEyes(npcEyes(npc?.moodId, look.eyeShape), Boolean(npc?.kid));
  const eyeMode = mood.eyes ?? "open";
  const nf = npcFace(npc?.moodId, look.nose, look.face);
  // Run 293 FRIENDLY_FACE: eyes, mouth and nose are named presets (people/facePresets.ts), one pick per villager.
  const fp = faceFor(npc?.moodId, look as Parameters<typeof faceFor>[1], girl);
  return (
    <group scale={heroFace ? HERO_HEAD_SCALE : nf.head}>
      <LushSkull skin={look.skin} nose={heroFace ? "hero" : NEW_FACES ? fp.nose.kind : nf.nose} human={!heroFace} noseScale={NEW_FACES ? fp.nose.scale : undefined} />
      <LushBlush seed={heroFace ? "hero" : npc?.moodId ?? look.skin} color={look.blush || "#e89088"} amount={Math.max(mood.blush ?? 0, heroFace ? 0 : (NEW_FACES ? Math.max(0.3, Math.min(0.5, look.blushAmt ?? 0.3)) : Math.min(0.4, look.blushAmt ?? 0.2)))} soft={!heroFace} />
      <group ref={whites}>
        <group visible={!asleep}>
          {heroFace ? (
            <LushEyes color={look.eyes ?? "#4a2e18"} wide={wide} lashes={showLashes} gaze={heroFace} mode={eyeMode} style={eyeStyle} skin={look.skin} />
          ) : (
            // Run 292 PEOPLE_PASS2: soft-shaded villager eyes (no ink outline).
            <SoftEyes color={npcIris(npc?.moodId, look.eyes)} wide={wide} mode={eyeMode} preset={fp.eye} skin={look.skin} {...(NEW_FACES ? {} : { lashes: showLashes, style: eyeStyle })} />
          )}
        </group>
      </group>
      <group ref={lids} visible={false}>
        {heroFace ? <LushLids wide={wide} /> : <SoftShut wide={wide} skin={look.skin} sx={NEW_FACES ? fp.eye.sx : eyeStyle.sx} />}
      </group>
      {asleep ? (heroFace ? <LushLids wide={wide} /> : <SoftShut wide={wide} skin={look.skin} sx={NEW_FACES ? fp.eye.sx : eyeStyle.sx} />) : null}
      {heroFace || look.bushyBrows ? null : (
        <SoftBrows kind={mood.brows} girl={girl} color={shade(look.hair ?? "#3a2416", -0.28)} eyeTop={NEW_FACES ? FRIENDLY_EYE_RY * wide * fp.eye.sy * (1 - fp.eye.lid * 0.5) * (eyeMode === "wide" ? 1.12 : 1) : 0.074 * wide * eyeStyle.sy * (eyeMode === "wide" ? 1.15 : 1) * 0.88} />
      )}
      {!heroFace && !look.bushyBrows ? null : <LushBrows kind={look.bushyBrows ? "neutral" : mood.brows} girl={girl} hero={heroFace} color={heroFace ? "#a07834" /* Run 147z28: lighter gold (ref brows read blond).  Run 147z17: gold-brown from the ref brows (117,85,39), a touch lighter since ink renders darker */ : look.bushyBrows ? "#efeae0" : shade(look.hair ?? "#3a2416", -0.35)} eyeTop={0.074 * wide * eyeStyle.sy * (eyeMode === "wide" ? 1.08 : 1)} />}
      {look.bushyBrows && !asleep ? (
        <group>
          {([-1, 1] as const).map((sd) => (
            <group key={`bb${sd}`}>
              <HairStrand
                id={`brow-in-${sd}`}
                pts={[[sd * 0.07, 0.908, -0.265], [sd * 0.11, 0.922, -0.262], [sd * 0.145, 0.916, -0.252]]}
                r0={0.015}
                r1={0.006}
                flat={0.42}
                color={shade(BEARD_LIT, -0.04)}
              />
              <HairStrand
                id={`brow-mid-${sd}`}
                pts={[[sd * 0.12, 0.918, -0.255], [sd * 0.16, 0.912, -0.245], [sd * 0.19, 0.900, -0.232]]}
                r0={0.014}
                r1={0.006}
                flat={0.42}
                color={shade(BEARD_LIT, -0.08)}
              />
              <HairStrand
                id={`brow-out-${sd}`}
                pts={[[sd * 0.16, 0.910, -0.240], [sd * 0.195, 0.900, -0.228], [sd * 0.22, 0.888, -0.210]]}
                r0={0.012}
                r1={0.005}
                flat={0.42}
                color={shade(BEARD_LIT, -0.12)}
              />
            </group>
          ))}
        </group>
      ) : null}
      {heroFace ? <LushMouth kind={mood.mouth} skin={look.skin} /> : <SoftMouth kind={mood.mouth} skin={look.skin} preset={NEW_FACES ? fp.mouth : undefined} />}
    </group>
  );
}

/** The hero's skull is stretched a touch taller than villagers'; hair and hats must wear the same fit. */
export const HERO_HAIR_VOL: [number, number, number] = [0.96, 1.02, 0.98]; // Run 177 HERO_BODY: with HEAD_K 0.62
export const HERO_HEAD_SCALE: [number, number, number] = [0.96, 0.92, 0.94]; // Run 177 HERO_BODY

export function HeroPartedHair({ color, hero }: { color: string; hero?: boolean }) {
  return <HeroHair color={color} style="parted" hero={hero} />;
}

const HAIR_STYLES: Record<string, HairStyle> = {
  wavy: "wavy",
  messy: "messy",
  parted: "parted",
  long: "long",
  pony: "pony",
  ponytail: "pony",
  braid: "braid",
};

/**
 * Chunky low-poly locks laid on the skull (see hairLocks.ts): crown whorl, side and nape tiers, sideburns, and
 * a swept fringe that stops above the brows. One merged mesh per shade, cached per style, so a crowd of
 * villagers costs five draw calls a head.
 */
export function HeroHair({ color, style, hero, under }: { color: string; style?: string; hero?: boolean; under?: boolean }) {
  const base: HairStyle = HAIR_STYLES[style ?? "wavy"] ?? "wavy";
  // Run 147: the hero's "parted" look is Payton's Link-style center part (villagers keep the side part).
  const id: HairStyle = hero && base === "parted" ? "center" : base;
  const g = hairGeos(id, under);
  // Run 161 HAIR_WIND: every mounted head ticks the one shared hair clock (cheap: a float write).
  useFrame(({ clock }) => {
    HAIR_WIND.t.value = clock.elapsedTime;
  });
  const cols = useMemo(() => {
    // Highlights go warm (sunlit), never toward white, so brown hair does not turn grey.
    const lit = new THREE.Color(color).lerp(new THREE.Color(hero ? "#e8c470" : "#e0a860"), 0.24); // Run 147z7: hero highlight golden, not orange
    return { scalp: shade(color, -0.36), dark: shade(color, -0.24), mid: shade(color, -0.1), base: color, lit: `#${lit.getHexString()}` };
  }, [color]);
  const tieAt = useMemo(() => {
    if (id === "pony") return scalpAt(180, 30).toArray();
    if (id === "braid") return scalpAt(180, -4).toArray();
    return null;
  }, [id]);
  return (
    <group scale={hero ? HERO_HEAD_SCALE : undefined}>
      {/* Run 147n: the hero's hair has the ref's volume - grown about the skull centre (0, 0.8, 0.02). */}
      <group position={id === "center" ? [0, 0.8 * (1 - HERO_HAIR_VOL[1]), 0.02 * (1 - HERO_HAIR_VOL[2])] : undefined} scale={id === "center" ? HERO_HAIR_VOL : undefined}>
      <mesh geometry={g.scalp}>{lamb(cols.scalp, { kind: "hair", flat: true })}</mesh>
      {(["dark", "mid", "base", "lit"] as const).map((k) => (
        <mesh key={k} geometry={g[k]} castShadow>
          {id === "center" && hero
            ? lamb(cols[k], { kind: "hair", flat: true, emissive: "#dcb860", emit: 0.07 }) /* Run 147z7: a soft golden self-light so the shaded back reads golden like the ref, not orange */
            : lamb(cols[k], { kind: "hair", flat: true })}
        </mesh>
      ))}
      {id === "center" && hero && !under && !heroLab.noCap ? (
        // Run 147t: the hero's green cap (ref), over the custom hair rather than swapping it for the villager set.
        <mesh geometry={HERO_CAP_GEO} castShadow>
          {lamb("#3f8a3a", { kind: "cloth", flat: true, side: THREE.DoubleSide })}
        </mesh>
      ) : null}
      {tieAt ? (
        <mesh position={[tieAt[0], tieAt[1] - 0.02, tieAt[2] + 0.03]} rotation={[0.5, 0, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.05, 6]} />
          {lamb(id === "braid" ? GOLD : "#a8323a", { kind: id === "braid" ? "metal" : "cloth", flat: true })}
        </mesh>
      ) : null}
      {id === "braid"
        ? [0, 1, 2, 3].map((k) => (
            <mesh key={k} position={[0, (tieAt?.[1] ?? 0.78) - 0.1 - k * 0.085, (tieAt?.[2] ?? 0.32) + 0.05 + k * 0.006]} rotation={[0.1, 0, k % 2 ? 0.5 : -0.5]} castShadow>
              <boxGeometry args={[0.09 - k * 0.008, 0.08, 0.07]} />
              {lamb(k % 2 ? shade(color, -0.1) : color, { kind: "hair", flat: true })}
            </mesh>
          ))
        : null}
      </group>
    </group>
  );
}

export function BoyHair({ color }: { color: string }) {
  return <HeroHair color={color} style="wavy" />;
}

export function GirlHair({ color, hero }: { color: string; hero?: boolean }) {
  return <HeroHair color={color} style="long" hero={hero} />;
}

function paintFace(look: HairLook, girl: boolean) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  const skin = look.skin || "#e8b898";
  g.fillStyle = skin;
  g.fillRect(0, 0, 256, 256);
  const amt = look.blushAmt ?? 0.28;
  if (look.blush && amt > 0.04) {
    g.globalAlpha = 0.22 + amt * 0.28;
    g.fillStyle = look.blush;
    g.beginPath();
    g.ellipse(78, 168, 36, 18, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(178, 168, 36, 18, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
  const wide = look.eyeShape === "wide" ? 1.12 : look.eyeShape === "narrow" ? 0.84 : 1;
  const iris = look.eyes || "#6a3a18";
  const eye = (cx: number, cy: number, flip: number) => {
    g.save();
    g.translate(cx, cy);
    g.scale(flip * wide, 1);
    g.beginPath();
    g.moveTo(-28, 4);
    g.bezierCurveTo(-20, -20, 14, -22, 28, 3);
    g.bezierCurveTo(18, 18, -16, 20, -28, 4);
    g.closePath();
    g.fillStyle = "#fffef8";
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = irisRim(iris);
    g.beginPath();
    g.ellipse(0, 4, 16, 18, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = irisInner(iris);
    g.beginPath();
    g.ellipse(0, 3, 12, 14, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#120e0c";
    g.beginPath();
    g.ellipse(0, 5, 6, 8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(5, -4, 5.2, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(-6, 6, 2.2, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.strokeStyle = "#1a100c";
    g.lineWidth = 3.4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-28, 4);
    g.bezierCurveTo(-20, -20, 14, -22, 28, 3);
    g.stroke();
    if (girl) {
      g.lineWidth = 1.8;
      for (const [lx, ly] of [
        [-18, -10],
        [-4, -16],
        [10, -15],
        [20, -6],
      ] as const) {
        g.beginPath();
        g.moveTo(lx, ly);
        g.lineTo(lx, ly - 7);
        g.stroke();
      }
    }
    g.restore();
  };
  eye(94, 96, 1);
  eye(162, 96, -1);
  g.strokeStyle = "#2a1810";
  g.lineWidth = 3.4;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(72, 68);
  g.quadraticCurveTo(94, 56, 116, 70);
  g.stroke();
  g.beginPath();
  g.moveTo(140, 70);
  g.quadraticCurveTo(162, 56, 184, 68);
  g.stroke();
  const mouth = look.mouth ?? "cat";
  if (mouth !== "none") {
    g.strokeStyle = "#4a1816";
    g.lineWidth = 3.4;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    if (mouth === "frown") {
      g.moveTo(108, 196);
      g.quadraticCurveTo(128, 180, 148, 196);
    } else if (mouth === "bolt") {
      g.moveTo(104, 188);
      g.lineTo(122, 170);
      g.lineTo(134, 198);
      g.lineTo(156, 174);
    } else if (mouth === "cat") {
      g.moveTo(104, 184);
      g.quadraticCurveTo(114, 200, 122, 186);
      g.quadraticCurveTo(128, 176, 134, 186);
      g.quadraticCurveTo(142, 200, 152, 184);
    } else if (mouth === "o") {
      g.ellipse(128, 188, 8, 7, 0, 0, Math.PI * 2);
    } else if (mouth === "line") {
      g.moveTo(110, 186);
      g.lineTo(146, 186);
    } else if (mouth === "grin") {
      g.moveTo(100, 180);
      g.quadraticCurveTo(128, 208, 156, 180);
    } else {
      g.moveTo(106, 180);
      g.quadraticCurveTo(128, 200, 150, 180);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function StoryFace({
  look,
  girl,
  talking,
  scare,
  mad,
  wave,
  sit,
  moodId,
  seed,
}: {
  look: HairLook;
  girl?: boolean;
  y?: number;
  r?: number;
  z?: number;
  talking?: boolean;
  scare?: { current: boolean };
  mad?: { current: boolean };
  wave?: { current: boolean };
  sit?: { current: boolean };
  moodId?: string;
  seed?: number;
}) {
  const wide = look.eyeShape === "wide" ? 0.98 : look.eyeShape === "narrow" ? 0.82 : 0.9;
  const [mood, setMood] = useState(() =>
    pickFace({
      talking,
      scare: scare?.current,
      mad: mad?.current,
      wave: wave?.current,
      sit: sit?.current,
      id: moodId,
      seed,
      baseMouth: look.mouth,
      baseBrows: look.brows,
    }),
  );
  useFrame(() => {
    const next = pickFace({
      talking,
      scare: scare?.current,
      mad: mad?.current,
      wave: wave?.current,
      sit: sit?.current,
      id: moodId,
      seed,
      baseMouth: look.mouth,
      baseBrows: look.brows,
    });
    if (next.mouth !== mood.mouth || next.brows !== mood.brows) setMood(next);
  });
  const showLashes = look.lashes ? look.lashes !== "none" : Boolean(girl);
  return (
    <group>
      <Eye x={-0.11} color={look.eyes ?? "#4a2e18"} wide={wide} lashes={showLashes} z={-0.248} />
      <Eye x={0.11} color={look.eyes ?? "#4a2e18"} wide={wide} lashes={showLashes} z={-0.248} />
      {mood.brows !== "none" ? (
        <>
          <mesh position={[-0.11, 0.93, -0.268]} rotation={[0.22, 0.06, browTilt(mood.brows, girl, -1)]} castShadow>
            <boxGeometry args={[0.09, mood.brows === "mad" ? 0.016 : 0.01, 0.012]} />
            {lamb("#2a1c14")}
          </mesh>
          <mesh position={[0.11, 0.93, -0.268]} rotation={[0.22, -0.06, browTilt(mood.brows, girl, 1)]} castShadow>
            <boxGeometry args={[0.09, mood.brows === "mad" ? 0.016 : 0.01, 0.012]} />
            {lamb("#2a1c14")}
          </mesh>
        </>
      ) : null}
      <KawaiiMouth kind={mood.mouth} />
    </group>
  );
}

export function NpcHair({ look, seed = 0 }: { look: HairLook; seed?: number }) {
  const color = look.hair;
  const style = look.hairStyle || (look.longHair ? "long" : look.beard ? "beard" : look.cap ? "cap" : (seed + color.length) % 5);
  const hat = look.hat || (look.cap && look.cap !== "none" ? "cap" : undefined);
  const wizard = hat === "wizard";
  // Under a hat or kerchief only the side, nape and long locks are grown, so nothing pokes through the cloth.
  const brim = hat === "wide" || hat === "straw";
  const covered = Boolean(look.kerchief || wizard || hat === "hood" || (hat && !brim));
  const bunStyle = style === "bun" || style === "greybun";
  // A named style wins over the plain longHair flag (Lily's braid used to render as loose long hair).
  const hairStyle =
    bunStyle
      ? "wavy"
      : style === "long" || (look.longHair && !["braid", "pony", "ponytail"].includes(String(style)))
      ? "long"
      : style === "braid"
        ? "braid"
        : style === "ponytail" || style === "pony"
          ? "pony"
          : style === "curly" || style === "fluffy"
            ? "messy"
            : style === "spiky" || style === "short"
              ? "parted"
              : typeof style === "number"
                ? (["wavy", "messy", "parted", "wavy", "parted"] as const)[style % 5]!
                : style === "wavy" || style === "messy" || style === "parted"
                  ? style
                  : "wavy";
  const bun = style === "bun" || style === "greybun";
  const bowl = style === "short";
  const spikes = style === "spiky";
  const bunAt = useMemo(() => scalpAt(180, 58).toArray(), []);
  const capCol = look.kerchief ?? (hat?.startsWith("cap:") ? hat.slice(4) : hat === "helm" ? "#8a9098" : hat === "green" ? "#3a5a38" : hat === "beret" ? "#5a3a22" : look.cap && look.cap !== "none" ? look.cap : "#6a4a2c");
  const capKind = look.kerchief ? "kerchief" : hat === "helm" ? "helm" : hat === "beret" ? "beret" : wizard || hat === "hood" ? null : hat && hat !== "wide" && hat !== "hood" ? "cap" : null;
  const knotAt = useMemo(() => scalpAt(180, 4).toArray(), []);
  return (
    <group>
      {/* Run 292 PEOPLE_PASS2: sculpted hair volumes (smooth shell + curtain / pony / braid / bun) replace the
          faceted strand planks and the ball/cone extras. */}
      <SoftHair
        color={color}
        kind={bowl ? "short" : spikes ? "spiky" : style === "curly" || style === "fluffy" ? "curly" : hairStyle}
        under={covered || brim}
        bun={bun && !covered}
      />
      {look.beardLong ? (
        <group>
          {/* Fuller handlebar mustache: two soft halves meet under the nose and flow into the cheek beard. The mouth stays open. */}
          <HairStrand
            id="mustache-c"
            pts={[[0.00, 0.646, -0.268], [0.00, 0.638, -0.272], [0.00, 0.622, -0.260]]}
            r0={0.030}
            r1={0.022}
            flat={0.55}
            radial={12}
            color={BEARD_LIT}
          />
          <HairStrand
            id="mustache-l"
            pts={[[0.00, 0.642, -0.272], [-0.05, 0.640, -0.282], [-0.11, 0.622, -0.275], [-0.16, 0.585, -0.248], [-0.20, 0.538, -0.215]]}
            r0={0.036}
            r1={0.024}
            flat={0.58}
            radial={12}
            color={BEARD_LIT}
          />
          <HairStrand
            id="mustache-r"
            pts={[[0.00, 0.642, -0.272], [0.05, 0.640, -0.282], [0.11, 0.622, -0.275], [0.16, 0.585, -0.248], [0.20, 0.538, -0.215]]}
            r0={0.036}
            r1={0.024}
            flat={0.58}
            radial={12}
            color={BEARD_LIT}
          />
          <HairStrand
            id="mustache-lb"
            pts={[[-0.008, 0.628, -0.252], [-0.07, 0.618, -0.268], [-0.13, 0.585, -0.250], [-0.18, 0.545, -0.220]]}
            r0={0.034}
            r1={0.024}
            flat={0.62}
            radial={12}
            color={shade(BEARD_LIT, -0.04)}
          />
          <HairStrand
            id="mustache-rb"
            pts={[[0.008, 0.628, -0.252], [0.07, 0.618, -0.268], [0.13, 0.585, -0.250], [0.18, 0.545, -0.220]]}
            r0={0.034}
            r1={0.024}
            flat={0.62}
            radial={12}
            color={shade(BEARD_LIT, -0.04)}
          />
          {/* Sideburns stay on the sides of the face (near the ears), then cheek, jaw and under-chin locks fill the attach. */}
          {([
            { id: "burn-l", pts: [[-0.27, 0.94, -0.06], [-0.29, 0.86, 0.02], [-0.28, 0.76, 0.00], [-0.25, 0.66, -0.06], [-0.20, 0.56, -0.14]] as [number, number, number][], r0: 0.058, r1: 0.040, col: -0.04, flat: 0.88 },
            { id: "burn-r", pts: [[0.27, 0.94, -0.06], [0.29, 0.86, 0.02], [0.28, 0.76, 0.00], [0.25, 0.66, -0.06], [0.20, 0.56, -0.14]] as [number, number, number][], r0: 0.058, r1: 0.040, col: -0.04, flat: 0.88 },
            { id: "cheek-l", pts: [[-0.23, 0.80, -0.12], [-0.22, 0.70, -0.16], [-0.19, 0.60, -0.20], [-0.17, 0.44, -0.28], [-0.15, 0.24, -0.36], [-0.13, 0.08, -0.38]] as [number, number, number][], r0: 0.068, r1: 0.046, col: 0.02, flat: 0.88 },
            { id: "cheek-r", pts: [[0.23, 0.80, -0.12], [0.22, 0.70, -0.16], [0.19, 0.60, -0.20], [0.17, 0.44, -0.28], [0.15, 0.24, -0.36], [0.13, 0.08, -0.38]] as [number, number, number][], r0: 0.068, r1: 0.046, col: 0.02, flat: 0.88 },
            { id: "jaw-l", pts: [[-0.20, 0.62, -0.08], [-0.14, 0.55, -0.12], [-0.06, 0.51, -0.16], [0.00, 0.47, -0.22]] as [number, number, number][], r0: 0.068, r1: 0.050, col: -0.02, flat: 0.90 },
            { id: "jaw-r", pts: [[0.20, 0.62, -0.08], [0.14, 0.55, -0.12], [0.06, 0.51, -0.16], [0.00, 0.47, -0.22]] as [number, number, number][], r0: 0.068, r1: 0.050, col: -0.02, flat: 0.90 },
            { id: "chin-l", pts: [[-0.06, 0.595, -0.21], [-0.07, 0.50, -0.25], [-0.08, 0.34, -0.30], [-0.07, 0.16, -0.36], [-0.05, 0.00, -0.38]] as [number, number, number][], r0: 0.078, r1: 0.048, col: 0.04, flat: 0.90 },
            { id: "chin-r", pts: [[0.06, 0.595, -0.21], [0.07, 0.50, -0.25], [0.08, 0.34, -0.30], [0.07, 0.16, -0.36], [0.05, 0.00, -0.38]] as [number, number, number][], r0: 0.078, r1: 0.048, col: 0.04, flat: 0.90 },
            { id: "under-c", pts: [[0.00, 0.545, -0.12], [0.01, 0.46, -0.18], [0.02, 0.30, -0.26], [0.02, 0.12, -0.34], [0.03, -0.02, -0.36]] as [number, number, number][], r0: 0.074, r1: 0.048, col: -0.06, flat: 0.90 },
            { id: "under-l", pts: [[-0.09, 0.54, -0.10], [-0.10, 0.42, -0.18], [-0.10, 0.26, -0.28], [-0.08, 0.10, -0.35], [-0.06, -0.04, -0.36]] as [number, number, number][], r0: 0.068, r1: 0.046, col: -0.08, flat: 0.90 },
            { id: "under-r", pts: [[0.09, 0.54, -0.10], [0.10, 0.42, -0.18], [0.10, 0.26, -0.28], [0.08, 0.10, -0.35], [0.06, -0.04, -0.36]] as [number, number, number][], r0: 0.068, r1: 0.046, col: -0.08, flat: 0.90 },
          ]).map((L) => (
            <HairStrand key={L.id} id={L.id} pts={L.pts} r0={L.r0} r1={L.r1} flat={L.flat} radial={12} color={shade(BEARD_LIT, L.col)} />
          ))}
          {/* Ridged hugging under-fill behind the locks, so gaps are not see-through. Locks stay the visible hair. */}
          <mesh geometry={wizardBeardVolumeGeo()} castShadow>
            {lamb(shade(BEARD_LIT, -0.06), { kind: "hair", side: THREE.DoubleSide })}
          </mesh>
          {([
            { id: "lock-c", pts: [[0.00, 0.575, -0.23], [0.015, 0.44, -0.26], [0.02, 0.28, -0.31], [0.015, 0.12, -0.37], [0.02, -0.02, -0.40], [0.03, -0.14, -0.36], [0.04, -0.22, -0.30]] as [number, number, number][], r0: 0.104, r1: 0.058, col: 0.06 },
            { id: "lock-c2", pts: [[0.02, 0.568, -0.21], [0.03, 0.42, -0.25], [0.025, 0.26, -0.31], [0.03, 0.10, -0.37], [0.025, -0.04, -0.39], [0.02, -0.18, -0.33]] as [number, number, number][], r0: 0.092, r1: 0.054, col: -0.03 },
            { id: "lock-lc", pts: [[-0.065, 0.570, -0.22], [-0.07, 0.42, -0.26], [-0.068, 0.26, -0.31], [-0.07, 0.10, -0.37], [-0.06, -0.04, -0.39], [-0.055, -0.18, -0.33]] as [number, number, number][], r0: 0.104, r1: 0.058, col: -0.02 },
            { id: "lock-rc", pts: [[0.065, 0.570, -0.22], [0.07, 0.42, -0.26], [0.068, 0.26, -0.31], [0.07, 0.10, -0.37], [0.06, -0.04, -0.39], [0.055, -0.18, -0.33]] as [number, number, number][], r0: 0.104, r1: 0.058, col: 0.02 },
            { id: "lock-l", pts: [[-0.12, 0.565, -0.20], [-0.125, 0.42, -0.25], [-0.12, 0.26, -0.30], [-0.125, 0.10, -0.35], [-0.11, -0.04, -0.36], [-0.10, -0.16, -0.30]] as [number, number, number][], r0: 0.098, r1: 0.056, col: -0.06 },
            { id: "lock-r", pts: [[0.12, 0.565, -0.20], [0.125, 0.42, -0.25], [0.12, 0.26, -0.30], [0.125, 0.10, -0.35], [0.11, -0.04, -0.36], [0.10, -0.16, -0.30]] as [number, number, number][], r0: 0.098, r1: 0.056, col: -0.04 },
            { id: "lock-ol", pts: [[-0.04, 0.555, -0.24], [-0.045, 0.38, -0.28], [-0.04, 0.20, -0.34], [-0.035, 0.04, -0.40], [-0.03, -0.10, -0.38], [-0.02, -0.20, -0.32]] as [number, number, number][], r0: 0.090, r1: 0.056, col: 0.08 },
            { id: "lock-or", pts: [[0.04, 0.555, -0.24], [0.045, 0.38, -0.28], [0.04, 0.20, -0.34], [0.035, 0.04, -0.40], [0.03, -0.10, -0.38], [0.02, -0.20, -0.32]] as [number, number, number][], r0: 0.090, r1: 0.056, col: 0.07 },
            { id: "lock-cl", pts: [[-0.10, 0.585, -0.19], [-0.105, 0.44, -0.24], [-0.10, 0.28, -0.30], [-0.10, 0.12, -0.35], [-0.09, -0.02, -0.36], [-0.08, -0.14, -0.30]] as [number, number, number][], r0: 0.094, r1: 0.054, col: 0.0 },
            { id: "lock-cr", pts: [[0.10, 0.585, -0.19], [0.105, 0.44, -0.24], [0.10, 0.28, -0.30], [0.10, 0.12, -0.35], [0.09, -0.02, -0.36], [0.08, -0.14, -0.30]] as [number, number, number][], r0: 0.094, r1: 0.054, col: 0.0 },
            { id: "lock-w", pts: [[-0.02, 0.560, -0.22], [-0.015, 0.40, -0.27], [-0.02, 0.22, -0.33], [-0.01, 0.06, -0.39], [0.00, -0.08, -0.37], [0.01, -0.20, -0.31]] as [number, number, number][], r0: 0.088, r1: 0.054, col: 0.04 },
            { id: "lock-xl", pts: [[-0.16, 0.560, -0.18], [-0.17, 0.40, -0.24], [-0.165, 0.22, -0.30], [-0.15, 0.06, -0.34], [-0.14, -0.08, -0.34], [-0.12, -0.18, -0.28]] as [number, number, number][], r0: 0.096, r1: 0.056, col: -0.03 },
            { id: "lock-xr", pts: [[0.16, 0.560, -0.18], [0.17, 0.40, -0.24], [0.165, 0.22, -0.30], [0.15, 0.06, -0.34], [0.14, -0.08, -0.34], [0.12, -0.18, -0.28]] as [number, number, number][], r0: 0.096, r1: 0.056, col: -0.01 },
          ]).map((L) => (
            <HairStrand key={L.id} id={L.id} pts={L.pts} r0={L.r0} r1={L.r1} flat={0.88} radial={12} color={shade(BEARD_LIT, L.col)} />
          ))}

        </group>
            ) : style === "beard" || look.beard ? (
        <mesh position={[0, 0.57, -0.17]} scale={[1.05, 0.85, 0.6]} castShadow>
          <icosahedronGeometry args={[0.15, 0]} />
          {lamb(shade(color, -0.1), { kind: "hair", flat: true })}
        </mesh>
      ) : null}
      {capKind ? (
        <group>
          <mesh geometry={capGeo(capKind)} castShadow>
            {lamb(capCol, { kind: capKind === "helm" ? "metal" : "cloth", flat: true })}
          </mesh>
          {capKind === "kerchief" ? (
            <group position={[knotAt[0], knotAt[1] - 0.04, knotAt[2] + 0.06]}>
              <mesh castShadow>
                <icosahedronGeometry args={[0.045, 0]} />
                {lamb(capCol, { kind: "cloth", flat: true })}
              </mesh>
              {[-1, 1].map((sd) => (
                <mesh key={sd} position={[sd * 0.04, -0.07, 0.01]} rotation={[0.25, 0, sd * 0.35]} castShadow>
                  <boxGeometry args={[0.06, 0.12, 0.02]} />
                  {lamb(capCol, { kind: "cloth", flat: true })}
                </mesh>
              ))}
            </group>
          ) : null}
          {capKind === "cap" ? (
            // Brim hangs off the cap's front hem (scalp elevation ~50°), above the brows — it used to float at
            // brow height and read as a slab monobrow.
            <mesh position={[0, 1.055, -0.245]} rotation={[-0.12, 0, 0]} castShadow>
              <boxGeometry args={[0.3, 0.026, 0.14]} />
              {lamb(shade(capCol, -0.15), { kind: "cloth", flat: true })}
            </mesh>
          ) : null}
          {capKind === "helm" ? (
            <mesh position={[0, 1.2, 0.02]} castShadow>
              <coneGeometry args={[0.05, 0.1, 4]} />
              {lamb("#8a9098", { kind: "metal", flat: true })}
            </mesh>
          ) : null}
        </group>
      ) : null}
      {!look.kerchief && brim ? (
        <group>
          {/* Farmers (Brief 7 roles) wear a straw sun hat; others the brown leather wide-brim. */}
          <mesh position={[0, 1.1, 0.02]} castShadow>
            <cylinderGeometry args={[hat === "straw" ? 0.44 : 0.4, hat === "straw" ? 0.46 : 0.42, 0.035, 12]} />
            {lamb(hat === "straw" ? "#e0c070" : "#3a2a18", { kind: hat === "straw" ? "cloth" : "leather", flat: true })}
          </mesh>
          <mesh position={[0, 1.2, 0.02]} castShadow>
            <cylinderGeometry args={[hat === "straw" ? 0.19 : 0.2, 0.24, hat === "straw" ? 0.16 : 0.2, 10]} />
            {lamb(hat === "straw" ? "#d4b060" : "#3a2a18", { kind: hat === "straw" ? "cloth" : "leather", flat: true })}
          </mesh>
          <mesh position={[0, 1.13, 0.02]}>
            <cylinderGeometry args={[0.245, 0.245, 0.04, 10]} />
            {lamb(hat === "straw" ? "#3d7a48" : "#8a3a28", { kind: "cloth", flat: true })}
          </mesh>
          <mesh position={[-0.14, 1.26, 0.14]} rotation={[0.4, 0, -0.4]} castShadow>
            <boxGeometry args={[0.04, 0.12, 0.02]} />
            {lamb("#efe6d4")}
          </mesh>
        </group>
      ) : null}
      {wizard ? (
        <>
          {/* Short tapered locks peek out from under the brim at the temples and nape. */}
          {([
            { id: "tuft-lt", pts: [[-0.24, 0.99, -0.12], [-0.28, 0.94, -0.14], [-0.31, 0.88, -0.11]] as [number, number, number][], col: 0.04 },
            { id: "tuft-rt", pts: [[0.24, 0.99, -0.12], [0.28, 0.94, -0.14], [0.31, 0.88, -0.11]] as [number, number, number][], col: 0.04 },
            { id: "tuft-ls", pts: [[-0.29, 0.97, 0.00], [-0.33, 0.91, 0.02], [-0.34, 0.85, 0.05]] as [number, number, number][], col: -0.04 },
            { id: "tuft-rs", pts: [[0.29, 0.97, 0.00], [0.33, 0.91, 0.02], [0.34, 0.85, 0.05]] as [number, number, number][], col: -0.04 },
            { id: "tuft-lb", pts: [[-0.20, 0.96, 0.16], [-0.22, 0.90, 0.20], [-0.20, 0.84, 0.22]] as [number, number, number][], col: 0.02 },
            { id: "tuft-rb", pts: [[0.20, 0.96, 0.16], [0.22, 0.90, 0.20], [0.20, 0.84, 0.22]] as [number, number, number][], col: 0.02 },
            { id: "tuft-n", pts: [[0.00, 0.96, 0.24], [0.02, 0.90, 0.28], [0.00, 0.84, 0.30]] as [number, number, number][], col: -0.06 },
            { id: "tuft-nl", pts: [[-0.10, 0.95, 0.22], [-0.12, 0.89, 0.26], [-0.10, 0.83, 0.27]] as [number, number, number][], col: 0.0 },
            { id: "tuft-nr", pts: [[0.10, 0.95, 0.22], [0.12, 0.89, 0.26], [0.10, 0.83, 0.27]] as [number, number, number][], col: 0.0 },
          ]).map((T) => (
            <HairStrand key={T.id} id={T.id} pts={T.pts} r0={0.038} r1={0.012} flat={0.6} color={shade(color, T.col)} />
          ))}
          {/* Brim rests on the skull just above the brows. A thin dark-plum band hugs the cone, not a floating ring. */}
          <group position={[0, 0.97, 0.02]} rotation={[0.04, 0.04, 0]} userData={{ noCamHit: true, noCamFade: true }}>
            <mesh geometry={wizardHatGeo()} castShadow>
              {lamb("#ffffff", { kind: "cloth", flat: true, map: starClothMap(look.tunic ?? "#5b2d8c") })}
            </mesh>
            <mesh position={[0, 0.058, 0]} castShadow>
              <cylinderGeometry args={[0.224, 0.230, 0.036, 20]} />
              {lamb("#3a1848", { kind: "cloth", flat: true })}
            </mesh>
            {[[0.08, 0.28, 0.1], [-0.09, 0.48, 0.05], [0.05, 0.68, -0.06], [-0.04, 0.86, 0.03], [0.03, 1.00, 0.02]].map((p, i) => (
              <mesh key={`hs${i}`} position={p as [number, number, number]}>
                <icosahedronGeometry args={[0.016 + (i % 3) * 0.003, 1]} />
                <meshBasicMaterial color="#f3e6a8" toneMapped={false} />
              </mesh>
            ))}
          </group>
        </>
      ) : null}
      {hat === "hood" ? (
        // Soft cowl: an open cylinder around the head and a short back drape. Not a ball lump.
        <group>
          <mesh position={[0, 1.04, 0.03]} rotation={[0.18, 0, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.25, 0.3, 12, 1, true, 0.35, Math.PI * 1.75]} />
            {lamb(look.tunic ?? capCol, { kind: "cloth", side: THREE.DoubleSide, flat: true })}
          </mesh>
          <mesh position={[0, 0.86, 0.12]} rotation={[0.75, 0, 0]} scale={[1.05, 0.65, 1]} castShadow>
            <cylinderGeometry args={[0.18, 0.22, 0.18, 12, 1, true]} />
            {lamb(look.tunic ?? capCol, { kind: "cloth", side: THREE.DoubleSide, flat: true })}
          </mesh>
        </group>
      ) : null}
      {look.glasses ? (
        <group position={[0, 0.82, -0.28]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.1, 0, 0]}>
              <torusGeometry args={[0.055, 0.01, 6, 10]} />
              {lamb("#2a2418", { kind: "metal" })}
            </mesh>
          ))}
          <mesh>
            <boxGeometry args={[0.08, 0.012, 0.012]} />
            {lamb("#2a2418")}
          </mesh>
        </group>
      ) : null}
      {look.mustache ? (
        // Run 324: a flat grey sphere sat on the lips (y 0.64 = MOUTH_Y) and read as a grey mouth (Tuck).
        // Two soft lobes under the nose, a clear gap at the philtrum, so the real lips stay visible.
        <group position={[0, 0.695, -0.285]}>
          <mesh position={[-0.028, 0, 0]} scale={[1.05, 0.42, 0.62]} castShadow>
            <sphereGeometry args={[0.032, 14, 10]} />
            {lamb(shade(color, -0.12), { kind: "hair" })}
          </mesh>
          <mesh position={[0.028, 0, 0]} scale={[1.05, 0.42, 0.62]} castShadow>
            <sphereGeometry args={[0.032, 14, 10]} />
            {lamb(shade(color, -0.12), { kind: "hair" })}
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

/** Run 159 NPC_CLOTH: the dress kit's full skirt, round and pleated (was a 12-sided open can). */
// An A-line from the waist (the old can was widest at the top, so the skirt sat on the hips like a lampshade).
const DRESS_FLARE = drapeGeo(pleat(new THREE.CylinderGeometry(0.2, 0.34, 0.55, 40, 8, true), 0.2, -0.275, 13, 0.07), 0.1, -0.275, 0.014, 5, 2.4); // Run 292: soft drape
export function NpcOutfit({
  look,
}: {
  look: {
    tunic: string;
    sash: string;
    kit?: string;
    apron?: string;
    shirt?: string;
    scarf?: string;
    pants?: string;
    hat?: string;
    stars?: boolean;
    wide?: number;
    shawl?: string;
  };
}) {
  const kit = look.kit;
  const starMap = look.stars ? starClothMap(look.tunic) : null;
  const cloth = (color: string) => lamb(starMap ? "#ffffff" : color, { kind: "cloth", side: THREE.DoubleSide, map: starMap });
  // Everything here is cut to the torso's oval section (x 0.96, z 0.74) so clothes sit on the body.
  const panel = (key: string, color: string, centre: number, arc: number, top: number, bottom: number, rTop: number, rBottom: number, kind: "cloth" | "leather" = "cloth") => (
    // Run 292 PEOPLE_PASS2: panels have real thickness, rolled edges and soft folds (was a zero-thickness can slice).
    <mesh key={key} geometry={thickPanelGeo(rTop + 0.006, rBottom + 0.012, top - bottom, centre - arc / 2, arc, kind === "leather" ? 0.016 : 0.012, kind === "leather" ? 0.004 : 0.006)} position={[0, (top + bottom) / 2, 0.02]} scale={[0.96, 1, 0.74]} castShadow>
      {kind === "cloth" && starMap ? cloth(color) : lamb(color, { kind })}
    </mesh>
  );
  const FRONT = Math.PI;
  const BACK = 0;
  return (
    <group>
      {look.shirt ? (
        <mesh position={[0, 0.548, 0]} rotation={[Math.PI / 2 + 0.1, 0, 0]} scale={[1, 0.82, 0.5]}>
          <torusGeometry args={[0.098, 0.03, 8, 20]} />
          {lamb(look.shirt, { kind: "cloth" })}
        </mesh>
      ) : null}
      {kit === "vest" ? (
        <>
          {panel("vl", look.tunic, FRONT + 1.2, 1.7, 0.5, -0.02, 0.232, 0.262)}
          {panel("vr", look.tunic, FRONT - 1.2, 1.7, 0.5, -0.02, 0.232, 0.262)}
          {panel("vb", look.tunic, BACK, 1.5, 0.5, -0.02, 0.232, 0.262)}
          {[0.3, 0.18].map((y) => (
            <mesh key={y} geometry={buttonGeo()} position={[0.07, y, -0.176]}>
              {lamb("#c9a227", { kind: "metal" })}
            </mesh>
          ))}
        </>
      ) : null}
      {kit === "overalls" ? (
        <>
          {/* Bib front, side panels and straps — denim, so overalls read as overalls, not a jumper. */}
          {panel("ob", look.pants ?? look.tunic, FRONT, 1.35, 0.48, 0.12, 0.24, 0.255)}
          {panel("ol", look.pants ?? look.tunic, FRONT + 1.35, 1.2, 0.2, -0.28, 0.24, 0.28)}
          {panel("or", look.pants ?? look.tunic, FRONT - 1.35, 1.2, 0.2, -0.28, 0.24, 0.28)}
          {panel("obb", look.pants ?? look.tunic, BACK, 1.6, 0.22, 0.02, 0.24, 0.26)}
          {[-1, 1].map((sd) => (
            <mesh key={sd} geometry={strapGeo()} position={[sd * 0.1, 0.42, -0.14]} rotation={[0.55, 0, sd * 0.08]} scale={[0.05, 0.28, 0.02]} castShadow>
              {lamb(look.pants ?? look.tunic, { kind: "cloth" })}
            </mesh>
          ))}
          <mesh geometry={buttonGeo()} position={[0, 0.14, -0.178]} scale={1.2}>
            {lamb("#c9a227", { kind: "metal" })}
          </mesh>
        </>
      ) : null}
      {kit === "apron" || look.apron ? (
        <>
          {panel("ap", look.apron ?? "#efe6d4", FRONT, 1.55, 0.38, -0.32, 0.255, 0.32)}
          {panel("apb", look.apron ?? "#efe6d4", FRONT, 6.2, 0.12, 0.06, 0.256, 0.258)}
          {/* Pocket square — baker/cook cue. */}
          <mesh geometry={strapGeo()} position={[0.08, 0.02, -0.2]} scale={[0.1, 0.08, 0.016]} castShadow>
            {lamb(shade(look.apron ?? "#efe6d4", -0.12), { kind: "cloth" })}
          </mesh>
          {[-1, 1].map((sd) => (
            <mesh key={sd} geometry={strapGeo()} position={[sd * 0.12, 0.44, -0.12]} rotation={[0.5, 0, sd * 0.15]} scale={[0.035, 0.22, 0.012]} castShadow>
              {lamb(look.apron ?? "#efe6d4", { kind: "cloth" })}
            </mesh>
          ))}
        </>
      ) : null}
      {kit === "pinafore" ? (
        <>
          {panel("pf", look.tunic, FRONT, 1.7, 0.4, -0.28, 0.25, 0.32)}
          {panel("pb", look.tunic, BACK, 1.4, 0.35, -0.2, 0.24, 0.3)}
          {[-1, 1].map((sd) => (
            <mesh key={sd} geometry={strapGeo()} position={[sd * 0.1, 0.46, -0.13]} rotation={[0.5, 0, sd * 0.12]} scale={[0.04, 0.2, 0.012]}>
              {lamb(look.tunic, { kind: "cloth" })}
            </mesh>
          ))}
        </>
      ) : null}
      {kit === "dress" ? (
        <>
          {/* Full skirt flare — distinct from tunic villagers. */}
          <mesh geometry={DRESS_FLARE} position={[0, -0.18, 0.02]} scale={[1.15, 1, 1.05]} castShadow>
            {lamb(look.tunic, { kind: "cloth", side: THREE.DoubleSide })}
          </mesh>
          <mesh geometry={thickPanelGeo(0.22, 0.24, 0.28, 0, Math.PI * 2, 0.01, 0)} position={[0, 0.12, 0.02]} scale={[0.98, 1, 0.76]} castShadow>
            {lamb(look.shirt ?? shade(look.tunic, 0.15), { kind: "cloth" })}
          </mesh>
        </>
      ) : null}
      {kit === "cloak" || kit === "robe" || kit === "scholar" ? (
        <>
          {panel("ck", look.tunic, BACK, 3.8, 0.55, look.stars ? -0.58 : -0.42, 0.2, look.stars ? 0.56 : 0.42)}
          {panel("cf", shade(look.tunic, 0.08), FRONT, 2.85, 0.35, look.stars ? -0.58 : -0.38, look.stars ? 0.30 : 0.22, look.stars ? 0.58 : 0.38)}
          {look.stars ? (
            <>
              {/* Wide, round midsection so he still reads chubby, but less forward poke so the beard can hug the robe. */}
              <mesh position={[0, -0.02, -0.14]} scale={[1.62, 1.38, 1.05]} castShadow>
                <icosahedronGeometry args={[0.22, 1]} />
                {lamb("#ffffff", { kind: "cloth", map: starMap })}
              </mesh>
              <mesh position={[0, 0.18, -0.12]} scale={[1.28, 0.95, 0.95]} castShadow>
                <icosahedronGeometry args={[0.15, 1]} />
                {lamb("#ffffff", { kind: "cloth", map: starMap })}
              </mesh>
            </>
          ) : null}
          <mesh position={[0, 0.5, -0.13]}>
            <sphereGeometry args={[0.024, 8, 6]} />
            {lamb("#c9a227", { kind: "metal" })}
          </mesh>
          {look.stars
            ? [[-0.12, 0.22, -0.30], [0.14, 0.02, -0.34], [0.0, -0.22, -0.36], [-0.16, -0.08, -0.28], [0.18, 0.28, -0.26]].map((p, i) => (
                <mesh key={`rs${i}`} position={p as [number, number, number]}>
                  <icosahedronGeometry args={[0.016 + (i % 3) * 0.003, 1]} />
                  <meshBasicMaterial color="#f3e6a8" toneMapped={false} />
                </mesh>
              ))
            : null}
          {/* Hood lump for elders / scholars. A tall wizard hat takes its place. */}
          {kit !== "scholar" && look.hat !== "wizard" && !look.hat ? (
            <mesh position={[0, 0.62, 0.12]} scale={[1.15, 0.7, 1]} castShadow>
              <sphereGeometry args={[0.14, 8, 6]} />
              {lamb(look.tunic, { kind: "cloth" })}
            </mesh>
          ) : (
            // Run 125: the gold collar band sat at y 0.58, in front of the chin, and read as a gold bar over the mouth
            // (Cobb, Fern). Now a slim band at the neck base, under the chin.
            <mesh position={[0, 0.5, -0.13]} rotation={[0.2, 0, 0]} castShadow>
              <boxGeometry args={[0.22, 0.035, 0.06]} />
              {lamb("#c9a227", { kind: "cloth" })}
            </mesh>
          )}
        </>
      ) : null}
      {kit === "guard" ? (
        <>
          {panel("gf", "#3a5a88", FRONT, 1.5, 0.5, -0.22, 0.24, 0.29)}
          {panel("gb", "#3a5a88", BACK, 1.5, 0.5, -0.22, 0.24, 0.29)}
          {panel("gt", "#c9a227", FRONT, 1.5, -0.17, -0.22, 0.288, 0.292)}
          <mesh position={[0, 0.3, -0.19]} scale={[1, 1.2, 0.3]}>
            <octahedronGeometry args={[0.05, 0]} />
            {lamb("#c9a227", { kind: "metal" })}
          </mesh>
          {/* Shoulder plates. */}
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[sd * 0.26, 0.48, 0]} rotation={[0.1, 0, sd * 0.35]} castShadow>
              <boxGeometry args={[0.14, 0.08, 0.16]} />
              {lamb("#8a9098", { kind: "metal" })}
            </mesh>
          ))}
        </>
      ) : null}
      {kit === "tunic" ? (
        <>
          {panel("tf", look.tunic, FRONT, 3.3, 0.5, -0.22, 0.24, 0.29)}
          {panel("tb", look.tunic, BACK, 3.3, 0.5, -0.22, 0.24, 0.29)}
        </>
      ) : null}
      {kit === "coat" ? (
        <>
          {panel("cl", look.tunic, FRONT + 1.15, 1.85, 0.52, -0.5, 0.24, 0.33)}
          {panel("cr", look.tunic, FRONT - 1.15, 1.85, 0.52, -0.5, 0.24, 0.33)}
          {panel("cb", look.tunic, BACK, 2.4, 0.52, -0.54, 0.24, 0.35)}
          <mesh position={[0, 0.54, -0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.75, 0.45]} castShadow>
            <torusGeometry args={[0.12, 0.032, 6, 14, Math.PI]} />
            {lamb(shade(look.tunic, -0.1), { kind: "cloth" })}
          </mesh>
        </>
      ) : null}
      {kit === "smock" ? (
        <>
          {panel("sf", look.tunic, FRONT, 3.2, 0.5, -0.42, 0.26, 0.37)}
          {panel("sb", look.tunic, BACK, 3.2, 0.5, -0.42, 0.26, 0.37)}
          {panel("sy", shade(look.tunic, -0.1), FRONT, 3.0, 0.5, 0.28, 0.255, 0.26)}
        </>
      ) : null}
      {kit === "sweater" ? (
        <>
          {panel("swf", look.tunic, FRONT, 3.4, 0.5, -0.1, 0.25, 0.275)}
          {panel("swb", look.tunic, BACK, 3.4, 0.5, -0.1, 0.25, 0.275)}
          <mesh position={[0, 0.52, -0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.8, 0.5]} castShadow>
            <torusGeometry args={[0.11, 0.03, 8, 16]} />
            {lamb(shade(look.tunic, 0.08), { kind: "cloth" })}
          </mesh>
        </>
      ) : null}
      {kit === "cape" ? (
        <>
          {panel("cp", look.tunic, BACK, 4.2, 0.56, -0.48, 0.2, 0.46)}
          {panel("cpl", look.tunic, FRONT + 1.55, 1.35, 0.52, -0.22, 0.205, 0.3)}
          {panel("cpr", look.tunic, FRONT - 1.55, 1.35, 0.52, -0.22, 0.205, 0.3)}
          <mesh position={[0, 0.5, -0.16]} castShadow>
            <icosahedronGeometry args={[0.03, 1]} />
            {lamb("#c9a227", { kind: "metal" })}
          </mesh>
        </>
      ) : null}
      {kit === "suspenders" ? (
        <>
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[sd * 0.1, 0.28, -0.15]} rotation={[0.55, 0, sd * 0.1]} castShadow>
              <cylinderGeometry args={[0.016, 0.016, 0.42, 8]} />
              {lamb(look.sash, { kind: "leather" })}
            </mesh>
          ))}
        </>
      ) : null}
      {look.shawl ? (
        <group>
          <mesh position={[0, 0.48, 0.02]} rotation={[0.35, 0, 0]} scale={[1.15, 0.7, 0.85]} castShadow>
            <torusGeometry args={[0.16, 0.055, 6, 16]} />
            {lamb(look.shawl ?? look.tunic, { kind: "cloth" })}
          </mesh>
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[sd * 0.1, 0.2, -0.17]} rotation={[0.28, 0, sd * 0.15]} castShadow>
              <cylinderGeometry args={[0.04, 0.05, 0.38, 8]} />
              {lamb(look.shawl ?? look.tunic, { kind: "cloth" })}
            </mesh>
          ))}
        </group>
      ) : null}
      {look.scarf ? (
        <group>
          <mesh position={[0, 0.5, -0.02]} rotation={[Math.PI / 2, 0.2, 0]} scale={[1, 0.85, 0.55]} castShadow>
            <torusGeometry args={[0.14, 0.04, 6, 14]} />
            {lamb(look.scarf, { kind: "cloth" })}
          </mesh>
          <mesh position={[0.12, 0.32, -0.16]} rotation={[0.3, 0.2, 0.4]} castShadow>
            <boxGeometry args={[0.1, 0.28, 0.04]} />
            {lamb(look.scarf, { kind: "cloth" })}
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

export function NpcProp({ kind }: { kind?: string }) {
  if (!kind) return null;
  if (kind === "lamb") {
    return (
      <group position={[0.02, -0.18, 0.12]} scale={0.55}>
        <mesh castShadow>
          <icosahedronGeometry args={[0.16, 0]} />
          {lamb("#f2eee6", { kind: "wool" })}
        </mesh>
        <mesh position={[0, 0.08, -0.14]} castShadow>
          <sphereGeometry args={[0.08, 6, 5]} />
          {lamb("#2a2418")}
        </mesh>
      </group>
    );
  }
  if (kind === "flowers" || kind === "veggies" || kind === "herbs") {
    const col = kind === "veggies" ? "#e07030" : kind === "herbs" ? "#3d8a42" : "#efe6d4";
    return (
      <group position={[0.02, -0.2, 0.08]}>
        <mesh rotation={[0.4, 0, 0.2]} castShadow>
          <cylinderGeometry args={[0.1, 0.08, 0.12, 8]} />
          {lamb("#8a5a28", { kind: "wood" })}
        </mesh>
        <mesh position={[0, 0.08, 0]} castShadow>
          <sphereGeometry args={[0.07, 6, 5]} />
          {lamb(col)}
        </mesh>
      </group>
    );
  }
  if (kind === "pitchfork") {
    return (
      <group position={[0.04, -0.35, 0]} rotation={[0.2, 0, 0.15]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.02, 0.025, 0.9, 5]} />
          {lamb("#6a4a28", { kind: "wood" })}
        </mesh>
        {[-0.06, 0, 0.06].map((x) => (
          <mesh key={x} position={[x, -0.48, 0]} castShadow>
            <boxGeometry args={[0.02, 0.16, 0.02]} />
            {lamb("#c8c6c0", { kind: "metal" })}
          </mesh>
        ))}
      </group>
    );
  }
  if (kind === "flute") {
    return (
      <group position={[0.02, -0.12, 0.04]} rotation={[0.2, 0, 1.2]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.018, 0.016, 0.42, 8]} />
          {lamb("#c4a06a", { kind: "wood" })}
        </mesh>
      </group>
    );
  }
  if (kind === "bread") {
    return (
      <group position={[0.02, -0.16, 0.08]}>
        <mesh rotation={[0.3, 0.2, 0.1]} castShadow>
          <capsuleGeometry args={[0.08, 0.16, 4, 8]} />
          {lamb("#c48a48", { kind: "cloth" })}
        </mesh>
      </group>
    );
  }
  if (kind === "net") {
    return (
      <group position={[0.04, -0.3, 0]} rotation={[0.15, 0, 0.1]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.02, 0.025, 0.85, 5]} />
          {lamb("#6a4a28", { kind: "wood" })}
        </mesh>
        <mesh position={[0.08, -0.4, 0]} rotation={[0, 0, 0.4]}>
          <torusGeometry args={[0.1, 0.012, 5, 8]} />
          {lamb("#d8c48a")}
        </mesh>
      </group>
    );
  }
  if (kind === "scroll") {
    return (
      <group position={[0.02, -0.14, 0.06]} rotation={[0.4, 0.2, 0.3]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.22, 8]} />
          {lamb("#efe6d4", { kind: "cloth" })}
        </mesh>
      </group>
    );
  }
  if (kind === "spear") {
    return (
      <group position={[0.05, -0.38, 0]} rotation={[0.15, 0, 0.12]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.02, 0.025, 1.05, 5]} />
          {lamb("#6a4a28", { kind: "wood" })}
        </mesh>
        <mesh position={[0, -0.58, 0]} castShadow>
          <coneGeometry args={[0.05, 0.16, 5]} />
          {lamb("#c8c6c0", { kind: "metal" })}
        </mesh>
      </group>
    );
  }
  if (kind === "book") {
    return (
      <group position={[0.02, -0.14, 0.08]} rotation={[0.4, 0.3, 0.1]}>
        <mesh castShadow>
          <boxGeometry args={[0.16, 0.04, 0.22]} />
          {lamb("#5a3a22", { kind: "leather" })}
        </mesh>
      </group>
    );
  }
  if (kind === "can") {
    return (
      <group position={[0.04, -0.18, 0.06]} rotation={[0.2, 0, 0.4]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.06, 0.05, 0.12, 6]} />
          {lamb("#6a7a78", { kind: "metal" })}
        </mesh>
        <mesh position={[0.1, 0.04, 0]} rotation={[0, 0, 1.2]}>
          <torusGeometry args={[0.05, 0.012, 5, 8, Math.PI]} />
          {lamb("#6a7a78", { kind: "metal" })}
        </mesh>
      </group>
    );
  }
  if (kind === "cloth") {
    return (
      <group position={[0.02, -0.16, 0.08]}>
        <mesh rotation={[0.5, 0.2, 0.3]} castShadow>
          <boxGeometry args={[0.16, 0.04, 0.22]} />
          {lamb("#8a3a38", { kind: "cloth" })}
        </mesh>
      </group>
    );
  }
  if (kind === "hammer") {
    return (
      <group position={[0.05, -0.22, 0]} rotation={[0.25, 0, 0.2]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.02, 0.025, 0.55, 5]} />
          {lamb("#6a4a28", { kind: "wood" })}
        </mesh>
        <mesh position={[0, -0.28, 0]} castShadow>
          <boxGeometry args={[0.18, 0.1, 0.08]} />
          {lamb("#8a8a88", { kind: "metal" })}
        </mesh>
      </group>
    );
  }
  if (kind === "basket") {
    return (
      <group position={[0.06, -0.22, 0.06]} rotation={[0.15, 0.2, 0.1]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.12, 0.09, 0.14, 8]} />
          {lamb("#8a5a28", { kind: "wood" })}
        </mesh>
        <mesh position={[0, 0.08, 0]} castShadow>
          <torusGeometry args={[0.1, 0.018, 5, 10, Math.PI]} />
          {lamb("#6a4220", { kind: "wood" })}
        </mesh>
        <mesh position={[0.02, 0.04, 0]} castShadow>
          <sphereGeometry args={[0.05, 5, 4]} />
          {lamb("#3d8a42")}
        </mesh>
        <mesh position={[-0.03, 0.05, 0.02]} castShadow>
          <sphereGeometry args={[0.04, 5, 4]} />
          {lamb("#c45c38")}
        </mesh>
      </group>
    );
  }
  if (kind === "stick") {
    return (
      <group position={[0.04, -0.28, 0]} rotation={[0.2, 0, 0.12]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.018, 0.028, 0.85, 5]} />
          {lamb("#6a4a28", { kind: "wood" })}
        </mesh>
        <mesh position={[0, 0.4, 0]} castShadow>
          <sphereGeometry args={[0.04, 5, 4]} />
          {lamb("#5a3a22", { kind: "wood" })}
        </mesh>
      </group>
    );
  }
  return null;
}

export function GoldTrim() {
  return (
    <group>
      <mesh position={[0, -0.22, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.38, 0.018, 5, 14]} />
        {lamb(GOLD, { kind: "metal" })}
      </mesh>
      <mesh position={[0, 0.48, -0.02]} rotation={[0.4, 0, 0]}>
        <torusGeometry args={[0.16, 0.016, 5, 12]} />
        {lamb(GOLD, { kind: "metal" })}
      </mesh>
      {[-0.22, 0, 0.22].map((x) => (
        <mesh key={x} position={[x, -0.08, -0.32]}>
          <boxGeometry args={[0.08, 0.012, 0.012]} />
          {lamb(GOLD, { kind: "metal" })}
        </mesh>
      ))}
    </group>
  );
}

/**
 * A closed low-poly fist that hangs off the wrist (local origin) and wraps whatever is put through its centre,
 * FIST_CENTER. All skin: back of hand, a curled finger roll with knuckle steps, and a thumb laid over the top.
 */
type V3 = [number, number, number];
const _segA = new THREE.Vector3();
const _segB = new THREE.Vector3();
const _segUp = new THREE.Vector3(0, 1, 0);
/** A capsule from a to b (a finger joint). */
function Seg({ a, b, r, color, kind }: { a: V3; b: V3; r: number; color: string; kind: "skin" | "leather" }) {
  _segA.set(...a);
  _segB.set(...b);
  const len = _segA.distanceTo(_segB);
  const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const q = new THREE.Quaternion().setFromUnitVectors(_segUp, _segB.sub(_segA).normalize());
  return (
    <mesh position={mid} quaternion={q} castShadow>
      <capsuleGeometry args={[r, Math.max(0.001, len), 4, 8]} />
      {lamb(color, { kind })}
    </mesh>
  );
}
export const FIST_CENTER: [number, number, number] = [0, -0.042, 0.004];
export function HandFingers({ skin, glove = false, round = false }: { skin: string; glove?: boolean; round?: boolean }) {
  const knuckle = shade(skin, glove ? -0.12 : -0.06);
  const crease = shade(skin, glove ? -0.3 : -0.16);
  const kind = glove ? "leather" : "skin";
  if (round) {
    // Run 158 b30 REAL_HANDS (Payton: the fists "look like lumpy feet" with toe-like nubs): a real closed hand. A flat
    // back of the hand, four separate fingers that each run forward from the knuckle and curl down and back round the
    // grip (FIST_CENTER) in two joints, and a thumb laid across the top of the curled fingers. Same grip centre and
    // footprint as before, so every hold (reins, sword, flute, props) still lines up. One merged draw.
    const fingers = [
      { x: 0.029, l: 1.0 },
      { x: 0.0098, l: 1.06 },
      { x: -0.0098, l: 1.02 },
      { x: -0.028, l: 0.88 },
    ];
    return (
      <StaticMerge>
        <mesh position={[0, -0.008, 0.002]} castShadow>
          <cylinderGeometry args={[0.027, 0.031, 0.03, 12]} />
          {lamb(skin, { kind })}
        </mesh>
        {/* Back of the hand and palm: wide and flat, not a ball. */}
        <mesh position={[0, -0.038, 0.01]} scale={[0.047, 0.036, 0.026]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          {lamb(skin, { kind })}
        </mesh>
        {fingers.map((f) => {
          const k = f.l;
          const a: V3 = [f.x, -0.062, 0.004];
          const b: V3 = [f.x, -0.072 - 0.004 * k, -0.026 * k];
          const c: V3 = [f.x * 0.96, -0.05, -0.038 * k];
          const d: V3 = [f.x * 0.92, -0.033, -0.026 * k];
          return (
            <group key={f.x}>
              <Seg a={a} b={b} r={0.0102} color={skin} kind={kind} />
              <Seg a={b} b={c} r={0.0097} color={skin} kind={kind} />
              <Seg a={c} b={d} r={0.0088} color={knuckle} kind={kind} />
            </group>
          );
        })}
        {/* Thumb: from the heel of the hand across the top of the curled fingers. */}
        <Seg a={[0.036, -0.022, 0.008]} b={[0.03, -0.03, -0.024]} r={0.0122} color={skin} kind={kind} />
        <Seg a={[0.03, -0.03, -0.024]} b={[0.008, -0.034, -0.044]} r={0.0108} color={skin} kind={kind} />
      </StaticMerge>
    );
  }
  // Run 66: the hand is static, so it bakes into one draw (vertex colours) instead of eight.
  return (
    <StaticMerge>
      {/* wrist stub so the hand grows out of the cuff */}
      <mesh position={[0, -0.006, 0]} castShadow>
        <boxGeometry args={[0.07, 0.03, 0.064]} />
        {lamb(skin, { kind, flat: true })}
      </mesh>
      {/* back of the hand / palm block */}
      <mesh position={[0, -0.04, 0.012]} castShadow>
        <boxGeometry args={[0.094, 0.07, 0.07]} />
        {lamb(skin, { kind, flat: true })}
      </mesh>
      {/* curled finger roll in front of the grip */}
      <mesh position={[0, -0.05, -0.03]} rotation={[0.35, 0, 0]} castShadow>
        <boxGeometry args={[0.096, 0.056, 0.046]} />
        {lamb(knuckle, { kind, flat: true })}
      </mesh>
      {[-0.034, -0.011, 0.012, 0.034].map((x, i) => (
        <mesh key={x} position={[x, -0.073 + (i % 2) * 0.003, -0.044]} rotation={[0.5, 0, 0]}>
          <boxGeometry args={[0.02, 0.016, 0.03]} />
          {lamb(crease, { kind, flat: true })}
        </mesh>
      ))}
      {/* thumb across the top of the grip */}
      <mesh position={[0.026, -0.018, -0.03]} rotation={[0.2, 0.5, 0.35]} castShadow>
        <boxGeometry args={[0.03, 0.03, 0.06]} />
        {lamb(skin, { kind, flat: true })}
      </mesh>
    </StaticMerge>
  );
}

// Run 158 b16 (hero model): the hero's boot shaft follows the calf, and the cuff is a turned-down fold with a
// rolled lip and a dark opening instead of a solid capped cylinder (it read as a lid on a can).
const lathe = (pts: [number, number][], segs = 18) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);
// Run 177 HERO_FID3: faceted shaft + chunky geometric cuff (6 sides).
const HERO_SHAFT_GEO = lathe([[0.08, -0.06], [0.085, -0.01], [0.095, 0.08], [0.105, 0.2], [0.11, 0.34], [0.108, 0.48], [0.1, 0.55]], 6); // Run 177 HERO_BODY: below-knee shaft
const HERO_CUFF_GEO = lathe([
  // Run 177 HERO_BODY: folded cuff just below knee
  [0.105, 0.42], [0.118, 0.44], [0.128, 0.48], [0.135, 0.52], [0.138, 0.55], [0.132, 0.565],
  [0.118, 0.572], [0.105, 0.56], [0.1, 0.52], [0.096, 0.48],
], 6);
const HERO_CUFF_HOLE = new THREE.RingGeometry(0.05, 0.11, 6).rotateX(-Math.PI / 2);

export function HeroBoot({ color, hero }: { color: string; hero?: boolean }) {
  // Run 40: a real shoe instead of stacked boxes. Round shaft that follows the ankle, a turned cuff, a foot that
  // rounds into the toe, a heel, and a dark sole that follows the outline (bottom stays at y = -0.144).
  // Run 66: static shoe, baked into one draw (vertex colours) instead of eight.
  return (
    <StaticMerge>
      {/* Run 147s: taller shaft to mid-shin and a big folded cuff (ref boots). */}
      {hero ? (
        <>
          <mesh geometry={HERO_SHAFT_GEO} position={[0, 0, 0.004]} scale={[1, 1, 0.94]} castShadow>
            {lamb(color, { kind: "leather", flat: true })}
          </mesh>
          {/* Run 177 HERO_FID3: chunky geometric folded cuff */}
          <mesh geometry={HERO_CUFF_GEO} position={[0, 0, 0.004]} scale={[1, 1, 0.94]} castShadow>
            {lamb(shade(color, 0.04), { kind: "leather", side: THREE.DoubleSide, flat: true })}
          </mesh>
          <mesh geometry={HERO_CUFF_HOLE} position={[0, 0.545, 0.004]} scale={[1, 1, 0.94]}>
            {lamb(shade(color, -0.55), { kind: "leather" })}
          </mesh>
          {/* Fold seam where the cuff tucks over the shaft. */}
          <mesh position={[0, 0.445, 0.004]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.94, 1]}>
            <torusGeometry args={[0.105, 0.008, 5, 12]} />
            {lamb(shade(color, -0.32), { kind: "leather" })}
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, 0.1, 0.004]} scale={[1, 1, 0.94]} castShadow>
            <cylinderGeometry args={[0.08, 0.068, 0.32, 16]} />
            {lamb(color, { kind: "leather" })}
          </mesh>
          <mesh position={[0, 0.24, 0.004]} scale={[1, 1, 0.94]} castShadow>
            <cylinderGeometry args={[0.1, 0.09, 0.08, 16]} />
            {lamb(shade(color, 0.12), { kind: "leather" })}
          </mesh>
        </>
      )}
      {/* Foot: ankle blends into an instep that rounds down to the toe. */}
      <mesh position={[0, -0.072, -0.085]} scale={[0.92, 0.6, 1.72]} castShadow>
        <sphereGeometry args={[0.095, 16, 12]} />
        {lamb(shade(color, -0.06), { kind: "leather" })}
      </mesh>
      <mesh position={[0, -0.05, -0.01]} scale={[1, 0.9, 1.05]} castShadow>
        <sphereGeometry args={[0.078, 14, 10]} />
        {lamb(shade(color, -0.04), { kind: "leather" })}
      </mesh>
      {/* Heel. */}
      <mesh position={[0, -0.1, 0.035]} scale={[1, 1, 0.9]} castShadow>
        <cylinderGeometry args={[0.07, 0.072, 0.07, 14]} />
        {lamb(shade(color, -0.2), { kind: "leather" })}
      </mesh>
      {/* Sole: one rounded dark slab under heel and toe with a lip, plus a lighter welt line. */}
      <mesh position={[0, -0.13, -0.07]} scale={[1, 1, 1.85]} castShadow>
        <cylinderGeometry args={[0.096, 0.094, 0.028, 18]} />
        {lamb("#2a1c12", { kind: "leather" })}
      </mesh>
      <mesh position={[0, -0.113, -0.07]} scale={[1, 1, 1.82]}>
        <cylinderGeometry args={[0.092, 0.092, 0.008, 18]} />
        {lamb(shade(color, 0.2), { kind: "leather" })}
      </mesh>
      {/* A flat strap hugging the instep (was a thin wire loop standing off the foot), with a small buckle. */}
      <mesh position={[0, -0.074, -0.112]} scale={[1, 0.68, 2.8]}>
        <torusGeometry args={[0.089, 0.011, 5, 18, Math.PI]} />
        {lamb(shade(color, -0.32), { kind: "leather" })}
      </mesh>
      <mesh position={[0.088, -0.07, -0.112]}>
        <boxGeometry args={[0.012, 0.03, 0.038]} />
        {lamb("#9a7a3a", { kind: "metal" })}
      </mesh>
    </StaticMerge>
  );
}

export function wireMat(children: ReactNode, on: boolean) {
  void on;
  return children;
}

export function useWireframe(on: boolean) {
  return useMemo(() => on, [on]);
}

export const CREAM_SHIRT = CREAM;
export const LEATHER_COL = LEATHER;
export const GOLD_COL = GOLD;

/** Run 513 BOMB_BALL (NUM-54, Kal): the square bomb. A chunky dark cube with warm gold bands, little corner studs
 * and a softly blinking spark on top. Original design, no symbols. */
export function SquareBomb({ scale = 1 }: { scale?: number }) {
  const studs: [number, number, number][] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) studs.push([sx * 0.22, sy * 0.22, sz * 0.22]);
  return (
    <group scale={scale}>
      <mesh castShadow>
        <boxGeometry args={[0.5, 0.5, 0.5]} />
        {lamb("#2e3140", { kind: "stone" })}
      </mesh>
      <mesh>
        <boxGeometry args={[0.52, 0.09, 0.52]} />
        {lamb("#d8a23a", { kind: "leather" })}
      </mesh>
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.52, 0.09, 0.52]} />
        {lamb("#d8a23a", { kind: "leather" })}
      </mesh>
      {studs.map((p, i) => (
        <mesh key={i} position={p}>
          <boxGeometry args={[0.09, 0.09, 0.09]} />
          {lamb("#8fa3c8")}
        </mesh>
      ))}
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[0.12, 0.1, 0.12]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.39, 0]}>
        <sphereGeometry args={[0.055, 6, 5]} />
        {lamb("#ff8a30", { emissive: "#ff8a30", emit: 0.9 })}
      </mesh>
    </group>
  );
}
