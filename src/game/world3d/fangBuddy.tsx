import { payOnce } from "./discovery";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, TREE_HOME, TREE_LADDER, TREE_HOUSE_H, TREE_HD, TREE_DECK_D, WELL_AT, LOOK_AT, KEEP_Z, vPull } from "./field";
import { FANG_LOOKS } from "./wowPlay";
import { ALIVE_LOOKS } from "./alivePlay";
import { live } from "./live";
import { sfx } from "../audio";
import { lamb } from "./mats";
import { useGame } from "../store";
import { revealItem } from "../items";
import { stallAvoid } from "./castleYard";

const FUR = "#8e8a82";
const SHADE = "#6a6660";
const DARK = "#4a4640";
const LIGHT = "#cfc8be";
const NOSE = "#1a1410";
const EYE = "#c46a28";

const DIGS = [
  { id: "fang-yard", x: TREE_HOME.x + 5.6, z: TREE_HOME.z + 8.2, coins: 8 },
  { id: "fang-creek", ...vPull(-20.4, -134.8), coins: 10 },
  { id: "fang-cave", x: 19.2, z: 6.4, coins: 12 },
  { id: "fang-well", x: WELL_AT.x + 2.6, z: WELL_AT.z - 1.8, coins: 8 },
];

function fluff(c: string) {
  return lamb(c, { kind: "wool" });
}

