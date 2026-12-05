// Run 389 GROW: sleeping plants, the living arch at the quiet crack, and the short grow burst.
// Low-poly on purpose (a handful of tubes and leaves, no point lights) so it stays iPad-safe.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { live } from "./live";
import { heightAt, treeSolids } from "./field";
import { useGame } from "../store";
import { autoAssignC } from "../cButtons";
import { grantMagic, hasMagic, knowsSkill, teachSkill } from "../skills";
import { sfx } from "../audio";
import { setExtraLadders } from "./climb";
import { lamb } from "./mats";
import {
  GROW_SITES,
  GROW_WALL_THICK,
  archCrossBars,
  archLeafSpots,
  archTrunks,
  archVinePoints,
  groveWayOpen,
  growProgress,
  growWallBoxes,
  growWallClimbable,
  growWallLadders,
  nearestGrowSite,
  siteGrown,
  siteWakeU,
  thicketSolids,
  wallVineH,
  canTeachGrowAt,
} from "./growRules";

function lerpHex(a: number, b: number, u: number) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(ar + (br - ar) * u);
  const g = Math.round(ag + (bg - ag) * u);
  const bl = Math.round(ab + (bb - ab) * u);
  return (r << 16) | (g << 8) | bl;
}

function VineSeg({
  a,
  b,
  r,
  color,
}: {
  a: { x: number; y: number; z: number };
  b: { x: number; y: number; z: number };
  r: number;
  color: string;
}) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const h = Math.hypot(dx, dy, dz) || 0.01;
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
  return (
    <mesh position={[(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]} quaternion={quat} castShadow>
      <cylinderGeometry args={[r * 0.75, r, h, 6]} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

function StemArch({ u }: { u: number }) {
  const color = "#" + lerpHex(0x6a4a28, 0x2a6a32, u).toString(16).padStart(6, "0");
  const leaf = "#" + lerpHex(0x5a4030, 0x3a8a38, u).toString(16).padStart(6, "0");
  const flower = "#" + lerpHex(0x5a4030, 0xe8c8d8, Math.max(0, u - 0.45) / 0.55).toString(16).padStart(6, "0");
  const pts = archVinePoints(u, 9);
  const trunks = archTrunks(u);
  const bars = archCrossBars(u);
  const spots = archLeafSpots(u);
  return (
    <group>
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.48, 0.62, 0.2, 7]} />
        <meshLambertMaterial color={u > 0.4 ? "#3a6a32" : "#6a4a28"} />
      </mesh>
      {trunks.map((s, i) => (
        <mesh key={`t${i}`} position={[s.x, s.y, s.z]} rotation={[0, 0, s.rz]} castShadow>
          <cylinderGeometry args={[s.r * 0.72, s.r, s.h, 6]} />
          <meshLambertMaterial color={color} />
        </mesh>
      ))}
      {pts.slice(0, -1).map((a, i) => (
        <VineSeg key={`v${i}`} a={a} b={pts[i + 1]!} r={0.075} color={color} />
      ))}
      {bars.map((s, i) => (
        <mesh key={`c${i}`} position={[s.x, s.y, s.z]} rotation={[0, 0, s.rz]} castShadow>
          <cylinderGeometry args={[s.r * 0.8, s.r, s.h, 6]} />
          <meshLambertMaterial color={color} />
        </mesh>
      ))}
      {spots.map((L, i) => (
        <mesh
          key={`s${i}`}
          position={[L.x, L.y, L.z]}
          rotation={L.kind === "leaf" ? [0.4, i * 0.7, 0.25] : [0, 0, 0]}
          scale={L.kind === "leaf" ? [L.s * 1.35, L.s * 0.45, L.s] : [L.s, L.s, L.s]}
        >
          <sphereGeometry args={[1, 6, 5]} />
          <meshLambertMaterial color={L.kind === "leaf" ? leaf : flower} />
        </mesh>
      ))}
    </group>
  );
}

