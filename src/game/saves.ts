import { normStaminaMax } from "./stamina";
import { migrateRelics, type SuitWear } from "./relics";
import { migrateTemplePlan8 } from "./templePlan";
import { normPantry } from "./pantry";
import { normParts } from "./loot";
import { DEFAULT_OUTFIT, DEFAULT_WEAPON, playerMaxHp, type GemId } from "./content";
import { DEFAULT_LOOK, type HeroLookPick } from "./looks";
import { normMathSpots, useGame, type MathSpotsSave } from "./store";
import type { GradeBand, OutfitId, WeaponId, WorldId } from "./types";
import { startRung, clampRung } from "./math";
import { rollMystery, hashSeed, setMystery, type MysteryState } from "./mystery";
import { live } from "./world3d/live";
import { endActiveKneeBall } from "./world3d/kneeBallLive";
import { resetTournament } from "./world3d/kneeTournament";
import { resetCornMazeRun } from "./world3d/cornMazeActs";
import { freshStateFrom, scrubRemovedGear, standY } from "./freshStart";
import type { HeroOutfitId } from "./heroOutfits";
import { forgetRuntimes } from "./world3d/puzzles";
import { resetVillagersOnLoad } from "./world3d/villagerReload";
import { safeFromRing } from "./world3d/castleField";
import { horseSpotIsSafe, normalizeLook, migrateHero, migrateHeroLook, placeIsSafe } from "./saveRules";
import { WAY_SPAWN, inWayZone } from "./world3d/waystoneShape";
import { GLADES, inDeepZone } from "./world3d/deepShape";
import { inMarketZone } from "./world3d/marketShape";
import { remapIsleSave } from "./world3d/isleSave";
import { ISLAND_ON } from "./world3d/island/islandShape";
import { HERO_HOME_SPAWN } from "./world3d/newTownRules";
import { RIDE_AT, clampPlayable, heightAt, moatRing, onDrawbridge, spawnOnField, standingInWater, vPull } from "./world3d/field";

export type SaveData = {
  grade: GradeBand;
  mathRung?: number;
  mathStreak?: number;
  xp: number;
  hp: number;
  coins: number;
  muted: boolean;
  weapon: WeaponId;
  outfit: OutfitId;
  ownedWeapons: WeaponId[];
  ownedOutfits: OutfitId[];
  worldsCleared: WorldId[];
  defeated: Record<WorldId, string[]>;
  collected: Record<WorldId, string[]>;
  heroName: string;
  heroGender: "boy";
  heroLook: HeroLookPick;
  metNpcs: string[];
  hasSword: boolean;
  hasAxe: boolean;
  /** NUM-88: throwing axes were removed from the game; old saves may still carry this, it is ignored on load. */
  hasThrowAxes?: boolean;
  hasGlider?: boolean;
  /** NUM-88: kept per file so another slot can never lend its extra hearts / outfit / rod to this one. */
  hasPole?: boolean;
  heartsExtra?: number;
  heartsFrom?: string[];
  heroOutfit?: HeroOutfitId | "";
  shirtOff?: boolean;
  hasBow: boolean;
  hasShield: boolean;
  hasSling?: boolean;
  hasBoom?: boolean;
  hasBombs?: boolean;
  wood: number;
  houseWood?: number;
  holding: "sword" | "axe" | "bow" | "sling" | "boom" | "bomb" | "shield" | "pole" | "none";
  mushrooms: number;
  apples: number;
  rocks: number;
  arrows?: number;
  arrowsMax?: number;
  bombs?: number;
  bombsMax?: number;
  seeds?: number;
  seedsMax?: number;
  coinsMax?: number;
  /** Run 294: max stamina in wheels (1..3). Missing on old saves = 1. */
  staminaMax?: number;
  hasHorse: boolean;
  horseName?: string;
  hasOcarina: boolean;
  hasCompass?: boolean;
  hasWaterSuit?: boolean;
  hasHeatSuit?: boolean;
  hasLantern?: boolean;
  wearSuit?: SuitWear;
  songs: string[];
  seenItems: string[];
  gems: Record<GemId, boolean>;
  gemsPlaced: GemId[];
  openedChests?: string[];
  /** Run 143: signs/doors opened by a solved problem and prompt times; missing in old files. */
  mathSpots?: MathSpotsSave;
  quests?: Record<string, number>;
  fish?: number;
  cooked?: number;
  pantry?: Record<string, number>;
  parts?: Record<string, number>;
  mailGot?: string[];
  mailSent?: string[];
  mailWait?: string[];
  mailCustom?: { id: string; from: string; lines: string[] }[];
  mystery?: MysteryState | null;
  place?: { world: WorldId; x: number; z: number; house: string | null; v?: number } | null;
  /** Run 177 FIELD_HUB: last Numeria Field ridge cut (Continue fallback). */
  lastExit?: { id: string; x: number; z: number; yaw: number } | null;
  /** Where the horse was left away from her paddock; null/missing = at home in the paddock. */
  horse?: { x: number; z: number } | null;
  /** Run 122: where Gale's balloon was parked (after a ride); null/missing = its home field (RIDE_AT). */
  balloon?: { x: number; z: number } | null;
  /** Finished-game/dev kit already granted to this file. */
  kitGiven?: boolean;
};

