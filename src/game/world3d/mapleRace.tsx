/**
 * Run 212: Maple's flower-field horse races. Ring gates, log and stream jumps,
 * clock mode and a versus race with Buck on a shiny black horse.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sfx } from "../audio";
import { useGame } from "../store";
import { heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { fmtTime, registerMini } from "./minigame";
import { payOnce } from "./discovery";
import { HURDLES } from "./horseCourse";
import {
  BUCK_LINES,
  BUCK_LOSE,
  BUCK_NAME,
  BUCK_WAIT,
  BUCK_WIN,
  CLOCK_START,
  HEART_ID,
  MAPLE_AT,
  MAPLE_LOGS,
  MAPLE_WIN,
  PAY_KEY,
  PAY_VS,
  RACE_GATES,
  RACE_PAR,
  VS_START,
  clockPrize,
  insideGate,
  versusPrize,
  type RaceGate,
} from "./mapleRaceData";

function installMapleHurdles() {
  for (const h of MAPLE_LOGS) {
    if (!HURDLES.some((e) => e.maple && Math.hypot(e.x - h.x, e.z - h.z) < 0.2)) HURDLES.push({ ...h, maple: true });
  }
}
installMapleHurdles();

type Mode = "clock" | "versus";
type Run = {
  mode: Mode;
  t: number;
  next: number;
  done: boolean;
  endT: number;
  line: string;
  say: string;
  buckT: number;
  buckNext: number;
  buckX: number;
  buckZ: number;
  buckYaw: number;
  buckY: number;
  buckJump: number;
  buckDone: boolean;
  playerFirst?: boolean;
};

const run: { cur: Run | null } = { cur: null };
type Drive = { path: { x: number; z: number }[]; i: number; spd: number };
const drive: { cur: Drive | null } = { cur: null };

function behindGate(g: { x: number; z: number; yaw: number }, dist: number) {
  return { x: g.x + Math.sin(g.yaw) * dist, z: g.z + Math.cos(g.yaw) * dist };
}

function placeHorse(x: number, z: number, yaw?: number) {
  live.x = x;
  live.z = z;
  live.y = heightAt(x, z) + 0.15;
  live.mounted = true;
  live.house = null;
  live.speed = 0;
  live.horseX = x;
  live.horseZ = z;
  live.horseLeft = { x, z };
  if (yaw != null) {
    live.yaw = yaw;
    live.horseYaw = yaw;
  }
}

function stepDrive(dt: number) {
  const d = drive.cur;
  if (!d) return;
  const r = run.cur;
  if (r?.done) {
    drive.cur = null;
    return;
  }
  const target = d.path[d.i];
  if (!target) {
    drive.cur = null;
    return;
  }
  const dx = target.x - live.x;
  const dz = target.z - live.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  live.yaw = Math.atan2(-dx, -dz);
  live.horseYaw = live.yaw;
  const step = Math.min(dist, d.spd * dt);
  const nx = live.x + (dx / dist) * step;
  const nz = live.z + (dz / dist) * step;
  let lift = 0.15;
  for (const h of MAPLE_LOGS) {
    if (Math.hypot(nx - h.x, nz - h.z) < 4.5) {
      lift = 1.7;
      live.horseJump = true;
    }
  }
  placeHorse(nx, nz, live.yaw);
  live.y = heightAt(nx, nz) + lift;
  if (dist <= Math.max(1.2, d.spd * dt * 1.1)) d.i += 1;
}


function fresh(mode: Mode): Run {
  const brag = BUCK_LINES[Math.floor(Math.random() * BUCK_LINES.length)]!;
  return {
    mode,
    t: 0,
    next: 1,
    done: false,
    endT: 0,
    line: "",
    say: mode === "versus" ? brag : "",
    buckT: 0,
    buckNext: 1,
    buckX: CLOCK_START.x - 2.2,
    buckZ: CLOCK_START.z + 1.4,
    buckYaw: CLOCK_START.yaw,
    buckY: heightAt(CLOCK_START.x, CLOCK_START.z),
    buckJump: 0,
    buckDone: false,
  };
}

function awardClock(r: Run) {
  const g = useGame.getState();
  const paid = (g.openedChests ?? []).includes(`pay:${PAY_KEY}`);
  const heartHad = (g.heartsFrom ?? []).includes(HEART_ID);
  const prize = clockPrize(r.t, RACE_PAR, paid, heartHad);
  if (prize.rupees) payOnce(PAY_KEY, prize.rupees);
  if (prize.heart) g.grantHeartContainer(HEART_ID);
  r.line = prize.line;
  r.say = prize.line;
  const bits = [`Finished in ${fmtTime(r.t)}`];
  if (prize.rupees) bits.push(`+${prize.rupees} glimmers`);
  if (prize.heart) bits.push("a heart piece!");
  live.banner = prize.line === MAPLE_WIN ? `${MAPLE_WIN} ${bits.join(" · ")}` : bits.join(" · ");
  live.bannerMs = 4200;
  if (prize.heart || r.t <= RACE_PAR) sfx.secretFound();
  else sfx.ok();
}

function awardVersus(r: Run) {
  const g = useGame.getState();
  const paid = (g.openedChests ?? []).includes(`pay:${PAY_VS}`);
  const prize = versusPrize(Boolean(r.playerFirst), paid);
  if (prize.rupees) payOnce(PAY_VS, prize.rupees);
  r.line = prize.line;
  r.say = r.playerFirst ? MAPLE_WIN : BUCK_WIN;
  if (r.playerFirst) {
    live.banner = `${MAPLE_WIN} You beat ${BUCK_NAME} in ${fmtTime(r.t)}${prize.rupees ? ` · +${prize.rupees} glimmers` : ""}`;
    sfx.secretFound();
  } else {
    live.banner = `${BUCK_WIN} ${BUCK_LOSE}`;
    sfx.ok();
  }
  live.bannerMs = 4200;
}

function finish(r: Run) {
  r.done = true;
  if (r.mode === "versus") {
    r.playerFirst = !r.buckDone;
    awardVersus(r);
  } else awardClock(r);
}

function stepBuck(r: Run, dt: number) {
  if (r.buckDone) return;
  r.buckT += dt;
  const g = RACE_GATES[r.buckNext % RACE_GATES.length]!;
  const dx = g.x - r.buckX;
  const dz = g.z - r.buckZ;
  const dist = Math.hypot(dx, dz) || 0.001;
  r.buckYaw = Math.atan2(-dx, -dz);
  let spd = 17.4;
  for (const h of MAPLE_LOGS) {
    const d = Math.hypot(r.buckX - h.x, r.buckZ - h.z);
    if (d < 4.2 && r.buckJump <= 0) {
      r.buckJump = 0.7;
    }
  }
  if (r.buckJump > 0) {
    r.buckJump -= dt;
    spd = 16;
  }
  const step = Math.min(dist, spd * dt);
  r.buckX += (dx / dist) * step;
  r.buckZ += (dz / dist) * step;
  const ground = heightAt(r.buckX, r.buckZ);
  const air = r.buckJump > 0 ? Math.sin(Math.min(1, (0.7 - r.buckJump) / 0.7) * Math.PI) * 1.35 : 0;
  r.buckY = ground + air;
  if (dist < 2.4) {
    if (r.buckNext === 0) {
      r.buckDone = true;
      return;
    }
    r.buckNext = (r.buckNext + 1) % RACE_GATES.length;
  }
}

function stepRace(dt: number) {
  const r = run.cur;
  if (!r) {
    if (!live.mounted || live.house) return;
    if (insideGate(live.x, live.z, CLOCK_START, 2.5)) {
      run.cur = fresh("clock");
      sfx.ok();
      live.banner = "Race the clock! Through the flower rings, jump the logs and the stream.";
      live.bannerMs = 2600;
    } else if (insideGate(live.x, live.z, VS_START, 2.5)) {
      run.cur = fresh("versus");
      sfx.ok();
      live.banner = `${BUCK_NAME}: ${run.cur.say}`;
      live.bannerMs = 2600;
    }
    return;
  }
  if (r.done) {
    r.endT += dt;
    if (r.endT > 8) run.cur = null;
    return;
  }
  r.t += dt;
  if (r.mode === "versus") stepBuck(r, dt);
  if (!live.mounted || live.house || r.t > 90) {
    run.cur = null;
    live.banner = "Race off.";
    live.bannerMs = 1400;
    return;
  }
  const g = RACE_GATES[r.next]!;
  if (insideGate(live.x, live.z, g, 2.8)) {
    if (r.next === 0) {
      finish(r);
      return;
    }
    r.next = (r.next + 1) % RACE_GATES.length;
    sfx.coin();
  }
}

registerMini({
  id: "maple-race",
  hud: () => {
    const r = run.cur;
    if (!r) return null;
    if (r.done) {
      return {
        title: r.mode === "versus" ? `Race ${BUCK_NAME}` : "Maple's race",
        info: r.line || `Finished in ${fmtTime(r.t)}`,
        say: r.say,
      };
    }
    const gates = `${r.next === 0 ? RACE_GATES.length : r.next}/${RACE_GATES.length}`;
    const extra = r.mode === "versus" ? ` · ${BUCK_NAME} ${r.buckDone ? "finished" : `${r.buckNext === 0 ? RACE_GATES.length : r.buckNext}/${RACE_GATES.length}`}` : "";
    return {
      title: r.mode === "versus" ? `Race ${BUCK_NAME}` : "Maple's race",
      info: `${fmtTime(r.t)} · rings ${gates}${extra}`,
      jump: true,
    };
  },
  cancel: () => {
    run.cur = null;
  },
});

/** Shot / test hook: show a finished results card without riding the whole track. */
export function debugMapleResults(kind: "clock-win" | "clock-slow" | "vs-win" | "vs-lose") {
  const r = fresh(kind.startsWith("vs") ? "versus" : "clock");
  r.t = kind === "clock-slow" ? RACE_PAR + 6 : 22.4;
  r.done = true;
  r.next = 0;
  if (kind.startsWith("vs")) {
    r.playerFirst = kind === "vs-win";
    r.buckDone = kind !== "vs-win";
    r.buckT = kind === "vs-win" ? 26 : 21;
    const prize = versusPrize(Boolean(r.playerFirst), true);
    r.line = prize.line;
    r.say = r.playerFirst ? MAPLE_WIN : BUCK_WIN;
    live.banner = r.playerFirst ? `${MAPLE_WIN} You beat ${BUCK_NAME} in ${fmtTime(r.t)}` : `${BUCK_WIN} ${BUCK_LOSE}`;
    live.bannerMs = 8000;
  } else {
    const prize = clockPrize(r.t, RACE_PAR, true, true);
    r.line = prize.line;
    r.say = prize.line;
    live.banner = prize.line === MAPLE_WIN ? `${MAPLE_WIN} Finished in ${fmtTime(r.t)}` : `Finished in ${fmtTime(r.t)}`;
    live.bannerMs = 8000;
  }
  run.cur = r;
  return r;
}

