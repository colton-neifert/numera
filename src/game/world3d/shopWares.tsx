/**
 * Low-poly shop wares. Every prop sits on its own base (y = 0 is the shelf), is about 0.4 m across, and
 * reads as the thing it sells — so counters and shelves show the stock instead of tinted boxes.
 */
import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { lamb } from "./mats";
import { live } from "./live";

const WOOD = "#7a5432";
const DARK = "#3a2414";
const LEATHER = "#8a5a32";
const IRON = "#8a9098";
const GOLD = "#d8b040";
const CLOTH = "#c8b48a";

function Arrow({ x = 0, z = 0, tilt = 0, len = 0.5 }: { x?: number; z?: number; tilt?: number; len?: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, 0, tilt]}>
      <mesh position={[0, len / 2, 0]}>
        <cylinderGeometry args={[0.012, 0.012, len, 4]} />
        {lamb("#c4a06a", { kind: "wood" })}
      </mesh>
      <mesh position={[0, len + 0.035, 0]}>
        <coneGeometry args={[0.03, 0.07, 4]} />
        {lamb(IRON, { kind: "metal" })}
      </mesh>
      <mesh position={[0, 0.06, 0]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[0.07, 0.1, 0.006]} />
        {lamb("#e8e0d0", { flat: true })}
      </mesh>
    </group>
  );
}

function Arrows() {
  return (
    <group rotation={[0, 0.3, 0]}>
      {[-0.05, -0.02, 0.02, 0.05, 0].map((x, i) => (
        <Arrow key={i} x={x} z={(i % 2) * 0.03 - 0.015} tilt={x * 0.9} len={0.46} />
      ))}
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 0.05, 7]} />
        {lamb("#6a3a20", { kind: "leather" })}
      </mesh>
    </group>
  );
}

function Quiver({ gold = false }: { gold?: boolean }) {
  const body = gold ? GOLD : LEATHER;
  return (
    <group rotation={[0.12, 0.4, 0.1]}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.085, 0.07, 0.4, 7]} />
        {lamb(body, { kind: gold ? "metal" : "leather", flat: true })}
      </mesh>
      <mesh position={[0, 0.33, 0]}>
        <cylinderGeometry args={[0.092, 0.092, 0.04, 7]} />
        {lamb(gold ? "#f4dc80" : DARK, { kind: gold ? "metal" : "leather" })}
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 0.03, 7]} />
        {lamb(gold ? "#f4dc80" : DARK, { kind: gold ? "metal" : "leather" })}
      </mesh>
      {[-0.035, 0, 0.035].map((x, i) => (
        <group key={i} position={[x, 0.36, (i - 1) * 0.02]}>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.12, 4]} />
            {lamb("#c4a06a", { kind: "wood" })}
          </mesh>
          <mesh position={[0, 0.1, 0]} rotation={[0, i, 0]}>
            <boxGeometry args={[0.06, 0.08, 0.006]} />
            {lamb(i === 1 ? "#c43c32" : "#efe6d4", { flat: true })}
          </mesh>
        </group>
      ))}
    </group>
  );
}

function HandAxe({ flip = 1 }: { flip?: number }) {
  return (
    <group rotation={[0, 0, flip * 0.5]}>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.018, 0.022, 0.4, 5]} />
        {lamb(WOOD, { kind: "wood" })}
      </mesh>
      <mesh position={[flip * 0.06, 0.36, 0]} rotation={[0, 0, flip * 0.1]}>
        <boxGeometry args={[0.13, 0.1, 0.02]} />
        {lamb("#b8c0c8", { kind: "metal", flat: true })}
      </mesh>
    </group>
  );
}

function Axes() {
  return (
    <group>
      <HandAxe flip={1} />
      <HandAxe flip={-1} />
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.32, 0.04, 0.16]} />
        {lamb(DARK, { kind: "wood" })}
      </mesh>
    </group>
  );
}

