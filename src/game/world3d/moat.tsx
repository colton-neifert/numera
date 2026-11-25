import { payOnce } from "./discovery";
import { rockGeo } from "./rockMat";
import { forwardRef, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { JAIL_Z, KEEP_Z, MOAT_IN, MOAT_OUT, fieldHeight, moatGate, moatRing, onDrawbridge } from "./field";
import { duskAmt, live } from "./live";
import { lamb } from "./mats";
import { sfx } from "../audio";
import { useGame } from "../store";
import { puffAt } from "./fx";
import { waterMaterial } from "./lush/water";
import { GATE_PASS_HALF } from "./house";
import { useDisposable } from "./useDisposable";
import { StaticMerge } from "./staticMerge"; // Run 148 PERF_MERGE

const _end = new THREE.Vector3();
const _post = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const HINGE_Z = KEEP_Z - MOAT_IN + 0.2;
const LEN = MOAT_OUT - MOAT_IN + 1.4;
/** Fits the gatehouse arch (passage ±GATE_PASS_HALF) so the span reads as running through the gate, not past it. */
const BRIDGE_W = GATE_PASS_HALF * 2 - 0.2;
/** Visible length when fully raised: tucks under the gatehouse roofline (wing parapets ~7.06 m). */
const RAISED_LEN = 6.2;
/** Hinge posts and chain anchors stay below the gatehouse roof too. */
const POST_H = 6.5;

export function collideCastleGate(nx: number, nz: number): { x: number; z: number } | null {
  if (live.house) return null;
  // Inside the gate passage (ground level, not up on the battlements) the wing walls hold you in.
  const lim = GATE_PASS_HALF - 0.1;
  if (
    Math.abs(nz - JAIL_Z) < 6.6 &&
    Math.abs(live.x) <= lim + 0.05 &&
    Math.abs(nx) > lim &&
    live.y < fieldHeight(0, JAIL_Z) + 2.5
  ) {
    return { x: Math.sign(nx) * lim, z: nz };
  }
  if (live.gateCross || moatGate.down > 0.72) return null;
  if (Math.abs(nx) > GATE_PASS_HALF + 1.5 || Math.abs(nz - HINGE_Z) > 0.85) return null;
  return { x: nx, z: nz < HINGE_Z ? HINGE_Z - 0.9 : HINGE_Z + 0.9 };
}

let gateLatch = false;
let gateCoolUntil = 0;
/**
 * The keep gate is a controlled crossing: stepping into the gate mouth on foot (bridge down) fades out, walks you
 * through the passage, and fades back in on the far side, clear of the mouth so it can't re-fire. A latch (until you
 * leave the mouth) plus a 2 s cooldown stop any double trigger. Riders still pass straight through.
 */
function watchCastleGate() {
  const open = moatGate.down > 0.9;
  const inMouth = Math.abs(live.x) < GATE_PASS_HALF + 1.2 && live.z > HINGE_Z - 1.2 && live.z < HINGE_Z + 1.4;
  if (!inMouth) gateLatch = false;
  if (!open || live.house || !inMouth || gateLatch) return;
  gateLatch = true;
  if (live.mounted || live.swim || live.gateCross || live.roomWarp || live.realmWarp || live.playT < gateCoolUntil) {
    if (live.mounted && live.z > HINGE_Z) {
      live.banner = "The Keep";
      live.bannerMs = 1200;
    }
    return;
  }
  gateCoolUntil = live.playT + 2;
  const inward = live.z < HINGE_Z + 0.1;
  const x = Math.max(-1.2, Math.min(1.2, live.x));
  live.gateCross = {
    t: 0,
    phase: "out",
    x,
    z: inward ? HINGE_Z + 2.9 : HINGE_Z - 3.4,
    yaw: inward ? Math.PI : 0,
    name: inward ? "The Keep" : "",
    walkX: x,
    walkZ: inward ? HINGE_Z + 1.2 : HINGE_Z - 1.2,
  };
  if (inward) {
    live.banner = "The Keep";
    live.bannerMs = 1600;
  }
}

export function collideMoat(nx: number, nz: number): { x: number; z: number } | null {
  if (live.house || onDrawbridge(nx, nz)) return null;
  if (!live.mounted) return null;
  if (moatRing(nx, nz) < 0.2) return null;
  const dx = nx;
  const dz = nz - KEEP_Z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const mid = (MOAT_IN + MOAT_OUT) * 0.5;
  const target = dist < mid ? MOAT_IN - 0.85 : MOAT_OUT + 0.85;
  const s = target / dist;
  return { x: dx * s, z: KEEP_Z + dz * s };
}

/**
 * Run 145: the water is one flat ring at the keep's ground - 0.55, but on the east/south-east side the outer bank
 * dips up to 0.24 m below that, so the water's edge sat on nothing. Rather than reshape the bank, the surface
 * sinks there: per angle, the lowest outer-bank ground (just inside the edge to 2.5 m out) minus 0.1 m, min-filtered
 * then blurred round the ring so it eases over ~40 degrees. Up to 0.34 m on the east, 0 where the bank is high.
 * The inner bank stays at least 0.14 m over the original level, so it only shows a little more there.
 */
const MOAT_STEPS = 72;
export function moatDrops(waterY: number) {
  const raw: number[] = [];
  for (let k = 0; k < MOAT_STEPS; k++) {
    const b = (k / MOAT_STEPS) * Math.PI * 2;
    let m = Infinity;
    for (let r = MOAT_OUT - 0.3; r <= MOAT_OUT + 2.5; r += 0.25) m = Math.min(m, fieldHeight(Math.sin(b) * r, KEEP_Z - Math.cos(b) * r));
    raw.push(Math.min(0, m - waterY - 0.1));
  }
  const at = (a: number[], k: number) => a[((k % MOAT_STEPS) + MOAT_STEPS) % MOAT_STEPS]!;
  // Widen the dip first (min over +-3 steps) so the blur below never makes it shallower than needed.
  let d = raw.map((_, k) => Math.min(at(raw, k - 3), at(raw, k - 2), at(raw, k - 1), at(raw, k), at(raw, k + 1), at(raw, k + 2), at(raw, k + 3)));
  for (let pass = 0; pass < 2; pass++) d = d.map((_, k) => (at(d, k - 2) + at(d, k - 1) + at(d, k) + at(d, k + 1) + at(d, k + 2)) / 5);
  return d;
}
function moatDropAt(drops: number[], b: number) {
  const f = (((b / (Math.PI * 2)) % 1) + 1) % 1 * MOAT_STEPS;
  const k = Math.floor(f);
  const t = f - k;
  return drops[k % MOAT_STEPS]! * (1 - t) + drops[(k + 1) % MOAT_STEPS]! * t;
}

function MoatWater() {
  const mesh = useRef<THREE.Mesh>(null);
  const y = fieldHeight(0, KEEP_Z) - 0.55;
  const geo = useDisposable(() => {
    // Radial segments matter: aEdge is per vertex, and a 1-segment ring put every vertex on the bank (all foam).
    const g = new THREE.RingGeometry(MOAT_IN + 0.35, MOAT_OUT - 0.25, 64, 6);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const edge = new Float32Array(pos.count);
    const mid = (MOAT_IN + MOAT_OUT) * 0.5;
    const half = (MOAT_OUT - MOAT_IN) * 0.5;
    const drops = moatDrops(y);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const pz = pos.getZ(i);
      pos.setY(i, moatDropAt(drops, Math.atan2(px, -pz)));
      // Squared so most of the moat reads deep and only the last metre near the bank goes pale.
      edge[i] = Math.pow(Math.min(1, Math.abs(Math.hypot(px, pz) - mid) / half), 2.2);
      pos.setX(i, px);
      pos.setZ(i, KEEP_Z + pz);
    }
    g.setAttribute("aEdge", new THREE.BufferAttribute(edge, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }, []);
  useFrame(({ clock }) => {
    if (mesh.current) mesh.current.position.y = y + Math.sin(clock.elapsedTime * 0.6) * 0.02;
  });
  return (
    <mesh ref={mesh} geometry={geo} position={[0, y, 0]} receiveShadow>
      <primitive object={waterMaterial("calm")} attach="material" />
    </mesh>
  );
}

function BankBits() {
  // Each bit sits on the ground under it: one shared height (the keep's) left the bits on the sloping
  // north/east banks hovering up to ~0.7 m.
  const bits: { x: number; z: number; y: number; s: number; rock: boolean; grass: boolean }[] = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    if (Math.abs(a + Math.PI / 2) < 0.42 || Math.abs(a - (3 * Math.PI) / 2) < 0.42) continue;
    const outer = i % 2 === 0;
    const r = outer ? MOAT_OUT + 0.7 : MOAT_IN - 0.85;
    const bx = Math.cos(a) * r;
    const bz = KEEP_Z + Math.sin(a) * r;
    bits.push({
      x: bx,
      z: bz,
      y: fieldHeight(bx, bz) - 0.03,
      s: 0.28 + (i % 4) * 0.06,
      rock: i % 3 !== 0,
      grass: i % 3 === 0,
    });
  }
  return (
    <group>
      {bits.map((b, i) => (
        <group key={i} position={[b.x, b.y, b.z]}>
          {b.rock ? (
            <mesh geometry={rockGeo(b.s)} position={[0, b.s * 0.35, 0]} castShadow>
              {lamb(i % 2 ? "#91714e" : "#9f805d", { kind: "stone" })}
            </mesh>
          ) : (
            <>
              <mesh position={[0, 0.45, 0]} castShadow>
                <coneGeometry args={[0.08, 0.9, 4]} />
                {lamb("#3f7a3a")}
              </mesh>
              <mesh position={[0.16, 0.28, 0.08]}>
                <coneGeometry args={[0.1, 0.22, 5]} />
                {lamb(i % 2 ? "#e090a8" : "#e8d060")}
              </mesh>
            </>
          )}
        </group>
      ))}
    </group>
  );
}

/** One plank span running -z from its origin: boards, side rails, iron straps and bolts. */
function BridgeSpan({ len }: { len: number }) {
  const straps = len > 8 ? [0.12, 0.38, 0.64, 0.9] : [0.25, 0.75];
  const bolts = len > 8 ? [0.2, 0.5, 0.8] : [0.3, 0.7];
  // Run 148 PERF_MERGE (iPad): ~45 static parts (seams, straps, bolts) baked per look; the span moves as one.
  return (
    <StaticMerge>
      <mesh position={[0, 0, -len * 0.5]} castShadow receiveShadow>
        <boxGeometry args={[BRIDGE_W, 0.38, len]} />
        {lamb("#8a6844", { kind: "wood" })}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (BRIDGE_W * 0.46), 0.32, -len * 0.5]} castShadow>
          <boxGeometry args={[0.42, 0.55, len]} />
          {lamb("#5c4030", { kind: "wood" })}
        </mesh>
      ))}
      {straps.map((t) => (
        <mesh key={`iron${t}`} position={[0, 0.28, -len * t]}>
          <boxGeometry args={[BRIDGE_W - 0.2, 0.06, 0.14]} />
          {lamb("#6a6e74")}
        </mesh>
      ))}
      {[-1, 1].map((s) =>
        bolts.map((t) => (
          <mesh key={`bolt${s}${t}`} position={[s * (BRIDGE_W * 0.42), 0.32, -len * t]}>
            <boxGeometry args={[0.12, 0.08, 0.12]} />
            {lamb("#3a3e44")}
          </mesh>
        )),
      )}
      {/* Plank seams across the deck: 0.55 m boards, so the span reads as dozens of heavy timbers at hero scale. */}
      {Array.from({ length: Math.floor(len / 0.55) }, (_, i) => (
        <mesh key={`seam${i}`} position={[0, 0.195, -(i + 0.5) * 0.55]}>
          <boxGeometry args={[BRIDGE_W * 0.84, 0.012, 0.035]} />
          {lamb("#4e3824", { kind: "wood" })}
        </mesh>
      ))}
      {/* Deep cross-beams under the deck, seen over the water from the bank. */}
      {(len > 8 ? [0.08, 0.3, 0.52, 0.74, 0.94] : [0.2, 0.8]).map((t) => (
        <mesh key={`under${t}`} position={[0, -0.42, -len * t]} castShadow>
          <boxGeometry args={[BRIDGE_W + 0.3, 0.5, 0.42]} />
          {lamb("#4a3424", { kind: "wood" })}
        </mesh>
      ))}
      {/* Seam batten at the outer end so the leaf/deck joint reads as a joint. */}
      <mesh position={[0, 0.24, -len + 0.1]}>
        <boxGeometry args={[BRIDGE_W - 0.1, 0.12, 0.2]} />
        {lamb("#4a3428", { kind: "wood" })}
      </mesh>
    </StaticMerge>
  );
}

