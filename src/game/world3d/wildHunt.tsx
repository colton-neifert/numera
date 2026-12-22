let swingSeq = 0;
/**
 * NUM-130 HUNT (Kal, Dec 22): wild animals (rabbits, deer, foxes, squirrels, wild boars) can be hunted with the sword,
 * arrows or bombs. A defeated animal puffs away in a soft cartoon cloud and leaves Raw Meat, which is picked up with
 * the normal ground prompt and eaten (or cooked) for hearts. Village pets and farm animals (dogs, cats, hens, sheep,
 * cows, pigs, goats, horses) are never touched. Rules in wildHuntRules.ts.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { heightAt, pathU, VX, VZ, inCastleField, treeSolids } from "./field";
import { waterU } from "./lush/waterRuns";
import { sampleH } from "./lush/grid";
import { lamb } from "./mats";
import { hopperPoof } from "./fx";
import { sfx } from "../audio";
import {
  EXTRA_WILD_SEEDS,
  EXISTING_WILD_NAMES,
  HUNT_GONE,
  WILD,
  hitAnimal,
  makeHuntAnimal,
  respawnStep,
  swordReaches,
  type ExtraWild,
  type HuntAnimal,
  type WildKind,
} from "./wildHuntRules";

type Tracked = HuntAnimal & {
  obj: THREE.Object3D | null;
  extra: boolean;
  home: { x: number; z: number };
  x: number;
  z: number;
  yaw: number;
  tx: number;
  tz: number;
  hold: number;
  phase: number;
  baseScale: number;
};

const tracked = new Map<string, Tracked>();
const arrowSeen = new WeakMap<object, number>();
let lastBlast: { x: number; z: number; t: number } | null = null;
let scanT = 0;
const wp = new THREE.Vector3();
let exSeq = 0;

/** Existing animals are keyed by the object itself, so ids never swap between animals when the scene changes. */
function existingId(o: THREE.Object3D) {
  const ud = o.userData as { huntId?: string };
  if (!ud.huntId) ud.huntId = "ex-" + o.name + "-" + ++exSeq;
  return ud.huntId;
}

function goodSpot(x: number, z: number) {
  if (Math.hypot(x - VX, z - VZ) < 60) return false;
  if (inCastleField(x, z, 16)) return false;
  if (waterU(x, z, 4) > 0) return false;
  if (pathU(x, z) > 0.35) return false;
  for (const list of treeSolids.values()) for (const t of list) if (Math.hypot(t.x - x, t.z - z) < t.r + 1.5) return false;
  return true;
}

/** Seeds that land on water / paths / the village slide to the nearest good spot nearby. */
function placeExtras(): ExtraWild[] {
  const out: ExtraWild[] = [];
  for (const s of EXTRA_WILD_SEEDS) {
    if (goodSpot(s.x, s.z)) {
      out.push(s);
      continue;
    }
    let found: ExtraWild | null = null;
    for (let r = 3; r <= 24 && !found; r += 3)
      for (let k = 0; k < 12 && !found; k++) {
        const a = (k / 12) * Math.PI * 2 + r;
        const x = s.x + Math.cos(a) * r;
        const z = s.z + Math.sin(a) * r;
        if (goodSpot(x, z)) found = { ...s, x, z };
      }
    if (found) out.push(found);
  }
  return out;
}

function dropMeat(x: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = (i / Math.max(1, n)) * Math.PI * 2 + 0.7;
    const ox = n > 1 ? Math.cos(a) * 0.6 : 0;
    const oz = n > 1 ? Math.sin(a) * 0.6 : 0;
    live.drops.push({
      id: `meat-${x.toFixed(1)}-${z.toFixed(1)}-${Math.random().toString(36).slice(2, 7)}`,
      kind: "meat",
      x: x + ox,
      y: heightAt(x + ox, z + oz) + 0.2,
      z: z + oz,
      n: 1,
    });
  }
}

