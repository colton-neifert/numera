import { useEffect, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { N64Hero } from "../world3d/actors";
import { live } from "../world3d/live";
import { useGame } from "../store";
import type { HeroLookPick } from "../looks";

/**
 * NUM-45 Run 547 CUSTOMIZER: the live 3D preview. A bright storybook backdrop (sky gradient, sunny lawn disc), the
 * real hero model wearing the look being picked, a gentle sway toward the camera, and a close-up for face / hair
 * picks that eases out to the full body for clothes. `look` / `gender` preview someone other than Player 1.
 */
export function LookCanvas({ look, gender, zoom = "full", className = "h-80 w-full rounded-lg" }: { look?: HeroLookPick; gender?: "boy" | "girl"; zoom?: "face" | "full"; className?: string }) {
  return (
    <Canvas
      className={className}
      camera={{ position: [0.2, 1.32, -4.8], fov: 28, near: 0.1, far: 40 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: false, preserveDrawingBuffer: true }}
      data-testid="look-canvas"
    >
      <Backdrop />
      <ambientLight intensity={0.85} />
      <hemisphereLight args={["#eaf4ff", "#8aa860", 0.95]} />
      <directionalLight position={[-3, 8, -5]} intensity={2.4} color="#fff4d8" />
      <directionalLight position={[4, 3, -2]} intensity={0.6} color="#d8e8ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[2.2, 40]} />
        <meshLambertMaterial color="#8cc064" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[1.0, 1.08, 40]} />
        <meshBasicMaterial color="#f6eccb" transparent opacity={0.55} />
      </mesh>
      <Aim zoom={zoom} girl={gender ? gender === "girl" : undefined} />
      <Turn>
        <N64Hero look={look} gender={gender} preview />
      </Turn>
    </Canvas>
  );
}

let SKY: THREE.CanvasTexture | null = null;
function skyTex() {
  if (SKY || typeof document === "undefined") return SKY;
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, "#8fc8f0");
  grd.addColorStop(0.62, "#d8eefa");
  grd.addColorStop(1, "#fbf3dc");
  g.fillStyle = grd;
  g.fillRect(0, 0, 4, 256);
  SKY = new THREE.CanvasTexture(c);
  SKY.colorSpace = THREE.SRGBColorSpace;
  return SKY;
}

function Backdrop() {
  const { scene } = useThree();
  const t = skyTex();
  if (t && scene.background !== t) scene.background = t;
  return null;
}

const FACE = { pos: new THREE.Vector3(0.08, 1.66, -2.7), at: new THREE.Vector3(0, 1.58, 0) };
const FULL = { pos: new THREE.Vector3(0.2, 1.2, -4.8), at: new THREE.Vector3(0, 0.98, 0) };
const _at = new THREE.Vector3();

function Aim({ zoom, girl }: { zoom: "face" | "full"; girl?: boolean }) {
  const { camera } = useThree();
  const _storeGirl = useGame((s) => s.heroGender) === "girl";
  void (girl ?? _storeGirl);
  const at = useRef(new THREE.Vector3().copy(zoom === "face" ? FACE.at : FULL.at));
  const first = useRef(true);
  // Run 553 NUM-90: save & cleanly restore live hero equipment/action state around customizer preview.
  useEffect(() => {
    const saved = {
      mounted: live.mounted,
      speed: live.speed,
      rolling: live.rolling,
      swinging: live.swinging,
      charging: live.charging,
      spinning: live.spinning,
      ocarina: live.ocarina,
      heldRock: live.heldRock,
      heldWood: live.heldWood,
      getItem: live.getItem,
      hasSword: live.hasSword,
      hasShield: live.hasShield,
      holding: live.holding,
      carry: live.carry,
      hat: live.hat,
      gliding: live.gliding,
    };
    return () => {
      Object.assign(live, saved);
    };
  }, []);
  useFrame((_, dt) => {
    live.mounted = false;
    live.speed = 0;
    live.rolling = false;
    live.swinging = false;
    live.charging = false;
    live.spinning = false;
    live.ocarina = false;
    live.heldRock = false;
    live.heldWood = false;
    live.getItem = null;
    live.hasSword = false;
    live.hasShield = false;
    live.holding = "none";
    live.carry = null;
    live.hat = null;
    live.gliding = false;
    const goal = zoom === "face" ? FACE : FULL;
    const k = first.current ? 1 : 1 - Math.exp(-6 * Math.min(0.1, dt));
    first.current = false;
    camera.position.lerp(goal.pos, k);
    at.current.lerp(goal.at, k);
    camera.lookAt(_at.copy(at.current));
  });
  return null;
}

/** A gentle sway (the face stays toward the player), not a full spin, so every pick is easy to see. */
function Turn({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(0.1, dt);
    if (ref.current) ref.current.rotation.y = Math.sin(t.current * 0.6) * 0.55;
  });
  return <group ref={ref}>{children}</group>;
}
