// Run 154 DOLLHOUSE (brief 18): inside any enterable building, whatever sits between the camera and the hero
// (a wall, a beam, a shelf) and the ceiling over the camera fade smoothly out, and come back when clear. One
// wrapper for every interior; it only ever touches its own children, and per-mesh material copies are made the first
// time a mesh fades, so shared materials elsewhere are never changed. Entering starts fully solid (no door flicker).
import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode } from "react";
import * as THREE from "three";
import { live } from "./live";

type Entry = { mesh: THREE.Mesh; box: THREE.Box3; a: number; mats: THREE.Material[] | null; base: number[] };
const _ray = new THREE.Ray();
const _hit = new THREE.Vector3();
const _head = new THREE.Vector3();

/** NUM-174: a ceiling (or one of its beams) is tagged so it never fades; looking up indoors shows wood, not the sky. */
export function isCeiling(o: THREE.Object3D | null): boolean {
  for (let p = o; p; p = p.parent) if (p.userData && (p.userData as { ceiling?: boolean }).ceiling) return true;
  return false;
}

/** Should a box (world space) fade for this camera and hero? Exported for tests. */
export function blocksView(box: THREE.Box3, cam: THREE.Vector3, head: THREE.Vector3, heroY: number): boolean {
  // Ceiling or roof over the camera.
  if (box.min.y > heroY + 2.3 && cam.x > box.min.x - 0.3 && cam.x < box.max.x + 0.3 && cam.z > box.min.z - 0.3 && cam.z < box.max.z + 0.3) return true;
  // Anything crossing the sight line from the lens to his head (stopping short of him so his own floor stays).
  const d = head.distanceTo(cam);
  if (d < 0.01) return false;
  _ray.origin.copy(cam);
  _ray.direction.copy(head).sub(cam).normalize();
  const b = box.clone().expandByScalar(0.12);
  if (b.containsPoint(head)) return false;
  if (!_ray.intersectBox(b, _hit)) return false;
  return _hit.distanceTo(cam) < d - 0.35 && box.max.y > heroY + 0.25;
}

export function Dollhouse({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const list = useRef<Entry[] | null>(null);
  const age = useRef(0);
  useFrame(({ camera }, dtRaw) => {
    const dt = Math.min(0.1, dtRaw);
    age.current += dt;
    if (!g.current) return;
    // Gather once the room has mounted (and again after a second, for parts that load late).
    if (!list.current || (age.current > 1 && age.current - dt <= 1)) {
      const old = new Map((list.current ?? []).map((e) => [e.mesh, e]));
      const out: Entry[] = [];
      g.current.updateMatrixWorld(true);
      g.current.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || !m.geometry) return;
        if (isCeiling(m)) return; // NUM-174: ceilings stay solid from inside
        const prev = old.get(m);
        const box = new THREE.Box3().setFromObject(m);
        const s = box.getSize(new THREE.Vector3());
        // Small props never block the view enough to matter; skip them (cheap and avoids a sparkly fade).
        if (Math.max(s.x, s.y, s.z) < 1.2) return;
        out.push(prev ? { ...prev, box } : { mesh: m, box, a: 1, mats: null, base: [] });
      });
      list.current = out;
    }
    _head.set(live.x, live.y + 1.3, live.z);
    const k = 1 - Math.exp(-dt * 7);
    for (const e of list.current) {
      const want = age.current < 0.4 ? 1 : blocksView(e.box, camera.position, _head, live.y) ? 0.12 : 1;
      if (e.a === want && !e.mats) continue;
      e.a += (want - e.a) * k;
      if (Math.abs(want - e.a) < 0.01) e.a = want;
      if (!e.mats) {
        if (e.a === 1) continue;
        const src = Array.isArray(e.mesh.material) ? e.mesh.material : [e.mesh.material];
        e.mats = src.map((m) => m.clone());
        e.base = src.map((m) => (m as THREE.Material).opacity ?? 1);
        e.mesh.material = Array.isArray(e.mesh.material) ? e.mats : e.mats[0];
      }
      e.mats.forEach((m, i) => {
        m.transparent = e.a < 0.999 || e.base[i] < 1;
        m.opacity = e.base[i] * e.a;
        m.depthWrite = e.a > 0.6;
      });
      e.mesh.visible = e.a > 0.13 || want === 1 ? true : e.a > 0.12;
    }
  });
  return <group ref={g}>{children}</group>;
}
