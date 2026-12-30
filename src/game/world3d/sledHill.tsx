// Run 155 SLED_HILL (brief 18): shield sledding. A snowy tunnel in Oakstead Field leads to Sled Hill. Step onto the
// slope with a shield and he drops onto it and sleds by himself; steer left/right (keys, stick or pad), the banks
// push him back to the middle, snow sprays behind. At the bottom a pin keeper's rack: pay the fee at the top, sled
// into the ten pins, knock them all down to win. Leaving through the bottom tunnel goes back to the field.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sfx } from "../audio";
import { useGame } from "../store";
import { consumeJump, moveAxes, peekJump } from "../input";
import { Humanoid } from "./actors";
import { heightAt } from "./field";
import { live } from "./live";
import { registerMini } from "./minigame";
import { CLIFF_Z, SledIgloo, collideIgloo } from "./sledIgloo";
import { beginRealm, onSurface } from "./realms";
import { ISLAND_ON } from "./island/islandShape";
import { ISLE_SLED_WEST, SLED, SLED_END, SLED_HALF, SLED_PINS, SLED_RAMP, SLED_SLOPE0, SLED_SLOPE1, SLED_TOP, inSledZone, sledBankPushSlope, sledBankSlope, sledFlipPose, sledFloor, sledHeight, sledRamp } from "./sledShape";
import { softDot } from "./softDot";

/** The tunnel mouth in Oakstead Field (east side), opening west toward the castle path. */
export const SLED_GATE = { x: 140, z: 70 };
export const PIN_FEE = 10;
export const PIN_PRIZE = 50;
export const PIN_N = 10;
const KEEPER = { x: SLED.x + 5, z: SLED_TOP + 3 };

type Pin = { x: number; z: number; y: number; vx: number; vz: number; vy: number; rx: number; rz: number; spin: number; down: boolean };
type PinRun = { paid: boolean; pins: Pin[]; doneT: number; result: string };
export const pinRun: { cur: PinRun | null } = { cur: null };

function rack(): Pin[] {
  const out: Pin[] = [];
  let k = 0;
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i <= row; i++) {
      const x = SLED_PINS.x + (i - row / 2) * 0.62;
      const z = SLED_PINS.z + row * 0.55;
      out.push({ x, z, y: 0, vx: 0, vz: 0, vy: 0, rx: 0, rz: 0, spin: 0, down: false });
      k++;
    }
  }
  void k;
  return out;
}

export function onSledHill() {
  return live.realm === "sled" || (ISLAND_ON && onSurface() && inSledZone(live.x, live.z));
}

export function collideSled(nx: number, nz: number) {
  if (!onSledHill()) return null;
  // Island Plan Phase 3: the surface hill is open land. Keep the old rails only in the far realm.
  if (ISLAND_ON && live.realm !== "sled") return collideIgloo(nx, nz);
  let x = nx;
  let z = nz;
  // Run 158 b21: on foot he can climb the gentle banks a good way up (the sled keeps its own SLED_HALF + 1 rail).
  const lim = SLED_HALF + 11;
  if (x < SLED.x - lim) x = SLED.x - lim;
  if (x > SLED.x + lim) x = SLED.x + lim;
  if (z < SLED_TOP - 6) z = SLED_TOP - 6;
  {
    // Run 158 b33: the big igloo reaches the top pad, so the sled bumps it too.
    const ig = collideIgloo(x, z);
    if (ig) { x = ig.x; z = ig.z; }
  }
  if (z > SLED_END + 1) z = SLED_END + 1;
  return x === nx && z === nz ? null : { x, z };
}

/** Island Plan Phase 3: name the hill when you walk onto the snow (the cut itself is still "The Stone Road"). */
export function watchIsleSled() {
  if (!ISLAND_ON || !onSurface() || live.realmWarp || live.roomWarp || live.house) return;
  if (!inSledZone(live.x, live.z)) return;
  if (live.banner && live.banner !== "Sled Hill" && live.banner !== "The Stone Road") return;
  if (live.banner !== "Sled Hill") {
    live.banner = "Sled Hill";
    live.bannerMs = 1400;
  }
}

/** The tunnel mound: solid except its mouth on the west side. */
export function collideSledGate(nx: number, nz: number) {
  const dx = nx - SLED_GATE.x;
  const dz = nz - SLED_GATE.z;
  const d = Math.hypot(dx, dz);
  if (d > 3.2) return null;
  if (dx < 0 && Math.abs(dz) < 1.1) return null;
  const s = 3.2 / (d || 0.001);
  return { x: SLED_GATE.x + dx * s, z: SLED_GATE.z + dz * s };
}