export type FileSlot =
  | { empty: true }
  | { empty: false; name: string; hearts: number; worlds: number; hasSword: boolean; data: SaveData };

const KEY = "numera-files-v2";
const ACTIVE = "numera-active-slot";
const COUNT = 3;

const EMPTY_MAP = {
  meadow: [],
  cavern: [],
  marsh: [],
  grove: [],
  crater: [],
  lake: [],
  grave: [],
  waste: [],
  keep: [],
  echo: [],
  ridge: [],
  spire: [],
  fen: [],
  hollow: [],
  vault: [],
  arena: [],
  tower: [],
} as Record<WorldId, string[]>;

export function emptySave(name = ""): SaveData {
  return {
    grade: "g23",
    mathRung: startRung("g23"),
    mathStreak: 0,
    xp: 0,
    hp: playerMaxHp(0, DEFAULT_OUTFIT),
    coins: 20,
    muted: false,
    weapon: DEFAULT_WEAPON,
    outfit: DEFAULT_OUTFIT,
    ownedWeapons: [DEFAULT_WEAPON],
    ownedOutfits: [DEFAULT_OUTFIT],
    worldsCleared: [],
    defeated: { ...EMPTY_MAP },
    collected: { ...EMPTY_MAP },
    heroName: name,
    heroGender: "boy",
    heroLook: { ...DEFAULT_LOOK },
    metNpcs: [],
    // Run 149 FRESH_GEAR (Payton started every new file with all the items): a new file starts empty-handed.
    // Sword: the meadow chest (puzzles.ts msword). Shield: the shop (buyShield). Axe, sling, bombs: chests / Tess.
    hasSword: false,
    hasAxe: false,
    hasBow: false,
    hasShield: true, // NUM-245: a basic shield from the start (the old bomb button holds it)
    hasSling: false,
    hasBoom: false,
    hasBombs: false,
    wood: 0,
    houseWood: 0,
    holding: "none",
    mushrooms: 0,
    apples: 0,
    rocks: 0,
    arrows: 0,
    arrowsMax: 30,
    bombs: 0,
    bombsMax: 20,
    seeds: 0,
    seedsMax: 20,
    coinsMax: 100,
    staminaMax: 1,
    hasHorse: false,
    horseName: "",
    hasOcarina: false,
    hasCompass: false,
    hasWaterSuit: false,
    hasHeatSuit: false,
    hasLantern: false,
    wearSuit: "",
    songs: [],
    seenItems: [],
    gems: { emerald: false, ruby: false, sapphire: false },
    gemsPlaced: [],
    openedChests: [],
    quests: { templePlan8: 1 }, // run 234: new files start on the 8-temple plan
    fish: 0,
    cooked: 0,
    pantry: {},
    parts: {},
    mailGot: [],
    mailSent: [],
    mailWait: [],
    mailCustom: [],
    mystery: rollMystery(),
    kitGiven: false,
    lastExit: null,
  };
}

