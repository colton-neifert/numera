import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { fieldRockMaterial, rockGeo } from "./rockMat";
import { StaticMerge } from "./staticMerge";
import { lamb } from "./mats";
import { live } from "./live";
import { N64Sign, N64Well } from "./actors";
import { OAK_FIRE, OAK_HILL, OAK_SIGN, OAK_SKIRT, OAK_STAIRS, OAK_TERRACES, OAK_WALLS, OAK_WELL } from "./oakHill";

/**
 * Run 471 OAK_HILL art (Payton t1383u): the village hill's rock-faced terrace edges, wooden stairs, well, fire pit and
 * sign. Shapes come from oakHill.ts; this file only draws. Rocks are instanced-style static merges (a few draws), the
 * fire is the only live part.
 */
function h(i: number, k: number) {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

type Rock = { p: [number, number, number]; s: [number, number, number]; r: number; v: number };

function terraceRocks(): Rock[] {
  // Run 475: the old front rows hid the stone walls. Now only a few boulders sit at the foot of each wall, a pair
  // beside each stair, a scatter at the foot of the side walls (where they show) and a small row along the back cut.
  const out: Rock[] = [];
  OAK_TERRACES.forEach((t, ti) => {
    const st = OAK_STAIRS[ti]!;
    const top = heightAt(t.x, (t.z0 + t.z1) / 2);
    const foot = OAK_SKIRT + 0.15;
    let n = 0;
    const put = (x: number, z: number, big: number, sink = 0.38) => {
      const s = big * (0.85 + h(ti * 50 + n, 1) * 0.4);
      const g = heightAt(x, z);
      out.push({ p: [x, g - s * sink, z], s: [s * 1.25, s * (0.7 + h(ti * 50 + n, 2) * 0.4), s], r: h(ti * 50 + n, 3) * 6, v: (ti + n) % 6 });
      n++;
    };
    for (let x = t.x0 - foot + 0.8; x <= t.x1 + foot - 0.8; x += 2.3) {
      if (Math.abs(x - st.x) < st.half + 1.3) continue;
      if (h(ti * 50 + n, 9) < 0.35) { n++; continue; }
      put(x + (h(ti, n) - 0.5) * 0.8, t.z1 + foot + 0.45, 0.95);
    }
    put(st.x - st.half - 0.95, t.z1 + foot + 0.7, 1.05, 0.3);
    put(st.x + st.half + 0.95, t.z1 + foot + 0.7, 0.95, 0.3);
    for (let z = t.z0 + 2; z < t.z1; z += 3.1) {
      for (const x of [t.x0 - foot - 0.5, t.x1 + foot + 0.5]) {
        if (heightAt(x, z) > top - 0.9) continue;
        put(x, z, 0.85);
      }
    }
    for (let x = t.x0 + 1; x < t.x1; x += 2.6) put(x, t.z0 - 0.3, 0.9, 0.3);
  });
  return out;
}

function Stairs() {
  const steps = useMemo(() => {
    const out: { x: number; y: number; z: number; w: number; len: number }[] = [];
    const posts: { x: number; y: number; z: number }[] = [];
    const rails: { x: number; y0: number; z0: number; y1: number; z1: number }[] = [];
    OAK_STAIRS.forEach((s) => {
      const n = 12;
      for (let k = 0; k < n; k++) {
        const z = s.zPath - ((k + 0.5) / n) * (s.zPath - s.zTop);
        out.push({ x: s.x, y: heightAt(s.x, z) + 0.05, z, w: s.half * 2 - 0.1, len: (s.zPath - s.zTop) / n - 0.06 });
      }
      for (const side of [-1, 1]) {
        const x = s.x + side * (s.half + 0.12);
        const y0 = heightAt(x, s.zPath - 0.2);
        const y1 = heightAt(x, s.zTop + 0.2);
        posts.push({ x, y: y0, z: s.zPath - 0.2 }, { x, y: y1, z: s.zTop + 0.2 });
        rails.push({ x, y0: y0 + 0.95, z0: s.zPath - 0.2, y1: y1 + 0.95, z1: s.zTop + 0.2 });
      }
    });
    return { out, posts, rails };
  }, []);
  const wood = lamb("#8a6232", { kind: "wood" });
  const dark = lamb("#5a3d24", { kind: "wood" });
  return (
    <StaticMerge>
      {steps.out.map((s, i) => (
        <mesh key={i} position={[s.x, s.y, s.z]} castShadow receiveShadow>
          <boxGeometry args={[s.w, 0.16, s.len]} />
          {i % 2 ? wood : dark}
        </mesh>
      ))}
      {steps.posts.map((p, i) => (
        <mesh key={"p" + i} position={[p.x, p.y + 0.5, p.z]} castShadow>
          <boxGeometry args={[0.14, 1.0, 0.14]} />
          {dark}
        </mesh>
      ))}
      {steps.rails.map((r, i) => {
        const len = Math.hypot(r.z1 - r.z0, r.y1 - r.y0);
        return (
          <mesh key={"r" + i} position={[r.x, (r.y0 + r.y1) / 2, (r.z0 + r.z1) / 2]} rotation={[Math.atan2(r.y1 - r.y0, r.z0 - r.z1), 0, 0]} castShadow>
            <boxGeometry args={[0.09, 0.09, len]} />
            {wood}
          </mesh>
        );
      })}
    </StaticMerge>
  );
}

function FirePit() {
  const y = heightAt(OAK_FIRE.x, OAK_FIRE.z);
  const flame = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!flame.current) return;
    const t = clock.elapsedTime;
    flame.current.scale.set(1 + Math.sin(t * 9) * 0.08, 1 + Math.sin(t * 13 + 1) * 0.16, 1 + Math.sin(t * 11) * 0.08);
    flame.current.visible = !live.house;
  });
  const stones = Array.from({ length: 11 }, (_, i) => i);
  return (
    <group position={[OAK_FIRE.x, y, OAK_FIRE.z]}>
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.25, 14]} />
        {lamb("#2a1c14")}
      </mesh>
      {stones.map((i) => {
        const a = (i / stones.length) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.95, 0.16, Math.sin(a) * 0.95]} scale={[1, 0.7, 1]} castShadow>
            <dodecahedronGeometry args={[0.24 + (i % 3) * 0.04, 0]} />
            {lamb(i % 2 ? "#8a8478" : "#6f6a60")}
          </mesh>
        );
      })}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.2, 0]} rotation={[0, i * 1.05, Math.PI / 2 - 0.25]} castShadow>
          <cylinderGeometry args={[0.07, 0.08, 1.1, 6]} />
          {lamb("#4a3020", { kind: "wood" })}
        </mesh>
      ))}
      <group ref={flame}>
        <mesh position={[0, 0.5, 0]}>
          <coneGeometry args={[0.38, 0.95, 7]} />
          <meshBasicMaterial color="#ff9a30" transparent opacity={0.92} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <coneGeometry args={[0.22, 0.6, 6]} />
          <meshBasicMaterial color="#ffd870" />
        </mesh>
      </group>
      {/* Two log seats, the way the old green had. */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 2.0, 0.22, 0.4]} rotation={[0, s * 0.3, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 1.5, 8]} />
          {lamb("#6a4a2a", { kind: "wood" })}
        </mesh>
      ))}
    </group>
  );
}

