import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, treeSolids } from "./field";
import { live } from "./live";
import { HUSH, HUSH_POOL, HUSH_FALLS, STREAM } from "./hidden";

/**
 * Run 116: the hush wood as a real wood. It was an empty grass bowl (meadow trees skip "quiet ground" here).
 * Tall dark trunks under drooping blue-green tiers, ferns, pale glowing caps at the roots, and a flagstone path with
 * lanterns from the Deer Trail mouth past the pool to the falls. Everything instanced: 7 draw calls, ~9k triangles,
 * shown only within 150 m. Trunks are solid (treeSolids "hush").
 */
export const HUSH_PATH: [number, number][] = [
  [-146, -229],
  [-158, -234],
  [-172, -238.5],
  [-186, -239],
  [-197, -237.5],
  [-208, -238],
  [-214, -233.5],
];

export function seeded(n: number) {
  let s = n;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
function segD(x: number, z: number, pts: [number, number][]) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
}
/** Free ground for a trunk or fern: not the pool, stream, path, falls cliff, south log gap or the mouth rocks. */
function free(x: number, z: number, pad: number) {
  if (Math.hypot(x - HUSH_POOL.x, z - HUSH_POOL.z) < HUSH_POOL.r + 2 + pad) return false;
  if (segD(x, z, STREAM) < 2.2 + pad) return false;
  if (segD(x, z, HUSH_PATH) < 2.4 + pad) return false;
  if (x < HUSH_FALLS.x + 3.5 && Math.abs(z - HUSH_FALLS.z) < 9) return false;
  if (Math.abs(x - HUSH.x) < 6 && z < HUSH.z - 30) return false;
  if (x > -156 && Math.abs(z + 228) < 8) return false;
  return true;
}

const TRUNK = new THREE.CylinderGeometry(0.26, 0.44, 1, 6).translate(0, 0.5, 0);
const TIER = new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0);
const FERN = new THREE.ConeGeometry(0.55, 0.5, 5, 1, true).translate(0, 0.25, 0);
const CAP = new THREE.SphereGeometry(0.22, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2);
const SLAB = new THREE.CylinderGeometry(0.55, 0.6, 0.08, 7);
const POST = new THREE.BoxGeometry(0.12, 1.3, 0.12).translate(0, 0.65, 0);
const LAMP = new THREE.BoxGeometry(0.26, 0.3, 0.26);

export type Inst = { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; c?: string };

function useLayout() {
  return useMemo(() => {
    const rnd = seeded(116);
    const trunks: Inst[] = [];
    const tiers: Inst[] = [];
    const ferns: Inst[] = [];
    const caps: Inst[] = [];
    const solids: { x: number; z: number; r: number }[] = [];
    for (let tries = 0; tries < 900 && trunks.length < 64; tries++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * 54;
      const x = HUSH.x + Math.cos(a) * d;
      const z = HUSH.z + Math.sin(a) * d;
      if (!free(x, z, 0.6)) continue;
      if (trunks.some((t) => Math.hypot(t.x - x, t.z - z) < 4.2)) continue;
      const y = heightAt(x, z);
      const s = 0.85 + rnd() * 0.5;
      const h = (7 + rnd() * 4.5) * s;
      trunks.push({ x, y: y - 0.2, z, sx: s, sy: h, sz: s, ry: rnd() * 6 });
      solids.push({ x, z, r: 0.44 * s + 0.1 });
      const tone = rnd();
      // Three drooping tiers, widest lowest, hung from the top third of the trunk.
      for (let k = 0; k < 3; k++) {
        const w = (2.6 - k * 0.65) * s * (0.9 + rnd() * 0.2);
        tiers.push({ x, y: y + h * (0.52 + k * 0.17), z, sx: w, sy: (2.4 - k * 0.3) * s, sz: w, ry: rnd() * 6, c: tone > 0.6 ? (k === 2 ? "#3c6e60" : "#2c5a50") : tone > 0.25 ? (k === 2 ? "#36665e" : "#24493f") : "#2a4f55" });
      }
      // Glowing caps and ferns gather at the roots.
      const nc = rnd() < 0.55 ? 2 + Math.floor(rnd() * 3) : 0;
      for (let k = 0; k < nc; k++) {
        const ca = rnd() * 6.28;
        const cr = 0.6 + rnd() * 0.7;
        const cx = x + Math.cos(ca) * cr;
        const cz = z + Math.sin(ca) * cr;
        const cs = 0.8 + rnd() * 0.7;
        caps.push({ x: cx, y: heightAt(cx, cz) + 0.02, z: cz, sx: cs, sy: cs * 0.8, sz: cs, ry: 0 });
      }
    }
    for (let tries = 0; tries < 1400 && ferns.length < 240; tries++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * 56;
      const x = HUSH.x + Math.cos(a) * d;
      const z = HUSH.z + Math.sin(a) * d;
      if (!free(x, z, -0.8)) continue;
      const s = 0.7 + rnd() * 0.9;
      ferns.push({ x, y: heightAt(x, z) - 0.05, z, sx: s, sy: s * (0.8 + rnd() * 0.6), sz: s, ry: rnd() * 6, c: rnd() > 0.5 ? "#3d6a4a" : "#4a7a52" });
    }
    const slabs: Inst[] = [];
    const posts: Inst[] = [];
    let run = 0;
    for (let i = 0; i < HUSH_PATH.length - 1; i++) {
      const a = HUSH_PATH[i]!;
      const b = HUSH_PATH[i + 1]!;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s < L; s += 1.35) {
        const t = s / L;
        const side = (rnd() - 0.5) * 0.7;
        const nx = -(b[1] - a[1]) / L;
        const nz = (b[0] - a[0]) / L;
        const x = a[0] + (b[0] - a[0]) * t + nx * side;
        const z = a[1] + (b[1] - a[1]) * t + nz * side;
        const sc = 0.8 + rnd() * 0.45;
        slabs.push({ x, y: heightAt(x, z) + 0.03, z, sx: sc, sy: 1, sz: sc * (0.8 + rnd() * 0.3), ry: rnd() * 6 });
        run += 1.35;
        if (run >= 9) {
          run = 0;
          const px = x + nx * 1.5;
          const pz = z + nz * 1.5;
          posts.push({ x: px, y: heightAt(px, pz), z: pz, sx: 1, sy: 1, sz: 1, ry: 0 });
        }
      }
    }
    return { trunks, tiers, ferns, caps, slabs, posts, solids };
  }, []);
}

