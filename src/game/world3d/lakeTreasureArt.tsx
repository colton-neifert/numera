import { useHeroLookCtx } from "./heroLookCtx";
/**
 * Run 229: the giant treasure room deep under the lake (Payton), the Shiny Magic Sword's frost on frozen foes,
 * the First Wizard's Staff's slow heal, and the Golden Crown worn on the hero's head.
 * New quest keys only. Far Tower / hero mesh not touched (the crown rides on the head anchor). No box/sphere.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { live } from "./live";
import { useGame } from "../store";
import { sfx } from "../audio";
import { consumeTalkOrSpare } from "../input";
import { revealItem } from "../items";
import { normalMeleeEquipped } from "../weaponWear";
import { secretFound } from "./discovery";
import { setMusicDuck } from "../audio";
import { playerMaxHp } from "../content";
import { beginRealm } from "./realms";
import {
  TREASURE_AT, TREASURE_REALM, ROOM_R, EXIT_LOCAL, EXIT_HINT, TREASURES, CROWN_ON_QUEST,
  worldToRoom, treasureNear, treasurePurse, doorFront, staffTick, type TreasureId,
} from "./lakeTreasure";
import { TREASURE_DOOR } from "./lakeLever";
import { ShinySword, NightfallSword, WizardStaff, GoldCrown, RUPEE_GEO, RUPEE_COLS } from "./treasureModels";
import { fillRed, healRed, keepYellow } from "../kitchen106";

let glow: THREE.CanvasTexture | null = null;
function glowTex() {
  if (glow) return glow;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.4)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  glow = new THREE.CanvasTexture(c);
  return glow;
}

function q(id: string) {
  return (useGame.getState().quests?.[id] ?? 0) as number;
}

function takeTreasure(id: TreasureId) {
  const g = useGame.getState();
  const t = TREASURES.find((x) => x.id === id)!;
  if (q(t.quest) === 1) return;
  g.setQuest(t.quest, 1);
  secretFound(`lake-${id}`);
  if (id === "rupees") {
    const max = treasurePurse(g.coinsMax);
    useGame.setState({ coinsMax: max, coins: max });
    revealItem("treasure", true);
  } else if (id === "shiny" || id === "nightfall") {
    revealItem(id, true);
    if (g.hasSword) {
      normalMeleeEquipped(); // NUM-78: the new sword takes the melee slot from any gear weapon
      live.blade = id;
      g.holdTool("sword");
      live.holding = "sword";
    }
  } else if (id === "staff") {
    revealItem("staff", true);
  } else if (id === "crown") {
    g.setQuest(CROWN_ON_QUEST, 1);
    revealItem("crown", true);
  }
  live.listen = t.line;
}

function Pedestal() {
  const geo = useMemo(() => new THREE.LatheGeometry([
    [0.0, 0.0], [0.62, 0.0], [0.64, 0.12], [0.46, 0.2], [0.36, 0.3], [0.32, 0.78], [0.44, 0.86], [0.5, 0.96], [0.0, 0.96],
  ].map(([x, y]) => new THREE.Vector2(x, y)), 10), []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshLambertMaterial color="#4a5260" emissive="#0c1a2a" emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[0, 0.55, 0.335]}>
        <circleGeometry args={[0.07, 8]} />
        <meshBasicMaterial color="#7ec8ff" toneMapped={false} />
      </mesh>
    </group>
  );
}

function RupeeMound({ taken }: { taken: React.MutableRefObject<boolean> }) {
  const inst = useRef<THREE.InstancedMesh>(null);
  const N = 150;
  const spots = useMemo(() => {
    const out: { x: number; y: number; z: number; ry: number; rz: number; c: string }[] = [];
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N; i++) {
      const r = Math.sqrt(rnd()) * 1.7;
      const a = rnd() * Math.PI * 2;
      const h = Math.max(0, 1.05 * (1 - (r / 1.75) ** 2)) * (0.75 + rnd() * 0.25);
      out.push({ x: Math.cos(a) * r, y: 0.06 + h, z: Math.sin(a) * r * 0.8, ry: rnd() * 6, rz: (rnd() - 0.5) * 1.6, c: RUPEE_COLS[Math.floor(rnd() * RUPEE_COLS.length)]! });
    }
    return out;
  }, []);
  useEffect(() => {
    const m = inst.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    spots.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(0, p.ry, p.rz);
      o.scale.setScalar(1.15);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, col.set(p.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [spots]);
  useFrame(() => {
    const m = inst.current;
    if (!m) return;
    // After you scoop them up, a little scatter stays behind.
    m.count = taken.current ? 22 : N;
  });
  const mound = useMemo(() => new THREE.LatheGeometry([[0, 0.9], [0.6, 0.8], [1.2, 0.5], [1.7, 0.08], [1.8, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 14), []);
  const moundRef = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (moundRef.current) moundRef.current.visible = !taken.current;
  });
  useEffect(() => () => mound.dispose(), [mound]);
  return (
    <group>
      <mesh ref={moundRef} geometry={mound} scale={[1, 1, 0.8]}>
        {/* NUM-129: warm amber mound under the sparkle-star glimmers (was green). */}
        <meshLambertMaterial color="#b8742a" emissive="#4a2a08" emissiveIntensity={0.5} />
      </mesh>
      <instancedMesh ref={inst} args={[RUPEE_GEO, undefined, N]} castShadow>
        <meshLambertMaterial emissive="#202020" emissiveIntensity={0.6} />
      </instancedMesh>
    </group>
  );
}