function Shield() {
  return (
    <group position={[0, 0.24, 0]} rotation={[-0.25, 0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.22, 0.04, 10]} />
        {lamb("#5a3a20", { kind: "wood", flat: true })}
      </mesh>
      <mesh position={[0, 0, 0.022]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.01, 10]} />
        {lamb("#2f6a38", { flat: true })}
      </mesh>
      <mesh position={[0, 0, 0.035]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.055, 0.065, 0.03, 8]} />
        {lamb(IRON, { kind: "metal" })}
      </mesh>
      <mesh position={[0, 0.1, 0.03]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.06, 0.06, 0.01]} />
        {lamb(GOLD, { kind: "metal" })}
      </mesh>
      <mesh position={[0, -0.24, -0.06]}>
        <boxGeometry args={[0.18, 0.04, 0.16]} />
        {lamb(DARK, { kind: "wood" })}
      </mesh>
    </group>
  );
}

function Bomb({ x = 0, y = 0.1, z = 0, r = 0.1 }: { x?: number; y?: number; z?: number; r?: number }) {
  return (
    <group position={[x, y, z]}>
      <mesh castShadow>
        <icosahedronGeometry args={[r, 0]} />
        {lamb("#2c2c30", { kind: "metal", flat: true })}
      </mesh>
      <mesh position={[0, r * 0.95, 0]}>
        <cylinderGeometry args={[r * 0.3, r * 0.3, r * 0.3, 6]} />
        {lamb("#6a5428")}
      </mesh>
      <mesh position={[r * 0.15, r * 1.25, 0]} rotation={[0, 0, -0.5]}>
        <cylinderGeometry args={[0.008, 0.008, r * 0.5, 4]} />
        {lamb("#c4a070")}
      </mesh>
    </group>
  );
}

function Bombs() {
  return (
    <group>
      <Bomb x={-0.09} z={0.04} />
      <Bomb x={0.09} z={0.04} />
      <Bomb x={0} y={0.1} z={-0.09} />
      <Bomb x={0} y={0.26} z={0} r={0.09} />
    </group>
  );
}

function Sack({ col = CLOTH, h = 0.34, r = 0.15, tie = "#6a4a28" }: { col?: string; h?: number; r?: number; tie?: string }) {
  return (
    <group>
      <mesh position={[0, h * 0.42, 0]} castShadow>
        <cylinderGeometry args={[r * 0.82, r, h * 0.84, 7]} />
        {lamb(col, { kind: "cloth", flat: true })}
      </mesh>
      <mesh position={[0, h * 0.9, 0]}>
        <coneGeometry args={[r * 0.55, h * 0.2, 7]} />
        {lamb(col, { kind: "cloth", flat: true })}
      </mesh>
      <mesh position={[0, h * 0.8, 0]}>
        <torusGeometry args={[r * 0.5, 0.014, 4, 8]} />
        {lamb(tie)}
      </mesh>
    </group>
  );
}

function BombBag() {
  return (
    <group>
      <Sack col="#5a5a50" h={0.32} r={0.15} />
      <Bomb x={0.15} y={0.08} z={0.08} r={0.08} />
    </group>
  );
}

function SeedBag() {
  return (
    <group>
      <Sack col="#6a8a40" h={0.26} r={0.12} />
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0.14 + (i % 2) * 0.04, 0.025, 0.06 + Math.floor(i / 2) * 0.04]}>
          <icosahedronGeometry args={[0.022, 0]} />
          {lamb("#c4a060", { flat: true })}
        </mesh>
      ))}
    </group>
  );
}

function Oats() {
  return (
    <group>
      <mesh position={[0, 0.16, 0]} castShadow>
        <cylinderGeometry args={[0.17, 0.19, 0.32, 8]} />
        {lamb("#b89a68", { kind: "cloth", flat: true })}
      </mesh>
      <mesh position={[0, 0.33, 0]}>
        <cylinderGeometry args={[0.15, 0.16, 0.04, 8]} />
        {lamb("#e8d48a", { flat: true })}
      </mesh>
      <mesh position={[0, 0.16, 0.18]}>
        <boxGeometry args={[0.12, 0.08, 0.01]} />
        {lamb("#6a3a20")}
      </mesh>
    </group>
  );
}

function Heart({ s = 1, col = "#d03838" }: { s?: number; col?: string }) {
  return (
    <group scale={s}>
      <mesh position={[-0.055, 0.2, 0]} castShadow>
        <icosahedronGeometry args={[0.075, 0]} />
        {lamb(col, { flat: true, emissive: col, emit: 0.12 })}
      </mesh>
      <mesh position={[0.055, 0.2, 0]} castShadow>
        <icosahedronGeometry args={[0.075, 0]} />
        {lamb(col, { flat: true, emissive: col, emit: 0.12 })}
      </mesh>
      <mesh position={[0, 0.12, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.122, 0.17, 6]} />
        {lamb(col, { flat: true, emissive: col, emit: 0.12 })}
      </mesh>
    </group>
  );
}