export function mapleRaceState() {
  return run.cur;
}

export function cancelMapleRace() {
  run.cur = null;
  drive.cur = null;
}

/** Browser QA: ride the track at a set speed so we can confirm finishes and prizes. */
export function debugMapleRide(kind: "clock" | "versus" | "versus-lose") {
  cancelMapleRace();
  const versus = kind !== "clock";
  const start = versus ? VS_START : CLOCK_START;
  const path = [behindGate(start, 0.4), ...RACE_GATES.slice(1), RACE_GATES[0]!];
  // Start just outside the ring, then drive in so the start trigger fires.
  const back = behindGate(start, 4.2);
  placeHorse(back.x, back.z, start.yaw);
  path.unshift(behindGate(start, 0.3));
  drive.cur = { path, i: 0, spd: kind === "versus-lose" ? 11 : 21 };
}

declare global {
  interface Window {
    __mapleRace?: {
      results: typeof debugMapleResults;
      state: typeof mapleRaceState;
      cancel: typeof cancelMapleRace;
      ride: typeof debugMapleRide;
      drive: () => { i: number; n: number; spd: number } | null;
      pos: () => { x: number; z: number; y: number; mounted: boolean; house: string | null };
    };
  }
}
if (typeof window !== "undefined") {
  window.__mapleRace = { results: debugMapleResults, state: mapleRaceState, cancel: cancelMapleRace, ride: debugMapleRide, drive: () => drive.cur && { i: drive.cur.i, n: drive.cur.path.length, spd: drive.cur.spd }, pos: () => ({ x: live.x, z: live.z, y: live.y, mounted: live.mounted, house: live.house }) };
}

