import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { npcById } from "../dialogue";
import { buildFolk, FolkRig, type FolkLink, type FolkRefs } from "./people/folkRig";
import { folkSpec, type FolkSpec } from "./people/folkSpec";
import { heroShieldEmblem } from "./dekuShield";
import { lamb } from "./mats";
import { ASH_BONE as B, ASH_SHIELD_OFFSET, type AshDims, type Vec3, ashPose169 } from "./ashPose169";

const NAVY = "#1f2a3a";
const GOLD = "#d9b24a";
const RED = "#a8262a";

/** Same adult proportions, hair, skin and face as outdoor Ash; indoor training clothes. */
export function ashFolkSpec(): FolkSpec {
  const look = npcById("ash")?.look;
  const base = folkSpec(
    {
      ...(look ?? { hair: "#1a1410", skin: "#c49670", boots: "#2a2018", pants: "#1a2018", hairStyle: "messy", build: "slim" as const }),
      tunic: NAVY,
      shirt: NAVY,
      kit: "tunic",
      hat: "none",
      cap: "none",
    },
    "ash",
    false,
    "villager",
  );
  const spec = { ...base, shirt: NAVY, outer: NAVY, hat: null, satchel: false, pouch: false, sash: null, belt: "#5a3a22" };
  spec.key = JSON.stringify({ ...spec, key: "" });
  return spec;
}

type Tri = [THREE.Vector3, THREE.Vector3, THREE.Vector3];
type BuiltFolk = ReturnType<typeof buildFolk>;

function triangles(g: THREE.BufferGeometry | undefined, bones: number[], minY = -Infinity, maxY = Infinity): Tri[] {
  if (!g) return [];
  const p = g.attributes.position!, si = g.attributes.skinIndex!, sw = g.attributes.skinWeight!;
  const out: Tri[] = [];
  const dominant = (i: number) => {
    let best = 0;
    for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, best)) best = k;
    return si.getComponent(i, best);
  };
  const count = g.index ? g.index.count : p.count;
  for (let i = 0; i < count; i += 3) {
    const ids = [0, 1, 2].map((k) => (g.index ? g.index.getX(i + k) : i + k));
    if (!ids.every((id) => bones.includes(dominant(id)))) continue;
    const t = ids.map((id) => new THREE.Vector3().fromBufferAttribute(p, id)) as Tri;
    if (Math.max(t[0].y, t[1].y, t[2].y) < minY || Math.min(t[0].y, t[1].y, t[2].y) > maxY) continue;
    out.push(t);
  }
  return out;
}

type P2 = [number, number];
function slice(tris: Tri[], y: number): P2[] {
  const pts: P2[] = [];
  for (const t of tris) {
    for (let i = 0; i < 3; i++) {
      const a = t[i]!, b = t[(i + 1) % 3]!;
      if ((a.y - y) * (b.y - y) > 0 || a.y === b.y) continue;
      const u = (y - a.y) / (b.y - a.y);
      pts.push([a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u]);
    }
  }
  return pts;
}

/** Cloth pulled around a cross-section bridges the small hollows between hair locks. */
function hull(points: P2[]): P2[] {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: P2[] = [], hi: P2[] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2]!, lo[lo.length - 1]!, q) <= 0) lo.pop();
    lo.push(q);
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i]!;
    while (hi.length >= 2 && cross(hi[hi.length - 2]!, hi[hi.length - 1]!, q) <= 0) hi.pop();
    hi.push(q);
  }
  lo.pop(); hi.pop();
  return lo.concat(hi);
}

function radius(poly: P2[], angle: number, cz: number): number {
  const dx = Math.sin(angle), dz = Math.cos(angle);
  let best = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!;
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const ax = a[0], az = a[1] - cz;
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-10) continue;
    const t = (ax * ez - az * ex) / den;
    const u = (ax * dz - az * dx) / den;
    if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t);
  }
  return best;
}

