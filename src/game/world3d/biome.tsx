import { CairnStack } from "./cairnStones"; // Run 331 CAIRN_STONES
import { payOnce } from "./discovery";
import { rockGeo } from "./rockMat";
import { useRef, useState } from "react";
import { Gravestone } from "./graveStones";
import { LushTree } from "./lush/trees";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WorldId } from "../types";
import { BOOK_OF_TRUE_NAMES_AT } from "../castleVault";
import { heightAt } from "./field";
import { live } from "./live";
import { sfx } from "../audio";
import { useGame } from "../store";
import { revealItem } from "../items";
import { ForgeHall } from "./forgeHall";
import { LAKE, LAKE_BOULDERS, lakeEdge, lakeWob } from "./lakePool";

export function BiomeDress({ worldId }: { worldId: WorldId }) {
  if (worldId === "meadow") return <MeadowBits />;
  if (worldId === "marsh") return <MarshBits />;
  if (worldId === "lake") return <LakeBits />;
  if (worldId === "crater") return <CraterBits />;
  if (worldId === "grave") return <GraveBits />;
  if (worldId === "waste") return <WasteBits />;
  if (worldId === "grove") return <GroveBits />;
  if (worldId === "echo" || worldId === "vault") return <EchoBits />;
  if (worldId === "ridge") return <GroveBits />;
  if (worldId === "fen") return <MarshBits />;
  if (worldId === "hollow") return <CraterBits />;
  // Run 129: the Clock Tower drew the castle keep's round hall (r 16.4, dark outer wall r 17.75 round the origin);
  // the spawn (0, 16.2) sits on its rim and the chase camera behind it ended up outside that wall: a black screen.
  // The tower has its own shaft and gears (dungeonStyles), so no biome shell here.
  if (worldId === "spire") return null;
  if (worldId === "keep") return <KeepYard />;
  if (worldId === "arena") return <ArenaBits />;
  if (worldId === "cavern") return <CavernBits />;
  return null;
}

function MeadowBits() {
  return (
    <group>
      <Cairn x={22} z={-18} id="cairn-east" />
      <Cairn x={-18} z={12} id="cairn-west" />
      <LoneCedar x={17.4} z={-28.8} />
      <NightOwl />
    </group>
  );
}

function LoneCedar({ x, z }: { x: number; z: number }) {
  const y = heightAt(x, z);
  return <LushTree kind="pine" variant={2} position={[x, y - 0.1, z]} scale={0.9} />;
}

function CavernBits() {
  const drips = useRef<(THREE.Mesh | null)[]>([]);
  const cool = useRef(1.2);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    drips.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * 0.42 + i * 0.17) % 1;
      m.position.y = 7.6 - u * 7.35;
      const s = 0.045 + (1 - u) * 0.05;
      m.scale.set(s, s * (1.4 + u * 1.8), s);
      const mat = m.material as THREE.MeshLambertMaterial;
      mat.opacity = 0.85 * (1 - u * 0.35);
    });
    cool.current -= dt;
    if (cool.current <= 0) {
      cool.current = 1.6 + Math.random() * 1.8;
      sfx.drip();
    }
  });
  const spots = [
    [-8, -6],
    [-3, 4],
    [5, 3],
    [8, -12],
    [2, -18],
    [-12, 8],
    [12, -2],
    [-6, -14],
    [0, 10],
    [7, 8],
    [-14, -8],
    [4, -7],
  ];
  return (
    <group>
      {[[-6, 8], [5, 3], [-3, -7], [8, -12], [1, -16], [-10, 2]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.06, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.7 + (i % 3) * 0.22, 12]} />
          <meshLambertMaterial color="#2a5060" transparent opacity={0.55} />
        </mesh>
      ))}
      {spots.map(([x, z], i) => (
        <mesh
          key={`d-${i}`}
          ref={(el) => {
            drips.current[i] = el;
          }}
          position={[x, 7, z]}
        >
          <sphereGeometry args={[1, 6, 5]} />
          <meshLambertMaterial color="#9ec4d4" transparent opacity={0.75} />
        </mesh>
      ))}
    </group>
  );
}

function Cairn({ x, z, id }: { x: number; z: number; id: string }) {
  const y = heightAt(x, z);
  const paid = useRef((useGame.getState().seenItems ?? []).includes(`s:${id}`));
  const glow = useRef<THREE.Mesh>(null);
  const [, bump] = useState(0);
  useFrame(({ clock }) => {
    if (glow.current) glow.current.visible = Boolean(live.songOk) && Math.hypot(live.x - x, live.z - z) < 3.2 && !paid.current;
    if (paid.current || !live.songOk) return;
    if (Math.hypot(live.x - x, live.z - z) > 1.8) return;
    paid.current = true;
    if (useGame.getState().discover(`s:${id}`)) {
      const n = payOnce(`biome#1:${id}`, 20);
      if (n > 0) revealItem("coin");
      live.hint = "A glimmer under the stacked stones.";
      sfx.get();
      bump((v) => v + 1);
    }
    void clock;
  });
  return (
    <group position={[x, y, z]}>
      <CairnStack count={4} scale={1.25} />
      <mesh ref={glow} position={[0, 0.7, 0]} visible={false}>
        <sphereGeometry args={[0.08, 6, 5]} />
        <meshBasicMaterial color="#c9a227" />
      </mesh>
    </group>
  );
}