/** Soft wolf companion — clear snout, ears, paws and a marked collar. Local −Z is the snout. */
function WolfMesh({ phase, sit, lookY }: { phase: number; sit: number; lookY: number }) {
  const sway = Math.sin(phase);
  const trot = 1 - sit;
  const hip = sit * 0.22;
  const fl = Math.sin(phase) * 0.55 * trot;
  const fr = -fl;
  const bl = -fl * 0.92;
  const br = fl * 0.92;
  const pant = Math.sin(phase * 0.85) * 0.04 * (1 - sit * 0.5);
  return (
    <group position={[0, sit * -0.18, 0]} rotation={[sit * 0.22, 0, 0]}>
      <mesh position={[0, 0.52 + hip, 0.04]} rotation={[0.1, 0, 0]} castShadow>
        <capsuleGeometry args={[0.2, 0.52, 5, 10]} />
        {fluff(FUR)}
      </mesh>
      <mesh position={[0, 0.58 + hip, -0.14]} scale={[1.2, 1.0, 1.1]} castShadow>
        <sphereGeometry args={[0.22, 10, 8]} />
        {fluff(FUR)}
      </mesh>
      <mesh position={[0, 0.48 + hip, -0.2]} scale={[0.7, 0.85, 0.55]} castShadow>
        <sphereGeometry args={[0.18, 8, 7]} />
        {fluff(LIGHT)}
      </mesh>
      <mesh position={[0, 0.5 + hip, 0.3]} scale={[0.95, 0.9, 1.05]} castShadow>
        <sphereGeometry args={[0.17, 8, 7]} />
        {fluff(SHADE)}
      </mesh>
      {[
        [0.17, 0.64, -0.02, 0.1],
        [-0.17, 0.64, -0.02, 0.1],
        [0.15, 0.58, 0.2, 0.095],
        [-0.15, 0.58, 0.2, 0.095],
        [0, 0.72, 0.02, 0.11],
      ].map((p, i) => (
        <mesh key={i} position={[p[0], p[1] + hip, p[2]]} scale={[1.1, 0.72, 1]} castShadow>
          <sphereGeometry args={[p[3], 7, 6]} />
          {fluff(i % 2 ? SHADE : FUR)}
        </mesh>
      ))}
      <mesh position={[0, 0.7 + hip * 0.35, -0.22]} rotation={[0.2, 0, 0]} castShadow>
        <torusGeometry args={[0.16, 0.028, 6, 14]} />
        {lamb("#5a3a22", { kind: "leather" })}
      </mesh>
      <mesh position={[0.02, 0.62 + hip * 0.35, -0.34]} castShadow>
        <boxGeometry args={[0.06, 0.07, 0.02]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
      <group position={[0, 0.8 + hip * 0.4, -0.34]} rotation={[0.1 + lookY, 0, 0]}>
        <mesh position={[0, 0.02, 0.04]} castShadow>
          <sphereGeometry args={[0.15, 10, 8]} />
          {fluff(FUR)}
        </mesh>
        <mesh position={[0, 0.1, -0.04]} scale={[1.15, 0.45, 0.7]} castShadow>
          <sphereGeometry args={[0.1, 7, 5]} />
          {fluff(SHADE)}
        </mesh>
        <mesh position={[0, -0.02, -0.18]} rotation={[0.2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.065, 0.2, 4, 8]} />
          {fluff(LIGHT)}
        </mesh>
        <mesh position={[0, -0.015, -0.32]} scale={[0.95, 0.72, 1]} castShadow>
          <sphereGeometry args={[0.052, 7, 6]} />
          {fluff(LIGHT)}
        </mesh>
        <mesh position={[0, 0.0, -0.38]} castShadow>
          <sphereGeometry args={[0.03, 6, 5]} />
          {lamb(NOSE)}
        </mesh>
        <mesh position={[0, -0.045 + pant, -0.26]} rotation={[0.15, 0, 0]} scale={[0.9, 0.35, 1]} castShadow>
          <capsuleGeometry args={[0.045, 0.12, 3, 6]} />
          {fluff("#3a2a24")}
        </mesh>
        <mesh position={[0, -0.02, -0.3]} scale={[0.7, 0.15, 0.5]}>
          <boxGeometry args={[0.12, 0.02, 0.08]} />
          {lamb("#1a100c")}
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={`chk${s}`} position={[s * 0.12, -0.02, -0.02]} scale={[0.7, 0.85, 0.9]} castShadow>
            <sphereGeometry args={[0.07, 6, 5]} />
            {fluff(LIGHT)}
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <group key={s} name={s < 0 ? "fang-ear-l" : "fang-ear-r"} position={[s * 0.1, 0.14, 0.04]} rotation={[0.2, s * 0.15, s * 0.35]}>
            <mesh castShadow>
              <coneGeometry args={[0.055, 0.16, 5]} />
              {fluff(FUR)}
            </mesh>
            <mesh position={[0, 0.02, -0.01]} scale={[0.55, 0.75, 0.35]}>
              <coneGeometry args={[0.05, 0.12, 5]} />
              {lamb("#e8a898")}
            </mesh>
          </group>
        ))}
        {[-1, 1].map((s) => (
          <group key={`e${s}`} position={[s * 0.07, 0.05, -0.12]}>
            <mesh>
              <sphereGeometry args={[0.034, 7, 6]} />
              {lamb("#f4eee4")}
            </mesh>
            <mesh position={[0, 0, -0.014]}>
              <sphereGeometry args={[0.02, 6, 5]} />
              {lamb(EYE, { emissive: EYE, emit: 0.22 })}
            </mesh>
            <mesh position={[0, 0, -0.024]}>
              <sphereGeometry args={[0.009, 5, 4]} />
              {lamb(NOSE)}
            </mesh>
          </group>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`w${s}`} position={[s * 0.06, -0.02, -0.28]} rotation={[0.2, s * 0.5, s * 0.3]} scale={[0.15, 0.15, 1]}>
            <boxGeometry args={[0.02, 0.02, 0.1]} />
            {lamb("#2a2018")}
          </mesh>
        ))}
      </group>
      <Leg x={-0.14} z={-0.18} lift={fl} sit={sit} hip={hip} />
      <Leg x={0.14} z={-0.18} lift={fr} sit={sit} hip={hip} />
      <Leg x={-0.13} z={0.22} lift={bl} sit={sit} hip={hip} hind />
      <Leg x={0.13} z={0.22} lift={br} sit={sit} hip={hip} hind />
      <group position={[0, 0.58 + hip, 0.4]} rotation={[0.9 - sit * 0.35, 0, sway * 0.28]}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[0, -0.02, -0.08 - i * 0.09]} scale={[1.2 - i * 0.12, 0.75, 1.1]} castShadow>
            <sphereGeometry args={[0.095 - i * 0.01, 7, 6]} />
            {fluff(i % 2 ? SHADE : FUR)}
          </mesh>
        ))}
        <mesh position={[0, 0.03, -0.05]} scale={[1.35, 0.55, 1.15]} castShadow>
          <sphereGeometry args={[0.085, 7, 6]} />
          {fluff(DARK)}
        </mesh>
      </group>
    </group>
  );
}

