import * as THREE from "three";
import { moodOf } from "../../babble";
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import {
  BROW_X, BROW_Y, C, EYE_X, EYE_Y, HAND_TWIST, HEAD_C, HEAD_K, HEAD_PIVOT_Y, HEAD_R, HIP_Y, LEG_K, MOUNT, TORSO_K, UPPER_DROP,
  browCardGeo, eyeCardGeo, eyeOrient, faceAt, hairPaint, headPoint, heroBrowMap, heroEyeMap, heroGeos, IRIS_PX, lath, legPt, patch, sm, sweep, torsoPt, V, weaveTex,
} from "./heroProposal";
import { live } from "../live";
import { applyFolkKneel, type FolkKneel } from "../kneeGround";
import { getLifePose, type LifePose } from "../npcLifePose";
import { dismountCurve, lieCrossedCurve, mountCurve, swimCurve } from "../npcLifeRules";
import { applyRestLimbs, beginRestFrame, getRestContact, resolveRestContact, restTable } from "./restContact";

const _lifeE = new THREE.Euler(0, 0, 0, "XYZ");
const _lifeQ = new THREE.Quaternion();

function setBoneE(b: THREE.Bone, x: number, y: number, z: number, blend = 1) {
  _lifeE.set(x, y, z, "XYZ");
  _lifeQ.setFromEuler(_lifeE);
  if (blend >= 0.999) b.quaternion.copy(_lifeQ);
  else b.quaternion.slerp(_lifeQ, blend);
}

function applyLifePose(
  pose: LifePose,
  b: THREE.Bone[],
  place: THREE.Group | null,
  tSec: number,
  kBlend: number,
) {
  const u = Math.max(0, Math.min(1, pose.u));
  if (pose.kind === "ride" || pose.kind === "mount" || pose.kind === "dismount") {
    const c = pose.kind === "mount" ? mountCurve(u) : pose.kind === "dismount" ? dismountCurve(u) : { reach: 1, sideOffset: 0, heightOffset: 1.06, legSwing: 0, seatBlend: 1 };
    const sb = c.seatBlend;
    const bob = pose.kind === "ride" ? Math.sin(tSec * (5.5 + (pose.speed ?? 0) * 1.1)) * 0.045 * Math.min(1, (pose.speed ?? 0) / 3) : 0;
    const blend = Math.max(sb, c.reach * 0.85, c.legSwing) * kBlend;
    setBoneE(b[J.root]!, -0.06 * sb, 0, 0, blend);
    setBoneE(b[J.torso]!, 0.12 * sb + bob, 0, 0, blend);
    setBoneE(b[J.head]!, -0.08 * sb, 0, 0, blend);
    // Seated astride with knees gripping saddle; right leg swings cleanly up and over during mount/dismount
    setBoneE(b[J.legL]!, 0.82 * sb, 0.18 * sb, 0.42 * sb, blend);
    setBoneE(b[J.shinL]!, -0.95 * sb, 0, 0, blend);
    setBoneE(b[J.legR]!, 0.82 * sb + c.legSwing * 0.35, -0.18 * sb, -0.42 * sb - c.legSwing * 1.15, blend);
    setBoneE(b[J.shinR]!, -0.95 * sb - c.legSwing * 0.45, 0, 0, blend);
    // Hands forward gripping reins (or reaching up to saddle during mount)
    setBoneE(b[J.armL]!, 0.62 * sb + 0.55 * c.reach * (1 - sb), 0.1, 0.18, blend);
    setBoneE(b[J.armR]!, 0.62 * sb + 0.45 * c.reach * (1 - sb), -0.1, -0.18, blend);
    setBoneE(b[J.foreL]!, 0.85 * sb + 0.4 * c.reach * (1 - sb), 0, 0.08, blend);
    setBoneE(b[J.foreR]!, 0.85 * sb + 0.4 * c.reach * (1 - sb), 0, -0.08, blend);
    return;
  }

  if (pose.kind === "lieCrossed") {
    const c = lieCrossedCurve(u);
    const breath = Math.sin(tSec * 1.35) * 0.025 * c.recline;
    const blend = Math.min(1, u * 1.6) * kBlend;
    if (place) place.position.y += c.dropY;
    // Smooth kneel (0..0.42) -> smooth recline onto back/elbow (0.42..1.0)
    setBoneE(b[J.root]!, c.recline * 1.28, 0, 0, blend);
    setBoneE(b[J.torso]!, -c.kneel * (1 - c.recline) * 0.25 - c.recline * 0.36 + breath, 0, 0, blend);
    setBoneE(b[J.head]!, -c.recline * 0.42, Math.sin(tSec * 0.55) * 0.18 * c.recline, 0, blend);
    // Kneeling legs smoothly transition into relaxed crossed legs by the fire!
    const kn = c.kneel * (1 - c.recline);
    const cr = c.crossLegs;
    // Left leg: slightly bent outward support leg
    setBoneE(b[J.legL]!, 1.35 * kn + 0.38 * c.recline, 0.08 * cr, 0.16 * cr, blend);
    setBoneE(b[J.shinL]!, -1.65 * kn - 0.58 * c.recline, 0, 0, blend);
    // Right leg: raised and crossed clearly over the left knee/shin!
    setBoneE(b[J.legR]!, 1.35 * kn + 0.68 * c.recline + 0.22 * cr, 0.46 * cr, -0.34 * cr, blend);
    setBoneE(b[J.shinR]!, -1.65 * kn - 0.72 * c.recline - 0.45 * cr, 0, -0.28 * cr, blend);
    // Arms: left arm relaxed behind/propping head, right arm resting comfortably on belly/side
    setBoneE(b[J.armL]!, -0.35 * c.recline + 0.35 * kn, 0.15 * c.recline, 0.48 * c.recline, blend);
    setBoneE(b[J.foreL]!, 0.95 * c.recline, 0, 0.2 * c.recline, blend);
    setBoneE(b[J.armR]!, 0.25 * c.recline + 0.35 * kn, -0.15 * c.recline, -0.28 * c.recline, blend);
    setBoneE(b[J.foreR]!, 0.85 * c.recline, 0, -0.2 * c.recline, blend);
    return;
  }

  if (pose.kind === "swim") {
    const c = swimCurve(u);
    const blend = u * kBlend;
    const ph = tSec * 3.8;
    const kick = Math.sin(ph * 2.2) * 0.36;
    if (place) place.position.y += c.floatY;
    // Horizontal face-down front crawl with head lifted to breathe
    setBoneE(b[J.root]!, -c.pitch, 0, Math.sin(ph) * 0.16 * u, blend);
    setBoneE(b[J.torso]!, 0.12 * u, Math.sin(ph) * 0.18 * u, 0, blend);
    setBoneE(b[J.head]!, 0.86 * u, Math.sin(ph) * 0.25 * u, 0, blend);
    // Alternating front-crawl arm strokes
    setBoneE(b[J.armL]!, Math.sin(ph) * 1.45 + 0.9, 0.15, 0.32 + Math.max(0, Math.cos(ph)) * 0.35, blend);
    setBoneE(b[J.armR]!, Math.sin(ph + Math.PI) * 1.45 + 0.9, -0.15, -0.32 - Math.max(0, Math.cos(ph + Math.PI)) * 0.35, blend);
    setBoneE(b[J.foreL]!, 0.45 + Math.max(0, Math.cos(ph)) * 0.75, 0, 0.08, blend);
    setBoneE(b[J.foreR]!, 0.45 + Math.max(0, Math.cos(ph + Math.PI)) * 0.75, 0, -0.08, blend);
    // Flutter kick
    setBoneE(b[J.legL]!, kick, 0, 0.08, blend);
    setBoneE(b[J.legR]!, -kick, 0, -0.08, blend);
    setBoneE(b[J.shinL]!, -0.25 - Math.max(0, kick) * 0.5, 0, 0, blend);
    setBoneE(b[J.shinR]!, -0.25 - Math.max(0, -kick) * 0.5, 0, 0, blend);
    return;
  }

  if (pose.kind === "cook") {
    const st = pose.stage ?? "knead";
    const w = Math.sin(tSec * 5.2);
    const blend = kBlend;
    if (st === "knead") {
      setBoneE(b[J.torso]!, -0.24 + Math.abs(w) * 0.06, 0, 0, blend);
      setBoneE(b[J.head]!, -0.32, Math.sin(tSec * 1.4) * 0.1, 0, blend);
      setBoneE(b[J.armL]!, 0.85 + w * 0.18, 0.12, 0.14, blend);
      setBoneE(b[J.armR]!, 0.85 - w * 0.18, -0.12, -0.14, blend);
      setBoneE(b[J.foreL]!, 0.75, 0, 0.1, blend);
      setBoneE(b[J.foreR]!, 0.75, 0, -0.1, blend);
    } else if (st === "slideIn" || st === "pullOut" || st === "loadPeel") {
      const push = st === "slideIn" ? u : st === "pullOut" ? 1 - u : 0.25;
      setBoneE(b[J.torso]!, -0.12 - push * 0.18, 0, 0, blend);
      setBoneE(b[J.armL]!, 0.9 + push * 0.45, 0.18, 0.12, blend);
      setBoneE(b[J.armR]!, 0.95 + push * 0.45, -0.18, -0.12, blend);
      setBoneE(b[J.foreL]!, 0.55 - push * 0.25, 0, 0.12, blend);
      setBoneE(b[J.foreR]!, 0.55 - push * 0.25, 0, -0.12, blend);
    } else {
      // tendFire / serve
      setBoneE(b[J.torso]!, -0.1 + Math.sin(tSec * 2.2) * 0.05, 0, 0, blend);
      setBoneE(b[J.armL]!, 0.75 + Math.sin(tSec * 3.1) * 0.12, 0.15, 0.16, blend);
      setBoneE(b[J.armR]!, 0.8 + Math.cos(tSec * 3.1) * 0.12, -0.15, -0.16, blend);
      setBoneE(b[J.foreL]!, 0.8, 0, 0.1, blend);
      setBoneE(b[J.foreR]!, 0.8, 0, -0.1, blend);
    }
    return;
  }

  if (pose.kind === "swing") {
    // NUM-165 stage 2: an armed villager fighting an enemy swings the right arm down and across, again and again
    const sw = Math.sin(tSec * 6.5);
    const blend = kBlend;
    setBoneE(b[J.torso]!, -0.08, sw * 0.25, 0, blend);
    setBoneE(b[J.armR]!, 1.9 + sw * 0.9, -0.2, -0.3, blend);
    setBoneE(b[J.foreR]!, 0.35, 0, 0, blend);
    setBoneE(b[J.armL]!, 0.6, 0.2, 0.3, blend);
    return;
  }

  if (pose.kind === "tag") {
    const blend = kBlend * 0.9;
    setBoneE(b[J.torso]!, -0.22, 0, 0, blend);
    setBoneE(b[J.armR]!, 1.35 + Math.sin(tSec * 9) * 0.12, -0.08, -0.15, blend);
    setBoneE(b[J.foreR]!, 0.25, 0, 0, blend);
    return;
  }

  if (pose.kind === "doorReach") {
    const blend = u * kBlend;
    setBoneE(b[J.armR]!, 1.15, -0.1, -0.12, blend);
    setBoneE(b[J.foreR]!, 0.45, 0, -0.05, blend);
    return;
  }

  if (pose.kind === "stretch") {
    const s = Math.sin(u * Math.PI);
    const blend = s * kBlend;
    setBoneE(b[J.torso]!, 0.18 * s, 0, 0, blend);
    setBoneE(b[J.armL]!, 2.65, 0, 0.35, blend);
    setBoneE(b[J.armR]!, 2.65, 0, -0.35, blend);
    setBoneE(b[J.foreL]!, 0.35, 0, 0.1, blend);
    setBoneE(b[J.foreR]!, 0.35, 0, -0.1, blend);
    return;
  }

  if (pose.kind === "carryWood") {
    const blend = kBlend;
    // Cradle the 3-log bundle in both arms in front of the chest while walking
    setBoneE(b[J.torso]!, 0.08, 0, 0, blend);
    setBoneE(b[J.armL]!, 0.78, 0.22, 0.14, blend);
    setBoneE(b[J.armR]!, 0.78, -0.22, -0.14, blend);
    setBoneE(b[J.foreL]!, 1.05, 0, 0.24, blend);
    setBoneE(b[J.foreR]!, 1.05, 0, -0.24, blend);
    return;
  }

  if (pose.kind === "crouchPlace") {
    const dip = Math.sin(u * Math.PI);
    const blend = Math.max(0.2, dip) * kBlend;
    if (place) place.position.y -= 0.28 * dip;
    setBoneE(b[J.torso]!, -0.45 * dip, 0, 0, blend);
    setBoneE(b[J.head]!, -0.28 * dip, 0, 0, blend);
    setBoneE(b[J.legL]!, 0.85 * dip, 0, 0.06, blend);
    setBoneE(b[J.shinL]!, -1.15 * dip, 0, 0, blend);
    setBoneE(b[J.legR]!, 0.85 * dip, 0, -0.06, blend);
    setBoneE(b[J.shinR]!, -1.15 * dip, 0, 0, blend);
    setBoneE(b[J.armL]!, 0.95 * dip + 0.35, 0.18, 0.1, blend);
    setBoneE(b[J.armR]!, 0.95 * dip + 0.35, -0.18, -0.1, blend);
    setBoneE(b[J.foreL]!, 0.65, 0, 0.12, blend);
    setBoneE(b[J.foreR]!, 0.65, 0, -0.12, blend);
    return;
  }

  if (pose.kind === "rubSticks") {
    const blend = kBlend;
    const rub = Math.sin(tSec * 24) * 0.24;
    if (place) place.position.y -= 0.34;
    setBoneE(b[J.torso]!, -0.48, 0, 0, blend);
    setBoneE(b[J.head]!, -0.42, 0, 0, blend);
    setBoneE(b[J.legL]!, 1.25, 0, 0.1, blend);
    setBoneE(b[J.shinL]!, -1.65, 0, 0, blend);
    setBoneE(b[J.legR]!, 1.15, 0, -0.1, blend);
    setBoneE(b[J.shinR]!, -1.55, 0, 0, blend);
    setBoneE(b[J.armL]!, 1.05 + rub, 0.32, 0.08, blend);
    setBoneE(b[J.armR]!, 1.05 - rub, -0.32, -0.08, blend);
    setBoneE(b[J.foreL]!, 0.95 - rub * 0.5, 0, 0.28, blend);
    setBoneE(b[J.foreR]!, 0.95 + rub * 0.5, 0, -0.28, blend);
    return;
  }

  if (pose.kind === "placeFlame") {
    const reach = Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.65);
    const blend = kBlend;
    if (place) place.position.y -= 0.32;
    setBoneE(b[J.torso]!, -0.52 - 0.18 * reach, 0, 0, blend);
    setBoneE(b[J.head]!, -0.35, 0, 0, blend);
    setBoneE(b[J.legL]!, 1.2, 0, 0.1, blend);
    setBoneE(b[J.shinL]!, -1.6, 0, 0, blend);
    setBoneE(b[J.legR]!, 1.1, 0, -0.1, blend);
    setBoneE(b[J.shinR]!, -1.5, 0, 0, blend);
    setBoneE(b[J.armL]!, 1.05 + 0.42 * reach, 0.2, 0.08, blend);
    setBoneE(b[J.armR]!, 1.05 + 0.42 * reach, -0.2, -0.08, blend);
    setBoneE(b[J.foreL]!, 0.55 - 0.22 * reach, 0, 0.16, blend);
    setBoneE(b[J.foreR]!, 0.55 - 0.22 * reach, 0, -0.16, blend);
  }
}
import type { FolkSpec } from "./folkSpec";

