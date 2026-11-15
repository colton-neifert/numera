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
  TREE_YAW, TRUNK_R, TRUNK_H, DOOR_Y, DOOR_Z, DOOR_R, LOOKOUT_H, LOOKOUT_OUT,
  DOOR_HINT, OPEN_HINT, KNOCK_NOTE, HATCH_HINT, JOURNAL_FROM, JOURNAL_LINES,
  treeToTower, treeLocal, lookDirLocal, lookoutWorld, ladderWorld, ladderYaw,
  doorWorld, pushKnock, openTrunkSolids, closedTrunkSolid, lookoutRect, onLookout,
} from "./pipHideout";
import { startHideCine, hideDoorAngle } from "./pipHideoutCine";

/** Door mesh taps set this; the tree useFrame consumes it as a knock. */
export const hideDoorTap = { flagged: false };

function journalBook() {
  const g = new THREE.CylinderGeometry(0.13, 0.13, 0.3, 8);
  g.rotateZ(Math.PI / 2);
  return g;
}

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

function Hat({ pos }: { pos: [number, number, number] }) {
  return (
    <group position={pos} rotation={[0.15, 0.4, 0.1]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.28, 0.3, 0.05, 12]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.14, 0]}>
        <coneGeometry args={[0.18, 0.28, 10]} />
        {lamb("#6a4024")}
      </mesh>
      <mesh position={[0, 0.02, 0.22]} rotation={[0.6, 0, 0]}>
        <cylinderGeometry args={[0.04, 0.05, 0.1, 8]} />
        {lamb("#c8402a")}
      </mesh>
    </group>
  );
}

function Snacks({ pos }: { pos: [number, number, number] }) {
  return (
    <group position={pos}>
      <mesh>
        <icosahedronGeometry args={[0.11, 0]} />
        {lamb("#c4402a")}
      </mesh>
      <mesh position={[0.2, 0.02, 0.04]}>
        <icosahedronGeometry args={[0.1, 0]} />
        {lamb("#d05030")}
      </mesh>
      <mesh position={[-0.2, 0.04, 0.06]} rotation={[0, 0, 0.4]}>
        <cylinderGeometry args={[0.07, 0.08, 0.22, 8]} />
        {lamb("#d2b07a")}
      </mesh>
    </group>
  );
}

function CozyBed() {
  return (
    <group position={[-1.25, 0.08, 0.15]} rotation={[0, 0.15, 0]}>
      <mesh position={[0, 0.16, 0]}>
        <cylinderGeometry args={[0.48, 0.52, 0.18, 10]} />
        {lamb("#7a4a28", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.28, 0]} scale={[1.15, 0.45, 1.7]}>
        <cylinderGeometry args={[0.42, 0.44, 0.22, 10]} />
        {lamb("#c8b89a")}
      </mesh>
      <mesh position={[0, 0.38, 0.05]} scale={[1.05, 0.28, 1.5]}>
        <cylinderGeometry args={[0.4, 0.42, 0.16, 10]} />
        {lamb("#6a8a5a")}
      </mesh>
      <mesh position={[0.02, 0.48, -0.48]} scale={[1, 0.55, 0.7]}>
        <icosahedronGeometry args={[0.22, 0]} />
        {lamb("#efe4c8")}
      </mesh>
    </group>
  );
}

