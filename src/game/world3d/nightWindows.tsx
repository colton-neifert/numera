/**
 * Run 436 NIGHT_VILLAGE, part 1 (Payton 12/9: "when it gets closer to night, you should be able to see people's
 * lights in their windows turning off ... Windows should be more realistic ... more like windows, and you should
 * see through them a little bit. ... if you throw bombs in there ... some of them start flicking on").
 *
 * Oakstead cottage windows are two flat panes per house (house.tsx winA/winB, box 0.7 x 0.7 x 0.08, live: true).
 * house.tsx is being edited by another worker, so this drives those panes from the outside: it finds them in the
 * scene, and each frame (after the house's own frame) sets how lit each one is on a staggered schedule through
 * dusk and dawn, and adds a window look: a wooden frame with a sill and a cross mullion, plus a slightly
 * see-through tinted glass pane in front that shows a dim warm interior when lit.
 */
import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { VX, VZ, VR } from "./field";
import { gameClock } from "./live";

type Pane = {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  /** 0..1 stagger: when in the evening this window goes dark (and in the morning when it lights). */
  off: number;
  /** Bomb re-light: seconds left of being lit again. */
  relit: number;
  deco: THREE.Group;
  glow: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
};

const panes: Pane[] = [];
const known = new WeakSet<THREE.Mesh>();

function hash(x: number, z: number) {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function isPane(m: THREE.Mesh) {
  if (m.geometry?.type !== "BoxGeometry" || !m.userData?.live) return false;
  const p = (m.geometry as THREE.BoxGeometry).parameters;
  if (!p || Math.abs(p.width - 0.7) > 0.01 || Math.abs(p.height - 0.7) > 0.01 || Math.abs(p.depth - 0.08) > 0.01) return false;
  const w = new THREE.Vector3();
  m.getWorldPosition(w);
  return Math.hypot(w.x - VX, w.z - VZ) < VR;
}

const wood = new THREE.MeshStandardMaterial({ color: "#4a3018", roughness: 0.85 });

/** Frame, sill, cross mullion and a tinted see-through glass pane, in the pane's own local space (front = +z). */
function makeDeco(): { g: THREE.Group; glow: THREE.MeshStandardMaterial; glass: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  const bar = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
    m.position.set(x, y, z);
    g.add(m);
  };
  // outer frame
  bar(0, 0.39, 0.05, 0.86, 0.08, 0.08);
  bar(0, -0.39, 0.05, 0.86, 0.08, 0.08);
  bar(-0.39, 0, 0.05, 0.08, 0.86, 0.08);
  bar(0.39, 0, 0.05, 0.08, 0.86, 0.08);
  // sill, a touch deeper
  bar(0, -0.46, 0.1, 1.0, 0.07, 0.2);
  // cross mullions (four small panes)
  bar(0, 0, 0.055, 0.035, 0.72, 0.05);
  bar(0, 0, 0.055, 0.72, 0.035, 0.05);
  // interior glow just behind the glass (warm, dim)
  const glow = new THREE.MeshStandardMaterial({ color: "#3a2410", emissive: "#ffb454", emissiveIntensity: 0, roughness: 1, toneMapped: false });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), glow);
  back.position.z = 0.041;
  g.add(back);
  // tinted glass, slightly see-through
  const glass = new THREE.MeshStandardMaterial({ color: "#7f9fb8", transparent: true, opacity: 0.38, roughness: 0.08, metalness: 0.1, depthWrite: false });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), glass);
  pane.position.z = 0.05;
  pane.renderOrder = 2;
  g.add(pane);
  return { g, glow, glass };
}

/** Evening: 0 = still light, 1 = full night. Windows go dark one by one between 0.35 and 0.95. */
function litFor(p: Pane, dusk: number, morning: boolean) {
  const start = 0.35 + p.off * 0.6;
  const u = Math.max(0, Math.min(1, (dusk - start) / 0.05));
  const dark = u * u * (3 - 2 * u);
  void morning;
  const base = 1 - dark;
  return Math.max(base, p.relit > 0 ? Math.min(1, p.relit / 0.6) : 0);
}

export function NightWindows() {
  const { scene } = useThree();
  const scan = useRef(0);
  const seenBlast = useRef<object | null>(null);
  useFrame((_, dt) => {
    scan.current -= dt;
    if (scan.current <= 0) {
      scan.current = 3;
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || known.has(m) || !isPane(m)) return;
        const mat = m.material as THREE.MeshStandardMaterial;
        if (!mat || Array.isArray(m.material)) return;
        known.add(m);
        const w = new THREE.Vector3();
        m.getWorldPosition(w);
        const d = makeDeco();
        m.add(d.g);
        panes.push({ mesh: m, mat, off: hash(w.x, w.z), relit: 0, deco: d.g, glow: d.glow, glass: d.glass });
      });
      // Debug aid for QA shots: where the live windows are and which way they face.
      (window as unknown as { __nightWin?: number[][] }).__nightWin = panes.map((p) => {
        const w = new THREE.Vector3(), d = new THREE.Vector3();
        p.mesh.getWorldPosition(w);
        p.mesh.getWorldDirection(d);
        return [w.x, w.y, w.z, d.x, d.z];
      });
      for (let i = panes.length - 1; i >= 0; i--) {
        if (!panes[i]!.mesh.parent) {
          panes[i]!.deco.removeFromParent();
          panes.splice(i, 1);
        }
      }
    }
    // A bomb near the village flicks a few dark windows back on (flicker, then they stay lit a while).
    if (live.blast && live.blast !== seenBlast.current) {
      seenBlast.current = live.blast;
      if (Math.hypot(live.blast.x - VX, live.blast.z - VZ) < VR + 6) {
        // Run 441: the windows nearest the bomb, and only ones that are actually dark right now.
        const bx = live.blast.x, bz = live.blast.z;
        const duskNow = live.dusk;
        const wp = new THREE.Vector3();
        const dark = panes
          .filter((p) => p.relit <= 0 && litFor(p, duskNow, false) < 0.5)
          .map((p) => ({ p, d: Math.hypot(p.mesh.getWorldPosition(wp).x - bx, wp.z - bz) }))
          .filter((e) => e.d < 30)
          .sort((a, b) => a.d - b.d);
        for (let k = 0; k < Math.min(3, dark.length); k++) dark[k]!.p.relit = 16 + Math.random() * 8;
      }
    }
    const dusk = live.dusk;
    const hr = gameClock().t;
    const morning = hr >= 3 && hr < 12;
    for (const p of panes) {
      if (p.relit > 0) p.relit -= dt;
      const lit = litFor(p, dusk, morning);
      const flicker = p.relit > 0 && p.relit > 13 ? (Math.sin(p.relit * 40) > -0.2 ? 1 : 0.25) : 1;
      const k = lit * flicker;
      // Own the pane look: day = pale blue glass, night lit = warm glow, dark = dim blue-grey.
      p.mat.color.set(dusk < 0.2 ? "#9ec8e8" : "#2a3444");
      p.mat.emissive.set("#ffb347");
      p.mat.emissiveIntensity = 0.02 + k * dusk * 0.35;
      p.glow.emissiveIntensity = k * (0.25 + dusk * 2.2);
      p.glass.opacity = 0.34 + 0.1 * (1 - dusk);
    }
  }, 1);
  return null;
}