function Hearts() {
  return (
    <group>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.14, 0.15, 0.06, 8]} />
        {lamb(WOOD, { kind: "wood" })}
      </mesh>
      <group position={[0, 0.03, 0]}>
        <Heart />
      </group>
    </group>
  );
}

function Linen() {
  return (
    <group>
      <mesh position={[0, 0.07, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.26, 8]} />
        {lamb("#efe6d4", { kind: "cloth", flat: true })}
      </mesh>
      <mesh position={[0, 0.07, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.072, 0.072, 0.05, 8]} />
        {lamb("#c43c32")}
      </mesh>
      <group position={[0.02, 0.12, 0.02]} scale={0.45}>
        <Heart />
      </group>
    </group>
  );
}

function Bottle({ col, cork = "#6a4a28", tall = false }: { col: string; cork?: string; tall?: boolean }) {
  const h = tall ? 0.3 : 0.22;
  return (
    <group>
      <mesh position={[0, h * 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.085, h * 0.9, 7]} />
        {lamb(col, { flat: true, emissive: col, emit: 0.18 })}
      </mesh>
      <mesh position={[0, h * 0.98, 0]}>
        <cylinderGeometry args={[0.03, 0.05, 0.08, 6]} />
        {lamb("#d8e8ea", { transparent: true, opacity: 0.85 })}
      </mesh>
      <mesh position={[0, h * 0.98 + 0.06, 0]}>
        <cylinderGeometry args={[0.028, 0.03, 0.05, 6]} />
        {lamb(cork)}
      </mesh>
      <mesh position={[0, h * 0.5, 0.072]}>
        <boxGeometry args={[0.07, 0.06, 0.006]} />
        {lamb("#efe6d4")}
      </mesh>
    </group>
  );
}

function Bread() {
  return (
    <group>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.36, 0.04, 0.24]} />
        {lamb(WOOD, { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.1, 0]} scale={[1.5, 0.8, 1]} castShadow>
        <icosahedronGeometry args={[0.09, 1]} />
        {lamb("#b87838", { flat: true })}
      </mesh>
      {[-0.05, 0, 0.05].map((x) => (
        <mesh key={x} position={[x, 0.16, 0]} rotation={[0, 0, 0.5]}>
          <boxGeometry args={[0.012, 0.03, 0.1]} />
          {lamb("#e8c890")}
        </mesh>
      ))}
    </group>
  );
}

function Stew() {
  return (
    <group>
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.12, 0.2, 8]} />
        {lamb("#3a3a3e", { kind: "metal", flat: true })}
      </mesh>
      <mesh position={[0, 0.19, 0]}>
        <cylinderGeometry args={[0.135, 0.135, 0.02, 8]} />
        {lamb("#8a4030", { emissive: "#6a2a18", emit: 0.25 })}
      </mesh>
      <mesh position={[0.05, 0.21, 0.03]}>
        <icosahedronGeometry args={[0.03, 0]} />
        {lamb("#d8a050", { flat: true })}
      </mesh>
      <mesh position={[0.06, 0.26, -0.02]} rotation={[0, 0, -0.7]}>
        <cylinderGeometry args={[0.012, 0.012, 0.22, 4]} />
        {lamb(WOOD, { kind: "wood" })}
      </mesh>
    </group>
  );
}

function Marble() {
  const m = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (m.current) m.current.rotation.y = clock.elapsedTime * 0.8;
  });
  return (
    <group>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.2, 0.06, 0.2]} />
        {lamb("#6a2a48", { kind: "cloth" })}
      </mesh>
      {/* Spins on its own: kept out of StaticMerge bakes (castleYard stalls). */}
      <mesh ref={m} position={[0, 0.13, 0]} castShadow userData={{ live: true }}>
        <icosahedronGeometry args={[0.07, 1]} />
        {lamb("#8060c0", { flat: true, emissive: "#8060c0", emit: 0.45 })}
      </mesh>
    </group>
  );
}

