/**
 * Run 367 LEDGES (NUM-36): instanced stratified rock skirts and merged grassy caps for the field terraces.
 * iPad-safe: a handful of shared geometries, one instanced rock draw per variant, one merged cap mesh, tufts
 * only on high quality and when nearby. No box or sphere primitives.
 */
import { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { fieldRockMaterial, smoothByPosition } from "./rockMat";
import { grassClumpGeo } from "./grassClump";
import { turfColor, turfTint, groundShade, GROUND } from "./lush/palette";
import { gfxLevel } from "./lush/atmo";
import { heightAt } from "./field";
import { useDisposable } from "./useDisposable";
import { FIELD_LEDGES, fieldLedgeLift, shotLedge, type FieldLedge } from "./fieldLedges";

if (typeof window !== "undefined") (window as any).__fieldLedges = { FIELD_LEDGES, fieldLedgeLift, shotLedge, heightAt };

function hash(i: number, j: number) {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Unit terrace skirt: height 1, roughly radius 1, layered belts with a battered lip. */
export function ledgeRockGeo(variant: number, lite: boolean) {
  const sides = lite ? 9 : 12;
  const belts = lite ? 4 : 6;
  const pos: number[] = [];
  const ring = (k: number) => {
    const t = k / belts;
    const lip = k % 2 === 0 ? 0.09 : -0.05;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + variant * 0.17;
      const n = hash(i + variant * 3, k + 8) - 0.5;
      const r = 1.08 - 0.14 * t + lip + n * 0.08;
      const y = t + (hash(i, k + variant) - 0.5) * 0.04 * (t > 0 && t < 1 ? 1 : 0);
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.max(-0.12, y), Math.sin(a) * r));
    }
    return pts;
  };
  const rings = Array.from({ length: belts + 1 }, (_, k) => ring(k));
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  for (let k = 0; k < belts; k++) {
    const a = rings[k]!;
    const b = rings[k + 1]!;
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      // Winding so the outside faces outward (CCW when viewed from outside).
      tri(a[i]!, a[j]!, b[j]!);
      tri(a[i]!, b[j]!, b[i]!);
    }
  }
  // Buried under-foot so the skirt sits in the turf; a thin rock rim on the top (the cap covers the middle).
  const top = rings[belts]!;
  const bot = rings[0]!;
  const midBot = new THREE.Vector3(0, -0.14, 0);
  const midTop = new THREE.Vector3(0, 1.0, 0);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    const ti = top[i]!.clone();
    const tj = top[j]!.clone();
    // A full rock deck under the grass cap, plus a slightly raised lip at the rim.
    tri(ti, midTop, tj);
    tri(bot[j]!, bot[i]!, midBot);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  smoothByPosition(g, 42);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

