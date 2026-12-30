import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame, shieldFacing } from "../store";
import { sfx } from "../audio";
import { revealItem } from "../items";
import { enemiesOn } from "../foesSwitch";
import { PeaceClear } from "./peaceClear";
import { gentleHurt } from "../relics";
import { dramaSlowmo } from "./combatFeel557";
import { live } from "./live";
import { FREEZE_S } from "./lakeTreasure";
import { lamb } from "./mats";
import { puffAt } from "./fx";
import { buildWolfGeo, type PartGeo } from "./ashmawModel";
import {
  ARENA,
  BODY_R,
  BRIDGE_HALF,
  HURT,
  ISLE_R,
  MAX_HP,
  PHASE2_HP,
  PILLARS,
  PILLAR_R,
  QUEST,
  RING_OUT,
  TIMES,
  ashmawGone,
  clampWolf,
  distArena,
  inBreath,
  inLavaRing,
  mouthCatch,
  onIsland,
  pillarBlocks,
  PHASE2_SEQ,
  RAIN,
  SLAM,
  rainSpots,
  slamHits,
  slamRadius,
} from "./ashmawRules";

/**
 * Brief 20 phase 7: ASHMAW, THE CINDER WOLF, in the Cinder Pit's last room. Sleeps curled on the island until you
 * step onto it, then: prowl (circles, always facing you, growling), pounce (crouch + cracks flare 1 s, leaps at
 * where you stood; a pillar under him crumbles), fire breath (rears, mouth glows 0.8 s, sweeping cone: raise the
 * shield or hide behind a pillar). The weak spot: a bomb thrown into the open mouth swallows the fire, he falls over
 * and the core on his back can be hit with the sword (Run 177 backup: without bombs, a sling seed or bow arrow into
 * the open mouth also stuns). At half health the mane turns blue-white and he speeds up.
 * Bloodless defeat: the cracks go dark, he crumbles into cooling rock and ash; a heart container; the Fire Jewel.
 * Leave the room mid-fight and he is back asleep at full health when you return.
 */
type St = "core" | "sleep" | "wake" | "prowl" | "crouch" | "pounce" | "land" | "rear" | "breath" | "stun" | "getup" | "slamTell" | "slamRing" | "howl" | "crumble" | "gone";

export const ashStats = { swallows: 0, hits: 0, clanks: 0, breathHits: 0, pounceHits: 0, lava: 0, pillarsDown: 0, slams: 0, ringHits: 0, howls: 0, embers: 0, emberHits: 0 };
const brain = {
  st: "sleep" as St,
  t: 0,
  hp: MAX_HP,
  x: ARENA.x,
  z: ARENA.z - 2,
  y: 0,
  yaw: Math.PI,
  ang: 0,
  dur: 2.6,
  next: "breath" as "breath" | "pounce",
  from: { x: 0, z: 0 },
  to: { x: 0, z: 0 },
  aim: 0,
  pillars: [true, true, true, true],
  hitLatch: false,
  hurtCool: 0,
  told: {} as Record<string, boolean>,
  walk: 0,
  dbg: null as null | Record<string, number | boolean>,
  /** phase 2 */
  seq: 0,
  slam: false,
  ringHit: false,
  rain: [] as { x: number; z: number; at: number; done: boolean }[],
  rainT: 0,
};
export type AshBrain = typeof brain;
if (typeof window !== "undefined") (window as unknown as { __ashmaw?: unknown }).__ashmaw = { brain, ashStats, ARENA, PILLARS, set: (st: St, t = 0) => ((brain.st = st), (brain.t = t)) };

function resetBrain() {
  brain.st = "sleep";
  brain.t = 0;
  brain.hp = MAX_HP;
  brain.x = ARENA.x;
  brain.z = ARENA.z - 2;
  brain.y = 0;
  brain.yaw = Math.PI * 0.25;
  brain.next = "breath";
  brain.pillars = [true, true, true, true];
  brain.hurtCool = 0;
  brain.seq = 0;
  brain.slam = false;
  brain.rain = [];
}

const ease = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));

function Part({ geo, rock, glow, flame }: { geo: PartGeo; rock: React.ReactNode; glow: THREE.Material; flame: THREE.Material }) {
  return (
    <>
      {geo.rock ? <mesh geometry={geo.rock}>{rock}</mesh> : null}
      {geo.glow ? <mesh geometry={geo.glow} material={glow} /> : null}
      {geo.flame ? <mesh geometry={geo.flame} material={flame} renderOrder={2} /> : null}
    </>
  );
}

