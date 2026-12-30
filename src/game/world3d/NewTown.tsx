// NUM-185 NEW TOWN: draws the big new town's houses, dirt paths, fences, gardens, wells, trees, signpost and the
// empty knee ball field (benches only; branch num186-kneeball draws the game). Layout lives in newTownRules.ts.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { NewTownFolk } from "./NewTownFolk";
import { heightAt } from "./field";
import { LushTree } from "./lush/trees";
import { GABLE_THICKNESS, townBarn, townGable } from "./newTownGables";
import { DoorPlanks, HouseTint, KitWindow, PlasterMaterial, SlopeTiles, TimberFrame, houseWallTint } from "./houseKitDetail";
import { StaticMerge } from "./staticMerge";
import {
  DOOR_H,
  DOOR_W,
  KNEEBALL_BENCHES,
  KNEEBALL_FIELD,
  NEW_TOWN,
  TOWN_FENCES,
  TOWN_GARDENS,
  TOWN_HOUSES,
  TOWN_NAME,
  TOWN_PATHS,
  TOWN_SIGN,
  TOWN_TREES,
  TOWN_WELLS,
  doorSpot,
  sideDir,
  type TownHouse,
} from "./newTownRules";

const WOOD = "#6e4a2c";
const DARK_WOOD = "#4a301c";
const STONE = "#9a948a";
const GLASS = "#f2d58a";

function Box({ p, s, c, ry = 0, rz = 0 }: { p: [number, number, number]; s: [number, number, number]; c: string; ry?: number; rz?: number }) {
  return (
    <mesh position={p} rotation={[0, ry, rz]} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={0.88} />
    </mesh>
  );
}