function blankSlots(): FileSlot[] {
  return [{ empty: true }, { empty: true }, { empty: true }];
}

export function readSlots(): FileSlot[] {
  if (typeof localStorage === "undefined") return blankSlots();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return migrateOld();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) throw new Error("save file is not a slot list");
    let changed = false;
    // A slot from an older or damaged file (null, no data, no hero) reads as empty instead of crashing load.
    const slots = parsed.map((s): FileSlot => {
      const o = s as { empty?: boolean; data?: unknown } | null;
      if (!o || o.empty || !o.data || typeof o.data !== "object") return { empty: true };
      const slot = s as FileSlot;
      if (slot.empty) return slot;
      const data = migrateHero(slot.data);
      if (data !== slot.data) changed = true;
      return data === slot.data ? slot : { ...slot, data };
    });
    if (changed) {
      try {
        localStorage.setItem(KEY, JSON.stringify(slots));
      } catch {
        /* storage full or blocked: the migrated slots are still used in memory */
      }
    }
    while (slots.length < COUNT) slots.push({ empty: true });
    return slots.slice(0, COUNT);
  } catch {
    // Keep the unreadable file aside (once) so the next autosave can't erase the only copy.
    try {
      const raw = localStorage.getItem(KEY);
      if (raw && !localStorage.getItem(KEY + "-damaged")) localStorage.setItem(KEY + "-damaged", raw);
    } catch {
      /* storage full or blocked */
    }
    return blankSlots();
  }
}

function migrateOld(): FileSlot[] {
  const slots = blankSlots();
  try {
    const old = localStorage.getItem("numera-save-v1");
    if (!old) return slots;
    const parsed = JSON.parse(old) as { state?: SaveData };
    const s = parsed.state;
    if (s?.heroName) {
      slots[0] = metaFrom(s);
    }
  } catch {
    /* ignore */
  }
  writeSlots(slots);
  return slots;
}

function writeSlots(slots: FileSlot[]) {
  localStorage.setItem(KEY, JSON.stringify(slots));
}

export function activeSlot(): number {
  if (typeof localStorage === "undefined") return 0;
  const n = Number(localStorage.getItem(ACTIVE) ?? "0");
  return Number.isFinite(n) ? Math.max(0, Math.min(COUNT - 1, n)) : 0;
}

export function setActiveSlot(i: number) {
  localStorage.setItem(ACTIVE, String(i));
}

function metaFrom(saved: SaveData): FileSlot {
  const data = migrateHero(saved);
  return {
    empty: false,
    name: data.heroName || "Scholar",
    hearts: Math.max(1, Math.round((data.hp || 12) / 4)),
    worlds: data.worldsCleared?.length ?? 0,
    hasSword: Boolean(data.hasSword),
    data,
  };
}