function MeadowButterflies() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const a = t * 0.7 + i * 2.1;
      m.position.set(Math.cos(a) * (4 + i) + 4, 1.2 + Math.sin(t * 2.4 + i) * 0.35, Math.sin(a * 0.9) * (4 + i) - 12);
      m.rotation.y = a + Math.PI / 2;
      m.rotation.z = Math.sin(t * 18 + i) * 0.5;
    });
  });
  return (
    <group>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <planeGeometry args={[0.18, 0.12]} />
          <meshLambertMaterial color={i % 2 ? "#f4e8a0" : "#e8d0f0"} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

function NightOwl() {
  const g = useRef<THREE.Group>(null);
  const hoot = useRef(6);
  const perch = { x: -16.4, z: 8.6, y: 4.6 };
  useFrame((_, dt) => {
    if (!g.current) return;
    const on = live.night && !live.house && !live.cave;
    g.current.visible = on;
    if (!on) return;
    hoot.current -= dt;
    if (hoot.current <= 0) {
      hoot.current = 9 + Math.random() * 10;
      if (Math.hypot(live.x - perch.x, live.z - perch.z) < 18) sfx.hoot();
    }
    g.current.rotation.y = Math.atan2(-(live.x - perch.x), -(live.z - perch.z));
  });
  return (
    <group ref={g} position={[perch.x, perch.y, perch.z]} visible={false}>
      <mesh scale={[1.1, 1.3, 0.9]}>
        <sphereGeometry args={[0.16, 7, 6]} />
        <meshLambertMaterial color="#4a3a28" />
      </mesh>
      <mesh position={[0, 0.2, 0.04]} scale={[0.85, 0.7, 0.8]}>
        <sphereGeometry args={[0.12, 6, 5]} />
        <meshLambertMaterial color="#5a4a32" />
      </mesh>
      <mesh position={[-0.06, 0.22, 0.1]}>
        <sphereGeometry args={[0.035, 5, 4]} />
        <meshLambertMaterial color="#c9a227" />
      </mesh>
      <mesh position={[0.06, 0.22, 0.1]}>
        <sphereGeometry args={[0.035, 5, 4]} />
        <meshLambertMaterial color="#c9a227" />
      </mesh>
      <mesh position={[0, 0.16, 0.16]} rotation={[0.4, 0, 0]}>
        <coneGeometry args={[0.03, 0.08, 4]} />
        <meshLambertMaterial color="#c47838" />
      </mesh>
    </group>
  );
}

/** Run 114: reeds lean in the wind (one frame callback for the whole bed, a travelling gust like the grass). */
function useReedSway() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < refs.current.length; i++) {
      const g = refs.current[i];
      if (!g) continue;
      const ph = t * 1.1 - g.position.x * 0.13 - g.position.z * 0.09;
      g.rotation.z = (Math.sin(ph) * 0.7 + Math.sin(ph * 2.3 + i) * 0.3) * 0.09;
      g.rotation.x = Math.sin(ph * 0.8 + i * 0.7) * 0.035;
    }
  });
  return refs;
}

function MarshBits() {
  const reeds = useReedSway();
  return (
    <group>
      <mesh position={[0, 0.08, 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[22, 24]} />
        <meshLambertMaterial color="#3a7a68" transparent opacity={0.72} />
      </mesh>
      {REEDS.map((r, i) => (
        <Reed key={i} x={r[0]} z={r[1]} h={r[2]} gref={(el) => void (reeds.current[i] = el)} />
      ))}
      {[[-6, 4], [8, -3], [-3, -8], [11, 9]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.12, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.4 + (i % 2) * 0.4, 10]} />
          <meshLambertMaterial color="#6aaa58" />
        </mesh>
      ))}
      <MarshFrogs />
      <MarshMist />
    </group>
  );
}

const REEDS: [number, number, number][] = [
  [-10, 6, 1.4],
  [-8, 3, 1.8],
  [-12, -2, 1.2],
  [9, 5, 1.6],
  [12, 1, 1.3],
  [7, -6, 1.7],
  [4, 10, 1.1],
  [-4, 12, 1.5],
  [14, -8, 1.4],
  [-14, 8, 1.2],
];

function MarshFrogs() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((g, i) => {
      if (!g) return;
      const hop = Math.max(0, Math.sin(t * 2.2 + i * 1.3));
      g.position.y = heightAt(g.position.x, g.position.z) + hop * hop * 0.45;
    });
  });
  const spots = [
    [-5.2, 3.4],
    [7.1, -2.2],
    [2.4, 6.8],
  ];
  return (
    <group>
      {spots.map(([x, z], i) => (
        <group
          key={i}
          position={[x, heightAt(x, z), z]}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <mesh position={[0, 0.08, 0]} scale={[1.1, 0.7, 1.3]}>
            <sphereGeometry args={[0.1, 7, 5]} />
            <meshLambertMaterial color="#3d7a48" />
          </mesh>
          <mesh position={[0.04, 0.14, -0.08]}>
            <sphereGeometry args={[0.05, 6, 5]} />
            <meshLambertMaterial color="#4a8a52" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function MarshMist() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      m.position.set(Math.sin(t * 0.18 + i) * 8, 0.55 + Math.sin(t * 0.6 + i) * 0.2, Math.cos(t * 0.15 + i * 1.3) * 7);
      const mat = m.material as THREE.MeshLambertMaterial;
      mat.opacity = 0.12 + Math.sin(t * 0.8 + i) * 0.06;
    });
  });
  return (
    <group>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <sphereGeometry args={[1.6, 8, 6]} />
          <meshLambertMaterial color="#c8e0d8" transparent opacity={0.14} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Reed({ x, z, h, gref }: { x: number; z: number; h: number; gref?: (el: THREE.Group | null) => void }) {
  const y = heightAt(x, z);
  return (
    <group position={[x, y, z]} ref={gref}>
      {[0, 0.12, -0.1].map((dx, i) => (
        <mesh key={i} position={[dx, h * 0.45, i * 0.08]} rotation={[0.08, 0, dx * 0.4]}>
          <cylinderGeometry args={[0.03, 0.05, h, 4]} />
          <meshLambertMaterial color="#2a5a38" />
        </mesh>
      ))}
    </group>
  );
}

let lakeTex: { base: THREE.CanvasTexture; glint: THREE.CanvasTexture; glint2: THREE.CanvasTexture } | null = null;
/** Tileable water: a cool blue body with a soft caustic net (base) and the same net alone for an additive glint layer. */
function lakeWaterTex() {
  if (lakeTex) return lakeTex;
  const S = 256;
  const net = document.createElement("canvas");
  net.width = net.height = S;
  const n = net.getContext("2d")!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  n.lineCap = "round";
  for (let k = 0; k < 120; k++) {
    const cx = rnd() * S;
    const cy = rnd() * S;
    const rx = 10 + rnd() * 22;
    const ry = 8 + rnd() * 16;
    const rot = rnd() * Math.PI;
    // Broken arcs, not whole rings: reads as a caustic net instead of bubbles.
    const a0 = rnd() * Math.PI * 2;
    const span = 1.3 + rnd() * 2.6;
    n.strokeStyle = `rgba(190,235,250,${0.25 + rnd() * 0.35})`;
    n.lineWidth = 1.2 + rnd() * 2.2;
    for (const ox of [-S, 0, S])
      for (const oy of [-S, 0, S]) {
        n.beginPath();
        n.ellipse(cx + ox, cy + oy, rx, ry, rot, a0, a0 + span);
        n.stroke();
      }
  }
  const base = document.createElement("canvas");
  base.width = base.height = S;
  const b = base.getContext("2d")!;
  b.fillStyle = "#2a6488";
  b.fillRect(0, 0, S, S);
  for (let k = 0; k < 26; k++) {
    b.fillStyle = `rgba(${rnd() > 0.5 ? "20,60,96" : "60,130,160"},${0.12 + rnd() * 0.12})`;
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 18 + rnd() * 40;
    for (const ox of [-S, 0, S])
      for (const oy of [-S, 0, S]) {
        b.beginPath();
        b.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        b.fill();
      }
  }
  b.globalAlpha = 0.55;
  b.drawImage(net, 0, 0);
  const glintC = document.createElement("canvas");
  glintC.width = glintC.height = S;
  const g = glintC.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, S, S);
  g.drawImage(net, 0, 0);
  const mk = (c: HTMLCanvasElement, rep: number, rot: number) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep, rep);
    t.center.set(0.5, 0.5);
    t.rotation = rot;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // Three layers at unrelated scales and angles (and drifting different ways) so no tile grid survives.
  lakeTex = { base: mk(base, 4.3, -0.35), glint: mk(glintC, 5.7, 0.2), glint2: mk(glintC, 2.35, 1.13) };
  return lakeTex;
}