// Run 158 b35 (Payton): the keeper is paid ONCE (saved as quests.sledPaid). That first time he explains shield
// sledding, line by line; after that talking to him just sets the pins back up for free.
const SLED_TIPS = [
  "Thanks! Here's how shield sledding works.",
  "Hold your shield out, run DOWNHILL and jump: you drop onto the shield and slide.",
  "Steer left and right. Riding up the sides slows you down, so stay in the middle to go fast.",
  "Hit the snow kicker in the middle of the run for a backflip!",
  "Knock all ten pins over at the bottom. Come back any time, the pins are free now.",
];
const TIP_MS = 3400;
const tips: { lines: string[]; t: number } = { lines: [], t: 0 };

function sayTips(dt: number) {
  if (!tips.lines.length) return;
  tips.t -= dt * 1000;
  if (tips.t > 0) return;
  live.banner = tips.lines.shift()!;
  live.bannerMs = TIP_MS;
  tips.t = TIP_MS;
}

export function sledPaid() {
  return Boolean((useGame.getState().quests ?? {}).sledPaid);
}

function startPins() {
  const g = useGame.getState();
  if (sledPaid()) {
    pinRun.cur = { paid: true, pins: rack(), doneT: 0, result: "" };
    sfx.select();
    live.banner = "Pins are up! Shield out, run downhill and jump to sled.";
    live.bannerMs = 2800;
    return;
  }
  if (g.coins < PIN_FEE) {
    live.banner = `The pin keeper wants ${PIN_FEE} coins (only once).`;
    live.bannerMs = 2400;
    sfx.locked();
    return;
  }
  useGame.setState({ coins: g.coins - PIN_FEE });
  g.setQuest("sledPaid", 1);
  pinRun.cur = { paid: true, pins: rack(), doneT: 0, result: "" };
  sfx.buy();
  tips.lines = SLED_TIPS.slice();
  tips.t = 0;
}

/** Run 158 b35: start a sled anywhere on the hill - shield out, running downhill, jump. Called from the jump branch. */
export function trySledJump(speed: number) {
  if (!onSledHill() || live.sled || live.realmWarp) return false;
  if (!live.shieldUp || !useGame.getState().hasShield) return false;
  if (live.z > SLED_SLOPE1 || live.z < SLED_TOP) return false;
  if (Math.abs(speed) < 1.6) return false;
  // running down a steep slope he skims the snow (not always "grounded"), so just need to be near it
  if (live.y - heightAt(live.x, live.z) > 0.7) return false;
  const fx = -Math.sin(live.yaw);
  const fz = -Math.cos(live.yaw);
  const drop = heightAt(live.x, live.z) - heightAt(live.x + fx * 1.2, live.z + fz * 1.2);
  if (drop < 0.06) return false;
  const v = Math.max(3, Math.abs(speed));
  live.sled = { vx: fx * v, vz: Math.max(1.5, fz * v), t: 0, hop: 0.35, vy: 2.4 };
  sfx.jump();
  live.hint = "Steer left and right!";
  return true;
}

function finishPins() {
  const r = pinRun.cur;
  if (!r || r.result) return;
  const n = r.pins.filter((p) => p.down).length;
  const st = useGame.getState();
  if (n === PIN_N) {
    if (!(st.quests ?? {}).sledPins) {
      st.setQuest("sledPins", 1);
      st.addCoins(PIN_PRIZE);
      r.result = `Strike! All ten! +${PIN_PRIZE} coins`;
      sfx.secretFound();
    } else {
      st.addCoins(15);
      r.result = "Strike again! +15 coins";
      sfx.win();
    }
  } else {
    r.result = `${n} of ${PIN_N} pins. Talk to the keeper to set them up again.`;
    sfx.miss();
  }
  live.banner = r.result;
  live.bannerMs = 3200;
}

