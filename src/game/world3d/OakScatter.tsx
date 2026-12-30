// NUM-211: draws the extra Oakstead houses scattered around the hill (oakScatter.ts), built with the new town's
// house kit shapes (gable, barn and tower roofs from newTownGables), each turned to its own angle, with a stone
// footing that reaches down to the ground on the low side of the slope.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { GABLE_THICKNESS, townBarn, townGable } from "./newTownGables";
import { DoorPlanks, HouseTint, KitWindow, PlasterMaterial, SlopeTiles, TimberFrame, houseWallTint } from "./houseKitDetail";
import { StaticMerge } from "./staticMerge";
import { scatterEntry, scatterFooting, scatterTerrain } from "./oakScatterEntry";
import { localToWorld } from "./oakScatter";
import { OakScatterTrails, OakScatterYards } from "./OakScatterTrails";
import {
  DOOR_H,
  DOOR_W,
} from "./newTownRules";
import {
  OAK_SCATTER,
  scatterGround,
  scatterLocalBounds,
  scatterRoofRise,
  wingOf,
  type ScatterHouse,
} from "./oakScatter";

const WOOD = "#6e4a2c";
const DARK_WOOD = "#4a301c";
const STONE = "#9a948a";
const GLASS = "#f2d58a";

function Box({ p, s, c, ry = 0, rx = 0 }: { p: [number, number, number]; s: [number, number, number]; c: string; ry?: number; rx?: number }) {
  return (
    <mesh position={p} rotation={[rx, ry, 0]} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={0.88} />
    </mesh>
  );
}

/** NUM-231: plaster wall block with a timber frame and stone base course. */
function WallBox({ w, d, h, c }: { w: number; d: number; h: number; c: string }) {
  return (
    <>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <PlasterMaterial color={c} />
      </mesh>
      <TimberFrame w={w} d={d} h={h} />
    </>
  );
}

function gableShape(points: [number, number][]) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