/** Blue Lake sits to the west of the entry dock, clear of the door path and the block puzzle (x 10..16). */
/** The bank drops away where the dock walks out over the water (east, a ≈ 0). */
const lakeBank = (a: number) => {
  const u = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  return Math.min(1, Math.max(0, (u - 0.3) / 0.3));
};
const LAKE_SEG = 72;

/** Flat fan over the lake shape, scaled by s; uv in metres/52 so the water textures keep their old density. */
function lakeFan(s: number) {
  const pos: number[] = [0, 0, 0];
  const uv: number[] = [0.5, 0.5];
  const idx: number[] = [];
  for (let i = 0; i <= LAKE_SEG; i++) {
    const [x, z] = lakeEdge((i / LAKE_SEG) * Math.PI * 2, s);
    pos.push(x, 0, z);
    uv.push(0.5 + x / 52, 0.5 - z / 52);
    if (i > 0) idx.push(0, i + 1, i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A band between two shoreline offsets: (s0,d0,y0) inner to (s1,d1,y1) outer, y scaled by the bank height. */
function lakeBand(s0: number, d0: number, y0: number, s1: number, d1: number, y1: number, c0?: THREE.Color, c1?: THREE.Color) {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= LAKE_SEG; i++) {
    const a = (i / LAKE_SEG) * Math.PI * 2;
    const h = lakeBank(a);
    const [xa, za] = lakeEdge(a, s0, d0);
    const [xb, zb] = lakeEdge(a, s1, d1);
    pos.push(xa, y0 * h, za, xb, y1 * h, zb);
    if (c0 && c1) col.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b);
    if (i < LAKE_SEG) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (c0 && c1) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Faceted damp-sand bank: four rings from the lip out to the floor, each vertex nudged a little in height and
 * reach, and every triangle given its own flat colour (damp at the lip, drier mid-bank, fading into the floor).
 * Flat per-face colour instead of a long smooth gradient, so it stays crisp from high camera angles.
 */
function lakeBerm() {
  const ring = [
    { d: 0.2, y: 0.17, c: "#5e5038" },
    { d: 0.7, y: 0.14, c: "#6c5c40" },
    { d: 1.3, y: 0.085, c: "#7a6848" },
    { d: 2.0, y: -0.012, c: "#4f8494" },
  ];
  const cols = ring.map((r) => new THREE.Color(r.c));
  const hash = (i: number, k: number) => {
    const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const N = LAKE_SEG;
  const P: [number, number, number][][] = ring.map((r, k) =>
    Array.from({ length: N + 1 }, (_, i) => {
      const ii = i % N;
      const a = (ii / N) * Math.PI * 2;
      const h = lakeBank(a);
      const inner = k === 0 || k === ring.length - 1;
      const dj = inner ? 0 : (hash(ii, k) - 0.5) * 0.22;
      const yj = inner ? 0 : (hash(ii, k + 7) - 0.5) * 0.045;
      const [x, z] = lakeEdge(a, 1, r.d + dj);
      return [x, (r.y + yj) * h, z];
    }),
  );
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const tri = (a: [number, number, number], b: [number, number, number], d: [number, number, number], k: number, i: number, f: number) => {
    pos.push(...a, ...b, ...d);
    const t = hash(i, k * 3 + f);
    c.copy(cols[k]).lerp(cols[k + 1], 0.25 + t * 0.35).multiplyScalar(0.84 + hash(i + 31, k + f) * 0.28);
    for (let q = 0; q < 3; q++) col.push(c.r, c.g, c.b);
  };
  for (let k = 0; k < ring.length - 1; k++) {
    for (let i = 0; i < N; i++) {
      const a0 = P[k][i];
      const a1 = P[k][i + 1];
      const b0 = P[k + 1][i];
      const b1 = P[k + 1][i + 1];
      tri(a0, b0, a1, k, i, 0);
      tri(a1, b0, b1, k, i, 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function lakeShoreGeo() {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Lip stones along the bank, skipping the dock gap.
  const stones: { x: number; z: number; s: number; r: number; c: string }[] = [];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + rnd() * 0.12;
    if (lakeBank(a) < 0.9) continue;
    const [x, z] = lakeEdge(a, 1, 0.25 + rnd() * 0.35);
    stones.push({ x, z, s: 0.22 + rnd() * 0.26, r: rnd() * 6, c: ["#6c7470", "#5a625e", "#7e8478"][i % 3] });
  }
  // A few big boulders half in the water.
  const rocks = LAKE_BOULDERS;
  // Reed clumps standing in the shallows.
  const reeds: { x: number; z: number; h: number; tx: number; tz: number }[] = [];
  for (const a of [0.75, 1.75, 2.75, 3.15, 4.05, 5.2, 5.75]) {
    const [cx, cz] = lakeEdge(a, 0.93, 0);
    for (let k = 0; k < 7; k++) {
      reeds.push({ x: cx + (rnd() - 0.5) * 1.1, z: cz + (rnd() - 0.5) * 0.8, h: 0.8 + rnd() * 0.75, tx: (rnd() - 0.5) * 0.22, tz: (rnd() - 0.5) * 0.22 });
    }
  }
  return {
    water: lakeFan(1),
    deep: lakeFan(0.62),
    mid: lakeFan(0.84),
    shallow: lakeBand(0.86, 0, 0, 1, 0, 0),
    foam: lakeBand(0.985, -0.05, 0, 1, 0.12, 0),
    // Inner bank: a short wet wall dropping from the lip to the water.
    wall: lakeBand(1, 0.1, -0.02, 1, 0.2, 0.17, new THREE.Color("#28383a"), new THREE.Color("#6a6450")),
    // Sand berm: high at the lip, sloping out to the room floor.
    berm: lakeBerm(),
    stones,
    rocks,
    reeds,
  };
}

function LakeBits() {
  const wy = 0;
  // The dock sits low so its deck is level with where the hero stands (dungeon floor height is 0).
  const dy = -0.16;
  const tex = lakeWaterTex();
  const geo = useState(lakeShoreGeo)[0];
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const wake = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    // Wading rings round the hero's knees: two staggered pulses, stronger while moving.
    const moving = Math.min(1, Math.abs(live.speed) / 4);
    wake.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * (0.9 + moving * 0.7) + i * 0.5) % 1;
      m.visible = live.wade > 0.05;
      m.position.set(live.x, wy + 0.02, live.z);
      m.scale.setScalar(0.85 + u * (0.9 + moving * 0.8));
      (m.material as THREE.MeshBasicMaterial).opacity = live.wade * 0.55 * (1 - u);
    });
    tex.base.offset.set(t * 0.006, t * 0.004);
    tex.glint.offset.set(-t * 0.011, t * 0.008);
    tex.glint2.offset.set(t * 0.0065, -t * 0.009);
    rings.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * 0.45 + i * 0.27) % 1;
      m.scale.setScalar(0.6 + u * 1.6);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - u);
    });
  });
  // Dock: the landing at spawn on the shore, a walkway west out over the water. Posts (x, z) in dock space.
  const posts: [number, number][] = [
    [-3.85, 1.0],
    [3.85, 1.0],
    [-3.85, -1.0],
    [3.85, -1.0],
    [-6.6, -0.62],
    [-6.6, 0.62],
    [-9.9, -0.62],
    [-9.9, 0.62],
  ];
  const wet = (x: number, z: number) => {
    const dx = x - LAKE.x;
    const dz = z - LAKE.z;
    const a = Math.atan2(dz / LAKE.rz, dx / LAKE.rx);
    return Math.hypot(dx / LAKE.rx, dz / LAKE.rz) < lakeWob(a) * 0.98;
  };
  return (
    <group>
      <group position={[LAKE.x, 0, LAKE.z]}>
        {/* Water: textured body, a darker deep middle, moving caustic glints and a pale shallow shelf. */}
        <mesh geometry={geo.water} position={[0, wy, 0]} receiveShadow>
          <meshLambertMaterial color="#ffffff" map={tex.base} transparent opacity={0.95} />
        </mesh>
        <mesh geometry={geo.mid} position={[0, wy + 0.004, 0]}>
          <meshBasicMaterial color="#0e3450" transparent opacity={0.22} depthWrite={false} />
        </mesh>
        <mesh geometry={geo.deep} position={[0, wy + 0.006, 0]}>
          <meshBasicMaterial color="#061e34" transparent opacity={0.34} depthWrite={false} />
        </mesh>
        <mesh geometry={geo.water} position={[0, wy + 0.012, 0]}>
          <meshBasicMaterial map={tex.glint} transparent opacity={0.17} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh geometry={geo.water} position={[0, wy + 0.013, 0]}>
          <meshBasicMaterial map={tex.glint2} transparent opacity={0.14} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh geometry={geo.shallow} position={[0, wy + 0.014, 0]}>
          <meshBasicMaterial color="#7cc4c8" transparent opacity={0.26} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={geo.foam} position={[0, wy + 0.016, 0]}>
          <meshBasicMaterial color="#d8f0f0" transparent opacity={0.45} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        {/* Shore: wet inner bank, damp sand lip, sand berm sloping out into the floor. */}
        <mesh geometry={geo.wall} receiveShadow>
          <meshLambertMaterial vertexColors side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={geo.berm} receiveShadow>
          <meshLambertMaterial vertexColors flatShading side={THREE.DoubleSide} />
        </mesh>
        {geo.stones.map((s, i) => (
          <mesh key={`ls${i}`} position={[s.x, 0.1, s.z]} rotation={[s.r, s.r * 1.3, 0]} scale={[1.3, 0.55, 1]} castShadow receiveShadow>
            <dodecahedronGeometry args={[s.s, 0]} />
            <meshLambertMaterial color={s.c} flatShading />
          </mesh>
        ))}
        {geo.rocks.map((r, i) => (
          <mesh geometry={rockGeo(r.s)} key={`lr${i}`} position={[r.x, 0.05, r.z]} rotation={[r.r, r.r * 0.7, r.r * 0.4]} scale={[1.2, 0.7, 1]} castShadow receiveShadow>
            <meshLambertMaterial color={i % 2 ? "#816545" : "#987652"} />
          </mesh>
        ))}
        {geo.reeds.map((r, i) => (
          <group key={`rd${i}`} position={[r.x, 0, r.z]} rotation={[r.tx, 0, r.tz]}>
            <mesh position={[0, r.h / 2, 0]}>
              <coneGeometry args={[0.03, r.h, 4]} />
              <meshLambertMaterial color={i % 3 ? "#5e8a42" : "#7a9a4a"} />
            </mesh>
            {i % 3 === 0 ? (
              <mesh position={[0, r.h * 0.78, 0]}>
                <cylinderGeometry args={[0.045, 0.045, 0.22, 5]} />
                <meshLambertMaterial color="#5a3a20" />
              </mesh>
            ) : null}
          </group>
        ))}
      </group>
      <group position={[0, dy, 16]}>
        {/* Landing: separate planks with gaps and a little colour drift, on two stringers. */}
        {Array.from({ length: 11 }, (_, k) => (
          <mesh key={`lp${k}`} position={[-3.64 + k * 0.728, 0.14, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.66, 0.12, 2.2 - (k % 3) * 0.06]} />
            <meshLambertMaterial color={["#7a5632", "#6a4a28", "#83603a"][k % 3]} />
          </mesh>
        ))}
        {[-0.8, 0.8].map((z) => (
          <mesh key={`st${z}`} position={[0, 0.02, z]}>
            <boxGeometry args={[8.1, 0.14, 0.18]} />
            <meshLambertMaterial color="#3e2a18" />
          </mesh>
        ))}
        {/* Walkway west, out over the water. */}
        {Array.from({ length: 9 }, (_, k) => (
          <mesh key={`wp${k}`} position={[-4.35 - k * 0.66, 0.15, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.58, 0.1, 1.4 - (k % 2) * 0.05]} />
            <meshLambertMaterial color={["#6a4a28", "#7a5632", "#5e4224"][k % 3]} />
          </mesh>
        ))}
        {posts.map(([x, z], i) => (
          <group key={`po${i}`} position={[x, 0, z]}>
            <mesh position={[0, -0.05, 0]} castShadow>
              <cylinderGeometry args={[0.11, 0.13, 0.75, 7]} />
              <meshLambertMaterial color="#4a3220" />
            </mesh>
            {wet(x, 16 + z) ? (
              <mesh
                ref={(el) => {
                  rings.current[i] = el;
                }}
                position={[0, wy - dy + 0.02, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <ringGeometry args={[0.2, 0.26, 18]} />
                <meshBasicMaterial color="#cfeef8" transparent opacity={0.4} depthWrite={false} />
              </mesh>
            ) : null}
          </group>
        ))}
        <mesh position={[3.2, 0.9, 0.6]}>
          <cylinderGeometry args={[0.04, 0.05, 1.6, 6]} />
          <meshLambertMaterial color="#4a3220" />
        </mesh>
        <mesh position={[3.2, 1.75, 0.6]}>
          <sphereGeometry args={[0.12, 8, 6]} />
          <meshLambertMaterial color="#e8d48a" emissive="#c9a227" emissiveIntensity={0.5} />
        </mesh>
      </group>
      {[0, 1].map((i) => (
        <mesh
          key={`wk${i}`}
          ref={(el) => {
            wake.current[i] = el;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.34, 0.42, 24]} />
          <meshBasicMaterial color="#e2f6fa" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
      <LakeFish />
    </group>
  );
}

function LakeFish() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const splash = useRef(0);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * 0.35 + i * 0.4) % 1;
      const hop = Math.max(0, Math.sin(u * Math.PI));
      m.position.y = 0.2 + hop * 1.4;
      m.position.x = LAKE.x + Math.cos(i * 1.7 + t * 0.2) * LAKE.rx * (0.4 + i * 0.1);
      m.position.z = LAKE.z + Math.sin(i * 1.1 + t * 0.18) * LAKE.rz * (0.4 + i * 0.1);
      m.rotation.z = hop * 0.8 - 0.2;
    });
    splash.current -= dt;
    if (splash.current <= 0) {
      splash.current = 4 + Math.random() * 4;
      if (Math.hypot(live.x - LAKE.x, live.z - LAKE.z) < 22) sfx.fish();
    }
  });
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          scale={[1.4, 0.45, 0.55]}
        >
          <sphereGeometry args={[0.12, 6, 5]} />
          <meshLambertMaterial color="#3a6a88" />
        </mesh>
      ))}
    </group>
  );
}