function BigChest() {
  const body = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.75, 0);
    s.lineTo(0.75, 0);
    s.lineTo(0.75, 0.62);
    s.lineTo(-0.75, 0.62);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
    g.translate(0, 0, -0.4);
    return g;
  }, []);
  const lid = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.4, 0.4, 1.56, 12, 1, false, 0, Math.PI);
    g.rotateZ(Math.PI / 2);
    return g;
  }, []);
  useEffect(() => () => { body.dispose(); lid.dispose(); }, [body, lid]);
  return (
    <group>
      <mesh geometry={body} castShadow receiveShadow>
        <meshLambertMaterial color="#6a4220" />
      </mesh>
      {[-0.55, 0, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.31, 0.44]}>
          <cylinderGeometry args={[0.035, 0.035, 0.66, 5]} />
          <meshLambertMaterial color="#c9a227" emissive="#4a3008" emissiveIntensity={0.4} />
        </mesh>
      ))}
      {/* Lid flung open, leaning back. */}
      <group position={[0, 0.62, -0.4]} rotation={[-1.9, 0, 0]}>
        <mesh geometry={lid} position={[0, 0, 0.4]} castShadow>
          <meshLambertMaterial color="#7a4c26" side={THREE.DoubleSide} />
        </mesh>
      </group>
      <mesh position={[0, 0.66, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.4, 0.72]} />
        <meshBasicMaterial color="#ffd860" toneMapped={false} />
      </mesh>
    </group>
  );
}

function Pillar({ a }: { a: number }) {
  const r = ROOM_R - 0.2;
  return (
    <group position={[Math.sin(a) * r, 0, Math.cos(a) * r]}>
      <mesh position={[0, 2.4, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.5, 4.8, 8]} />
        <meshLambertMaterial color="#3a4250" emissive="#0a1420" emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[0, 1.6, 0]}>
        <torusGeometry args={[0.47, 0.03, 4, 12]} />
        <meshBasicMaterial color="#7ec8ff" toneMapped={false} />
      </mesh>
      <mesh position={[0, 3.2, 0]}>
        <torusGeometry args={[0.44, 0.025, 4, 12]} />
        <meshBasicMaterial color="#5aa8e0" toneMapped={false} />
      </mesh>
    </group>
  );
}

