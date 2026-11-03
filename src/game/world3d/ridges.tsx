import { rockDetailMaterial, smoothByPosition, subdivideRock, rockGeo } from "./rockMat";
import { payOnce } from "./discovery";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Mountain } from "./mountain";
import { heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { LushRiver } from "./lush/water";
import { WEST_BROOK } from "./lush/waterRuns";
import { SpringHead } from "./waterArt";
import { useGame } from "../store";
import { sfx } from "../audio";
import {
  OPENINGS,
  OUTER_CREST,
  RIDGE_C,
  RIDGE_RX,
  RIDGE_RZ,
  RIDGE_THICK,
  RIDGE_CREST,
  angDiff,
  ellipseR,
  ridgeAngle,
  ridgeDist,
  type Opening,
} from "./ridgeData";
import { useDisposable } from "./useDisposable";

function yawOut(a: number) {
  return Math.PI / 2 - a;
}

function hash2(i: number, j: number) {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Smooth 1-D value noise around the ring (period = n samples), so crest heights roll instead of stepping. */
function ringNoise(t: number, n: number, seed: number) {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  const a = hash2(((i % n) + n) % n, seed);
  const b = hash2((((i + 1) % n) + n) % n, seed);
  return a + (b - a) * u;
}

// Run 158 OOT_CANYON: rock tones warmed to the canyon-wall brown/tan so the outer ridge matches the new border.
const R_GRASS = new THREE.Color("#5c9a38");
const R_GRASS2 = new THREE.Color("#78a845");
const R_ROCK = new THREE.Color("#a8875c"); // Run 177: warmer OoT canyon tan
const R_ROCK2 = new THREE.Color("#8f6f48");
const R_DARK = new THREE.Color("#6a5238");
const R_EARTH = new THREE.Color("#a67a4e");
const R_RUST = new THREE.Color("#a0583a");
const R_SAND = new THREE.Color("#d2bc96");
const R_TAN = new THREE.Color("#c4a678");

/**
 * The heartland ring as one faceted ridge: rolling grassy shoulders, crags of warm rock, and real slopes
 * down to the field. It replaces the old 16 m cliff blocks, which read as a town wall. The inner foot sits
 * on the collision line (rad − thick − 0.6), so you walk right up to the rock.
 */
export function ridgeGeo() {
  const pos: number[] = [];
  const col: number[] = [];
  const T = RIDGE_THICK;
  // Radial offsets from the ellipse line, inner foot → outer foot, with each row's share of the crest.
  // Inner face as an intentional stepped cliff: wall, ledge, wall, ledge, crest. `pair` ties each ledge's back edge
  // to its wall top (same radial jitter, near-same height) so ledges read as level shelves, not random facets.
  // The feet are unchanged (inner foot on the collision line), so walking bounds don't move.
  const ROWS: { d: number; k: number; pair?: number; jy: number }[] = [
    // Run 148 RIDGE_FOOT (playtest): the foot sat 0.8 m inside the collision line (rad - T - 0.6), so the face was already
    // 2-3 m tall where the hero stops and he walked half into the rock (east of the castle). Foot on his front edge now.
    { d: -T - 0.2, k: -0.08, jy: 0 },
    { d: -T * 0.84, k: 0.4, jy: 0.5 },
    { d: -T * 0.62, k: 0.44, pair: 1, jy: 0.2 },
    { d: -T * 0.46, k: 0.76, jy: 0.5 },
    { d: -T * 0.24, k: 0.8, pair: 3, jy: 0.2 },
    { d: T * 0.12, k: 1, jy: 0.4 },
    { d: T * 0.6, k: 0.66, jy: 0.6 },
    { d: T + 1.6, k: -0.08, jy: 0 },
  ];
  const STEP = 0.034;
  const N = Math.round((Math.PI * 2) / STEP);
  const blocked = (a: number) => OPENINGS.some((o) => Math.abs(angDiff(a, o.a)) < (o.kind === "climb" ? o.half : o.half + 0.01));
  const tmp = new THREE.Color();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    const ny = Math.abs(e1.cross(e2).normalize().y);
    const cy = (a.y + b.y + c.y) / 3;
    const ground = (heightAt(a.x, a.z) + heightAt(c.x, c.z)) * 0.5;
    const rel = cy - ground;
    const rnd = hash2(Math.round(a.x * 2.1 + c.z), Math.round(b.z * 1.7 - c.x));
    if (ny > 0.78) tmp.copy(R_GRASS).lerp(R_GRASS2, rnd);
    else if (ny > 0.55 && rel > 6) tmp.copy(R_ROCK).lerp(R_GRASS, 0.45 + rnd * 0.2);
    else if (rel < 4) tmp.copy(R_EARTH).lerp(R_ROCK2, rnd);
    else tmp.copy(R_ROCK).lerp(rnd > 0.6 ? R_DARK : R_ROCK2, rnd * 0.8);
    if (ny <= 0.78 && rel >= 1.5) {
      // Run 148 CLIFF_BANDS: the bare faces were one flat brown. Colour by height in broad strata that follow the
      // stepped walls (the faces are 4-6 m triangles, so thin bands only made a patchwork): a warm rust-brown base,
      // a darker seam, a mid tan, and sun-bleached sandstone toward the crest. Edges wobble along the ring.
      const by = rel + Math.sin(a.x * 0.05 + a.z * 0.035) * 1.2;
      if (by < 6) tmp.lerp(R_RUST, 0.48);
      else if (by < 8.5) tmp.multiplyScalar(0.72);
      else if (by < 15) tmp.lerp(R_TAN, 0.42);
      else tmp.lerp(R_SAND, 0.58);
    }
    for (let k = 0; k < 3; k++) col.push(tmp.r, tmp.g, tmp.b);
  };
  const vert = (a: number, r: number, i: number) => {
    const rad = ellipseR(a, RIDGE_RX, RIDGE_RZ);
    const row = ROWS[r]!;
    const t = (a / (Math.PI * 2)) * N;
    const foot = r === 0 || r === ROWS.length - 1;
    // Radial jitter was ±1.6 m per vertex, row by row, which pinched or stretched faces into long shards.
    const jr = foot ? 0 : (hash2(i, row.pair ?? r) - 0.5) * 1.6;
    const dd = rad + row.d + jr;
    const x = RIDGE_C.x + Math.cos(a) * dd;
    const z = RIDGE_C.z + Math.sin(a) * dd;
    const base = heightAt(x, z);
    // Crest rolls between 13 and 30 m, with the odd crag.
    // Smooth crest: a slow roll plus a broad crag swell, no per-column spikes. Steps keep their height ratio.
    const crag = Math.max(0, ringNoise(t / 2.4, Math.ceil(N / 2.4), 77) - 0.7) / 0.3;
    const H = 14 + ringNoise(t / 7, Math.ceil(N / 7), 5) * 11 + ringNoise(t / 3.2, Math.ceil(N / 3.2), 9) * 3 + crag * crag * 5;
    const y = foot ? base - 1.2 : base + H * row.k + (hash2(i, r + 31) - 0.5) * 2 * row.jy;
    return new THREE.Vector3(x, y, z);
  };
  const strip = (angles: number[]) => {
    const g = angles.map((a) => ROWS.map((_, r) => vert(a, r, Math.round(a / STEP))));
    for (let i = 0; i < g.length - 1; i++)
      for (let r = 0; r < ROWS.length - 1; r++) {
        const p = g[i]![r]!, q = g[i + 1]![r]!, u = g[i + 1]![r + 1]!, v = g[i]![r + 1]!;
        // Rows run outward and angle grows along the ring, so (p, q, v) faces up.
        if ((i + r) % 2) {
          tri(p, q, v);
          tri(q, u, v);
        } else {
          tri(p, u, v);
          tri(p, q, u);
        }
      }
    // Cap both ends: these are the faces of the openings.
    const cap = (row: THREE.Vector3[], flip: boolean) => {
      for (let r = 0; r < ROWS.length - 1; r++) {
        const a = row[r]!, b = row[r + 1]!;
        const a0 = new THREE.Vector3(a.x, heightAt(a.x, a.z) - 2, a.z);
        const b0 = new THREE.Vector3(b.x, heightAt(b.x, b.z) - 2, b.z);
        if (flip) {
          tri(a0, a, b);
          tri(a0, b, b0);
        } else {
          tri(a0, b, a);
          tri(a0, b0, b);
        }
      }
    };
    cap(g[0]!, true);
    cap(g[g.length - 1]!, false);
  };
  // Start inside the first opening so every strip runs gap to gap.
  const o0 = OPENINGS[0]!;
  let run: number[] = [];
  for (let k = 0; k <= N; k++) {
    const a = o0.a + k * STEP;
    if (blocked(a)) {
      if (run.length > 1) strip(run);
      run = [];
    } else run.push(a);
  }
  if (run.length > 1) strip(run);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const fine = subdivideRock(geo, { levels: 2, amp: 6.4, freq: 0.048, ground: heightAt }); // Run 177 CLIFF_FAR: larger bulges that read at range
  smoothByPosition(fine, 24);
  fine.computeBoundingSphere();
  return fine;
}

function RidgeRocks() {
  const geo = useDisposable(ridgeGeo, []);
  useLayoutEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow castShadow={live.quality === "high"}>
      <primitive object={rockDetailMaterial(0.065, 1.5)} attach="material" />
    </mesh>
  );
}

