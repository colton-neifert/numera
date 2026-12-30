/**
 * Run 221: Pip's hideout in a giant ancient tree. Opens with a forgiving
 * knock-knock, pause, knock. Cutaway room (player stays on the meadow).
 * Lookout faces the Far Tower. New save flags only. Far Tower / hero mesh not touched.
 */
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, treeSolids } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { payOnce, secretFound } from "./discovery";
import { useGame } from "../store";
import { consumeTalkOrSpare } from "../input";
import { sfx } from "../audio";
import { setExtraLadders } from "./climb";
import { setClimbRect, clearClimbRects } from "./ledgeClimb";
import { TREE_AT } from "./darkWoodsData";
import {
  HIDE_QUEST, HIDE_PAY, HIDE_JOURNAL, HIDE_LOOK, HIDE_LOOK_PAY,
  TREE_YAW, TRUNK_R, TRUNK_H, FLOOR_R, FLOOR_Y, DOOR_Y, DOOR_Z, DOOR_R, LOOKOUT_H, LOOKOUT_OUT,
  DOOR_HINT, OPEN_HINT, KNOCK_NOTE, HATCH_HINT, JOURNAL_FROM, JOURNAL_LINES,
  treeToTower, treeLocal, lookDirLocal, lookoutWorld, ladderWorld, ladderYaw,
  doorWorld, pushKnock, openTrunkSolids, closedTrunkSolid, lookoutRect, onLookout,
} from "./pipHideout";
import { startHideCine, hideDoorAngle } from "./pipHideoutCine";
import { enterCrystal } from "./pipCrystalEnter";
import { CRYSTAL_QUEST } from "./pipCrystal";

/** Door mesh taps set this; the tree useFrame consumes it as a knock. */
export const hideDoorTap = { flagged: false };

function towerSketchTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#e8d7b0";
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = "#3b2a1a";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(24, 300);
  ctx.quadraticCurveTo(128, 280, 232, 300);
  ctx.stroke();
  ctx.fillStyle = "rgba(70, 64, 72, 0.45)";
  ctx.beginPath();
  ctx.moveTo(88, 290);
  ctx.lineTo(100, 90);
  ctx.lineTo(156, 90);
  ctx.lineTo(168, 290);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(88, 90);
  ctx.lineTo(88, 70);
  ctx.lineTo(100, 70);
  ctx.lineTo(100, 80);
  ctx.lineTo(118, 80);
  ctx.lineTo(118, 70);
  ctx.lineTo(138, 70);
  ctx.lineTo(138, 80);
  ctx.lineTo(156, 80);
  ctx.lineTo(156, 70);
  ctx.lineTo(168, 70);
  ctx.lineTo(168, 90);
  ctx.stroke();
  ctx.fillStyle = "rgba(154, 106, 216, 0.7)";
  ctx.beginPath();
  ctx.moveTo(128, 28);
  ctx.lineTo(148, 58);
  ctx.lineTo(128, 86);
  ctx.lineTo(108, 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3b2a1a";
  ctx.font = "600 22px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("the Far Tower", 128, 314);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function quiltTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const cols = ["#7a3a2a", "#c8a878", "#4a7a48", "#d8c4a0", "#8a5a2a", "#6a8a58"];
  const s = 32;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = cols[(x + y * 3) % cols.length]!;
      ctx.fillRect(x * s, y * s, s, s);
    }
  }
  ctx.strokeStyle = "rgba(80, 50, 30, 0.45)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(i * s, 0);
    ctx.lineTo(i * s, 256);
    ctx.moveTo(0, i * s);
    ctx.lineTo(256, i * s);
    ctx.stroke();
  }
  // a few running-stitch dashes
  ctx.strokeStyle = "rgba(240, 220, 180, 0.7)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(i * s, 8);
    ctx.lineTo(i * s, 248);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function rugTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#6a2e22";
  ctx.fillRect(0, 0, 256, 256);
  const rings = ["#8a4a32", "#d2b07a", "#5a2a1c", "#c89868", "#7a3a28"];
  for (let i = 0; i < rings.length; i++) {
    ctx.beginPath();
    ctx.arc(128, 128, 118 - i * 20, 0, Math.PI * 2);
    ctx.strokeStyle = rings[i]!;
    ctx.lineWidth = 14;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(128, 128, 16, 0, Math.PI * 2);
  ctx.fillStyle = "#d2b07a";
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function windowTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 78, 8, 64, 50, 70);
  g.addColorStop(0, "#ffe8a0");
  g.addColorStop(0.35, "#f0a050");
  g.addColorStop(0.7, "#d06040");
  g.addColorStop(1, "#6a3a80");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function glowDiscTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, "rgba(255,220,140,1)");
  g.addColorStop(0.35, "rgba(255,170,80,0.55)");
  g.addColorStop(0.75, "rgba(255,120,40,0.12)");
  g.addColorStop(1, "rgba(255,120,40,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function Apple({ pos, s = 1, col = "#c43a2a" }: { pos: [number, number, number]; s?: number; col?: string }) {
  return (
    <group position={pos} scale={s} rotation={[0.15 * s, s * 1.3, 0.1]}>
      <mesh>
        <icosahedronGeometry args={[0.09, 1]} />
        {lamb(col)}
      </mesh>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.01, 0.014, 0.07, 6]} />
        {lamb("#3a2414", { kind: "wood" })}
      </mesh>
      <mesh position={[0.035, 0.09, 0]} rotation={[0, 0, 0.9]}>
        <coneGeometry args={[0.035, 0.06, 6]} />
        {lamb("#3a6a28")}
      </mesh>
    </group>
  );
}

