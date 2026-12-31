// NUM-231: shared building detail for the new town houses and the scattered Oakstead houses (Kal: "These houses
// don't seem built yet. Like the roofs and the walls and the windows."). Tile rows with real thickness on the
// roofs, timber frames and a stone base on the walls, and windows set into the wall with frames, sills and
// shutters. All procedural geometry, no new downloads. Detail is decoration only: no sizes, positions or
// collision change.
import { createContext, useContext, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { worldTex } from "./tex";

const WOOD = "#6b472a";
const DARK_WOOD = "#43301d";
const STONE_COLS = ["#9a938a", "#8a837a", "#a59e93", "#7d766d", "#948b7e"];

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

let TILE_MAT: THREE.MeshStandardMaterial | null = null;
export function tileMaterial() {
  if (!TILE_MAT) TILE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  return TILE_MAT;
}

const TILE_CACHE = new Map<string, THREE.BufferGeometry>();
/**
 * Tile rows lying on one roof slope. Built in the slope panel's own frame: the panel is a box
 * len (x) by thick (y) by slope (z), centred; +z runs down toward the eave. Each row is a course of
 * slightly uneven tiles with a raised butt edge, so the roof reads as laid tiles instead of a flat slab.
 */
export function tileCourses(len: number, slope: number, thick: number, color: string, seed = 1) {
  const key = `${len.toFixed(2)}:${slope.toFixed(2)}:${thick.toFixed(2)}:${color}:${seed}`;
  const hit = TILE_CACHE.get(key);
  if (hit) return hit;
  const parts: THREE.BufferGeometry[] = [];
  const base = new THREE.Color(color);
  // Brown and red roofs lean toward warm terracotta; blue and green slate keep their own colour.
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl, THREE.SRGBColorSpace);
  if ((hsl.h < 0.14 || hsl.h > 0.94) && hsl.s > 0.15) {
    base.setHSL(Math.max(0.035, Math.min(0.075, hsl.h)), Math.max(hsl.s, 0.48), Math.max(hsl.l, 0.4), THREE.SRGBColorSpace);
  } else {
    base.setHSL(hsl.h, hsl.s, Math.max(hsl.l, 0.38), THREE.SRGBColorSpace);
  }
  const r = rng(Math.round(len * 131 + slope * 57) + seed * 17);
  const rows = Math.max(3, Math.round(slope / 0.62));
  const step = slope / rows;
  const tileW = 0.9;
  const cols = Math.max(1, Math.round(len / tileW));
  const tw = len / cols;
  const top = thick / 2;
  const col = new THREE.Color();
  const paint = (g: THREE.BufferGeometry, c: THREE.Color) => {
    const n = g.getAttribute("position").count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    return g;
  };
  for (let row = 0; row < rows; row++) {
    // row 0 is at the ridge; rows step down toward +z
    const zTop = -slope / 2 + row * step;
    const zBot = zTop + step * 1.18; // overlap the next row
    const zc = (zTop + Math.min(zBot, slope / 2 + 0.04)) / 2;
    const zl = Math.min(zBot, slope / 2 + 0.04) - zTop;
    const lift = 0.035;
    const shift = row % 2 ? tw / 2 : 0;
    for (let k = -1; k <= cols; k++) {
      const x0 = -len / 2 + k * tw + shift;
      const xa = Math.max(-len / 2, x0);
      const xb = Math.min(len / 2, x0 + tw);
      if (xb - xa < 0.08) continue;
      const g = new THREE.BoxGeometry(xb - xa - 0.025, 0.07, zl);
      g.translate((xa + xb) / 2, top + lift, zc);
      const v = (r() - 0.5) * 0.16;
      col.copy(base).offsetHSL((r() - 0.5) * 0.02, (r() - 0.5) * 0.06, v);
      parts.push(paint(g.index ? g.toNonIndexed() : g, col.clone()));
    }
    // darker shadow line under the butt edge of this row
    const zb = Math.min(zBot, slope / 2 + 0.04);
    const lip = new THREE.BoxGeometry(len, 0.1, 0.05);
    lip.translate(0, top + lift + 0.005, zb - 0.025);
    parts.push(paint(lip.index ? lip.toNonIndexed() : lip, base.clone().multiplyScalar(0.78)));
  }
  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  // BoxGeometry already has correct flat normals for every tile face.
  TILE_CACHE.set(key, merged);
  return merged;
}