function Leg({ x, z, lift, sit, hip, hind }: { x: number; z: number; lift: number; sit: number; hip: number; hind?: boolean }) {
  const y = 0.42 + hip * 0.4;
  return (
    <group position={[x, y, z]} rotation={[lift * 0.55 + sit * (hind ? 0.9 : 0.35), 0, x > 0 ? 0.08 : -0.08]}>
      <mesh position={[0, -0.14, 0]} castShadow>
        <capsuleGeometry args={[0.048, hind ? 0.22 : 0.2, 3, 6]} />
        {fluff(SHADE)}
      </mesh>
      <mesh position={[0, -0.3, 0.01]} rotation={[0.15, 0, 0]} castShadow>
        <capsuleGeometry args={[0.04, 0.14, 3, 6]} />
        {fluff(DARK)}
      </mesh>
      <mesh position={[0, -0.4, 0.05]} scale={[1.25, 0.5, 1.45]} castShadow>
        <sphereGeometry args={[0.055, 6, 5]} />
        {lamb(NOSE)}
      </mesh>
      <mesh position={[0, -0.395, 0.02]} scale={[0.7, 0.35, 0.7]}>
        <sphereGeometry args={[0.04, 5, 4]} />
        {lamb("#e8a898")}
      </mesh>
      {[-0.035, 0, 0.035].map((cx, i) => (
        <mesh key={i} position={[cx, -0.42, 0.1]} rotation={[0.6, 0, 0]} castShadow>
          <coneGeometry args={[0.012, 0.045, 4]} />
          {lamb("#d8d0c4")}
        </mesh>
      ))}
    </group>
  );
}

function FangMounds() {
  return (
    <group>
      {DIGS.map((d) => (
        <Mound key={d.id} id={d.id} x={d.x} z={d.z} />
      ))}
    </group>
  );
}

function Mound({ id, x, z }: { id: string; x: number; z: number }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = !live.smashed[id] && !live.house;
  });
  const y = heightAt(x, z);
  return (
    <group ref={g} position={[x, y, z]}>
      <mesh position={[0, 0.08, 0]} scale={[1.15, 0.45, 1]} castShadow>
        <sphereGeometry args={[0.32, 7, 5]} />
        {lamb("#6a5438", { kind: "dirt" })}
      </mesh>
      <mesh position={[0.12, 0.1, -0.08]} scale={[0.7, 0.35, 0.7]} castShadow>
        <sphereGeometry args={[0.22, 6, 5]} />
        {lamb("#5a4630", { kind: "dirt" })}
      </mesh>
    </group>
  );
}

/** Run 104: seconds between barks while a fight goes on (game time). */
const FIGHT_BARK = 2.8;

