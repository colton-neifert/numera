/**
 * NUM-220: saved knee ball boosts.
 * The player earns 1 boost every 30 seconds, banks up to 5 (carried between matches and saved),
 * and can spend one any time during a match for a burst of speed.
 * Pure module (no THREE / React) so node tests can load it directly.
 */
import { heroOf, type KneeMatch } from "./kneeBallSim";

export const BOOST_EARN_S = 30;
export const MAX_SAVED_BOOSTS = 5;
export const SAVED_BOOST_DURATION_S = 1.25;
export const BOOST_STORAGE_KEY = "numeria.kneeBall.boosts.v1";

type BoostStore = {
  count: number;
  progressS: number;
};

let loaded = false;
let state: BoostStore = { count: 1, progressS: 0 };
let saveAccum = 0;

function readStorage(): BoostStore | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(BOOST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BoostStore>;
    const count = Math.max(0, Math.min(MAX_SAVED_BOOSTS, Math.floor(Number(parsed.count) || 0)));
    const progressS = Math.max(0, Math.min(BOOST_EARN_S, Number(parsed.progressS) || 0));
    return { count, progressS };
  } catch {
    return null;
  }
}

function writeStorage() {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(BOOST_STORAGE_KEY, JSON.stringify({
      count: state.count,
      progressS: Math.round(state.progressS * 10) / 10,
    }));
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  const saved = readStorage();
  if (saved) state = saved;
}

export function getSavedBoosts() {
  ensureLoaded();
  return {
    count: state.count,
    max: MAX_SAVED_BOOSTS,
    progressS: state.progressS,
    progress: state.count >= MAX_SAVED_BOOSTS ? 1 : Math.min(1, state.progressS / BOOST_EARN_S),
    nextInS: state.count >= MAX_SAVED_BOOSTS ? 0 : Math.max(1, Math.ceil(BOOST_EARN_S - state.progressS)),
  };
}

/** Advance the 30-second boost earn timer. Returns how many boosts were newly earned. */
export function tickSavedBoosts(dt: number): number {
  ensureLoaded();
  if (dt <= 0 || !Number.isFinite(dt)) return 0;
  if (state.count >= MAX_SAVED_BOOSTS) {
    state.progressS = 0;
    return 0;
  }
  state.progressS += dt;
  let earned = 0;
  while (state.progressS >= BOOST_EARN_S && state.count < MAX_SAVED_BOOSTS) {
    state.progressS -= BOOST_EARN_S;
    state.count += 1;
    earned += 1;
  }
  if (state.count >= MAX_SAVED_BOOSTS) state.progressS = 0;
  saveAccum += dt;
  if (earned > 0 || saveAccum >= 10) {
    saveAccum = 0;
    writeStorage();
  }
  return earned;
}

/** Spend 1 saved boost for the hero during an active match. */
export function consumeSavedBoost(m: KneeMatch | null): boolean {
  ensureLoaded();
  if (state.count <= 0) return false;
  if (!m || !m.heroIn || m.phase !== "play" || m.pause > 0) return false;
  const h = heroOf(m);
  if (h.stun > 0 || h.out) return false;
  // Don't waste a second boost while a saved boost is still mostly full.
  if (h.burstKind === "saved" && h.burstT > SAVED_BOOST_DURATION_S * 0.65) return false;
  state.count -= 1;
  h.burstT = Math.max(h.burstT, SAVED_BOOST_DURATION_S);
  h.burstKind = "saved";
  h.behindT = 0;
  m.events.push("boost");
  writeStorage();
  return true;
}

/** Deterministic reset for tests (also persists if storage exists). */
export function resetSavedBoostsForTest(count = 0, progressS = 0, persist = false) {
  loaded = true;
  state = {
    count: Math.max(0, Math.min(MAX_SAVED_BOOSTS, Math.floor(count))),
    progressS: Math.max(0, Math.min(BOOST_EARN_S, progressS)),
  };
  saveAccum = 0;
  if (persist) writeStorage();
}

/** Reload from localStorage (for persistence tests). */
export function reloadSavedBoostsForTest() {
  loaded = false;
  ensureLoaded();
}
