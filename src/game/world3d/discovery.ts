import { live } from "./live";
import { sfx } from "../audio";
import { heightAt } from "./field";
import { useGame } from "../store";
import { revealItem } from "../items";

/**
 * One reward for every secret: a rising chime, a gold sparkle burst at the hero and a "Secret found!" toast.
 * Callers already guard with live.smashed[key]; this keeps its own per-key set too, so a key can only
 * ever fire once per session even if a caller forgets the guard.
 */
const fired = new Set<string>();
export const secretToast = { t: -1, n: 0 };

export function secretFound(key: string) {
  if (!key || fired.has(key)) return;
  fired.add(key);
  secretToast.t = typeof performance !== "undefined" ? performance.now() : 0;
  secretToast.n++;
  sfx.secretFound();
  const y = heightAt(live.x, live.z) + 1.1;
  if (live.hitSparks.length > 30) live.hitSparks.splice(0, live.hitSparks.length - 18);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    live.hitSparks.push({ x: live.x, y, z: live.z, t: 0, vx: Math.cos(a) * 2.2, vy: 3.2 + (i % 3) * 0.9, vz: Math.sin(a) * 2.2 });
  }
  if (typeof window !== "undefined") {
    const w = window as unknown as { __secretFound?: string[] };
    (w.__secretFound ??= []).push(key);
  }
}

/**
 * Run 158 FREE_RUPEES (Payton: "I keep just getting free rupees"): poking the world (kicking a barrel, naming a star,
 * a puddle splash…) used to pay coins through ~400 one-line toy rewards whose guard (live.smashed) lived only for the
 * session, so every reload paid them all again. Toys now give the chime, sparkle and line only; currency comes from
 * chests, foes, cut grass / broken pots, minigames and story rewards. Returns the coins actually added (always 0).
 */
export function toyCoins(_n: number) {
  return 0;
}

/**
 * Run 158 FREE_RUPEES follow-up: a real minigame win (a race, laps, hide-and-seek, tag, a catch, a target, a hoop, a
 * counting game, fetch, a toss) still pays its coins, once per win key per session as before. Toys use toyCoins.
 */
/** Run 158 FREE_RUPEES: a one-time find (secret, NPC gag, hidden purse) pays once per save, not once per session; the
 *  key lives in the save's openedChests list ("pay:<key>"), so reloading cannot re-pay it. Returns coins actually added. */
export function payOnce(key: string, n: number): number {
  const g = useGame.getState();
  const k = `pay:${key}`;
  if ((g.openedChests ?? []).includes(k)) return 0;
  g.openChest(k);
  return g.addCoins(n);
}

export function payWin(n: number, key: string) {
  if (live.smashed[key]) return;
  live.smashed[key] = true;
  secretFound(key);
  const c = useGame.getState().addCoins(n);
  if (c > 0) revealItem("coin");
  sfx.ok();
}