function wrapA(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// ------------------------------------------------------------------ models
function RabbitModel({ hue = "#c8a078" }: { hue?: string }) {
  return (
    <group scale={1.25}>
      <mesh position={[0, 0.17, 0]} scale={[1, 0.9, 1.25]} castShadow>
        <icosahedronGeometry args={[0.15, 0]} />
        {lamb(hue)}
      </mesh>
      <mesh position={[0, 0.13, 0.02]} scale={[0.8, 0.7, 1]}>
        <icosahedronGeometry args={[0.12, 0]} />
        {lamb("#f0e4d0")}
      </mesh>
      <mesh position={[0, 0.27, 0.15]} castShadow>
        <icosahedronGeometry args={[0.1, 0]} />
        {lamb(hue)}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.04, 0.45, 0.12]} rotation={[-0.15, 0, s * 0.12]} scale={[0.5, 1, 0.3]}>
          <coneGeometry args={[0.05, 0.22, 5]} />
          {lamb(hue)}
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`e${s}`} position={[s * 0.06, 0.29, 0.22]}>
          <sphereGeometry args={[0.016, 5, 4]} />
          {lamb("#120c08", { kind: "eye" })}
        </mesh>
      ))}
      <mesh position={[0, 0.18, -0.18]}>
        <icosahedronGeometry args={[0.05, 0]} />
        {lamb("#fffaf0")}
      </mesh>
    </group>
  );
}

function SquirrelModel() {
  const hue = "#b0653a";
  return (
    <group scale={1.1}>
      <mesh position={[0, 0.14, 0.02]} scale={[0.9, 1, 1.2]} castShadow>
        <icosahedronGeometry args={[0.12, 0]} />
        {lamb(hue)}
      </mesh>
      <mesh position={[0, 0.24, 0.14]} castShadow>
        <icosahedronGeometry args={[0.085, 0]} />
        {lamb(hue)}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.045, 0.33, 0.11]}>
          <coneGeometry args={[0.03, 0.07, 4]} />
          {lamb(hue)}
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`e${s}`} position={[s * 0.055, 0.26, 0.2]}>
          <sphereGeometry args={[0.015, 5, 4]} />
          {lamb("#120c08", { kind: "eye" })}
        </mesh>
      ))}
      {/* Big curled bushy tail. */}
      <mesh position={[0, 0.26, -0.16]} rotation={[0.5, 0, 0]} scale={[0.8, 1.4, 0.7]} castShadow>
        <icosahedronGeometry args={[0.11, 0]} />
        {lamb("#c8784a")}
      </mesh>
      <mesh position={[0, 0.44, -0.1]} rotation={[-0.4, 0, 0]} scale={[0.7, 1.1, 0.6]} castShadow>
        <icosahedronGeometry args={[0.09, 0]} />
        {lamb("#d98a58")}
      </mesh>
    </group>
  );
}

function FoxModel() {
  const hue = "#e07a2e";
  return (
    <group scale={1.2}>
      <mesh position={[0, 0.34, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.12, 0.5, 7]} />
        {lamb(hue)}
      </mesh>
      <mesh position={[0, 0.3, 0.1]} rotation={[Math.PI / 2, 0, 0]} scale={[0.8, 1, 0.6]}>
        <cylinderGeometry args={[0.1, 0.1, 0.36, 6]} />
        {lamb("#fbeedb")}
      </mesh>
      <group position={[0, 0.42, 0.3]}>
        <mesh castShadow>
          <icosahedronGeometry args={[0.11, 0]} />
          {lamb(hue)}
        </mesh>
        <mesh position={[0, -0.03, 0.13]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.055, 0.16, 6]} />
          {lamb("#fbeedb")}
        </mesh>
        <mesh position={[0, -0.03, 0.21]}>
          <sphereGeometry args={[0.022, 5, 4]} />
          {lamb("#1a120c")}
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.065, 0.13, -0.02]} rotation={[0, 0, s * -0.15]}>
            <coneGeometry args={[0.045, 0.13, 4]} />
            {lamb("#3a2418")}
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`e${s}`} position={[s * 0.06, 0.03, 0.08]}>
            <sphereGeometry args={[0.017, 5, 4]} />
            {lamb("#120c08", { kind: "eye" })}
          </mesh>
        ))}
      </group>
      {/* Bushy tail with a white tip. */}
      <mesh position={[0, 0.36, -0.4]} rotation={[-1.2, 0, 0]} scale={[0.9, 1.8, 0.9]} castShadow>
        <icosahedronGeometry args={[0.1, 0]} />
        {lamb(hue)}
      </mesh>
      <mesh position={[0, 0.42, -0.58]}>
        <icosahedronGeometry args={[0.07, 0]} />
        {lamb("#fbeedb")}
      </mesh>
      {[-0.08, 0.08].flatMap((x) =>
        [-0.17, 0.17].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.14, z]}>
            <cylinderGeometry args={[0.03, 0.025, 0.28, 5]} />
            {lamb("#3a2418")}
          </mesh>
        )),
      )}
    </group>
  );
}

