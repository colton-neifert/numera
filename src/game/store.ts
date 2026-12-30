import { grantedMax, normStaminaMax } from "./stamina";
import { skipArm, yearsGone } from "./timeSkip";
import { drinkFast, isDrink } from "./world3d/ranchRules";
import { isJewelWorld, jewelOpen } from "./order";
import { hasAllCastleJewels } from "./castleVault";
import { allTemplesClear, isPlanTemple, migrateTemplePlan8, templeOpen } from "./templePlan";
import { normHeroOutfit, type HeroOutfitId } from "./heroOutfits";
import { live, parseDinnerInvite, formatHour, afterMeal, blankDine } from "./world3d/live";
import { splitCoop, damageSplit } from "./world3d/splitCoop";
import { resetCornMazeRun } from "./world3d/cornMazeActs";
import { beginDoorUse } from "./world3d/shopDoorStart";
import { checkpointMath, finishCheckpoint } from "./checkpointMath";
import { sfx, setMusicMix, setSfxMix, setTalkMix, setAmbMix, playHeroVocal } from "./audio";
import { heroVoiceWho } from "./heroVoices";

/** Push saved mixer levels into the audio graph (safe before the AudioContext exists). */
export function applyVol(v?: { music: number; sfx: number; talk: number; amb: number }) {
  if (!v) return;
  setMusicMix(v.music);
  setSfxMix(v.sfx);
  setTalkMix(v.talk);
  setAmbMix(v.amb);
}
import { DEFAULT_LOOK, P2_LOOK, lookForGender, type HeroLookPick } from "./looks";
import { COOKS, PANTRY, normPantry, type CookRaw, type DishIng, type PantryId, type RawFood } from "./pantry";
import { SPEED_FOOD_S, addYellow, dishInfo, fillRed, foodEffects, healRed, keepYellow, planDish } from "./kitchen106";
import { LOOT_MAX, normParts, type PartId } from "./loot";
import { planMix } from "./mixes";
import { normalizeLook } from "./saveRules";
import { carriedShield, guardedDamage } from "./shieldDurability";
import { scrubRemovedGear } from "./freshStart";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  gemForWorld,
  DEFAULT_OUTFIT,
  DEFAULT_WEAPON,
  SECOND_ARC,
  THIRD_ARC,
  SPELLS,
  WEAPONS,
  WORLD_ORDER,
  outfitById,
  playerMaxHp,
  weaponById,
  type GemId,
} from "./content";
import type {
  Encounter,
  GradeBand,
  OutfitId,
  Screen,
  Spell,
  SpellId,
  WeaponId,
  WorldId,
} from "./types";
import { startRung, adjustRung, clampRung } from "./math";
import { migrateRelics, relicForWorld, RELIC_FLAG, type RelicId, type SuitWear } from "./relics";

function quizNeed(kind: string) {
  if (kind === "boss") return 2;
  return 1;
}
const QUIZ_CHAIN = new Set(["door", "chest", "talk", "read", "boss", "climb", "wake"]);
import { writeNpcReply } from "@/lib/mailAi";
import { nextLetter, replyIdFor, craftReply, WRITE_TO, type CustomLetter } from "./mail";
import { rollMystery, setMystery, type MysteryState } from "./mystery";

export type CombatPhase = "windup" | "solve" | "cast" | "enemy" | "ended";
export type StrikeStyle = "slash" | "jump" | "spin";
export type StrikeTag = "hit" | "crit" | "dodge" | "fumble" | null;

type CombatState = {
  encounter: Encounter;
  playerHp: number;
  enemyHp: number;
  ward: boolean;
  phase: CombatPhase;
  selected?: SpellId;
  style: StrikeStyle;
  tag: StrikeTag;
  triesLeft: number;
  log: string;
  coinsWon: number;
};

type GameStore = {
  screen: Screen;
  grade: GradeBand;
  mathRung: number;
  mathStreak: number;
  xp: number;
  hp: number;
  coins: number;
  muted: boolean;
  /** Persisted mixer levels (0..1 slider positions). */
  vol?: { music: number; sfx: number; talk: number; amb: number };
  setVol: (k: "music" | "sfx" | "talk" | "amb", v: number) => void;
  weapon: WeaponId;
  outfit: OutfitId;
  ownedWeapons: WeaponId[];
  ownedOutfits: OutfitId[];
  worldsCleared: WorldId[];
  defeated: Record<WorldId, string[]>;
  collected: Record<WorldId, string[]>;
  currentWorld: WorldId | null;
  resumeAt: { x: number; y: number } | null;
  combat: CombatState | null;
  doorQuiz: { houseId: string; tries: number; kind: "door" | "chest" | "heart" | "fish" | "shake" | "shroom" | "talk" | "read" | "climb" | "pack" | "wake" | "mail" | "menu" | "host" | "boss" | "core" | "check"; need?: number } | null;
  lastResult: "win" | "lose" | null;
  heroName: string;
  heroGender: "boy" | "girl";
  heroLook: HeroLookPick;
  /** NUM-45 Run 547 CUSTOMIZER: Player 2's own hero (split screen / future online), kept on this device. */
  p2Gender: "boy" | "girl";
  p2Look: HeroLookPick;
  /** Player 2 has picked their own look (until then the default is nudged away from Player 1's). */
  p2Picked: boolean;
  /** The finished-game/dev kit has been granted to this file (see saveRules.entryKit). */
  kitGiven?: boolean;
  metNpcs: string[];
  hasSword: boolean;
  /** NUM-113: true once Ash teaches the hero the Big Spin / Hurricane Spin attack. */
  spinLearned: boolean;
  hasAxe: boolean;
  hasGlider: boolean;
  hasBow: boolean;
  hasShield: boolean;
  hasSling: boolean;
  hasBoom: boolean;
  hasBombs: boolean;
  wood: number;
  houseWood: number;
  holding: "sword" | "axe" | "bow" | "sling" | "boom" | "bomb" | "shield" | "pole" | "bottle" | "hook" | "none";
  mushrooms: number;
  apples: number;
  rocks: number;
  arrows: number;
  arrowsMax: number;
  bombs: number;
  bombsMax: number;
  seeds: number;
  seedsMax: number;
  coinsMax: number;
  hasHorse: boolean;
  horseName: string;
  horseFeed: number;
  /** Run 294 STAMINA: max stamina in wheels (1..3, half steps); gifts from challenges raise it. */
  staminaMax: number;
  /** Run 294: a challenge gift: +0.5 wheel by default (capped at 3). Returns the new max. */
  grantStamina: (amount?: number) => number;
  hasOcarina: boolean;
  hasCompass: boolean;
  hasPole: boolean;
  hasWaterSuit: boolean;
  hasHeatSuit: boolean;
  hasLantern: boolean;
  wearSuit: SuitWear;
  /** Run 158 b36: the 3D hero's outfit ("" = his own clothes). Saved. */
  heroOutfit: HeroOutfitId | "";
  setHeroOutfit: (o: HeroOutfitId | "") => void;
  /** Run 161 SHIRT_OFF: tunic off (session only, never saved; boy hero). */
  shirtOff: boolean;
  setShirtOff: (v: boolean) => void;
  fish: number;
  cooked: number;
  /** Run 157 PANTRY: bananas, flowers and the cooked foods (see pantry.ts). */
  pantry: Partial<Record<PantryId, number>>;
  /** Run 337: creature parts from gross critters (sellable later; never eaten). */
  parts: Partial<Record<PartId, number>>;
  innRoom: number;
  innBed: "" | "hard" | "comfy" | "plush";
  songs: string[];
  seenItems: string[];
  gems: Record<GemId, boolean>;
  gemsPlaced: GemId[];
  openedChests: string[];
  /** Run 143 calm-spot math: signs read and doors opened by a solved problem (ids), and when each prompt last showed (ms). */
  mathSpots?: MathSpotsSave;
  heartsExtra: number;
  heartsFrom: string[];
  quests: Record<string, number>;
  mailGot: string[];
  mailSent: string[];
  mailWait: string[];
  mailCustom: CustomLetter[];
  mystery: MysteryState | null;
  setGrade: (grade: GradeBand) => void;
  noteMath: (correct: boolean) => void;
  setQuest: (id: string, n: number) => void;
  sendMail: (npcId: string, body?: string) => void;
  addMailReply: (letter: CustomLetter) => void;
  setHeroName: (name: string) => void;
  setHeroGender: (g: "boy" | "girl") => void;
  setHeroLook: (look: Partial<HeroLookPick>) => void;
  setP2Gender: (g: "boy" | "girl") => void;
  setP2Look: (look: Partial<HeroLookPick>) => void;
  markMetNpc: (id: string) => void;
  openChest: (id: string) => boolean;
  grantSword: () => void;
  learnSpin: () => void;
  grantAxe: () => void;
  grantGlider: () => void;
  grantBow: () => void;
  grantSling: () => void;
  grantBoom: () => void;
  grantBombs: () => void;
  grantCompass: () => void;
  grantPole: () => void;
  addFish: () => void;
  cookFish: (max?: number) => number;
  eatFish: () => void;
  eatCooked: () => void;
  addPantry: (id: PantryId, n?: number) => void;
  eatPantry: (id: PantryId) => boolean;
  addPart: (id: PartId, n?: number) => void;
  /** Run 157 MIXES: use one of each picked food to make a mixed dish (cooked on a fire or not). Returns its name. */
  mixFoods: (ings: readonly DishIng[], cooked: boolean) => string;
  /** Cook one raw food on a fire; returns the cooked name or "" if you had none. */
  cookFood: (raw: CookRaw) => string;
  rentInn: (kind: "hard" | "comfy" | "plush") => boolean;
  eatMeal: (kind: "sandwich" | "stew" | "fish" | "cooked" | "steak" | "eggs") => boolean;
  buyShield: () => boolean;
  buyHearts: () => boolean;
  buyQuiver: () => boolean;
  buyBombBag: () => boolean;
  buySeedBag: () => boolean;
  buyGoldQuiver: () => boolean;
  buyWallet: () => boolean;
  buyHorseFeed: () => boolean;
  sellGood: (kind: "apple" | "mushroom" | "wood" | "fish" | "cooked" | "seeds" | "rocks", all?: boolean) => number;
  addWood: (n?: number) => void;
  holdTool: (id: "sword" | "axe" | "bow" | "sling" | "boom" | "bomb" | "shield" | "pole") => void;
  healGrass: () => void;
  healAll: () => void;
  /** `from`: where the hit came from; a raised shield blocks it only from the front (~140 deg). */
  hurtField: (n: number, raw?: boolean, from?: { x: number; z: number }) => void;
  addMushroom: () => void;
  eatMushroom: () => void;
  addApple: () => void;
  eatApple: () => void;
  addRock: () => void;
  throwRock: () => boolean;
  addCoins: (n: number) => number;
  addArrows: (n: number) => number;
  addBombs: (n: number) => number;
  addSeeds: (n: number) => number;
  spendArrow: () => boolean;
  spendBomb: () => boolean;
  spendSeed: () => boolean;
  grantHorse: () => void;
  setHorseName: (name: string) => void;
  grantOcarina: () => void;
  learnSong: (id: string) => void;
  grantGem: (id: GemId) => void;
  /** Temple relic for this world, once. Returns the relic granted now, or null. */
  grantRelic: (world: string) => RelicId | null;
  setWear: (w: SuitWear) => void;
  grantHeartContainer: (id: string) => boolean;
  drinkTonic: () => boolean;
  refillTonic: () => boolean;
  placeGem: (id: GemId) => void;
  discover: (id: string) => boolean;
  goHub: () => void;
  goMarket: () => void;
  enterWorld: (world: WorldId) => void;
  startEncounter: (encounter: Encounter, at: { x: number; y: number }, style?: StrikeStyle) => void;
  startDoorQuiz: (houseId: string, kind?: "door" | "chest" | "heart" | "fish" | "shake" | "shroom" | "talk" | "read" | "climb" | "wake" | "mail" | "menu" | "host" | "boss" | "pack" | "core" | "check") => void;
  startHeartQuiz: () => void;
  startFishQuiz: () => void;
  startHarvestQuiz: (kind: "shake" | "shroom" | "talk" | "read" | "climb", id: string) => void;
  startPackQuiz: () => void;
  startBonusQuiz: (from?: string) => void;
  cancelQuiz: () => void;
  solveDoor: (correct: boolean) => void;
  collectCrystal: (world: WorldId, id: string) => void;
  markDefeated: (world: WorldId, id: string) => void;
  clearWorld: (world: WorldId) => void;
  solveTry: (correct: boolean) => void;
  chooseSpell: (id: SpellId) => void;
  finishCast: () => void;
  finishEnemy: () => void;
  abandonCombat: () => void;
  healAtHub: () => void;
  buyWeapon: (id: WeaponId) => boolean;
  buyOutfit: (id: OutfitId) => boolean;
  equipWeapon: (id: WeaponId) => void;
  equipOutfit: (id: OutfitId) => void;
  toggleMute: () => void;
};

