import * as THREE from "three";
import { useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { atmo } from "../lush/atmo";
import { handGeo, handNailGeo } from "./softBody";
import { solveTwoBone } from "../heavySword";
import { live } from "../live";
import { beginVisibleKnee, endVisibleKnee, registerVisibleKneeHero, visibleKneeRegistered, type HeroKneeRefs } from "../kneeHeroPose";
import { applyHeroTeamShirt, heroShirtOn, HERO_TEAM, KNEE_SHIRT_TAG } from "../kneeTeamShirt";
import { harpPluck, pluckAge, pluckFlick } from "../../harpPluck";
import { reachBackPose } from "../reachBack";
import { climbLimbs, climbState } from "../climbLimbs";
import { applySummitPose } from "../titlePeak";
import { kitTucksHair, useKitId, KitSlot, usePal } from "./heroOutfitKit";
import { HERO_EAR, HERO_EAR_ROT, heroEarGeo } from "./heroEar";
import { SecretSkullMask } from "../secretSkullMask";
import { EXPR_POSES, HERO_GESTURES, gestureW, headTurn, heroFace, kneeBend, newHeroFace, newInputs, stepHeroFace, type FacePose } from "../heroExpr";
import { readHeroExprInputs } from "../heroExprLive";
import { useGame } from "../../store";
import { heroWearShown } from "../../freshStart";
import { useFreshHero } from "../freshHero";
import { buildFor, heroAgeOf, heroLie, TEEN_HAIR_LOCKS, TEEN_BANG_DROP, TEEN_SPIKE_K, type HeroAge } from "../../timeSkip";
import { ensureHeroGarmentsBound, heroGarmentGeos, heroPatchGeos, type HeroGarmentRest } from "./heroGarments";
import { useHeroLookCtx } from "../heroLookCtx";
import { HeroStyleHair } from "../heroHairStyles";
import { BOY_LOOK, GIRL_LOOK, clampLegH } from "../../looks";
import { splitCoop } from "../splitCoop";
import { isPlayerTagger } from "../partnerTagRules";

/**
 * Run 292 HERO_PROPOSAL (Payton: painterly-real; now the default in-game hero): a teen adventurer sculpted from
 * scratch, not on the villager rig. Natural proportions (~7 heads), a sculpted head with the nose, brow, cheeks,
 * lips and chin in the mesh itself, eyes traced from hero-face.png as a painted decal, sculpted swept hair, real
 * hands, brown overalls (bib, shoulder straps with buckles, separate pant legs) over a tucked cream shirt, belt
 * with buckle and pouch, shoulder strap, bracers and turned-down boots. Today's hero colours. Static pose.
 * Everything is lathe / swept tube / extrude with smooth normals, a handful of shared materials.
 */

// Run 293 NEW_HERO (Payton's pick, numera-feedback/style-sheets/hero-face.png): messy spiky dark-brown hair, simple
// dark blue-gray eyes with a dark lash line and a catchlight, thin dark brows, a little line for a nose, a calm
// straight mouth, round human ears, warm light skin; brown overalls (pants sheet, top-left brown) over a tucked
// cream shirt, a belt into brown boots. (Payton, Run 304–305: no skirt, shorter body; legs a little shorter than 1.15.)
export const C = {
  skin: "#f0c6a6",
  hair: "#6e4a2d", // Run 432 (Payton 12/9: the current hero is the younger ~8 version; "it can be a little lighter"): modestly lighter warm brown, not blond (was #5a3b24). Same short hair shape.
  hairHi: "#6e4a2d", // Run 432: matches the lighter base
  tunic: "#3a6a32",
  tunicDark: "#2c5226",
  shirt: "#e8dcc4",
  trousers: "#6a4428",
  overalls: "#4a443c", // Run 307: Payton said keep the dark overalls (run305 denim-brown)
  leather: "#5a3a22",
  leatherLight: "#7a5232",
  brass: "#c9a24a",
  iris: "#252e3a", // sampled mid-iris is closer to charcoal #201e1d; eyes are now the traced decal (Run 298)
};

/* ---------------------------------------------------------------- materials */
let weave: THREE.CanvasTexture | null = null;
export function weaveTex() {
  if (weave || typeof document === "undefined") return weave;
  const n = 64;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  const img = g.createImageData(n, n);
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const v = 0.93 + Math.sin((x / n) * Math.PI * 2 * 16) * 0.025 * (y % 2 ? 1 : -1) + Math.sin((y / n) * Math.PI * 2 * 16) * 0.025 + (rnd() - 0.5) * 0.04;
      const k = Math.max(0, Math.min(255, Math.round(v * 255)));
      const i = (y * n + x) * 4;
      img.data[i] = k;
      img.data[i + 1] = k;
      img.data[i + 2] = Math.round(k * 0.97);
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  weave = new THREE.CanvasTexture(c);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(6, 6);
  weave.colorSpace = THREE.SRGBColorSpace;
  return weave;
}

export function patch(m: THREE.MeshLambertMaterial, key: string, sss: THREE.Color | null) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPSun = { value: atmo.sunDir };
    sh.uniforms.uPSunCol = { value: atmo.sunColor };
    sh.uniforms.uPSss = { value: sss ?? new THREE.Color(0, 0, 0) };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uPSun; uniform vec3 uPSunCol; uniform vec3 uPSss;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec3 pN = normalize(normal);
          vec3 pV = normalize(vViewPosition);
          vec3 pL = normalize((viewMatrix * vec4(uPSun, 0.0)).xyz);
          float ndl = dot(pN, pL);
          float fr = pow(max(0.0, 1.0 - max(dot(pN, pV), 0.0)), 2.3);
          float wrapT = max(clamp((ndl + 0.6) / 1.6, 0.0, 1.0) - clamp(ndl, 0.0, 1.0), 0.0);
          totalEmissiveRadiance += uPSss * uPSunCol * wrapT * 0.34;
          totalEmissiveRadiance += (uPSunCol * 0.55 + diffuseColor.rgb * 0.45) * fr * (0.14 + 0.3 * smoothstep(-0.3, 0.7, ndl));
          totalEmissiveRadiance += diffuseColor.rgb * 0.06 * (0.55 + 0.45 * pN.y);
        }`,
      );
  };
  m.customProgramCacheKey = () => key;
  return m;
}
const mats = new Map<string, THREE.Material>();
export function mat(key: string, make: () => THREE.Material) {
  let m = mats.get(key);
  if (!m) mats.set(key, (m = make()));
  return m;
}
export const cloth = (c: string) => mat(`c${c}`, () => patch(new THREE.MeshLambertMaterial({ color: c, map: weaveTex() }), "pro-cloth", null));
export const leather = (c: string) => mat(`l${c}`, () => patch(new THREE.MeshLambertMaterial({ color: c }), "pro-cloth", null));
const skinMat = (vc = false, tint?: string) =>
  mat(`s${vc}${tint ?? ""}`, () => patch(new THREE.MeshLambertMaterial({ color: tint ?? C.skin, vertexColors: vc }), "pro-skin", new THREE.Color(tint ?? C.skin).lerp(new THREE.Color("#d8452e"), 0.5)));

/**
 * Run 547 CUSTOMIZER: a chosen skin tone recolours his skin, keeping the official tone's brightness pattern
 * (official look tone #e8b898 = his painted skin, unchanged).
 */
/** Run 547: the picked skin tone for body parts (neck, hands), undefined for the official tone. */
function useBodySkinTint() {
  const ctx = useHeroLookCtx();
  if (!ctx) return undefined;
  return skinTint(ctx.look.skin, ctx.gender === "girl" ? GIRL_LOOK.skin : BOY_LOOK.skin);
}

function skinTint(pick: string | undefined, official: string) {
  if (!pick || pick.toLowerCase() === official.toLowerCase()) return undefined;
  const a = new THREE.Color(official), b = new THREE.Color(pick), base = new THREE.Color(C.skin);
  const k = (x: number, y: number) => Math.max(0.25, Math.min(1.6, x / Math.max(0.01, y)));
  return `#${new THREE.Color(base.r * k(b.r, a.r), base.g * k(b.g, a.g), base.b * k(b.b, a.b)).getHexString()}`;
}

/** Run 547: recoloured copies of the painted eye decals (iris pixels shifted to the picked colour, highlights kept). */
const eyeTintCache = new Map<string, THREE.Texture | null>();
function tintedEyeMap(side: "R" | "L", hex: string) {
  const key = side + hex;
  const hit = eyeTintCache.get(key);
  if (hit !== undefined) return hit;
  const src = heroEyeMap(side);
  if (!src || typeof document === "undefined") return src;
  const c = document.createElement("canvas");
  c.width = IRIS_PX.w;
  c.height = IRIS_PX.h;
  const g = c.getContext("2d")!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const paint = () => {
    const img = src.image as CanvasImageSource | undefined;
    if (!img) return;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height);
    const t = new THREE.Color(hex);
    const px = d.data;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 8) continue;
      const r = px[i] / 255, gg = px[i + 1] / 255, b = px[i + 2] / 255;
      const lum = 0.3 * r + 0.59 * gg + 0.11 * b;
      // iris: dark, slightly blue-slate; skip the warm brown lid line and the bright catchlight
      if (lum < 0.3 && b >= r - 0.01) {
        const k = 0.35 + lum * 2.6;
        px[i] = Math.min(255, t.r * 255 * k);
        px[i + 1] = Math.min(255, t.g * 255 * k);
        px[i + 2] = Math.min(255, t.b * 255 * k);
      }
    }
    g.putImageData(d, 0, 0);
    tex.needsUpdate = true;
  };
  if ((src.image as HTMLImageElement | undefined)?.width) paint();
  // TextureLoader fires no event on the texture; poll a few times until the image is decoded.
  let tries = 0;
  const wait = () => {
    if ((src.image as HTMLImageElement | undefined)?.width) paint();
    else if (tries++ < 80) setTimeout(wait, 100);
  };
  wait();
  eyeTintCache.set(key, tex);
  return tex;
}
const eyeMatCache = new Map<string, THREE.MeshBasicMaterial>();
function customEyeMat(side: "R" | "L", hex: string) {
  const key = side + hex;
  let m = eyeMatCache.get(key);
  if (m) return m;
  m = (heroEyeMat(side) as THREE.MeshBasicMaterial).clone();
  m.map = tintedEyeMap(side, hex);
  m.needsUpdate = true;
  eyeMatCache.set(key, m);
  return m;
}

/** NUM-93 EYE_SHAPES (Kal t1501u): eye card scale per picked shape (x, y), on a parent group so the blink scale
 *  (applyHeroFace) never wipes it out. Classic (sharp) = as painted. */
const EYE_SHAPE_SCALE: Record<string, [number, number]> = {
  sharp: [1, 1],
  wide: [1.2, 1.3],
  narrow: [1.08, 0.74],
  round: [1.16, 1.22],
};

/** NUM-93: what makes each eye shape unmistakable, riding on the eye card (so it blinks with it). Bright: big round
 *  open eyes with two crisp catchlights. Calm: a relaxed, gently lowered skin lid with a soft lash line. Sparkly: a
 *  white four-point star sparkle, a second sparkle dot and two little lash flicks at the outer corner. */
