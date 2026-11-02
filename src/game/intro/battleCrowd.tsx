import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Run 175 BIG_BATTLE (Payton: "many more soldiers and many more Boglins, so it feels like a real battle").
 * The close-up ranks stay the real rigged characters; behind and beside them two big armies charge and clash.
 * Each army is ONE instanced mesh (one draw call each, iPad-safe): a merged low-poly figure with vertex colours,
 * moved per instance (run bob, lean, then jostle and strike in the melee). Bloodless: nobody falls or bleeds.
 */

function paint(g: THREE.BufferGeometry, hex: string) {
  const c = new THREE.Color(hex);
  const n = g.attributes.position!.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = c.r;
    a[i * 3 + 1] = c.g;
    a[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g.index ? g.toNonIndexed() : g;
}
const lathe = (pts: [number, number][], seg = 9) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: [number, number, number] = [1, 1, 1]) => {
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...s)));
  return g;
};
const merge = (parts: [THREE.BufferGeometry, string][]) => {
  const gs = parts.map(([g, c]) => {
    const p = paint(g, c);
    for (const k of Object.keys(p.attributes)) if (k !== "position" && k !== "normal" && k !== "color") p.deleteAttribute(k);
    return p;
  });
  const m = mergeGeometries(gs, false)!;
  m.computeBoundingSphere();
  return m;
};

/** A soldier facing -z: boots, legs, tunic skirt, mail torso, arms, head, kettle helm with a crest, round shield, raised spear. */
function soldierGeo() {
  const steel = "#a8aeb6", tunic = "#3e5a78", skin = "#d9a77e", wood = "#7a5a36", boot = "#3a2c22", gold = "#c9a227";
  return merge([
    [at(lathe([[0.001, 0.2], [0.1, 0.18], [0.11, 0.08], [0.12, 0.0], [0.001, 0.0]], 8), -0.13, 0, 0), boot],
    [at(lathe([[0.001, 0.2], [0.1, 0.18], [0.11, 0.08], [0.12, 0.0], [0.001, 0.0]], 8), 0.13, 0, 0), boot],
    [at(new THREE.CylinderGeometry(0.08, 0.09, 0.62, 7), -0.13, 0.48, 0), "#5a4a3a"],
    [at(new THREE.CylinderGeometry(0.08, 0.09, 0.62, 7), 0.13, 0.48, 0), "#5a4a3a"],
    [lathe([[0.2, 1.08], [0.3, 0.86], [0.36, 0.62], [0.001, 0.62]], 10), tunic],
    [lathe([[0.001, 1.52], [0.2, 1.5], [0.27, 1.38], [0.26, 1.1], [0.21, 0.98], [0.001, 0.98]], 10), steel],
    [at(new THREE.CylinderGeometry(0.07, 0.06, 0.6, 6), -0.33, 1.16, 0, 0, 0, -0.25), steel],
    [at(new THREE.CylinderGeometry(0.07, 0.06, 0.62, 6), 0.32, 1.3, -0.1, 0.9, 0, 0.2), steel],
    [lathe([[0.001, 1.86], [0.1, 1.84], [0.135, 1.74], [0.12, 1.62], [0.08, 1.54], [0.001, 1.53]], 9), skin],
    [lathe([[0.001, 1.98], [0.1, 1.96], [0.16, 1.86], [0.2, 1.78], [0.25, 1.75], [0.24, 1.73], [0.001, 1.73]], 10), steel],
    [at(new THREE.TorusGeometry(0.11, 0.03, 4, 10, Math.PI), 0, 1.86, 0, 0, Math.PI / 2, 0), "#b0303a"],
    [at(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 12), -0.44, 1.12, -0.18, Math.PI / 2, 0.35, 0), "#8a2a2a"],
    [at(new THREE.TorusGeometry(0.33, 0.03, 4, 12), -0.44, 1.12, -0.21, 0, 0.35, 0), gold],
    [at(new THREE.CylinderGeometry(0.022, 0.022, 2.3, 5), 0.36, 1.55, -0.45, 0.55, 0, 0), wood],
    [at(new THREE.ConeGeometry(0.06, 0.24, 5), 0.36, 2.55, -1.06, 0.55 - Math.PI, 0, 0), "#d8dce4"],
  ]);
}

