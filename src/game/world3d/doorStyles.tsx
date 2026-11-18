import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { WorldId } from "../types";

/**
 * Run 129: every temple had the same dark wooden door under a lintel. Each now gets its own: colours for the
 * posts, lintel and slab, and a face (`kind`) drawn on the slab. The face rides inside the slab group, so it lifts
 * with it and the doors work exactly as before; the lock chains, padlock and emblem are drawn over any face.
 * Repeated parts (reeds, bars, roots, leaves, crystals, rays, studs) are instanced: one draw call per part.
 */
export type DoorKind = "planks" | "rock" | "reeds" | "glass" | "slab" | "gear" | "bars" | "roots" | "panel" | "crystal" | "shell" | "sun" | "hedge" | "bands";
export type DoorStyle = { post: string; lintel: string; slab: string; trim: string; kind: DoorKind; glow?: string; opacity?: number };

const STYLES: Partial<Record<WorldId | "planks", DoorStyle>> = {
  // Run 132: Sun Hollow gets a rough cave-rock door with a carved sun ring (it kept the old planks in Run 129).
  cavern: { post: "#5a4a3a", lintel: "#6a5844", slab: "#6e6252", trim: "#c9a227", kind: "rock", glow: "#6a4a10" },
  planks: { post: "#4a4038", lintel: "#5a4a38", slab: "#6a5440", trim: "#4a3828", kind: "planks" },
  marsh: { post: "#5a4028", lintel: "#6a4a2c", slab: "#6a5434", trim: "#c8b078", kind: "reeds" },
  fen: { post: "#eef2ea", lintel: "#e4e8e0", slab: "#d8f4ec", trim: "#eef2ea", kind: "glass", opacity: 0.45 },
  grave: { post: "#5c606c", lintel: "#6c707c", slab: "#7a7e8a", trim: "#3a3e4a", kind: "slab" },
  spire: { post: "#8a6a30", lintel: "#a07a38", slab: "#5a4630", trim: "#d8b060", kind: "gear", glow: "#5a4010" },
  crater: { post: "#2a2624", lintel: "#3a3634", slab: "#1a1614", trim: "#4a4440", kind: "bars", glow: "#ff6a20" },
  hollow: { post: "#5a3c22", lintel: "#6a4628", slab: "#2a1c10", trim: "#7a5434", kind: "roots" },
  vault: { post: "#c8b890", lintel: "#e0b848", slab: "#8a2a2a", trim: "#e8b840", kind: "panel", glow: "#7a5410" },
  echo: { post: "#3e3852", lintel: "#4e4866", slab: "#3a3058", trim: "#c8a8f8", kind: "crystal", glow: "#8a60e0" },
  tower: { post: "#3a3646", lintel: "#4a4458", slab: "#2a2238", trim: "#a070e0", kind: "crystal", glow: "#6a30c0" },
  lake: { post: "#3a7a98", lintel: "#4a8aa8", slab: "#2a6080", trim: "#f0e0d0", kind: "shell", glow: "#806050" },
  waste: { post: "#b08a50", lintel: "#c09858", slab: "#d8b878", trim: "#f0c040", kind: "sun", glow: "#a06810" },
  grove: { post: "#5a4028", lintel: "#5a4028", slab: "#2e4a22", trim: "#78b048", kind: "hedge" },
  ridge: { post: "#7a8088", lintel: "#8a9098", slab: "#4a5a7a", trim: "#2c3038", kind: "bands" },
};

export function doorStyle(world: WorldId): DoorStyle {
  return STYLES[world] ?? STYLES.planks!;
}

type P = { p: [number, number, number]; rz?: number; c?: string };