function EyeExtras({ shape, k, skin }: { shape: string; k: number; skin: string }) {
  const Wd = EYE_TEX_W, Hd = EYE_TEX_H, out = k === 0 ? -1 : 1;
  const white = mat("eyeSpark93", () => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.96, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  const ink = mat("eyeInk93", () => new THREE.MeshBasicMaterial({ color: "#2a1a12", side: THREE.DoubleSide, toneMapped: false }));
  if (shape === "wide")
    return (
      <>
        <mesh position={[-0.1 * Wd, 0.16 * Hd, -0.0009]} material={white} renderOrder={4}>
          <circleGeometry args={[0.075 * Wd, 14]} />
        </mesh>
        <mesh position={[0.12 * Wd, -0.12 * Hd, -0.0009]} material={white} renderOrder={4}>
          <circleGeometry args={[0.04 * Wd, 10]} />
        </mesh>
      </>
    );
  if (shape === "narrow") {
    const lid = mat("eyeLid93" + skin, () => patch(new THREE.MeshLambertMaterial({ color: skin, side: THREE.DoubleSide }), "pro-skin", new THREE.Color(skin).lerp(new THREE.Color("#d8452e"), 0.5)));
    return (
      <group rotation={[0, 0, -out * 0.1]}>
        <mesh position={[0, 0.36 * Hd, -0.001]} material={lid} renderOrder={4}>
          <planeGeometry args={[1.2 * Wd, 0.44 * Hd]} />
        </mesh>
        <mesh position={[0, 0.15 * Hd, -0.0012]} material={ink} renderOrder={5}>
          <planeGeometry args={[0.98 * Wd, 0.05 * Hd]} />
        </mesh>
      </group>
    );
  }
  if (shape === "round")
    return (
      <>
        <group position={[-0.12 * Wd, 0.14 * Hd, -0.001]}>
          <mesh material={white} renderOrder={4}>
            <planeGeometry args={[0.28 * Wd, 0.045 * Wd]} />
          </mesh>
          <mesh material={white} rotation={[0, 0, Math.PI / 2]} renderOrder={4}>
            <planeGeometry args={[0.28 * Wd, 0.045 * Wd]} />
          </mesh>
          <mesh material={white} renderOrder={4}>
            <circleGeometry args={[0.05 * Wd, 10]} />
          </mesh>
        </group>
        <mesh position={[0.13 * Wd, -0.1 * Hd, -0.001]} material={white} renderOrder={4}>
          <circleGeometry args={[0.045 * Wd, 10]} />
        </mesh>
        <mesh position={[out * 0.46 * Wd, 0.3 * Hd, -0.0008]} rotation={[0, 0, out * 0.6]} material={ink} renderOrder={5}>
          <planeGeometry args={[0.16 * Wd, 0.035 * Wd]} />
        </mesh>
        <mesh position={[out * 0.4 * Wd, 0.42 * Hd, -0.0008]} rotation={[0, 0, out * 0.95]} material={ink} renderOrder={5}>
          <planeGeometry args={[0.13 * Wd, 0.03 * Wd]} />
        </mesh>
      </>
    );
  return null;
}

/** NUM-93 SKIN_MARKS (Kal t1491u-t1495u): blush and freckles are painted INTO the head's skin (a multiply map on his
 *  own head UVs), never floating shapes: the cheeks warm softly and tiny freckles sit in the skin at any angle. */
function headUV(hx: number, hy: number): [number, number] {
  const hz = -Math.sqrt(Math.max(0.02, 1 - hx * hx - hy * hy));
  const th = Math.acos(Math.max(-1, Math.min(1, hy)));
  let ph = Math.atan2(-hz, -hx);
  if (ph < 0) ph += Math.PI * 2;
  return [ph / (Math.PI * 2), th / Math.PI];
}
const faceMapCache = new Map<string, THREE.CanvasTexture | null>();
export function faceSkinMap(blush: boolean, freckles: boolean, blushHex: string) {
  const key = (blush ? "b" : "") + (freckles ? "f" : "") + blushHex;
  const hit = faceMapCache.get(key);
  if (hit !== undefined) return hit;
  if (typeof document === "undefined") return null;
  const Wc = 1024, Hc = 512;
  const c = document.createElement("canvas");
  c.width = Wc;
  c.height = Hc;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, Wc, Hc);
  if (blush) {
    const t = new THREE.Color(1, 1, 1).lerp(new THREE.Color(blushHex || "#e89088"), 0.6);
    const rgb = Math.round(t.r * 255) + "," + Math.round(t.g * 255) + "," + Math.round(t.b * 255);
    for (const sd of [-1, 1]) {
      const [u, v] = headUV(sd * 0.46, -0.2);
      g.save();
      g.translate(u * Wc, v * Hc);
      g.scale(1.35, 1);
      const grd = g.createRadialGradient(0, 0, 0, 0, 0, 30);
      grd.addColorStop(0, "rgba(" + rgb + ",0.55)");
      grd.addColorStop(0.55, "rgba(" + rgb + ",0.28)");
      grd.addColorStop(1, "rgba(" + rgb + ",0)");
      g.fillStyle = grd;
      g.beginPath();
      g.arc(0, 0, 30, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  if (freckles) {
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const spots: [number, number][] = [];
    for (const sd of [-1, 1]) for (let i = 0; i < 8; i++) spots.push([sd * (0.28 + 0.34 * rnd()), -0.16 - 0.16 * rnd()]);
    for (let i = 0; i < 4; i++) spots.push([(rnd() - 0.5) * 0.18, -0.2 - 0.07 * rnd()]);
    for (const [x, y] of spots) {
      const [u, v] = headUV(x, y);
      g.fillStyle = "rgba(150,92,62," + (0.45 + 0.25 * rnd()).toFixed(2) + ")";
      g.beginPath();
      g.arc(u * Wc, v * Hc, 1.3 + 1.1 * rnd(), 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  faceMapCache.set(key, tex);
  return tex;
}
function faceSkinMat(tint: string | undefined, freckles: boolean, blush: boolean, blushHex: string) {
  const col = tint ?? C.skin;
  return mat("sm93" + col + freckles + blush + blushHex, () => patch(new THREE.MeshLambertMaterial({ color: col, vertexColors: true, map: faceSkinMap(blush, freckles, blushHex) }), "pro-skin-map", new THREE.Color(col).lerp(new THREE.Color("#d8452e"), 0.5)));
}

/** Old (Run 547) floating decals, no longer mounted. */
export function faceSpot(x: number, y: number) {
  const nx = x / HEAD_R.x, ny = (y - HEAD_C.y) / HEAD_R.y;
  const z = HEAD_C.z - HEAD_R.z * Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny)) - 0.0025;
  return [x, y, z] as [number, number, number];
}
const FRECKLES: [number, number][] = [
  [-0.046, 1.372], [-0.056, 1.366], [-0.036, 1.364], [-0.05, 1.358], [-0.064, 1.374], [-0.04, 1.378], [-0.058, 1.352],
  [-0.012, 1.372], [0.0, 1.366], [0.012, 1.372],
];
export function FaceMarks({ freckles, blush, skin }: { freckles: boolean; blush: boolean; skin: string }) {
  const fr = useMemo(() => `#${new THREE.Color(skin).lerp(new THREE.Color("#7a3a1a"), 0.62).getHexString()}`, [skin]);
  if (!freckles && !blush) return null;
  return (
    <group>
      {blush
        ? [-1, 1].map((sd) => (
            <mesh key={`bl${sd}`} position={faceSpot(sd * 0.052, 1.372)} scale={[1.6, 0.9, 1]} renderOrder={2}>
              <circleGeometry args={[0.013, 18]} />
              <meshBasicMaterial side={THREE.DoubleSide} color="#e8787a" transparent opacity={0.42} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} />
            </mesh>
          ))
        : null}
      {freckles
        ? [-1, 1].flatMap((sd) =>
            FRECKLES.filter(([x]) => (sd < 0 ? x <= 0 : x > 0)).map(([x, y], i) => (
              <mesh key={`fr${sd}${i}`} position={faceSpot(sd < 0 ? x : -x, y)} renderOrder={3}>
                <circleGeometry args={[i % 3 === 0 ? 0.0032 : 0.0026, 8]} />
                <meshBasicMaterial side={THREE.DoubleSide} color={fr} transparent opacity={0.85} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
              </mesh>
            )),
          )
        : null}
    </group>
  );
}

/** Run 547: the picked 3D hair fitted onto his head (old hero hair space -> his head space). */
const HAIR_FIT = 0.42;
export function CustomHair({ color, style }: { color: string; style: string }) {
  return (
    <group position={[HEAD_C.x, HEAD_C.y - 0.8 * HAIR_FIT, HEAD_C.z - 0.02 * HAIR_FIT]} scale={HAIR_FIT}>
      <HeroStyleHair color={color} style={style} />
    </group>
  );
}
export const plain = (c: string, shiny = false) =>
  mat(`p${c}${shiny}`, () => (shiny ? new THREE.MeshPhongMaterial({ color: c, shininess: 80, specular: "#ffffff" }) : new THREE.MeshLambertMaterial({ color: c })));

/** Run 294: smooth painted hair — no strand map, no bump. Run 295: hair-tinted subtle sheen (not orange); optional polygonOffset so locks sit in front of the cap. */
export const hairPaint = (c: string, double = false, offset = false) =>
  mat(`hp${c}${double ? 1 : 0}${offset ? 1 : 0}`, () => {
    const m = new THREE.MeshLambertMaterial({
      color: c,
      side: double ? THREE.DoubleSide : THREE.FrontSide,
      polygonOffset: offset,
      polygonOffsetFactor: offset ? -2 : 0,
      polygonOffsetUnits: offset ? -2 : 0,
    });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uHrSun = { value: atmo.sunDir };
      sh.uniforms.uHrSunCol = { value: atmo.sunColor };
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uHrSun; uniform vec3 uHrSunCol;")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
        {
          vec3 hN = normalize(normal);
          vec3 hV = normalize(vViewPosition);
          vec3 hL = normalize((viewMatrix * vec4(uHrSun, 0.0)).xyz);
          vec3 hH = normalize(hL + hV);
          float ndh = max(dot(hN, hH), 0.0);
          float sheen = smoothstep(0.78, 0.98, ndh) * (1.0 - smoothstep(0.98, 1.0, ndh) * 0.5);
          totalEmissiveRadiance += diffuseColor.rgb * sheen * 0.36;
          float fr = pow(max(0.0, 1.0 - max(dot(hN, hV), 0.0)), 2.4);
          totalEmissiveRadiance += diffuseColor.rgb * fr * 0.16 * smoothstep(-0.3, 0.7, dot(hN, hL));
          totalEmissiveRadiance += diffuseColor.rgb * 0.04;
        }`,
        );
    };
    m.customProgramCacheKey = () => "pro-hair-paint-295";
    return m;
  });

/* ---------------------------------------------------------------- geometry helpers */
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const gs = (q: number) => Math.exp(-q);

/** Smooth swept tube along a Catmull-Rom curve. r(t, θ) gives the radius; `flat` squashes the binormal axis. */
export function sweep(pts: THREE.Vector3[], r: (t: number, th: number) => number, o: { segs?: number; n?: number; flat?: number; capEnd?: boolean; capStart?: boolean; closed?: boolean; up?: THREE.Vector3 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts, o.closed ?? false, "centripetal");
  const segs = o.segs ?? 24;
  const n = o.n ?? 12;
  const flat = o.flat ?? 1;
  const up = o.up ?? V(0, 0, 1);
  const pos: number[] = [];
  const idx: number[] = [];
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
  const rows = o.closed ? segs : segs + 1;
  for (let j = 0; j < rows; j++) {
    const t = j / segs;
    const c = curve.getPointAt(t);
    curve.getTangentAt(t, T);
    N.crossVectors(up, T);
    if (N.lengthSq() < 1e-6) N.set(1, 0, 0);
    N.normalize();
    B.crossVectors(T, N).normalize();
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      const rr = r(t, th);
      const p = c.clone().addScaledVector(N, Math.cos(th) * rr).addScaledVector(B, Math.sin(th) * rr * flat);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let j = 0; j < segs; j++) {
    const j1 = o.closed ? (j + 1) % rows : j + 1;
    for (let i = 0; i < n; i++) {
      const i1 = (i + 1) % n;
      const a = j * n + i, b = j * n + i1, c2 = j1 * n + i, d = j1 * n + i1;
      idx.push(a, b, c2, b, d, c2); // NUM-167: outward winding (was inside out)
    }
  }
  const capAt = (j: number, t: number, outward: boolean) => {
    const c = curve.getPointAt(t);
    curve.getTangentAt(t, T);
    const tip = c.addScaledVector(T, outward ? r(t, 0) * 0.5 : -r(t, 0) * 0.5);
    const k = pos.length / 3;
    pos.push(tip.x, tip.y, tip.z);
    for (let i = 0; i < n; i++) {
      const i1 = (i + 1) % n;
      if (outward) idx.push(j * n + i, j * n + i1, k);
      else idx.push(j * n + i1, j * n + i, k);
    }
  };
  if (!o.closed && o.capEnd) capAt(segs, 1, true);
  if (!o.closed && o.capStart) capAt(0, 0, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Lathe from a top-down profile [r, y] (outward faces), optional radial ripple(θ, y) for folds and oval scale. */
export function lath(prof: [number, number][], segs: number, o: { ripple?: (th: number, y: number) => number; sx?: number; sz?: number; dz?: number } = {}) {
  const g = new THREE.LatheGeometry([...prof].reverse().map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), segs);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i);
    const y = p.getY(i);
    const r = Math.hypot(x, z);
    if (o.ripple && r > 0.002) {
      const k = (r + o.ripple(Math.atan2(x, z), y)) / r;
      x *= k;
      z *= k;
    }
    p.setXYZ(i, x * (o.sx ?? 1), y, z * (o.sz ?? 1) + (o.dz ?? 0));
  }
  g.computeVertexNormals();
  return g;
}

export function mergeGeos(gs: THREE.BufferGeometry[]) {
  const pos: number[] = [];
  const idx: number[] = [];
  let base = 0;
  for (const g of gs) {
    const pr = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < pr.count; i++) pos.push(pr.getX(i), pr.getY(i), pr.getZ(i));
    const id = g.getIndex();
    if (id) for (let i = 0; i < id.count; i++) idx.push(id.getX(i) + base);
    else for (let i = 0; i < pr.count; i++) idx.push(base + i);
    base += pr.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  out.computeVertexNormals();
  return out;
}

/* ---------------------------------------------------------------- head */
export const HEAD_C = V(0, 1.392, 0.004);
export const HEAD_R = V(0.08, 0.099, 0.094); // Run 293b: a shorter, softer oval (was 0.106 tall)

/** Head surface along unit direction d (x right, y up, z back; the face looks down −Z). */
export function headPoint(d: THREE.Vector3) {
  let x = d.x, y = d.y, z = d.z;
  const low = Math.max(0, -y);
  const front = Math.max(0, -z);
  // Jaw narrows to a defined chin; cheekbones stay full; the back of the skull is rounder.
  x *= 1 - 0.5 * Math.pow(low, 1.3) * (0.6 + 0.4 * front); // Run 293b: soft oval, small pointed chin
  x *= 1 + 0.06 * gs(((y + 0.12) ** 2) / 0.02) * front;
  if (z < 0) z *= 0.9 - 0.12 * Math.pow(low, 1.6);
  else z *= 1.04 + 0.04 * Math.max(0, y);
  // Brow ridge, eye sockets, cheek planes, chin.
  const ax = Math.abs(d.x);
  z -= front * 0.05 * gs(((y - 0.28) ** 2) / 0.006) * gs((ax * ax) / 0.2);
  z += front * 0.07 * gs(((ax - 0.36) ** 2) / 0.012 + ((y - 0.13) ** 2) / 0.008);
  z -= front * 0.1 * gs((d.x * d.x) / 0.03 + ((y + 0.78) ** 2) / 0.012);
  // Jaw angle under the ears.
  x *= 1 + 0.05 * gs(((y + 0.55) ** 2) / 0.01) * (ax > 0.4 ? 1 : 0.3);
  const p = V(HEAD_C.x + x * HEAD_R.x, HEAD_C.y + y * HEAD_R.y, HEAD_C.z + z * HEAD_R.z);
  // Nose: a ridge from between the eyes to a rounded tip, with wings; in metres along −Z.
  if (front > 0.6) {
    const ny = y;
    const ridge = gs((d.x * d.x) / (0.0035 + 0.01 * sm(-0.05, -0.32, ny))) * sm(0.2, 0.05, ny) * sm(-0.42, -0.3, ny);
    const proj = 0.004 + 0.016 * sm(0.12, -0.3, ny);
    const tipB = gs((d.x * d.x) / 0.01 + ((ny + 0.3) ** 2) / 0.004) * 0.006;
    const wing = gs(((ax - 0.13) ** 2) / 0.003 + ((ny + 0.33) ** 2) / 0.003) * 0.006;
    p.z -= (ridge * proj + tipB + wing) * 0.28; // Run 293b: a tiny soft nose; the line is drawn on
    // Lips: upper and lower lip swell, a groove between them, philtrum dip above.
    const lipU = gs((d.x * d.x) / 0.05 + ((ny + 0.55) ** 2) / 0.0012) * 0.0045;
    const lipL = gs((d.x * d.x) / 0.04 + ((ny + 0.63) ** 2) / 0.0016) * 0.005;
    const groove = gs((d.x * d.x) / 0.05 + ((ny + 0.585) ** 2) / 0.0003) * 0.0025;
    const chinPad = gs((d.x * d.x) / 0.03 + ((ny + 0.82) ** 2) / 0.006) * 0.004;
    p.z -= (lipU + lipL) * 0.5 - groove * 0.6 + chinPad;
  }
  return p;
}

function headGeoPro() {
  const W = 56, H = 48;
  const g = new THREE.SphereGeometry(1, W, H);
  const p = g.getAttribute("position");
  const col: number[] = [];
  const d = new THREE.Vector3();
  // Vertex colours multiply the skin colour (linear): rosy lips, warm cheeks, a touch deeper round the eyes.
  const skinL = new THREE.Color(C.skin);
  const mult = (hex: string) => {
    const t = new THREE.Color(hex);
    return new THREE.Color(t.r / skinL.r, t.g / skinL.g, t.b / skinL.b);
  };
  const lip = mult("#d89484"), cheek = mult("#f4a898"), sock = mult("#e0b29c"), shade = mult("#d49a80"); // Run 293: soft warm cheeks, quiet lips
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    // SphereGeometry is +Z forward; our face looks −Z, so flip z.
    d.z = -d.z;
    const q = headPoint(d);
    p.setXYZ(i, q.x, q.y, q.z);
    const front = Math.max(0, -d.z);
    const c = new THREE.Color(1, 1, 1);
    const ax = Math.abs(d.x);
    const lipW = front * gs((d.x * d.x) / 0.04 + ((d.y + 0.59) ** 2) / 0.003);
    const cheekW = front * gs(((ax - 0.42) ** 2) / 0.02 + ((d.y + 0.2) ** 2) / 0.02) * 0.85;
    const sockW = front * gs(((ax - 0.34) ** 2) / 0.012 + ((d.y - 0.15) ** 2) / 0.008) * 0.45;
    c.lerp(lip, lipW * 0.5);
    c.lerp(cheek, cheekW);
    c.lerp(sock, sockW);
    // Run 293b: soft form shading so the face is not a flat mannequin: under the cheekbones, down the jaw sides and
    // under the chin, and a touch round the temples.
    const jawW = gs(((ax - 0.62) ** 2) / 0.05 + ((d.y + 0.45) ** 2) / 0.08) * 0.55 + gs((d.x * d.x) / 0.08 + ((d.y + 0.95) ** 2) / 0.02) * 0.45 * front;
    const tempW = gs(((ax - 0.72) ** 2) / 0.03 + ((d.y - 0.25) ** 2) / 0.05) * 0.3;
    c.lerp(shade, Math.min(0.8, jawW + tempW));
    col.push(c.r, c.g, c.b);
  }
  // Wind the faces the other way after the z flip.
  const ix = g.getIndex()!;
  for (let i = 0; i < ix.count; i += 3) {
    const a = ix.getX(i + 1);
    ix.setX(i + 1, ix.getX(i + 2));
    ix.setX(i + 2, a);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  // Close the seam.
  const n = g.getAttribute("normal");
  for (let j = 0; j <= H; j++) {
    const a = j * (W + 1), b = a + W;
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l);
    n.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}

/** Point on the face under head-frame (x, y) seen from the front. */
export function faceAt(x: number, y: number) {
  // Search the direction whose surface point projects to (x, y) (a few Newton-ish steps).
  const d = V(x / HEAD_R.x, (y - HEAD_C.y) / HEAD_R.y, -0.6).normalize();
  for (let k = 0; k < 12; k++) {
    const p = headPoint(d);
    d.x += (x - p.x) / HEAD_R.x * 0.8;
    d.y += (y - p.y) / HEAD_R.y * 0.8;
    d.z = -Math.sqrt(Math.max(0.01, 1 - d.x * d.x - d.y * d.y));
  }
  return headPoint(d.normalize());
}

/* ---------------------------------------------------------------- eyes */
export const EYE_X = 0.033; // Run 297: a little wider set, to match the reference's spacing
export const EYE_Y = 1.396;
const EYE_R = 0.0172; // kept as a size reference for brows / placement

// Run 300 (Payton: "completely match"; crisp pass): the visible eye is a high-res painted
// decal built from the Run 298 trace (lid curves, iris, sclera triangle, highlight) as vector
// shapes, not an upscale of the 12px crop. heroEye.png is the viewer's-right eye; heroEyeL.png
// is mirrored with the highlight kept in screen-space upper-left. Covers source px (40, 48)-(52.5, 57.5).
// Inter-eye distance in the painting is 19.5 px (opening centers ~27 and ~46.5).
const REF_EYE_SPAN = 19.5;
const EYE_TEX_SRC = { x0: 40.0, y0: 48.0, x1: 52.5, y1: 57.5 };
const EYE_TEX_W = ((EYE_TEX_SRC.x1 - EYE_TEX_SRC.x0) / REF_EYE_SPAN) * (2 * EYE_X);
const EYE_TEX_H = ((EYE_TEX_SRC.y1 - EYE_TEX_SRC.y0) / REF_EYE_SPAN) * (2 * EYE_X);

export function eyeCardGeo() {
  const g = new THREE.PlaneGeometry(EYE_TEX_W, EYE_TEX_H, 24, 16);
  const pos = g.attributes.position;
  const R = 0.09;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Local +Z goes into the head. Follow the skull in both X and Y so the iris
    // isn't clipped by the face while the lids stick out.
    pos.setZ(i, (x * x + y * y) / (2 * R));
  }
  g.computeVertexNormals();
  return g;
}

// Vite only inlines new URL() when the first argument is a string literal.
// The old `const file = side === "L" ? "./heroEyeL.png" : ...; new URL(file, import.meta.url)`
// was left as a runtime path, so the production chunk requested /assets/heroEye.png and 404'd
// (heroBrow.png was fine because its URL was a literal and got a hashed asset).
const HERO_EYE_HREF = {
  R: new URL("./heroEye.png", import.meta.url).href,
  L: new URL("./heroEyeL.png", import.meta.url).href,
} as const;
const HERO_BROW_HREF = new URL("./heroBrow.png", import.meta.url).href;

const eyeMaps: Partial<Record<"R" | "L", THREE.Texture>> = {};
export function heroEyeMap(side: "R" | "L") {
  const hit = eyeMaps[side];
  if (hit) return hit;
  if (typeof document === "undefined") return null;
  const tex = new THREE.TextureLoader().load(HERO_EYE_HREF[side]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  eyeMaps[side] = tex;
  return tex;
}

/** NUM-57: iris size uniform per eye material (1 = as painted). The painted iris circle (texture pixels, 1024x778):
 *  centre (430, 418) on the viewer's-right eye, mirrored on the left; radius ~256 px. */
export const IRIS_PX = { cx: 430, cy: 418, r: 256, w: 1024, h: 778 } as const;
export const eyeIris = { R: { value: 1 }, L: { value: 1 } };
/** Shrinks the painted iris toward its centre (its catchlight and pupil shrink with it) and fills the ring it leaves
 *  with the eye white, only where the texel is the dark slate iris (the brown lid line and lashes are left alone). */
function irisShader(m: THREE.MeshBasicMaterial, side: "R" | "L") {
  const cx = side === "L" ? IRIS_PX.w - IRIS_PX.cx : IRIS_PX.cx;
  m.customProgramCacheKey = () => "hero-eye-iris";
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uIris = eyeIris[side];
    sh.uniforms.uIrisC = { value: new THREE.Vector2(cx / IRIS_PX.w, 1 - IRIS_PX.cy / IRIS_PX.h) };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uIris; uniform vec2 uIrisC;")
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  if ( uIris < 0.995 ) {
    vec2 PX = vec2( ${IRIS_PX.w.toFixed(1)}, ${IRIS_PX.h.toFixed(1)} );
    vec2 dp = ( vMapUv - uIrisC ) * PX;
    float d = length( dp );
    float R = ${IRIS_PX.r.toFixed(1)};
    vec3 c0 = sampledDiffuseColor.rgb;
    float irisK = ( 1.0 - smoothstep( 0.03, 0.06, dot( c0, vec3( 0.3, 0.59, 0.11 ) ) ) ) * smoothstep( -0.006, 0.0, c0.b - c0.r ) * step( d, R + 8.0 );
    if ( irisK > 0.0 ) {
      vec4 s2 = texture2D( map, uIrisC + dp / ( uIris * PX ) );
      float inK = 1.0 - smoothstep( R * uIris - 5.0, R * uIris + 5.0, d );
      vec3 white = vec3( 0.80, 0.68, 0.55 );
      vec3 iris = mix( vec3( 0.012, 0.012, 0.015 ), s2.rgb, step( 0.5, s2.a ) );
      sampledDiffuseColor.rgb = mix( c0, mix( white, iris, inK ), irisK );
    }
  }
  diffuseColor *= sampledDiffuseColor;
#endif`,
      );
  };
}

function heroEyeMat(side: "R" | "L") {
  return mat(`hero-eye-decal-${side}`, () => {
    const map = heroEyeMap(side);
    const m = new THREE.MeshBasicMaterial({
      map: map ?? undefined,
      color: "#ffffff",
      transparent: true,
      alphaTest: 0.06,
      depthWrite: true,
      depthTest: true,
      toneMapped: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    irisShader(m, side);
    return m;
  });
}

// Run 300: brows are a painted stroke on a thin card, not a 3D tube.
const BROW_W = 0.044;
const BROW_H = 0.011;
export const BROW_Y = EYE_Y + 0.0165;
export const BROW_X = 0.030;

export function browCardGeo() {
  const g = new THREE.PlaneGeometry(BROW_W, BROW_H, 16, 4);
  const pos = g.attributes.position;
  const R = 0.09;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, (x * x + y * y) / (2 * R));
  }
  g.computeVertexNormals();
  return g;
}

let browMap: THREE.Texture | null = null;
export function heroBrowMap() {
  if (browMap) return browMap;
  if (typeof document === "undefined") return null;
  const tex = new THREE.TextureLoader().load(HERO_BROW_HREF);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  browMap = tex;
  return tex;
}

function heroBrowMat() {
  return mat("hero-brow-decal", () => {
    const map = heroBrowMap();
    return new THREE.MeshBasicMaterial({
      map: map ?? undefined,
      color: "#ffffff",
      transparent: true,
      alphaTest: 0.08,
      depthWrite: true,
      depthTest: true,
      toneMapped: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  });
}

export function eyeOrient(p: THREE.Vector3) {
  const out = p.clone().sub(HEAD_C).normalize();
  const z = out.clone().multiplyScalar(-1);
  const x = V(0, 1, 0).cross(z).normalize();
  const y = z.clone().cross(x).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}


function eyeParts() {
  const ball = lath(Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * Math.PI;
    return [Math.sin(a) * EYE_R, Math.cos(a) * EYE_R] as [number, number];
  }), 20);
  ball.rotateX(-Math.PI / 2); // pole toward −Z
  const capOf = (r: number, h: number) => {
    const g = lath(Array.from({ length: 6 }, (_, i) => {
      const a = (i / 5) * Math.asin(Math.min(1, r / EYE_R));
      return [Math.sin(a) * EYE_R * 1.002, Math.cos(a) * EYE_R * 1.002 + h] as [number, number];
    }), 20);
    g.rotateX(-Math.PI / 2);
    return g;
  };
  // Run 297 (Payton: "closer to the pic"): iris + pupil read as one dark slate shape; only a small soft highlight.
  const iris = capOf(0.0152, 0.0004);
  const crescent = capOf(0.0072, 0.00055); // kept for the return shape; not drawn
  crescent.rotateX(-0.24);
  const pupil = capOf(0.0078, 0.0007);
  const shine = capOf(0.0016, 0.0007);
  shine.rotateX(0.18).rotateY(0.32);
  const shine2 = capOf(0.0006, 0.001); // kept for the return shape; not drawn
  shine2.rotateX(-0.22).rotateY(-0.24);
  // Lids: shells a little bigger than the ball over the top 40% (upper) and bottom 22% (lower).
  const lid = (a0: number, a1: number, rr: number) => {
    const g = new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / 8;
      return new THREE.Vector2(Math.sin(a) * rr, Math.cos(a) * rr);
    }), 20, Math.PI * 0.52, Math.PI * 0.96);
    g.computeVertexNormals();
    return g;
  };
  // Run 297: a narrower almond than before, but still clearly open (the first pass read as a squint).
  const upper = lid(0, Math.PI * 0.34, EYE_R * 1.06);
  upper.rotateX(-0.14);
  const lower = lid(Math.PI * 0.70, Math.PI, EYE_R * 1.05);
  lower.rotateX(0.26);
  // Soft dark upper-lid line sitting on the lid edge, not crossing the iris.
  const edgeA = Math.PI * 0.34;
  const lashPts = Array.from({ length: 9 }, (_, i) => {
    const t = Math.PI * (0.08 + (0.84 * i) / 8);
    const r = Math.sin(edgeA) * EYE_R * 1.08;
    return new THREE.Vector3(-Math.cos(t) * r, Math.cos(edgeA) * EYE_R * 1.08, -Math.sin(t) * r).applyAxisAngle(V(1, 0, 0), -0.14);
  });
  const lash = sweep(lashPts, (t) => 0.0009 + 0.0011 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)), { segs: 16, n: 6, flat: 0.45, capEnd: true, capStart: true });
  return { ball, iris, crescent, pupil, shine, shine2, upper, lower, lash };
}

