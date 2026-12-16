import { useLayoutEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";

/**
 * Run 151 (Payton: "slow AND jumpy"): a fixed budget of point lights for the overworld.
 *
 * Oakstead alone had ~43 point lights in view (torches, lanterns, windows, fires, glints), and the count changed as you
 * walked (43 -> 38 -> 27 -> 29). Every lit pixel looped over all of them (very costly on an iPad GPU), and in three.js
 * every change in the number of lights recompiles every material's shader on the next frame: a hitch each time.
 *
 * Now the scene renders a constant POOL of point lights (4 on low/iPad, 8 on high). Every other point light is taken
 * out of rendering by its layer mask (its owner still turns it on and off, flickers and moves it as before), and each
 * frame the pool copies the nearest active sources. A slot that changes source fades out and back in (~0.2 s), so
 * nothing pops. Shadow-casting lights are left alone. Unmount restores everything.
 *
 * New lights are caught before their first frame: a light that mounts later (walking up to a house, a fire) used to be
 * drawn for up to a second until the rescan found it, and that moment of 6 lights instead of 4 recompiled ~30 shaders
 * at once (measured at the south Oakstead road). PointLight's matrix update, which the renderer runs before it gathers
 * lights, hands any light it has not seen yet to the budget in the same frame.
 */
const FADE = 6;
const RESCAN = 1.0;
type Slot = { light: THREE.PointLight; src: THREE.PointLight | null; k: number };

let adopt: ((l: THREE.PointLight) => void) | null = null;
let hooked = false;
function hookNewLights() {
  if (hooked) return;
  hooked = true;
  const proto = THREE.PointLight.prototype;
  const orig = proto.updateMatrixWorld;
  proto.updateMatrixWorld = function (this: THREE.PointLight, force?: boolean) {
    if (adopt && !this.userData.lightBudgetSeen) {
      this.userData.lightBudgetSeen = true;
      adopt(this);
    }
    orig.call(this, force);
  };
}

function active(l: THREE.PointLight) {
  if (l.intensity <= 0) return false;
  for (let p: THREE.Object3D | null = l; p; p = p.parent) if (!p.visible) return false;
  return true;
}

export function LightBudget() {
  const scene = useThree((s) => s.scene);
  const n = live.quality === "high" ? 8 : 4;
  const pool = useMemo(() => {
    const g = new THREE.Group();
    g.name = "lightBudget";
    const slots: Slot[] = [];
    for (let i = 0; i < n; i++) {
      const l = new THREE.PointLight("#ffffff", 0, 10, 2);
      l.userData.lightBudgetPool = true;
      g.add(l);
      slots.push({ light: l, src: null, k: 0 });
    }
    return { g, slots, managed: new Set<THREE.PointLight>(), scanT: 0 };
  }, [n]);

  // Run 509 SHADER_DEDUPE: a layout effect, so the pool is in the scene before the first frame draws. With a passive
  // effect the first frame (which compiles every shader at boot) ran with no point lights, and the next frame, now with
  // the pool, recompiled ~90 programs for the new light count.
  useLayoutEffect(() => {
    hookNewLights();
    adopt = (l) => {
      if (l.userData.lightBudgetPool || l.castShadow || pool.managed.has(l)) return;
      pool.managed.add(l);
      l.layers.disable(0);
    };
    scene.add(pool.g);
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__lightBudget = { count: () => pool.managed.size, slots: () => pool.slots.map((s) => [s.src?.name ?? (s.src ? "light" : "-"), +s.k.toFixed(2)]) };
    return () => {
      adopt = null;
      scene.remove(pool.g);
      for (const l of pool.managed) {
        l.layers.enable(0);
        delete l.userData.lightBudgetSeen;
      }
      pool.managed.clear();
    };
  }, [scene, pool]);

  const _p = useMemo(() => new THREE.Vector3(), []);
  const cand = useMemo(() => [] as { l: THREE.PointLight; d: number }[], []);
  useFrame(({ camera }, dt) => {
    pool.scanT -= dt;
    if (pool.scanT <= 0) {
      pool.scanT = RESCAN;
      const seen = new Set<THREE.PointLight>();
      scene.traverse((o) => {
        const l = o as THREE.PointLight;
        if (!l.isPointLight || l.userData.lightBudgetPool || l.castShadow) return;
        seen.add(l);
        if (!pool.managed.has(l)) {
          pool.managed.add(l);
          l.layers.disable(0);
        }
      });
      for (const l of pool.managed) if (!seen.has(l)) {
        pool.managed.delete(l);
        delete l.userData.lightBudgetSeen;
      }
    }
    // Rank active sources by camera distance; ignore ones whose range ends well before the camera's surroundings.
    cand.length = 0;
    for (const l of pool.managed) {
      if (!active(l)) continue;
      l.getWorldPosition(_p);
      const d = _p.distanceTo(camera.position);
      if (l.distance > 0 && d > l.distance + 14) continue;
      cand.push({ l, d });
    }
    cand.sort((a, b) => a.d - b.d);
    const want = new Set<THREE.PointLight>();
    for (let i = 0; i < Math.min(pool.slots.length, cand.length); i++) want.add(cand[i]!.l);
    for (const s of pool.slots) if (s.src && want.has(s.src)) want.delete(s.src);
    const queue = [...want];
    const a = 1 - Math.exp(-dt * FADE * 2);
    for (const s of pool.slots) {
      const keep = s.src && active(s.src) && cand.findIndex((c) => c.l === s.src) < pool.slots.length && cand.some((c) => c.l === s.src);
      if (!keep) {
        // Fade out, then take the next wanted source.
        s.k = Math.max(0, s.k - dt * FADE);
        if (s.k <= 0.001) s.src = queue.shift() ?? null;
      } else s.k += (1 - s.k) * a;
      const l = s.light;
      if (s.src) {
        s.src.getWorldPosition(l.position);
        l.color.copy(s.src.color);
        l.distance = s.src.distance;
        l.decay = s.src.decay;
        l.intensity = s.src.intensity * s.k;
      } else l.intensity = 0;
    }
  });
  return null;
}