function BoarModel() {
  const hue = "#6e5238";
  return (
    <group scale={1.25}>
      <mesh position={[0, 0.46, -0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.95]} castShadow>
        <cylinderGeometry args={[0.27, 0.25, 0.8, 8]} />
        {lamb(hue)}
      </mesh>
      {/* Bristly mane ridge. */}
      <mesh position={[0, 0.72, 0.05]} rotation={[Math.PI / 2, 0, 0]} scale={[0.35, 1, 1]}>
        <cylinderGeometry args={[0.08, 0.1, 0.6, 5]} />
        {lamb("#3e2c1c")}
      </mesh>
      <group position={[0, 0.42, 0.44]}>
        <mesh scale={[1, 0.9, 1]} castShadow>
          <icosahedronGeometry args={[0.2, 0]} />
          {lamb(hue)}
        </mesh>
        <mesh position={[0, -0.05, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.1, 0.12, 7]} />
          {lamb("#c9958a")}
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.1, -0.06, 0.2]} rotation={[-0.6, 0, s * -0.4]}>
            <coneGeometry args={[0.025, 0.12, 5]} />
            {lamb("#f4ecd8")}
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`ear${s}`} position={[s * 0.12, 0.17, -0.04]} rotation={[0, 0, s * -0.5]}>
            <coneGeometry args={[0.06, 0.12, 4]} />
            {lamb(hue)}
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`e${s}`} position={[s * 0.12, 0.06, 0.12]}>
            <sphereGeometry args={[0.022, 5, 4]} />
            {lamb("#120c08", { kind: "eye" })}
          </mesh>
        ))}
      </group>
      <mesh position={[0, 0.55, -0.45]} rotation={[0.6, 0, 0]}>
        <cylinderGeometry args={[0.015, 0.02, 0.16, 4]} />
        {lamb(hue)}
      </mesh>
      {[-0.14, 0.14].flatMap((x) =>
        [-0.26, 0.26].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.12, z]}>
            <cylinderGeometry args={[0.045, 0.04, 0.24, 5]} />
            {lamb("#4a3624")}
          </mesh>
        )),
      )}
    </group>
  );
}

function ExtraModel({ kind }: { kind: WildKind }) {
  if (kind === "squirrel") return <SquirrelModel />;
  if (kind === "fox") return <FoxModel />;
  if (kind === "boar") return <BoarModel />;
  return <RabbitModel />;
}

function ExtraAnimal({ s, reg }: { s: ExtraWild; reg: (id: string, o: THREE.Group | null) => void }) {
  return (
    <group
      name={`wild-${s.kind}`}
      ref={(o) => reg(s.id, o)}
      position={[s.x, heightAt(s.x, s.z), s.z]}
    >
      <ExtraModel kind={s.kind} />
    </group>
  );
}

