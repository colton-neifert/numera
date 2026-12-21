import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { fieldHeight } from "../field";
import { live } from "../live";
import { atmo, gfxLevel } from "./atmo";
import { cullPx } from "../fogCull";
import { renderSplit, splitCullMul } from "../splitCoopRender";

/**
 * Owns the frame (other systems use positive-priority useFrame, which turns off r3f's auto-render).
 * No bloom composer — it double-tonemapped the ACES output and strobed on slower machines.
 */
export function LushRender() {
  const { gl, scene, camera } = useThree();
  const high = gfxLevel(gl) === "high";

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as {
      __shot?: (type?: string, q?: number) => string;
      __groundAt?: (x: number, z: number) => number;
      __gfx?: string;
    };
    w.__groundAt = fieldHeight;
    w.__gfx = gfxLevel(gl);
    w.__shot = (type = "image/jpeg", q = 0.92) => {
      if (!renderSplit(gl, scene, camera, high ? "high" : "low")) gl.render(scene, camera);
      return gl.domElement.toDataURL(type, q);
    };
    return () => {
      delete w.__shot;
    };
  }, [gl, scene, camera]);

  const gov = useRef({ t: 0, n: 0, dpr: 1, cool: 0, worst: 0 });
  /** Low tier (iPad) ladder, see LOW_STEPS. */
  const low = useRef({ level: 0, slow: 0, fast: 0, recovered: false, locked: false, base: 0, dpr: 1, forced: -1 });
  // Look pass 3f: High starts with the full field (it used to start at the iPad share, 0.55, and only grew past 56 fps).
  useEffect(() => {
    if (high) atmo.grass = 1;
  }, [high]);
  useEffect(() => {
    if (!import.meta.env.DEV || high) return;
    (window as unknown as Record<string, unknown>).__gov = {
      get: () => ({ ...low.current, grass: atmo.grass }),
      set: (lv: number) => {
        low.current.forced = lv;
      },
    };
  }, [high]);
  useFrame((state, dt) => {
    if (live.shotCam || document.hidden) return;
    const g = gov.current;
    g.t += dt;
    g.n += 1;
    g.worst = Math.max(g.worst, dt);
    if (g.t < 1.2) return;
    const fps = g.n / g.t;
    // A window that was mostly one long frame is a hitch (a load, a compile), not a slow GPU: don't count it.
    const hitch = g.worst > g.t * 0.35;
    g.t = 0;
    g.n = 0;
    g.worst = 0;
    if (!high) lowLadder(low.current, hitch ? -1 : fps);
    if (g.cool > 0) {
      g.cool -= 1;
      return;
    }
    if (hitch) return;
    if (fps < 28) {
      // NUM-88 (Kal: "Fix shadows too"): sun shadows used to be the FIRST thing dropped on a slow second, so low/iPad
      // (and every software-rendered check) lost its directional shadows and only the round blob stayed. Now grass thins
      // first, and shadows only go when the device is truly struggling (under 18 fps).
      const floor = high ? 0.6 : 0.15;
      if (atmo.grass > floor) {
        atmo.grass = Math.max(floor, atmo.grass - 0.2);
        g.cool = 1;
        return;
      }
      // Never under automation: the box's software renderer runs at a few fps, and NUM-87's low-tier check lost its
      // shadows exactly this way. ?noshadow turns them off for comparisons.
      if (fps < 18 && gl.shadowMap.enabled && !AUTOMATED && !NO_SHADOWS) {
        gl.shadowMap.enabled = false;
        g.cool = 2;
        return;
      }
    }
    if (!high) {
      // Look pass 3: on low (iPad) grass used to stay gone for good after one slow second. Grow it back in small
      // steps once frames are smooth again, up to the low-tier share (0.55).
      if (fps > 42 && !live.house && atmo.grass < 0.55) {
        atmo.grass = Math.min(0.55, atmo.grass + 0.08);
        g.cool = 1;
      }
      return;
    }
    const maxDpr = Math.min(1.15, window.devicePixelRatio || 1);
    if (fps < 40) {
      if (g.dpr > 1) {
        g.dpr = 1;
        state.setDpr(1);
      } else if (atmo.grass > 0.7) atmo.grass = Math.max(0.7, atmo.grass - 0.1);
      g.cool = 1;
    } else if (fps > 48 && !live.house) {
      if (atmo.grass < 1) atmo.grass = Math.min(1, atmo.grass + 0.1);
      else if (g.dpr < maxDpr) {
        g.dpr = maxDpr;
        state.setDpr(g.dpr);
        g.cool = 2;
      }
    }
  });

  useFrame((state) => {
    if (!high) {
      // Apply the low-tier ladder: FogCull's speck threshold, then resolution.
      const L = low.current;
      const lv = L.forced >= 0 ? L.forced : L.level;
      const st = LOW_STEPS[Math.min(lv, LOW_STEPS.length - 1)]!;
      cullPx.scale = st.px * splitCullMul(); // NUM-45 SPLIT_COOP: 1 unless split screen is on
      // Resolution is a share of whatever pixel ratio the tier started with (the Canvas prop wins over onCreated, so it is 1).
      if (!L.base) L.base = gl.getPixelRatio();
      if (st.dpr !== L.dpr && !live.shotCam) {
        L.dpr = st.dpr;
        state.setDpr(L.base * st.dpr);
      }
    }
    // NUM-45 SPLIT_COOP: two viewports while 2-player split screen is on; otherwise the usual single frame.
    if (!renderSplit(gl, scene, camera, high ? "high" : "low")) gl.render(scene, camera);
  }, 1000);

  return null;
}