function Arch({ o, r, thick = RIDGE_THICK }: { o: Opening; r: number; thick?: number }) {
  if (o.kind === "climb") return null;
  const x = RIDGE_C.x + Math.cos(o.a) * r;
  const z = RIDGE_C.z + Math.sin(o.a) * r;
  const y = heightAt(x, z);
  const open = Math.max(8, r * (o.half - 0.016) * 2 * 0.9);
  const depth = thick * 2.05;
  const h = o.kind === "cave" ? 6.2 : o.kind === "river" ? 7.2 : 8.4;
  const stone = o.kind === "brick" ? "#b9a48a" : o.kind === "hollow" ? "#6a5344" : "#8d7b68";
  const pier = open * 0.5 + 2.55;
  // Run 91: planted glen boulders (sit). Run 177 CLIFF_ARCH: replace floating cardboard box piers/caps with a
  // dense planted rock passage (OoT cliff cut): buried pier stacks, overlapping vault stones, bare brown crown
  // (no grass strip / trees on the border opening).
  const ry = yawOut(o.a);
  const worldOf = (lx: number, lz: number) => ({
    wx: x + lx * Math.cos(ry) + lz * Math.sin(ry),
    wz: z - lx * Math.sin(ry) + lz * Math.cos(ry),
  });
  const groundAt = (lx: number, lz: number) => {
    const { wx, wz } = worldOf(lx, lz);
    return heightAt(wx, wz) - y;
  };
  const sit = (lx: number, lz: number, rad: number) => groundAt(lx, lz) + rad * 0.45;
  const pierStack = (s: number) => {
    const lx = s * pier;
    const samples = [-0.35, -0.12, 0.12, 0.35].map((t) => groundAt(lx, depth * t));
    const foot = Math.min(...samples) - 1.8;
    const top = h * 0.92;
    const layers = 5;
    const out = [];
    for (let i = 0; i < layers; i++) {
      const u = i / (layers - 1);
      const yy = foot + (top - foot) * u;
      const bulge = 1.15 + 0.18 * Math.sin(u * Math.PI);
      const zOff = (hash2(i, s + 3) - 0.5) * depth * 0.12;
      out.push(
        <mesh
          key={`p${s}-${i}`}
          geometry={rockGeo(2.55 + hash2(i, 5) * 0.35, i + (s > 0 ? 3 : 0))}
          position={[lx + (hash2(i, 7) - 0.5) * 0.35, yy, zOff]}
          scale={[1.55 * bulge, 1.35, (depth / 5.8) * (1.05 - u * 0.12)]}
          rotation={[0.08 * (hash2(i, 9) - 0.5), s * (0.3 + i * 0.07), 0.06 * (hash2(i, 11) - 0.5)]}
          castShadow
          receiveShadow
        >
          {lamb(i % 2 ? stone : "#9a8268", { kind: "stone" })}
        </mesh>,
      );
    }
    // Shoulder tying the pier into the ridge face (outside the walkway).
    out.push(
      <mesh
        key={`sh${s}`}
        geometry={rockGeo(3.4, 4 + (s > 0 ? 1 : 0))}
        position={[s * (pier + 2.0), groundAt(s * (pier + 2.0), 0) + 2.4, -depth * 0.02]}
        scale={[1.35, 1.55, depth / 5.8]}
        rotation={[0.1, s * 0.55, 0.06 * s]}
        castShadow
        receiveShadow
      >
        {lamb("#8a7252", { kind: "stone" })}
      </mesh>,
    );
    return out;
  };
  return (
    <group position={[x, y, z]} rotation={[0, yawOut(o.a), 0]}>
      {pierStack(-1)}
      {pierStack(1)}
      {Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI * (1 - i / 8);
        const rad = open * 0.5 + 0.35;
        const px = Math.cos(a) * rad;
        const py = h * 0.7 + Math.sin(a) * rad * 0.38;
        return (
          <mesh
            key={`v${i}`}
            geometry={rockGeo(1.55 + (i % 3) * 0.1, i)}
            position={[px, py, (hash2(i, 13) - 0.5) * depth * 0.08]}
            scale={[1.35, 1.05, depth / 3.6]}
            rotation={[0.04 * ((i % 2) - 0.5), 0.06 * (i - 4), a - Math.PI / 2]}
            castShadow
            receiveShadow
          >
            {lamb(i % 2 ? stone : "#9a8268", { kind: "stone" })}
          </mesh>
        );
      })}
      {/* Solid lintel span so sky does not leak through the vault. */}
      <mesh
        geometry={rockGeo(3.8, 9)}
        position={[0, h * 0.95, 0]}
        scale={[open / 3.2 + 0.6, 1.15, depth / 3.8]}
        rotation={[0.08, 0.05, 0]}
        castShadow
        receiveShadow
      >
        {lamb(stone, { kind: "stone" })}
      </mesh>
      <mesh
        geometry={rockGeo(3.2, 10)}
        position={[0, h * 0.95, depth * 0.12]}
        scale={[open / 3.6 + 0.4, 1.05, depth / 4.4]}
        rotation={[-0.05, -0.08, 0.02]}
        castShadow
        receiveShadow
      >
        {lamb("#9a8268", { kind: "stone" })}
      </mesh>
      {/* Overlapping crown masses — bare rock only (no grass cap on the border cut). */}
      {[-0.55, 0, 0.55].map((u, i) => (
        <mesh
          key={`c${i}`}
          geometry={rockGeo(3.2 + i * 0.25, 5 + i)}
          position={[u * open * 0.28, h + 1.15 + i * 0.55, (i - 1) * depth * 0.06]}
          scale={[open / 7.5 + 1.4 - i * 0.15, 1.35 + i * 0.1, depth / 4.6]}
          rotation={[0.05 * (i - 1), 0.15 * u, 0.04 * (i - 1)]}
          castShadow
          receiveShadow
        >
          {lamb(i === 2 ? "#8a7252" : "#9a8268", { kind: "stone" })}
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh geometry={rockGeo(3.6)} key={`glen${s}`} position={[s * (open * 0.5 + 2.4), sit(s * (open * 0.5 + 2.4), depth * 0.35 + 7, 3.6), depth * 0.35 + 7]} rotation={[0.2, s * 0.35, s * 0.18]} castShadow>
          {lamb("#a48c70", { kind: "stone" })}
        </mesh>
      ))}
      <mesh geometry={rockGeo(3.1)} position={[open * 0.5 + 2.4, sit(open * 0.5 + 2.4, depth * 0.4 + 12, 3.1), depth * 0.4 + 12]} rotation={[0.35, 0.1, 0]} castShadow>
        {lamb("#9d7c5c", { kind: "stone" })}
      </mesh>
      {o.kind === "brick"
        ? [0.32, 0.55, 0.78].map((t, i) => (
            <mesh key={t} geometry={rockGeo(0.55 + i * 0.08, 6 + i)} position={[0, h * t, depth * 0.46]} scale={[open / 1.15 + 0.4, 0.22, 0.55]} rotation={[1.2, 0, 0]} castShadow>
              {lamb("#d8c4a0", { kind: "stone" })}
            </mesh>
          ))
        : null}
      {o.kind === "hollow" ? (
        <mesh geometry={rockGeo(1.1, 8)} position={[0, 2.2, 0]} scale={[open * 0.55, 0.28, depth * 0.55]} rotation={[0.2, 0.4, 0]}>
          {lamb("#6a5340", { kind: "wood" })}
        </mesh>
      ) : null}
    </group>
  );
}

