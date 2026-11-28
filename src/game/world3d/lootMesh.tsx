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
  // A little haunch / chop: flattened teardrop of meat with a short bone nub. Not a ball or a box.
  const meat = new THREE.LatheGeometry(
    [new THREE.Vector2(0.01, -0.04), new THREE.Vector2(0.09, -0.02), new THREE.Vector2(0.13, 0.05), new THREE.Vector2(0.1, 0.14), new THREE.Vector2(0.04, 0.2), new THREE.Vector2(0.01, 0.22)],
    10,
  );
  meat.scale(1.15, 1, 0.72);
  meat.rotateZ(0.55);
  const bone = taper([V(-0.12, -0.02, 0), V(-0.16, 0.01, 0.01), V(-0.2, 0.05, 0)], [0.028, 0.022, 0.016], 7, 4);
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

function scaleGeo() {
  const g = new THREE.CircleGeometry(0.12, 10, 0.2, Math.PI * 2 - 0.4);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const r = Math.hypot(x, y);
    p.setZ(i, -r * r * 2.4);
  }
  g.rotateX(-0.9);
  g.computeVertexNormals();
  return g;
}

const TONE: Record<LootKind, { main: string; acc?: string }> = {
  meat: { main: "#b44a3a", acc: "#efe6d4" },
  bone: { main: "#e8dcc0" },
  horn: { main: "#c4a06a" },
  tooth: { main: "#f2ead4" },
  scale: { main: "#4a7a3a" },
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
      <group scale={1.15}>
        <mesh geometry={geos.meat} material={mats.main} />
        <mesh geometry={geos.bone} material={mats.acc!} />
      </group>
    );
  }
  return <mesh geometry={"main" in geos ? geos.main : geos.meat} material={mats.main} />;
}
