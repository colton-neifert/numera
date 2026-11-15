/**
 * Run 217: reusable Onyx, the shadow dragon.
 * Used by the first-Field-entry cine now; later the Far Tower boss, the ride, and gold-glow Onyx.
 *
 * Why regular <mesh> vanished in the cine (run 216): WorldCanvas camera fade (nearFade / sightFree)
 * treats small non-instanced meshes in front of the lens as clutter and swaps them to a transparent
 * material. InstancedMesh is explicitly skipped, which is why the instanced workaround "worked".
 * Tag the subtree userData.noCamHit and userData.noCamFade so the fade walker ignores it.
 */
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  taperSweep, onyxBodyPts, onyxBodyRadii, onyxTailPts, onyxTailRadii,
  onyxSkullGeo, onyxJawGeo, onyxWingMembrane, onyxWingTrail, ONYX_WING_BONES,
  boneGeo, onyxSpadeGeo, onyxSpikeGeo,
} from "./onyxGeo";

export type OnyxGlow = "purple" | "gold" | "teal";
export type OnyxPose = "fly" | "perch" | "sleep";

export const ONYX_PURPLE = "#7a3cff";
export const ONYX_GOLD = "#d4a24a";
export const ONYX_TEAL = "#3ad0e8";
export const ONYX_TEAL_BODY = "#2a6a84";
export const ONYX_BODY = "#100c12";
/** Local chest height above the perch so tucked/standing legs sit on the crown, tail stays above it. */
export const ONYX_PERCH_CHEST = 1.05;
export const ONYX_SCALE = 1.72;

const mats: Partial<Record<OnyxGlow, THREE.MeshLambertMaterial>> = {};
const rimMats: Partial<Record<OnyxGlow, THREE.MeshBasicMaterial>> = {};

export function onyxMat(glow: OnyxGlow = "purple") {
  const hit = mats[glow];
  if (hit) return hit;
  const rim = glow === "gold" ? ONYX_GOLD : glow === "teal" ? ONYX_TEAL : ONYX_PURPLE;
  const body = glow === "teal" ? ONYX_TEAL_BODY : ONYX_BODY;
  const m = new THREE.MeshLambertMaterial({
    color: body,
    emissive: new THREE.Color(rim),
    emissiveIntensity: glow === "teal" ? 0.4 : 0.015,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = { value: new THREE.Color(rim) };
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uRim;",
      )
      .replace(
        "#include <dithering_fragment>",
        `float rimF = pow(1.0 - clamp(dot(normalize(vViewPosition), normalize(normal)), 0.0, 1.0), 3.2);
         gl_FragColor.rgb += uRim * rimF * 0.22;
         #include <dithering_fragment>`,
      );
  };
  m.customProgramCacheKey = () => "onyx-rim-" + glow;
  mats[glow] = m;
  return m;
}

function rimMat(glow: OnyxGlow) {
  const hit = rimMats[glow];
  if (hit) return hit;
  const m = new THREE.MeshBasicMaterial({
    color: glow === "gold" ? ONYX_GOLD : glow === "teal" ? ONYX_TEAL : ONYX_PURPLE,
    toneMapped: false,
  });
  rimMats[glow] = m;
  return m;
}

function eyeMat(glow: OnyxGlow) {
  return new THREE.MeshBasicMaterial({
    color: glow === "gold" ? ONYX_GOLD : glow === "teal" ? ONYX_TEAL : ONYX_PURPLE,
    toneMapped: false,
  });
}