export function unlockedSpells(xp: number, ownedWeapons: WeaponId[] = ["reed"]): Spell[] {
  const level = 1 + Math.floor(Math.max(0, xp) / 36);
  const master = ownedWeapons.includes("axiom");
  const elements = new Set(
    WEAPONS.filter((w) => ownedWeapons.includes(w.id) || master).map((w) => w.element),
  );
  if (master) {
    elements.add("leaf");
    elements.add("fire");
    elements.add("ice");
    elements.add("storm");
  }
  return SPELLS.filter((s) => {
    if (s.kind !== "attack") return s.unlockLevel <= Math.min(12, level);
    return Boolean(s.element && elements.has(s.element));
  });
}

/** Run 152 SHIELD_FRONT: the one shared front test (hero forward is (-sin yaw, -cos yaw); +-70 deg). */
export function shieldFacing(sx: number, sz: number) {
  if (!live.shieldUp) return false;
  const dx = sx - live.x;
  const dz = sz - live.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-3) return true;
  return (-Math.sin(live.yaw) * dx - Math.cos(live.yaw) * dz) / d > Math.cos((70 * Math.PI) / 180);
}

function sendHomeFromDeath() {
  live.passedOut = true;
  live.wakeHome = true;
  live.wakeT = 0;
  live.rookFight = false;
  live.bossTitle = null;
  live.bossDying = false;
  live.talking = false;
  live.pendingTalk = null;
  live.talkNpc = null;
  live.paused = false;
  live.doorMath = false;
  live.slash = null;
  live.mounted = false;
  live.down = 0;
  live.dine = null;
  live.sit = false;
  live.cave = false;
  live.pit = 0;
  live.mealFastLeft = 0; // NUM-106: dying ends any speedy-food timer
  resetCornMazeRun(); // NUM-97: dying cancels any active corn maze run
  sfx.over();
}

export type MathSpotsSave = { signs: string[]; doors: string[]; at: Record<string, number> };

/** Old saves have no mathSpots; junk is dropped. */
export function normMathSpots(v: unknown): MathSpotsSave {
  const o = (v && typeof v === "object" ? v : {}) as Partial<MathSpotsSave>;
  const ids = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : []);
  const at: Record<string, number> = {};
  if (o.at && typeof o.at === "object") for (const [k, n] of Object.entries(o.at)) if (typeof n === "number" && Number.isFinite(n)) at[k] = n;
  return { signs: ids(o.signs), doors: ids(o.doors), at };
}

/** Run 547: Player 2's look lives on this device (localStorage), not in a save file. */
const P2_KEY = "numera.p2look";
function readP2(): { p2Gender: "boy" | "girl"; p2Look: HeroLookPick; p2Picked: boolean } {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(P2_KEY) : null;
    if (raw) {
      const o = JSON.parse(raw) as { gender?: string; look?: Partial<HeroLookPick> };
      const g = o.gender === "girl" ? "girl" : "boy";
      return { p2Gender: g, p2Look: normalizeLook(o.look, g), p2Picked: true };
    }
  } catch {
    /* fall back to the default Player 2 */
  }
  return { p2Gender: "boy", p2Look: { ...P2_LOOK }, p2Picked: false };
}
function writeP2(gender: "boy" | "girl", look: HeroLookPick) {
  try {
    localStorage.setItem(P2_KEY, JSON.stringify({ gender, look }));
  } catch {
    /* private mode: keep it for this session only */
  }
}

