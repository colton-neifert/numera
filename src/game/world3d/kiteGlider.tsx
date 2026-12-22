import { useHeroLookCtx } from "./heroLookCtx";
/**
 * Run 332 KITE_GLIDER (Payton): the hero's glider is a wooden kite that pops out of his
 * back when a glide starts, and folds away again when he lands. The open canopy sits
 * overhead, tilted mostly flat like a hang-glider (nose slightly up) so the cloth
 * reads from the side, behind and above. Colorful kite cloth (slightly translucent,
 * stitched edges, a soft flutter and a small tail). He holds a wooden handle bar
 * under it with both hands raised. Soft fabric-snap on open. No metal.
 *
 * Physics, controls, and updraft hooks stay in WorldCanvas (another worker's volcano
 * vents push the glider up). This file is look + deploy animation + the open sound.
 */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { playClip, sfx } from "../audio";
import { useGame } from "../store";
import { emblemTex } from "./dekuShield";
import { live } from "./live";
import { KiteWindTrail } from "./kiteWindTrail";
import { lamb } from "./mats";
import {
  CLOTH_CHARCOAL,
  CLOTH_CREAM,
  CLOTH_GOLD,
  CLOTH_NAVY,
  KITE_SCALE,
  KITE_FOLD_T,
  KITE_HANDLE_POS,
  KITE_OPEN_POS,
  KITE_OPEN_T,
  KITE_OPEN_TILT,
  KITE_PACK_POS,
  KITE_PACK_TILT,
  LEATHER,
  LEATHER_LT,
  STITCH,
  WOOD,
  WOOD_DK,
  WOOD_LT,
  allClothPanels,
  crossSparGeo,
  emblemPlaneGeo,
  flutterCloth,
  handleBarGeo,
  handleGripGeo,
  hemGeo,
  kiteFoldEase,
  kiteSnapEase,
  lineGeo,
  packSleeveGeo,
  packSpineGeo,
  packStrapGeo,
  sparTipGeo,
  spineGeo,
  tailFlagGeo,
  wrapRingGeo,
} from "./kiteGeo";

/** QA hook: set `forceOpen` to a 0..1 value to freeze the deploy for screenshots. */
export const kiteDebug: { forceOpen: number | null } = { forceOpen: null };
if (typeof window !== "undefined") {
  (window as unknown as { __kiteDebug: typeof kiteDebug }).__kiteDebug = kiteDebug;
}

const DS = THREE.DoubleSide;