function surface(rows: number, cols: number, at: (r: number, c: number) => THREE.Vector3, close = false) {
  const positions: number[] = [], indices: number[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const p = at(r, close ? c % cols : c);
      positions.push(p.x, p.y, p.z);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function makeAshFolkModel() {
  const spec = ashFolkSpec();
  const built: BuiltFolk = buildFolk(spec);
  const K = 1.2 * spec.scale;
  const rest = built.rest;
  const V = THREE.Vector3;

  const gripOf = (hand: number, fist: number) => {
    const g = built.geos.skin!;
    const p = g.attributes.position!, si = g.attributes.skinIndex!;
    // The curled fingers surround the grip; sample the lower, closed part of the fist.
    const h = rest[hand]!;
    const box = new THREE.Box3();
    for (let i = 0; i < p.count; i++) {
      if (si.getX(i) !== fist) continue;
      const y = p.getY(i) - h.y;
      if (y < -0.045 && y > -0.078) box.expandByPoint(new V().fromBufferAttribute(p, i));
    }
    const c = box.isEmpty() ? new V(h.x, h.y - 0.065, h.z - 0.018) : box.getCenter(new V());
    return c.sub(h);
  };
  const grips = { left: gripOf(B.handL, B.fistL), right: gripOf(B.handR, B.fistR) };
  const arm = (a: number, f: number, h: number, grip: THREE.Vector3) => ({
    shoulder: rest[a]!.clone().multiplyScalar(K),
    upper: rest[f]!.clone().sub(rest[a]!).multiplyScalar(K),
    lower: rest[h]!.clone().add(grip).sub(rest[f]!).multiplyScalar(K),
  });
  const dims: AshDims = {
    left: arm(B.armL, B.foreL, B.handL, grips.left),
    right: arm(B.armR, B.foreR, B.handR, grips.right),
  };
  const local = (bone: number, x: number, y: number, z: number) =>
    rest[bone]!.clone().set(x, y, z).sub(rest[bone]!).multiplyScalar(K);

  // Headband: just above the eyebrows, across the forehead skin and over the hair at sides and back.
  const browTop = (() => {
    const p = built.geos.brow?.attributes.position;
    let top = -Infinity;
    if (p) for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
    return Number.isFinite(top) ? top : rest[B.head]!.y + 0.15;
  })();
  const low = browTop + 0.004, high = low + 0.030, middle = (low + high) / 2;
  const skin = triangles(built.geos.skin, [B.head], low - 0.01, high + 0.01);
  const hair = triangles(built.geos.hair, [B.head], rest[B.head]!.y - 0.02, high + 0.01);
  const cz = 0.012;
  const N = 96;
  const bandRows = Array.from({ length: 5 }, (_, r) => {
    const y = low + (high - low) * r / 4;
    const sp = slice(skin, y);
    const hs = hull(sp);
    const all = hull([...sp, ...slice(hair, y)]);
    let radii = Array.from({ length: N }, (_, c) => {
      const a = (c / N) * Math.PI * 2; // 0 = centre back
      const front = -Math.cos(a);
      const skinR = radius(hs, a, cz), allR = radius(all, a, cz);
      // Blend smoothly from the bare forehead to the hair-covered sides and back.
      const overHair = 1 - THREE.MathUtils.smoothstep(front, 0.55, 0.90);
      return THREE.MathUtils.lerp(skinR, allR, overHair) + 0.003;
    });
    const original = radii;
    radii = radii.map((_, c) => {
      let sum = 0;
      for (let k = -2; k <= 2; k++) sum += original[(c + k + N) % N]!;
      return Math.max(original[c]!, sum / 5);
    });
    return { y, radii };
  });
  const bandPoint = (y: number, r: number, c: number) => {
    const a = c / N * Math.PI * 2;
    return local(B.head, Math.sin(a) * r, y, cz + Math.cos(a) * r);
  };
  // One closed, continuous strip of cloth, including its narrow upper and lower edges.
  const loopRows = [
    ...bandRows.map((row) => ({ row, inset: 0 })),
    { row: bandRows[4]!, inset: 0.0025 },
    { row: bandRows[0]!, inset: 0.0025 },
    { row: bandRows[0]!, inset: 0 },
  ];
  const headband = surface(loopRows.length - 1, N, (r, c) => {
    const q = loopRows[r]!;
    return bandPoint(q.row.y, q.row.radii[c]! - q.inset, c);
  }, true);
  const backR = bandRows[2]!.radii[0]!;
  const knot = local(B.head, 0, middle, cz + backR + 0.005);

  // Short hanging tails follow the back of the hair, starting together at the knot.
  const tailGeo = (side: number, length: number) => surface(12, 2, (r, c) => {
    const t = r / 12;
    const y = middle - 0.008 - length * t;
    const x = side * (0.006 + 0.013 * t) + (c / 2 - 0.5) * (0.022 + 0.009 * t);
    const h = hull(slice(hair, y));
    const back = h.length ? cz + radius(h, 0, cz) : cz + backR;
    const z = Math.max(back + 0.008, cz + backR - 0.012 * t);
    const p = local(B.head, x, y, z).sub(knot);
    if (r === 0) p.set(side * 0.006 * K + (c / 2 - 0.5) * 0.022 * K, 0, 0);
    return p;
  });
  const tails = [tailGeo(-1, 0.135), tailGeo(1, 0.15)];

  // Gold chest trim follows the front of the shared tunic.
  const cloth = triangles(built.geos.cloth, [B.torso], 0.65, 1.27);
  const frontZ = (x: number, y: number) => {
    let z = Infinity;
    // Sample a horizontal section and choose intersections near x.
    for (const t of cloth) {
      const hits: P2[] = [];
      for (let i = 0; i < 3; i++) {
        const a = t[i]!, b = t[(i + 1) % 3]!;
        if ((a.y - y) * (b.y - y) > 0 || a.y === b.y) continue;
        const u = (y - a.y) / (b.y - a.y);
        hits.push([a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u]);
      }
      if (hits.length < 2) continue;
      const [a, b] = hits as [P2, P2];
      if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue;
      const u = (x - a[0]) / (b[0] - a[0]);
      z = Math.min(z, a[1] + (b[1] - a[1]) * u);
    }
    return Number.isFinite(z) ? z : -0.1;
  };
  const chest = (y0: number, y1: number, width: number, center = 0) => surface(16, 2, (r, c) => {
    const y = y0 + (y1 - y0) * r / 16;
    const x = center + (c / 2 - 0.5) * width;
    return local(B.torso, x, y, frontZ(x, y) - 0.004);
  });
  const trim = chest(0.925, 1.225, 0.025);
  const crossTrim = chest(1.12, 1.137, 0.20);

  // Short red cape, fitted around the back and shoulders.
  const capeY = 1.235;
  const capeSections = Array.from({ length: 9 }, (_, r) => {
    const y = capeY - 0.32 * r / 8;
    return hull(slice(cloth, y));
  });
  const capeGeo = surface(8, 32, (r, c) => {
    const t = r / 8;
    const a = -1.55 + 3.10 * c / 32;
    const y = capeY - 0.32 * t;
    const fit = radius(capeSections[r]!, a, 0);
    const rr = Math.max(fit, 0.075) + 0.013 + 0.018 * t;
    const p = local(B.torso, Math.sin(a) * rr, y, Math.cos(a) * rr);
    return p.sub(local(B.torso, 0, capeY, 0));
  });

  // Round steel shield. Its shallow front follows the curve of the hero's emblem so the mark lies flat on it.
  const emblemScale = 0.60;
  const shieldR = 0.255;
  const front = (x: number) => 0.050 - (0.09 / (emblemScale * 0.37 * 0.37)) * x * x;
  const shieldPositions: number[] = [], shieldIndices: number[] = [];
  const rings = 12, seg = 64;
  // Concentric front, rim and back are separate enough to keep the raised rim visible.
  for (let side = 0; side < 2; side++) {
    for (let r = 0; r <= rings; r++) {
      const rr = shieldR * r / rings;
      for (let c = 0; c <= seg; c++) {
        const a = c / seg * Math.PI * 2;
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        // Add a gentle vertical dome only outside the central emblem area.
        const ny = Math.abs(y) / shieldR;
        const vertical = 0 * ny;
        shieldPositions.push(x, y, side === 0 ? front(x) + vertical : front(x) - 0.030);
      }
    }
  }
  const layer = (rings + 1) * (seg + 1);
  for (let side = 0; side < 2; side++) {
    for (let r = 0; r < rings; r++) for (let c = 0; c < seg; c++) {
      const a = side * layer + r * (seg + 1) + c, b = a + 1;
      const d = a + seg + 1, e = d + 1;
      if (side === 0) shieldIndices.push(a, d, b, b, d, e);
      else shieldIndices.push(a, b, d, b, e, d);
    }
  }
  const shieldGeo = new THREE.BufferGeometry();
  shieldGeo.setAttribute("position", new THREE.Float32BufferAttribute(shieldPositions, 3));
  shieldGeo.setIndex(shieldIndices);
  shieldGeo.computeVertexNormals();

  const rimCurve = new THREE.CatmullRomCurve3(Array.from({ length: 64 }, (_, i) => {
    const a = i / 64 * Math.PI * 2;
    const x = Math.cos(a) * (shieldR - 0.004), y = Math.sin(a) * (shieldR - 0.004);
    return new V(x, y, front(x) + 0.002);
  }), true);
  const rimGeo = new THREE.TubeGeometry(rimCurve, 96, 0.014, 8, true);

  return { spec, built, K, dims, grips, local, headband, tails, knot, trim, crossTrim, capeGeo, capeY, shieldGeo, rimGeo, front, emblemScale };
}

type Model = ReturnType<typeof makeAshFolkModel>;

function MetalShield({ model }: { model: Model }) {
  const emblem = useMemo(() => heroShieldEmblem(), []);
  const { front, emblemScale: s } = model;
  // Hero emblem geometry has the same front (+z) and upright (+y) axes.
  // Keep its geometry; place it just ahead of the steel face.
  const emblemGeo = emblem.geometry;
  return (
    <group>
      <group name="ash-shield-143" position={[0, 0, ASH_SHIELD_OFFSET]}>
        <mesh geometry={model.shieldGeo} castShadow>
          <meshStandardMaterial color="#a3abb4" metalness={0.65} roughness={0.38} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={model.rimGeo} castShadow>
          <meshStandardMaterial color="#c3c8ce" metalness={0.72} roughness={0.3} />
        </mesh>
        {Array.from({ length: 12 }, (_, i) => {
          const a = i / 12 * Math.PI * 2;
          const x = Math.cos(a) * 0.222, y = Math.sin(a) * 0.222;
          return (
            <mesh key={i} position={[x, y, front(x) + 0.004]} scale={[1, 1, 0.55]}>
              <sphereGeometry args={[0.011, 8, 6]} />
              {lamb("#d0d3d6", { kind: "metal" })}
            </mesh>
          );
        })}
        <mesh
          name="ash-shield-emblem-143"
          geometry={emblemGeo}
          scale={s}
          position={[0, 0, front(0) + 0.004 - 0.031 * s]}
          renderOrder={1}
        >
          <meshLambertMaterial map={emblem.texture} transparent alphaTest={0.4} side={THREE.FrontSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </mesh>
        <mesh position={[0, 0, -0.017]} rotation={[0, 0, 0]}>
          <boxGeometry args={[0.30, 0.055, 0.018]} />
          {lamb("#5a3a22", { kind: "leather" })}
        </mesh>
      </group>
      {/* leather strap passes through the left fist and joins the back of the shield */}
      <mesh position={[0, 0, -0.018]}>
        <boxGeometry args={[0.055, 0.145, 0.022]} />
        {lamb("#4a2e1a", { kind: "leather" })}
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[0, sd * 0.067, 0.027]}>
          <boxGeometry args={[0.055, 0.018, 0.105]} />
          {lamb("#4a2e1a", { kind: "leather" })}
        </mesh>
      ))}
    </group>
  );
}

