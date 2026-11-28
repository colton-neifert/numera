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
const PAL: Record<FoeKind, { body: string; prop: string }> = {
  ember: { body: "#2a2624", prop: "#4a3830" },
  frost: { body: "#c5dcea", prop: "#eef7ff" },
  marsh: { body: "#4f6a3a", prop: "#6f9a3c" },
  dunes: { body: "#c8a06a", prop: "#a8743e" },
  pine: { body: "#6a4a30", prop: "#8a6038" },
};

/** Smooth pear body: fat belly, tucked chin, rounded crown. High segments so it is not faceted. Not a ball. */
function bodyGeo() {
  const prof: [number, number][] = [
    [0.001, 0],
    [0.22, 0.03],
    [0.4, 0.1],
    [0.5, 0.22],
    [0.54, 0.38],
    [0.5, 0.54],
    [0.4, 0.68],
    [0.26, 0.8],
    [0.12, 0.88],
    [0.001, 0.92],
  ];
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  g.computeVertexNormals();
  return g;
}
/** Charcoal body with broken orange ember cracks (vertex colours). */
function emberBodyGeo() {
  const g = bodyGeo();
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(x, z);
    const k1 = Math.abs(Math.sin(a * 2.4 + y * 10));
    const k2 = Math.abs(Math.sin(y * 14 + a * 1.6 + 0.9));
    const gap = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(a * 5.5 - y * 6));
    const crack = Math.max(0, 1 - Math.min(k1, k2) / 0.18) * gap;
    const r = 0.12 + crack * 0.95;
    const gch = 0.11 + crack * 0.38;
    const b = 0.10 + crack * 0.04;
    col[i * 3] = r;
    col[i * 3 + 1] = gch;
    col[i * 3 + 2] = b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}
function spikeGeo() {
  return new THREE.LatheGeometry([new THREE.Vector2(0.07, 0), new THREE.Vector2(0.05, 0.14), new THREE.Vector2(0.001, 0.3)], 10);
}
function hatGeo() {
  return new THREE.LatheGeometry([new THREE.Vector2(0.001, 0.08), new THREE.Vector2(0.4, 0.02), new THREE.Vector2(0.42, 0), new THREE.Vector2(0.001, 0.03)], 16);
}
function collarGeo() {
  const g = new THREE.RingGeometry(0.28, 0.6, 20, 1);
  g.rotateX(-Math.PI / 2 + 0.35);
  g.computeVertexNormals();
  return g;
}
/** Shallow rounded eye lens, not a flat disc or a ball. */
function eyeGeo() {
  return new THREE.LatheGeometry(
    [new THREE.Vector2(0.001, 0), new THREE.Vector2(0.09, 0.02), new THREE.Vector2(0.08, 0.055), new THREE.Vector2(0.001, 0.065)],
    16,
  );
}
/** Flattened teardrop paw. */
function footGeo() {
  const g = new THREE.LatheGeometry(
    [new THREE.Vector2(0.001, 0), new THREE.Vector2(0.11, 0.015), new THREE.Vector2(0.13, 0.04), new THREE.Vector2(0.07, 0.07), new THREE.Vector2(0.001, 0.08)],
    14,
  );
  g.scale(1.35, 1, 0.9);
  g.computeVertexNormals();
  return g;
}

type Geos = { body: THREE.BufferGeometry; ember: THREE.BufferGeometry; spike: THREE.BufferGeometry; hat: THREE.BufferGeometry; collar: THREE.BufferGeometry; eye: THREE.BufferGeometry; foot: THREE.BufferGeometry };

function Prop({ kind, geos, mat }: { kind: FoeKind; geos: Geos; mat: THREE.Material }) {
  if (kind === "marsh") return <mesh geometry={geos.hat} material={mat} position={[0, 0.86, 0]} rotation={[0.15, 0, 0.1]} />;
  if (kind === "dunes") return <mesh geometry={geos.collar} material={mat} position={[0, 0.56, -0.04]} />;
  const spikes: [number, number, number, number, number][] =
    kind === "ember"
      ? [[-0.16, 0.82, 0.04, 0, 0.4], [0.16, 0.82, 0.04, 0, -0.4]]
      : kind === "frost"
        ? [[0, 0.9, 0, 0, 0], [0, 0.8, -0.14, -0.5, 0], [0, 0.66, -0.26, -0.9, 0]]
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
      body: new THREE.MeshLambertMaterial({
        color: spot.kind === "ember" ? "#ffffff" : pal.body,
        vertexColors: spot.kind === "ember",
        emissive: "#000000",
        emissiveIntensity: 0,
      }),
      prop: new THREE.MeshLambertMaterial({ color: pal.prop }),
      eye: new THREE.MeshLambertMaterial({ color: "#fff8e8" }),
      pupil: new THREE.MeshBasicMaterial({ color: spot.kind === "ember" ? "#ff9a30" : "#1a1410" }),
      foot: new THREE.MeshLambertMaterial({ color: pal.body }),
      cracks: new THREE.ShaderMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        vertexShader: "attribute vec3 color; varying vec3 vC; void main(){ vC=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: "varying vec3 vC; void main(){ if(vC.r<0.45) discard; gl_FragColor=vec4(1.0,0.45,0.1,1.0); }",
      }),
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
      <mesh geometry={spot.kind === "ember" ? geos.ember : geos.body} material={mats.body} />
      {spot.kind === "ember" ? <mesh geometry={geos.ember} material={mats.cracks} scale={1.012} /> : null}
      <mesh geometry={geos.eye} material={mats.eye} position={[-0.2, 0.58, 0.4]} rotation={[-0.35, -0.45, 0]} scale={1.2} />
      <mesh geometry={geos.eye} material={mats.eye} position={[0.2, 0.58, 0.4]} rotation={[-0.35, 0.45, 0]} scale={1.2} />
      <mesh geometry={geos.eye} material={mats.pupil} position={[-0.195, 0.585, 0.45]} rotation={[-0.35, -0.45, 0]} scale={0.55} />
      <mesh geometry={geos.eye} material={mats.pupil} position={[0.195, 0.585, 0.45]} rotation={[-0.35, 0.45, 0]} scale={0.55} />
      <mesh geometry={geos.foot} material={mats.foot} position={[-0.2, 0.01, 0.22]} />
      <mesh geometry={geos.foot} material={mats.foot} position={[0.2, 0.01, 0.22]} />
      <mesh geometry={geos.foot} material={mats.foot} position={[-0.22, 0.01, -0.16]} rotation={[0, 0.4, 0]} />
      <mesh geometry={geos.foot} material={mats.foot} position={[0.22, 0.01, -0.16]} rotation={[0, -0.4, 0]} />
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
  const geos = useDisposable<Geos>(() => ({ body: bodyGeo(), ember: emberBodyGeo(), spike: spikeGeo(), hat: hatGeo(), collar: collarGeo(), eye: eyeGeo(), foot: footGeo() }), []);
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