/** A Boglin facing -z: hunched green lizard-goblin with a snout, back spines, a tail, clawed arms and a crude blade. */
function boglinGeo() {
  const g1 = "#5f8a3a", g2 = "#4a6e2c", belly = "#b8c27a", tooth = "#efe8d0", blade = "#9aa0a8";
  return merge([
    [at(new THREE.CylinderGeometry(0.08, 0.11, 0.6, 7), -0.17, 0.32, 0.05, -0.2, 0, 0), g2],
    [at(new THREE.CylinderGeometry(0.08, 0.11, 0.6, 7), 0.17, 0.32, 0.05, -0.2, 0, 0), g2],
    [at(lathe([[0.001, 0.0], [0.14, 0.02], [0.16, 0.06], [0.001, 0.08]], 7), -0.17, 0, -0.06, 0, 0, 0, [1, 1, 1.6]), g2],
    [at(lathe([[0.001, 0.0], [0.14, 0.02], [0.16, 0.06], [0.001, 0.08]], 7), 0.17, 0, -0.06, 0, 0, 0, [1, 1, 1.6]), g2],
    [at(lathe([[0.001, 0.6], [0.24, 0.64], [0.3, 0.86], [0.28, 1.1], [0.2, 1.3], [0.001, 1.36]], 10), 0, 0, 0.06, -0.38, 0, 0), g1],
    [at(lathe([[0.001, 0.72], [0.18, 0.76], [0.21, 1.0], [0.14, 1.2], [0.001, 1.24]], 8), 0, -0.02, -0.1, -0.38, 0, 0, [1, 1, 0.55]), belly],
    [at(lathe([[0.001, 0.0], [0.2, 0.02], [0.22, 0.14], [0.16, 0.26], [0.001, 0.3]], 9), 0, 1.4, -0.3, -0.5, 0, 0, [1.35, 1.35, 1.35]), g1],
    [at(new THREE.ConeGeometry(0.16, 0.52, 8), 0, 1.52, -0.72, -Math.PI / 2 - 0.15, 0, 0), g1],
    [at(new THREE.ConeGeometry(0.02, 0.07, 4), -0.08, 1.42, -0.8, Math.PI, 0, 0), tooth],
    [at(new THREE.ConeGeometry(0.02, 0.07, 4), 0.08, 1.42, -0.8, Math.PI, 0, 0), tooth],
    [at(new THREE.ConeGeometry(0.05, 0.16, 5), -0.13, 1.72, -0.36, -0.3, 0, 0.5), "#e8c040"],
    [at(new THREE.ConeGeometry(0.05, 0.16, 5), 0.13, 1.72, -0.36, -0.3, 0, -0.5), "#e8c040"],
    ...[0, 1, 2, 3].map((k) => [at(new THREE.ConeGeometry(0.06, 0.22, 5), 0, 1.45 - k * 0.2, 0.08 + k * 0.1, -0.5, 0, 0), "#2e4a1c"] as [THREE.BufferGeometry, string]),
    [at(new THREE.ConeGeometry(0.13, 1.0, 7), 0, 0.55, 0.62, Math.PI / 2 + 0.5, 0, 0), g2],
    [at(new THREE.CylinderGeometry(0.06, 0.07, 0.62, 6), -0.36, 1.0, -0.2, 0.7, 0, -0.35), g1],
    [at(new THREE.CylinderGeometry(0.06, 0.07, 0.62, 6), 0.36, 1.1, -0.22, 1.3, 0, 0.35), g1],
    [at(new THREE.CylinderGeometry(0.02, 0.05, 0.85, 4), 0.42, 1.42, -0.72, 1.0, 0, 0.1), blade],
  ]);
}

type Unit = { x: number; z0: number; z1: number; delay: number; vmax: number; phase: number; s: number; yaw: number };