/**
 * Run 472c ROCK_FACES (Payton: "the terrace faces should read as rock"): a thin rock-textured skin laid on the ground
 * over every terrace's steep skirt (front, both sides, back), following the real ground a hand above it. One mesh, one
 * draw call. The stair gap stays open.
 */
function RockFaces() {
  const geo = useMemo(() => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const ROWS = [0, 0.4, 0.8, 1.2, 1.6, 2.0];
    // The drawn ground is a 1.5 m grid, so on the steep skirt it sits a little off heightAt: float the skin to cover it.
    const SKIN_LIFT = [0.06, 0.4, 0.55, 0.55, 0.4, 0.08];
    const strip = (pts: [number, number][], dir: [number, number]) => {
      // pts: points along the edge; dir: outward unit step (x, z).
      const base = pos.length / 3;
      let along = 0;
      for (let i = 0; i < pts.length; i++) {
        const [px, pz] = pts[i]!;
        if (i > 0) along += Math.hypot(px - pts[i - 1]![0], pz - pts[i - 1]![1]);
        for (let r = 0; r < ROWS.length; r++) {
          const d = ROWS[r]!;
          const x = px + dir[0] * d;
          const z = pz + dir[1] * d;
          const y = heightAt(x, z) + SKIN_LIFT[r]!;
          pos.push(x, y, z);
          uv.push(along * 0.45, y * 0.45);
        }
      }
      const R = ROWS.length;
      const ux = pts[pts.length - 1]![0] - pts[0]![0];
      const uz = pts[pts.length - 1]![1] - pts[0]![1];
      const up = uz * dir[0] - ux * dir[1] > 0;
      for (let i = 0; i < pts.length - 1; i++) {
        for (let r = 0; r < R - 1; r++) {
          const a = base + i * R + r;
          const b = base + (i + 1) * R + r;
          if (up) idx.push(a, b, a + 1, b, b + 1, a + 1);
          else idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    };
    const line = (x0: number, z0: number, x1: number, z1: number, step: number, skip?: (x: number, z: number) => boolean) => {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step));
      let cur: [number, number][] = [];
      const out: [number, number][][] = [];
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n;
        const z = z0 + ((z1 - z0) * i) / n;
        if (skip && skip(x, z)) {
          if (cur.length > 1) out.push(cur);
          cur = [];
        } else cur.push([x, z]);
      }
      if (cur.length > 1) out.push(cur);
      return out;
    };
    OAK_TERRACES.forEach((t, ti) => {
      const st = OAK_STAIRS[ti]!;
      const gap = (x: number) => Math.abs(x - st.x) < st.half + 0.9;
      for (const seg of line(t.x0 - 0.3, t.z1, t.x1 + 0.3, t.z1, 0.7, (x) => gap(x))) strip(seg, [0, 1]);
      for (const seg of line(t.x0, t.z0, t.x0, t.z1, 0.7)) strip(seg, [-1, 0]);
      for (const seg of line(t.x1, t.z0, t.x1, t.z1, 0.7)) strip(seg, [1, 0]);
      for (const seg of line(t.x0, t.z0, t.x1, t.z0, 0.7)) strip(seg, [0, -1]);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = fieldRockMaterial("#7f796b");
  return <mesh geometry={geo} material={mat} receiveShadow />;
}

/** Run 473e STONE_WALLS, fixed in Run 475: one rock block per OAK_WALLS box, each covering the skirt from the terrace
 *  edge to its foot, so every terrace front and side is a vertical rock wall (stair gap open). A shared unit box
 *  geometry is scaled per block (explicit geometry, so StaticMerge always picks it up), merged into one draw. Tops stand
 *  a hand's width above the terrace as a low lip and vary a little, as do the front faces. */
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
function StoneWalls() {
  const walls = useMemo(() => {
    const tops = OAK_TERRACES.map((t) => heightAt(t.x, (t.z0 + t.z1) / 2));
    return OAK_WALLS.map((w, i) => {
      const top = tops[w.ti]! + 0.1 + h(i, 11) * 0.16;
      const bot = Math.min(heightAt(w.x0, w.z1), heightAt(w.x1, w.z1), heightAt(w.x0, w.z0), heightAt(w.x1, w.z0)) - 0.8;
      const jz = w.front ? (h(i, 12) - 0.5) * 0.24 : 0;
      const jx = w.front ? 0 : (h(i, 13) - 0.5) * 0.2;
      const y0 = Math.min(bot, top - 0.5);
      return { p: [(w.x0 + w.x1) / 2 + jx, (top + y0) / 2, (w.z0 + w.z1) / 2 + jz] as [number, number, number], s: [w.x1 - w.x0 + 0.04, top - y0, w.z1 - w.z0] as [number, number, number] };
    });
  }, []);
  const mat = fieldRockMaterial("#857e70");
  return (
    <StaticMerge>
      {walls.map((w, i) => (
        <mesh key={i} geometry={UNIT_BOX} position={w.p} scale={w.s} material={mat} castShadow receiveShadow />
      ))}
    </StaticMerge>
  );
}

export function OakHillArt() {
  const rocks = useMemo(terraceRocks, []);
  const mat = fieldRockMaterial("#8d867a");
  const oc = OAK_HILL;
  void oc;
  return (
    <group>
      <StaticMerge>
        {rocks.map((r, i) => (
          <mesh key={i} geometry={rockGeo(1, r.v)} material={mat} position={r.p} scale={r.s} rotation={[0, r.r, 0]} castShadow receiveShadow />
        ))}
      </StaticMerge>
      <RockFaces />
      <StoneWalls />
      <Stairs />
      <N64Well x={OAK_WELL.x} z={OAK_WELL.z} />
      <N64Sign x={OAK_SIGN.x} z={OAK_SIGN.z} />
      <FirePit />
    </group>
  );
}
