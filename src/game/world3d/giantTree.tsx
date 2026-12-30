import { payOnce } from "./discovery";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { brookBedY, heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { pondDisc, waterMaterial } from "./lush/water";
import { registerWaterRibbon } from "./lush/waterRuns";
import { LushTree, treeMaterial } from "./lush/trees";
import { LEAF, REG, crownMasses, curve, finish, leafCrown, newBuf, tube } from "./lush/treeKit";
import { addBareDisc, seeded } from "./lush/grid";
import { rockGeo, rockSolidMaterial } from "./rockMat";
import { useGame } from "../store";
import { sfx } from "../audio";
import { CLIMB, MOUTH_0, MOUTH_1, MOUTH_HALF, TREE, VALLEY, passageZ, treeLift } from "./giantTreeData";

// ---- Look pass 3c: the giant tree as a real tree (was a bark box with six green cones). One geometry, the shared
// lush tree material: a vast furrowed trunk raised on buttress roots over the hollow, arched root ribs for the
// tunnel and both mouths, huge limbs (one reaching down to the climb's high branch) and a broad leaf-card crown.
const gtTaper = (n: number, r0: number, r1: number, pw = 1) => Array.from({ length: n }, (_, i) => r0 + (r1 - r0) * Math.pow(i / (n - 1), pw));
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const giantCache = new Map<string, THREE.BufferGeometry>();
// darker old bark; type 3 = broken bark plates (no long furrows that ring round an arch like a slinky)
const GBARK = { lit: new THREE.Color("#7a5e44"), mid: new THREE.Color("#5a4230"), dark: new THREE.Color("#35271c") };
/** Gnarl a centreline: push the inner points about (ends stay put). */
function gnarl(pts: THREE.Vector3[], rnd: () => number, amt: number) {
  for (let i = 1; i < pts.length - 1; i++) pts[i]!.add(V3((rnd() - 0.5) * amt, (rnd() - 0.5) * amt * 0.6, (rnd() - 0.5) * amt));
  return pts;
}
const lumpy = (radii: number[], rnd: () => number, k = 0.28) => radii.map((r) => r * (1 - k / 2 + rnd() * k));
/** Local to the tree base (TREE.x, heightAt(TREE), TREE.z). */
export function giantGeo(lite: boolean) {
  const key = lite ? "L" : "H";
  const hit = giantCache.get(key);
  if (hit) return hit;
  const rnd = seeded(31207);
  const buf = newBuf();
  const y0 = heightAt(TREE.x, TREE.z);
  const gy = (lx: number, lz: number) => heightAt(TREE.x + lx, TREE.z + lz) - y0;
  const pz = (lx: number) => passageZ(TREE.x + lx) - TREE.z;
  const inPassage = (lx: number, lz: number, pad: number) => lx > MOUTH_0 - TREE.x - pad && lx < MOUTH_1 - TREE.x + pad && Math.abs(lz - pz(Math.max(MOUTH_0 - TREE.x, Math.min(MOUTH_1 - TREE.x, lx)))) < MOUTH_HALF + pad;
  // trunk: stands on the hollow's roof and the buttresses
  const top = V3(2, 43, -1);
  const trunk = curve(V3(0.5, 6.4, 1), top, V3(1.2, 0, -0.6), lite ? 8 : 14);
  tube(buf, trunk, gtTaper(trunk.length, 11.5, 3.2, 0.75), { sides: lite ? 18 : 30, pal: GBARK, type: 1, barkScale: 0.45, rnd, flare: 0.3, lobes: 7 });
  // buttress roots: from the lower trunk out and down to the ground, never across the passage
  const legs = lite ? 10 : 14;
  for (let i = 0; i < legs; i++) {
    const a = (i / legs) * Math.PI * 2 + (rnd() - 0.5) * 0.25;
    const d = V3(Math.cos(a), 0, Math.sin(a));
    const fr = 15.5 + rnd() * 4;
    const fx = d.x * fr, fz = 1 + d.z * fr;
    const mx = d.x * fr * 0.62, mz = 1 + d.z * fr * 0.62;
    if (inPassage(fx, fz, 2.8) || inPassage(mx, mz, 2.8)) continue;
    const from = V3(d.x * 6.5, 15 + rnd() * 4, 1 + d.z * 6.5);
    const to = V3(fx, gy(fx, fz) - 1.2, fz);
    const pts = gnarl(curve(from, to, V3(d.x * 2.5, 2.5, d.z * 2.5), lite ? 5 : 8), rnd, 1.6);
    tube(buf, pts, lumpy(gtTaper(pts.length, 5.6 + rnd() * 1.2, 1.4, 0.8), rnd), { sides: lite ? 8 : 12, pal: GBARK, type: 1, barkScale: 0.45, rnd, groundAO: true });
  }
  // arched root ribs over the hollow (a vault you walk through), wider where the root pocket opens to the south
  const rib = (lx: number, W: number, Ws: number, H: number, r: number) => {
    const zc = pz(lx);
    const pts: THREE.Vector3[] = [V3(lx, gy(lx, zc + W) - 0.8, zc + W)];
    const n = lite ? 8 : 12;
    for (let k = 0; k <= n; k++) {
      const th = (k / n) * Math.PI;
      const w = th < Math.PI / 2 ? W : Ws;
      const base = gy(lx, zc);
      const j = k > 0 && k < n ? 1 : 0;
      pts.push(V3(lx + (rnd() - 0.5) * 0.9 * j, base + Math.sin(th) * H + (rnd() - 0.5) * 0.7 * j, zc + Math.cos(th) * w + (rnd() - 0.5) * 0.6 * j));
    }
    pts.push(V3(lx, gy(lx, zc - Ws) - 0.8, zc - Ws));
    const radii = pts.map((_, k) => r * (1.2 - 0.35 * Math.sin((k / (pts.length - 1)) * Math.PI)) * (0.8 + rnd() * 0.4));
    if (lite) {
      tube(buf, pts, radii, { sides: 6, pal: GBARK, type: 3, barkScale: 0.45, rnd, groundAO: true });
      return;
    }
    // Look pass 3f (faceted vault): run the same jittered points through a smooth spline at 2.5x the samples, and
    // more sides, so the arch reads as one curved root instead of kinked straight segments. Same rnd() calls as before.
    const sp = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const m = Math.round(pts.length * 2.5);
    const sm = sp.getSpacedPoints(m - 1);
    const sr = sm.map((_, k) => {
      const f = (k / (m - 1)) * (radii.length - 1);
      const i0 = Math.floor(f), i1 = Math.min(radii.length - 1, i0 + 1);
      const t = f - i0, e = t * t * (3 - 2 * t);
      return radii[i0]! * (1 - e) + radii[i1]! * e;
    });
    tube(buf, sm, sr, { sides: 14, pal: GBARK, type: 3, barkScale: 0.45, rnd, groundAO: true });
  };
  const nRibs = 16;
  for (let i = 0; i <= nRibs; i++) {
    const lx = MOUTH_0 - TREE.x + ((MOUTH_1 - MOUTH_0) * i) / nRibs;
    const pocket = Math.abs(lx - 2) < 3.6;
    rib(lx, 5.9, pocket ? 10.5 : 5.9, 7.6, 1.6);
  }
  rib(MOUTH_0 - TREE.x, 7.2, 7.2, 11, 2.5);
  rib(MOUTH_1 - TREE.x, 7.2, 7.2, 11, 2.5);
  // the climb's high branch: a great limb reaching down to the top step
  const step = CLIMB[CLIMB.length - 1]!;
  const sx = step.x - TREE.x, sz = step.z - TREE.z;
  const limb = curve(V3(sx * 0.35, 24, sz * 0.35), V3(sx * 1.08, gy(sx, sz) + step.y - 1.0, sz * 1.08), V3(0, 2.5, 0), lite ? 5 : 8);
  tube(buf, limb, gtTaper(limb.length, 3.0, 1.3), { sides: lite ? 7 : 10, pal: GBARK, type: 1, barkScale: 0.45, rnd });
  // crown
  const c = V3(2, 47, -1);
  const R = 21, H = 10.5;
  const masses = crownMasses(rnd, c, R, H, 9);
  for (let i = 1; i < masses.length; i++) {
    const m = masses[i]!;
    const from = V3(top.x * 0.75, 30 + rnd() * 6, top.z * 0.75);
    const to = m.p.clone().lerp(c, 0.3);
    const pts = curve(from, to, V3(0, (to.y - from.y) * 0.35, 0), lite ? 4 : 6);
    tube(buf, pts, gtTaper(pts.length, 3.2, 0.7), { sides: lite ? 6 : 9, pal: GBARK, type: 1, barkScale: 0.45, rnd, sway: 0.01 });
  }
  leafCrown(buf, rnd, { c, R, H }, masses, { clusters: lite ? 260 : 720, cards: lite ? 2 : 3, size: lite ? 5.6 : 4.2, pal: LEAF, reg: REG.broad, sway: 0.04 });
  // the climb: gnarled rooty stumps (were 3.4 m boxes), tops cut flat to stand on
  CLIMB.forEach((st, i) => {
    const lx = st.x - TREE.x, lz = st.z - TREE.z;
    const lift = treeLift(st.x, st.z);
    const topY = gy(lx, lz) - lift + Math.max(0.5, lift);
    const h = Math.max(0.5, lift) + 1.2;
    // each stump its own girth, lean and twist, so neighbours never read as a stack of cylinders
    const r0 = 1.55 + rnd() * 0.6;
    const lean = V3((rnd() - 0.5) * 0.9, 0, (rnd() - 0.5) * 0.9);
    const pts = gnarl(curve(V3(lx - lean.x * 0.5, topY - h, lz - lean.z * 0.5), V3(lx + lean.x * 0.3, topY, lz + lean.z * 0.3), V3(lean.x * 0.4, 0, lean.z * 0.4), lite ? 4 : 7), rnd, 0.5);
    // Run 481 GIANT_TREE: barrel-bellied stumps with a root flare and a rounded, mossy rim, not straight posts
    const radii = lumpy(gtTaper(pts.length, r0 * 1.25, r0 * 0.92, 0.6), rnd, 0.22).map((r, k, a) => {
      const t = k / (a.length - 1);
      return r * (1 + 0.16 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.22 * Math.pow(1 - t, 3));
    });
    radii[radii.length - 1] = r0 * 0.8;
    if (radii.length > 2) radii[radii.length - 2] = Math.max(radii[radii.length - 2]!, r0 * 1.02);
    tube(buf, pts, radii, { sides: lite ? 10 : 16, pal: GBARK, type: 1, barkScale: 0.6, rnd, flare: 0.9, lobes: 3 + (i % 4) });
    // flat cut top (a fan), lighter heartwood
    const tp = pts[pts.length - 1]!;
    const S = lite ? 9 : 14;
    const heart = new THREE.Color("#a08462");
    for (let k = 0; k < S; k++) {
      for (const a of [k, k + 1, -1]) {
        const ang = (a / S) * Math.PI * 2;
        const rr = a < 0 ? 0 : r0 * 0.95 * (1 + 0.06 * Math.sin(ang * 3 + i));
        buf.pos.push(tp.x + Math.cos(ang) * rr, tp.y + 0.02 + (a < 0 ? 0.04 : 0), tp.z + Math.sin(ang) * rr);
        buf.nrm.push(0, 1, 0);
        // a moss rim creeping over the cut edge
        const mk = a < 0 ? 0 : 0.35 + 0.35 * Math.sin(ang * 2 + i * 1.7);
        buf.col.push(heart.r * (1 - mk) + 0.25 * mk, heart.g * (1 - mk) + 0.36 * mk, heart.b * (1 - mk) + 0.14 * mk);
        buf.sway.push(0);
        buf.uv.push(0.5, 1.0);
        buf.bark.push(Math.cos(ang) * rr * 2, Math.sin(ang) * rr * 2, 3);
      }
    }
    // two roots off each stump into the ground
    for (let q = 0; q < 5; q++) {
      const a = rnd() * Math.PI * 2;
      const d = V3(Math.cos(a), 0, Math.sin(a));
      const e = V3(lx + d.x * 4.2, 0, lz + d.z * 4.2);
      e.y = gy(e.x, e.z) - 0.4;
      const rp = curve(V3(lx + d.x * 1.2, topY - h * 0.55, lz + d.z * 1.2), e, V3(0, 0.5, 0), 4);
      tube(buf, rp, gtTaper(rp.length, 0.75, 0.15), { sides: 6, pal: GBARK, type: 1, barkScale: 0.6, rnd });
    }
  });
  // moss and damp at the feet of every root, arch and stump: wood within ~3 m of the ground goes dark and green
  {
    const moss = new THREE.Color("#3f5a26"), mossL = new THREE.Color("#5f7a34"), tmpC = new THREE.Color();
    for (let i = 0; i < buf.pos.length / 3; i++) {
      if (buf.bark[i * 3 + 2]! < 0.5) continue;
      const x = buf.pos[i * 3]!, y = buf.pos[i * 3 + 1]!, z = buf.pos[i * 3 + 2]!;
      const above = y - gy(x, z);
      const k = Math.max(0, Math.min(1, 1 - above / 3.2));
      if (k <= 0) continue;
      const n = 0.5 + 0.5 * Math.sin(x * 0.9 + z * 1.3) * Math.sin(z * 0.7 - x * 0.4 + y * 1.1);
      tmpC.setRGB(buf.col[i * 3]!, buf.col[i * 3 + 1]!, buf.col[i * 3 + 2]!).multiplyScalar(1 - 0.35 * k);
      tmpC.lerp(n > 0.5 ? mossL : moss, k * (0.35 + 0.5 * n));
      buf.col[i * 3] = tmpC.r; buf.col[i * 3 + 1] = tmpC.g; buf.col[i * 3 + 2] = tmpC.b;
    }
  }
  const g = finish(buf);
  giantCache.set(key, g);
  return g;
}

function Tunnel() {
  const ribs = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const x = MOUTH_0 + (MOUTH_1 - MOUTH_0) * t;
    const z = passageZ(x);
    const y = heightAt(x, z);
    ribs.push({ x, y, z, t });
  }
  return (
    <group>
      {ribs.map((r, i) => (
        <group key={i} position={[r.x, r.y, r.z]}>
          {i % 5 === 1 ? (
            <mesh geometry={mushGeo()} position={[0.8, 0, -(MOUTH_HALF - 0.4)]} scale={0.9 + (i % 3) * 0.15}>
              {lamb(i % 2 ? "#c45a48" : "#d8c060")}
            </mesh>
          ) : null}
          {/* glowing bracket fungus on the root wall (was a pale board floating mid-tunnel) */}
          {i % 6 === 3
            ? [0, 1, 2].map((k) => (
                <mesh key={k} position={[-0.6 + k * 0.5, 1.4 + k * 0.45, -(MOUTH_HALF + 0.05)]} rotation={[0, -Math.PI / 2, 0]} scale={1 - k * 0.18}>
                  <cylinderGeometry args={[0.34, 0.38, 0.07, 10, 1, false, 0, Math.PI]} />
                  {lamb("#e8d9a0", { emissive: "#ffe7a0", emit: 0.55 })}
                </mesh>
              ))
            : null}
        </group>
      ))}
    </group>
  );
}