function CraterBits() {
  const glow = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (glow.current) {
      const m = glow.current.material as THREE.MeshLambertMaterial;
      m.emissiveIntensity = 0.8 + Math.sin(clock.elapsedTime * 2.2) * 0.25;
    }
  });
  return (
    <group>
      <mesh ref={glow} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[8, 20]} />
        <meshLambertMaterial color="#e07030" emissive="#c04010" emissiveIntensity={1} />
      </mesh>
      {[[-5, 4], [6, -3], [3, 7], [-7, -5], [10, 2]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.05, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.3 + (i % 3) * 0.4, 10]} />
          <meshLambertMaterial color="#d45a20" emissive="#a03010" emissiveIntensity={0.7} />
        </mesh>
      ))}
      {[[-16, -8, 3.2], [18, -6, 2.8], [-12, 14, 2.4], [14, 12, 3]].map(([x, z, s], i) => (
        <mesh key={i} position={[x, s * 0.4, z]} scale={[s, s * 0.55, s]} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshLambertMaterial color="#5a2a18" />
        </mesh>
      ))}
      <pointLight position={[0, 2.4, 0]} intensity={18} color="#ff6a28" distance={28} />
      <CraterEmbers />
      <LavaBubbles />
    </group>
  );
}

function CraterEmbers() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * 0.22 + i * 0.13) % 1;
      m.position.set(Math.sin(i * 2.1) * 3.4, 0.4 + u * 3.2, Math.cos(i * 1.7) * 3.4);
      const s = 0.04 + (1 - u) * 0.08;
      m.scale.setScalar(s);
    });
  });
  return (
    <group>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <sphereGeometry args={[1, 5, 4]} />
          <meshLambertMaterial color="#ff8a40" emissive="#ff6010" emissiveIntensity={1.2} />
        </mesh>
      ))}
    </group>
  );
}