export function snapshotSave(): SaveData {
  const s = useGame.getState();
  return {
    grade: s.grade,
    mathRung: s.mathRung,
    mathStreak: s.mathStreak,
    xp: s.xp,
    hp: s.hp,
    coins: s.coins,
    muted: s.muted,
    weapon: s.weapon,
    outfit: s.outfit,
    ownedWeapons: s.ownedWeapons,
    ownedOutfits: s.ownedOutfits,
    worldsCleared: s.worldsCleared,
    defeated: s.defeated,
    collected: s.collected,
    heroName: s.heroName,
    heroGender: "boy",
    heroLook: migrateHeroLook(s.heroLook, s.heroGender),
    metNpcs: s.metNpcs,
    hasSword: s.hasSword,
    hasAxe: s.hasAxe,
    hasGlider: Boolean(s.hasGlider),
    hasPole: Boolean(s.hasPole),
    heartsExtra: s.heartsExtra ?? 0,
    heartsFrom: s.heartsFrom ?? [],
    heroOutfit: s.heroOutfit ?? "",
    shirtOff: Boolean(s.shirtOff),
    hasBow: Boolean(s.hasBow),
    hasShield: Boolean(s.hasShield),
    hasSling: Boolean(s.hasSling),
    hasBoom: Boolean(s.hasBoom),
    hasBombs: Boolean(s.hasBombs),
    wood: s.wood,
    houseWood: s.houseWood ?? 0,
    holding: s.holding === "bottle" || s.holding === "hook" || (s.holding as string) === "axes" ? "none" : s.holding,
    mushrooms: s.mushrooms,
    apples: s.apples,
    rocks: s.rocks,
    arrows: s.arrows ?? 0,
    arrowsMax: Math.max(30, s.arrowsMax ?? 30),
    bombs: s.bombs ?? 0,
    bombsMax: s.bombsMax ?? 20,
    seeds: s.seeds ?? 0,
    seedsMax: s.seedsMax ?? 20,
    coinsMax: s.coinsMax ?? 100,
    staminaMax: normStaminaMax(s.staminaMax),
    hasHorse: Boolean(s.hasHorse),
    horseName: s.horseName ?? "",
    hasOcarina: s.hasOcarina ?? false,
    hasCompass: Boolean(s.hasCompass),
    hasWaterSuit: Boolean(s.hasWaterSuit),
    hasHeatSuit: Boolean(s.hasHeatSuit),
    hasLantern: Boolean(s.hasLantern),
    wearSuit: s.wearSuit ?? "",
    songs: s.songs ?? [],
    seenItems: s.seenItems,
    gems: s.gems ?? { emerald: false, ruby: false, sapphire: false },
    gemsPlaced: s.gemsPlaced ?? [],
    openedChests: s.openedChests ?? [],
    mathSpots: normMathSpots(s.mathSpots),
    quests: s.quests ?? {},
    fish: s.fish ?? 0,
    cooked: s.cooked ?? 0,
    pantry: { ...(s.pantry ?? {}) } as Record<string, number>,
    parts: { ...(s.parts ?? {}) },
    mailGot: s.mailGot ?? [],
    mailSent: s.mailSent ?? [],
    mailWait: s.mailWait ?? [],
    mailCustom: s.mailCustom ?? [],
    mystery: s.mystery ?? null,
    // Run 157 VILLAGE_SHRINK: v 2 = written on the shrunk Oakstead map (older places get pulled in on load).
    place: placeIsSafe(live.place, dryGround) ? { ...live.place!, v: 2 } : null,
    lastExit: live.lastExit ? { ...live.lastExit } : null,
    horse: horseSpotIsSafe(live.horseLeft, horseGround) ? { x: live.horseLeft!.x, z: live.horseLeft!.z } : null,
    balloon: balloonSpot(),
    kitGiven: Boolean(s.kitGiven),
  };
}

/** The slot this page session actually loaded or started; autosaves only ever write into that one. */
let sessionSlot: number | null = null;

/**
 * Autosave (store changes, pagehide, visibility) only from an active game: a file has been loaded or started
 * this session and we're past the title. On the title screen the store holds whatever zustand rehydrated,
 * which is not necessarily the active slot's state, and writing it clobbered the real file.
 */
export function autosaveAllowed() {
  return sessionSlot !== null && sessionSlot === activeSlot() && useGame.getState().screen !== "title";
}

/** Where the horse is restored: inside the playable field, on dry ground, not on the drawbridge. */
function horseGround(x: number, z: number) {
  const c = clampPlayable(x, z);
  if (Math.abs(c.x - x) > 0.01 || Math.abs(c.z - z) > 0.01) return false;
  if (onDrawbridge(x, z)) return false;
  return dryGround("meadow", x, z);
}

/** Run 122: the balloon is saved where it was parked. Mid-ride, or anywhere unsafe, it goes home (Gale goes with it). */
function balloonSpot(): { x: number; z: number } | null {
  if (live.balloonRide) return null;
  const spot = { x: live.balloonX, z: live.balloonZ };
  if (Math.hypot(spot.x - RIDE_AT.x, spot.z - RIDE_AT.z) < 0.5) return null;
  return horseSpotIsSafe(spot, horseGround) ? { x: +spot.x.toFixed(2), z: +spot.z.toFixed(2) } : null;
}
function restoreBalloon(spot: { x: number; z: number } | null | undefined) {
  const ok = horseSpotIsSafe(spot, horseGround);
  live.balloonRide = false;
  live.balloonH = 0;
  live.balloonX = ok ? spot!.x : RIDE_AT.x;
  live.balloonZ = ok ? spot!.z : RIDE_AT.z;
}