/** One instanced mesh for a list of placements (position, roll about z, optional colour). */
function Rep({ geo, list, color, glow, gi = 0.4 }: { geo: THREE.BufferGeometry; list: P[]; color: string; glow?: string; gi?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ color, emissive: glow ?? "#000000", emissiveIntensity: glow ? gi : 0 }), [color, glow, gi]);
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    list.forEach((q, i) => {
      o.position.set(...q.p);
      o.rotation.set(0, 0, q.rz ?? 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (q.c) m.setColorAt(i, c.set(q.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [list, mat]);
  return <instancedMesh ref={ref} args={[geo, mat, list.length]} />;
}

const row = (n: number, span: number, f: (x: number, i: number) => P) => Array.from({ length: n }, (_, i) => f((i / (n - 1) - 0.5) * span, i));

/** The face on the slab (slab-local: centred at x 0, y 1.55, front at z 0.15). w = door width. */
export function DoorFace({ s, w }: { s: DoorStyle; w: number }) {
  const sw = Math.max(0.6, w - 0.18);
  const parts = useMemo(() => faceParts(s, sw), [s, sw]);
  return (
    <group>
      {parts.map((r, i) => (
        <Rep key={`${s.kind}${i}`} geo={r.geo} list={r.list} color={r.color} glow={r.glow} gi={r.gi} />
      ))}
    </group>
  );
}

type Part = { geo: THREE.BufferGeometry; list: P[]; color: string; glow?: string; gi?: number };

function faceParts(s: DoorStyle, sw: number): Part[] {
  const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
  switch (s.kind) {
    case "rock": {
      // Cavern: rough rock lumps over a stone slab, a gold sun ring carved in the middle.
      const lumps: P[] = [];
      for (let i = 0; i < 18; i++) {
        const col = i % 6, rw = Math.floor(i / 6);
        const x = (col / 5 - 0.5) * (sw - 1.0) + (rw % 2) * 0.35;
        if (rw === 1 && (col === 2 || col === 3)) continue; // leave the middle clear for the sun ring
        lumps.push({ p: [x, 0.55 + rw * 1.0, 0.12], rz: i * 1.7, c: ["#7a6e5c", "#665a4a", "#857862"][i % 3] });
      }
      return [
        { geo: new THREE.DodecahedronGeometry(0.62, 0).scale(1.25, 0.85, 0.45), color: "#ffffff", list: lumps },
        { geo: new THREE.TorusGeometry(0.62, 0.09, 6, 20), color: s.trim, glow: s.glow, list: [{ p: [0, 1.6, 0.2] }] },
        { geo: box(0.13, 0.26, 0.06).translate(0, 0.86, 0), color: s.trim, glow: s.glow, list: Array.from({ length: 12 }, (_, i) => ({ p: [0, 1.6, 0.21] as [number, number, number], rz: (i / 12) * Math.PI * 2 })) },
      ];
    }
    case "reeds":
      // Reed-bundle door lashed with two pale rope bands.
      return [
        { geo: new THREE.CylinderGeometry(0.075, 0.075, 3.0, 5), color: "#ffffff", list: row(30, sw - 0.3, (x, i) => ({ p: [x, 1.55, 0.17], c: i % 2 ? "#a88a50" : "#8a7040" })) },
        { geo: box(sw, 0.14, 0.06), color: s.trim, list: [{ p: [0, 0.7, 0.26] }, { p: [0, 2.4, 0.26] }] },
      ];
    case "glass":
      // Glasshouse door: a white frame grid over a pale glass slab.
      return [
        { geo: box(0.12, 3.0, 0.08), color: s.trim, list: row(5, sw * 0.8, (x) => ({ p: [x, 1.55, 0.17] })) },
        { geo: box(sw, 0.12, 0.08), color: s.trim, list: [0.08, 1.55, 3.0].map((y) => ({ p: [0, y, 0.17] as [number, number, number] })) },
      ];
    case "slab":
      // Grave: a sunken stone panel with a plain carved inset frame (Run 136: was a cross), iron studs down both edges.
      return [
        { geo: box(sw * 0.82, 2.6, 0.04), color: "#6a6e7a", list: [{ p: [0, 1.55, 0.16] }] },
        { geo: box(1.2, 0.1, 0.04), color: s.trim, list: [{ p: [0, 2.75, 0.19] }, { p: [0, 1.95, 0.19] }] },
        { geo: box(0.1, 0.9, 0.04), color: s.trim, list: [{ p: [-0.55, 2.35, 0.19] }, { p: [0.55, 2.35, 0.19] }] },
        { geo: new THREE.SphereGeometry(0.07, 6, 4), color: "#2c2c32", list: [-1, 1].flatMap((k) => [0.5, 1.5, 2.6].map((y) => ({ p: [k * sw * 0.44, y, 0.18] as [number, number, number] }))) },
      ];
    case "gear": {
      // Clockwork: a brass gear wheel with teeth and spokes.
      const cy = 1.75;
      return [
        { geo: new THREE.TorusGeometry(1.05, 0.13, 6, 24), color: s.trim, glow: s.glow, gi: 0.3, list: [{ p: [0, cy, 0.2] }] },
        { geo: box(0.26, 0.22, 0.12), color: s.trim, glow: s.glow, gi: 0.3, list: Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return { p: [Math.cos(a) * 1.22, cy + Math.sin(a) * 1.22, 0.2] as [number, number, number], rz: a }; }) },
        { geo: box(2.0, 0.1, 0.08), color: s.trim, list: [0, 1, 2].map((i) => ({ p: [0, cy, 0.2] as [number, number, number], rz: (i / 3) * Math.PI })) },
        { geo: new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10).rotateX(Math.PI / 2), color: "#3a2a18", list: [{ p: [0, cy, 0.24] }] },
        { geo: new THREE.TorusGeometry(0.5, 0.07, 5, 14), color: s.trim, glow: s.glow, gi: 0.3, list: [{ p: [-sw * 0.33, 1.0, 0.2] }, { p: [sw * 0.33, 2.3, 0.2] }] },
      ];
    }
    case "bars":
      // Crater: an iron portcullis over the dark slab, lava light glowing under it.
      return [
        { geo: new THREE.CylinderGeometry(0.06, 0.06, 3.0, 6), color: s.trim, list: row(15, sw - 0.3, (x) => ({ p: [x, 1.55, 0.2] })) },
        { geo: box(sw, 0.14, 0.1), color: s.trim, list: [{ p: [0, 0.5, 0.22] }, { p: [0, 2.7, 0.22] }] },
        { geo: new THREE.ConeGeometry(0.09, 0.3, 5).rotateX(Math.PI), color: s.trim, list: row(15, sw - 0.3, (x) => ({ p: [x, -0.05, 0.2] })) },
        { geo: box(sw, 0.06, 0.3), color: "#ff7a20", glow: s.glow, gi: 1.2, list: [{ p: [0, 0.06, 0.1] }] },
      ];
    case "roots":
      // Hollow: a curtain of hanging roots with moss tufts.
      return [
        ...[0, 1].map((band) => ({
          geo: new THREE.CylinderGeometry(0.16, 0.05, band ? 2.4 : 2.9, 5),
          color: "#ffffff",
          list: row(19, sw - 0.2, (x, i) => ({ p: [x, 3.05 - (band ? 1.2 : 1.45), 0.2 + (i % 2) * 0.06] as [number, number, number], rz: ((i % 3) - 1) * 0.06, c: i % 2 ? s.trim : "#5a3c22" })).filter((_, i) => i % 2 === band),
        })),
        { geo: new THREE.SphereGeometry(0.34, 6, 4), color: "#4a7a30", list: [-1.6, -0.6, 0.4, 1.9].map((x) => ({ p: [x * sw * 0.22, 2.75, 0.3] as [number, number, number] })) },
      ].filter((p) => p.list.length);
    case "panel":
      // Vault: two red lacquer leaves with gold rings and a gold seam.
      return [
        { geo: box(sw / 2 - 0.5, 2.5, 0.04), color: "#a03030", list: [{ p: [-sw / 4, 1.55, 0.17] }, { p: [sw / 4, 1.55, 0.17] }] },
        { geo: new THREE.TorusGeometry(0.32, 0.05, 4, 14), color: s.trim, glow: s.glow, list: [{ p: [-sw / 4, 1.55, 0.19] }, { p: [sw / 4, 1.55, 0.19] }] },
        { geo: box(0.12, 3.0, 0.06), color: s.trim, glow: s.glow, list: [{ p: [0, 1.55, 0.18] }] },
      ];
    case "crystal":
      // Echo: a cluster of glowing crystal spikes grown over the slab.
      return [
        ...[0, 1].map((k) => ({
          geo: new THREE.ConeGeometry(0.45, k ? 2.6 : 1.7, 5),
          color: k ? s.trim : "#8ad0f0",
          glow: s.glow,
          gi: 0.6,
          list: row(11, sw - 0.6, (x) => ({ p: [x, 0.2 + (k ? 1.3 : 0.85), 0.25] as [number, number, number] })).filter((_, i) => i % 2 === k),
        })),
      ].filter((p) => p.list.length);
    case "shell":
      // Lake: a scallop fan of pale ribs over a wave line.
      return [
        { geo: box(0.14, 1.5, 0.05).translate(0, 0.75, 0), color: s.trim, glow: s.glow, gi: 0.25, list: Array.from({ length: 7 }, (_, i) => ({ p: [0, 1.0, 0.18] as [number, number, number], rz: ((i - 3) / 3) * 0.95 })) },
        { geo: box(sw * 0.8, 0.14, 0.05), color: "#6ec8e8", list: [{ p: [0, 0.75, 0.18] }, { p: [0, 0.45, 0.18] }] },
      ];
    case "sun":
      // Waste: a gold sun disc with rays on a sandstone slab.
      return [
        { geo: new THREE.CircleGeometry(0.55, 14), color: s.trim, glow: s.glow, gi: 0.5, list: [{ p: [0, 1.9, 0.18] }] },
        { geo: box(0.12, 0.45, 0.04).translate(0, 0.85, 0), color: s.trim, glow: s.glow, gi: 0.5, list: Array.from({ length: 10 }, (_, i) => ({ p: [0, 1.9, 0.18] as [number, number, number], rz: (i / 10) * Math.PI * 2 })) },
      ];
    case "hedge":
      // Grove: a living hedge door with a few blossoms.
      return [
        { geo: new THREE.IcosahedronGeometry(0.68, 0), color: "#ffffff", list: Array.from({ length: 24 }, (_, i) => ({ p: [((i % 8) / 7 - 0.5) * (sw - 0.9) + (Math.floor(i / 8) % 2) * 0.4, 0.55 + Math.floor(i / 8) * 1.0, 0.2] as [number, number, number], rz: i, c: i % 3 ? "#5a9a3a" : s.trim })) },
        { geo: new THREE.SphereGeometry(0.13, 6, 4), color: "#f0a0c0", list: [-0.32, -0.1, 0.18, 0.36].map((x, i) => ({ p: [x * sw, 0.9 + (i % 2) * 1.3, 0.85] as [number, number, number] })) },
      ];
    case "bands":
      // Ridge: a slate door with three iron straps and rivets.
      return [
        { geo: box(sw, 0.22, 0.06), color: s.trim, list: [0.5, 1.55, 2.6].map((y) => ({ p: [0, y, 0.18] as [number, number, number] })) },
        { geo: new THREE.SphereGeometry(0.08, 6, 4), color: "#9aa0a8", list: [-1, -0.5, 0.5, 1].flatMap((k) => [0.5, 1.55, 2.6].map((y) => ({ p: [k * sw * 0.42, y, 0.23] as [number, number, number] }))) },
      ];
    default:
      // Cavern keeps the old planked door.
      return [{ geo: box(0.05, 2.72, 0.04), color: s.trim, list: [-0.28, 0, 0.28].map((t) => ({ p: [t * (sw + 0.18) * 0.28, 1.55, 0.16] as [number, number, number] })) }];
  }
}