function clothTex(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const n = 256;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = CLOTH_CREAM;
  g.fillRect(0, 0, n, n);
  // Tight kite weave.
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (((x + y) & 3) === 0) {
        g.fillStyle = "rgba(80, 40, 16, 0.06)";
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  // Stitched seams along a grid of thread.
  g.strokeStyle = "rgba(90, 42, 24, 0.55)";
  g.lineWidth = 1.4;
  g.setLineDash([5, 4]);
  g.beginPath();
  g.moveTo(8, 8);
  g.lineTo(n - 8, 8);
  g.lineTo(n - 8, n - 8);
  g.lineTo(8, n - 8);
  g.closePath();
  g.stroke();
  g.beginPath();
  g.moveTo(n * 0.5, 8);
  g.lineTo(n * 0.5, n - 8);
  g.moveTo(8, n * 0.5);
  g.lineTo(n - 8, n * 0.5);
  g.stroke();
  g.setLineDash([]);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function woodTex(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const n = 64;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = WOOD;
  g.fillRect(0, 0, n, n);
  for (let y = 0; y < n; y++) {
    const w = 0.85 + Math.sin(y * 0.7) * 0.08 + Math.sin(y * 2.3) * 0.04;
    g.fillStyle = `rgba(60, 30, 10, ${0.12 + (1 - w) * 0.25})`;
    g.fillRect(0, y, n, 1);
    if (y % 7 === 0) {
      g.fillStyle = "rgba(180, 130, 70, 0.18)";
      g.fillRect(0, y, n, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4);
  return tex;
}

export function KiteGlider() {
  const ctx = useHeroLookCtx();
  const plainLook = Boolean(ctx?.plainLook);
  const p1Has = useGame((s) => s.hasGlider);
  const has = ctx?.playerId === "p2" ? false : p1Has && !plainLook;
  const deploy = useRef<THREE.Group>(null);
  const pack = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const clothG = useRef<THREE.Group>(null);
  const sparL = useRef<THREE.Group>(null);
  const sparR = useRef<THREE.Group>(null);
  const handle = useRef<THREE.Group>(null);
  const clock = useRef({ open: 0, dir: 0 as 0 | 1 | -1, was: false, played: false });
  const geos = useMemo(() => {
    const panels = allClothPanels();
    return {
      spine: spineGeo(),
      crossL: crossSparGeo(-1),
      crossR: crossSparGeo(1),
      tip: sparTipGeo(),
      wrap: wrapRingGeo(),
      hem: hemGeo(),
      handle: handleBarGeo(),
      gripL: handleGripGeo(-1),
      gripR: handleGripGeo(1),
      lineL0: lineGeo(-1, 0),
      lineL1: lineGeo(-1, 1),
      lineR0: lineGeo(1, 0),
      lineR1: lineGeo(1, 1),
      tail: tailFlagGeo(),
      emblemTop: emblemPlaneGeo(false),
      emblemBack: emblemPlaneGeo(true),
      packSpine: packSpineGeo(),
      sleeve: packSleeveGeo(),
      strap: packStrapGeo(),
      panels,
    };
  }, []);
  const weave = useMemo(() => clothTex(), []);
  const grain = useMemo(() => woodTex(), []);
  const mark = useMemo(() => (typeof document === "undefined" ? null : emblemTex()), []);

  useFrame(({ clock: clk }, dt) => {
    if (!has) return;
    const st = clock.current;
    const want = Boolean(live.gliding) && !live.henGlide; // Run 555: a chicken glide keeps the kite packed
    if (want && !st.was) {
      st.dir = 1;
      st.open = 0;
      st.played = false;
    } else if (!want && st.was) {
      st.dir = -1;
      st.open = 0;
      st.played = false;
    }
    st.was = want;
    if (st.dir === 1) {
      st.open = Math.min(1, st.open + dt / KITE_OPEN_T);
      if (!st.played && st.open > 0.08) {
        // Run 453 SFX_PICKS: Payton's glider-open pick (G2), a recorded clip; synthesized snap if it cannot play.
        try {
          playClip("glider-open", 0.9);
        } catch {
          sfx.kiteSnap();
        }
        st.played = true;
      }
      if (st.open >= 1) st.dir = 0;
    } else if (st.dir === -1) {
      st.open = Math.min(1, st.open + dt / KITE_FOLD_T);
      if (st.open >= 1) st.dir = 0;
    }
    let k: number;
    if (kiteDebug.forceOpen != null) {
      k = Math.max(0, Math.min(1.15, kiteDebug.forceOpen));
    } else if (st.dir === 1) {
      k = kiteSnapEase(st.open);
    } else if (st.dir === -1) {
      k = kiteFoldEase(st.open);
    } else {
      k = want ? 1 : 0;
    }
    const open = Math.max(0, Math.min(1, k));
    const over = Math.max(0, k - 1); // tiny snap stretch
    if (deploy.current) {
      // Pops out of the pack, rises overhead, and tilts flat (nose slightly up)
      // like a hang-glider so the diamond reads from the side instead of as a blade.
      // The tilt finishes early so a mid-open still shows the cloth face.
      const s = (0.3 + open * (0.7 + over * 0.08)) * KITE_SCALE;
      const tiltT = Math.min(1, open * 1.85);
      deploy.current.scale.setScalar(s);
      deploy.current.position.set(
        KITE_PACK_POS[0] + (KITE_OPEN_POS[0] - KITE_PACK_POS[0]) * open,
        KITE_PACK_POS[1] + (KITE_OPEN_POS[1] - KITE_PACK_POS[1]) * open,
        KITE_PACK_POS[2] + (KITE_OPEN_POS[2] - KITE_PACK_POS[2]) * open,
      );
      deploy.current.rotation.x = KITE_PACK_TILT + (KITE_OPEN_TILT - KITE_PACK_TILT) * tiltT;
      deploy.current.visible = open > 0.02;
    }
    if (handle.current) {
      handle.current.visible = open > 0.12;
      handle.current.scale.setScalar(Math.max(0.15, open));
      handle.current.position.set(KITE_HANDLE_POS[0], KITE_HANDLE_POS[1] * Math.max(0.35, open), KITE_HANDLE_POS[2] * open);
    }
    if (sparL.current) sparL.current.rotation.z = (1 - open) * 1.15;
    if (sparR.current) sparR.current.rotation.z = (1 - open) * -1.15;
    if (pack.current) {
      const p = 1 - open;
      pack.current.scale.setScalar(0.35 + p * 0.65);
      pack.current.visible = p > 0.08;
      pack.current.rotation.z = Math.sin(clk.elapsedTime * 1.3) * 0.03 * p;
    }
    if (clothG.current) {
      clothG.current.scale.set(Math.max(0.08, open), 1, 1);
      const t = clk.elapsedTime;
      let i = 0;
      for (const p of geos.panels) {
        flutterCloth(p.geo, p.rest, t, open, i * 1.7);
        i += 1;
      }
      // Soft billow of the whole sail in the wind.
      clothG.current.rotation.x = Math.sin(t * 2.4) * 0.04 * open;
      clothG.current.rotation.z = Math.sin(t * 1.7) * 0.03 * open;
    }
    if (tail.current) {
      const t = clk.elapsedTime;
      tail.current.visible = open > 0.35;
      // Parent is nearly flat; add ~+90° so the ribbons droop down and stream back.
      tail.current.rotation.x = Math.PI / 2 - 0.28 + 0.15 + Math.sin(t * 6.2) * 0.22 * open;
      tail.current.rotation.z = Math.sin(t * 4.1) * 0.18 * open;
      tail.current.rotation.y = Math.sin(t * 3.2) * 0.12 * open;
    }
  });

  if (!has) return null;

  return (
    <group>
      {/* Folded pack, tucked between the shoulder blades (left of the scabbard). */}
      <group ref={pack} position={[-0.05, 0.28, 0.2]} rotation={[0.15, 0, -0.12]}>
        <mesh geometry={geos.packSpine} scale={[1, 1, 0.7]} castShadow>
          {lamb(WOOD, { kind: "wood", map: grain, rim: true })}
        </mesh>
        <mesh geometry={geos.sleeve} rotation={[0, 0, 0]} castShadow>
          {lamb(CLOTH_NAVY, { kind: "cloth", map: weave, side: DS })}
        </mesh>
        <mesh geometry={geos.strap}>
          {lamb(LEATHER, { kind: "leather" })}
        </mesh>
      </group>

      {/* The open kite: overhead hang-glider canopy, spine + two opposite cross spars, cloth between. */}
      <group ref={deploy} position={[0, 0.84, 0.42]} rotation={[-0.12, 0, 0]} visible={false}>
        {/* Run 451b/500: thin white wind streaks from the four corners while gliding. */}
        <KiteWindTrail deploy={deploy} />
        <mesh geometry={geos.spine} scale={[1, 1, 0.72]} castShadow>
          {lamb(WOOD, { kind: "wood", map: grain, rim: true })}
        </mesh>
        <group ref={sparL}>
          <mesh geometry={geos.crossL} scale={[1, 1, 0.72]} castShadow>
            {lamb(WOOD_DK, { kind: "wood", map: grain, rim: true })}
          </mesh>
        </group>
        <group ref={sparR}>
          <mesh geometry={geos.crossR} scale={[1, 1, 0.72]} castShadow>
            {lamb(WOOD_DK, { kind: "wood", map: grain, rim: true })}
          </mesh>
        </group>
        <mesh geometry={geos.wrap} position={[0, 0.14, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
          {lamb(LEATHER, { kind: "leather" })}
        </mesh>
        {/* Wooden tips, not metal ferrules. */}
        <mesh geometry={geos.tip} position={[0, 0.92, 0.01]}>{lamb(WOOD_LT, { kind: "wood" })}</mesh>
        <mesh geometry={geos.tip} position={[0, -0.78, 0.01]} rotation={[Math.PI, 0, 0]}>{lamb(WOOD_LT, { kind: "wood" })}</mesh>
        <mesh geometry={geos.tip} position={[-1.02, 0.08, 0]} rotation={[0, 0, Math.PI / 2]}>{lamb(WOOD_LT, { kind: "wood" })}</mesh>
        <mesh geometry={geos.tip} position={[1.02, 0.08, 0]} rotation={[0, 0, -Math.PI / 2]}>{lamb(WOOD_LT, { kind: "wood" })}</mesh>

        <group ref={clothG}>
          {geos.panels.map((p, i) => (
            <mesh key={i} geometry={p.geo} castShadow>
              {lamb(p.color, {
                kind: "cloth",
                map: weave,
                side: DS,
                transparent: true,
                opacity: 0.9,
                vertexColors: true,
                emissive: p.color,
                emit: 0.22,
              })}
            </mesh>
          ))}
          <mesh geometry={geos.hem}>
            {lamb(STITCH, { kind: "cloth", side: DS })}
          </mesh>
          {/* The gold Oakstead mark (the shield's spiral-tree with diamond sparks), on top and mirrored underneath. */}
          {mark ? (
            <>
              <mesh geometry={geos.emblemTop} renderOrder={2}>
                <meshLambertMaterial map={mark} transparent alphaTest={0.4} emissive="#6a4a10" emissiveMap={mark} emissiveIntensity={0.55} side={THREE.FrontSide} />
              </mesh>
              <mesh geometry={geos.emblemBack} renderOrder={2}>
                <meshLambertMaterial map={mark} transparent alphaTest={0.4} emissive="#6a4a10" emissiveMap={mark} emissiveIntensity={0.55} side={THREE.BackSide} />
              </mesh>
            </>
          ) : null}
        </group>

        {/* Tail ribbon off the bottom point. */}
        <group ref={tail} position={[0, -0.76, 0.04]}>
          <mesh geometry={geos.tail} position={[0, 0, 0]} rotation={[0.15, 0, 0]}>
            {lamb(CLOTH_NAVY, { kind: "cloth", side: DS, transparent: true, opacity: 0.9 })}
          </mesh>
          <mesh geometry={geos.tail} position={[0, -0.3, 0.01]} rotation={[0.2, 0.1, 0]} scale={[0.85, 0.9, 1]}>
            {lamb(CLOTH_GOLD, { kind: "cloth", side: DS, transparent: true, opacity: 0.9 })}
          </mesh>
          <mesh geometry={geos.tail} position={[0, -0.56, 0.02]} rotation={[0.25, -0.08, 0]} scale={[0.65, 0.8, 1]}>
            {lamb(CLOTH_CHARCOAL, { kind: "cloth", side: DS, transparent: true, opacity: 0.9 })}
          </mesh>
        </group>

      </group>

      {/* Wooden handle bar under the canopy — not parented to the sail, so it stays
          holdable and visible below the cloth after the canopy tilts flat. */}
      <group ref={handle} name="kiteHandle" position={KITE_HANDLE_POS} visible={false}>
        <mesh geometry={geos.handle} scale={[1, 1, 0.75]} castShadow>
          {lamb(WOOD, { kind: "wood", map: grain, rim: true })}
        </mesh>
        <mesh geometry={geos.gripL}>{lamb(LEATHER_LT, { kind: "leather" })}</mesh>
        <mesh geometry={geos.gripR}>{lamb(LEATHER_LT, { kind: "leather" })}</mesh>
        <mesh geometry={geos.lineL0}>{lamb(LEATHER, { kind: "leather" })}</mesh>
        <mesh geometry={geos.lineL1}>{lamb(LEATHER, { kind: "leather" })}</mesh>
        <mesh geometry={geos.lineR0}>{lamb(LEATHER, { kind: "leather" })}</mesh>
        <mesh geometry={geos.lineR1}>{lamb(LEATHER, { kind: "leather" })}</mesh>
      </group>
    </group>
  );
}