export function FangBuddy() {
  const g = useRef<THREE.Group>(null);
  const pos = useRef({ x: TREE_HOME.x + 2.4, z: TREE_HOME.z + 3.2, y: 0, yaw: 0 });
  const phase = useRef(0);
  const sit = useRef(0);
  const look = useRef(0);
  // Run 104: barks are timed on the game clock (live.playT). The old countdown ran on the raw frame delta, so a
  // slow or hitchy frame (a 2.6 s frame on the probe box, a stall on iPad) let him bark every frame in a fight.
  const lastBark = useRef(-99);
  /** Foes he has already barked at this fight: a new one gets a quick bark, then at most one per FIGHT_BARK. */
  const barkedAt = useRef(new Set<string>());
  const mode = useRef<"follow" | "sit" | "alert" | "scout" | "play">("follow");
  const playA = useRef(0);
  const wasHouse = useRef(false);
  const mats = useMemo(() => 1, []);
  void mats;
  useFrame((_, dt) => {
    if (!g.current) return;
    const p = pos.current;
    const house = Boolean(live.house);
    const home = live.house === "yours";
    const plat = heightAt(TREE_HOME.x, TREE_HOME.z) + TREE_HOUSE_H;
    let tx: number;
    let tz: number;
    live.fangLookT = Math.max(0, live.fangLookT - dt);
    const sniff = DIGS.find((d) => {
      if (live.smashed[d.id]) return false;
      const fd = Math.hypot(p.x - d.x, p.z - d.z);
      const pd = Math.hypot(live.x - d.x, live.z - d.z);
      return fd < 9.5 || pd < 6.4;
    });
    const notice = !house && live.fangNotice ? live.fangNotice : null;
    const yardHomeX = TREE_HOME.x + 4.2;
    const yardHomeZ = TREE_HOME.z + 6.4;
    if (home) {
      tx = TREE_HOME.x + 2.05;
      tz = TREE_HOME.z + TREE_HD + Math.min(TREE_DECK_D * 0.55, 1.45);
    } else if (house) {
      tx = yardHomeX;
      tz = yardHomeZ;
    } else if (live.stickFly && !live.stickFly.held) {
      tx = live.stickFly.x;
      tz = live.stickFly.z;
    } else if (live.stickFly?.held) {
      tx = yardHomeX;
      tz = yardHomeZ;
    } else {
      // Run 107: he heeled 2.8 m behind on the camera's shoulder side, i.e. right on the camera->hero line, and
      // filled the frame. Now at the hero's other side, a little behind, out of the follow camera's view line.
      const behind = 1.2;
      const side = -1.7;
      tx = live.x + Math.sin(live.yaw) * behind + Math.cos(live.yaw) * side;
      tz = live.z + Math.cos(live.yaw) * behind - Math.sin(live.yaw) * side;
    }
    wasHouse.current = house;
    let d = Math.hypot(tx - p.x, tz - p.z);
    if (d > 36) {
      p.x = tx;
      p.z = tz;
      d = 0;
    }
    // Keep clear of the bazaar stalls (also after a catch-up warp), not through the counters.
    if (!house) {
      const out = stallAvoid(p.x, p.z, 0.65);
      if (out) {
        p.x = out.x;
        p.z = out.z;
      }
    }
    const chasingStick = Boolean(live.stickFly && !live.stickFly.held);
    const heel = !house && !chasingStick && !live.stickFly?.held;
    // Sitting in the camera's view of the hero (behind the hero, near the sight line) also gets him up.
    const rx = p.x - live.x;
    const rz = p.z - live.z;
    const back = -(rx * live.camFx + rz * live.camFz);
    const inView = back > 0.3 && back < 7 && Math.abs(rx * live.camFz - rz * live.camFx) < 1.1;
    const moving = !house && (chasingStick ? d > 0.45 : heel && (d > 1.7 || (inView && d > 0.4)));
    if (moving) {
      const sp = Math.min(d, (d > 8 ? 11 : chasingStick ? 9 : 4.6) * dt);
      if (d > 0.05) {
        p.x += ((tx - p.x) / d) * sp;
        p.z += ((tz - p.z) / d) * sp;
        const out = stallAvoid(p.x, p.z, 0.65);
        if (out) {
          p.x = out.x;
          p.z = out.z;
        }
        p.yaw = Math.atan2(-(tx - p.x), -(tz - p.z));
      }
      mode.current = chasingStick ? "scout" : "follow";
    } else {
      let lookX = live.x;
      let lookZ = live.z;
      let best = 99;
      if (live.fangLookT > 0) {
        lookX = live.fangLookX;
        lookZ = live.fangLookZ;
        best = 0;
      } else if (live.stillT > 0.8) {
        for (const s of [...FANG_LOOKS, ...ALIVE_LOOKS]) {
          const dL = Math.hypot(p.x - s.x, p.z - s.z);
          if (dL < s.r && dL < best) {
            best = dL;
            lookX = s.x;
            lookZ = s.z;
          }
        }
        if (Math.hypot(live.x - LOOK_AT.x, live.z - LOOK_AT.z) < 5) {
          lookX = 0;
          lookZ = KEEP_Z;
        }
      }
      const face = Math.atan2(-(lookX - p.x), -(lookZ - p.z));
      p.yaw += Math.atan2(Math.sin(face - p.yaw), Math.cos(face - p.yaw)) * Math.min(1, dt * 3.2);
    }
    let alert = false;
    const bark = (gap: number) => {
      if (live.playT - lastBark.current < gap) return false;
      lastBark.current = live.playT;
      sfx.bark();
      return true;
    };
    for (const id of barkedAt.current) if (!live.aggroIds.has(id)) barkedAt.current.delete(id);
    if (!house) {
      if (live.flyover && live.smashed.valeLook) bark(4.2);
      for (const id of live.aggroIds) {
        const f = live.foeTrack[id];
        if (!f) continue;
        const fd = Math.hypot(f.x - p.x, f.z - p.z);
        if (fd < 11) {
          alert = true;
          p.yaw = Math.atan2(-(f.x - p.x), -(f.z - p.z));
          // First sight of this foe: bark (unless he barked a second ago). Then at most once per FIGHT_BARK.
          if (!barkedAt.current.has(id)) {
            barkedAt.current.add(id);
            bark(1);
          } else bark(FIGHT_BARK);
          break;
        }
      }
    }
    mode.current = house || (!moving && live.stillT > 1.4 && !alert && !sniff && !notice) ? "sit" : alert ? "alert" : mode.current;
    const wantSit = mode.current === "sit" ? 1 : sniff && d < 1.05 ? 0.35 : notice && d < 1.2 ? 0.28 : 0;
    sit.current += (wantSit - sit.current) * (1 - Math.exp(-dt * 6));
    phase.current += dt * (moving ? 9.6 : alert ? 4.2 : sniff ? 3.4 : 1.6);
    look.current += ((alert ? -0.12 : sniff || notice ? 0.42 : moving ? 0.06 : 0.02) - look.current) * (1 - Math.exp(-dt * 5));
    if (sniff && !house) {
      const at = Math.hypot(p.x - sniff.x, p.z - sniff.z);
      const playerNear = Math.hypot(live.x - sniff.x, live.z - sniff.z) < 3.6;
      if (at < 1.15 && playerNear) {
        bark(2.8);
        if (live.stillT > 1.05 && !live.smashed[sniff.id]) {
          live.smashed[sniff.id] = true;
          const n = payOnce(`fang:${sniff.id}`, sniff.coins);
          if (n > 0) revealItem("coin");
          sfx.ok();
        }
      }
    }
    if (notice && !house) {
      const at = Math.hypot(p.x - notice.x, p.z - notice.z);
      if (at < 1.6) bark(3.4);
    }
    p.y = home ? plat : heightAt(p.x, p.z);
    live.fangX = p.x;
    live.fangZ = p.z;
    g.current.position.set(p.x, p.y, p.z);
    g.current.rotation.y = p.yaw;
    g.current.visible = !live.charView;
  });
  return (
    <>
      <group ref={g}>
        <WolfBody sitRef={sit} phaseRef={phase} lookRef={look} />
      </group>
      <FangMounds />
    </>
  );
}