function LavaBubbles() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * 0.4 + i * 0.22) % 1;
      const pop = Math.sin(u * Math.PI);
      m.position.set(Math.sin(i * 1.7) * 2.4, 0.12 + pop * 0.55, Math.cos(i * 1.3) * 2.4);
      m.scale.setScalar(0.12 + pop * 0.22);
    });
  });
  return (
    <group>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <sphereGeometry args={[1, 6, 5]} />
          <meshLambertMaterial color="#ffc070" emissive="#ff8020" emissiveIntensity={1} />
        </mesh>
      ))}
    </group>
  );
}

function GraveBits() {
  return (
    <group>
      {/* Run 149: the nine stones differ (headstones with carved names, moss or flowers, a ledger slab, two weathered
          stone crosses and one wooden one) instead of nine identical slabs; see graveStones.tsx. */}
      {STONES.map((s, i) => (
        <Gravestone key={i} x={s[0]} y={heightAt(s[0], s[1])} z={s[1]} seed={i * 7 + 11} turn={s[2]} />
      ))}
      {/* Low crypt blocks, sat on the floor at the hall sides (they used to hang at 2–4 m in mid-air). */}
      {[[-34, -20], [32, -26], [-32, 20]].map(([x, z], i) => (
        <mesh key={i} position={[x, 1.1, z]} scale={[4, 2.2, 3]} rotation={[0, i, 0]} castShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshLambertMaterial color="#6a7278" />
        </mesh>
      ))}
      {[
        [-10, 6],
        [12, -8],
        [-16, -12],
        [7, 14],
        [-4, -16],
      ].map(([x, z], i) => (
        <mesh key={`drift${i}`} position={[x, heightAt(x, z) + 0.18, z]} scale={[2.4 + i * 0.2, 0.35, 1.8]} rotation={[0, i * 0.7, 0]} receiveShadow>
          <sphereGeometry args={[0.7, 7, 5]} />
          <meshLambertMaterial color="#f4f8fc" />
        </mesh>
      ))}
      <GraveLanterns />
      <GraveFog />
    </group>
  );
}