export const useGame = create<GameStore>()(
  persist(
    (set, get) => ({
      screen: "title",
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
      defeated: {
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
      },
      collected: {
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
      },
      currentWorld: null,
      resumeAt: null,
      combat: null,
      doorQuiz: null,
      lastResult: null,
      heroName: "",
      heroGender: "boy",
      heroLook: { ...DEFAULT_LOOK },
      ...readP2(),
      kitGiven: false,
      metNpcs: [],
      hasSword: false,
      spinLearned: false,
      hasAxe: false,
      hasGlider: false,
      hasBow: false,
      hasShield: false,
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
      arrowsMax: 30, // Run 488: quiver starts at 30 (Kal weapons wishlist 2)
      bombs: 0,
      bombsMax: 20,
      seeds: 0,
      seedsMax: 20,
      coinsMax: 100,
      hasHorse: false,
      horseName: "",
      horseFeed: 0,
      staminaMax: 1,
      hasOcarina: false,
      hasCompass: false,
      hasPole: false,
      hasWaterSuit: false,
      hasHeatSuit: false,
      hasLantern: false,
      wearSuit: "",
      heroOutfit: "",
      shirtOff: false,
      fish: 0,
      cooked: 0,
      pantry: {},
      parts: {},
      innRoom: 0,
      innBed: "",
      songs: [],
      seenItems: [],
      gems: { emerald: false, ruby: false, sapphire: false },
      gemsPlaced: [],
      openedChests: [],
      mathSpots: { signs: [], doors: [], at: {} },
      heartsExtra: 0,
      heartsFrom: [],
      quests: { templePlan8: 1 },
      mailGot: [],
      mailSent: [],
      mailWait: [],
      mailCustom: [],
      mystery: null,
      setGrade: (grade) => set({ grade, mathRung: startRung(grade), mathStreak: 0 }),
      noteMath: (correct) => {
        const { grade, mathRung, mathStreak } = get();
        set(adjustRung(grade, mathRung ?? startRung(grade), mathStreak ?? 0, correct));
      },
      setQuest: (id, n) => set({ quests: { ...(get().quests ?? {}), [id]: n } }),
      sendMail: (npcId, body) => {
        const name = get().heroName || "Scholar";
        const who = WRITE_TO.find((p) => p.id === npcId);
        const from = who?.name ?? "Friend";
        const wait = get().mailWait ?? [];
        const custom = [...(get().mailCustom ?? [])];
        const sent = get().mailSent ?? [];
        const text = (body ?? "").trim();
        const id = text ? `reply-${npcId}-${Date.now()}` : replyIdFor(npcId);
        if (!id) {
          live.hint = "They would not know what to say back.";
          live.mailSend = false;
          return;
        }
        set({
          mailSent: sent.includes(npcId) ? sent : [...sent, npcId],
          mailWait: wait.includes(id) ? wait : [...wait, id],
          mailCustom: custom,
        });
        live.mailSend = false;
        live.talking = false;
        const invite = text ? parseDinnerInvite(text) : null;
        if (invite && npcId !== "pell") {
          live.dinner = { who: invite.all ? "all" : npcId, hour: invite.hour, arrived: false, left: false, all: invite.all };
          live.hint = invite.all
            ? `Letter sent. The whole town will wait at Pell’s at ${formatHour(invite.hour)}.`
            : `Letter sent. They will wait at Pell’s at ${formatHour(invite.hour)}. Watch a clock.`;
        } else {
          live.hint = "The letter is gone. They will write back.";
        }
        sfx.ok();
        if (text) {
          void writeNpcReply({ data: { from, name, body: text } }).then((res) => {
            const lines = res.ok ? res.lines : craftReply(from, name, text);
            useGame.getState().addMailReply({ id, from, lines });
          });
        }
      },
      addMailReply: (letter) => {
        const custom = [...(get().mailCustom ?? [])];
        if (custom.some((c) => c.id === letter.id)) return;
        const wait = get().mailWait ?? [];
        set({
          mailCustom: [...custom, letter],
          mailWait: wait.includes(letter.id) ? wait : [...wait, letter.id],
        });
      },
      setHeroName: (name) => set({ heroName: name.trim().slice(0, 12) }),
      setHeroGender: (g) => set({ heroGender: g, heroLook: lookForGender(g) }),
      setHeroLook: (look) => set({ heroLook: { ...get().heroLook, ...look } }),
      setP2Gender: (g) => {
        const p2Look = g === "boy" ? { ...P2_LOOK } : { ...lookForGender("girl"), hair: "#8a4a26", eyes: "#24345e", tunic: "#9a82c8", hairStyle: "twins" as const, freckles: true };
        set({ p2Gender: g, p2Look, p2Picked: true });
        writeP2(g, p2Look);
      },
      setP2Look: (look) => {
        const p2Look = normalizeLook({ ...get().p2Look, ...look }, get().p2Gender);
        set({ p2Look, p2Picked: true });
        writeP2(get().p2Gender, p2Look);
      },
      markMetNpc: (id) => {
        const met = get().metNpcs;
        const quests = { ...(get().quests ?? {}) };
        if (id === "rook") quests.rook = Math.min(3, (quests.rook ?? 0) + 1);
        if (id === "gran") quests.granTalk = Math.max(quests.granTalk ?? 0, 1);
        if (met.includes(id)) {
          if (id === "rook") set({ quests });
          return;
        }
        set({ metNpcs: [...met, id], quests });
      },
      openChest: (id: string) => {
        const list = get().openedChests ?? [];
        if (list.includes(id)) return false;
        set({ openedChests: [...list, id] });
        return true;
      },
      grantSword: () => set({ hasSword: true, holding: "sword" }),
      learnSpin: () => set({ spinLearned: true, quests: { ...(get().quests ?? {}), spinLearned: 1 } }),
      grantAxe: () => set({ hasAxe: true, holding: "axe" }),
      grantGlider: () => set({ hasGlider: true }),
      grantBow: () =>
        set({
          hasBow: true,
          holding: "bow",
          arrows: Math.max(get().arrows ?? 0, 10),
          arrowsMax: Math.max(30, get().arrowsMax ?? 30),
        }),
      // NUM-126: the slingshot is removed from the game; nothing can grant it any more.
      grantSling: () => {},
      grantBoom: () => set({ hasBoom: true, holding: "boom" }),
      // NUM-109: Bombs are an infinite reusable tool (short cooldown), so unlocking gives no ammo.
      grantBombs: () =>
        set({
          hasBombs: true,
          holding: "bomb",
        }),
      grantCompass: () => set({ hasCompass: true }),
      grantPole: () => set({ hasPole: true }),
      addFish: () => set({ fish: Math.min(12, (get().fish ?? 0) + 1) }),
      cookFish: (max = 3) => {
        const fish = get().fish ?? 0;
        if (fish < 1) return 0;
        const n = Math.min(3, Math.max(1, max), fish);
        set({ fish: fish - n, cooked: (get().cooked ?? 0) + n });
        return n;
      },
      eatFish: () => {
        const fish = get().fish ?? 0;
        if (fish < 1) return;
        const { hp, xp, outfit } = get();
        const max = playerMaxHp(xp, outfit, get().heartsExtra ?? 0);
        set({ fish: fish - 1, hp: healRed(hp, max,  4) });
        afterMeal();
      },
      eatCooked: () => {
        const cooked = get().cooked ?? 0;
        if (cooked < 1) return;
        const { hp, xp, outfit } = get();
        const max = playerMaxHp(xp, outfit, get().heartsExtra ?? 0);
        set({ cooked: cooked - 1, hp: healRed(hp, max,  8) });
        afterMeal();
      },
      addPantry: (id, n = 1) => {
        const p = { ...(get().pantry ?? {}) };
        p[id] = Math.min(99, (p[id] ?? 0) + n);
        set({ pantry: p });
      },
      addPart: (id, n = 1) => {
        const p = { ...(get().parts ?? {}) };
        p[id] = Math.min(LOOT_MAX, (p[id] ?? 0) + n);
        set({ parts: p });
      },
      eatPantry: (id) => {
        const p = { ...(get().pantry ?? {}) };
        if ((p[id] ?? 0) < 1) return false;
        p[id] = (p[id] ?? 0) - 1;
        if (!p[id]) delete p[id];
        const { hp, xp, outfit } = get();
        const max = playerMaxHp(xp, outfit, get().heartsExtra ?? 0);
        // Run 450: the rescue stew fills every heart and gives 5 minutes of speedy feet (MEAL.fastS in folkRules).
        if (id === "stew") live.mealFastLeft = 300;
        // Run 502 RANCH: milk and tea give a short burst of speedy feet (never shorter than one already running).
        if (isDrink(id)) live.mealFastLeft = drinkFast(live.mealFastLeft ?? 0, id);
        // NUM-106: speed foods (Swift Mint, Wild Sage, and dishes made with them) give 5 minutes of speedy feet.
        const fx = foodEffects(id);
        if (fx.speedS > 0) live.mealFastLeft = Math.max(live.mealFastLeft ?? 0, fx.speedS);
        // NUM-106: hearty dishes fill every red heart and add yellow bonus hearts on top.
        const nextHp = fx.yellow > 0 ? addYellow(hp, max, fx.yellow) : id === "stew" ? fillRed(hp, max) : healRed(hp, max, PANTRY[id].hp);
        set({ pantry: p, hp: nextHp });
        afterMeal();
        return true;
      },
      mixFoods: (ings: readonly DishIng[], cooked: boolean) => {
        const plan = planDish(ings, cooked);
        if (!plan) return "";
        const g = get();
        const p = { ...(g.pantry ?? {}) };
        const have = (r: DishIng) => (r === "fish" ? g.fish ?? 0 : r === "apple" ? g.apples ?? 0 : r === "mushroom" ? g.mushrooms ?? 0 : p[r] ?? 0);
        if (ings.some((r) => have(r) < ings.filter((x) => x === r).length)) return "";
        let { fish, apples, mushrooms } = g;
        for (const r of ings) {
          if (r === "fish") fish -= 1;
          else if (r === "apple") apples -= 1;
          else if (r === "mushroom") mushrooms -= 1;
          else {
            p[r] = (p[r] ?? 0) - 1;
            if (!p[r]) delete p[r];
          }
        }
        p[plan.id as PantryId] = Math.min(99, (p[plan.id as PantryId] ?? 0) + 1);
        set({ fish, apples, mushrooms, pantry: p });
        return plan.name;
      },
      cookFood: (raw: CookRaw) => {
        const g = get();
        const c = COOKS[raw];
        if (raw === "fish") {
          if ((g.fish ?? 0) < 1) return "";
          set({ fish: g.fish - 1, cooked: (g.cooked ?? 0) + 1 });
          return c.name;
        }
        if (raw === "apple") {
          if ((g.apples ?? 0) < 1) return "";
          set({ apples: g.apples - 1 });
        } else if (raw === "mushroom") {
          if ((g.mushrooms ?? 0) < 1) return "";
          set({ mushrooms: g.mushrooms - 1 });
        } else {
          const p = { ...(g.pantry ?? {}) };
          if ((p[raw as PantryId] ?? 0) < 1) return "";
          p[raw as PantryId] = (p[raw as PantryId] ?? 0) - 1;
          if (!p[raw as PantryId]) delete p[raw as PantryId];
          set({ pantry: p });
        }
        get().addPantry(c.to as PantryId);
        return c.name;
      },
      rentInn: (kind) => {
        const price = kind === "plush" ? 45 : kind === "comfy" ? 20 : 8;
        const coins = get().coins;
        if (coins < price) return false;
        const room = kind === "plush" ? 1 : kind === "comfy" ? 3 : 5;
        set({ coins: coins - price, innRoom: room, innBed: kind });
        live.hint = `Room ${room}. Stairs on the right, then a landing, then left.`;
        return true;
      },
      eatMeal: (kind) => {
        const { coins, hp, xp, outfit, fish, cooked } = get();
        const max = playerMaxHp(xp, outfit, get().heartsExtra ?? 0);
        if (kind === "sandwich") {
          if (coins < 10) return false;
          set({ coins: coins - 10, hp: healRed(hp, max,  4) });
          afterMeal();
          return true;
        }
        if (kind === "stew") {
          if (coins < 18) return false;
          set({ coins: coins - 18, hp: healRed(hp, max,  8) });
          afterMeal();
          return true;
        }
        if (kind === "steak") {
          if (coins < 24) return false;
          set({ coins: coins - 24, hp: healRed(hp, max,  12) });
          afterMeal();
          return true;
        }
        if (kind === "eggs") {
          if (coins < 16) return false;
          set({ coins: coins - 16, hp: healRed(hp, max,  8) });
          afterMeal();
          return true;
        }
        if (kind === "fish") {
          if ((fish ?? 0) < 1) return false;
          get().eatFish();
          return true;
        }
        if ((cooked ?? 0) < 1) return false;
        get().eatCooked();
        return true;
      },
      buyShield: () => {
        if (get().hasShield || get().coins < 80) return false;
        set({ hasShield: true, coins: get().coins - 80 });
        live.hasShield = true;
        live.shieldReboughtHook?.("wood"); // Run 502: a broken wooden shield comes back fresh
        return true;
      },
      buyHearts: () => {
        const { coins, hp, xp, outfit } = get();
        if (coins < 20) return false;
        const max = playerMaxHp(xp, outfit, get().heartsExtra ?? 0);
        if (hp >= max) return false;
        set({ coins: coins - 20, hp: healRed(hp, max,  4) });
        return true;
      },
      buyQuiver: () => {
        const { coins, hasBow, arrowsMax } = get();
        const cap = arrowsMax ?? 30;
        if (!hasBow || coins < 50 || cap >= 80) return false;
        set({ coins: coins - 50, arrowsMax: cap + 20 });
        return true;
      },
      // NUM-109: there is no bomb bag capacity any more (infinite bombs); never charges.
      buyBombBag: () => false,
      buySeedBag: () => {
        const { coins, seedsMax } = get();
        const cap = seedsMax ?? 20;
        // NUM-126: seeds stay (garden, trader) without a slingshot, so the seed bag needs no sling.
        if (coins < 40 || cap >= 80) return false;
        set({ coins: coins - 40, seedsMax: cap + 20 });
        return true;
      },
      buyGoldQuiver: () => {
        const { coins, hasBow, arrowsMax } = get();
        if (!hasBow || coins < 120 || (arrowsMax ?? 30) >= 80) return false;
        set({ coins: coins - 120, arrowsMax: 80 });
        return true;
      },
      buyWallet: () => {
        const { coins, coinsMax } = get();
        if ((coinsMax ?? 100) >= 200 || coins < 100) return false;
        set({ coins: coins - 100, coinsMax: 200 });
        return true;
      },
      grantStamina: (amount = 0.5) => {
        const next = grantedMax(get().staminaMax, amount);
        set({ staminaMax: next });
        return next;
      },
      buyHorseFeed: () => {
        const { coins, hasHorse, horseFeed } = get();
        const n = horseFeed ?? 0;
        if (!hasHorse || n >= 2) return false;
        const cost = n === 0 ? 80 : 150;
        if (coins < cost) return false;
        set({ coins: coins - cost, horseFeed: n + 1 });
        return true;
      },
      sellGood: (kind, all = false) => {
        const g = get();
        const n0 =
          kind === "cooked"
            ? g.cooked ?? 0
            : kind === "fish"
              ? g.fish ?? 0
              : kind === "wood"
                ? g.wood ?? 0
                : kind === "mushroom"
                  ? g.mushrooms ?? 0
                  : kind === "apple"
                    ? g.apples ?? 0
                    : kind === "seeds"
                      ? g.seeds ?? 0
                      : g.rocks ?? 0;
        if (n0 < 1) return 0;
        const price =
          kind === "cooked" ? 14 : kind === "fish" ? 8 : kind === "wood" ? 8 : kind === "mushroom" ? 4 : kind === "apple" ? 3 : kind === "seeds" ? 2 : 1;
        const room = (g.coinsMax ?? 100) - (g.coins ?? 0);
        if (room < price) {
          live.hint = room <= 0 ? "Pax shrugs. Your wallet is full." : "Your wallet cannot take another glimmer.";
          return 0;
        }
        const n = Math.min(all ? n0 : 1, Math.floor(room / price));
        if (kind === "cooked") set({ cooked: n0 - n });
        else if (kind === "fish") set({ fish: n0 - n });
        else if (kind === "wood") set({ wood: n0 - n });
        else if (kind === "mushroom") set({ mushrooms: n0 - n });
        else if (kind === "apple") set({ apples: n0 - n });
        else if (kind === "seeds") set({ seeds: n0 - n });
        else set({ rocks: n0 - n });
        get().addCoins(n * price);
        const word =
          kind === "cooked"
            ? "cooked fish"
            : kind === "fish"
              ? "fish"
              : kind === "wood"
                ? "wood bundles"
                : kind === "mushroom"
                  ? "mushrooms"
                  : kind === "apple"
                    ? "apples"
                    : kind === "seeds"
                      ? "seeds"
                      : "rocks";
        live.hint = n === 1 ? `Pax bought one. He’ll sell it on.` : `Pax bought ${n} ${word}.`;
        return n;
      },
      addWood: (n = 1) => set({ wood: (get().wood ?? 0) + n }),
      holdTool: (id) => {
        if (id === "sword" && !get().hasSword) return;
        if (id === "axe" && !get().hasAxe) return;
        if (id === "bow" && !get().hasBow) return;
        if (id === "sling") return; // NUM-126: the slingshot can never be held
        if (id === "boom" && !get().hasBoom) return;
        if (id === "bomb" && !get().hasBombs) return;
        if (id === "shield" && !get().hasShield) return;
        if (id === "pole" && !get().hasPole) return;
        set({ holding: id });
      },
      healGrass: () => {
        const { hp, xp, outfit } = get();
        const max = playerMaxHp(xp, outfit, get().heartsExtra ?? 0);
        if (hp >= max) return;
        set({ hp: healRed(hp, max,  4) });
      },
      healAll: () => {
        const { xp, outfit } = get();
        const max = playerMaxHp(xp, outfit, get().heartsExtra ?? 0);
        set({ hp: fillRed(get().hp, max) });
      },
      hurtField: (n, raw = false, from) => {
        if (live.god) return;
        // Run 148 HERO_ALOFT (Payton): nothing can hurt him in the balloon, on a zip line or flying.
        if (live.balloonRide || live.zipping || live.cheatFly || live.dragonRide) return; // NUM-5: or on Sapphire's back
        if (!raw && live.watch > 0) {
          live.watch = 0;
          sfx.block(false);
          live.hint = "Wren’s Watch held.";
          return;
        }
        // Run 152 SHIELD_FRONT: the shield blocks only what comes at its face. A hit with no known source (none
        // left in the game; raw hits like traps, falls and lava are never blockable) is not blocked.
        if (!raw && from && shieldFacing(from.x, from.z) && get().hasShield) {
          sfx.block();
          return;
        }
        if (!raw && get().hasShield && carriedShield(get()) === "dragon") n = guardedDamage(n, "dragon"); // NUM-5: the Dragon-Scale Shield softens hits that get past it
        live.heroFlash = 1;
        playHeroVocal("hurt", 1, 1, 0.6, 400); // NUM-99: the hero's hurt yelp, in his gender + age voice
        live.hurtT = 0.35;
        live.trauma = Math.min(1, live.trauma + 0.55);
        live.hitStop = Math.max(live.hitStop, 0.08); // Run 157 HIT_FEEL: 80 ms freeze on every hit taken
        const hp = Math.max(0, get().hp - n);
        // NUM-59: an armed knockout fight ends in the seven-year time skip instead of a faint (timeSkipLive.ts).
        if (hp <= 0 && skipArm.on && !yearsGone(get().quests)) {
          set({ hp: 1 });
          skipArm.request = true;
          return;
        }
        if (hp <= 0 && ((get().quests?.bottleIn ?? 0) === 3 || (get().quests?.bottleIn ?? 0) === 4)) {
          // Run 151 BOTTLE: a bottled heart catches the fall, fairy-style (WorldCanvas plays the revive).
          set({ hp: 1, quests: { ...(get().quests ?? {}), bottleIn: 0 } });
          live.reviveT = 0.001;
          return;
        }
        if (hp <= 0) {
          if (splitCoop.on) {
            damageSplit("p1", 9999);
            sfx.over();
            set({ hp: 0, combat: null, doorQuiz: null });
            return;
          }
          sendHomeFromDeath();
          set({ hp: 0, combat: null, doorQuiz: null });
          return;
        }
        set({ hp });
      },
      addMushroom: () => set({ mushrooms: (get().mushrooms ?? 0) + 1 }),
      addApple: () => set({ apples: (get().apples ?? 0) + 1 }),
      eatMushroom: () => {
        const mushrooms = get().mushrooms ?? 0;
        if (mushrooms < 1) return;
        const { hp, xp, outfit } = get();
        const max = playerMaxHp(xp, outfit, get().heartsExtra ?? 0);
        set({
          mushrooms: mushrooms - 1,
          hp: healRed(hp, max,  4),
        });
        afterMeal();
      },
      eatApple: () => {
        const apples = get().apples ?? 0;
        if (apples < 1) return;
        const { hp, xp, outfit } = get();
        const max = playerMaxHp(xp, outfit, get().heartsExtra ?? 0);
        set({
          apples: apples - 1,
          hp: healRed(hp, max,  4),
        });
        afterMeal();
        live.appleAte += 1;
        if (live.appleAte === 5) {
          live.hint = "You burped. Birds left.";
          sfx.miss();
        }
      },
      addRock: () => set({ rocks: (get().rocks ?? 0) + 1 }),
      throwRock: () => {
        const rocks = get().rocks ?? 0;
        if (rocks < 1) return false;
        set({ rocks: rocks - 1 });
        return true;
      },
      addCoins: (n) => {
        const coins = get().coins ?? 0;
        const max = get().coinsMax ?? 100;
        const add = Math.max(0, n);
        const next = Math.min(max, coins + add);
        const got = next - coins;
        set({ coins: next });
        if (got > 0) sfx.coin();
        return got;
      },
      addArrows: (n) => {
        const cur = get().arrows ?? 0;
        const max = get().arrowsMax ?? 30;
        const next = Math.min(max, cur + Math.max(0, n));
        set({ arrows: next });
        return next - cur;
      },
      // NUM-109: bomb ammo no longer exists; collecting never adds a count.
      addBombs: (_n) => 0,
      addSeeds: (n) => {
        const cur = get().seeds ?? 0;
        const max = get().seedsMax ?? 20;
        const next = Math.min(max, cur + Math.max(0, n));
        set({ seeds: next });
        return next - cur;
      },
      spendArrow: () => {
        const n = get().arrows ?? 0;
        if (n < 1) return false;
        set({ arrows: n - 1 });
        return true;
      },
      // NUM-109: infinite bombs (the short cooldown after a blast is the only limit).
      spendBomb: () => Boolean(get().hasBombs),
      spendSeed: () => {
        const n = get().seeds ?? 0;
        if (n < 1) return false;
        set({ seeds: n - 1 });
        return true;
      },
      grantHorse: () => set({ hasHorse: true }),
      setHorseName: (name) => set({ horseName: name.trim().slice(0, 12) || "Clover" }),
      grantOcarina: () => set({ hasOcarina: true }),
      learnSong: (id) => {
        const ok = ["oak", "sun", "horse", "time", "lull", "storm"];
        if (!ok.includes(id)) return;
        const songs = get().songs ?? [];
        if (songs.includes(id)) return;
        set({ songs: [...songs, id] });
      },
      grantRelic: (world) => {
        const id = relicForWorld(world);
        if (!id) return null;
        const flag = RELIC_FLAG[id];
        if (get()[flag]) return null;
        const wear: SuitWear = id === "waterSuit" ? "water" : id === "heatSuit" ? "heat" : get().wearSuit;
        set({ [flag]: true, wearSuit: wear } as Partial<GameStore>);
        return id;
      },
      setWear: (w) => {
        if (w === "water" && !get().hasWaterSuit) return;
        if (w === "heat" && !get().hasHeatSuit) return;
        set(w ? { wearSuit: w, shirtOff: false, heroOutfit: "" } : { wearSuit: w });
      },
      setHeroOutfit: (o) => set(o ? { heroOutfit: normHeroOutfit(o), wearSuit: "", shirtOff: false } : { heroOutfit: "" }),
      setShirtOff: (v) => {
        if (v && get().heroGender === "girl") return;
        set(v ? { shirtOff: true, wearSuit: "", heroOutfit: "" } : { shirtOff: false });
      },
      grantGem: (id) => {
        const gems = { ...get().gems, [id]: true };
        const before = 1 + Math.floor(Math.max(0, get().xp) / 360);
        const xp = get().xp + 180;
        const after = 1 + Math.floor(xp / 360);
        const extra = get().heartsExtra ?? 0;
        const max = playerMaxHp(xp, get().outfit, extra);
        set({ gems, xp, hp: after > before ? fillRed(get().hp, max) : get().hp });
        if (after > before) {
          live.hint = "A new heart.";
          sfx.heal();
        }
      },
      grantHeartContainer: (id) => {
        const from = get().heartsFrom ?? [];
        if (from.includes(id)) return false;
        const extra = (get().heartsExtra ?? 0) + 1;
        const max = playerMaxHp(get().xp, get().outfit, extra);
        set({
          heartsFrom: [...from, id],
          heartsExtra: extra,
          // NUM-106: the new heart fills the red hearts; yellow bonus hearts stay.
          hp: fillRed(get().hp, max),
        });
        return true;
      },
      drinkTonic: () => {
        if ((get().quests?.tonic ?? 0) !== 2) return false;
        const max = playerMaxHp(get().xp, get().outfit, get().heartsExtra ?? 0);
        set({ hp: fillRed(get().hp, max), quests: { ...(get().quests ?? {}), tonic: 1 } });
        return true;
      },
      refillTonic: () => {
        const { coins, quests } = get();
        if ((quests?.tonic ?? 0) !== 1 || coins < 10) return false;
        set({ coins: coins - 10, quests: { ...(quests ?? {}), tonic: 2 } });
        return true;
      },
      placeGem: (id) => {
        if (!get().gems[id] || get().gemsPlaced.includes(id)) return;
        const gemsPlaced = [...get().gemsPlaced, id];
        set({ gemsPlaced });
        void import("./audio").then((a) => {
          a.playCeremony(gemsPlaced.length >= 3 ? "all" : id);
        });
      },
      discover: (id) => {
        const seen = get().seenItems ?? [];
        if (seen.includes(id)) return false;
        set({ seenItems: [...seen, id] });
        return true;
      },
      goHub: () =>
        set({
          screen: "hub",
          currentWorld: null,
          combat: null,
          resumeAt: null,
          lastResult: null,
        }),
      goMarket: () => set({ screen: "hub", combat: null }),
      enterWorld: (world) =>
        set({
          screen: "overworld",
          currentWorld: world,
          resumeAt: null,
          lastResult: null,
        }),
      startDoorQuiz: (houseId, kind = "door") => {
        live.doorMath = true;
        set({ doorQuiz: { houseId, tries: 2, kind, need: quizNeed(kind) } });
      },
      startHeartQuiz: () => {
        const { hp, xp, outfit } = get();
        if (hp >= playerMaxHp(xp, outfit, get().heartsExtra ?? 0)) return;
        live.doorMath = true;
        set({ doorQuiz: { houseId: "heart", tries: 99, kind: "heart" } });
      },
      startFishQuiz: () => {
        if (!get().hasPole) return;
        live.doorMath = true;
        set({ doorQuiz: { houseId: "fish", tries: 2, kind: "fish" } });
      },
      startHarvestQuiz: (kind, id) => {
        live.doorMath = true;
        set({ doorQuiz: { houseId: id, tries: 2, kind } });
      },
      startPackQuiz: () => {
        if (get().doorQuiz) return;
        if (live.talking || live.doorMath) return;
        // Run 143 (Payton): the backpack opens straight away; it used to ask a problem every single time. The
        // "pack" quiz is now the optional bonus offered inside it (startBonusQuiz).
        // NUM-146 (Kal): opening the backpack sometimes asks a problem first; the pack opens afterwards.
        if (checkpointMath("pack", () => (live.openPack = true))) return;
        live.openPack = true;
      },
      startBonusQuiz: (from = "bonus") => {
        if (get().doorQuiz) return;
        live.doorMath = true;
        live.paused = true;
        set({ doorQuiz: { houseId: from, tries: 2, kind: "pack" } });
      },
      cancelQuiz: () => {
        const q = get().doorQuiz;
        live.doorMath = false;
        live.paused = false;
        set({ doorQuiz: null });
        // Run 143: closing a talk problem still lets the talk go on (never blocks a person).
        if (q?.kind === "check") finishCheckpoint(); // NUM-146: closing a checkpoint problem still does the thing
        if (q?.kind === "talk") {
          live.pendingTalk = q.houseId;
          live.talking = true;
        }
        // Brief 20 phase 7c: closing Ashmaw's "Cool the core" problem counts as a miss (he shakes free, no damage).
        if (q?.kind === "core") live.coreQuiz = "wrong";
        if (q?.kind === "boss") {
          get().hurtField(12, true);
          live.hint = "Rook does not wait.";
          sfx.hit();
        }
      },
      solveDoor: (correct) => {
        const q = get().doorQuiz;
        if (!q) return;
        if (correct && QUIZ_CHAIN.has(q.kind) && (q.need ?? 1) > 1) {
          const left = (q.need ?? 1) - 1;
          live.hint = left === 1 ? "One more proof." : `${left} more.`;
          sfx.ok();
          set({ doorQuiz: { houseId: q.houseId, tries: 2, kind: q.kind, need: left } });
          return;
        }
        if (q.kind === "check") {
          // NUM-146 (Kal): a checkpoint problem (door, map, backpack, sit, cook, sleep...). Right or wrong, then the
          // thing you were doing happens. One friendly retry first; nothing is lost.
          if (correct || q.tries <= 1) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            if (!correct) live.hint = "Good try!";
            finishCheckpoint();
          } else {
            set({ doorQuiz: { houseId: q.houseId, tries: q.tries - 1, kind: "check" } });
          }
          return;
        }
        if (q.kind === "pack") {
          // Run 143: the optional bonus (5 rupees): from the backpack (the pack opens again either way) or a
          // stone/well ("stone:<id>", the talk box stays open).
          const fromPack = q.houseId === "bonus";
          if (correct) {
            live.doorMath = false;
            live.paused = fromPack;
            if (fromPack) live.openPack = true;
            set({ doorQuiz: null, coins: Math.min(get().coinsMax ?? 100, get().coins + 5) });
            live.hint = "Nice! You got 5 glimmers.";
            sfx.open();
          } else if (q.tries <= 1) {
            live.doorMath = false;
            live.paused = fromPack;
            if (fromPack) live.openPack = true;
            set({ doorQuiz: null });
            live.hint = "No bonus this time. Good try!";
            sfx.miss();
          } else {
            set({ doorQuiz: { houseId: q.houseId, tries: q.tries - 1, kind: "pack" } });
          }
          return;
        }
        if (q.kind === "heart") {
          if (correct) {
            live.doorMath = false;
            live.paused = false;
            const { hp, xp, outfit } = get();
            const max = playerMaxHp(xp, outfit, get().heartsExtra ?? 0);
            set({ doorQuiz: null, hp: healRed(hp, max,  4) });
            live.hint = "A heart returns.";
            sfx.heart();
          } else {
            set({ doorQuiz: { houseId: q.houseId, tries: Math.max(1, q.tries - 1), kind: "heart" } });
          }
          return;
        }
        if (q.kind === "fish") {
          if (correct) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            live.fishAct = "bite";
            live.fishT = 0;
            live.hint = "A bite!";
            sfx.fish();
            sfx.splash();
          } else if (q.tries <= 1) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            live.fishAct = null;
            live.fishT = 0;
            live.fishCool = 4;
            live.hint = "The fish got away.";
            sfx.miss();
          } else {
            set({ doorQuiz: { houseId: q.houseId, tries: q.tries - 1, kind: "fish" } });
          }
          return;
        }
        if (q.kind === "shake" || q.kind === "shroom") {
          if (correct) {
            live.doorMath = false;
            live.paused = false;
            if (q.kind === "shake") live.provedShake.add(q.houseId);
            else live.provedShroom.add(q.houseId);
            set({ doorQuiz: null });
            live.hint = q.kind === "shake" ? "Now hit F to shake the tree." : "Now hit F to pick the mushroom.";
            sfx.ok();
          } else if (q.tries <= 1) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            live.hint = q.kind === "shake" ? "The apples hold on." : "The mushroom stays put.";
            sfx.miss();
          } else {
            set({ doorQuiz: { houseId: q.houseId, tries: q.tries - 1, kind: q.kind } });
          }
          return;
        }
        if (q.kind === "mail") {
          if (correct) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            const g = get();
            const got = g.mailGot ?? [];
            const wait = g.mailWait ?? [];
            const custom = g.mailCustom ?? [];
            const letter = nextLetter(got, wait, g.metNpcs ?? [], g.worldsCleared ?? [], custom);
            if (letter) {
              set({
                mailGot: [...got, letter.id],
                mailWait: wait.filter((id) => id !== letter.id),
              });
              live.letter = { from: letter.from, lines: letter.lines(g.heroName || "Scholar") };
            } else {
              live.letter = null;
            }
            live.mailAct = "open";
            live.mailT = 0;
            live.mailReady = true;
            sfx.open();
          } else if (q.tries <= 1) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            live.hint = "The mailbox stays shut.";
            sfx.miss();
          } else {
            set({ doorQuiz: { houseId: q.houseId, tries: q.tries - 1, kind: "mail" } });
          }
          return;
        }
        if (q.kind === "menu") {
          if (correct) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            live.menuOpen = true;
            if (live.dine) live.dine.phase = "order";
            live.hint = "The menu opens.";
            sfx.open();
          } else if (q.tries <= 1) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            live.hint = "The menu stays shut.";
            sfx.miss();
            get().hurtField(4, true);
          } else {
            live.hint = "Wrong. The menu bites.";
            get().hurtField(4, true);
            set({ doorQuiz: { houseId: q.houseId, tries: q.tries - 1, kind: "menu" } });
          }
          return;
        }
        if (q.kind === "host") {
          if (correct) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            live.dine = blankDine({
              phase: "host",
              guest: live.dinner?.arrived && !live.dinner.left ? live.dinner.who : null,
              guests: live.dinner?.all && live.dinner.arrived && !live.dinner.left
                ? ["cobb", "oak0", "oak1", "oak2", "oak4", "oak5", "holt", "oak6"]
                : live.dinner?.arrived && !live.dinner.left && live.dinner.who && live.dinner.who !== "all"
                  ? [live.dinner.who]
                  : [],
              hostX: live.x,
              hostZ: live.z,
            });
            live.talking = true;
            live.hint = "Pell: How many people for?";
            sfx.select();
          } else if (q.tries <= 1) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            live.hint = "Pell waits until you prove it.";
            sfx.miss();
          } else {
            set({ doorQuiz: { houseId: q.houseId, tries: q.tries - 1, kind: "host" } });
          }
          return;
        }
        if (q.kind === "read") {
          // Run 143: a blurred sign. Right = it stays sharp for good (saved by sign id); the talk box is still open.
          live.doorMath = false;
          live.paused = false;
          if (correct) {
            const ms = normMathSpots(get().mathSpots);
            set({ doorQuiz: null, mathSpots: ms.signs.includes(q.houseId) ? ms : { ...ms, signs: [...ms.signs, q.houseId] } });
            if (live.talkNpc !== q.houseId) {
              live.pendingTalk = q.houseId;
              live.talking = true;
            }
            live.hint = "Now you can read it!";
            sfx.ok();
          } else if (q.tries <= 1) {
            set({ doorQuiz: null });
            live.hint = "Still blurry. Try again any time.";
            sfx.miss();
          } else {
            live.doorMath = true;
            set({ doorQuiz: { houseId: q.houseId, tries: q.tries - 1, kind: "read" } });
          }
          return;
        }
        if (q.kind === "talk") {
          // Run 143: right or wrong, the talk goes on (one friendly retry first). No punishment.
          if (correct || q.tries <= 1) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            live.pendingTalk = q.houseId;
            live.talking = true;
            if (correct) sfx.select();
            else live.hint = "Good try! Let's talk anyway.";
          } else {
            set({ doorQuiz: { houseId: q.houseId, tries: q.tries - 1, kind: q.kind } });
          }
          return;
        }
        if (q.kind === "core") {
          // Brief 20 phase 7c: Ashmaw's core. Right = the final hit; wrong = he shakes free (no damage in the first
          // boss) and you try again the next time he is down.
          live.doorMath = false;
          live.paused = false;
          set({ doorQuiz: null });
          live.coreQuiz = correct ? "right" : "wrong";
          if (correct) sfx.ok();
          return;
        }
        if (q.kind === "boss") {
          if (correct) {
            live.doorMath = false;
            live.paused = false;
            live.rookWound = 56;
            set({ doorQuiz: null });
            live.hint = "The proof cuts.";
            sfx.hit();
          } else if (q.tries <= 1) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            get().hurtField(6, true);
            live.hint = "Rook does not wait.";
            sfx.hit();
          } else {
            live.hint = "Wrong. He is still growing.";
            set({ doorQuiz: { houseId: q.houseId, tries: q.tries - 1, kind: "boss" } });
          }
          return;
        }
        if (q.kind === "climb") {
          if (correct) {
            live.doorMath = false;
            live.paused = false;
            live.climbOut = true;
            set({ doorQuiz: null });
            live.hint = "The light takes you.";
            sfx.ok();
          } else if (q.tries <= 1) {
            live.doorMath = false;
            live.paused = false;
            set({ doorQuiz: null });
            live.hint = "The hole stays shut. Try again.";
            sfx.miss();
          } else {
            set({ doorQuiz: { houseId: q.houseId, tries: q.tries - 1, kind: "climb" } });
          }
          return;
        }
        if (correct) {
          live.doorMath = false;
          if (q.kind === "chest") {
            live.chestUnlock = q.houseId;
            live.hint = "The lock yields.";
          } else {
            beginDoorUse(q.houseId); // Run 445: the stall's door is a short cutscene
            live.hint = "The door opens. It stays open now.";
            // Run 143: solved once, this door never asks again (saved).
            const ms = normMathSpots(get().mathSpots);
            if (q.kind === "door" && !ms.doors.includes(q.houseId)) set({ mathSpots: { ...ms, doors: [...ms.doors, q.houseId] } });
          }
          set({ doorQuiz: null });
          return;
        }
        const tries = q.tries - 1;
        if (tries <= 0) {
          live.doorMath = false;
          live.hint = q.kind === "chest" ? "The chest stays shut. Try again." : "The door stays shut. Try again when you're ready.";
          set({ doorQuiz: null });
          return;
        }
        live.hint = q.kind === "chest" ? "Wrong. The chest bites back." : q.kind === "door" ? "Not quite. Try once more." : "Wrong. The lock bites.";
        // Run 143: a door is a calm spot; a wrong answer costs nothing there.
        if (q.kind !== "door") get().hurtField(4, true);
        set({ doorQuiz: { houseId: q.houseId, tries, kind: q.kind } });
      },
      startEncounter: () => {
        live.engaged = false;
      },
      collectCrystal: (world, id) => {
        const collected = { ...get().collected };
        const list = new Set(collected[world] ?? []);
        if (list.has(id)) return;
        list.add(id);
        collected[world] = [...list];
        const xp = get().xp + 6;
        const maxHp = playerMaxHp(xp, get().outfit, get().heartsExtra ?? 0);
        set({ collected, xp, hp: healRed(get().hp, maxHp, 2), coins: Math.min(get().coinsMax ?? 100, get().coins + 2) });
      },
      markDefeated: (world, id) => {
        const defeated = { ...get().defeated };
        const list = new Set(defeated[world] ?? []);
        list.add(id);
        defeated[world] = [...list];
        set({ defeated });
      },
      clearWorld: (world) => {
        const already = get().worldsCleared.includes(world);
        const worldsCleared = Array.from(new Set([...get().worldsCleared, world]));
        const bonus = world === "echo" && !already ? 200 : world === "keep" && !already ? 80 : 0;
        const horse = get().hasHorse;
        const gem = gemForWorld(world);
        const gems = { ...get().gems };
        if (gem && !already) gems[gem] = true;
        set({
          worldsCleared,
          coins: Math.min(get().coinsMax ?? 100, get().coins + bonus),
          hasHorse: horse,
          gems,
          screen: "hub",
          currentWorld: null,
          resumeAt: null,
        });
      },
      solveTry: (correct) => {
        const combat = get().combat;
        if (!combat || combat.phase !== "solve") return;
        if (correct) {
          set({
            combat: {
              ...combat,
              phase: "cast",
              triesLeft: 2,
              tag: null,
              log: combat.style === "spin" ? "The proof holds. Spin!" : combat.style === "jump" ? "The proof holds. Jump strike!" : "The proof holds. Slice!",
            },
          });
          return;
        }
        const left = combat.triesLeft - 1;
        if (left > 0) {
          set({
            combat: {
              ...combat,
              triesLeft: left,
              log: "Not yet. One more try.",
            },
          });
          return;
        }
        live.fight.tag = "fumble";
        set({
          combat: {
            ...combat,
            phase: "enemy",
            triesLeft: 2,
            tag: "fumble",
            log: "FUMBLE! The sword misses. The lizard’s turn.",
          },
        });
      },
      chooseSpell: (id) => {
        const combat = get().combat;
        if (!combat || combat.phase !== "solve") return;
        set({ combat: { ...combat, selected: id } });
      },
      finishCast: () => {
        const { combat, xp, weapon, outfit } = get();
        if (!combat || combat.phase !== "cast") return;
        const gear = weaponById(weapon);
        const lv = 1 + Math.floor(Math.max(0, xp) / 360);
        let power = 8 + gear.atk + (lv - 1) * 2;
        if (combat.style === "spin") power *= 2;
        if (combat.style === "jump") power *= 2;
        const roll = Math.random();
        let tag: StrikeTag = "hit";
        let mark = "";
        if (roll < 0.14) {
          tag = "crit";
          power *= 2;
          mark = " CRITICAL!";
        } else if (roll < 0.3) {
          tag = "dodge";
          power = Math.max(1, Math.round(power * 0.4));
          mark = " They dodge — a glancing blow.";
        }
        live.fight.tag = tag;
        const enemyHp = Math.max(0, combat.enemyHp - power);
        const log = `You hit for ${power}.${mark}`;
        const foe = combat.encounter.enemy;

        if (enemyHp <= 0) {
          const gained = foe.xp;
          const loot = foe.coins ?? 10;
          const nextXp = xp + gained;
          const before = 1 + Math.floor(Math.max(0, xp) / 360);
          const after = 1 + Math.floor(Math.max(0, nextXp) / 360);
          const maxHp = playerMaxHp(nextXp, outfit, get().heartsExtra ?? 0);
          if (after > before) {
            live.hint = "A new heart.";
            sfx.heal();
          }
          set({
            xp: nextXp,
            hp: after > before ? fillRed(combat.playerHp, maxHp) : combat.playerHp,
            coins: Math.min(get().coinsMax ?? 100, get().coins + loot),
            lastResult: "win",
            combat: {
              ...combat,
              enemyHp: 0,
              tag,
              phase: "ended",
              coinsWon: loot,
              log: `${log} ${foe.name} falls. +${loot} glimmers.`,
            },
          });
          return;
        }

        set({
          hp: combat.playerHp,
          combat: {
            ...combat,
            enemyHp,
            tag,
            phase: "enemy",
            log: `${log} The lizard runs in.`,
          },
        });
      },
      finishEnemy: () => {
        const { combat } = get();
        if (!combat || combat.phase !== "enemy") return;
        const enemy = combat.encounter.enemy;
        let incoming = enemy.damage;
        let tag: StrikeTag = combat.tag === "fumble" ? "hit" : "hit";
        let extra = "";
        if (combat.tag === "fumble") {
          incoming = enemy.damage;
          extra = " You fumbled — they scratch you.";
        } else {
          const roll = Math.random();
          if (roll < 0.14) {
            tag = "crit";
            incoming *= 2;
            extra = " CRITICAL! It really hurts.";
          } else if (roll < 0.32) {
            tag = "dodge";
            incoming = Math.max(1, Math.round(incoming * 0.35));
            extra = " You dodge — only a nick.";
          }
        }
        live.fight.tag = tag;
        if (live.shieldUp && get().hasShield) {
          live.shieldBlockHook?.(); // Run 502 SHIELD_WEAR
          if (tag === "crit") {
            incoming = Math.max(1, Math.round(enemy.damage * 0.25));
            extra = " The Hero’s Shield takes the worst of it.";
          } else {
            incoming = 0;
            extra = " The Hero’s Shield catches the scratch.";
            tag = "dodge";
            live.fight.tag = "dodge";
          }
        } else if (get().hasShield) incoming = guardedDamage(incoming, carriedShield(get()) ?? "wood");
        const playerHp = Math.max(0, combat.playerHp - incoming);
        const log = `${combat.log} ${enemy.name} scratches for ${incoming}.${extra}`;

        if (playerHp <= 0) {
          sendHomeFromDeath();
          set({
            hp: 0,
            lastResult: "lose",
            screen: "overworld",
            currentWorld: get().currentWorld ?? "meadow",
            combat: null,
          });
          return;
        }

        set({
          hp: playerHp,
          combat: {
            ...combat,
            playerHp,
            tag,
            phase: "windup",
            triesLeft: 2,
            log: `${log} Your turn.`,
          },
        });
      },
      abandonCombat: () => {
        const { lastResult, combat, currentWorld } = get();
        if (lastResult === "win" && combat && currentWorld) {
          get().markDefeated(currentWorld, combat.encounter.enemyInstanceId);
        }
        live.engaged = false;
        live.fight.foeId = null;
        live.fight.heroAct = "idle";
        live.fight.foeAct = "idle";
        live.fight.tag = null;
        live.jumpAtk = false;
        set({
          screen: currentWorld ? "overworld" : "hub",
          combat: null,
          resumeAt: lastResult === "lose" ? null : get().resumeAt,
          lastResult: null,
        });
      },
      healAtHub: () => {
        // NUM-106: rest fills the red hearts only; yellow bonus hearts are kept, never refilled.
        set({ hp: fillRed(get().hp, playerMaxHp(get().xp, get().outfit, get().heartsExtra ?? 0)) });
      },
      buyWeapon: (id) => {
        const item = weaponById(id);
        const { coins, ownedWeapons } = get();
        if (ownedWeapons.includes(id) || coins < item.price) return false;
        set({
          coins: coins - item.price,
          ownedWeapons: [...ownedWeapons, id],
          weapon: id,
        });
        return true;
      },
      buyOutfit: (id) => {
        const item = outfitById(id);
        const { coins, ownedOutfits, xp, hp } = get();
        if (ownedOutfits.includes(id) || coins < item.price) return false;
        // NUM-106: keep yellow bonus hearts across the outfit's new maximum; the outfit's heal fills red hearts only.
        const oldMax = playerMaxHp(xp, get().outfit, get().heartsExtra ?? 0);
        const newMax = playerMaxHp(xp, id, get().heartsExtra ?? 0);
        const nextHp = healRed(keepYellow(hp, oldMax, newMax), newMax, item.hp);
        set({
          coins: coins - item.price,
          ownedOutfits: [...ownedOutfits, id],
          outfit: id,
          hp: nextHp,
        });
        return true;
      },
      equipWeapon: (id) => {
        if (!get().ownedWeapons.includes(id)) return;
        set({ weapon: id });
      },
      equipOutfit: (id) => {
        if (!get().ownedOutfits.includes(id)) return;
        const max = playerMaxHp(get().xp, id, get().heartsExtra ?? 0);
        const oldMax = playerMaxHp(get().xp, get().outfit, get().heartsExtra ?? 0);
        set({ outfit: id, hp: keepYellow(get().hp, oldMax, max) });
      },
      toggleMute: () => set({ muted: !get().muted }),
      setVol: (k, v) => {
        const cur = get().vol ?? { music: 1, sfx: 1, talk: 1, amb: 1 };
        set({ vol: { ...cur, [k]: Math.max(0, Math.min(1, v)) } });
        applyVol(get().vol);
      },
    }),
    {
      name: "numera-save-v2",
      onRehydrateStorage: () => (st) => applyVol(st?.vol),
      partialize: (s) => ({
        grade: s.grade,
        mathRung: s.mathRung,
        mathStreak: s.mathStreak,
        xp: s.xp,
        hp: s.hp,
        coins: s.coins,
        muted: s.muted,
        vol: s.vol,
        weapon: s.weapon,
        outfit: s.outfit,
        ownedWeapons: s.ownedWeapons,
        ownedOutfits: s.ownedOutfits,
        worldsCleared: s.worldsCleared,
        defeated: s.defeated,
        collected: s.collected,
        heroName: s.heroName,
        heroGender: s.heroGender,
        heroLook: s.heroLook,
        kitGiven: Boolean(s.kitGiven),
        metNpcs: s.metNpcs,
        hasSword: s.hasSword,
        spinLearned: Boolean(s.spinLearned),
        hasAxe: s.hasAxe,
        hasGlider: s.hasGlider,
        hasBow: s.hasBow,
        hasShield: s.hasShield,
        hasSling: s.hasSling,
        hasBoom: s.hasBoom,
        hasBombs: s.hasBombs,
        wood: s.wood,
        houseWood: s.houseWood,
        holding: s.holding,
        mushrooms: s.mushrooms,
        apples: s.apples,
        rocks: s.rocks,
        arrows: s.arrows,
        arrowsMax: s.arrowsMax,
        bombs: s.bombs,
        bombsMax: s.bombsMax,
        seeds: s.seeds,
        seedsMax: s.seedsMax,
        coinsMax: s.coinsMax,
        hasHorse: s.hasHorse,
        horseName: s.horseName ?? "",
        horseFeed: s.horseFeed ?? 0,
        staminaMax: normStaminaMax(s.staminaMax),
        hasOcarina: s.hasOcarina,
        hasCompass: s.hasCompass,
        hasPole: s.hasPole,
        hasWaterSuit: s.hasWaterSuit,
        hasHeatSuit: s.hasHeatSuit,
        hasLantern: s.hasLantern,
        wearSuit: s.wearSuit,
        heroOutfit: s.heroOutfit ?? "",
        fish: s.fish,
        cooked: s.cooked,
        pantry: s.pantry,
        parts: s.parts,
        songs: s.songs,
        seenItems: s.seenItems,
        gems: s.gems,
        gemsPlaced: s.gemsPlaced,
        openedChests: s.openedChests,
        mathSpots: s.mathSpots,
        heartsExtra: s.heartsExtra,
        heartsFrom: s.heartsFrom,
        quests: s.quests,
        mailGot: s.mailGot,
        mailSent: s.mailSent,
        mailWait: s.mailWait,
        mailCustom: s.mailCustom,
        mystery: s.mystery,
      }),
      merge: (persisted, current) => {
        const p = scrubRemovedGear((persisted ?? {}) as typeof current); // NUM-126: an old save's slingshot is dropped here too
        return {
          ...current,
          ...p,
          // Keep the custom look on reload (this used to reset it to the gender default every time).
          heroLook: normalizeLook(p.heroLook, p.heroGender === "girl" ? "girl" : "boy"),
          kitGiven: Boolean(p.kitGiven),
          mathRung: clampRung((p.grade as GradeBand) ?? current.grade, typeof p.mathRung === "number" ? p.mathRung : undefined),
          mathStreak: typeof p.mathStreak === "number" ? p.mathStreak : 0,
          houseWood: typeof p.houseWood === "number" ? p.houseWood : 0,
          horseFeed: typeof p.horseFeed === "number" ? p.horseFeed : 0,
          staminaMax: normStaminaMax((p as unknown as Record<string, unknown>).staminaMax), // Run 294: old saves = 1 wheel
          horseName: typeof p.horseName === "string" ? p.horseName : "",
          hasHorse: Boolean(p.horseName),
          ...migrateRelics(p as unknown as Record<string, unknown>),
          heroOutfit: normHeroOutfit((p as unknown as Record<string, unknown>).heroOutfit),
          mathSpots: normMathSpots(p.mathSpots),
          pantry: normPantry(p.pantry),
          parts: normParts(p.parts),
          // Run 234: 8-temple plan save migration (adds quest keys once; never removes progress).
          quests: migrateTemplePlan8(p.worldsCleared, p.quests ?? {}, p.gems ?? current.gems),
        };
      },
    },
  ),
);