function SnackBasket({ pos }: { pos: [number, number, number] }) {
  const pts = useMemo(() => [
    new THREE.Vector2(0.04, 0),
    new THREE.Vector2(0.16, 0.02),
    new THREE.Vector2(0.2, 0.08),
    new THREE.Vector2(0.19, 0.16),
    new THREE.Vector2(0.17, 0.2),
  ], []);
  return (
    <group position={pos}>
      <mesh rotation={[0, 0.3, 0]}>
        <latheGeometry args={[pts, 12]} />
        {lamb("#8a5a30", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.175, 0.018, 6, 14]} />
        {lamb("#6a4020", { kind: "wood" })}
      </mesh>
      <mesh position={[0.12, 0.26, 0]} rotation={[0.2, 0.4, 1.2]}>
        <cylinderGeometry args={[0.07, 0.08, 0.2, 8]} />
        {lamb("#d2b07a")}
      </mesh>
      <mesh position={[0.12, 0.26, 0]} rotation={[0.2, 0.4, 1.2]}>
        <cylinderGeometry args={[0.05, 0.06, 0.16, 8]} />
        {lamb("#efe0b8")}
      </mesh>
      <Apple pos={[-0.06, 0.24, 0.04]} col="#c43a2a" />
      <Apple pos={[0.05, 0.22, -0.06]} s={0.9} col="#d05030" />
      <Apple pos={[-0.02, 0.28, -0.05]} s={0.8} col="#a83028" />
    </group>
  );
}

function CozyBed({ quilt }: { quilt: THREE.CanvasTexture }) {
  return (
    <group position={[-1.15, FLOOR_Y, 0.15]} rotation={[0, 0.12, 0]}>
      {([[-0.4, -0.7], [0.4, -0.7], [-0.4, 0.7], [0.4, 0.7]] as [number, number][]).map(([x, z], i) => (
        <mesh key={i} position={[x, 0.22, z]}>
          <cylinderGeometry args={[0.05, 0.06, 0.44, 8]} />
          {lamb("#6a4024", { kind: "wood" })}
        </mesh>
      ))}
      {[-0.4, 0.4].map((x) => (
        <mesh key={`s${x}`} position={[x, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 1.4, 8]} />
          {lamb("#6a4024", { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 0.28, -0.7]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.035, 0.035, 0.86, 8]} />
        {lamb("#6a4024", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.28, 0.7]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.035, 0.035, 0.86, 8]} />
        {lamb("#6a4024", { kind: "wood" })}
      </mesh>
      {/* headboard */}
      <mesh position={[0, 0.62, -0.78]}>
        <cylinderGeometry args={[0.08, 0.1, 0.9, 10]} />
        {lamb("#6a4024", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.95, -0.78]} rotation={[0, 0, Math.PI / 2]} scale={[0.35, 1, 1]}>
        <cylinderGeometry args={[0.16, 0.16, 0.86, 10]} />
        {lamb("#6a4024", { kind: "wood" })}
      </mesh>
      {/* mattress */}
      <mesh position={[0, 0.4, 0.02]} scale={[1, 0.35, 1.7]}>
        <cylinderGeometry args={[0.42, 0.44, 0.28, 12]} />
        {lamb("#efe4c8")}
      </mesh>
      {/* quilt */}
      <mesh position={[0, 0.52, 0.12]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.9, 1.15]} />
        <meshLambertMaterial map={quilt} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-0.16, 0.58, -0.48]} rotation={[0.15, 0.2, -0.15]} scale={[1.05, 0.55, 0.75]}>
        <icosahedronGeometry args={[0.2, 1]} />
        {lamb("#f4ead4")}
      </mesh>
      <mesh position={[0.16, 0.56, -0.42]} rotation={[-0.1, -0.3, 0.1]} scale={[1, 0.5, 0.7]}>
        <icosahedronGeometry args={[0.18, 1]} />
        {lamb("#efe0c4")}
      </mesh>
    </group>
  );
}