function WolfBody({
  sitRef,
  phaseRef,
  lookRef,
}: {
  sitRef: { current: number };
  phaseRef: { current: number };
  lookRef: { current: number };
}) {
  const wrap = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!wrap.current) return;
    wrap.current.userData.p = phaseRef.current;
  });
  return (
    <group ref={wrap}>
      <WolfLive sitRef={sitRef} phaseRef={phaseRef} lookRef={lookRef} />
    </group>
  );
}

function WolfLive({
  sitRef,
  phaseRef,
  lookRef,
}: {
  sitRef: { current: number };
  phaseRef: { current: number };
  lookRef: { current: number };
}) {
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    /* mesh is rebuilt-free; pose baked via children using refs each frame through WolfMesh props would remount. Drive via a dummy. */
  });
  return <WolfDriven sitRef={sitRef} phaseRef={phaseRef} lookRef={lookRef} />;
}

function WolfDriven({
  sitRef,
  phaseRef,
  lookRef,
}: {
  sitRef: { current: number };
  phaseRef: { current: number };
  lookRef: { current: number };
}) {
  const holder = useRef<THREE.Group>(null);
  const bits = useRef({ p: 0, s: 0, l: 0 });
  useFrame(() => {
    bits.current.p = phaseRef.current;
    bits.current.s = sitRef.current;
    bits.current.l = lookRef.current;
  });
  return (
    <group ref={holder}>
      <WolfTick bits={bits} />
    </group>
  );
}

