/**
 * Run 557 (Kal ~t1627): the big heavy furry rolling beasts (Rustback badgers, Frostmaw walruses) get lit spiky fur
 * tufts: many small fur-like spikes over the back, shoulders and sides, so they never read as smooth perfectly round
 * bodies. One merged geometry per kind + tier, drawn as its own mesh on the body so it can sway as the beast moves.
 * Each spike carries a `tuftW` weight (0 at its root, 1 at its tip) for the sway shader in Soldiers.tsx.
 */
import * as THREE from "three";
import { merge, paint, surf } from "../compendium/foeGeo";
import { kindOf } from "./soldierDefs";

type G = THREE.BufferGeometry;

/** Ellipsoid the spikes grow out of, in body space (body pivot = hips). */
const SHELL = {
  rustback: { c: [0, 0.33, -0.07] as const, r: [0.45, 0.46, 0.43] as const, n: 150, len: 0.17, w: 0.046 },
  frostmaw: { c: [0, 0.4, -0.08] as const, r: [0.57, 0.52, 0.52] as const, n: 190, len: 0.19, w: 0.052 },
};

const fract = (v: number) => v - Math.floor(v);
const hash = (i: number, k: number) => fract(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);

function spike(len: number, w: number, col: string, seed: number): { g: G; wts: number[] } {
  // a thin 4-sided cone, slightly bent, root at the origin pointing +Y
  const g = new THREE.ConeGeometry(w, len, 4, 2, false).translate(0, len / 2, 0).toNonIndexed();
  const p = g.getAttribute("position");
  const wts: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const u = Math.max(0, Math.min(1, p.getY(i) / len));
    p.setX(i, p.getX(i) + u * u * len * 0.35); // bent tip
    wts.push(u);
  }
  g.deleteAttribute("uv");
  return { g: surf(paint(g, col, 0.1, seed), "fur"), wts };
}

export function furTufts(kind: "rustback" | "frostmaw", tint: string, body: G): G[] {
  const S = SHELL[kind];
  const base = new THREE.Color(tint);
  const out: G[] = [];
  // The torsos were slimmed and shaped independently of these shells: seat every root on the actual body.
  const surfaceMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const surface = new THREE.Mesh(body, surfaceMat);
  surface.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const center = new THREE.Vector3(...S.c);
  const up = new THREE.Vector3(0, 1, 0);
  const golden = (Math.sqrt(5) - 1) / 2;
  for (let i = 0; i < S.n; i++) {
    // fibonacci sphere directions, jittered
    const y = 1 - (2 * (i + 0.5)) / S.n;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = 2 * Math.PI * i * golden;
    const dx = Math.cos(a) * r, dz = Math.sin(a) * r;
    // keep the face / chest front fairly clear and skip the underside
    if (y < -0.45) continue;
    if (dz > 0.55 && y > 0.1) continue;
    const px = S.c[0] + dx * S.r[0] * 0.94, py = S.c[1] + y * S.r[1] * 0.94, pz = S.c[2] + dz * S.r[2] * 0.94;
    const n = new THREE.Vector3(dx / S.r[0], y / S.r[1], dz / S.r[2]).normalize();
    // fur lies back and down a little
    n.y -= 0.18;
    n.z -= 0.08;
    n.normalize();
    const len = S.len * (0.75 + hash(i, 3) * 0.6);
    const shade = kind === "rustback" ? (i % 3 === 0 ? "#7a6858" : i % 3 === 1 ? "#4a3e34" : "#5c4e42") : base.clone().offsetHSL(0, 0, (hash(i, 5) - 0.5) * 0.14).getStyle();
    const dir = new THREE.Vector3(px, py, pz).sub(center).normalize();
    ray.set(center, dir);
    const hits = ray.intersectObject(surface, false);
    const hit = hits[hits.length - 1];
    const shellPoint = new THREE.Vector3(px, py, pz);
    // Keep fur on the back, shoulders and sides: leave the raised hood and shoulder pads clear.
    // A missed ray must not put a tuft back at the old floating position.
    if (!hit || hit.point.distanceTo(center) - shellPoint.distanceTo(center) > 0.1) continue;
    const { g, wts } = spike(len, S.w * (0.85 + hash(i, 7) * 0.3), shade, i + 1);
    const at = new THREE.Vector3();
    // Bury the base slightly so the whole root sits inside the body rather than floating above it.
    at.copy(hit.point).addScaledVector(dir, -0.035);
    if (hit.face) {
      const sn = hit.face.normal.clone();
      if (sn.dot(dir) < 0) sn.negate();
      n.lerp(sn, 0.35).normalize();
    }
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, n));
    g.rotateY(hash(i, 9) * Math.PI);
    g.translate(at.x, at.y, at.z);
    g.setAttribute("tuftW", new THREE.Float32BufferAttribute(wts, 1));
    out.push(g);
  }
  surfaceMat.dispose();
  return [merge(out)];
}

/** Tier fur tint helper (kept for callers that want the tier colour). */
export const furTint = (kind: "rustback" | "frostmaw", tier: number) => kindOf(kind).tiers[tier]?.armor ?? "#6e6258";