/** Run 290: soft round glow for the gate's ground mark (no hard edge, no square). */
let gateGlowTex: THREE.CanvasTexture | null = null;
function gateGlow() {
  if (gateGlowTex) return gateGlowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,0.9)");
  grd.addColorStop(0.45, "rgba(255,255,255,0.35)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  gateGlowTex = new THREE.CanvasTexture(c);
  return gateGlowTex;
}

/**
 * Run 290: the race gates were 3 m hollow glowing ellipses hanging over the field all day and night (Payton: "big
 * yellow and purple rings floating in the air"). Now each gate is a pair of weathered wooden posts with a small
 * cloth pennant, and only the gate that matters (a start gate when idle, the next gate while racing) gets a small
 * soft glow on the ground between its posts. Triggers are unchanged (same x/z/yaw).
 */
function RaceRing({ g, kind, idx }: { g: RaceGate; kind: "gold" | "purple" | "check"; idx: number }) {
  const y = heightAt(g.x, g.z);
  const cloth = kind === "gold" ? "#b8893a" : kind === "purple" ? "#5e4a7a" : "#8a7a52";
  const glow = useRef<THREE.Mesh>(null);
  const map = useMemo(() => gateGlow(), []);
  useFrame(({ clock }) => {
    const m = glow.current;
    if (!m) return;
    const r = run.cur;
    const on = r && !r.done ? idx >= 0 && r.next === idx : kind !== "check";
    m.visible = Boolean(on);
    if (on) (m.material as THREE.MeshBasicMaterial).opacity = 0.32 + Math.sin(clock.elapsedTime * 2.2) * 0.1;
  });
  return (
    <group position={[g.x, y, g.z]} rotation={[0, g.yaw, 0]}>
      {[-1.6, 1.6].map((px) => (
        <group key={px} position={[px, 0, 0]}>
          <mesh position={[0, 0.85, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.09, 1.7, 6]} />
            {lamb("#6b5136")}
          </mesh>
          <mesh position={[px > 0 ? -0.2 : 0.2, 1.48, 0]} rotation={[0, 0, px > 0 ? 0.08 : -0.08]}>
            <planeGeometry args={[0.34, 0.24]} />
            <meshLambertMaterial color={cloth} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      <mesh ref={glow} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <planeGeometry args={[3.2, 1.4]} />
        <meshBasicMaterial map={map} color={kind === "purple" ? "#c8b8ff" : "#ffe6a0"} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  );
}

function RaceLog({ h }: { h: (typeof HURDLES)[number] }) {
  const y = heightAt(h.x, h.z);
  const len = h.half * 2;
  return (
    <group position={[h.x, y + 0.22, h.z]} rotation={[0, h.alongX ? 0 : Math.PI / 2, Math.PI / 2]}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.24, len, 8]} />
        {lamb("#6a4a2c")}
      </mesh>
      <mesh position={[0.02, 0, 0.04]}>
        <cylinderGeometry args={[0.08, 0.1, len * 0.7, 6]} />
        {lamb("#3e2c18")}
      </mesh>
    </group>
  );
}

function ShinyBlackHorse() {
  const coat = "#121014";
  const sheen = "#2a242c";
  return (
    <group>
      <mesh position={[0, 0.95, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.32, 0.36, 1.35, 8]} />
        <meshStandardMaterial color={coat} roughness={0.28} metalness={0.32} />
      </mesh>
      <mesh position={[0, 0.82, 0.15]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.26, 0.3, 1.05, 8]} />
        <meshStandardMaterial color={sheen} roughness={0.24} metalness={0.4} />
      </mesh>
      <mesh position={[0, 1.22, -0.72]} rotation={[0.45, 0, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.7, 7]} />
        <meshStandardMaterial color={coat} roughness={0.28} metalness={0.32} />
      </mesh>
      <mesh position={[0, 1.52, -1.05]} rotation={[0.15, 0, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.16, 0.38, 7]} />
        <meshStandardMaterial color={coat} roughness={0.28} metalness={0.32} />
      </mesh>
      <mesh position={[0, 1.62, -1.22]} rotation={[0.9, 0, 0]}>
        <cylinderGeometry args={[0.08, 0.06, 0.28, 6]} />
        <meshStandardMaterial color={coat} roughness={0.3} metalness={0.25} />
      </mesh>
      {[[-0.18, 0.7, 0.48], [0.18, 0.7, 0.48], [-0.2, 0.7, -0.48], [0.2, 0.7, -0.48]].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <cylinderGeometry args={[0.07, 0.08, 0.85, 6]} />
          <meshStandardMaterial color="#0a090c" roughness={0.4} metalness={0.2} />
        </mesh>
      ))}
      <mesh position={[0, 1.15, 0.72]} rotation={[0.9, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.03, 0.7, 5]} />
        <meshStandardMaterial color="#1a181c" roughness={0.5} metalness={0.1} />
      </mesh>
    </group>
  );
}