export function Onyx({
  glow = "purple",
  pose = "fly",
  flap = 0.55,
  jaw = 0,
  scale = ONYX_SCALE,
  cute = false,
  mouthRef,
  flapRef: flapProp,
  jawRef: jawProp,
  poseRef: poseProp,
}: {
  glow?: OnyxGlow;
  pose?: OnyxPose;
  flap?: number;
  jaw?: number;
  scale?: number;
  cute?: boolean;
  mouthRef?: MutableRefObject<THREE.Group | null>;
  flapRef?: MutableRefObject<number>;
  jawRef?: MutableRefObject<number>;
  poseRef?: MutableRefObject<OnyxPose>;
}) {
  const root = useRef<THREE.Group>(null);
  const bob = useRef<THREE.Group>(null);
  const neck = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const jawG = useRef<THREE.Group>(null);
  const lWing = useRef<THREE.Group>(null);
  const rWing = useRef<THREE.Group>(null);
  const lOut = useRef<THREE.Group>(null);
  const rOut = useRef<THREE.Group>(null);
  const legs = useRef<THREE.Group>(null);
  const flapLocal = useRef(flap);
  const jawLocal = useRef(jaw);
  const poseLocal = useRef(pose);
  const flapRef = flapProp ?? flapLocal;
  const jawRef = jawProp ?? jawLocal;
  const poseRef = poseProp ?? poseLocal;
  if (!flapProp) flapLocal.current = flap;
  if (!jawProp) jawLocal.current = jaw;
  if (!poseProp) poseLocal.current = pose;

  const geos = useMemo(() => {
    const body = taperSweep(onyxBodyPts(), onyxBodyRadii(), 20, 7);
    const tailGeo = taperSweep(onyxTailPts(), onyxTailRadii(), 14, 6);
    const skull = onyxSkullGeo();
    const jawGeo = onyxJawGeo();
    const hornL = taperSweep(
      [new THREE.Vector3(-0.08, 0.16, 0.02), new THREE.Vector3(-0.14, 0.34, -0.12), new THREE.Vector3(-0.16, 0.48, -0.32)],
      [0.04, 0.025, 0.008],
      7,
      5,
    );
    const hornR = taperSweep(
      [new THREE.Vector3(0.08, 0.16, 0.02), new THREE.Vector3(0.14, 0.34, -0.12), new THREE.Vector3(0.16, 0.48, -0.32)],
      [0.04, 0.025, 0.008],
      7,
      5,
    );
    const spade = onyxSpadeGeo();
    const memL = onyxWingMembrane(-1);
    const memR = onyxWingMembrane(1);
    const trailL = onyxWingTrail(-1);
    const trailR = onyxWingTrail(1);
    const spike = onyxSpikeGeo();
    const bodyPts = onyxBodyPts();
    const bodyRad = onyxBodyRadii();
    const spikeAt = bodyPts.slice(1, 7).map((p, i) => ({
      x: 0,
      y: p.y + (bodyRad[i + 1] ?? 0.2) * 0.92,
      z: p.z,
    }));
    const eye = new THREE.LatheGeometry(
      [new THREE.Vector2(0.0, -0.03), new THREE.Vector2(0.045, -0.02), new THREE.Vector2(0.05, 0), new THREE.Vector2(0.02, 0.03), new THREE.Vector2(0, 0.035)],
      8,
    );
    const thigh = new THREE.CylinderGeometry(0.05, 0.08, 0.42, 6, 1, false);
    const shin = new THREE.CylinderGeometry(0.03, 0.05, 0.36, 6, 1, false);
    const claw = new THREE.ConeGeometry(0.02, 0.1, 5);
    return { body, tailGeo, skull, jawGeo, hornL, hornR, spade, memL, memR, trailL, trailR, spike, spikeAt, eye, thigh, shin, claw };
  }, []);

  useEffect(() => () => {
    const { spikeAt: _ignore, ...rest } = geos;
    Object.values(rest).forEach((g) => g.dispose());
  }, [geos]);

  const mat = useMemo(() => onyxMat(glow), [glow]);
  const rim = useMemo(() => rimMat(glow), [glow]);
  const eye = useMemo(() => eyeMat(glow), [glow]);
  const wingSkin = useMemo(() => {
    const c = glow === "gold" ? "#3a2a12" : glow === "teal" ? "#1e5a6e" : "#1a1020";
    const e = glow === "gold" ? ONYX_GOLD : glow === "teal" ? "#2a98b0" : "#4a2088";
    return new THREE.MeshLambertMaterial({
      color: c,
      emissive: e,
      emissiveIntensity: glow === "teal" ? 0.3 : 0.08,
      side: THREE.DoubleSide,
    });
  }, [glow]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const pose = poseRef.current;
    const sleep = pose === "sleep";
    const fly = pose === "fly";
    const f = flapRef.current;
    // Slow big flaps: f is 0..1-ish from the cine; add a little follow-through on the outer wing.
    // Sleep: wings stay folded against the body. No floating — only a tiny breath.
    const flapAng = sleep ? 0.08 : fly ? (0.15 + f * 0.85) * 0.85 : 0.22 + f * 0.2;
    const outer = sleep ? 0.02 : fly ? Math.sin(t * 2.05 + 0.6) * 0.18 : 0.08;
    if (lWing.current) lWing.current.rotation.z = flapAng;
    if (rWing.current) rWing.current.rotation.z = -flapAng;
    if (lOut.current) lOut.current.rotation.z = outer;
    if (rOut.current) rOut.current.rotation.z = -outer;
    if (jawG.current) jawG.current.rotation.x = sleep ? 0.04 : jawRef.current * 0.55;
    if (neck.current) {
      neck.current.rotation.x = sleep ? 0.55 + Math.sin(t * 1.15) * 0.02 : Math.sin(t * 0.7) * (fly ? 0.06 : 0.03);
      neck.current.rotation.y = sleep ? 0.85 : Math.sin(t * 0.45) * (fly ? 0.05 : 0.02);
    }
    if (tail.current) {
      tail.current.rotation.x = sleep ? 0.25 : Math.sin(t * 0.65 + 0.4) * (fly ? 0.08 : 0.03);
      tail.current.rotation.y = sleep ? 1.05 + Math.sin(t * 0.8) * 0.03 : Math.sin(t * 0.5) * (fly ? 0.07 : 0.03);
    }
    if (bob.current) {
      // Sleep stays on the ground: no float bob, only a soft belly breath.
      bob.current.position.y = sleep ? 0 : fly ? Math.sin(t * 0.9) * 0.08 : Math.sin(t * 0.5) * 0.02;
      const breath = sleep ? 1 + Math.sin(t * 1.15) * 0.025 : 1;
      bob.current.scale.set(1, breath, 1);
    }
    // Legs fold at each hip (see Leg). Do not rotate this parent — that flips the hind legs over the back.
    if (legs.current) legs.current.rotation.x = 0;
  });

  const skin = mat;
  return (
    <group
      name="onyx"
      ref={root}
      scale={scale}
      frustumCulled={false}
      userData={{ noCull: true, noCamHit: true, noCamFade: true }}
    >
      <group ref={bob}>
        <mesh geometry={geos.body} material={skin} frustumCulled={false} />
        {geos.spikeAt.map((p, i) => (
          <mesh key={`sp${i}`} geometry={geos.spike} material={skin} position={[p.x, p.y, p.z]} frustumCulled={false} />
        ))}

        <group ref={neck} scale={cute ? 1.28 : 1}>
          <group position={[0, 0.42, 2.42]}>
            <mesh geometry={geos.skull} material={skin} frustumCulled={false} />
            <mesh geometry={geos.hornL} material={skin} frustumCulled={false} />
            <mesh geometry={geos.hornR} material={skin} frustumCulled={false} />
            <mesh geometry={geos.eye} material={eye} position={[-0.14, 0.10, 0.36]} rotation={[0, -0.35, 0]} frustumCulled={false} />
            <mesh geometry={geos.eye} material={eye} position={[0.14, 0.10, 0.36]} rotation={[0, 0.35, 0]} frustumCulled={false} />
            <group ref={jawG} position={[0, -0.06, 0.08]}>
              <mesh geometry={geos.jawGeo} material={skin} frustumCulled={false} />
              <group ref={mouthRef} position={[0, 0.05, 0.70]} />
            </group>
          </group>
        </group>

        <group ref={tail} position={[0, 0.00, -1.35]}>
          <mesh geometry={geos.tailGeo} material={skin} frustumCulled={false} />
          <mesh geometry={geos.spade} material={skin} position={[0, 0.06, -3.70]} scale={[1, 1, 1]} frustumCulled={false} />
        </group>

        <Wing side={-1} grp={lWing} outer={lOut} geos={geos} skin={skin} wingSkin={wingSkin} rim={rim} />
        <Wing side={1} grp={rWing} outer={rOut} geos={geos} skin={skin} wingSkin={wingSkin} rim={rim} />

        <group ref={legs}>
          <Leg geos={geos} skin={skin} side={-1} fore poseRef={poseRef} />
          <Leg geos={geos} skin={skin} side={1} fore poseRef={poseRef} />
          <Leg geos={geos} skin={skin} side={-1} fore={false} poseRef={poseRef} />
          <Leg geos={geos} skin={skin} side={1} fore={false} poseRef={poseRef} />
        </group>
      </group>
    </group>
  );
}

