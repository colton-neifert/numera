/**
 * Run 225: Sapphire, Onyx's baby dragon. A dedicated cute mesh — not a scaled Onyx.
 * Teardrop/bean body, distinct head on a short neck, sleepy face, two separate bat-wings.
 * Sleeps curled on the ground like a cat. Stand and float poses are stubbed for a later wake.
 * Far Tower / hero mesh not touched. No box or sphere primitives.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { taperSweep } from "./onyxGeo";

export type SapphirePose = "sleep" | "stand" | "float";

const BODY = "#2c8eae";
const BELLY = "#c5f6ff";
const RIM = "#7eecff";
const WING = "#2a7a94";
const MEMBRANE = "#3a9bb0";
const DARK = "#163848";

function bodyMat(color: string, emit = 0.28) {
  return new THREE.MeshLambertMaterial({
    color,
    emissive: new THREE.Color(RIM),
    emissiveIntensity: emit,
  });
}

function lathe(pts: [number, number][], segs = 16) {
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs);
}

function chubbyBody() {
  // Longer teardrop/bean, slimmer than a round loaf. Lathe around Y, then rotate to lie along Z.
  // +Y of the lathe becomes +Z (toward the head). Rear is a little fuller; the front tapers into the neck.
  return lathe([
    [0.00, 0.54],
    [0.10, 0.52],
    [0.18, 0.44],
    [0.24, 0.30],
    [0.28, 0.12],
    [0.30, -0.06],
    [0.29, -0.24],
    [0.24, -0.40],
    [0.16, -0.52],
    [0.07, -0.58],
    [0.00, -0.60],
  ], 20);
}

function bellyGeo() {
  return lathe([
    [0.00, 0.28],
    [0.12, 0.26],
    [0.20, 0.12],
    [0.22, 0.00],
    [0.20, -0.16],
    [0.12, -0.28],
    [0.00, -0.32],
  ], 16);
}

function neckGeo() {
  // Short visible neck, a little thicker where it meets the body.
  return lathe([
    [0.00, 0.12],
    [0.07, 0.11],
    [0.085, 0.04],
    [0.09, -0.02],
    [0.08, -0.08],
    [0.06, -0.12],
    [0.00, -0.13],
  ], 12);
}

function headGeo() {
  // Big head — about 40% of the body length — with fuller cheeks and a slightly flatter muzzle end.
  return lathe([
    [0.00, 0.20],
    [0.10, 0.18],
    [0.18, 0.12],
    [0.205, 0.02],
    [0.20, -0.08],
    [0.15, -0.16],
    [0.08, -0.20],
    [0.00, -0.21],
  ], 16);
}

function snoutGeo() {
  // Clear short dragon snout, not a tiny lump.
  return lathe([
    [0.00, 0.13],
    [0.055, 0.11],
    [0.07, 0.04],
    [0.065, -0.02],
    [0.045, -0.08],
    [0.02, -0.12],
    [0.00, -0.13],
  ], 12);
}

function hornSweep(side: number) {
  // Small curved horn, sweeping up and a little back. Two of these, clearly apart.
  const pts = [
    new THREE.Vector3(side * 0.00, 0.00, 0.00),
    new THREE.Vector3(side * 0.015, 0.06, -0.01),
    new THREE.Vector3(side * 0.02, 0.12, -0.035),
    new THREE.Vector3(side * 0.01, 0.16, -0.06),
  ];
  return taperSweep(pts, [0.022, 0.018, 0.012, 0.006], 10, 6);
}

function earFrill() {
  // Small frill ear: a soft fan, separate from the horns.
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.04, 0.06, 0.02, 0.12);
  s.quadraticCurveTo(0.00, 0.14, -0.035, 0.10);
  s.quadraticCurveTo(-0.05, 0.04, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 8,
  });
  g.center();
  return g;
}

function spadeGeo() {
  return lathe([
    [0.00, 0.07],
    [0.04, 0.05],
    [0.055, 0.00],
    [0.04, -0.04],
    [0.00, -0.06],
  ], 10);
}

function legGeo() {
  return lathe([
    [0.00, 0.12],
    [0.05, 0.10],
    [0.055, 0.02],
    [0.045, -0.04],
    [0.03, -0.09],
    [0.00, -0.10],
  ], 8);
}

function pawGeo() {
  return lathe([
    [0.00, 0.035],
    [0.045, 0.025],
    [0.05, 0.00],
    [0.035, -0.02],
    [0.00, -0.028],
  ], 8);
}

function nubGeo() {
  // Soft rounded back-ridge nub, not a sharp spike.
  return lathe([
    [0.00, 0.055],
    [0.016, 0.045],
    [0.024, 0.02],
    [0.02, 0.00],
    [0.00, -0.008],
  ], 8);
}

function wingShape() {
  // Small bat-wing: two rounded scallops and a visible membrane fold. no spikes.
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.06, 0.10, 0.18, 0.14);
  s.quadraticCurveTo(0.26, 0.08, 0.24, 0.00);
  s.quadraticCurveTo(0.22, -0.05, 0.26, -0.08);
  s.quadraticCurveTo(0.38, -0.10, 0.44, -0.20);
  s.quadraticCurveTo(0.34, -0.26, 0.18, -0.20);
  s.quadraticCurveTo(0.08, -0.12, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 10,
  });
  g.center();
  return g;
}

function wingArm() {
  // Soft leading-edge fold, so the two wings read as separate membranes.
  return lathe([
    [0.00, 0.22],
    [0.016, 0.20],
    [0.018, 0.04],
    [0.014, -0.10],
    [0.008, -0.20],
    [0.00, -0.22],
  ], 8);
}

function tailSweep() {
  // C-curve around the right side, tucking toward the head so she can rest on it.
  const pts = [
    new THREE.Vector3(0.05, 0.10, -0.52),
    new THREE.Vector3(0.30, 0.12, -0.42),
    new THREE.Vector3(0.50, 0.11, -0.14),
    new THREE.Vector3(0.52, 0.13, 0.18),
    new THREE.Vector3(0.38, 0.16, 0.46),
    new THREE.Vector3(0.18, 0.18, 0.58),
  ];
  return taperSweep(pts, [0.085, 0.08, 0.07, 0.06, 0.045, 0.03], 16, 8);
}

function lidTex() {
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 100;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 160, 100);
  ctx.fillStyle = "rgba(200, 245, 255, 0.96)";
  ctx.beginPath();
  ctx.ellipse(80, 52, 68, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  // closed lid curve
  ctx.strokeStyle = "#163848";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(18, 54);
  ctx.quadraticCurveTo(80, 24, 142, 54);
  ctx.stroke();
  // short lash ticks along the lid
  ctx.lineWidth = 3.5;
  for (const [x, y, dx, dy] of [
    [34, 42, -4, -10],
    [56, 32, -1, -11],
    [80, 26, 0, -12],
    [104, 32, 1, -11],
    [126, 42, 4, -10],
  ] as [number, number, number, number][]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  }
  // soft crease under the lid
  ctx.strokeStyle = "rgba(30, 80, 100, 0.5)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(28, 62);
  ctx.quadraticCurveTo(80, 72, 132, 62);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}


/** NUM-5: bright open eyes once she is awake (big round blue iris, two shines). */
function openEyeTex() {
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 100;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 160, 100);
  ctx.fillStyle = "#fbfdff";
  ctx.beginPath();
  ctx.ellipse(80, 52, 62, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(84, 46, 4, 84, 54, 36);
  g.addColorStop(0, "#9ff0ff");
  g.addColorStop(0.55, "#2a9ae0");
  g.addColorStop(1, "#0c3a7a");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(84, 54, 33, 37, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#081a30";
  ctx.beginPath();
  ctx.ellipse(84, 56, 15, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(94, 42, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(74, 68, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#163848";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(80, 52, 62, 42, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

/** NUM-5: what the wake / flight code drives on her (all 0..1). Missing = the old fixed poses. */
export type SappDrive = { awake: number; yawn: number; stretch: number; eyes: number; flap: number; fly: number };

function mouthTex() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 128, 64);
  ctx.strokeStyle = "#163848";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(22, 28);
  ctx.quadraticCurveTo(64, 46, 106, 28);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function zTex() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = "rgba(200, 240, 255, 0.95)";
  ctx.font = "700 48px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("z", 32, 36);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

function SleepZs({ map, visible, live: on }: { map: THREE.CanvasTexture; visible: boolean; live?: { current: boolean } }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const root = g.current;
    if (!root) return;
    const vis = on ? on.current : visible;
    root.visible = vis;
    if (!vis) return;
    root.children.forEach((ch, i) => {
      const u = (t * 0.35 + i * 0.33) % 1;
      ch.position.set(0.12 + i * 0.14 + Math.sin(t * 0.8 + i) * 0.06, 0.35 + u * 0.85, 0.1);
      const s = 0.18 + u * 0.16;
      ch.scale.set(s, s, 1);
      ((ch as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 1 - u;
    });
  });
  return (
    <group ref={g} position={[0.1, 0.55, 0.72]}>
      {[0, 1, 2].map((i) => (
        <sprite key={i} scale={[0.22, 0.22, 1]}>
          <spriteMaterial map={map} transparent depthWrite={false} toneMapped={false} fog={false} />
        </sprite>
      ))}
    </group>
  );
}

export function Sapphire({
  pose = "sleep",
  scale = 1,
  drive,
}: {
  pose?: SapphirePose;
  scale?: number;
  drive?: { current: SappDrive };
}) {
  const head = useRef<THREE.Group>(null);
  const yawnM = useRef<THREE.Mesh>(null);
  const shut = useRef<THREE.Group>(null);
  const open = useRef<THREE.Group>(null);
  const zs = useRef(pose === "sleep");
  const disc = useRef<THREE.Mesh>(null);
  const bob = useRef<THREE.Group>(null);
  const neck = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const lWing = useRef<THREE.Group>(null);
  const rWing = useRef<THREE.Group>(null);
  const lEar = useRef<THREE.Group>(null);
  const rEar = useRef<THREE.Group>(null);
  const poseRef = useRef(pose);
  poseRef.current = pose;

  const geos = useMemo(() => ({
    body: chubbyBody(),
    belly: bellyGeo(),
    neck: neckGeo(),
    head: headGeo(),
    snout: snoutGeo(),
    hornL: hornSweep(-1),
    hornR: hornSweep(1),
    ear: earFrill(),
    spade: spadeGeo(),
    leg: legGeo(),
    paw: pawGeo(),
    nub: nubGeo(),
    wing: wingShape(),
    arm: wingArm(),
    tail: tailSweep(),
  }), []);
  const lid = useMemo(() => lidTex(), []);
  const openEye = useMemo(() => openEyeTex(), []);
  const mouth = useMemo(() => mouthTex(), []);
  const zz = useMemo(() => zTex(), []);
  const skin = useMemo(() => bodyMat(BODY, 0.16), []);
  const pale = useMemo(() => bodyMat(BELLY, 0.22), []);
  const wingMat = useMemo(() => bodyMat(WING, 0.12), []);
  const memMat = useMemo(() => bodyMat(MEMBRANE, 0.1), []);
  const darkMat = useMemo(() => new THREE.MeshLambertMaterial({ color: DARK }), []);

  useEffect(() => () => {
    Object.values(geos).forEach((g) => g.dispose());
    lid.dispose();
    openEye.dispose();
    mouth.dispose();
    zz.dispose();
    skin.dispose();
    pale.dispose();
    wingMat.dispose();
    memMat.dispose();
    darkMat.dispose();
  }, [geos, lid, openEye, mouth, zz, skin, pale, wingMat, memMat, darkMat]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const p = poseRef.current;
    const sleep = p === "sleep";
    const flt = p === "float";
    const breath = 1 + Math.sin(t * 1.15) * (sleep ? 0.045 : 0.03);
    if (bob.current) {
      // Sleep and stand stay planted. Float is a later wake path — a gentle hover only.
      bob.current.position.y = sleep || p === "stand" ? 0 : 0.28 + Math.sin(t * 0.9) * 0.07;
      bob.current.scale.set(1, breath, 1);
    }
    if (neck.current) {
      // Sleep: short neck visible, head turned and resting on the front paws / tail. Stand/float: head lifts.
      neck.current.rotation.x = sleep ? 0.28 : flt ? -0.16 : -0.08;
      neck.current.rotation.y = sleep ? 0.55 : 0.12;
      neck.current.rotation.z = sleep ? 0.08 : 0;
    }
    if (tail.current) {
      tail.current.rotation.y = sleep ? 0 : 0.35;
      tail.current.rotation.x = sleep ? 0 : -0.15;
    }
    const twitch = Math.max(0, Math.sin(t * 0.55) - 0.88) * (sleep ? 0.6 : 1.8);
    // Folded, but not flattened into one cap — a little lift so both membranes show.
    const wFold = sleep ? 0.16 : flt ? 0.55 : 0.28;
    if (lWing.current) lWing.current.rotation.z = wFold + twitch * 0.3;
    if (rWing.current) rWing.current.rotation.z = -wFold - twitch * 0.3;
    const earTwitch = Math.max(0, Math.sin(t * 0.41 + 1.2) - 0.84) * 2;
    if (lEar.current) lEar.current.rotation.z = 0.15 + earTwitch * 0.4;
    if (rEar.current) rEar.current.rotation.z = -0.15 - earTwitch * 0.4;
    // NUM-5: the bell wake and the ride drive her on top of the fixed poses.
    const d = drive?.current;
    zs.current = d ? d.awake < 0.1 : sleep;
    if (shut.current) shut.current.visible = d ? d.eyes < 0.5 : true;
    if (open.current) open.current.visible = d ? d.eyes >= 0.5 : false;
    if (disc.current) disc.current.visible = !d || d.fly < 0.1; // no glow disc under her in the air
    if (!d) return;
    const aw = d.awake;
    if (bob.current) {
      bob.current.position.y = d.fly * (0.3 + Math.sin(t * 0.9) * 0.05) + d.stretch * 0.08;
      bob.current.scale.set(1 + d.stretch * 0.06, breath * (1 + d.stretch * 0.08), 1 + d.stretch * 0.18);
    }
    if (neck.current) {
      neck.current.rotation.x = 0.28 * (1 - aw) - 0.12 * aw - d.yawn * 0.55 - d.stretch * 0.25;
      neck.current.rotation.y = 0.55 * (1 - aw) + Math.sin(t * 0.7) * 0.06 * aw * (1 - d.fly);
      neck.current.rotation.z = 0.08 * (1 - aw);
    }
    if (head.current) head.current.rotation.x = 0.15 - d.yawn * 0.35;
    if (yawnM.current) {
      yawnM.current.visible = d.yawn > 0.04;
      yawnM.current.scale.set(0.6 + d.yawn * 0.5, 0.2 + d.yawn * 1.25, 1);
    }
    if (tail.current) {
      tail.current.rotation.y = 0.35 * aw + Math.sin(t * 1.3) * 0.18 * aw * (1 - d.fly);
      tail.current.rotation.x = -0.15 * aw - d.stretch * 0.3 + d.fly * 0.2;
    }
    // wings: folded on her back -> spread out sideways and beating slow and big while she flies
    const spread = Math.max(d.fly, d.stretch * 0.8);
    const beat = d.fly > 0 ? d.flap : 0;
    const ws = 1 + spread * 0.85;
    for (const [w, side] of [[lWing.current, 1], [rWing.current, -1]] as [THREE.Group | null, number][]) {
      if (!w) continue;
      w.scale.setScalar(ws);
      w.rotation.x = -1.15 + spread * 0.85;
      w.rotation.z = side * (0.28 + spread * (-0.15 + beat * 1.25));
    }
  });

  const eyes = (
    <>
      {([-1, 1] as const).map((side, i) => (
        <mesh key={i} position={[side * 0.13, 0.05, 0.14]} rotation={[-0.15, side * 0.42, 0]}>
          <planeGeometry args={[0.20, 0.13]} />
          <meshBasicMaterial map={lid} transparent toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </>
  );

  return (
    <group
      name="sapphire"
      scale={scale}
      frustumCulled={false}
      userData={{ noCull: true, noCamHit: true, noCamFade: true }}
    >
      <mesh ref={disc} position={[0.05, 0.01, 0.08]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.85, 20]} />
        <meshBasicMaterial color="#4ad0e8" transparent opacity={0.28} toneMapped={false} depthWrite={false} />
      </mesh>
      <group ref={bob}>
        <group position={[0, 0.30, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh geometry={geos.body} material={skin} frustumCulled={false} />
        </group>
        <mesh geometry={geos.belly} material={pale} position={[0, 0.15, 0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[0.95, 0.92, 0.52]} frustumCulled={false} />

        {/* Soft back ridge of rounded nubs, along the spine. */}
        {([0.18, 0.04, -0.10, -0.24, -0.38] as const).map((z, i) => (
          <mesh
            key={i}
            geometry={geos.nub}
            material={skin}
            position={[0, 0.56 - i * 0.01, z]}
            scale={1.05 - i * 0.08}
            frustumCulled={false}
          />
        ))}

        <group ref={neck} position={[0, 0.34, 0.46]}>
          <mesh geometry={geos.neck} material={skin} position={[0, 0.02, 0.04]} rotation={[1.05, 0, 0]} frustumCulled={false} />
          <group ref={head} position={[0, 0.16, 0.18]} rotation={[0.15, 0, 0]}>
            <mesh geometry={geos.head} material={skin} scale={[1.08, 1.08, 1.08]} frustumCulled={false} />
            <mesh geometry={geos.snout} material={pale} position={[0, -0.04, 0.22]} rotation={[1.15, 0, 0]} scale={[1.05, 0.9, 1]} frustumCulled={false} />
            {/* two nostrils */}
            {([-1, 1] as const).map((side) => (
              <mesh key={side} position={[side * 0.03, -0.01, 0.34]} rotation={[-0.7, 0, 0]}>
                <circleGeometry args={[0.012, 8]} />
                <meshLambertMaterial color={DARK} />
              </mesh>
            ))}
            {/* cute mouth line under the snout */}
            <mesh position={[0, -0.07, 0.28]} rotation={[1.35, 0, 0]}>
              <planeGeometry args={[0.12, 0.055]} />
              <meshBasicMaterial map={mouth} transparent toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
            <mesh geometry={geos.hornL} material={skin} position={[-0.07, 0.16, -0.02]} frustumCulled={false} />
            <mesh geometry={geos.hornR} material={skin} position={[0.07, 0.16, -0.02]} frustumCulled={false} />
            <group ref={lEar} position={[-0.16, 0.08, -0.04]} rotation={[0.15, -0.5, 0.7]} scale={[1, 1, 1]}>
              <mesh geometry={geos.ear} material={skin} frustumCulled={false} />
            </group>
            <group ref={rEar} position={[0.16, 0.08, -0.04]} rotation={[0.15, 0.5, -0.7]} scale={[-1, 1, 1]}>
              <mesh geometry={geos.ear} material={skin} frustumCulled={false} />
            </group>
            <group ref={shut}>{eyes}</group>
            <group ref={open} visible={false}>
              {([-1, 1] as const).map((side, i) => (
                <mesh key={i} position={[side * 0.13, 0.06, 0.145]} rotation={[-0.15, side * 0.42, 0]}>
                  <planeGeometry args={[0.2, 0.15]} />
                  <meshBasicMaterial map={openEye} transparent toneMapped={false} side={THREE.DoubleSide} />
                </mesh>
              ))}
            </group>
            {/* NUM-5: the big funny yawn: a round open mouth under the snout */}
            <mesh ref={yawnM} visible={false} position={[0, -0.1, 0.27]} rotation={[1.2, 0, 0]}>
              <circleGeometry args={[0.07, 14]} />
              <meshBasicMaterial color="#7a2440" toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        </group>

        <group ref={tail}>
          <mesh geometry={geos.tail} material={skin} frustumCulled={false} />
          <mesh geometry={geos.spade} material={pale} position={[0.18, 0.18, 0.58]} rotation={[0.4, 0.6, 0]} frustumCulled={false} />
        </group>

        {/* Two separate small bat-wings, folded on her back with a gap at the spine. */}
        <group ref={lWing} position={[-0.16, 0.54, 0.02]} rotation={[-1.15, 0.42, 0.18]}>
          <mesh geometry={geos.wing} material={memMat} frustumCulled={false} />
          <mesh geometry={geos.arm} material={wingMat} position={[-0.04, 0.06, 0.01]} rotation={[0, 0, 0.9]} frustumCulled={false} />
        </group>
        <group ref={rWing} position={[0.16, 0.54, 0.02]} rotation={[-1.15, -0.42, -0.18]}>
          <mesh geometry={geos.wing} material={memMat} scale={[-1, 1, 1]} frustumCulled={false} />
          <mesh geometry={geos.arm} material={wingMat} position={[0.04, 0.06, 0.01]} rotation={[0, 0, -0.9]} frustumCulled={false} />
        </group>

        {/* Front paws stretched forward so her head can rest on them; back legs tucked. */}
        {([
          [-0.18, 0.09, 0.38, 1.15, 0.35],
          [0.18, 0.09, 0.38, 1.15, -0.35],
          [-0.22, 0.10, -0.24, 0.7, 0.4],
          [0.22, 0.10, -0.24, 0.7, -0.4],
        ] as [number, number, number, number, number][]).map((p, i) => (
          <group key={i} position={[p[0], p[1], p[2]]} rotation={[p[3], 0, p[4]]}>
            <mesh geometry={geos.leg} material={skin} frustumCulled={false} />
            <mesh geometry={geos.paw} material={pale} position={[0, -0.11, 0.03]} rotation={[-0.7, 0, 0]} frustumCulled={false} />
          </group>
        ))}

        <SleepZs map={zz} visible={pose === "sleep"} live={zs} />
      </group>
    </group>
  );
}
