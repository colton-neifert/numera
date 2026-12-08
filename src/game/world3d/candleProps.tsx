// Run 424 OLD_DAYS_LIGHT (Payton 12/8: "everything to be like it's from more olden day... no lights and chandeliers in
// the house. It should be candles"): original period light props: wax candles in iron holders, wall sconces and a
// hanging iron lantern with a candle inside. Flicker is emissive only (one shared material per kind, animated in one
// useFrame), so no extra real lights are added: iPad-safe. Geometries are shared module singletons.
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";

const IRON = "#2c2a2c";
const IRON_HI = "#45413f";
const WAX = "#f1e6c8";
const WOOD = "#5a3a20";

let geos: Record<string, THREE.BufferGeometry> | null = null;
function G() {
  if (geos) return geos;
  const flame = new THREE.LatheGeometry(
    [new THREE.Vector2(0.001, 0), new THREE.Vector2(0.018, 0.012), new THREE.Vector2(0.026, 0.04), new THREE.Vector2(0.02, 0.075), new THREE.Vector2(0.008, 0.11), new THREE.Vector2(0.001, 0.135)],
    8,
  );
  geos = {
    flame,
    wick: new THREE.CylinderGeometry(0.003, 0.003, 0.03, 4),
    candle: new THREE.CylinderGeometry(0.034, 0.038, 0.2, 10),
    candleShort: new THREE.CylinderGeometry(0.034, 0.038, 0.13, 10),
    drip: new THREE.SphereGeometry(0.012, 6, 5),
    dish: new THREE.CylinderGeometry(0.085, 0.07, 0.018, 12),
    cup: new THREE.CylinderGeometry(0.046, 0.042, 0.04, 10),
    stem: new THREE.CylinderGeometry(0.012, 0.016, 0.12, 8),
    foot: new THREE.CylinderGeometry(0.07, 0.085, 0.018, 12),
    handle: new THREE.TorusGeometry(0.035, 0.006, 5, 10, Math.PI * 1.3),
    // wall sconce: back plate, arm, cup
    plate: new THREE.BoxGeometry(0.12, 0.26, 0.02),
    arm: new THREE.BoxGeometry(0.025, 0.025, 0.2),
    // lantern
    lBase: new THREE.CylinderGeometry(0.17, 0.19, 0.035, 6),
    lTop: new THREE.ConeGeometry(0.22, 0.14, 6),
    lCap: new THREE.CylinderGeometry(0.05, 0.07, 0.04, 6),
    lRing: new THREE.TorusGeometry(0.045, 0.008, 5, 10),
    lChain: new THREE.CylinderGeometry(0.008, 0.008, 1, 5),
    lPost: new THREE.BoxGeometry(0.018, 0.4, 0.018),
    lPane: new THREE.CylinderGeometry(0.165, 0.165, 0.38, 6, 1, true),
  };
  return geos;
}