/* ---------------------------------------------------------------- hair */
function hairGeos(teen = false) {
  // Shell over the skull from a hairline to the crown, thick on top. Run 294: smooth painted surface (no ridges).
  const cols = 48, rows = 14;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const D = Math.PI / 180;
  const line = (a: number) => {
    const aa = Math.abs(a);
    // Forehead high (fringe covers it), down at the temples, over the top of the ears, low at the nape.
    const base = aa < 40 ? 26 + aa * 0.0 + a * 0.05 : aa < 80 ? 24 - (aa - 40) * 0.3 : 12 - 50 * sm(92, 145, aa); // Run 293d: a full nape across the back of the head
    return base - 3 * Math.max(0, Math.cos(a * D * 9));
  };
  const dir = (a: number, e: number) => V(Math.sin(a * D) * Math.cos(e * D), Math.sin(e * D), -Math.cos(a * D) * Math.cos(e * D));
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const a = -180 + (360 * i) / cols;
      const v = j / rows;
      const e0 = line(a);
      const e = e0 + (90 - e0) * (1 - (1 - v) * (1 - v));
      const d = dir(a, e);
      const p = headPoint(d);
      const out = p.clone().sub(HEAD_C).normalize();
      // The fringe (front) keeps a thick rolled edge so it reads as bangs lying over the forehead.
      const fr = gs((a * a) / 1800);
      // Run 293d (Payton: "hair is way too crazy"): a closer cap; the locks lie on it rather than standing off it.
      // Run 294: drop the leftover high-frequency thickness ripple (those thin dark grooves).
      // Run 295: keep the crown almost as thick as mid-head, and add a little extra at the front-top so it doesn't pinch into a V.
      const frontCrown = gs((a * a) / 900) * sm(58, 90, e);
      const thick = 0.005 + fr * 0.008 * (1 - v) + 0.016 * sm(0, 0.35, v) * (1 + 0.25 * sm(40, 85, e)) * (1 - 0.12 * sm(66, 86, e)) + 0.012 * frontCrown;
      p.addScaledVector(out, thick);
      pos.push(p.x, p.y, p.z);
      uv.push(i / cols, v);
    }
  }
  const W = cols + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  shell.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  shell.setIndex(idx);
  shell.computeVertexNormals();
  const nrm = shell.getAttribute("normal");
  for (let j = 0; j <= rows; j++) {
    const a = j * W, b = a + cols;
    const x = nrm.getX(a) + nrm.getX(b), y = nrm.getY(a) + nrm.getY(b), z = nrm.getZ(a) + nrm.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    nrm.setXYZ(a, x / l, y / l, z / l);
    nrm.setXYZ(b, x / l, y / l, z / l);
  }
  // Locks: tousled top locks and nape/side locks (the fringe is the shell's rolled front edge).
  const onHead = (a: number, e: number, lift: number) => {
    const p = headPoint(dir(a, e));
    return p.addScaledVector(p.clone().sub(HEAD_C).normalize(), lift);
  };
  const locks: THREE.BufferGeometry[] = [];
  // Run 293b NEW_HERO (Payton's picture): big, messy, voluminous spiky hair. A wide silhouette well outside the
  // skull: long tapered clumps stick OUT all round (up, sideways, back) at varied lengths and overlap; fringe
  // strands fall over the forehead, a couple between the eyes. Every other clump takes the lighter highlight brown.
  const hiLocks: THREE.BufferGeometry[] = [];
  const jit = (n: number) => Math.sin(n * 12.9898) * 0.5 + Math.sin(n * 4.1414) * 0.5;
  // Run 293d (Payton: "hair is way too crazy"; his picture hero-face.png): tidy, layered short hair. Soft pointed
  // locks LIE ON the head and sweep down over it, tips just lifting off at the edge, so the silhouette is a neat,
  // slightly jagged cap a little bigger than the skull. Bangs fall over the forehead; locks cover the tops of the
  // ears; nothing sticks out sideways or straight up. No split wisps.
  // rootIn (Run 293f): the lock starts as a fine point, for locks whose roots meet others (no blunt root ends).
  // Run 294 (Payton: "all those lines look weird"): a smooth tube, no 3-lobe radius ripples, more sides so shading stays soft.
  const lock = (pts: THREE.Vector3[], r0: number, flat = 0.38, hi = false, rootIn = false) =>
    (hi ? hiLocks : locks).push(sweep(pts, (t) => r0 * (rootIn ? sm(0, 0.3, t) : 1) * (1 - 0.9 * Math.pow(t, 1.4)) + (rootIn ? 0.0006 : 0), { segs: 14, n: 16, flat, capEnd: true, capStart: !rootIn }));
  // A lock that follows the skull from (a0,e0) to (a1,e1), lifting from l0 to l1 off it, bowed outward in the middle.
  const lay = (a0: number, e0: number, a1: number, e1: number, l0: number, l1: number, r0: number, flat: number, hi: boolean, rootIn = false) => {
    const pts = [0, 0.33, 0.66, 1].map((u) => onHead(a0 + (a1 - a0) * u, e0 + (e1 - e0) * u, l0 + (l1 - l0) * u + 0.006 * Math.sin(Math.PI * u)));
    lock(pts, r0, flat, hi, rootIn);
  };
  let n = 0;
  // Top layer: from the crown swirl down the head all round (a soft swirl: each lock turns a little as it falls).
  for (let i = 0; i < 16; i++, n++) {
    const a = -180 + 11 + i * 22.5 + jit(n) * 4; // Run 293f: no crown lock runs straight along Z (the sweep frame twists there)
    // Run 293g: the crown locks running front-to-back (near a=0 / a=180) twist into a spray of slivers (the sweep frame
    // is degenerate along Z); drop them, the cap, the bangs and the neighbouring locks cover that strip.
    if (Math.abs(a) < 25 || Math.abs(a) > 160) continue;
    // Run 293f: crown locks ride ON the (thinner) crown cap and start as a fine point, so they meet in a calm whorl
    // instead of a cluster of half-buried shards.
    const e1 = 50 + jit(n + 1) * 5, l1 = 0.024 + 0.005 * Math.abs(jit(n + 2));
    const pts = [0, 0.33, 0.66, 1].map((u) => onHead(a * 0.3 + (a + 10 - a * 0.3) * u, 80 + (e1 - 80) * u, 0.028 + (l1 + 0.008 - 0.028) * u + 0.006 * Math.sin(Math.PI * u)));
    (i % 2 === 1 ? hiLocks : locks).push(sweep(pts, (t) => 0.03 * sm(0, 0.3, t) * (1 - 0.9 * Math.pow(t, 1.4)) + 0.0006, { segs: 14, n: 16, flat: 0.36, capEnd: true, capStart: false }));
  }
  // Outer layer: from mid-head down to the hairline, tips lifting a touch (the jagged edge of his silhouette).
  for (let i = 0; i < 18; i++, n++) {
    const a = -170 + i * 20 + jit(n) * 4;
    if (Math.abs(a) < 50) continue; // the front is the fringe
    const back = Math.abs(a) > 100;
    // Run 293e: the back locks vary in width, length and lean, so the back isn't a row of even slats.
    const nape = 10 - 44 * sm(92, 145, Math.abs(a)) + (i % 3 === 0 ? 7 : i % 3 === 1 ? -2 : 3) + jit(n + 4) * 3;
    lay(a, 62 + jit(n + 6) * 6, a + jit(n + 3) * (back ? 14 : 8), back ? nape : 14 + jit(n + 4) * 5, 0.016, back ? 0.012 + 0.006 * Math.abs(jit(n + 7)) : 0.022 + 0.006 * Math.abs(jit(n + 5)), back ? 0.024 + 0.01 * Math.abs(jit(n + 8)) : 0.028, 0.36, jit(n + 9) > 0.1, true);
  }
  // Over the ears: a few locks covering the tops of the ears, pointing down.
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 3; i++, n++) {
      const a = sd * (70 + i * 14);
      lay(a, 40, a + sd * 4, 2 - i * 2, 0.016, 0.02, 0.022, 0.34, (i + (sd > 0 ? 1 : 0)) % 2 === 0);
    }
  }
  // Side locks in front of the ears, down past the cheekbone (his picture), lying flat.
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 2; i++, n++) {
      const a = sd * (58 + i * 9);
      lay(a, 44, a + sd * 3, -10 - i * 6, 0.016, 0.016, 0.022, 0.3, (i + (sd > 0 ? 0 : 1)) % 2 === 0);
    }
  }
  // Run 293e (Payton: "a little spikier"): a few soft tapered spikes on the top, crown and sides break the bowl
  // silhouette, lifting up-and-back / outward like the top of his picture. They rise from the cap (roots tucked
  // in), and every tip is swept up-and-back; everything else still lies flat. Replaces the lumpy crown tufts.
  // Each spike is a lock that starts lying on the cap near the crown and peels off it toward the tip, so it reads as
  // hair lifting, not a cone stuck on.
  // Run 293g: no mirrored pair (two big symmetric top spikes read as cat ears from the front). Seven thinner,
  // uneven spikes of different lengths and leans, the tallest a little off-centre, swept mostly up-and-back.
  const SPIKES: [number, number, number, number, number][] = [
    // tip angle round the head (0 = front), tip elevation, tip lift off the cap, base half-width, extra backward sweep
    [18, 72, 0.088, 0.032, 0.05],
    [-38, 62, 0.07, 0.027, 0.018],
    [72, 56, 0.058, 0.025, 0.02],
    [-97, 48, 0.046, 0.025, 0.018],
    [138, 54, 0.062, 0.029, 0.015],
    [-148, 62, 0.068, 0.03, 0.018],
    [176, 42, 0.048, 0.027, 0.015],
  ];
  // Run 293f: each spike is a thick, rounded, curved lock (not a flat ribbon): its root is buried in the cap partway
  // down from the crown so it grows out of the hair, it bows outward, then tapers to a soft point swept up-and-back.
  // Run 297 (Payton: "curl a little, not just straight out, and pointier"): height comes on by mid-length, then the
  // tip hooks back and slightly sideways; a sharper taper to a fine point. Same 7 placements, no mirrored cat-ears.
  SPIKES.forEach(([a, e, lift, r0, bk], k) => {
    lift *= teen ? TEEN_SPIKE_K : 1; // NUM-59: the 15-year-old's longer hair lies flatter
    const s0 = 0.42; // Run 295: start further from the pole so the front crown stays a smooth cap
    const side = a === 0 ? 1 : Math.sign(a);
    const pts = [0, 0.18, 0.36, 0.55, 0.74, 0.88, 1].map((w) => {
      const u = s0 + (1 - s0) * w;
      // A little curl: height mostly on by mid-length, then the tip eases back (and only a little sideways on the sides).
      const l = 0.004 + (lift - 0.004) * (1 - Math.pow(1 - w, 1.4)) + 0.008 * Math.sin(Math.PI * w);
      const back = (0.024 + bk) * (0.4 * w + 0.6 * Math.pow(w, 1.9));
      const sideK = Math.abs(a) < 30 ? 0.2 : 1;
      const yaw = side * sideK * (4 + Math.min(10, Math.abs(a) * 0.03)) * Math.pow(w, 1.85);
      const elev = 84 + (e - 84) * u - 3 * Math.pow(w, 2.5);
      return onHead(a * (0.35 + 0.65 * u) + yaw, elev, l).add(V(0, 0.007 * w * w, back));
    });
    const upN = onHead(a, e, 0).sub(HEAD_C).normalize();
    const R = r0 * 0.85;
    (k % 3 === 0 ? hiLocks : locks).push(sweep(pts, (t) => R * (0.22 + 0.78 * sm(0, 0.2, t)) * Math.pow(1 - Math.pow(t, 1.12), 1.45) + 0.00015, { segs: 22, n: 16, flat: 0.78, capEnd: true, capStart: true, up: upN }));
  });
  // Run 293f: small jagged points along the sides and the lower edge (his picture's ragged hem): short, rounded
  // locks that end in a little outward flick below the hairline.
  for (let i = 0; i < 14; i++, n++) {
    const sd = i % 2 ? 1 : -1;
    const a = sd * (66 + Math.floor(i / 2) * 17 + jit(n) * 5);
    const e1 = line(a) - 5 - 4 * Math.abs(jit(n + 1));
    lay(a, e1 + 22, a + sd * 5, e1, 0.012, 0.022 + 0.01 * Math.abs(jit(n + 2)), 0.017, 0.7, jit(n + 3) > 0.2);
  }
  // Fringe: pointed bangs falling over the forehead from the top, the middle ones a little longer.
  // Run 293d: staggered lengths so the fringe ends in a few soft points, not a straight bowl edge.
  const BANG_E = [22, 14, 19, 11, 15, 4, 12, 9, 16, 13, 22]; // over the brows; one strand between the eyes
  for (let i = 0; i < 11; i++, n++) {
    const a = -50 + i * 10 + jit(n) * 3;
    const swing = (i % 2 ? -1 : 1) * (4 + 4 * Math.abs(jit(n + 5)));
    // Run 295: sit off the cap, staggered lift, roots start lower and more spread so they don't pinch a crease in the front crown.
    const liftK = i % 2 ? 0.005 : 0;
    lay(a * 0.7, 64, a + swing, BANG_E[i]! - (teen ? TEEN_BANG_DROP : 0), 0.028 + liftK, 0.032 + liftK, 0.022, 0.3, false, true);
  }
  // NUM-59 (Kal): the 15-year-old's grown-out hair: locks in front of the ears down to the jaw, a longer layer over
  // and behind the ears, and the nape down over the neck (timeSkip.ts TEEN_HAIR_LOCKS). Roots tucked into the cap.
  if (teen) TEEN_HAIR_LOCKS.forEach((L, k) => lay(L.a0, L.e0, L.a1, L.e1, L.l0, L.l1, L.r, L.front ? 0.3 : 0.34, k % 2 === 0, true));
  return { shell, locks, hiLocks };
}

/* ------------------------------------------------------- NUM-93 sculpted hair styles (Kal t1499u / t1502u) */
// Every style except his own "parted" Hero spikes (untouched) is sculpted on HIS head: the same smooth crown cap as
// the spikes, a full crown of soft locks, bangs framing the forehead (never a bare forehead) and smooth tapered
// swept locks for the sides, back, ponytails and braids (no flat planks).
const HDEG = Math.PI / 180;
const hDir = (a: number, e: number) => V(Math.sin(a * HDEG) * Math.cos(e * HDEG), Math.sin(e * HDEG), -Math.cos(a * HDEG) * Math.cos(e * HDEG));
const onH = (a: number, e: number, l: number) => {
  const p = headPoint(hDir(a, e));
  return p.addScaledVector(p.clone().sub(HEAD_C).normalize(), l);
};
const styleCache = new Map<string, { locks: THREE.BufferGeometry[]; ties: THREE.BufferGeometry[] }>();
export const SCULPTED_STYLES = ["swept", "curly", "crop", "lowpony", "braid", "twins", "long", "pony", "bob"] as const;
export function styleHairGeos(style: string) {
  const hit = styleCache.get(style);
  if (hit) return hit;
  const locks: THREE.BufferGeometry[] = [];
  const ties: THREE.BufferGeometry[] = [];
  const jit = (n: number) => Math.sin(n * 12.9898) * 0.5 + Math.sin(n * 4.1414) * 0.5;
  const tube = (pts: THREE.Vector3[], r0: number, flat = 0.36, rootIn = true, tip = 0.88) =>
    locks.push(sweep(pts, (t) => r0 * (rootIn ? 0.35 + 0.65 * sm(0, 0.25, t) : 1) * (1 - tip * Math.pow(t, 1.5)) + 0.0006, { segs: 16, n: 14, flat, capEnd: true, capStart: true }));
  const lay = (a0: number, e0: number, a1: number, e1: number, l0: number, l1: number, r0: number, flat = 0.36, extra: THREE.Vector3[] = []) => {
    const pts = [0, 0.25, 0.5, 0.75, 1].map((u) => onH(a0 + (a1 - a0) * u, e0 + (e1 - e0) * u, l0 + (l1 - l0) * u + 0.006 * Math.sin(Math.PI * u)));
    tube([...pts, ...extra], r0, flat);
  };
  const tieAt = (p: THREE.Vector3, tilt: number) => {
    const g = new THREE.TorusGeometry(0.02, 0.008, 8, 16);
    g.rotateX(tilt);
    g.translate(p.x, p.y, p.z);
    ties.push(g);
  };
  const braid = (from: THREE.Vector3, n: number, back: number) => {
    for (let k = 0; k < n; k++) {
      const g = new THREE.SphereGeometry(0.02 - k * 0.0012, 12, 10);
      g.scale(1, 1.3, 0.85);
      g.rotateZ((k % 2 ? 1 : -1) * 0.35);
      g.translate(from.x + (k % 2 ? 0.007 : -0.007), from.y - 0.026 - k * 0.03, from.z + back * (0.02 + 0.005 * k));
      locks.push(g);
    }
    const end = V(from.x, from.y - 0.03 - n * 0.03, from.z + back * (0.022 + 0.005 * n));
    tieAt(end, 0.2);
    tube([end, end.clone().add(V(0, -0.025, 0.004 * back)), end.clone().add(V(0, -0.05, 0.006 * back))], 0.014, 0.5, false, 0.8);
  };
  // a full rounded crown for every style
  for (let i = 0; i < 14; i++) {
    const a = -165 + i * 25 + jit(i) * 4;
    if (Math.abs(a) < 20) continue;
    lay(a * 0.3, 82, a, 52, 0.024, 0.026, 0.03, 0.34);
  }
  const bang = (n: number, spread: number, endE: (i: number) => number, swing: number, part = 0) => {
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0.5 : i / (n - 1);
      const a = -spread + 2 * spread * u;
      const sd = a === 0 ? 1 : Math.sign(a);
      lay(a * 0.6 + (part ? sd * 6 : 0), 66, a + swing + (part ? sd * part : 0), endE(i), 0.026, 0.03, 0.022, 0.3);
    }
  };
  const sides = (endE: (a: number) => number, l1 = 0.02, r0 = 0.026, extra?: (a: number) => THREE.Vector3[]) => {
    for (let i = 0; i < 16; i++) {
      const a = -170 + i * 22.5 + jit(i + 30) * 3;
      if (Math.abs(a) < 48) continue;
      lay(a, 60, a + jit(i) * 5, endE(a), 0.018, l1, r0, 0.36, extra ? extra(a) : []);
    }
  };
  const gather = (tgt: (a: number) => [number, number], fromE = 60) => {
    for (let i = 0; i < 14; i++) {
      const a = -165 + (i * 330) / 13;
      if (Math.abs(a) < 50) continue;
      const [ta, te] = tgt(a);
      lay(a, fromE, ta, te, 0.018, 0.014, 0.026, 0.36);
    }
  };
  const down = (a: number, e: number, l: number, drop: number, flare: number) => {
    const p = onH(a, e, l);
    const o = p.clone().sub(HEAD_C).setY(0).normalize();
    return [p.clone().add(V(0, -drop * 0.5, 0)).addScaledVector(o, flare * 0.5), p.clone().add(V(0, -drop, 0)).addScaledVector(o, flare)];
  };
  switch (style) {
    case "swept":
      bang(9, 50, (i) => 12 + i * 1.5, 16);
      sides((a) => (Math.abs(a) > 100 ? -18 : 8));
      break;
    case "crop":
      bang(9, 46, (i) => 22 + (i % 2) * 3, 4);
      sides((a) => (Math.abs(a) > 100 ? -4 : 16), 0.014, 0.022);
      break;
    case "curly":
      bang(9, 48, (i) => 16 + (i % 3) * 3, 0);
      sides((a) => (Math.abs(a) > 100 ? -14 : 6), 0.024, 0.028);
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 12; i++) {
          const a = -180 + i * 30 + j * 12 + jit(i * 7 + j) * 5;
          const e = 24 + j * 16;
          if (Math.abs(a) < 40 && e < 40) continue;
          tube([onH(a, e + 8, 0.022), onH(a + 8, e + 2, 0.04), onH(a + 4, e - 6, 0.042), onH(a - 4, e - 3, 0.03)], 0.016, 0.7, true, 0.6);
        }
      for (let i = 0; i < 7; i++) {
        const a = -36 + i * 12;
        tube([onH(a, 30, 0.026), onH(a + 5, 22, 0.036), onH(a + 2, 15, 0.034), onH(a - 3, 18, 0.026)], 0.014, 0.7, true, 0.6);
      }
      break;
    case "lowpony":
    case "braid": {
      bang(8, 44, (i) => 14 + Math.abs(i - 3.5) * 1.6, 0, 14);
      gather((a) => [Math.sign(a) * (168 + 10 * (Math.abs(a) / 180)), -30]);
      const tie = onH(180, -34, 0.022);
      tieAt(tie, 0.6);
      if (style === "lowpony") tube([tie, tie.clone().add(V(0, -0.03, 0.035)), tie.clone().add(V(0, -0.09, 0.05)), tie.clone().add(V(0, -0.16, 0.045)), tie.clone().add(V(0, -0.21, 0.03))], 0.03, 0.75, false, 0.85);
      else braid(tie, 6, 1);
      break;
    }
    case "twins": {
      bang(8, 44, (i) => 14 + Math.abs(i - 3.5) * 1.6, 0, 14);
      gather((a) => [Math.sign(a) * 112, -18]);
      for (const sd of [-1, 1]) {
        const tie = onH(sd * 112, -22, 0.022);
        tieAt(tie, 0.3);
        braid(tie, 5, 0.6);
      }
      break;
    }
    case "long":
      bang(9, 46, (i) => 13 + (i % 2) * 3, 0, 8);
      sides(() => -38, 0.024, 0.028, (a) => down(a, -38, 0.024, 0.17, 0.02));
      for (const sd of [-1, 1]) lay(sd * 48, 50, sd * 54, -50, 0.02, 0.022, 0.024, 0.34, down(sd * 54, -50, 0.022, 0.1, 0.01));
      break;
    case "pony": {
      bang(9, 46, (i) => 14 + (i % 2) * 3, 0);
      gather((a) => [Math.sign(a) * 170, 36], 4);
      const tie = onH(180, 40, 0.024);
      tieAt(tie, -0.6);
      tube([tie, tie.clone().add(V(0, 0.035, 0.045)), tie.clone().add(V(0, 0.01, 0.1)), tie.clone().add(V(0, -0.07, 0.125)), tie.clone().add(V(0, -0.16, 0.11)), tie.clone().add(V(0, -0.23, 0.08))], 0.034, 0.75, false, 0.85);
      break;
    }
    case "bob":
      bang(11, 54, (i) => 15 + (i % 2) * 2, 0);
      sides(() => -42, 0.026, 0.03, (a) => {
        const e = onH(a, -42, 0.026);
        return [e.clone().add(V(0, -0.03, 0)).addScaledVector(HEAD_C.clone().sub(e).setY(0).normalize(), 0.012)];
      });
      for (const sd of [-1, 1]) lay(sd * 46, 50, sd * 52, -40, 0.022, 0.026, 0.026, 0.34);
      break;
    default:
      bang(9, 48, (i) => 14 + (i % 2) * 3, 0);
      sides((a) => (Math.abs(a) > 100 ? -16 : 6));
  }
  const out = { locks, ties };
  styleCache.set(style, out);
  return out;
}
function StyleHair({ shell, style, shellMat, lockMat }: { shell: THREE.BufferGeometry; style: string; shellMat: THREE.Material; lockMat: THREE.Material }) {
  const geo = useMemo(() => styleHairGeos(style), [style]);
  return (
    <group name={"nhStyleHair-" + style}>
      <mesh geometry={shell} material={shellMat} castShadow renderOrder={0} />
      {geo.locks.map((g, i) => (
        <mesh key={i} geometry={g} material={lockMat} castShadow renderOrder={1} />
      ))}
      {geo.ties.map((g, i) => (
        <mesh key={"t" + i} geometry={g} material={leather("#7a3a2a")} />
      ))}
    </group>
  );
}