const LINKS = 18;
/** Each gate door leaf covers half the passage plus the jamb. */
const DOOR_W = GATE_PASS_HALF + 0.85;
/** A real chain: alternating links along local +Y over unit length (scaled to the span each frame). */
const ChainLinks = forwardRef<THREE.Group>(function ChainLinks(_, ref) {
  return (
    <group ref={ref}>
      {/* Run 148 PERF_MERGE: the links never move against each other (the group is scaled), so one draw per chain. */}
      <StaticMerge>
      {Array.from({ length: LINKS }, (_, i) => (
        <mesh key={i} position={[0, -0.5 + (i + 0.5) / LINKS, 0]} rotation={[0, i % 2 ? Math.PI / 2 : 0, 0]} scale={[1, 1 / LINKS / 0.36, 1]}>
          <torusGeometry args={[0.13, 0.05, 4, 8]} />
          {lamb("#3a3e44", { kind: "metal" })}
        </mesh>
      ))}
      </StaticMerge>
    </group>
  );
});

function Drawbridge() {
  const plank = useRef<THREE.Group>(null);
  const deck = useRef<THREE.Group>(null);
  const chainL = useRef<THREE.Group>(null);
  const chainR = useRef<THREE.Group>(null);
  const doorL = useRef<THREE.Group>(null);
  const doorR = useRef<THREE.Group>(null);
  const prev = useRef(moatGate.down);
  const clank = useRef(0);
  const chainT = useRef(-1);
  const waterTick = useRef(0);
  const torchL = useRef<THREE.PointLight>(null);
  const torchR = useRef<THREE.PointLight>(null);
  const flames = useRef<(THREE.Mesh | null)[]>([]);
  const y = fieldHeight(0, KEEP_Z) - 0.02;
  useFrame(({ clock }, dt) => {
    // Gate torches: lit from dusk, warm pools of light on the approach at night.
    const lit = Math.max(0, Math.min(1, (live.dusk - 0.25) / 0.45));
    const t = clock.elapsedTime;
    [torchL.current, torchR.current].forEach((l, i) => {
      if (!l) return;
      const flick = 0.88 + Math.sin(t * 11 + i * 2.1) * 0.06 + Math.sin(t * 23.7 + i) * 0.05;
      l.intensity = lit * 7 * flick;
    });
    flames.current.forEach((f, i) => {
      if (!f) return;
      f.visible = lit > 0.02;
      const s = 0.85 + Math.sin(t * 13 + i * 1.7) * 0.12;
      f.scale.set(s, 1 + (1 - s) * 1.5, s);
    });
    const night = live.night || duskAmt() > 0.42;
    const want = night ? 0 : 1;
    const before = moatGate.down;
    moatGate.down += (want - moatGate.down) * Math.min(1, dt * 0.28);
    const moving = Math.abs(want - moatGate.down) > 0.03;
    clank.current -= dt;
    if (moving && clank.current <= 0) {
      clank.current = 0.22;
      sfx.chain();
      if (Math.random() < 0.55) sfx.creak();
    }
    if (before < 0.93 && moatGate.down >= 0.93 && want > 0.5) {
      sfx.bridgeSlam();
      puffAt(0, KEEP_Z - MOAT_OUT, y + 0.1, false);
    }
    if (before > 0.2 && moatGate.down <= 0.12 && want < 0.5) sfx.gate();
    prev.current = moatGate.down;
    // Two parts, constant lengths: a gate-sized leaf (RAISED_LEN) hinged at the gate, and the outer deck
    // that spans the rest of the moat. Raising: the deck first retracts under the leaf into the gatehouse,
    // then the leaf swings up flush against it. Lowering runs the other way. Crossing and moat logic still
    // use moatGate.down and the full LEN.
    const up = 1 - moatGate.down;
    const deckT = Math.min(1, up / 0.38);
    const leafT = Math.max(0, Math.min(1, (up - 0.38) / 0.62));
    const leafE = leafT * leafT * (3 - 2 * leafT);
    if (plank.current) plank.current.rotation.x = leafE * (Math.PI / 2 - 0.03);
    if (deck.current) {
      // The outer deck drops a hand's width so it clears the leaf, then rolls back under it and on into the
      // gate passage (where the road surface and walls hide it) before the leaf starts to swing.
      const dE = deckT * deckT * (3 - 2 * deckT);
      const drop = Math.min(1, deckT * 5);
      deck.current.position.y = y + 0.16 - drop * 0.46;
      deck.current.position.z = HINGE_Z - RAISED_LEN + dE * (LEN - RAISED_LEN + 1.2);
      deck.current.visible = dE < 0.995;
    }
    const open = Math.max(0, Math.min(1, (moatGate.down - 0.55) / 0.4));
    if (doorL.current) doorL.current.rotation.y = open * 1.55;
    if (doorR.current) doorR.current.rotation.y = -open * 1.55;
    for (const [mesh, side] of [
      [chainL.current, -1],
      [chainR.current, 1],
    ] as const) {
      if (!mesh || !plank.current) continue;
      _end.set(side * (BRIDGE_W * 0.42), 0.28, -RAISED_LEN + 0.4);
      plank.current.localToWorld(_end);
      _post.set(side * (BRIDGE_W * 0.46), y + POST_H - 0.15, HINGE_Z + 0.2);
      _dir.copy(_end).sub(_post);
      const span = Math.max(0.2, _dir.length());
      _dir.multiplyScalar(1 / span);
      mesh.position.copy(_post).add(_end).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(_up, _dir);
      mesh.scale.set(1, span, 1);
    }
    if (!live.house && moatGate.down < 0.4 && Math.abs(live.x) < GATE_PASS_HALF + 4 && live.z < KEEP_Z - MOAT_OUT + 2 && live.z > KEEP_Z - MOAT_OUT - 8) {
      live.hint = "The drawbridge is up until morning.";
    }
    waterTick.current -= dt;
    if (waterTick.current <= 0 && moatRing(live.x, live.z) > 0.2) {
      waterTick.current = 1.6;
      sfx.splash();
    }
    if (moatGate.down > 0.82 && !live.mounted && !live.swim) {
      const side = live.x < 0 ? -1 : 1;
      const x0 = side * (BRIDGE_W * 0.46);
      const y0 = y + 0.4;
      // The chains run from the end of the gate leaf (inside the gate passage) up to the hinge-post anchors.
      const z0 = HINGE_Z - RAISED_LEN + 0.6;
      const y1 = y + POST_H - 0.3;
      const z1 = HINGE_Z - 0.3;
      if (chainT.current < 0) {
        const near = Math.hypot(live.x - x0, live.z - z0) < 1.5 && live.grounded;
        if (near && Math.abs(live.speed) > 0.4) {
          chainT.current = 0.02;
          live.hint = "The chain holds.";
        }
      } else {
        chainT.current = Math.min(1, chainT.current + dt * 0.28);
        const t = chainT.current;
        const cy = y0 + (y1 - y0) * t;
        live.chainY = cy;
        live.x = x0;
        live.y = cy;
        live.z = z0 + (z1 - z0) * t;
        live.speed = 0;
        live.grounded = true;
        if (t >= 1) {
          if ((useGame.getState().quests?.chainGold ?? 0) < 1) {
            useGame.getState().setQuest("chainGold", 1);
            payOnce("moat#1", 50);
            sfx.coinPile();
            live.hint = "Fifty coins. The chain was the way up.";
          }
          chainT.current = -1;
          live.chainY = null;
        }
      }
    } else if (live.swim || moatGate.down < 0.7) {
      chainT.current = -1;
      live.chainY = null;
    }
    if (
      live.swim &&
      Math.abs(live.x) < 2.2 &&
      live.z < HINGE_Z - 2 &&
      live.z > HINGE_Z - LEN + 2 &&
      (useGame.getState().quests?.moatCoin ?? 0) < 1
    ) {
      useGame.getState().setQuest("moatCoin", 1);
      payOnce("moat#2", 5);
      sfx.coin();
      live.hint = "A coin under the bridge.";
    }
    watchCastleGate();
  });
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (BRIDGE_W * 0.5 + 0.35), y + POST_H / 2, HINGE_Z]} castShadow>
          <boxGeometry args={[1.0, POST_H, 1.0]} />
          {lamb("#6a5340", { kind: "wood" })}
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`cap${s}`} position={[s * (BRIDGE_W * 0.5 + 0.35), y + POST_H + 0.1, HINGE_Z]} castShadow>
          <boxGeometry args={[1.5, 0.45, 1.5]} />
          {lamb("#4a3428", { kind: "wood" })}
        </mesh>
      ))}
      {[-1, 1].map((s, i) => (
        <group key={`torch${s}`} position={[s * (BRIDGE_W * 0.5 + 0.35), y + POST_H - 1.0, HINGE_Z - 0.55]}>
          <mesh position={[0, -0.25, 0.12]} rotation={[0.35, 0, 0]}>
            <cylinderGeometry args={[0.07, 0.05, 0.7, 6]} />
            {lamb("#3a2c20", { kind: "wood" })}
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.16, 0.11, 0.2, 7]} />
            {lamb("#2c2c30", { kind: "metal" })}
          </mesh>
          <mesh
            ref={(m) => {
              flames.current[i] = m;
            }}
            position={[0, 0.34, 0]}
          >
            <coneGeometry args={[0.15, 0.48, 7]} />
            <meshBasicMaterial color="#ffc060" toneMapped={false} />
          </mesh>
          <pointLight ref={s < 0 ? torchL : torchR} position={[0, 0.5, -0.6]} color="#ffa040" intensity={0} distance={16} decay={1.6} />
        </group>
      ))}
      <group ref={plank} position={[0, y + 0.16, HINGE_Z]}>
        <BridgeSpan len={RAISED_LEN} />
      </group>
      <group ref={deck} position={[0, y + 0.16, HINGE_Z - RAISED_LEN]}>
        <BridgeSpan len={LEN - RAISED_LEN} />
      </group>
      <group ref={doorL} position={[-(GATE_PASS_HALF + 0.85), y, HINGE_Z + 0.15]}>
        <mesh position={[DOOR_W / 2, 3.1, 0]} castShadow>
          <boxGeometry args={[DOOR_W, 6.2, 0.4]} />
          {lamb("#6e5038", { kind: "wood" })}
        </mesh>
        <mesh position={[DOOR_W * 0.33, 3.1, 0.24]}>
          <boxGeometry args={[0.22, 4.8, 0.1]} />
          {lamb("#c9a24a")}
        </mesh>
      </group>
      <group ref={doorR} position={[GATE_PASS_HALF + 0.85, y, HINGE_Z + 0.15]}>
        <mesh position={[-DOOR_W / 2, 3.1, 0]} castShadow>
          <boxGeometry args={[DOOR_W, 6.2, 0.4]} />
          {lamb("#6e5038", { kind: "wood" })}
        </mesh>
        <mesh position={[-DOOR_W * 0.33, 3.1, 0.24]}>
          <boxGeometry args={[0.22, 4.8, 0.1]} />
          {lamb("#c9a24a")}
        </mesh>
      </group>
      <ChainLinks ref={chainL} />
      <ChainLinks ref={chainR} />
      {/* Anchor plates where each chain meets its hinge post. */}
      {[-1, 1].map((sd) => (
        <group key={`anchor${sd}`} position={[sd * (BRIDGE_W * 0.46), y + POST_H - 0.15, HINGE_Z + 0.2]}>
          <mesh position={[sd * 0.1, 0, 0]}>
            <boxGeometry args={[0.16, 0.5, 0.5]} />
            {lamb("#3a3e44", { kind: "metal" })}
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.16, 0.05, 5, 10]} />
            {lamb("#2c2e32", { kind: "metal" })}
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Approach() {
  const y = fieldHeight(0, KEEP_Z);
  const zPath = KEEP_Z - MOAT_OUT - 12;
  return (
    <group>
      <mesh position={[0, y + 0.04, zPath]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5.6, 22]} />
        {lamb("#8d6b45", { kind: "dirt" })}
      </mesh>
      {/* Pass 4: the cone flowers and three box-trunk cone trees were toy props; the real meadow flowers, bushes and pines frame the approach now. */}
      {[-6.8, 6.8].map((x) => (
        <group key={x} position={[x, y, KEEP_Z - MOAT_OUT - 2.4]}>
          <mesh position={[0, 1.6, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.07, 3.2, 7]} />
            {lamb("#4a3220", { kind: "wood" })}
          </mesh>
          <mesh position={[x > 0 ? -0.55 : 0.55, 2.5, 0]}>
            <boxGeometry args={[1.1, 0.7, 0.06]} />
            {lamb("#8a3030")}
          </mesh>
          <mesh position={[0, 1.1, 0.1]}>
            <cylinderGeometry args={[0.07, 0.08, 0.22, 8]} />
            {lamb("#e8c878", { emissive: "#e09040", emit: 0.7 })}
          </mesh>
        </group>
      ))}
      {/* Pass 4: a split half-log bench on two stumps instead of a plank box. */}
      <group position={[-8.5, y, KEEP_Z - MOAT_OUT - 5]}>
        <mesh position={[0, 0.46, 0]} rotation={[Math.PI, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 1.6, 10, 1, false, 0, Math.PI]} />
          {lamb("#6a5340", { kind: "wood" })}
        </mesh>
        <mesh position={[0, 0.46, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[1.6, 0.48]} />
          {lamb("#9a7a56", { kind: "wood" })}
        </mesh>
        {[-0.55, 0.55].map((sx) => (
          <mesh key={sx} position={[sx, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.17, 0.2, 0.24, 9]} />
            {lamb("#5a4030", { kind: "wood" })}
          </mesh>
        ))}
      </group>
    </group>
  );
}

function DayCrosser() {
  const ref = useRef<THREE.Group>(null);
  const t = useRef(0);
  const y = fieldHeight(0, KEEP_Z);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const open = moatGate.down > 0.82;
    if (open) t.current += dt * 0.22;
    const u = (Math.sin(t.current) + 1) / 2;
    const z0 = KEEP_Z - MOAT_OUT - 4;
    const z1 = KEEP_Z - MOAT_IN + 1.5;
    ref.current.position.set(-0.7, y, open ? z0 + (z1 - z0) * u : z0);
    ref.current.rotation.y = Math.cos(t.current) > 0 ? 0 : Math.PI;
  });
  return (
    <group ref={ref}>
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[0.42, 0.7, 0.28]} />
        {lamb("#3a5a88")}
      </mesh>
      <mesh position={[0, 1.4, 0]} castShadow>
        <boxGeometry args={[0.32, 0.32, 0.28]} />
        {lamb("#e0b090")}
      </mesh>
    </group>
  );
}

export function CastleMoat() {
  return (
    <group>
      {/* The old opaque grass lid over the moat hid the water entirely; the carved terrain is the bank now. */}
      <MoatWater />
      <BankBits />
      <Drawbridge />
      <Approach />
    </group>
  );
}