let mats: Record<string, THREE.Material> | null = null;
function M() {
  if (mats) return mats;
  mats = {
    iron: new THREE.MeshLambertMaterial({ color: IRON }),
    ironHi: new THREE.MeshLambertMaterial({ color: IRON_HI }),
    wax: new THREE.MeshLambertMaterial({ color: WAX }),
    wood: new THREE.MeshLambertMaterial({ color: WOOD }),
    wick: new THREE.MeshBasicMaterial({ color: "#1a120c" }),
    flame: new THREE.MeshBasicMaterial({ color: "#ffd27a", toneMapped: false }),
    core: new THREE.MeshBasicMaterial({ color: "#fff4cc", toneMapped: false }),
    pane: new THREE.MeshBasicMaterial({ color: "#ffc870", transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    halo: new THREE.MeshBasicMaterial({ color: "#ffb050", transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  };
  return mats;
}
let haloGeo: THREE.BufferGeometry | null = null;

/** One shared flicker clock: drives every flame material (scale is per-flame via its own group). */
const flick = { t: 0 };
export function useCandleFlicker() {
  useFrame((_, dt) => {
    flick.t += Math.min(dt, 0.05);
    const f = 1 + 0.12 * Math.sin(flick.t * 11.3) + 0.07 * Math.sin(flick.t * 23.7 + 1.3) + 0.04 * Math.sin(flick.t * 37.1 + 0.4);
    const m = M();
    (m.flame as THREE.MeshBasicMaterial).color.setRGB(1 * f, 0.78 * f, 0.4 * f);
    (m.pane as THREE.MeshBasicMaterial).opacity = 0.2 + 0.05 * (f - 1) * 5;
  });
}

function Flame({ y, s = 1 }: { y: number; s?: number }) {
  const g = G(), m = M();
  return (
    <group position={[0, y, 0]} scale={s}>
      <mesh geometry={g.wick} material={m.wick} position={[0, 0.012, 0]} />
      <mesh geometry={g.flame} material={m.flame} position={[0, 0.02, 0]} />
    </group>
  );
}

/** A wax candle standing in a small iron cup on a dish, with a side handle (old chamberstick). Base at y = 0. */
export function CandleHolder({ position, rotation = 0, tall = true }: { position: [number, number, number]; rotation?: number; tall?: boolean }) {
  const g = G(), m = M();
  const stemH = tall ? 0.12 : 0.03;
  const cupY = 0.018 + stemH;
  const candleH = tall ? 0.2 : 0.13;
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh geometry={g.dish} material={m.iron} position={[0, 0.009, 0]} />
      {tall ? <mesh geometry={g.stem} material={m.iron} position={[0, 0.018 + stemH / 2, 0]} /> : null}
      <mesh geometry={g.cup} material={m.ironHi} position={[0, cupY + 0.02, 0]} />
      <mesh geometry={tall ? g.candle : g.candleShort} material={m.wax} position={[0, cupY + 0.04 + candleH / 2, 0]} />
      <mesh geometry={g.drip} material={m.wax} position={[0.03, cupY + 0.04 + candleH * 0.7, 0.012]} scale={[1, 2.2, 1]} />
      <mesh geometry={g.handle} material={m.iron} position={[0.1, 0.03, 0]} rotation={[0, 0, -0.6]} />
      <Flame y={cupY + 0.04 + candleH} />
    </group>
  );
}

/** Mount once per room: runs the shared flame flicker. */
export function CandleClock() {
  useCandleFlicker();
  return null;
}

/** Wall sconce: a dark iron back plate with a short arm and a candle cup. `position` is on the wall face; the arm
 *  reaches out along local +z (rotate the group to face into the room). */
export function WallSconce({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const g = G(), m = M();
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh geometry={g.plate} material={m.iron} />
      <mesh geometry={g.arm} material={m.iron} position={[0, -0.06, 0.1]} rotation={[-0.35, 0, 0]} />
      <mesh geometry={g.cup} material={m.ironHi} position={[0, -0.02, 0.2]} />
      <mesh geometry={g.candleShort} material={m.wax} position={[0, 0.065, 0.2]} />
      <Flame y={0.13} s={0.9} />
    </group>
  );
}

/** Hanging iron lantern with a candle inside: hexagonal iron frame, warm horn/glass panes, chain up to the ceiling.
 *  `position` is the lantern centre; `chain` is how far the chain runs up from the top cap. */
export function IronLantern({ position, chain = 0.6 }: { position: [number, number, number]; chain?: number }) {
  const g = G(), m = M();
  const halo = useMemo(() => (haloGeo ??= new THREE.SphereGeometry(0.42, 10, 8)), []);
  return (
    <group position={position}>
      <mesh geometry={g.lChain} material={m.iron} position={[0, 0.33 + chain / 2, 0]} scale={[1, chain, 1]} />
      <mesh geometry={g.lRing} material={m.iron} position={[0, 0.31, 0]} />
      <mesh geometry={g.lCap} material={m.iron} position={[0, 0.25, 0]} />
      <mesh geometry={g.lTop} material={m.iron} position={[0, 0.19, 0]} />
      <mesh geometry={g.lPane} material={m.pane} />
      {[0, 1, 2, 3, 4, 5].map((k) => {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        return <mesh key={k} geometry={g.lPost} material={m.ironHi} position={[Math.sin(a) * 0.165, 0, Math.cos(a) * 0.165]} />;
      })}
      <mesh geometry={g.lBase} material={m.iron} position={[0, -0.2, 0]} />
      <mesh geometry={g.candleShort} material={m.wax} position={[0, -0.115, 0]} />
      <Flame y={-0.05} s={1.1} />
      <mesh geometry={halo} material={m.halo} />
    </group>
  );
}
