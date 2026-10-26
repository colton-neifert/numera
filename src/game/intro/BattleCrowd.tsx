import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Run 152 DAD_BATTLE_SCALE (Payton): the two armies stretch to the horizon. Low-poly instanced figures
 * (a few thousand each side, one draw call per body part) behind and beside the close-up soldiers and Fangs.
 * Soldiers vary (tunic, helm, skin, height, sword/spear/banner); the Fangs are the green lizard kind (scaly,
 * snout, tail, curved blade). Each army is split into bands that bob on their own phase while running.
 */
type Part = { geo: THREE.BufferGeometry; at: [number, number, number]; rot?: [number, number, number]; scale?: [number, number, number]; color: (r: (k: number) => number) => string };
type Unit = { x: number; z: number; s: number; seed: number };

const rnd = (seed: number, k: number) => Math.abs(Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1;

function layout(side: 1 | -1, near: number, far: number, avoid: (x: number, z: number) => boolean): Unit[] {
  const out: Unit[] = [];
  let seed = side > 0 ? 1 : 50000;
  for (let z = near; Math.abs(z) < far; z += side * 2.1 * (1 + Math.abs(z) / 80)) {
    const half = 46 + Math.abs(z) * 2.6; // the line widens with distance: no visible end
    const step = 1.9 * (1 + Math.abs(z) / 70);
    for (let x = -half; x <= half; x += step) {
      seed++;
      const jx = x + (rnd(seed, 1) - 0.5) * 1.1;
      const jz = z + (rnd(seed, 2) - 0.5) * 1.0;
      if (avoid(jx, jz)) continue;
      out.push({ x: jx, z: jz, s: 0.88 + rnd(seed, 3) * 0.3, seed });
    }
  }
  return out;
}

function Band({ units, parts, facing, offset, bob }: { units: Unit[]; parts: Part[]; facing: number; offset: { current: number }; bob: { current: number } }) {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const g = useRef<THREE.Group>(null);
  const mats = useMemo(() => parts.map(() => new THREE.MeshLambertMaterial({ color: "#ffffff" })), [parts]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    const unitM = new THREE.Matrix4();
    const partM = new THREE.Matrix4();
    parts.forEach((p, pi) => {
      const im = refs.current[pi];
      if (!im) return;
      units.forEach((u, i) => {
        q.setFromEuler(e.set(0, facing + (rnd(u.seed, 4) - 0.5) * 0.35, 0));
        unitM.compose(new THREE.Vector3(u.x, 0, u.z), q, new THREE.Vector3(u.s, u.s, u.s));
        partM.compose(new THREE.Vector3(...p.at), new THREE.Quaternion().setFromEuler(e.set(...(p.rot ?? [0, 0, 0]))), new THREE.Vector3(...(p.scale ?? [1, 1, 1])));
        m.multiplyMatrices(unitM, partM);
        im.setMatrixAt(i, m);
        im.setColorAt(i, c.set(p.color((k) => rnd(u.seed, k))));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
    });
  }, [units, parts, facing]);
  useFrame(() => {
    if (!g.current) return;
    g.current.position.z = offset.current;
    g.current.position.y = bob.current;
  });
  return (
    <group ref={g}>
      {parts.map((p, i) => (
        <instancedMesh key={i} ref={(el) => { refs.current[i] = el; }} args={[p.geo, mats[i], units.length]} frustumCulled={false} />
      ))}
    </group>
  );
}

const TUNICS = ["#4a5a6a", "#5a4a3a", "#3a4a5a", "#6a5a4a", "#4a3a3a", "#3a5040", "#5a5a62"];
const HELMS = ["#9aa0a8", "#8a9098", "#b0a890", "#7a8088", "#a8acb4"];
const SKINS = ["#e8c4a0", "#d8a880", "#c08a60", "#8a5a3a", "#f0d0b0"];
const pick = <T,>(a: T[], u: number) => a[Math.floor(u * a.length) % a.length]!;

export function BattleCrowd({ run, t }: { run: { current: number }; t: { current: number } }) {
  const geo = useMemo(
    () => ({
      body: new THREE.CylinderGeometry(0.26, 0.3, 0.95, 6),
      legs: new THREE.BoxGeometry(0.36, 0.6, 0.22),
      head: new THREE.SphereGeometry(0.2, 6, 5),
      helm: new THREE.SphereGeometry(0.235, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.55),
      blade: new THREE.BoxGeometry(0.05, 0.85, 0.02),
      shield: new THREE.CylinderGeometry(0.28, 0.28, 0.05, 7),
      lzBody: new THREE.CapsuleGeometry(0.3, 0.6, 2, 6),
      lzHead: new THREE.BoxGeometry(0.3, 0.26, 0.5),
      lzTail: new THREE.ConeGeometry(0.16, 1.0, 5),
      lzLeg: new THREE.BoxGeometry(0.44, 0.55, 0.26),
      lzCrest: new THREE.ConeGeometry(0.08, 0.3, 4),
    }),
    [],
  );
  const soldierParts = useMemo<Part[]>(
    () => [
      { geo: geo.legs, at: [0, 0.3, 0], color: (r) => (r(5) < 0.5 ? "#3d4a62" : "#4a3a2a") },
      { geo: geo.body, at: [0, 1.05, 0], color: (r) => pick(TUNICS, r(6)) },
      { geo: geo.head, at: [0, 1.72, 0], color: (r) => pick(SKINS, r(7)) },
      { geo: geo.helm, at: [0, 1.76, 0], color: (r) => pick(HELMS, r(8)) },
      { geo: geo.blade, at: [0.36, 1.55, -0.1], rot: [-0.5, 0, 0], scale: [1, 1, 1], color: (r) => (r(9) < 0.8 ? "#d8dce4" : "#7a5a3a") },
      { geo: geo.shield, at: [-0.34, 1.1, -0.05], rot: [0, 0, Math.PI / 2], color: (r) => pick(["#8a3030", "#30508a", "#7a6a30", "#5a5a62"], r(10)) },
    ],
    [geo],
  );
  const lizardParts = useMemo<Part[]>(
    () => [
      { geo: geo.lzLeg, at: [0, 0.3, 0], color: (r) => (r(5) < 0.5 ? "#2e4a26" : "#3a5430") },
      { geo: geo.lzBody, at: [0, 1.05, 0.05], rot: [0.25, 0, 0], color: (r) => pick(["#3e6a34", "#4a7a38", "#2e5a30", "#56803c", "#3a6044"], r(6)) },
      { geo: geo.lzHead, at: [0, 1.7, 0.22], color: (r) => pick(["#4a7a3a", "#3e6e36", "#5a8a44"], r(7)) },
      { geo: geo.lzTail, at: [0, 0.6, -0.6], rot: [-1.9, 0, 0], color: () => "#2e5228" },
      { geo: geo.lzCrest, at: [0, 1.92, 0.05], color: () => "#a8b860" },
      { geo: geo.blade, at: [0.38, 1.4, 0.2], rot: [0.6, 0, 0], color: () => "#8a8e96" },
    ],
    [geo],
  );
  // Close-up actors stand at |x| < 9, z 8..17 (soldiers) and z -9..-14 (Fangs): keep that ground clear.
  const soldierBands = useMemo(() => {
    const all = layout(1, 9, 140, (x, z) => Math.abs(x) < 9 && z < 17);
    return [0, 1, 2, 3].map((b) => all.filter((_, i) => i % 4 === b));
  }, []);
  const fangBands = useMemo(() => {
    const all = layout(-1, -10, 140, (x, z) => Math.abs(x) < 9 && z > -15);
    return [0, 1, 2, 3].map((b) => all.filter((_, i) => i % 4 === b));
  }, []);
  const offs = useRef([0, 1, 2, 3, 4, 5, 6, 7].map(() => ({ current: 0 })));
  const bobs = useRef([0, 1, 2, 3, 4, 5, 6, 7].map(() => ({ current: 0 })));
  useFrame(() => {
    const k = run.current;
    const moving = k > 0 && k < 1;
    for (let b = 0; b < 4; b++) {
      // Soldiers run toward -z, Fangs toward +z; they meet and mix in the middle.
      offs.current[b]!.current = -k * (7.2 + b * 0.5);
      offs.current[4 + b]!.current = k * (9.6 + b * 0.5);
      bobs.current[b]!.current = moving ? Math.abs(Math.sin(t.current * 9 + b * 1.7)) * 0.12 : 0;
      bobs.current[4 + b]!.current = moving ? Math.abs(Math.sin(t.current * 10 + b * 2.3)) * 0.14 : 0;
    }
  });
  return (
    <>
      {soldierBands.map((u, b) => (
        <Band key={`s${b}`} units={u} parts={soldierParts} facing={0} offset={offs.current[b]!} bob={bobs.current[b]!} />
      ))}
      {fangBands.map((u, b) => (
        <Band key={`f${b}`} units={u} parts={lizardParts} facing={0} offset={offs.current[4 + b]!} bob={bobs.current[4 + b]!} />
      ))}
    </>
  );
}

export function crowdCount() {
  return layout(1, 9, 140, (x, z) => Math.abs(x) < 9 && z < 17).length + layout(-1, -10, 140, (x, z) => Math.abs(x) < 9 && z > -15).length;
}
