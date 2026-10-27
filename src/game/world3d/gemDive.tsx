// Run 155 GEM_DIVE (brief 18): a diver by the waterfall pond throws gems in for a small fee (always less than the
// gems are worth). Swim out and hold F to dive: touching a gem under water takes it. The overlay shows gems, time
// and air. Get every gem and the first time he teaches you to hold your breath longer (Extra Air). Stop or leaving
// the pond ends the game safely; nothing else (math, story) is touched.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { useGame } from "../store";
import { Humanoid } from "./actors";
import { heightAt, POND, pondSurfaceY, pondU } from "./field";
import { live } from "./live";
import { fmtTime, registerMini } from "./minigame";

export const DIVER = { x: POND.x + 1.5, z: POND.z - 10.6 };
export const DIVE_FEE = 10;
export const DIVE_TIME = 45;
/** Gem values: green 1, blue 5, red 10. Total 27 > the fee. */
export const DIVE_GEMS = [1, 1, 5, 5, 5, 10];
/** Breath with the Extra Air the diver teaches (BREATH.max is 20). */
export const EXTRA_AIR_MAX = 32;
const THROW_T = 1.8;

type Gem = { x: number; z: number; y: number; v: number; got: boolean; delay: number };
type Run = { phase: "throw" | "dive" | "done"; t: number; left: number; gems: Gem[]; won: boolean; cancel?: boolean };
export const dive: { cur: Run | null } = { cur: null };

const rnd = (k: number) => {
  const v = Math.sin(k * 91.7 + 13.1) * 43758.5453;
  return v - Math.floor(v);
};

/** Spots on the pond bed, deep enough that he must dive, spread out. */
export function gemSpots(seed: number) {
  const out: { x: number; z: number }[] = [];
  for (let k = 0; out.length < DIVE_GEMS.length && k < 1200; k++) {
    const gap = k < 600 ? 1.8 : 1.2;
    const a = rnd(seed + k) * Math.PI * 2;
    const r = Math.sqrt(rnd(seed + k * 3.7 + 1)) * POND.r * 0.7;
    const x = POND.x + Math.cos(a) * r;
    const z = POND.z + Math.sin(a) * r * 0.75;
    if (pondU(x, z) < 0.66) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < gap)) continue;
    out.push({ x, z });
  }
  return out;
}

export function startDive() {
  const g = useGame.getState();
  if (g.coins < DIVE_FEE) {
    live.banner = `The diver wants ${DIVE_FEE} coins to throw the gems.`;
    live.bannerMs = 2400;
    sfx.locked();
    return;
  }
  useGame.setState({ coins: g.coins - DIVE_FEE });
  const seed = Math.floor(performance.now() % 1000);
  const spots = gemSpots(seed);
  dive.cur = {
    phase: "throw",
    t: 0,
    left: DIVE_TIME,
    won: false,
    gems: spots.map((p, i) => ({ ...p, y: heightAt(p.x, p.z) + 0.16, v: DIVE_GEMS[i] ?? 1, got: false, delay: i * 0.18 })),
  };
  sfx.buy();
  sfx.throw();
  live.banner = "Gem dive! Swim out and hold F to dive for the gems.";
  live.bannerMs = 2800;
}

export function stepDive(dt: number) {
  const r = dive.cur;
  live.nearDiver = !r && !live.house && !live.mounted && !live.swim && Math.hypot(live.x - DIVER.x, live.z - DIVER.z) < 2.6;
  if (!r) return;
  r.t += dt;
  if (r.cancel || live.house || live.mounted || live.passedOut || (r.phase !== "done" && Math.hypot(live.x - POND.x, live.z - POND.z) > POND.r + 14)) {
    dive.cur = null;
    return;
  }
  if (r.phase === "throw") {
    if (r.t > THROW_T) {
      r.phase = "dive";
      r.t = 0;
      sfx.splash();
    }
    return;
  }
  if (r.phase === "done") {
    if (r.t > 3.2) dive.cur = null;
    return;
  }
  r.left -= dt;
  for (const gm of r.gems) {
    if (gm.got) continue;
    if (!live.under) continue;
    if (Math.hypot(live.x - gm.x, live.z - gm.z) > 1.35) continue;
    gm.got = true;
    useGame.getState().addCoins(gm.v);
    sfx.coin();
    sfx.bubble();
  }
  const n = r.gems.filter((x) => x.got).length;
  if (n === r.gems.length || r.left <= 0) {
    r.phase = "done";
    r.t = 0;
    r.won = n === r.gems.length;
    const st = useGame.getState();
    if (r.won && !(st.quests ?? {}).extraAir) {
      st.setQuest("extraAir", 1);
      live.banner = "Every gem! The diver teaches you Extra Air: you can stay under much longer.";
      sfx.secretFound();
    } else if (r.won) {
      live.banner = "Every gem! Nice diving.";
      sfx.win();
    } else {
      live.banner = `Time! ${n} of ${r.gems.length} gems.`;
      sfx.miss();
    }
    live.bannerMs = 3000;
  }
}