export function TreasureRoom() {
  const root = useRef<THREE.Group>(null);
  const ground = useMemo(() => heightAt(TREASURE_AT.x, TREASURE_AT.z), []);
  const items = useRef<(THREE.Group | null)[]>([]);
  const rupeesTaken = useRef(false);
  const ducked = useRef(false);
  // Run 232: hold the last hint for a moment so it does not blink at the edge of a treasure's reach.
  const hintHold = useRef({ text: "", t: 0 });
  useFrame(({ clock }, dt) => {
    const here = live.realm === TREASURE_REALM;
    if (root.current) root.current.visible = here;
    if (here || ducked.current) setMusicDuck(here);
    ducked.current = here;
    if (!here) return;
    const t = clock.elapsedTime;
    rupeesTaken.current = q("treasureRupees") === 1;
    TREASURES.forEach((tr, i) => {
      const g = items.current[i];
      if (!g || tr.id === "rupees") return;
      g.visible = q(tr.quest) !== 1;
      g.position.y = 1.35 + Math.sin(t * 1.4 + i) * 0.06;
      g.rotation.y = t * 0.6 + i;
    });
    if (live.realmWarp || live.roomWarp || live.talking || live.cine || live.storyOpen || live.getItem) return;
    const p = worldToRoom(live.x, live.z);
    const dExit = Math.hypot(p.x - EXIT_LOCAL.x, p.z - EXIT_LOCAL.z);
    if (dExit < 0.9) {
      const out = doorFront(1.7);
      beginRealm("surface", "", out.x, out.z, TREASURE_DOOR.yaw + Math.PI);
      return;
    }
    const near = treasureNear(p.x, p.z);
    const open = near && q(near.quest) !== 1 ? near : null;
    const hh = hintHold.current;
    const want = open ? open.hint : dExit < 2.4 ? EXIT_HINT : "";
    if (want) { hh.text = want; hh.t = 0.3; } else if (hh.t > 0) hh.t -= dt;
    if (want) live.hint = want;
    else if (hh.t > 0 && hh.text) live.hint = hh.text;
    if (!open) return;
    if (!consumeTalkOrSpare()) return;
    takeTreasure(open.id);
  });
  const tex = glowTex();
  const stairs = Array.from({ length: 6 }, (_, i) => i);
  return (
    <group ref={root} visible={false} name="treasureRoom" position={[TREASURE_AT.x, ground, TREASURE_AT.z]} userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
      {/* Dark stone dome so the Field sky never shows. */}
      <mesh position={[0, 2.2, 0]} scale={[1, 0.62, 1]}>
        <icosahedronGeometry args={[ROOM_R + 2.4, 2]} />
        <meshLambertMaterial color="#1a2638" side={THREE.BackSide} emissive="#16304c" emissiveIntensity={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <circleGeometry args={[ROOM_R + 0.6, 32]} />
        <meshLambertMaterial color="#3a4048" emissive="#0a121c" emissiveIntensity={0.5} />
      </mesh>
      {/* Glowing rune ring inlaid in the floor. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -0.6]}>
        <ringGeometry args={[3.9, 4.05, 48]} />
        <meshBasicMaterial color="#7ec8ff" toneMapped={false} transparent opacity={0.75} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -0.6]}>
        <ringGeometry args={[2.0, 2.08, 40]} />
        <meshBasicMaterial color="#5aa8e0" toneMapped={false} transparent opacity={0.6} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => <Pillar key={i} a={(i / 10) * Math.PI * 2 + Math.PI / 10} />)}
      {/* Stairs up and out at +Z. */}
      {stairs.map((i) => (
        <mesh key={`s${i}`} position={[0, 0.12 + i * 0.22, 6.0 + i * 0.32]} receiveShadow>
          <cylinderGeometry args={[1.25, 1.25, 0.24, 6]} />
          <meshLambertMaterial color={i % 2 ? "#4a505a" : "#424852"} />
        </mesh>
      ))}
      <mesh position={[0, 1.9, 8.1]}>
        <circleGeometry args={[1.2, 16]} />
        <meshBasicMaterial color="#c8e4ff" transparent opacity={0.35} toneMapped={false} depthWrite={false} />
      </mesh>
      {/* The giant treasure: rupee mountain and a big open chest behind it. */}
      <group position={[0, 0, -4.9]}>
        <RupeeMound taken={rupeesTaken} />
        <group position={[0, 0, -1.5]}>
          <BigChest />
        </group>
        <sprite position={[0, 1.3, 0]} scale={[4.2, 3.0, 1]}>
          <spriteMaterial map={tex} color="#ffe080" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </sprite>
      </group>
      {TREASURES.filter((t) => t.id !== "rupees").map((tr) => {
        const i = TREASURES.indexOf(tr);
        return (
          <group key={tr.id} position={[tr.x, 0, tr.z]} rotation={[0, Math.atan2(-tr.x, -tr.z) + Math.PI, 0]}>
            <Pedestal />
            <group ref={(el) => { items.current[i] = el; }} position={[0, 1.35, 0]}>
              {tr.id === "shiny" ? (
                <group rotation={[Math.PI, 0, 0]} scale={1.3}><ShinySword /></group>
              ) : tr.id === "nightfall" ? (
                <group rotation={[Math.PI, 0, 0]} scale={1.15} position={[0, 0.1, 0]}><NightfallSword /></group>
              ) : tr.id === "staff" ? (
                <group position={[0, -0.45, 0]} scale={0.8}><WizardStaff /></group>
              ) : (
                <group scale={1.8} position={[0, -0.1, 0]}><GoldCrown /></group>
              )}
            </group>
            <sprite position={[0, 1.4, 0]} scale={[1.6, 1.6, 1]}>
              <spriteMaterial map={tex} color={tr.id === "nightfall" ? "#a070ff" : tr.id === "staff" ? "#b8f08a" : tr.id === "crown" ? "#ffd860" : "#9fd8ff"} transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </sprite>
          </group>
        );
      })}
      {/* A few glowing lake crystals and drips. */}
      {[[-5.6, -3.6, 1.2], [5.8, -3.2, 1.0], [-6.2, 2.4, 0.8], [6.1, 2.8, 0.9], [-2.6, -6.6, 0.9], [2.8, -6.5, 1.1]].map(([x, z, s], i) => (
        <mesh key={`c${i}`} position={[x, 0.5 * s, z]} rotation={[0.15, i, 0.2]} scale={[0.5 * s, 1.4 * s, 0.5 * s]}>
          <octahedronGeometry args={[0.6, 0]} />
          <meshLambertMaterial color="#5ec8f0" emissive="#2a88c0" emissiveIntensity={0.8} transparent opacity={0.88} />
        </mesh>
      ))}
      <pointLight position={[0, 3.6, -3.2]} color="#ffe2a0" intensity={8} distance={16} decay={1.4} />
      <pointLight position={[0, 4.2, 3.0]} color="#7ec8ff" intensity={6} distance={16} decay={1.4} />
      {/* Run 233: fill so the stair side and back pillars are not a black void. */}
      <pointLight position={[0, 3.4, 5.5]} color="#9fd0ff" intensity={5} distance={12} decay={1.4} />
      <pointLight position={[0, 5, 0.5]} color="#b8d8ff" intensity={3} distance={18} decay={1.2} />
    </group>
  );
}

/** Icy shells on foes the Shiny Magic Sword has frozen (pool of 8, follows live.foeTrack). */
export function FrozenFoes() {
  const pool = useRef<(THREE.Group | null)[]>([]);
  const shell = useMemo(() => new THREE.IcosahedronGeometry(0.75, 1), []);
  useEffect(() => () => shell.dispose(), [shell]);
  useFrame(() => {
    let n = 0;
    const now = live.playT;
    for (const [id, until] of Object.entries(live.foeFreeze)) {
      if (until <= now) {
        delete live.foeFreeze[id];
        continue;
      }
      const p = live.foeTrack[id] ?? live.bossTrack[id];
      const g = pool.current[n];
      if (!p || !g) continue;
      g.visible = true;
      g.position.set(p.x, heightAt(p.x, p.z) + 0.55, p.z);
      const left = Math.min(1, (until - now) / 0.4);
      g.scale.setScalar(0.6 + 0.4 * left);
      n++;
    }
    for (let i = n; i < pool.current.length; i++) {
      const g = pool.current[i];
      if (g) g.visible = false;
    }
  });
  return (
    <group userData={{ noCull: true, noCamHit: true }}>
      {Array.from({ length: 8 }, (_, i) => (
        <group key={i} ref={(el) => { pool.current[i] = el; }} visible={false}>
          <mesh geometry={shell} scale={[1, 1.15, 1]}>
            <meshLambertMaterial color="#c8ecff" emissive="#6ab8e8" emissiveIntensity={0.5} transparent opacity={0.42} depthWrite={false} />
          </mesh>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} position={[Math.cos(k * 1.6) * 0.55, 0.3 + (k % 2) * 0.3, Math.sin(k * 1.6) * 0.55]} rotation={[0.3, k, 0.5]}>
              <coneGeometry args={[0.09, 0.32, 4]} />
              <meshLambertMaterial color="#eaf8ff" emissive="#9fd8ff" emissiveIntensity={0.6} transparent opacity={0.8} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/** First Wizard's Staff: once it is in your pack it slowly heals you, anywhere. */
export function StaffHeal() {
  const acc = useRef(0);
  useFrame((_, dt) => {
    const g = useGame.getState();
    if ((g.quests?.treasureStaff ?? 0) !== 1) return;
    if (live.paused || live.passedOut) return;
    const max = playerMaxHp(g.xp, g.outfit, g.heartsExtra ?? 0);
    if (g.hp >= max) {
      acc.current = 0;
      return;
    }
    const r = staffTick(acc.current, Math.min(dt, 0.1));
    acc.current = r.acc;
    if (r.heal > 0) useGame.setState({ hp: healRed(g.hp, max, r.heal) });
  });
  return null;
}

/** The Golden Crown on the hero's head anchor while it is worn (Backpack: Use to put on / take off). */
export function HeroCrown() {
  const ctx = useHeroLookCtx();
  const plainLook = Boolean(ctx?.plainLook);
  const questsRef = useRef(ctx?.questsOverride);
  questsRef.current = ctx?.questsOverride;
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current) return;
    if (plainLook) { g.current.visible = false; return; }
    const q = questsRef.current !== undefined ? questsRef.current : useGame.getState().quests;
    g.current.visible = (q?.[CROWN_ON_QUEST] ?? 0) === 1 && (q?.treasureCrown ?? 0) === 1;
  });
  return (
    <group ref={g} name="heroCrown" visible={false} position={[0, CROWN_POS.y, CROWN_POS.z]} rotation={[CROWN_POS.tilt, 0, 0]}>
      <GoldCrown r={CROWN_POS.r} />
    </group>
  );
}
/** Tuned on the authored hero's head anchor (see screenshots/run229). */
export const CROWN_POS = { y: 0.36, z: -0.01, tilt: -0.12, r: 0.17 };