/** Tile rows on a roof slope panel (same frame as the panel mesh). */
export function SlopeTiles({ len, slope, thick = 0.28, color, seed = 1 }: { len: number; slope: number; thick?: number; color: string; seed?: number }) {
  const geo = useMemo(() => tileCourses(len, slope, thick, color, seed), [len, slope, thick, color, seed]);
  return (
    <mesh geometry={geo} material={tileMaterial()} rotation={[0, seed === 2 ? Math.PI : 0, 0]} receiveShadow />
  );
}

/**
 * Timber frame and stone base course on a rectangular wall block centred at the origin.
 * w along x, d along z, wall from y=0 to y=h.
 */
export function TimberFrame({ w, d, h, base = 0.95 }: { w: number; d: number; h: number; base?: number; mid?: boolean; skip?: string }) {
  const post = 0.3;
  const out = 0.05;
  const beamY0 = Math.min(base, h - 0.6);
  const stones: React.ReactNode[] = [];
  const r = rng(Math.round(w * 71 + d * 37 + h * 13));
  let n = 0;
  const faces: { axis: "x" | "z"; s: number; len: number }[] = [
    { axis: "z", s: 1, len: w },
    { axis: "z", s: -1, len: w },
    { axis: "x", s: 1, len: d },
    { axis: "x", s: -1, len: d },
  ];
  for (const f of faces) {
    const count = Math.max(2, Math.round(f.len / 0.85));
    const sw = f.len / count;
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < count; i++) {
        const t = -f.len / 2 + (i + 0.5) * sw + (row ? sw * 0.0 : 0);
        const y = 0.2 + row * 0.29 + (r() - 0.5) * 0.025;
        const hh = 0.25 + r() * 0.025;
        const c = STONE_COLS[Math.floor(r() * STONE_COLS.length)]!;
        const depth = 0.19 + r() * 0.04;
        const p: [number, number, number] = f.axis === "z" ? [t, y, f.s * (d / 2 + depth / 2 - 0.02)] : [f.s * (w / 2 + depth / 2 - 0.02), y, t];
        const s: [number, number, number] = f.axis === "z" ? [sw - 0.06, hh, depth] : [depth, hh, sw - 0.06];
        stones.push(
          <mesh key={`s${n++}`} position={p} rotation={[0, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={s} />
            <meshStandardMaterial color={c} roughness={0.96} />
          </mesh>,
        );
      }
    }
  }
  return (
    <group>
      {stones}
      {/* stone cap course on top of the base */}
      <mesh position={[0, beamY0 - 0.02, 0]} receiveShadow>
        <boxGeometry args={[w + 0.16, 0.1, d + 0.16]} />
        <meshStandardMaterial color="#7f786e" roughness={0.95} />
      </mesh>
      {/* corner posts */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`p${sx}${sz}`} position={[sx * (w / 2 + out - post / 2 + 0.02), (beamY0 + h) / 2, sz * (d / 2 + out - post / 2 + 0.02)]} castShadow>
            <boxGeometry args={[post, h - beamY0 + 0.05, post]} />
            <meshStandardMaterial color={DARK_WOOD} roughness={0.85} />
          </mesh>
        )),
      )}
      {/* sill beam above the stone base and top plate under the eaves, all round */}
      {[beamY0 + 0.1, h - 0.14].map((y, i) => (
        <group key={`b${i}`}>
          {[1, -1].map((s) => (
            <mesh key={`z${s}`} position={[0, y, s * (d / 2 + out)]} castShadow>
              <boxGeometry args={[w + 0.14, 0.22, 0.12]} />
              <meshStandardMaterial color={WOOD} roughness={0.85} />
            </mesh>
          ))}
          {[1, -1].map((s) => (
            <mesh key={`x${s}`} position={[s * (w / 2 + out), y, 0]} castShadow>
              <boxGeometry args={[0.12, 0.22, d + 0.14]} />
              <meshStandardMaterial color={WOOD} roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}
      {/* upright studs spaced along every face */}
      {faces.map((f, fi) => {
        const count = Math.max(1, Math.round(f.len / 3.2) - 1);
        return Array.from({ length: count }, (_, i) => {
          const t = -f.len / 2 + ((i + 1) * f.len) / (count + 1);
          const p: [number, number, number] = f.axis === "z" ? [t, (beamY0 + h) / 2, f.s * (d / 2 + out - 0.01)] : [f.s * (w / 2 + out - 0.01), (beamY0 + h) / 2, t];
          const s: [number, number, number] = f.axis === "z" ? [0.2, h - beamY0 - 0.1, 0.1] : [0.1, h - beamY0 - 0.1, 0.2];
          return (
            <mesh key={`u${fi}-${i}`} position={p} castShadow>
              <boxGeometry args={s} />
              <meshStandardMaterial color={WOOD} roughness={0.85} />
            </mesh>
          );
        });
      })}
    </group>
  );
}

/** NUM-231: varied plaster colours per house; barns keep their own red boards. */
const WALL_COLORS = ["#f0d9a8", "#e8b98f", "#d9dfc0", "#efcfb8", "#cfe0dc", "#f1e6c8", "#e5c7a0", "#d8cfe0"];
export const HouseTint = createContext<string | null>(null);
export function houseWallTint(id: string, original: string, shape?: string): string {
  if (shape === "barn") return original;
  if (["nt-sage", "nt-blue", "nt-rose", "nt-gold", "nt-lilac"].includes(id)) return original;
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const order = ["nt-lshape", "nt-tall", "nt-long", "nt-tower", "nt-porch", "nt-barn", "nt-wide", "nt-cross",
    "os-gate", "os-pair-a", "os-pair-b", "os-north", "os-east", "os-yard-a", "os-yard-b", "os-yard-c", "os-high", "os-pond"];
  const i = order.indexOf(id);
  return WALL_COLORS[(i >= 0 ? i : h) % WALL_COLORS.length]!;
}

/** Plaster material with the shared plaster texture (falls back to plain colour without a DOM). */
export function PlasterMaterial({ color }: { color: string }) {
  const tint = useContext(HouseTint);
  const map = worldTex("/game/world/plaster.jpg", 2.4, 1.8);
  return <meshStandardMaterial color={tint ?? color} map={map ?? undefined} roughness={0.92} />;
}

/**
 * Window set into the wall: dark recess, wooden frame standing proud, stone sill, cross mullions,
 * warm glass, and shutters on some windows. Local +z faces out of the wall.
 */
export function KitWindow({ p, ry = 0, w = 1.3, h = 1.5, shutters = false, shutter = "#4f6a3c" }: { p: [number, number, number]; ry?: number; w?: number; h?: number; shutters?: boolean; shutter?: string }) {
  const f = 0.13;
  return (
    <group position={p} rotation={[0, ry, 0]}>
      {/* shallow back of the window recess, kept behind the glass */}
      <mesh position={[0, 0, -0.03]}>
        <boxGeometry args={[w + 0.04, h + 0.04, 0.06]} />
        <meshStandardMaterial color="#5a4028" roughness={0.9} />
      </mesh>
      {/* warm glass in front of the recess and behind the front edge of the frame */}
      <mesh position={[0, 0, 0.045]}>
        <boxGeometry args={[w + 0.02, h + 0.02, 0.04]} />
        <meshStandardMaterial color="#ffe3a0" emissive="#f0b44e" emissiveIntensity={0.65} roughness={0.3} />
      </mesh>
      {/* soft diagonal reflections on the glass */}
      {[[-1, 1], [1, -1]].flatMap(([sx, sy]) => [0, 1].map((k) => (
        <mesh key={("gl" + sx + "-" + k)} position={[sx! * w * 0.25 + (k ? w * 0.08 : 0), sy! * h * 0.25, 0.068]} rotation={[0, 0, -0.65]}>
          <planeGeometry args={[k ? 0.035 : 0.07, Math.min(w, h) * 0.32]} />
          <meshStandardMaterial color="#fff4d2" emissive="#ffe8b0" emissiveIntensity={0.75} roughness={0.3} side={THREE.DoubleSide} />
        </mesh>
      )))}
      {/* frame: two jambs, head and sill rail */}
      {[-1, 1].map((s) => (
        <mesh key={`j${s}`} position={[s * (w / 2 + f / 2), 0, 0.05]} castShadow>
          <boxGeometry args={[f, h + f * 2, 0.16]} />
          <meshStandardMaterial color={DARK_WOOD} roughness={0.82} />
        </mesh>
      ))}
      <mesh position={[0, h / 2 + f / 2, 0.05]} castShadow>
        <boxGeometry args={[w + f * 2 + 0.08, f, 0.16]} />
        <meshStandardMaterial color={DARK_WOOD} roughness={0.82} />
      </mesh>
      <mesh position={[0, -h / 2 - f / 2, 0.05]} castShadow>
        <boxGeometry args={[w + f * 2 + 0.08, f, 0.16]} />
        <meshStandardMaterial color={DARK_WOOD} roughness={0.82} />
      </mesh>
      {/* stone sill sticking out */}
      <mesh position={[0, -h / 2 - f - 0.05, 0.1]} castShadow receiveShadow>
        <boxGeometry args={[w + f * 2 + 0.3, 0.1, 0.3]} />
        <meshStandardMaterial color="#a39c90" roughness={0.95} />
      </mesh>
      {/* cross mullions */}
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[0.06, h, 0.07]} />
        <meshStandardMaterial color={WOOD} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[w, 0.06, 0.07]} />
        <meshStandardMaterial color={WOOD} roughness={0.8} />
      </mesh>
      {shutters
        ? [-1, 1].map((s) => (
            <group key={`sh${s}`} position={[s * (w / 2 + f + w * 0.2), 0, 0.07]} rotation={[0, s * 0.25, 0]}>
              <mesh castShadow>
                <boxGeometry args={[w * 0.38, h + 0.06, 0.06]} />
                <meshStandardMaterial color={shutter} roughness={0.85} />
              </mesh>
              {[-0.28, 0.28].map((u) => (
                <mesh key={u} position={[0, u * h, 0.035]}>
                  <boxGeometry args={[w * 0.32, 0.05, 0.02]} />
                  <meshStandardMaterial color="#2e2a26" roughness={0.7} />
                </mesh>
              ))}
            </group>
          ))
        : null}
    </group>
  );
}

/** Plank lines and iron straps laid on a door leaf (leaf centred, local +z out). */
export function DoorPlanks({ w, h, z = 0.065 }: { w: number; h: number; z?: number }) {
  const n = Math.max(3, Math.round(w / 0.28));
  return (
    <group>
      {Array.from({ length: n - 1 }, (_, i) => (
        <mesh key={i} position={[-w / 2 + ((i + 1) * w) / n, h / 2, z]}>
          <boxGeometry args={[0.025, h - 0.04, 0.012]} />
          <meshStandardMaterial color="#2e1d10" roughness={0.9} />
        </mesh>
      ))}
      {[0.28, 0.74].map((u) => (
        <mesh key={u} position={[0, h * u, z]}>
          <boxGeometry args={[w - 0.06, 0.07, 0.015]} />
          <meshStandardMaterial color="#2a2a2c" roughness={0.6} metalness={0.4} />
        </mesh>
      ))}
    </group>
  );
}