/** Gable roof: ridge along x (or along z when alongZ). */
function Gable({ w, d, y, rise, c, alongZ = false, over = 0.7, noEnds = false }: { w: number; d: number; y: number; rise: number; c: string; alongZ?: boolean; over?: number; noEnds?: boolean }) {
  const span = alongZ ? w : d;
  const len = (alongZ ? d : w) + over * 2;
  const { half, ang, points } = townGable(span, rise, over);
  const slope = Math.hypot(half, rise);
  const thick = GABLE_THICKNESS;
  return (
    <group position={[0, y, 0]} rotation={[0, alongZ ? Math.PI / 2 : 0, 0]}>
      <mesh position={[0, rise / 2, half / 2]} rotation={[ang, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[len, thick, slope]} />
        <meshStandardMaterial color={c} roughness={0.85} />
        <SlopeTiles len={len} slope={slope} thick={thick} color={c} seed={1} />
      </mesh>
      <mesh position={[0, rise / 2, -half / 2]} rotation={[-ang, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[len, thick, slope]} />
        <meshStandardMaterial color={c} roughness={0.85} />
        <SlopeTiles len={len} slope={slope} thick={thick} color={c} seed={2} />
      </mesh>
      {/* NUM-231: fascia boards under the eaves and barge boards down the gable rakes */}
      {[1, -1].map((s) => (
        <mesh key={"fascia" + s} position={[0, -0.02, s * (half + 0.02)]} rotation={[s * ang, 0, 0]} castShadow>
          <boxGeometry args={[len + 0.04, 0.24, 0.08]} />
          <meshStandardMaterial color={DARK_WOOD} roughness={0.85} />
        </mesh>
      ))}
      {(noEnds ? [] : [1, -1]).flatMap((s) =>
        [1, -1].map((t) => (
          <mesh key={`barge${s}${t}`} position={[s * (len / 2 + 0.03), rise / 2 + 0.08, (t * half) / 2]} rotation={[t * ang, 0, 0]} castShadow>
            <boxGeometry args={[0.08, 0.3, slope + 0.1]} />
            <meshStandardMaterial color={WOOD} roughness={0.85} />
          </mesh>
        )),
      )}
      {(noEnds ? [] : [1, -1]).map((s) => (
        <mesh key={s} name="town-gable" position={[s * ((alongZ ? d : w) / 2 - 0.02), 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <shapeGeometry args={[gableShape(points)]} />
          <meshStandardMaterial color="#e2d4b6" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <Box p={[0, rise + 0.05, 0]} s={[len + 0.1, 0.22, 0.36]} c={DARK_WOOD} />
    </group>
  );
}
function gableShape(points: [number, number][]) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function BarnRoof({ w, d, y, c }: { w: number; d: number; y: number; c: string }) {
  const g = townBarn(w);
  return (
    <group position={[0, y, 0]}>
      <Gable w={g.upperSpan} d={d} y={g.lift} rise={2.4} c={c} alongZ noEnds />
      {[1, -1].map((s) => (
        <mesh key={"roof" + s} position={[s * g.mid, g.midY, 0]} rotation={[0, 0, -s * g.ang]} castShadow receiveShadow>
          <boxGeometry args={[g.length, GABLE_THICKNESS, d + 1.2]} />
          <meshStandardMaterial color={c} roughness={0.85} />
        </mesh>
      ))}
      {[1, -1].map((s) => (
        <group key={"end" + s} rotation={[0, Math.PI / 2, 0]}>
          <mesh name="town-gable" position={[s * (d / 2 - 0.02), 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <shapeGeometry args={[gableShape(g.points)]} />
            <meshStandardMaterial color="#e2d4b6" roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Front door about 2.2 m tall with a frame, placed on the door side of the main block. */
function Door({ h }: { h: TownHouse }) {
  const p = doorSpot(h);
  const f = sideDir(h.door);
  const yaw = Math.atan2(f.x, f.z);
  return (
    <group position={[p.x - h.x + f.x * 0.06, 0, p.z - h.z + f.z * 0.06]} rotation={[0, yaw, 0]}>
      <mesh position={[0, DOOR_H / 2, 0]}>
        <boxGeometry args={[DOOR_W, DOOR_H, 0.12]} />
        <meshStandardMaterial color="#5a3820" roughness={0.8} />
      </mesh>
      <Box p={[-DOOR_W / 2 - 0.1, (DOOR_H + 0.2) / 2, 0.02]} s={[0.2, DOOR_H + 0.2, 0.18]} c={STONE} />
      <Box p={[DOOR_W / 2 + 0.1, (DOOR_H + 0.2) / 2, 0.02]} s={[0.2, DOOR_H + 0.2, 0.18]} c={STONE} />
      <Box p={[0, DOOR_H + 0.2, 0.02]} s={[DOOR_W + 0.4, 0.22, 0.2]} c={STONE} />
      <mesh position={[0.48, 1.05, 0.09]}>
        <sphereGeometry args={[0.07, 8, 8]} />
        <meshStandardMaterial color="#d8b24a" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.08, 0.55]} receiveShadow>
        <boxGeometry args={[2.6, 0.16, 1.1]} />
        <meshStandardMaterial color={STONE} roughness={0.95} />
      </mesh>
    </group>
  );
}

function Window({ p, ry = 0, w = 1.3, h = 1.5 }: { p: [number, number, number]; ry?: number; w?: number; h?: number }) {
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[w + 0.22, h + 0.22, 0.1]} />
        <meshStandardMaterial color={DARK_WOOD} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0, 0.03]}>
        <boxGeometry args={[w, h, 0.1]} />
        <meshStandardMaterial color={GLASS} emissive="#c8902a" emissiveIntensity={0.25} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[0.07, h, 0.04]} />
        <meshStandardMaterial color={DARK_WOOD} />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[w, 0.07, 0.04]} />
        <meshStandardMaterial color={DARK_WOOD} />
      </mesh>
    </group>
  );
}

/** Windows on the four faces of a block, skipping the door spot on the door face. */
function Windows({ h, y, inset = 0 }: { h: TownHouse; y: number; inset?: number }) {
  const hw = h.w / 2;
  const hd = h.d / 2;
  const out: React.ReactNode[] = [];
  const faces: { side: string; n: number }[] = [
    { side: "+z", n: Math.max(1, Math.floor(h.w / 6)) },
    { side: "-z", n: Math.max(1, Math.floor(h.w / 6)) },
    { side: "+x", n: Math.max(1, Math.floor(h.d / 6)) },
    { side: "-x", n: Math.max(1, Math.floor(h.d / 6)) },
  ];
  for (const fc of faces) {
    for (let i = 0; i < fc.n; i++) {
      const t = (i + 1) / (fc.n + 1) - 0.5;
      if (fc.side === "+z" || fc.side === "-z") {
        const x = t * h.w;
        if (fc.side === h.door && Math.abs(x) < 2.2) continue;
        const z = (fc.side === "+z" ? hd : -hd) + (fc.side === "+z" ? 0.04 : -0.04);
        out.push(<Window key={fc.side + i} p={[x, y, z]} ry={fc.side === "+z" ? 0 : Math.PI} />);
      } else {
        const z = t * h.d;
        if (fc.side === h.door && Math.abs(z) < 2.2) continue;
        const x = (fc.side === "+x" ? hw : -hw) + (fc.side === "+x" ? 0.04 : -0.04);
        out.push(<Window key={fc.side + i} p={[x, y, z]} ry={fc.side === "+x" ? Math.PI / 2 : -Math.PI / 2} />);
      }
    }
  }
  void inset;
  return <>{out}</>;
}

function Chimney({ p, top }: { p: [number, number]; top: number }) {
  return (
    <group position={[p[0], 0, p[1]]}>
      <Box p={[0, top / 2, 0]} s={[1.1, top, 1.1]} c="#8d8478" />
      <Box p={[0, top + 0.12, 0]} s={[1.4, 0.24, 1.4]} c="#6e675e" />
    </group>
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

function Plinth({ w, d, c = STONE }: { w: number; d: number; c?: string }) {
  return <Box p={[0, 0.35, 0]} s={[w + 0.3, 1.1, d + 0.3]} c={c} />;
}

function House({ h }: { h: TownHouse }) {
  const gy = heightAt(h.x, h.z);
  const { w, d } = h;
  const body = (
    <>
      <Plinth w={w} d={d} />
      <WallBox w={w} d={d} h={h.h} c={h.wall} />
    </>
  );
  let shape: React.ReactNode = null;
  if (h.shape === "lshape") {
    const ww = 9;
    const wd = 11;
    const wx = w / 2 - ww / 2;
    const wz = -d / 2 - wd / 2;
    shape = (
      <>
        {body}
        <Gable w={w} d={d} y={h.h} rise={3.4} c={h.roof} />
        <group position={[wx, 0, wz]}>
          <Plinth w={ww} d={wd} />
          <WallBox w={ww} d={wd} h={h.h} c={h.wall} />
          <Gable w={ww} d={wd} y={h.h} rise={2.8} c={h.roof} alongZ />
          <Window p={[ww / 2 + 0.05, 2.2, 0]} ry={Math.PI / 2} />
          <Window p={[0, 2.2, -wd / 2 - 0.05]} ry={Math.PI} />
        </group>
        <Chimney p={[-w / 2 + 3, -1]} top={h.h + 3.6} />
      </>
    );
  } else if (h.shape === "twostorey") {
    shape = (
      <>
        {body}
        <Box p={[0, 4.3, 0]} s={[w + 0.35, 0.3, d + 0.35]} c={WOOD} />
        <Gable w={w} d={d} y={h.h} rise={3.6} c={h.roof} />
        <Windows h={h} y={6.2} />
        <Chimney p={[w / 2 - 2.5, -d / 2 + 2]} top={h.h + 4.2} />
        {/* little dormer */}
        <Box p={[0, h.h + 1.4, d / 2 - 0.6]} s={[2.2, 1.8, 1.8]} c={h.wall} />
        <Window p={[0, h.h + 1.4, d / 2 + 0.35]} w={1.0} h={1.1} />
      </>
    );
  } else if (h.shape === "longlow") {
    shape = (
      <>
        {body}
        <Gable w={w} d={d} y={h.h} rise={2.6} c={h.roof} />
        <Chimney p={[-w / 2 + 4, 0]} top={h.h + 3.2} />
        <Chimney p={[w / 2 - 4, 0]} top={h.h + 3.2} />
      </>
    );
  } else if (h.shape === "tower") {
    const r = w / 2;
    shape = (
      <>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r + 0.4, r + 0.7, 1.2, 20]} />
          <meshStandardMaterial color={STONE} roughness={0.95} />
        </mesh>
        <mesh position={[0, h.h / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r, r + 0.25, h.h, 20]} />
          <PlasterMaterial color={h.wall} />
        </mesh>
        {[3.6, 7.0].map((y) => (
          <mesh key={y} position={[0, y, 0]}>
            <cylinderGeometry args={[r + 0.18, r + 0.18, 0.3, 20]} />
            <meshStandardMaterial color="#8f887c" roughness={0.9} />
          </mesh>
        ))}
        <mesh position={[0, h.h + 2.6, 0]} castShadow>
          <coneGeometry args={[r + 0.9, 5.2, 20]} />
          <meshStandardMaterial color={h.roof} roughness={0.85} />
        </mesh>
        {[2.4, 5.6, 8.8].map((y, i) =>
          [0.6, 2.2, 3.8, 5.4].map((a) => (
            <group key={i + "-" + a} position={[Math.sin(a) * (r + 0.05), y, Math.cos(a) * (r + 0.05)]} rotation={[0, a, 0]}>
              <mesh>
                <boxGeometry args={[0.8, 1.5, 0.12]} />
                <meshStandardMaterial color={GLASS} emissive="#c8902a" emissiveIntensity={0.22} />
              </mesh>
            </group>
          )),
        )}
      </>
    );
  } else if (h.shape === "porch") {
    const pz = -d / 2 - 1.8;
    shape = (
      <>
        {body}
        <Gable w={w} d={d} y={h.h} rise={3.8} c={h.roof} />
        <Box p={[0, 0.15, pz]} s={[w - 1, 0.3, 3.6]} c="#8a6844" />
        {[-w / 2 + 1.2, -w / 6, w / 6, w / 2 - 1.2].map((x) => (
          <Box key={x} p={[x, 1.7, pz - 1.4]} s={[0.28, 3.0, 0.28]} c={WOOD} />
        ))}
        <Box p={[0, 3.25, pz - 0.2]} s={[w + 0.4, 0.18, 4.2]} c={h.roof} rz={0} />
        <mesh position={[0, 3.55, pz - 0.1]} rotation={[0.18, 0, 0]} castShadow>
          <boxGeometry args={[w + 0.6, 0.2, 4.4]} />
          <meshStandardMaterial color={h.roof} roughness={0.85} />
        </mesh>
        <Box p={[-w / 2 + 2.4, 0.75, pz - 0.6]} s={[1.8, 0.12, 0.6]} c={WOOD} />
        <Chimney p={[w / 2 - 3, 1]} top={h.h + 4.2} />
      </>
    );
  } else if (h.shape === "barn") {
    shape = (
      <>
        <Plinth w={w} d={d} />
        <WallBox w={w} d={d} h={h.h} c={h.wall} />
        {/* gambrel roof */}
        <BarnRoof w={w} d={d} y={h.h} c={h.roof} />
        {/* big barn doors on the front, plus the house door beside them */}
        <Box p={[2.6, 2.0, -d / 2 - 0.06]} s={[4.2, 4.0, 0.12]} c="#6a3a26" />
        <Box p={[2.6, 2.0, -d / 2 - 0.13]} s={[0.16, 4.0, 0.06]} c="#e8dcc0" />
        <Box p={[0, h.h - 0.3, 0]} s={[w + 0.2, 0.25, d + 0.2]} c="#e8dcc0" />
        {[-1, 1].map((s) => (
          <Box key={s} p={[s * (w / 2 + 0.03), h.h / 2, 0]} s={[0.08, h.h, 0.3]} c="#e8dcc0" />
        ))}
      </>
    );
  } else if (h.shape === "cross") {
    shape = (
      <>
        {body}
        <Gable w={w} d={d} y={h.h} rise={3.4} c={h.roof} />
        <group>
          <Plinth w={10} d={d + 12} />
          <WallBox w={10} d={d + 12} h={h.h + 0.4} c={h.wall} />
          <Gable w={10} d={d + 12} y={h.h + 0.4} rise={3.2} c={h.roof} alongZ />
        </group>
        <Chimney p={[w / 2 - 3, d / 2 - 3]} top={h.h + 4} />
      </>
    );
  } else {
    shape = (
      <>
        {body}
        <Gable w={w} d={d} y={h.h} rise={4.0} c={h.roof} />
        <Chimney p={[-w / 2 + 3.5, -2]} top={h.h + 4.4} />
        {/* timber frame lines */}
        {[-w / 3, 0, w / 3].map((x) => (
          <Box key={x} p={[x, h.h / 2, d / 2 + 0.03]} s={[0.26, h.h, 0.08]} c={WOOD} />
        ))}
        <Box p={[0, h.h - 0.2, d / 2 + 0.03]} s={[w, 0.26, 0.08]} c={WOOD} />
      </>
    );
  }
  return (
    <group position={[h.x, gy - 0.15, h.z]} name={h.id}>
      {shape}
      {h.shape !== "tower" ? <Windows h={h} y={h.shape === "twostorey" ? 2.3 : 2.2} /> : null}
      <Door h={h} />
    </group>
  );
}

function Paths() {
  const geo = useMemo(() => {
    const pos: number[] = [];
    for (const run of TOWN_PATHS) {
      for (let i = 0; i < run.pts.length - 1; i++) {
        const [ax, az] = run.pts[i]!;
        const [bx, bz] = run.pts[i + 1]!;
        const len = Math.hypot(bx - ax, bz - az);
        const n = Math.max(1, Math.ceil(len / 2));
        const px = (-(bz - az) / len) * run.half;
        const pz = ((bx - ax) / len) * run.half;
        for (let k = 0; k < n; k++) {
          const t0 = k / n;
          const t1 = (k + 1) / n;
          const x0 = ax + (bx - ax) * t0;
          const z0 = az + (bz - az) * t0;
          const x1 = ax + (bx - ax) * t1;
          const z1 = az + (bz - az) * t1;
          const q = [
            [x0 + px, z0 + pz],
            [x0 - px, z0 - pz],
            [x1 + px, z1 + pz],
            [x1 - px, z1 - pz],
          ].map(([x, z]) => [x!, heightAt(x!, z!) + 0.06, z!] as [number, number, number]);
          for (const idx of [0, 2, 1, 1, 2, 3]) pos.push(...q[idx]!);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial color="#b39468" roughness={1} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

function Well({ x, z }: { x: number; z: number }) {
  const y = heightAt(x, z);
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.5, 1.65, 1.1, 14]} />
        <meshStandardMaterial color={STONE} roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.08, 0]}>
        <cylinderGeometry args={[1.2, 1.2, 0.08, 14]} />
        <meshStandardMaterial color="#2f5f78" roughness={0.2} />
      </mesh>
      {[-1.3, 1.3].map((sx) => (
        <Box key={sx} p={[sx, 1.9, 0]} s={[0.22, 2.6, 0.22]} c={WOOD} />
      ))}
      <mesh position={[0, 3.5, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[2.3, 1.3, 4]} />
        <meshStandardMaterial color="#7a4a32" roughness={0.85} />
      </mesh>
      <Box p={[0, 2.7, 0]} s={[2.8, 0.18, 0.18]} c={DARK_WOOD} />
    </group>
  );
}

/** NUM-185: leafy oak trees (the same LushTree the villages use), not the old round ball-shaped crowns. */
function Tree({ x, z, s }: { x: number; z: number; s: number }) {
  const y = heightAt(x, z);
  return (
    <group position={[x, y, z]}>
      <LushTree kind="oak" variant={Math.abs(Math.round(x * 7 + z * 3)) % 5} scale={s * 1.05} rotation={[0, (x * 0.37 + z * 0.21) % 6.28, 0]} />
    </group>
  );
}

function Fence({ a }: { a: [number, number, number, number] }) {
  const [x0, z0, x1, z1] = a;
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(1, Math.round(len / 2.2));
  const yaw = Math.atan2(x1 - x0, z1 - z0);
  const parts: React.ReactNode[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    parts.push(<Box key={"p" + i} p={[x, heightAt(x, z) + 0.6, z]} s={[0.16, 1.2, 0.16]} c={WOOD} />);
  }
  const mx = (x0 + x1) / 2;
  const mz = (z0 + z1) / 2;
  const my = heightAt(mx, mz);
  parts.push(<Box key="r1" p={[mx, my + 0.95, mz]} s={[0.08, 0.12, len]} c="#8a6440" ry={yaw} />);
  parts.push(<Box key="r2" p={[mx, my + 0.5, mz]} s={[0.08, 0.12, len]} c="#8a6440" ry={yaw} />);
  return <>{parts}</>;
}

function Garden({ b }: { b: { x0: number; x1: number; z0: number; z1: number } }) {
  const cx = (b.x0 + b.x1) / 2;
  const cz = (b.z0 + b.z1) / 2;
  const rows: React.ReactNode[] = [];
  let k = 0;
  for (let x = b.x0 + 1.2; x < b.x1 - 0.6; x += 1.8) {
    rows.push(
      <mesh key={"s" + k} position={[x, heightAt(x, cz) + 0.1, cz]} receiveShadow>
        <boxGeometry args={[0.9, 0.2, b.z1 - b.z0 - 1.2]} />
        <meshStandardMaterial color="#5a3e28" roughness={1} />
      </mesh>,
    );
    for (let z = b.z0 + 1.2; z < b.z1 - 0.6; z += 1.3) {
      rows.push(
        <mesh key={"c" + k++} position={[x, heightAt(x, z) + 0.42, z]} castShadow>
          <sphereGeometry args={[0.36, 7, 6]} />
          <meshStandardMaterial color={k % 3 === 0 ? "#d98a2b" : "#4f8a34"} roughness={0.85} />
        </mesh>,
      );
    }
  }
  return <>{rows}</>;
}

function KneeBallGround() {
  const f = KNEEBALL_FIELD;
  const y = heightAt(f.x, f.z);
  const line = "#f2ead6";
  return (
    <group position={[f.x, y, f.z]} rotation={[0, f.rotation, 0]} name="kneeball-field">
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[f.w, f.d]} />
        <meshStandardMaterial color="#7f9a4e" roughness={1} />
      </mesh>
      {[
        [0, 0, f.w, 0.25, 0],
        [0, f.d / 2, f.w, 0.25, 0],
        [0, -f.d / 2, f.w, 0.25, 0],
        [f.w / 2, 0, 0.25, f.d, 0],
        [-f.w / 2, 0, 0.25, f.d, 0],
        [0, 0, 0.25, f.d, 0],
      ].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x!, 0.06, z!]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[w!, d!]} />
          <meshStandardMaterial color={line} roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.6, 4.85, 32]} />
        <meshStandardMaterial color={line} roughness={1} />
      </mesh>
      {KNEEBALL_BENCHES.map((b, i) => (
        <group key={i} position={[b.x - f.x, 0, b.z - f.z]}>
          <Box p={[0, 0.5, 0]} s={[3.2, 0.16, 0.6]} c={WOOD} />
          {[-1.3, 1.3].map((sx) => (
            <Box key={sx} p={[sx, 0.25, 0]} s={[0.16, 0.5, 0.5]} c={DARK_WOOD} />
          ))}
        </group>
      ))}
    </group>
  );
}

function Signpost() {
  const s = TOWN_SIGN;
  const y = heightAt(s.x, s.z);
  const tex = useMemo(() => {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#b98a52";
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = "#3a2412";
    g.font = "bold 64px Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(TOWN_NAME, 236, 66);
    g.beginPath();
    g.moveTo(440, 30);
    g.lineTo(490, 64);
    g.lineTo(440, 98);
    g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <group position={[s.x, y, s.z]} rotation={[0, s.yaw, 0]}>
      <Box p={[0, 1.4, 0]} s={[0.2, 2.8, 0.2]} c={DARK_WOOD} />
      <mesh position={[0, 2.3, 0.12]}>
        <boxGeometry args={[2.6, 0.65, 0.08]} />
        {tex ? <meshStandardMaterial map={tex} roughness={0.85} /> : <meshStandardMaterial color="#b98a52" />}
      </mesh>
    </group>
  );
}

export function NewTown() {
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = root.current;
    if (!g) return;
    // Hide the outside shells while indoors so the rooms show their own walls.
    g.visible = !live.house && !live.dungeon;
  });
  return (
    <group ref={root} name="new-town">
      <Paths />
      <StaticMerge>
        {TOWN_HOUSES.map((h) => (
          <HouseTint.Provider key={h.id} value={houseWallTint(h.id, h.wall, h.shape)}><House h={h} /></HouseTint.Provider>
        ))}
      </StaticMerge>
      {TOWN_WELLS.map((w, i) => (
        <Well key={i} x={w.x} z={w.z} />
      ))}
      {TOWN_TREES.map((t, i) => (
        <Tree key={i} x={t.x} z={t.z} s={t.s} />
      ))}
      {TOWN_FENCES.map((f, i) => (
        <Fence key={i} a={f} />
      ))}
      {TOWN_GARDENS.map((b, i) => (
        <Garden key={i} b={b} />
      ))}
      <KneeBallGround />
      <Signpost />
      <NewTownFolk />
    </group>
  );
}

export { NEW_TOWN };
