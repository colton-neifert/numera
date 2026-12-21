import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, pondU, VX, VZ, VR } from "./field";
import { sampleGrass } from "./lush/grid";
import { live } from "./live";
import { splitCoop } from "./splitCoop";
import { sfx } from "../audio";
import { useGame } from "../store";
import { debrisGeo } from "./debrisShapes";

/** Long grass you can cut: a few patches of tall tufts across Sun Meadow (one InstancedMesh, ~150 tufts, plus a
 *  pooled InstancedMesh of clippings). A sword slash or spin clips every tuft it reaches: a burst of green
 *  clippings, the tuft drops to a stubble, and it grows back after ~45 s. Clippings only: no coins or gems (Run 554A).
 *  The old "cutgrass" coin secret by the giant tree and the village (secrets.tsx CutGrass) is untouched. */
const PATCHES: [number, number, number][] = [
  [24, -46, 4.5],
  [-4, -72, 4],
  [42, -22, 5],
  [64, -40, 4.5],
  [72, -64, 4],
  [-28, -42, 4.5],
  [88, -12, 4],
  [30, 6, 4.5],
];
const REGROW = 45;
const CLIPS = 64;
/** NUM-110: world length (m) of a grass-blade clipping sliver. */
const CLIP_SIZE = 0.22;

export type Tuft = { x: number; z: number; y: number; h: number; rot: number; cutAt: number; heart?: boolean };
/** Run 152 HEART_GRASS (Payton, item G): hearts come only from this special grass (pink-tipped) and from rocks you
 *  lift and throw. Ordinary grass gives nothing but clippings (Run 554A: no coins). Same tufts every time (by position). */
export function isHeartTuft(x: number, z: number) {
  return (Math.round(x * 7 + z * 13) & 15) === 3;
}

export function longGrassTufts(): Tuft[] {
  const out: Tuft[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [cx, cz, r] of PATCHES) {
    for (let i = 0; i < 40 && out.length < 400; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * r;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      if (Math.hypot(x - 14, z + 58) < 4) continue; // keep the spawn clear
      if (Math.hypot(x - VX, z - VZ) < VR + 6) continue; // not in Oakstead's yards
      if (pondU(x, z) > 0.05 || sampleGrass(x, z) < 0.55) continue;
      out.push({ x, z, y: heightAt(x, z), h: 0.55 + rnd() * 0.35, rot: rnd() * Math.PI, cutAt: -1e9, heart: isHeartTuft(x, z) });
    }
  }
  return out;
}

/** Run 94: one shared pool of grass clippings, so a cut in the short lush grass throws bits too (cheap: 64 quads). */
const CLIP_POOL = Array.from({ length: CLIPS }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, t: 9, r: 0 }));
let clipHead = 0;
export function spawnClippings(x: number, y: number, z: number, n: number, spread = 1) {
  for (let k = 0; k < n; k++) {
    const c = CLIP_POOL[clipHead]!;
    clipHead = (clipHead + 1) % CLIPS;
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * 0.5 * spread;
    c.x = x + Math.cos(a) * d;
    c.z = z + Math.sin(a) * d;
    c.y = y;
    c.vx = Math.cos(a) * (1 + Math.random() * 1.6);
    c.vz = Math.sin(a) * (1 + Math.random() * 1.6);
    c.vy = 2.2 + Math.random() * 1.8;
    c.t = 0;
    c.r = Math.random() * 6;
  }
}