/** Hip height (proposal units). Run 379 (Payton): torso a little longer (~8%), legs a tiny bit shorter (~3.5%);
 *  TORSO_K keeps the neck top at ≈1.29 so overall height (head, camera, collision) stays the same. Was LEG_K 1.05. */
export const HIP_Y = 0.84;
/** Run 424 SHORT_LEGS (Payton 12/8: "make our characters' legs a tiny bit shorter"): ~8% shorter than 1.013, so the
 *  look is a bit chunkier / storybook. Villagers on the folk rig import LEG_K, so they get the same ratio. */
export const LEG_K = 0.932;
/** Torso + arms height share. Run 424: pinned at the Run 379 value (was (1.29 − 0.84·LEG_K) / (1.29 − 0.84)) so the
 *  shorter legs do NOT stretch the torso; torso and head keep their size, the whole body just sits a little lower. */
export const TORSO_K = 0.9757333333333335;
/** How far the hips (and so the whole upper body in torso space) dropped from the Run 379 legs (LEG_K 1.013).
 *  The head, face and hair live in head space (fixed pivot 1.3), so they are lowered by this much to stay on the neck. */
export const UPPER_DROP = HIP_Y * (LEG_K - 1.013);

/* ---------------------------------------------------------------- body pieces */
function bodyGeos(straight = false) {
  const neck = lath([[0.001, 1.335], [0.036, 1.33], [0.037, 1.29], [0.04, 1.25], [0.05, 1.22], [0.001, 1.2]], 18, { sz: 0.9 }); // Run 293b: slimmer
  // Shirt torso: tucked into the overalls waist, no hanging hem. Smooth, higher segment count (clean edges).
  const torso = lath([[0.001, 1.27], [0.046, 1.266], [0.078, 1.248], [0.112, 1.22], [0.142, 1.165], [0.162, 1.1], [0.162, 1.04], [0.142, 0.97], [0.138, 0.91], [0.134, 0.865], [0.001, 0.85]], 36, { sz: 0.68 });
  const collar = sweep(Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return V(Math.sin(a) * 0.056, 1.268 - 0.012 * Math.max(0, -Math.cos(a)), Math.cos(a) * 0.048 + 0.002);
  }), () => 0.009, { closed: true, segs: 24, n: 8, flat: 0.6, up: V(0, 1, 0) });
  // Overalls: one denim-brown garment — a tall bib that covers most of the chest, waistband, thicker straps with buckles, and pant legs that split at a visible crotch.
  // Bib: a wide, tall rounded panel from just under the collar down to the waist.
  const bib = sweep(
    [V(0, 1.248, -0.096), V(0, 1.18, -0.112), V(0, 1.06, -0.114), V(0, 0.96, -0.110), V(0, 0.915, -0.106), V(0, 0.872, -0.102)], // Hugs shirt closely (~1 cm), tucked under belt
    (t) => 0.016 + 0.003 * t,
    { segs: 20, n: 22, flat: 6.6, capStart: true, capEnd: true, up: V(1, 0, 0) },
  );
  // A front pocket on the bib, large enough to read at a glance.
  // NUM-167: moved forward so the pocket outline sits on the bib's outward front face (was hidden inside it).
  const bibPocket = sweep(
    [V(0, 1.12, -0.136), V(0, 1.05, -0.134), V(0, 0.99, -0.126)],
    () => 0.009,
    { segs: 12, n: 16, flat: 6.8, capStart: true, capEnd: true, up: V(1, 0, 0) },
  );
  // Waistband: smooth, closed, meeting the bib and the pant tops.
  const waistband = sweep(Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return V(Math.sin(a) * 0.148, 0.905 - 0.006 * Math.cos(a), Math.cos(a) * 0.095);
  }), () => 0.028, { closed: true, segs: 48, n: 12, flat: 0.42, up: V(0, 1, 0) });
  // Shoulder straps: bib top corners, over the shoulders, down to the back of the waistband.
  const ovStrap = [-1, 1].map((sd) => sweep(
    [V(sd * 0.078, 1.22, -0.112), V(sd * 0.082, 1.25, -0.068), V(sd * 0.08, 1.280, 0.0), V(sd * 0.074, 1.24, 0.074), V(sd * 0.06, 1.08, 0.114), V(sd * 0.05, 0.92, 0.102)],
    () => 0.015,
    { segs: 28, n: 12, flat: 0.38, capStart: true, capEnd: true, up: V(0, 0, 1) },
  ));
  // A short back joiner between the straps (classic overalls).
  const strapJoin = sweep([V(-0.056, 1.06, 0.116), V(0, 1.065, 0.119), V(0.056, 1.06, 0.116)], () => 0.01, { segs: 10, n: 10, flat: 0.38, capStart: true, capEnd: true, up: V(0, 1, 0) });
  // Small brass buckles on the bib, where each strap lands.
  const strapBuckle = [-1, 1].map((sd) => {
    const s = new THREE.Shape();
    const bw = 0.013, bh = 0.0095, br = 0.0026;
    s.moveTo(-bw + br, -bh);
    s.lineTo(bw - br, -bh);
    s.quadraticCurveTo(bw, -bh, bw, -bh + br);
    s.lineTo(bw, bh - br);
    s.quadraticCurveTo(bw, bh, bw - br, bh);
    s.lineTo(-bw + br, bh);
    s.quadraticCurveTo(-bw, bh, -bw, bh - br);
    s.lineTo(-bw, -bh + br);
    s.quadraticCurveTo(-bw, -bh, -bw + br, -bh);
    const hole = new THREE.Path();
    hole.moveTo(-0.006, -0.004);
    hole.lineTo(0.006, -0.004);
    hole.lineTo(0.006, 0.004);
    hole.lineTo(-0.006, 0.004);
    hole.lineTo(-0.006, -0.004);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.0032, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.001, bevelSegments: 2, curveSegments: 5 });
    g.rotateX(-0.18);
    g.translate(sd * 0.078, 1.222, -0.122);
    g.computeVertexNormals();
    return g;
  });
  // Tiny rounded buttons (lathe, not a sphere) under each buckle.
  const strapBtn = [-1, 1].map((sd) => {
    const g = lath([[0.001, 0.0028], [0.0055, 0.0022], [0.0062, 0], [0.0055, -0.0022], [0.001, -0.0028]], 14);
    g.rotateX(Math.PI / 2);
    g.translate(sd * 0.078, 1.198, -0.120);
    return g;
  });
  // Belt round the waist over the overalls, with a buckle; a satchel strap from the right shoulder to the left hip.
  const belt = sweep(Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return V(Math.sin(a) * 0.152, 0.9 - 0.008 * Math.cos(a), Math.cos(a) * 0.099);
  }), () => 0.013, { closed: true, segs: 40, n: 8, flat: 0.36, up: V(0, 1, 0) });
  // NUM-93 (Kal t1505u): the front run rides OUT over the bib and pocket (z -0.146 / -0.143), never through them.
  const strap = sweep([V(0.12, 1.24, -0.065), V(0.05, 1.12, -0.136), V(-0.07, 0.98, -0.131), V(-0.158, 0.9, -0.045), V(-0.136, 0.95, 0.075), V(0.03, 1.12, 0.113), V(0.12, 1.24, 0.055)], () => 0.012, { closed: true, segs: 50, n: 6, flat: 0.25, up: V(0, 0, 1) });
  const buckleShape = new THREE.Shape();
  const bw = 0.024, bh = 0.02, br = 0.006;
  buckleShape.moveTo(-bw + br, -bh);
  buckleShape.lineTo(bw - br, -bh);
  buckleShape.quadraticCurveTo(bw, -bh, bw, -bh + br);
  buckleShape.lineTo(bw, bh - br);
  buckleShape.quadraticCurveTo(bw, bh, bw - br, bh);
  buckleShape.lineTo(-bw + br, bh);
  buckleShape.quadraticCurveTo(-bw, bh, -bw, bh - br);
  buckleShape.lineTo(-bw, -bh + br);
  buckleShape.quadraticCurveTo(-bw, -bh, -bw + br, -bh);
  const hole = new THREE.Path();
  hole.moveTo(-0.014, -0.011);
  hole.lineTo(0.014, -0.011);
  hole.lineTo(0.014, 0.011);
  hole.lineTo(-0.014, 0.011);
  hole.lineTo(-0.014, -0.011);
  buckleShape.holes.push(hole);
  const buckle = new THREE.ExtrudeGeometry(buckleShape, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0018, bevelSegments: 2, curveSegments: 4 });
  buckle.translate(0, 0.9, -0.134); // NUM-167: sits on the bib front (was buried behind the outward face)
  buckle.computeVertexNormals();
  // Drawstring pouch on the right hip.
  const pouch = lath([[0.004, 0.9], [0.018, 0.895], [0.022, 0.885], [0.02, 0.875], [0.034, 0.85], [0.038, 0.82], [0.03, 0.8], [0.001, 0.795]], 16, { sz: 0.7, ripple: (th, y) => 0.002 * Math.sin(th * 7) * sm(0.88, 0.84, y) });
  pouch.translate(0.15, 0, -0.05);
  // A visible crotch gusset so the pant legs read as two separate legs (front and back).
  const crotchF = sweep([V(-0.045, 0.885, -0.014), V(-0.016, 0.835, -0.028), V(0, 0.81, -0.026), V(0.016, 0.835, -0.028), V(0.045, 0.885, -0.014)], () => 0.018, { segs: 16, n: 14, capStart: true, capEnd: true, up: V(0, 0, 1) });
  const crotchB = sweep([V(-0.045, 0.885, 0.014), V(-0.016, 0.835, 0.028), V(0, 0.81, 0.026), V(0.016, 0.835, 0.028), V(0.045, 0.885, 0.014)], () => 0.016, { segs: 16, n: 14, capStart: true, capEnd: true, up: V(0, 0, 1) });
  // NUM-178: a seat / pelvis in torso space. It rises into the waistband and shirt hem and spreads out and down
  // into both thighs, so the hips stay joined when the leg-length pick or a walk bob lifts the body off the gusset.
  // NUM-178 smooth: the old pelvis narrowed to a point at y 0.705, and that point (with the crotch gussets) hung
  // between the legs as a V. The bottom is now a short, flat, rounded seat that the tops of both trouser legs overlap.
  const pelvis = lath([[0.001, 0.945], [0.06, 0.938], [0.1, 0.915], [0.118, 0.875], [0.12, 0.83], [0.108, 0.8], [0.1, 0.786], [0.075, 0.778], [0.001, 0.775]], 28, { sz: 0.66 });
  // Arms: cream shirt sleeve from shoulder to wrist (no tunic cap — those had jagged dark edges), bracer on the forearm.
  const arm = (sd: number) => {
    const sh = V(sd * 0.188, 1.19, 0.0);
    // NUM-178: rounded shoulder ball centred on the shoulder joint, sunk into the chest and the sleeve top, so the
    // sleeve stays joined to the torso when the arm lifts or swings out.
    const shoulder = new THREE.SphereGeometry(0.046, 20, 14);
    shoulder.scale(1, 1.0, 0.86);
    // Stretch only the inward half toward the chest, so the ball sinks into the torso without bulging outward.
    {
      const pos = shoulder.getAttribute("position") as THREE.BufferAttribute;
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k);
        if (x * sd < 0) pos.setX(k, x * 1.6);
      }
      shoulder.computeVertexNormals();
    }
    // Run 293: relaxed, softly bent elbows (was straight down: el z 0.012, wr 0.72 / z -0.03).
    // Rigged (straight): the arm hangs straight down at rest and the animation bends it, like the live hero's anchors.
    // Run 304: a little longer so, after the shorter torso squash, the hands still hang a bit past the waist.
    const el = straight ? V(sd * 0.2, 0.92, 0.004) : V(sd * 0.218, 0.92, 0.03);
    const wr = straight ? V(sd * 0.192, 0.68, -0.004) : V(sd * 0.226, 0.68, -0.068);
    // Sleeve grows out of the shoulder with a sloped, rounded head (not a separate ball or a boxy pad).
    // The top of the sweep is pre-stretched in Y so the torso squash keeps a visible slope.
    const upper = sweep(
      [V(sd * 0.10, 1.228, 0), V(sd * 0.142, 1.215, 0), V(sd * 0.175, 1.195, 0), sh, el],
      // NUM-89 Run 552 SLEEVE_SEAM (Kal t1496u): a touch fuller where the sleeve grows out of the shoulder so it overlaps
      // the shirt instead of showing a seam line when the arm swings.
      (t, th) => (0.034 - 0.008 * t + 0.0035 * (1 - sm(0, 0.3, t))) * (1 + 0.024 * Math.sin(th * 3 + t * 9) * sm(0.55, 1, t)),
      { segs: 20, n: 18, capStart: false, up: V(0, 0, 1) },
    );
    {
      const pos = upper.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y > 1.16) pos.setY(i, 1.16 + (y - 1.16) / TORSO_K);
      }
      upper.computeVertexNormals();
    }
    const sleeveCap = upper;
    // NUM-178 smooth: skin weights so the upper sleeve bends between the torso and the arm instead of turning
    // rigidly with the arm (the separate shoulder ball is no longer drawn). The sleeve root stays on the torso and
    // the upper arm follows the arm; in between three helper bones
    // (a quarter, half and three quarters of the arm's turn) share the turn, so the shoulder keeps its thickness
    // when the arm lifts. Each vertex blends only the two bones either side of it on that chain.
    if (straight) {
      const pos = upper.getAttribute("position") as THREE.BufferAttribute;
      const si = new Uint16Array(pos.count * 4), sw = new Float32Array(pos.count * 4);
      const chain = [0, 2, 3, 4, 1]; // torso, helpers 1/4, 1/2, 3/4, arm
      for (let k = 0; k < pos.count; k++) {
        // The shoulder head is a sloped sweep, so one ring spans a wide range of t and its vertices would follow
        // different bones and fold. Weight by ring instead (18 vertices per ring, 21 rings): the first ring stays
        // on the torso and the sleeve is fully on the arm from ring 8 (t about 0.18) on.
        const ring = Math.floor(k / 18) / 20;
        const u = Math.max(0, Math.min(1, ring / 0.4)) * 4;
        const seg = Math.min(3, Math.floor(u)), f = u - seg;
        si[k * 4] = chain[seg]!; si[k * 4 + 1] = chain[seg + 1]!;
        sw[k * 4] = 1 - f; sw[k * 4 + 1] = f;
      }
      upper.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
      upper.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
    }
    const fore = sweep([el.clone().add(V(0, 0.03, -0.004)), el, wr], (t, th) => (0.04 - 0.008 * t) * (1 + 0.05 * Math.sin(th * 2 + t * 14) * sm(0.0, 0.3, t) * (1 - sm(0.3, 0.5, t))), { segs: 18, n: 16, capStart: true, capEnd: true, up: V(0, 0, 1) }); // NUM-178: closed ends
    const bracer = sweep([el.clone().lerp(wr, 0.42), el.clone().lerp(wr, 1.07)], (t) => 0.043 - 0.005 * t + 0.002 * Math.exp(-((t - 0.05) ** 2) / 0.003) + 0.002 * Math.exp(-((t - 0.95) ** 2) / 0.003), { segs: 8, n: 16, capStart: true, capEnd: true, up: V(0, 0, 1) }); // NUM-178: closed ends
    // Unused: kept so the rig's empty CapPart joint type stays stable.
    const cap = sleeveCap;
    return { upper, fore, bracer, cap, sleeveCap, shoulder, sh, el, wr };
  };
  // Legs: two clearly separate brown overall legs from hip to ankle; a little more space at the inseam.
  const leg = (sd: number) => {
    const hip = V(sd * 0.095, 0.84, 0.0);
    const knee = V(sd * 0.092, 0.45, -0.012);
    const ank = V(sd * 0.094, 0.11, 0.004);
    // Run 293 (Payton picked the brown work trousers, top-left of his pants sheet): sturdy brown trousers, a little
    // loose, with soft folds at the hip, a knee bend and bunching where they tuck into the boot tops.
    const tr = (t: number, th: number) => {
      const base = 0.07 - 0.024 * t + 0.003 * Math.exp(-((t - 0.52) ** 2) / 0.018);
      const folds = 0.016 * Math.sin(th * 3 + t * 30) * Math.exp(-((t - 0.52) ** 2) / 0.016) + 0.03 * Math.sin(th * 5 + t * 40) * sm(0.7, 0.85, t) + 0.012 * Math.sin(th * 2 + t * 7);
      return base * (1 + folds);
    };
    // Run 293c: two pieces so the knee can bend when rigged: hip to just past the knee, and the knee to the boot.
    // Raised a little into the waistband so the skirt is gone and the legs start at the waist.
    const trousers = sweep([hip.clone().add(V(0, 0.042, 0)), hip, hip.clone().lerp(knee, 0.5), knee, knee.clone().lerp(ank, 0.12)], (t, th) => tr(t * 0.56, th) * (1 - 0.16 * sm(0.75, 1, t)), { segs: 24, n: 20, capStart: true, capEnd: false, up: V(0, 0, 1) });
    const trousersLo = sweep([knee.clone().lerp(hip, 0.14), knee, knee.clone().lerp(ank, 0.5), ank], (t, th) => tr(0.44 + t * 0.56, th) * (1 - 0.04 * (1 - t)), { segs: 20, n: 20, capStart: false, up: V(0, 0, 1) });
    // NUM-167: with outward winding the trouser leg is drawn in front of the boot, and its folds (radius up to
    // 0.07) poke through the shaft (about 0.046-0.05) and the cuff. Below the cuff top, pull every trouser vertex
    // inside the boot axis so the boot shows all round; above the cuff the loose leg stays as it was.
    {
      const pos = trousersLo.getAttribute("position") as THREE.BufferAttribute;
      const top = 0.376, blend = 0.014, inside = 0.039;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y >= top) continue;
        const dx = pos.getX(i) - ank.x, dz = pos.getZ(i) - ank.z;
        const rr = Math.hypot(dx, dz);
        if (rr <= inside) continue;
        const k = Math.min(1, (top - y) / blend);
        const target = rr + (inside - rr) * k;
        pos.setX(i, ank.x + (dx * target) / rr);
        pos.setZ(i, ank.z + (dz * target) / rr);
      }
      trousersLo.computeVertexNormals();
    }
    // NUM-167: the lower trouser is an open tube that starts above the knee. When the knee bends, that flat rim
    // swings out in front of the thigh as a hard square corner. Draw the part above the knee in toward the joint
    // and down toward it, so the end rounds off and stays inside the thigh at every bend.
    {
      const pos = trousersLo.getAttribute("position") as THREE.BufferAttribute;
      const kneeY = knee.y;
      let topY = kneeY;
      for (let i = 0; i < pos.count; i++) topY = Math.max(topY, pos.getY(i));
      const span = Math.max(1e-4, topY - kneeY);
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y <= kneeY) continue;
        const u = Math.min(1, (y - kneeY) / span);
        const pull = u * u;
        const dx = pos.getX(i) - knee.x, dz = pos.getZ(i) - knee.z;
        pos.setX(i, knee.x + dx * (1 - 0.78 * pull));
        pos.setZ(i, knee.z + dz * (1 - 0.78 * pull));
        pos.setY(i, kneeY + (y - kneeY) * (1 - 0.42 * pull));
      }
      trousersLo.computeVertexNormals();
    }
    const kneeCap = new THREE.SphereGeometry(0.058, 16, 12);
    kneeCap.translate(knee.x, knee.y, knee.z);
    const shaft = lath([[0.05, 0.36], [0.049, 0.3], [0.046, 0.2], [0.048, 0.1], [0.05, 0.05], [0.001, 0.04]], 18, { ripple: (th, y) => 0.0025 * Math.sin(th * 5 + y * 40) * sm(0.32, 0.18, y) });
    shaft.translate(ank.x, 0, ank.z);
    // NUM-89 Run 552 BOOT_RIM (Kal t1489u): the turned-down cuff's top is closed by an inner lip down to the trouser
    // leg (it was an open hollow rim you could see into from above).
    const cuff = lath([[0.034, 0.371], [0.046, 0.374], [0.054, 0.375], [0.058, 0.35], [0.057, 0.318], [0.052, 0.312], [0.049, 0.34]], 18);
    cuff.translate(ank.x, 0, ank.z);
    const foot = sweep([V(ank.x, 0.048, ank.z + 0.042), V(ank.x, 0.05, ank.z - 0.02), V(ank.x + sd * 0.004, 0.038, ank.z - 0.1), V(ank.x + sd * 0.006, 0.03, ank.z - 0.13)], (t) => 0.046 - 0.012 * t * t, { segs: 14, n: 14, flat: 0.62, capEnd: true, capStart: true, up: V(0, 1, 0) });
    const sole = sweep([V(ank.x, 0.014, ank.z + 0.046), V(ank.x + sd * 0.004, 0.012, ank.z - 0.06), V(ank.x + sd * 0.006, 0.012, ank.z - 0.142)], (t) => 0.044 - 0.006 * t, { segs: 10, n: 12, flat: 0.28, capEnd: true, capStart: true, up: V(0, 1, 0) });
    // Run 320 (Payton): a ton of black criss-cross X laces up the front of each boot, ankle to cuff, with small eyelets.
    const laceY0 = 0.108, laceY1 = 0.306, laceRows = 9, laceR = 0.0048, laceEyeR = 0.0525, laceHalf = 0.4;
    const eyeAt = (row: number, side: number) => {
      const y = laceY0 + (laceY1 - laceY0) * (row / (laceRows - 1));
      const a = side * laceHalf;
      return V(ank.x + Math.sin(a) * laceEyeR, y, ank.z - Math.cos(a) * laceEyeR);
    };
    const laceSegs: THREE.BufferGeometry[] = [];
    const eyeSegs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < laceRows; i++) {
      for (const side of [-1, 1]) {
        const pt = eyeAt(i, side);
        const g = lath([[0.001, -0.0017], [0.0046, -0.0017], [0.0062, 0], [0.0046, 0.0017], [0.001, 0.0017]], 10);
        const outward = V(pt.x - ank.x, 0, pt.z - ank.z).normalize();
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), outward));
        g.translate(pt.x, pt.y, pt.z);
        eyeSegs.push(g);
      }
    }
    for (let i = 0; i < laceRows - 1; i++) {
      laceSegs.push(sweep([eyeAt(i, -1), eyeAt(i + 1, 1)], () => laceR, { segs: 6, n: 7, capStart: true, capEnd: true }));
      laceSegs.push(sweep([eyeAt(i, 1), eyeAt(i + 1, -1)], () => laceR, { segs: 6, n: 7, capStart: true, capEnd: true }));
    }
    laceSegs.push(sweep([eyeAt(laceRows - 1, -1), eyeAt(laceRows - 1, 1)], () => laceR, { segs: 4, n: 7, capStart: true, capEnd: true }));
    const tongue = sweep(
      [V(ank.x, laceY0 - 0.012, ank.z - 0.048), V(ank.x, (laceY0 + laceY1) * 0.5, ank.z - 0.050), V(ank.x, laceY1 + 0.008, ank.z - 0.048)],
      () => 0.009,
      { segs: 10, n: 8, flat: 0.32, capStart: true, capEnd: true, up: V(0, 1, 0) },
    );
    const laces = mergeGeos(laceSegs);
    const eyelets = mergeGeos(eyeSegs);
    return { trousers, trousersLo, kneeCap, shaft, cuff, foot, sole, tongue, laces, eyelets, hip, knee, ank };
  };
  return { neck, torso, bib, bibPocket, waistband, ovStrap, strapJoin, strapBuckle, strapBtn, collar, belt, strap, buckle, pouch, crotchF, crotchB, pelvis, arms: [arm(-1), arm(1)], legs: [leg(-1), leg(1)] };

}