function restoreHorse(spot: { x: number; z: number } | null | undefined) {
  if (spot) {
    const fix = remapIsleSave(spot.x, spot.z);
    if (fix && fix.realm === "surface") spot = { x: fix.x, z: fix.z };
  }
  const ok = horseSpotIsSafe(spot, horseGround);
  live.horseLeft = ok ? { x: spot!.x, z: spot!.z } : null;
  // Null makes the horse re-seat herself in the paddock the next time she mounts.
  live.horseX = ok ? spot!.x : null;
  live.horseZ = ok ? spot!.z : null;
}

export function writeActive(fresh = false) {
  if (typeof localStorage === "undefined") return;
  if (!fresh && !autosaveAllowed()) return;
  const slots = readSlots();
  const i = activeSlot();
  const data = snapshotSave();
  // Autosave also fires on the title screen (store hydration) before any world has run; live.place is
  // still null there. Keep the file's last good place instead of erasing it, or Continue lands at spawn.
  const prev = slots[i];
  if (!fresh && !data.place && prev && !prev.empty && prev.data.heroName === data.heroName && placeIsSafe(prev.data.place)) {
    data.place = prev.data.place;
  }
  if (!data.heroName) {
    slots[i] = { empty: true };
  } else {
    slots[i] = metaFrom(data);
  }
  writeSlots(slots);
  // Run 53: tell the HUD a save landed (the save indicator listens; it throttles itself).
  if (data.heroName && typeof window !== "undefined") window.dispatchEvent(new Event(SAVED_EVENT));
}

/** Run 53: fired on window after every successful write of the active save slot. */
export const SAVED_EVENT = "numeria:saved";

export function loadSlot(i: number) {
  endActiveKneeBall("load");
  // NUM-216: a loaded save reads the tournament clock again (a save inside a join window can still join).
  resetTournament();
  resetVillagersOnLoad();
  setActiveSlot(i);
  sessionSlot = i;
  const slot = readSlots()[i];
  const data = scrubRemovedGear(!slot || slot.empty || !slot.data ? emptySave() : slot.data);
  forgetRuntimes();
  useGame.setState({
    ...data,
    heroGender: "boy",
    heroLook: migrateHeroLook(data.heroLook, data.heroGender),
    hasOcarina: Boolean(data.hasOcarina),
    hasBow: Boolean(data.hasBow),
    hasShield: Boolean(data.hasShield),
    hasSling: Boolean(data.hasSling),
    hasBoom: Boolean(data.hasBoom),
    hasBombs: Boolean(data.hasBombs),
    hasCompass: Boolean(data.hasCompass),
    ...migrateRelics(data as unknown as Record<string, unknown>),
    hasHorse: Boolean(data.hasHorse),
    horseName: data.horseName ?? "",
    arrows: data.arrows ?? 0,
    arrowsMax: Math.max(30, data.arrowsMax ?? 30),
    bombs: data.bombs ?? 0,
    bombsMax: data.bombsMax ?? 20,
    seeds: data.seeds ?? 0,
    seedsMax: data.seedsMax ?? 20,
    coinsMax: data.coinsMax ?? 100,
    staminaMax: normStaminaMax(data.staminaMax),
    songs: data.songs ?? [],
    gems: data.gems ?? { emerald: false, ruby: false, sapphire: false },
    gemsPlaced: data.gemsPlaced ?? [],
    openedChests: data.openedChests ?? [],
    mathSpots: normMathSpots(data.mathSpots),
    quests: migrateTemplePlan8(data.worldsCleared, data.quests ?? {}, data.gems), // run 234: 8-temple plan
    fish: data.fish ?? 0,
    cooked: data.cooked ?? 0,
    pantry: normPantry(data.pantry),
    parts: normParts(data.parts),
    mathRung: clampRung(data.grade ?? "g23", typeof data.mathRung === "number" ? data.mathRung : undefined),
    mathStreak: typeof data.mathStreak === "number" ? data.mathStreak : 0,
    mailGot: data.mailGot ?? [],
    mailSent: data.mailSent ?? [],
    mailWait: data.mailWait ?? [],
    mailCustom: data.mailCustom ?? [],
    mystery: data.mystery ?? rollMystery(hashSeed(data.heroName || "Scholar", 11)),
    defeated: { ...EMPTY_MAP, ...data.defeated },
    collected: { ...EMPTY_MAP, ...data.collected },
    houseWood: data.houseWood ?? 0,
    kitGiven: Boolean(data.kitGiven),
    screen: "title",
    currentWorld: null,
    resumeAt: null,
    combat: null,
    lastResult: null,
  });
  live.place = data.place ?? null;
  live.lastExit = data.lastExit ?? null;
  restoreHorse(data.horse);
  restoreBalloon(data.balloon);
  live.mealFastLeft = 0; // NUM-106: a loaded / new game starts with no speedy-food timer
  resetCornMazeRun(); // NUM-97: loaded / new game clears any active corn maze run
  live.bossTitle = null;
  live.bossTitleT = 0;
  live.bossHp = 0;
  live.bossMax = 0;
}