// ------------------------------------------------------------------ system
export function WildHunt() {
  const scene = useThree((st) => st.scene);
  const extras = useMemo(() => placeExtras(), []);
  const groups = useRef(new Map<string, THREE.Group>());
  const slashWas = useRef(false);

  useEffect(() => {
    for (const s of extras) {
      const t: Tracked = {
        ...makeHuntAnimal(s.id, s.kind),
        obj: groups.current.get(s.id) ?? null,
        extra: true,
        home: { x: s.x, z: s.z },
        x: s.x,
        z: s.z,
        yaw: Math.random() * 6,
        tx: s.x,
        tz: s.z,
        hold: 1 + Math.random() * 2,
        phase: 0,
        baseScale: 1,
      };
      tracked.set(s.id, t);
    }
    if (typeof window !== "undefined") {
      (window as unknown as { __wildHunt?: unknown }).__wildHunt = {
        list: () =>
          [...tracked.values()].map((t) => ({ id: t.id, kind: t.kind, x: t.x, z: t.z, hp: t.hp, alive: t.alive, extra: t.extra })),
        extras,
      };
    }
    return () => {
      for (const s of extras) tracked.delete(s.id);
    };
  }, [extras]);

  const reg = useMemo(
    () => (id: string, o: THREE.Group | null) => {
      if (o) groups.current.set(id, o);
      else groups.current.delete(id);
      const t = tracked.get(id);
      if (t) t.obj = o;
    },
    [],
  );

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    if (live.house) return;

    // Find the existing wild rabbits / deer by their scene names (they keep their own wandering).
    scanT -= dt;
    if (scanT <= 0) {
      scanT = 1;
      const seen = new Set<string>();
      scene.traverse((o) => {
        const kind = EXISTING_WILD_NAMES[o.name];
        if (!kind) return;
        const id = existingId(o);
        seen.add(id);
        const prev = tracked.get(id);
        if (prev) {
          prev.obj = o;
          return;
        }
        o.getWorldPosition(wp);
        tracked.set(id, {
          ...makeHuntAnimal(id, kind),
          obj: o,
          extra: false,
          home: { x: wp.x, z: wp.z },
          x: o.position.x,
          z: o.position.z,
          yaw: 0,
          tx: 0,
          tz: 0,
          hold: 0,
          phase: 0,
          baseScale: o.scale.x,
        });
      });
      for (const [id, t] of tracked) if (!t.extra && !seen.has(id)) tracked.delete(id);
    }

    // Which attacks land this frame.
    const slash = live.slash as { x: number; z: number; r?: number } | null;
    // live.slash is a fresh object every frame of a swing, so a swing is the moment the slash turns on.
    const slashOn = Boolean(slash);
    const slashStarted = slashOn && !slashWas.current;
    slashWas.current = slashOn;
    if (slashStarted) swingSeq++;
    const blast = live.blast;
    const newBlast = Boolean(blast) && blast !== lastBlast;
    lastBlast = blast;

    for (const t of tracked.values()) {
      const o = t.obj ?? (t.extra ? groups.current.get(t.id) ?? null : null);
      if (!o) continue;
      t.obj = o;
      if (!t.extra) {
        o.getWorldPosition(wp);
        t.x = wp.x;
        t.z = wp.z;
      }
      const heroD = Math.hypot(live.x - t.x, live.z - t.z);

      if (!t.alive) {
        o.visible = false;
        if (!t.extra) o.userData[HUNT_GONE] = true;
        if (respawnStep(t, dt, heroD)) {
          o.visible = true;
          if (!t.extra) o.userData[HUNT_GONE] = false;
          if (t.extra) {
            t.x = t.home.x;
            t.z = t.home.z;
          }
        }
        continue;
      }
      // Extras are only hidden by the hunt. Existing animals may hide themselves (the hidden-lands rabbit runs off),
      // so they are only shown again when the hunt itself brings them back.
      if (t.extra) o.visible = true;
      else if (o.userData[HUNT_GONE]) {
        o.userData[HUNT_GONE] = false;
        o.visible = true;
      }

      // Extra animals wander near home, hop/trot, and scamper away after a hit.
      if (t.extra) {
        t.hold -= dt;
        const spook = heroD < 3.2 && (live.speed ?? 0) > 7;
        if ((spook || t.fleeT > 0) && t.hold > -5) {
          const a = Math.atan2(t.x - live.x, t.z - live.z);
          t.tx = t.x + Math.sin(a) * 8;
          t.tz = t.z + Math.cos(a) * 8;
          if (!goodSpot(t.tx, t.tz) || Math.hypot(t.tx - t.home.x, t.tz - t.home.z) > 22) {
            t.tx = t.home.x;
            t.tz = t.home.z;
          }
          t.hold = 1.2;
        } else if (t.hold <= 0) {
          const a = Math.random() * Math.PI * 2;
          const r = 2 + Math.random() * 6;
          t.tx = t.home.x + Math.sin(a) * r;
          t.tz = t.home.z + Math.cos(a) * r;
          if (!goodSpot(t.tx, t.tz)) {
            t.tx = t.home.x;
            t.tz = t.home.z;
          }
          t.hold = 1.5 + Math.random() * 3;
        }
        t.fleeT = Math.max(0, t.fleeT - dt);
        const dx = t.tx - t.x;
        const dz = t.tz - t.z;
        const d = Math.hypot(dx, dz);
        let lift = 0;
        if (d > 0.2) {
          const fast = t.fleeT > 0 || spook;
          const spd = (t.kind === "boar" ? 1.6 : t.kind === "rabbit" ? 3.2 : 2.4) * (fast ? 2.2 : 1);
          t.yaw = wrapA(t.yaw + wrapA(Math.atan2(dx, dz) - t.yaw) * Math.min(1, dt * 7));
          const step = Math.min(d, spd * dt);
          t.x += (dx / d) * step;
          t.z += (dz / d) * step;
          t.phase += dt * (fast ? 15 : 10);
          lift = Math.max(0, Math.sin(t.phase)) * (t.kind === "rabbit" || t.kind === "squirrel" ? 0.3 : 0.08);
        }
        o.position.set(t.x, sampleH(t.x, t.z) + lift, t.z);
        o.rotation.y = t.yaw;
      }

      // Hit checks.
      if (heroD > 40 && !newBlast) {
        t.hurtT = Math.max(0, t.hurtT - dt);
        continue;
      }
      const hitR = WILD[t.kind].hitR;
      let dmg = 0;
      if (slash && (slashStarted || (slashOn && t.lastSwing !== swingSeq)) && swordReaches(slash, live.x, live.z, t.x, t.z, hitR)) {
        t.lastSwing = swingSeq;
        dmg = 1;
      }
      if (!dmg) {
        for (const a of live.arrows) {
          if (Math.hypot(a.x - t.x, a.z - t.z) < hitR + 0.45 && Math.abs(a.y - heightAt(t.x, t.z)) < 2.2 && !arrowSeen.has(a)) {
            arrowSeen.set(a, 1);
            dmg = 1;
            break;
          }
        }
      }
      if (!dmg && newBlast && blast && Math.hypot(blast.x - t.x, blast.z - t.z) < 4.5 + hitR) dmg = 3;

      if (dmg) {
        const res = hitAnimal(t, dmg);
        if (res === "defeated") {
          const y = heightAt(t.x, t.z);
          hopperPoof(t.x, t.z, y + 0.45);
          sfx.hit();
          dropMeat(t.x, t.z, WILD[t.kind].meat);
          o.visible = false;
          if (!t.extra) o.userData[HUNT_GONE] = true;
          if (!live.hint) live.hint = `${WILD[t.kind].name}! It left some meat.`;
          continue;
        }
        if (res === "hurt") {
          sfx.hit();
          t.fleeT = 3;
        }
      }
      t.hurtT = Math.max(0, t.hurtT - dt);
      if (t.extra) {
        const k = t.hurtT > 0 ? 1.15 : 1;
        o.scale.setScalar(k);
      }
    }
  });

  return (
    <group name="wildHunt">
      {extras.map((s) => (
        <ExtraAnimal key={s.id} s={s} reg={reg} />
      ))}
    </group>
  );
}