/**
 * Run 422 FOLK_RIG (Payton, 2026-12-07: "they should look MUCH closer to me", "every one should look like they're from
 * the same world"). Villagers are now built from the hero's own sculpted parts (heroProposal.tsx): his head with the
 * nose, lips and chin in the mesh, his painted eyes and brows, round ears, five-finger hands, shirt, trousers with
 * folds and laced boots, plus villager clothing (vests, dresses with laced bodices, aprons, coats, cloaks, robes,
 * sweaters, overalls, suspenders), sculpted hair in eleven styles, beards, glasses and hats (straw, felt, caps,
 * berets, feather caps, hoods, helms, kerchiefs, bonnets, wizard hats). A stable figure per villager (height,
 * shoulders, belly, legs, limbs, head) keeps them individuals, not hero clones.
 *
 * iPad budget: every part is bound rigidly to one of 22 bones and merged into ONE skinned mesh per material
 * (cloth, leather/metal, skin, hair, two eye decals, brows): about 7 draws per villager (the old villagers were
 * ~120). The bones copy the live villager joints (actors.tsx Humanoid) every frame, like HeroProposalRig, so every
 * existing villager animation (walk, chores, sitting, waving, cheering, talking) drives them unchanged.
 * `?folk=old` shows the previous villagers.
 */
export const FOLK_ON: boolean =
  typeof window === "undefined" || typeof window.location === "undefined" || new URLSearchParams(window.location.search).get("folk") !== "old";

/* ------------------------------------------------------------------ bones */
// Run 430 FACES: browL/browR (tilt + raise) and three extra mouth shapes (smile, frown, round "O") that swap in
// like the open/fist hands, so villagers can look happy, mad, scared, surprised, sleepy and sad.
const J = { root: 0, torso: 1, head: 2, armL: 3, armR: 4, foreL: 5, foreR: 6, handL: 7, handR: 8, legL: 9, legR: 10, shinL: 11, shinR: 12, footL: 13, footR: 14, eyes: 15, mouth: 16, openL: 17, openR: 18, fistL: 19, fistR: 20, skirt: 21, browL: 22, browR: 23, mSmile: 24, mFrown: 25, mO: 26 } as const;
const PARENT = [-1, 0, 1, 1, 1, 3, 4, 5, 6, 0, 0, 9, 10, 11, 12, 2, 2, 7, 8, 7, 8, 0, 2, 2, 2, 2, 2];
export { J as FOLK_BONES, PARENT as FOLK_PARENT, FOLK_K as FOLK_SCALE };
const NB = PARENT.length;
const HEAD_SHRINK = 0.12;

type Mat = "cloth" | "solid" | "skin" | "hair" | "eyeL" | "eyeR" | "brow";
type Part = { g: THREE.BufferGeometry; j: number; m: Mat; c: string; blend?: boolean };

/* ------------------------------------------------------------------ materials (shared by every villager) */
const MATS = new Map<string, THREE.Material>();
function folkMat(m: Mat): THREE.Material {
  let x = MATS.get(m);
  if (x) return x;
  if (m === "cloth") x = patch(new THREE.MeshLambertMaterial({ vertexColors: true, map: weaveTex() ?? undefined }), "folk-cloth", null);
  else if (m === "solid") x = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), "folk-solid", null);
  else if (m === "skin") x = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), "folk-skin", new THREE.Color(C.skin).lerp(new THREE.Color("#d8452e"), 0.5));
  else if (m === "hair") {
    const src = hairPaint("#ffffff", true) as THREE.MeshLambertMaterial;
    const h = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    h.onBeforeCompile = src.onBeforeCompile;
    h.customProgramCacheKey = () => "folk-hair";
    x = h;
  } else {
    const map = m === "brow" ? heroBrowMap() : heroEyeMap(m === "eyeL" ? "L" : "R");
    x = new THREE.MeshBasicMaterial({
      map: map ?? undefined, vertexColors: m === "brow", transparent: true, alphaTest: m === "brow" ? 0.08 : 0.06, depthWrite: true,
      toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    // NUM-123 (Run 452 TODO): scared / startled villagers get the cartoon "wide eyes" look: the painted iris shrinks
    // toward its centre and the ring it leaves fills with eye white. Per villager via the `aIris` vertex attribute
    // (the eye materials are shared by every villager, so a uniform would change them all). Same maths as the hero's
    // NUM-57 iris shader.
    if (m === "eyeL" || m === "eyeR") folkIrisShader(x as THREE.MeshBasicMaterial, m === "eyeL" ? "L" : "R");
  }
  MATS.set(m, x);
  return x;
}

/** NUM-123: iris size comes from the per-vertex `aIris` attribute (1 = as painted). */
function folkIrisShader(m: THREE.MeshBasicMaterial, side: "R" | "L") {
  const cx = side === "L" ? IRIS_PX.w - IRIS_PX.cx : IRIS_PX.cx;
  m.customProgramCacheKey = () => "folk-eye-iris";
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uIrisC = { value: new THREE.Vector2(cx / IRIS_PX.w, 1 - IRIS_PX.cy / IRIS_PX.h) };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aIris; varying float vIris;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvIris = aIris;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vIris; uniform vec2 uIrisC;")
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  if ( vIris < 0.995 && vIris > 0.05 ) {
    vec2 PX = vec2( ${IRIS_PX.w.toFixed(1)}, ${IRIS_PX.h.toFixed(1)} );
    vec2 dp = ( vMapUv - uIrisC ) * PX;
    float d = length( dp );
    float R = ${IRIS_PX.r.toFixed(1)};
    vec3 c0 = sampledDiffuseColor.rgb;
    float irisK = ( 1.0 - smoothstep( 0.03, 0.06, dot( c0, vec3( 0.3, 0.59, 0.11 ) ) ) ) * smoothstep( -0.006, 0.0, c0.b - c0.r ) * step( d, R + 8.0 );
    if ( irisK > 0.0 ) {
      vec4 s2 = texture2D( map, uIrisC + dp / ( vIris * PX ) );
      float inK = 1.0 - smoothstep( R * vIris - 5.0, R * vIris + 5.0, d );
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

/* ------------------------------------------------------------------ helpers */
const D = Math.PI / 180;
const gs = (q: number) => Math.exp(-q);
const M4 = () => new THREE.Matrix4();
const tf = (g: THREE.BufferGeometry, m: THREE.Matrix4) => g.clone().applyMatrix4(m);
const TS = M4().makeTranslation(0, HIP_Y * LEG_K, 0).multiply(M4().makeScale(1, TORSO_K, 1)).multiply(M4().makeTranslation(0, -HIP_Y, 0));
const LS = M4().makeScale(1, LEG_K, 1);
// Run 424 SHORT_LEGS: the head follows the lowered hips (UPPER_DROP) so it stays on the neck.
const HS = M4().makeTranslation(0, UPPER_DROP, 0).multiply(M4().makeTranslation(0, HEAD_PIVOT_Y, 0)).multiply(M4().makeScale(HEAD_K, HEAD_K, HEAD_K)).multiply(M4().makeTranslation(0, -HEAD_PIVOT_Y, 0));
const dirA = (a: number, e: number) => V(Math.sin(a * D) * Math.cos(e * D), Math.sin(e * D), -Math.cos(a * D) * Math.cos(e * D));
const onHead = (a: number, e: number, lift: number) => {
  const p = headPoint(dirA(a, e));
  return p.addScaledVector(p.clone().sub(HEAD_C).normalize(), lift);
};
const jit = (n: number) => Math.sin(n * 12.9898) * 0.5 + Math.sin(n * 4.1414) * 0.5;
function shade(hex: string, k: number) {
  const c = new THREE.Color(hex);
  if (k < 0) c.multiplyScalar(1 + k);
  else c.lerp(new THREE.Color(1, 1, 1), k);
  return "#" + c.getHexString();
}
/** Inner copy with flipped winding, so open cloth shells (vests, skirts, cloaks) show their inside. */
function twoSided(g: THREE.BufferGeometry, inset = 0.0025) {
  const a = g.index ? g.toNonIndexed() : g.clone();
  if (!a.getAttribute("normal")) a.computeVertexNormals();
  const b = a.clone();
  const p = b.getAttribute("position") as THREE.BufferAttribute, n = b.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) - n.getX(i) * inset, p.getY(i) - n.getY(i) * inset, p.getZ(i) - n.getZ(i) * inset);
    n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  }
  for (let i = 0; i < p.count; i += 3) {
    for (const at of [p, n]) {
      const x = at.getX(i + 1), y = at.getY(i + 1), z = at.getZ(i + 1);
      at.setXYZ(i + 1, at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2));
      at.setXYZ(i + 2, x, y, z);
    }
  }
  const out = new THREE.BufferGeometry();
  for (const k of ["position", "normal"] as const) {
    const A = a.getAttribute(k).array as Float32Array, Bv = b.getAttribute(k).array as Float32Array;
    const arr = new Float32Array(A.length + Bv.length);
    arr.set(A, 0);
    arr.set(Bv, A.length);
    out.setAttribute(k, new THREE.BufferAttribute(arr, 3));
  }
  return out;
}
/** Open lathe (phi range): a garment shell with a front or side opening. Profile top-down [r, y]; front is −z (phi π). */
function shell(prof: [number, number][], segs: number, phiStart: number, phiLen: number, o: { sz?: number; ripple?: (th: number, y: number) => number } = {}) {
  const g = new THREE.LatheGeometry([...prof].reverse().map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), segs, phiStart, phiLen);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i);
    const y = p.getY(i), r = Math.hypot(x, z);
    if (o.ripple && r > 0.002) {
      const k = (r + o.ripple(Math.atan2(x, z), y)) / r;
      x *= k;
      z *= k;
    }
    p.setXYZ(i, x, y, z * (o.sz ?? 1));
  }
  g.computeVertexNormals();
  return twoSided(g);
}
const FRONT_GAP = (gap: number): [number, number] => [Math.PI + gap, Math.PI * 2 - 2 * gap];

/* ------------------------------------------------------------------ hair */
type HairOut = { hair: THREE.BufferGeometry[]; solid: { g: THREE.BufferGeometry; c: string }[] };
function hairShell(line: (a: number) => number, thick: (a: number, e: number, v: number) => number, o: { a0?: number; a1?: number; eTop?: number; cols?: number; rows?: number } = {}) {
  const cols = o.cols ?? 40, rows = o.rows ?? 12, a0 = o.a0 ?? -180, a1 = o.a1 ?? 180, eTop = o.eTop ?? 90;
  const pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const a = a0 + ((a1 - a0) * i) / cols, v = j / rows, e0 = line(a);
      const e = e0 + (eTop - e0) * (1 - (1 - v) * (1 - v));
      const p = headPoint(dirA(a, e));
      p.addScaledVector(p.clone().sub(HEAD_C).normalize(), thick(a, e, v));
      pos.push(p.x, p.y, p.z);
    }
  const W = cols + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const lockG = (pts: THREE.Vector3[], r0: number, flat = 0.4, rootIn = true) =>
  sweep(pts, (t) => r0 * (rootIn ? 0.35 + 0.65 * sm(0, 0.3, t) : 1) * (1 - 0.88 * Math.pow(t, 1.4)) + 0.0006, { segs: 12, n: 10, flat, capEnd: true, capStart: true });
const lay = (a0: number, e0: number, a1: number, e1: number, l0: number, l1: number, r0: number, flat = 0.4, bow = 0.006) =>
  lockG([0, 0.33, 0.66, 1].map((u) => onHead(a0 + (a1 - a0) * u, e0 + (e1 - e0) * u, l0 + (l1 - l0) * u + bow * Math.sin(Math.PI * u))), r0, flat);

