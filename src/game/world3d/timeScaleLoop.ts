// Run 338 AIR_SLOWMO: the ONE central time scale. R3F hands every useFrame a delta from the canvas clock
// (clock.getDelta()) and many scene pieces read clock.elapsedTime. installTimeScale() wraps that clock so both are
// multiplied by the current scale: the hero, foes, particles, grass and water all slow together without any
// per-system code. `live.realDt` keeps the unscaled frame time for the few things that must stay real
// (drawing the bow, the magic drain, fades).
import type { Clock } from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { useGame } from "../store";
import { hasMagic } from "../skills";
import { sfx } from "../audio";
import { freshSlowmo, inAirAim, stepSlowmo, type SlowmoIn } from "../timeScale";
import { dramaBlurU, stepDrama } from "./combatFeel557";

export const slowmo = freshSlowmo();

function readInputs(): SlowmoIn {
  const g = useGame.getState();
  const blocked = Boolean(
    live.mounted || live.swim || live.climbing || live.balloonRide || live.zipping || live.cine || live.house ||
      live.sled || live.bigDaddy,
  );
  const gy = heightAt(live.x, live.z);
  return {
    bow: live.holding === "bow" && g.hasBow && !live.itemsAway,
    aiming: live.slingPull > 0.02,
    airborne: !live.grounded,
    gliding: live.gliding,
    height: Number.isFinite(gy) ? live.y - gy : 0,
    blocked,
    paused: Boolean(live.paused || live.talking || live.doorMath || live.chestOpen || live.passedOut),
    mp: live.mp ?? 0,
  };
}

/** One frame of real time. Updates the state, the magic bar, the sounds and live.timeScale; returns the scale. */
export function tickTimeScale(realDt: number): number {
  const inp = readInputs();
  // Not taught magic yet: the bar still works for slow-mo (full the first time), it just has no skills on it.
  if (!hasMagic() && !live.slowmoMeter && inAirAim(inp) && inp.aiming && !inp.paused) {
    live.slowmoMeter = true;
    live.mp = 1;
    inp.mp = 1;
  }
  const metered = hasMagic() || live.slowmoMeter;
  if (!metered) inp.mp = 0;
  const mp = stepSlowmo(slowmo, realDt, inp);
  if (metered) live.mp = mp;
  if (slowmo.justStarted) {
    slowmo.justStarted = false;
    sfx.slowIn();
  }
  if (slowmo.justEnded) {
    slowmo.justEnded = false;
    sfx.slowOut();
  }
  // Run 557 (Kal ~t1627): a brief dramatic slow-mo on strong knockback hits, on top of the bow slow-mo.
  const dramaK = stepDrama(realDt);
  live.timeScale = slowmo.scale * dramaK;
  live.slowmoU = Math.max(slowmo.u, dramaK < 1 ? (1 - dramaK) * 0.7 : 0);
  // NUM-96 Slow-Mo V2: subtle cinematic blur follows the dramatic slow-mo depth (0 when off / paused).
  live.dramaBlur = dramaBlurU();
  return live.timeScale;
}

type PatchedClock = Clock & { __scaled?: boolean };

/** Wrap the canvas clock. Safe to call twice. Returns an undo. */
export function installTimeScale(clock: Clock): () => void {
  const c = clock as PatchedClock;
  if (c.__scaled) return () => {};
  const orig = c.getDelta.bind(c);
  c.__scaled = true;
  c.getDelta = () => {
    const before = c.elapsedTime;
    const real = Math.min(0.1, Math.max(0, orig()));
    live.realDt = real;
    let scale = 1;
    try {
      scale = tickTimeScale(real);
    } catch (e) {
      console.warn("[numeria] time scale tick failed", e);
    }
    const sd = real * scale;
    c.elapsedTime = before + sd;
    return sd;
  };
  return () => {
    c.getDelta = orig;
    c.__scaled = false;
    live.timeScale = 1;
    live.slowmoU = 0;
    live.dramaBlur = 0;
  };
}
