import { useRef } from "react";
import { secretFound, payOnce } from "./discovery";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { sampleH } from "./lush/grid";
import { terraceLift } from "./terraces";
import { live } from "./live";
import { lamb } from "./mats";
import { sfx } from "../audio";
import { useGame } from "../store";
import { playerMaxHp } from "../content";
import { revealItem } from "../items";

export type Face = {
  id: string;
  x: number;
  z: number;
  along: "x" | "z";
  /** -1: climb from the lesser side. +1: climb from the greater side. */
  side: 1 | -1;
  half: number;
  h: number;
  vine: boolean;
  prize: "coins" | "heart" | "heal" | "arrows";
  n?: number;
  line: string;
};

/** Designed faces only. A plain cliff is not one of these. */
export const FACES: Face[] = [
  {
    // Run 213: this used to stand in the open Field as a dark box next to Maple (52, -62).
    // It belongs on Flint's forge so the purse-on-the-roof secret still works.
    id: "roof",
    x: 40,
    z: -57.6,
    along: "x",
    side: -1,
    half: 2.15,
    h: 3.35,
    vine: true,
    prize: "coins",
    n: 12,
    line: "A purse was sitting on the roof.",
  },
  {
    id: "alley",
    x: -36,
    z: -102,
    along: "x",
    side: -1,
    half: 1.35,
    h: 3.15,
    vine: true,
    prize: "coins",
    n: 6,
    line: "Six coins, tucked where the vines start.",
  },
  {
    id: "west",
    x: -108,
    z: -72,
    along: "z",
    side: 1,
    half: 2.05,
    h: 3.3,
    vine: false,
    prize: "heart",
    line: "A heart, on a ledge the road never shows you.",
  },
  {
    id: "woods",
    x: -70,
    z: -166,
    along: "x",
    side: 1,
    half: 1.85,
    h: 3.2,
    vine: true,
    prize: "heal",
    line: "Above the trees. Your health fills.",
  },
  {
    id: "ringvine",
    x: -98,
    z: 140,
    along: "z",
    side: 1,
    half: 2.2,
    h: 7.5,
    vine: true,
    prize: "coins",
    n: 15,
    line: "The vines were the only way up. The rest of the cliff is bare.",
  },
  {
    id: "rangevine",
    x: -108,
    z: 258,
    along: "x",
    side: -1,
    half: 2.4,
    h: 8,
    vine: true,
    prize: "coins",
    n: 20,
    line: "Only this patch of vines. The mountain does not offer another.",
  },
  {
    id: "gate",
    x: 32,
    z: 16,
    along: "z",
    side: -1,
    half: 1.75,
    h: 3.25,
    vine: false,
    prize: "arrows",
    n: 8,
    line: "Arrows, left on the cliff above the road.",
  },
];

export function wallBase(x: number, z: number) {
  return sampleH(x, z) + terraceLift(x, z);
}

function yawOf(f: Face) {
  if (f.along === "x") return f.side < 0 ? Math.PI : 0;
  return f.side < 0 ? -Math.PI / 2 : Math.PI / 2;
}

function pose(f: Face, u: number, h: number) {
  const y = wallBase(f.x, f.z) + h;
  if (f.along === "x") return { x: f.x + u, y, z: f.z + f.side * 0.46, yaw: yawOf(f) };
  return { x: f.x + f.side * 0.46, y, z: f.z + u, yaw: yawOf(f) };
}

function ledgeOf(f: Face) {
  if (f.along === "x") return { x: f.x, z: f.z - f.side * 1.05, hx: f.half * 0.82, hz: 0.95 };
  return { x: f.x - f.side * 1.05, z: f.z, hx: 0.95, hz: f.half * 0.82 };
}

export function ledgeLift(x: number, z: number) {
  let best = 0;
  for (const f of FACES) {
    const L = ledgeOf(f);
    if (Math.abs(x - L.x) > L.hx || Math.abs(z - L.z) > L.hz) continue;
    const top = wallBase(f.x, f.z) + f.h;
    best = Math.max(best, top - wallBase(x, z));
  }
  return best;
}

type Box = { x: number; z: number; hx: number; hz: number };

function pushOut(nx: number, nz: number, b: Box) {
  const dx = nx - b.x;
  const dz = nz - b.z;
  const hx = b.hx + 0.38;
  const hz = b.hz + 0.38;
  if (Math.abs(dx) >= hx || Math.abs(dz) >= hz) return null;
  if (hx - Math.abs(dx) < hz - Math.abs(dz)) return { x: b.x + Math.sign(dx || 1) * hx, z: nz };
  return { x: nx, z: b.z + Math.sign(dz || 1) * hz };
}