function Purse() {
  return (
    <group>
      <mesh position={[0, 0.1, 0]} scale={[1.2, 0.9, 0.8]} castShadow>
        <icosahedronGeometry args={[0.11, 0]} />
        {lamb("#a87838", { kind: "leather", flat: true })}
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <torusGeometry args={[0.05, 0.012, 4, 8]} />
        {lamb(GOLD, { kind: "metal" })}
      </mesh>
      <mesh position={[0.06, 0.06, 0.09]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.04, 0.04, 0.01]} />
        {lamb("#3d8a48", { emissive: "#3d8a48", emit: 0.3 })}
      </mesh>
    </group>
  );
}

function Apples() {
  return (
    <group>
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.16, 0.12, 0.1, 8]} />
        {lamb(WOOD, { kind: "wood" })}
      </mesh>
      {[
        [-0.06, 0.12, 0.03],
        [0.06, 0.12, 0.03],
        [0, 0.12, -0.06],
        [0, 0.19, 0],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x!, y!, z!]}>
          <icosahedronGeometry args={[0.055, 0]} />
          {lamb(i === 3 ? "#7ab040" : "#c43c32", { flat: true })}
        </mesh>
      ))}
    </group>
  );
}

function Jar({ col = "#3d8a68" }: { col?: string }) {
  return (
    <group>
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.12, 0.24, 7]} />
        {lamb(col, { flat: true })}
      </mesh>
      <mesh position={[0, 0.26, 0]}>
        <cylinderGeometry args={[0.07, 0.08, 0.05, 7]} />
        {lamb(CLOTH, { kind: "cloth" })}
      </mesh>
    </group>
  );
}

export type WareKind =
  | "arrows"
  | "quiver"
  | "goldQuiver"
  | "axes"
  | "shield"
  | "bombs"
  | "bombBag"
  | "seeds"
  | "seedBag"
  | "oats"
  | "hearts"
  | "linen"
  | "bread"
  | "stew"
  | "red"
  | "full"
  | "marble"
  | "wallet"
  | "apples"
  | "jar"
  | "jarRed";

/** One readable prop per shop item id. Unknown ids fall back to a lidded jar. */
export function Ware({ kind, position, rotation, scale }: { kind: WareKind | string; position?: [number, number, number]; rotation?: number; scale?: number }) {
  let body: ReactNode;
  switch (kind) {
    case "arrows":
      body = <Arrows />;
      break;
    case "quiver":
      body = <Quiver />;
      break;
    case "goldQuiver":
      body = <Quiver gold />;
      break;
    case "axes":
      body = <Axes />;
      break;
    case "shield":
      body = <Shield />;
      break;
    case "bombs":
      body = <Bombs />;
      break;
    case "bombBag":
      body = <BombBag />;
      break;
    case "seeds":
    case "seedBag":
      body = <SeedBag />;
      break;
    case "oats":
      body = <Oats />;
      break;
    case "hearts":
      body = <Hearts />;
      break;
    case "linen":
      body = <Linen />;
      break;
    case "bread":
      body = <Bread />;
      break;
    case "stew":
      body = <Stew />;
      break;
    case "red":
      body = <Bottle col="#c03030" />;
      break;
    case "full":
      body = <Bottle col="#e8d070" cork="#c9a227" tall />;
      break;
    case "marble":
      body = <Marble />;
      break;
    case "wallet":
      body = <Purse />;
      break;
    case "apples":
      body = <Apples />;
      break;
    case "jarRed":
      body = <Jar col="#c45c48" />;
      break;
    default:
      body = <Jar />;
  }
  return (
    <group position={position} rotation={[0, rotation ?? 0, 0]} scale={scale ?? 1}>
      {body}
    </group>
  );
}

/**
 * The "you're looking at this one" marker: a warm gold ring on the shelf under the ware plus a soft
 * upright halo behind it. Unlit (always readable in dim rooms), gently pulsing, never neon.
 */