export function Instanced({ geo, list, color, basic, cast, lift = 0 }: { geo: THREE.BufferGeometry; list: Inst[]; color: string; basic?: boolean; cast?: boolean; lift?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => (basic ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color })), [basic, color]);
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    list.forEach((p, i) => {
      o.position.set(p.x, p.y + lift, p.z);
      o.rotation.set(0, p.ry, 0);
      o.scale.set(p.sx, p.sy, p.sz);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (p.c) m.setColorAt(i, c.set(p.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) {
      m.instanceColor.needsUpdate = true;
      mat.needsUpdate = true;
    }
    m.computeBoundingSphere();
  }, [list, lift, mat]);
  if (!list.length) return null;
  return <instancedMesh ref={ref} args={[geo, mat, list.length]} castShadow={cast} receiveShadow={!basic} />;
}

/** Lambert with a per-instance aFade (1 solid .. 0 gone), drawn as a screen-door dither so it stays in the opaque pass. */
function fadeMat(color: string) {
  const m = new THREE.MeshLambertMaterial({ color });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("void main() {", "attribute float aFade;\nvarying float vFade;\nvoid main() {\n  vFade = aFade;")
    sh.fragmentShader = sh.fragmentShader
      .replace("void main() {", "varying float vFade;\nvoid main() {")
      .replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\n  if (vFade < 0.99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= vFade) discard;",
      );
  };
  m.customProgramCacheKey = () => "hushfade";
  return m;
}