/** Max breath (s): longer once the diver has taught Extra Air. */
export function breathMax(base: number) {
  return (useGame.getState().quests ?? {}).extraAir ? EXTRA_AIR_MAX : base;
}

registerMini({
  id: "gem-dive",
  hud: () => {
    const r = dive.cur;
    if (!r) return null;
    const n = r.gems.filter((x) => x.got).length;
    if (r.phase === "throw") return { title: "Gem dive", info: "Here they come!" };
    if (r.phase === "done") return { title: "Gem dive", info: r.won ? `All ${n} gems!` : `${n} / ${r.gems.length} gems` };
    return { title: "Gem dive", info: `Gems ${n}/${r.gems.length} · ${fmtTime(r.left)} · Air ${Math.ceil(live.air)}` };
  },
  cancel: () => {
    if (dive.cur) dive.cur.cancel = true;
  },
});

const GEM_COL: Record<number, string> = { 1: "#3fd46a", 5: "#3f8cff", 10: "#ff3a4a" };
const DIVER_LOOK = { tunic: "#2f8f9a", sash: "#e8d27a", hair: "#2a1a10", skin: "#b07a52", boots: "#6a4a32", pants: "#2f5f7a" };

/** The diver on the bank, and the gems: flying from his hand, then glinting on the pond bed. */
export function GemDive() {
  const root = useRef<THREE.Group>(null);
  const gems = useRef<(THREE.Group | null)[]>([]);
  const gait = useRef(false);
  const wave = useRef(false);
  const look = useMemo(() => DIVER_LOOK as never, []);
  useFrame(({ clock }, dt) => {
    stepDive(Math.min(dt, 0.1));
    const r = dive.cur;
    const y0 = heightAt(DIVER.x, DIVER.z);
    if (root.current) {
      root.current.position.set(DIVER.x, y0, DIVER.z);
      root.current.rotation.y = r ? Math.atan2(-(POND.x - DIVER.x), -(POND.z - DIVER.z)) : Math.atan2(-(live.x - DIVER.x), -(live.z - DIVER.z));
    }
    wave.current = Boolean(r && r.phase === "throw") || (!r && Math.hypot(live.x - DIVER.x, live.z - DIVER.z) < 8);
    const t = clock.elapsedTime;
    gems.current.forEach((m, i) => {
      if (!m) return;
      const gm = r?.gems[i];
      m.visible = Boolean(gm && !gm.got && r!.phase !== "done");
      if (!gm || !m.visible) return;
      if (r!.phase === "throw") {
        const u = Math.min(1, Math.max(0, (r!.t - gm.delay) / 1.1));
        const hx = DIVER.x;
        const hz = DIVER.z;
        m.position.set(hx + (gm.x - hx) * u, y0 + 1.6 + Math.sin(u * Math.PI) * 3.2 + (gm.y - y0 - 1.6) * u, hz + (gm.z - hz) * u);
        m.rotation.set(u * 9, u * 7, 0);
        if (m.children[2]) m.children[2].visible = false;
        if (m.children[3]) m.children[3].visible = false;
        if (u > 0 && u < 1) m.visible = true;
        else if (u === 0) m.visible = false;
      } else {
        m.position.set(gm.x, gm.y + Math.sin(t * 2 + i) * 0.05, gm.z);
        m.rotation.set(0, t * 1.5 + i, 0);
        // The glint: a faint shaft up to the surface and a pulsing ring on it, so gems read from above water.
        const shaft = m.children[2];
        const ring = m.children[3];
        const depth = Math.max(0.3, pondSurfaceY() - gm.y);
        if (shaft) {
          shaft.visible = true;
          shaft.scale.set(1, depth, 1);
          shaft.position.y = depth / 2;
        }
        if (ring) {
          ring.visible = true;
          ring.position.y = depth + 0.03;
          const p = (t * 0.8 + i * 0.37) % 1;
          ring.scale.setScalar(0.7 + p * 1.4);
          ((ring as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - p * 0.8);
        }
      }
    });
  });
  return (
    <group>
      <group ref={root}>
        <Humanoid look={look} gait={gait} wave={wave} />
      </group>
      {DIVE_GEMS.map((v, i) => (
        <group key={i} ref={(m) => { gems.current[i] = m; }} visible={false}>
          <mesh scale={[0.22, 0.34, 0.22]}>
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={GEM_COL[v]} emissive={GEM_COL[v]} emissiveIntensity={0.9} metalness={0.2} roughness={0.15} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.45, 10, 8]} />
            <meshBasicMaterial color={GEM_COL[v]} transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
          <mesh visible={false}>
            <cylinderGeometry args={[0.07, 0.16, 1, 8, 1, true]} />
            <meshBasicMaterial color={GEM_COL[v]} transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
          <mesh visible={false} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.3, 0.5, 24]} />
            <meshBasicMaterial color={GEM_COL[v]} transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