function earGeo() {
  // Run 293 (Payton: "not pointy ears"): a plain rounded human ear, round on top, soft lobe.
  // Run 293c: soft form: a thin, well-rounded base, a rolled rim (helix) curling round the top and back, and a
  // warmer, darker bowl inside so the ear reads as shaded rather than a flat cut-out.
  const s = new THREE.Shape();
  s.moveTo(0, 0.018);
  s.bezierCurveTo(0.008, 0.024, 0.017, 0.018, 0.017, 0.004);
  s.bezierCurveTo(0.017, -0.01, 0.01, -0.024, 0.002, -0.022);
  s.bezierCurveTo(-0.004, -0.012, -0.004, 0.008, 0, 0.018);
  const body = new THREE.ExtrudeGeometry(s, { depth: 0.0052, bevelEnabled: true, bevelThickness: 0.0042, bevelSize: 0.0028, bevelSegments: 5, curveSegments: 16 } /* Run 293c: thicker so it reads from the side */);
  body.computeVertexNormals();
  // Inner bowl: a smaller copy of the outline, set just proud of the face side and pressed in at the middle.
  const inner = new THREE.ShapeGeometry(s, 16);
  {
    const p = inner.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * 0.62 + 0.0034;
      const y = p.getY(i) * 0.6 - 0.0012;
      p.setXYZ(i, x, y, 0.0098 - 0.0016 * Math.exp(-((x - 0.009) ** 2 + y * y) / 0.00006));
    }
    inner.computeVertexNormals();
  }
  // Helix rim: from the front top, over the top and down the back to the lobe.
  const rimPts = Array.from({ length: 9 }, (_, i) => {
    const u = i / 8;
    const a = Math.PI * (0.62 - 1.12 * u);
    return V(0.0085 + Math.cos(a) * 0.0078 * (1 - 0.15 * u), 0.002 + Math.sin(a) * 0.0175 * (1 - 0.1 * u), 0.0092);
  });
  const rim = sweep(rimPts, (t) => 0.0032 * (1 - 0.45 * t * t) + 0.0005, { segs: 24, n: 10, capEnd: true, capStart: true, up: V(0, 0, 1) });
  return { body, inner, rim };
}

const KIT_NONE = { arms: [], legs: [] };
/** Run 422 FOLK_RIG: the hero's shared sculpted parts (head, ears, hands, body) for the villager builder (folkRig.tsx). */
export function heroGeos() {
  return (GEOS ??= build());
}
let GEOS: ReturnType<typeof build> | null = null;
function build() {
  return { head: headGeoPro(), eyeCard: eyeCardGeo(), browCard: browCardGeo(), hair: hairGeos(), hairTeen: hairGeos(true), body: bodyGeos(), bodyRig: bodyGeos(true), ear: earGeo(), heroEar: heroEarGeo(C.skin), hand: [handGeo(-1, true, true), handGeo(1, true, true)] as const, nail: [handNailGeo(-1, true), handNailGeo(1, true)] as const, fist: [handGeo(-1, true, true, true), handGeo(1, true, true, true)] as const, fistNail: [handNailGeo(-1, true, true), handNailGeo(1, true, true)] as const, mudra: [handGeo(-1, true, true, false, true), handGeo(1, true, true, false, true)] as const, mudraNail: [handNailGeo(-1, true, false, true), handNailGeo(1, true, false, true)] as const, cuff: lath([[0.001, 0.09], [0.03, 0.09], [0.033, 0.084], [0.033, 0.03], [0.031, 0.012], [0.027, 0.006], [0.001, 0.006]], 20, { sz: 0.82, ripple: (th, y) => 0.0012 * Math.sin(th * 6 + y * 80) }) };
}

export const HEAD_K = 1.2; // Run 293b: head a bit bigger again (was 1.12)
export const HEAD_PIVOT_Y = 1.3;

/** Proposal-space point → where it lands after the torso squash (Payton: shorter body). */
export const torsoPt = (p: THREE.Vector3) => V(p.x, HIP_Y * LEG_K + (p.y - HIP_Y) * TORSO_K, p.z);
export const legPt = (p: THREE.Vector3) => V(p.x, p.y * LEG_K, p.z);
type Geos = ReturnType<typeof build>;
type Body = Geos["body"];

/* ---------------------------------------------------------------- NUM-57 expressions: mouth shapes */
/** Lip-line centre height (head space): the Run 293 calm straight mouth. */
const MOUTH_Y = HEAD_C.y - 0.6 * HEAD_R.y;
type LipShape = { w: number; f: (u: number) => number };
/** Lip line shapes (same sweep topology, so they morph): neutral, smile, frown, narrow (top of an "o"), wide flat. */
export const LIP_SHAPES: LipShape[] = [
  { w: 0.024, f: (u) => -u * u * 0.002 },
  { w: 0.028, f: (u) => u * u * 0.016 - 0.0012 },
  { w: 0.022, f: (u) => -u * u * 0.014 + 0.0008 },
  { w: 0.011, f: (u) => 0.0009 - u * u * 0.008 },
  { w: 0.03, f: (u) => 0.0006 - u * u * 0.003 },
];
function lipGeo(sh: LipShape) {
  return sweep(
    Array.from({ length: 9 }, (_, i) => {
      const u = i / 8 - 0.5;
      return faceAt(u * sh.w, MOUTH_Y + sh.f(u)).add(V(0, 0, -0.0009));
    }),
    (t) => 0.0005 + 0.0007 * Math.sin(Math.PI * t),
    { segs: 12, n: 6, flat: 0.5, capEnd: true, capStart: true },
  );
}
/** Open-mouth shapes, each a lens between a top and a bottom curve over x in [-hw, hw] (xn = x / hw):
 *  closed sliver (base), round "o", open smile (top follows the smile line), clenched wide grimace. */