function StemBloom({ u }: { u: number }) {
  const stem = u > 0.15 ? "#2a6a32" : "#6a4a28";
  const leaf = u > 0.25 ? "#3a8a38" : "#5a4030";
  const bud = u > 0.45 ? "#e8a0c0" : "#6a4a28";
  const h = 0.55 + u * 1.45;
  return (
    <group>
      <mesh position={[0, 0.16, 0]} castShadow>
        <sphereGeometry args={[0.28 + u * 0.06, 7, 6]} />
        <meshLambertMaterial color={stem} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={`st${i}`} position={[Math.sin(i * 2.1) * 0.08, h * (0.42 + i * 0.04), Math.cos(i * 2.1) * 0.08]} rotation={[0.12 * (i - 1), 0, 0.16 * (i - 1)]} castShadow>
          <cylinderGeometry args={[0.035, 0.07, h * (0.85 - i * 0.08), 6]} />
          <meshLambertMaterial color={stem} />
        </mesh>
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={`lf${i}`}
          position={[Math.sin(i * 1.15) * (0.22 + u * 0.28), 0.45 + u * 0.7 + (i % 3) * 0.16, Math.cos(i * 1.15) * (0.22 + u * 0.28)]}
          rotation={[0.5, i, 0.2]}
          scale={[0.16 + u * 0.12, 0.07 + u * 0.05, 0.12 + u * 0.1]}
        >
          <sphereGeometry args={[1, 6, 5]} />
          <meshLambertMaterial color={leaf} />
        </mesh>
      ))}
      <mesh position={[0, h + 0.08, 0]} scale={0.14 + u * 0.2}>
        <sphereGeometry args={[1, 6, 5]} />
        <meshLambertMaterial color={bud} />
      </mesh>
      {u > 0.5
        ? [-0.12, 0.12].map((x, i) => (
            <mesh key={`b${i}`} position={[x, h + 0.02, 0.08]} scale={0.1 + u * 0.1}>
              <sphereGeometry args={[1, 6, 5]} />
              <meshLambertMaterial color={bud} />
            </mesh>
          ))
        : null}
    </group>
  );
}

function CastMotes() {
  const g = useRef<THREE.Group>(null);
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  useFrame(({ clock }) => {
    const c = live.growCast;
    if (!g.current) return;
    g.current.visible = Boolean(c);
    if (!c) return;
    const u = growProgress(c.t);
    const fade = c.t > 1.2 ? Math.max(0, 1 - (c.t - 1.2) / 0.4) : 1;
    g.current.position.set(c.x, c.y + 0.4 + u * 0.6, c.z);
    const t = clock.elapsedTime;
    g.current.children.forEach((ch, i) => {
      const a = t * 2.2 + i * 0.9;
      ch.position.set(Math.cos(a) * (0.4 + u * 0.7), (i % 5) * 0.22 + Math.sin(t * 3 + i) * 0.12, Math.sin(a) * (0.4 + u * 0.7));
    });
    for (const m of mats.current) m.opacity = 0.85 * fade;
  });
  return (
    <group ref={g} visible={false}>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.07 + (i % 3) * 0.02, 6, 5]} />
          <meshBasicMaterial
            ref={(m) => {
              if (m) mats.current[i] = m;
            }}
            color={i % 2 ? "#b8f06a" : "#e8f0a0"}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
}



function h2(a: number, b: number) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const STONE_TANS = ["#b59a76", "#a88868", "#c4a888", "#9a7d5a", "#b8a07c", "#8e7350", "#c0aa86", "#a08462"];

type Stone = { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; c: string };