function buildHair(s: FolkSpec, capped: boolean, seed: number): HairOut {
  const out: HairOut = { hair: [], solid: [] };
  const st = s.hairStyle;
  const longish = st === "long" || st === "braid" || st === "pony" || st === "bun";
  let n = seed;
  if (st === "bald") {
    // A ring of hair round the sides and back (an elder's horseshoe), short and close.
    out.hair.push(hairShell((a) => 6 - 30 * sm(95, 150, Math.abs(a)), (_a, _e, v) => 0.004 + 0.006 * Math.sin(Math.PI * Math.min(1, v * 1.1)), { a0: 62, a1: 298, eTop: 38, cols: 30, rows: 6 }));
    for (let i = 0; i < 10; i++, n++) {
      const a = 70 + i * 22 + jit(n) * 6;
      out.hair.push(lay(a, 30, a + jit(n + 1) * 6, 4 - 30 * sm(95, 150, Math.abs(((a + 180) % 360) - 180)), 0.006, 0.01, 0.016));
    }
    return out;
  }
  // Hairline: high on the forehead (fringe covers it), over the ears, down at the nape; long styles reach lower.
  const nape = longish ? -34 : st === "curly" ? -14 : -8;
  const line = (a: number) => {
    const aa = Math.abs(a);
    const front = st === "parted" || st === "short" ? 30 : 26;
    return aa < 40 ? front : aa < 80 ? front - 2 - (aa - 40) * 0.32 : 12 + (nape - 12) * sm(92, 150, aa);
  };
  const vol = st === "curly" ? 0.022 : st === "wavy" || st === "messy" ? 0.016 : st === "short" ? 0.008 : 0.013;
  out.hair.push(hairShell(line, (a, e, v) => 0.004 + vol * sm(0, 0.35, v) * (1 - 0.15 * sm(66, 88, e)) + 0.008 * gs((a * a) / 1600) * (1 - v) * (st === "short" ? 0.3 : 1)));
  // Fringe: bangs over the forehead (parted: swept to one side; long: framing the face).
  const part = st === "parted" ? 22 : st === "pony" || st === "bun" ? 0 : null;
  if (part !== null) {
    for (let i = 0; i < 9; i++, n++) {
      const a = -48 + i * 12;
      const away = a < part ? -1 : 1;
      out.hair.push(lay(part + (a - part) * 0.2, 74, a + away * 10, 26 + jit(n) * 4, 0.014, 0.02, 0.022, 0.32));
    }
  } else if (!longish || st === "long" || st === "braid") {
    const BANG = [20, 13, 17, 10, 14, 9, 15, 12, 19];
    for (let i = 0; i < 9; i++, n++) {
      const a = -44 + i * 11 + jit(n) * 3;
      out.hair.push(lay(a * 0.6, 66, a + (i % 2 ? -5 : 5), (st === "short" ? 24 : BANG[i]!) + jit(n + 2) * 2, 0.022, 0.026, st === "short" ? 0.016 : 0.021, 0.3));
    }
  }
  // Body locks round the head.
  if (!capped || st === "long" || st === "braid") {
    const count = st === "short" ? 12 : 16;
    for (let i = 0; i < count; i++, n++) {
      const a = -170 + (360 / count) * i + jit(n) * 5;
      if (Math.abs(a) < 48) continue;
      const back = Math.abs(a) > 100;
      const e1 = back ? nape + 4 + jit(n + 3) * 4 : 12 + jit(n + 4) * 5;
      const wave = st === "wavy" ? 0.012 : st === "messy" ? 0.02 * Math.abs(jit(n + 6)) : 0.005;
      out.hair.push(lay(a, capped ? 40 : 66, a + jit(n + 1) * 10, e1, 0.012, 0.014 + wave, st === "short" ? 0.018 : 0.026, 0.36, wave));
    }
  }
  if (!capped && (st === "spiky" || st === "messy")) {
    const spikes = st === "spiky" ? 9 : 7;
    for (let k = 0; k < spikes; k++, n++) {
      const a = -160 + k * (320 / (spikes - 1)) + jit(n) * 10;
      const e = 58 + jit(n + 1) * 12;
      const lift = (st === "spiky" ? 0.06 : 0.035) + 0.015 * Math.abs(jit(n + 2));
      const pts = [0, 0.25, 0.5, 0.75, 1].map((w) => onHead(a * (0.4 + 0.6 * w), 84 + (e - 84) * (0.4 + 0.6 * w), 0.006 + lift * Math.pow(w, 1.3)).add(V(0, 0.006 * w, 0.02 * w * w)));
      out.hair.push(sweep(pts, (t) => 0.024 * (0.3 + 0.7 * sm(0, 0.2, t)) * Math.pow(1 - Math.pow(t, 1.1), 1.4) + 0.0003, { segs: 14, n: 10, flat: 0.75, capEnd: true, capStart: true, up: onHead(a, e, 0).sub(HEAD_C).normalize() }));
    }
  }
  if (st === "curly") {
    // Little rolled curls all over the cap.
    for (let i = 0; i < (capped ? 14 : 34); i++, n++) {
      const a = -180 + ((i * 137.5) % 360);
      const e = capped ? 8 + (i % 4) * 7 : 6 + ((i * 53) % 78);
      if (Math.abs(a) < 30 && e < 40) continue;
      const c0 = onHead(a, e, 0.02);
      const nrm = c0.clone().sub(HEAD_C).normalize();
      const t1 = new THREE.Vector3().crossVectors(nrm, V(0, 1, 0)).normalize();
      if (t1.lengthSq() < 0.1) t1.set(1, 0, 0);
      const t2 = new THREE.Vector3().crossVectors(nrm, t1);
      const pts = Array.from({ length: 7 }, (_, k) => {
        const th = (k / 6) * Math.PI * 1.6;
        return c0.clone().addScaledVector(t1, Math.cos(th) * 0.011).addScaledVector(t2, Math.sin(th) * 0.011).addScaledVector(nrm, k * 0.0012);
      });
      out.hair.push(sweep(pts, (t) => 0.0075 * (1 - 0.5 * t), { segs: 10, n: 8, capEnd: true, capStart: true }));
    }
  }
  if (st === "long") {
    // A curtain of long locks down the back to the shoulder blades, two framing the face.
    for (let i = 0; i < 13; i++, n++) {
      const a = 70 + i * (220 / 12) + jit(n) * 4;
      const p0 = onHead(a, 40, 0.012), p1 = onHead(a, -20, 0.022);
      const out1 = V(Math.sin(a * D), 0, -Math.cos(a * D));
      const p2 = V(p1.x + out1.x * 0.02, HEAD_C.y - 0.2, p1.z + Math.max(0.03, out1.z * 0.03) + 0.02);
      const p3 = V(p2.x * 1.05, HEAD_C.y - 0.33 - 0.02 * Math.abs(jit(n + 1)), p2.z + 0.03);
      out.hair.push(sweep([p0, p1, p2, p3], (t) => 0.026 * (1 - 0.55 * Math.pow(t, 1.6)) + 0.002, { segs: 18, n: 10, flat: 0.45, capEnd: true, capStart: true }));
    }
    for (const sd of [-1, 1]) {
      const p0 = onHead(sd * 56, 40, 0.012), p1 = onHead(sd * 64, -15, 0.018);
      out.hair.push(sweep([p0, p1, V(p1.x + sd * 0.012, HEAD_C.y - 0.2, p1.z + 0.01), V(p1.x + sd * 0.02, HEAD_C.y - 0.28, p1.z + 0.03)], (t) => 0.022 * (1 - 0.6 * t) + 0.002, { segs: 14, n: 10, flat: 0.45, capEnd: true, capStart: true }));
    }
  }
  if (st === "braid" || st === "pony") {
    // Gathered at the back: a tie, then a braid of linked twists or a soft tail.
    const tie = st === "pony" ? onHead(180, 26, 0.014) : onHead(180, -18, 0.018);
    const tieG = lath([[0.001, 0.012], [0.016, 0.01], [0.019, 0], [0.016, -0.01], [0.001, -0.012]], 12);
    tieG.rotateX(Math.PI / 2 - 0.5);
    tieG.translate(tie.x, tie.y, tie.z);
    out.solid.push({ g: tieG, c: s.ribbon ?? "#6a3a2a" });
    if (st === "braid") {
      for (let k = 0; k < 7; k++) {
        const y = tie.y - 0.025 - k * 0.032, z = tie.z + 0.012 + k * 0.004;
        const seg = lath([[0.001, 0.02], [0.012, 0.016], [0.018, 0], [0.012, -0.016], [0.001, -0.02]], 12, { sx: 1.1 - k * 0.04, sz: 0.85 - k * 0.03 });
        seg.rotateZ((k % 2 ? 1 : -1) * 0.35);
        seg.translate((k % 2 ? 1 : -1) * 0.004, y, z);
        out.hair.push(seg);
      }
      const tuft = lockG([V(0, tie.y - 0.245, tie.z + 0.04), V(0, tie.y - 0.27, tie.z + 0.044), V(0, tie.y - 0.3, tie.z + 0.046)], 0.016, 0.7, false);
      out.hair.push(tuft);
    } else {
      out.hair.push(sweep([tie.clone().add(V(0, 0, 0.006)), tie.clone().add(V(0, -0.05, 0.035)), tie.clone().add(V(0, -0.14, 0.045)), tie.clone().add(V(0, -0.23, 0.03))], (t) => 0.026 * (0.8 + 0.4 * Math.sin(Math.PI * Math.min(1, t * 1.6))) * (1 - 0.85 * Math.pow(t, 1.5)) + 0.002, { segs: 18, n: 12, flat: 0.7, capEnd: true, capStart: true }));
    }
  }
  if (st === "bun") {
    const c0 = onHead(180, 48, 0.03);
    const bun = lath([[0.001, 0.034], [0.024, 0.028], [0.036, 0.006], [0.034, -0.016], [0.02, -0.03], [0.001, -0.034]], 16, { ripple: (th, y) => 0.002 * Math.sin(th * 5 + y * 200) });
    bun.rotateX(0.7);
    bun.translate(c0.x, c0.y, c0.z + 0.012);
    out.hair.push(bun);
  }
  return out;
}

/* ------------------------------------------------------------------ hats (raw head space) */
function brimDeform(g: THREE.BufferGeometry, curl: number, r0: number, r1: number) {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i) - HEAD_C.z, r = Math.hypot(x, z);
    const s = Math.sin(Math.atan2(x, z));
    p.setY(i, p.getY(i) + curl * s * s * sm(r0, r1, r) - 0.008 * sm(r0, r1, r) * (1 - s * s));
  }
  g.computeVertexNormals();
  return g;
}
function buildHat(s: FolkSpec): { cloth: { g: THREE.BufferGeometry; c: string }[]; solid: { g: THREE.BufferGeometry; c: string }[] } {
  const cloth: { g: THREE.BufferGeometry; c: string }[] = [], solid: { g: THREE.BufferGeometry; c: string }[] = [];
  const cz = HEAD_C.z + 0.004;
  const at = (g: THREE.BufferGeometry, tilt = -0.06) => {
    g.translate(0, 0, cz);
    g.translate(0, -HEAD_C.y, -HEAD_C.z);
    g.rotateX(tilt);
    g.translate(0, HEAD_C.y, HEAD_C.z);
    return g;
  };
  const band = (y0: number, y1: number, r: number, c: string, sz = 1.08) => cloth.push({ g: at(lath([[r, y1], [r + 0.002, (y0 + y1) / 2], [r, y0]], 32, { sz })), c });
  switch (s.hat) {
    case "straw": {
      solid.push({ g: at(lath([[0.093, 1.44], [0.095, 1.49], [0.086, 1.532], [0.055, 1.548], [0.001, 1.55]], 32, { sz: 1.08, ripple: (th, y) => 0.0012 * Math.sin(th * 40 + y * 300) })), c: s.hatCol });
      solid.push({ g: at(brimDeform(lath([[0.205, 1.446], [0.2, 1.452], [0.095, 1.456], [0.095, 1.444], [0.2, 1.44], [0.206, 1.438]], 40, { sz: 1.04, ripple: (th) => 0.004 * Math.sin(th * 9) }), 0.012, 0.11, 0.2)), c: shade(s.hatCol, 0.05) });
      band(1.45, 1.472, 0.096, s.hatBand);
      break;
    }
    case "felt": {
      cloth.push({ g: at(lath([[0.094, 1.44], [0.096, 1.5], [0.088, 1.548], [0.06, 1.56], [0.03, 1.548], [0.001, 1.552]], 32, { sz: 1.1 })), c: s.hatCol });
      cloth.push({ g: at(brimDeform(lath([[0.17, 1.448], [0.165, 1.454], [0.096, 1.456], [0.096, 1.444], [0.165, 1.442], [0.17, 1.44]], 36, { sz: 1.08 }), 0.04, 0.11, 0.17)), c: shade(s.hatCol, -0.08) });
      band(1.448, 1.468, 0.097, s.hatBand);
      break;
    }
    case "cap":
    case "feather": {
      const dome = lath([[0.098, 1.432], [0.1, 1.47], [0.092, 1.515], [0.062, 1.545], [0.001, 1.552]], 32, { sz: 1.08, ripple: (th, y) => 0.0015 * Math.sin(th * 8) * sm(1.46, 1.52, y) });
      if (s.hat === "feather") {
        const p = dome.getAttribute("position");
        for (let i = 0; i < p.count; i++) {
          const z = p.getZ(i), y = p.getY(i);
          if (z > 0) p.setZ(i, z + 0.05 * sm(1.47, 1.55, y) * (z / 0.1) ** 2);
          if (z > 0) p.setY(i, y + 0.02 * sm(1.47, 1.55, y) * (z / 0.1));
        }
        dome.computeVertexNormals();
      }
      cloth.push({ g: at(dome), c: s.hatCol });
      if (s.hat === "cap") {
        const sh = new THREE.Shape();
        sh.absellipse(0, 0, 0.085, 0.06, Math.PI, Math.PI * 2, false, 0);
        const brim = new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 16 });
        brim.rotateX(Math.PI / 2 - 0.2);
        brim.translate(0, 1.446, -0.082);
        cloth.push({ g: at(brim), c: shade(s.hatCol, -0.1) });
      } else {
        // A red feather swept back along the side.
        const f = sweep([V(0.09, 1.47, 0.0), V(0.1, 1.5, 0.05), V(0.095, 1.54, 0.12), V(0.08, 1.57, 0.17)], (t) => 0.012 * Math.sin(Math.PI * Math.min(1, 0.1 + t)) + 0.001, { segs: 14, n: 8, flat: 0.25, capEnd: true, capStart: true, up: V(1, 0, 0) });
        cloth.push({ g: at(f), c: "#b8342a" });
      }
      break;
    }
    case "beret": {
      const b = lath([[0.096, 1.45], [0.112, 1.475], [0.108, 1.502], [0.07, 1.52], [0.001, 1.524]], 32, { sz: 1.06 });
      b.translate(0, -1.48, 0).rotateZ(0.22).translate(0.006, 1.48, 0);
      cloth.push({ g: at(b), c: s.hatCol });
      const st = lath([[0.001, 1.538], [0.006, 1.536], [0.005, 1.52], [0.001, 1.518]], 10);
      st.translate(0, -1.48, 0).rotateZ(0.22).translate(0.006, 1.48, 0);
      cloth.push({ g: at(st), c: s.hatCol });
      break;
    }
    case "helm": {
      solid.push({ g: at(lath([[0.093, 1.41], [0.096, 1.455], [0.09, 1.5], [0.064, 1.53], [0.001, 1.543]], 32, { sz: 1.07 }), 0), c: "#8a9098" });
      solid.push({ g: at(lath([[0.099, 1.424], [0.1, 1.416], [0.098, 1.408], [0.092, 1.408]], 32, { sz: 1.07 }), 0), c: "#6a7078" });
      solid.push({ g: at(sweep([V(0, 1.43, -0.1), V(0, 1.4, -0.103), V(0, 1.37, -0.098)], () => 0.0075, { segs: 6, n: 8, flat: 0.5, capEnd: true, capStart: true }), 0), c: "#7a8088" });
      break;
    }
    case "wizard": {
      const cone = lath([[0.096, 1.45], [0.086, 1.52], [0.064, 1.6], [0.04, 1.68], [0.018, 1.75], [0.001, 1.8]], 28, { sz: 1.06 });
      const p = cone.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        p.setZ(i, p.getZ(i) + 1.6 * Math.max(0, y - 1.6) ** 2);
      }
      cone.computeVertexNormals();
      cloth.push({ g: at(cone, 0), c: s.hatCol });
      cloth.push({ g: at(brimDeform(lath([[0.19, 1.45], [0.185, 1.456], [0.096, 1.458], [0.096, 1.446], [0.185, 1.444], [0.19, 1.442]], 36, { sz: 1.06 }), 0.01, 0.11, 0.19), 0), c: shade(s.hatCol, -0.1) });
      break;
    }
    case "hood": {
      const hood = hairShell((a) => (Math.abs(a) < 62 ? 46 - Math.abs(a) * 0.35 : -60), (a, e, v) => 0.024 + 0.012 * sm(0, 0.4, v) + 0.01 * gs(((Math.abs(a) - 62) ** 2) / 200) * (1 - v), { rows: 12, cols: 40 });
      cloth.push({ g: twoSided(hood), c: s.hatCol });
      break;
    }
    case "kerchief":
    case "bonnet": {
      const k = hairShell((a) => (Math.abs(a) < 70 ? 34 : 34 - 70 * sm(70, 160, Math.abs(a))), (_a, _e, v) => 0.02 + 0.006 * sm(0, 0.4, v), { rows: 10, cols: 40 });
      cloth.push({ g: twoSided(k), c: s.hatCol });
      if (s.hat === "kerchief") {
        for (const sd of [-1, 1]) {
          const kn = lath([[0.001, 0.016], [0.014, 0.012], [0.018, 0], [0.012, -0.014], [0.001, -0.018]], 10);
          kn.rotateZ(sd * 0.9);
          const q = onHead(180, -20, 0.03);
          kn.translate(q.x + sd * 0.014, q.y, q.z);
          cloth.push({ g: kn, c: shade(s.hatCol, -0.08) });
        }
      } else {
        // Bonnet: a soft brim round the face and a ribbon under the chin.
        cloth.push({ g: sweep(Array.from({ length: 9 }, (_, i) => onHead(-80 + i * 20, 34 - 30 * Math.abs(i - 4) / 4 + 10, 0.03)), () => 0.012, { segs: 24, n: 10, flat: 0.5, capEnd: true, capStart: true }), c: shade(s.hatCol, 0.1) });
        solid.push({ g: sweep([onHead(-84, -10, 0.006), onHead(-40, -78, 0.008), onHead(0, -88, 0.008), onHead(40, -78, 0.008), onHead(84, -10, 0.006)], () => 0.003, { segs: 20, n: 6, capEnd: true, capStart: true }), c: s.hatBand });
      }
      break;
    }
  }
  return { cloth, solid };
}

