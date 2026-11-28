import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../../store";
import { sfx } from "../../audio";
import { gentleHurt } from "../../relics";
import { live } from "../live";
import { puffAt } from "../fx";
import { fieldHeight } from "../field";
import { useDisposable } from "../useDisposable";
import {
  FOE_COINS,
  FOE_HIT_R,
  FOE_RESPAWN_FAR,
  FOE_TOUCH_R,
  REGION_FOES,
  REGION_FOES_ON,
  foeStart,
  foeStep,
  hopY,
  type FoeKind,
  type FoeSpot,
  type FoeState,
} from "./regionFoeRules";

const HURT = 2; // one heart
const NAMES: Record<FoeKind, string> = { ember: "Cinder Hopper", frost: "Frost Hopper", marsh: "Bog Hopper", dunes: "Dune Hopper", pine: "Bark Hopper" };
const PAL: Record<FoeKind, { body: string; prop: string; glow?: string }> = {
  ember: { body: "#3a302c", prop: "#5a4238", glow: "#ff7a28" },
  frost: { body: "#b8d4e6", prop: "#e8f6ff" },
  marsh: { body: "#4f6a3a", prop: "#6f9a3c" },
  dunes: { body: "#c8a06a", prop: "#a8743e" },
  pine: { body: "#6a4a30", prop: "#8a6038" },
};

/** Squat teardrop body (lathe): round wide bottom, soft pointed top. Not a ball. */
function bodyGeo() {
  const prof = [0.001, 0.34, 0.46, 0.48, 0.42, 0.3, 0.16, 0.001];
  const g = new THREE.LatheGeometry(prof.map((r, i) => new THREE.Vector2(r, (i / (prof.length - 1)) * 0.82)), 10);
  g.computeVertexNormals();
  return g;
}
function spikeGeo() {
  return new THREE.LatheGeometry([new THREE.Vector2(0.09, 0), new THREE.Vector2(0.06, 0.12), new THREE.Vector2(0.001, 0.26)], 5);
}
function hatGeo() {
  return new THREE.LatheGeometry([new THREE.Vector2(0.001, 0.1), new THREE.Vector2(0.42, 0.02), new THREE.Vector2(0.44, 0), new THREE.Vector2(0.001, 0.04)], 8);
}
function collarGeo() {
  const g = new THREE.RingGeometry(0.3, 0.62, 12, 1);
  g.rotateX(-Math.PI / 2 + 0.35);
  return g;
}
function eyeGeo() {
  return new THREE.CircleGeometry(0.085, 10);
}

type Geos = { body: THREE.BufferGeometry; spike: THREE.BufferGeometry; hat: THREE.BufferGeometry; collar: THREE.BufferGeometry; eye: THREE.BufferGeometry };

function Prop({ kind, geos, mat }: { kind: FoeKind; geos: Geos; mat: THREE.Material }) {
  if (kind === "marsh") return <mesh geometry={geos.hat} material={mat} position={[0, 0.74, 0]} rotation={[0.15, 0, 0.1]} />;
  if (kind === "dunes") return <mesh geometry={geos.collar} material={mat} position={[0, 0.5, -0.05]} />;
  const spikes: [number, number, number, number, number][] =
    kind === "ember"
      ? [[-0.16, 0.72, 0.05, 0, 0.45], [0.16, 0.72, 0.05, 0, -0.45]]
      : kind === "frost"
        ? [[0, 0.8, 0, 0, 0], [0, 0.72, -0.14, -0.5, 0], [0, 0.6, -0.26, -0.9, 0]]
        : [[0, 0.7, -0.2, -0.7, 0], [-0.18, 0.58, -0.28, -0.9, 0.3], [0.18, 0.58, -0.28, -0.9, -0.3], [0, 0.42, -0.4, -1.2, 0]];
  return (
    <>
      {spikes.map(([x, y, z, rx, rz], i) => (
        <mesh key={i} geometry={geos.spike} material={mat} position={[x, y, z]} rotation={[rx, 0, rz]} />
      ))}
    </>
  );
}