type OpenShape = { hw: number; top: (xn: number) => number; depth: (xn: number) => number };
const circ = (xn: number) => Math.sqrt(Math.max(0, 1 - xn * xn));
export const OPEN_SHAPES: OpenShape[] = [
  { hw: 0.006, top: () => MOUTH_Y - 0.0002, depth: (xn) => 0.0002 * circ(xn) },
  { hw: 0.0062, top: (xn) => MOUTH_Y + 0.0009 - 0.0002 - (0.0124 * (1 - circ(xn))) / 2, depth: (xn) => 0.0124 * circ(xn) },
  { hw: 0.0118, top: (xn) => MOUTH_Y + 0.016 * ((xn * 0.0118) / 0.028) ** 2 - 0.0016, depth: (xn) => 0.0084 * circ(xn) },
  { hw: 0.0135, top: (xn) => MOUTH_Y + 0.0003 - 0.0005 * xn * xn, depth: (xn) => 0.0052 * Math.sqrt(Math.max(0, 1 - xn ** 4)) },
];
const OPEN_RINGS = 4;
const OPEN_SEGS = 20;
function openGeo(sh: OpenShape, colors: boolean) {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const lip = new THREE.Color("#3b1512");
  const tongue = new THREE.Color("#9a4a44");
  const c = new THREE.Color();
  const put = (r: number, th: number) => {
    const xn = r * Math.cos(th);
    const v = r * Math.sin(th); // -1 bottom .. 1 top
    const top = sh.top(xn);
    const d = sh.depth(xn);
    const y = top - d * (1 - v) * 0.5;
    const p = faceAt(xn * sh.hw, y).add(V(0, 0, -0.0005));
    pos.push(p.x, p.y, p.z);
    if (colors) {
      c.copy(lip).lerp(tongue, Math.max(0, Math.min(1, (-v - 0.25) / 0.75)) * 0.85);
      col.push(c.r, c.g, c.b);
    }
  };
  put(0, 0);
  for (let k = 1; k <= OPEN_RINGS; k++) for (let j = 0; j < OPEN_SEGS; j++) put(k / OPEN_RINGS, (j / OPEN_SEGS) * Math.PI * 2);
  for (let j = 0; j < OPEN_SEGS; j++) idx.push(0, 1 + ((j + 1) % OPEN_SEGS), 1 + j);
  for (let k = 1; k < OPEN_RINGS; k++) {
    const a0 = 1 + (k - 1) * OPEN_SEGS, a1 = 1 + k * OPEN_SEGS;
    for (let j = 0; j < OPEN_SEGS; j++) {
      const j1 = (j + 1) % OPEN_SEGS;
      idx.push(a0 + j, a0 + j1, a1 + j, a0 + j1, a1 + j1, a1 + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (colors) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** One lip-line mesh with 4 morph targets and one open-mouth mesh with 3 (one draw call each; the open mouth is
 *  hidden while closed). Built once and shared. */
let MOUTH: { lip: THREE.BufferGeometry; open: THREE.BufferGeometry } | null = null;
export function heroMouthGeos() {
  if (MOUTH) return MOUTH;
  const lips = LIP_SHAPES.map(lipGeo);
  const lip = lips[0]!;
  lip.morphAttributes.position = lips.slice(1).map((g) => g.getAttribute("position") as THREE.BufferAttribute);
  const opens = OPEN_SHAPES.map((sh, i) => openGeo(sh, i === 0));
  const open = opens[0]!;
  open.morphAttributes.position = opens.slice(1).map((g) => g.getAttribute("position") as THREE.BufferAttribute);
  open.computeBoundingSphere();
  open.boundingSphere!.radius += 0.02;
  lip.computeBoundingSphere();
  lip.boundingSphere!.radius += 0.02;
  return (MOUTH = { lip, open });
}
function mouthInMat() {
  return mat("hero-mouth-in", () => new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
}

/** Face parts an expression moves (set once a frame by applyHeroFace). */
export type FaceRig = {
  eye: [RefObject<THREE.Mesh | null>, RefObject<THREE.Mesh | null>];
  brow: [RefObject<THREE.Group | null>, RefObject<THREE.Group | null>];
  lip: RefObject<THREE.Mesh | null>;
  open: RefObject<THREE.Mesh | null>;
};
const EYE_Z = -0.0036;
/** Pose the face parts from a blended FacePose. No allocation. */
export function applyHeroFace(r: FaceRig, f: Readonly<FacePose>) {
  for (let k = 0; k < 2; k++) {
    const e = r.eye[k]!.current;
    if (e) {
      e.scale.set(f.eyeWide, f.eyeOpen, 1);
      // The upper lid travels further than the lower: a closing eye settles a little low, a wide one rises.
      e.position.set(0, -(1 - f.eyeOpen) * EYE_TEX_H * 0.16, EYE_Z);
    }
    const b = r.brow[k]!.current;
    if (b) {
      b.position.set(0, f.browY, 0);
      b.rotation.set(0, 0, f.browTilt);
    }
  }
  eyeIris.L.value = f.iris;
  eyeIris.R.value = f.iris;
  const lip = r.lip.current;
  if (lip?.morphTargetInfluences) {
    const m = lip.morphTargetInfluences;
    const a = f.smile + 0.4 * f.grin, b = f.frown * (1 - Math.min(1, f.smile)), c = f.mouthO, d = f.grimace;
    const k = Math.max(1, a + b + c + d);
    m[0] = a / k;
    m[1] = b / k;
    m[2] = c / k;
    m[3] = d / k;
  }
  const op = r.open.current;
  if (op?.morphTargetInfluences) {
    const m = op.morphTargetInfluences;
    const a = f.mouthO, b = f.grin, c = f.grimace;
    const sum = a + b + c;
    const k = Math.max(1, sum);
    m[0] = a / k;
    m[1] = b / k;
    m[2] = c / k;
    op.visible = sum > 0.03;
  }
}

function useFace() {
  const eyeL = useMemo(() => faceAt(-EYE_X, EYE_Y), []);
  const eyeR = useMemo(() => faceAt(EYE_X, EYE_Y), []);
  const browL = useMemo(() => faceAt(-BROW_X, BROW_Y), []);
  const browR = useMemo(() => faceAt(BROW_X, BROW_Y), []);
  const browOrients = useMemo(() => [eyeOrient(browL), eyeOrient(browR)] as const, [browL, browR]);
  // The small straight calm mouth (NUM-57: now heroMouthGeos, a lip line that morphs between expression shapes).
  // Run 293: the nose is a little line: a short soft stroke down the side of the tip (light from his right).
  const noseLine = useMemo(
    () =>
      sweep(
        Array.from({ length: 5 }, (_, i) => {
          const u = i / 4;
          return faceAt(0.003 + u * 0.0015, HEAD_C.y - 0.33 * HEAD_R.y - u * 0.006).add(V(0, 0, -0.0012));
        }),
        (t) => 0.0004 + 0.0006 * Math.sin(Math.PI * t),
        { segs: 8, n: 6, flat: 0.5, capEnd: true, capStart: true },
      ),
    [],
  );
  const eyeOrients = useMemo(() => [eyeOrient(eyeL), eyeOrient(eyeR)] as const, [eyeL, eyeR]);
  return { eyeL, eyeR, eyeOrients, browL, browR, browOrients, noseLine };
}

/** Head, face and hair (proposal space), grown about the chin. NUM-57: pass face to drive the expression parts
 *  (the live rig does); without it the face holds the neutral pose. */
function HeadPart({ G, face, puppet = false }: { G: Geos; face?: FaceRig; puppet?: boolean }) {
  const { eyeL, eyeR, eyeOrients, browL, browR, browOrients, noseLine } = useFace();
  const M = useMemo(heroMouthGeos, []);
  const own: FaceRig = {
    eye: [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)],
    brow: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    lip: useRef<THREE.Mesh>(null),
    open: useRef<THREE.Mesh>(null),
  };
  const F = face ?? own;
  const tagEyeL = useRef<THREE.Group>(null);
  const tagEyeR = useRef<THREE.Group>(null);
  const tagEyes = [tagEyeL, tagEyeR];
  useLayoutEffect(() => {
    if (!face) applyHeroFace(own, EXPR_POSES.neutral);
  });
  const ctx = useHeroLookCtx();
  const isP2Head = puppet || ctx?.playerId === "p2";
  useFrame(({ clock }) => {
    const on = isPlayerTagger(splitCoop.tag, isP2Head ? "p2" : "p1");
    const pulse = on ? 1 + Math.sin(clock.elapsedTime * 9) * 0.14 : 1;
    for (const ref of tagEyes) {
      if (!ref.current) continue;
      ref.current.visible = on;
      if (on) ref.current.scale.setScalar(pulse);
    }
  });
  // NUM-59 + NUM-131: the 15-year-old's longer, slightly darker hair; Player 2 reads its own save quests.
  const fresh = useFreshHero();
  const p1Age = useGame((s) => heroAgeOf(heroWearShown(s, fresh).quests));
  const age = ctx?.questsOverride ? heroAgeOf(ctx.questsOverride) : p1Age;
  const H = age === "teen" ? G.hairTeen : G.hair;
  const lk = ctx?.look;
  const official = ctx?.gender === "girl" ? GIRL_LOOK : BOY_LOOK;
  // Run 547 CUSTOMIZER: picked hair colour (the official hair colour keeps his painted brown), skin tone, eyes.
  const hairC = lk && lk.hair && lk.hair.toLowerCase() !== official.hair.toLowerCase() ? lk.hair : buildFor(age).hairColor;
  const tint = lk ? skinTint(lk.skin, official.skin) : undefined;
  const skin = skinMat(true, tint);
  const eyeShape = lk?.eyeShape ?? "sharp";
  const eyeScale = EYE_SHAPE_SCALE[eyeShape] ?? EYE_SHAPE_SCALE.sharp!;
  const eyeCol = lk?.eyes && lk.eyes.toLowerCase() !== official.eyes.toLowerCase() ? lk.eyes.toLowerCase() : "";
  // His own painted spikes are the boy's "Hero spikes" (parted). The girl default (braid) is a custom 3D shape.
  const ownHair = !lk || lk.hairStyle === "parted";
  const tuckHair = kitTucksHair(useKitId());
  const hairMat = hairPaint(hairC, false, true); // Run 295: offset locks in front of the cap; no self-shadow blotches
  const hairShellMat = hairPaint(hairC, true);
  return (
    <group position={[0, HEAD_PIVOT_Y, 0]} scale={HEAD_K}>
      <group position={[0, -HEAD_PIVOT_Y, 0]}>
        <mesh geometry={G.head} material={lk && (lk.freckles || lk.blushOn) ? faceSkinMat(tint, Boolean(lk.freckles), Boolean(lk.blushOn), lk.blush || "#e89088") : skin} castShadow receiveShadow />
        {/* NUM-67 PAINTED_EARS (Kal t1297u): rounded human ears as in the peak painting, low on the head and partly under
            the hair, one soft mesh each on the face's own skin material (vertex-coloured bowl and rim). He faces -Z in
            code, so the opening turns out and toward -Z; the right ear mirrors the left. */}
        {[-1, 1].map((sd) => (
          <group key={sd} scale={[-sd, 1, 1]}>
            <mesh geometry={G.heroEar} material={skin} position={[-HERO_EAR.x, HERO_EAR.y, HERO_EAR.z]} rotation={HERO_EAR_ROT} castShadow />
          </group>
        ))}
        {[eyeL, eyeR].map((p, k) => (
          <group key={k} position={[p.x, p.y, p.z]} quaternion={eyeOrients[k]}>
            <group scale={[eyeScale[0], eyeScale[1], 1]}>
              <mesh ref={F.eye[k]} geometry={G.eyeCard} material={eyeCol ? customEyeMat(k === 0 ? "L" : "R", eyeCol) : heroEyeMat(k === 0 ? "L" : "R")} position={[0, 0, EYE_Z]} renderOrder={2}>
                <EyeExtras shape={eyeShape} k={k} skin={tint ?? C.skin} />
              </mesh>
              {/* NUM-94 TAG MODE: unmistakable emissive glowing red eyes on whoever is "It" */}
              <group ref={tagEyes[k]} position={[0, 0, EYE_Z - 0.0022]} visible={false}>
                <mesh renderOrder={6}>
                  <circleGeometry args={[0.022, 16]} />
                  <meshBasicMaterial color="#ff1818" toneMapped={false} />
                </mesh>
                <mesh position={[0, 0, -0.001]} renderOrder={7}>
                  <circleGeometry args={[0.036, 16]} />
                  <meshBasicMaterial color="#ff2a1a" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
                </mesh>
              </group>
            </group>
          </group>
        ))}
        {[browL, browR].map((p, k) => (
          <group key={`b${k}`} position={[p.x, p.y, p.z]} quaternion={browOrients[k]} scale={[k === 0 ? -1 : 1, 1, 1]}>
            <group ref={F.brow[k]}>
              <mesh geometry={G.browCard} material={heroBrowMat()} position={[0, 0, -0.0038]} renderOrder={3} />
            </group>
          </group>
        ))}
        <mesh ref={F.lip} geometry={M.lip} material={plain("#8a4a42")} morphTargetInfluences={[0, 0, 0, 0]} />
        <mesh ref={F.open} geometry={M.open} material={mouthInMat()} morphTargetInfluences={[0, 0, 0]} visible={false} renderOrder={1} />
        <mesh geometry={noseLine} material={plain("#d09a84")} />
        <KitSlot slot="head" B={KIT_NONE} />
        {/* Run 520 NUM-46: the secret open-face Skull Mask lives in his own head space (shown only with the secret). */}
        <SecretSkullMask />
        {ownHair ? (
          <>
            <mesh geometry={H.shell} material={hairShellMat} castShadow renderOrder={0} />
            {H.locks.map((g, i) => (
              <mesh key={i} geometry={g} material={hairMat} renderOrder={1} />
            ))}
            {/* NUM-89 Run 552 HAIR_TUCK: under a headband / helm / goggles the tall top spikes tuck away (no strays poke out). */}
            {tuckHair
              ? null
              : H.hiLocks.map((g, i) => (
                  <mesh key={`h${i}`} geometry={g} material={hairMat} renderOrder={1} />
                ))}
          </>
        ) : (
          <StyleHair shell={H.shell} style={lk!.hairStyle} shellMat={hairShellMat} lockMat={hairMat} />
        )}
      </group>
    </group>
  );
}

/** Torso squash wrapper (Payton: longish legs, a shorter body). */
function TorsoSpace({ children }: { children: ReactNode }) {
  return (
    <group position={[0, HIP_Y * LEG_K, 0]} scale={[1, TORSO_K, 1]}>
      <group position={[0, -HIP_Y, 0]}>{children}</group>
    </group>
  );
}
function LegSpace({ children }: { children: ReactNode }) {
  return <group scale={[1, LEG_K, 1]}>{children}</group>;
}

// Stable tag matching KNEE_SHIRT_TAG (commit 71015ed2) so team shirts recolor the continuous shirt mesh.
const HERO_SHIRT_TAG = { kneeShirt: true };

function TorsoPart({ B, garment = false }: { B: Body; garment?: boolean }) {
  const pal = usePal();
  const skinT = useBodySkinTint();
  const ov = cloth(pal.overalls);
  return (
    <TorsoSpace>
      <mesh geometry={B.neck} material={skinMat(false, skinT)} castShadow />
      {garment ? null : <mesh geometry={B.torso} userData={KNEE_SHIRT_TAG} material={cloth(pal.shirt)} castShadow />}
      <mesh geometry={B.collar} userData={KNEE_SHIRT_TAG} material={cloth(pal.shirt)} castShadow />
      <mesh geometry={B.bib} userData={KNEE_SHIRT_TAG} material={ov} castShadow />
      <mesh geometry={B.bibPocket} userData={KNEE_SHIRT_TAG} material={ov} castShadow />
      <mesh geometry={B.waistband} userData={KNEE_SHIRT_TAG} material={ov} castShadow />
      {B.ovStrap.map((g, i) => (
        <mesh key={`os${i}`} geometry={g} userData={KNEE_SHIRT_TAG} material={ov} castShadow />
      ))}
      <mesh geometry={B.strapJoin} userData={KNEE_SHIRT_TAG} material={ov} castShadow />
      {B.strapBuckle.map((g, i) => (
        <mesh key={`ob${i}`} geometry={g} material={plain(C.brass, true)} />
      ))}
      {B.strapBtn.map((g, i) => (
        <mesh key={`on${i}`} geometry={g} material={plain(C.brass, true)} />
      ))}
      <mesh geometry={B.strap} material={leather(pal.leather)} castShadow />
      <mesh geometry={B.belt} material={leather(pal.leather)} castShadow />
      <mesh geometry={B.buckle} material={plain(C.brass, true)} />
      <mesh geometry={B.pouch} material={leather(pal.leatherLight)} castShadow />
      <KitSlot slot="torso" B={B} shirt />
    </TorsoSpace>
  );
}
function UpperArmPart({ B, i, skin, garment = false }: { B: Body; i: number; cap?: boolean; skin?: SleeveSkin; garment?: boolean }) {
  const pal = usePal();
  const a = B.arms[i]!;
  const patches = useMemo(heroPatchGeos, []);
  return (
    <TorsoSpace>
      {garment ? (
        i === 1 ? (
          <mesh geometry={patches.sleeveUpper} userData={HERO_SHIRT_TAG} material={cloth("#d6c7aa")} position={[a.sh.x - 0.004, (a.sh.y + a.el.y) * 0.5, a.sh.z]} rotation={[0, -1.15, 0.04]} castShadow />
        ) : null
      ) : skin ? <SkinnedSleeve geo={a.upper} skin={skin} /> : <mesh geometry={a.upper} userData={KNEE_SHIRT_TAG} material={cloth(pal.shirt)} castShadow />}
      <KitSlot slot="arm" i={i} B={B} shirt />
    </TorsoSpace>
  );
}
type SleeveSkin = { torso: RefObject<THREE.Group | null>; arm: RefObject<THREE.Group | null>; help: RefObject<THREE.Group | null>[]; root: RefObject<THREE.Group | null>; key: unknown };
/** NUM-178 smooth: the rig's upper sleeve as a skinned mesh on the torso, the arm and three helper bones.
 *  Bound in the rest pose (joint turns undone for a moment), otherwise the bind cancels the pose and nothing bends. */
function SkinnedSleeve({ geo, skin }: { geo: THREE.BufferGeometry; skin: SleeveSkin }) {
  const pal = usePal();
  const ref = useRef<THREE.SkinnedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current, torso = skin.torso.current, arm = skin.arm.current, root = skin.root.current;
    const helps = skin.help.map((h) => h.current);
    if (!mesh || !torso || !arm || !root || helps.some((h) => !h)) return;
    const saved: { o: THREE.Object3D; q: THREE.Quaternion }[] = [];
    root.traverse((o) => { saved.push({ o, q: o.quaternion.clone() }); o.quaternion.identity(); });
    for (const h of helps) h!.quaternion.identity();
    root.updateMatrixWorld(true);
    mesh.updateMatrixWorld(true);
    const bones = [torso, arm, ...helps].map((g) => { if (!(g as unknown as THREE.Bone).isBone) { (g as unknown as { isBone: boolean }).isBone = true; } return g as unknown as THREE.Bone; });
    const skel = new THREE.Skeleton(bones);
    mesh.bind(skel, mesh.matrixWorld.clone());
    mesh.frustumCulled = false;
    for (const { o, q } of saved) o.quaternion.copy(q);
    root.updateMatrixWorld(true);
    mesh.skeleton.update();
  }, [geo, skin, skin.key]);
  return <skinnedMesh ref={ref} geometry={geo} material={cloth(pal.shirt)} castShadow frustumCulled={false} />;
}
/** Run 304: overalls have no tunic cap; the joint stays so the live rig's cap anchors are unchanged. */
/** NUM-178: rounded shoulder ball fixed at the shoulder joint on the torso (it does not turn with the arm), so it stays centred on the
 *  joint for every age and build and keeps the sleeve joined to the chest when the arm lifts. */
function ShoulderJoin({ B: _B, i: _i }: { B: Body; i: number }) {
  // NUM-178 smooth: the shoulder ball read as a separate ball when the arm lifted; the skinned sleeve joins the arm now.
  return null;
}
function CapPart({ B: _B, i: _i }: { B: Body; i: number }) {
  return null;
}

/** Run 293c: a shaped leather scabbard with the sword in it, in the live sheath group's frame (blade along −y from
 *  the throat at y 0.115, flat against the back): tapered body, metal throat and chape, two strap loops, a hilt. */
function scabbardGeos() {
  const body = lath([[0.0255, 0.112], [0.026, 0.06], [0.024, -0.1], [0.021, -0.25], [0.017, -0.37], [0.012, -0.425], [0.0015, -0.44]], 20, { sz: 0.42, ripple: (th, y) => 0.0006 * Math.sin(y * 90) });
  const throat = lath([[0.0285, 0.122], [0.031, 0.118], [0.031, 0.08], [0.029, 0.074]], 20, { sz: 0.46 });
  const chape = lath([[0.0185, -0.355], [0.0195, -0.362], [0.0158, -0.4], [0.0105, -0.43], [0.0035, -0.448], [0.001, -0.452]], 20, { sz: 0.46 });
  const loops = [0.035, -0.06].map((y) => lath([[0.0275, y + 0.008], [0.0288, y + 0.006], [0.0288, y - 0.006], [0.0275, y - 0.008]], 20, { sz: 0.5 }));
  // Strap: a flat leather strip down the scabbard's edge joining the two loops (it hangs from the chest baldric).
  const strap = sweep([V(0.028, 0.045, 0), V(0.0285, -0.01, 0), V(0.028, -0.07, 0)], () => 0.0075, { segs: 8, n: 8, flat: 0.3, capStart: true, capEnd: true, up: V(1, 0, 0) });
  const guard = lath([[0.001, 0.131], [0.011, 0.131], [0.013, 0.126], [0.011, 0.121], [0.001, 0.121]], 14, { sx: 4.4, sz: 0.62 }); // a crossguard bar, not a disc
  const grip = lath([[0.0095, 0.225], [0.011, 0.215], [0.0115, 0.175], [0.011, 0.135], [0.0095, 0.13]], 14, { ripple: (th, y) => 0.0009 * Math.sin(y * 420 + th * 2) });
  const pommel = lath([[0.001, 0.252], [0.012, 0.248], [0.0165, 0.238], [0.013, 0.226], [0.006, 0.222]], 14);
  return { body, throat, chape, loops, strap, guard, grip, pommel };
}
let SCAB: ReturnType<typeof scabbardGeos> | null = null;
function Scabbard({ g }: { g: ReturnType<typeof scabbardGeos> }) {
  return (
    <>
      <mesh geometry={g.body} material={leather("#5a3820")} castShadow />
      <mesh geometry={g.throat} material={plain("#8d949e", true)} castShadow />
      <mesh geometry={g.chape} material={plain("#8d949e", true)} castShadow />
      {g.loops.map((l, i) => (
        <mesh key={i} geometry={l} material={leather(C.leather)} />
      ))}
      <mesh geometry={g.strap} material={leather(C.leather)} castShadow />
      <mesh geometry={g.guard} material={plain("#d3dae4", true)} castShadow />
      <mesh geometry={g.grip} material={leather("#2a52a0")} castShadow />
      <mesh geometry={g.pommel} material={plain("#d3dae4", true)} castShadow />
    </>
  );
}
function ForeArmPart({ B, i, garment = false }: { B: Body; i: number; garment?: boolean }) {
  const pal = usePal();
  const a = B.arms[i]!;
  const patches = useMemo(heroPatchGeos, []);
  return (
    <TorsoSpace>
      {garment ? (
        i === 0 ? (
          <mesh geometry={patches.sleeveFore} userData={HERO_SHIRT_TAG} material={cloth("#d6c7aa")} position={[a.el.x - 0.002, a.el.y - 0.048, a.el.z]} rotation={[0, 0.85, -0.04]} castShadow />
        ) : null
      ) : <mesh geometry={a.fore} userData={KNEE_SHIRT_TAG} material={cloth(pal.shirt)} castShadow />}
      <mesh geometry={a.bracer} material={leather(pal.leather)} castShadow />
      <KitSlot slot="fore" i={i} B={B} shirt />
    </TorsoSpace>
  );
}
/** Hand at the wrist (not squashed, so the fingers keep their real shape). */
function HandPart({ G, B, i, tilt, open, fist, mudra }: { G: Geos; B: Body; i: number; tilt: number; open?: RefObject<THREE.Group | null>; fist?: RefObject<THREE.Group | null>; mudra?: RefObject<THREE.Group | null> }) {
  const skinT = useBodySkinTint();  const pal = usePal();
  const w = torsoPt(B.arms[i]!.wr);
  return (
    <group position={[w.x, w.y + 0.03, w.z]} rotation={[tilt, 0, 0]}>
      <group ref={open}>
        <mesh geometry={G.hand[i]} material={skinMat(false, skinT)} castShadow />
        <mesh geometry={G.nail[i]} material={plain("#f2c8b8")} />
      </group>
      {/* Run 293c: a closed fist, shown (rig only) while the hand holds the sword, an item or the shield strap. */}
      {fist ? (
        <group ref={fist} name="nhFist" visible={false}>
          <mesh geometry={G.fist[i]} material={skinMat(false, skinT)} castShadow />
          <mesh geometry={G.fistNail[i]} material={plain("#f2c8b8")} />
        </group>
      ) : null}
      {/* Run 309 BIG_DADDY_POSE: the "inner peace" hand (thumb and index tip touching in a circle), Big Daddy only. */}
      {mudra ? (
        <group ref={mudra} name="nhMudra" visible={false}>
          <mesh geometry={G.mudra[i]} material={skinMat(false, skinT)} castShadow />
          <mesh geometry={G.mudraNail[i]} material={plain("#f2c8b8")} />
        </group>
      ) : null}
      {/* Run 293b: a leather wrist cuff closing the gap between the bracer and the hand (no long bare wrist). */}
      <mesh geometry={G.cuff} material={leather(pal.leather)} castShadow />
    </group>
  );
}
function ThighPart({ B, i, garment = false }: { B: Body; i: number; garment?: boolean }) {
  const pal = usePal();
  const l = B.legs[i]!;
  const patches = useMemo(heroPatchGeos, []);
  return (
    <LegSpace>
      {garment ? (
        i === 1 ? (
          <mesh geometry={patches.thigh} material={cloth("#665c4f")} position={[l.hip.x, (l.hip.y + l.knee.y) * 0.5, -0.006]} rotation={[0, -0.42, 0.04]} castShadow />
        ) : null
      ) : <mesh geometry={l.trousers} material={cloth(pal.overalls)} castShadow />}
      <KitSlot slot="thigh" i={i} B={B} />
    </LegSpace>
  );
}
function ShinPart({ B, i, garment = false }: { B: Body; i: number; garment?: boolean }) {
  const pal = usePal();
  const l = B.legs[i]!;
  const patches = useMemo(heroPatchGeos, []);
  return (
    <LegSpace>
      {garment ? (
        i === 0 ? (
          <mesh geometry={patches.knee} material={cloth("#665c4f")} position={[l.knee.x, l.knee.y - 0.012, l.knee.z]} rotation={[0, 0.20, -0.04]} castShadow />
        ) : null
      ) : <mesh geometry={l.trousersLo} material={cloth(pal.overalls)} castShadow />}
      {garment ? null : <mesh geometry={l.kneeCap} material={cloth(pal.overalls)} castShadow />}
      <mesh geometry={l.shaft} material={leather(pal.boot)} castShadow />
      <mesh geometry={l.cuff} material={leather(pal.bootLight)} castShadow />
      <mesh geometry={l.tongue} material={leather(pal.tongue)} castShadow />
      <mesh geometry={l.laces} material={plain(pal.lace)} castShadow />
      <mesh geometry={l.eyelets} material={plain("#6a6864", true)} castShadow />
      <KitSlot slot="shin" i={i} B={B} />
    </LegSpace>
  );
}
function FootPart({ B, i }: { B: Body; i: number }) {
  const pal = usePal();
  const l = B.legs[i]!;
  return (
    <LegSpace>
      <mesh geometry={l.foot} material={leather(pal.boot)} castShadow />
      <mesh geometry={l.sole} material={leather(pal.sole)} castShadow />
      <KitSlot slot="foot" i={i} B={B} />
    </LegSpace>
  );
}
/** Crotch gusset in leg space (not squashed with the torso), so the two pant legs stay clearly separate.
 *  NUM-178: plus the seat / pelvis, drawn in torso space so it rides with the shirt hem and waistband. */
function CrotchPart({ B, garment = false }: { B: Body; garment?: boolean }) {
  const pal = usePal();
  if (garment) return null;
  const ov = cloth(pal.overalls);
  return (
    <>
      {/* NUM-178 smooth: the hero no longer draws the front/back crotch gussets (they made the hanging V).
          The shapes stay in the geos because the villagers share them. */}
      <TorsoSpace>
        <mesh geometry={B.pelvis} material={ov} castShadow />
      </TorsoSpace>
    </>
  );
}

/** Continuous SDF-baked skinned shirt and trousers for HeroProposalRig (young & teen). */
function HeroGarments({
  age,
  root,
  torso,
  waistRestY,
  hipRestY,
  rest,
  arm,
  fore,
  help,
  leg,
  shin,
  bindKey,
}: {
  age: HeroAge;
  root: RefObject<THREE.Group | null>;
  torso: RefObject<THREE.Group | null>;
  waistRestY: number;
  hipRestY: number;
  rest: HeroGarmentRest;
  arm: [RefObject<THREE.Group | null>, RefObject<THREE.Group | null>];
  fore: [RefObject<THREE.Group | null>, RefObject<THREE.Group | null>];
  help: [[RefObject<THREE.Group | null>, RefObject<THREE.Group | null>, RefObject<THREE.Group | null>], [RefObject<THREE.Group | null>, RefObject<THREE.Group | null>, RefObject<THREE.Group | null>]];
  leg: [RefObject<THREE.Group | null>, RefObject<THREE.Group | null>];
  shin: [RefObject<THREE.Group | null>, RefObject<THREE.Group | null>];
  bindKey: unknown;
}) {
  const pal = usePal();
  const geos = useMemo(() => heroGarmentGeos(age), [age]);
  const shirtRef = useRef<THREE.SkinnedMesh>(null);
  const trousersRef = useRef<THREE.SkinnedMesh>(null);
  // Every body (live, preview, mirror, cutscene) owns its binding. Check before the first shadow or
  // colour pass, and whenever the joints or the kid/teenager body change.
  const ensureBound = () => {
    const shirtMesh = shirtRef.current, trousersMesh = trousersRef.current;
    const rt = root.current, tor = torso.current;
    const a0 = arm[0].current, a1 = arm[1].current, f0 = fore[0].current, f1 = fore[1].current;
    const l0 = leg[0].current, l1 = leg[1].current, s0 = shin[0].current, s1 = shin[1].current;
    const h00 = help[0][0].current, h01 = help[0][1].current, h02 = help[0][2].current;
    const h10 = help[1][0].current, h11 = help[1][1].current, h12 = help[1][2].current;
    if (!shirtMesh || !trousersMesh || !rt || !tor || !a0 || !a1 || !f0 || !f1 || !l0 || !l1 || !s0 || !s1 || !h00 || !h01 || !h02 || !h10 || !h11 || !h12) return;
    ensureHeroGarmentsBound({
      shirtMesh,
      trousersMesh,
      root: rt,
      torso: tor,
      waistRestY,
      hipRestY,
      rest,
      arm: [a0, a1],
      fore: [f0, f1],
      help: [[h00, h01, h02], [h10, h11, h12]],
      leg: [l0, l1],
      shin: [s0, s1],
      bindKey,
    });
  };
  useLayoutEffect(() => { ensureBound(); }, [geos, bindKey, waistRestY, hipRestY, rest]);
  useFrame(ensureBound, -1);
  return (
    <>
      <skinnedMesh ref={shirtRef} onBeforeRender={ensureBound} onBeforeShadow={ensureBound} name="heroShirtGarment" userData={HERO_SHIRT_TAG} geometry={geos.shirt} material={cloth(pal.shirt)} castShadow receiveShadow frustumCulled={false} />
      <skinnedMesh ref={trousersRef} onBeforeRender={ensureBound} onBeforeShadow={ensureBound} name="heroTrousersGarment" geometry={geos.trousers} material={cloth(pal.overalls)} castShadow receiveShadow frustumCulled={false} />
    </>
  );
}

export function HeroProposal() {
  const G = useMemo(() => (GEOS ??= build()), []);
  const B = G.body;
  return (
    <group>
      <HeadPart G={G} />
      <TorsoPart B={B} />
      <CrotchPart B={B} />
      {[0, 1].map((i) => (
        <group key={i}>
          <UpperArmPart B={B} i={i} />
          <group position={torsoPt(B.arms[i]!.sh).toArray()}>
            <ShoulderJoin B={B} i={i} />
          </group>
          <ForeArmPart B={B} i={i} />
          <HandPart G={G} B={B} i={i} tilt={0.4} />
          <ThighPart B={B} i={i} />
          <ShinPart B={B} i={i} />
          <FootPart B={B} i={i} />
        </group>
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- rig */
type G3 = RefObject<THREE.Group | null>;
export type HeroRigRefs = { root: G3; torso: G3; chest?: G3; head: G3; lArm: G3; rArm: G3; lFore: G3; rFore: G3; lHand: G3; rHand: G3; lLeg: G3; rLeg: G3; lShin: G3; rShin: G3; lBoot: G3; rBoot: G3 };
/** Proposal → live-hero root space (the live root is scaled 1.1; the proposal matches today's hero at 1.2). */
const RIG_K = 1.2 / 1.1;
/** The live rig's torso rest height (actors.tsx sets torso.position.y = 0.58 + breath). */
const RIG_TORSO_Y = 0.58;
/** Undo the GLB-only lifts (bodyLift 0.04, actors HERO_STAND_LIFT 0.165 outside the 1.1 root): his soles sit at 0. */
const RIG_Y = -0.04 - 0.165 / 1.1;
/** Gear the live rig carries, moved onto his joints while he is shown: the right fist (sword and most tools),
 *  the longbow in the left fist (Run 357), the forearm shield, and the back shield + scabbard. */
export type HeroRigGear = { hand: G3; bowHand: G3; blade: G3; shieldUp: G3; shield: G3; sheath: G3 };
/** Where each live anchor's origin falls on his body, as offsets from his own joint (proposal units). Tuned in CharLab. */
export const MOUNT = {
  hand: V(0.004, -0.004, 0.0), // live rHand origin ≈ the wrist; the fist hangs below it like his
  bowHand: V(-0.004, -0.004, 0.0), // mirrored wrist; LegacyBow already sits a little into the fist
  fore: V(0, 0.0, 0.0),
  backDz: -0.075, // his back is flatter than the live tunic: bring the scabbard and shield in onto it
  backDy: -0.02,
  sheath: V(0.085, 0.045, 0.012), // Run 293c: the scabbard sits out beside the back shield (live: hidden under it)
};
/** Idle arm-angle correction: the live idle angles the arms out for the wider GLB body; his hang closer to the hips. */
export const ARM_IN = 0.21; // ARM_IN_354: was 0.13; arms hang closer to the torso
/** HAND_RELAX_353: idle hands hang with the palms turned in toward the thighs (a roll about the forearm/hand axis), not palms-forward. */
export const HAND_TWIST = -1.1;
/** Heavy-cut strike window (heavySword.ts keys: wind-up peaks ~0.3, the cut lands by ~0.6): the left hand rides
 *  the hilt through it and lets go for the wind-up and follow-through. */
const smw = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const GRIP_WIN = [
  [0.26, 0.36, 0.6, 0.7], // cut 1: takes the hilt as the wind-up tips over, rides the cut down
  [0.2, 0.3, 0.5, 0.6], // cut 2 (rising backhand): lets go as the blade reaches high right
  [0.24, 0.34, 0.6, 0.7], // cut 3 (overhead): both hands from the top of the lift through the chop
] as const;
const leftGripW = (step: number, u: number) => {
  const w = GRIP_WIN[Math.max(0, Math.min(2, step))]!;
  return smw(w[0], w[1], u) * (1 - smw(w[2], w[3], u));
};
/** The left arm let go of the hilt: hanging a little out and back, elbow softly bent (torso space). */
const FREE_ARM = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, 0, -0.32));
const FREE_FORE = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.6, 0, 0));
const Z_AXIS = V(0, 0, 1);
const Y_AXIS = V(0, 1, 0);
const _qc = new THREE.Quaternion();
const _qI = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _qf = new THREE.Quaternion();
const _reachQ = new THREE.Quaternion();
const _reachQ2 = new THREE.Quaternion();
const _reachE = new THREE.Euler();
/** Forearm shield stowed on the back while the sword is two-handed: actors.tsx keeps writing the forearm-carry local
 *  pose (pos 0,-0.13,0; rot 0.05,-π/2+0.25,0; scale 0.7), so this mount = back-shield pose × inverse(carry pose). */
const STOW = (() => {
  const back = new THREE.Matrix4().compose(V(0.025, 0.205, 0.232), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0, -0.15)), V(0.4, 0.4, 0.4));
  const carry = new THREE.Matrix4().compose(V(0, -0.13, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, -Math.PI / 2 + 0.25, 0)), V(0.7, 0.7, 0.7));
  return back.multiply(carry.invert());
})();
// Run 293d: elbow out, down and FORWARD (the live pole points back, which drove his shorter forearm into his chest).
const HEAVY_POLE = V(-0.75, -0.55, -0.4);
// NUM-116 HARP_HOLD: grip spots in harp-local units. The left hand steadies the soundboard (his left side, x -0.125);
// the right hand rests just in front of the strings and flicks across them on every pluck.
const HARP_HOLD_L: [number, number, number] = [-0.165, 0.0, 0.0];
const HARP_PLUCK_R: [number, number, number] = [0.0, -0.01, 0.085];
const HARP_STR_X = [-0.075, -0.047, -0.019, 0.009, 0.037, 0.065];
const _flG = V(0, 0, 0);
const _flT = V(0, 0, 0);
const _flF = V(0, 0, 0);
const _flPole = V(0, 0, 0);
const _flAxis = V(0, 0, 0);
const _grip = V(0, 0, 0);
const _aim = V(0, 0, 0);
const _fc = V(0, 0, 0);
/** The middle of the closed fist in hand space (the hilt runs through here). */
const FIST_C = V(0, -0.065, -0.018);