const STONES: [number, number, number][] = [
  [-6, 4, 0.2],
  [-3, 6, -0.3],
  [4, 5, 0.1],
  [7, 2, 0.4],
  [-8, -4, -0.2],
  [2, -6, 0.15],
  [9, -3, -0.4],
  [-12, 8, 0.25],
  [11, 9, -0.1],
];

function GraveLanterns() {
  const mats = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    mats.current.forEach((m, i) => {
      if (!m) return;
      m.emissiveIntensity = 0.35 + Math.sin(t * 1.6 + i) * 0.2;
    });
  });
  const spots = [
    [-5, 3],
    [6, -2],
    [0, 8],
  ];
  return (
    <group>
      {spots.map(([x, z], i) => (
        <group key={i} position={[x, heightAt(x, z), z]}>
          <mesh position={[0, 0.7, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 1.4, 6]} />
            <meshLambertMaterial color="#3a3830" />
          </mesh>
          <mesh
            position={[0, 1.45, 0]}
            ref={(el) => {
              if (el) mats.current[i] = el.material as THREE.MeshLambertMaterial;
            }}
          >
            <sphereGeometry args={[0.12, 8, 6]} />
            <meshLambertMaterial color="#c8c0a0" emissive="#d8d0a8" emissiveIntensity={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function GraveFog() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      m.position.set(Math.sin(t * 0.12 + i * 1.4) * 6, 0.45 + Math.sin(t * 0.5 + i) * 0.15, Math.cos(t * 0.1 + i) * 5);
      (m.material as THREE.MeshLambertMaterial).opacity = 0.1 + Math.sin(t * 0.7 + i) * 0.05;
    });
  });
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <sphereGeometry args={[2.2, 8, 6]} />
          <meshLambertMaterial color="#b8b4c8" transparent opacity={0.12} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Tumbleweeds() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const a = t * 0.22 + i * 2;
      const x = Math.cos(a) * (10 + i * 3);
      const z = Math.sin(a * 0.7) * (8 + i * 2);
      m.position.set(x, heightAt(x, z) + 0.35, z);
      m.rotation.z = t * 1.4 + i;
    });
  });
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <dodecahedronGeometry args={[0.32, 0]} />
          <meshLambertMaterial color="#c4a060" />
        </mesh>
      ))}
    </group>
  );
}

function SandDevil() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const cx = Math.sin(t * 0.15) * 8;
    const cz = Math.cos(t * 0.12) * 8;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const a = t * 2.4 + i * 0.7;
      const r = 0.15 + i * 0.12;
      const y = 0.2 + i * 0.22;
      m.position.set(cx + Math.cos(a) * r, heightAt(cx, cz) + y, cz + Math.sin(a) * r);
    });
  });
  return (
    <group>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.09 + i * 0.012, 5, 4]} />
          <meshLambertMaterial color="#e8d090" transparent opacity={0.55} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function WasteBits() {
  return (
    <group>
      {[[-20, 8, 6], [18, -10, 7], [-8, -22, 8], [24, 14, 5], [6, 20, 6.5]].map(([x, z, s], i) => (
        <mesh key={i} position={[x, s * 0.22, z]} scale={[s, s * 0.38, s * 0.85]} rotation={[0, i * 0.7, 0]}>
          <sphereGeometry args={[1, 8, 5]} />
          <meshLambertMaterial color="#d4b06a" />
        </mesh>
      ))}
      {[[-4, 6], [10, -8], [-14, -4]].map(([x, z], i) => (
        <mesh key={i} position={[x, heightAt(x, z) + 0.9, z]} rotation={[0.2, i, 0.1]} castShadow>
          <cylinderGeometry args={[0.08, 0.14, 1.8, 5]} />
          <meshLambertMaterial color="#6a4a28" />
        </mesh>
      ))}
      <Tumbleweeds />
      <SandDevil />
    </group>
  );
}

function GroveBits() {
  return (
    <group>
      {[[-16, 4], [18, -6], [-10, -16], [12, 14], [0, -22]].map(([x, z], i) => (
        <mesh key={i} position={[x, heightAt(x, z) + 0.04, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.4, 10]} />
          <meshLambertMaterial color="#2a4a22" />
        </mesh>
      ))}
      <GroveGlowCaps />
      <GroveVines />
    </group>
  );
}