/**
 * Run 151 (Payton on iPad: "slow AND jumpy"). The low tier already starts with no shadows and half resolution, and the
 * old governor's only move was dropping the grass. When it is still slow, this ladder steps further. What costs an iPad
 * here is draw calls (1400-2900 a frame on the main route, most of them props within 200 m), so the steps raise
 * FogCull's speck threshold (props under 1.5 px -> 2.4 px -> 3.6 px from 45 m out are skipped; measured ~35% -> ~50% ->
 * ~65% fewer calls), then take a little resolution. Each step needs two slow windows in a row; it climbs back one step
 * after ~6 s of smooth frames, and once it has bounced (dropped, recovered, dropped again) it stays put, so it never
 * ping-pongs. No step touches shadows or lights, so none of them recompiles shaders. (Pulling the fog in was tried and
 * dropped: nearly everything past 200 m is a big or tall landmark FogCull keeps anyway, so it only hazed the view.)
 * Steps past grass are skipped under automation (navigator.webdriver: the box's software renderer would always sit
 * at the bottom and change every probe sheet); probes can force a level with window.__gov.set(n) in dev.
 */
const LOW_STEPS: { px: number; dpr: number }[] = [
  { px: 1, dpr: 1 }, // as before (the old rule drops grass on the first slow window)
  { px: 1, dpr: 1 }, // grass gone
  { px: 1.6, dpr: 1 },
  { px: 2.4, dpr: 1 },
  { px: 2.4, dpr: 0.8 },
];
const AUTOMATED = typeof navigator !== "undefined" && !!navigator.webdriver;
const NO_SHADOWS = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("noshadow");

type Low = { level: number; slow: number; fast: number; recovered: boolean; locked: boolean };
function lowLadder(L: Low, fps: number) {
  if (fps < 0) return;
  const top = AUTOMATED ? 1 : LOW_STEPS.length - 1;
  if (fps < 28) {
    L.fast = 0;
    if (++L.slow >= 2 && L.level < top) {
      if (L.recovered) L.locked = true;
      L.level++;
      L.slow = 0;
    }
  } else if (fps > 48) {
    L.slow = 0;
    if (!L.locked && ++L.fast >= 5 && L.level > 1) {
      L.level--;
      L.recovered = true;
      L.fast = 0;
    }
  } else {
    L.slow = 0;
    L.fast = 0;
  }
}