/* ------------------------------------------------------------------ beard, glasses */
function beardGeo(kind: "short" | "full" | "long") {
  const out: THREE.BufferGeometry[] = [];
  const cols = 26, rows = 9;
  const pos: number[] = [], idx: number[] = [];
  const eTop = kind === "short" ? -30 : -18;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const a = -96 + (192 * i) / cols, v = j / rows;
      const e = -88 + (eTop + 30 * sm(40, 96, Math.abs(a)) - -88) * v;
      const p = headPoint(dirA(a, e));
      const mouth = gs((a * a) / 500 + ((e + 37) ** 2) / 40);
      const th = (kind === "short" ? 0.006 : 0.012) * (1 - 0.6 * v) + (kind === "short" ? 0 : 0.01 * (1 - v) * gs((a * a) / 1500)) - 0.006 * mouth;
      p.addScaledVector(p.clone().sub(HEAD_C).normalize(), Math.max(0.001, th));
      pos.push(p.x, p.y, p.z);
    }
  const W = cols + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    const ai = -96 + (192 * (i + 0.5)) / cols, ej = -88 + ((eTop + 30 * sm(40, 96, Math.abs(ai)) + 88) * (j + 0.5)) / rows;
    if (Math.abs(ai) < 22 && ej > -44 && ej < -28) continue; // leave the mouth clear
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  out.push(twoSided(g, 0.002));
  if (kind === "long") {
    const c0 = onHead(0, -80, 0.01);
    out.push(sweep([c0, c0.clone().add(V(0, -0.08, -0.025)), c0.clone().add(V(0, -0.2, -0.02)), c0.clone().add(V(0, -0.3, 0.0))], (t) => 0.05 * (1 - 0.8 * Math.pow(t, 1.3)) + 0.003, { segs: 18, n: 14, flat: 0.55, capEnd: true, capStart: true }));
  }
  return out;
}
function mustacheGeo() {
  return [-1, 1].map((sd) => {
    const pts = [0, 0.33, 0.66, 1].map((u) => faceAt(sd * (0.002 + u * 0.026), HEAD_C.y - 0.47 * HEAD_R.y - u * u * 0.014).add(V(0, 0, -0.004 + u * 0.002)));
    return sweep(pts, (t) => 0.0065 * (1 - 0.7 * t) + 0.0008, { segs: 10, n: 8, flat: 0.55, capEnd: true, capStart: true });
  });
}
function glassesGeo() {
  const out: THREE.BufferGeometry[] = [];
  const centers = [-1, 1].map((sd) => faceAt(sd * EYE_X, EYE_Y).add(V(0, 0, -0.012)));
  for (const c of centers)
    out.push(sweep(Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return c.clone().add(V(Math.cos(a) * 0.019, Math.sin(a) * 0.016, 0)); }), () => 0.0016, { closed: true, segs: 28, n: 6, up: V(0, 0, 1) }));
  out.push(sweep([centers[0]!.clone().add(V(0.019, 0.002, 0)), V(0, centers[0]!.y + 0.006, centers[0]!.z - 0.002), centers[1]!.clone().add(V(-0.019, 0.002, 0))], () => 0.0015, { segs: 8, n: 6, capEnd: true, capStart: true }));
  for (const sd of [-1, 1]) out.push(sweep([centers[sd < 0 ? 0 : 1]!.clone().add(V(sd * 0.02, 0.002, 0)), V(sd * 0.082, EYE_Y + 0.004, -0.02), V(sd * 0.084, EYE_Y - 0.004, 0.02)], () => 0.0014, { segs: 10, n: 6, capEnd: true, capStart: true }));
  return out;
}

/* ------------------------------------------------------------------ the builder */
type Built = { geos: Partial<Record<Mat, THREE.BufferGeometry>>; rest: THREE.Vector3[]; soleY: number; mouthRel: THREE.Vector3 };
const CACHE = new Map<string, Built>();


/** NUM-209: the shared satchel strap was shaped to clear the hero's bib and pocket.
 *  Fit each villager's strap to the clothes that villager actually wears, awake or asleep. */
function fittedSatchelStrap(strap: THREE.BufferGeometry, parts: Part[], n = 6): THREE.BufferGeometry {
  const p = strap.getAttribute("position") as THREE.BufferAttribute;
  const rows = Math.floor(p.count / n);
  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < p.count; i++) { yMin = Math.min(yMin, p.getY(i)); yMax = Math.max(yMax, p.getY(i)); }
  const clothing = parts.filter((pt) => pt.j === J.torso && (pt.m === "cloth" || pt.m === "solid"));
  type Tri = { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; y0: number; y1: number };
  const tris: Tri[] = [];
  for (const pt of clothing) {
    const q = pt.g.getAttribute("position");
    const ix = pt.g.getIndex();
    const count = ix ? ix.count : q.count;
    for (let k = 0; k < count; k += 3) {
      const a = new THREE.Vector3().fromBufferAttribute(q, ix ? ix.getX(k) : k);
      const b = new THREE.Vector3().fromBufferAttribute(q, ix ? ix.getX(k + 1) : k + 1);
      const c = new THREE.Vector3().fromBufferAttribute(q, ix ? ix.getX(k + 2) : k + 2);
      const y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y);
      if (y1 >= yMin && y0 <= yMax) tris.push({ a, b, c, y0, y1 });
    }
  }
  const ray = new THREE.Ray(), hit = new THREE.Vector3();
  const surface = (at: THREE.Vector3, dir: THREE.Vector3): number | null => {
    ray.origin.set(dir.x * 0.6, at.y, dir.z * 0.6);
    ray.direction.set(-dir.x, 0, -dir.z);
    let best = Infinity;
    for (const t of tris) {
      if (at.y < t.y0 || at.y > t.y1) continue;
      if (ray.intersectTriangle(t.a, t.b, t.c, false, hit)) {
        const d = hit.distanceTo(ray.origin);
        if (d < 0.6 && d < best) best = d;
      }
    }
    return Number.isFinite(best) ? 0.6 - best : null;
  };
  const shifts: THREE.Vector3[] = [];
  for (let r = 0; r < rows; r++) {
    const c = new THREE.Vector3();
    for (let k = 0; k < n; k++) c.add(new THREE.Vector3().fromBufferAttribute(p, r * n + k));
    c.divideScalar(n);
    const radius = Math.hypot(c.x, c.z);
    const dir = new THREE.Vector3(c.x / (radius || 1), 0, c.z / (radius || 1));
    let shift = new THREE.Vector3();
    const mid = surface(c, dir);
    if (mid !== null) {
      // Keep every edge of the band just outside the clothing.
      let delta = mid + 0.005 - radius;
      for (let k = 0; k < n; k++) {
        const v = new THREE.Vector3().fromBufferAttribute(p, r * n + k);
        const vr = Math.hypot(v.x, v.z);
        const vd = new THREE.Vector3(v.x / (vr || 1), 0, v.z / (vr || 1));
        const vs = surface(v, vd);
        if (vs !== null) {
          const along = vd.dot(dir);
          delta = Math.max(delta, (vs + 0.0015 - vr) * along);
        }
      }
      shift = dir.clone().multiplyScalar(delta);
    }
    shifts.push(shift);
  }
  for (let r = 0; r < rows; r++) {
    const sh = shifts[r]!;
    for (let k = 0; k < n; k++) {
      const i = r * n + k;
      p.setXYZ(i, p.getX(i) + sh.x, p.getY(i) + sh.y, p.getZ(i) + sh.z);
    }
  }
  p.needsUpdate = true;
  strap.computeVertexNormals();
  strap.computeBoundingBox();
  strap.computeBoundingSphere();
  return strap;
}



