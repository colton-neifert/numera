/**
 * Run 224: Sapphire, Onyx's baby dragon. A dedicated cute mesh — not a scaled Onyx.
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
  // Fat horizontal bean. Lathe around Y, then rotate to lie along Z.
  // Profile is a slightly squashy egg, not a perfectly even ball.
  return lathe([
    [0.00, 0.42],
    [0.16, 0.40],
    [0.28, 0.32],
    [0.36, 0.16],
    [0.38, 0.00],
    [0.36, -0.16],
    [0.30, -0.30],
    [0.18, -0.40],
    [0.00, -0.44],
  ], 18);
}

function bellyGeo() {
  return lathe([
    [0.00, 0.22],
    [0.14, 0.20],
    [0.24, 0.10],
    [0.26, 0.00],
    [0.22, -0.14],
    [0.12, -0.22],
    [0.00, -0.24],
  ], 16);
}

function headGeo() {
  // Big round head, a little wider at the cheeks.
  return lathe([
    [0.00, 0.22],
    [0.10, 0.20],
    [0.18, 0.14],
    [0.21, 0.04],
    [0.20, -0.06],
    [0.15, -0.14],
    [0.08, -0.20],
    [0.00, -0.22],
  ], 16);
}

function snoutGeo() {
  return lathe([
    [0.00, 0.10],
    [0.07, 0.08],
    [0.08, 0.02],
    [0.06, -0.04],
    [0.03, -0.08],
    [0.00, -0.10],
  ], 12);
}

function hornGeo() {
  // Short nubby horn, rounded tip.
  return lathe([
    [0.00, 0.09],
    [0.015, 0.08],
    [0.028, 0.04],
    [0.032, 0.00],
    [0.022, -0.02],
    [0.00, -0.02],
  ], 8);
}

function earGeo() {
  return lathe([
    [0.00, 0.08],
    [0.03, 0.06],
    [0.045, 0.02],
    [0.04, -0.02],
    [0.02, -0.04],
    [0.00, -0.045],
  ], 8);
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
    [0.00, 0.11],
    [0.05, 0.09],
    [0.055, 0.02],
    [0.045, -0.04],
    [0.03, -0.08],
    [0.00, -0.09],
  ], 8);
}

function pawGeo() {
  return lathe([
    [0.00, 0.03],
    [0.04, 0.02],
    [0.045, 0.00],
    [0.03, -0.02],
    [0.00, -0.025],
  ], 8);
}

function wingShape() {
  const s = new THREE.Shape();
  // Rounded teardrop / leaf, no spikes or finger bones.
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.08, 0.10, 0.22, 0.14);
  s.quadraticCurveTo(0.36, 0.10, 0.40, 0.00);
  s.quadraticCurveTo(0.34, -0.10, 0.18, -0.12);
  s.quadraticCurveTo(0.06, -0.08, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8 });
  g.center();
  return g;
}

function tailSweep() {
  // C-curve around the right side, tucking toward the head.
  const pts = [
    new THREE.Vector3(0.06, 0.10, -0.40),
    new THREE.Vector3(0.28, 0.12, -0.36),
    new THREE.Vector3(0.46, 0.10, -0.12),
    new THREE.Vector3(0.48, 0.12, 0.18),
    new THREE.Vector3(0.36, 0.14, 0.42),
    new THREE.Vector3(0.16, 0.16, 0.54),
  ];
  return taperSweep(pts, [0.09, 0.085, 0.075, 0.065, 0.05, 0.035], 16, 8);
}

function lidTex() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 80;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 128, 80);
  // pale lid
  ctx.fillStyle = "rgba(200, 245, 255, 0.95)";
  ctx.beginPath();
  ctx.ellipse(64, 42, 52, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  // curved closed lid, slightly smiling sleepy arc
  ctx.strokeStyle = "#163848";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(18, 44);
  ctx.quadraticCurveTo(64, 22, 110, 44);
  ctx.stroke();
  // soft crease under the lid
  ctx.strokeStyle = "rgba(30, 80, 100, 0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(24, 50);
  ctx.quadraticCurveTo(64, 58, 104, 50);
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

function SleepZs({ map, visible }: { map: THREE.CanvasTexture; visible: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const root = g.current;
    if (!root) return;
    root.visible = visible;
    if (!visible) return;
    root.children.forEach((ch, i) => {
      const u = (t * 0.35 + i * 0.33) % 1;
      ch.position.set(0.12 + i * 0.14 + Math.sin(t * 0.8 + i) * 0.06, 0.35 + u * 0.85, 0.1);
      const s = 0.18 + u * 0.16;
      ch.scale.set(s, s, 1);
      ((ch as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 1 - u;
    });
  });
  return (
    <group ref={g} position={[0.15, 0.42, 0.55]}>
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
}: {
  pose?: SapphirePose;
  scale?: number;
}) {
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
    head: headGeo(),
    snout: snoutGeo(),
    horn: hornGeo(),
    ear: earGeo(),
    spade: spadeGeo(),
    leg: legGeo(),
    paw: pawGeo(),
    wing: wingShape(),
    tail: tailSweep(),
  }), []);
  const lid = useMemo(() => lidTex(), []);
  const zz = useMemo(() => zTex(), []);
  const skin = useMemo(() => bodyMat(BODY, 0.16), []);
  const pale = useMemo(() => bodyMat(BELLY, 0.22), []);
  const wingMat = useMemo(() => bodyMat(WING, 0.12), []);

  useEffect(() => () => {
    Object.values(geos).forEach((g) => g.dispose());
    lid.dispose();
    zz.dispose();
    skin.dispose();
    pale.dispose();
    wingMat.dispose();
  }, [geos, lid, zz, skin, pale, wingMat]);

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
      // Sleep: head tucked toward the curled tail, chin down. Stand/float: head lifts.
      neck.current.rotation.x = sleep ? 0.35 : flt ? -0.12 : -0.05;
      neck.current.rotation.y = sleep ? 0.85 : 0.2;
      neck.current.rotation.z = sleep ? 0.12 : 0;
    }
    if (tail.current) {
      tail.current.rotation.y = sleep ? 0 : 0.35;
      tail.current.rotation.x = sleep ? 0 : -0.15;
    }
    // Folded wings stay almost flat on the back; a tiny occasional twitch.
    const twitch = Math.max(0, Math.sin(t * 0.55) - 0.88) * (sleep ? 0.6 : 1.8);
    const wFold = sleep ? 0.02 : flt ? 0.45 : 0.18;
    if (lWing.current) lWing.current.rotation.z = wFold + twitch * 0.25;
    if (rWing.current) rWing.current.rotation.z = -wFold - twitch * 0.25;
    const earTwitch = Math.max(0, Math.sin(t * 0.41 + 1.2) - 0.84) * 2;
    if (lEar.current) lEar.current.rotation.z = 0.35 + earTwitch * 0.4;
    if (rEar.current) rEar.current.rotation.z = -0.35 - earTwitch * 0.4;
  });

  const eyes = (
    <>
      {([-1, 1] as const).map((side, i) => (
        <mesh key={i} position={[side * 0.145, 0.06, 0.15]} rotation={[-0.1, side * 0.55, 0]}>
          <planeGeometry args={[0.14, 0.09]} />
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
      {/* soft ground glow, not a hard disc of light */}
      <mesh position={[0.05, 0.01, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.85, 20]} />
        <meshBasicMaterial color="#4ad0e8" transparent opacity={0.28} toneMapped={false} depthWrite={false} />
      </mesh>
      <group ref={bob}>
        {/* Body lies along Z, chubby belly on the ground. */}
        <group position={[0, 0.30, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh geometry={geos.body} material={skin} frustumCulled={false} />
        </group>
        <mesh geometry={geos.belly} material={pale} position={[0, 0.16, 0.04]} rotation={[Math.PI / 2, 0, 0]} scale={[0.92, 0.85, 0.55]} frustumCulled={false} />

        <group ref={neck} position={[0.04, 0.36, 0.42]}>
          <mesh geometry={geos.head} material={skin} rotation={[0.15, 0, 0]} scale={[1.12, 1.12, 1.12]} frustumCulled={false} />
          <mesh geometry={geos.snout} material={skin} position={[0, -0.02, 0.18]} rotation={[1.2, 0, 0]} scale={[0.85, 0.7, 0.85]} frustumCulled={false} />
          <mesh geometry={geos.horn} material={skin} position={[-0.08, 0.18, 0.02]} rotation={[0.15, 0, -0.2]} frustumCulled={false} />
          <mesh geometry={geos.horn} material={skin} position={[0.08, 0.18, 0.02]} rotation={[0.15, 0, 0.2]} frustumCulled={false} />
          <group ref={lEar} position={[-0.14, 0.14, -0.02]}>
            <mesh geometry={geos.ear} material={skin} rotation={[0.2, 0, 0.5]} frustumCulled={false} />
          </group>
          <group ref={rEar} position={[0.14, 0.14, -0.02]}>
            <mesh geometry={geos.ear} material={skin} rotation={[0.2, 0, -0.5]} frustumCulled={false} />
          </group>
          {eyes}
        </group>

        <group ref={tail}>
          <mesh geometry={geos.tail} material={skin} frustumCulled={false} />
          <mesh geometry={geos.spade} material={pale} position={[0.16, 0.16, 0.54]} rotation={[0.4, 0.6, 0]} frustumCulled={false} />
        </group>

        {/* Tiny soft wings, folded flat on her back. */}
        <group ref={lWing} position={[-0.10, 0.68, 0.02]} rotation={[-1.48, 0.18, 0.06]}>
          <mesh geometry={geos.wing} material={wingMat} scale={[1.2, 1.0, 1]} frustumCulled={false} />
        </group>
        <group ref={rWing} position={[0.10, 0.68, 0.02]} rotation={[-1.48, -0.18, -0.06]}>
          <mesh geometry={geos.wing} material={wingMat} scale={[-1.2, 1.0, 1]} frustumCulled={false} />
        </group>

        {/* Short stubby legs, tucked. */}
        {([
          [-0.22, 0.10, 0.22, 0.5, 0.2],
          [0.22, 0.10, 0.22, -0.5, -0.2],
          [-0.24, 0.10, -0.22, 0.4, 0.35],
          [0.24, 0.10, -0.22, -0.4, -0.35],
        ] as [number, number, number, number, number][]).map((p, i) => (
          <group key={i} position={[p[0], p[1], p[2]]} rotation={[0.9, 0, p[3]]}>
            <mesh geometry={geos.leg} material={skin} frustumCulled={false} />
            <mesh geometry={geos.paw} material={pale} position={[0, -0.10, 0.02]} rotation={[-0.6, 0, 0]} frustumCulled={false} />
          </group>
        ))}

        <SleepZs map={zz} visible={pose === "sleep"} />
      </group>
    </group>
  );
}
