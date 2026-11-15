/**
 * Run 223: short secret tunnel and the hidden blue crystal cave under Pip's tree.
 * New flags only. Far Tower / hero mesh not touched. No box/sphere primitives.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { payOnce, secretFound } from "./discovery";
import { useGame } from "../store";
import { consumeTalkOrSpare } from "../input";
import { setMusicDuck } from "../audio";
import { revealItem } from "../items";
import { Sapphire } from "./sapphire";
import { startSapphireCine } from "./pipCrystalCine";
import { exitCrystal } from "./pipCrystalEnter";
import {
  CRYSTAL_AT, CRYSTAL_REALM, SAPP_CINE_QUEST, SAPP_CHEST, SAPP_DRAW, CHEST_COINS,
  EXIT_HINT, SAPP_HINT, SAPP_SLEEP_NOTE, CHEST_HINT, CHEST_BANNER,
  DRAW_HINT, DRAW_FROM, DRAW_LINES, TUNNEL_Z0, TUNNEL_Z1,
  worldToCrystal, inChamber, sappAt, chestAt, drawAt, fallsAt, tunnelStart,
} from "./pipCrystal";

function kindSketchTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#e4d4b0";
  ctx.fillRect(0, 0, 256, 320);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // Kind-faced Onyx in profile: snout, horn, wing, soft eye and smile.
  ctx.fillStyle = "rgba(32, 26, 40, 0.9)";
  ctx.strokeStyle = "#2a2018";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(36, 230);
  ctx.quadraticCurveTo(40, 150, 88, 118); // back
  ctx.quadraticCurveTo(108, 72, 128, 58); // neck to horn root
  ctx.lineTo(122, 28); // horn
  ctx.lineTo(148, 62);
  ctx.quadraticCurveTo(200, 78, 228, 96); // long snout
  ctx.quadraticCurveTo(236, 110, 214, 112);
  ctx.quadraticCurveTo(188, 108, 168, 118); // mouth line area
  ctx.quadraticCurveTo(200, 150, 170, 168);
  ctx.quadraticCurveTo(130, 200, 118, 230);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // wing
  ctx.beginPath();
  ctx.moveTo(70, 150);
  ctx.quadraticCurveTo(18, 120, 24, 88);
  ctx.lineTo(48, 108);
  ctx.lineTo(44, 70);
  ctx.lineTo(72, 102);
  ctx.lineTo(80, 68);
  ctx.quadraticCurveTo(96, 110, 92, 148);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // kind eye
  ctx.beginPath();
  ctx.ellipse(168, 92, 11, 9, -0.2, 0, Math.PI * 2);
  ctx.fillStyle = "#f2e6a0";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(170, 93, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#1a120c";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(188, 112);
  ctx.quadraticCurveTo(200, 118, 214, 110);
  ctx.strokeStyle = "#1a120c";
  ctx.lineWidth = 3;
  ctx.stroke();
  // small sleeping blue dragon under a sketched tree
  ctx.strokeStyle = "#3b2a1a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(36, 304);
  ctx.lineTo(36, 250);
  ctx.quadraticCurveTo(36, 222, 78, 214);
  ctx.quadraticCurveTo(122, 222, 122, 250);
  ctx.lineTo(122, 304);
  ctx.stroke();
  ctx.fillStyle = "rgba(50, 170, 200, 0.85)";
  ctx.beginPath();
  ctx.ellipse(80, 294, 32, 11, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1a4860";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(102, 286, 7, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(50, 170, 200, 0.85)";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3b2a1a";
  ctx.font = "600 22px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("- Pip", 200, 308);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


const CRYSTALS: [number, number, number, number, number, number, string][] = [
  [3.8, 0.15, 1.2, 0.55, 1.6, 0.12, "#4ae0ff"],
  [4.6, 0.1, 2.8, 0.4, 1.15, -0.3, "#3ad0e8"],
  [5.2, 0.2, 0.4, 0.32, 0.9, 0.4, "#7af0ff"],
  [4.8, 0.08, 6.2, 0.5, 1.45, -0.2, "#3ad0e8"],
  [5.4, 0.12, 4.4, 0.28, 0.8, 0.25, "#5ce8ff"],
  [-4.8, 0.1, 3.2, 0.6, 1.8, 0.15, "#3ad0e8"],
  [-5.5, 0.15, 5.0, 0.35, 1.1, -0.35, "#6ae8ff"],
  [-3.9, 0.08, 6.4, 0.42, 1.3, 0.2, "#4ae0ff"],
  [-2.2, 0.12, 7.6, 0.3, 0.85, -0.15, "#3ad0e8"],
  [4.2, 0.1, 6.6, 0.48, 1.5, 0.18, "#5ce8ff"],
  [3.4, 0.18, 6.8, 0.26, 0.7, -0.4, "#7af0ff"],
  [-3.4, 0.05, 5.2, 0.22, 0.55, 0.5, "#3ad0e8"],
  [-1.4, 0.08, 2.4, 0.34, 1.0, -0.22, "#4ae0ff"],
  [2.2, 0.1, -0.6, 0.4, 1.2, 0.1, "#3ad0e8"],
  [-2.8, 0.12, -1.2, 0.3, 0.9, -0.28, "#6ae8ff"],
  [4.1, 0.2, -1.6, 0.24, 0.65, 0.35, "#5ce8ff"],
  [-0.6, 0.06, 0.8, 0.18, 0.5, 0.45, "#4ae0ff"],
  [-1.8, 0.3, 4.8, 0.16, 0.45, -0.5, "#7af0ff"],
  [-5.0, 0.15, 0.6, 0.38, 1.15, 0.22, "#3ad0e8"],
  [3.6, 0.1, 5.2, 0.5, 1.7, 0.08, "#4ae0ff"],
  [6.0, 0.08, 3.6, 0.33, 1.05, -0.18, "#3ad0e8"],
  [-6.0, 0.1, 2.0, 0.29, 0.95, 0.3, "#5ce8ff"],
];

function Crystal({ x, y, z, r, h, tilt, color }: { x: number; y: number; z: number; r: number; h: number; tilt: number; color: string }) {
  // Hex prism rooted in the floor with a pointed tip, plus two small side shards.
  const body = h * 0.72;
  const tip = h * 0.38;
  const w = r * 0.62;
  return (
    <group position={[x, y - 0.12, z]} rotation={[tilt * 0.6, x * 0.7, -tilt * 0.35]}>
      <mesh position={[0, body / 2, 0]}>
        <cylinderGeometry args={[w, w * 1.08, body, 6]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh position={[0, body + tip / 2, 0]}>
        <coneGeometry args={[w, tip, 6]} />
        <meshBasicMaterial color="#d8fbff" toneMapped={false} />
      </mesh>
      <group position={[w * 1.25, 0, 0.05]} rotation={[0, 0, -0.55]}>
        <mesh position={[0, body * 0.28, 0]}>
          <cylinderGeometry args={[w * 0.45, w * 0.5, body * 0.55, 6]} />
          <meshBasicMaterial color="#2aa8c8" toneMapped={false} />
        </mesh>
        <mesh position={[0, body * 0.55 + tip * 0.2, 0]}>
          <coneGeometry args={[w * 0.45, tip * 0.4, 6]} />
          <meshBasicMaterial color="#b8f4ff" toneMapped={false} />
        </mesh>
      </group>
      <group position={[-w * 1.1, 0, -0.08]} rotation={[0.2, 0, 0.6]}>
        <mesh position={[0, body * 0.2, 0]}>
          <cylinderGeometry args={[w * 0.35, w * 0.4, body * 0.4, 6]} />
          <meshBasicMaterial color="#1f8aa8" toneMapped={false} />
        </mesh>
        <mesh position={[0, body * 0.4 + tip * 0.15, 0]}>
          <coneGeometry args={[w * 0.35, tip * 0.3, 6]} />
          <meshBasicMaterial color="#a8eeff" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

function chestBodyGeo() {
  // Rounded-corner chest body, extruded along X (not a box primitive).
  const s = new THREE.Shape();
  const hw = 0.34, hh = 0.26, r = 0.06;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh);
  s.lineTo(-hw, hh);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.95, bevelEnabled: false, curveSegments: 3 });
  g.translate(0, 0, -0.475);
  g.rotateY(Math.PI / 2);
  return g;
}

function CaveChest({ open }: { open: boolean }) {
  const body = useMemo(() => chestBodyGeo(), []);
  useEffect(() => () => body.dispose(), [body]);
  return (
    <group position={[-3.6, 0, 1.6]} rotation={[0, 0.55 + Math.PI / 2, 0]}>
      <mesh geometry={body} position={[0, 0.26, 0]}>
        {lamb("#6a4020", { kind: "wood", emissive: "#2a1408", emit: 0.4 })}
      </mesh>
      {/* gold bands */}
      {[-0.34, 0.34].map((x) => (
        <mesh key={x} position={[x, 0.26, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.54, 6]} />
          <meshBasicMaterial color="#d8a840" toneMapped={false} />
        </mesh>
      ))}
      {/* half-round lid hinged at the back (-Z) */}
      <group position={[0, 0.52, -0.34]} rotation={[open ? -1.2 : 0, 0, 0]}>
        <mesh position={[0, 0, 0.34]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.34, 0.34, 0.97, 14, 1, false, -Math.PI / 2, Math.PI]} />
          {lamb("#7a4a24", { kind: "wood", emissive: "#2a1408", emit: 0.4, side: THREE.DoubleSide })}
        </mesh>
        {[-0.34, 0.34].map((x) => (
          <mesh key={`l${x}`} position={[x, 0, 0.34]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.355, 0.355, 0.05, 14, 1, true, -Math.PI / 2, Math.PI]} />
            <meshBasicMaterial color="#d8a840" toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
      {/* gold lock plate + ring on the front */}
      <mesh position={[0, 0.44, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 0.03, 10]} />
        <meshBasicMaterial color="#e8c050" toneMapped={false} />
      </mesh>
      {open ? (
        <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.28, 12]} />
          <meshBasicMaterial color="#ffd860" toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
}

function fallTex() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 128, 256);
  ctx.fillStyle = "rgba(150, 225, 255, 0.35)";
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 16; i++) {
    const x0 = (i * 17 + 10) % 128;
    const w = 2 + (i % 3);
    const amp = 3 + (i % 4);
    ctx.fillStyle = i % 3 === 0 ? "rgba(255,255,255,0.75)" : "rgba(160, 230, 255, 0.55)";
    ctx.beginPath();
    for (let y = 0; y <= 256; y++) {
      const x = x0 + Math.sin((y / 256) * Math.PI * 2) * amp;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let y = 256; y >= 0; y--) {
      const x = x0 + w + Math.sin((y / 256) * Math.PI * 2) * amp;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.4, 2.2);
  tex.needsUpdate = true;
  return tex;
}