function WolfTick({ bits }: { bits: { current: { p: number; s: number; l: number } } }) {
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    const b = bits.current;
    const g = root.current;
    if (!g) return;
    g.rotation.x = b.s * 0.18;
    g.position.y = b.s * -0.12;
    const body = g.children[0] as THREE.Group | undefined;
    if (body) body.rotation.z = Math.sin(b.p) * 0.04 * (1 - b.s);
    const head = g.getObjectByName("fang-head");
    if (head) head.rotation.x = 0.12 + b.l;
    const tail = g.getObjectByName("fang-tail");
    if (tail) tail.rotation.y = Math.sin(b.p * 1.4) * 0.28 * (1 - b.s * 0.5);
    const el = g.getObjectByName("fang-ear-l");
    const er = g.getObjectByName("fang-ear-r");
    const twitch = Math.sin(b.p * 2.15) * 0.14 * (1 - b.s * 0.35);
    if (el) el.rotation.z = -0.28 + twitch;
    if (er) er.rotation.z = 0.28 + Math.sin(b.p * 2.15 + 0.7) * 0.14 * (1 - b.s * 0.35);
    const eyes = g.getObjectByName("fang-eyes");
    if (eyes) {
      const blink = (b.p * 0.31) % 4.2 > 4.02 ? 0.12 : 1;
      eyes.scale.set(1, blink, 1);
    }
    const fl = g.getObjectByName("leg-fl");
    const fr = g.getObjectByName("leg-fr");
    const bl = g.getObjectByName("leg-bl");
    const br = g.getObjectByName("leg-br");
    const lift = Math.sin(b.p) * 0.55 * (1 - b.s);
    const step = (leg: THREE.Object3D | undefined, hip: number) => {
      if (!leg) return;
      leg.rotation.x = hip;
      const shin = leg.getObjectByName("shin");
      if (shin) shin.rotation.x = Math.max(0, -hip) * 1.15;
    };
    step(fl, lift + b.s * 0.35);
    step(br, lift * 0.85 + b.s * 0.9);
    step(fr, -lift + b.s * 0.35);
    step(bl, -lift * 0.85 + b.s * 0.9);
  });
  return (
    <group ref={root}>
      <StaticWolf />
    </group>
  );
}