function wallBox(f: Face): Box {
  if (f.along === "x") return { x: f.x, z: f.z, hx: f.half, hz: 0.42 };
  return { x: f.x, z: f.z, hx: 0.42, hz: f.half };
}

export function collideWalls(nx: number, nz: number): { x: number; z: number } | null {
  if (live.house || (live.climbing && live.climbing.startsWith("wall:"))) return null;
  if (live.y > wallBase(nx, nz) + 1.35) return null;
  let x = nx;
  let z = nz;
  let hit = false;
  for (const f of FACES) {
    const p = pushOut(x, z, wallBox(f));
    if (p) {
      x = p.x;
      z = p.z;
      hit = true;
    }
  }
  return hit ? { x, z } : null;
}

export function grabWall() {
  if (live.climbing || live.climbCool > 0 || live.house || live.mounted || live.swim) return null;
  for (const f of FACES) {
    if (!f.vine) continue;
    const u = f.along === "x" ? live.x - f.x : live.z - f.z;
    if (Math.abs(u) > f.half - 0.15) continue;
    const perp = f.along === "x" ? live.z - f.z : live.x - f.x;
    const onSide = f.side < 0 ? perp < -0.12 && perp > -1.2 : perp > 0.12 && perp < 1.2;
    if (!onSide) continue;
    const h = live.y - wallBase(f.x, f.z);
    if (h < -0.25 || h > f.h - 0.15) continue;
    return { f, u, h: Math.max(0.18, Math.min(h, f.h - 0.3)) };
  }
  return null;
}

export function startWall(g: { f: Face; u: number; h: number }) {
  live.climbing = `wall:${g.f.id}`;
  live.climbU = g.u;
  live.climbH = g.h;
  live.climbV = 0;
  live.climbPhase = 0;
  live.speed = 0;
  live.vx = 0;
  const p = pose(g.f, g.u, g.h);
  live.x = p.x;
  live.y = p.y;
  live.z = p.z;
  live.yaw = p.yaw;
  live.grounded = false;
  sfx.thud();
}

function pay(f: Face) {
  const id = `climb-${f.id}`;
  if ((useGame.getState().quests?.[id] ?? 0) > 0) return;
  useGame.getState().setQuest(id, 1);
  secretFound(id);
  const g = useGame.getState();
  if (f.prize === "heart") {
    if (g.grantHeartContainer(id)) {
      revealItem("container", true);
      sfx.heart();
      sfx.secret();
    } else {
      payOnce(`walls#1:${f.id}`, 20);
      sfx.chest();
    }
  } else if (f.prize === "heal") {
    const max = playerMaxHp(g.xp, g.outfit, g.heartsExtra ?? 0);
    useGame.setState({ hp: max });
    sfx.heart();
  } else if (f.prize === "arrows") {
    const n = g.addArrows(f.n ?? 6);
    sfx.chest();
    if (!n) payOnce(`walls#2:${f.id}`, 8);
  } else {
    g.addCoins(f.n ?? 8);
    sfx.chest();
  }
  live.listen = f.line;
}

function crest(f: Face) {
  const L = ledgeOf(f);
  live.x = L.x;
  live.z = L.z;
  live.y = wallBase(f.x, f.z) + f.h + 0.04;
  live.climbing = null;
  live.climbH = 0;
  live.climbV = 0;
  live.climbU = 0;
  live.climbCool = 0.4;
  live.crestT = 0.45;
  live.grounded = true;
  live.speed = 0;
  live.vx = 0;
  pay(f);
}

export function dropWall() {
  const id = live.climbing?.startsWith("wall:") ? live.climbing.slice(5) : "";
  const f = FACES.find((face) => face.id === id);
  live.climbing = null;
  live.climbCool = 0.35;
  live.climbV = 0;
  live.grounded = false;
  live.speed = 0;
  if (!f) return;
  if (f.along === "x") live.z = f.z + f.side * 1.05;
  else live.x = f.x + f.side * 1.05;
}

