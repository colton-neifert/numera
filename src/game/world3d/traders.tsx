/**
 * Run 339 TRAVELING_TRADERS: four friendly walkers with a big backpack, looping the island paths between
 * towns and regions. Talk opens a wood-and-gold buy/sell board (Payton's greeting).
 */
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { N64Person, type HumanLook } from "./actors";
import { alongPath, TRADERS, traderById } from "./traderRules";

const LOOKS: Record<string, HumanLook> = {
  "pack-calder": {
    tunic: "#8a4a28",
    sash: "#c9a24a",
    hair: "#3a2418",
    skin: "#c49674",
    boots: "#3a2820",
    pants: "#4a3a30",
    mouth: "smile",
    blush: "#e8a090",
    kit: "coat",
    build: "stocky",
    face: "broad",
    nose: "wide",
    beard: true,
  },
  "pack-rue": {
    tunic: "#2f5a3c",
    sash: "#d4b060",
    hair: "#7a3a28",
    skin: "#d0a07a",
    boots: "#2a2018",
    pants: "#3a4a38",
    mouth: "smile",
    blush: "#e8a090",
    kit: "cloak",
    build: "slim",
    face: "fine",
    longHair: true,
    nose: "pointy",
  },
  "pack-osmond": {
    tunic: "#4a5360",
    sash: "#8a5a32",
    hair: "#6a5a48",
    skin: "#c49a78",
    boots: "#2a2218",
    pants: "#3a3a40",
    mouth: "smile",
    blush: "#d8a090",
    kit: "vest",
    build: "heavy",
    face: "square",
    beard: true,
    nose: "hook",
  },
  "pack-tavia": {
    tunic: "#2a7a78",
    sash: "#e07850",
    hair: "#2a1c14",
    skin: "#b88762",
    boots: "#3a2820",
    pants: "#3a4a4a",
    mouth: "smile",
    blush: "#e8a090",
    kit: "cape",
    build: "tall",
    face: "long",
    longHair: true,
    nose: "button",
  },
};

/** Staggered start distances so the four are spread along their loops, with Calder near Oakstead. */
const START_M: Record<string, number> = {
  "pack-calder": 20,
  "pack-rue": 180,
  "pack-osmond": 520,
  "pack-tavia": 90,
};

function sackGeo() {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const y = (t - 0.06) * 0.78;
    const r = 0.26 * Math.sin(Math.PI * Math.min(1, t * 1.12)) * (1.08 - 0.22 * t);
    pts.push(new THREE.Vector2(Math.max(0.05, r), y));
  }
  return new THREE.LatheGeometry(pts, 14);
}

function flaskGeo() {
  const pts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.055, 0.02),
    new THREE.Vector2(0.07, 0.1),
    new THREE.Vector2(0.045, 0.16),
    new THREE.Vector2(0.03, 0.2),
    new THREE.Vector2(0.028, 0.24),
  ];
  return new THREE.LatheGeometry(pts, 10);
}

function flapGeo() {
  const pts = [
    new THREE.Vector2(0.02, 0),
    new THREE.Vector2(0.2, 0.01),
    new THREE.Vector2(0.22, 0.08),
    new THREE.Vector2(0.04, 0.12),
  ];
  return new THREE.LatheGeometry(pts, 12, 0, Math.PI);
}

/** A big travel pack: wooden frame, stuffed canvas sack, bedroll, flap, hanging flask. No boxes, no balls. */
export function TraderPack({ cloth, frame, roll }: { cloth: string; frame: string; roll: string }) {
  const sack = useMemo(sackGeo, []);
  const flask = useMemo(flaskGeo, []);
  const flap = useMemo(flapGeo, []);
  return (
    <group position={[0, 0.86, 0.28]} scale={1.14}>
      <mesh geometry={sack} position={[0, 0.02, 0]} castShadow>
        <meshLambertMaterial color={cloth} />
      </mesh>
      <mesh geometry={flap} position={[0, 0.42, 0.02]} rotation={[0.35, 0, 0]} castShadow>
        <meshLambertMaterial color={cloth} />
      </mesh>
      {/* wooden frame spars + rails */}
      {[-1, 1].map((s) => (
        <mesh key={`s${s}`} position={[s * 0.16, 0.12, 0.02]} castShadow>
          <cylinderGeometry args={[0.025, 0.03, 0.7, 8]} />
          <meshLambertMaterial color={frame} />
        </mesh>
      ))}
      <mesh position={[0, 0.42, 0.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.022, 0.022, 0.38, 8]} />
        <meshLambertMaterial color={frame} />
      </mesh>
      <mesh position={[0, -0.18, 0.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.022, 0.022, 0.36, 8]} />
        <meshLambertMaterial color={frame} />
      </mesh>
      {/* bedroll lashed on top */}
      <mesh position={[0, 0.58, 0.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <capsuleGeometry args={[0.1, 0.38, 4, 10]} />
        <meshLambertMaterial color={roll} />
      </mesh>
      <mesh position={[-0.22, 0.58, 0.02]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.102, 0.102, 0.03, 10]} />
        <meshLambertMaterial color="#efe6d0" />
      </mesh>
      {/* shoulder straps (forward, over the shoulders) */}
      {[-1, 1].map((s) => (
        <mesh key={`t${s}`} position={[s * 0.12, 0.28, -0.16]} rotation={[0.95, 0, s * -0.2]} castShadow>
          <cylinderGeometry args={[0.022, 0.026, 0.42, 8]} />
          <meshLambertMaterial color="#5a3a22" />
        </mesh>
      ))}
      {/* hanging flask */}
      <mesh geometry={flask} position={[0.2, -0.16, 0.04]} rotation={[0.15, 0, 0.2]} castShadow>
        <meshLambertMaterial color="#5a8aaa" />
      </mesh>
      <mesh position={[0.2, 0.08, 0.04]} rotation={[0.15, 0, 0.2]}>
        <cylinderGeometry args={[0.018, 0.02, 0.05, 8]} />
        <meshLambertMaterial color="#6a4a28" />
      </mesh>
    </group>
  );
}

function TraderOne({ id }: { id: (typeof TRADERS)[number]["id"] }) {
  const def = traderById(id)!;
  const start = alongPath(def.route, START_M[id] ?? 0);
  const strollAt = useRef(start.i + 1);
  const look = LOOKS[id]!;
  return (
    <N64Person id={id} look={look} x={start.x} z={start.z} facing={start.yaw} seed={id.length * 11} stroll={[...def.route]} strollAt={strollAt}>
      <TraderPack cloth={def.pack} frame={def.frame} roll={def.roll} />
    </N64Person>
  );
}

export function TravelingTraders() {
  return (
    <group>
      {TRADERS.map((t) => (
        <TraderOne key={t.id} id={t.id} />
      ))}
    </group>
  );
}