/** Faceted low-poly wolf (same style as the horse): silver coat, dark saddle, cream muzzle/chest/belly,
 *  a red collar so he reads as the hero's companion. Names drive the animation in WolfTick. Local −Z is the snout. */
const W_FUR = "#aaa196";
const W_SADDLE = "#635a51";
const W_CREAM = "#e4dccd";
const W_PAW = "#3c3834";
function wf(c: string) {
  return lamb(c, { flat: true });
}
function StaticWolf() {
  return (
    <group>
      <mesh position={[0, 0.52, 0.03]} rotation={[Math.PI / 2 + 0.08, 0, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.17, 0.6, 7]} />
        {wf(W_FUR)}
      </mesh>
      <mesh position={[0, 0.55, -0.24]} scale={[1, 1.06, 1.12]} castShadow>
        <dodecahedronGeometry args={[0.21, 0]} />
        {wf(W_FUR)}
      </mesh>
      <mesh position={[0, 0.53, 0.3]} scale={[1, 0.96, 1.05]} castShadow>
        <dodecahedronGeometry args={[0.17, 0]} />
        {wf(W_FUR)}
      </mesh>
      <mesh position={[0, 0.45, -0.22]} scale={[0.82, 0.78, 1.15]} castShadow>
        <dodecahedronGeometry args={[0.16, 0]} />
        {wf(W_CREAM)}
      </mesh>
      <mesh position={[0, 0.645, 0.06]} scale={[0.95, 0.38, 2.05]} castShadow>
        <dodecahedronGeometry args={[0.16, 0]} />
        {wf(W_SADDLE)}
      </mesh>
      <mesh position={[0, 0.7, -0.33]} rotation={[-0.95, 0, 0]} castShadow>
        <coneGeometry args={[0.17, 0.32, 6]} />
        {wf(W_FUR)}
      </mesh>
      <mesh position={[0, 0.69, -0.34]} rotation={[0.55, 0, 0]}>
        <torusGeometry args={[0.13, 0.026, 5, 12]} />
        {lamb("#a8322a", { kind: "leather" })}
      </mesh>
      <mesh position={[0, 0.58, -0.44]}>
        <octahedronGeometry args={[0.035, 0]} />
        {lamb("#e0b84a", { kind: "metal" })}
      </mesh>
      <group name="fang-head" position={[0, 0.8, -0.42]} rotation={[0.1, 0, 0]}>
        <mesh position={[0, 0.02, 0.02]} scale={[1.02, 0.9, 1.05]} castShadow>
          <dodecahedronGeometry args={[0.14, 0]} />
          {wf(W_FUR)}
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={`ck${s}`} position={[s * 0.085, -0.04, -0.03]} scale={[0.8, 0.75, 1]} castShadow>
            <dodecahedronGeometry args={[0.07, 0]} />
            {wf(W_CREAM)}
          </mesh>
        ))}
        <mesh position={[0, -0.035, -0.19]} rotation={[-Math.PI / 2 + 0.06, 0, 0]} scale={[1, 1, 0.8]} castShadow>
          <coneGeometry args={[0.075, 0.24, 6]} />
          {wf(W_CREAM)}
        </mesh>
        <mesh position={[0, 0.005, -0.15]} rotation={[-Math.PI / 2 + 0.22, 0, 0]} scale={[0.9, 1, 0.55]} castShadow>
          <coneGeometry args={[0.07, 0.2, 6]} />
          {wf(W_FUR)}
        </mesh>
        <mesh position={[0, -0.03, -0.25]} castShadow>
          <dodecahedronGeometry args={[0.045, 0]} />
          {lamb("#1a1410")}
        </mesh>
        <mesh position={[0, -0.075, -0.22]}>
          <boxGeometry args={[0.07, 0.012, 0.1]} />
          {lamb("#2a1c18")}
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s} name={s < 0 ? "fang-ear-l" : "fang-ear-r"} position={[s * 0.085, 0.13, 0.04]} rotation={[0.18, 0, s * 0.22]}>
            <mesh castShadow>
              <coneGeometry args={[0.06, 0.19, 4]} />
              {wf(W_SADDLE)}
            </mesh>
            <mesh position={[0, -0.01, -0.022]} scale={[0.55, 0.75, 0.3]}>
              <coneGeometry args={[0.05, 0.14, 4]} />
              {wf("#d89a90")}
            </mesh>
          </group>
        ))}
        <group name="fang-eyes">
          {[-1, 1].map((s) => (
            <group key={`e${s}`} position={[s * 0.066, 0.045, -0.1]}>
              {/* Same eye recipe as the people: dark rim, light sclera, warm iris, dark pupil, a white catch-light. */}
              <mesh position={[0, 0, 0.004]}>
                <sphereGeometry args={[0.033, 8, 6]} />
                {lamb("#2a1c14")}
              </mesh>
              <mesh>
                <sphereGeometry args={[0.03, 8, 6]} />
                {lamb("#f4eee4")}
              </mesh>
              <mesh position={[0, 0, -0.014]}>
                <sphereGeometry args={[0.019, 8, 6]} />
                {lamb("#c87a2a", { emissive: "#c87a2a", emit: 0.15 })}
              </mesh>
              <mesh position={[0, 0.002, -0.025]}>
                <sphereGeometry args={[0.01, 6, 5]} />
                {lamb("#1a1410")}
              </mesh>
              <mesh position={[s * -0.006, 0.01, -0.031]}>
                <sphereGeometry args={[0.0045, 5, 4]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
            </group>
          ))}
        </group>
      </group>
      <StaticLeg name="leg-fl" x={-0.12} z={-0.22} />
      <StaticLeg name="leg-fr" x={0.12} z={-0.22} />
      <StaticLeg name="leg-bl" x={-0.11} z={0.3} hind />
      <StaticLeg name="leg-br" x={0.11} z={0.3} hind />
      {/* Tail carried low and back (it used to curl forward over the back into a grey heap). */}
      <group name="fang-tail" position={[0, 0.58, 0.42]} rotation={[0.42, 0, 0]}>
        <mesh position={[0, 0, 0.2]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.85]} castShadow>
          <coneGeometry args={[0.13, 0.46, 6]} />
          {wf(W_FUR)}
        </mesh>
        <mesh position={[0, 0.03, 0.12]} rotation={[Math.PI / 2, 0, 0]} scale={[0.7, 0.7, 0.5]}>
          <coneGeometry args={[0.12, 0.28, 6]} />
          {wf(W_SADDLE)}
        </mesh>
        <mesh position={[0, 0, 0.4]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.06, 0.13, 6]} />
          {wf(W_CREAM)}
        </mesh>
      </group>
    </group>
  );
}

function StaticLeg({ name, x, z, hind }: { name: string; x: number; z: number; hind?: boolean }) {
  return (
    <group name={name} position={[x, 0.46, z]} rotation={[0, 0, x > 0 ? 0.04 : -0.04]}>
      <mesh position={[0, -0.1, 0]} castShadow>
        <cylinderGeometry args={[hind ? 0.06 : 0.052, 0.04, 0.24, 5]} />
        {wf(W_FUR)}
      </mesh>
      <group name="shin" position={[0, -0.22, 0]}>
        <mesh position={[0, -0.1, 0.01]} castShadow>
          <cylinderGeometry args={[0.038, 0.032, 0.2, 5]} />
          {wf(hind ? W_FUR : W_CREAM)}
        </mesh>
        <mesh position={[0, -0.215, 0.035]} scale={[1, 0.55, 1.4]} castShadow>
          <dodecahedronGeometry args={[0.045, 0]} />
          {wf(W_PAW)}
        </mesh>
      </group>
    </group>
  );
}
