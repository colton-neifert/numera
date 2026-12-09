import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { sfx } from "../audio";
import { live } from "./live";
import { breathMax } from "./gemDive";
import { BREATH, HEAT, gentleHurt, inHeat, lavaPools, stepBreath } from "../relics";
import { dungeonRoomCount, roomZ } from "./dungeonLayout";
import { jewelLavaPools, onBridgeStrip, onCrossingFill, onMagmaPad } from "./jewelGraph";
import { peekRuntime } from "./puzzles";
import { darkWorld } from "./darkProps";
import { useDisposable } from "./useDisposable";
import type { WorldId } from "../types";
import { OUTFIT_HAZARD, heroOutfitById, outfitNeeded, outfitSafe } from "../heroOutfits";
import { isDungeon } from "./field";
import { puffAt } from "./fx";

export const fireTemple = (w: WorldId) => w === "crater" || w === "hollow";
/** Brief 20 phase 6: lava contact - inside this share of a pool's radius counts as stepping in; costs one heart. */
export const LAVA_IN = 0.82;
export const LAVA_HURT = 4;
export const lanternWorld = (w: WorldId) => w === "cavern" || darkWorld(w);

function hurtGently(n: number) {
  const g = useGame.getState();
  const hp = gentleHurt(g.hp, n);
  if (hp === g.hp) return;
  useGame.setState({ hp });
  live.heroFlash = 1;
  live.trauma = Math.min(1, live.trauma + 0.25);
  sfx.ouch();
}

/** Breath while swimming deep (no Water Suit) and heat near lava (no Heat Suit). Gentle: never the last heart. */
export function RelicHazards({ worldId }: { worldId: WorldId }) {
  const pools = useMemo(() => {
    if (!fireTemple(worldId)) return [];
    return [...lavaPools(dungeonRoomCount(worldId), roomZ), ...jewelLavaPools(worldId)];
  }, [worldId]);
  const airHurt = useRef(0);
  const heatT = useRef(0);
  const warned = useRef(false);
  const suitT = useRef(0);
  const suitWarn = useRef("");
  const safe = useRef({ x: 0, z: 16 });
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.1);
    const g = useGame.getState();
    // Run 158 b37: the wrong outfit for this place costs half a heart every 3 s (gentle, never the last heart).
    {
      const need = outfitNeeded(worldId, live.realm, isDungeon(worldId));
      const busy = live.paused || Boolean(live.house) || Boolean(live.realmWarp);
      if (need && !busy && !outfitSafe(need, g.heroOutfit ?? "", g.wearSuit)) {
        const key = `${worldId}:${live.realm ?? ""}`;
        if (suitWarn.current !== key) {
          suitWarn.current = key;
          suitT.current = 0;
          live.hint = `This place hurts! Wear the ${heroOutfitById(need)?.name} (Backpack, Clothes).`;
        }
        suitT.current += dt;
        if (suitT.current >= OUTFIT_HAZARD.every) {
          suitT.current = 0;
          hurtGently(OUTFIT_HAZARD.hurt);
          if (!live.hint) live.hint = `Ouch! You need the ${heroOutfitById(need)?.name}.`;
        }
      } else {
        suitT.current = 0;
        if (!need) suitWarn.current = "";
      }
    }
    // Breath only drains while diving (F held under the surface); swimming at the top breathes freely.
    const under = worldId === "meadow" && live.swim && live.under && !live.house && !live.mounted;
    const b = stepBreath(live.air, dt, under, g.wearSuit === "water", breathMax(BREATH.max));
    live.air = b.air;
    if (under && g.wearSuit !== "water" && live.air <= 0) {
      airHurt.current += dt;
      if (airHurt.current >= BREATH.hurtEvery) {
        airHurt.current = 0;
        hurtGently(BREATH.hurt);
        live.hint = "Out of breath! Swim to the shore.";
      }
    } else airHurt.current = 0;
    // Brief 20 phase 6: lava is a hazard you must not touch - stepping in costs a heart (gentle: never the last one)
    // and pops him straight back out onto the last safe ground with a hiss and a puff of steam.
    if (pools.length && !live.house && !live.roomWarp) {
      let inLava = false, nearLava = false;
      for (const p of pools) {
        const d = Math.hypot(live.x - p.x, live.z - p.z);
        if (d < p.r * LAVA_IN) inLava = true;
        if (d < p.r + 0.9) nearLava = true;
      }
      const crossSafe =
        worldId === "crater" && onCrossingFill(live.x, live.z, peekRuntime("crater")?.blocks ?? []);
      const craterSafe =
        worldId === "crater" && (onMagmaPad(live.x, live.z) || onBridgeStrip(live.x, live.z) || crossSafe);
      if (inLava && live.y < 0.35 && !craterSafe) {
        hurtGently(LAVA_HURT);
        sfx.sizzle();
        puffAt(live.x, live.z, 0.3, false); // steam where he stepped in
        live.x = safe.current.x;
        live.z = safe.current.z;
        live.speed = 0;
        live.hint = "Ouch! Lava! Keep out of it.";
      } else if ((!nearLava || craterSafe) && live.grounded) {
        safe.current.x = live.x;
        safe.current.z = live.z;
      }
    }
    const hot = pools.length > 0 && !live.house && inHeat(live.x, live.z, pools);
    live.inHeat = hot;
    if (hot && g.wearSuit !== "heat" && g.heroOutfit !== "fire") {
      if (!warned.current) {
        warned.current = true;
        live.hint = g.hasHeatSuit ? "Too hot! Wear the Heat Suit." : "Too hot! The lava heat burns.";
      }
      heatT.current += dt;
      if (heatT.current >= HEAT.every) {
        heatT.current = 0;
        hurtGently(HEAT.hurt);
      }
    } else {
      heatT.current = Math.min(heatT.current, HEAT.every * 0.6);
      if (!hot) warned.current = false;
    }
  });
  return null;
}