/**
 * A walk through an opening ends in a short pocket (collideRidge stops you 20 m past the wall). That stop was an
 * invisible line on open grass; now a rockfall closes the pocket, so the edge of the Heartland reads as rock.
 */
export const POCKET = 20;
function Rockfall({ o }: { o: Opening }) {
  const rocks = useMemo(() => {
    if (o.kind === "climb") return [];
    const out: { x: number; y: number; z: number; s: number; ry: number; c: string }[] = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1) - 0.5;
      const a = o.a + u * 2 * o.half * 1.05;
      const r0 = ellipseR(a, RIDGE_RX, RIDGE_RZ) + RIDGE_THICK + POCKET + 1.2 + hash2(i, 7) * 1.4;
      const x = RIDGE_C.x + Math.cos(a) * r0;
      const z = RIDGE_C.z + Math.sin(a) * r0;
      const edge = Math.abs(u) * 2;
      const s = 2.6 + hash2(i, 3) * 1.6 + edge * 1.8;
      out.push({ x, y: heightAt(x, z) + s * 0.45, z, s, ry: hash2(i, 9) * 6, c: hash2(i, 5) > 0.5 ? "#8d7b68" : "#a48c70" });
      if (i % 2 === 0) {
        const r1 = r0 + 2.4;
        const x1 = RIDGE_C.x + Math.cos(a) * r1;
        const z1 = RIDGE_C.z + Math.sin(a) * r1;
        out.push({ x: x1, y: heightAt(x1, z1) + s * 1.1, z: z1, s: s * 0.8, ry: hash2(i, 11) * 6, c: "#7a6a58" });
      }
    }
    return out;
  }, [o]);
  return (
    <group>
      {rocks.map((r, i) => (
        <mesh geometry={rockGeo(r.s)} key={i} position={[r.x, r.y, r.z]} rotation={[r.ry * 0.3, r.ry, 0.2]} scale={[1, 0.82, 1]} castShadow receiveShadow>
          {lamb(r.c, { kind: "stone" })}
        </mesh>
      ))}
    </group>
  );
}