/** The island, lava ring, bridge and pillars (merged, unlit glow, no lights). */
function ArenaDress({ pillarsRef }: { pillarsRef: React.MutableRefObject<(THREE.Group | null)[]> }) {
  const lavaMat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true }), []);
  const geo = useMemo(() => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647), (seed - 1) / 2147483646);
    const ring = new THREE.RingGeometry(ISLE_R - 0.2, RING_OUT + 0.3, 72, 4);
    const p = ring.attributes.position as THREE.BufferAttribute;
    const c = new Float32Array(p.count * 3);
    const col = new THREE.Color();
    const hot = ["#ff4a08", "#ff7a18", "#ffb030", "#c02804"];
    for (let i = 0; i < p.count; i++) {
      col.set(hot[Math.floor(rnd() * hot.length)]!);
      c.set([col.r, col.g, col.b], i * 3);
    }
    ring.setAttribute("color", new THREE.BufferAttribute(c, 3));
    ring.rotateX(-Math.PI / 2);
    const isle = new THREE.CircleGeometry(ISLE_R, 56);
    isle.rotateX(-Math.PI / 2);
    const rocks: THREE.BufferGeometry[] = [];
    const m4 = new THREE.Matrix4();
    const rockAt = (x: number, y: number, z: number, r: number, sy = 0.7) => {
      const g = new THREE.IcosahedronGeometry(r, 0).toNonIndexed();
      g.deleteAttribute("uv");
      g.deleteAttribute("normal");
      m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3)), new THREE.Vector3(1, sy, 1));
      g.applyMatrix4(m4);
      rocks.push(g);
    };
    for (const rad of [ISLE_R, RING_OUT]) {
      const n = rad === ISLE_R ? 46 : 58;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.06;
        const x = Math.sin(a) * (rad + (rnd() - 0.5) * 0.4);
        const z = Math.cos(a) * (rad + (rnd() - 0.5) * 0.4);
        if (Math.abs(x) < BRIDGE_HALF + 0.3 && z > 0) continue;
        rockAt(x, 0.05, z, 0.45 + rnd() * 0.5);
      }
    }
    const rimGeo = mergeList(rocks);
    // a pillar: five big stacked chunks, ~9 m tall
    const pillar = () => {
      const l: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 6; k++) {
        const g = new THREE.IcosahedronGeometry(1.35 + rnd() * 0.5, 0).toNonIndexed();
        g.deleteAttribute("uv");
        g.deleteAttribute("normal");
        m4.compose(new THREE.Vector3((rnd() - 0.5) * 0.5, 0.9 + k * 1.6, (rnd() - 0.5) * 0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, 0)), new THREE.Vector3(1, 1.25, 1));
        g.applyMatrix4(m4);
        l.push(g);
      }
      return mergeList(l);
    };
    const rubble = () => {
      const l: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 6; k++) {
        const g = new THREE.IcosahedronGeometry(0.6 + rnd() * 0.5, 0).toNonIndexed();
        g.deleteAttribute("uv");
        g.deleteAttribute("normal");
        m4.compose(new THREE.Vector3((rnd() - 0.5) * 3, 0.25, (rnd() - 0.5) * 3), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, 0)), new THREE.Vector3(1, 0.6, 1));
        g.applyMatrix4(m4);
        l.push(g);
      }
      return mergeList(l);
    };
    const len = RING_OUT - ISLE_R + 1.6;
    const bridge = new THREE.BoxGeometry(BRIDGE_HALF * 2, 0.16, len);
    bridge.translate(0, 0.0, (ISLE_R + RING_OUT) / 2);
    return { ring, isle, rimGeo, pillars: PILLARS.map(pillar), rubble: PILLARS.map(rubble), bridge };
  }, []);
  useEffect(() => () => {
    lavaMat.dispose();
  }, [lavaMat]);
  useFrame(() => {
    const k = 0.85 + Math.sin(live.playT * 1.7) * 0.12;
    lavaMat.color.setRGB(k, k, k);
  });
  return (
    <group position={[ARENA.x, 0, ARENA.z]}>
      <mesh geometry={geo.ring} position={[0, 0.03, 0]} material={lavaMat} />
      <mesh geometry={geo.isle} position={[0, 0.06, 0]} receiveShadow>
        <meshLambertMaterial color="#4a382e" emissive="#2a0e04" emissiveIntensity={0.35} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} />
      </mesh>
      {geo.rimGeo ? <mesh geometry={geo.rimGeo}>{lamb("#3a2a22", { kind: "stone", flat: true })}</mesh> : null}
      <mesh geometry={geo.bridge} position={[0, 0.02, 0]}>{lamb("#5a4638", { kind: "stone" })}</mesh>
      {PILLARS.map((p, i) => (
        <group key={i} position={[p.x - ARENA.x, 0, p.z - ARENA.z]}>
          <group ref={(g) => { pillarsRef.current[i] = g; }}>
            {geo.pillars[i] ? <mesh geometry={geo.pillars[i]!}>{lamb("#3e2e26", { kind: "stone", flat: true })}</mesh> : null}
          </group>
          {geo.rubble[i] ? <mesh geometry={geo.rubble[i]!} name={`ash-rubble-${i}`} visible={false}>{lamb("#3a2a22", { kind: "stone", flat: true })}</mesh> : null}
        </group>
      ))}
    </group>
  );
}

function mergeList(l: THREE.BufferGeometry[]) {
  if (!l.length) return null;
  const pos: number[] = [];
  for (const g of l) {
    const a = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) pos.push(a.getX(i), a.getY(i), a.getZ(i));
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.computeVertexNormals();
  return out;
}

export function Ashmaw() {
  const gone = useGame((s) => ashmawGone(s.quests, s.gems.ruby, s.worldsCleared.includes("crater")));
  const pillarsRef = useRef<(THREE.Group | null)[]>([]);
  return (
    <group>
      <ArenaDress pillarsRef={pillarsRef} />
      {gone ? <AshPile /> : enemiesOn() ? <Wolf pillarsRef={pillarsRef} /> : (
        <PeaceClear quest={QUEST} heart="ashmaw" inArena={(x, z) => onIsland(x, z)} hint="The island is quiet. Look: the Fire Jewel!" />
      )}
      {gone ? <LiftStone /> : null}
    </group>
  );
}