function foamTex() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = 28 + (i % 3) * 8;
    ctx.beginPath();
    ctx.arc(64 + Math.cos(a) * 18, 64 + Math.sin(a) * 18, r * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.55)" : "rgba(180,240,255,0.4)";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(64, 64, 18, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(230, 250, 255, 0.35)";
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function mossTex() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 128, 128);
  const blot = (x: number, y: number, r: number, col: string) => {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(0.65, col);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  blot(64, 64, 60, "rgba(120, 255, 150, 0.9)");
  blot(40, 50, 36, "rgba(80, 220, 120, 0.8)");
  blot(86, 70, 32, "rgba(180, 255, 140, 0.75)");
  blot(58, 88, 28, "rgba(90, 200, 110, 0.7)");
  blot(70, 38, 22, "rgba(160, 255, 170, 0.65)");
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function waterSheetGeo() {
  // Slightly curved falling sheet: leans toward the pool as it drops.
  const g = new THREE.PlaneGeometry(1.15, 3.5, 8, 20);
  const pos = g.attributes.position!;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const v = (y + 1.75) / 3.5; // 0 at the top, 1 at the bottom
    pos.setZ(i, 0.55 * v * v + Math.sin(x * 3.2) * 0.04 * v);
  }
  g.computeVertexNormals();
  return g;
}