function Hopper({ spot, st, geos }: { spot: FoeSpot; st: FoeState; geos: Geos }) {
  const g = useRef<THREE.Group>(null);
  const pal = PAL[spot.kind];
  const mats = useDisposable(
    () => ({
      body: new THREE.MeshLambertMaterial({ color: pal.body, emissive: pal.glow ?? "#000000", emissiveIntensity: pal.glow ? 0.07 : 0 }),
      prop: new THREE.MeshLambertMaterial({ color: pal.prop }),
      eye: new THREE.MeshBasicMaterial({ color: "#fff8e8" }),
      pupil: new THREE.MeshBasicMaterial({ color: spot.kind === "ember" ? "#ff9a30" : "#1a1410" }),
    }),
    [spot.kind],
  );
  useFrame(() => {
    const o = g.current;
    if (!o) return;
    const near = Math.hypot(live.x - st.x, live.z - st.z) < 90;
    o.visible = st.alive && near;
    if (!o.visible) return;
    const y = fieldHeight(st.x, st.z);
    const h = hopY(st.hop);
    o.position.set(st.x, y + h, st.z);
    o.rotation.y = st.yaw;
    const sq = h > 0.02 ? 1.08 : 0.92;
    o.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  });
  return (
    <group ref={g}>
      <mesh geometry={geos.body} material={mats.body} />
      <mesh geometry={geos.eye} material={mats.eye} position={[-0.14, 0.5, 0.405]} rotation={[-0.25, -0.3, 0]} />
      <mesh geometry={geos.eye} material={mats.eye} position={[0.14, 0.5, 0.405]} rotation={[-0.25, 0.3, 0]} />
      <mesh geometry={geos.eye} material={mats.pupil} position={[-0.135, 0.5, 0.42]} rotation={[-0.25, -0.3, 0]} scale={0.5} />
      <mesh geometry={geos.eye} material={mats.pupil} position={[0.135, 0.5, 0.42]} rotation={[-0.25, 0.3, 0]} scale={0.5} />
      <Prop kind={spot.kind} geos={geos} mat={mats.prop} />
    </group>
  );
}

function enemiesForcedOff() {
  try {
    const q = new URLSearchParams(window.location.search).get("enemies");
    return q === "0" || q === "off";
  } catch {
    return false;
  }
}

export const regionFoeStats = { defeated: 0, stings: 0 };

/** Run 330 REGION_FOES: the island places' hopping critters (rules in regionFoeRules.ts). */
export function RegionFoes() {
  const on = useMemo(() => REGION_FOES_ON && !enemiesForcedOff(), []);
  const states = useMemo(() => REGION_FOES.map(foeStart), []);
  const geos = useDisposable<Geos>(() => ({ body: bodyGeo(), spike: spikeGeo(), hat: hatGeo(), collar: collarGeo(), eye: eyeGeo() }), []);
  const cool = useRef(0);
  const told = useRef(new Set<FoeKind>());
  useEffect(() => {
    (window as unknown as { __regionFoes?: unknown }).__regionFoes = { states, stats: regionFoeStats };
  }, [states]);
  useFrame((_, raw) => {
    if (!on) return;
    const dt = Math.min(0.05, raw);
    cool.current = Math.max(0, cool.current - dt);
    if (live.house) return;
    REGION_FOES.forEach((spot, i) => {
      const st = states[i]!;
      const far = Math.hypot(live.x - spot.x, live.z - spot.z);
      if (!st.alive) {
        if (far > FOE_RESPAWN_FAR) Object.assign(st, foeStart(spot));
        return;
      }
      if (far > 110) return;
      foeStep(st, spot, live.x, live.z, dt, Math.random);
      const d = Math.hypot(live.x - st.x, live.z - st.z);
      if (d < 12 && !told.current.has(spot.kind)) {
        told.current.add(spot.kind);
        live.hint = `${NAMES[spot.kind]}! Bop it with your sword or an arrow.`;
      }
      let hit = live.swinging && live.swingU > 0.28 && live.swingU < 0.75 && d < FOE_HIT_R;
      if (!hit) {
        const y = fieldHeight(st.x, st.z);
        for (const a of live.arrows) if (Math.hypot(a.x - st.x, a.z - st.z) < 0.8 && a.y < y + 1.4) hit = true;
      }
      if (hit) {
        st.alive = false;
        regionFoeStats.defeated++;
        sfx.hit();
        puffAt(st.x, st.z, undefined, true);
        useGame.getState().addCoins(FOE_COINS);
        sfx.coin();
        return;
      }
      if (d < FOE_TOUCH_R && cool.current <= 0 && live.heroFlash < 0.2) {
        cool.current = 1.1;
        regionFoeStats.stings++;
        const gs = useGame.getState();
        const hp = gentleHurt(gs.hp, HURT);
        if (hp !== gs.hp) {
          useGame.setState({ hp });
          live.heroFlash = 0.75;
          sfx.ouch();
        }
      }
    });
  });
  if (!on) return null;
  return (
    <group name="region-foes" userData={{ noCull: true }}>
      {REGION_FOES.map((s, i) => (
        <Hopper key={i} spot={s} st={states[i]!} geos={geos} />
      ))}
    </group>
  );
}