/** Trees between the chase camera and the hero thin out to a dither (Run 117), so a trunk never hides him. */
function FadeTrees({ trunks, tiers }: { trunks: Inst[]; tiers: Inst[] }) {
  const tRef = useRef<THREE.InstancedMesh>(null);
  const cRef = useRef<THREE.InstancedMesh>(null);
  const { tGeo, cGeo, tA, cA, mats } = useMemo(() => {
    const tGeo = TRUNK.clone();
    const cGeo = TIER.clone();
    const tA = new THREE.InstancedBufferAttribute(new Float32Array(trunks.length).fill(1), 1);
    const cA = new THREE.InstancedBufferAttribute(new Float32Array(tiers.length).fill(1), 1);
    tA.setUsage(THREE.DynamicDrawUsage);
    cA.setUsage(THREE.DynamicDrawUsage);
    tGeo.setAttribute("aFade", tA);
    cGeo.setAttribute("aFade", cA);
    return { tGeo, cGeo, tA, cA, mats: [fadeMat("#3a2e2a"), fadeMat("#ffffff")] as const };
  }, [trunks, tiers]);
  useEffect(
    () => () => {
      tGeo.dispose();
      cGeo.dispose();
      mats.forEach((m) => m.dispose());
    },
    [tGeo, cGeo, mats],
  );
  useEffect(() => {
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    const put = (m: THREE.InstancedMesh | null, list: Inst[]) => {
      if (!m) return;
      list.forEach((p, i) => {
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(0, p.ry, 0);
        o.scale.set(p.sx, p.sy, p.sz);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        if (p.c) m.setColorAt(i, c.set(p.c));
      });
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      (m.material as THREE.Material).needsUpdate = true;
      m.computeBoundingSphere();
    };
    put(tRef.current, trunks);
    put(cRef.current, tiers);
  }, [trunks, tiers]);
  // [trunk fade, canopy fade] per tree, and the camera xz last used (QA).
  const fade = useMemo(() => ({ t: new Float32Array(trunks.length).fill(1), c: new Float32Array(trunks.length).fill(1), cam: [0, 0] }), [trunks]);
  useEffect(() => {
    if (typeof window !== "undefined") (window as unknown as { __hushFade?: unknown }).__hushFade = { fade, trunks }; // QA probes
  }, [fade, trunks]);
  useFrame(({ camera }, dt) => {
    const cx = camera.position.x;
    const cz = camera.position.z;
    fade.cam[0] = cx;
    fade.cam[1] = cz;
    const dx = live.x - cx;
    const dz = live.z - cz;
    const L2 = dx * dx + dz * dz || 1;
    const k = Math.min(1, dt * 8);
    const ease = (f: number, w: number) => (Math.abs(w - f) < 0.01 ? w : f + (w - f) * k);
    let mt = false;
    let mc = false;
    for (let i = 0; i < trunks.length; i++) {
      const p = trunks[i]!;
      const t = ((p.x - cx) * dx + (p.z - cz) * dz) / L2;
      let wT = 1;
      if (t > -0.1 && t < 0.98) {
        // Between camera and hero: the trunk and the low tier edge.
        const d = Math.hypot(p.x - cx - dx * t, p.z - cz - dz * t);
        const r = 1.4 * p.sx + 0.6;
        if (d < r) wT = 0.22 + 0.78 * Math.max(0, (d - r * 0.55) / (r * 0.45));
      }
      // A canopy hanging over the hero hides him from the raised chase camera even with the trunk behind him.
      const dh = Math.hypot(p.x - live.x, p.z - live.z);
      const rc = 2.8 * p.sx + 1.2;
      const wC = Math.min(wT + 0.1, dh < rc ? 0.25 + 0.75 * Math.max(0, (dh - rc * 0.6) / (rc * 0.4)) : 1, 1);
      const nt = ease(fade.t[i]!, wT);
      const nc = ease(fade.c[i]!, wC);
      if (nt !== fade.t[i]) {
        fade.t[i] = nt;
        tA.setX(i, nt);
        mt = true;
      }
      if (nc !== fade.c[i]) {
        fade.c[i] = nc;
        for (let j = 0; j < 3; j++) cA.setX(i * 3 + j, nc);
        mc = true;
      }
    }
    if (mt) tA.needsUpdate = true;
    if (mc) cA.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={tRef} args={[tGeo, mats[0], trunks.length]} castShadow receiveShadow />
      <instancedMesh ref={cRef} args={[cGeo, mats[1], tiers.length]} receiveShadow />
    </>
  );
}

export function HushWood() {
  const lay = useLayout();
  const group = useRef<THREE.Group>(null);
  useEffect(() => {
    treeSolids.set("hush", lay.solids);
    return () => void treeSolids.delete("hush");
  }, [lay]);
  useFrame(() => {
    if (group.current) group.current.visible = !live.house && Math.hypot(live.x - HUSH.x, live.z - HUSH.z) < 150;
  });
  return (
    <group ref={group}>
      <FadeTrees trunks={lay.trunks} tiers={lay.tiers} />
      <Instanced geo={FERN} list={lay.ferns} color="#ffffff" />
      <Instanced geo={CAP} list={lay.caps} color="#9ff0dc" basic />
      <Instanced geo={SLAB} list={lay.slabs} color="#9c937e" />
      <Instanced geo={POST} list={lay.posts} color="#4a3a2c" />
      <Instanced geo={LAMP} list={lay.posts} color="#ffd890" basic lift={1.42} />
    </group>
  );
}