const PLAIN_TINT = new THREE.Color("#3f8a3a");
const HEART_TINT = new THREE.Color("#c9789c"); // look pass 3b: soft rose, like a flowering pink grass
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export function LongGrass() {
  const tufts = useMemo(() => longGrassTufts(), []);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const clipMesh = useRef<THREE.InstancedMesh>(null);
  const clips = useRef(CLIP_POOL);
  const dirty = useRef(true);
  const geo = useMemo(() => {
    // Look pass 3b: a natural clump of 9 tapered, arching blades (was a 4-sided open cone that read as a green
    // spike). Pivot at the base, ~1 tall; vertex colour runs dark at the root to light at the tip.
    const pos: number[] = [], col: number[] = [];
    const N = 9, SEG = 4;
    for (let b = 0; b < N; b++) {
      const a = (b / N) * Math.PI * 2 + Math.sin(b * 12.9) * 0.4;
      const lean = 0.18 + ((b * 37) % 10) / 10 * 0.32;
      const h = 0.7 + ((b * 53) % 10) / 10 * 0.3;
      const w = 0.035 + ((b * 17) % 10) / 10 * 0.02;
      const dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx;
      const ring = (t: number) => {
        const y = h * t * (1 - lean * 0.35 * t);
        const out = lean * t * t * h + 0.03;
        const ww = w * (1 - t * 0.92);
        return [dx * out, y, dz * out, ww] as const;
      };
      for (let k = 0; k < SEG; k++) {
        const [x0, y0, z0, w0] = ring(k / SEG), [x1, y1, z1, w1] = ring((k + 1) / SEG);
        const q = [
          [x0 - sx * w0, y0, z0 - sz * w0, k / SEG],
          [x0 + sx * w0, y0, z0 + sz * w0, k / SEG],
          [x1 + sx * w1, y1, z1 + sz * w1, (k + 1) / SEG],
          [x1 - sx * w1, y1, z1 - sz * w1, (k + 1) / SEG],
        ];
        for (const i of [0, 1, 2, 0, 2, 3]) {
          const v = q[i]!;
          pos.push(v[0]!, v[1]!, v[2]!);
          const c = 0.42 + 0.68 * v[3]!;
          col.push(c, c, c * 0.92);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  if (typeof window !== "undefined") (window as unknown as { __longGrass?: Tuft[] }).__longGrass = tufts;
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const im = mesh.current;
    if (!im) return;
    if (live.house || (live.realm && live.realm !== "surface")) {
      im.visible = false;
      return;
    }
    im.visible = true;
    const now = live.playT;
    const p2s = splitCoop.p2Slash;
    const hit = live.slash || live.spinning || p2s;
    if (hit) {
      const sx = live.spinning ? live.x : live.slash ? live.slash.x : p2s!.x;
      const sz = live.spinning ? live.z : live.slash ? live.slash.z : p2s!.z;
      const r = live.spinning ? (live.slash?.r ?? 2.3) : live.slash ? Math.min(1.9, (live.slash.r ?? 1.2) + 0.2) : Math.min(1.9, p2s!.r);
      let n = 0;
      for (const t of tufts) {
        if (now - t.cutAt < REGROW) continue;
        if (Math.abs(t.x - sx) > r || Math.abs(t.z - sz) > r || Math.hypot(t.x - sx, t.z - sz) > r) continue;
        t.cutAt = now;
        n++;
        dirty.current = true;
        spawnClippings(t.x, t.y + 0.35, t.z, 4, 0);
        // Run 554A (Kal t1604u): cutting grass gives clippings only, never a coin or a gem.
        if (t.heart) {
          // Run 152 HEART_GRASS: the pink grass always lets a heart float out (a pickup, so a bottle can catch it).
          live.drops.push({ id: `hg-${Math.round(t.x * 10)}-${Math.round(t.z * 10)}-${Math.round(now)}`, kind: "heart", x: t.x, y: t.y + 0.4, z: t.z, n: 1 });
          sfx.heart();
          live.hint = "A heart in the pink grass!";
          live.grassHearts = (live.grassHearts ?? 0) + 1;
        }
      }
      if (n > 0) {
        // Run 94: a soft grass cut, not a second sword whoosh.
        sfx.material("grass");
        live.grassCut = (live.grassCut ?? 0) + n;
      }
    }
    // Regrowth: refresh matrices a few times a second while anything is growing back (cheap).
    let growing = false;
    if (dirty.current || Math.floor(now * 4) !== Math.floor((now - dt) * 4)) {
      for (let i = 0; i < tufts.length; i++) {
        const t = tufts[i]!;
        const since = now - t.cutAt;
        const g = since >= REGROW ? 1 : since < 0.15 ? 0.12 : 0.12 + 0.88 * Math.max(0, (since - REGROW * 0.5) / (REGROW * 0.5));
        if (since < REGROW) growing = true;
        _p.set(t.x, t.y - 0.02, t.z);
        _q.setFromEuler(_e.set(0, t.rot, 0));
        _s.set(1, t.h * g, 1);
        im.setMatrixAt(i, _m.compose(_p, _q, _s));
      }
      im.instanceMatrix.needsUpdate = true;
      if (!im.userData.tinted) {
        im.userData.tinted = true;
        for (let i = 0; i < tufts.length; i++) im.setColorAt(i, tufts[i]!.heart ? HEART_TINT : PLAIN_TINT);
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      }
      dirty.current = growing;
    }
    const cm = clipMesh.current;
    if (cm) {
      let any = false;
      for (let i = 0; i < CLIPS; i++) {
        const c = clips.current[i]!;
        if (c.t < 1.1) {
          c.t += dt;
          c.vy -= 9 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.z += c.vz * dt;
          c.r += dt * 9;
          any = true;
        }
        const on = c.t < 1.1;
        _p.set(c.x, on ? Math.max(c.y, heightAt(c.x, c.z) + 0.03) : -999, c.z);
        // NUM-110: slivers tumble gently end over end and flutter (wobble) instead of spinning like blocks.
        _q.setFromEuler(_e.set(c.r * 0.55 + Math.sin(c.t * 11 + c.r) * 0.45, c.r * 0.4, Math.sin(c.t * 8 + c.r * 1.7) * 0.6));
        // shrink away cleanly over the last third so nothing lingers on the ground
        const fade = c.t < 0.72 ? 1 : Math.max(0, 1 - (c.t - 0.72) / 0.38);
        _s.setScalar(on ? CLIP_SIZE * fade : 0.001);
        cm.setMatrixAt(i, _m.compose(_p, _q, _s));
      }
      if (any || cm.userData.any) cm.instanceMatrix.needsUpdate = true;
      cm.userData.any = any;
    }
  });
  return (
    <>
      <instancedMesh ref={mesh} args={[geo, undefined, tufts.length]} frustumCulled={false} castShadow={false}>
        <meshLambertMaterial color="#ffffff" vertexColors side={THREE.DoubleSide} />
      </instancedMesh>
      {/* NUM-110 (Kal): cut grass throws slender tapered, curved grass-blade slivers, not little squares. */}
      <instancedMesh ref={clipMesh} args={[debrisGeo("blade"), undefined, CLIPS]} frustumCulled={false}>
        <meshLambertMaterial color="#86cc4e" vertexColors side={THREE.DoubleSide} />
      </instancedMesh>
    </>
  );
}