function Wing({
  side, grp, outer, geos, skin, wingSkin, rim,
}: {
  side: 1 | -1;
  grp: MutableRefObject<THREE.Group | null>;
  outer: MutableRefObject<THREE.Group | null>;
  geos: { memL: THREE.BufferGeometry; memR: THREE.BufferGeometry; trailL: THREE.BufferGeometry; trailR: THREE.BufferGeometry };
  skin: THREE.Material;
  wingSkin: THREE.Material;
  rim: THREE.Material;
}) {
  const bones = useMemo(() => {
    return ONYX_WING_BONES.map(([a, b], i) => {
      const from: [number, number, number] = [a![0]! * side, a![1]!, a![2]!];
      const to: [number, number, number] = [b![0]! * side, b![1]!, b![2]!];
      const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
      const len = Math.hypot(dx, dy, dz) || 1;
      const q = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(dx / len, dy / len, dz / len),
      );
      return { from, q, len, geo: boneGeo(len, i === 0 ? 0.085 : 0.07, i === 0 ? 0.045 : 0.028) };
    });
  }, [side]);
  useEffect(() => () => { bones.forEach((b) => b.geo.dispose()); }, [bones]);
  return (
    <group ref={grp} position={[0.22 * side, 0.22, 0.12]} rotation={[0.12, side * 0.12, 0]}>
      {bones.slice(0, 2).map((b, i) => (
        <mesh key={`b${i}`} geometry={b.geo} material={skin} position={b.from} quaternion={b.q} frustumCulled={false} />
      ))}
      <group ref={outer}>
        {bones.slice(2).map((b, i) => (
          <mesh key={`o${i}`} geometry={b.geo} material={skin} position={b.from} quaternion={b.q} frustumCulled={false} />
        ))}
        <mesh geometry={side < 0 ? geos.memL : geos.memR} material={wingSkin} frustumCulled={false} />
        <mesh geometry={side < 0 ? geos.trailL : geos.trailR} material={rim} frustumCulled={false} />
      </group>
    </group>
  );
}