export function eraseSlot(i: number) {
  const slots = readSlots();
  slots[i] = { empty: true };
  writeSlots(slots);
  if (activeSlot() === i) loadSlot(i);
}

export function patchSlotHero(i: number, name: string, _legacyGender: unknown, look: HeroLookPick) {
  const slots = readSlots();
  const slot = slots[i];
  if (!slot || slot.empty) return;
  const data: SaveData = {
    ...slot.data,
    heroName: name,
    heroGender: "boy",
    heroLook: normalizeLook(look),
  };
  slots[i] = metaFrom(data);
  writeSlots(slots);
  if (activeSlot() === i) {
    useGame.setState({ heroName: name, heroGender: "boy", heroLook: data.heroLook });
  }
}

export function continueSlot() {
  endActiveKneeBall("load");
  // NUM-216: a loaded save reads the tournament clock again (a save inside a join window can still join).
  resetTournament();
  resetVillagersOnLoad();
  const i = activeSlot();
  sessionSlot = i;
  const slot = readSlots()[i];
  if (!slot || slot.empty) {
    useGame.setState({ screen: "title" });
    return;
  }
  const data = scrubRemovedGear(slot.data);
  useGame.setState({
    ...data,
    heroGender: "boy",
    heroLook: migrateHeroLook(data.heroLook, data.heroGender),
    hasOcarina: Boolean(data.hasOcarina),
    hasBow: Boolean(data.hasBow),
    hasShield: Boolean(data.hasShield),
    hasSling: Boolean(data.hasSling),
    hasBoom: Boolean(data.hasBoom),
    hasBombs: Boolean(data.hasBombs),
    hasCompass: Boolean(data.hasCompass),
    ...migrateRelics(data as unknown as Record<string, unknown>),
    hasHorse: Boolean(data.hasHorse),
    horseName: data.horseName ?? "",
    arrows: data.arrows ?? 0,
    arrowsMax: Math.max(30, data.arrowsMax ?? 30),
    bombs: data.bombs ?? 0,
    bombsMax: data.bombsMax ?? 20,
    seeds: data.seeds ?? 0,
    seedsMax: data.seedsMax ?? 20,
    coinsMax: data.coinsMax ?? 100,
    staminaMax: normStaminaMax(data.staminaMax),
    songs: data.songs ?? [],
    gems: data.gems ?? { emerald: false, ruby: false, sapphire: false },
    gemsPlaced: data.gemsPlaced ?? [],
    openedChests: data.openedChests ?? [],
    mathSpots: normMathSpots(data.mathSpots),
    quests: migrateTemplePlan8(data.worldsCleared, data.quests ?? {}, data.gems), // run 234: 8-temple plan
    fish: data.fish ?? 0,
    cooked: data.cooked ?? 0,
    pantry: normPantry(data.pantry),
    parts: normParts(data.parts),
    mathRung: clampRung(data.grade ?? "g23", typeof data.mathRung === "number" ? data.mathRung : undefined),
    mathStreak: typeof data.mathStreak === "number" ? data.mathStreak : 0,
    mailGot: data.mailGot ?? [],
    mailSent: data.mailSent ?? [],
    mailWait: data.mailWait ?? [],
    mailCustom: data.mailCustom ?? [],
    mystery: data.mystery ?? rollMystery(hashSeed(data.heroName || "Scholar", 11)),
    defeated: { ...EMPTY_MAP, ...data.defeated },
    collected: { ...EMPTY_MAP, ...data.collected },
    houseWood: data.houseWood ?? 0,
    kitGiven: Boolean(data.kitGiven),
    hp: Math.max(4, data.hp || playerMaxHp(data.xp, data.outfit)),
    screen: "hub",
    currentWorld: null,
    resumeAt: null,
    combat: null,
    lastResult: null,
  });
  live.place = data.place ?? null;
  live.lastExit = data.lastExit ?? null;
  restoreHorse(data.horse);
  restoreBalloon(data.balloon);
  live.bossTitle = null;
  live.bossTitleT = 0;
  live.bossHp = 0;
  live.bossMax = 0;
}