function GroveGlowCaps() {
  const mats = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  useFrame(({ clock }) => {
    const u = 0.35 + Math.sin(clock.elapsedTime * 1.6) * 0.2;
    mats.current.forEach((m) => {
      if (m) m.emissiveIntensity = u;
    });
  });
  const spots = [
    [10.2, -2.2],
    [12.4, -4.1],
    [9.6, -4.8],
    [-8.4, 3.2],
  ];
  return (
    <group>
      {spots.map(([x, z], i) => (
        <group key={i} position={[x, heightAt(x, z), z]}>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.03, 0.04, 0.16, 5]} />
            <meshLambertMaterial color="#c8b090" />
          </mesh>
          <mesh
            position={[0, 0.18, 0]}
            ref={(el) => {
              if (el) mats.current[i] = el.material as THREE.MeshLambertMaterial;
            }}
          >
            <sphereGeometry args={[0.1, 7, 5]} />
            <meshLambertMaterial color="#7ad4a0" emissive="#3a8a58" emissiveIntensity={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function GroveVines() {
  return (
    <group>
      {[
        [8, -8],
        [-6, 6],
        [14, 2],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, heightAt(x, z) + 1.4, z]} rotation={[0.15, i, 0.4]}>
          <cylinderGeometry args={[0.03, 0.05, 2.4, 5]} />
          <meshLambertMaterial color="#2f6a38" />
        </mesh>
      ))}
    </group>
  );
}

function EchoBits() {
  return (
    <group>
      {[[-10, 6], [8, -8], [-4, -14], [14, 10]].map(([x, z], i) => (
        <mesh key={i} position={[x, 1.4, z]} rotation={[0, i * 0.5, 0.08]} castShadow>
          <boxGeometry args={[1.8, 2.8, 0.45]} />
          <meshLambertMaterial color="#6a5a88" />
        </mesh>
      ))}
      <pointLight position={[0, 6, 0]} intensity={10} color="#b898e0" distance={40} />
      <EchoMotes />
    </group>
  );
}

function EchoMotes() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      m.position.set(Math.sin(t * 0.4 + i) * (6 + i), 1.2 + Math.sin(t * 1.3 + i * 0.7) * 0.5, Math.cos(t * 0.35 + i * 1.1) * (6 + i * 0.4));
    });
  });
  return (
    <group>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.08, 6, 5]} />
          <meshLambertMaterial color="#d8c0f0" emissive="#a080d0" emissiveIntensity={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function KeepYard() {
  return (
    <group>
      <ForgeHall radius={16.4} wallH={16.8} coffinOpen={0.18} />
      <VaultPillarsAndShaft />
      <BookOfTrueNamesAltar />
      <KeepBanners />
      <KeepLamps />
    </group>
  );
}

/** NUM-117: Ancient carved stone pillars, overhead open castle trap door & golden light shaft in the Underground Vault. */
function VaultPillarsAndShaft() {
  const pillars = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    return [Math.cos(a) * 11.8, Math.sin(a) * 11.8] as const;
  });
  return (
    <group name="undergroundVault">
      {pillars.map(([px, pz], i) => (
        <group key={i} position={[px, 0, pz]}>
          <mesh position={[0, 0.35, 0]} castShadow>
            <boxGeometry args={[1.3, 0.7, 1.3]} />
            <meshLambertMaterial color="#58524a" />
          </mesh>
          <mesh position={[0, 6.2, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.52, 11.4, 8]} />
            <meshLambertMaterial color="#6e685f" />
          </mesh>
          <mesh position={[0, 12.1, 0]}>
            <boxGeometry args={[1.35, 0.6, 1.35]} />
            <meshLambertMaterial color="#58524a" />
          </mesh>
        </group>
      ))}
      {/* Stone entrance stairs descending beneath the open castle floor trap door */}
      {[0, 1, 2, 3, 4].map((step) => (
        <mesh key={step} position={[0, 0.14 * (4 - step) + 0.08, 10.6 - step * 0.55]}>
          <boxGeometry args={[3.2, 0.16, 0.56]} />
          <meshLambertMaterial color="#6b6358" />
        </mesh>
      ))}
      {/* Overhead glowing trap door opening & golden sunbeam shaft into the vault */}
      <mesh position={[0, 14.2, 9.8]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.0, 3.0]} />
        <meshBasicMaterial color="#ffe8a8" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 7.2, 9.2]} rotation={[0.08, 0, 0]}>
        <cylinderGeometry args={[1.45, 2.5, 14.2, 12, 1, true]} />
        <meshBasicMaterial color="#ffd98a" transparent opacity={0.14} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/** NUM-117: Raised central altar holding The Book of True Names with glowing open pages & floating runes. */