export function stepWall(dt: number, throttle: number, steer: number) {
  const id = live.climbing?.startsWith("wall:") ? live.climbing.slice(5) : "";
  const f = FACES.find((face) => face.id === id);
  if (!f) {
    live.climbing = null;
    return;
  }
  live.climbU = Math.max(-f.half + 0.35, Math.min(f.half - 0.35, (live.climbU || 0) + steer * 2.5 * dt));
  live.climbV = throttle * 3.05;
  live.climbH += live.climbV * dt;
  live.climbPhase += dt * (Math.abs(throttle) + Math.abs(steer) > 0.12 ? 5.1 : 0.6);
  if (Math.abs(live.climbV) > 0.5 || Math.abs(steer) > 0.35) {
    live.climbTick = (live.climbTick || 0) - dt;
    if (live.climbTick <= 0) {
      live.climbTick = 0.42;
      sfx.step("stone");
    }
  }
  if (live.climbH >= f.h - 0.05) {
    crest(f);
    return;
  }
  if (live.climbH <= 0.08 && throttle < -0.18) {
    dropWall();
    return;
  }
  live.climbH = Math.max(0.12, live.climbH);
  const p = pose(f, live.climbU, live.climbH);
  live.x = p.x;
  live.y = p.y;
  live.z = p.z;
  live.yaw = p.yaw;
  live.grounded = false;
  live.speed = 0;
  live.vx = 0;
}

export function wallHint() {
  if (live.climbing || live.listen || live.hint || live.talking) return;
  const g = grabWall();
  if (!g) return;
  live.hint = g.f.vine ? "The vines are thick enough." : "The rock is full of holds.";
}

