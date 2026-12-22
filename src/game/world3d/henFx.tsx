/**
 * Run 502 HEN_FX (NUM-58, Kal): what a sword does to a hen, shared by every flock (town, farm, ranch).
 * The first two hits on a hen make her lay an EGG (a pooled pick-up; walk over it to take it). The third hit
 * makes her CROW, and a swarm of up to 12 hens flies round the hero pecking (half a heart each, never the last
 * heart). It ends after about 10 s or when he runs far away. Pooled meshes, no allocations per frame (iPad-safe).
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { sparkleListers } from "./sparkSpotsRegistry";
import { heightAt } from "./field";
import { useGame } from "../store";
import { playClip, sfx } from "../audio";
import { rumble } from "../rumble";
import { offerPickup } from "../groundPickup";
import { ChickenModel, henLookFor, type HenPose } from "./chickenModel";
import { henHit, swarmCount, swarmOver, swarmPeck, SWARM_MAX, SWARM_PECK_GAP } from "./ranchRules";

const hits = new Map<string, number>();
const EGG_POOL = 8;
const eggs = Array.from({ length: EGG_POOL }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, landed: false }));
export const swarm = { on: false, t: 0, x: 0, z: 0, peckCool: 0, clucks: 0, leaving: 0 };

/** For tests / probes. */
export function henHits(id: string): number {
  return hits.get(id) ?? 0;
}

function layEgg(x: number, z: number) {
  let e = eggs.find((o) => !o.on);
  if (!e) e = eggs.reduce((a, b) => (a.age > b.age ? a : b));
  const a = Math.random() * Math.PI * 2;
  e.on = true;
  e.landed = false;
  e.age = 0;
  e.x = x;
  e.z = z;
  e.y = heightAt(x, z) + 0.45;
  e.vx = Math.cos(a) * 1.6;
  e.vz = Math.sin(a) * 1.6;
  e.vy = 3.2;
}

export function startSwarm(x: number, z: number) {
  if (swarm.on) return;
  swarm.on = true;
  swarm.t = 0;
  swarm.x = x;
  swarm.z = z;
  swarm.peckCool = 1.2;
  swarm.clucks = 0.4;
  swarm.leaving = 0;
  live.hint = "Uh oh. The chickens are angry! Run!";
}

/**
 * A sword hit landed on hen "id" at (x, z). Callers keep their own per-swing cooldown.
 * Returns what happened ("egg" or "crow").
 */
export function henStruck(id: string, x: number, z: number) {
  const n = (hits.get(id) ?? 0) + 1;
  hits.set(id, n);
  const r = henHit(n);
  if (r === "egg") {
    layEgg(x, z);
    playClip("egg-pop", 0.9, { rate: 0.95 + Math.random() * 0.1 });
    playClip("hen-cluck", 0.7, { rate: 1 + Math.random() * 0.15 });
    if (!live.hint) live.hint = n === 1 ? "Bawk! She laid an egg." : "Another egg!";
  } else {
    playClip("hen-crow", 1);
    startSwarm(x, z);
  }
  return r;
}

function EggDrops() {
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(0.11, 8, 6);
    g.scale(1, 1.3, 1);
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ color: "#f4ecd8" }), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((_, dt0) => {
    const dt = Math.min(0.1, dt0);
    for (let i = 0; i < EGG_POOL; i++) {
      const e = eggs[i]!;
      const m = refs.current[i];
      if (!m) continue;
      if (!e.on) {
        m.visible = false;
        continue;
      }
      e.age += dt;
      if (!e.landed) {
        e.vy -= 14 * dt;
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.y += e.vy * dt;
        const gy = heightAt(e.x, e.z) + 0.14;
        if (e.y <= gy) {
          e.y = gy;
          e.landed = true;
        }
      }
      // NUM-80: press the action button to take it (after it lands), gone after two minutes.
      if (e.landed && e.age > 0.35 && !live.house && Math.hypot(live.x - e.x, live.z - e.z) < 1.5) {
        const egg = e;
        offerPickup({
          key: "egg-" + eggs.indexOf(e),
          x: e.x,
          z: e.z,
          r: 1.5,
          verb: "Pick up",
          name: "Egg",
          take: () => {
            if (!egg.on) return;
            egg.on = false;
            useGame.getState().addPantry("egg");
            sfx.ok();
            live.hint = "You got an egg! Eat it, or cook it at a fire.";
          },
        });
      }
      if (e.on && e.age > 120) e.on = false;
      m.visible = e.on;
      m.position.set(e.x, e.y, e.z);
      m.rotation.z = e.landed ? 1.2 : e.age * 9;
    }
  });
  return (
    <group>
      {eggs.map((_, i) => (
        <mesh key={i} ref={(m) => { refs.current[i] = m; }} geometry={geo} material={mat} visible={false} castShadow={false} />
      ))}
    </group>
  );
}