/** Heat haze over the lava pools (placed in the dungeon scene, not on the hero). */
export function LavaHeat({ worldId }: { worldId: WorldId }) {
  const pools = useMemo(() => {
    if (!fireTemple(worldId)) return [];
    return [...lavaPools(dungeonRoomCount(worldId), roomZ), ...jewelLavaPools(worldId)];
  }, [worldId]);
  return pools.length ? <HeatShimmer pools={pools} /> : null;
}

/** Rising heat haze over every lava pool: one instanced draw of additive, flickering quads. */
function HeatShimmer({ pools }: { pools: { x: number; z: number; r: number }[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const per = 3;
  const n = pools.length * per;
  const tmp = useMemo(() => new THREE.Object3D(), []);
  // Soft wavy wisp (canvas alpha): a plain quad read as a glowing box.
  const tex = useDisposable(() => {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 64;
    const x = c.getContext("2d")!;
    const img = x.createImageData(32, 64);
    for (let j = 0; j < 64; j++)
      for (let i = 0; i < 32; i++) {
        const v = j / 63;
        const wob = Math.sin(v * 9) * 0.18;
        const dx = (i / 31 - 0.5 - wob * 0.5) * 2;
        const a = Math.max(0, 1 - dx * dx * 1.6) * Math.sin(Math.PI * v) * (0.6 + 0.4 * Math.sin(v * 21 + i * 0.3));
        const k = (j * 32 + i) * 4;
        img.data[k] = 255;
        img.data[k + 1] = 200;
        img.data[k + 2] = 150;
        img.data[k + 3] = Math.max(0, Math.min(255, a * 255));
      }
    x.putImageData(img, 0, 0);
    return new THREE.CanvasTexture(c);
  }, []);
  const mat = useDisposable(
    () => new THREE.MeshBasicMaterial({ map: tex, color: "#ffb070", transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    [tex],
  );
  const geo = useDisposable(() => new THREE.PlaneGeometry(1, 1), []);
  useFrame(({ clock, camera }) => {
    const m = mesh.current;
    if (!m) return;
    const t = clock.elapsedTime;
    let k = 0;
    for (let p = 0; p < pools.length; p++) {
      const q = pools[p]!;
      const near = Math.hypot(q.x - live.x, q.z - live.z) < 40;
      for (let j = 0; j < per; j++) {
        const u = (t * 0.45 + j / per + p * 0.37) % 1;
        tmp.position.set(q.x + Math.sin(t * 1.3 + j * 2 + p) * q.r * 0.3, 0.3 + u * 2.6, q.z + Math.cos(t * 1.1 + j) * q.r * 0.3);
        tmp.quaternion.copy(camera.quaternion);
        const w = near ? q.r * (1.6 - u * 0.5) * (1 + Math.sin(t * 7 + j) * 0.06) : 0;
        tmp.scale.set(w, w * 1.4 * (1 - u * 0.6), 1);
        tmp.updateMatrix();
        m.setMatrixAt(k++, tmp.matrix);
      }
    }
    m.instanceMatrix.needsUpdate = true;
    mat.opacity = 0.32 + Math.sin(t * 5.3) * 0.06;
  });
  return <instancedMesh ref={mesh} args={[geo, mat, n]} frustumCulled={false} name="heatShimmer" />;
}

/**
 * Lantern on the hero's left hip (child of the hero root). In lantern worlds it glows and drives the one
 * warm light (DungeonFill reads `lanternLit`); elsewhere it is carried unlit.
 */
export function HipLantern({ worldId }: { worldId: WorldId }) {
  const has = useGame((s) => s.hasLantern);
  const glass = useRef<THREE.MeshLambertMaterial>(null);
  const g = useRef<THREE.Group>(null);
  const hip = useRef<THREE.Group>(null);
  const lit = lanternWorld(worldId);
  useFrame(({ clock }) => {
    if (hip.current) hip.current.position.y = 0.98 + live.standLift;
    if (g.current) g.current.rotation.x = Math.sin(clock.elapsedTime * 6) * Math.min(0.35, Math.abs(live.groundSpeed) * 0.04);
    if (glass.current) glass.current.emissiveIntensity = lit ? 1.4 + Math.sin(clock.elapsedTime * 11) * 0.12 : 0.05;
  });
  if (!has) return null;
  // Run 147z2: hip height follows the hero's stand lift (live.standLift; he no longer stands 25 cm into the ground).
  return (
    <group ref={hip} position={[-0.3, 0.98, 0.06]}>
      {/* Run 432 (Payton: "there shouldn't be that weird lantern thing floating around next to me all the time"):
          the visible hip lantern prop is no longer drawn. The lantern's warm light in dark places is its own point
          light (DungeonFill "lanternLight" in dungeon.tsx), so lighting is unchanged. */}
      <group ref={g} name="hipLantern" visible={false}>
        <mesh position={[0, -0.02, 0]}>
          <torusGeometry args={[0.035, 0.008, 4, 8]} />
          <meshLambertMaterial color="#3a3a40" />
        </mesh>
        <mesh position={[0, -0.08, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 0.03, 6]} />
          <meshLambertMaterial color="#4a4a50" />
        </mesh>
        <mesh position={[0, -0.15, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.11, 6]} />
          <meshLambertMaterial ref={glass} color="#f0c070" emissive="#ffb050" emissiveIntensity={0.05} />
        </mesh>
        <mesh position={[0, -0.215, 0]}>
          <cylinderGeometry args={[0.06, 0.05, 0.025, 6]} />
          <meshLambertMaterial color="#4a4a50" />
        </mesh>
      </group>
    </group>
  );
}