/** One sled tick from the player loop (runs while the normal controls are frozen by live.sled). */
export function stepSled(dt: number, talk: boolean) {
  const onHill = onSledHill();
  live.nearSledder = onHill && !live.sled && Math.hypot(live.x - KEEPER.x, live.z - KEEPER.z) < 2.8;
  if (!onHill) {
    live.sled = null;
    return false;
  }
  let took = false;
  if (talk && live.nearSledder) {
    startPins();
    took = true;
  }
  // Leave by the bottom tunnel. Island Plan Phase 3 (flag): already on the surface, just walk back.
  if (!ISLAND_ON && !live.sled && !live.realmWarp && Math.abs(live.x - SLED.x) < 1.6 && live.z > SLED_END - 0.6) {
    // Run 177 FIELD_HUB: surface redirect lands at the east hub cut when armed.
    beginRealm("surface", "", SLED_GATE.x - 4.2, SLED_GATE.z, Math.PI / 2);
    pinRun.cur = null;
    return took;
  }
  const s = live.sled;
  sayTips(dt);
  if (!s) {
    // Run 158 b35: no auto-sled any more (it used to grab him and turn him round when he walked up the slope).
    return took;
  }
  s.t += dt;
  // Run 430 SURF_JUMP (Payton t1246u): jump (Y / Space) while shield surfing hops him and the shield up a little,
  // and the surf keeps going when he lands.
  if (s.hop < 0.05 && !s.flipV && peekJump() && consumeJump()) {
    s.vy = 5.2;
    s.hop = 0.01;
    sfx.sledHop();
  }
  live.shieldUp = false; // b35: he stands on it, so it is not also in his hand
  live.shieldKneel = false;
  const { steer } = moveAxes();
  const z = live.z;
  const grade = Math.max(0, (sledFloor(z - 0.5) - sledFloor(z + 0.5)));
  const runout = z > SLED_SLOPE1;
  let az = 9.8 * grade * 0.62 - 0.012 * s.vz * s.vz - (runout ? 1.9 : 0.25);
  if (s.vz < 0.5 && az < 0) az = -s.vz / Math.max(dt, 0.016);
  s.vz = Math.max(0, s.vz + az * dt);
  // Steering eases toward the stick; the banks push back toward the middle.
  // Run 158 b21: the banks are gentle now; the push keeps the old steep bank's strength so the ride feels the same.
  const bdx = live.x - SLED.x;
  const bankPush = -Math.sign(bdx) * sledBankPushSlope(Math.abs(bdx)) * 5.5;
  const want = steer * Math.min(8, 3 + s.vz * 0.4);
  s.vx += (want - s.vx) * (1 - Math.exp(-dt * 3.2)) + bankPush * dt;
  // Run 158 b35: riding up the sides costs speed (climbing trades speed for height, plus a little extra drag).
  {
    const slope = sledBankSlope(Math.abs(bdx));
    const climb = s.vx * Math.sign(bdx) * slope;
    if (s.hop === 0 && slope > 0) {
      // up on the side the snow is deep and soft (drag grows with the slope), and climbing it costs speed too
      const v = Math.hypot(s.vx, s.vz) || 1;
      const lose = (climb > 0 ? 9.8 * climb / Math.max(v, 1.5) + 2 * climb : 0) + 2.2 * slope;
      const nv = Math.max(0, v - lose * dt);
      s.vz *= nv / v;
    }
  }
  const prevZ = live.z;
  live.x += s.vx * dt;
  live.z += s.vz * dt;
  // Run 158 b23 RAMP: crossing the kicker's lip throws him up into a full backflip; he lands clean on the run.
  if (prevZ <= SLED_RAMP.z && live.z > SLED_RAMP.z && s.hop < 0.2 && Math.abs(live.x - SLED.x) < SLED_RAMP.half && s.vz > 3) {
    s.hop += sledRamp(live.x, SLED_RAMP.z - 0.01);
    s.vy = 5.5 + Math.min(3.5, s.vz * 0.22);
    s.flipV = s.vy;
    s.flip = 0;
    sfx.swing();
  }
  const lim = SLED_HALF + 10;
  if (live.x < SLED.x - lim) {
    live.x = SLED.x - lim;
    s.vx = Math.abs(s.vx) * 0.3;
  }
  if (live.x > SLED.x + lim) {
    live.x = SLED.x + lim;
    s.vx = -Math.abs(s.vx) * 0.3;
  }
  if (live.z > SLED_END - 1) {
    live.z = SLED_END - 1;
    s.vz = 0;
  }
  // Bumps throw him up a little at speed.
  const g = heightAt(live.x, live.z);
  s.vy -= 18 * dt;
  s.hop = Math.max(0, s.hop + s.vy * dt);
  const ahead = heightAt(live.x, live.z + 0.6);
  if (s.flipV) {
    // The flip finishes while he is still a little above the snow, so the landing is always upright.
    s.flip = Math.min(1, (s.flipV - s.vy) / (1.55 * s.flipV));
    if (s.hop === 0) {
      s.flip = 0;
      s.flipV = 0;
      live.landSquash = 1;
      sfx.step();
      if (!live.hint) live.hint = "Backflip!";
    }
  }
  if (s.hop === 0 && !s.flipV) s.vy = Math.max(0, (g - ahead) < -0.12 && s.vz > 9 && sledRamp(live.x, live.z) === 0 ? 2.6 : 0);
  live.y = g + s.hop + 0.18;
  live.yaw = Math.atan2(-s.vx, -s.vz);
  live.speed = 0;
  live.grounded = s.hop === 0;
  live.crouch = true;
  live.sledSpeed = Math.hypot(s.vx, s.vz);
  // Pins.
  const r = pinRun.cur;
  if (r && !r.result) {
    for (const p of r.pins) {
      if (p.down) continue;
      if (Math.hypot(p.x - live.x, p.z - live.z) < 0.85 && live.sledSpeed > 1.5) knock(p, s.vx * 0.9, s.vz * 0.9 + 1);
    }
  }
  if ((runout || s.t > 0.8) && s.hop === 0 && s.vz < 0.4 && Math.abs(s.vx) < 0.6) {
    live.sled = null;
    live.crouch = false;
    live.grounded = true;
    live.y = g;
    live.sledSpeed = 0;
    sfx.step();
    if (r && !r.result) r.doneT = 0.001;
  }
  return took;
}