function Hatch({ open }: { open: boolean }) {
  const frame = useMemo(() => {
    const s = new THREE.Shape();
    const o = 0.58, i = 0.45;
    s.moveTo(-o, -o);
    s.lineTo(o, -o);
    s.lineTo(o, o);
    s.lineTo(-o, o);
    s.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-i, -i);
    hole.lineTo(-i, i);
    hole.lineTo(i, i);
    hole.lineTo(i, -i);
    hole.closePath();
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false, curveSegments: 1 });
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  useEffect(() => () => frame.dispose(), [frame]);
  return (
    <group position={[0.15, FLOOR_Y + 0.03, -1.2]}>
      {/* dark well so an open lid shows a hole, not floorboards */}
      <mesh position={[0, -0.35, 0]}>
        <cylinderGeometry args={[0.42, 0.36, 0.8, 12]} />
        <meshBasicMaterial color="#050308" />
      </mesh>
      <mesh position={[0, -0.72, 0]}>
        <circleGeometry args={[0.34, 12]} />
        <meshBasicMaterial color="#123048" toneMapped={false} />
      </mesh>
      <mesh geometry={frame}>
        {lamb("#4a3018", { kind: "wood" })}
      </mesh>
      {/* lid hinged on the -Z edge of the square frame */}
      <group position={[0, 0.05, -0.45]} rotation={[open ? -1.2 : 0, 0, 0]}>
        <mesh position={[0, 0.0, 0.45]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.88, 0.88]} />
          <meshLambertMaterial color="#3a2410" side={THREE.DoubleSide} />
        </mesh>
        {[-0.36, -0.18, 0, 0.18, 0.36].map((x, i) => (
          <mesh key={i} position={[x, 0.015, 0.45]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.16, 0.88]} />
            <meshLambertMaterial color={i % 2 ? "#8a5a30" : "#5a381c"} side={THREE.DoubleSide} />
          </mesh>
        ))}
        {[-0.22, 0.22].map((x) => (
          <mesh key={`h${x}`} position={[x, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.022, 0.022, 0.16, 8]} />
            {lamb("#2c2c32", { kind: "metal" })}
          </mesh>
        ))}
        {/* iron ring on the free edge */}
        <mesh position={[0, 0.07, 0.78]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.1, 0.02, 8, 16]} />
          {lamb("#2c2c32", { kind: "metal" })}
        </mesh>
      </group>
    </group>
  );
}