function makeArmy(side: 1 | -1) {
  const out: Unit[] = [];
  const rows = side > 0 ? 5 : 7;
  for (let r = 0; r < rows; r++) {
    for (let x = -34; x <= 34; x += side > 0 ? 1.85 : 2.3) {
      const k = out.length;
      const rnd = (n: number) => Math.abs(Math.sin((k + 1) * 12.9898 * (side > 0 ? 1 : 1.37) + n * 78.233)) % 1;
      const xx = x + (r % 2) * 1.15 + (rnd(1) - 0.5) * 0.8;
      // keep the real close-up ranks clear
      if (Math.abs(xx) < 8.2 && r < 2) continue;
      // soldiers never stand in the side camera's line (x 8..26 in front of the melee)
      if (side > 0 && xx > 7.5 && xx < 27) continue;
      const z0 = side * (12 + r * 1.9 + (rnd(2) - 0.5) * 0.7);
      const shift = side > 0 ? 9.6 : 12.6;
      out.push({ x: xx, z0, z1: z0 - side * shift, delay: rnd(3) * 0.8, vmax: 4.6 + rnd(4) * 2.6, phase: rnd(5) * 6.28, s: side > 0 ? 0.96 + rnd(6) * 0.1 : 0.85 + rnd(6) * 0.4, yaw: (rnd(7) - 0.5) * 0.35 });
    }
  }
  return out;
}

export const CROWD_COUNTS = { soldiers: makeArmy(1).length, boglins: makeArmy(-1).length };

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/** `clock` gives the scene time (same t as the battle); `charge` the charge time; `hideAfter` hides both armies. */
export function BattleCrowd({ clock, charge, hideAfter }: { clock: { current: number }; charge: number; hideAfter: number }) {
  const { camera } = useThree();
  const soldiers = useMemo(() => makeArmy(1), []);
  const boglins = useMemo(() => makeArmy(-1), []);
  const sGeo = useMemo(() => soldierGeo(), []);
  const bGeo = useMemo(() => boglinGeo(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const sMesh = useRef<THREE.InstancedMesh>(null);
  const bMesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    for (const m of [sMesh.current, bMesh.current]) if (m) m.frustumCulled = false;
    // a little shade variety so the armies are not clones (tunic, scale tone)
    const c = new THREE.Color();
    soldiers.forEach((_, i) => sMesh.current?.setColorAt(i, c.setHSL(0, 0, 0.86 + ((i * 37) % 11) / 70)));
    boglins.forEach((_, i) => bMesh.current?.setColorAt(i, c.setHSL(0.22 + ((i * 53) % 9) / 90, 0.25, 0.62 + ((i * 29) % 7) / 25)));
    for (const m of [sMesh.current, bMesh.current]) if (m?.instanceColor) m.instanceColor.needsUpdate = true;
  }, [soldiers, boglins]);
  useFrame(() => {
    const t = clock.current;
    const hide = t > hideAfter;
    const place = (mesh: THREE.InstancedMesh | null, list: Unit[], side: 1 | -1) => {
      if (!mesh) return;
      list.forEach((u, i) => {
        const tc = t - charge - u.delay;
        const acc = 6;
        const D = Math.abs(u.z1 - u.z0);
        const ta = u.vmax / acc;
        const d = tc <= 0 ? 0 : Math.min(D, tc < ta ? 0.5 * acc * tc * tc : 0.5 * acc * ta * ta + u.vmax * (tc - ta));
        const moving = tc > 0 && d < D - 0.05;
        const fight = tc > 0 && !moving;
        const z = u.z0 - side * d;
        const ph = t * (moving ? 11 : 6) + u.phase;
        const bob = moving ? Math.abs(Math.sin(ph)) * 0.12 : 0;
        const x = u.x + (fight ? Math.sin(ph * 0.8) * 0.18 : 0);
        const zz = z + (fight ? Math.max(0, Math.sin(ph)) * -side * 0.22 : 0);
        const near = Math.hypot(x - camera.position.x, zz - camera.position.z) < 6;
        const sc = hide || near ? 0.0001 : u.s;
        _e.set(moving ? -0.22 : fight ? Math.sin(ph) * 0.16 : 0, (side > 0 ? 0 : Math.PI) + u.yaw + (fight ? Math.sin(ph * 0.5) * 0.25 : 0), 0);
        _q.setFromEuler(_e);
        _p.set(x, bob, zz);
        _s.setScalar(sc);
        _m.compose(_p, _q, _s);
        mesh.setMatrixAt(i, _m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    place(sMesh.current, soldiers, 1);
    place(bMesh.current, boglins, -1);
  });
  return (
    <>
      <instancedMesh ref={sMesh} args={[sGeo, mat, soldiers.length]} />
      <instancedMesh ref={bMesh} args={[bGeo, mat, boglins.length]} />
    </>
  );
}