/** Brief 20 phase 7d: the round floor stone under the jewel; it rises as a lift when you take the jewel. */
function LiftStone() {
  const g = useRef<THREE.Group>(null);
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ff8a2a", side: THREE.DoubleSide }), []);
  useEffect(() => () => glow.dispose(), [glow]);
  useFrame(() => {
    if (!g.current) return;
    const lift = live.liftUp;
    g.current.position.y = lift ? Math.min(4.5, lift.t * 1.6) : 0;
    const k = lift ? 1 + Math.sin(live.playT * 12) * 0.3 : 0.55 + Math.sin(live.playT * 2) * 0.15;
    glow.color.setRGB(k, 0.54 * k, 0.16 * k);
  });
  return (
    <group ref={g} position={[ARENA.x, 0, ARENA.z]}>
      <mesh position={[0, -0.12, 0]}>
        <cylinderGeometry args={[1.7, 1.55, 0.44, 20]} />
        {lamb("#6a5444", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0.105, 0]} rotation={[-Math.PI / 2, 0, 0]} material={glow}>
        <ringGeometry args={[1.25, 1.4, 32]} />
      </mesh>
    </group>
  );
}

/** After the fight (and on old saves): the cooled rock pile where he fell. */
function AshPile() {
  const geo = useMemo(() => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 16807) % 2147483647), (seed - 1) / 2147483646);
    const l: THREE.BufferGeometry[] = [];
    const m4 = new THREE.Matrix4();
    for (let k = 0; k < 16; k++) {
      const g = new THREE.IcosahedronGeometry(0.4 + rnd() * 0.6, 0).toNonIndexed();
      g.deleteAttribute("uv");
      g.deleteAttribute("normal");
      const a = rnd() * 6.28;
      const r = rnd() * 2.6;
      m4.compose(new THREE.Vector3(Math.sin(a) * r, 0.2, Math.cos(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, 0)), new THREE.Vector3(1, 0.55, 1));
      g.applyMatrix4(m4);
      l.push(g);
    }
    return mergeList(l);
  }, []);
  return geo ? (
    <mesh geometry={geo} position={[ARENA.x + 3.5, 0, ARENA.z - 4]}>{lamb("#4a4440", { kind: "stone", flat: true })}</mesh>
  ) : null;
}

