import { useMemo } from "react";
import * as THREE from "three";
import { useDisposable } from "./useDisposable";
import type { LootKind } from "../loot";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function taper(pts: THREE.Vector3[], radii: number[], radial = 8, perSeg = 5) {
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const n = (pts.length - 1) * perSeg;
  const frames = curve.computeFrenetFrames(n, false);
  const pos: number[] = [];
  const idx: number[] = [];
  const rAt = (t: number) => {
    const f = t * (radii.length - 1);
    const i = Math.min(radii.length - 2, Math.floor(f));
    return radii[i]! + (radii[i + 1]! - radii[i]!) * (f - i);
  };
  const p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    curve.getPointAt(t, p);
    const endK = Math.sqrt(Math.max(0.05, Math.min(1, Math.min(t, 1 - t) * n * 0.9)));
    const r = rAt(t) * (i === 0 || i === n ? 0.35 : endK);
    const N = frames.normals[i]!, B = frames.binormals[i]!;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      pos.push(p.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * r, p.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * r, p.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * r);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function meatGeo() {
  // A drumstick / haunch: a fat thigh of meat that thins to a joint, with a clear bone and a two-knuckle end
  // sticking out. Flattened a little so it does not read as an egg or a sausage. Not a ball or a box.
  const meat = taper(
    [V(0.0, 0.012, 0), V(0.05, 0.02, 0), V(0.12, 0.03, 0.005), V(0.2, 0.02, 0), V(0.27, 0.005, 0)],
    [0.038, 0.078, 0.11, 0.086, 0.03],
    10,
    5,
  );
  meat.scale(1, 0.92, 0.68);
  // A long, clear bone handle with one flattened joint at the tip (a drumstick end, not two loose eyeball knobs).
  const shaft = taper([V(0.05, 0.012, 0), V(-0.1, 0.018, 0), V(-0.24, 0.022, 0)], [0.022, 0.017, 0.015], 8, 5);
  const knob = taper([V(-0.22, 0.022, 0), V(-0.265, 0.024, 0), V(-0.3, 0.022, 0)], [0.016, 0.034, 0.014], 8, 4);
  knob.scale(1, 0.7, 1.4);
  const bone = mergeGeos([shaft, knob]);
  shaft.dispose();
  knob.dispose();
  return { meat, bone };
}

function boneGeo() {
  return taper([V(-0.14, 0, 0), V(-0.04, 0.03, 0.02), V(0.05, -0.01, -0.01), V(0.16, 0.02, 0)], [0.032, 0.022, 0.02, 0.03], 8, 5);
}

function hornGeo() {
  return taper([V(0, -0.08, 0), V(0.02, 0.02, 0.01), V(0.05, 0.12, -0.01), V(0.07, 0.2, -0.03)], [0.04, 0.03, 0.016, 0.004], 8, 5);
}

function toothGeo() {
  return new THREE.LatheGeometry(
    [new THREE.Vector2(0.0, -0.02), new THREE.Vector2(0.045, 0.0), new THREE.Vector2(0.03, 0.1), new THREE.Vector2(0.0, 0.2)],
    8,
  );
}

function mergeGeos(parts: THREE.BufferGeometry[]) {
  let n = 0;
  let ni = 0;
  for (const g of parts) {
    n += g.getAttribute("position").count;
    ni += g.getIndex()!.count;
  }
  const pos = new Float32Array(n * 3);
  const idx: number[] = [];
  let o = 0;
  for (const g of parts) {
    const p = g.getAttribute("position") as THREE.BufferAttribute;
    pos.set(p.array as Float32Array, o * 3);
    const gi = g.getIndex()!;
    for (let i = 0; i < gi.count; i++) idx.push(gi.getX(i) + o);
    o += p.count;
  }
  void ni;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A hard reptile scale: a thick teardrop shield with a raised mid-rib, not a flat notched disc. */
function scaleGeo() {
  const pos: number[] = [];
  const idx: number[] = [];
  const RINGS = 6;
  const SEGS = 16;
  const outline = (t: number) => {
    // t 0 = root (broad attached edge), 1 = tip (pointed). A hard plate, not a leaf or a disc.
    const w = 0.11 * Math.pow(1 - t, 0.62) * (0.7 + 0.45 * Math.sin(Math.min(1, t * 1.2) * Math.PI));
    return { w: Math.max(0.003, w), z: t * 0.24 - 0.05 };
  };
  const bump = (t: number, u: number) => 0.018 * (1 - t) * (1 - Math.abs(u)) + 0.012 * Math.sin(t * Math.PI) * (1 - u * u);
  // Front (domed) and back (flatter) surfaces, plus a mid-rib on the front.
  for (const side of [1, -1] as const) {
    const base = pos.length / 3;
    for (let i = 0; i <= RINGS; i++) {
      const t = i / RINGS;
      const o = outline(t);
      for (let j = 0; j <= SEGS; j++) {
        const u = (j / SEGS) * 2 - 1;
        const x = o.w * u;
        const h = side > 0 ? bump(t, u) : -0.008 * (1 - t * 0.4);
        pos.push(x, h, o.z);
      }
    }
    for (let i = 0; i < RINGS; i++)
      for (let j = 0; j < SEGS; j++) {
        const a = base + i * (SEGS + 1) + j;
        const b = a + SEGS + 1;
        if (side > 0) idx.push(a, b, a + 1, a + 1, b, b + 1);
        else idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
  }
  // Mid-rib: a raised keel from root to tip.
  const rib = pos.length / 3;
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const o = outline(t);
    const y = bump(t, 0) + 0.008;
    pos.push(-0.008, y * 0.4, o.z, 0, y + 0.01, o.z, 0.008, y * 0.4, o.z);
  }
  for (let i = 0; i < 8; i++) {
    const a = rib + i * 3;
    idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.rotateX(-0.55);
  return g;
}

const TONE: Record<LootKind, { main: string; acc?: string }> = {
  meat: { main: "#b44a3a", acc: "#efe6d4" },
  bone: { main: "#e8dcc0" },
  horn: { main: "#c4a06a" },
  tooth: { main: "#f2ead4" },
  scale: { main: "#5fae4c" },
};

/** Ground pickup mesh for meat or a creature part. Bob/spin is applied by DropMesh. */
export function LootPickup({ kind }: { kind: LootKind }) {
  const geos = useDisposable(() => {
    if (kind === "meat") return meatGeo();
    if (kind === "bone") return { main: boneGeo() };
    if (kind === "horn") return { main: hornGeo() };
    if (kind === "tooth") return { main: toothGeo() };
    return { main: scaleGeo() };
  }, [kind]);
  const mats = useMemo(() => {
    const t = TONE[kind];
    return {
      main: new THREE.MeshLambertMaterial({ color: t.main }),
      acc: t.acc ? new THREE.MeshLambertMaterial({ color: t.acc }) : null,
    };
  }, [kind]);
  if (kind === "meat" && "meat" in geos) {
    return (
      <group scale={1.55} rotation={[0.2, 0, -0.4]}>
        <mesh geometry={geos.meat} material={mats.main} />
        <mesh geometry={geos.bone} material={mats.acc!} />
      </group>
    );
  }
  return (
    <mesh geometry={"main" in geos ? geos.main : geos.meat} material={mats.main} scale={kind === "scale" ? 1.9 : 1} />
  );
}
