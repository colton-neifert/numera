/**
 * Run 451b KITE_WIND_TRAILS (Payton t1311u), finished in Run 500 (NUM-66): while gliding, the kite leaves thin white
 * wind-streak trails from its four corners, like the sword's swing trail. World-space samples of each corner, drawn as
 * one vertex-coloured ribbon. One draw call, no texture, and no per-frame allocations: samples live in fixed ring
 * buffers and the index buffer is built once (iPad-safe).
 * The mesh lives in the scene root so the hero's own transform never moves the streaks.
 *
 * Run 514 KITE_SOFT_TRAILS (NUM-83, Kal t1441u: "the lines behind it look too much like a drawn line. It needs to be
 * kind of like, you can see through it a little"): the streaks are now soft, see-through wisps instead of solid drawn
 * lines. Normal (alpha) blending instead of additive, a low translucent peak opacity, a soft alpha fade along the
 * streak and across its width (edges fade to nothing, via a 3-vertex cross-section: edge / middle / edge), a soft
 * sky-tinted off-white colour, and a thinner ribbon that tapers to a point at the tail.
 */
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";

/** Seconds a streak stays on screen. */
export const KITE_TRAIL_LIFE = 0.22;
const MAX = 18; // samples per corner
/** Longest streak (m) from a corner to its tail. */
export const KITE_TRAIL_MAX_M = 1.6;
/** Half-width (m) of a streak at the corner (Run 500: 0.022; Run 514: thinner). */
export const KITE_TRAIL_HALF_W = 0.016;
/** Run 514: peak opacity in the middle of a streak right at the corner (was effectively ~0.9 solid white, additive). */
export const KITE_TRAIL_OPACITY = 0.34;
/** Run 514: soft sky-tinted off-white (linear-ish 0..1 rgb). */
export const KITE_TRAIL_TINT: [number, number, number] = [0.86, 0.92, 1.0];
/** Vertices across the ribbon: left edge, middle, right edge (edges carry zero alpha for a soft edge). */
const ACROSS = 3;
/** The four kite corners in the deploy group's local space (the wooden spar tips). */
export const KITE_CORNERS: [number, number, number][] = [
  [0, 0.92, 0.01],
  [0, -0.78, 0.01],
  [-1.02, 0.08, 0],
  [1.02, 0.08, 0],
];

/**
 * Run 500 streak brightness (kept for reference/tests of the old look): pow(f, 1.1) * 0.9 * fade.
 * Run 514 no longer draws with it; see kiteStreakAlpha.
 */
export function kiteStreakBright(f: number, fade: number): number {
  return Math.pow(Math.max(0, Math.min(1, f)), 1.1) * 0.9 * fade;
}

/**
 * Run 514: streak opacity in the middle of the ribbon at fraction f along it (1 at the corner, 0 at the tail),
 * scaled by the fade-in/out. Soft ease along the streak: fades gently near the corner and smoothly to nothing
 * at the tail, never above KITE_TRAIL_OPACITY, so the sky always shows through.
 */
export function kiteStreakAlpha(f: number, fade: number): number {
  const x = Math.max(0, Math.min(1, f));
  const s = x * x * (3 - 2 * x); // smoothstep: soft start and soft end
  return s * KITE_TRAIL_OPACITY * Math.max(0, Math.min(1, fade));
}

/** Run 514: half-width factor along the streak: full-ish at the corner, tapering to a point at the tail. */
export function kiteStreakWidth(f: number): number {
  const x = Math.max(0, Math.min(1, f));
  return 0.08 + 0.92 * Math.sqrt(x);
}