function DeskJournal() {
  return (
    <group position={[1.15, FLOOR_Y, 0.45]}>
      {([[-0.28, -0.16], [0.28, -0.16], [-0.28, 0.16], [0.28, 0.16]] as [number, number][]).map(([x, z], i) => (
        <mesh key={i} position={[x, 0.34, z]}>
          <cylinderGeometry args={[0.035, 0.04, 0.68, 8]} />
          {lamb("#5a3a22", { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 0.7, 0]}>
        <cylinderGeometry args={[0.42, 0.44, 0.07, 12]} />
        {lamb("#7a4e2c", { kind: "wood" })}
      </mesh>
      {/* leather journal, clearly a book */}
      <group position={[0.02, 0.775, 0.02]} rotation={[0, 0.45, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} scale={[0.18, 1, 1]}>
          <cylinderGeometry args={[0.16, 0.16, 0.3, 12]} />
          {lamb("#6a2a1c", { kind: "leather" })}
        </mesh>
        <mesh position={[0.01, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.14, 1, 1]}>
          <cylinderGeometry args={[0.145, 0.145, 0.26, 12]} />
          {lamb("#f3e6c4")}
        </mesh>
        <mesh position={[-0.14, 0.01, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.3, 8]} />
          {lamb("#5a2014", { kind: "leather" })}
        </mesh>
        <mesh position={[0.04, 0.035, 0]} rotation={[0.12, 0, Math.PI / 2]} scale={[0.16, 1, 1]}>
          <cylinderGeometry args={[0.15, 0.15, 0.28, 12]} />
          {lamb("#7a3220", { kind: "leather" })}
        </mesh>
      </group>
      {/* little candle on the desk */}
      <mesh position={[-0.22, 0.8, 0.12]}>
        <cylinderGeometry args={[0.035, 0.04, 0.14, 8]} />
        {lamb("#f4ead4")}
      </mesh>
      <mesh position={[-0.22, 0.92, 0.12]}>
        <coneGeometry args={[0.03, 0.12, 8]} />
        <meshBasicMaterial color="#ffc060" toneMapped={false} />
      </mesh>
    </group>
  );
}

function HatOnPeg() {
  return (
    <group position={[2.28, 1.55, 1.18]}>
      <mesh position={[0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.035, 0.28, 8]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      <group position={[-0.02, -0.08, 0]} rotation={[0.55, 0.2, 0.15]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.26, 0.28, 0.045, 14]} />
          {lamb("#5a3a22", { kind: "wood" })}
        </mesh>
        <mesh position={[0, 0.13, 0]}>
          <coneGeometry args={[0.16, 0.26, 12]} />
          {lamb("#6a4024")}
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <torusGeometry args={[0.155, 0.025, 8, 14]} />
          {lamb("#c8402a")}
        </mesh>
      </group>
    </group>
  );
}

function RoundWindow({ tex }: { tex: THREE.CanvasTexture }) {
  // Punched through the +X wall, sunset glass facing into the room.
  const x = 2.48;
  const y = 1.58;
  const z = -0.45;
  return (
    <group position={[x, y, z]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh>
        <torusGeometry args={[0.4, 0.06, 8, 18]} />
        {lamb("#4a3018", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0, -0.06]}>
        <circleGeometry args={[0.37, 18]} />
        <meshBasicMaterial map={tex} color="#ffc090" toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {/* sash */}
      <mesh>
        <cylinderGeometry args={[0.018, 0.018, 0.66, 8]} />
        {lamb("#3a2414", { kind: "wood" })}
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.018, 0.018, 0.66, 8]} />
        {lamb("#3a2414", { kind: "wood" })}
      </mesh>
    </group>
  );
}

function HangingLantern() {
  return (
    <group position={[0.05, 2.05, 0.15]}>
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.5, 6]} />
        {lamb("#4a3018", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.1, 0.018, 8, 12]} />
        {lamb("#c8a060", { kind: "metal" })}
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.11, 0.13, 0.28, 10]} />
        <meshBasicMaterial color="#ffc878" transparent opacity={0.85} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.16, 0]}>
        <cylinderGeometry args={[0.13, 0.1, 0.06, 10]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      <mesh position={[0, -0.16, 0]}>
        <cylinderGeometry args={[0.1, 0.12, 0.05, 10]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      <mesh position={[0, -0.02, 0]}>
        <coneGeometry args={[0.04, 0.14, 8]} />
        <meshBasicMaterial color="#ffe090" toneMapped={false} />
      </mesh>
      <pointLight color="#ffb06a" intensity={1.85} distance={6.5} decay={2} />
    </group>
  );
}


function RopeLadder() {
  const d = lookDirLocal();
  const x = d.x * (TRUNK_R - 0.7);
  const z = d.z * (TRUNK_R - 0.7);
  const h = LOOKOUT_H - 0.3;
  const rungs = 8;
  return (
    <group position={[x, 0, z]}>
      {[-0.18, 0.18].map((sx) => (
        <mesh key={sx} position={[d.z * sx, h / 2, -d.x * sx]} rotation={[0, 0, 0.04 * Math.sign(sx)]}>
          <cylinderGeometry args={[0.025, 0.025, h, 6]} />
          {lamb("#6a3a1c", { kind: "wood" })}
        </mesh>
      ))}
      {Array.from({ length: rungs }, (_, i) => {
        const y = 0.45 + (i / (rungs - 1)) * (h - 0.8);
        return (
          <mesh key={i} position={[0, y, 0]} rotation={[0, Math.atan2(d.x, d.z), Math.PI / 2]}>
            <cylinderGeometry args={[0.03, 0.03, 0.42, 6]} />
            {lamb("#8a5a30", { kind: "wood" })}
          </mesh>
        );
      })}
    </group>
  );
}