function Falls() {
  const fall = useMemo(() => fallTex(), []);
  const foam = useMemo(() => foamTex(), []);
  const sheet = useMemo(() => waterSheetGeo(), []);
  const fallMat = useRef<THREE.MeshBasicMaterial>(null);
  const fallMat2 = useRef<THREE.MeshBasicMaterial>(null);
  const foamSpin = useRef<THREE.Group>(null);
  const mist = useRef<THREE.Group>(null);
  useEffect(() => () => {
    fall.dispose();
    foam.dispose();
    sheet.dispose();
  }, [fall, foam, sheet]);
  useFrame((_, dt) => {
    if (fallMat.current?.map) fallMat.current.map.offset.y = (fallMat.current.map.offset.y + dt * 0.55) % 1;
    if (fallMat2.current?.map) fallMat2.current.map.offset.y = (fallMat2.current.map.offset.y + dt * 0.72) % 1;
    if (foamSpin.current) foamSpin.current.rotation.y += dt * 0.25;
    if (mist.current) {
      const t = fallMat.current?.map?.offset.y ?? 0;
      mist.current.children.forEach((ch, i) => {
        const u = (t * 0.8 + i * 0.3) % 1;
        ch.position.set((i - 1) * 0.28, 0.25 + u * 0.7, -0.55 - u * 0.15);
        const s = 0.35 + u * 0.35;
        ch.scale.set(s, s * 0.7, 1);
        ((ch as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.45 * (1 - u);
      });
    }
  });
  return (
    <group position={[-0.2, 0, 8.2]}>
      <mesh geometry={sheet} position={[0, 1.85, 0.15]} rotation={[0.08, 0, 0]}>
        <meshBasicMaterial ref={fallMat} map={fall} color="#8ee8ff" transparent opacity={0.62} toneMapped={false} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh geometry={sheet} position={[0.08, 1.85, 0.08]} rotation={[0.1, 0.04, 0]} scale={[0.82, 1, 1]}>
        <meshBasicMaterial ref={fallMat2} map={fall} color="#dff8ff" transparent opacity={0.4} toneMapped={false} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {/* glowing pool */}
      <mesh position={[0, 0.03, -0.85]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.7, 20]} />
        <meshBasicMaterial color="#123850" transparent opacity={0.9} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.06, -0.85]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.25, 18]} />
        <meshBasicMaterial color="#5ce8ff" transparent opacity={0.5} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.08, -0.85]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.7, 16]} />
        <meshBasicMaterial color="#d8fbff" transparent opacity={0.35} toneMapped={false} />
      </mesh>
      <group ref={foamSpin} position={[0, 0.14, -0.15]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.7, 16]} />
          <meshBasicMaterial map={foam} transparent opacity={0.8} toneMapped={false} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.35, 0.62, 16]} />
          <meshBasicMaterial color="#e8fbff" transparent opacity={0.45} toneMapped={false} depthWrite={false} />
        </mesh>
      </group>
      <group ref={mist}>
        {[0, 1, 2].map((i) => (
          <sprite key={i} position={[0, 0.3, -0.5]} scale={[0.5, 0.35, 1]}>
            <spriteMaterial map={foam} transparent depthWrite={false} toneMapped={false} color="#d8f8ff" opacity={0.4} />
          </sprite>
        ))}
      </group>
      {[[-1.3, 0.2, -0.1], [1.2, 0.25, -0.3], [-0.8, 0.15, -1.5], [0.9, 0.18, -1.4]].map((p, i) => (
        <mesh key={`r${i}`} position={p as [number, number, number]} scale={[1, 0.55, 0.85]}>
          <icosahedronGeometry args={[0.32, 0]} />
          {lamb("#2a3a48", { kind: "stone", emissive: "#0c2a3a", emit: 0.6 })}
        </mesh>
      ))}
    </group>
  );
}