function Wolf({ pillarsRef }: { pillarsRef: React.MutableRefObject<(THREE.Group | null)[]> }) {
  const geo = useMemo(buildWolfGeo, []);
  const mats = useMemo(
    () => ({
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      flame: new THREE.MeshBasicMaterial({ vertexColors: true, color: "#ff8a2a", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      core: new THREE.MeshBasicMaterial({ color: "#ffd050" }),
      ring: new THREE.MeshBasicMaterial({ color: "#ff8a2a", transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      // the ember-rain warning: a glowing red circle on the dark floor (a plain shadow vanished on the basalt)
      shadow: new THREE.MeshBasicMaterial({ color: "#ff3a10", transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      glow2: new THREE.MeshBasicMaterial({ color: "#ffb040" }),
      breath: new THREE.MeshBasicMaterial({ vertexColors: true, color: "#ff9a30", transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    }),
    [],
  );
  const breathGeo = useMemo(() => {
    const g = new THREE.ConeGeometry(2.6, 9, 12, 6, true);
    // bright white-yellow at the mouth, fading to dim red at the far end (additive, so dim = see-through)
    const pa = g.attributes.position as THREE.BufferAttribute;
    const cc = new Float32Array(pa.count * 3);
    const c0 = new THREE.Color("#fff4c0");
    const c1 = new THREE.Color("#5a0e00");
    const cx = new THREE.Color();
    for (let i = 0; i < pa.count; i++) {
      const k = (4.5 - pa.getY(i)) / 9; // 0 at the tip (mouth), 1 at the open end
      cx.copy(c0).lerp(c1, Math.pow(k, 0.7));
      cc.set([cx.r, cx.g, cx.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(cc, 3));
    g.translate(0, -4.5, 0);
    g.rotateX(-Math.PI / 2); // tip at the mouth, opening forward (+z)
    return g;
  }, []);
  const ringGeo = useMemo(() => {
    // unit-radius crack band, lying flat (scaled to the ring's radius each frame)
    const g = new THREE.RingGeometry(0.9, 1.0, 72, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const shadowGeo = useMemo(() => {
    const g = new THREE.CircleGeometry(RAIN.hitR, 20);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const emberGeo = useMemo(() => new THREE.IcosahedronGeometry(0.45, 0), []);
  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
      breathGeo.dispose();
      ringGeo.dispose();
      shadowGeo.dispose();
      emberGeo.dispose();
      for (const p of [geo.body, geo.head, geo.jaw, ...geo.legs]) [p.rock, p.glow, p.flame].forEach((g) => g?.dispose());
      geo.core.dispose();
    },
    [mats, geo, breathGeo, ringGeo, shadowGeo, emberGeo],
  );
  const ringRef = useRef<THREE.Mesh>(null);
  const shadowRefs = useRef<(THREE.Mesh | null)[]>([]);
  const emberRefs = useRef<(THREE.Mesh | null)[]>([]);
  const root = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const jaw = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const mouth = useRef<THREE.Object3D>(null);
  const core = useRef<THREE.Mesh>(null);
  const breath = useRef<THREE.Mesh>(null);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const safe = useRef({ x: ARENA.x, z: ARENA.z + RING_OUT + 2 });
  const awayRef = useRef(true);
  useEffect(() => {
    resetBrain();
  }, []);
  // a faint warm glow from the magma under the plates, so the rock reads in the dark cave
  const rock = lamb("#ffffff", { kind: "stone", vertexColors: true, flat: true, emissive: "#3a1206", emit: 0.45 });

  useFrame(({ scene }, raw) => {
    const dt = Math.min(0.05, raw);
    const b = brain;
    const g = useGame.getState();
    const dHero = Math.hypot(live.x - b.x, live.z - b.z);
    const heroArena = distArena(live.x, live.z);
    const near = heroArena < RING_OUT + 14;
    // leave the room mid-fight: back asleep, full health, pillars stand again
    if (!near) {
      if (!awayRef.current && b.st !== "crumble" && b.st !== "gone") {
        resetBrain();
        pillarsRef.current.forEach((p, i) => {
          if (p) p.visible = true;
          const r = scene.getObjectByName(`ash-rubble-${i}`);
          if (r) r.visible = false;
        });
      }
      awayRef.current = true;
      delete live.bossTrack["ashmaw-boss"];
      if (root.current) root.current.visible = false;
      return;
    }
    awayRef.current = false;
    if (root.current) root.current.visible = true;
    // Run 264: the Time Freezer / Shiny Sword hold this boss too.
    if (b.st !== "sleep" && (b.st as string) !== "defeat" && (b.st as string) !== "gone" && (b.st as string) !== "crumble") live.bossTrack["ashmaw-boss"] = { x: b.x, z: b.z };
    else delete live.bossTrack["ashmaw-boss"];
    const frozen = (live.foeFreeze["ashmaw-boss"] ?? -9) > live.playT || live.paused || Boolean(live.story) || Boolean(live.talking) || Boolean(live.roomWarp);
    if (frozen) return;
    b.t += dt;
    b.hurtCool = Math.max(0, b.hurtCool - dt);
    const p2 = b.hp <= PHASE2_HP;
    const fast = p2 ? 1.3 : 1;
    const fighting = b.st !== "sleep" && b.st !== "crumble" && b.st !== "gone";

    // --- hero vs the arena: lava ring pops you back, pillars and his body are solid
    if (inLavaRing(live.x, live.z) && live.y < 0.35) {
      const hp = gentleHurt(g.hp, 4);
      if (hp !== g.hp) useGame.setState({ hp });
      ashStats.lava++;
      live.heroFlash = 1;
      sfx.sizzle();
      puffAt(live.x, live.z, 0.3, false);
      live.x = safe.current.x;
      live.z = safe.current.z;
      live.speed = 0;
      live.hint = "Ouch! Lava! Keep out of it.";
    } else if (live.grounded && !inLavaRing(live.x, live.z) && Math.abs(distArena(live.x, live.z) - (ISLE_R + RING_OUT) / 2) > (RING_OUT - ISLE_R) / 2 + 0.8) {
      safe.current.x = live.x;
      safe.current.z = live.z;
    }
    PILLARS.forEach((p, i) => {
      if (!b.pillars[i]) return;
      const dx = live.x - p.x;
      const dz = live.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < PILLAR_R + 0.35 && d > 1e-4) {
        live.x = p.x + (dx / d) * (PILLAR_R + 0.35);
        live.z = p.z + (dz / d) * (PILLAR_R + 0.35);
      }
    });
    if (b.st !== "pounce" && b.st !== "crumble" && b.st !== "gone" && dHero < BODY_R + 0.4 && dHero > 1e-4) {
      live.x = b.x + ((live.x - b.x) / dHero) * (BODY_R + 0.4);
      live.z = b.z + ((live.z - b.z) / dHero) * (BODY_R + 0.4);
    }

    const faceHero = (rate: number) => {
      const want = Math.atan2(live.x - b.x, live.z - b.z);
      let d = want - b.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      b.yaw += d * Math.min(1, dt * rate);
    };
    const hurtHero = (n: number, raw: boolean) => {
      if (b.hurtCool > 0) return false;
      b.hurtCool = 1.0;
      const blocked = !raw && shieldFacing(b.x, b.z) && g.hasShield;
      g.hurtField(n, raw, { x: b.x, z: b.z });
      if (blocked) {
        live.shieldFire = Math.max(live.shieldFire, 0.001);
        sfx.block();
      }
      return !blocked;
    };

    // --- the brain
    switch (b.st) {
      case "sleep":
        if (onIsland(live.x, live.z) || (heroArena < ISLE_R + 1.5 && Math.abs(live.x - ARENA.x) < BRIDGE_HALF)) {
          b.st = "wake";
          b.t = 0;
          sfx.bossRoar();
          live.bossTitle = "Ashmaw, the Cinder Wolf";
          live.bossTitleT = 2.6;
          live.trauma = Math.min(1, live.trauma + 0.4);
        }
        break;
      case "wake":
        faceHero(3);
        if (b.t > 1.8) {
          b.st = "prowl";
          b.t = 0;
          b.dur = 2.4;
          b.ang = Math.atan2(b.x - ARENA.x, b.z - ARENA.z);
          if (!b.told.intro) {
            b.told.intro = true;
            live.hint = "Ashmaw! Watch his mouth when he breathes fire...";
          }
        }
        break;
      case "prowl": {
        b.ang += dt * 0.42 * fast * (Math.sin(b.t * 0.3) > -0.6 ? 1 : -1);
        const tgt = clampWolf({ x: ARENA.x + Math.sin(b.ang) * 7, z: ARENA.z + Math.cos(b.ang) * 7 });
        const dx = tgt.x - b.x;
        const dz = tgt.z - b.z;
        const d = Math.hypot(dx, dz);
        const step = Math.min(d, dt * 4.2 * fast);
        if (d > 1e-3) {
          b.x += (dx / d) * step;
          b.z += (dz / d) * step;
        }
        b.walk += step;
        faceHero(4);
        if (Math.floor(b.t * 0.7) !== Math.floor((b.t - dt) * 0.7)) sfx.growl();
        if (b.t > b.dur / fast && p2) {
          // phase 2: the lava slam and the ember rain join in
          b.t = 0;
          const mv = PHASE2_SEQ[b.seq++ % PHASE2_SEQ.length]!;
          if (mv === "slam") {
            b.st = "crouch";
            b.slam = true;
          } else if (mv === "howl") {
            b.st = "howl";
            ashStats.howls++;
            sfx.bossRoar();
          } else if (mv === "pounce") b.st = "crouch";
          else {
            b.st = "rear";
            b.aim = Math.atan2(live.x - b.x, live.z - b.z);
          }
        } else if (b.t > b.dur / fast) {
          b.t = 0;
          if (b.next === "pounce") {
            b.st = "crouch";
            b.next = "breath";
          } else {
            b.st = "rear";
            b.next = Math.random() < 0.35 ? "breath" : "pounce";
            b.aim = Math.atan2(live.x - b.x, live.z - b.z);
          }
        }
        break;
      }
      case "crouch":
        faceHero(6);
        if (b.t > TIMES.crouch / fast) {
          b.st = "pounce";
          b.t = 0;
          b.from = { x: b.x, z: b.z };
          b.to = b.slam ? { x: ARENA.x, z: ARENA.z } : clampWolf({ x: live.x, z: live.z });
          sfx.growl();
        }
        break;
      case "pounce": {
        const u = clamp01(b.t / TIMES.pounce);
        b.x = b.from.x + (b.to.x - b.from.x) * ease(u);
        b.z = b.from.z + (b.to.z - b.from.z) * ease(u);
        b.y = Math.sin(u * Math.PI) * 3.4;
        if (u >= 1) {
          b.y = 0;
          b.st = "land";
          b.t = 0;
          sfx.thud();
          puffAt(b.x, b.z, 0.3, true);
          live.trauma = Math.min(1, live.trauma + 0.45);
          if (Math.hypot(live.x - b.x, live.z - b.z) < 3.3 && live.y < 1.2 && hurtHero(HURT.pounce, true)) ashStats.pounceHits++;
          PILLARS.forEach((p, i) => {
            if (!b.pillars[i] || Math.hypot(p.x - b.x, p.z - b.z) > 3.4) return;
            b.pillars[i] = false;
            ashStats.pillarsDown++;
            const pg = pillarsRef.current[i];
            if (pg) pg.visible = false;
            const r = scene.getObjectByName(`ash-rubble-${i}`);
            if (r) r.visible = true;
            puffAt(p.x, p.z, 2, true);
            sfx.smash();
          });
        }
        break;
      }
      case "land":
        if (b.slam) {
          b.slam = false;
          b.st = "slamTell";
          b.t = 0;
          ashStats.slams++;
          if (!b.told.slam) {
            b.told.slam = true;
            live.hint = "A ring of lava cracks! JUMP over it!";
          }
          break;
        }
        if (b.t > TIMES.land / fast) {
          b.st = "prowl";
          b.t = 0;
          b.dur = 1.6 + Math.random() * 1.4;
          b.ang = Math.atan2(b.x - ARENA.x, b.z - ARENA.z);
        }
        break;
      case "rear":
      case "breath": {
        if (b.st === "rear") {
          faceHero(5);
          b.aim = b.yaw;
          if (b.t > TIMES.rear / fast) {
            b.st = "breath";
            b.t = 0;
            sfx.fire();
            if (!b.told.bombTip) {
              b.told.bombTip = true;
              // Run 177 BOSS_WEAK: tip as the mouth opens (not after the cone).
              live.hint = g.hasBombs
                ? "His mouth opens wide when he breathes fire. Throw a bomb in it!"
                : "His mouth opens wide — a bomb is best, but a seed or arrow into it can stun him too!";
            }
          }
        } else {
          const u = clamp01(b.t / (TIMES.breath / fast));
          b.yaw = b.aim + (u - 0.5) * 0.9;
          if (mouth.current) {
            mouth.current.getWorldPosition(tmp);
            const blocked = pillarBlocks({ x: tmp.x, z: tmp.z }, { x: live.x, z: live.z }, b.pillars);
            b.dbg = { mx: tmp.x, mz: tmp.z, yaw: b.yaw, hx: live.x, hz: live.z, blocked, cool: b.hurtCool };
            if (!blocked && live.y < 2 && inBreath({ x: tmp.x, z: tmp.z }, b.yaw, { x: live.x, z: live.z }) && hurtHero(HURT.breath, false)) ashStats.breathHits++;
          }
          if (Math.floor(b.t * 6) !== Math.floor((b.t - dt) * 6)) sfx.fire();
          if (u >= 1) {
            b.st = "prowl";
            b.t = 0;
            b.dur = 1.8 + Math.random() * 1.2;
            b.ang = Math.atan2(b.x - ARENA.x, b.z - ARENA.z);

          }
        }
        // the weak spot: a bomb in the open mouth (backup: sling seed or bow arrow — Run 177 BOSS_WEAK)
        if (mouth.current) {
          mouth.current.getWorldPosition(tmp);
          let stunned = false;
          for (let i = live.bombs.length - 1; i >= 0; i--) {
            const bomb = live.bombs[i]!;
            if (bomb.boom || !mouthCatch({ x: tmp.x, y: tmp.y, z: tmp.z }, bomb)) continue;
            live.bombs.splice(i, 1);
            ashStats.swallows++;
            stunned = true;
            live.hint = b.told.stunTip ? "He's down! Hit the core!" : "GULP! He swallowed the bomb! Quick, hit the glowing core on his back!";
            break;
          }
          if (!stunned) {
            for (let i = live.arrows.length - 1; i >= 0; i--) {
              const a = live.arrows[i]!;
              if (a.kind && a.kind !== "arrow" && a.kind !== "seed") continue;
              if (!mouthCatch({ x: tmp.x, y: tmp.y, z: tmp.z }, a)) continue;
              live.arrows.splice(i, 1);
              ashStats.swallows++;
              stunned = true;
              live.hint = b.told.stunTip ? "He's down! Hit the core!" : "Right in the mouth! Quick, hit the glowing core on his back!";
              break;
            }
          }
          if (stunned) {
            b.st = "stun";
            b.t = 0;
            puffAt(tmp.x, tmp.z, tmp.y, true);
            sfx.smash();
            live.trauma = Math.min(1, live.trauma + 0.5);
            b.told.stunTip = true;
          }
        }
        break;
      }
      case "stun": {
        // sword on the core (or anywhere close to the downed body)
        if (core.current) core.current.getWorldPosition(tmp);
        const dc = Math.hypot(live.x - tmp.x, live.z - tmp.z);
        const swung = (live.swinging && live.swingU > 0.3 && live.swingU < 0.75) || (live.spinning && live.spinU > 0.15);
        if (!live.swinging && !live.spinning) b.hitLatch = false;
        if (swung && !b.hitLatch && (dc < 3.4 || dHero < BODY_R + 2.2)) {
          b.hitLatch = true;
          if (b.hp <= 1) {
            // Brief 20 phase 7c: the last time he falls, a number problem appears on his core ("Cool the core").
            b.st = "core";
            b.t = 0;
            live.coreQuiz = "open";
            sfx.hit();
            live.swinging = false;
            g.startDoorQuiz("ashmaw", "core");
            break;
          }
          b.hp -= 1;
          if (live.blade === "shiny") live.foeFreeze["ashmaw-boss"] = live.playT + FREEZE_S; // Run 266: Shiny Sword freezes bosses too
          ashStats.hits++;
          live.hitStop = Math.max(live.hitStop, 0.09);
          live.spark = 1;
          live.trauma = Math.min(1, live.trauma + 0.3);
          sfx.hit();
          puffAt(tmp.x, tmp.z, tmp.y, false);
          if (b.hp === PHASE2_HP) {
            live.bossTitle = "Ashmaw is angry!";
            live.bossTitleT = 1.8;
            b.st = "getup";
            b.t = 0;
            sfx.howl();
          }
          if (b.hp <= 0) {
            b.hp = 0;
            dramaSlowmo(true);
            b.st = "crumble";
            b.t = 0;
            sfx.howl();
          }
        }
        if (b.st === "stun" && b.t > (p2 ? TIMES.stun2 : TIMES.stun)) {
          b.st = "getup";
          b.t = 0;
          sfx.growl();
        }
        break;
      }
      case "core":
        // the problem is up (the world is paused while it shows); act on the answer once it closes
        if (live.coreQuiz === "right") {
          live.coreQuiz = null;
          b.hp = 0;
          dramaSlowmo(true);
          ashStats.hits++;
          b.st = "crumble";
          b.t = 0;
          live.spark = 1;
          live.hitStop = Math.max(live.hitStop, 0.12);
          sfx.hit();
          sfx.howl();
          live.hint = "The core cools... Ashmaw crumbles!";
        } else if (live.coreQuiz === "wrong" || (live.coreQuiz === "open" && !g.doorQuiz && b.t > 0.5)) {
          live.coreQuiz = null;
          b.st = "getup";
          b.t = 0;
          sfx.growl();
          live.hint = "He shook free! Bomb his mouth again, then try the core.";
        }
        break;
      case "getup":
        if (b.t > TIMES.getUp) {
          b.st = "prowl";
          b.t = 0;
          b.dur = 1.4;
          b.ang = Math.atan2(b.x - ARENA.x, b.z - ARENA.z);
        }
        break;
      case "slamTell":
        faceHero(3);
        if (b.t > SLAM.tell) {
          b.st = "slamRing";
          b.t = 0;
          b.ringHit = false;
          sfx.thud();
          live.trauma = Math.min(1, live.trauma + 0.35);
        }
        break;
      case "slamRing": {
        const r = slamRadius(b.t);
        if (r == null) {
          b.st = "prowl";
          b.t = 0;
          b.dur = 1.2;
          b.ang = Math.atan2(b.x - ARENA.x, b.z - ARENA.z);
          break;
        }
        if (!b.ringHit && slamHits(r, { x: live.x, z: live.z, y: live.y }, { x: b.x, z: b.z })) {
          b.ringHit = true;
          b.hurtCool = 0;
          if (hurtHero(HURT.pounce, true)) ashStats.ringHits++;
        }
        break;
      }
      case "howl":
        if (b.t > 1.1) {
          let sd = Math.floor(live.playT * 1000) % 2147483646 || 1;
          const rnd = () => ((sd = (sd * 16807) % 2147483647), (sd - 1) / 2147483646);
          b.rain = rainSpots({ x: live.x, z: live.z }, rnd).map((r) => ({ ...r, done: false }));
          b.rainT = 0;
          b.st = "prowl";
          b.t = 0;
          b.dur = 2.6;
          b.ang = Math.atan2(b.x - ARENA.x, b.z - ARENA.z);
          if (!b.told.rain) {
            b.told.rain = true;
            live.hint = "Embers falling! Stay out of the dark circles!";
          }
        }
        break;
      case "crumble":
        if (Math.floor(b.t * 5) !== Math.floor((b.t - dt) * 5)) puffAt(b.x + (Math.random() - 0.5) * 4, b.z + (Math.random() - 0.5) * 4, 1 + Math.random() * 3, true);
        if (b.t > 2.6) {
          b.st = "gone";
          puffAt(b.x, b.z, 2, true);
          sfx.smash();
          g.setQuest(QUEST, 1);
          // Run 176 BOSS_BARS / golden heart: one-time gold heart container (aloft), then the Fire Jewel path.
          const got = g.grantHeartContainer("ashmaw");
          if (got) revealItem("container", true);
          sfx.secret();
          live.banner = "Ashmaw is defeated.";
          live.bannerMs = 3200;
          live.hint = got ? "A golden heart! Your life grew. Look: the Fire Jewel!" : "Look: the Fire Jewel!";
          live.bossTitle = null;
          live.bossHp = 0;
          live.bossMax = 0;
          // Open the boss bars next frames (trapDoor clear via ashmawGone).
        }
        break;
      default:
        break;
    }
    // ember rain: shadows first, then glowing rocks land and puff (runs on while he prowls)
    if (b.rain.length) {
      b.rainT += dt;
      for (const e of b.rain) {
        if (e.done || b.rainT < e.at) continue;
        e.done = true;
        ashStats.embers++;
        puffAt(e.x, e.z, 0.4, true);
        sfx.smash();
        if (Math.hypot(live.x - e.x, live.z - e.z) < RAIN.hitR && live.y < 1.5) {
          b.hurtCool = 0;
          if (hurtHero(HURT.touch, true)) ashStats.emberHits++;
        }
      }
      if (b.rain.every((e) => e.done)) b.rain = [];
    }
    if (b.st === "crumble" || b.st === "gone") b.rain = [];
    // stinging touch while he stands (not while down)
    if (fighting && b.st !== "stun" && b.st !== "core" && b.st !== "getup" && b.st !== "wake" && b.st !== "pounce" && dHero < BODY_R + 0.7 && live.y < 2) hurtHero(HURT.touch, true);

    // --- boss bar
    if (fighting || b.st === "crumble") {
      live.bossSeen = live.playT;
      live.bossMax = MAX_HP;
      live.bossHp = b.hp;
      if (live.bossTitleT <= 0 || !live.bossTitle) live.bossTitle = "Ashmaw";
      live.bossTitleT = Math.max(0, live.bossTitleT - dt);
    }

    // --- pose
    const r = root.current;
    if (!r) return;
    r.position.set(b.x, b.y, b.z);
    r.rotation.y = b.yaw;
    let crouch = 0;
    let roll = 0;
    let headPitch = 0;
    let jawOpen = 0.08;
    let sink = 0;
    let glowK = 1;
    const st = b.st;
    const u = b.t;
    if (st === "sleep") {
      crouch = 1.6;
      headPitch = 0.55;
      glowK = 0.35 + Math.sin(live.playT * 1.2) * 0.08;
    } else if (st === "wake") {
      const k = clamp01(u / 1.2);
      crouch = 1.6 * (1 - ease(k));
      headPitch = 0.55 * (1 - k) - (u > 1.0 ? 0.6 * Math.sin(clamp01((u - 1) / 0.8) * Math.PI) : 0);
      jawOpen = u > 1.0 ? 0.5 : 0.08;
    } else if (st === "crouch") {
      crouch = 0.9 * ease(clamp01(u / 0.4));
      glowK = 1 + clamp01(u / TIMES.crouch) * 0.9 + Math.sin(u * 30) * 0.15;
      headPitch = 0.15;
    } else if (st === "pounce") {
      headPitch = -0.2;
      jawOpen = 0.4;
    } else if (st === "land") {
      crouch = 0.6 * (1 - clamp01(u / 0.5));
    } else if (st === "rear") {
      const k = ease(clamp01(u / (TIMES.rear / fast)));
      headPitch = -0.55 * k;
      jawOpen = 0.08 + 0.45 * k;
    } else if (st === "breath") {
      headPitch = 0.35;
      jawOpen = 0.7;
    } else if (st === "howl") {
      const k = Math.sin(clamp01(u / 1.1) * Math.PI);
      headPitch = -0.75 * k;
      jawOpen = 0.08 + 0.55 * k;
    } else if (st === "slamTell") {
      crouch = 0.5 * (1 - clamp01(u / 0.3));
      glowK = 1.5 + Math.sin(u * 24) * 0.3;
    } else if (st === "stun" || st === "core") {
      const k = ease(clamp01(u / 0.5));
      roll = 1.15 * k;
      sink = 1.0 * k;
      headPitch = 0.4 * k;
      jawOpen = 0.3;
      glowK = 0.25;
    } else if (st === "getup") {
      const k = 1 - ease(clamp01(u / TIMES.getUp));
      roll = 1.15 * k;
      sink = 1.0 * k;
    } else if (st === "crumble") {
      const k = clamp01(u / 2.6);
      roll = 1.15;
      sink = 1.0 + k * 2.4;
      glowK = 0.25 * (1 - k);
    }
    if (tilt.current) {
      tilt.current.position.y = -crouch - sink;
      tilt.current.rotation.z = roll;
      tilt.current.scale.setScalar(st === "crumble" ? 1 - clamp01(u / 2.6) * 0.35 : 1);
    }
    if (head.current) head.current.rotation.x = headPitch + Math.sin(live.playT * 2) * 0.03;
    if (jaw.current) jaw.current.rotation.x = jawOpen;
    const stride = st === "prowl" ? Math.sin(b.walk * 1.5) * 0.45 : 0;
    legs.current.forEach((lg, i) => {
      if (!lg) return;
      const ph = i === 0 || i === 3 ? 1 : -1;
      lg.rotation.x = stride * ph + (st === "pounce" ? (i < 2 ? -0.7 : 0.6) : 0);
      // crouching folds the legs instead of sinking them through the floor
      lg.scale.y = 1 - Math.min(0.45, crouch * 0.28 + (st === "stun" || st === "core" || st === "crumble" ? 0.3 : 0));
    });
    mats.glow.color.setScalar(glowK);
    mats.flame.color.set(p2 ? "#8fd8ff" : "#ff8a2a");
    mats.flame.opacity = st === "stun" || st === "core" || st === "crumble" ? 0.25 : 0.85;
    if (core.current) {
      const down = st === "stun" || st === "core";
      core.current.scale.setScalar(down ? 1.25 + Math.sin(live.playT * 10) * 0.15 : 0.9);
      mats.core.color.set(down ? "#fff2a0" : st === "crumble" ? "#3a2a22" : "#ff7a20");
    }
    if (breath.current) {
      const on = st === "breath";
      breath.current.visible = on;
      if (on) {
        const f = 0.85 + Math.sin(live.playT * 40) * 0.12;
        breath.current.scale.set(f, f, 0.6 + clamp01(u * 4) * 0.4);
        mats.breath.color.set(p2 ? "#bfe8ff" : "#ffd0a0");
      }
    }
    // slam ring (telegraph: a thin blinking line; then the wide crack ring running out)
    const ring = ringRef.current;
    if (ring) {
      const tell = st === "slamTell";
      const run = st === "slamRing" ? slamRadius(u) : null;
      ring.visible = tell || run != null;
      if (ring.visible) {
        const rr = run ?? SLAM.r0;
        ring.position.set(b.x, 0.12, b.z);
        ring.scale.set(rr, 1, rr);
        mats.ring.opacity = tell ? 0.45 + Math.sin(u * 26) * 0.4 : 0.9;
        mats.ring.color.set(p2 ? "#ffd27a" : "#ff8a2a");
      }
    }
    for (let i = 0; i < RAIN.n; i++) {
      const sh = shadowRefs.current[i];
      const rk = emberRefs.current[i];
      const e = b.rain[i];
      const on = Boolean(e && !e.done);
      if (sh) sh.visible = on;
      if (rk) rk.visible = on && e!.at - b.rainT < 0.55;
      if (!on || !e) continue;
      const left = e.at - b.rainT;
      if (sh) {
        sh.position.set(e.x, 0.14, e.z);
        const k = clamp01(1 - left / RAIN.warn);
        sh.scale.setScalar(0.5 + k * 0.6);
        mats.shadow.opacity = 0.55 + Math.sin(live.playT * 14) * 0.25;
      }
      if (rk) rk.position.set(e.x, 0.3 + Math.max(0, left) * 18, e.z);
    }
  });

  return (
    <group>
    <mesh ref={ringRef} geometry={ringGeo} material={mats.ring} visible={false} renderOrder={2} />
    {Array.from({ length: RAIN.n }, (_, i) => (
      <group key={i}>
        <mesh ref={(m) => { shadowRefs.current[i] = m; }} geometry={shadowGeo} material={mats.shadow} visible={false} renderOrder={2} />
        <mesh ref={(m) => { emberRefs.current[i] = m; }} geometry={emberGeo} material={mats.glow2} visible={false} />
      </group>
    ))}
    <group ref={root} name="ashmaw">
      <group ref={tilt}>
        <Part geo={geo.body} rock={rock} glow={mats.glow} flame={mats.flame} />
        <mesh ref={core} geometry={geo.core} position={geo.coreAt} material={mats.core} />
        <group ref={head} position={geo.neck}>
          <Part geo={geo.head} rock={rock} glow={mats.glow} flame={mats.flame} />
          <group ref={jaw} position={geo.jawAt.clone().sub(geo.neck)}>
            <Part geo={geo.jaw} rock={rock} glow={mats.glow} flame={mats.flame} />
          </group>
          <object3D ref={mouth} position={geo.mouth.clone().sub(geo.neck)} />
          <mesh ref={breath} geometry={breathGeo} material={mats.breath} position={geo.mouth.clone().sub(geo.neck)} visible={false} renderOrder={3} />
        </group>
        {geo.legs.map((lg, i) => (
          <group key={i} ref={(gg) => { legs.current[i] = gg; }} position={geo.hips[i]!}>
            <Part geo={lg} rock={rock} glow={mats.glow} flame={mats.flame} />
          </group>
        ))}
      </group>
    </group>
    </group>
  );
}