function capMesh(ledges: FieldLedge[]) {
  const pos: number[] = [];
  const col: number[] = [];
  const tmp = new THREE.Color();
  const sides = 12;
  const TH = 0.09;
  const paint = (x: number, z: number, mul = 1) => {
    turfColor(groundShade(x, z), tmp);
    turfTint(x, z, tmp);
    tmp.r *= mul; tmp.g *= mul; tmp.b *= mul;
    return tmp;
  };
  const push = (x: number, y: number, z: number, mul: number) => {
    pos.push(x, y, z);
    paint(x, z, mul);
    col.push(tmp.r, tmp.g, tmp.b);
  };
  const tri = (ax: number, ay: number, az: number, am: number, bx: number, by: number, bz: number, bm: number, cx: number, cy: number, cz: number, cm: number) => {
    push(ax, ay, az, am); push(bx, by, bz, bm); push(cx, cy, cz, cm);
  };
  for (const L of ledges) {
    const gy = heightAt(L.x, L.z);
    const yTop = gy + L.h + 0.02;
    const yBot = yTop - TH;
    const c = Math.cos(L.yaw);
    const s = Math.sin(L.yaw);
    const pts: { x: number; z: number }[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const n = 0.97 + (hash(i, L.variant + 4) - 0.5) * 0.04;
      const lx = Math.cos(a) * L.rx * n;
      const lz = Math.sin(a) * L.rz * n;
      pts.push({ x: L.x + c * lx + s * lz, z: L.z - s * lx + c * lz });
    }
    const cx = L.x, cz = L.z;
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const a = pts[i]!, b = pts[j]!;
      // Top, viewed from above (CCW in +Y).
      tri(cx, yTop, cz, 1, b.x, yTop, b.z, 1, a.x, yTop, a.z, 1);
      // Dirt underside.
      tri(cx, yBot, cz, 0.45, a.x, yBot, a.z, 0.45, b.x, yBot, b.z, 0.45);
      // Grassy edge.
      tri(a.x, yTop, a.z, 0.85, b.x, yTop, b.z, 0.85, b.x, yBot, b.z, 0.7);
      tri(a.x, yTop, a.z, 0.85, b.x, yBot, b.z, 0.7, a.x, yBot, a.z, 0.7);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function tuftList(ledges: FieldLedge[], low: boolean) {
  if (low) return [] as { x: number; y: number; z: number; s: number; ry: number }[];
  const out: { x: number; y: number; z: number; s: number; ry: number }[] = [];
  for (const L of ledges) {
    const gy = heightAt(L.x, L.z) + L.h + 0.04;
    const n = 3 + (L.variant % 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash(L.variant, i) * 0.7;
      const r = 0.25 + hash(i, L.variant + 2) * 0.45;
      const lx = Math.cos(a) * L.rx * r;
      const lz = Math.sin(a) * L.rz * r;
      const c = Math.cos(L.yaw);
      const s = Math.sin(L.yaw);
      out.push({
        x: L.x + c * lx + s * lz,
        y: gy,
        z: L.z - s * lx + c * lz,
        s: 0.85 + hash(i, 5) * 0.5,
        ry: a,
      });
    }
  }
  return out;
}

function RockBank({ variant, list }: { variant: number; list: FieldLedge[] }) {
  const gl = useThree((s) => s.gl);
  const lite = gfxLevel(gl) !== "high";
  const geo = useDisposable(() => ledgeRockGeo(variant, lite), [variant, lite]);
  const mat = useMemo(() => fieldRockMaterial("#8a8478"), []);
  const inst = useDisposable(() => new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), [geo, mat, list.length]);
  useMemo(() => {
    const o = new THREE.Object3D();
    list.forEach((L, i) => {
      const gy = heightAt(L.x, L.z);
      o.position.set(L.x, gy, L.z);
      o.rotation.set(0, L.yaw, 0);
      o.scale.set(L.rx, L.h, L.rz);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.userData.grapple = "stone";
    inst.count = list.length;
  }, [inst, list]);
  if (!list.length) return null;
  return <primitive object={inst} />;
}

export function FieldLedges() {
  const gl = useThree((s) => s.gl);
  const low = gfxLevel(gl) !== "high";
  const byVar = useMemo(() => {
    const m = new Map<number, FieldLedge[]>();
    for (const L of FIELD_LEDGES) {
      const k = L.variant % 6;
      const b = m.get(k);
      if (b) b.push(L);
      else m.set(k, [L]);
    }
    return m;
  }, []);
  const caps = useDisposable(() => capMesh(FIELD_LEDGES), []);
  const capMat = useMemo(
    () => new THREE.MeshLambertMaterial({ vertexColors: true }),
    [],
  );
  const tufts = useMemo(() => tuftList(FIELD_LEDGES, low), [low]);
  const clump = useDisposable(() => grassClumpGeo().clone(), []);
  const tuftMat = useMemo(() => new THREE.MeshLambertMaterial({ color: GROUND.base, polygonOffset: true, polygonOffsetFactor: -2 }), []);
  const tuftMesh = useDisposable(() => new THREE.InstancedMesh(clump, tuftMat, Math.max(1, tufts.length)), [clump, tuftMat, tufts.length]);
  useMemo(() => {
    const o = new THREE.Object3D();
    tufts.forEach((t, i) => {
      o.position.set(t.x, t.y, t.z);
      o.rotation.set(0, t.ry, 0);
      o.scale.setScalar(t.s);
      o.updateMatrix();
      tuftMesh.setMatrixAt(i, o.matrix);
    });
    tuftMesh.instanceMatrix.needsUpdate = true;
    tuftMesh.count = tufts.length;
    tuftMesh.castShadow = false;
    tuftMesh.receiveShadow = true;
  }, [tuftMesh, tufts]);
  // Hide far tufts on low machines; the rock + cap always draw (30 instances, a handful of draws).
  const showTufts = !low && tufts.length > 0;
  return (
    <group name="fieldLedges">
      {[0, 1, 2, 3, 4, 5].map((v) => (
        <RockBank key={v} variant={v} list={byVar.get(v) ?? []} />
      ))}
      <mesh geometry={caps} material={capMat} receiveShadow name="fieldLedgeCaps" />
      {showTufts ? <primitive object={tuftMesh} /> : null}
    </group>
  );
}