export function startNew(i: number, name: string, grade: GradeBand, _legacyGender?: unknown, look?: HeroLookPick) {
  endActiveKneeBall("load");
  // NUM-216: a loaded save reads the tournament clock again (a save inside a join window can still join).
  resetTournament();
  setActiveSlot(i);
  sessionSlot = i;
  const data = emptySave(name);
  data.grade = grade;
  data.mathRung = startRung(grade);
  data.mathStreak = 0;
  data.heroGender = "boy";
  data.heroLook = normalizeLook(look ?? null);
  // Run 153 (queued bug): a new file goes straight into play after the opening, not to the stats page first.
  // NUM-88 FRESH_START: start from the store's clean creation state first, so nothing outside SaveData (extra hearts,
  // outfits, glider, rod, ...) can leak in from the file that was open before.
  useGame.setState({
    ...(freshStateFrom(useGame.getInitialState()) as Partial<ReturnType<typeof useGame.getState>>),
    ...data,
    screen: "overworld",
    currentWorld: "meadow",
    resumeAt: null,
    combat: null,
    lastResult: null,
  });
  live.place = null;
  live.lastExit = null;
  live.hat = null;
  live.flowerHat = false;
  live.blade = "steel";
  live.holding = "none";
  // NUM-88: stand him on the new-game spawn right away. Until the world's spawn effect ran (a second or two while the
  // meadow loads) he was drawn at live's default spot, 9 m under the hill: "you always start in the ground".
  {
    const sp = spawnOnField("meadow", null);
    live.house = null;
    live.dungeon = false;
    live.flat = false;
    live.x = sp.x;
    live.z = sp.z;
    live.y = standY(heightAt, sp.x, sp.z);
    live.yaw = HERO_HOME_SPAWN.yaw;
    live.realm = "surface";
    live.realmName = "";
    live.spawnAt = null;
    live.warpTo = null;
    live.grounded = true;
    live.speed = 0;
  }
  restoreHorse(null);
  restoreBalloon(null);
  live.mealFastLeft = 0; // NUM-106: a loaded / new game starts with no speedy-food timer
  resetCornMazeRun(); // NUM-97: loaded / new game clears any active corn maze run
  resetVillagersOnLoad();
  live.bossTitle = null;
  live.bossTitleT = 0;
  live.bossHp = 0;
  live.bossMax = 0;
  if (data.mystery) setMystery(data.mystery);
  writeActive(true);
}

/** Outdoors on the meadow, a resume spot must be on dry ground (not the river, pond or moat). */
function dryGround(world: string, x: number, z: number) {
  if (world !== "meadow") return true;
  if (onDrawbridge(x, z)) return true;
  return !standingInWater(x, z) && moatRing(x, z) <= 0.2;
}