function courseStones(half: number, h: number): Stone[] {
  const out: Stone[] = [];
  const rowH = 0.46;
  const rows = Math.max(8, Math.ceil((h - 0.35) / rowH));
  for (let r = 0; r < rows; r++) {
    const y = 0.32 + r * rowH;
    const stagger = (r % 2) * 0.38;
    let x = -half + 0.08 + stagger * 0.2;
    let k = 0;
    while (x < half - 0.1) {
      const u = h2(r * 13.7 + k, half + r);
      const v = h2(k * 8.1, r * 3.9);
      const w = Math.min(1.15, 0.58 + u * 0.62);
      const right = Math.min(x + w, half - 0.06);
      const sx = Math.max(0.34, right - x - 0.055);
      const sy = rowH - 0.055 - v * 0.05;
      const sz = 0.68 + u * 0.2;
      const cx = (x + right) / 2;
      if (cx + sx / 2 <= half - 0.02) {
        out.push({
          x: cx,
          y: y + (v - 0.5) * 0.03,
          z: (u - 0.5) * 0.07,
          sx,
          sy,
          sz,
          ry: (u - 0.5) * 0.04,
          c: STONE_TANS[(r * 5 + k) % STONE_TANS.length]!,
        });
      }
      x = right + 0.05;
      k++;
    }
  }
  // cap stones, slightly jutting
  let x = -half + 0.1;
  let k = 0;
  while (x < half - 0.08) {
    const u = h2(90 + k, half);
    const w = 0.62 + u * 0.5;
    const right = Math.min(x + w, half - 0.04);
    out.push({
      x: (x + right) / 2,
      y: h - 0.16,
      z: 0.08,
      sx: Math.max(0.4, right - x - 0.04),
      sy: 0.28 + u * 0.08,
      sz: 0.95 + u * 0.12,
      ry: (u - 0.5) * 0.05,
      c: STONE_TANS[(k + 2) % STONE_TANS.length]!,
    });
    x = right + 0.04;
    k++;
  }
  // plinth / footing
  x = -half + 0.06;
  k = 0;
  while (x < half - 0.05) {
    const u = h2(4 + k, 2);
    const w = 0.9 + u * 0.5;
    const right = Math.min(x + w, half - 0.03);
    out.push({
      x: (x + right) / 2,
      y: 0.16,
      z: 0.06,
      sx: Math.max(0.5, right - x - 0.04),
      sy: 0.34,
      sz: 0.98,
      ry: 0,
      c: STONE_TANS[(k + 4) % STONE_TANS.length]!,
    });
    x = right + 0.04;
    k++;
  }
  return out;
}

function StoneCourses({ half, h }: { half: number; h: number }) {
  const stones = useMemo(() => courseStones(half, h), [half, h]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    stones.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.ry, 0);
      dummy.scale.set(b.sx, b.sy, b.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.set(b.c));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [stones]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, stones.length]} castShadow receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

function WallCracks({ half, h }: { half: number; h: number }) {
  const cracks = useMemo(() => {
    const out: { x: number; y: number; z: number; sx: number; sy: number; rz: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const u = h2(i + 2, half);
      out.push({
        x: (u - 0.5) * half * 1.5,
        y: 1.1 + h2(i, 9) * (h - 2.2),
        z: 0.4,
        sx: 0.03 + u * 0.02,
        sy: 0.55 + h2(i, 3) * 0.9,
        rz: (u - 0.5) * 0.4,
      });
    }
    return out;
  }, [half, h]);
  return (
    <group>
      {cracks.map((c, i) => (
        <mesh key={i} position={[c.x, c.y, c.z]} rotation={[0, 0, c.rz]}>
          <boxGeometry args={[c.sx, c.sy, 0.08]} />
          <meshLambertMaterial color="#5a4636" />
        </mesh>
      ))}
    </group>
  );
}

function WallMoss({ half, h }: { half: number; h: number }) {
  const bits = useMemo(() => {
    const out: { x: number; y: number; z: number; sx: number; sy: number; sz: number; c: string }[] = [];
    for (let i = 0; i < 14; i++) {
      const u = h2(i, 1.7);
      out.push({
        x: (u - 0.5) * half * 1.85,
        y: 0.18 + h2(i, 4) * 0.28,
        z: 0.5,
        sx: 0.22 + u * 0.28,
        sy: 0.08 + h2(i, 8) * 0.08,
        sz: 0.16,
        c: i % 2 ? "#3a6a38" : "#2d5430",
      });
    }
    for (let i = 0; i < 12; i++) {
      const u = h2(i + 20, 2.2);
      out.push({
        x: (u - 0.5) * half * 1.8,
        y: h - 0.08 + h2(i, 5) * 0.1,
        z: 0.42,
        sx: 0.18 + u * 0.22,
        sy: 0.1 + h2(i, 6) * 0.1,
        sz: 0.14,
        c: i % 3 ? "#4a7a3c" : "#2f5a32",
      });
    }
    return out;
  }, [half, h]);
  return (
    <group>
      {bits.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]} rotation={[0.2, i, 0.1]}>
          <boxGeometry args={[b.sx, b.sy, b.sz]} />
          <meshLambertMaterial color={b.c} />
        </mesh>
      ))}
      {/* Short grass tufts on the cap */}
      {[-0.8, -0.2, 0.35, 0.9, 1.5, -1.4].map((x, i) => (
        <mesh key={`g${i}`} position={[x * (half / 2.2), h + 0.08, 0.1]} rotation={[0.15, 0, (i - 2) * 0.12]}>
          <boxGeometry args={[0.05, 0.22 + (i % 3) * 0.06, 0.04]} />
          <meshLambertMaterial color={i % 2 ? "#4a8a3c" : "#2e6a32"} />
        </mesh>
      ))}
    </group>
  );
}