function Hatch() {
  return (
    <group position={[0.1, 0.1, -1.15]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.58, 0.58, 0.08, 12]} />
        {lamb("#3a2414", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0.4]}>
        <cylinderGeometry args={[0.46, 0.46, 0.06, 12]} />
        {lamb("#5a3a20", { kind: "wood" })}
      </mesh>
      {[-0.16, 0, 0.16].map((x) => (
        <mesh key={x} position={[x, 0.07, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.03, 0.85, 6]} />
          {lamb("#6a4a28", { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 0.14, 0.28]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.09, 0.025, 8, 12]} />
        {lamb("#c8a060")}
      </mesh>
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

function Interior({ tex }: { tex: THREE.CanvasTexture }) {
  return (
    <group>
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[TRUNK_R - 0.35, 16]} />
        {lamb("#6a4a2c", { kind: "wood" })}
      </mesh>
      <mesh position={[0, TRUNK_H * 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, TRUNK_R - 0.3, 16]} />
        {lamb("#3a2818", { kind: "wood" })}
      </mesh>
      <CozyBed />
      <Hatch />
      <group position={[1.05, 0.42, 0.35]}>
        <mesh>
          <cylinderGeometry args={[0.22, 0.28, 0.7, 8]} />
          {lamb("#5a3a22", { kind: "wood" })}
        </mesh>
        <mesh position={[0, 0.46, 0.02]} rotation={[0.1, 0.4, 0.08]}>
          <cylinderGeometry args={[0.16, 0.16, 0.38, 8]} />
          {lamb("#7a2e24", { kind: "wood" })}
        </mesh>
        <mesh position={[0, 0.52, 0.02]} rotation={[0.1, 0.4, 0.08]}>
          <cylinderGeometry args={[0.13, 0.13, 0.32, 8]} />
          {lamb("#e8d7b0")}
        </mesh>
      </group>
      <mesh position={[0.15, 1.55, -TRUNK_R + 0.42]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.7, 0.88]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <Hat pos={[1.55, 1.55, 0.85]} />
      <mesh position={[1.55, 1.15, 0.85]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.03, 0.28, 6]} />
        {lamb("#4a3018", { kind: "wood" })}
      </mesh>
      <mesh position={[1.45, 0.95, -0.45]} rotation={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.18, 0.2, 0.08, 10]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      <Snacks pos={[1.45, 1.12, -0.45]} />
      <mesh position={[-0.15, 0.95, 1.4]}>
        <cylinderGeometry args={[0.05, 0.06, 0.16, 8]} />
        {lamb("#6a4a28", { kind: "wood" })}
      </mesh>
      <mesh position={[-0.15, 1.12, 1.4]}>
        <coneGeometry args={[0.05, 0.16, 8]} />
        <meshBasicMaterial color="#ffc060" toneMapped={false} />
      </mesh>
      <RopeLadder />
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
  const doorAng = useRef(0);
  const hingeRef = useRef<THREE.Group>(null);
  const knocks = useRef<number[]>([]);
  const nearBanner = useRef(false);
  const lookPaid = useRef(false);
  const tex = useMemo(() => towerSketchTex(), []);
  useEffect(() => () => tex.dispose(), [tex]);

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
    const journal = treeLocal(1.05, 0.35);
    const dJournal = Math.hypot(live.x - journal.x, live.z - journal.z);
    const hatch = treeLocal(0.1, -1.15);
    const dHatch = Math.hypot(live.x - hatch.x, live.z - hatch.z);
    const inside = Math.hypot(live.x - TREE_AT.x, live.z - TREE_AT.z) < TRUNK_R - 0.2 && openNow;

    if (dDoor < 2.1 && !openNow) {
      live.hint = DOOR_HINT;
      if (!nearBanner.current) {
        nearBanner.current = true;
        live.banner = "Pip's old hideout";
        live.bannerMs = 1500;
      }
    } else if (inside && dJournal < 1.15) {
      live.hint = "Pip's journal. Tap to read.";
    } else if (inside && dHatch < 1.05) {
      live.hint = "A closed hatch in the floor.";
    } else if (dNote < 1.3 && !inside) {
      live.hint = "A little note is pinned to the bark.";
    } else if (dDoor < 2.2 && openNow && !inside) {
      live.hint = OPEN_HINT;
    } else if (dDoor > 4) nearBanner.current = false;

    const tapped = hideDoorTap.flagged;
    hideDoorTap.flagged = false;
    const press = consumeTalkOrSpare() || tapped;
    if (!press) return;
    const now = live.playT;

    if (!openNow && (dDoor < 2.25 || tapped)) {
      sfx.knock();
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
      live.bannerMs = 2200;
      return;
    }
    if (dNote < 1.35 && !inside) {
      live.letter = { from: "Pip's note", lines: [KNOCK_NOTE] };
      live.pendingLetter = true;
    }
  });

  const openTheta = 2 * Math.PI - 1.05;
  const thetaStart = Math.PI / 2 + 0.52;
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
        return (
          <mesh key={i} position={[Math.sin(a) * 2.4, 0.35, Math.cos(a) * 2.4]} rotation={[0.7, a, 0]}>
            <cylinderGeometry args={[0.28, 0.55, 2.1, 8]} />
            {lamb("#3a2818", { kind: "wood" })}
          </mesh>
        );
      })}
      <mesh position={[0, TRUNK_H / 2, 0]} geometry={opened ? gOpen : g}>
        {lamb("#4a3220", { kind: "wood", side: THREE.DoubleSide })}
      </mesh>
      <mesh position={[0, TRUNK_H / 2, 0]} geometry={opened ? innerOpen : innerClosed}>
        {lamb("#5a3a24", { kind: "wood", side: THREE.DoubleSide, emissive: "#3a2414", emit: 0.22 })}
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
      <Interior tex={tex} />
      <LookoutDeck />
      <mesh position={[0.15, 3.4, 3.0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.18, 0.22, 0.2, 10]} />
        {lamb("#2a1a10", { kind: "wood" })}
      </mesh>
    </group>
  );
}