/** NUM-209: a thin waistband or belt that follows the villager's own shirt and outer clothes. */
function fittedWaistBand(original: THREE.BufferGeometry, parts: Part[], halfHeight: number, thickness: number): THREE.BufferGeometry {
  const op = original.getAttribute("position");
  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < op.count; i++) {
    yMin = Math.min(yMin, op.getY(i));
    yMax = Math.max(yMax, op.getY(i));
  }
  const midY = (yMin + yMax) / 2;
  const rows = 48, n = 8;
  type Tri = { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3 };
  const tris: Tri[] = [];
  for (const pt of parts) {
    if (pt.j !== J.torso || pt.m !== "cloth") continue;
    const q = pt.g.getAttribute("position"), ix = pt.g.getIndex();
    const count = ix ? ix.count : q.count;
    for (let k = 0; k < count; k += 3) {
      const ia = ix ? ix.getX(k) : k, ib = ix ? ix.getX(k + 1) : k + 1, ic = ix ? ix.getX(k + 2) : k + 2;
      const ya = q.getY(ia), yb = q.getY(ib), yc = q.getY(ic);
      if (Math.max(ya, yb, yc) < midY - halfHeight - 0.012 || Math.min(ya, yb, yc) > midY + halfHeight + 0.012) continue;
      tris.push({
        a: new THREE.Vector3().fromBufferAttribute(q, ia),
        b: new THREE.Vector3().fromBufferAttribute(q, ib),
        c: new THREE.Vector3().fromBufferAttribute(q, ic),
      });
    }
  }
  const ray = new THREE.Ray(), hit = new THREE.Vector3(), dir = new THREE.Vector3();
  const radii: number[] = [];
  const surface = (y: number, dx: number, dz: number): number => {
    ray.origin.set(dx * 0.6, y, dz * 0.6);
    ray.direction.set(-dx, 0, -dz);
    let best = Infinity;
    for (const t of tris) {
      if (ray.intersectTriangle(t.a, t.b, t.c, false, hit)) best = Math.min(best, hit.distanceTo(ray.origin));
    }
    return Number.isFinite(best) && best < 0.6 ? 0.6 - best : 0;
  };
  for (let r = 0; r < rows; r++) {
    const a = (r / rows) * Math.PI * 2;
    dir.set(Math.sin(a), 0, Math.cos(a));
    let radius = 0;
    for (const dy of [-halfHeight, 0, halfHeight]) radius = Math.max(radius, surface(midY + dy, dir.x, dir.z));
    radii.push(radius);
  }
  // Never leave a missing section; bridge any gap from neighbouring sections.
  for (let r = 0; r < rows; r++) {
    if (radii[r]! > 0) continue;
    let nearest = 0.14;
    for (let k = 1; k < rows; k++) {
      const v = radii[(r + k) % rows]! || radii[(r - k + rows) % rows]!;
      if (v > 0) { nearest = v; break; }
    }
    radii[r] = nearest;
  }
  const pos: number[] = [], idx: number[] = [];
  for (let r = 0; r < rows; r++) {
    const a = (r / rows) * Math.PI * 2;
    const dx = Math.sin(a), dz = Math.cos(a);
    for (let k = 0; k < n; k++) {
      const th = (k / n) * Math.PI * 2;
      const rad = radii[r]! + 0.001 + thickness * (1 + Math.cos(th));
      pos.push(dx * rad, midY + Math.sin(th) * halfHeight, dz * rad);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < n; k++) {
      const a = r * n + k, b = ((r + 1) % rows) * n + k;
      const c = r * n + (k + 1) % n, d = ((r + 1) % rows) * n + (k + 1) % n;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  // Make sure the outer face points away from the body.
  {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const P = g.getAttribute("position");
    a.fromBufferAttribute(P, idx[0]!); b.fromBufferAttribute(P, idx[1]!); c.fromBufferAttribute(P, idx[2]!);
    const normal = b.sub(a).cross(c.sub(a));
    if (normal.x * a.x + normal.z * a.z < 0) flipWinding(g);
  }
  g.computeVertexNormals();
  original.dispose();
  return g;
}

/** Put the buckle directly on the front of the villager's fitted belt, keeping its shape. */
function fittedBuckle(buckle: THREE.BufferGeometry, belt: THREE.BufferGeometry): THREE.BufferGeometry {
  buckle.computeBoundingBox();
  const box = buckle.boundingBox!;
  const c = box.getCenter(new THREE.Vector3());
  const bp = belt.getAttribute("position");
  let front = Infinity;
  for (let i = 0; i < bp.count; i++) {
    if (Math.abs(bp.getX(i) - c.x) < 0.025) front = Math.min(front, bp.getZ(i));
  }
  if (Number.isFinite(front)) {
    buckle.translate(0, 0, front + 0.002 - box.max.z);
    buckle.computeBoundingBox();
    buckle.computeBoundingSphere();
  }
  return buckle;
}

export function buildFolk(s: FolkSpec): Built {
  const hit = CACHE.get(s.key);
  if (hit) return hit;
  const G = heroGeos();
  const B = G.bodyRig;
  const parts: Part[] = [];
  const add = (g: THREE.BufferGeometry | null | undefined, j: number, m: Mat, c: string, blend?: boolean) => { if (g) parts.push({ g, j, m, c, blend }); };
  const top = s.top;
  const long = top === "dress" || top === "pinafore" || top === "robe";
  const sleeveCol = top === "coat" || top === "robe" || top === "sweater" || top === "guard" ? s.outer : s.shirt;
  const torsoCol = top === "tunic" || top === "smock" || top === "sweater" || top === "guard" ? s.outer : s.shirt;
  const legCol = top === "overalls" ? s.pants : s.pants;

  /* torso (torso space) */
  const T = (g: THREE.BufferGeometry) => tf(g, TS);
  add(T(B.neck), J.torso, "skin", "#ffffff");
  add(T(B.torso), J.torso, "cloth", torsoCol);
  add(T(B.collar), J.torso, "cloth", top === "sweater" ? shade(s.outer, -0.1) : torsoCol);
  if (top === "overalls") {
    for (const g of [B.bib, B.bibPocket, B.waistband, B.strapJoin, ...B.ovStrap]) add(T(g), J.torso, "cloth", s.pants);
    for (const g of [...B.strapBuckle, ...B.strapBtn]) add(T(g), J.torso, "solid", "#c9a24a");
  } else {
    add(fittedWaistBand(T(B.waistband), parts, 0.016, 0.002), J.torso, "cloth", long ? torsoCol : s.pants);
  }
  if (top === "suspenders") {
    for (const g of B.ovStrap) add(T(g), J.torso, "solid", s.belt);
    for (const sd of [-1, 1]) add(T(sweep([V(sd * 0.078, 1.226, -0.104), V(sd * 0.08, 1.13, -0.118), V(sd * 0.076, 1.0, -0.114), V(sd * 0.07, 0.905, -0.1)], () => 0.012, { segs: 16, n: 10, flat: 0.38, capStart: true, capEnd: true, up: V(0, 0, 1) })), J.torso, "solid", s.belt);
  }
  const vestProf: [number, number][] = [[0.07, 1.258], [0.112, 1.232], [0.148, 1.172], [0.169, 1.1], [0.169, 1.04], [0.151, 0.97], [0.148, 0.9], [0.15, 0.85]];
  if (top === "vest" || top === "guard") {
    const [ps, pl] = FRONT_GAP(top === "guard" ? 0.02 : 0.3);
    add(T(shell(vestProf, 40, ps, pl, { sz: 0.72 })), J.torso, top === "guard" ? "solid" : "cloth", top === "guard" ? "#8a9098" : shade(s.outer, -0.05));
    if (top === "vest") for (let k = 0; k < 3; k++) add(T(lath([[0.001, 0.003], [0.006, 0.0024], [0.0068, 0], [0.006, -0.0024], [0.001, -0.003]], 10).rotateX(Math.PI / 2).translate(-0.044, 1.13 - k * 0.07, -0.118 + k * 0.004)), J.torso, "solid", "#c9a24a");
  }
  if (top === "coat") {
    const [ps, pl] = FRONT_GAP(0.22);
    add(T(shell([...vestProf.slice(0, 6), [0.152, 0.9], [0.17, 0.78], [0.2, 0.62], [0.215, 0.52]], 40, ps, pl, { sz: 0.74, ripple: (th, y) => 0.006 * Math.sin(th * 7) * sm(0.86, 0.6, y) })), J.torso, "cloth", s.outer);
  }
  if (top === "tunic" || top === "smock") {
    add(T(shell([[0.142, 0.95], [0.146, 0.9], [0.166, 0.8], [0.18, 0.72], top === "smock" ? [0.192, 0.6] : [0.183, 0.68]], 40, 0, Math.PI * 2, { sz: 0.76, ripple: (th, y) => 0.006 * Math.sin(th * 9) * sm(0.88, 0.7, y) })), J.torso, "cloth", s.outer);
  }
  if (top === "dress" || top === "pinafore" || top === "robe") {
    // Laced bodice (dress) or a closed robe front.
    if (top !== "robe") {
      add(T(shell([[0.126, 1.17], [0.152, 1.12], [0.166, 1.06], [0.156, 1.0], [0.142, 0.96], [0.14, 0.9]], 36, 0, Math.PI * 2, { sz: 0.71 })), J.torso, "cloth", s.outer);
      for (let k = 0; k < 4; k++) {
        const y0 = 1.14 - k * 0.055;
        for (const sd of [-1, 1]) add(T(sweep([V(-sd * 0.02, y0, -0.118), V(sd * 0.02, y0 - 0.045, -0.116)], () => 0.0022, { segs: 6, n: 6, capEnd: true, capStart: true })), J.torso, "solid", "#2a2018");
      }
    } else {
      add(T(shell(vestProf, 40, 0, Math.PI * 2, { sz: 0.71 })), J.torso, "cloth", s.outer);
    }
    const hem = s.kid ? 0.36 : top === "robe" ? 0.14 : 0.24;
    const skirt = lath([[0.142, 0.95], [0.148, 0.9], [0.178, 0.78], [0.212, 0.62], [0.24, 0.46], [0.258, hem + 0.04], [0.262, hem]], 44, { sz: 0.82, ripple: (th, y) => 0.008 * Math.sin(th * 11 + y * 4) * sm(0.86, 0.4, y) });
    add(twoSided(skirt), J.skirt, "cloth", s.outer);
    if (top !== "robe") add(lath([[0.264, hem + 0.022], [0.268, hem + 0.012], [0.266, hem], [0.26, hem]], 44, { sz: 0.82, ripple: (th) => 0.008 * Math.sin(th * 11) }), J.skirt, "cloth", shade(s.outer, -0.25));
  }
  if (s.apron) {
    // A proper front apron: a bib panel on the chest, a curved skirt panel that hugs the hips (hangs with the legs, not the
    // torso), a waist band with ties knotted in a bow at the back, and a neck loop.
    add(T(sweep([V(0, 1.2, -0.146), V(0, 1.1, -0.152), V(0, 0.99, -0.15), V(0, 0.92, -0.146)], (t) => 0.008 + 0.002 * t, { segs: 10, n: 14, flat: 6.2 - 1.6 * 0, capStart: true, capEnd: true, up: V(1, 0, 0) })), J.torso, "cloth", s.apron);
    add(T(sweep([V(-0.05, 1.19, -0.144), V(-0.03, 1.27, -0.05), V(0, 1.285, 0.0), V(0.03, 1.27, -0.05), V(0.05, 1.19, -0.144)], () => 0.0045, { segs: 20, n: 6, capEnd: true, capStart: true, up: V(0, 1, 0) })), J.torso, "cloth", shade(s.apron, -0.12));
    const lp: [number, number][] = long
      ? [[0.15, 0.92], [0.158, 0.9], [0.188, 0.78], [0.222, 0.62], [0.25, 0.46], [0.256, 0.42]]
      : [[0.158, 0.92], [0.17, 0.86], [0.18, 0.76], [0.186, 0.64], [0.188, 0.54], [0.188, 0.5]];
    add(shell(lp, 24, Math.PI - 0.74, 1.48, { sz: long ? 0.84 : 0.66, ripple: (th, y) => 0.004 * Math.sin(th * 9 + y * 6) * sm(0.9, 0.5, y) }), J.skirt, "cloth", s.apron);
    add(shell([[lp[lp.length - 1]![0] + 0.003, 0.52], [lp[lp.length - 1]![0] + 0.004, lp[lp.length - 1]![1]]], 24, Math.PI - 0.74, 1.48, { sz: long ? 0.84 : 0.66 }), J.skirt, "cloth", shade(s.apron, -0.22));
    add(T(sweep(Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; return V(Math.sin(a) * 0.148, 0.915, Math.cos(a) * 0.098); }), () => 0.0085, { closed: true, segs: 36, n: 6, flat: 0.45, up: V(0, 1, 0) })), J.torso, "cloth", shade(s.apron, -0.12));
    for (const sd of [-1, 1]) {
      add(T(lath([[0.001, 0.016], [0.011, 0.012], [0.015, 0], [0.011, -0.012], [0.001, -0.016]], 10, { sx: 1.2, sz: 0.7 }).rotateZ(sd * 1.15).translate(sd * 0.022, 0.915, 0.112)), J.torso, "cloth", shade(s.apron, -0.12));
      add(T(sweep([V(sd * 0.008, 0.912, 0.11), V(sd * 0.022, 0.86, 0.118), V(sd * 0.034, 0.8, 0.122)], (t) => 0.007 * (1 - 0.3 * t), { segs: 8, n: 8, flat: 0.35, capStart: true, capEnd: true, up: V(0, 0, 1) })), J.torso, "cloth", shade(s.apron, -0.12));
    }
    add(T(lath([[0.001, 0.008], [0.009, 0.006], [0.01, 0], [0.009, -0.006], [0.001, -0.008]], 10).rotateX(Math.PI / 2).translate(0, 0.915, 0.108)), J.torso, "cloth", shade(s.apron, -0.25));
  }
  if (top === "cloak" || top === "cape") {
    const hem = top === "cloak" ? 0.3 : 0.62;
    add(T(shell([[0.08, 1.272], [0.15, 1.25], [0.2, 1.19], [0.206, 1.08], [0.214, 0.92], [0.236, 0.72], [0.25, hem]], 36, -1.25, 2.5, { sz: 0.92, ripple: (th, y) => 0.01 * Math.sin(th * 8) * sm(1.1, 0.7, y) })), J.torso, "cloth", s.outer);
    add(T(sweep(Array.from({ length: 9 }, (_, i) => { const a = -2.3 + (i / 8) * 4.6; return V(Math.sin(a) * 0.09, 1.262, Math.cos(a) * 0.07); }), () => 0.014, { segs: 20, n: 8, flat: 0.7, capEnd: true, capStart: true, up: V(0, 1, 0) })), J.torso, "cloth", shade(s.outer, -0.15));
    add(T(lath([[0.001, 0.004], [0.012, 0.003], [0.013, 0], [0.012, -0.003], [0.001, -0.004]], 14).rotateX(Math.PI / 2).translate(0, 1.24, -0.075)), J.torso, "solid", "#c9a24a");
  }
  if (s.shawl) {
    const [ps, pl] = FRONT_GAP(0.25);
    add(T(shell([[0.07, 1.278], [0.15, 1.25], [0.235, 1.18], [0.238, 1.1], [0.22, 1.05]], 36, ps, pl, { sz: 0.74, ripple: (th, y) => 0.005 * Math.sin(th * 10) * sm(1.2, 1.06, y) })), J.torso, "cloth", s.shawl);
  }
  if (s.scarf) {
    add(T(sweep(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return V(Math.sin(a) * 0.056, 1.262, Math.cos(a) * 0.05); }), () => 0.012, { closed: true, segs: 24, n: 8, flat: 0.8, up: V(0, 1, 0) })), J.torso, "cloth", s.scarf);
    add(T(sweep([V(0, 1.25, -0.06), V(0.006, 1.2, -0.09), V(0.01, 1.15, -0.105)], (t) => 0.018 * (1 - 0.8 * t) + 0.002, { segs: 8, n: 8, flat: 0.35, capEnd: true, capStart: true, up: V(0, 0, 1) })), J.torso, "cloth", s.scarf);
  }
  if (top === "sweater") {
    add(T(lath([[0.146, 0.94], [0.15, 0.925], [0.15, 0.895], [0.146, 0.88]], 36, { sz: 0.7, ripple: (th) => 0.0015 * Math.sin(th * 40) })), J.torso, "cloth", shade(s.outer, -0.12));
  }
  // Belt or sash; a pouch; a satchel strap with its bag.
  if (top !== "overalls" && top !== "dress" && top !== "pinafore") {
    const sash = s.sash ?? (top === "robe" ? shade(s.outer, -0.3) : null);
    const belt = fittedWaistBand(T(B.belt), parts, 0.011, 0.0035);
    add(belt, J.torso, sash ? "cloth" : "solid", sash ?? s.belt);
    if (!sash) add(fittedBuckle(T(B.buckle), belt), J.torso, "solid", "#c9a24a");
  } else if (top !== "overalls") {
    add(fittedWaistBand(T(B.belt), parts, 0.011, 0.0035), J.torso, "cloth", shade(s.outer, -0.2));
  }
  if (s.pouch && !long) add(T(B.pouch), J.torso, "solid", shade(s.belt, 0.15));
  if (s.satchel) {
    add(fittedSatchelStrap(T(B.strap), parts), J.torso, "solid", s.belt);
    add(T(lath([[0.001, 0.05], [0.04, 0.046], [0.05, 0.02], [0.05, -0.02], [0.044, -0.034], [0.001, -0.036]], 16, { sx: 1.1, sz: 0.4 }).translate(-0.17, 0.86, 0.0).rotateY(0)), J.torso, "solid", shade(s.belt, 0.2));
  }
  /* arms */
  for (let i = 0; i < 2; i++) {
    const a = B.arms[i]!;
    // Upper sleeve is skinned smoothly into the torso near the shoulder (see the merge), so its rounded head no longer
    // flips up behind the shoulder as a pointed piece when the arm swings forward or hangs in.
    add(T(a.upper), J.armL + i, "cloth", sleeveCol, true);
    add(T(a.fore), J.foreL + i, "cloth", sleeveCol);
    if (top === "robe") {
      const w = torsoPt(a.wr), e = torsoPt(a.el);
      const d = w.clone().sub(e).normalize();
      add(sweep([e.clone().lerp(w, 0.55), w.clone().addScaledVector(d, 0.02)], (t) => 0.044 + 0.03 * t * t, { segs: 8, n: 18, up: V(0, 0, 1) }), J.foreL + i, "cloth", s.outer);
    }
    if (top === "guard") {
      const sh = torsoPt(a.sh);
      // Flat, layered pauldron lames that follow the shoulder slope (not a ball).
      const sd = i === 0 ? 1 : -1;
      add(lath([[0.001, 0.018], [0.05, 0.014], [0.074, -0.004], [0.082, -0.022], [0.078, -0.03]], 18, { sx: 1.08, sz: 0.9 }).rotateZ(sd * 0.32).translate(sh.x + sd * 0.012, sh.y + 0.012, sh.z), J.armL + i, "solid", "#8a9098");
      add(lath([[0.001, 0.0], [0.06, -0.004], [0.088, -0.026], [0.09, -0.044], [0.084, -0.05]], 18, { sx: 1.08, sz: 0.9 }).rotateZ(sd * 0.42).translate(sh.x + sd * 0.02, sh.y + 0.006, sh.z), J.armL + i, "solid", "#767c84");
    }
    const w = torsoPt(a.wr);
    const hm = M4().makeTranslation(w.x, w.y + 0.03, w.z);
    add(tf(G.cuff, hm), J.handL + i, top === "sweater" ? "cloth" : "solid", top === "sweater" ? shade(s.outer, -0.12) : top === "robe" ? s.outer : shade(sleeveCol, -0.12));
    add(tf(G.hand[i], hm), J.openL + i, "skin", "#ffffff");
    add(tf(G.nail[i], hm), J.openL + i, "skin", "#f2c8b8");
    add(tf(G.fist[i], hm), J.fistL + i, "skin", "#ffffff");
    add(tf(G.fistNail[i], hm), J.fistL + i, "skin", "#f2c8b8");
  }
  /* legs */
  const bootLight = shade(s.boots, 0.15);
  for (let i = 0; i < 2; i++) {
    const l = B.legs[i]!;
    const L = (g: THREE.BufferGeometry) => tf(g, LS);
    const legC = long ? (s.fem ? shade(s.pants, -0.2) : s.pants) : legCol;
    add(L(l.trousers), J.legL + i, "cloth", legC);
    add(L(l.trousersLo), J.shinL + i, "cloth", legC);
    if (l.kneeCap) add(L(l.kneeCap), J.shinL + i, "cloth", legC);
    if (!s.shoes) {
      add(L(l.shaft), J.shinL + i, "solid", s.boots);
      add(L(l.cuff), J.shinL + i, "solid", bootLight);
      add(L(l.tongue), J.shinL + i, "solid", shade(s.boots, -0.15));
      add(L(l.laces), J.shinL + i, "solid", "#1e1a16");
      add(L(l.eyelets), J.shinL + i, "solid", "#6a6864");
    } else {
      const ank = legPt(l.ank);
      add(lath([[0.048, 0.09], [0.05, 0.07], [0.052, 0.04], [0.001, 0.03]], 18).translate(ank.x, 0, ank.z), J.footL + i, "solid", s.boots);
    }
    add(L(l.foot), J.footL + i, "solid", s.boots);
    add(L(l.sole), J.footL + i, "solid", shade(s.boots, -0.45));
  }
  if (!long) for (const g of [B.crotchF, B.crotchB]) add(tf(g, LS), J.root, "cloth", legCol);
  /* head */
  const H = (g: THREE.BufferGeometry) => tf(g, HS);
  add(H(G.head), J.head, "skin", "#ffffff");
  for (const sd of [-1, 1]) {
    const em = M4().compose(V(sd * 0.079, 1.392, 0.012), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, sd * (Math.PI / 2 - 0.25), 0)), V(sd, 1, 1));
    const fix = (g: THREE.BufferGeometry) => {
      const o = H(g.clone().applyMatrix4(em));
      if (sd < 0) flipWinding(o);
      return o;
    };
    add(fix(G.ear.body), J.head, "skin", "#ffffff");
    add(fix(G.ear.inner), J.head, "skin", "#d99c84");
    add(fix(G.ear.rim), J.head, "skin", "#ffffff");
  }
  const card = eyeCardGeo(), bcard = browCardGeo();
  for (let k = 0; k < 2; k++) {
    const p = faceAt(k === 0 ? -EYE_X : EYE_X, EYE_Y);
    add(H(card.clone().applyMatrix4(M4().compose(p, eyeOrient(p), V(1, 1, 1)).multiply(M4().makeTranslation(0, 0, -0.0036)))), J.eyes, k === 0 ? "eyeL" : "eyeR", "#ffffff");
    const b = faceAt(k === 0 ? -BROW_X : BROW_X, BROW_Y + (s.elder ? 0.002 : 0));
    add(H(bcard.clone().applyMatrix4(M4().compose(b, eyeOrient(b), V(1.5 * (k === 0 ? -1 : 1), (s.elder ? 1.25 : 1) * 2.1, 1)).multiply(M4().makeTranslation(0, 0, -0.0038)))), J.browL + k, "brow", new THREE.Color(s.brow).multiplyScalar(0.55).getStyle());
  }
  const mouthY = HEAD_C.y - 0.6 * HEAD_R.y;
  // Run 430 FACES: expression mouths (hidden until a mood shows them). Wider and bolder than the resting line so a
  // smile or a frown reads from the game camera.
  // Run 440 BIG_FACES (Payton: expressions too small to read): filled, dark, cartoon-big mouths about 2-3x the
  // old thin lines. Each shape is drawn in face (x, y) then laid on the skull with faceAt.
  const patch = (shape: THREE.Shape) => {
    // Run 441: a coarse ShapeGeometry only has rim vertices, so the inside of each triangle cut into the curved
    // skull and only a thin dark rim showed. Subdivide so there are inside vertices that follow the face.
    const g = subdivide(new THREE.ShapeGeometry(shape, 14), 3);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const p = faceAt(pos.getX(i), pos.getY(i) + mouthY);
      pos.setXYZ(i, p.x, p.y, p.z - 0.0035);
    }
    // ShapeGeometry faces +z; the face looks down -z, so flip the winding to face out.
    for (let i = 0; i < pos.count; i += 3) {
      const x = pos.getX(i + 1), y = pos.getY(i + 1), z = pos.getZ(i + 1);
      pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
      pos.setXYZ(i + 2, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  };
  // smile: a wide upturned crescent, thick in the middle
  const smile = new THREE.Shape();
  smile.moveTo(-0.034, 0.009);
  smile.quadraticCurveTo(-0.014, -0.004, 0, -0.006);
  smile.quadraticCurveTo(0.014, -0.004, 0.034, 0.009);
  smile.quadraticCurveTo(0.02, -0.03, 0, -0.033);
  smile.quadraticCurveTo(-0.02, -0.03, -0.034, 0.009);
  add(H(patch(smile)), J.mSmile, "skin", "#3a1412");
  // frown: the same crescent turned over
  const frown = new THREE.Shape();
  frown.moveTo(-0.032, -0.012);
  frown.quadraticCurveTo(-0.014, 0.004, 0, 0.006);
  frown.quadraticCurveTo(0.014, 0.004, 0.032, -0.012);
  frown.quadraticCurveTo(0.02, 0.028, 0, 0.031);
  frown.quadraticCurveTo(-0.02, 0.028, -0.032, -0.012);
  add(H(patch(frown)), J.mFrown, "skin", "#3a1412");
  // scared / surprised: a big round dark "O"
  const oMouth = new THREE.Shape();
  oMouth.absellipse(0, -0.004, 0.021, 0.027, 0, Math.PI * 2, false, 0);
  add(H(patch(oMouth)), J.mO, "skin", "#2a0e0c");
  add(H(sweep(Array.from({ length: 7 }, (_, i) => { const u = i / 6 - 0.5; return faceAt(u * 0.024, mouthY - u * u * 0.002 + (s.fem ? 0 : 0)).add(V(0, 0, -0.0009)); }), (t) => 0.0005 + 0.0008 * Math.sin(Math.PI * t), { segs: 12, n: 6, flat: 0.5, capEnd: true, capStart: true })), J.mouth, "skin", "#8a4a42");
  add(H(sweep(Array.from({ length: 5 }, (_, i) => { const u = i / 4; return faceAt(0.003 + u * 0.0015, HEAD_C.y - 0.33 * HEAD_R.y - u * 0.006).add(V(0, 0, -0.0012)); }), (t) => 0.0004 + 0.0006 * Math.sin(Math.PI * t), { segs: 8, n: 6, flat: 0.5, capEnd: true, capStart: true })), J.head, "skin", "#d09a84");
  const capped = Boolean(s.hat && s.hat !== "beret");
  const hidden = s.hat === "hood" || s.hat === "kerchief" || s.hat === "bonnet" || s.hat === "helm";
  const hair = buildHair(s, capped, s.key.length % 17);
  for (const g of hidden ? hair.hair.slice(0, 1) : hair.hair) add(H(g), J.head, "hair", s.hair);
  if (!hidden) for (const x of hair.solid) add(H(x.g), J.head, "solid", x.c);
  if (s.hat) {
    const hat = buildHat(s);
    for (const x of hat.cloth) add(H(x.g), J.head, "cloth", x.c);
    for (const x of hat.solid) add(H(x.g), J.head, "solid", x.c);
  }
  if (s.ribbon && !s.hat && s.hairStyle !== "braid" && s.hairStyle !== "pony") {
    for (const sd of [-1, 1]) {
      const q = onHead(sd * 30, 70, 0.022);
      add(H(lath([[0.001, 0.012], [0.01, 0.009], [0.014, 0], [0.01, -0.009], [0.001, -0.012]], 10, { sz: 0.5 }).rotateZ(sd * 1.2).translate(q.x + sd * 0.01, q.y, q.z)), J.head, "solid", s.ribbon);
    }
  }
  if (s.beard !== "none") for (const g of beardGeo(s.beard)) add(H(g), J.head, "hair", s.elder ? shade(s.hair, 0.05) : s.hair);
  if (s.mustache) for (const g of mustacheGeo()) add(H(g), J.head, "hair", s.hair);
  if (s.glasses) for (const g of glassesGeo()) add(H(g), J.head, "solid", "#4a3a2a");
  if (s.stars) {
    // Little gold stars on the wizard hat and robe.
    for (let k = 0; k < 6; k++) add(H(starGeo().translate(Math.sin(k * 2.1) * 0.06, 1.52 + k * 0.035, -0.06 + k * 0.012)), J.head, "solid", "#f0d060");
  }

  /* rest pose (raw proposal space) */
  const raw: THREE.Vector3[] = new Array(NB).fill(null).map(() => V(0, 0, 0));
  raw[J.torso] = V(0, HIP_Y * LEG_K + 0.04, 0);
  raw[J.head] = V(0, HEAD_PIVOT_Y + UPPER_DROP, 0);
  raw[J.skirt] = V(0, HIP_Y * LEG_K, 0);
  for (let i = 0; i < 2; i++) {
    const a = B.arms[i]!, l = B.legs[i]!;
    raw[J.armL + i] = torsoPt(a.sh);
    raw[J.foreL + i] = torsoPt(a.el);
    raw[J.handL + i] = torsoPt(a.wr);
    raw[J.openL + i] = torsoPt(a.wr);
    raw[J.fistL + i] = torsoPt(a.wr);
    raw[J.legL + i] = legPt(l.hip);
    raw[J.shinL + i] = legPt(l.knee);
    raw[J.footL + i] = legPt(l.ank);
  }
  const eyeC = faceAt(0, EYE_Y).applyMatrix4(HS);
  raw[J.eyes] = V(0, eyeC.y, eyeC.z);
  const mC = faceAt(0, mouthY).applyMatrix4(HS);
  raw[J.mouth] = V(0, mC.y, mC.z);
  raw[J.mSmile] = raw[J.mouth]!.clone();
  raw[J.mFrown] = raw[J.mouth]!.clone();
  raw[J.mO] = raw[J.mouth]!.clone();
  for (let k = 0; k < 2; k++) raw[J.browL + k] = faceAt(k === 0 ? -BROW_X : BROW_X, BROW_Y + (s.elder ? 0.002 : 0)).applyMatrix4(HS);

  /* per-villager figure warp */
  const ankY = legPt(B.legs[0]!.ank).y, hipY = legPt(B.legs[0]!.hip).y;
  const dLeg = (hipY - ankY) * (s.legK - 1);
  const legY = (y: number) => (y <= ankY ? y : ankY + (y - ankY) * s.legK);
  const hipK = 0.9 * s.widthK + 0.1;
  const upper = (p: THREE.Vector3) => {
    const bel = s.belly * gs(((p.y - 0.97) / 0.1) ** 2);
    if (p.z < 0) p.z -= bel * sm(0, -0.06, p.z) * 1.0;
    p.x *= s.widthK * (1 + bel * 1.2);
    p.z *= s.depthK;
    p.y += dLeg;
  };
  const thick = (p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, k: number) => {
    const ab = b.clone().sub(a);
    const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq()));
    const q = a.clone().addScaledVector(ab, t);
    p.sub(q).multiplyScalar(k).add(q);
  };
  const neck = raw[J.head]!.clone();
  const warpOf = (j: number): ((p: THREE.Vector3) => void) => {
    if (j === J.torso) return upper;
    if (j === J.head || j === J.eyes || j === J.mouth || j === J.browL || j === J.browR || j === J.mSmile || j === J.mFrown || j === J.mO)
      return (p) => {
        p.sub(neck);
        p.multiplyScalar(s.headK);
        p.x *= s.headW;
        p.add(neck);
        p.y += dLeg;
      };
    const side = [J.armL, J.foreL, J.handL, J.openL, J.fistL].includes(j as never) ? 0 : [J.armR, J.foreR, J.handR, J.openR, J.fistR].includes(j as never) ? 1 : -1;
    if (side >= 0) {
      const S = raw[J.armL + side]!.clone(), W = raw[J.handL + side]!.clone();
      const S2 = S.clone();
      upper(S2);
      const hand = j === J.handL + side || j === J.openL + side || j === J.fistL + side;
      // Run 422e: place the arm by SCALING it about the body's centre line by the shoulder's width ratio, the same way
      // the torso is widened, instead of sliding the whole arm outward. Sliding pushed the hero sleeve's open inner rim
      // out past the wider villager torso, so the rim's straight top corner stuck up behind the shoulder as a pointed piece.
      const kx = S.x !== 0 ? S2.x / S.x : 1, kz = S.z !== 0 ? S2.z / S.z : 1;
      return (p) => {
        if (!hand) thick(p, S, W, s.limbK);
        p.x *= kx;
        p.z *= kz;
        p.y += S2.y - S.y;
      };
    }
    const lside = [J.legL, J.shinL, J.footL].includes(j as never) ? 0 : [J.legR, J.shinR, J.footR].includes(j as never) ? 1 : -1;
    if (lside >= 0) {
      const Hp = raw[J.legL + lside]!.clone(), A = raw[J.footL + lside]!.clone();
      const foot = j === J.footL + lside;
      return (p) => {
        if (!foot) thick(p, Hp, A, 0.92 + 0.08 * s.limbK + (s.widthK - 1) * 0.4);
        p.y = legY(p.y);
        p.x += Hp.x * (hipK - 1);
      };
    }
    // root (crotch) and skirt: hips widen, legs lengthen.
    return (p) => {
      p.x *= hipK * (j === J.skirt ? 1 + s.belly : 1);
      p.z *= j === J.skirt ? s.depthK : 1;
      p.y = legY(p.y);
    };
  };
  const rest = raw.map((p, j) => {
    const q = p.clone();
    if (j !== J.root) warpOf(j)(q);
    return q;
  });
  // The arm bones ride the shoulder; the hands stay at the warped wrist.
  for (const [hj, aj] of [[J.handL, J.armL], [J.handR, J.armR], [J.foreL, J.armL], [J.foreR, J.armR]] as const) {
    const S = raw[aj]!.clone();
    const S2 = S.clone();
    upper(S2);
    const kx = S.x !== 0 ? S2.x / S.x : 1, kz = S.z !== 0 ? S2.z / S.z : 1;
    const q = raw[hj]!.clone();
    q.x *= kx;
    q.z *= kz;
    q.y += S2.y - S.y;
    rest[hj] = q;
  }
  for (const k of [0, 1]) {
    rest[J.openL + k] = rest[J.handL + k]!.clone();
    rest[J.fistL + k] = rest[J.handL + k]!.clone();
  }

  /* merge per material */
  const byMat = new Map<Mat, Part[]>();
  for (const p of parts) {
    const list = byMat.get(p.m) ?? [];
    list.push(p);
    byMat.set(p.m, list);
  }
  const skinL = new THREE.Color(s.skin);
  const baseSkin = new THREE.Color(C.skin);
  const geos: Partial<Record<Mat, THREE.BufferGeometry>> = {};
  const p3 = V(0, 0, 0), n3 = V(0, 0, 0);
  let soleY = Infinity;
  for (const [m, list] of byMat) {
    let nv = 0, ni = 0;
    const prepped = list.map((pt) => {
      const g = pt.g.index ? pt.g : pt.g;
      if (!g.getAttribute("normal")) g.computeVertexNormals();
      nv += g.getAttribute("position").count;
      ni += g.index ? g.index.count : g.getAttribute("position").count;
      return { ...pt, g };
    });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3);
    const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v0 = 0, i0 = 0;
    for (const pt of prepped) {
      const P = pt.g.getAttribute("position"), N = pt.g.getAttribute("normal"), UV = pt.g.getAttribute("uv"), VC = pt.g.getAttribute("color");
      const warp = pt.j === J.root ? warpOf(J.root) : warpOf(pt.j);
      const c = new THREE.Color(pt.c);
      if (m === "skin") c.setRGB(skinL.r * (c.r / baseSkin.r) * (pt.c === "#ffffff" ? baseSkin.r : 1), skinL.g * (c.g / baseSkin.g) * (pt.c === "#ffffff" ? baseSkin.g : 1), skinL.b * (c.b / baseSkin.b) * (pt.c === "#ffffff" ? baseSkin.b : 1));
      const sx = pt.j === J.torso ? s.widthK : 1, sz = pt.j === J.torso ? s.depthK : 1;
      for (let k = 0; k < P.count; k++) {
        p3.fromBufferAttribute(P, k);
        warp(p3);
        if (pt.blend) {
          // Run 422d: the hero's sleeve head is an open, tilted cap that only fits under HIS narrower torso. On a villager the
          // arm pivot moves out with the wider shoulders, so the cap's inner rim stuck up beside the neck as a pointed piece.
          // Shrink the head toward the shoulder joint (full shrink at the rim, none from ~0.28 of the way to the elbow).
          const S = rest[pt.j]!, E = rest[pt.j + 2]!;
          const ex = E.x - S.x, ey = E.y - S.y, ez = E.z - S.z;
          const dx = p3.x - S.x, dy = p3.y - S.y, dz = p3.z - S.z;
          const tt = (dx * ex + dy * ey + dz * ez) / (ex * ex + ey * ey + ez * ez);
          const u = Math.max(0, Math.min(1, (tt + 0.3) / 0.58));
          const kk = HEAD_SHRINK + (1 - HEAD_SHRINK) * (u * u * (3 - 2 * u));
          p3.x = S.x + dx * kk; p3.y = S.y + dy * kk; p3.z = S.z + dz * kk;
          // Anything of the sleeve head still above the shoulder joint is pushed down and inward, into the torso.
          const wTop = 1 - u * u * (3 - 2 * u);
          if (p3.y > S.y - 0.01) p3.y -= (p3.y - (S.y - 0.01)) * 0.85 * wTop;
          p3.x -= Math.sign(S.x) * 0.035 * wTop;
          // Run 424 SHOULDER_ROUND: near the shoulder the sleeve is also squeezed toward the arm's own axis, so the tilted rim
          // can no longer flare out behind the shoulder as a point; it fades to full width by ~0.4 of the way to the elbow.
          {
            const e2 = ex * ex + ey * ey + ez * ez;
            const t2 = Math.max(0, Math.min(1, ((p3.x - S.x) * ex + (p3.y - S.y) * ey + (p3.z - S.z) * ez) / e2));
            const w2 = Math.max(0, Math.min(1, t2 / 0.4));
            const kq = 0.55 + 0.45 * (w2 * w2 * (3 - 2 * w2));
            const ax = S.x + ex * t2, ay = S.y + ey * t2, az = S.z + ez * t2;
            p3.x = ax + (p3.x - ax) * kq; p3.y = ay + (p3.y - ay) * kq; p3.z = az + (p3.z - az) * kq;
          }
        }
        {
          // Run 425 SLEEVE_HUG: on wide builds the torso's shoulder slopes in toward the neck faster than the sleeve head
          // follows, so the upper sleeve stands off the shoulder as a loose panel (Tuck) and the open sleeve-head rim can
          // show as a point behind the shoulder (Nora). Slide the sleeve inward toward the torso: full near the shoulder
          // joint, fading to none at the elbow so the forearm and hand stay where they were.
          const side = pt.j === J.armL ? 0 : pt.j === J.armR ? 1 : -1;
          const wide = Math.max(0, s.widthK - 1);
          if (side >= 0 && m === "cloth" && wide > 0) {
            const S = rest[pt.j]!, E = rest[pt.j + 2]!;
            const ex = E.x - S.x, ey = E.y - S.y, ez = E.z - S.z;
            const t = Math.max(0, Math.min(1, ((p3.x - S.x) * ex + (p3.y - S.y) * ey + (p3.z - S.z) * ez) / (ex * ex + ey * ey + ez * ez)));
            const w = 1 - t * t * (3 - 2 * t);
            p3.x -= Math.sign(S.x) * Math.min(0.06, wide * 0.24) * w;
          }
        }
        pos.set([p3.x, p3.y, p3.z], (v0 + k) * 3);
        if (pt.j === J.footL || pt.j === J.footR) soleY = Math.min(soleY, p3.y);
        n3.fromBufferAttribute(N, k);
        n3.set(n3.x / sx, n3.y, n3.z / sz).normalize();
        nor.set([n3.x, n3.y, n3.z], (v0 + k) * 3);
        if (UV && m !== "cloth") uv.set([UV.getX(k), UV.getY(k)], (v0 + k) * 2);
        else uv.set([(p3.x - p3.z) * 1.3, p3.y * 1.3], (v0 + k) * 2);
        const vr = VC ? VC.getX(k) : 1, vg = VC ? VC.getY(k) : 1, vb = VC ? VC.getZ(k) : 1;
        col.set([c.r * vr, c.g * vg, c.b * vb], (v0 + k) * 3);
        si[(v0 + k) * 4] = pt.j;
        sw[(v0 + k) * 4] = 1;
        if (pt.blend) {
          // Shoulder blend: weight along shoulder→elbow; at and above the pivot the sleeve rides the torso, fully the arm by ~40%.
          const S = rest[pt.j]!, E = rest[pt.j + 2]!;
          const ex = E.x - S.x, ey = E.y - S.y, ez = E.z - S.z;
          const tt = ((p3.x - S.x) * ex + (p3.y - S.y) * ey + (p3.z - S.z) * ez) / (ex * ex + ey * ey + ez * ez);
          const u = Math.max(0, Math.min(1, (tt + 0.06) / 0.46));
          const wA = u * u * (3 - 2 * u);
          sw[(v0 + k) * 4] = wA;
          si[(v0 + k) * 4 + 1] = J.torso;
          sw[(v0 + k) * 4 + 1] = 1 - wA;
        }
      }
      if (pt.g.index) for (let k = 0; k < pt.g.index.count; k++) idx[i0 + k] = pt.g.index.getX(k) + v0;
      else for (let k = 0; k < P.count; k++) idx[i0 + k] = v0 + k;
      v0 += P.count;
      i0 += pt.g.index ? pt.g.index.count : P.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    geos[m] = g;
  }
  for (const p of parts) if (p.g !== G.head) p.g.dispose();
  const built: Built = { geos, rest, soleY: Number.isFinite(soleY) ? soleY : 0, mouthRel: rest[J.mouth]!.clone().sub(rest[J.head]!) };
  CACHE.set(s.key, built);
  return built;
}
function flipWinding(g: THREE.BufferGeometry) {
  const ix = g.getIndex();
  if (ix) {
    for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i + 1);
      ix.setX(i + 1, ix.getX(i + 2));
      ix.setX(i + 2, a);
    }
  }
  const n = g.getAttribute("normal");
  if (n) g.computeVertexNormals();
}
let STAR: THREE.BufferGeometry | null = null;
function starGeo() {
  if (!STAR) {
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.006 : 0.014;
      if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    STAR = new THREE.ExtrudeGeometry(sh, { depth: 0.002, bevelEnabled: false });
  }
  return STAR.clone();
}