function knock(p: Pin, vx: number, vz: number) {
  p.down = true;
  p.vx = vx + (Math.random() - 0.5) * 3;
  p.vz = vz;
  p.vy = 3 + Math.random() * 2.5;
  p.spin = (Math.random() - 0.5) * 14;
  sfx.knock();
}

function stepPins(dt: number) {
  const r = pinRun.cur;
  if (!r) return;
  for (const p of r.pins) {
    if (!p.down) continue;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.vy -= 14 * dt;
    p.y = Math.max(0, p.y + p.vy * dt);
    if (p.y === 0) {
      p.vy = Math.abs(p.vy) > 2 ? -p.vy * 0.3 : 0;
      p.vx *= Math.exp(-dt * 3);
      p.vz *= Math.exp(-dt * 3);
    }
    p.rx = Math.min(Math.PI / 2, p.rx + dt * 9);
    p.rz += p.spin * dt;
    p.spin *= Math.exp(-dt * 2);
    const sp = Math.hypot(p.vx, p.vz);
    if (sp > 1) {
      for (const o of r.pins) {
        if (o.down || Math.hypot(o.x - p.x, o.z - p.z) > 0.55) continue;
        knock(o, p.vx * 0.7, p.vz * 0.7);
      }
    }
  }
  // Settle: once he's stopped and the pins have, count them.
  if (r.doneT > 0 && !r.result) {
    r.doneT += dt;
    if (r.doneT > 1.6) finishPins();
  }
  if (r.result) {
    r.doneT += dt;
    if (r.doneT > 6) pinRun.cur = null;
  }
}

registerMini({
  id: "sled-pins",
  hud: () => {
    const r = pinRun.cur;
    if (!r) return null;
    const n = r.pins.filter((p) => p.down).length;
    return { title: "Pin hill", info: r.result || `Pins down ${n} / ${PIN_N}` };
  },
  cancel: () => {
    pinRun.cur = null;
  },
});

