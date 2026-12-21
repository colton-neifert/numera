import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sampleH } from "./lush/grid";
import { live } from "./live";
import { lamb } from "./mats";
import { sfx } from "../audio";
import { useGame } from "../store";
import { playerMaxHp } from "../content";
import { fillRed, healRed, keepYellow } from "../kitchen106";

/** North gap in the Numeria Field wall. Fire, then a knife, then ice. */
const GATE = { x: -62, z: -36.4 };
const SWITCH = { x: -70.2, z: -30 };
const DOOR = { x: -62, z: -24.2 };
const PIT = { x: -62, z: -16.4 };
const PRIZE = { x: -62, z: -11.2 };

function quest(id: string) {
  return (useGame.getState().quests?.[id] ?? 0) > 0;
}
function mark(id: string) {
  useGame.getState().setQuest(id, 1);
}

type Box = { x: number; z: number; hx: number; hz: number };

function pushOut(nx: number, nz: number, b: Box) {
  const dx = nx - b.x;
  const dz = nz - b.z;
  const hx = b.hx + 0.42;
  const hz = b.hz + 0.42;
  if (Math.abs(dx) >= hx || Math.abs(dz) >= hz) return null;
  if (hx - Math.abs(dx) < hz - Math.abs(dz)) return { x: b.x + Math.sign(dx || 1) * hx, z: nz };
  return { x: nx, z: b.z + Math.sign(dz || 1) * hz };
}

/** [x0, z0, x1, z1] centre lines of the courtyard walls (was: two 26 m side boxes and a 25.6 m back box). */
const WALL_RUNS: [number, number, number, number][] = [
  [-74.4, -35, -74.4, -9],
  [-49.6, -35, -49.6, -9],
  [-74.8, -9.2, -49.2, -9.2],
];

export function collideReturn(nx: number, nz: number): { x: number; z: number } | null {
  if (live.house) return null;
  const walls: Box[] = [
    { x: -74.4, z: -22, hx: 0.45, hz: 13 },
    { x: -49.6, z: -22, hx: 0.45, hz: 13 },
    { x: -62, z: -9.2, hx: 12, hz: 0.45 },
  ];
  if (!quest("frostgate")) walls.push({ x: GATE.x, z: GATE.z, hx: 6.4, hz: 0.55 });
  if (!quest("rootswitch")) walls.push({ x: DOOR.x, z: DOOR.z, hx: 12, hz: 0.45 });
  if (!quest("iceford")) walls.push({ x: PIT.x, z: PIT.z, hx: 11, hz: 0.7 });
  walls.push({ x: SWITCH.x, z: SWITCH.z, hx: 0.7, hz: 0.7 });
  let x = nx;
  let z = nz;
  let hit = false;
  for (const b of walls) {
    const p = pushOut(x, z, b);
    if (p) {
      x = p.x;
      z = p.z;
      hit = true;
    }
  }
  return hit ? { x, z } : null;
}

function nearSlash(x: number, z: number, r: number) {
  const s = live.slash;
  if (!s) return false;
  return Math.hypot(s.x - x, s.z - z) < r;
}