function IvyPatches({ half, h }: { half: number; h: number }) {
  const patches = useMemo(() => {
    const out: { x: number; y: number; leaves: { dx: number; dy: number; dz: number; s: number; c: string }[] }[] = [];
    const roots = [
      { x: -half * 0.72, y: 1.1 },
      { x: half * 0.55, y: 0.7 },
      { x: -half * 0.2, y: 2.4 },
      { x: half * 0.15, y: 4.6 },
    ];
    for (const r of roots) {
      const leaves = [];
      for (let i = 0; i < 8; i++) {
        const u = h2(r.x + i, r.y);
        leaves.push({
          dx: Math.sin(i * 1.3) * 0.22,
          dy: i * 0.16 + u * 0.06,
          dz: 0.08,
          s: 0.1 + u * 0.08,
          c: i % 2 ? "#3a7a3c" : "#2a5a30",
        });
      }
      out.push({ x: r.x, y: r.y, leaves });
    }
    return out;
  }, [half, h]);
  return (
    <group>
      {patches.map((p, i) => (
        <group key={i} position={[p.x, p.y, 0.46]}>
          <mesh position={[0, p.leaves.length * 0.08, 0]} rotation={[0.1, 0, (i - 1) * 0.08]}>
            <cylinderGeometry args={[0.02, 0.035, p.leaves.length * 0.18, 5]} />
            <meshLambertMaterial color="#2a5a2c" />
          </mesh>
          {p.leaves.map((L, k) => (
            <mesh key={k} position={[L.dx, L.dy, L.dz]} rotation={[0.5, i + k, 0.25]} scale={[L.s * 1.4, L.s * 0.45, L.s]}>
              <sphereGeometry args={[1, 5, 4]} />
              <meshLambertMaterial color={L.c} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/** Wilted stubs at the foot, then a long vine that races up the wall as Grow wakes it. */
function GrowWallVine({ u, h }: { u: number; h: number }) {
  const reach = wallVineH(u, h);
  const stem = u > 0.1 ? "#2a5e30" : "#6a4a28";
  const leafA = u > 0.12 ? "#3c8a42" : "#5a4030";
  const leafB = u > 0.12 ? "#2a6230" : "#4a3828";
  const lanes = [-1.05, -0.52, 0.02, 0.58, 1.08];
  const stubs = useMemo(() => {
    return [-1.15, -0.55, 0.05, 0.6, 1.15].map((x, i) => {
      const a = { x: x * 0.9, y: 0.08, z: 0.02 };
      const b = { x: x * 0.9 + (i - 2) * 0.08, y: 0.38 + (i % 2) * 0.12, z: 0.05 };
      const c = { x: b.x + (i - 2) * 0.06, y: b.y + 0.22, z: 0.04 };
      return [a, b, c] as const;
    });
  }, []);
  const stems = useMemo(() => {
    if (reach < 0.2) return [] as { x: number; y: number; z: number }[][];
    return lanes.map((lane, i) => {
      const n = 11;
      const pts: { x: number; y: number; z: number }[] = [];
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const y = t * reach;
        const wrap = Math.sin(y * 1.05 + i * 1.6) * (0.16 + t * 0.14);
        const twist = Math.sin(y * 2.4 + i * 0.9) * 0.07;
        // Stems lean slightly toward the middle as they climb, so they read as wrapping.
        const mid = lane * (1 - t * 0.22);
        pts.push({
          x: mid + wrap + twist,
          y,
          z: 0.03 + Math.sin(y * 0.85 + i) * 0.07 + t * 0.03,
        });
      }
      return pts;
    });
  }, [reach]);
  const tendrils = useMemo(() => {
    if (u < 0.22 || reach < 1.2) return [] as { a: { x: number; y: number; z: number }; b: { x: number; y: number; z: number } }[];
    const out: { a: { x: number; y: number; z: number }; b: { x: number; y: number; z: number } }[] = [];
    stems.forEach((pts, i) => {
      for (const t of [0.35, 0.62, 0.82]) {
        const idx = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
        const p = pts[idx];
        if (!p || p.y > reach - 0.2) continue;
        const side = i % 2 ? 1 : -1;
        out.push({
          a: p,
          b: { x: p.x + side * (0.28 + (i % 3) * 0.08), y: p.y + 0.18, z: p.z + 0.06 },
        });
      }
    });
    return out;
  }, [stems, u, reach]);
  return (
    <group position={[0, 0, GROW_WALL_THICK + 0.14]}>
      {stubs.map((pts, i) => (
        <group key={`st${i}`}>
          <VineSeg a={pts[0]} b={pts[1]} r={0.045} color={u > 0.12 ? stem : "#6a4a28"} />
          <VineSeg a={pts[1]} b={pts[2]} r={0.03} color={u > 0.12 ? stem : "#6a4a28"} />
        </group>
      ))}
      {stems.map((pts, i) => (
        <group key={`vn${i}`}>
          {pts.slice(0, -1).map((a, k) => {
            const t = k / Math.max(1, pts.length - 1);
            const r = 0.13 * (1 - t * 0.62) + 0.04;
            return <VineSeg key={k} a={a} b={pts[k + 1]!} r={r} color={stem} />;
          })}
          {u > 0.08
            ? pts.filter((p, k) => k > 0 && p.y < reach - 0.12).flatMap((p, k) => {
                const leaves = [];
                const n = 2 + (k % 2);
                for (let j = 0; j < n; j++) {
                  const ang = k * 1.7 + j * 2.1 + i;
                  leaves.push(
                    <mesh
                      key={`lf${i}-${k}-${j}`}
                      position={[p.x + Math.sin(ang) * 0.16, p.y + 0.02, p.z + 0.06 + Math.cos(ang) * 0.04]}
                      rotation={[0.7, ang, 0.35]}
                      scale={[0.13 + (j % 2) * 0.05, 0.05, 0.09 + (k % 3) * 0.03]}
                    >
                      <sphereGeometry args={[1, 5, 4]} />
                      <meshLambertMaterial color={(k + j) % 2 ? leafA : leafB} />
                    </mesh>,
                  );
                }
                return leaves;
              })
            : null}
        </group>
      ))}
      {tendrils.map((t, i) => (
        <VineSeg key={`td${i}`} a={t.a} b={t.b} r={0.028} color={stem} />
      ))}
    </group>
  );
}


function postStones(side: number, half: number, h: number): Stone[] {
  const out: Stone[] = [];
  const x0 = side * (half - 0.12);
  const rowH = 0.46;
  const rows = Math.max(8, Math.ceil((h - 0.2) / rowH));
  for (let r = 0; r < rows; r++) {
    const u = h2(r + 3, side + half);
    const v = h2(r * 5, side);
    out.push({
      x: x0 + (u - 0.5) * 0.04,
      y: 0.28 + r * rowH,
      z: (v - 0.5) * 0.06,
      sx: 0.42 + u * 0.08,
      sy: rowH - 0.05 - v * 0.03,
      sz: 1.05 + u * 0.1,
      ry: (u - 0.5) * 0.05,
      c: STONE_TANS[(r + (side > 0 ? 3 : 0)) % STONE_TANS.length]!,
    });
  }
  // cap
  out.push({
    x: x0,
    y: h - 0.12,
    z: 0.06,
    sx: 0.5,
    sy: 0.26,
    sz: 1.12,
    ry: 0,
    c: STONE_TANS[side > 0 ? 2 : 5]!,
  });
  return out;
}

function StonePosts({ half, h }: { half: number; h: number }) {
  const stones = useMemo(() => [...postStones(-1, half, h), ...postStones(1, half, h)], [half, h]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    stones.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.ry, 0);
      dummy.scale.set(b.sx, b.sy, b.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.set(b.c));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [stones]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, stones.length]} castShadow receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

function GrowWall({ u, half, h }: { u: number; half: number; h: number }) {
  return (
    <group>
      <mesh position={[0, h * 0.48, -0.12]} receiveShadow>
        <boxGeometry args={[half * 2.02, h * 0.98, 0.45]} />
        {lamb("#7a6550", { kind: "stone" })}
      </mesh>
      <StoneCourses half={half} h={h} />
      <WallCracks half={half} h={h} />
      <StonePosts half={half} h={h} />
      <WallMoss half={half} h={h} />
      <IvyPatches half={half} h={h} />
      <GrowWallVine u={u} h={h} />
    </group>
  );
}

function teachGrowOnce() {
  if (knowsSkill("grow")) return;
  if (!hasMagic()) grantMagic();
  teachSkill("grow");
  autoAssignC("grow");
  live.mp = 1;
  live.banner = "You learned Grow! When the green meter is full, press 🌱 near a sleeping plant.";
  live.bannerMs = 5200;
  sfx.secretFound();
}

export function GrowMagic() {
  const quests = useGame((s) => s.quests);
  const [, bump] = useState(0);
  const wallOn = useRef(false);
  const ys = GROW_SITES.map((s) => heightAt(s.x, s.z));
  useEffect(() => () => {
    treeSolids.delete("grow-grove");
    setExtraLadders("grow-wall", []);
  }, []);
  useFrame(() => {
    const q = useGame.getState().quests;
    const u = siteWakeU(GROW_SITES[0]!, q, live.growCast);
    treeSolids.set("grow-grove", thicketSolids(u));
    const climbOn = growWallClimbable(q, live.growCast);
    if (climbOn !== wallOn.current) {
      wallOn.current = climbOn;
      setExtraLadders("grow-wall", climbOn ? growWallLadders() : []);
    }
    if (live.growCast) bump((n) => n + 1);
    if (live.house || live.talking || live.cine || live.paused) return;
    const near = nearestGrowSite(live.x, live.z, 5.2);
    if (!near) return;
    const woke = siteGrown(q, near.id) || (live.growCast?.id === near.id && growProgress(live.growCast.t) >= 1);
    if (!knowsSkill("grow") && !woke) {
      // Run 406 TEACH_REACH: teach only within cast reach, so the first press right after learning works.
      if (canTeachGrowAt(live.x, live.z)) teachGrowOnce();
      else live.hint = live.hint || "Something sleeps here. Walk up close.";
      return;
    }
    if (woke) {
      if (near.id === "grove-arch" && groveWayOpen(q, live.growCast)) {
        live.hint = live.hint || "The way is open.";
      } else if (near.kind === "wall") {
        live.hint = live.hint || "The vine is thick enough to climb.";
      }
      return;
    }
    if ((live.mp ?? 0) < 1 - 1e-6) live.hint = live.hint || "The green meter is still filling.";
    else if (near.kind === "wall") live.hint = live.hint || "A tall wall. Use Grow when the green meter is full.";
    else live.hint = live.hint || "A sleeping plant. Use Grow when the green meter is full.";
  });
  return (
    <group>
      {GROW_SITES.map((site, i) => {
        const u = siteWakeU(site, quests, live.growCast);
        const wilted = u < 0.04;
        // Keep a slumped plant visible even at 0 so the sleeping thicket reads before the first cast.
        const showU = wilted ? 0 : u;
        return (
          <group key={site.id} position={[site.x, ys[i] ?? 0, site.z]} rotation={[0, site.yaw, 0]}>
            {site.kind === "arch" ? <StemArch u={showU} /> : site.kind === "wall" ? <GrowWall u={showU} half={site.half} h={site.h} /> : <StemBloom u={showU} />}
          </group>
        );
      })}
      <CastMotes />
    </group>
  );
}