const rnd = (k: number) => {
  const v = Math.sin(k * 51.3 + 7.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The surface tunnel mound in Oakstead Field. */
export function SledGate() {
  const y = heightAt(SLED_GATE.x, SLED_GATE.z);
  useFrame(() => {
    if (live.realm && live.realm !== "surface") return;
    if (live.realmWarp || live.roomWarp || live.house || live.gateCross) return;
    if (Math.hypot(live.x - (SLED_GATE.x - 1.4), live.z - SLED_GATE.z) < 1.0) {
      sfx.wind();
      beginRealm("sled", "Sled Hill", SLED.x, SLED_TOP + 1.5, Math.PI);
    }
  });
  return (
    <group position={[SLED_GATE.x, y, SLED_GATE.z]}>
      <mesh position={[0.4, 0.6, 0]} scale={[3.3, 2.5, 3.3]}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshLambertMaterial color="#8a8f96" flatShading />
      </mesh>
      <mesh position={[0.4, 2.2, 0]} scale={[2.6, 1.2, 2.6]}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshLambertMaterial color="#f2f6fa" flatShading />
      </mesh>
      <mesh position={[-2.95, 0.9, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <circleGeometry args={[1.05, 16]} />
        <meshBasicMaterial color="#050608" />
      </mesh>
      <mesh position={[-2.98, 0.9, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <torusGeometry args={[1.08, 0.18, 6, 16, Math.PI]} />
        <meshLambertMaterial color="#e8f0f8" />
      </mesh>
      {/* Sign: a little sled on a post. */}
      <group position={[-3.6, 0, 1.9]}>
        <mesh position={[0, 0.7, 0]}>
          <boxGeometry args={[0.1, 1.4, 0.1]} />
          <meshLambertMaterial color="#6a4a2a" />
        </mesh>
        <mesh position={[0, 1.4, 0]}>
          <boxGeometry args={[0.8, 0.5, 0.06]} />
          <meshLambertMaterial color="#c8a070" />
        </mesh>
        <mesh position={[0, 1.38, 0.04]} rotation={[0, 0, 0]}>
          <circleGeometry args={[0.16, 12]} />
          <meshLambertMaterial color="#3a6ab0" />
        </mesh>
      </group>
    </group>
  );
}

const KEEPER_LOOK = { tunic: "#b0423a", sash: "#f2e2b0", hair: "#8a5a32", skin: "#e0b088", boots: "#4a3020", pants: "#3a3a5a" };

/** Sled Hill itself: snow ground, banks of pines, flags, the keeper, the pins, the spray and the shield under him. */
export function SledHill() {
  const root = useRef<THREE.Group>(null);
  const snowLight = useRef<THREE.HemisphereLight>(null);
  const pins = useRef<(THREE.Group | null)[]>([]);
  const shield = useRef<THREE.Group>(null);
  const spray = useRef<THREE.InstancedMesh>(null);
  const keeper = useRef<THREE.Group>(null);
  const gait = useRef(false);
  const wave = useRef(false);
  const look = useMemo(() => KEEPER_LOOK as never, []);
  const ground = useMemo(() => {
    // Run 158 b21 SNOW: lit snow with blue-grey shading on the slopes facing away from the sun and in the hollows,
    // a soft per-vertex colour drift, and far wider (open snowfields either side).
    const w = 200;
    const len = SLED_END - SLED_TOP + 60;
    const g = new THREE.PlaneGeometry(w, len, 100, 140);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const cz = (SLED_TOP + SLED_END) / 2;
    for (let i = 0; i < pos.count; i++) {
      let x = SLED.x + pos.getX(i);
      let z = cz + pos.getZ(i);
      // Island: keep snow east of the ridge and on the hill itself (not over the Giant Tree to the south).
      if (ISLAND_ON && x < ISLE_SLED_WEST) x = ISLE_SLED_WEST;
      if (ISLAND_ON && z < SLED_TOP - 20) z = SLED_TOP - 20;
      pos.setXYZ(i, x, sledHeight(x, z) + 0.08, z);
    }
    g.computeVertexNormals();
    const nrm = g.attributes.normal as THREE.BufferAttribute;
    const sun = new THREE.Vector3(0.45, 0.8, -0.4).normalize();
    const hi = new THREE.Color("#fbfdff");
    const lo = new THREE.Color("#b4c4da");
    const warm = new THREE.Color("#fff6ec");
    const c = new THREE.Color();
    const col: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const l = Math.max(0, nrm.getX(i) * sun.x + nrm.getY(i) * sun.y + nrm.getZ(i) * sun.z);
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const drift = Math.sin(x * 0.11 + z * 0.07) * 0.5 + Math.sin(x * 0.037 - z * 0.05) * 0.5;
      c.copy(lo).lerp(hi, Math.min(1, Math.max(0, (l - 0.55) / 0.4)));
      if (drift > 0.4) c.lerp(warm, (drift - 0.4) * 0.5);
      else if (drift < -0.4) c.lerp(lo, (-drift - 0.4) * 0.35);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return g;
  }, []);
  const trees = useMemo(() => {
    // Snowy pines out on the banks and snowfields, only where the ground is gentle (none stuck into a slope), planted
    // at the lowest point of the trunk's footprint.
    const out: { x: number; z: number; y: number; s: number; r: number }[] = [];
    // Run 158 b32 DECLUTTER: eight groves of pines out on the banks (the snowfields between them open), not 90
    // trees sprinkled everywhere.
    for (let k = 0; k < 400 && out.length < 44; k++) {
      const g = k % 8;
      const side = g % 2 ? 1 : -1;
      const gz = SLED_TOP - 10 + (((g * 5) % 8) / 7) * (SLED_END - SLED_TOP + 20);
      const gx = SLED.x + side * (SLED_HALF + 22 + rnd(g + 70) * 40);
      const a = rnd(k + 31) * Math.PI * 2;
      const rr = Math.sqrt(rnd(k + 47)) * 11;
      const z = gz + Math.sin(a) * rr;
      const x = gx + Math.cos(a) * rr;
      if (ISLAND_ON && (x < ISLE_SLED_WEST + 2 || z < SLED_TOP - 4)) continue;
      const h0 = sledHeight(x, z);
      const sl = Math.max(Math.abs(sledHeight(x + 1, z) - sledHeight(x - 1, z)), Math.abs(sledHeight(x, z + 1) - sledHeight(x, z - 1))) / 2;
      if (sl > 0.5) continue;
      if (z < CLIFF_Z + 4) continue; // Run 158 b25: the back cliff
      const foot = Math.min(h0, sledHeight(x + 0.5, z), sledHeight(x - 0.5, z), sledHeight(x, z + 0.5), sledHeight(x, z - 0.5));
      out.push({ x, z, y: foot - 0.1, s: 0.8 + rnd(k + 3) * 1.0, r: rnd(k + 5) * 6.28 });
    }
    return out;
  }, []);
  const treeGeo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    const m = new THREE.Matrix4();
    const tint = (g: THREE.BufferGeometry, hex: string) => {
      const ng = g.index ? g.toNonIndexed() : g;
      const c = new THREE.Color(hex);
      const n = ng.attributes.position!.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
      ng.setAttribute("color", new THREE.BufferAttribute(col, 3));
      ng.deleteAttribute("uv");
      return ng;
    };
    for (const t of trees) {
      const base = new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.r), new THREE.Vector3(t.s, t.s, t.s));
      const trunk = new THREE.CylinderGeometry(0.13, 0.22, 1.1, 6);
      trunk.applyMatrix4(m.makeTranslation(0, 0.5, 0).premultiply(base));
      parts.push(tint(trunk, "#5a3e28"));
      for (let i = 0; i < 3; i++) {
        const r = 1.45 - i * 0.38;
        const h = 1.7 - i * 0.2;
        const tier = new THREE.ConeGeometry(r, h, 7);
        tier.applyMatrix4(new THREE.Matrix4().makeRotationY(i * 0.7).premultiply(m.makeTranslation(0, 1.3 + i * 1.05, 0)).premultiply(base));
        parts.push(tint(tier, i === 1 ? "#2c5440" : "#2f5a44"));
        const cap = new THREE.ConeGeometry(r * 0.72, h * 0.62, 7);
        cap.applyMatrix4(new THREE.Matrix4().makeRotationY(i * 0.7).premultiply(m.makeTranslation(0, 1.62 + i * 1.05, 0)).premultiply(base));
        parts.push(tint(cap, "#eef4fb"));
      }
    }
    const g = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    g.computeBoundingSphere();
    return g;
  }, [trees]);
  const sparkle = useMemo(() => {
    const n = 900;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let x = SLED.x + (rnd(i + 400) - 0.5) * 70;
      let z = SLED_TOP - 10 + rnd(i + 900) * (SLED_END - SLED_TOP + 20);
      if (ISLAND_ON && x < ISLE_SLED_WEST) x = ISLE_SLED_WEST + 0.4;
      if (ISLAND_ON && z < SLED_TOP - 4) z = SLED_TOP - 4;
      p.set([x, sledHeight(x, z) + 0.06, z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  const sparkMat = useRef<THREE.PointsMaterial>(null);
  const parts = useMemo(() => Array.from({ length: 80 }, () => ({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, t: 9 })), []);
  const o = useMemo(() => new THREE.Object3D(), []);
  const nextP = useRef(0);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const on = onSledHill();
    // Island: the hill is a real place on the surface, so the snow stays visible as you walk up from the cut.
    if (root.current) root.current.visible = on || ISLAND_ON;
    if (snowLight.current) snowLight.current.visible = on;
    if (!on) return;
    if (sparkMat.current) sparkMat.current.opacity = 0.55 + Math.sin(performance.now() * 0.004) * 0.25;
    stepPins(dt);
    const r = pinRun.cur;
    pins.current.forEach((m, i) => {
      if (!m) return;
      const p = r?.pins[i];
      m.visible = Boolean(p);
      if (!p) return;
      m.position.set(p.x, heightAt(p.x, p.z) + p.y, p.z);
      m.rotation.set(p.rx, p.rz, 0);
    });
    if (keeper.current) {
      keeper.current.position.set(KEEPER.x, heightAt(KEEPER.x, KEEPER.z), KEEPER.z);
      keeper.current.rotation.y = Math.atan2(-(live.x - KEEPER.x), -(live.z - KEEPER.z));
    }
    wave.current = Math.hypot(live.x - KEEPER.x, live.z - KEEPER.z) < 8;
    const s = live.sled;
    if (shield.current) {
      shield.current.visible = Boolean(s);
      if (s) {
        // Run 158 b35: in the flip the shield stays under his feet (same pivot as the body), not spinning on its own.
        const fp = sledFlipPose(s.flip ?? 0);
        const oz = s.flip ? fp.oz : 0;
        const oy = s.flip ? fp.oy : 0;
        // feet sit at the body origin; rotate the shield's -0.12 drop about the same pivot too
        const dy = -0.12 * Math.cos(fp.th), dz = 0.12 * Math.sin(fp.th);
        shield.current.position.set(live.x + Math.sin(live.yaw) * (oz - (s.flip ? dz : 0)), live.y + oy + (s.flip ? dy : -0.12), live.z + Math.cos(live.yaw) * (oz - (s.flip ? dz : 0)));
        shield.current.rotation.order = "YXZ";
        shield.current.rotation.set(s.flip ? fp.th : 0, live.yaw, 0);
      }
    }
    // Snow spray off the shield's tail, more the faster he goes and when he carves.
    if (s && (live.sledSpeed ?? 0) > 2) {
      const n = Math.min(4, 1 + Math.floor((live.sledSpeed ?? 0) / 5) + (Math.abs(s.vx) > 3 ? 1 : 0));
      for (let k = 0; k < n; k++) {
        const p = parts[nextP.current++ % parts.length]!;
        p.x = live.x + (Math.random() - 0.5) * 0.6;
        p.z = live.z - 0.4;
        p.y = live.y - 0.05;
        p.vx = -s.vx * 0.3 + (Math.random() - 0.5) * 2.4;
        p.vz = -s.vz * 0.15 + (Math.random() - 0.5);
        p.vy = 1.2 + Math.random() * 2.2;
        p.t = 0;
      }
    }
    if (spray.current) {
      parts.forEach((p, i) => {
        p.t += dt;
        p.vy -= 6 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const alive = p.t < 0.8;
        o.position.set(p.x, alive ? p.y : -999, p.z);
        o.scale.setScalar(alive ? 0.08 + p.t * 0.25 : 0.001);
        o.updateMatrix();
        spray.current!.setMatrixAt(i, o.matrix);
      });
      spray.current.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <group ref={root} visible={false}>
      <hemisphereLight ref={snowLight} args={["#eaf2ff", "#9aa8b8", 0.6]} />
      <mesh geometry={ground} receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      {/* Glints: tiny bright specks in the snow that shimmer. */}
      <points geometry={sparkle}>
        <pointsMaterial map={softDot()} ref={sparkMat} color="#ffffff" size={0.144} sizeAttenuation transparent opacity={0.7} depthWrite={false} toneMapped={false} />
      </points>
      {/* All pines bake into one mesh (iPad: one draw, not ~600). */}
      <mesh geometry={treeGeo}>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>
      <SledRampArt />
      <SledIgloo />
      {/* Start flags at the lip of the slope. */}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[SLED.x + sd * 5, sledHeight(SLED.x + sd * 5, SLED_SLOPE0), SLED_SLOPE0]}>
          <mesh position={[0, 1, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 2, 6]} />
            <meshLambertMaterial color="#d8d8d8" />
          </mesh>
          <mesh position={[0.3 * -sd, 1.75, 0]}>
            <boxGeometry args={[0.6, 0.4, 0.03]} />
            <meshLambertMaterial color="#d03a3a" />
          </mesh>
        </group>
      ))}
      {/* The bottom tunnel home. */}
      <group position={[SLED.x, sledHeight(SLED.x, SLED_END), SLED_END + 1.2]}>
        <mesh position={[0, 1.4, 0.6]} scale={[4, 3, 1.8]}>
          <dodecahedronGeometry args={[1, 1]} />
          <meshLambertMaterial color="#8a8f96" flatShading />
        </mesh>
        <mesh position={[0, 1.0, -1.15]}>
          <circleGeometry args={[1.1, 16]} />
          <meshBasicMaterial color="#050608" side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* The pin lane: a blue line and the rack spot. */}
      <mesh position={[SLED_PINS.x, sledHeight(SLED_PINS.x, SLED_PINS.z) + 0.05, SLED_PINS.z + 0.8]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.6, 2.8, 32]} />
        <meshBasicMaterial color="#5a8ad0" />
      </mesh>
      <group ref={keeper} position={[KEEPER.x, sledHeight(KEEPER.x, KEEPER.z), KEEPER.z]}>
        <Humanoid look={look} gait={gait} wave={wave} />
      </group>
      {Array.from({ length: PIN_N }, (_, i) => (
        <group key={i} ref={(m) => { pins.current[i] = m; }} visible={false}>
          <mesh position={[0, 0.32, 0]} scale={[1, 1.6, 1]}>
            <sphereGeometry args={[0.16, 10, 8]} />
            <meshStandardMaterial color="#fbfbf6" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.62, 0]}>
            <cylinderGeometry args={[0.165, 0.165, 0.06, 10]} />
            <meshStandardMaterial color="#d02a2a" />
          </mesh>
          <mesh position={[0, 0.76, 0]}>
            <sphereGeometry args={[0.1, 10, 8]} />
            <meshStandardMaterial color="#fbfbf6" roughness={0.3} />
          </mesh>
        </group>
      ))}
      <group ref={shield} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[0.55, 0.75, 1]}>
          <circleGeometry args={[1, 18]} />
          <meshStandardMaterial color="#6a7a8a" metalness={0.5} roughness={0.4} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, -0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.6, 0.8, 1]}>
          <ringGeometry args={[0.92, 1, 18]} />
          <meshStandardMaterial color="#c8a040" metalness={0.6} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <instancedMesh ref={spray} args={[undefined, undefined, 80]} frustumCulled={false}>
        <sphereGeometry args={[1, 6, 4]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.85} />
      </instancedMesh>
    </group>
  );
}