function ChickenSwarm() {
  const groups = useRef<(THREE.Group | null)[]>([]);
  const poses = useMemo<HenPose[]>(() => Array.from({ length: SWARM_MAX }, () => ({ peck: 0, look: 0, flap: 1, moving: 1 })), []);
  const st = useMemo(
    () => Array.from({ length: SWARM_MAX }, (_, i) => ({ x: 0, y: 0, z: 0, ph: (i / SWARM_MAX) * Math.PI * 2, dive: 0, seen: false })),
    [],
  );
  useFrame((_, dt0) => {
    const dt = Math.min(0.1, dt0);
    if (!swarm.on) {
      for (const g of groups.current) if (g) g.visible = false;
      return;
    }
    swarm.t += dt;
    const away = Math.hypot(live.x - swarm.x, live.z - swarm.z);
    if (!swarm.leaving && (swarmOver(swarm.t, away) || live.house || live.dungeon)) {
      swarm.leaving = 0.001;
      if (!live.house) live.hint = "The chickens calmed down.";
    }
    if (swarm.leaving) swarm.leaving += dt;
    if (swarm.leaving > 1.6) {
      swarm.on = false;
      for (const s of st) s.seen = false;
      return;
    }
    const n = swarmCount(swarm.t);
    const hy = live.y;
    swarm.peckCool = Math.max(0, swarm.peckCool - dt);
    swarm.clucks -= dt;
    if (swarm.clucks <= 0 && !swarm.leaving) {
      swarm.clucks = 0.55 + Math.random() * 0.4;
      playClip("hen-cluck", 0.55, { rate: 0.9 + Math.random() * 0.4, pan: Math.random() * 1.2 - 0.6 });
    }
    for (let i = 0; i < SWARM_MAX; i++) {
      const g = groups.current[i];
      const s = st[i]!;
      if (!g) continue;
      if (i >= n) {
        g.visible = false;
        continue;
      }
      if (!s.seen) {
        // fly in from the sky a little way off
        s.seen = true;
        s.x = live.x + Math.cos(s.ph) * 14;
        s.z = live.z + Math.sin(s.ph) * 14;
        s.y = hy + 7;
        s.dive = 0.6 + (i % 4) * 0.5;
      }
      s.ph += dt * (1.6 + (i % 3) * 0.35);
      s.dive -= dt;
      let tx: number, ty: number, tz: number;
      if (swarm.leaving) {
        tx = s.x + Math.cos(s.ph) * 3;
        tz = s.z + Math.sin(s.ph) * 3;
        ty = s.y + 9;
      } else if (s.dive < 0) {
        // dive at him
        tx = live.x;
        tz = live.z;
        ty = hy + 0.9;
        if (s.dive < -0.45) s.dive = 1.1 + ((i * 7) % 5) * 0.25;
      } else {
        const r = 1.7 + Math.sin(s.ph * 1.7 + i) * 0.5;
        tx = live.x + Math.cos(s.ph) * r;
        tz = live.z + Math.sin(s.ph) * r;
        ty = hy + 1.1 + Math.sin(s.ph * 2.3 + i) * 0.6;
      }
      const k = Math.min(1, dt * (swarm.leaving ? 2 : s.dive < 0 ? 7 : 4));
      const ox = s.x, oz = s.z;
      s.x += (tx - s.x) * k;
      s.y += (ty - s.y) * k;
      s.z += (tz - s.z) * k;
      g.visible = true;
      g.position.set(s.x, s.y, s.z);
      const vx = s.x - ox, vz = s.z - oz;
      if (vx * vx + vz * vz > 1e-6) g.rotation.y = Math.atan2(vx, vz);
      const p = poses[i]!;
      p.flap = 1;
      p.moving = 1;
      p.peck = s.dive < 0 ? 1 : 0;
      if (!swarm.leaving && s.dive < 0 && swarm.peckCool <= 0 && Math.hypot(live.x - s.x, live.z - s.z) < 0.95 && Math.abs(s.y - (hy + 0.9)) < 0.9) {
        swarm.peckCool = SWARM_PECK_GAP;
        const dmg = swarmPeck(useGame.getState().hp);
        if (dmg > 0) useGame.getState().hurtField(dmg, true);
        rumble("peck");
      }
    }
  });
  return (
    <group>
      {poses.map((p, i) => (
        <group key={i} ref={(g) => { groups.current[i] = g; }} visible={false} scale={0.85}>
          <ChickenModel look={henLookFor(i * 0.37 + 0.1)} pose={p} seed={i * 1.9} />
        </group>
      ))}
    </group>
  );
}

export function HenFx() {
  return (
    <group>
      <EggDrops />
      <ChickenSwarm />
    </group>
  );
}

// NUM-123 (Kal 2026-12-22): eggs lying on the ground twinkle a little now and then until picked up.
sparkleListers.push((out) => {
  for (const e of eggs) if (e.on && e.landed && e.age > 0.35) out.push({ x: e.x, z: e.z, y0: e.y + 0.3 });
});
