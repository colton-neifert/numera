import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { fieldRockMaterial, rockGeo } from "./rockMat";
import { StaticMerge } from "./staticMerge";
import { lamb } from "./mats";
import { live } from "./live";
import { N64Sign, N64Well } from "./actors";
import { OAK_FIRE, OAK_HILL, OAK_SIGN, OAK_STAIRS, OAK_TERRACES, OAK_WELL } from "./oakHill";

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
  const out: Rock[] = [];
  OAK_TERRACES.forEach((t, ti) => {
    const st = OAK_STAIRS[ti]!;
    const top = heightAt(t.x, (t.z0 + t.z1) / 2);
    let n = 0;
    const put = (x: number, z: number, big: number) => {
      const s = big * (0.85 + h(ti * 50 + n, 1) * 0.5);
      const g = heightAt(x, z);
      out.push({ p: [x, Math.min(g, top) - s * 0.22, z], s: [s * 1.25, s * (0.8 + h(ti * 50 + n, 2) * 0.5), s], r: h(ti * 50 + n, 3) * 6, v: (ti + n) % 6 });
      n++;
    };
    // Front face (toward the path), leaving the stair gap; sides and back are lower rock walls.
    for (let x = t.x0 - 0.6; x <= t.x1 + 0.6; x += 1.5) {
      if (Math.abs(x - st.x) < st.half + 1.9) continue;
      put(x, t.z1 + 0.7, 2.2);
      put(x + 0.75, t.z1 + 0.2, 1.7);
      // Mid row, half way up the tall face.
      out.push({ p: [x + 0.4, top - 1.5, t.z1 + 0.15], s: [2.3, 1.9, 1.8], r: h(ti * 50 + n, 7) * 6, v: (ti + n + 2) % 6 });
      n++;
      // The face is about 3 m tall: a top row of rock that peeks over the terrace edge (kept off the stairs).
      const s2 = 1.5 * (0.85 + h(ti * 50 + n, 5) * 0.4);
      out.push({ p: [x + 0.3, top - s2 * 0.5, t.z1 - 0.05], s: [s2 * 1.2, s2 * 0.9, s2], r: h(ti * 50 + n, 6) * 6, v: (ti + n) % 6 });
      n++;
    }
    for (let z = t.z0 + 1; z < t.z1; z += 1.7) {
      put(t.x0 - 0.5, z, 1.25);
      put(t.x1 + 0.5, z, 1.25);
    }
    for (let x = t.x0 + 1; x < t.x1; x += 2.1) put(x, t.z0 - 0.3, 1.1);
    // A couple of boulders that stand up beside the stairs.
    put(st.x - st.half - 1.9, t.z1 + 0.4, 1.4);
    put(st.x + st.half + 1.9, t.z1 + 0.4, 1.3);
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

/** Run 473e STONE_WALLS: a solid rock-textured wall on each terrace's front and sides (stair gap open), so the whole
 *  terrace reads as rock. Boxes merged into one draw by StaticMerge. */
function StoneWalls() {
  const walls = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; ry: number }[] = [];
    OAK_TERRACES.forEach((t, ti) => {
      const st = OAK_STAIRS[ti]!;
      const top = heightAt(t.x, (t.z0 + t.z1) / 2);
      const H = 4.2;
      const gl = st.x - st.half - 0.15;
      const gr = st.x + st.half + 0.15;
      const seg = (a: number, b: number) => {
        if (b - a < 0.3) return;
        out.push({ p: [(a + b) / 2, top + 0.08 - H / 2, t.z1 + 0.25], s: [b - a, H, 0.7], ry: 0 });
      };
      seg(t.x0 - 0.2, gl);
      seg(gr, t.x1 + 0.2);
      const len = t.z1 - t.z0 + 0.4;
      out.push({ p: [t.x0 - 0.25, top + 0.08 - H / 2, (t.z0 + t.z1) / 2], s: [0.7, H, len], ry: 0 });
      out.push({ p: [t.x1 + 0.25, top + 0.08 - H / 2, (t.z0 + t.z1) / 2], s: [0.7, H, len], ry: 0 });
    });
    return out;
  }, []);
  const mat = fieldRockMaterial("#857e70");
  return (
    <StaticMerge>
      {walls.map((w, i) => (
        <mesh key={i} position={w.p} material={mat} receiveShadow>
          <boxGeometry args={w.s} />
        </mesh>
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