/**
 * NUM-57 HAND_GESTURES: each gesture is a wrist target, an elbow pole and a wrist turn per arm (left = index 0, at -X;
 * he faces -Z), in torso space (origin at the waist joint; shoulders at (∓0.188, 0.30, 0), eyes at y ≈ 0.52,
 * face front z ≈ -0.11). Arms the gesture doesn't use are null. The rig blends every active gesture's targets by
 * weight, solves the two-bone arm once and slerps from the animated pose by the total weight.
 */
type ArmGesture = { t: THREE.Vector3; pole: THREE.Vector3; hand: THREE.Quaternion } | null;
const hq = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
export const GESTURE_ARMS: Record<(typeof HERO_GESTURES)[number], readonly [ArmGesture, ArmGesture]> = {
  // Open hand up beside the head, palm forward (the forearm sways from the elbow).
  wave: [null, { t: V(0.32, 0.54, -0.07), pole: V(0.7, -0.7, 0.2), hand: hq(0, -1.4, 0) }],
  // Right arm out in front at chest height, open hand reaching.
  reach: [null, { t: V(0.13, 0.27, -0.45), pole: V(0.6, -0.8, 0.2), hand: hq(0.25, -1.4, 0) }],
  // Both fists up in front of the belly, elbows bent back.
  fists: [
    { t: V(-0.15, 0.13, -0.17), pole: V(-0.4, -0.6, 0.6), hand: hq(0, 0, 0) },
    { t: V(0.15, 0.13, -0.17), pole: V(0.4, -0.6, 0.6), hand: hq(0, 0, 0) },
  ],
  // Surprised: both hands thrown out to the sides and a little forward, palms out (with the knees bent).
  handsOut: [
    { t: V(-0.42, 0.14, -0.18), pole: V(-0.3, -0.9, 0.3), hand: hq(0.3, 0.9, 0) },
    { t: V(0.42, 0.14, -0.18), pole: V(0.3, -0.9, 0.3), hand: hq(0.3, -0.9, 0) },
  ],
  // Tall grass: the left hand comes up in front of his face, palm toward it, fingers up, shading the eyes.
  shieldFace: [{ t: V(-0.06, 0.43, -0.2), pole: V(-0.85, -0.45, 0.1), hand: hq(-0.15, 1.35, 0.1) }, null],
  // Scared: both forearms up over the face.
  cower: [
    { t: V(-0.05, 0.42, -0.21), pole: V(-0.85, -0.45, 0.1), hand: hq(-0.15, 1.35, 0.1) },
    { t: V(0.07, 0.37, -0.23), pole: V(0.85, -0.45, 0.1), hand: hq(-0.15, -1.35, -0.1) },
  ],
};
const _gt = V(0, 0, 0);
const _gp = V(0, 0, 0);
const _gq = new THREE.Quaternion();
const _gqa = new THREE.Quaternion();
const _gqf = new THREE.Quaternion();
const _gE = new THREE.Euler();
const _turn = { x: 0, y: 0, z: 0 };
const X_AXIS = V(1, 0, 0);

/**
 * Run 293c NEW_HERO_RIG (default in-game hero; ?oldhero=1 restores the previous mesh): the new hero's parts ride the live hero's joints. Each part sits
 * in its own joint group at the proposal's pivot (shoulder, elbow, wrist, hip, knee, ankle, neck, waist) and copies
 * that joint's local rotation from the live rig every frame, so every existing animation (idle, walk, run, sprint,
 * sword) drives him without any change to the animation code. Positions stay the proposal's own (his proportions).
 */
const liveOf = () => live;
/** NUM-93: a puppet rig (Player 2) reads none of Player 1's live state: neutral sword-carrying stand-in values. */
const PUPPET_LIVE = { holding: "sword", blade: "steel", swinging: false, swingKind: 0, swingU: 0, qaSwing: null, shieldUp: false, bigDaddy: false, mounted: false, rideKind: "", itemsAway: false, climbing: null, titlePose: false, playT: 0, reachBackAt: -99, gliding: false } as unknown as typeof live;