function Sword() {
  return (
    <>
      <mesh>
        <cylinderGeometry args={[0.02, 0.022, 0.16, 8]} />
        <meshStandardMaterial color="#3a2418" />
      </mesh>
      <mesh position={[0, 0.09, 0]}>
        <boxGeometry args={[0.2, 0.035, 0.05]} />
        <meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.5, 0]} castShadow>
        <boxGeometry args={[0.06, 0.8, 0.016]} />
        <meshStandardMaterial color="#d8dde3" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.93, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.042, 0.1, 4]} />
        <meshStandardMaterial color="#d8dde3" metalness={0.7} roughness={0.3} />
      </mesh>
    </>
  );
}

export type AshMotion = { walking: boolean; walk: number; cycle: number | null };

export function AshFolk169({ motion }: { motion: RefObject<AshMotion> }) {
  const model = useMemo(() => makeAshFolkModel(), []);
  const wrap = useRef<THREE.Group>(null);
  const hidden = useRef<THREE.Group>(null);
  const lift = useRef<THREE.Group>(null);
  const link = useRef<FolkLink>({ followers: [] });
  const drivers = useMemo(() => {
    const keys = ["root", "torso", "head", "lArm", "rArm", "lFore", "rFore", "lHand", "rHand", "lLeg", "rLeg", "lShin", "rShin", "lBoot", "rBoot"] as const;
    const refs = {} as FolkRefs;
    for (const k of keys) refs[k] = { current: new THREE.Group() };
    refs.torso.current!.position.y = 0.58;
    return refs;
  }, []);
  const [bones, setBones] = useState<THREE.Object3D[] | null>(null);
  useLayoutEffect(() => {
    const found: THREE.Object3D[] = [];
    wrap.current?.traverse((o) => {
      if ((o as THREE.Bone).isBone && /^folk\d+$/.test(o.name)) found[Number(o.name.slice(4))] = o;
    });
    setBones(found);
    return () => setBones(null);
  }, []);

  const cape = useRef<THREE.Group>(null);
  const tails = useRef<THREE.Group>(null);
  const sword = useRef<THREE.Group>(null);
  const shield = useRef<THREE.Group>(null);

  const update = (time: number, final: boolean) => {
    const m = motion.current;
    const p = ashPose169({ walking: m.walking, walk: m.walk, cycle: m.cycle, time }, model.dims);
    const map: [keyof FolkRefs, number, Vec3][] = [
      ["torso", B.torso, p.torso], ["head", B.head, p.head],
      ["lArm", B.armL, p.lArm], ["rArm", B.armR, p.rArm],
      ["lFore", B.foreL, p.lFore], ["rFore", B.foreR, p.rFore],
      ["lLeg", B.legL, p.lLeg], ["rLeg", B.legR, p.rLeg],
      ["lShin", B.shinL, p.lShin], ["rShin", B.shinR, p.rShin],
      ["lBoot", B.footL, p.lFoot], ["rBoot", B.footR, p.rFoot],
    ];
    for (const [key, index, value] of map) {
      drivers[key].current!.rotation.set(...value);
      if (final && bones?.[index]) bones[index]!.rotation.set(...value);
    }
    if (!final) return;
    if (bones && bones.length > 0) {
      bones[B.root]!.quaternion.identity();
      for (const hand of [B.handL, B.handR]) bones[hand]!.rotation.set(0, 0, 0);
      // Both closed fists hold equipment.
      for (const [open, fist] of [[B.openL, B.fistL], [B.openR, B.fistR]] as const) {
        bones[open]!.scale.setScalar(1e-4);
        bones[fist]!.scale.setScalar(1);
      }
    }
    sword.current?.rotation.set(...p.sword);
    shield.current?.rotation.set(...p.shield);
    if (cape.current) cape.current.rotation.set(p.cape, 0, 0);
    if (tails.current) tails.current.rotation.set(p.tails + 0.24, 0, p.tailSway);
  };

  // FolkRig runs between these callbacks: prepare its drivers first, then remove its relaxed idle offsets.
  useFrame((state) => update(state.clock.elapsedTime, false), -1);
  return (
    <>
      <group ref={hidden} />
      <group ref={lift} />
      <group ref={wrap}>
        <FolkRig spec={model.spec} refs={drivers} link={link} lift={lift} hideRoot={hidden} moodId="ash" />
      </group>
      <Finish onFinish={(time) => update(time, true)} />
      {bones && bones.length > 0 && (
        <>
          <Attach bone={bones[B.torso]!} K={model.K}>
            <mesh geometry={model.trim}>
              <meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.4} side={THREE.DoubleSide} />
            </mesh>
            <mesh geometry={model.crossTrim}>
              <meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.4} side={THREE.DoubleSide} />
            </mesh>
            <group ref={cape} name="ash-cape-143" position={model.local(B.torso, 0, model.capeY, 0)}>
              <mesh geometry={model.capeGeo} castShadow>
                <meshStandardMaterial color={RED} side={THREE.DoubleSide} roughness={0.9} />
              </mesh>
            </group>
          </Attach>
          {([[-1, B.armL], [1, B.armR]] as const).map(([sd, index]) => (
            <Attach key={sd} bone={bones[index]!} K={model.K}>
              <mesh position={[sd * 0.012, 0.015, 0]} scale={[1.1, 0.58, 1]} castShadow>
                <sphereGeometry args={[0.105, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#3b4a63" roughness={0.6} metalness={0.2} side={THREE.DoubleSide} />
              </mesh>
            </Attach>
          ))}
          <Attach bone={bones[B.head]!} K={model.K}>
            <mesh name="ash-headband-169" geometry={model.headband} castShadow>
              <meshStandardMaterial color={RED} side={THREE.DoubleSide} roughness={0.95} />
            </mesh>
            <group position={model.knot}>
              <mesh name="ash-headband-knot-169" scale={[1.25, 0.9, 0.75]} castShadow>
                <sphereGeometry args={[0.027, 12, 10]} />
                <meshStandardMaterial color={RED} roughness={0.95} />
              </mesh>
              <group ref={tails} rotation={[0, 0, 0]}>
                {model.tails.map((g, i) => (
                  <mesh key={i} name={i === 0 ? "ash-headband-tail-l" : "ash-headband-tail-r"} geometry={g} castShadow>
                    <meshStandardMaterial color={RED} side={THREE.DoubleSide} roughness={0.95} />
                  </mesh>
                ))}
              </group>
            </group>
          </Attach>
          <Attach bone={bones[B.handR]!} K={model.K}>
            <group ref={sword} name="ash-sword-169" position={model.grips.right.clone().multiplyScalar(model.K)}>
              <Sword />
            </group>
          </Attach>
          <Attach bone={bones[B.handL]!} K={model.K}>
            <group ref={shield} name="ash-shield-grip-169" position={model.grips.left.clone().multiplyScalar(model.K)}>
              <MetalShield model={model} />
            </group>
          </Attach>
        </>
      )}
    </>
  );
}

function Attach({ bone, K, children }: { bone: THREE.Object3D; K: number; children: ReactNode }) {
  return createPortal(<group scale={1 / K}>{children}</group>, bone);
}

function Finish({ onFinish }: { onFinish: (time: number) => void }) {
  useFrame((state) => onFinish(state.clock.elapsedTime));
  return null;
}
