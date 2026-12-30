/**
 * NUM-220: player-picked knee ball team colour (Blue=0 / Red=1) and opponent difficulty (1–9, default 4).
 * Pure module (no THREE / React) so node tests can load it directly.
 */
import { CATCH_R } from "./kneeBallRules";

export type HeroTeam = 0 | 1;

export const DEFAULT_KNEE_DIFFICULTY = 4;
export const MIN_KNEE_DIFFICULTY = 1;
export const MAX_KNEE_DIFFICULTY = 9;
export const KNEE_SETTINGS_KEY = "numeria.kneeBall.settings.v1";

type SettingsState = {
  team: HeroTeam;
  difficulty: number;
};

let loaded = false;
let state: SettingsState = { team: 0, difficulty: DEFAULT_KNEE_DIFFICULTY };
const listeners = new Set<() => void>();

export function clampKneeDifficulty(level: number): number {
  if (!Number.isFinite(level)) return DEFAULT_KNEE_DIFFICULTY;
  return Math.max(MIN_KNEE_DIFFICULTY, Math.min(MAX_KNEE_DIFFICULTY, Math.round(level)));
}

function readStorage(): SettingsState | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(KNEE_SETTINGS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SettingsState>;
    const team: HeroTeam = parsed.team === 1 ? 1 : 0;
    const difficulty = clampKneeDifficulty(Number(parsed.difficulty ?? DEFAULT_KNEE_DIFFICULTY));
    return { team, difficulty };
  } catch {
    return null;
  }
}

function writeStorage() {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(KNEE_SETTINGS_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  const saved = readStorage();
  if (saved) state = saved;
}

function notify() {
  for (const fn of listeners) fn();
}

export function onKneeSettingsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function getHeroTeam(): HeroTeam {
  ensureLoaded();
  return state.team;
}

export function setHeroTeam(team: HeroTeam) {
  ensureLoaded();
  const next: HeroTeam = team === 1 ? 1 : 0;
  if (state.team === next) return;
  state = { ...state, team: next };
  writeStorage();
  notify();
}

export function getKneeDifficulty(): number {
  ensureLoaded();
  return state.difficulty;
}

export function setKneeDifficulty(level: number) {
  ensureLoaded();
  const next = clampKneeDifficulty(level);
  if (state.difficulty === next) return;
  state = { ...state, difficulty: next };
  writeStorage();
  notify();
}

export type OpponentTuning = {
  level: number;
  /** Multiplier on AI_SPEED (level 4 = 1.0). */
  speedMult: number;
  /** Random z-spread on goal shots (level 4 = 3.2). */
  shotSpread: number;
  /** Catch radius for opponents (level 4 = CATCH_R = 1.35). */
  catchR: number;
  /** Seconds hero can hold before an opponent tackles (level 4 = 1.0). */
  tackleWaitHero: number;
  /** Cooldown between opponent tackles (level 4 = 1.6). */
  tackleCd: number;
  /** Hold time before opponent decides to pass/shoot (level 4 = 0.7). */
  holdDelay: number;
  /** How many opponents chase the ball carrier at once (level 4 = 1, levels 7..9 = 2). */
  chaserCount: number;
};

/**
 * Difficulty curve 1–9 for the OPPONENT team ONLY.
 * Level 4 matches the original AI numbers exactly.
 * Level 9 is challenging (faster, sharper throws/catches/tackles) while still slower than HERO_KNEE_SPEED so it stays beatable.
 */
const TUNING_TABLE: Record<number, Omit<OpponentTuning, "level">> = {
  1: { speedMult: 0.68, shotSpread: 5.6, catchR: CATCH_R * 0.74, tackleWaitHero: 1.65, tackleCd: 2.4, holdDelay: 1.2, chaserCount: 1 },
  2: { speedMult: 0.79, shotSpread: 4.8, catchR: CATCH_R * 0.83, tackleWaitHero: 1.4, tackleCd: 2.1, holdDelay: 1.0, chaserCount: 1 },
  3: { speedMult: 0.9, shotSpread: 3.9, catchR: CATCH_R * 0.92, tackleWaitHero: 1.18, tackleCd: 1.82, holdDelay: 0.84, chaserCount: 1 },
  4: { speedMult: 1.0, shotSpread: 3.2, catchR: CATCH_R, tackleWaitHero: 1.0, tackleCd: 1.6, holdDelay: 0.7, chaserCount: 1 },
  5: { speedMult: 1.05, shotSpread: 2.65, catchR: CATCH_R * 1.05, tackleWaitHero: 0.88, tackleCd: 1.48, holdDelay: 0.62, chaserCount: 1 },
  6: { speedMult: 1.1, shotSpread: 2.15, catchR: CATCH_R * 1.11, tackleWaitHero: 0.76, tackleCd: 1.36, holdDelay: 0.55, chaserCount: 1 },
  7: { speedMult: 1.14, shotSpread: 1.7, catchR: CATCH_R * 1.16, tackleWaitHero: 0.66, tackleCd: 1.26, holdDelay: 0.48, chaserCount: 2 },
  8: { speedMult: 1.18, shotSpread: 1.35, catchR: CATCH_R * 1.21, tackleWaitHero: 0.57, tackleCd: 1.18, holdDelay: 0.43, chaserCount: 2 },
  9: { speedMult: 1.22, shotSpread: 1.05, catchR: CATCH_R * 1.26, tackleWaitHero: 0.48, tackleCd: 1.1, holdDelay: 0.38, chaserCount: 2 },
};

export function opponentTuning(level: number): OpponentTuning {
  const lv = clampKneeDifficulty(level);
  return { level: lv, ...TUNING_TABLE[lv]! };
}

export function resetKneeSettingsForTest(team: HeroTeam = 0, difficulty = DEFAULT_KNEE_DIFFICULTY, persist = false) {
  loaded = true;
  state = { team, difficulty: clampKneeDifficulty(difficulty) };
  if (persist) writeStorage();
  notify();
}

export function reloadKneeSettingsForTest() {
  loaded = false;
  ensureLoaded();
  notify();
}