function LookoutDeck() {
  const d = lookDirLocal();
  const x = d.x * LOOKOUT_OUT;
  const z = d.z * LOOKOUT_OUT;
  const yaw = Math.atan2(d.x, d.z);
  return (
    <group position={[x, LOOKOUT_H, z]} rotation={[0, yaw, 0]}>
      <mesh rotation={[0, 0, 0]}>
        <cylinderGeometry args={[1.55, 1.62, 0.16, 12]} />
        {lamb("#6a4a2c", { kind: "wood" })}
      </mesh>
      {[-0.9, 0, 0.9].map((sx) => (
        <mesh key={sx} position={[sx, 0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.05, 2.6, 6]} />
          {lamb("#5a3a20", { kind: "wood" })}
        </mesh>
      ))}
      {[-1.2, 1.2].map((sx, i) => (
        <group key={i} position={[sx, 0.55, 0.15]}>
          <mesh>
            <cylinderGeometry args={[0.05, 0.06, 1.1, 6]} />
            {lamb("#4a3018", { kind: "wood" })}
          </mesh>
          <mesh position={[0, 0.5, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.035, 0.035, 1.1, 6]} />
            {lamb("#4a3018", { kind: "wood" })}
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.55, 1.15]}>
        <cylinderGeometry args={[0.05, 0.06, 1.1, 6]} />
        {lamb("#4a3018", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 1.05, 1.15]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.035, 0.035, 2.2, 6]} />
        {lamb("#4a3018", { kind: "wood" })}
      </mesh>
      {[-0.7, 0.7].map((sx) => (
        <mesh key={`b${sx}`} position={[sx, -2.4, -1.8]} rotation={[0.9, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.16, 4.2, 7]} />
          {lamb("#3a2818", { kind: "wood" })}
        </mesh>
      ))}
    </group>
  );
}