const BACKDROP = [
  { a: 0.4, d: 690, h: 96 },
  { a: 1.1, d: 740, h: 120 },
  { a: 1.8, d: 710, h: 88 },
  { a: 2.5, d: 760, h: 110 },
  { a: 3.3, d: 700, h: 92 },
  { a: 4.2, d: 750, h: 104 },
  { a: 5.2, d: 720, h: 86 },
  { a: 5.9, d: 780, h: 118 },
];

export function Ridges() {
  const was = useRef(ridgeDist(0, -108));
  const got = useRef(false);
  useFrame(() => {
    const d = ridgeDist(live.x, live.z);
    const a = ridgeAngle(live.x, live.z);
    const bands = [{ rx: RIDGE_RX, rz: RIDGE_RZ, thick: RIDGE_THICK, list: OPENINGS }];
    for (const b of bands) {
      const rad = ellipseR(a, b.rx, b.rz);
      if (was.current < rad && d > rad + b.thick - 1) {
        const o = b.list.find((n) => Math.abs(angDiff(a, n.a)) < n.half);
        if (o) {
          live.banner = o.name;
          live.objective = "The cliff was the wall. This is the other side.";
        }
      }
    }
    was.current = d;
    const north = OPENINGS[0]!;
    const northR = ellipseR(north.a, RIDGE_RX, RIDGE_RZ);
    const open = Math.max(8, northR * (north.half - 0.016) * 2 * 0.9);
    const depth = RIDGE_THICK * 2.05;
    const yaw = Math.PI / 2 - north.a;
    const lx = open * 0.32;
    const lz = -depth * 0.15;
    const bx = RIDGE_C.x + Math.cos(north.a) * northR;
    const bz = RIDGE_C.z + Math.sin(north.a) * northR;
    const ax = bx + lx * Math.cos(yaw) + lz * Math.sin(yaw);
    const az = bz - lx * Math.sin(yaw) + lz * Math.cos(yaw);
    if (!got.current && !useGame.getState().quests?.passGold && Math.hypot(live.x - ax, live.z - az) < 1.6) {
      got.current = true;
      useGame.getState().setQuest("passGold", 1);
      payOnce("ridges#1", 12);
      live.banner = "A cache in the side of the pass.";
      sfx.chime();
    }
  });
  return (
    <group>
      <RidgeRocks />
      <LushRiver pts={WEST_BROOK} w={2.6} bank={0.35} />
      <SpringHead pts={WEST_BROOK} half={1.3} bank={0.35} />
      <SpringHead pts={WEST_BROOK} half={1.3} bank={0.35} sink />
      {OPENINGS.map((o) => (
        <Arch key={o.id} o={o} r={ellipseR(o.a, RIDGE_RX, RIDGE_RZ)} />
      ))}
      {/* Run 116: the cave openings lead on into the hidden west (ridgeData.hiddenWest), no rockfall there. */}
      {OPENINGS.filter((o) => o.kind !== "cave").map((o) => (
        <Rockfall key={`r${o.id}`} o={o} />
      ))}
      {BACKDROP.map((p) => (
        <Mountain key={p.a} seed={Math.round(p.a * 10)} r={46} h={p.h} position={[Math.cos(p.a) * p.d, -p.h * 0.15, Math.sin(p.a) * p.d]} rotation={p.a * 2} rock="#d2b07a" snow="#ecd6a8" />
      ))}
    </group>
  );
}