export function GoldPick({ radius = 0.26 }: { radius?: number }) {
  const ring = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const p = 1 + Math.sin(t * 4) * 0.06;
    if (ring.current) {
      ring.current.scale.set(p, 1, p);
      ring.current.rotation.y = t * 0.6;
    }
    if (halo.current) {
      const m = halo.current.material as THREE.MeshBasicMaterial;
      m.opacity = 0.28 + Math.sin(t * 4) * 0.08;
    }
  });
  return (
    <group>
      <group ref={ring} position={[0, 0.012, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius * 0.86, radius, 20]} />
          <meshBasicMaterial color="#ffd54a" toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
          <circleGeometry args={[radius * 0.86, 20]} />
          <meshBasicMaterial color="#ffe9a0" transparent opacity={0.22} toneMapped={false} depthWrite={false} />
        </mesh>
      </group>
      <mesh ref={halo} position={[0, radius * 1.15, -radius * 0.55]}>
        <ringGeometry args={[radius * 0.95, radius * 1.18, 24]} />
        <meshBasicMaterial color="#ffd54a" transparent opacity={0.3} toneMapped={false} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/** An open rack: two sides, a back board and `rows` shelves, stocked left to right. Front faces +z. */
export function WareRack({
  w = 1.7,
  h = 2.1,
  d = 0.55,
  rows = 3,
  stock,
  wood = "#6a4a2c",
}: {
  w?: number;
  h?: number;
  d?: number;
  rows?: number;
  stock: string[][];
  wood?: string;
}) {
  const gap = (h - 0.2) / rows;
  return (
    <group>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[(sx * (w - 0.06)) / 2, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.06, h, d]} />
          {lamb(wood, { kind: "wood", flat: true })}
        </mesh>
      ))}
      <mesh position={[0, h / 2, -d / 2 + 0.02]} receiveShadow>
        <boxGeometry args={[w, h, 0.04]} />
        {lamb("#4a3220", { kind: "wood" })}
      </mesh>
      <mesh position={[0, h + 0.03, 0]} castShadow>
        <boxGeometry args={[w + 0.1, 0.06, d + 0.06]} />
        {lamb(wood, { kind: "wood", flat: true })}
      </mesh>
      {Array.from({ length: rows }, (_, r) => {
        const y = 0.1 + r * gap;
        const row = stock[r] ?? [];
        return (
          <group key={r}>
            <mesh position={[0, y, 0]} receiveShadow castShadow>
              <boxGeometry args={[w - 0.1, 0.045, d - 0.04]} />
              {lamb("#8a6440", { kind: "wood", flat: true })}
            </mesh>
            {row.map((k, i) => (
              <Ware
                key={`${k}${i}`}
                kind={k}
                position={[(i - (row.length - 1) / 2) * ((w - 0.2) / Math.max(1, row.length)), y + 0.023, 0.02]}
                rotation={((i * 7 + r * 3) % 5) * 0.18 - 0.36}
                scale={0.9}
              />
            ))}
          </group>
        );
      })}
    </group>
  );
}

/** Bess's stall stock, in the order the board lists it. */
export const OAK_STOCK = ["hearts", "shield", "quiver", "goldQuiver", "bombBag", "seedBag", "oats"] as const;

/**
 * Oakstead stall counter display: one of each ware on the counter, the one you're pointing at on the board
 * gets the gold ring and a small lift.
 */
export function OakCounterWares({ top = 1.4, z = -2.3, step = 0.95 }: { top?: number; z?: number; step?: number }) {
  const items = useRef<(THREE.Group | null)[]>([]);
  const pick = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    const sel = live.shopPick ? OAK_STOCK.indexOf(live.shopPick as (typeof OAK_STOCK)[number]) : -1;
    items.current.forEach((g, i) => {
      if (!g) return;
      const on = sel === i;
      const s = g.scale.x + ((on ? 1.25 : 1.05) - g.scale.x) * (1 - Math.exp(-dt * 10));
      g.scale.setScalar(s);
      g.rotation.y = on ? Math.sin(clock.elapsedTime * 1.4) * 0.5 : 0;
      g.position.y = top + (on ? 0.05 : 0);
    });
    if (pick.current) {
      pick.current.visible = sel >= 0;
      if (sel >= 0) pick.current.position.x = (sel - (OAK_STOCK.length - 1) / 2) * step;
    }
  });
  return (
    <group>
      <group ref={pick} position={[0, top, z]} visible={false}>
        <GoldPick radius={0.32} />
      </group>
      {OAK_STOCK.map((k, i) => (
        <group key={k} ref={(n) => (items.current[i] = n)} position={[(i - (OAK_STOCK.length - 1) / 2) * step, top, z]}>
          <Ware kind={k} scale={1} />
        </group>
      ))}
    </group>
  );
}
