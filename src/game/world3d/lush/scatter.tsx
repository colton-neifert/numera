import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { rockGeo } from "../rockMat";
import { cachedSeat } from "../rockSeating";
import { groundPatch, type Patch } from "../groundPatch";
import { grassBlock, sampleH } from "./grid";
import { gfxLevel } from "./atmo";
import { NIGHT_DESAT, NIGHT_DESAT_GLSL } from "./palette";

/**
 * Run 331 GROUND_SCATTER, Run 373 ROCKY_FLAT (Payton: rocky places should mostly be rock color, with a few
 * pebbles sometimes, not a bunch of lumps): small things lying on the ground around the camera, picked by groundPatch:
 *   stony ground  -> a few scattered pebbles sometimes, rarely one flat stone
 *   brown earth   -> little dirt piles with a pebble or two
 *   forest floor  -> ferns, leaf drifts and low arching roots
 * Camera-centred 5 m cells, all instanced (one draw call per kind), rebuilt when the camera has moved 6 m. No shadows.
 * Everything is a faceted rock / bent blade / tube, never a ball or a box.
 */
const CELL = 5;
const HI = { r: 44, cap: 2600 };
const LO = { r: 24, cap: 900 };

function hash(ix: number, iz: number, k: number) {
  let h = (ix * 374761393 + iz * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function frondGeo() {
  // Seven arching leaflet strips fanned round a crown.
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const leaves = 7;
  for (let l = 0; l < leaves; l++) {
    const a = (l / leaves) * Math.PI * 2 + (l % 2) * 0.2;
    const len = 0.62 + (l % 3) * 0.1;
    const segs = 4;
    const base = pos.length / 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const out = t * len;
      const up = Math.sin(t * Math.PI * 0.75) * 0.3 * len + 0.04;
      const w = 0.085 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) + 0.006;
      const cx = Math.cos(a) * out;
      const cz = Math.sin(a) * out;
      const px = -Math.sin(a) * w;
      const pz = Math.cos(a) * w;
      pos.push(cx - px, up, cz - pz, cx + px, up, cz + pz);
      const g = 0.55 + 0.45 * t;
      col.push(g * 0.8, g, g * 0.7, g * 0.8, g, g * 0.7);
      if (s < segs) {
        const i = base + s * 2;
        idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function rootGeo() {
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.7, -0.02, 0), new THREE.Vector3(-0.3, 0.1, 0.05), new THREE.Vector3(0.25, 0.09, -0.04), new THREE.Vector3(0.75, -0.02, 0.02)]);
  const g = new THREE.TubeGeometry(curve, 8, 0.055, 5, false);
  return g;
}

type Kind = "pebble" | "stone" | "pile" | "leaf" | "fern" | "root";
const KINDS: Kind[] = ["pebble", "stone", "pile", "leaf", "fern", "root"];
const TINT: Record<Kind, string[]> = {
  pebble: ["#9a9082", "#7c7367", "#b0a38c", "#8a8072"],
  stone: ["#857b6d", "#6e675c", "#948a78"],
  pile: ["#6f5236", "#5d452e", "#7d5e3e"],
  leaf: ["#8a5a2a", "#6e4520", "#9a6e34", "#4d4a22"],
  fern: ["#6aa04a", "#4e8a3c", "#7bae52"],
  root: ["#4a3624", "#3c2b1c"],
};

export function GroundScatter() {
  const { gl } = useThree();
  const low = gfxLevel(gl) !== "high";
  const cfg = low ? LO : HI;
  const refs = useRef<Record<Kind, THREE.InstancedMesh | null>>({ pebble: null, stone: null, pile: null, leaf: null, fern: null, root: null });
  const last = useRef({ x: 1e9, z: 1e9 });
  const geos = useMemo(() => {
    const rocks = [0, 1, 2, 3, 4, 5].map((v) => rockGeo(1, v));
    return { rocks, fern: frondGeo(), root: rootGeo() };
  }, []);
  const mats = useMemo(() => {
    const mk = (leafy: boolean) => {
      const m = new THREE.MeshLambertMaterial({ color: "#ffffff", side: leafy ? THREE.DoubleSide : THREE.FrontSide, vertexColors: leafy });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uNightDesat = NIGHT_DESAT;
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uNightDesat;`).replace("#include <color_fragment>", `#include <color_fragment>\n${NIGHT_DESAT_GLSL}`);
      };
      return m;
    };
    return { solid: mk(false), fern: mk(true) };
  }, []);
  useEffect(
    () => () => {
      mats.solid.dispose();
      mats.fern.dispose();
      geos.fern.dispose();
      geos.root.dispose();
    },
    [mats, geos],
  );

  const rebuild = (cx: number, cz: number) => {
    const P: Patch = { rock: 0, dirt: 0, litter: 0, moss: 0, grass: 1 };
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const sc = new THREE.Vector3();
    const pv = new THREE.Vector3();
    const c = new THREE.Color();
    const counts: Record<Kind, number> = { pebble: 0, stone: 0, pile: 0, leaf: 0, fern: 0, root: 0 };
    const caps: Record<Kind, number> = { pebble: cfg.cap, stone: Math.floor(cfg.cap / 5), pile: Math.floor(cfg.cap / 8), leaf: Math.floor(cfg.cap / 3), fern: Math.floor(cfg.cap / 3), root: Math.floor(cfg.cap / 10) };
    const put = (kind: Kind, x: number, z: number, sx: number, sy: number, sz: number, yaw: number, tilt: number, sink: number, seed: number, fade: number) => {
      const mesh = refs.current[kind];
      if (!mesh || counts[kind] >= caps[kind] || fade <= 0.02) return;
      const y = sampleH(x, z) - sink * sy;
      e.set(tilt * (hash(seed, 3, 1) - 0.5), yaw, tilt * (hash(seed, 4, 2) - 0.5));
      q.setFromEuler(e);
      sc.set(sx * fade, sy * fade, sz * fade);
      if (kind === "stone" || kind === "pile" || kind === "pebble") {
        const geo = geos.rocks[kind === "pebble" ? 1 : kind === "stone" ? 3 : 5]!;
        m.copy(cachedSeat(geo, x, z, [sc.x, sc.y, sc.z], yaw, sampleH).matrix);
      } else {
        m.compose(pv.set(x, y, z), q, sc);
      }
      const i = counts[kind]++;
      mesh.setMatrixAt(i, m);
      const pal = TINT[kind];
      c.set(pal[Math.floor(hash(seed, 5, 3) * pal.length) % pal.length]!);
      c.multiplyScalar(0.86 + hash(seed, 6, 4) * 0.28);
      mesh.setColorAt(i, c);
    };
    const R = cfg.r;
    const i0 = Math.floor((cx - R) / CELL);
    const i1 = Math.floor((cx + R) / CELL);
    const j0 = Math.floor((cz - R) / CELL);
    const j1 = Math.floor((cz + R) / CELL);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const mx = (i + 0.5) * CELL;
        const mz = (j + 0.5) * CELL;
        const dist = Math.hypot(mx - cx, mz - cz);
        if (dist > R) continue;
        const fade = 1 - Math.max(0, (dist - R * 0.7) / (R * 0.3));
        groundPatch(mx, mz, 0.08, P);
        if (P.rock < 0.12 && P.dirt < 0.2 && P.litter < 0.2) continue;
        const dens = low ? 0.6 : 1;
        const place = (n: number, fn: (x: number, z: number, k: number) => void) => {
          for (let k = 0; k < n; k++) {
            const x = (i + hash(i, j, 10 + k)) * CELL;
            const z = (j + hash(i, j, 40 + k)) * CELL;
            if (grassBlock(x, z) === 0) continue;
            fn(x, z, k);
          }
        };
        // Run 373 ROCKY_FLAT: stony ground gets a few scattered pebbles sometimes, not a pile of lumps.
        if (P.rock > 0.12) {
          const n = hash(i, j, 1) < 0.22 * P.rock * dens ? 1 : 0;
          place(n, (x, z, k) => {
            const s = 0.04 + hash(i, j, 70 + k) ** 2 * 0.09;
            const sd = i * 977 + j * 131 + k * 17;
            put("pebble", x, z, s * (1 + hash(sd, 1, 1) * 0.5), s * (0.45 + hash(sd, 2, 1) * 0.35), s, hash(sd, 7, 7) * 6.28, 0.35, 0.2, sd, fade);
          });
          if (hash(i, j, 2) < 0.08 * P.rock * dens) {
            place(1, (x, z) => {
              const s = 0.14 + hash(i, j, 90) * 0.16;
              put("stone", x, z, s * 1.15, s * 0.4, s, hash(i, j, 91) * 6.28, 0.2, 0.22, i * 31 + j, fade);
            });
          }
        }
        if (P.dirt > 0.2) {
          if (hash(i, j, 3) < P.dirt * 0.32 * dens) {
            place(1, (x, z) => {
              const s = 0.34 + hash(i, j, 92) * 0.5;
              put("pile", x, z, s * 1.25, s * 0.52, s, hash(i, j, 93) * 6.28, 0.12, 0.2, i * 53 + j, fade);
              put("pebble", x + s * 0.9, z, 0.06, 0.04, 0.05, 3, 0.4, 0.2, i * 11 + j, fade);
            });
          }
          place(Math.round(P.dirt * 3 * dens * hash(i, j, 4)), (x, z, k) => {
            const sd = i * 313 + j * 71 + k;
            put("pebble", x, z, 0.05 + hash(sd, 8, 8) * 0.06, 0.04 + hash(sd, 9, 9) * 0.04, 0.05, hash(sd, 7, 7) * 6.28, 0.5, 0.2, sd, fade);
          });
        }
        if (P.litter > 0.2) {
          place(Math.round((1 + P.litter * 3 * hash(i, j, 5)) * dens), (x, z, k) => {
            const sd = i * 211 + j * 97 + k;
            const s = 0.8 + hash(sd, 1, 5) * 0.7;
            put("fern", x, z, s, s * (0.8 + hash(sd, 2, 5) * 0.5), s, hash(sd, 3, 5) * 6.28, 0.25, 0, sd, fade);
          });
          place(Math.round(P.litter * 4 * hash(i, j, 6) * dens), (x, z, k) => {
            const sd = i * 71 + j * 211 + k;
            const s = 0.35 + hash(sd, 1, 6) * 0.45;
            put("leaf", x, z, s * 1.5, 0.05, s, hash(sd, 3, 6) * 6.28, 0.1, 0.1, sd, fade);
          });
          if (hash(i, j, 7) < P.litter * 0.22 * dens) {
            place(1, (x, z) => {
              const s = 0.8 + hash(i, j, 94) * 0.9;
              put("root", x, z, s, s, s, hash(i, j, 95) * 6.28, 0.1, 0, i * 5 + j, fade);
            });
          }
        }
      }
    }
    for (const k of KINDS) {
      const mesh = refs.current[k];
      if (!mesh) continue;
      mesh.count = counts[k];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  };

  useFrame(({ camera }) => {
    const p = camera.position;
    if (Math.hypot(p.x - last.current.x, p.z - last.current.z) < 6) return;
    last.current.x = p.x;
    last.current.z = p.z;
    rebuild(p.x, p.z);
  });

  const mk = (kind: Kind, geo: THREE.BufferGeometry, mat: THREE.Material, cap: number) => (
    <instancedMesh key={kind} ref={(r) => void (refs.current[kind] = r)} args={[geo, mat, cap]} frustumCulled={false} />
  );
  return (
    <group name="ground-scatter">
      {mk("pebble", geos.rocks[1]!, mats.solid, cfg.cap)}
      {mk("stone", geos.rocks[3]!, mats.solid, Math.floor(cfg.cap / 5))}
      {mk("pile", geos.rocks[5]!, mats.solid, Math.floor(cfg.cap / 8))}
      {mk("leaf", geos.rocks[2]!, mats.solid, Math.floor(cfg.cap / 3))}
      {mk("fern", geos.fern, mats.fern, Math.floor(cfg.cap / 3))}
      {mk("root", geos.root, mats.solid, Math.floor(cfg.cap / 10))}
    </group>
  );
}