/** The kicker: packed snow wedge with board edges and two blue marker poles (reads from the top of the run). */
/** The shield under the hero when sledding outside the original Sled Hill ride. */
export function FreeSledShield() {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const s = live.sled;
    m.visible = Boolean(s?.free);
    if (!s?.free) return;
    m.position.set(live.x, live.y - 0.12, live.z);
    m.rotation.order = "YXZ";
    const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
    const h0 = heightAt(live.x, live.z), h1 = heightAt(live.x + fx * 0.6, live.z + fz * 0.6);
    const grade = (h1 - h0) / 0.6;
    // Local -Z is forward: a positive X rotation raises -Z.
    const pitch = s.hop < 0.05 && Number.isFinite(grade) && Math.abs(grade) < 1.5 ? Math.atan(grade) : 0;
    m.rotation.set(pitch, live.yaw, 0);
  });
  return (
    <group ref={ref} visible={false} name="free-shield-sled">
      <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[0.55, 0.75, 1]}>
        <circleGeometry args={[1, 18]} />
        <meshStandardMaterial color="#6a7a8a" metalness={0.5} roughness={0.4} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.6, 0.8, 1]}>
        <ringGeometry args={[0.92, 1, 18]} />
        <meshStandardMaterial color="#c8a040" metalness={0.6} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function SledRampArt() {
  const geo = useMemo(() => {
    const R = SLED_RAMP;
    const nx = 8;
    const nz = 10;
    const g = new THREE.PlaneGeometry(R.half * 2, R.len, nx, nz);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = SLED.x + pos.getX(i);
      const z = R.z - R.len / 2 + pos.getZ(i);
      const zz = Math.min(R.z - 0.01, z);
      pos.setXYZ(i, x, sledHeight(x, zz) + 0.06, z);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const R = SLED_RAMP;
  const lipY = sledHeight(SLED.x, R.z - 0.01);
  const footY = sledHeight(SLED.x, R.z + 0.5);
  return (
    <group>
      <mesh geometry={geo} receiveShadow>
        <meshLambertMaterial color="#eef4fb" />
      </mesh>
      {/* Lip face down to the slope below. */}
      <mesh position={[SLED.x, (lipY + footY) / 2, R.z + 0.02]}>
        <boxGeometry args={[R.half * 2, Math.max(0.2, lipY - footY), 0.1]} />
        <meshLambertMaterial color="#c8d6e8" />
      </mesh>
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <mesh position={[SLED.x + sd * (R.half + 0.05), sledHeight(SLED.x + sd * R.half, R.z - R.len * 0.35) + 0.25, R.z - R.len * 0.5]} rotation={[-Math.atan2(R.h, R.len) * 0.9, 0, 0]}>
            <boxGeometry args={[0.12, 0.3, R.len * 1.02]} />
            <meshLambertMaterial color="#7a5434" />
          </mesh>
          <mesh position={[SLED.x + sd * (R.half + 0.6), sledHeight(SLED.x + sd * (R.half + 0.6), R.z) + 1.0, R.z]}>
            <cylinderGeometry args={[0.05, 0.05, 2, 6]} />
            <meshLambertMaterial color="#3a6ad0" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