/* ------------------------------------------------------------------ followers (props kept from the old rig) */
export type FolkSlot = "rHand" | "rFore" | "head";
export type FolkLink = { followers: { o: THREE.Group; slot: FolkSlot; local?: THREE.Matrix4 }[] };
/** Registers existing old-rig prop groups (flute, harp, held prop) so they ride the new joints; keeps their own local pose. */
export function folkAdopt(link: FolkLink, groups: [THREE.Group | null, FolkSlot][]) {
  const recs: FolkLink["followers"] = [];
  for (const [o, slot] of groups) {
    if (!o) continue;
    o.updateMatrix();
    const rec = { o, slot, local: o.matrix.clone() };
    o.matrixAutoUpdate = false;
    o.userData.folkKeep = true;
    link.followers.push(rec);
    recs.push(rec);
  }
  return () => {
    for (const r of recs) {
      link.followers.splice(link.followers.indexOf(r), 1);
      r.o.matrixAutoUpdate = true;
      if (r.local) r.o.position.setFromMatrixPosition(r.local);
    }
  };
}
/** Wraps old-rig props (hand tools, instruments) so they ride the new villager's joints; plain group when off. */
export function FolkKeep({ link, slot, children }: { link: RefObject<FolkLink> | null; slot: FolkSlot; children?: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const o = g.current, L = link?.current;
    if (!o || !L) return;
    const rec = { o, slot };
    L.followers.push(rec);
    o.matrixAutoUpdate = false;
    return () => {
      L.followers.splice(L.followers.indexOf(rec), 1);
      o.matrixAutoUpdate = true;
    };
  }, [link, slot]);
  return (
    <group ref={g} userData={{ folkKeep: true }}>
      {children}
    </group>
  );
}