export function KiteWindTrail({ deploy }: { deploy: RefObject<THREE.Group | null> }) {
  const { scene, camera } = useThree();
  // Fixed ring buffers: [corner][slot] xyz, plus count and start per corner.
  const buf = useMemo(
    () => ({
      xyz: KITE_CORNERS.map(() => new Float32Array(MAX * 3)),
      n: new Int32Array(KITE_CORNERS.length),
    }),
    [],
  );
  const fade = useRef(0);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const verts = KITE_CORNERS.length * MAX * ACROSS;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage));
    // RGBA vertex colours: the 4th component is the per-vertex opacity (soft edges + fade along the streak).
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(verts * 4), 4).setUsage(THREE.DynamicDrawUsage));
    const idx = new Uint16Array(KITE_CORNERS.length * (MAX - 1) * (ACROSS - 1) * 6);
    g.setIndex(new THREE.BufferAttribute(idx, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    [],
  );
  const mesh = useMemo(() => {
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = 996;
    m.visible = false;
    m.name = "kiteWindTrail";
    return m;
  }, [geo, mat]);
  useEffect(() => {
    scene.add(mesh);
    return () => {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    };
  }, [scene, mesh, geo, mat]);
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), q: new THREE.Vector3(), dir: new THREE.Vector3(), view: new THREE.Vector3(), side: new THREE.Vector3(), cam: new THREE.Vector3() }), []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(0.1, dtRaw);
    const d = deploy.current;
    const on = Boolean(live.gliding && d && d.visible);
    fade.current += ((on ? 1 : 0) - fade.current) * Math.min(1, dt * (on ? 6 : 4));
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const col = geo.getAttribute("color") as THREE.BufferAttribute;
    const idxAttr = geo.getIndex() as THREE.BufferAttribute;
    const idx = idxAttr.array as Uint16Array;
    camera.getWorldPosition(tmp.cam);
    let ic = 0;
    for (let c = 0; c < KITE_CORNERS.length; c++) {
      const xyz = buf.xyz[c]!;
      let n = buf.n[c]!;
      if (on && d) {
        d.updateWorldMatrix(true, false);
        const k = KITE_CORNERS[c]!;
        tmp.p.set(k[0], k[1], k[2]).applyMatrix4(d.matrixWorld);
        let add = n === 0;
        if (!add) {
          const j = (n - 1) * 3;
          const dx = xyz[j]! - tmp.p.x, dy = xyz[j + 1]! - tmp.p.y, dz = xyz[j + 2]! - tmp.p.z;
          add = dx * dx + dy * dy + dz * dz > 0.0025;
        }
        if (add) {
          if (n === MAX) {
            xyz.copyWithin(0, 3);
            n--;
          }
          xyz[n * 3] = tmp.p.x;
          xyz[n * 3 + 1] = tmp.p.y;
          xyz[n * 3 + 2] = tmp.p.z;
          n++;
        }
      } else if (n > 0) {
        // not gliding: the tail catches up by dropping old samples
        xyz.copyWithin(0, 3);
        n--;
      }
      // Length cap: drop oldest while the tail is farther than KITE_TRAIL_MAX_M from the newest sample.
      const distToNewest = (i: number) => {
        const a = i * 3, b = (n - 1) * 3;
        return Math.hypot(xyz[a]! - xyz[b]!, xyz[a + 1]! - xyz[b + 1]!, xyz[a + 2]! - xyz[b + 2]!);
      };
      while (n > 2 && distToNewest(0) > KITE_TRAIL_MAX_M) {
        xyz.copyWithin(0, 3);
        n--;
      }
      if (n === 2) {
        const dd = distToNewest(0);
        if (dd > KITE_TRAIL_MAX_M) {
          const t = 1 - KITE_TRAIL_MAX_M / dd;
          for (let k = 0; k < 3; k++) xyz[k] = xyz[k]! + (xyz[3 + k]! - xyz[k]!) * t;
        }
      }
      buf.n[c] = n;
      if (n < 2 || fade.current < 0.02) continue;
      const base = c * MAX * ACROSS;
      const nb = (n - 1) * 3;
      for (let i = 0; i < n; i++) {
        const a = i * 3;
        const pa = Math.max(0, i - 1) * 3, qa = Math.min(n - 1, i + 1) * 3;
        tmp.dir.set(xyz[qa]! - xyz[pa]!, xyz[qa + 1]! - xyz[pa + 1]!, xyz[qa + 2]! - xyz[pa + 2]!);
        if (tmp.dir.lengthSq() < 1e-8) tmp.dir.set(0, 0, 1);
        tmp.view.set(tmp.cam.x - xyz[a]!, tmp.cam.y - xyz[a + 1]!, tmp.cam.z - xyz[a + 2]!);
        tmp.side.crossVectors(tmp.dir, tmp.view);
        if (tmp.side.lengthSq() < 1e-8) tmp.side.set(1, 0, 0);
        const f = Math.max(0, 1 - Math.hypot(xyz[a]! - xyz[nb]!, xyz[a + 1]! - xyz[nb + 1]!, xyz[a + 2]! - xyz[nb + 2]!) / KITE_TRAIL_MAX_M);
        const w = KITE_TRAIL_HALF_W * kiteStreakWidth(f);
        tmp.side.normalize().multiplyScalar(w);
        const alpha = kiteStreakAlpha(f, fade.current);
        const v = base + i * ACROSS;
        pos.setXYZ(v, xyz[a]! - tmp.side.x, xyz[a + 1]! - tmp.side.y, xyz[a + 2]! - tmp.side.z);
        pos.setXYZ(v + 1, xyz[a]!, xyz[a + 1]!, xyz[a + 2]!);
        pos.setXYZ(v + 2, xyz[a]! + tmp.side.x, xyz[a + 1]! + tmp.side.y, xyz[a + 2]! + tmp.side.z);
        col.setXYZW(v, KITE_TRAIL_TINT[0], KITE_TRAIL_TINT[1], KITE_TRAIL_TINT[2], 0);
        col.setXYZW(v + 1, KITE_TRAIL_TINT[0], KITE_TRAIL_TINT[1], KITE_TRAIL_TINT[2], alpha);
        col.setXYZW(v + 2, KITE_TRAIL_TINT[0], KITE_TRAIL_TINT[1], KITE_TRAIL_TINT[2], 0);
      }
      for (let i = 0; i < n - 1; i++) {
        const a = base + i * ACROSS;
        const b = a + ACROSS;
        // left half quad (edge -> middle), then right half quad (middle -> edge)
        idx[ic++] = a;
        idx[ic++] = a + 1;
        idx[ic++] = b;
        idx[ic++] = a + 1;
        idx[ic++] = b + 1;
        idx[ic++] = b;
        idx[ic++] = a + 1;
        idx[ic++] = a + 2;
        idx[ic++] = b + 1;
        idx[ic++] = a + 2;
        idx[ic++] = b + 2;
        idx[ic++] = b + 1;
      }
    }
    if (ic === 0) {
      mesh.visible = false;
      return;
    }
    geo.setDrawRange(0, ic);
    idxAttr.needsUpdate = true;
    pos.needsUpdate = true;
    col.needsUpdate = true;
    mesh.visible = true;
  });
  return null;
}