function Door({ hingeRef }: { hingeRef: RefObject<THREE.Group | null> }) {
  // Hinge on the left of the round door; open swings outward.
  const hinge = -DOOR_R;
  return (
    <group ref={hingeRef} position={[hinge, DOOR_Y, DOOR_Z]}>
      <group position={[-hinge, 0, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[DOOR_R + 0.06, DOOR_R + 0.08, 0.22, 14]} />
          {lamb("#5a3a22", { kind: "wood" })}
        </mesh>
        <mesh position={[0, 0, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[DOOR_R - 0.05, DOOR_R - 0.02, 0.16, 14]} />
          {lamb("#7a4e2c", { kind: "wood" })}
        </mesh>
        {/* carving: knock twice, wait, knock once */}
        {[-0.34, -0.16, 0.28].map((x, i) => (
          <mesh key={i} position={[x, 0.16, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.06, 0.06, 8]} />
            {lamb("#e0c070")}
          </mesh>
        ))}
        <mesh position={[0.42, -0.12, 0.18]}>
          <icosahedronGeometry args={[0.07, 0]} />
          {lamb("#d0a050")}
        </mesh>
        <mesh
          position={[0, 0, 0.14]}
          rotation={[Math.PI / 2, 0, 0]}
          onPointerDown={(e) => {
            e.stopPropagation();
            hideDoorTap.flagged = true;
          }}
        >
          <circleGeometry args={[DOOR_R, 14]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

function Interior({ tex, quilt, rug, win, glow, open, hatchOpen }: {
  tex: THREE.CanvasTexture;
  quilt: THREE.CanvasTexture;
  rug: THREE.CanvasTexture;
  win: THREE.CanvasTexture;
  glow: THREE.CanvasTexture;
  open: boolean;
  hatchOpen: boolean;
}) {
  return (
    <group>
      {/* solid floor plug + skirt so turf and flowers cannot poke through */}
      <mesh position={[0, FLOOR_Y - 1.0, 0]}>
        <cylinderGeometry args={[FLOOR_R, FLOOR_R + 0.12, 2.0, 16]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      <mesh position={[0, FLOOR_Y + 0.03, 0]}>
        <cylinderGeometry args={[FLOOR_R, FLOOR_R, 0.08, 16]} />
        {lamb("#8a5a32", { kind: "wood" })}
      </mesh>
      <mesh position={[0, FLOOR_Y + 0.05, 0.15]} rotation={[-Math.PI / 2, 0, 0.2]}>
        <circleGeometry args={[1.05, 20]} />
        <meshLambertMaterial map={rug} />
      </mesh>
      <mesh position={[0, TRUNK_H * 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, TRUNK_R - 0.3, 16]} />
        {lamb("#5a3a24", { kind: "wood" })}
      </mesh>
      <CozyBed quilt={quilt} />
      <Hatch open={hatchOpen} />
      <DeskJournal />
      <SnackBasket pos={[1.35, FLOOR_Y, -0.45]} />
      <HatOnPeg />
      {/* tower drawing, pinned at eye level, facing into the room */}
      <group position={[0.35, 1.52, -2.72]}>
        <mesh>
          <cylinderGeometry args={[0.02, 0.02, 1.15, 10]} />
          {lamb("#5a3a22", { kind: "wood" })}
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} scale={[0.7, 1, 1]}>
          <cylinderGeometry args={[0.02, 0.02, 0.95, 10]} />
          {lamb("#5a3a22", { kind: "wood" })}
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[0.86, 1.08]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.52, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.035, 0.04, 0.06, 8]} />
          {lamb("#c8a060")}
        </mesh>
      </group>
      <RoundWindow tex={win} />
      <HangingLantern />
      <RopeLadder />
      {open ? (
        <>
          <sprite position={[0, 1.15, DOOR_Z - 0.85]} scale={[1.15, 1.35, 1]}>
            <spriteMaterial map={glow} color="#ffc878" transparent depthWrite={false} opacity={0.5} toneMapped={false} fog={false} />
          </sprite>
          <sprite position={[0, 0.55, DOOR_Z - 0.35]} scale={[0.9, 0.7, 1]}>
            <spriteMaterial map={glow} color="#ffd090" transparent depthWrite={false} opacity={0.4} toneMapped={false} fog={false} />
          </sprite>
        </>
      ) : null}
    </group>
  );
}


function BarkNote() {
  return (
    <group position={[1.05, 1.35, DOOR_Z + 0.02]} rotation={[0, 0.15, 0.08]}>
      <mesh rotation={[0, 0, 0.1]}>
        <cylinderGeometry args={[0.18, 0.2, 0.04, 8]} />
        {lamb("#e8d7b0")}
      </mesh>
    </group>
  );
}


export function PipHideTree() {
  const y = heightAt(TREE_AT.x, TREE_AT.z);
  const opened = useGame((s) => s.quests[HIDE_QUEST] === 1);
  const hatchOpen = useGame((s) => s.quests[CRYSTAL_QUEST] === 1);
  const doorAng = useRef(0);
  const hingeRef = useRef<THREE.Group>(null);
  const knocks = useRef<number[]>([]);
  const nearBanner = useRef(false);
  const lookPaid = useRef(false);
  const tex = useMemo(() => towerSketchTex(), []);
  const quilt = useMemo(() => quiltTex(), []);
  const rug = useMemo(() => rugTex(), []);
  const win = useMemo(() => windowTex(), []);
  const glow = useMemo(() => glowDiscTex(), []);
  useEffect(() => () => {
    tex.dispose();
    quilt.dispose();
    rug.dispose();
    win.dispose();
    glow.dispose();
  }, [tex, quilt, rug, win, glow]);

  useEffect(() => {
    const L = ladderWorld();
    setExtraLadders("pipHide", [
      { id: "pipHide", x: L.x, z: L.z, yaw: ladderYaw(), h: LOOKOUT_H, half: 0.55, deck: true },
    ]);
    setClimbRect(lookoutRect(y));
    return () => {
      setExtraLadders("pipHide", []);
      clearClimbRects("pipHide");
    };
  }, [y]);

  useEffect(() => {
    treeSolids.set("pipTree", opened ? openTrunkSolids() : closedTrunkSolid());
    return () => { treeSolids.delete("pipTree"); };
  }, [opened]);

  useFrame((_, dt) => {
    const cine = live.cine?.kind === "hide";
    const swing = cine ? hideDoorAngle(live.cine!.t) : opened ? 2.05 : 0;
    doorAng.current = THREE.MathUtils.damp(doorAng.current, swing, 8, dt);
    if (hingeRef.current) hingeRef.current.rotation.y = -doorAng.current;
    const openNow = opened || (cine && live.cine!.t >= 1.1);
    const solids = treeSolids.get("pipTree");
    if (openNow && solids && solids.length === 1) treeSolids.set("pipTree", openTrunkSolids());
    if (!openNow && !cine && solids && solids.length !== 1) treeSolids.set("pipTree", closedTrunkSolid());

    if (onLookout(live.x, live.z, live.y, y) && !lookPaid.current && !live.cine) {
      lookPaid.current = true;
      secretFound(HIDE_LOOK);
      payOnce(HIDE_LOOK_PAY, 10);
      live.banner = "You can see the Far Tower from here!";
      live.bannerMs = 1800;
    }

    if (live.house || live.talking || live.cine || live.storyOpen) {
      hideDoorTap.flagged = false;
      return;
    }

    const door = doorWorld();
    const dDoor = Math.hypot(live.x - door.x, live.z - door.z);
    const note = treeLocal(1.05, DOOR_Z + 0.15);
    const dNote = Math.hypot(live.x - note.x, live.z - note.z);
    const journal = treeLocal(1.15, 0.45);
    const dJournal = Math.hypot(live.x - journal.x, live.z - journal.z);
    const hatch = treeLocal(0.15, -1.2);
    const dHatch = Math.hypot(live.x - hatch.x, live.z - hatch.z);
    const inside = Math.hypot(live.x - TREE_AT.x, live.z - TREE_AT.z) < TRUNK_R - 0.2 && openNow;

    if (dDoor < 2.1 && !openNow) {
      live.hint = DOOR_HINT;
      if (!nearBanner.current) {
        nearBanner.current = true;
        live.banner = "The old tree hideout";
        live.bannerMs = 1500;
      }
    } else if (inside && dJournal < 1.15) {
      live.hint = "An old journal. Tap to read.";
    } else if (inside && dHatch < 1.05) {
      live.hint = hatchOpen ? "An open hatch. Tap to climb down." : "A hatch in the floor.";
    } else if (dNote < 1.3 && !inside) {
      live.hint = "A little note is pinned to the bark.";
    } else if (dDoor < 2.2 && openNow && !inside) {
      live.hint = OPEN_HINT;
    } else if (dDoor > 4) nearBanner.current = false;

    const tapped = hideDoorTap.flagged;
    hideDoorTap.flagged = false;
    // Run 228: only take the talk press when something here is in reach. It used to swallow every press in the
    // Field, so the lake lever (and anything else that reads talk after this) never heard the tap.
    const inReach = (!openNow && dDoor < 2.25) || (inside && (dJournal < 1.2 || dHatch < 1.1)) || (dNote < 1.35 && !inside);
    if (!tapped && !inReach) return;
    const press = tapped || consumeTalkOrSpare();
    if (!press) return;
    const now = live.playT;

    if (!openNow && (dDoor < 2.25 || tapped)) {
      sfx.doorKnock();
      const next = pushKnock(knocks.current, now);
      knocks.current = next.times;
      if (next.opened) {
        useGame.getState().setQuest(HIDE_QUEST, 1);
        secretFound(HIDE_PAY);
        payOnce(HIDE_PAY, 20);
        live.banner = "The door opens!";
        live.bannerMs = 1400;
        startHideCine();
      }
      return;
    }
    if (inside && dJournal < 1.2) {
      secretFound(HIDE_JOURNAL);
      live.letter = { from: JOURNAL_FROM, lines: JOURNAL_LINES };
      live.pendingLetter = true;
      return;
    }
    if (inside && dHatch < 1.1) {
      live.banner = HATCH_HINT;
      live.bannerMs = 1600;
      enterCrystal();
      return;
    }
    if (dNote < 1.35 && !inside) {
      live.letter = { from: "A little note", lines: [KNOCK_NOTE] };
      live.pendingLetter = true;
    }
  });

  // Three.js cylinder: theta 0 is +Z (x=r sin θ, z=r cos θ). Gap of 1.05 rad is the door at local +Z.
  const openTheta = 2 * Math.PI - 1.05;
  const thetaStart = 0.525;
  const g = useMemo(() => new THREE.CylinderGeometry(2.35, 3.15, TRUNK_H, 14, 1, true, 0, Math.PI * 2), []);
  const gOpen = useMemo(() => new THREE.CylinderGeometry(2.35, 3.15, TRUNK_H, 14, 1, true, thetaStart, openTheta), []);
  const innerClosed = useMemo(() => new THREE.CylinderGeometry(2.22, 2.95, TRUNK_H - 0.2, 14, 1, true), []);
  const innerOpen = useMemo(() => new THREE.CylinderGeometry(2.22, 2.95, TRUNK_H - 0.2, 14, 1, true, thetaStart, openTheta), []);

  // Push the main canopy a little off the lookout side so the Far Tower stays in view.
  const look = lookDirLocal();

  return (
    <group name="pipHideTree" position={[TREE_AT.x, y, TREE_AT.z]} rotation={[0, TREE_YAW, 0]}>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2 + 0.2;
        // Keep roots on the door-facing outer half so faceted ends cannot poke into the back wall.
        if (Math.cos(a) < 0.05) return null;
        return (
          <mesh key={i} position={[Math.sin(a) * 4.25, 0.12, Math.cos(a) * 4.25]} rotation={[1.38, a, 0]}>
            <cylinderGeometry args={[0.2, 0.38, 1.85, 8]} />
            {lamb("#3a2818", { kind: "wood" })}
          </mesh>
        );
      })}
      <mesh position={[0, TRUNK_H / 2, 0]} geometry={opened ? gOpen : g}>
        {lamb("#4a3220", { kind: "wood", side: THREE.DoubleSide })}
      </mesh>
      <mesh position={[0, TRUNK_H / 2, 0]} geometry={opened ? innerOpen : innerClosed}>
        {lamb("#6a4a30", { kind: "wood", side: THREE.DoubleSide, emissive: "#4a2a12", emit: 0.38 })}
      </mesh>
      {[
        [1.6, 8.4, -0.4, 0.5, 0.9, 3.6],
        [-1.8, 8.8, 0.8, -0.6, -0.4, 3.2],
        [0.4, 9.4, 1.8, 0.3, 0.5, 2.8],
        [-0.6, 7.6, -1.8, -0.4, 0.7, 3.0],
      ].map((b, i) => (
        <mesh key={i} position={[b[0], b[1], b[2]]} rotation={[b[3], 0, b[4]]}>
          <cylinderGeometry args={[0.16, 0.38, b[5], 8]} />
          {lamb("#3a2818", { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[-look.x * 1.4, 12.6, -look.z * 1.4]} scale={[1.45, 1.0, 1.45]}>
        <icosahedronGeometry args={[3.2, 0]} />
        {lamb("#5a2e10")}
      </mesh>
      <mesh position={[2.6 - look.x, 11.8, 1.3 - look.z]} scale={[1.15, 0.85, 1.1]}>
        <icosahedronGeometry args={[2.05, 0]} />
        {lamb("#6a3a14")}
      </mesh>
      <mesh position={[-2.4 - look.x * 0.4, 12.0, -1.5 - look.z * 0.4]} scale={[1.1, 0.8, 1.15]}>
        <icosahedronGeometry args={[2.0, 0]} />
        {lamb("#4a2810")}
      </mesh>
      <mesh position={[-look.x * 0.2, 13.2, -look.z * 0.2 - 2.0]} scale={[1.0, 0.75, 1.05]}>
        <icosahedronGeometry args={[1.9, 0]} />
        {lamb("#7a4a18")}
      </mesh>
      <mesh position={[-look.x * 0.6, 13.6, -look.z * 0.6 + 1.2]} scale={[1.05, 0.7, 1.0]}>
        <icosahedronGeometry args={[1.7, 0]} />
        {lamb("#3a4a1c")}
      </mesh>
      <Door hingeRef={hingeRef} />
      <BarkNote />
      <Interior tex={tex} quilt={quilt} rug={rug} win={win} glow={glow} open={opened} hatchOpen={hatchOpen} />
      <LookoutDeck />
      <mesh position={[0.15, 3.4, 3.0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.18, 0.22, 0.2, 10]} />
        {lamb("#2a1a10", { kind: "wood" })}
      </mesh>
    </group>
  );
}