/** Split every triangle into 4^n smaller ones (positions only; ShapeGeometry is flat in x/y). */
function subdivide(src: THREE.BufferGeometry, n: number): THREE.BufferGeometry {
  let tris: number[][] = [];
  const P = src.attributes.position!, I = src.getIndex();
  const count = I ? I.count : P.count;
  for (let i = 0; i < count; i += 3) {
    const t: number[] = [];
    for (let k = 0; k < 3; k++) {
      const v = I ? I.getX(i + k) : i + k;
      t.push(P.getX(v), P.getY(v));
    }
    tris.push(t);
  }
  for (let pass = 0; pass < n; pass++) {
    const next: number[][] = [];
    for (const [ax, ay, bx, by, cx, cy] of tris as [number, number, number, number, number, number][]) {
      const abx = (ax + bx) / 2, aby = (ay + by) / 2, bcx = (bx + cx) / 2, bcy = (by + cy) / 2, cax = (cx + ax) / 2, cay = (cy + ay) / 2;
      next.push([ax, ay, abx, aby, cax, cay], [abx, aby, bx, by, bcx, bcy], [cax, cay, bcx, bcy, cx, cy], [abx, aby, bcx, bcy, cax, cay]);
    }
    tris = next;
  }
  const arr = new Float32Array(tris.length * 9);
  tris.forEach((t, i) => { for (let k = 0; k < 3; k++) { arr[i * 9 + k * 3] = t[k * 2]!; arr[i * 9 + k * 3 + 1] = t[k * 2 + 1]!; } });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  return g;
}

/* ------------------------------------------------------------------ faces (Run 430) */
type FaceK = { raise: number; tilt: number; eye: number; mouth: "line" | "smile" | "frown" | "o" };
/** Cartoon-strong face for a mood: brow raise (proposal units, + up), brow tilt (+ = inner ends up, worried),
 *  eye open (1 = normal) and which mouth shows. */
export function faceFor(mood: string | undefined): FaceK {
  switch (mood) {
    case "happy": case "smile": case "excited": case "talk": return { raise: 0.003, tilt: 0.08, eye: 1.0, mouth: "smile" };
    case "laugh": return { raise: 0.004, tilt: 0.1, eye: 0.42, mouth: "smile" };
    case "mad": case "angry": case "determined": return { raise: -0.004, tilt: -0.5, eye: 0.68, mouth: "frown" };
    case "grumble": return { raise: -0.003, tilt: -0.32, eye: 0.72, mouth: "frown" };
    case "scared": case "worried": return { raise: 0.007, tilt: 0.55, eye: 1.55, mouth: "o" };
    case "surprised": case "confused": return { raise: 0.01, tilt: 0.12, eye: 1.6, mouth: "o" };
    case "sleepy": case "sleep": return { raise: -0.002, tilt: 0.12, eye: 0.3, mouth: "line" };
    case "sad": case "embarrassed": return { raise: 0.002, tilt: 0.5, eye: 0.8, mouth: "frown" };
    default: return { raise: 0, tilt: 0, eye: 1, mouth: "line" };
  }
}