let mush: THREE.BufferGeometry | null = null;
/** A small lathe-turned toadstool: stem, a domed cap with a rolled rim. */
function mushGeo() {
  if (mush) return mush;
  const prof: [number, number][] = [[0.0, 0.0], [0.07, 0.0], [0.06, 0.16], [0.05, 0.24], [0.26, 0.24], [0.27, 0.27], [0.22, 0.34], [0.12, 0.4], [0.0, 0.42]];
  mush = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), 12);
  return mush;
}
let log: THREE.BufferGeometry | null = null;
function logGeo() {
  if (log) return log;
  const rnd = seeded(777);
  const b = newBuf();
  const pts = gnarl(curve(V3(0.1, 0, -2.4), V3(-0.1, 0.05, 2.4), V3(0.12, 0.06, 0), 8), rnd, 0.08);
  tube(b, pts, lumpy(pts.map(() => 0.34), rnd, 0.12), { sides: 10, pal: GBARK, type: 3, barkScale: 0.8, rnd });
  log = finish(b);
  return log;
}
let pot: THREE.BufferGeometry | null = null;
function potGeo() {
  if (pot) return pot;
  const pr: THREE.Vector2[] = [];
  const prof: [number, number][] = [[0.0, 0], [0.26, 0.02], [0.4, 0.2], [0.43, 0.38], [0.36, 0.58], [0.22, 0.7], [0.2, 0.78], [0.26, 0.84], [0.24, 0.86], [0.17, 0.8]];
  for (const [r, h] of prof) pr.push(new THREE.Vector2(r, h));
  pot = new THREE.LatheGeometry(pr, 16);
  return pot;
}