function BuckRider({ jumping }: { jumping?: boolean }) {
  return (
    <group position={[0, 1.55 + (jumping ? 0.04 : 0), -0.05]}>
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.13, 0.16, 0.5, 7]} />
        {lamb("#6a3a22")}
      </mesh>
      <mesh position={[0, 0.72, 0]}>
        <icosahedronGeometry args={[0.13, 0]} />
        {lamb("#c49674")}
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <cylinderGeometry args={[0.14, 0.15, 0.05, 10]} />
        {lamb("#3a2a18", { kind: "leather" })}
      </mesh>
      <mesh position={[0, 0.86, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.03, 12]} />
        {lamb("#3a2a18", { kind: "leather" })}
      </mesh>
      {[-0.22, 0.22].map((x) => (
        <mesh key={x} position={[x, 0.28, 0.05]} rotation={[0.7, 0, x > 0 ? -0.3 : 0.3]}>
          <cylinderGeometry args={[0.045, 0.05, 0.42, 5]} />
          {lamb("#efe6d4")}
        </mesh>
      ))}
    </group>
  );
}

function RanchSign() {
  const y = heightAt(MAPLE_AT.x - 4.2, MAPLE_AT.z - 1.6);
  return (
    <group position={[MAPLE_AT.x - 4.2, y, MAPLE_AT.z - 1.6]} rotation={[0, 0.35, 0]}>
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, 1.15, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.08, 2.3, 7]} />
          {lamb("#6a4a2c", { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 2.05, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 1.3, 6]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      {/* Oval wooden plaque (flat cylinder, not a box). */}
      <mesh position={[0, 1.55, 0.05]} rotation={[Math.PI / 2, 0, 0]} scale={[1.35, 1, 0.85]} castShadow>
        <cylinderGeometry args={[0.42, 0.42, 0.07, 16]} />
        {lamb("#8a6238", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 1.55, 0.09]} rotation={[Math.PI / 2, 0, 0]} scale={[1.25, 1, 0.75]}>
        <cylinderGeometry args={[0.34, 0.34, 0.02, 16]} />
        {lamb("#c9a227", { kind: "wood" })}
      </mesh>
      {/* Horseshoe icon. */}
      <mesh position={[0, 1.58, 0.16]} rotation={[Math.PI / 2, 0, Math.PI]} castShadow>
        <torusGeometry args={[0.2, 0.045, 6, 14, Math.PI * 1.35]} />
        {lamb("#4a4a50", { kind: "metal" })}
      </mesh>
    </group>
  );
}