function BookOfTrueNamesAltar() {
  const bookRef = useRef<THREE.Group>(null);
  const runeRefs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (bookRef.current) {
      bookRef.current.position.y = 1.62 + Math.sin(t * 2.1) * 0.05;
    }
    runeRefs.current.forEach((m, i) => {
      if (!m) return;
      const a = t * 0.85 + (i / 6) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.82, 1.85 + ((t * 0.35 + i * 0.27) % 1.35), Math.sin(a) * 0.82);
      m.rotation.y = a;
    });
  });
  return (
    <group name="bookOfTrueNamesAltar" position={[BOOK_OF_TRUE_NAMES_AT.x, 0, BOOK_OF_TRUE_NAMES_AT.z]}>
      {/* Two-tier circular stone dais */}
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[2.55, 2.75, 0.28, 16]} />
        <meshLambertMaterial color="#595248" />
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <cylinderGeometry args={[1.85, 2.0, 0.22, 16]} />
        <meshLambertMaterial color="#6e6659" />
      </mesh>
      {/* Carved stone lectern pedestal */}
      <mesh position={[0, 0.94, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.56, 0.92, 8]} />
        <meshLambertMaterial color="#7a7164" />
      </mesh>
      <mesh position={[0, 1.42, 0]}>
        <boxGeometry args={[1.18, 0.1, 0.86]} />
        <meshLambertMaterial color="#c4a04e" />
      </mesh>
      {/* The Book of True Names: glowing open tome */}
      <group ref={bookRef} position={[0, 1.62, 0]} rotation={[0.22, 0, 0]}>
        {/* Crimson & gold covers */}
        <mesh position={[-0.24, -0.02, 0]} rotation={[0, 0, 0.18]}>
          <boxGeometry args={[0.46, 0.04, 0.62]} />
          <meshLambertMaterial color="#7c1d24" emissive="#401014" emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0.24, -0.02, 0]} rotation={[0, 0, -0.18]}>
          <boxGeometry args={[0.46, 0.04, 0.62]} />
          <meshLambertMaterial color="#7c1d24" emissive="#401014" emissiveIntensity={0.35} />
        </mesh>
        {/* Glowing open parchment pages */}
        <mesh position={[-0.22, 0.02, 0]} rotation={[0, 0, 0.18]}>
          <boxGeometry args={[0.42, 0.035, 0.56]} />
          <meshStandardMaterial color="#fff6d8" emissive="#ffd870" emissiveIntensity={0.95} />
        </mesh>
        <mesh position={[0.22, 0.02, 0]} rotation={[0, 0, -0.18]}>
          <boxGeometry args={[0.42, 0.035, 0.56]} />
          <meshStandardMaterial color="#fff6d8" emissive="#ffd870" emissiveIntensity={0.95} />
        </mesh>
        {/* Gold spine */}
        <mesh position={[0, -0.04, 0]}>
          <boxGeometry args={[0.09, 0.06, 0.64]} />
          <meshStandardMaterial color="#e0b848" emissive="#c49420" emissiveIntensity={0.45} />
        </mesh>
      </group>
      {/* Floating golden runes/pages */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            runeRefs.current[i] = el;
          }}
          position={[0.7, 2.0, 0]}
        >
          <planeGeometry args={[0.14, 0.18]} />
          <meshBasicMaterial color="#ffe484" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <pointLight position={[0, 2.6, 0.3]} intensity={18} color="#ffd978" distance={14} />
    </group>
  );
}

function KeepBanners() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    // Cloth wave: displace each vertex by its distance from the pole (the pole edge stays pinned), plus a gentle yaw.
    refs.current.forEach((m, i) => {
      if (!m) return;
      m.rotation.y = Math.sin(t * 1.3 + i) * 0.06;
      const pos = m.geometry.attributes.position as THREE.BufferAttribute;
      if (!m.userData.base) m.userData.base = Float32Array.from(pos.array as Float32Array);
      const b = m.userData.base as Float32Array;
      for (let v = 0; v < pos.count; v++) {
        const x = b[v * 3];
        const y = b[v * 3 + 1];
        const u = x + 0.275;
        pos.setZ(v, Math.sin(t * 3.1 - u * 7 + i * 1.7 + y * 1.5) * u * 0.16 + Math.sin(t * 1.7 + i) * u * 0.08);
      }
      pos.needsUpdate = true;
    });
  });
  return (
    <group>
      {[-8, 8].map((x, i) => (
        <group key={x} position={[x, heightAt(x, -19.2) + 2.2, -19.2]}>
          <mesh position={[0, 0.6, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 1.4, 6]} />
            <meshLambertMaterial color="#4a4038" />
          </mesh>
          <mesh
            ref={(el) => {
              refs.current[i] = el;
            }}
            position={[0.28, 0.15, 0]}
          >
            <planeGeometry args={[0.55, 0.9, 8, 4]} />
            <meshLambertMaterial color="#6a3030" side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function KeepLamps() {
  const mats = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  useFrame(() => {
    const on = live.night || live.spark > 0;
    mats.current.forEach((m) => {
      if (!m) return;
      m.emissive.set(on ? "#f4c060" : "#000000");
      m.emissiveIntensity = on ? (live.spark > 0 ? 1.4 : 0.8) : 0;
    });
  });
  const spots = [
    [-6.4, -8.2],
    [6.4, -8.2],
    [0, 6.4],
  ];
  return (
    <group>
      {spots.map(([x, z], i) => (
        <group key={i} position={[x, heightAt(x, z), z]}>
          <mesh position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.05, 0.06, 1.8, 6]} />
            <meshLambertMaterial color="#4a4038" />
          </mesh>
          <mesh
            position={[0, 1.85, 0]}
            ref={(el) => {
              if (el) mats.current[i] = el.material as THREE.MeshLambertMaterial;
            }}
          >
            <sphereGeometry args={[0.14, 8, 6]} />
            <meshLambertMaterial color="#e8d48a" emissive="#000000" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function ArenaBits() {
  const sand = useRef<THREE.Mesh>(null);
  const glass = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (glass.current) glass.current.rotation.y = clock.elapsedTime * 0.15;
  });
  return (
    <group>
      <mesh ref={sand} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[38, 40]} />
        <meshLambertMaterial color="#c9a85a" />
      </mesh>
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[28.6, 29.6, 36]} />
        <meshLambertMaterial color="#8a6a30" />
      </mesh>
      {Array.from({ length: 20 }, (_, i) => {
        const a = (i / 20) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 25.4, 0.06, Math.sin(a) * 25.4]} rotation={[-Math.PI / 2, 0, a]}>
            <boxGeometry args={[i % 3 === 0 ? 0.7 : 0.35, 0.12, 0.08]} />
            <meshLambertMaterial color="#6a4a20" />
          </mesh>
        );
      })}
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2 + 0.2;
        return (
          <mesh key={`p-${i}`} position={[Math.cos(a) * 32.4, 1.6, Math.sin(a) * 32.4]} castShadow>
            <cylinderGeometry args={[0.28, 0.38, 3.2, 8]} />
            <meshLambertMaterial color="#7a6a50" />
          </mesh>
        );
      })}
      <group ref={glass} position={[0, 1.4, 0]}>
        <mesh>
          <coneGeometry args={[0.55, 1.2, 6]} />
          <meshLambertMaterial color="#e8d48a" transparent opacity={0.55} />
        </mesh>
        <mesh position={[0, -1.15, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.55, 1.2, 6]} />
          <meshLambertMaterial color="#e8d48a" transparent opacity={0.55} />
        </mesh>
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.18, 8]} />
          <meshLambertMaterial color="#8a6a30" />
        </mesh>
      </group>
    </group>
  );
}

