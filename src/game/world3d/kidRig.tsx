/**
 * Run 157 PLACEHOLDER_AUDIT (Payton): small side-quest people (the pond swimmer, Bram's race, hide-and-seek, the
 * family kids) were capsule bodies with a sphere head. They now wear the real villager rig (face, hair, clothes,
 * idle/walk). `walking` drives the gait; the parent group still owns position and facing.
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { HERO_LOOK, Humanoid, type HumanLook } from "./actors";

/** Tag every rig root so the dev placeholder check (placeholderCheck in WorldCanvas) can tell people from stand-ins. */
export const RIG_TAG = "npcRig";

export function KidRig({ look, walking, kid = true }: { look: Partial<HumanLook>; walking?: () => boolean; kid?: boolean }) {
  const gait = useRef(false);
  useFrame(() => {
    gait.current = walking ? walking() : false;
  });
  return (
    <group userData={{ [RIG_TAG]: true }}>
      <Humanoid look={{ ...HERO_LOOK, ...look }} kid={kid} gait={gait} />
    </group>
  );
}

/**
 * Dev only: every 3 s, flag stand-in people in the scene: an upright capsule with a sphere "head" straight above it,
 * in a small group that is not inside a real rig. Results go to window.__placeholders and one console warning each.
 */
export function PlaceholderCheck() {
  const t = useRef(0);
  const warned = useRef(new Set<string>());
  useFrame(({ scene }, dt) => {
    t.current += dt;
    if (t.current < 3) return;
    t.current = 0;
    const found: string[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.geometry?.type !== "CapsuleGeometry" || !m.visible) return;
      if (Math.abs(m.rotation.x) > 0.3 || Math.abs(m.rotation.z) > 0.3) return;
      const p = m.parent;
      if (!p || p.children.length > 5) return;
      for (let a: THREE.Object3D | null = p; a; a = a.parent) if (a.userData?.[RIG_TAG] || a.userData?.notPerson) return;
      const head = p.children.find((c) => (c as THREE.Mesh).geometry?.type === "SphereGeometry" && c.position.y > m.position.y && Math.abs(c.position.x - m.position.x) < 0.05 && Math.abs(c.position.z - m.position.z) < 0.05);
      if (!head) return;
      const w = new THREE.Vector3();
      m.getWorldPosition(w);
      found.push(`${p.name || p.parent?.name || "group"}@${w.x.toFixed(1)},${w.z.toFixed(1)}`);
    });
    (window as unknown as { __placeholders?: string[] }).__placeholders = found;
    for (const f of found) {
      if (warned.current.has(f)) continue;
      warned.current.add(f);
      console.warn("[numeria] placeholder actor (capsule body + sphere head):", f);
    }
  });
  return null;
}