export function HeroProposalRig({ refs, gear, puppet = false }: { refs: HeroRigRefs; gear?: HeroRigGear; puppet?: boolean }) {
  const G = useMemo(() => (GEOS ??= build()), []);
  const B = G.bodyRig;
  // NUM-59 + NUM-120: the 15-year-old is a little taller and broader (timeSkip.ts AGE_BUILD); P2 uses its own save quests.
  const fresh = useFreshHero();
  const lookCtx = useHeroLookCtx();
  const isP2 = lookCtx?.playerId === "p2";
  const p1Age = useGame((s) => heroAgeOf(heroWearShown(s, fresh).quests));
  const age: HeroAge = lookCtx?.questsOverride ? heroAgeOf(lookCtx.questsOverride) : p1Age;
  const AB = buildFor(age);
  const P = useMemo(() => {
    const waist = V(0, HIP_Y * LEG_K + 0.04, 0);
    const neck = V(0, HEAD_PIVOT_Y, 0);
    const arm = B.arms.map((a) => {
      const dx = torsoPt(a.sh).x * (AB.shoulder - 1);
      const m = (q: THREE.Vector3) => torsoPt(q).add(V(dx, 0, 0));
      return { sh: m(a.sh), el: m(a.el), wr: m(a.wr) };
    });
    const leg = B.legs.map((l) => {
      const dx = legPt(l.hip).x * (AB.hip - 1);
      const m = (q: THREE.Vector3) => legPt(q).add(V(dx, 0, 0));
      return { hip: m(l.hip), knee: m(l.knee), ank: m(l.ank) };
    });
    // Left arm lengths for the two-handed grip: shoulder→elbow, elbow→grip (wrist + the fist below it).
    const la = P_len(arm[0]!.sh, arm[0]!.el);
    const lb = P_len(arm[0]!.el, arm[0]!.wr) + 0.058;
    // NUM-57: open-hand gesture reach (shoulder→elbow, elbow→wrist) per arm, and the leg lengths for the knee bend.
    const ga = arm.map((a) => [P_len(a.sh, a.el), P_len(a.el, a.wr)] as const);
    const legLen = P_len(leg[0]!.hip, leg[0]!.knee) + P_len(leg[0]!.knee, leg[0]!.ank);
    const tuple = (v: THREE.Vector3, parent?: THREE.Vector3): [number, number, number] =>
      parent ? [v.x - parent.x, v.y - parent.y, v.z - parent.z] : [v.x, v.y, v.z];
    const rest: HeroGarmentRest = {
      waist: tuple(waist),
      arm: [tuple(arm[0]!.sh, waist), tuple(arm[1]!.sh, waist)],
      fore: [tuple(arm[0]!.el, arm[0]!.sh), tuple(arm[1]!.el, arm[1]!.sh)],
      leg: [tuple(leg[0]!.hip), tuple(leg[1]!.hip)],
      shin: [tuple(leg[0]!.knee, leg[0]!.hip), tuple(leg[1]!.knee, leg[1]!.hip)],
    };
    return { waist, neck, arm, leg, la, lb, ga, legLen, rest };
  }, [B, AB]);
  // NUM-93 LEG_HEIGHT (Kal t1496u): the picked leg length scales each leg about its hip and lifts the body by the
  // same amount, so the boots stay planted on the ground.
  const legH = clampLegH(lookCtx?.look.legH);
  const legLift = (legH - 1) * P.leg[0]!.hip.y;
  const mHead = useRef<THREE.Group>(null);
  const root = useRef<THREE.Group>(null);
  // NUM-59: knocked flat on his back / lying in bed (timeSkipLive drives heroLie). He faces -Z: +x turns his face up.
  const lieG = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = lieG.current;
    if (!g) return;
    const k = puppet || isP2 ? 0 : heroLie.k;
    g.rotation.x = (k * Math.PI) / 2;
    g.position.y = k * heroLie.y;
  });
  const mHand = useRef<THREE.Group>(null);
  const mBow = useRef<THREE.Group>(null);
  const mFore = useRef<THREE.Group>(null);
  const mBack = useRef<THREE.Group>(null);
  const mChest = useRef<THREE.Group>(null);
  const mSheath = useRef<THREE.Group>(null);
  const mStow = useRef<THREE.Group>(null);
  // Move the live gear onto his joints while he is shown (and back again after). Checked every frame (cheap), since
  // the live gear may not be attached yet when this mounts, and React may re-attach it on a re-render.
  const moved = useRef(new Map<THREE.Object3D, THREE.Object3D>());
  const stowShield = useRef(false);
  const mountGear = () => {
    if (!gear) return;
    const move = (o: THREE.Object3D | null | undefined, to: THREE.Object3D | null) => {
      if (!o || !to || !o.parent || o.parent === to) return;
      if (!moved.current.has(o)) moved.current.set(o, o.parent);
      to.add(o);
    };
    // NUM-93 HEAD_LOCK (Kal t1507u): whatever rides the live head anchor (crown) goes onto his own animated head.
    // NUM-116 CHEST_MOUNT: the hero's Harp rides the live chest anchor; move it onto his own torso chest mount.
    const ch0 = refs.chest?.current;
    if (ch0 && mChest.current) for (const c of [...ch0.children]) move(c, mChest.current);
    const hd0 = refs.head.current;
    if (hd0 && mHead.current) for (const c of [...hd0.children]) move(c, mHead.current);
    const h = gear.hand.current;
    if (h) for (const c of [...h.children]) move(c, mHand.current);
    // Run 357: the longbow lives on the left hand; move it onto his visible left fist (the live skeleton is hidden).
    const bh = gear.bowHand.current;
    if (bh) for (const c of [...bh.children]) move(c, mBow.current);
    // Two-handed cuts: the forearm shield goes on his back so it never covers his chest mid-swing.
    move(gear.shieldUp.current, stowShield.current ? mStow.current : mFore.current);
    move(gear.shield.current, mBack.current);
    move(gear.sheath.current, mSheath.current);
    // His own scabbard rides inside the live sheath group (its pose and visibility); the live brown bar is hidden.
    const sh = gear.sheath.current;
    if (sh && scab.current && scab.current.parent !== sh) {
      for (const c of sh.children) c.visible = false;
      sh.add(scab.current);
      scab.current.visible = true;
    }
  };
  useLayoutEffect(() => {
    const m = moved.current;
    const sc = scab.current;
    const sh = gear?.sheath.current;
    return () => {
      if (sh && sc) {
        sh.remove(sc);
        for (const c of sh.children) c.visible = true;
      }
      for (const [o, from] of m) from.add(o);
      m.clear();
    };
  }, [gear]);
  const J = {
    torso: useRef<THREE.Group>(null),
    head: useRef<THREE.Group>(null),
    arm: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    fore: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    hand: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    leg: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    shin: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    boot: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    open: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    fist: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    mudra: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    cap: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
  };
  const scabG = useMemo(() => (SCAB ??= scabbardGeos()), []);
  // NUM-178 smooth: three helper bones per arm between the torso and the arm, for the continuous skinned shirt.
  const helpBone: [[RefObject<THREE.Group | null>, RefObject<THREE.Group | null>, RefObject<THREE.Group | null>], [RefObject<THREE.Group | null>, RefObject<THREE.Group | null>, RefObject<THREE.Group | null>]] = [
    [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
  ];
  const scab = useRef<THREE.Group>(null);
  // NUM-57: his face parts, the expression inputs (filled from live each frame) and whether the knees were bent.
  const faceRig: FaceRig = {
    eye: [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)],
    brow: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    lip: useRef<THREE.Mesh>(null),
    open: useRef<THREE.Mesh>(null),
  };
  const exprIn = useMemo(newInputs, []);
  const ownFace = useMemo(() => (isP2 ? newHeroFace() : null), [isP2]);
  const activeFace = ownFace ?? heroFace;
  const kneeOn = useRef(false);
  const kneeRig = useRef<(() => void) | null>(null);
  const kneeSource = useRef<THREE.Group | null>(null);
  const kneeVisible = () => registerVisibleKneeHero(refs.root.current!, refs as unknown as HeroKneeRefs, () => ({
    root, torso: J.torso, head: J.head, arm: J.arm, fore: J.fore, hand: J.hand,
    leg: J.leg, shin: J.shin, boot: J.boot, open: J.open, fist: J.fist, mudra: J.mudra, cap: J.cap,
    shoulders: P.arm.map((a) => new THREE.Vector3(a.sh.x - P.waist.x, a.sh.y - P.waist.y, a.sh.z - P.waist.z)),
    mounts: [mHand, mBow, mFore, mBack, mStow, mSheath],
  }));
  const kneeVisibleRef = useRef(kneeVisible);
  kneeVisibleRef.current = kneeVisible;
  useLayoutEffect(() => () => {
    kneeRig.current?.();
    kneeRig.current = null;
    kneeSource.current = null;
  }, []);
  const syncKneeRegistration = () => {
    if (puppet || isP2 || lookCtx?.plainLook) return;
    const source = refs.root.current;
    if (source === kneeSource.current && kneeRig.current && visibleKneeRegistered(source)) return;
    kneeRig.current?.();
    kneeRig.current = null;
    kneeSource.current = source;
    if (source) kneeRig.current = kneeVisibleRef.current();
  };
  useFrame((_, dtFrame) => {
    syncKneeRegistration();
    beginVisibleKnee(kneeSource.current);
    // NUM-93: a puppet never steps Player 1's face or reads Player 1's live state; NUM-131 real P2 uses its own face state.
    const live = puppet ? PUPPET_LIVE : liveOf();
    if (!puppet) {
      readHeroExprInputs(exprIn, dtFrame, useGame.getState().currentWorld ?? null);
      stepHeroFace(activeFace, exprIn, dtFrame);
      applyHeroFace(faceRig, activeFace.face);
    }
    const qa = live.qaSwing;
    const heavy = Boolean(live.holding === "sword" && live.blade !== "knife" && ((live.swinging && live.swingKind <= 3) || qa));
    stowShield.current = heavy && !live.shieldUp;
    mountGear();
    const cp = (mine: THREE.Group | null, src: THREE.Group | null | undefined) => {
      if (mine && src) mine.quaternion.copy(src.quaternion);
    };
    const t = refs.torso.current;
    if (J.torso.current && t) {
      J.torso.current.quaternion.copy(t.quaternion);
      J.torso.current.position.set(P.waist.x + t.position.x / RIG_K, P.waist.y + legLift + (t.position.y - RIG_TORSO_Y) / RIG_K, P.waist.z + t.position.z / RIG_K);
    }
    cp(J.head.current, refs.head.current);
    const side = [
      [refs.lArm, refs.lFore, refs.lHand, refs.lLeg, refs.lShin, refs.lBoot],
      [refs.rArm, refs.rFore, refs.rHand, refs.rLeg, refs.rShin, refs.rBoot],
    ] as const;
    for (let i = 0; i < 2; i++) {
      const [a, f, h, l, s, b] = side[i]!;
      cp(J.arm[i]!.current, a.current);
      cp(J.fore[i]!.current, f.current);
      cp(J.hand[i]!.current, h.current);
      cp(J.leg[i]!.current, l.current);
      const lg = J.leg[i]!.current;
      if (lg) {
        lg.scale.set(1, legH, 1);
        lg.position.y = P.leg[i]!.hip.y + legLift;
      }
      cp(J.shin[i]!.current, s.current);
      cp(J.boot[i]!.current, b.current);
    }
    // Idle arm-angle correction (his side only): roll each arm in toward the hip, eased out during two-handed cuts.
    // Run 357: while the longbow is out, keep the solved bow pose as-is (no inward roll or idle wrist twist).
    const aimingBow = live.holding === "bow" && !live.itemsAway;
    // Run 365: keep the solved ride pose (right arm out, left on the reins) — no idle inward roll.
    const ridingHorse = Boolean(live.mounted && live.rideKind !== "bike");
    // NUM-115 FLUTE_POSE: keep the solved flute hold copied from the live rig — the idle inward roll / wrist twist
    // swung both hands up beside and above the head, off the flute.
    const playingHarp = Boolean(live.ocarina);
    if (!heavy && !live.bigDaddy && !aimingBow && !ridingHorse && !playingHarp /* Run 309: the Big Daddy pose is solved for his own arms */) {
      for (let i = 0; i < 2; i++) {
        const a = J.arm[i]!.current;
        if (a) a.quaternion.premultiply(_qc.setFromAxisAngle(Z_AXIS, i === 0 ? ARM_IN : -ARM_IN));
        const hd = J.hand[i]!.current;
        if (hd) hd.quaternion.multiply(_qc.setFromAxisAngle(Y_AXIS, (i === 0 ? 1 : -1) * HAND_TWIST));
      }
    }
    // Two-handed heavy sword: the live code IKs ITS left arm onto the hilt; re-solve that for his arm lengths and
    // shoulders, so his left hand closes on the hilt under his right (same rule as actors.tsx, read only). The grip
    // weight rises into the strike window and falls after it; outside it his left arm swings free.
    const blade = gear?.blade.current;
    const gw = heavy ? leftGripW(qa ? qa.step : live.swingKind, qa ? qa.t : live.swingU) : 0;
    const la = J.arm[0]!.current;
    const lf = J.fore[0]!.current;
    if (la) {
      const sh0 = P.arm[0]!.sh;
      la.position.set(sh0.x - P.waist.x, sh0.y - P.waist.y, sh0.z - P.waist.z);
    }
    if (heavy && la && lf) {
      la.quaternion.copy(FREE_ARM);
      lf.quaternion.copy(FREE_FORE);
    }
    if (heavy && gw > 0.001 && blade?.visible && J.torso.current && la && lf && root.current) {
      root.current.updateMatrixWorld(true);
      _grip.set(0, 0.125, 0);
      blade.localToWorld(_grip);
      J.torso.current.worldToLocal(_grip);
      // A few passes that aim the actual fist centre (not the forearm line) at the grip, since the hand joint keeps
      // the live rig's wrist rotation.
      _aim.copy(_grip);
      const fist = J.fist[0]!.current;
      // Reach help on his side: a straight wrist (the fist continues the forearm) and the shoulder blade slides
      // toward the hilt a little when the shorter arm can't quite get there, as a real reach would.
      const lh = J.hand[0]!.current;
      if (lh) lh.quaternion.slerp(_qI, gw);
      const sh0 = P.arm[0]!.sh;
      la.position.set(sh0.x - P.waist.x, sh0.y - P.waist.y, sh0.z - P.waist.z);
      // Run 293d: reaching across to a hilt by his right shoulder, the left shoulder rolls FORWARD (protraction) so
      // the upper arm crosses in front of the chest instead of through it (the white sleeve patches in the
      // overhead cut were the arm buried in the tunic).
      la.position.z -= 0.09 * gw;
      la.position.y -= 0.01 * gw;
      const dd = la.position.distanceTo(_aim);
      const over = dd - (P.la + P.lb) * 0.985;
      if (over > 0) la.position.addScaledVector(_fc.copy(_aim).sub(la.position).normalize(), Math.min(over, 0.07) * gw);
      for (let it = 0; it < 4; it++) {
        solveTwoBone(la, lf, _aim, P.la, P.lb, HEAVY_POLE);
        if (!fist) break;
        J.torso.current.updateMatrixWorld(true);
        _fc.copy(FIST_C);
        fist.localToWorld(_fc);
        J.torso.current.worldToLocal(_fc);
        _aim.add(_grip).sub(_fc);
      }
      if (gw < 0.999) {
        _qa.copy(la.quaternion);
        _qf.copy(lf.quaternion);
        la.quaternion.copy(FREE_ARM).slerp(_qa, gw);
        lf.quaternion.copy(FREE_FORE).slerp(_qf, gw);
      }
    }
    // Run 449 (dev only, QA): every rig registers its hand joints so a probe can measure hand-to-knob distance.
    if (import.meta.env?.DEV && typeof window !== "undefined") { const w = window as any; (w.__hands ??= new Set()).add(J.hand[0]!.current); w.__hands.add(J.hand[1]!.current); }
    // Run 423 CLIMB_SPIDER: on a rock face each hand and foot is planted on a hold and solved here, on his own joints.
    if (J.torso.current && (live.climbing === "cliff" || (!puppet && !isP2 && climbState.active))) {
      climbLimbs({ torso: J.torso.current, root: root.current, lArm: J.arm[0]!.current, rArm: J.arm[1]!.current, lFore: J.fore[0]!.current, rFore: J.fore[1]!.current, lHand: J.hand[0]!.current, rHand: J.hand[1]!.current, lLeg: J.leg[0]!.current, rLeg: J.leg[1]!.current, lShin: J.shin[0]!.current, rShin: J.shin[1]!.current, lBoot: J.boot[0]!.current, rBoot: J.boot[1]!.current }, dtFrame);
    }
    // NUM-63 TITLE_PEAK: on the title's mountain top he holds the summit pose (foot up on the rock, sword out).
    if (live.titlePose) applySummitPose(J, dtFrame);
    // Fists: the right hand closes whenever it holds something; the left on the hilt or the shield strap.
    // Run 488 REACH_BACK: empty hands + Y (not climbing): right hand reaches back over the shoulder for the sword,
    // pats the empty spot, head turns to look behind, a small confused shrug, then back to normal.
    {
      const rb = reachBackPose(live.playT - live.reachBackAt);
      if (rb.reach > 0.001 || rb.look > 0.001) {
        const ra = J.arm[1]!.current;
        const rf = J.fore[1]!.current;
        if (ra) {
          _reachQ.setFromEuler(_reachE.set(0.55 * rb.reach, 0, -1.7 * rb.reach));
          ra.quaternion.slerp(_reachQ, rb.reach);
        }
        if (rf) {
          _reachQ.setFromEuler(_reachE.set(-1.5 * rb.reach + Math.sin(live.playT * 22) * 0.12 * rb.shrug, 0, 0));
          rf.quaternion.slerp(_reachQ, rb.reach);
        }
        const hd = J.head.current;
        if (hd && rb.look > 0.001) {
          _reachQ.copy(hd.quaternion).multiply(_reachQ2.setFromEuler(_reachE.set(-0.08 * rb.look, -1.15 * rb.look, 0.12 * rb.look)));
          hd.quaternion.slerp(_reachQ, rb.look);
        }
        const tor = J.torso.current;
        if (tor && rb.shrug > 0.001) tor.rotation.z += 0.05 * rb.shrug;
      }
    }
    // NUM-57 HAND_GESTURES + TALL_GRASS_SHIELD: blend every active gesture's arm targets, solve once per arm and ease
    // in from the animated pose by the total weight (busy arms already zeroed the gameplay weights in heroExpr).
    // On the title's mountain top (NUM-63) the summit pose owns his arms, head and legs: no gesture overlay there.
    if (J.torso.current && !live.titlePose && !puppet && !isP2) {
      for (let i = 0; i < 2; i++) {
        let tw = 0;
        _gt.set(0, 0, 0);
        _gp.set(0, 0, 0);
        _gq.set(0, 0, 0, 0);
        for (const g of HERO_GESTURES) {
          const w = gestureW(heroFace, g);
          const spec = w > 0 ? GESTURE_ARMS[g][i] : null;
          if (!spec) continue;
          _gt.addScaledVector(spec.t, w);
          _gp.addScaledVector(spec.pole, w);
          // Quaternion average (same hemisphere): fine for these few nearby wrist turns.
          const sgn = _gq.dot(spec.hand) < 0 ? -1 : 1;
          _gq.set(_gq.x + spec.hand.x * w * sgn, _gq.y + spec.hand.y * w * sgn, _gq.z + spec.hand.z * w * sgn, _gq.w + spec.hand.w * w * sgn);
          tw += w;
        }
        if (tw < 0.002) continue;
        _gt.divideScalar(tw);
        _gq.normalize();
        const waveW = gestureW(heroFace, "wave");
        if (i === 1 && waveW > 0) _gt.x += (Math.sin(heroFace.t * 9) * 0.06 * waveW) / tw;
        const a = J.arm[i]!.current, f = J.fore[i]!.current, h = J.hand[i]!.current;
        if (!a || !f || !h) continue;
        const k = Math.min(1, tw);
        _gqa.copy(a.quaternion);
        _gqf.copy(f.quaternion);
        const L = P.ga[i]!;
        solveTwoBone(a, f, _gt, L[0], L[1], _gp);
        a.quaternion.copy(_qa.copy(_gqa).slerp(a.quaternion, k));
        f.quaternion.copy(_qf.copy(_gqf).slerp(f.quaternion, k));
        h.quaternion.slerp(_gq, k);
      }
      // Head: tips back and turns away from the raised hand (shield), tucks for a cower.
      const hd = J.head.current;
      headTurn(heroFace, _turn);
      if (hd && (_turn.x !== 0 || _turn.y !== 0 || _turn.z !== 0)) hd.quaternion.multiply(_gq.setFromEuler(_gE.set(_turn.x, _turn.y, _turn.z)));
      // Knees: surprised / cowering crouch a little (feet stay put: thigh forward, shin back, foot level, body lowered).
      const kb = exprIn.legsFree ? kneeBend(heroFace) : 0;
      if (root.current && (kb > 0.001 || kneeOn.current)) {
        const ang = 0.42 * kb;
        for (let i = 0; i < 2; i++) {
          J.leg[i]!.current?.quaternion.multiply(_gq.setFromAxisAngle(X_AXIS, ang));
          J.shin[i]!.current?.quaternion.multiply(_gq.setFromAxisAngle(X_AXIS, -2 * ang));
          J.boot[i]!.current?.quaternion.multiply(_gq.setFromAxisAngle(X_AXIS, ang));
        }
        root.current.position.y = -P.legLen * (1 - Math.cos(ang)) * RIG_K;
        kneeOn.current = kb > 0.001;
      }
    }
    // NUM-116 HARP_HOLD: aim his own hands onto the Harp at his chest with the two-bone IK. The left fist steadies
    // the harp frame (soundboard on his left); the right hand is open and rests just in front of the strings,
    // sliding to the plucked string and flicking across it on every note (harpPluck). Runs last so no gesture or
    // copied angle moves the hands off the harp.
    const harpG = playingHarp && !puppet && J.torso.current ? mChest.current?.getObjectByName("heroHarp") : null;
    if (harpG && harpG.visible && J.torso.current) {
      const tor = J.torso.current;
      root.current?.updateMatrixWorld(true);
      const flick = pluckFlick(pluckAge(harpPluck.at));
      const sx = HARP_STR_X[harpPluck.string] ?? 0;
      for (let i = 0; i < 2; i++) {
        const a = J.arm[i]!.current, f = J.fore[i]!.current, fist = i === 0 ? (J.fist[i]!.current ?? J.hand[i]!.current) : (J.open[i]!.current ?? J.hand[i]!.current);
        if (!a || !f) continue;
        if (i === 0) _flG.set(HARP_HOLD_L[0], HARP_HOLD_L[1], HARP_HOLD_L[2]);
        else _flG.set(HARP_PLUCK_R[0] + sx * 0.7 + flick * 0.035, HARP_PLUCK_R[1] + flick * 0.02, HARP_PLUCK_R[2] + flick * 0.05);
        harpG.localToWorld(_flG);
        tor.worldToLocal(_flG);
        const sh = P.arm[i]!.sh;
        a.position.set(sh.x - P.waist.x, sh.y - P.waist.y, sh.z - P.waist.z);
        const L = P.ga[i]!;
        _flPole.set(i === 0 ? -0.9 : 0.9, -0.7, 0.25);
        _flT.copy(_flG);
        for (let it = 0; it < 4; it++) {
          solveTwoBone(a, f, _flT, L[0], L[1] + (i === 0 ? 0.058 : 0.04), _flPole);
          if (!fist) break;
          tor.updateMatrixWorld(true);
          if (i === 0) _flF.copy(FIST_C);
          else _flF.set(0, -0.075, -0.02);
          fist.localToWorld(_flF);
          tor.worldToLocal(_flF);
          _flT.add(_flG).sub(_flF);
        }
        const hd = J.hand[i]!.current;
        if (hd) hd.quaternion.identity();
      }
    }

    // Shoulder caps follow half of each arm's final turn (after the idle roll and the grip IK).
    for (let i = 0; i < 2; i++) {
      const c = J.cap[i]!.current;
      const a = J.arm[i]!.current;
      if (c && a) {
        c.position.copy(a.position);
        // Run 293d: while the left hand is on the hilt the arm is turned far across the chest; the cap follows it
        // more so the green doesn't poke through the sleeve.
        c.quaternion.copy(_qI).slerp(a.quaternion, i === 0 ? 0.5 + 0.5 * gw : 0.5);
      }
    }
    const holdBow = Boolean(mBow.current?.children.some((c) => c.visible));
    const gripKite = Boolean(live.gliding);
    const holdR = holdBow || gripKite || Boolean(mHand.current?.children.some((c) => c.visible)); // NUM-116: right hand stays open to pluck the harp
    const holdL = holdBow || gripKite || (heavy ? gw > 0.5 && Boolean(blade?.visible) : Boolean(gear?.shieldUp.current?.visible)) || (playingHarp && !puppet); // NUM-116: left fist steadies the harp frame
    for (const [k, on] of [[0, holdL], [1, holdR]] as const) {
      const o = J.open[k]!.current;
      const f = J.fist[k]!.current;
      const m = J.mudra[k]!.current;
      // Run 309: Big Daddy rests both hands on his knees in the "inner peace" circle (nothing is held then).
      const zen = live.bigDaddy && !on;
      // NUM-57: the fists gesture closes empty hands.
      const fistG = !on && !live.titlePose && !puppet && !isP2 && gestureW(activeFace, "fists") > 0.5;
      if (o && f) {
        o.visible = !on && !zen && !fistG;
        f.visible = on || fistG;
      }
      if (m) m.visible = zen;
    }
    // NUM-186: the visible hero ends on the same kneeling pose, with his own knees on the pitch.
    if (kneeSource.current) endVisibleKnee(kneeSource.current);
    // NUM-178 smooth: helper bone k takes (k + 1) / 4 of each arm's final turn.
    for (let i = 0; i < 2; i++) {
      const a = J.arm[i]!.current;
      if (!a) continue;
      for (let k = 0; k < 3; k++) {
        const hb = helpBone[i]![k]!.current;
        if (!hb) continue;
        hb.position.copy(a.position);
        hb.quaternion.copy(_qI).slerp(a.quaternion, (k + 1) / 4);
      }
    }
    // NUM-216: during his knee ball match the hero wears his Blue team shirt on his torso and both sleeves.
    if (!puppet && !isP2) applyHeroTeamShirt(root.current, heroShirtOn() ? HERO_TEAM : null);
  });
  const at = (p: THREE.Vector3, parent?: THREE.Vector3): [number, number, number] => (parent ? [p.x - parent.x, p.y - parent.y, p.z - parent.z] : [p.x, p.y, p.z]);
  const back = (p: THREE.Vector3): [number, number, number] => [-p.x, -p.y, -p.z];
  // The live torso anchor sits at 0.58 (bodyLift space); his waist is higher, so the back mount drops to match.
  const backY = (RIG_TORSO_Y - (P.waist.y * RIG_K + RIG_Y)) / RIG_K;
  return (
    <group position={[0, RIG_Y, 0]}>
    <group ref={lieG}>
    <group ref={scab} visible={false}>
      <Scabbard g={scabG} />
    </group>
    <group ref={root} name="nhRoot" scale={RIG_K * AB.tall}>
      <HeroGarments
        age={age}
        root={root}
        torso={J.torso}
        waistRestY={P.waist.y}
        hipRestY={P.leg[0]!.hip.y}
        rest={P.rest}
        arm={[J.arm[0]!, J.arm[1]!]}
        fore={[J.fore[0]!, J.fore[1]!]}
        help={helpBone}
        leg={[J.leg[0]!, J.leg[1]!]}
        shin={[J.shin[0]!, J.shin[1]!]}
        bindKey={P}
      />
      <group ref={J.torso} name="nhTorso" position={at(P.waist)}>
        <group scale={[AB.chest, 1, AB.chestDepth]}>
        <group position={back(P.waist)}>
          <TorsoPart B={B} garment />
          <CrotchPart B={B} garment />
        </group>
        </group>
        {/* NUM-116 CHEST_MOUNT: live-torso point p lands on his torso joint at backY + p / RIG_K (same mapping as the back mount). */}
        <group ref={mChest} name="nhChestMount" position={[0, backY, 0]} scale={1 / RIG_K} />
        <group ref={mBack} position={[0, backY + MOUNT.backDy, MOUNT.backDz]} scale={1 / RIG_K}>
          <group ref={mStow} matrixAutoUpdate={false} matrix={STOW} />
          <group ref={mSheath} position={[MOUNT.sheath.x, MOUNT.sheath.y, MOUNT.sheath.z]} />
        </group>
        <group ref={J.head} position={[P.neck.x - P.waist.x, P.neck.y - P.waist.y + UPPER_DROP, P.neck.z - P.waist.z]}>
          <group ref={mHead} name="nhHeadMount" position={[0, (RIG_TORSO_Y - RIG_Y) / RIG_K - (P.neck.y + UPPER_DROP), 0]} scale={1 / RIG_K} />
          <group scale={AB.head}>
          <group position={back(P.neck)}>
            <HeadPart G={G} face={puppet ? undefined : faceRig} puppet={puppet} />
          </group>
          </group>
        </group>
        {[0, 1].map((i) => {
          const A = P.arm[i]!;
          return (
            <group key={`cap${i}`} ref={J.cap[i]} position={at(A.sh, P.waist)}>
              <group position={back(A.sh)}>
                <CapPart B={B} i={i} />
              </group>
            </group>
          );
        })}
        {[0, 1].map((i) => {
          const A = P.arm[i]!;
          return (
            <group key={`sh${i}`} position={at(A.sh, P.waist)}>
              <group scale={[AB.arm, 1, AB.arm]}>
                <ShoulderJoin B={B} i={i} />
              </group>
            </group>
          );
        })}
        {[0, 1].map((i) =>
          [0, 1, 2].map((k) => <group key={`help${i}-${k}`} ref={helpBone[i]![k]} name={`nhHelp${i}_${k}`} position={at(P.arm[i]!.sh, P.waist)} />),
        )}
        {[0, 1].map((i) => {
          const A = P.arm[i]!;
          return (
            <group key={i} ref={J.arm[i]} name={`nhArm${i}`} position={at(A.sh, P.waist)}>
              <group scale={[AB.arm, 1, AB.arm]}>
              <group position={back(A.sh)}>
                <UpperArmPart B={B} i={i} cap={false} garment />
              </group>
              </group>
              <group ref={J.fore[i]} name={`nhFore${i}`} position={at(A.el, A.sh)}>
                <group scale={[AB.arm, 1, AB.arm]}>
                <group position={back(A.el)}>
                  <ForeArmPart B={B} i={i} garment />
                </group>
                </group>
                {i === 0 ? <group ref={mFore} position={[MOUNT.fore.x, MOUNT.fore.y, MOUNT.fore.z]} scale={1 / RIG_K} /> : null}
                <group ref={J.hand[i]} name={`nhHand${i}`} position={at(A.wr, A.el)}>
                  <group position={back(A.wr)}>
                    <HandPart G={G} B={B} i={i} tilt={0} open={J.open[i]} fist={J.fist[i]} mudra={J.mudra[i]} />
                  </group>
                  {i === 0 ? <group ref={mBow} name="nhBowMount" position={[MOUNT.bowHand.x, MOUNT.bowHand.y, MOUNT.bowHand.z]} scale={1 / RIG_K} /> : null}
                  {i === 1 ? <group ref={mHand} name="nhHandMount" position={[MOUNT.hand.x, MOUNT.hand.y, MOUNT.hand.z]} scale={1 / RIG_K} /> : null}
                </group>
              </group>
            </group>
          );
        })}
      </group>
      {[0, 1].map((i) => {
        const L = P.leg[i]!;
        return (
          <group key={i} ref={J.leg[i]} name={`nhLeg${i}`} position={at(L.hip)}>
            <group scale={[AB.leg, 1, AB.leg]}>
            <group position={back(L.hip)}>
              <ThighPart B={B} i={i} garment />
            </group>
            </group>
            <group ref={J.shin[i]} name={`nhShin${i}`} position={at(L.knee, L.hip)}>
              <group scale={[AB.leg, 1, AB.leg]}>
              <group position={back(L.knee)}>
                <ShinPart B={B} i={i} garment />
              </group>
              </group>
              <group ref={J.boot[i]} name={`nhBoot${i}`} position={at(L.ank, L.knee)}>
                <group position={back(L.ank)}>
                  <FootPart B={B} i={i} />
                </group>
              </group>
            </group>
          </group>
        );
      })}
    </group>
    </group>
    </group>
  );
}
const P_len = (a: THREE.Vector3, b: THREE.Vector3) => a.distanceTo(b);