export function enterSavedPlace() {
  // Run 290: move old far-realm save spots onto the island (or keep far interiors in-realm) before the
  // dry-ground check, so a Waystone / Sled / cave file is not thrown away as "in the sea".
  if (live.place && live.place.world === "meadow" && !live.place.house) {
    const fix = remapIsleSave(live.place.x, live.place.z);
    if (fix) {
      live.place = { ...live.place, x: fix.x, z: fix.z };
      live.realm = fix.realm;
      live.realmName = fix.realmName;
    }
  }
  let place = placeIsSafe(live.place, dryGround) ? live.place : null;
  // Run 177 FIELD_HUB: missing/unsafe place → resume at last field exit cut, else a safe field spawn.
  if (!place && live.lastExit && Number.isFinite(live.lastExit.x) && Number.isFinite(live.lastExit.z)) {
    place = { world: "meadow", x: live.lastExit.x, z: live.lastExit.z, house: null };
  }
  live.place = place;
  if (place && place.world) {
    live.bossTitle = null;
    live.bossTitleT = 0;
    live.bossHp = 0;
    live.bossMax = 0;
    live.rookFight = false;
    live.house = place.house;
    // Run 153: a save written where the Oakstead Field tree ring now stands resumes at the nearest gate instead.
    if (place.world === "meadow" && !place.house) {
      const pv = place as { v?: number };
      if (pv.v !== 2) {
        const q = vPull(place.x, place.z);
        place.x = q.x;
        place.z = q.z;
        pv.v = 2;
      }
      const p = safeFromRing(place.x, place.z);
      place.x = p.x;
      place.z = p.z;
      const already = remapIsleSave(place.x, place.z);
      if (already) {
        place.x = already.x;
        place.z = already.z;
        live.realm = already.realm;
        live.realmName = already.realmName;
      } else {
        live.realm = "surface";
        live.realmName = "";
        // Flag off: saved inside a far pocket still resumes in that realm, not on the empty plain.
        if (!ISLAND_ON && inWayZone(place.x, place.z)) {
          live.realm = "waystone";
          live.realmName = "Waystone Hollow";
          place.x = WAY_SPAWN.x;
          place.z = WAY_SPAWN.z + 3.6;
        } else if (!ISLAND_ON && inDeepZone(place.x, place.z)) {
          const g = GLADES.reduce((a, b) => (Math.hypot(place.x - b.x, place.z - b.z) < Math.hypot(place.x - a.x, place.z - a.z) ? b : a));
          live.realm = "deepwood";
          live.realmName = g.name;
        } else if (inMarketZone(place.x, place.z)) {
          live.realm = "market";
          live.realmName = "The Market";
        }
      }
    }
    live.warpTo = { x: place.x, z: place.z };
    live.spawnAt = { world: place.world, x: place.x, z: place.z };
    useGame.getState().enterWorld(place.world);
    return;
  }
  live.bossTitle = null;
  live.bossTitleT = 0;
  live.bossHp = 0;
  live.bossMax = 0;
  useGame.getState().enterWorld("meadow");
}

/** NUM-94: Create a brand-new real save profile in an empty slot for Player 2 without changing Player 1's active slot. */
export function createP2SaveSlot(
  slotIndex: number,
  name: string,
  _legacyGender: unknown,
  look: HeroLookPick,
): FileSlot {
  const slots = readSlots();
  const idx = Math.max(0, Math.min(COUNT - 1, Math.floor(slotIndex)));
  const clean = name.trim() || "Player 2";
  // NUM-131: a Player 2 save created in the picker starts just like a real new game (no free starter weapons/gear/coins).
  const data: SaveData = {
    ...emptySave(clean),
    heroName: clean,
    heroGender: "boy",
    heroLook: normalizeLook(look),
  };
  const slot = metaFrom(data);
  slots[idx] = slot;
  writeSlots(slots);
  return slot;
}

/** NUM-94: Persist Player 2's profile updates (e.g. eating food / HP / coins in P2 backpack) back to P2's save slot. */
export function updateP2SaveSlot(slotIndex: number, patch: Partial<SaveData>): void {
  if (typeof localStorage === "undefined") return;
  const slots = readSlots();
  const cur = slots[slotIndex];
  if (!cur || cur.empty) return;
  const nextData: SaveData = { ...cur.data, ...patch };
  slots[slotIndex] = metaFrom(nextData);
  writeSlots(slots);
}