export function MapleRace() {
  useEffect(() => {
    window.__mapleRace = { results: debugMapleResults, state: mapleRaceState, cancel: cancelMapleRace, ride: debugMapleRide, drive: () => drive.cur && { i: drive.cur.i, n: drive.cur.path.length, spd: drive.cur.spd }, pos: () => ({ x: live.x, z: live.z, y: live.y, mounted: live.mounted, house: live.house }) };
  }, []);
  const vis = useRef<THREE.Group>(null);
  const buckRef = useRef<THREE.Group>(null);
  const gates = useMemo(() => RACE_GATES, []);
  useFrame((_, dt0) => {
    const dt = Math.min(drive.cur ? 0.28 : 0.1, dt0);
    stepDrive(dt);
    stepRace(dt);
    const r = run.cur;
    const g = buckRef.current;
    if (g) {
      if (r && r.mode === "versus" && !r.done) {
        g.position.set(r.buckX, r.buckY, r.buckZ);
        g.rotation.y = r.buckYaw;
      } else {
        g.position.set(BUCK_WAIT.x, heightAt(BUCK_WAIT.x, BUCK_WAIT.z), BUCK_WAIT.z);
        g.rotation.y = 2.4;
      }
    }
    if (vis.current) vis.current.visible = Math.hypot(live.x - MAPLE_AT.x, live.z - MAPLE_AT.z) < 220;
  });
  return (
    <group ref={vis}>
      {gates.map((g, i) => (
        <RaceRing key={i} g={g} idx={i} kind={i === 0 ? "gold" : "check"} />
      ))}
      <RaceRing g={VS_START} idx={-1} kind="purple" />
      {MAPLE_LOGS.map((h, i) => (
        <RaceLog key={i} h={h} />
      ))}
      <RanchSign />
      <group ref={buckRef} position={[BUCK_WAIT.x, heightAt(BUCK_WAIT.x, BUCK_WAIT.z), BUCK_WAIT.z]} rotation={[0, 2.4, 0]}>
        <ShinyBlackHorse />
        <BuckRider />
      </group>
    </group>
  );
}