/** Vine stem x-offset at height y (shared by the stem tube and its leaves). */
function vineSway(y: number, i: number) {
  return Math.sin(y * 1.7 + i * 1.9) * 0.07 + Math.sin(y * 4.1 + i) * 0.025;
}
const stemCache = new Map<string, THREE.BufferGeometry>();
function vineStemGeo(h: number, r: number, i: number) {
  const key = `${h.toFixed(2)}:${r.toFixed(3)}:${i}`;
  let g = stemCache.get(key);
  if (!g) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 14; k++) {
      const y = (k / 14) * h;
      pts.push(new THREE.Vector3(vineSway(y, i), y, Math.sin(y * 2.3 + i) * 0.03));
    }
    g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, r * 0.5, 6, false);
    stemCache.set(key, g);
  }
  return g;
}
/** A pointed leaf, ~0.26 m, from its stalk end at the origin out along +x. */
const VINE_LEAF = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.quadraticCurveTo(0.08, 0.075, 0.26, 0);
  sh.quadraticCurveTo(0.08, -0.075, 0, 0);
  return new THREE.ShapeGeometry(sh, 4);
})();
/** Forge trellis: two round posts and a lattice of thin laths for the vines to climb. */
function Trellis({ half, h }: { half: number; h: number }) {
  const laths: { x: number; y: number; rz: number; len: number }[] = [];
  for (let k = -2; k <= 2; k++) {
    for (const d of [-1, 1]) laths.push({ x: k * half * 0.33, y: h * 0.5, rz: d * 0.5, len: h * 0.95 });
  }
  return (
    <group position={[0, 0, 0.42]}>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * half * 0.98, h * 0.5, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.07, h, 8]} />
          {lamb("#6a4a2c", { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, h, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, half * 2.05, 8]} />
        {lamb("#6a4a2c", { kind: "wood" })}
      </mesh>
      <group>
        {laths.map((l, i) => (
          <mesh key={i} position={[l.x, l.y, 0.02 * (i % 2)]} rotation={[0, 0, l.rz]}>
            <cylinderGeometry args={[0.018, 0.018, l.len, 5]} />
            {lamb("#7a5a38", { kind: "wood" })}
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Climbable faces grow obvious vines from the dirt to the ledge. Bare faces stay smooth stone. */
function FaceMesh({ f }: { f: Face }) {
  const vines = useRef<THREE.Group>(null);
  const y = wallBase(f.x, f.z);
  const rot = f.along === "z" ? Math.PI / 2 : 0;
  const stone = f.vine ? "#5a5248" : "#8a8074";
  useFrame(() => {
    if (!vines.current) return;
    // Breathing sway plus a short gust flutter: the "this one is alive, grab it" tell.
    const t = live.playT;
    vines.current.rotation.z = Math.sin(t * 1.15 + f.x * 0.02) * 0.03 + Math.sin(t * 3.3 + f.z * 0.1) * Math.max(0, Math.sin(t * 0.4)) * 0.012;
    vines.current.rotation.x = Math.sin(t * 1.7 + f.z * 0.03) * 0.012;
  });
  // Stem lanes that clearly run ground → crest on climbable walls only.
  const stems = [-0.78, -0.28, 0.22, 0.72].map((u, i) => ({
    x: u * f.half * 0.92,
    lean: ((i % 2) * 2 - 1) * 0.08,
    thick: 0.11 + (i % 3) * 0.025,
    green: i % 2 ? "#22682c" : "#30883a",
  }));
  const leafRows = [0.12, 0.28, 0.44, 0.6, 0.76, 0.9];
  return (
    <group position={[f.x, y, f.z]} rotation={[0, rot, 0]}>
      {/* The forge-roof climb uses the house wall; don't draw a free-standing box. */}
      {f.id !== "roof" ? (
        <>
      {/* Base plinth sits in the dirt so vines look rooted. */}
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[f.half * 2.12, 0.55, 0.88]} />
        {lamb(f.vine ? "#4a4034" : "#7a7468")}
      </mesh>
      <mesh position={[0, f.h * 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[f.half * 2.02, f.h * 0.72, 0.68]} />
        {lamb(stone)}
      </mesh>
      <mesh position={[0, f.h - 0.28, 0]} castShadow>
        <boxGeometry args={[f.half * 2.1, 0.48, 0.86]} />
        {lamb(f.vine ? "#6a6256" : "#9a9286")}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (f.half - 0.12), f.h * 0.48, 0]} castShadow>
          <boxGeometry args={[0.32, f.h * 0.92, 0.92]} />
          {lamb(f.vine ? "#4a443c" : "#6a645c")}
        </mesh>
      ))}
        </>
      ) : null}
      {/* Bare walls: smooth face, no holds, no ladder hints. */}
      {!f.vine ? (
        <>
          {[0.35, 0.62].map((t, i) => (
            <mesh key={i} position={[(i - 0.5) * f.half * 0.55, f.h * t, 0.36]} rotation={[0, 0, i * 0.08]}>
              <boxGeometry args={[f.half * 0.7, 0.08, 0.06]} />
              {lamb("#7a7468")}
            </mesh>
          ))}
        </>
      ) : (
        <group ref={vines} userData={{ grapple: "vine" }}>
          {/* Look pass 3g: real climbing vines (were green poles with box leaves): wavy round stems with a thinner
              twin, pointed leaves in pairs, and on the forge a wooden trellis to grow up. */}
          {f.id === "roof" ? <Trellis half={f.half} h={f.h} /> : null}
          {stems.map((s, i) => (
            <group key={`stem-${i}`} position={[s.x, 0, 0.5]}>
              <mesh geometry={vineStemGeo(f.h, s.thick, i)} castShadow>
                {lamb(i % 2 ? "#3a5a26" : "#46682c")}
              </mesh>
              <mesh geometry={vineStemGeo(f.h * 0.86, s.thick * 0.5, i + 7)} position={[0.06, 0, 0.04]} castShadow>
                {lamb(i % 2 ? "#4a6a2e" : "#3a5a24")}
              </mesh>
            </group>
          ))}
          {leafRows.flatMap((t, row) =>
            stems.map((s, col) =>
              [-1, 1].map((side) => {
                const k = row * 8 + col * 2 + (side > 0 ? 1 : 0);
                const wob = Math.sin(k * 2.3) * 0.06;
                return (
                  <mesh
                    key={`lf-${row}-${col}-${side}`}
                    geometry={VINE_LEAF}
                    position={[s.x + vineSway(t * f.h, col) + side * 0.05, f.h * t + wob, 0.56 + (k % 3) * 0.03]}
                    rotation={[-0.5 + wob, side * 0.5, side * (0.9 + wob * 3)]}
                    scale={0.8 + (k % 4) * 0.12}
                  >
                    {lamb(k % 3 === 0 ? "#5a8a34" : k % 3 === 1 ? "#3e6e2a" : "#4a7a2e", { kind: "leaf", side: THREE.DoubleSide })}
                  </mesh>
                );
              }),
            ),
          )}
          {/* Ground tendrils that crawl onto dirt — sells "from the ground up". */}
          {[-0.9, -0.2, 0.5].map((x, i) => (
            <mesh key={`tendril-${i}`} position={[x * f.half * 0.7, 0.05, 0.7]} rotation={[1.2, 0, i * 0.4]} castShadow>
              <cylinderGeometry args={[0.025, 0.04, 0.55, 6]} />
              {lamb("#3a5a24")}
            </mesh>
          ))}
        </group>
      )}
      {/* Crest ledge only — grass on top, not a climb cue on the face. Hidden on the forge roof climb. */}
      {f.id !== "roof" ? (
      <mesh position={[0, f.h + 0.08, -f.side * 1.05]} receiveShadow>
        <boxGeometry args={[f.half * 1.6, 0.16, 1.9]} />
        {lamb("#6a8a48")}
      </mesh>
      ) : null}
    </group>
  );
}

export function ClimbWalls() {
  useFrame(() => wallHint());
  return (
    <group>
      {FACES.map((f) => (
        <FaceMesh key={f.id} f={f} />
      ))}
    </group>
  );
}