function Leg({
  geos, skin, side, fore, poseRef,
}: {
  geos: { thigh: THREE.BufferGeometry; shin: THREE.BufferGeometry; claw: THREE.BufferGeometry };
  skin: THREE.Material;
  side: 1 | -1;
  fore: boolean;
  poseRef: MutableRefObject<OnyxPose>;
}) {
  const hip = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!hip.current) return;
    const fly = poseRef.current === "fly";
    // Fold at the hip so shins tuck along the belly, never over the spine.
    hip.current.rotation.x = fly ? (fore ? 1.05 : 1.2) : 0.18;
  });
  const x = 0.22 * side;
  const z = fore ? 0.18 : -1.15;
  const y = fore ? -0.14 : -0.10;
  return (
    <group ref={hip} position={[x, y, z]} rotation={[0.15, 0, side * 0.12]}>
      <mesh geometry={geos.thigh} material={skin} position={[0, -0.18, 0]} frustumCulled={false} />
      <mesh geometry={geos.shin} material={skin} position={[0, -0.48, 0.04]} rotation={[0.35, 0, 0]} frustumCulled={false} />
      {[-0.04, 0, 0.04].map((cx, i) => (
        <mesh key={i} geometry={geos.claw} material={skin} position={[cx, -0.68, 0.10]} rotation={[1.1, 0, 0]} frustumCulled={false} />
      ))}
    </group>
  );
}