/** Gable roof, ridge along local x (or along local z when alongZ). */
function Gable({ w, d, y, rise, c, alongZ = false, over = 0.6 }: { w: number; d: number; y: number; rise: number; c: string; alongZ?: boolean; over?: number }) {
  const span = alongZ ? w : d;
  const len = (alongZ ? d : w) + over * 2;
  const { half, ang, points } = townGable(span, rise, over);
  const slope = Math.hypot(half, rise);
  return (
    <group position={[0, y, 0]} rotation={[0, alongZ ? Math.PI / 2 : 0, 0]}>
      <mesh position={[0, rise / 2, half / 2]} rotation={[ang, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[len, GABLE_THICKNESS, slope]} />
        <meshStandardMaterial color={c} roughness={0.85} />
        <SlopeTiles len={len} slope={slope} thick={GABLE_THICKNESS} color={c} seed={1} />
      </mesh>
      <mesh position={[0, rise / 2, -half / 2]} rotation={[-ang, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[len, GABLE_THICKNESS, slope]} />
        <meshStandardMaterial color={c} roughness={0.85} />
        <SlopeTiles len={len} slope={slope} thick={GABLE_THICKNESS} color={c} seed={2} />
      </mesh>
      {/* NUM-231: fascia boards under the eaves and barge boards down the gable rakes */}
      {[1, -1].map((s) => (
        <mesh key={"fascia" + s} position={[0, -0.02, s * (half + 0.02)]} rotation={[s * ang, 0, 0]} castShadow>
          <boxGeometry args={[len + 0.04, 0.22, 0.08]} />
          <meshStandardMaterial color={DARK_WOOD} roughness={0.85} />
        </mesh>
      ))}
      {[1, -1].flatMap((s) =>
        [1, -1].map((t) => (
          <mesh key={`barge${s}${t}`} position={[s * (len / 2 + 0.03), rise / 2 + 0.08, (t * half) / 2]} rotation={[t * ang, 0, 0]} castShadow>
            <boxGeometry args={[0.08, 0.28, slope + 0.1]} />
            <meshStandardMaterial color={WOOD} roughness={0.85} />
          </mesh>
        )),
      )}
      {[1, -1].map((s) => (
        <mesh key={s} position={[s * ((alongZ ? d : w) / 2 - 0.02), 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <shapeGeometry args={[gableShape(points)]} />
          <meshStandardMaterial color="#e2d4b6" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <Box p={[0, rise + 0.05, 0]} s={[len + 0.1, 0.2, 0.32]} c={DARK_WOOD} />
    </group>
  );
}

function BarnRoof({ w, d, y, c }: { w: number; d: number; y: number; c: string }) {
  const g = townBarn(w);
  return (
    <group position={[0, y, 0]}>
      <Gable w={g.upperSpan} d={d} y={g.lift} rise={2.0} c={c} alongZ />
      {[1, -1].map((s) => (
        <mesh key={"roof" + s} position={[s * g.mid, g.midY, 0]} rotation={[0, 0, -s * g.ang]} castShadow receiveShadow>
          <boxGeometry args={[g.length, GABLE_THICKNESS, d + 1.0]} />
          <meshStandardMaterial color={c} roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function Window({ p, ry = 0, w = 1.1, h = 1.3 }: { p: [number, number, number]; ry?: number; w?: number; h?: number }) {
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <mesh>
        <boxGeometry args={[w + 0.2, h + 0.2, 0.1]} />
        <meshStandardMaterial color={DARK_WOOD} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0, 0.03]}>
        <boxGeometry args={[w, h, 0.1]} />
        <meshStandardMaterial color={GLASS} emissive="#c8902a" emissiveIntensity={0.25} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[0.06, h, 0.04]} />
        <meshStandardMaterial color={DARK_WOOD} />
      </mesh>
    </group>
  );
}

/** Windows on the four faces of the main block, skipping the door on the front (+z). */
function Windows({ h, y }: { h: ScatterHouse; y: number }) {
  const hw = h.w / 2;
  const hd = h.d / 2;
  const out: React.ReactNode[] = [];
  const floor = scatterGround(h).floor;
  // Houses dug into the hill keep their windows above the uphill ground.
  const add = (key: string, x: number, z: number, ry: number) => {
    const p = localToWorld(h, x, z);
    const outside = scatterTerrain(p.x, p.z) - floor;
    const yy = Math.max(y, outside + 0.9);
    if (yy + 0.75 > h.h) return;
    out.push(<Window key={key} p={[x, yy, z]} ry={ry} />);
  };
  const nx = Math.max(1, Math.floor(h.w / 4.5));
  const nz = Math.max(1, Math.floor(h.d / 4.5));
  for (let i = 0; i < nx; i++) {
    const x = ((i + 1) / (nx + 1) - 0.5) * h.w;
    if (Math.abs(x) > 1.8) add("f" + i, x, hd + 0.04, 0);
    if (!(h.shape === "lshape") || x < 0) add("b" + i, x, -hd - 0.04, Math.PI);
  }
  for (let i = 0; i < nz; i++) {
    const z = ((i + 1) / (nz + 1) - 0.5) * h.d;
    add("r" + i, hw + 0.04, z, Math.PI / 2);
    add("l" + i, -hw - 0.04, z, -Math.PI / 2);
  }
  return <>{out}</>;
}

function Chimney({ p, top }: { p: [number, number]; top: number }) {
  return (
    <group position={[p[0], 0, p[1]]}>
      <Box p={[0, top / 2, 0]} s={[0.9, top, 0.9]} c="#8d8478" />
      <Box p={[0, top + 0.1, 0]} s={[1.15, 0.2, 1.15]} c="#6e675e" />
    </group>
  );
}

/** Shut front door with a frame and a stone step, on the local +z face. */
function Door({ h }: { h: ScatterHouse }) {
  const hd = h.d / 2 + (h.shape === "tower" ? 0.2 : 0);
  return (
    <group position={[0, 0, hd + 0.06]}>
      <mesh position={[0, DOOR_H / 2, 0]}>
        <boxGeometry args={[DOOR_W * 0.85, DOOR_H, 0.12]} />
        <meshStandardMaterial color="#5a3820" roughness={0.8} />
      </mesh>
      <Box p={[-DOOR_W * 0.425 - 0.1, (DOOR_H + 0.2) / 2, 0.02]} s={[0.18, DOOR_H + 0.2, 0.18]} c={STONE} />
      <Box p={[DOOR_W * 0.425 + 0.1, (DOOR_H + 0.2) / 2, 0.02]} s={[0.18, DOOR_H + 0.2, 0.18]} c={STONE} />
      <Box p={[0, DOOR_H + 0.2, 0.02]} s={[DOOR_W * 0.85 + 0.4, 0.2, 0.2]} c={STONE} />
      <mesh position={[0.4, 1.05, 0.09]}>
        <sphereGeometry args={[0.07, 8, 8]} />
        <meshStandardMaterial color="#d8b24a" metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

/** Stone footing from under the floor down past the lowest ground, so no corner floats on the slope. */
function Footing({ h }: { h: ScatterHouse }) {
  const g = scatterGround(h);
  const f = scatterFooting(h);
  const top = f.top - g.floor;
  const depth = f.top - f.bottom;
  const cy = top - depth / 2;
  if (h.shape === "tower") {
    return (
      <mesh position={[0, cy, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[h.w / 2 + 0.35, h.w / 2 + 0.6, depth, 18]} />
        <meshStandardMaterial color={STONE} roughness={0.95} />
      </mesh>
    );
  }
  return (
    <>
      {scatterLocalBoxesForFooting(h).map((b, i) => (
        <mesh key={i} position={[(b[0] + b[1]) / 2, cy, (b[2] + b[3]) / 2]} castShadow receiveShadow>
          <boxGeometry args={[b[1] - b[0] + 0.4, depth, b[3] - b[2] + 0.4]} />
          <meshStandardMaterial color={STONE} roughness={0.95} />
        </mesh>
      ))}
    </>
  );
}
/** Solid stone porch base and steps; the same blocks carry the hero in the game. */
function EntryParts({ h }: { h: ScatterHouse }) {
  const g = scatterGround(h);
  const e = scatterEntry(h);
  const p = e.porch;
  return (
    <>
      {e.blocks.map((b, i) => {
        const top = b.top - g.floor;
        const bottom = b.bottom - g.floor;
        const stoneTop = b.kind === "porch" ? top - 0.14 : top;
        return (
          <group key={i}>
            <mesh position={[(b.lx0 + b.lx1) / 2, (stoneTop + bottom) / 2, (b.lz0 + b.lz1) / 2]} castShadow receiveShadow>
              <boxGeometry args={[b.lx1 - b.lx0, stoneTop - bottom, b.lz1 - b.lz0]} />
              <meshStandardMaterial color={b.kind === "porch" ? STONE : i % 2 ? "#8f897e" : "#a39c90"} roughness={0.95} />
            </mesh>
            {b.kind === "porch" ? (
              <Box p={[(b.lx0 + b.lx1) / 2, top - 0.07, (b.lz0 + b.lz1) / 2]} s={[b.lx1 - b.lx0, 0.14, b.lz1 - b.lz0]} c="#8a6844" />
            ) : null}
          </group>
        );
      })}
      {p ? (
        <>
          {[-1, 1].map((s) => {
            const x = s < 0 ? p.lx0 + 0.4 : p.lx1 - 0.4;
            return (
              <group key={s}>
                <Box p={[x, 1.36, p.lz1 - 0.3]} s={[0.24, 2.72, 0.24]} c={WOOD} />
                <Box p={[x, 1.65, p.lz0 + 0.12]} s={[0.2, 3.3, 0.2]} c={DARK_WOOD} />
                <Box p={[x, 0.12, p.lz1 - 0.3]} s={[0.38, 0.24, 0.38]} c={STONE} />
              </group>
            );
          })}
          <Box p={[0, 2.62, p.lz1 - 0.3]} s={[p.lx1 - p.lx0, 0.22, 0.24]} c={WOOD} />
        </>
      ) : null}
    </>
  );
}

function scatterLocalBoxesForFooting(h: ScatterHouse): [number, number, number, number][] {
  const hw = h.w / 2;
  const hd = h.d / 2;
  const out: [number, number, number, number][] = [[-hw, hw, -hd, hd]];
  const wg = wingOf(h);
  if (h.shape === "lshape" && wg) out.push([hw - wg.ww!, hw, -hd - wg.wd!, -hd]);
  if (h.shape === "cross" && wg) out.push([-hw - wg.ext!, hw + wg.ext!, -wg.cw! / 2, wg.cw! / 2]);
  return out;
}

function House({ h }: { h: ScatterHouse }) {
  const g = scatterGround(h);
  const { w, d } = h;
  const rise = scatterRoofRise(h);
  const body = <WallBox w={w} d={d} h={h.h} c={h.wall} />;
  const wg = wingOf(h);
  let shape: React.ReactNode;
  if (h.shape === "lshape" && wg) {
    const ww = wg.ww!;
    const wd = wg.wd!;
    shape = (
      <>
        {body}
        <Gable w={w} d={d} y={h.h} rise={rise} c={h.roof} />
        <group position={[w / 2 - ww / 2, 0, -d / 2 - wd / 2]}>
          <WallBox w={ww} d={wd} h={h.h} c={h.wall} />
          <Gable w={ww} d={wd} y={h.h} rise={rise * 0.85} c={h.roof} alongZ />
          <Window p={[ww / 2 + 0.05, 2.1, 0]} ry={Math.PI / 2} />
        </group>
        <Chimney p={[-w / 2 + 1.8, -1]} top={h.h + rise + 0.8} />
      </>
    );
  } else if (h.shape === "twostorey") {
    shape = (
      <>
        {body}
        <Box p={[0, h.h * 0.52, 0]} s={[w + 0.3, 0.26, d + 0.3]} c={WOOD} />
        <Gable w={w} d={d} y={h.h} rise={rise} c={h.roof} />
        <Windows h={h} y={h.h - 1.6} />
        <Chimney p={[w / 2 - 1.6, -d / 2 + 1.6]} top={h.h + rise + 0.8} />
      </>
    );
  } else if (h.shape === "longlow") {
    shape = (
      <>
        {body}
        <Gable w={w} d={d} y={h.h} rise={rise} c={h.roof} />
        <Chimney p={[-w / 2 + 2, 0]} top={h.h + rise + 0.8} />
        <Chimney p={[w / 2 - 2, 0]} top={h.h + rise + 0.8} />
      </>
    );
  } else if (h.shape === "tower") {
    const r = w / 2;
    shape = (
      <>
        <mesh position={[0, h.h / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r, r + 0.25, h.h, 18]} />
          <PlasterMaterial color={h.wall} />
        </mesh>
        {[3.4, 6.4].map((y) => (
          <mesh key={y} position={[0, y, 0]}>
            <cylinderGeometry args={[r + 0.16, r + 0.16, 0.26, 18]} />
            <meshStandardMaterial color="#8f887c" roughness={0.9} />
          </mesh>
        ))}
        <mesh position={[0, h.h + rise / 2, 0]} castShadow>
          <coneGeometry args={[r + 0.8, rise, 18]} />
          <meshStandardMaterial color={h.roof} roughness={0.85} />
        </mesh>
        {[2.3, 5.3, 8.0].map((y, i) =>
          [1.0, 2.1, 3.2, 4.3, 5.3].map((a) => (
            <group key={i + "-" + a} position={[Math.sin(a) * (r + 0.05), y, Math.cos(a) * (r + 0.05)]} rotation={[0, a, 0]}>
              <mesh>
                <boxGeometry args={[0.7, 1.3, 0.12]} />
                <meshStandardMaterial color={GLASS} emissive="#c8902a" emissiveIntensity={0.22} />
              </mesh>
            </group>
          )),
        )}
      </>
    );
  } else if (h.shape === "porch" && wg) {
    const pd = wg.pd!;
    const pz = d / 2 + pd / 2;
    shape = (
      <>
        {body}
        <Gable w={w} d={d} y={h.h} rise={rise} c={h.roof} />
        <mesh position={[0, 3.0, pz + 0.1]} rotation={[0.2, 0, 0]} castShadow>
          <boxGeometry args={[w + 0.2, 0.18, pd + 0.6]} />
          <meshStandardMaterial color={h.roof} roughness={0.85} />
        </mesh>
        <Box p={[-(w - 1) / 2 + 1.6, 0.6, pz + 0.4]} s={[1.6, 0.12, 0.5]} c={WOOD} />
        <Chimney p={[w / 2 - 1.8, -1]} top={h.h + rise + 0.8} />
      </>
    );
  } else if (h.shape === "barn") {
    shape = (
      <>
        {body}
        <BarnRoof w={w} d={d} y={h.h} c={h.roof} />
        <Box p={[2.0, 1.7, d / 2 + 0.06]} s={[2.6, 3.2, 0.12]} c="#6a3a26" />
        <Box p={[0, h.h - 0.3, 0]} s={[w + 0.2, 0.22, d + 0.2]} c="#e8dcc0" />
      </>
    );
  } else if (h.shape === "cross" && wg) {
    const cw = wg.cw!;
    const ext = wg.ext!;
    shape = (
      <>
        {body}
        <Gable w={w} d={d} y={h.h} rise={rise} c={h.roof} />
        <group><WallBox w={w + ext * 2} d={cw} h={h.h + 0.4} c={h.wall} /></group>
        <Gable w={w + ext * 2} d={cw} y={h.h + 0.4} rise={rise * 0.9} c={h.roof} />
        <Chimney p={[w / 2 - 1.6, -d / 2 + 1.6]} top={h.h + rise + 0.8} />
      </>
    );
  } else {
    shape = (
      <>
        {body}
        <Gable w={w} d={d} y={h.h} rise={rise} c={h.roof} />
        <Chimney p={[-w / 2 + 1.8, -1]} top={h.h + rise + 0.8} />
        {[-w / 3, w / 3].map((x) => (
          <Box key={x} p={[x, h.h / 2, d / 2 + 0.03]} s={[0.22, h.h, 0.08]} c={WOOD} />
        ))}
        <Box p={[0, h.h - 0.2, d / 2 + 0.03]} s={[w, 0.22, 0.08]} c={WOOD} />
      </>
    );
  }
  return (
    <group position={[h.x, g.floor, h.z]} rotation={[0, h.yaw, 0]} name={h.id}>
      <Footing h={h} />
      <EntryParts h={h} />
      {shape}
      {h.shape !== "tower" ? <Windows h={h} y={2.1} /> : null}
      <Door h={h} />
    </group>
  );
}

export function OakScatter() {
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = root.current;
    if (!g) return;
    g.visible = !live.house && !live.dungeon;
  });
  const houses = useMemo(() => OAK_SCATTER, []);
  void scatterLocalBounds;
  return (
    <group ref={root} name="oakstead-scatter">
      <StaticMerge>
        {houses.map((h) => (
          <HouseTint.Provider key={h.id} value={houseWallTint(h.id, h.wall, h.shape)}><House h={h} /></HouseTint.Provider>
        ))}
        <OakScatterYards />
      </StaticMerge>
      <OakScatterTrails />
    </group>
  );
}
