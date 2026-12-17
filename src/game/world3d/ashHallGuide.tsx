import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { ASH_HALL, ashHallGuideOn } from "../townKit";
import { heightAt, TREE_LADDER } from "./field";
import { lamb } from "./mats";
import { useDisposable } from "./useDisposable";

/**
 * NUM-88 (Kal t1465u-t1467u: "whatever makes the story better!"): Ash's sword-and-shield gate stays, but a new player
 * can always see where to go. Until he carries both (townKit ashHallGuideOn):
 *  - a wooden signpost right in front of the new-game spawn, its arrow pointing to Ash's Hall, lettered ASH'S HALL;
 *  - a warm lantern at the foot of Ash's Hall's steps and a soft golden beacon rising from the hall, seen from afar;
 *  - a gold pin (or a rim arrow when it is off the map window) on the minimap (Minimap.tsx).
 * About 7 draw calls, no lights, nothing allocated per frame; all of it goes away once he has both.
 */
export const ASH_SIGN = { x: TREE_LADDER.x + 2.4, z: TREE_LADDER.z + 3.8 } as const;
/** The beacon rises from the hall itself (lot centre, behind the steps). */
export const ASH_BEACON = { x: ASH_HALL.x, z: ASH_HALL.z - 7.3 } as const;
export const ASH_LANTERN = { x: ASH_HALL.x - 2.3, z: ASH_HALL.z + 7.4 } as const;

/** Yaw that turns a plank's +X tip toward (tx, tz). */
export function arrowYaw(fx: number, fz: number, tx: number, tz: number) {
  return Math.atan2(-(tz - fz), tx - fx);
}

function signTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#d9bd88";
    g.fillRect(0, 0, 512, 160);
    g.strokeStyle = "rgba(96,64,32,0.22)";
    g.lineWidth = 3;
    for (let y = 30; y < 150; y += 26) {
      g.beginPath();
      g.moveTo(10, y);
      g.bezierCurveTo(170, y + 4, 340, y - 4, 502, y + 2);
      g.stroke();
    }
    g.strokeStyle = "#6a4828";
    g.lineWidth = 10;
    g.strokeRect(5, 5, 502, 150);
    g.fillStyle = "#2a180c";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 66px Georgia, serif";
    g.fillText("ASH\u2019S HALL", 256, 84);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function beamTexture() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    const gr = g.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, "rgba(255,214,120,0.95)");
    gr.addColorStop(0.35, "rgba(255,200,110,0.45)");
    gr.addColorStop(1, "rgba(255,190,100,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Signpost() {
  const tex = useDisposable(() => signTexture(), []);
  const y = heightAt(ASH_SIGN.x, ASH_SIGN.z);
  const yaw = arrowYaw(ASH_SIGN.x, ASH_SIGN.z, ASH_HALL.x, ASH_HALL.z);
  return (
    <group name="ash-hall-sign" position={[ASH_SIGN.x, y - 0.05, ASH_SIGN.z]}>
      <mesh position={[0, 0.85, 0]} castShadow>
        <cylinderGeometry args={[0.065, 0.085, 1.7, 8]} />
        {lamb("#4a3018", { kind: "wood" })}
      </mesh>
      <group position={[0, 1.42, 0]} rotation={[0, yaw, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.25, 0.4, 0.07]} />
          {lamb("#b8945e", { kind: "wood" })}
        </mesh>
        {/* chevron tip on +X */}
        <mesh position={[0.79, 0, 0]} rotation={[Math.PI / 2, 0, -Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 0.07, 3]} />
          {lamb("#b8945e", { kind: "wood" })}
        </mesh>
        <mesh position={[0, 0, 0.037]}>
          <planeGeometry args={[1.2, 0.36]} />
          <meshLambertMaterial map={tex} />
        </mesh>
        {/* NUM-88: the spawn side of the board is this -Z face; a plain PI turn shows the text mirrored
            ("LLAH S'HSA"), so flip it left-right (scale -1 on X) and turn it over so it reads forward. */}
        <mesh position={[0, 0, -0.037]} rotation={[0, Math.PI, 0]} scale={[-1, 1, 1]}>
          <planeGeometry args={[1.2, 0.36]} />
          <meshLambertMaterial map={tex} />
        </mesh>
      </group>
    </group>
  );
}

function Beacon() {
  const tex = useDisposable(() => beamTexture(), []);
  const glow = useRef<THREE.Mesh>(null);
  const beam = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (glow.current) glow.current.scale.setScalar(1 + Math.sin(t * 2.4) * 0.12);
    if (beam.current) (beam.current.material as THREE.MeshBasicMaterial).opacity = 0.5 + Math.sin(t * 1.3) * 0.12;
  });
  const by = heightAt(ASH_BEACON.x, ASH_BEACON.z);
  const ly = heightAt(ASH_LANTERN.x, ASH_LANTERN.z);
  return (
    <group name="ash-hall-beacon">
      <mesh ref={beam} position={[ASH_BEACON.x, by + 26, ASH_BEACON.z]} renderOrder={2}>
        <cylinderGeometry args={[1.1, 1.6, 36, 12, 1, true]} />
        <meshBasicMaterial map={tex} transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} />
      </mesh>
      <group position={[ASH_LANTERN.x, ly, ASH_LANTERN.z]}>
        <mesh position={[0, 0.9, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.08, 1.8, 7]} />
          {lamb("#3e2a16", { kind: "wood" })}
        </mesh>
        <mesh ref={glow} position={[0, 1.95, 0]}>
          <sphereGeometry args={[0.2, 12, 10]} />
          <meshBasicMaterial color="#ffd27a" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

export function AshHallGuide() {
  const on = useGame((s) => ashHallGuideOn(s));
  if (!on) return null;
  return (
    <group name="ash-hall-guide">
      <Signpost />
      <Beacon />
    </group>
  );
}