function Trunk() {
  const y = heightAt(TREE.x, TREE.z);
  const lite = live.quality !== "high";
  return (
    <group position={[TREE.x, y, TREE.z]}>
      <mesh geometry={giantGeo(lite)} material={treeMaterial()} castShadow receiveShadow />
      {/* Vine at the mouth: hangs from the underside of the trunk. */}
      <mesh position={[-6, 6.0, -MOUTH_HALF - 0.2]}>
        <cylinderGeometry args={[0.1, 0.16, 6.0, 6]} />
        {lamb("#2f6a34")}
      </mesh>
    </group>
  );
}

function ValleyBowl() {
  const y = heightAt(VALLEY.x, VALLEY.z);
  const segs = 18;
  return (
    <group>
      {Array.from({ length: segs }, (_, i) => {
        const a = (i / segs) * Math.PI * 2;
        let d = a - Math.PI;
        if (d > Math.PI) d -= Math.PI * 2;
        if (Math.abs(d) < 0.55) return null;
        const x = VALLEY.x + Math.cos(a) * 24;
        const z = VALLEY.z + Math.sin(a) * 24;
        const gy = heightAt(x, z);
        return (
          <mesh key={i} geometry={rockGeo(1, i % 6)} material={rockSolidMaterial(i % 2 ? "#8a7a66" : "#7a6c5a", 0.075, 1.15)} position={[x, gy + 4.5, z]} rotation={[0, -a + 0.3 * Math.sin(i * 2.1), 0]} scale={[3.6, 7.2, 5.4]} castShadow receiveShadow />
        );
      })}
      <mesh position={[VALLEY.x, y + 0.04, VALLEY.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[16, 20]} />
        {lamb("#6a9a48")}
      </mesh>
      <mesh geometry={valleyPond()} material={waterMaterial("calm")} position={[VALLEY.x + 4, y + 0.08, VALLEY.z + 2]} />
      {/* the valley stone (its cache is a quest trigger by position) */}
      <mesh geometry={rockGeo(1, 4)} material={rockSolidMaterial("#cfc6b8", 0.09, 1.0)} position={[VALLEY.x - 6, y + 1.3, VALLEY.z + 4]} scale={[0.75, 1.75, 0.55]} castShadow receiveShadow />
      <Deer />
    </group>
  );
}

// Look pass 3c: the valley deer from smooth tapered tubes (was boxes): barrel body, neck, long head, ears, tail and
// four slim legs that still swing in diagonal pairs.
const DEER_PAL = { lit: new THREE.Color("#b98450"), mid: new THREE.Color("#8f5e34"), dark: new THREE.Color("#5e3c22") };
let deerGeos: { body: THREE.BufferGeometry; leg: THREE.BufferGeometry } | null = null;
function deerGeo() {
  if (deerGeos) return deerGeos;
  const rnd = seeded(4242);
  const o = { sides: 10, pal: DEER_PAL, type: 1 as const, rnd };
  const b = newBuf();
  tube(b, curve(V3(0, 0.74, 0.46), V3(0, 0.8, -0.42), V3(0, 0.04, 0), 8), [0.06, 0.15, 0.2, 0.22, 0.22, 0.21, 0.19, 0.15, 0.08], o);
  tube(b, curve(V3(0, 0.82, -0.34), V3(0, 1.14, -0.52), V3(0, 0, 0.04), 5), [0.12, 0.1, 0.085, 0.075, 0.07, 0.07], o);
  tube(b, curve(V3(0, 1.15, -0.48), V3(0, 1.03, -0.78), V3(0, 0.03, 0), 5), [0.07, 0.085, 0.075, 0.06, 0.042, 0.02], o);
  for (const sx of [-1, 1]) tube(b, curve(V3(sx * 0.04, 1.19, -0.5), V3(sx * 0.14, 1.3, -0.46), V3(0, 0.02, 0), 3), [0.03, 0.035, 0.025, 0.006], o);
  tube(b, curve(V3(0, 0.84, 0.44), V3(0, 0.7, 0.56), V3(0, 0.03, 0), 3), [0.04, 0.045, 0.03, 0.006], { ...o, pal: { lit: new THREE.Color("#f0e6d8"), mid: new THREE.Color("#d8ccbc"), dark: new THREE.Color("#a89a88") } });
  const l = newBuf();
  tube(l, curve(V3(0, 0.06, 0), V3(0, -0.5, 0.02), V3(0, 0, -0.03), 5), [0.07, 0.05, 0.035, 0.03, 0.026, 0.022], { ...o, sides: 7 });
  const fix = (g: THREE.BufferGeometry) => (g.deleteAttribute("aBark"), g.deleteAttribute("aSway"), g);
  deerGeos = { body: fix(finish(b)), leg: fix(finish(l)) };
  return deerGeos;
}
function Deer() {
  const ref = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime * 0.25;
    const x = VALLEY.x + Math.sin(t) * 6;
    const z = VALLEY.z - 6 + Math.cos(t * 0.8) * 3;
    ref.current.position.set(x, heightAt(x, z), z);
    ref.current.rotation.y = t;
    // An easy walk: diagonal pairs swing together, cadence matched to its ~1.5 m/s drift.
    const ph = clock.elapsedTime * 5.2;
    legs.current.forEach((l, i) => {
      if (l) l.rotation.x = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.38;
    });
  });
  const g = deerGeo();
  const legAt: [number, number][] = [
    [-0.1, -0.3],
    [0.1, -0.3],
    [-0.1, 0.32],
    [0.1, 0.32],
  ];
  return (
    <group ref={ref} name="wildValleyDeer">
      <mesh geometry={g.body} castShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      {legAt.map(([x, z], i) => (
        <group
          key={i}
          ref={(el) => {
            legs.current[i] = el;
          }}
          position={[x, 0.56, z]}
        >
          <mesh geometry={g.leg} castShadow>
            <meshLambertMaterial vertexColors />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function ForestLane() {
  const spots = [
    [250, 58],
    [268, 88],
    [286, 48],
    [274, 96],
    [240, 78],
    [296, 90],
  ];
  return (
    <group>
      {spots.map(([x, z], i) => {
        const y = heightAt(x!, z!);
        return (
          <LushTree key={i} kind="pine" variant={i} scale={0.62 + (i % 3) * 0.06} position={[x!, y - 0.1, z!]} rotation={[0, i * 1.7, 0]} />
        );
      })}
      {/* Run 140: the brook follows the valley floor (it was one flat 46 m plane at the centre's height: ~2 m in the air at one end, buried at the other). */}
      {/* Look pass 3f: real river water (turquoise depth, clear shallow banks, soft ripples), not a flat blue strip. */}
      <mesh geometry={brookGeo()} material={waterMaterial("river")} position={[270, 0, 50]} />
      {/* a fallen log over the brook (was a plank box) */}
      <mesh geometry={logGeo()} material={treeMaterial()} position={[270, brookY(0) + 0.14, 50]} castShadow receiveShadow />
    </group>
  );
}

let pond: THREE.BufferGeometry | null = null;
addBareDisc(VALLEY.x + 4, VALLEY.z + 2, 4.9);
function valleyPond() {
  return (pond ??= pondDisc(4.2, 3.6, (a) => 1 + 0.12 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5)));
}
let brook: THREE.BufferGeometry | null = null;
/** Brook surface t metres along it: 0.2 m over its carved bed (field.ts brookChannel). */
function brookY(t: number) {
  return brookBedY(t) + 0.2;
}
function brookGeo() {
  if (brook) return brook;
  const g = new THREE.PlaneGeometry(46, 3.4, 46, 6);
  // aEdge: 0 mid-stream, 1 at the banks (the water shader goes deep turquoise in the middle, clear at the edge).
  const uv = g.attributes.uv;
  const edge = new Float32Array(uv.count);
  for (let i = 0; i < uv.count; i++) edge[i] = Math.pow(Math.abs(uv.getY(i) - 0.5) * 2, 1.4);
  g.setAttribute("aEdge", new THREE.BufferAttribute(edge, 1));
  g.rotateZ(0.12);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const ax = Math.cos(0.12);
  const az = -Math.sin(0.12);
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, brookY(pos.getX(i) * ax + pos.getZ(i) * az));
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  // Look pass 3g: register the surface so no grass grows through the brook or on its bank lip.
  registerWaterRibbon("giantBrook", pos.array, g.index!.array, 270, 0, 50);
  brook = g;
  return g;
}

export function GiantTree() {
  const seen = useRef(false);
  const pocket = useRef(false);
  const branch = useRef(false);
  const stone = useRef(false);
  useFrame(() => {
    const zc = passageZ(live.x);
    const emerging = live.x > MOUTH_1 - 2 && Math.abs(live.z - passageZ(MOUTH_1)) < 6;
    if (!seen.current && emerging && !useGame.getState().quests?.sawValley) {
      seen.current = true;
      useGame.getState().setQuest("sawValley", 1);
      live.banner = "A hidden valley.";
      live.objective = "The tree was the door.";
      sfx.secretFound();
    }
    const midZ = passageZ(TREE.x + 2);
    if (!pocket.current && Math.abs(live.x - (TREE.x + 2)) < 2.4 && live.z < midZ - 5 && live.z > midZ - 9) {
      pocket.current = true;
      if (!useGame.getState().quests?.treePocket) {
        useGame.getState().setQuest("treePocket", 1);
        payOnce("giantTree#1", 16);
        live.banner = "A pocket in the roots.";
        sfx.secretFound();
      }
    }
    const top = CLIMB[CLIMB.length - 1]!;
    if (!branch.current && Math.hypot(live.x - top.x, live.z - top.z) < 2 && !useGame.getState().quests?.treeBranch) {
      branch.current = true;
      useGame.getState().setQuest("treeBranch", 1);
      payOnce("giantTree#2", 20);
      live.banner = "A cache on the high branch. +20 glimmers.";
      sfx.secretFound();
    }
    if (!stone.current && Math.hypot(live.x - (VALLEY.x - 6), live.z - (VALLEY.z + 4)) < 1.8 && !useGame.getState().quests?.valleyStone) {
      stone.current = true;
      useGame.getState().setQuest("valleyStone", 1);
      payOnce("giantTree#3", 14);
      live.banner = "A cache under the valley stone. +14 glimmers.";
      sfx.ok();
    }
  });
  const y = heightAt(TREE.x, TREE.z);
  return (
    <group>
      <Trunk />
      <Tunnel />
      <ValleyBowl />
      <ForestLane />
      {/* the root-pocket cache: a lathe-turned clay pot by a mossy stone (were a sign board and a box) */}
      <mesh geometry={potGeo()} position={[TREE.x + 2, y + 0.02, passageZ(TREE.x + 2) - 7.4]} castShadow receiveShadow>
        <meshLambertMaterial color="#c9905a" />
      </mesh>
      <mesh geometry={rockGeo(1, 2)} material={rockSolidMaterial("#8a8070", 0.09, 1.0)} position={[TREE.x + 3.1, y + 0.25, passageZ(TREE.x + 2) - 7.0]} scale={[0.6, 0.45, 0.5]} castShadow receiveShadow />
    </group>
  );
}