/* ------------------------------------------------------------------ the rig */
type G3 = RefObject<THREE.Group | null>;
export type FolkRefs = { root: G3; torso: G3; head: G3; lArm: G3; rArm: G3; lFore: G3; rFore: G3; lHand: G3; rHand: G3; lLeg: G3; rLeg: G3; lShin: G3; rShin: G3; lBoot: G3; rBoot: G3 };
/** World metres per proposal unit for an adult villager (the hero is 1.2). */
const FOLK_K = 1.2;
const OLD_LIP = V(0, 0.61, -0.27);
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion();
const _qc = new THREE.Quaternion();
const ZA = V(0, 0, 1), YA = V(0, 1, 0), XA = V(1, 0, 0);

export function FolkRig({ spec, refs, link, lift, talking, sleep, hideRoot, moodId, kneel }:  { spec: FolkSpec; refs: FolkRefs; link: RefObject<FolkLink>; lift: G3; talking?: boolean; sleep?: { current: boolean }; hideRoot: G3; moodId?: string; kneel?: FolkKneel }) {
  const built = useMemo(() => buildFolk(spec), [spec]);
  const rig = useMemo(() => {
    const bones = built.rest.map((_, j) => {
      const b = new THREE.Bone();
      b.name = `folk${j}`;
      return b;
    });
    bones.forEach((b, j) => {
      const p = PARENT[j]!;
      const at = built.rest[j]!.clone();
      if (p >= 0) {
        at.sub(built.rest[p]!);
        bones[p]!.add(b);
      }
      b.position.copy(at);
    });
    const inv = built.rest.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    const skel = new THREE.Skeleton(bones, inv);
    const group = new THREE.Group();
    group.userData.folkRig = true;
    group.add(bones[0]!);
    const meshes: THREE.SkinnedMesh[] = [];
    for (const m of ["cloth", "solid", "skin", "hair", "eyeL", "eyeR", "brow"] as Mat[]) {
      let g = built.geos[m];
      if (!g) continue;
      // NUM-123: built geos are cached per spec key, so look-alike villagers share them. Give each rig its own copy of
      // the eye geos so the aIris attribute is truly per villager.
      if (m === "eyeL" || m === "eyeR") {
        g = g.clone();
        if (!g.getAttribute("aIris")) g.setAttribute("aIris", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(1), 1));
      }
      const mesh = new THREE.SkinnedMesh(g, folkMat(m));
      mesh.bind(skel, new THREE.Matrix4());
      mesh.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 1.3);
      mesh.castShadow = m !== "eyeL" && m !== "eyeR" && m !== "brow";
      mesh.receiveShadow = m === "skin" || m === "cloth";
      if (m === "eyeL" || m === "eyeR") mesh.renderOrder = 2;
      if (m === "brow") mesh.renderOrder = 3;
      group.add(mesh);
      meshes.push(mesh);
    }
    // Prop mounts: right wrist (hand tools), right elbow (forearm props), mouth (instruments).
    const mHand = new THREE.Object3D(), mFore = new THREE.Object3D(), mHead = new THREE.Object3D();
    mHand.position.copy(MOUNT.hand);
    bones[J.handR]!.add(mHand);
    bones[J.foreR]!.add(mFore);
    mHead.position.copy(built.mouthRel);
    bones[J.head]!.add(mHead);
    return { bones, skel, group, meshes, mounts: { rHand: mHand, rFore: mFore, head: mHead } as Record<FolkSlot, THREE.Object3D> };
  }, [built]);
  useLayoutEffect(() => () => {
    rig.skel.dispose();
    for (const mesh of rig.meshes) if (mesh.geometry.getAttribute("aIris")) mesh.geometry.dispose(); // NUM-123 per-rig eye copies
  }, [rig]);
  const blink = useRef({ t: 2 + Math.random() * 3, shut: 0 });
  const face = useRef({ raise: 0, tilt: 0, eye: 1 });
  const tick = useRef(0);
  const grip = useRef(false);
  const K = FOLK_K * spec.scale;
  const place = useRef<THREE.Group>(null);
  const bakedRest = useRef<Built | null>(null);
  const lifeRooted = useRef(false);
  useFrame((st, dt) => {
    const b = rig.bones;
    const resting = getRestContact(moodId);
    beginRestFrame(resting, place.current);
    if (place.current) place.current.position.y = -(lift.current?.position.y ?? 0) - built.soleY * K + 0.005;
    const cp = (j: number, src: G3) => {
      const o = src.current;
      if (o) b[j]!.quaternion.copy(o.quaternion);
    };
    const t = refs.torso.current;
    const rest = built.rest;
    if (t) {
      b[J.torso]!.quaternion.copy(t.quaternion);
      b[J.torso]!.position.set(rest[J.torso]!.x + t.position.x / K, rest[J.torso]!.y + (t.position.y - 0.58) / K, rest[J.torso]!.z + t.position.z / K);
    }
    cp(J.head, refs.head);
    {
      // Relaxed stance: a slight weight shift (hip roll), the head tilting back the other way, a gentle breathing sway.
      const br = Math.sin(st.clock.elapsedTime * 1.1 + spec.swayPh) * 0.012 * spec.swayAmp;
      b[J.torso]!.quaternion.multiply(_qc.setFromAxisAngle(ZA, spec.shift + br));
      b[J.head]!.quaternion.multiply(_qc.setFromAxisAngle(ZA, spec.tilt - spec.shift * 0.6)).multiply(_qc.setFromAxisAngle(YA, spec.yawOff));
    }
    const side = [
      [refs.lArm, refs.lFore, refs.lHand, refs.lLeg, refs.lShin, refs.lBoot],
      [refs.rArm, refs.rFore, refs.rHand, refs.rLeg, refs.rShin, refs.rBoot],
    ] as const;
    for (let i = 0; i < 2; i++) {
      const [a, f, h, l, s2, bt] = side[i]!;
      cp(J.armL + i, a);
      cp(J.foreL + i, f);
      cp(J.handL + i, h);
      cp(J.legL + i, l);
      cp(J.shinL + i, s2);
      cp(J.footL + i, bt);
      // Arms hang in toward the hips (the live villager angles were set for the old, wider body); palms turn in.
      const sw = Math.sin(st.clock.elapsedTime * 0.9 + spec.swayPh + i * 1.7) * 0.025 * spec.swayAmp;
      b[J.armL + i]!.quaternion.premultiply(_qc.setFromAxisAngle(ZA, (i === 0 ? 1 : -1) * (Math.min(0.46, spec.armIn[i]!) * Math.max(0, Math.min(1, 1 - Math.max(0, Math.abs(a.current?.rotation.x ?? 0) - 0.1) * 2.2)) + 0.04 + sw)));
      b[J.foreL + i]!.quaternion.multiply(_qc.setFromAxisAngle(XA, spec.elbow[i]! + sw * 1.5));
      b[J.handL + i]!.quaternion.multiply(_qc.setFromAxisAngle(YA, (i === 0 ? 1 : -1) * HAND_TWIST * 0.8)).multiply(_qc.setFromAxisAngle(XA, 0.32 + sw * 2));
    }
    if (kneel && place.current) applyFolkKneel(kneel, rig.group, b, place.current);
    // Free-living villager pose overlay (smoothly blended; never touches actors.tsx).
    // Only villagers that have (or just had) a free-living pose touch the root bone, so every other villager keeps
    // exactly the root it had before.
    const lifePose = getLifePose(moodId);
    if (lifePose) {
      b[J.root]!.quaternion.identity();
      applyLifePose(lifePose, b, place.current, st.clock.elapsedTime, 1);
      lifeRooted.current = true;
    } else if (lifeRooted.current) {
      b[J.root]!.quaternion.identity();
      lifeRooted.current = false;
    }
    // The skirt follows the thighs a little (front swing), never as far as the legs.
    const lx = refs.lLeg.current?.rotation.x ?? 0, rx = refs.rLeg.current?.rotation.x ?? 0;
    const sk = b[J.skirt]!;
    sk.rotation.set(Math.max(-0.5, Math.min(0.5, (lx + rx) * 0.5 * 0.6)), 0, 0);
    const spread = Math.abs(lx - rx);
    sk.scale.set(1 + spread * 0.12, 1, 1 + spread * 0.25);
    // Blink, sleep, talk.
    const bl = blink.current;
    bl.t -= dt;
    if (bl.t < 0) { bl.shut = 0.14; bl.t = 2.2 + Math.random() * 3.5; }
    bl.shut = Math.max(0, bl.shut - dt);
    const asleep = Boolean(sleep?.current);
    const shut = asleep || (bl.shut > 0 && !live.noBlink);
    // Run 430 FACES: the mood (the line being said, a reaction, or the villager's mood) sets brows, eyes and mouth.
    const talkNow = Boolean(moodId && live.talking && live.talkNpc === moodId);
    const want = faceFor(asleep ? "sleep" : talkNow && live.talkLine ? moodOf(live.talkLine) : moodId ? live.npcMood[moodId] : undefined);
    const fc = face.current, fk = 1 - Math.exp(-dt * 10);
    fc.raise += (want.raise - fc.raise) * fk;
    fc.tilt += (want.tilt - fc.tilt) * fk;
    fc.eye += (want.eye - fc.eye) * fk;
    for (let k = 0; k < 2; k++) {
      const bb = b[J.browL + k]!;
      bb.position.y = built.rest[J.browL + k]!.y - built.rest[J.head]!.y + fc.raise * 2.4;
      bb.rotation.z = (k === 0 ? 1 : -1) * fc.tilt * 1.6;
    }
    // Run 440 BIG_FACES: scared eyes widen both ways, not just taller.
    const wide = shut ? 1 : 1 + Math.max(0, fc.eye - 1) * 0.6;
    b[J.eyes]!.scale.set(wide, shut ? 0.12 : fc.eye, 1);
    // NUM-123: wide eyes — iris shrinks as the eyes open wider (scared 1.55 -> ~0.6, surprised 1.6 -> ~0.58); blinks keep it.
    const irisWant = THREE.MathUtils.clamp(1 - Math.max(0, fc.eye - 1) * 0.72, 0.5, 1);
    const fi = face.current as { raise: number; tilt: number; eye: number; iris?: number };
    fi.iris = (fi.iris ?? 1) + (irisWant - (fi.iris ?? 1)) * fk;
    for (const mesh of rig.meshes) {
      const at = mesh.geometry.getAttribute("aIris") as THREE.BufferAttribute | undefined;
      if (!at) continue;
      if (Math.abs((at.array as Float32Array)[0]! - fi.iris) > 0.004) {
        (at.array as Float32Array).fill(fi.iris);
        at.needsUpdate = true;
      }
    }
    const talkK = talking ? 1 + 1.6 * Math.max(0, Math.sin(st.clock.elapsedTime * 13) * Math.sin(st.clock.elapsedTime * 4.7)) : 1;
    const mk = want.mouth;
    b[J.mouth]!.scale.set(talking ? 0.92 : 1, mk === "line" ? talkK : 1e-4, 1);
    b[J.mSmile]!.scale.set(1, mk === "smile" ? (talking ? 0.7 + 0.5 * (talkK - 1) / 1.6 + 0.3 : 1) : 1e-4, 1);
    b[J.mFrown]!.scale.set(1, mk === "frown" ? (talking ? 0.8 + 0.3 * (talkK - 1) / 1.6 : 1) : 1e-4, 1);
    b[J.mO]!.scale.setScalar(mk === "o" ? (talking ? 0.85 + 0.25 * (talkK - 1) / 1.6 : 1) : 1e-4);
    // Fist while holding something; open hand otherwise.
    for (let i = 0; i < 2; i++) {
      const fist = i === 1 && grip.current;
      b[J.openL + i]!.scale.setScalar(fist ? 1e-4 : 1);
      b[J.fistL + i]!.scale.setScalar(fist ? 1 : 1e-4);
    }
    // Keep the old meshes hidden (they re-mount on outfit / pose changes) and re-check the grip ~every 20 frames.
    if (tick.current-- <= 0) {
      tick.current = 20;
      const root = hideRoot.current;
      let held = false;
      if (root) hideOld(root);
      for (const f of link.current.followers) {
        if (f.slot === "head") continue;
        f.o.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) held = true; });
      }
      grip.current = held;
    }
    if (resting && place.current) {
      resting.place = place.current;
      if (resting.active) {
        const kind = resting.kind;
        if (!resting.table || resting.K !== K || bakedRest.current !== built) {
          resting.table = restTable(built, PARENT, K, kind);
          bakedRest.current = built;
        }
        resting.K = K;
        resting.soleY = built.soleY;
        applyRestLimbs(kind, resting.u, b, st.clock.elapsedTime, built.rest, resting.table);
        if (kind === "bed" && resting.u > 0.01) {
          // Keep the villager's morning leg kicks, lifting the legs above the mattress.
          b[J.legL]!.rotation.x += Math.abs(resting.kickL);
          b[J.legR]!.rotation.x += Math.abs(resting.kickR);
        }
      }
      resolveRestContact(resting);
    }
    // Props ride the new joints: follower = inverse(old parent) × mount × fit (world scale kept, old anchor → mount).
    const followers = link.current.followers;
    if (followers.length) {
      rig.group.updateWorldMatrix(true, true);
      for (const f of followers) {
        const par = f.o.parent;
        if (!par) continue;
        par.updateWorldMatrix(true, false);
        const mount = rig.mounts[f.slot];
        const parScale = _s.setFromMatrixScale(par.matrixWorld).x;
        mount.matrixWorld.decompose(_v, _q, _s);
        const ms = _s.x || 1;
        const k = (f.slot === "head" ? parScale * 0.8 : parScale) / ms;
        _m.copy(mount.matrixWorld).multiply(_m2.makeScale(k, k, k));
        if (f.slot === "head") _m.multiply(_m2.makeTranslation(-OLD_LIP.x, -OLD_LIP.y, -OLD_LIP.z));
        if (f.local) _m.multiply(f.local);
        f.o.matrix.copy(_m2.copy(par.matrixWorld).invert().multiply(_m));
        f.o.matrixWorldNeedsUpdate = true;
      }
    }
  });
  return (
    <group ref={place} position={[0, -0.25 - built.soleY * K, 0]} scale={K}>
      <primitive object={rig.group} />
    </group>
  );
}

/** Hide every mesh of the old villager body except props (FolkKeep), the ground blob and the new rig. */
export function hideOld(o: THREE.Object3D) {
  for (const c of o.children) {
    const u = c.userData;
    if (u.folkKeep || u.folkRig || u.folkSkip) continue;
    const m = c as THREE.Mesh;
    if (m.isMesh || (c as THREE.Sprite).isSprite || (c as THREE.Points).isPoints || (c as THREE.Line).isLine) c.visible = false;
    if (c.children.length) hideOld(c);
  }
}