export function CrystalCave() {
  const ground = useMemo(() => heightAt(CRYSTAL_AT.x, CRYSTAL_AT.z), []);
  const sketch = useMemo(() => kindSketchTex(), []);
  const moss = useMemo(() => mossTex(), []);
  const ducked = useRef(false);
  const root = useRef<THREE.Group>(null);
  const opened = useGame((s) => (s.openedChests ?? []).includes(`pay:${SAPP_CHEST}`));
  const seenCine = useGame((s) => s.quests[SAPP_CINE_QUEST] === 1);

  useEffect(() => () => {
    sketch.dispose();
    moss.dispose();
    if (ducked.current) setMusicDuck(false);
  }, [sketch, moss]);

  useFrame(() => {
    const here = live.realm === CRYSTAL_REALM;
    if (root.current) root.current.visible = here || live.cine?.kind === "sapp";
    if (here || ducked.current) setMusicDuck(here);
    ducked.current = here;
    if (!here || live.realmWarp || live.roomWarp || live.talking || live.cine || live.storyOpen) return;

    const p = worldToCrystal(live.x, live.z);
    if (!seenCine && inChamber(p.x, p.z) && (!live.crystalGate || live.playT > live.crystalGate)) {
      startSapphireCine();
      return;
    }

    const s = sappAt();
    const c = chestAt();
    const d = drawAt();
    const ex = tunnelStart();
    const dS = Math.hypot(live.x - s.x, live.z - s.z);
    const dC = Math.hypot(live.x - c.x, live.z - c.z);
    const dD = Math.hypot(live.x - d.x, live.z - d.z);
    const dE = Math.hypot(live.x - ex.x, live.z - ex.z);

    if (dS < 2.4) live.hint = SAPP_HINT;
    else if (dC < 1.5) live.hint = opened ? "The chest is empty." : CHEST_HINT;
    else if (dD < 1.45) live.hint = DRAW_HINT;
    else if (dE < 1.5) live.hint = EXIT_HINT;

    // Run 228: only take a talk press when something is in reach (do not swallow presses meant for others).
    if (!(dS < 2.5 || dC < 1.6 || dD < 1.55 || dE < 1.6)) return;
    if (!consumeTalkOrSpare()) return;
    if (dS < 2.5) {
      live.banner = SAPP_SLEEP_NOTE;
      live.bannerMs = 2400;
      return;
    }
    if (dC < 1.6) {
      if (!opened) {
        const n = payOnce(SAPP_CHEST, CHEST_COINS);
        if (n > 0) {
          secretFound(SAPP_CHEST);
          revealItem("coin");
          live.banner = CHEST_BANNER;
          live.bannerMs = 2200;
        }
      } else {
        live.banner = "The chest is empty.";
        live.bannerMs = 1400;
      }
      return;
    }
    if (dD < 1.55) {
      secretFound(SAPP_DRAW);
      live.letter = { from: DRAW_FROM, lines: DRAW_LINES };
      live.pendingLetter = true;
      return;
    }
    if (dE < 1.6) exitCrystal();
  });

  const sapp = sappAt();

  return (
    <group ref={root} visible={false} name="crystalCave" position={[CRYSTAL_AT.x, ground, CRYSTAL_AT.z]} userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
      {/* Dark enclosing shells so the Field sky never shows. */}
      <mesh position={[0, 3.2, 2.0]} scale={[1.15, 0.78, 1.28]}>
        <icosahedronGeometry args={[10.4, 1]} />
        <meshLambertMaterial color="#0a1420" side={THREE.BackSide} emissive="#123a52" emissiveIntensity={0.32} />
      </mesh>
      <mesh position={[0, 2.2, (TUNNEL_Z0 + TUNNEL_Z1) / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.55, 1.55, TUNNEL_Z1 - TUNNEL_Z0 + 1.2, 14, 1, true]} />
        <meshLambertMaterial color="#2a1e14" side={THREE.BackSide} emissive="#2a1c10" emissiveIntensity={0.45} />
      </mesh>
      {/* Floors */}
      <mesh position={[0, -0.08, 2.0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[8.4, 24]} />
        {lamb("#1a2a36", { kind: "stone", emissive: "#0c2a3a", emit: 0.55 })}
      </mesh>
      <mesh position={[0, -0.06, (TUNNEL_Z0 + TUNNEL_Z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.5, TUNNEL_Z1 - TUNNEL_Z0 + 1.6]} />
        {lamb("#2a2018", { kind: "dirt", emissive: "#14100a", emit: 0.5 })}
      </mesh>
      {/* Tunnel roots */}
      {[-14.2, -11.6, -9.2, -6.8, -4.8].map((z, i) => (
        <group key={`rt${i}`}>
          <mesh position={[-1.15, 1.15, z]} rotation={[0.2, 0, 0.85 + i * 0.08]}>
            <cylinderGeometry args={[0.07, 0.13, 2.1, 8]} />
            {lamb("#4a3420", { kind: "wood", emissive: "#2a1a0c", emit: 0.5 })}
          </mesh>
          <mesh position={[1.15, 1.05, z + 0.4]} rotation={[0.15, 0, -0.9 - i * 0.05]}>
            <cylinderGeometry args={[0.06, 0.12, 2.0, 8]} />
            {lamb("#5a3a20", { kind: "wood", emissive: "#2a1a0c", emit: 0.5 })}
          </mesh>
        </group>
      ))}
      {/* Glowing moss — flat soft patches on the floor and walls, not pills. */}
      {([
        [-0.7, 0.02, -13.4, -Math.PI / 2, 0, 0.2, 0.7],
        [0.55, 0.02, -11.0, -Math.PI / 2, 0, -0.3, 0.55],
        [-0.4, 0.02, -8.6, -Math.PI / 2, 0, 0.4, 0.65],
        [0.5, 0.02, -6.2, -Math.PI / 2, 0, 0.1, 0.5],
        [-1.28, 0.85, -12.2, 0, Math.PI / 2, 0.3, 0.55],
        [1.28, 1.15, -9.6, 0, -Math.PI / 2, -0.2, 0.6],
        [-1.28, 1.45, -7.2, 0, Math.PI / 2, 0.15, 0.48],
        [1.28, 0.7, -5.4, 0, -Math.PI / 2, 0.4, 0.52],
        [0.15, 2.05, -9.8, Math.PI / 2, 0, 0, 0.45],
      ] as [number, number, number, number, number, number, number][]).map((p, i) => (
        <mesh key={`m${i}`} position={[p[0], p[1], p[2]]} rotation={[p[3], p[4], p[5]]} scale={[p[6], p[6] * 0.75, 1]}>
          <circleGeometry args={[0.42, 12]} />
          <meshBasicMaterial map={moss} color={i % 2 ? "#9dffb0" : "#c8ff90"} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      {/* One warm lantern in the tunnel */}
      <group position={[0, 2.05, -9.4]}>
        <mesh>
          <cylinderGeometry args={[0.03, 0.03, 0.35, 8]} />
          {lamb("#2c2c32", { kind: "metal" })}
        </mesh>
        <mesh position={[0, -0.28, 0]}>
          <coneGeometry args={[0.12, 0.22, 8]} />
          {lamb("#4a3018", { kind: "metal" })}
        </mesh>
        <mesh position={[0, -0.4, 0]}>
          <icosahedronGeometry args={[0.08, 0]} />
          <meshBasicMaterial color="#ffd090" toneMapped={false} />
        </mesh>
      </group>
      <pointLight position={[0, 1.7, -9.4]} color="#ffcc88" intensity={3} distance={9} decay={1.6} />
      <pointLight position={[0.4, 3.0, 3.2]} color="#5ec8e8" intensity={7} distance={18} decay={1.5} />

      {CRYSTALS.map((c, i) => (
        <Crystal key={i} x={c[0]} y={c[1]} z={c[2]} r={c[3]} h={c[4]} tilt={c[5]} color={c[6]} />
      ))}

      <Falls />
      <CaveChest open={opened} />

      {/* Pip's drawing, pinned to the left wall */}
      <group position={[-5.4, 1.35, -0.4]} rotation={[0, Math.PI / 2 + 0.15, 0]}>
        <mesh>
          <planeGeometry args={[0.9, 1.15]} />
          <meshBasicMaterial map={sketch} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, -0.02]}>
          <planeGeometry args={[1.0, 1.25]} />
          {lamb("#4a3018", { kind: "wood" })}
        </mesh>
      </group>

      {/* Sapphire: dedicated baby dragon, curled on the ground like a sleeping puppy. */}
      <group position={[sapp.x - CRYSTAL_AT.x, 0.0, sapp.z - CRYSTAL_AT.z]} rotation={[0, -0.7, 0]}>
        <Sapphire pose="sleep" />
      </group>
    </group>
  );
}