export function ReturnGates() {
  const gateM = useRef<THREE.Group>(null);
  const doorM = useRef<THREE.Group>(null);
  const pitIce = useRef<THREE.Mesh>(null);
  const pitGap = useRef<THREE.Mesh>(null);
  const prizeM = useRef<THREE.Mesh>(null);
  const plate = useRef<THREE.Mesh>(null);
  const y = sampleH(GATE.x, GATE.z);
  const sy = sampleH(SWITCH.x, SWITCH.z);
  const py = sampleH(PRIZE.x, PRIZE.z);

  useFrame(() => {
    if (!quest("frostgate")) {
      if (live.blade === "fire" && nearSlash(GATE.x, GATE.z, 3.2)) {
        mark("frostgate");
        sfx.secret();
        live.listen = "The ice breaks. Ashdoor is open.";
      } else if (Math.hypot(live.x - GATE.x, live.z - GATE.z) < 3.2 && !live.listen && !live.talking) {
        live.hint = "A wall of ice. Steel will not move it.";
      }
    }
    if (quest("frostgate") && !quest("rootswitch")) {
      const thrown = live.arrows.some((a) => a.kind === "knife" && Math.hypot(a.x - SWITCH.x, a.z - SWITCH.z) < 1.35);
      if (thrown) {
        mark("rootswitch");
        sfx.secret();
        live.listen = "The knife hits the plate. The inner door lifts.";
      } else if (Math.hypot(live.x - SWITCH.x, live.z - SWITCH.z) < 3.4 && !live.listen && !live.talking) {
        live.hint = "The plate is out of reach.";
      }
    }
    if (quest("rootswitch") && !quest("iceford")) {
      if (live.blade === "ice" && nearSlash(PIT.x, PIT.z, 3)) {
        mark("iceford");
        sfx.secret();
        live.listen = "The cold holds. You can cross.";
      } else if (Math.hypot(live.x - PIT.x, live.z - PIT.z) < 2.6 && !live.listen && !live.talking) {
        live.hint = "A gap of warm air. Cold might make a path.";
      }
    }
    if (quest("iceford") && !quest("ashprize") && Math.hypot(live.x - PRIZE.x, live.z - PRIZE.z) < 1.1) {
      mark("ashprize");
      const g = useGame.getState();
      const max = playerMaxHp(g.xp, g.outfit, g.heartsExtra ?? 0);
      useGame.setState({ hp: fillRed(g.hp, max), coinsMax: Math.min(300, (g.coinsMax ?? 100) + 50) });
      sfx.heart();
      sfx.purse();
      live.listen = "Your health fills, and your purse can hold fifty more.";
    }
    if (gateM.current) gateM.current.visible = !quest("frostgate");
    if (doorM.current) doorM.current.visible = !quest("rootswitch");
    if (pitIce.current) pitIce.current.visible = quest("iceford");
    if (pitGap.current) pitGap.current.visible = !quest("iceford");
    if (prizeM.current) prizeM.current.visible = !quest("ashprize");
    if (plate.current) plate.current.scale.setScalar(quest("rootswitch") ? 1 : 1);
  });

  return (
    <group>
      <group ref={gateM} position={[GATE.x, y + 1.3, GATE.z]}>
        {/* Run 158 sweep: the frost gate read as six thin glowing tubes floating under the trees. Now faceted ice
            shards grown from a frosted sill, with a crossbar, so it reads as a frozen gate. Same span and height. */}
        {[-5, -3, -1, 1, 3, 5].map((x, i) => {
          const h = 2.5 + ((i * 37) % 5) * 0.12;
          return (
            <group key={x} position={[x, -1.3, 0]} rotation={[0, i * 0.7, ((i % 3) - 1) * 0.05]}>
              <mesh position={[0, h * 0.42, 0]} castShadow>
                <cylinderGeometry args={[0.2, 0.3, h * 0.84, 6]} />
                <meshLambertMaterial color="#cfeefc" emissive="#7fb8dc" emissiveIntensity={0.18} transparent opacity={0.86} flatShading />
              </mesh>
              <mesh position={[0, h * 0.84 + 0.26, 0]} castShadow>
                <coneGeometry args={[0.2, 0.52, 6]} />
                <meshLambertMaterial color="#e6f7ff" emissive="#7fb8dc" emissiveIntensity={0.18} transparent opacity={0.86} flatShading />
              </mesh>
            </group>
          );
        })}
        <mesh position={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[11.2, 0.22, 0.34]} />
          <meshLambertMaterial color="#bfe4f6" emissive="#6aa6cc" emissiveIntensity={0.15} transparent opacity={0.8} />
        </mesh>
        <mesh position={[0, -1.22, 0]} receiveShadow>
          <boxGeometry args={[11.6, 0.2, 0.9]} />
          <meshLambertMaterial color="#e8f2f6" />
        </mesh>
      </group>
      {/* Run 49: the three walls were single 26 m boxes set at their centre height, so on this slope they floated a
          metre+ off the ground at one end (a dark slab hanging in the air from the pond). Now 2 m stone blocks, each
          on its own ground height and sunk 0.8 m, with a lighter cap course so they read as a wall. */}
      {WALL_RUNS.flatMap(([x0, z0, x1, z1], r) => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        const n = Math.max(1, Math.round(len / 2));
        const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
        return Array.from({ length: n }, (_, i) => {
          const t = (i + 0.5) / n;
          const x = x0 + (x1 - x0) * t;
          const z = z0 + (z1 - z0) * t;
          const g = Math.min(sampleH(x - (along ? len / n / 2 : 0), z - (along ? 0 : len / n / 2)), sampleH(x + (along ? len / n / 2 : 0), z + (along ? 0 : len / n / 2)));
          const w = along ? len / n + 0.02 : 0.9;
          const d = along ? 0.9 : len / n + 0.02;
          return (
            <group key={`${r}-${i}`} position={[x, g, z]}>
              <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
                <boxGeometry args={[w, 3.6, d]} />
                {lamb(i % 2 ? "#6a5348" : "#715a4e", { kind: "stone" })}
              </mesh>
              <mesh position={[0, 2.86, 0]}>
                <boxGeometry args={[w + (along ? 0 : 0.14), 0.16, d + (along ? 0.14 : 0)]} />
                {lamb("#8a7464", { kind: "stone" })}
              </mesh>
            </group>
          );
        });
      })}
      {/* Run 49: the 24 m root door was one box at its centre height; now 12 planks, each on its own ground. */}
      <group ref={doorM}>
        {Array.from({ length: 12 }, (_, i) => {
          const x = DOOR.x - 11 + i * 2;
          const g = Math.min(sampleH(x - 1, DOOR.z), sampleH(x + 1, DOOR.z));
          return (
            <mesh key={i} position={[x, g + 0.9, DOOR.z]} castShadow>
              <boxGeometry args={[2.02, 3.4, 0.4]} />
              {lamb(i % 2 ? "#4a4038" : "#544838", { kind: "wood" })}
            </mesh>
          );
        })}
      </group>
      <mesh ref={pitIce} visible={false} position={[PIT.x, sampleH(PIT.x, PIT.z) + 0.08, PIT.z]} receiveShadow>
        <boxGeometry args={[10, 0.12, 1.6]} />
        <meshLambertMaterial color="#e7f7ff" emissive="#b7e6ff" emissiveIntensity={0.25} />
      </mesh>
      <mesh ref={pitGap} position={[PIT.x, sampleH(PIT.x, PIT.z) + 0.02, PIT.z]}>
        <boxGeometry args={[10, 0.08, 1.4]} />
        {lamb("#2a2428")}
      </mesh>
      <group position={[SWITCH.x, sy, SWITCH.z]}>
        <mesh position={[0, 1.1, 0]} castShadow>
          <cylinderGeometry args={[0.55, 0.7, 2.2, 8]} />
          {lamb("#7a7368")}
        </mesh>
        <mesh ref={plate} position={[0, 2.25, 0]}>
          <cylinderGeometry args={[0.42, 0.42, 0.08, 10]} />
          {lamb("#e0b030")}
        </mesh>
      </group>
      <mesh ref={prizeM} position={[PRIZE.x, py + 0.35, PRIZE.z]} castShadow>
        <boxGeometry args={[0.7, 0.45, 0.45]} />
        {lamb("#c9a24a")}
      </mesh>
    </group>
  );
}