export function worldUnlocked(
  world: WorldId,
  cleared: WorldId[],
  gems?: Record<GemId, boolean>,
): boolean {
  if (world === "meadow") return true;
  // Run 234: Payton's 8 temples go one after another (templePlan.ts). Crater's shaft still needs Garrow (jewelOpen).
  if (isPlanTemple(world)) {
    const q = useGame.getState().quests;
    if (world === "crater") return jewelOpen("crater", cleared, q);
    return templeOpen(world, cleared, q);
  }
  // Brief 20 phase 2: Fire -> Water -> Forest (crater, marsh, cavern), checked before SECOND_ARC (crater is in both).
  if (isJewelWorld(world)) return jewelOpen(world, cleared, useGame.getState().quests);
  if (world === "keep") return hasAllCastleJewels(gems);
  if ((SECOND_ARC as readonly string[]).includes(world)) {
    if (!cleared.includes("keep")) return false;
    const i = SECOND_ARC.indexOf(world as (typeof SECOND_ARC)[number]);
    return i <= 0 || cleared.includes(SECOND_ARC[i - 1]!);
  }
  if (world === "echo") return SECOND_ARC.every((w) => cleared.includes(w));
  if ((THIRD_ARC as readonly string[]).includes(world)) {
    if (!cleared.includes("echo")) return false;
    const i = THIRD_ARC.indexOf(world as (typeof THIRD_ARC)[number]);
    return i <= 0 || cleared.includes(THIRD_ARC[i - 1]!);
  }
  if (world === "vault") return THIRD_ARC.every((w) => cleared.includes(w));
  if (world === "arena") return cleared.includes("keep");
  const idx = WORLD_ORDER.indexOf(world);
  if (idx <= 0) return true;
  return cleared.includes(WORLD_ORDER[idx - 1]!);
}

// NUM-99: keep the hero voice genders (Player 1 and Player 2) in step with the store for audio.ts.
heroVoiceWho.gender = useGame.getState().heroGender === "girl" ? "girl" : "boy";
heroVoiceWho.p2Gender = useGame.getState().p2Gender === "girl" ? "girl" : "boy";
useGame.subscribe((st) => {
  heroVoiceWho.gender = st.heroGender === "girl" ? "girl" : "boy";
  heroVoiceWho.p2Gender = st.p2Gender === "girl" ? "girl" : "boy";
});
