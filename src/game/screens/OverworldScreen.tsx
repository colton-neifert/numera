import { edgeFallLoudness } from "../world3d/worldEdgeRules";
import { PlaceReveal } from "../components/PlaceReveal";
import { claimFolk } from "../world3d/folkClaim";
import { enemiesOn } from "../foesSwitch";
import { SlowmoFx } from "../components/SlowmoFx";
import { BowCrosshair } from "../components/BowCrosshair";
import { STORE_BUILD } from "../storeBuild";
import { Storybook } from "../components/Storybook";
import { BALLOON_PRICE } from "../world3d/balloonFlight";
import { wayCanSkip } from "../world3d/waystone";
import { StoryOverlay } from "../components/StoryOverlay";
import { useSmallScreen } from "../useSmallScreen";
import { BalloonMap } from "../components/BalloonMap";
import { canAskMath, noteMathAsked, signRead } from "../mathSpots";
import { CalmHeartOffer, PackOffers, TalkBonus } from "../components/MathOffers";
import { HEARTS } from "../hearts";
import { actionLabel } from "../actionLabel";
import { setMusicFocus } from "../music";
import { SaveIndicator } from "../components/SaveIndicator";
import { lineExpr } from "../world3d/expression";
import { Component, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TouchPad } from "../components/TouchPad";
import { useKneePlaying } from "../components/useKneePlaying";
import { KneeBallHud } from "../components/KneeBallHud";
import { kneeLive } from "../world3d/kneeBallLive";
import { KNEE_FLAGMAN_ID } from "../world3d/kneeBallActs";
import { WORLD_META, cleanName, gemForWorld, playerMaxHp, talk } from "../content";
import { FRIEND_NAME, OPENING_GOAL, RESCUE_STEPS, entranceLine, foundLine, foundSteps, gateTease, rescueDone } from "../rescue";
import { CornMazeHud, GemRow, HeartGain, Hearts, MealBuff, QuestWhisper } from "../components/Hud";
import { CollectPopup } from "../components/CollectPopup";
import { DevPanel } from "../components/DevPanel";
import { CharViewer } from "./CharViewer";
import { testGearPatch, TEST_ALL_GEAR, completeGamePatch, COMPLETE_SAVE, kitExtrasPatch } from "../kit";
import { entryKit } from "../saveRules";
import { sfx, playCue, playTheme, setMusicDuck, setSfxMix, getSfxMix, setMuted, setScene, setTalkMix, getTalkMix } from "../audio";
import { npcById, passerBy, type TalkLine, type TalkPick } from "../dialogue";
import { isAmbushId, isRevealLine, revealAmbusher } from "../world3d/malverakAmbush104";
import { ambushWorld } from "../world3d/MalverakAmbushers";
import { applyTalkAct, sealMemory } from "../chronicle";
import { playFriendTalkVoice } from "../world3d/bestFriendState";
import { extraTalk } from "../mysteryTalk";
import { activeMini, cancelMini, type MiniHud } from "../world3d/minigame";
import { queueTalk, queueJump, queueWheelie, clearQueuedInput, isPad, padHint, consumeListen } from "../input";
import { useGame } from "../store";
import type { WorldId } from "../types";
import { GETS, revealItem, type GetId } from "../items";
import { AirMeter, GoggleRim, TimeFreezeTint, UnderTint } from "../components/AirMeter";
import { HeatGauge } from "../components/HeatGauge";
import { SONGS, TEACH, completeSong, notePhrase } from "../songs";
import { startLesson } from "../songLesson"; // Run 148 SONG_LESSON
import { SongStaff } from "../components/SongStaff"; // Run 148 SONG_LESSON
import { speakLine, stopSpeech } from "../speech";
import { NPC_TALK_VOICES, TALK_TYPE_MS, talkPadButtons, talkPadPress, type TalkPadButtons } from "../talkInput";
import { live, parsePartySize, ashPays, gameClock, dayFromHour } from "../world3d/live";
import { sinkFade } from "../world3d/glideRules";
import { toggleBigDaddy } from "../world3d/bigDaddy";
import { bazaarChoose, bazaarLeave, bazaarPick, bazaarStock } from "../world3d/castleYard";
import { WareBoard, WareRow, WareSlot } from "../components/ShopBoard";
import { TraderBoard } from "../components/TraderBoard";
import { HERO_HOME_SPAWN } from "../world3d/newTownRules";
import { KEEP_Z, MOAT_IN, POND, TREE_HOME, heightAt, SNOW_AT, VX, VZ, waterSoundAt } from "../world3d/field";
import { hiddenMood } from "../world3d/hidden";
import { pickTableIndex, TOWN_PARTY, HOUSES } from "../world3d/house";
import { writeTableTalk } from "@/lib/mailAi";
import { WRITE_TO, npcIdFromName } from "../mail";
import { KING_FALL, KING_INTRO, ECHO_END, ECHO_OPEN, FALSE_DAWN, GROVE_OPEN, CRATER_OPEN, LAKE_OPEN, GRAVE_OPEN, WASTE_OPEN, RIDGE_OPEN, SPIRE_OPEN, FEN_OPEN, HOLLOW_OPEN, VAULT_OPEN, VAULT_END, type StoryBeat } from "../story";
import { roomZ } from "../world3d/dungeonLayout";
import { VILLAGE_NAME } from "../world3d/village";
import { isDungeon } from "../world3d/field";
import { ItemCluster } from "../components/ItemCluster";
import { WorldCanvas, type WorldHooks } from "../world3d/WorldCanvas";
import { setOnlineModalOpen } from "../online/onlineClient";
import { FightOverlay } from "./FightOverlay";
import { StoryShot, shotFromVid } from "../intro/StoryShot";
import { Backpack } from "../components/Backpack";
import { splitCoop, subscribeSplit } from "../world3d/splitCoop";
import { WaystoneTravel } from "../components/WaystoneTravel";
import { Minimap } from "../components/Minimap";
import { SecretGuest } from "../components/SecretGuest";
import { CookPanel } from "../components/CookPanel";
import { companion, companionLine, listenLine, HELP_GAP_MS, HELP_REPEAT_MS } from "../companion";
import { HudIcon } from "../components/ItemArt";
import { cSlots } from "../cButtons";
import { BreakBar } from "../components/BreakBar";
import { PickupLabels } from "../components/PickupLabels";
import { GroundPickupPrompt } from "../components/GroundPickupPrompt";
import { SneakStrikePrompt } from "../components/SneakStrikePrompt";
import { TimeSkipOverlay } from "../components/TimeSkipOverlay";
import { fillRed, healRed, keepYellow } from "../kitchen106";

/** Stable empty list for store selectors: zustand 5 re-renders forever ("Maximum update depth exceeded") when a
 * selector returns a fresh [] on every call (a world with nothing defeated/collected yet). */
const NO_IDS: string[] = [];

const CHEAT_PLACES: WorldId[] = [
  "crater",
  "marsh",
  "cavern",
  "grove",
  "lake",
  "grave",
  "waste",
  "echo",
  "ridge",
  "spire",
  "fen",
  "hollow",
  "vault",
  "keep",
  "arena",
];

function cheatTo(world: WorldId) {
  const g = useGame.getState();
  g.enterWorld(world);
  g.grantSword();
  live.hasSword = true;
  live.rookFight = false;
  live.house = null;
  live.day = dayFromHour(11);
  live.bossTitle = "";
  live.bossTitleT = 0;
  const z = world === "keep" ? 8.4 : world === "arena" ? 12 : 16.2;
  live.warpTo = { x: 0, z };
}

const STORY_REELS: Record<string, StoryBeat[]> = {
  "false-dawn": FALSE_DAWN,
  "king-intro": KING_INTRO,
  "king-fall": KING_FALL,
  "echo-open": ECHO_OPEN,
  "echo-end": ECHO_END,
  "grove-open": GROVE_OPEN,
  "crater-open": CRATER_OPEN,
  "lake-open": LAKE_OPEN,
  "grave-open": GRAVE_OPEN,
  "waste-open": WASTE_OPEN,
  "ridge-open": RIDGE_OPEN,
  "spire-open": SPIRE_OPEN,
  "fen-open": FEN_OPEN,
  "hollow-open": HOLLOW_OPEN,
  "vault-open": VAULT_OPEN,
  "vault-end": VAULT_END,
};

const STORY_MET: Record<string, string> = {
  "false-dawn": "false-dawn",
  "king-intro": "veyr-intro",
  "king-fall": "veyr-fall",
  "echo-open": "echo-open",
  "echo-end": "echo-end",
  "grove-open": "grove-open",
  "crater-open": "crater-open",
  "lake-open": "lake-open",
  "grave-open": "grave-open",
  "waste-open": "waste-open",
  "ridge-open": "ridge-open",
  "spire-open": "spire-open",
  "fen-open": "fen-open",
  "hollow-open": "hollow-open",
  "vault-open": "vault-open",
  "vault-end": "vault-end",
};

class WorldBoundary extends Component<{ children: ReactNode }, { err: string }> {
  state = { err: "" };
  static getDerivedStateFromError(e: Error) {
    return { err: e.message || "The world failed to start." };
  }
  render() {
    if (this.state.err) {
      return (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#1a1410] px-6 text-center text-white">
          <p className="font-display text-2xl">The world did not start.</p>
          <p className="max-w-md text-sm text-white/70">{this.state.err}</p>
          <button
            type="button"
            className="rounded-full border border-white/30 px-6 py-3"
            onClick={() => this.setState({ err: "" })}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

/** Run 158 NO_CHEATS: dev builds, or the live game opened with ?dev=1. */
const DEV_UI =
  !(typeof window !== "undefined" && /[?&]noshot\b/.test(window.location.search)) && // Run 420: QA shots hide the dev Cheats button
  (import.meta.env.DEV || (!STORE_BUILD && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("dev") === "1"));

function CoordsHud() {
  const [txt, setTxt] = useState("");
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!live.showCoords) {
        setTxt("");
        return;
      }
      setTxt(`${live.x.toFixed(1)}, ${live.y.toFixed(2)}, ${live.z.toFixed(1)}`);
    }, 120);
    return () => window.clearInterval(id);
  }, []);
  if (!txt) return null;
  return (
    <p className="pointer-events-none absolute bottom-3 left-1/2 z-40 -translate-x-1/2 rounded-md bg-black/70 px-2 py-1 font-mono text-[11px] text-[#6ad0e8]">
      {txt}
    </p>
  );
}

/** Run 32d: story cues already played this session (reunion per villager, sorrow per line). */
const storyCues = new Set<string>();
let lastSorrow = -1e9;

export function OverworldScreen() {
  const worldId = useGame((s) => s.currentWorld);
  const defeated = useGame((s) => (worldId ? (s.defeated[worldId] ?? NO_IDS) : NO_IDS));
  const collected = useGame((s) => (worldId ? (s.collected[worldId] ?? NO_IDS) : NO_IDS));
  const resumeAt = useGame((s) => s.resumeAt);
  const hp = useGame((s) => s.hp);
  const xp = useGame((s) => s.xp);
  const startEncounter = useGame((s) => s.startEncounter);
  const collectCrystal = useGame((s) => s.collectCrystal);
  const clearWorld = useGame((s) => s.clearWorld);
  const outfit = useGame((s) => s.outfit);
  const heartsExtra = useGame((s) => s.heartsExtra ?? 0);
  const coins = useGame((s) => s.coins);
  const heroName = useGame((s) => s.heroName);
  const metNpcs = useGame((s) => s.metNpcs);
  const markMetNpc = useGame((s) => s.markMetNpc);
  const cleared = useGame((s) => s.worldsCleared);
  const rescueQuests = useGame((s) => s.quests);
  const hasSword = useGame((s) => s.hasSword);
  const hasAxe = useGame((s) => s.hasAxe);
  const hasBow = useGame((s) => s.hasBow);
  const hasShield = useGame((s) => s.hasShield);
  const hasBoom = useGame((s) => s.hasBoom);
  const hasBombs = useGame((s) => s.hasBombs);
  const buyHearts = useGame((s) => s.buyHearts);
  const buyShield = useGame((s) => s.buyShield);
  const buyQuiver = useGame((s) => s.buyQuiver);
  const buySeedBag = useGame((s) => s.buySeedBag);
  const buyGoldQuiver = useGame((s) => s.buyGoldQuiver);
  const buyWallet = useGame((s) => s.buyWallet);
  const buyHorseFeed = useGame((s) => s.buyHorseFeed);
  const horseFeed = useGame((s) => s.horseFeed ?? 0);
  const sellGood = useGame((s) => s.sellGood);
  const wood = useGame((s) => s.wood);
  const holding = useGame((s) => s.holding);
  const holdTool = useGame((s) => s.holdTool);
  const mushrooms = useGame((s) => s.mushrooms);
  const apples = useGame((s) => s.apples);
  const arrows = useGame((s) => s.arrows);
  const arrowsMax = useGame((s) => s.arrowsMax);
  const seeds = useGame((s) => s.seeds);
  const seedsMax = useGame((s) => s.seedsMax);
  const coinsMax = useGame((s) => s.coinsMax);
  const hasOcarina = useGame((s) => s.hasOcarina);
  const hasPole = useGame((s) => s.hasPole);
  const fish = useGame((s) => s.fish);
  const cooked = useGame((s) => s.cooked);
  const eatFish = useGame((s) => s.eatFish);
  const eatCooked = useGame((s) => s.eatCooked);
  const rentInn = useGame((s) => s.rentInn);
  const eatMeal = useGame((s) => s.eatMeal);
  const innRoom = useGame((s) => s.innRoom);
  const hasHorse = useGame((s) => s.hasHorse);
  const horseName = useGame((s) => s.horseName);
  const setHorseName = useGame((s) => s.setHorseName);
  const songs = useGame((s) => s.songs);
  const learnSong = useGame((s) => s.learnSong);
  const eatMushroom = useGame((s) => s.eatMushroom);
  const eatApple = useGame((s) => s.eatApple);
  const startHeartQuiz = useGame((s) => s.startHeartQuiz);
  const startPackQuiz = useGame((s) => s.startPackQuiz);
  const addApple = useGame((s) => s.addApple);
  const muted = useGame((s) => s.muted);
  const combat = useGame((s) => s.combat);
  const doorQuiz = useGame((s) => s.doorQuiz);
  const [pack, setPack] = useState(false);
  const [splitOn, setSplitOn] = useState(splitCoop.on);
  useEffect(() => subscribeSplit(() => setSplitOn(splitCoop.on)), []);
  const packOpen = useRef(false);
  const [coach, setCoach] = useState(false);
  const [sfxVol, setSfxVol] = useState(getSfxMix);
  const [talkVol, setTalkVol] = useState(getTalkMix);
  const [saved, setSaved] = useState(false);
  const [whisper, setWhisper] = useState("");
  const hintSeen = useRef(new Map<string, number>());
  const hintBusy = useRef(0);
  const hintT = useRef(0);
  /** Run 21: a one-shot hint that arrived while the slot was busy (heart/listen whisper, dialogue) waits here. */
  const hintWait = useRef<{ text: string; at: number; kind: "act" | "help" } | null>(null);
  const helpAt = useRef(-1e9);
  /** Run 55: the A label (actionLabel). One prompt at a time: A label, else the bottom chip, else the listen cue. */
  const [aLbl, setALbl] = useState("");
  const [keys, setKeys] = useState(0);
  const [near, setNear] = useState<string | null>(null);
  const [horse, setHorse] = useState(false);
  const [bike, setBike] = useState(false);
  const [zip, setZip] = useState(false);
  const [horseStam, setHorseStam] = useState(1);
  const [horseTired, setHorseTired] = useState(false);
  const [riding, setRiding] = useState(false);
  const [nameHorse, setNameHorse] = useState(false);
  const [hudOpen, setHudOpen] = useState(false);
  const [horseDraft, setHorseDraft] = useState("");
  const [buddy, setBuddy] = useState(false);
  const [padUi, setPadUi] = useState(false);
  const kneePlaying = useKneePlaying();
  const smUi = useSmallScreen() && padUi; // Run 158 MOBILE_HUD: phone-size touch HUD
  // Run 380 HUD_MAP: round map size (px) and whether it is up (field only: not in a house, dungeon or underground realm).
  const mapSize = smUi ? 100 : padUi ? 148 : 168;
  const mapOn = worldId === "meadow" && !live.house && !live.dungeon && (!live.realm || live.realm === "surface");
  const [padMenu, setPadMenu] = useState(false);
  const [door, setDoor] = useState(false);
  const [chest, setChest] = useState(false);
  const [chestLocked, setChestLocked] = useState(false);
  const [shop, setShop] = useState(false);
  const [shopPick, setShopPick] = useState<string>("hearts");
  const [bazaar, setBazaar] = useState(live.bazaar);
  const [trader, setTrader] = useState(live.trader);
  const [innDesk, setInnDesk] = useState(false);
  const [eatery, setEatery] = useState(false);
  const [inside, setInside] = useState(false);
  const [stall, setStall] = useState(false);
  const [bed, setBed] = useState<string | null>(null);
  const [chair, setChair] = useState(false);
  const [carry, setCarry] = useState(false);
  const [song, setSong] = useState(false);
  const [tune, setTune] = useState("");
  const [songOk, setSongOk] = useState<string | null>(null);
  const [aim, setAim] = useState(false);
  const [locked, setLocked] = useState(false);
  const [altar, setAltar] = useState(false);
  const [shake, setShake] = useState(false);
  const [nearLeap, setNearLeap] = useState(false);
  const [nearDiver, setNearDiver] = useState(false);
  const [nearSledder, setNearSledder] = useState(false);
  const [nearJailMan, setNearJailMan] = useState(false);
  const [nearDeepChest, setNearDeepChest] = useState(false);
  const [nearPick, setNearPick] = useState<"banana" | "flower" | "heartfruit" | null>(null);
  const [nearCook, setNearCook] = useState(-1);
  const [cookOpen, setCookOpen] = useState(false);
  const [mp, setMp] = useState(0);
  const [slowMeter, setSlowMeter] = useState(false);
  const hasMagicMeter = useGame((st) => (st.quests?.magic ?? 0) >= 1) || slowMeter;
  const [magicPulse, setMagicPulse] = useState(false);
  const lastMp = useRef(1);
  const showMagic = hasMagicMeter && (mp < 0.98 || magicPulse);
  useEffect(() => {
    if (!hasMagicMeter) return;
    if (mp < lastMp.current - 0.001) {
      setMagicPulse(true);
      const t = window.setTimeout(() => setMagicPulse(false), 2200);
      lastMp.current = mp;
      return () => window.clearTimeout(t);
    }
    lastMp.current = mp;
    if (mp >= 0.98) setMagicPulse(false);
  }, [mp, hasMagicMeter]);
  const [mini, setMini] = useState<null | { id: string; hud: MiniHud }>(null);
  const [pickShroom, setPickShroom] = useState(false);
  const [pitExit, setPitExit] = useState(false);
  const [dungeonExit, setDungeonExit] = useState(false);
  const [nearRuby, setNearRuby] = useState(false);
  const [songGate, setSongGate] = useState(false);
  const [swim, setSwim] = useState(false);
  const [under, setUnder] = useState(false);
  const [hurtFlash, setHurtFlash] = useState(0);
  const [wakeFade, setWakeFade] = useState(0);
  // Brief 20 phase 5: letterbox bars (and a Skip on replays) while the Waystone Hollow cutscene runs.
  const [cineOn, setCineOn] = useState(false);
  const [cineSkip, setCineSkip] = useState(false);
  const [cineFade, setCineFade] = useState(0);
  const [cineName, setCineName] = useState("");
  const [cineKind, setCineKind] = useState("");
  const [banner, setBanner] = useState<string | null>(null);
  const [bossTitle, setBossTitle] = useState<string | null>(null);
  const [bossBig, setBossBig] = useState(false);
  const [bossHp, setBossHp] = useState(0);
  const [bossMax, setBossMax] = useState(0);
  const [reel, setReel] = useState<{ id: string; beat: number } | null>(null);
  const [reelFade, setReelFade] = useState(false);
  const lastArea = useRef("field");
  const lastMusic = useRef<string>("");
  const bannerT = useRef<number | undefined>(undefined);
  const gems = useGame((s) => s.gems);
  const [talkId, setTalkId] = useState<string | null>(null);
  /** Run 143: this sign opened blurred (calm spot, not read yet); it sharpens once its problem is solved. */
  const [signLock, setSignLock] = useState<string | null>(null);
  const signsRead = useGame((s) => s.mathSpots?.signs);
  const [talkBranch, setTalkBranch] = useState<TalkLine[] | null>(null);
  const [pickI, setPickI] = useState(0);
  const [skip, setSkip] = useState<{ t: number; hits: number; flash: "ok" | "miss" | "" } | null>(null);
  const [cheats, setCheats] = useState(false);
  const [fastOn, setFastOn] = useState(false);
  const [flyOn, setFlyOn] = useState(false);
  const [letter, setLetter] = useState<{ from: string; lines: string[] } | null>(null);
  const [mailBox, setMailBox] = useState(false);
  const [mailReady, setMailReady] = useState(false);
  const [mailSend, setMailSend] = useState(false);
  const [writeBack, setWriteBack] = useState<null | "ask" | "compose">(null);
  const [draft, setDraft] = useState("");
  const [composeTo, setComposeTo] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [typedN, setTypedN] = useState(0);
  const [askAgain, setAskAgain] = useState(false);
  const [againYes, setAgainYes] = useState(true);
  const [got, setGot] = useState<GetId | null>(null);
  const waitClimb = useRef<string | null>(null);
  const [dinePhase, setDinePhase] = useState<string | null>(null);
  const [dineWait, setDineWait] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [partyText, setPartyText] = useState("");
  const [sidePick, setSidePick] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState("");
  const [chatBack, setChatBack] = useState("");
  const signRef = useRef<HTMLCanvasElement | null>(null);
  const signDraw = useRef(false);

  useEffect(() => {
    packOpen.current = pack;
  }, [pack]);

  useEffect(() => {
    setPadUi(isPad());
    live.paused = false;
    live.talking = false;
    live.doorMath = false;
    live.sit = false;
    live.bedLie = false;
    live.sleepPhase = "";
    live.dine = null;
    // Run 154: a chest still mid-opening (find not granted yet) must never lose its find.
    if (live.chestOpen && !live.chestOpen.granted) {
      live.chestOpen.granted = true;
      live.chestOpen.grantLater?.();
      live.getItem = null;
    }
    live.chestOpen = null;
    live.wantPause = false;
    live.coachOn = false;
    live.hint = "";
    live.lock = null;
    live.shotCam = null;
    live.slingU = 0;
    live.slingPull = 0;
    live.bowNock = false;
    live.aimPitch = 0;
    live.slingShot = false;
    live.steerOverride = null;
    live.ceremony = null;
    live.ocarina = false;
    live.charView = false;
    // The finished-game kit used to be re-applied on every overworld entry (refilling hearts, rupees and
    // ammo and resetting quests). Grant it once per file; later entries only re-assert the dev gear.
    const kit = entryKit(useGame.getState(), { complete: COMPLETE_SAVE, testGear: TEST_ALL_GEAR }, completeGamePatch, testGearPatch);
    if (kit) useGame.setState(kit.patch);
    {
      const extra = kitExtrasPatch(useGame.getState());
      if (extra) {
        useGame.setState(extra);
        if (kit?.first) {
          const st = useGame.getState();
          useGame.setState({ hp: fillRed(st.hp, playerMaxHp(st.xp, st.outfit, st.heartsExtra)) });
        }
        live.balloonTicket = true; // the balloon ride (a per-session ticket, not saved)
      }
    }
    const g = useGame.getState();
    live.holding = g.holding ?? live.holding;
    live.hasSword = Boolean(g.hasSword);
    live.hasShield = Boolean(g.hasShield);
    if (g.hasHorse) live.hasHorse = true;
  }, []);

  // Run 149 FINISHABLE: the story reels only start from live.storyCue, which nothing set, so none could play.
  // Entering a world for the first time plays its opening reel (the keep: the king's entrance).
  useEffect(() => {
    if (!worldId) return;
    const id = worldId === "keep" ? "king-intro" : `${worldId}-open`;
    const met = STORY_MET[id];
    if (!STORY_REELS[id] || !met) return;
    if ((useGame.getState().metNpcs ?? []).includes(met)) return;
    const t = window.setTimeout(() => {
      if (!live.story) live.storyCue = id;
    }, 1200);
    return () => window.clearTimeout(t);
  }, [worldId]);

  useEffect(() => {
    if (!coach) return;
    live.paused = true;
    live.coachOn = true;
    return () => {
      live.coachOn = false;
      if (!pack) live.paused = false;
    };
  }, [coach, pack]);

  // Rescue story (Payton): the opening goal once in the meadow, and a "why go in" line at each temple door.
  useEffect(() => {
    if (!worldId) return;
    const g = useGame.getState();
    const cleared = g.worldsCleared ?? [];
    const timer = window.setTimeout(() => {
      if (worldId === "meadow" && cleared.length === 0 && !(g.quests?.rescueIntro ?? 0)) {
        g.setQuest("rescueIntro", 1);
        companion.tip = OPENING_GOAL;
        return;
      }
      const line = entranceLine(worldId, cleared);
      if (line) companion.tip = line;
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [worldId]);

  useEffect(() => {
    if (!worldId) return;
    lastMusic.current = "";
    setScene({
      bed: combat ? "battle" : isDungeon(worldId) ? "dungeon" : worldId === "keep" ? "keep" : live.mounted ? "ride" : "field",
      night: live.dusk,
      combat: combat ? 0.7 : 0,
      world: worldId,
      now: true,
    });
  }, [worldId, combat]);



  useEffect(() => {
    const t = window.setInterval(() => {
      // This interval is created once; read world/combat fresh each tick (the render-time values were stale, so the
      // music bed fell back to "field" in the castle and every temple after the first world change).
      const { currentWorld: worldId, combat } = useGame.getState();
      setALbl(actionLabel());
      // Run 89 (Payton): the helper bubble speaks rarely and plainly (see companion.ts). heartSay asides are dropped.
      live.heartSay = "";
      if (companion.tip) {
        // A first-sighting enemy tip goes first and may cut any other line short.
        const tip = companion.tip;
        companion.tip = "";
        hintWait.current = null;
        setWhisper(tip);
        hintBusy.current = performance.now() + 6000;
        window.clearTimeout(hintT.current);
        hintT.current = window.setTimeout(() => setWhisper((w) => (w === tip ? "" : w)), 6500);
      }
      if (consumeListen() && live.listen) {
        // Listen (Q) only answers when you ask; there is no "Hit Q to listen" nudge any more.
        const msg = listenLine(live.listen);
        live.listen = "";
        live.hint = "";
        setWhisper(msg);
        window.setTimeout(() => setWhisper((w) => (w === msg ? "" : w)), 3600);
        hintBusy.current = performance.now() + 3600;
      }
      {
        const now = performance.now();
        // Run 55: an item you don't have yet ("No flute yet.") is feedback for a key press: it jumps the queue,
        // may cut a tutorial line short, and may repeat after 3 s.
        if (live.noItemMsg) {
          const msg = live.noItemMsg;
          live.noItemMsg = "";
          if (now - (hintSeen.current.get(msg) ?? -1e9) > 3000) {
            hintSeen.current.delete(msg);
            hintWait.current = { text: msg, at: now, kind: "act" };
            hintBusy.current = 0;
            live.hint = "";
          }
        }
        // live.hint: only lines companion.ts knows (act: a reply to what you just did; help: plain, rare) get through.
        const say = live.hint ? companionLine(live.hint) : null;
        if (say) {
          const again = say.kind === "act" ? 3000 : HELP_REPEAT_MS;
          const fresh = now - (hintSeen.current.get(say.text) ?? -1e9) > again;
          const spaced = say.kind === "act" || now - helpAt.current > HELP_GAP_MS;
          if (fresh && spaced) hintWait.current = { text: say.text, at: now, kind: say.kind };
        }
        if (hintWait.current && now - hintWait.current.at > 12000) hintWait.current = null;
      }
      if (hintWait.current && !live.talking) {
        const now = performance.now();
        const { text, kind } = hintWait.current;
        if (now >= hintBusy.current) {
          hintWait.current = null;
          hintSeen.current.set(text, now);
          if (kind === "help") helpAt.current = now;
          // Run 135: a little longer on screen (a 12-word tip was up 4.6 s; an 11-year-old reads slower than that).
          const ms = Math.min(7000, 3000 + text.length * 45);
          hintBusy.current = now + Math.min(ms, 2200);
          setWhisper(text);
          window.clearTimeout(hintT.current);
          hintT.current = window.setTimeout(() => setWhisper((w) => (w === text ? "" : w)), ms);
        }
      }
      live.hint = "";
      setKeys(live.keys);
      setNear(live.mounted || live.mountT > 0 || live.dismountT > 0 ? null : live.nearNpc);
      setHorse((live.nearHorse || (live.mounted && live.rideKind !== "bike")) && live.rideKind !== "bike");
      setBike(live.nearBike || (live.mounted && live.rideKind === "bike"));
      setZip(live.nearZip || live.zipping);
      setRiding(live.mounted && live.rideKind !== "bike");
      setNameHorse(live.nameHorse);
      setBuddy(live.ashFollow);
      setHorseStam(live.horseStam);
      setHorseTired(live.horseTired);
      setDoor(Boolean(live.nearHouse || live.nearCave || live.nearGate || (live.house && live.nearExit)));
      setChest(Boolean(live.nearChest));
      setChestLocked(live.chestLocked);
      setShop(live.house === "shop");
      if (live.house === "shop") {
        if (!live.shopPick) live.shopPick = "hearts";
      } else if (live.shopPick) live.shopPick = null;
      setBazaar((prev) => {
        const b = live.bazaar;
        if (!b) return prev ? null : prev;
        if (prev && prev.shop === b.shop && prev.index === b.index && prev.ask === b.ask && prev.yes === b.yes && prev.note === b.note) return prev;
        return { ...b };
      });
      setTrader((prev) => {
        const t = live.trader;
        if (!t) return prev ? null : prev;
        if (prev && prev.id === t.id && prev.tab === t.tab && prev.index === t.index && prev.note === t.note) return prev;
        return { ...t };
      });
      setInnDesk(live.house === "inn" && live.innFloor === 0 && !live.innInRoom && !live.bed);
      setEatery(false);
      setDinePhase(live.dine?.phase ?? null);
      setDineWait(live.dine?.t ?? 0);
      setMenuOpen(live.menuOpen);
      if (live.dine && (live.dine.phase === "host" || live.dine.phase === "drink" || live.dine.phase === "askok" || live.dine.phase === "return" || live.dine.phase === "check" || live.dine.phase === "sign")) {
        live.talking = true;
      }
      setInside(Boolean(live.house));
      setStall(live.nearStall);
      setBed(live.bed || live.nearBed);
      setChair(live.sit || (live.nearChair && live.playT - live.sitFresh < 0.25));
      if (live.banner) {
        setBanner(padHint(live.banner));
        const ms = live.bannerMs > 0 ? live.bannerMs : 5600;
        live.banner = "";
        live.bannerMs = 0;
        window.clearTimeout(bannerT.current);
        bannerT.current = window.setTimeout(() => setBanner(null), ms);
      }
      setCarry(live.heldRock || live.heldWood);
      setSong(live.ocarina);
      setTune(live.songBuf);
      setSongOk(live.songOk);
      setAim(Boolean(live.hover || live.lock));
      setLocked(Boolean(live.lock));
      setAltar(Boolean(live.nearAltar));
      setShake(live.nearApple);
      setNearLeap(live.nearLeap && !live.leap);
      setNearDiver(live.nearDiver);
      setNearSledder(live.nearSledder);
      setNearJailMan(live.nearJailMan);
      setNearDeepChest(live.nearDeepChest);
      setNearPick(live.nearPick);
      setNearCook(live.nearCookFire);
      if (live.cookOpen && live.nearCookFire < 0) live.cookOpen = false;
      setCookOpen(live.cookOpen);
      setMp(Math.round((live.mp ?? 0) * 50) / 50);
      setSlowMeter(live.slowmoMeter);
      setMini((prev) => {
        const m = activeMini();
        if (!m) return null;
        if (prev && prev.id === m.id && prev.hud.info === m.hud.info && prev.hud.jump === m.hud.jump && prev.hud.title === m.hud.title && prev.hud.say === m.hud.say) return prev;
        return m;
      });
      setMailBox(live.nearMail);
      setMailReady(live.mailReady);
      setMailSend(live.mailSend);
      if (live.pendingLetter && live.letter) {
        live.pendingLetter = false;
        setLetter(live.letter);
        live.letter = null;
        setTalkId("__letter__");
        setPage(0);
        setAskAgain(false);
        live.talking = true;
      }
      setPickShroom(live.nearShroom);
      setPitExit(live.nearPitExit);
      setDungeonExit(live.nearDungeonExit);
      setNearRuby(live.nearRuby);
      setSongGate(live.nearSongGate);
      setSwim(live.swim);
      setUnder(live.under);
      setHurtFlash(live.heroFlash);
      setWakeFade(
        Math.max(
          live.sleepFade,
          live.jail.fade,
          live.lavaSink ? sinkFade(live.lavaSink.t) : 0,
          live.passedOut
            ? Math.min(1, Math.max(0, (live.wakeT - 0.9) / 0.5)) // the faint pose shows before the fade
            : live.wakeHome
              ? Math.max(0, 1 - (live.wakeT - 1.15) / 0.85)
              : 0,
        ),
      );
      setCineOn(Boolean(live.cine));
      setCineSkip(wayCanSkip());
      setCineFade(live.cine?.fade ?? 0);
      setCineName(live.cine?.name ?? "");
      setCineKind(live.cine?.kind ?? "");
      setBossTitle(live.bossTitle);
      setBossBig(live.bossTitleT > 0.05 || live.rookFight);
      setBossHp(live.bossHp);
      setBossMax(live.bossMax);
      if (live.rookFight) {
        live.talking = false;
        live.talkNpc = null;
        live.pendingTalk = null;
        setTalkId(null);
        setAskAgain(false);
        setWriteBack(null);
        stopSpeech();
      }
      // NUM-186: the knee ball flag man's last line closes by itself about 1.5 s after "Play!".
      if (kneeLive.closeTalk) {
        kneeLive.closeTalk = false;
        if (live.talking && live.talkNpc === KNEE_FLAGMAN_ID) {
          live.talking = false;
          live.talkNpc = null;
          live.pendingTalk = null;
          live.talkLine = "";
          setTalkId(null);
          setTalkBranch(null);
          setAskAgain(false);
          setWriteBack(null);
          stopSpeech();
        }
      }
      // NUM-104 MALVERAK_AMBUSH: once the disguised traveler says "For King Malverak!", he flips to combat and the
      // talk box closes by itself (like the rook-fight force-close) so the hero can fight.
      if (live.talking && isAmbushId(live.talkNpc) && isRevealLine(live.talkLine)) {
        revealAmbusher(ambushWorld, live.talkNpc!);
        live.talking = false;
        live.talkNpc = null;
        live.pendingTalk = null;
        live.talkLine = "";
        setTalkId(null);
        setAskAgain(false);
        setWriteBack(null);
        stopSpeech();
      }
      // Run 274 Phase A: place names are a banner when you enter, not a permanent chip.
      // Realms (jail, sled, caves, Buried Dunes, …) and temples use their own names. "Numeria Field"
      // is the return-disk name and should not replace Oakstead on the field.
      const rl =
        live.realmName && live.realmName !== "Numeria Field" ? live.realmName : "";
      const snowD = Math.hypot(live.x - SNOW_AT.x, live.z - SNOW_AT.z);
      // Overworld place names only: dungeon rooms reuse meadow-range coordinates (grave room 1 sits on Oakstead's x/z).
      const stNow = useGame.getState();
      const outdoors = stNow.currentWorld === "meadow" && (!live.realm || live.realm === "surface") && !live.house;
      const fieldPlace = !outdoors
        ? ""
        : live.x < -116 && live.z > -60 && live.z < -52
          ? "The Crack"
          : snowD < 70
            ? "Frostfang Peak"
            : Math.hypot(live.x + 68, live.z + 158) < 24
              ? "Whispering Woods"
              : live.x > -78 && live.x < -48 && live.z > -40 && live.z < -8
                ? "Ashdoor Ruin"
                : live.x < -40 && live.x > -100 && live.z > -80 && live.z < -30
                  ? "Numeria Field"
                  : live.area === "village"
                    ? VILLAGE_NAME
                    : "";
      const worldNow = stNow.currentWorld;
      const templeName = !outdoors && !live.house && worldNow && worldNow !== "meadow" ? (WORLD_META[worldNow]?.name ?? "") : "";
      const place = rl || fieldPlace || templeName;
      if (place !== lastArea.current) {
        lastArea.current = place;
        if (place) {
          setBanner(place);
          window.clearTimeout(bannerT.current);
          bannerT.current = window.setTimeout(() => setBanner(null), 4200);
        } else {
          setBanner(null);
        }
      }
      // Eatery menu (H/F at the table, or the touch button): nothing read wantMenu, so the dinner stalled at
      // "Ready to order?". It opens the existing "menu" quiz, whose pass sets menuOpen + phase "order".
      if (live.wantMenu) {
        live.wantMenu = false;
        const ph = live.dine?.phase;
        if (live.house === "eatery" && (ph === "ready" || ph === "menu") && !useGame.getState().doorQuiz) {
          useGame.getState().startDoorQuiz("eatery", "menu");
        }
      }
      if (live.wantPause) {
        live.wantPause = false;
        if (useGame.getState().doorQuiz || live.talking || live.doorMath) {
          /* quiz or talk owns the screen */
        } else if (packOpen.current) {
          live.paused = false;
          clearQueuedInput();
          setPack(false);
        } else {
          useGame.getState().startPackQuiz();
          clearQueuedInput();
        }
      }
      if (live.openPack) {
        live.openPack = false;
        if (!splitCoop.on) live.paused = true;
        setPack(true);
        clearQueuedInput();
      }
      // Run 53: puzzle focus, the score eases to half while a math door or quiz sheet is open.
      setMusicFocus(Boolean(useGame.getState().doorQuiz || live.doorMath));
      if (live.story) {
        if (lastMusic.current !== "none") {
          lastMusic.current = "none";
          playTheme("none");
        }
      } else if (live.ocarina || live.talking) {
        setMusicDuck(true);
      } else if (!combat) {
        setMusicDuck(false);
        const pondD = Math.hypot(live.x - POND.x, live.z - POND.z);
        const fallX = POND.x - 7.4;
        const fallZ = POND.z - POND.r * 0.78;
        const fallLin = Math.max(0, 1 - Math.hypot(live.x - fallX, live.z - fallZ) / 28);
        const fall = Math.max(fallLin * fallLin, worldId === "meadow" && !live.house ? edgeFallLoudness(live.x, live.z) : 0);
        const nearCreek = live.x > -36 && live.x < 4 && live.z < -128 && live.z > -146;
        const creekLin = nearCreek ? Math.max(0, 1 - Math.abs(live.z + 136.4) / 8) : 0;
        const pondLin = Math.max(0, 1 - pondD / 22);
        // Run 116: the river, east stream, drain, brook and castle moat murmur too (only pond and creek did).
        const runW = worldId === "meadow" && !live.house ? waterSoundAt(live.x, live.z) : null;
        const water = Math.max(pondLin * pondLin * 0.55, creekLin * creekLin * 0.4, runW?.amt ?? 0);
        const fire = live.sitAt?.warm || live.cookT > 0 ? 1 : live.area === "village" ? 0.15 : 0;
        // Stereo position of the water sources relative to the camera (right = +1).
        const panTo = (sx: number, sz: number) => {
          const dx = sx - live.x, dz = sz - live.z;
          const d = Math.hypot(dx, dz);
          if (d < 1.5) return 0;
          return Math.max(-0.85, Math.min(0.85, ((dx * -live.camFz + dz * live.camFx) / d) * Math.min(1, d / 6)));
        };
        const fallPan = panTo(fallX, fallZ);
        const waterPan = runW && runW.amt > pondLin * pondLin * 0.55 ? panTo(runW.x, runW.z) : panTo(POND.x, POND.z);
        const vD = Math.hypot(live.x - VX, live.z - VZ);
        const villageNear = Math.max(0, Math.min(1, (95 - vD) / 55));
        const combatN = live.rookFight || live.aggroIds.size > 0 ? Math.min(1, 0.45 + live.aggroIds.size * 0.18) : 0;
        const indoor = Boolean(live.house) || Boolean(worldId && isDungeon(worldId));
        const mood = worldId === "meadow" && !live.house ? hiddenMood(live.x, live.z) : "";
        const snowD = Math.hypot(live.x - SNOW_AT.x, live.z - SNOW_AT.z);
        const inSecret = live.x < -116 && live.z > -60 && live.z < -52;
        let bed: Parameters<typeof setScene>[0]["bed"] = "field";
        if (live.house === "yours") bed = "chamber";
        else if (live.cookT > 0) bed = "cook";
        else if (live.chamber) bed = "chamber";
        else if (combatN > 0) bed = live.rookFight ? "boss" : "battle";
        else if (inSecret) bed = "chamber";
        else if (live.house === "shop" || live.nearStall) bed = "shop";
        else if (live.area === "village") bed = "town";
        else if (snowD < 78) bed = "snow";
        else if (worldId === "keep") bed = "keep";
        // Run 120: inside the castle walls (yard, bazaar lanes, keep hall) the castle theme plays, not the field's.
        else if (worldId === "meadow" && Math.hypot(live.x, live.z - KEEP_Z) < MOAT_IN + 1) bed = "keep";
        else if (worldId === "grove" || worldId === "hollow") bed = "forest";
        else if (worldId && isDungeon(worldId)) bed = "dungeon";
        else if (live.mounted) bed = "ride";
        else if (mood === "cave") bed = "dungeon";
        else if (mood === "hush" || mood === "forgot") bed = "forest";
        else if (mood === "veil") bed = "water";
        else bed = "field";
        setScene({
          bed,
          night: live.dusk,
          water,
          fall,
          fire,
          indoor,
          combat: combatN,
          world: worldId ?? undefined,
          village: villageNear * villageNear,
          fallPan,
          waterPan,
        });
        lastMusic.current = bed;
      }
      if (live.getItem) setGot(live.getItem as GetId);
      if (live.storyCue && !live.story) {
        live.story = live.storyCue;
        const id = live.storyCue;
        live.storyCue = null;
        setReel({ id, beat: 0 });
      }
      if (live.pendingTalk && !live.rookFight) {
        const id = live.pendingTalk;
        live.pendingTalk = null;
        live.talkNpc = id;
        live.talking = true;
        setTalkBranch(null);
        setPickI(0);
        if (id === "tuck") {
          const g = useGame.getState();
          if ((g.metNpcs ?? []).includes("tuck") && (g.coinsMax ?? 100) < 200 && g.coins >= 100) {
            g.buyWallet();
          }
        }
        const climber = npcById(id)?.chore === "pick";
        live.climbed = !climber;
        if (climber) waitClimb.current = id;
        else {
          setTalkId(id);
          if (id === "milo") playFriendTalkVoice();
          setSignLock((npcById(id)?.kind === "sign" || npcById(id)?.kind === "note") && !signRead(id) && canAskMath(false) ? id : null);
          setPage(0);
          setAskAgain(false);
          setAgainYes(true);
        }
      }
      if (waitClimb.current && live.climbed) {
        setTalkId(waitClimb.current);
        waitClimb.current = null;
        setPage(0);
        setAskAgain(false);
        setAgainYes(true);
      }
    }, 120);
    return () => {
      window.clearInterval(t);
      live.talking = false;
      live.talkNpc = null;
      live.climbed = false;
      live.nearNpc = null;
      live.pendingTalk = null;
      live.getItem = null;
      stopSpeech();
    };
  }, []);

  const who = talkId && talkId !== "__letter__" ? npcById(talkId) : undefined;
  const signBlur = Boolean(talkId && signLock === talkId && !(signsRead ?? []).includes(talkId));
  function askSign() {
    if (!talkId || useGame.getState().doorQuiz) return;
    sfx.select();
    noteMathAsked(`sign:${talkId}`);
    useGame.getState().startDoorQuiz(talkId, "read");
  }
  const lines: TalkLine[] =
    talkBranch ??
    (talkId === "__letter__" && letter
      ? letter.lines.map((text) => ({ speaker: letter.from, text }))
      : who
        ? who.lines({
            name: cleanName(heroName),
            cleared,
            met: metNpcs,
            hasOcarina,
            hasHorse,
            songs: songs ?? [],
            coins,
            coinsMax: coinsMax ?? 100,
            quests: useGame.getState().quests ?? {},
            mushrooms: useGame.getState().mushrooms ?? 0,
            wood: useGame.getState().wood ?? 0,
            rocks: useGame.getState().rocks ?? 0,
            gems: useGame.getState().gems,
            hour: gameClock().h,
          }).concat(extraTalk(who.id, cleanName(heroName)))
        : talkId ? passerBy(talkId)?.lines(cleanName(heroName)) ?? [] : []); // Run 416: passers-by and field folk talk too

  function endTalk() {
    const whoId = talkId;
    if (whoId && whoId !== "__letter__") sealMemory(whoId);
    if (whoId) {
      const gift = claimFolk(whoId); // Run 416 ALIVE_FOLK: the rescue prize
      if (gift) {
        sfx.chime();
        setWhisper(gift);
      }
    }
    if (whoId === "mira") {
      addApple();
      revealItem("apple");
      sfx.pick();
      setWhisper("Mira gave you an apple! Eat it from the Backpack to get a heart back.");
    }
    if (whoId === "nana") {
      const q = useGame.getState().quests.tonic ?? 0;
      if (q < 1) {
        useGame.getState().setQuest("tonic", 2);
        revealItem("tonic");
        setWhisper("Nana gave you a drink! Drink it from the Backpack to fill all your hearts.");
      } else if (q === 1 && useGame.getState().refillTonic()) {
        sfx.chime();
        setWhisper("Nana filled your bottle for ten glimmers.");
      }
    }
    if (whoId === "tess") {
      setSkip({ t: 0, hits: 0, flash: "" });
      live.skipGame = true;
      live.paused = true;
    }
    if (whoId === "brin") {
      live.raceT = 12;
      live.hint = "Race to the well. Twelve counts.";
      sfx.ok();
    }
    // NUM-104: closing the traveler's talk on his "For King Malverak!" line also starts the ambush.
    if (isAmbushId(whoId) && isRevealLine(lines[page]?.text)) revealAmbusher(ambushWorld, whoId!);
    setTalkId(null);
    setTalkBranch(null);
    setPickI(0);
    setLetter(null);
    setPage(0);
    setAskAgain(false);
    setWriteBack(null);
    setDraft("");
    setComposeTo(null);
    live.talking = false;
    live.talkNpc = null;
    stopSpeech();
    if (
      talkId === "rook" &&
      enemiesOn() && // Run 291 NO_ENEMIES: no night duel with Rook while enemies are off
      live.night &&
      useGame.getState().hasSword &&
      !(useGame.getState().defeated.meadow ?? []).includes("rook") &&
      !live.rookFight
    ) {
      live.rookFight = true;
      live.bossTitle = "ROOK";
      live.bossTitleT = 7.2;
      live.hint = "Hit him or F. Prove the number. R holds your shield.";
      sfx.kingFall();
    }
  }

  function choosePick(pick: TalkPick) {
    if (typedN < (lines[page]?.text.length ?? 0)) return;
    sfx.select();
    if (pick.act === "payballoon") {
      const g = useGame.getState();
      if ((g.coins ?? 0) >= BALLOON_PRICE && !live.balloonTicket) {
        useGame.setState({ coins: g.coins - BALLOON_PRICE });
        live.balloonTicket = true;
        sfx.coin();
      }
    }
    if (pick.act === "landballoon") {
      live.balloonRide = false;
      live.balloonH = 0;
      live.y = heightAt(live.x, live.z);
      live.grounded = true;
    }
    applyTalkAct(pick.act);
    if (pick.act === "friend:milo:accept") {
      setTalkId(null);
      setTalkBranch(null);
      live.talking = false;
      live.talkNpc = null;
      return;
    }
    setTalkBranch(pick.say);
    setPage(0);
    setPickI(0);
    setAskAgain(false);
  }

  // Run 32c: publish the line on screen so the speaker's face matches it (see lineExpr).
  useEffect(() => {
    live.talkLine = talkId ? lines[page]?.text ?? "" : "";
    // Run 32d story music: the sorrow theme under a sad line (once per line), the reunion theme the first
    // time each main villager is met after the three-year skip.
    if (!talkId) return;
    if (page === 0 && (useGame.getState().quests?.years ?? 0) >= 3 && HEARTS[talkId] && !storyCues.has(`r:${talkId}`)) {
      storyCues.add(`r:${talkId}`);
      playCue("reunion");
    } else if (lineExpr(live.talkLine) === "sad" && !storyCues.has(`s:${talkId}:${live.talkLine}`) && performance.now() - lastSorrow > 8000) {
      // Run 46: at most one sorrow phrase per 8 s, so a re-render or a re-worded line can't play it twice.
      storyCues.add(`s:${talkId}:${live.talkLine}`);
      lastSorrow = performance.now();
      playCue("sorrow");
    }
  }, [talkId, lines, page]);

  function advanceTalk() {
    if (!talkId || (!who && !passerBy(talkId) && talkId !== "__letter__")) return;
    if (signBlur) {
      askSign();
      return;
    }
    if (live.flyover) return;
    const cur = lines[page];
    if (cur?.picks?.length) return;
    // Brief 9: a press while the line is still typing finishes it (skip), the next press advances.
    if (typedN < (cur?.text.length ?? 0)) {
      setTypedN(cur?.text.length ?? 0);
      return;
    }
    sfx.select();
    if (askAgain) {
      if (againYes) {
        setPage(0);
        setAskAgain(false);
        return;
      }
      endTalk();
      return;
    }
    if (page + 1 < lines.length) {
      setPage(page + 1);
      return;
    }
    markMetNpc(talkId);
    if (talkId === "ash") {
      const q = useGame.getState().quests.ash ?? 0;
      const huntDone = (useGame.getState().defeated.meadow ?? []).includes("ash-hunt");
      const groveDone = useGame.getState().worldsCleared.includes("grove");
      if (groveDone && q >= 5) {
        live.hint = "Ash stays in Oakstead.";
      } else if (q < 1) {
        useGame.getState().setQuest("ash", 1);
        live.hint = "Go in Ash’s hall. He has a sword for you.";
      } else if (q === 1) {
        live.hint = "Hit the dummies. V slashes. Hold V to spin.";
      } else if (q === 2) {
        live.dinner = { who: "ash", hour: 18.5, arrived: false, left: false };
        live.hint = padUi ? "Ash walks with you to Pell’s." : "Ash will walk with you to Pell’s.";
      } else if (q === 3 && !huntDone) {
        useGame.getState().setQuest("ash", 4);
        live.ashHunt = true;
        live.hint = "Ash is with you. West of town. Ring of stones.";
      }
    }
    if (
      talkId === "rook" &&
      enemiesOn() && // Run 291 NO_ENEMIES: no night duel with Rook while enemies are off
      live.night &&
      useGame.getState().hasSword &&
      !(useGame.getState().defeated.meadow ?? []).includes("rook") &&
      !live.rookFight
    ) {
      endTalk();
      return;
    }
    const taught = TEACH[talkId];
    if (taught && hasOcarina) {
      if (taught === "horse" && !hasHorse) {
        /* wait */
      } else if (!(useGame.getState().songs ?? []).includes(taught) && talkId) {
        // Run 148 SONG_LESSON: the teacher plays it on a flute first and the hero plays it back (see songLesson.ts).
        endTalk();
        startLesson(taught, talkId);
        return;
      } else {
        learnSong(taught);
        const song = SONGS.find((s) => s.id === taught);
        if (song) live.hint = `You learned ${song.name}. ${notePhrase(song.notes)}`;
      }
    }
    if (talkId === "__letter__") {
      const npc = npcIdFromName(letter?.from ?? "");
      setComposeTo(npc);
      setWriteBack("ask");
      setAgainYes(true);
      return;
    }
    if (talkId === "tess" || talkId === "brin" || talkId === "nana" || (talkId === "garrow" && live.cine)) {
      // Brief 20 phase 5: Garrow's cutscene talk has no "talk again?" (the ground gives way right after).
      endTalk();
      return;
    }
    // Run 416: passers-by and field folk have one short say; no "talk again?" loop.
    if (!who && passerBy(talkId)) { endTalk(); return; }
    setAskAgain(true);
    setAgainYes(true);
  }

  useEffect(() => {
    if (!talkId) return;
    const onKey = (e: KeyboardEvent) => {
      if (writeBack === "compose") return;
      // Run 143: a quiz sheet over the talk box (sign problem) owns the keys.
      if (useGame.getState().doorQuiz) return;
      const cur = lines[page];
      // Run 77: F (or E), the key that opened the talk, also continues it; it used to do nothing, so a kid
      // pressing F again was stuck until trying Space. One press per keydown, not the auto-repeat.
      const talkKey = (e.code === "KeyF" || e.code === "KeyE") && !e.repeat;
      const go = e.code === "Space" || e.code === "Enter" || e.code === "KeyA" || talkKey;
      // Run 77: a press while a pick line is still typing finishes the line (as on plain lines); it used to be
      // swallowed (choosePick waits for the full line), so pick lines could not be skipped.
      if (go && cur?.picks?.length && !askAgain && writeBack !== "ask" && typedN < cur.text.length) {
        e.preventDefault();
        setTypedN(cur.text.length);
        return;
      }
      if (cur?.picks?.length && !askAgain && writeBack !== "ask") {
        if (e.code === "KeyW" || e.code === "ArrowUp") {
          e.preventDefault();
          sfx.menuMove();
          setPickI((i) => (i + cur.picks!.length - 1) % cur.picks!.length);
          return;
        }
        if (e.code === "KeyS" || e.code === "ArrowDown") {
          e.preventDefault();
          sfx.menuMove();
          setPickI((i) => (i + 1) % cur.picks!.length);
          return;
        }
        if (e.code === "Digit1" || e.code === "Digit2" || e.code === "Digit3" || e.code === "Digit4") {
          const n = Number(e.code.slice(-1)) - 1;
          const pick = cur.picks[n];
          if (pick) {
            e.preventDefault();
            choosePick(pick);
          }
          return;
        }
        if (go) {
          e.preventDefault();
          const pick = cur.picks[pickI] ?? cur.picks[0];
          if (pick) choosePick(pick);
          return;
        }
      }
      if (
        (askAgain || writeBack === "ask") &&
        (e.code === "KeyW" || e.code === "ArrowUp" || e.code === "KeyS" || e.code === "ArrowDown")
      ) {
        e.preventDefault();
        sfx.select();
        setAgainYes((v) => !v);
        return;
      }
      if (writeBack === "ask" && go) {
        e.preventDefault();
        sfx.select();
        if (againYes) {
          setWriteBack("compose");
          setDraft("");
        } else endTalk();
        return;
      }
      if (go) {
        e.preventDefault();
        advanceTalk();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // Run 44: typedN too. Inside a pick's branch `lines` is the same array every render, so without it the
    // handler kept the typedN from when the page opened (0) and every press "finished typing" again: the
    // conversation stuck on the second line of an "About you?" reply.
  }, [talkId, page, lines, pickI, askAgain, againYes, writeBack, letter, typedN]);

  // Run 452 TALK_PAD (Payton t1300u): Xbox A (0) or RB (5) = same as Space (finish the typing line, else next line /
  // pick the highlighted answer); B (1) ends the talk right away from any line. Advance goes through the keyboard
  // handler above as a synthetic Space. If the talk box has its own buttons (answers, Yes / No), the pad menu's A
  // already clicks one, so only RB advances on A there.
  const talkPadPrev = useRef<TalkPadButtons>({ a: false, b: false, rb: false });
  useEffect(() => {
    if (!talkId) return;
    let raf = 0;
    const held: boolean[] = [];
    const loop = () => {
      raf = window.requestAnimationFrame(loop);
      if (typeof navigator === "undefined" || !navigator.getGamepads) return;
      held.fill(false);
      for (const gp of navigator.getGamepads()) {
        if (!gp || !gp.connected) continue;
        for (let i = 0; i < gp.buttons.length; i++) held[i] = Boolean(held[i]) || Boolean(gp.buttons[i]?.pressed);
      }
      const curr = talkPadButtons(held);
      const prev = talkPadPrev.current;
      talkPadPrev.current = curr;
      if (writeBack === "compose" || useGame.getState().doorQuiz) return;
      const box = document.querySelector<HTMLElement>(".dialog-box");
      const aHandledByMenu = Boolean(box?.querySelector("button:not([disabled]), [data-pad-focus]"));
      const act = talkPadPress(prev, curr, aHandledByMenu);
      if (act === "end") endTalk();
      else if (act === "advance") window.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true }));
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [talkId, page, lines, pickI, askAgain, againYes, writeBack, letter, typedN]);

  useEffect(() => {
    setPickI(0);
  }, [talkId, page, talkBranch]);

  useEffect(() => {
    if (!got) return;
    let auto = 0;
    const go = () => {
      // NUM-124 POCKET: a big chest's find is tucked into his pocket between the reveal (3.0 s) and the end (5.6 s).
      // This card timer runs on wall time while the chest runs on (capped) frame time, so on slow frames it fired
      // mid-tuck and cleared the find. Keep the find (and its card) until the big chest opening has ended.
      const co = live.chestOpen;
      if (co && !live.ceremony && (co.kind ?? "small") === "big" && co.t <= 5.6) {
        auto = window.setTimeout(go, 100);
        return;
      }
      // Run 32e: a big find (not coins, arrows or snacks) ends with one small fist pump.
      if (!/^(coin|arrow|seed|apple|mushroom|wood|fish|cooked)$/.test(String(live.getItem ?? ""))) live.cheerT = 0.9;
      live.getItem = null;
      setGot(null);
    };
    auto = window.setTimeout(go, 3000);
    return () => {
      window.clearTimeout(auto);
    };
  }, [got]);

  useEffect(() => {
    if (!reel) return;
    live.story = reel.id;
    setReelFade(false);
    playTheme("none");
    const cards = STORY_REELS[reel.id] ?? KING_INTRO;
    const show = window.setTimeout(() => setReelFade(true), 80);
    const hide = window.setTimeout(() => setReelFade(false), 7200);
    const next = window.setTimeout(() => {
      if (reel.beat >= cards.length - 1) {
        const met = STORY_MET[reel.id];
        if (met) markMetNpc(met);
        live.story = null;
        setReel(null);
        if (reel.id === "king-fall" && worldId === "keep") {
          setWhisper("Walk into the light. Then back to the jewel trail.");
          const cleared = useGame.getState().worldsCleared;
          if (!cleared.includes("keep")) useGame.setState({ worldsCleared: [...cleared, "keep"] });
          live.warp = { x: 0, z: -12.2, to: "grove" };
          live.hint = "Walk into the light.";
          playTheme("keep");
        } else if (reel.id === "false-dawn") {
          live.hint = "He took the light. Go in the castle.";
          playTheme("keep");
        } else if (reel.id === "echo-end" && worldId === "echo") {
          setWhisper("The Last Shadow got away again. Back to the jewel trail.");
          const cleared = useGame.getState().worldsCleared;
          if (!cleared.includes("echo")) useGame.setState({ worldsCleared: [...cleared, "echo"] });
          live.hint = "Walk into the light.";
          playTheme("dungeon");
        } else if (reel.id === "vault-end" && worldId === "vault") {
          setWhisper("The last bit of dark magic is gone!");
          window.setTimeout(() => clearWorld("vault"), 2200);
        } else if (worldId === "keep") playTheme("keep");
        else if (worldId && isDungeon(worldId)) playTheme("dungeon");
        else playTheme("field");
        return;
      }
      setReel((r) => (r ? { ...r, beat: r.beat + 1 } : r));
    }, 8600);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
      window.clearTimeout(next);
    };
  }, [reel, worldId, markMetNpc, clearWorld]);

  const rawLine = lines[page];
  // Key names in tutorial lines get the touch wording on iPad (padHint is a no-op on keyboard).
  const line = rawLine && padUi ? { ...rawLine, text: padHint(rawLine.text) } : rawLine;
  const lineDone = !line || typedN >= line.text.length;
  useEffect(() => {
    setTypedN(0);
    const text = line?.text ?? "";
    if (!text) return;
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      // Max, so a skip (typedN set to the full length) isn't undone by the next tick.
      setTypedN((prev) => Math.max(prev, n));
      if (n >= text.length) window.clearInterval(id);
    }, TALK_TYPE_MS); // Run 452 (Payton t1300u): 32 ms -> 13 ms per letter, about 2.5x faster.
    return () => window.clearInterval(id);
  }, [talkId, page, line?.text]);
  const flewRef = useRef(false);
  useEffect(() => {
    flewRef.current = false;
  }, [talkId]);
  useEffect(() => {
    if (talkId !== "mira" || !line || askAgain) return;
    if (flewRef.current || live.flyover || live.wantFly) return;
    if (!/shrine/i.test(line.text)) return;
    flewRef.current = true;
    live.wantFly = true;
  }, [talkId, page, line?.text, askAgain]);
  useEffect(() => {
    const written = who?.kind === "sign" || who?.kind === "note";
    if (NPC_TALK_VOICES && line && !askAgain && !muted && !written) speakLine(line.speaker, line.text);
    else stopSpeech();
    return () => stopSpeech();
  }, [talkId, page, line?.text, line?.speaker, muted, askAgain, who?.kind]);

  useEffect(() => {
    if (!skip) return;
    let id = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setSkip((s) => (s ? { ...s, t: s.t + dt } : s));
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [Boolean(skip)]);

  if (!worldId) return null;
  const meta = WORLD_META[worldId];
  const maxHp = playerMaxHp(xp, outfit, heartsExtra);

  const hooks: WorldHooks = {
    onEncounter: (encounter, at) =>
      startEncounter(encounter, at, live.spinning ? "spin" : live.jumpAtk ? "jump" : "slash"),
    onCollect: (id) => collectCrystal(worldId, id),
    onGate: () => {
      const gem = gemForWorld(worldId);
      // Temple relic (Water Suit / Heat Suit / Lantern): granted once, alongside the jewel.
      const relic = useGame.getState().grantRelic(worldId);
      if (relic) {
        revealItem(relic);
        live.listen = GETS[relic].title + " " + GETS[relic].blurb;
      }
      if (gem && !useGame.getState().gems[gem]) {
        useGame.getState().grantGem(gem);
        revealItem(gem);
        // Brief 20 phase 7d: the Fire Jewel's stone lifts you up the shaft into Waystone Hollow (no hub card).
        if (worldId === "crater") {
          window.setTimeout(() => {
            const done = useGame.getState().worldsCleared;
            if (!done.includes("crater")) useGame.setState({ worldsCleared: [...done, "crater"] });
            live.liftUp = { t: 0 };
            live.hint = "The stone is rising!";
          }, 4200);
          return;
        }
        // Brief 20 phase 12: Sun Jewel roots lift you out of the glade into Mossy Hollow (no hub card).
        if (worldId === "cavern") {
          window.setTimeout(() => {
            const done = useGame.getState().worldsCleared;
            if (!done.includes("cavern")) useGame.setState({ worldsCleared: [...done, "cavern"] });
            live.liftUp = { t: 0 };
            live.hint = "The roots are rising!";
          }, 4200);
          return;
        }
        // Brief 20 phase 10 polish: Water Jewel spout lifts you out of the lake onto the village pond dock.
        if (worldId === "marsh") {
          window.setTimeout(() => {
            const done = useGame.getState().worldsCleared;
            if (!done.includes("marsh")) useGame.setState({ worldsCleared: [...done, "marsh"] });
            live.liftUp = { t: 0 };
            live.hint = "A water spout is rising!";
          }, 4200);
          return;
        }
        window.setTimeout(() => clearWorld(worldId), 4200);
        return;
      }
      // Run 149 FINISHABLE: the boss falls play their reels (the reel's end clears the world and opens the way on).
      const seen = (r: string) => (useGame.getState().metNpcs ?? []).includes(STORY_MET[r] ?? r);
      if (worldId === "keep" && !seen("king-fall")) {
        live.storyCue = "king-fall";
        return;
      }
      if (worldId === "echo" && !seen("echo-end")) {
        live.storyCue = "echo-end";
        return;
      }
      if (worldId === "vault" && !seen("vault-end")) {
        live.storyCue = "vault-end";
        return;
      }
      if (worldId === "keep") {
        setWhisper("Walk into the light. Then back to the jewel trail.");
        window.setTimeout(() => clearWorld(worldId), 2800);
        return;
      }
      if (worldId === "echo") {
        setWhisper("The Last Shadow got away again. Back to the jewel trail.");
        const cleared = useGame.getState().worldsCleared;
        if (!cleared.includes("echo")) useGame.setState({ worldsCleared: [...cleared, "echo"] });
        return;
      }
      if (worldId === "vault") {
        setWhisper("The last bit of dark magic is gone! Your horse is in the meadow.");
        window.setTimeout(() => clearWorld(worldId), 4200);
        return;
      }
      setWhisper(foundLine(worldId, useGame.getState().worldsCleared));
      clearWorld(worldId);
    },
  };

  const quiverMax = (arrowsMax ?? 30) >= 80;
  const oakRows: { id: string; label: string; price: string; disabled?: boolean; buy: () => void }[] = [
    {
      id: "hearts",
      label: "Hearts",
      price: "20",
      buy: () => {
        if (buyHearts()) sfx.heal();
        else sfx.miss();
      },
    },
    {
      id: "shield",
      label: hasShield ? "Hero’s Shield · owned" : "Hero’s Shield",
      price: hasShield ? "—" : "80",
      disabled: hasShield,
      buy: () => {
        if (buyShield()) {
          sfx.equip();
          revealItem("coin");
        } else sfx.miss();
      },
    },
    ...(hasBow
      ? [
          {
            id: "quiver",
            label: quiverMax ? "Quiver · max" : `Bigger quiver · now ${arrowsMax ?? 30}`,
            price: quiverMax ? "—" : "50",
            disabled: quiverMax,
            buy: () => {
              if (buyQuiver()) sfx.ok();
              else sfx.miss();
            },
          },
          {
            id: "goldQuiver",
            label: "Golden Quiver · holds 80",
            price: "120",
            disabled: quiverMax,
            buy: () => {
              if (buyGoldQuiver()) sfx.get();
              else sfx.miss();
            },
          },
        ]
      : []),
      // NUM-109: no "Bigger bomb bag" upgrade; square bombs are infinite with a short cooldown.
    // NUM-126: seeds stay without a slingshot, so the bigger seed bag is always offered.
    {
            id: "seedBag",
            label: (seedsMax ?? 20) >= 80 ? "Seed bag · max" : `Bigger seed bag · now ${seedsMax ?? 20}`,
            price: (seedsMax ?? 20) >= 80 ? "—" : "40",
            disabled: (seedsMax ?? 20) >= 80,
            buy: () => {
              if (buySeedBag()) sfx.ok();
              else sfx.miss();
            },
    },
    ...(hasHorse
      ? [
          {
            id: "oats",
            label: horseFeed >= 2 ? "Horse mash · max" : horseFeed >= 1 ? "Sweet mash · longer gallop" : "Horse oats · more stamina",
            price: horseFeed >= 2 ? "—" : horseFeed >= 1 ? "150" : "80",
            disabled: horseFeed >= 2,
            buy: () => {
              if (buyHorseFeed()) {
                sfx.ok();
                live.hint = horseFeed >= 1 ? "Sweet mash. She can gallop a long way now." : "Oats in her bag. She’ll run longer.";
                live.horseStam = 1;
                live.horseTired = false;
              } else sfx.miss();
            },
          },
        ]
      : []),
  ];

  /** Run 55: a bottom action chip is up (any branch of the prompt chain below); the listen cue waits behind it. */
  const openPack = () => {
    try {
      sfx.select();
    } catch {
      /* ignore */
    }
    if (pack) {
      live.paused = false;
      clearQueuedInput();
      setPack(false);
      return;
    }
    if (doorQuiz || live.talking) return;
    startPackQuiz();
  };
  const chipOn = !talkId && !trader && Boolean(altar || chair || bed || nearRuby || dungeonExit || pitExit || pickShroom || (mailBox && !mailSend) || (near && !doorQuiz) || shake || nearLeap || nearDiver || nearSledder || nearJailMan || nearDeepChest || nearPick || (nearCook >= 0 && !cookOpen) || door || chest || (songGate && !song) || swim || zip || horse || bike);

  return (
    <div className="relative h-full w-full bg-[#3a4a28]">
      <Storybook />
      {mini ? (
        // Run 154 MINIGAMES: one overlay for every side game (minigame.ts): title, info, JUMP when asked, Stop.
        <div className="pointer-events-none absolute inset-0 z-40">
          <div className="talk-prompt absolute left-1/2 top-3 -translate-x-1/2 rounded-md px-4 py-1 text-center">
            <div className="font-semibold">{mini.hud.title}</div>
            <div className="text-sm">{mini.hud.info}</div>
          </div>
          {mini.hud.jump ? (
            <button
              type="button"
              className="talk-prompt pointer-events-auto absolute bottom-10 right-10 rounded-full px-8 py-6 text-2xl font-bold"
              // Run 158 LEAP_WIN: latch the tap for the game itself as well as the input queue, on pointer and touch.
              onPointerDown={(e) => {
                e.preventDefault();
                live.miniJump = true;
                queueJump();
              }}
              onTouchStart={() => {
                live.miniJump = true;
              }}
              style={{ touchAction: "none" }}
            >
              JUMP
            </button>
          ) : null}
          {mini.hud.say ? (
            <div className="absolute left-1/2 top-[30%] -translate-x-1/2 rounded-2xl border-2 border-[#3a2a1a] bg-[#fffaf0] px-5 py-3 text-xl font-bold text-[#3a2a1a] shadow-lg">
              {mini.hud.say}
              <div className="absolute -bottom-3 left-1/2 h-0 w-0 -translate-x-1/2 border-x-[10px] border-t-[12px] border-x-transparent border-t-[#3a2a1a]" />
            </div>
          ) : null}
          <button type="button" className="talk-prompt pointer-events-auto absolute left-4 top-24 rounded-md px-4 py-2" onClick={() => cancelMini(mini.id)}>
            Stop
          </button>
        </div>
      ) : null}
      {worldId ? (
        <WorldBoundary>
        <WorldCanvas
          worldId={worldId}
          defeated={defeated}
          collected={collected}
          spawn={resumeAt}
          hooks={hooks}
          paused={(!splitOn && pack) || Boolean(reel) || coach || Boolean(talkId)}
        />
        </WorldBoundary>
      ) : null}
      {coach && !talkId && !pack ? (
        <div
          className="absolute inset-0 z-[80] flex items-center justify-center bg-black/60 px-4"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setCoach(false);
            live.coachOn = false;
            live.paused = false;
          }}
        >
          <div className="max-w-md rounded-xl border-2 border-[#c9a227]/70 bg-[#1a1410] px-5 py-5 text-[#f6f1e6] shadow-xl">
            <p className="text-[11px] tracking-[0.2em] text-[#e8d48a] uppercase">{got ? GETS[got as GetId]?.title ?? "You got it" : "New tool"}</p>
            <p className="mt-2 text-sm leading-relaxed">{got ? GETS[got as GetId]?.blurb : "Open the backpack to hold it."}</p>
            <button
              type="button"
              className="mt-4 min-h-12 w-full rounded-md bg-[#c9a227] px-3 py-3 text-base font-semibold text-[#1a1410]"
            >
              Got it
            </button>
          </div>
        </div>
      ) : null}
      {under ? <div className="pointer-events-none absolute inset-0 z-20 bg-[#16384a]/50" /> : null}
      {reel ? (
        <div className="absolute inset-0 z-50 flex items-end justify-center bg-black/82 px-8 pb-[18vh] pt-16">
          <div
            className="max-w-xl text-center transition-opacity duration-700"
            style={{ opacity: reelFade ? 1 : 0 }}
          >
            <p className="text-[11px] tracking-[0.28em] text-[#c9a227] uppercase">
              {(STORY_REELS[reel.id] ?? KING_INTRO)[reel.beat]?.kicker}
            </p>
            {(() => {
              const card = (STORY_REELS[reel.id] ?? KING_INTRO)[reel.beat];
              if (card?.vid || card?.img) {
                return <StoryShot kind={shotFromVid(card.vid, card.kicker)} />;
              }
              return <StoryShot kind={shotFromVid(undefined, card?.kicker)} />;
            })()}
            {((STORY_REELS[reel.id] ?? KING_INTRO)[reel.beat]?.lines ?? []).map((ln) => (
              <p key={ln} className="font-display mt-4 text-xl leading-relaxed text-[#f6f1e6] sm:text-2xl">
                {talk(ln, heroName)}
              </p>
            ))}
          </div>
        </div>
      ) : null}
      {hurtFlash > 0.04 ? (
        <div
          className="pointer-events-none absolute inset-0 z-30"
          style={{ background: `rgba(170, 12, 8, ${Math.min(0.58, hurtFlash * 0.62)})` }}
        />
      ) : null}
      {cineOn ? (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-40 h-[6%] bg-black" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 h-[6%] bg-black" />
          {cineKind === "teleport" && cineFade > 0.02 ? (
            <div
              className="pointer-events-none absolute inset-0 z-[35]"
              style={{ background: `rgba(10, 28, 32, ${Math.min(1, cineFade)})` }}
            />
          ) : null}
          {cineKind === "magic" && cineName ? (
            <div className="pointer-events-none absolute inset-x-0 top-[14%] z-40 text-center">
              <div className="inline-block rounded-2xl bg-black/60 px-8 py-4">
                <p className="text-[11px] tracking-[0.28em] text-[#c9a227] uppercase">New magic</p>
                <p className="font-display mt-1 text-3xl text-[#f6f1e6]">{cineName}</p>
              </div>
            </div>
          ) : null}
          {cineKind === "wake" || cineKind === "teleport" || cineKind === "magic" || cineKind === "horse" ? (
            <button
              type="button"
              className="absolute inset-0 z-[39] cursor-pointer bg-transparent"
              aria-label="Skip"
              onClick={() => {
                if (live.cine) live.cine.skip = true;
              }}
            />
          ) : null}
          {cineSkip ? (
            <button
              type="button"
              className="absolute bottom-[7%] right-3 z-40 rounded-full bg-black/60 px-4 py-2 text-sm font-semibold text-white"
              onClick={() => {
                if (!live.cine) return;
                live.cine.skip = true;
                if (talkId === "garrow") endTalk();
              }}
            >
              Skip ▸
            </button>
          ) : null}
        </>
      ) : null}
      {cineOn && cineKind === "story" ? <StoryOverlay /> : null}
      <SlowmoFx />
      <BowCrosshair />
      <TimeSkipOverlay />
      {wakeFade > 0.02 ? (
        <div
          className="pointer-events-none absolute inset-0 z-50 bg-black"
          style={{ opacity: wakeFade }}
        />
      ) : null}
      {/* Run 158 OOT_HUD (Payton, OoT reference; original art): hearts in rows top-left with the green magic bar right
          under them, B / A / C buttons top-right; minimap bottom-right. Run 274: no always-on coins or Find Pip chip. */}
      <div className={`pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between ${smUi ? "gap-2 p-2 pt-[max(0.5rem,env(safe-area-inset-top))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]" : "gap-3 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]"} ${pack || cineKind === "story" || cineKind === "teleport" || cineKind === "mold" ? "hidden" : ""}`}>
        <div className={`flex flex-col items-start gap-1 ${smUi ? "max-w-[calc(100%-15rem)]" : "max-w-[46%]"} ${kneePlaying ? "hidden" : ""}`}>
          <div
            className="oot-hearts pointer-events-auto cursor-pointer"
            style={{ ["--heart" as string]: `${hudOpen ? 28 : smUi ? 18 : padUi ? 27 : 22}px` }}
            onClick={() => {
              sfx.select();
              setHudOpen((o) => !o);
            }}
            title="Tap to size the hearts"
          >
            <Hearts hp={hp} max={maxHp} extra={heartsExtra} size={hudOpen ? 28 : smUi ? 18 : padUi ? 27 : 22} />
          </div>
          {/* Run 274 Phase A: show the magic bar only once magic exists, and only when it is not full
              or was just used, so a full bar does not sit on the screen all the time. */}
          {showMagic ? (
          <div
            className={`oot-magic ${hudOpen ? "oot-magic-lg" : smUi ? "oot-magic-sm" : ""}`}
            title="Magic"
            data-testid="magic-meter"
            aria-label={`Magic ${Math.round(mp * 100)} percent`}
          >
            <div
              className={`oot-magic-fill ${mp >= 1 ? "oot-magic-full" : ""}`}
              style={{ width: `${Math.round(Math.max(0, Math.min(1, mp)) * 100)}%` }}
            />
          </div>
          ) : null}
          {/* NUM-89 Run 552 KITE_STAMINA (Kal): no separate kite bar; gliding spends the green stamina wheel. */}
          {hudOpen ? (
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 text-xs text-[#e8d48a] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              <GemRow gems={gems} />
              {holding === "boom" && !padUi ? <span>B · Boomerang</span> : null}
              {carry && !padUi ? <span>{live.heldWood ? "Z · Wood" : "Z · Rock"}</span> : null}
              {buddy ? <span className="text-[#c8e8a0]">Ash is with you</span> : null}
              {aim && !padUi ? <span>L · Target</span> : null}
            </div>
          ) : null}
        </div>
        {/* Short (phone-landscape) screens: Backpack and Map sit beside the buttons instead of under them. */}
        <div className="flex flex-col items-end gap-2 [@media(max-height:500px)]:flex-row-reverse [@media(max-height:500px)]:items-start">
          <BalloonMap />
          {/* Run 430 HUD_CLEAN (Payton): the top-right B / A / yellow C buttons are gone on desktop and mouse screens.
              On touch (iPad) they are the real Sword, Action and item buttons, so they stay there for iPad players. */}
          <div className={padUi ? "contents" : "hidden"} data-hud-cluster={padUi ? "touch" : "desktop-hidden"}>
          <ItemCluster
            holding={holding ?? "none"}
            hasSword={Boolean(hasSword)}
            hasShield={Boolean(hasShield)}
            hasOcarina={Boolean(hasOcarina)}
            ammo={{ bow: arrows ?? 0, sling: seeds ?? 0 }}
            count={holding === "bow" ? { n: arrows ?? 0, max: arrowsMax ?? 30 } : holding === "sling" ? { n: seeds ?? 0, max: seedsMax ?? 20 } : null}
            keys={keys}
            inDungeon={Boolean(worldId && isDungeon(worldId))}
            riding={riding}
            carrots={Math.round(horseStam * 6)}
            tired={horseTired}
            hp={hp}
            maxHp={maxHp}
            pad={padUi}
          />
          </div>
          {(
            // Run 158 b34 (Payton): the ☰ menu on every screen, wide desktop too (no separate Backpack / Map buttons).
            // Run 158 MOBILE_HUD (Payton): on touch one small ☰ button opens Backpack and the rarely used extras
            // (Call your horse), instead of two wide buttons always on screen. Run 425 (Payton): the old Map entry
            // (it left the world for the out-of-date hub map) is gone; travel is at waystones.
            // Run 430 HUD_CLEAN (Payton t1242u): the top-right ☰ button is hidden on desktop and gamepad (the Xbox Menu
            // button and Esc open the backpack); it stays on touch, where it is the way into the backpack.
            <div className={padUi ? "relative" : "relative hidden"} data-hud-menu={padUi ? "touch" : "desktop-hidden"}>
              <button
                type="button"
                aria-label="Menu"
                data-act="Menu"
                className={`pointer-events-auto flex items-center justify-center rounded-full border-0 bg-[#1a1410]/80 text-[#f6f1e6] shadow-[0_2px_6px_rgba(0,0,0,0.5)] ${smUi ? "size-11 text-lg" : "size-12 text-xl"}`}
                onClick={() => {
                  sfx.select();
                  setPadMenu((o) => !o);
                }}
              >
                {/* Run 418 REAL_ICONS_418: drawn gold menu bars (was the ☰ glyph). */}
                <HudIcon id="menu" className={smUi ? "size-6" : "size-7"} />
              </button>
              {padMenu ? (
                <div className="pointer-events-auto absolute top-full right-0 z-40 mt-1.5 flex w-44 flex-col gap-1.5 rounded-lg border border-[#c9a227]/60 bg-[#120e0a]/95 p-1.5 shadow-lg" data-testid="pad-menu">
                  <p
                    data-testid="find-pip-chip"
                    className="rounded-md bg-black/35 px-2 py-1.5 text-xs font-semibold leading-snug text-amber-100"
                  >
                    {rescueDone(cleared, rescueQuests) ? `The Three Jewels are safe!` : `Find ${FRIEND_NAME}: ${foundSteps(cleared, rescueQuests).length}/${RESCUE_STEPS.length}`}
                  </p>
                  <button type="button" className="min-h-11 rounded-md border border-[#c9a227]/60 bg-[#1a1410] px-3 text-left text-sm text-[#f6f1e6]" onClick={() => { setPadMenu(false); openPack(); }}>
                    🎒 Backpack
                  </button>
                  <button type="button" data-testid="menu-story" className="min-h-11 rounded-md border border-[#c9a227]/60 bg-[#1a1410] px-3 text-left text-sm text-[#f6f1e6]" onClick={() => { setPadMenu(false); live.storybook = "replay"; }}>
                    📖 Story
                  </button>
                  {hasHorse && !kneePlaying ? (
                    <button type="button" className="min-h-11 rounded-md border border-[#c9a227]/60 bg-[#1a1410] px-3 text-left text-sm text-[#f6f1e6]" onClick={() => { setPadMenu(false); live.horseCall = true; sfx.neigh(); }}>
                      🐎 Call horse
                    </button>
                  ) : null}
                  {!kneePlaying ? (<button type="button" data-testid="menu-big-daddy" className="min-h-11 rounded-md border border-[#e8c547] bg-[#2a1a0a] px-3 text-left text-sm font-semibold text-[#f6e6a8]" onClick={() => { setPadMenu(false); toggleBigDaddy(); sfx.select(); }}>
                    ★ Big Daddy
                  </button>) : null}
                  <button type="button" data-testid="menu-online-friends" className="min-h-11 rounded-md border border-[#c9a227]/80 bg-[#241b10] px-3 text-left text-sm font-semibold text-[#f5d77f]" onClick={() => { setPadMenu(false); sfx.select(); setOnlineModalOpen(true); }}>
                    🌐 Online Friends
                  </button>
                  <button type="button" className="min-h-11 rounded-md border border-[#c9a227]/60 bg-[#1a1410] px-3 text-left text-sm text-[#f6f1e6]" onClick={() => { setPadMenu(false); (window as unknown as { __openQuality?: () => void }).__openQuality?.(); }}>
                    ⚙️ Settings
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
        {/* NUM-106 (Kal): speedy-food countdown, fixed top-right, just left of the touch menu button. */}
        <MealBuff touch={padUi} hidden={Boolean(kneePlaying || pack || cineKind === "story" || cineKind === "teleport" || cineKind === "mold")} />
        <CornMazeHud hidden={Boolean(kneePlaying || pack || cineKind === "story" || cineKind === "teleport" || cineKind === "mold")} />
      </div>
      {/* Run 430 HUD_CLEAN (Payton): the compass rose is gone from the play HUD; the corner minimap now carries N/E/S/W. */}
      {/* Run 380 HUD_MAP (Payton): the map sits in the true bottom-right corner like the picture (inside the safe area:
          home bar / rounded corners). The touch button stack, the flute Song button and the desktop whisper tip are lifted
          above it (TouchPad takes mapLift), so nothing is covered. Hidden in houses, dungeons and underground realms. */}
      <div className={`pointer-events-none absolute z-30 bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-[max(0.75rem,env(safe-area-inset-right))] ${kneePlaying || pack || cineKind === "story" || cineKind === "teleport" || cineKind === "mold" ? "hidden" : ""}`}>
        <Minimap show={mapOn} size={mapSize} />
      </div>
      <CollectPopup hidden={Boolean(pack || kneePlaying)} />
      <SecretGuest />
      {!kneePlaying ? <AirMeter /> : null}
      <HeatGauge hidden={Boolean(kneePlaying || pack || talkId || cineKind)} />
      <UnderTint />
      <GoggleRim />
      <TimeFreezeTint />
      {/* On touch the bottom-right is the button cluster: the whisper sat on top of Sword. Top-centre there.
          Run 256: while a boss name + health bar is up (top 4.6rem, ~4.5rem tall when big) the tip drops below it. */}
      <div className={`pointer-events-none absolute z-30 ${padUi ? (bossTitle ? "top-[10.6rem] left-1/2 -translate-x-1/2 [@media(max-height:500px)]:top-[8.6rem]" : "top-24 left-1/2 -translate-x-1/2 [@media(max-height:500px)]:top-16") : mapOn ? "right-4 bottom-[13.25rem]" : "right-4 bottom-40"}`} data-testid="whisper-slot">
        {!kneePlaying ? <QuestWhisper text={padHint(whisper)} /> : null}
      </div>
      <BreakBar />
      {!kneePlaying ? (
        <>
          <PickupLabels />
          <GroundPickupPrompt />
          <SneakStrikePrompt />
        </>
      ) : null}

      {banner ? (
        <div className="pointer-events-none absolute inset-x-0 top-20 z-40 flex justify-center px-6 text-center">
          <p className="max-w-xl font-display text-2xl leading-snug tracking-wide text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] sm:text-3xl">
            {banner}
          </p>
        </div>
      ) : null}
      {!kneePlaying ? <PlaceReveal /> : null}
      {bossTitle ? (
        <div className="pointer-events-none absolute inset-x-0 top-[4.6rem] z-40 flex flex-col items-center">
          <p
            className="font-display tracking-tight text-[#f6f1e6] drop-shadow-[0_2px_14px_rgba(0,0,0,0.85)]"
            style={{ fontSize: bossBig ? "2.7rem" : "1.15rem" }}
          >
            {bossTitle}
          </p>
          {bossMax > 0 ? (
            <div className="mt-2 h-3 w-[min(72vw,22rem)] overflow-hidden rounded-sm border border-[#1a1410] bg-[#1a1410]/80">
              <div
                className="h-full bg-[#a42828]"
                style={{ width: `${Math.max(0, Math.min(100, (bossHp / bossMax) * 100))}%` }}
              />
            </div>
          ) : null}
        </div>
      ) : null}
      {!pack && !kneePlaying ? <WaystoneTravel /> : null}
      {pack ? (
        <Backpack
          splitHalf={splitOn ? "p1" : null}
          onClose={() => {
            if (!splitCoop.on) live.paused = false;
            clearQueuedInput();
            setPack(false);
          }}
        />
      ) : null}
      {pack && !doorQuiz ? <PackOffers closePack={() => setPack(false)} /> : null}
      {talkId && talkId !== "__letter__" && !doorQuiz ? <TalkBonus key={talkId} id={talkId} /> : null}
      <CalmHeartOffer hidden={Boolean(kneePlaying || pack || talkId || doorQuiz)} />
      {/* Run 55: the A label already names this action (and the mounted stamina panel lives in the horse branch). */}
      {kneePlaying ? null : aLbl && !live.mounted ? null : altar && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          Place gem
        </button>
      ) : chair && !talkId && !bed ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {live.sit ? (padUi ? "Get up" : "Get up") : padUi ? "Sit" : "Sit"}
        </button>
      ) : bed && !talkId && !live.sleepPhase ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {padUi ? (live.bed ? "Get up" : live.nearBed === "top" ? "Climb up" : "Sleep") : live.bed ? "Get up" : live.nearBed === "top" ? "Climb up" : "Sleep"}
        </button>
      ) : nearRuby && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md bg-[#1a1410]/90 px-6 py-3 text-lg font-semibold text-[#efe6d4] shadow-lg"
          onClick={() => queueTalk()}
        >
          Take the jewel
        </button>
      ) : dungeonExit && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md bg-[#1a1410]/90 px-6 py-3 text-lg font-semibold text-[#efe6d4] shadow-lg"
          onClick={() => queueTalk()}
        >
          Leave
        </button>
      ) : pitExit && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md bg-[#1a1410]/90 px-6 py-3 text-lg font-semibold text-[#efe6d4] shadow-lg"
          onClick={() => queueTalk()}
        >
          {padUi ? "Climb" : "Climb"}
        </button>
      ) : pickShroom && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md bg-[#1a1410]/90 px-6 py-3 text-lg font-semibold text-[#efe6d4] shadow-lg"
          onClick={() => queueTalk()}
        >
          {padUi ? "Pick" : "Pick"}
        </button>
      ) : mailBox && !talkId && !mailSend ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {mailReady ? (padUi ? "Send a letter" : "Send a letter") : padUi ? "Prove the mailbox" : "Prove the mailbox"}
        </button>
      ) : near && !talkId && !doorQuiz && !trader ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {npcById(near)?.kind === "stone"
            ? padUi ? "Listen" : "Listen"
            : npcById(near)?.kind === "note"
              ? padUi ? "Read" : "Read"
            : npcById(near)?.kind === "sign"
              ? padUi ? "Read" : "Read"
              : npcById(near)?.kind === "well"
                ? padUi ? "Ask" : "Ask"
            : padUi
                ? "Talk"
                : "Talk"}
        </button>
      ) : nearPick && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {nearPick === "heartfruit" ? (padUi ? "Pick fruit" : "Pick fruit") : nearPick === "banana" ? (padUi ? "Pick bananas" : "Pick bananas") : padUi ? "Pick flower" : "Pick flower"}
        </button>
      ) : nearCook >= 0 && !cookOpen && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {padUi ? "Cook" : "Cook"}
        </button>
      ) : nearDeepChest && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {padUi ? "Open" : "Open"}
        </button>
      ) : nearJailMan && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {padUi ? "Talk" : "Talk"}
        </button>
      ) : nearSledder && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {(useGame.getState().quests ?? {}).sledPaid ? (padUi ? "Set up pins" : "Set up pins") : padUi ? "Pin hill · 10 coins" : "Pin hill · 10 coins"}
        </button>
      ) : nearDiver && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {padUi ? "Gem dive · 10 coins" : "Gem dive · 10 coins"}
        </button>
      ) : nearLeap && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {padUi ? "Play leapfrog" : "Play leapfrog"}
        </button>
      ) : shake && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md bg-[#1a1410]/90 px-6 py-3 text-lg font-semibold text-[#efe6d4] shadow-lg"
          onClick={() => queueTalk()}
        >
          {padUi ? "Shake" : "Shake"}
        </button>
      ) : door && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {live.nearCave || live.nearGate
            ? <>
                {padUi ? "Go in" : "Go in"}
                {gateTease(live.nearGate ?? "cavern", cleared, rescueQuests) ? <span className="block text-[11px] font-normal text-amber-200" data-testid="gate-tease">{gateTease(live.nearGate ?? "cavern", cleared, rescueQuests)}</span> : null}
              </>
            : live.nearHouse === "sum-shrine" || live.house === "sum-shrine"
              ? live.house
                ? padUi ? "Leave the shrine" : "Leave the shrine"
                : padUi ? "Enter the Sun Shrine" : "Enter the Sun Shrine"
              : live.nearHouse === "keep-hall"
                ? padUi ? "Enter the Castle" : "Enter the Castle"
                : HOUSES.find((h) => h.id === live.nearHouse)?.locked
                  ? padUi ? "Knock" : "Knock"
                : live.house
                  ? padUi ? "Leave" : "Leave"
                  : padUi ? "Open" : "Prove the door"}
        </button>
      ) : chest && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {chestLocked ? "You can't open this right now" : padUi ? "Open" : "Prove the chest"}
        </button>
      ) : songGate && !talkId && !song ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-5 py-3 text-base font-semibold"
          onClick={() => {
            if ((songs ?? []).includes("oak")) {
              completeSong("oak");
              sfx.ok();
            } else sfx.miss();
          }}
        >
          {padUi ? "Play Oak’s Song" : "O · play Oak’s Song (A D G F D S A D)"}
        </button>
      ) : swim && !talkId && !near && !door ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-5 py-3 text-base font-semibold"
        >
          {under ? (padUi ? "Let go to come up" : "Let go to come up") : padUi ? "Hold to go under" : "Hold to go under"}
        </button>
      ) : zip && !talkId ? (
        <button
          type="button"
          className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2"
          onClick={() => queueTalk()}
        >
          {live.zipping ? (padUi ? "Let go" : "Jump to let go") : padUi ? "Grab on" : "Grab on"}
        </button>
      ) : bike && !talkId ? (
        // Run 421 DECLUTTER_HUD (Payton): no riding word panel ("Slide to rev · C wheelie · X brake") and no "Wheelie boost"
        // words. While riding: icon-only wheelie and dismount buttons side by side. Near the bike: the small Ride chip.
        live.mounted && live.rideKind === "bike" ? (
          <div className="pointer-events-auto prompt-lift absolute left-1/2 z-30 flex -translate-x-1/2 items-center gap-2" data-testid="ride-icons">
            <button type="button" aria-label="Wheelie boost" title="Wheelie boost" data-testid="wheelie-icon" className="ride-icon-btn" onClick={() => queueWheelie()}>
              <HudIcon id="wheelie" className="size-8" />
            </button>
            <button type="button" aria-label="Dismount" title="Dismount" data-testid="dismount-icon" className="ride-icon-btn" onClick={() => queueTalk()}>
              <HudIcon id="dismount" className="size-8" />
            </button>
          </div>
        ) : (
          <button type="button" className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2" onClick={() => queueTalk()}>
            Ride
          </button>
        )
      ) : horse && !talkId ? (
        // Run 421 DECLUTTER_HUD: the horse riding word line is gone; the six stamina carrots stay (only while riding).
        live.mounted ? (
          <div className="pointer-events-auto prompt-lift absolute left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1.5" data-testid="ride-icons">
            {riding ? (
              <div className="pointer-events-none flex justify-center gap-1 rounded-full bg-[#120e0a]/45 px-2 py-0.5" aria-label={`Stamina ${Math.round(horseStam * 6)} of 6`} data-testid="horse-carrots">
                {Array.from({ length: 6 }, (_, i) => (
                  <Carrot key={i} fill={Math.max(0, Math.min(1, horseStam * 6 - i))} tired={horseTired} />
                ))}
              </div>
            ) : null}
            <button type="button" aria-label="Dismount" title="Dismount" data-testid="dismount-icon" className="ride-icon-btn" onClick={() => queueTalk()}>
              <HudIcon id="dismount" className="size-8" />
            </button>
          </div>
        ) : (
          <button type="button" className="talk-prompt prompt-lift pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 rounded-md px-4 py-2" onClick={() => queueTalk()}>
            {!horseName ? "Name her" : "Ride"}
          </button>
        )
      ) : null}
      {nameHorse ? (
        <div className="pointer-events-auto sheet-lift absolute left-1/2 z-40 w-[min(92vw,22rem)] -translate-x-1/2">
          <div className="panel rounded-xl px-4 py-3">
            <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">A horse</p>
            <p className="font-display mt-1 text-lg">What do you call her?</p>
            <form
              className="mt-3 flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const n = cleanName(horseDraft) || "Clover";
                setHorseName(n);
                useGame.getState().grantHorse();
                live.hasHorse = true;
                live.nameHorse = false;
                live.talking = false;
                setNameHorse(false);
                setHorseDraft("");
                revealItem("horse");
                live.hint = `${n} is yours. Ride.`;
                sfx.ok();
              }}
            >
              <input
                value={horseDraft}
                onChange={(ev) => setHorseDraft(ev.target.value)}
                autoFocus
                maxLength={12}
                placeholder="Clover"
                className="min-h-12 flex-1 rounded-md border border-white/20 bg-[#1a1410] px-3 text-base text-[#efe6d4] outline-none"
              />
              <Button type="submit" size="sm" variant="accent">
                She’s yours
              </Button>
            </form>
          </div>
        </div>
      ) : null}
      {trader ? <TraderBoard shop={trader} /> : null}
      {bazaar ? (
        <div className="pointer-events-auto absolute bottom-3 left-1/2 z-40 w-[min(92vw,23rem)] -translate-x-1/2">
          <WareBoard title={bazaar.shopName}>
            <div className="ware-strip">
              {bazaarStock(bazaar.shop).map((w, i) => (
                // Run 133: each ware is a button (on iPad there was no way to look at one but the stick).
                <button key={`${w.id}${i}`} type="button" className="ware-pick" aria-label={w.name} onClick={() => bazaarPick(i)}>
                  <WareSlot id={w.id} on={i === bazaar.index} />
                </button>
              ))}
            </div>
            <div className="text-center">
              <p className="font-display text-lg leading-tight text-[#fbe9b0]">{bazaar.name}</p>
              <p className="mt-0.5 text-sm text-[#e8dcc4]">
                {bazaar.blurb}
                {/* Run 161 (Payton): heart amounts as heart icons, not numbers. */}
                {bazaar.hp ? <HeartGain className="ml-1.5" size={15} {...(bazaar.hp < 0 ? { label: "All" } : { hp: bazaar.hp })} /> : null}
              </p>
              <p className="mt-1.5 text-sm">
                <span className="ware-tag tabular">{bazaar.price}</span>
                <span className="ml-2 text-sm text-[#c8b090]">you have {coins}</span>
              </p>
              {bazaar.note ? <p className="mt-1 text-sm text-[#ffd54a]">{bazaar.note}</p> : null}
              {bazaar.ask ? (
                <p className="mt-1.5 text-sm">{bazaar.yes ? "Buy this?" : "Leave it?"}</p>
              ) : (
                <p className="mt-1.5 text-sm text-[#c8b090]">
                  {padUi ? "Tap a ware to look at it." : "Left / right or click to look. The gold ring is the one you’re on."}
                </p>
              )}
            </div>
            <div className="ware-btns">
              <button type="button" className="ware-btn" data-on={bazaar.ask && bazaar.yes ? "true" : "false"} onClick={() => bazaarChoose(true)}>
                Buy
              </button>
              <button type="button" className="ware-btn" data-on={bazaar.ask && !bazaar.yes ? "true" : "false"} onClick={() => bazaarChoose(false)}>
                Don’t buy
              </button>
              <button type="button" className="ware-btn" onClick={() => bazaarLeave()}>
                Leave
              </button>
            </div>
          </WareBoard>
        </div>
      ) : null}
      {shop ? (
        <div className="pointer-events-auto sheet-lift absolute left-1/2 z-30 w-[min(92vw,21rem)] -translate-x-1/2 sm:top-24 sm:bottom-auto sm:left-4 sm:translate-x-0">
          <WareBoard title="Oakstead stall" sub="Hearts, bags, a shield. Oats for the horse.">
            {/* Run 148 SHOP_LEAVE: touch players had no way out (the stick was hidden while the stall was open). Above the list, which scrolls. */}
            <Button
              size="sm"
              variant="outline"
              className="mb-2 w-full"
              onClick={() => {
                if (!live.doorUse) live.doorUse = { id: "shop", t: 0, dir: "out", opened: true };
              }}
            >
              Leave
            </Button>
            <div className="ware-list">
              {oakRows.map((r) => (
                <WareRow
                  key={r.id}
                  id={r.id}
                  label={r.label}
                  price={r.price}
                  on={shopPick === r.id}
                  disabled={r.disabled}
                  onPick={() => {
                    setShopPick(r.id);
                    live.shopPick = r.id;
                  }}
                  onBuy={r.buy}
                />
              ))}
            </div>
          </WareBoard>
        </div>
      ) : null}
      {innDesk && !talkId && !doorQuiz ? (
        // Run 148 INN_LEAVE: on a tablet the desk card sat over the door's Leave button; it now sits top-left like the stall.
        <div className="pointer-events-auto sheet-lift absolute left-1/2 z-30 w-[min(92vw,22rem)] -translate-x-1/2 sm:top-24 sm:bottom-auto sm:left-4 sm:translate-x-0">
          <div className="panel rounded-xl px-4 py-3">
            <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Lila’s inn</p>
            <p className="mt-1 text-sm text-muted">Pay, then take the stairs. Your room is the one that opens. The board is one, three, and five.</p>
            {innRoom ? <p className="mt-1 text-[11px] text-[#c8b090]">You have room {innRoom}.</p> : null}
            <div className="mt-3 flex flex-col gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (rentInn("hard")) sfx.ok();
                  else sfx.miss();
                }}
              >
                Hard cot · 8 · room 5
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (rentInn("comfy")) sfx.ok();
                  else sfx.miss();
                }}
              >
                Comfy bed · 20 · room 3
              </Button>
              <Button
                size="sm"
                variant="accent"
                onClick={() => {
                  if (rentInn("plush")) sfx.ok();
                  else sfx.miss();
                }}
              >
                Really comfy · 45 · room 1
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {dinePhase && live.house === "eatery" && !talkId && !doorQuiz ? (
        <div className="pointer-events-auto sheet-lift absolute left-1/2 z-30 w-[min(92vw,24rem)] -translate-x-1/2">
          {dinePhase === "host" ? (
            <div className="panel rounded-xl px-4 py-3">
              <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pell’s table</p>
              <p className="font-display mt-1 text-lg">How many people for?</p>
              <form
                className="mt-3 flex flex-wrap gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!live.dine) return;
                  const n = parsePartySize(partyText || "2");
                  const all = n >= 6 || Boolean(live.dinner?.all);
                  live.dine.party = n;
                  live.dine.table = pickTableIndex(n, all);
                  const invited = live.dine.guests.length
                    ? live.dine.guests
                    : live.dine.guest && live.dine.guest !== "all"
                      ? [live.dine.guest]
                      : all
                        ? TOWN_PARTY
                        : [];
                  const seats = live.dine.table === 3 ? 5 : live.dine.table === 1 || live.dine.table === 2 ? 3 : 1;
                  live.dine.guests = invited.slice(0, seats);
                  live.dine.phase = "follow";
                  live.talking = false;
                  live.hint =
                    n === 1 && !live.dine.guests.length
                      ? "Okay. Just you. Follow me."
                      : all
                        ? "The long table. Follow me."
                        : `Okay. For ${Math.max(n, live.dine.guests.length + 1)}. Follow me.`;
                  sfx.ok();
                  setPartyText("");
                }}
              >
                <input
                  value={partyText}
                  onChange={(ev) => setPartyText(ev.target.value)}
                  autoFocus
                  placeholder="two, 2, for two people…"
                  className="min-h-12 flex-1 rounded-md border border-white/20 bg-[#1a1410] px-3 text-base text-[#efe6d4] outline-none"
                />
                <Button type="submit" size="sm" variant="accent">
                  Seat us
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    live.dine = null;
                    live.talking = false;
                    live.hint = "Whenever you’re ready.";
                    sfx.ok();
                    setPartyText("");
                  }}
                >
                  Never mind
                </Button>
              </form>
            </div>
          ) : dinePhase === "follow" || dinePhase === "seat" ? (
            <div className="panel rounded-xl px-4 py-3">
              <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pell</p>
              <p className="mt-1 text-sm">Follow Pell to your seats.</p>
            </div>
          ) : dinePhase === "drink" ? (
            <div className="panel rounded-xl px-4 py-3">
              <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pell</p>
              <p className="font-display mt-1 text-lg">What will you drink?</p>
              <div className="mt-3 flex flex-col gap-2">
                {(["water", "milk", "tea", "juice"] as const).map((d) => (
                  <Button
                    key={d}
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!live.dine) return;
                      live.dine.drink = d;
                      live.dine.phase = "ready";
                      live.dine.t = 0;
                      live.talking = false;
                      live.hint = "Ready to order? Look at the menu.";
                      sfx.ok();
                    }}
                  >
                    {d[0]!.toUpperCase() + d.slice(1)}
                  </Button>
                ))}
              </div>
            </div>
          ) : dinePhase === "wait" ? (
            <div className="panel rounded-xl px-4 py-3">
              <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pell’s table</p>
              <p className="mt-1 text-sm">Look at the menu when you’re ready.</p>
            </div>
          ) : dinePhase === "ready" || dinePhase === "menu" ? (
            <div className="panel rounded-xl px-4 py-3">
              <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pell</p>
              <p className="font-display mt-1 text-lg">Ready to order?</p>
              <p className="mt-1 text-sm text-muted">{padUi ? "Tap Menu. Prove it first." : "H or F to look at the menu. Prove it first."}</p>
              <Button className="pointer-events-auto mt-2 min-h-11" variant="outline" data-menu onClick={() => { live.wantMenu = true; sfx.select(); }}>
                Menu
              </Button>
            </div>
          ) : dinePhase === "kitchen" ? (
            <div className="panel rounded-xl px-4 py-3">
              <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pell</p>
              <p className="mt-1 text-sm">He’s in the kitchen.</p>
            </div>
          ) : dinePhase === "carry" || dinePhase === "served" ? (
            <div className="panel rounded-xl px-4 py-3">
              <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pell</p>
              <p className="mt-1 text-sm">He brings the plates and the juice.</p>
            </div>
          ) : dinePhase === "eat" ? (
            <div className="panel rounded-xl px-4 py-3">
              <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pell’s table</p>
              <p className="mt-1 text-sm">Eat. Fork, bite, drink. Hearts come back.</p>
            </div>
          ) : dinePhase === "askok" ? (
            <div className="panel rounded-xl px-4 py-3">
              <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pell</p>
              <p className="font-display mt-1 text-lg">Is everything good?</p>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  variant="accent"
                  onClick={() => {
                    if (!live.dine) return;
                    live.dine.phase = "eat";
                    live.dine.okT = 0;
                    live.talking = false;
                    live.hint = "Good.";
                    sfx.ok();
                  }}
                >
                  Yes
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (!live.dine) return;
                    live.dine.phase = "eat";
                    live.dine.okT = 0;
                    live.talking = false;
                    live.hint = "Pell will check again.";
                    sfx.ok();
                  }}
                >
                  No
                </Button>
              </div>
            </div>
          ) : dinePhase === "return" ? (
            <div className="panel rounded-xl px-4 py-3">
              <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pell</p>
              <p className="mt-1 text-sm">He’s coming back from the kitchen.</p>
            </div>
          ) : dinePhase === "check" ? (
            <div className="panel rounded-xl px-4 py-3">
              <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pell</p>
              <p className="font-display mt-1 text-lg">{ashPays() ? "Ash already covered it." : "Want your check yet?"}</p>
              <div className="mt-3 flex gap-2">
                {ashPays() ? (
                  <Button
                    size="sm"
                    variant="accent"
                    onClick={() => {
                      if (!live.dine) return;
                      live.dine.bill = 0;
                      live.dine.phase = "pay";
                      live.dine.t = 0;
                      live.talking = false;
                      live.hint = "Ash: Don’t worry. I’ve got it.";
                      sfx.ok();
                    }}
                  >
                    Thanks
                  </Button>
                ) : (
                  <>
                <Button
                  size="sm"
                  variant="accent"
                  onClick={() => {
                    if (!live.dine) return;
                    live.dine.phase = "sign";
                    live.talking = true;
                    sfx.ok();
                  }}
                >
                  Yes
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (!live.dine) return;
                    live.dine.phase = "eat";
                    live.dine.checkT = 0;
                    live.dine.askedCheck = true;
                    live.talking = false;
                    live.hint = "Pell will ask again in a bit.";
                    sfx.ok();
                  }}
                >
                  No
                </Button>
                  </>
                )}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
      {menuOpen && dinePhase === "order" && !doorQuiz ? (
        <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/55 px-4">
          <div className="w-[min(94vw,28rem)] rounded-sm border-4 border-[#5a3d24] bg-[#f4ead2] px-6 py-5 text-[#2a2018] shadow-2xl">
            <p className="text-center text-[11px] tracking-[0.28em] text-[#8a5a28] uppercase">Pell’s table · menu</p>
            <p className="font-display mt-1 text-center text-3xl">Open menu</p>
            <p className="mt-3 text-sm">Mains</p>
            <div className="mt-2 flex flex-col gap-2">
              <Button
                size="sm"
                variant="outline"
                className="justify-between border-[#5a3d24] text-[#2a2018]"
                onClick={() => {
                  if (!live.dine) return;
                  const g = useGame.getState();
                  if (!ashPays() && (g.coins ?? 0) < 24) {
                    sfx.miss();
                    live.hint = "Not enough glimmers for steak.";
                    return;
                  }
                  live.dine.food = "steak";
                  live.dine.side = sidePick ?? "fries";
                  live.dine.bill = ashPays() ? 0 : 24 + 4;
                  live.dine.phase = "kitchen";
                  live.dine.t = 0;
                  live.menuOpen = false;
                  live.talking = false;
                  sfx.ok();
                  live.hint = "Pell goes to the kitchen.";
                }}
              >
                <span>Hill steak</span>
                <span>24 · 3 hearts</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="justify-between border-[#5a3d24] text-[#2a2018]"
                onClick={() => {
                  if (!live.dine) return;
                  const g = useGame.getState();
                  if (!ashPays() && (g.coins ?? 0) < 16) {
                    sfx.miss();
                    live.hint = "Not enough glimmers for eggs.";
                    return;
                  }
                  live.dine.food = "eggs";
                  live.dine.side = sidePick ?? "toast";
                  live.dine.bill = ashPays() ? 0 : 16 + 4;
                  live.dine.phase = "kitchen";
                  live.dine.t = 0;
                  live.menuOpen = false;
                  live.talking = false;
                  sfx.ok();
                  live.hint = "Pell goes to the kitchen.";
                }}
              >
                <span>Pan eggs</span>
                <span>16 · 2 hearts</span>
              </Button>
            </div>
            <p className="mt-4 text-sm">Side</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["fries", "greens", "toast"] as const).map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={sidePick === s ? "accent" : "outline"}
                  className={sidePick === s ? "" : "border-[#5a3d24] text-[#2a2018]"}
                  onClick={() => setSidePick(s)}
                >
                  {s === "fries" ? "Fries" : s === "greens" ? "Garden greens" : "Toast"}
                </Button>
              ))}
            </div>
            <p className="mt-4 text-center text-[11px] text-[#6a4a28]">Pick a side, then a main.</p>
          </div>
        </div>
      ) : null}
      {dinePhase === "sign" && live.dine ? (
        <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/55 px-4">
          <div className="w-[min(94vw,28rem)] rounded-sm border-4 border-[#5a3d24] bg-[#f4ead2] px-5 py-4 text-[#2a2018] shadow-2xl">
            <p className="text-center text-[11px] tracking-[0.28em] text-[#8a5a28] uppercase">The check</p>
            <p className="font-display mt-1 text-center text-2xl">Scribble your name</p>
            <p className="mt-1 text-center text-sm">
              {ashPays() ? "Ash is paying. Just sign." : `Then Continue. Pell takes ${live.dine.bill} glimmers.`}
            </p>
            <canvas
              ref={signRef}
              width={640}
              height={220}
              className="mt-3 w-full touch-none rounded-sm border-2 border-[#5a3d24] bg-white"
              onPointerDown={(e) => {
                signDraw.current = true;
                const c = signRef.current;
                if (!c) return;
                const r = c.getBoundingClientRect();
                const g = c.getContext("2d")!;
                g.strokeStyle = "#1a1410";
                g.lineWidth = 3;
                g.lineCap = "round";
                g.beginPath();
                g.moveTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height);
              }}
              onPointerMove={(e) => {
                if (!signDraw.current) return;
                const c = signRef.current;
                if (!c) return;
                const r = c.getBoundingClientRect();
                const g = c.getContext("2d")!;
                g.lineTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height);
                g.stroke();
              }}
              onPointerUp={() => {
                signDraw.current = false;
              }}
            />
            <Button
              className="mt-4 w-full"
              variant="accent"
              onClick={() => {
                if (!live.dine) return;
                if (ashPays()) {
                  live.dine.bill = 0;
                  live.dine.phase = "pay";
                  live.dine.t = 0;
                  live.talking = false;
                  live.hint = "Ash: Don’t worry. I’ve got it.";
                  sfx.ok();
                  return;
                }
                const cost = live.dine.bill || 20;
                const g = useGame.getState();
                if ((g.coins ?? 0) < cost) {
                  sfx.miss();
                  live.hint = "Not enough glimmers.";
                  return;
                }
                useGame.setState({ coins: (g.coins ?? 0) - cost });
                live.dine.phase = "pay";
                live.dine.t = 0;
                live.talking = false;
                live.hint = "Thank you. Come back soon.";
                sfx.ok();
              }}
            >
              Continue
            </Button>
          </div>
        </div>
      ) : null}
      {live.dine?.chatWait && live.dine.chatWho && !doorQuiz ? (
        <div className="pointer-events-auto sheet-lift absolute left-1/2 z-40 w-[min(94vw,26rem)] -translate-x-1/2">
          <div className="panel rounded-xl px-4 py-3">
            <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">{npcById(live.dine.chatWho)?.name ?? "Friend"}</p>
            <p className="font-display mt-1 text-lg">{live.dine.chatLine}</p>
            {chatBack ? <p className="mt-2 text-sm text-[#e8d48a]">{chatBack}</p> : null}
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const d = live.dine;
                if (!d || !d.chatWho) return;
                const text = chatDraft.trim();
                if (!text) return;
                const who = npcById(d.chatWho)?.name ?? "Friend";
                const said = d.chatLine;
                setChatDraft("");
                if (/cobb|night|carrot/i.test(said)) {
                  d.laughT = 3.2;
                  sfx.ok();
                }
                void writeTableTalk({ data: { from: who, name: useGame.getState().heroName || "Scholar", said, reply: text } })
                  .then((res) => {
                    const line = res.ok ? res.line : "Ha. You heard that.";
                    setChatBack(line);
                    if (/ha|laugh|cobb|night/i.test(line)) {
                      if (live.dine) live.dine.laughT = 3.4;
                    }
                  })
                  .catch(() => {
                    setChatBack("Ha. You heard that.");
                  })
                  .finally(() => {
                    window.setTimeout(() => {
                      if (!live.dine) return;
                      live.dine.chatWait = false;
                      live.dine.chatT = 0;
                      live.dine.chatI += 1;
                      live.dine.chatWho = null;
                      live.dine.chatLine = "";
                      live.talking = false;
                      setChatBack("");
                    }, 2200);
                  });
              }}
            >
              <input
                value={chatDraft}
                onChange={(ev) => setChatDraft(ev.target.value)}
                placeholder="Type what you say…"
                className="min-h-12 flex-1 rounded-md border border-white/20 bg-[#1a1410] px-3 text-base text-[#efe6d4] outline-none"
              />
              <Button type="submit" size="sm" variant="accent">
                Say
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (!live.dine) return;
                  live.dine.chatWait = false;
                  live.dine.chatT = 0;
                  live.dine.chatI += 1;
                  live.dine.chatWho = null;
                  live.dine.chatLine = "";
                  live.talking = false;
                  setChatBack("");
                  setChatDraft("");
                }}
              >
                Later
              </Button>
            </form>
          </div>
        </div>
      ) : null}
      {cookOpen && nearCook >= 0 && !talkId && !doorQuiz ? <CookPanel onClose={() => (live.cookOpen = false)} /> : null}
      {eatery && !dinePhase && !talkId && !doorQuiz ? (
        <div className="pointer-events-auto sheet-lift absolute left-1/2 z-30 w-[min(92vw,22rem)] -translate-x-1/2">
          <div className="panel rounded-xl px-4 py-3">
            <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pell’s table</p>
            <p className="mt-1 text-sm text-muted">Sit if you want. The board is the menu.</p>
            <div className="mt-3 flex flex-col gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (eatMeal("sandwich")) sfx.heal();
                  else sfx.miss();
                }}
              >
                Sandwich · 10 · 1 heart
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (eatMeal("stew")) sfx.heal();
                  else sfx.miss();
                }}
              >
                Stew · 18 · 2 hearts
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={(fish ?? 0) < 1}
                onClick={() => {
                  if (eatMeal("fish")) sfx.heal();
                  else sfx.miss();
                }}
              >
                Your fish, raw · {fish ?? 0}
              </Button>
              <Button
                size="sm"
                variant="accent"
                disabled={(cooked ?? 0) < 1}
                onClick={() => {
                  if (eatMeal("cooked")) sfx.heal();
                  else sfx.miss();
                }}
              >
                Your cooked fish · {cooked ?? 0} · 2 hearts
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {stall && !shop && !talkId && !doorQuiz ? (
        <div className="pointer-events-auto sheet-lift absolute left-1/2 z-30 w-[min(92vw,22rem)] -translate-x-1/2">
          <div className="panel rounded-xl px-4 py-3">
            <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Pax’s pack stall</p>
            <p className="mt-1 text-sm text-muted">He buys what you gather and sells it on. One, or all.</p>
            <p className="mt-1 text-[11px] text-[#c8b090]">
              Wallet {coins}/{coinsMax ?? 100}
            </p>
            <div className="mt-3 flex flex-col gap-1.5">
              {(
                [
                  ["apple", "Apples", apples ?? 0, 3],
                  ["mushroom", "Mushrooms", mushrooms ?? 0, 4],
                  ["wood", "Wood Bundles", wood ?? 0, 8], // Run 451: a bundle of three logs sells for 8
                  ["fish", "Fish", fish ?? 0, 8],
                  ["cooked", "Cooked fish", cooked ?? 0, 14],
                  ["seeds", "Seeds", seeds ?? 0, 2],
                ] as const
              ).map(([kind, label, n, price]) => (
                <div key={kind} className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 justify-between"
                    disabled={n < 1}
                    onClick={() => {
                      if (sellGood(kind) > 0) sfx.buy();
                      else sfx.miss();
                    }}
                  >
                    <span>{label}</span>
                    <span className="text-[#e8d48a]">
                      {n} · {price} each
                    </span>
                  </Button>
                  <Button
                    size="sm"
                    variant="accent"
                    disabled={n < 2}
                    onClick={() => {
                      if (sellGood(kind, true) > 0) sfx.buy();
                      else sfx.miss();
                    }}
                  >
                    All
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
      {song ? (
        <div className="pointer-events-none absolute top-28 left-3 z-40 max-w-[11.5rem]">
          <div className="panel rounded-xl px-3 py-2 text-left">
            <p className="text-[11px] tracking-[0.18em] text-[#e8d48a] uppercase">Harp</p>
            <p className="font-display mt-1 text-xl tracking-[0.18em]">
              {tune ? tune.split("").join(" ") : "· · ·"}
            </p>
            {songOk ? (
              <p className="font-display mt-2 text-base text-[#e8d48a]">You played {songOk}!</p>
            ) : (
              <p className="mt-1 text-[11px] text-muted">{padUi ? "Tap the notes · Song away" : "A S D F G H · O away"}</p>
            )}
            {(songs ?? []).length > 0 ? (
              <p className="mt-2 text-[11px] text-white/70">
                {SONGS.filter((s) => (songs ?? []).includes(s.id))
                  .slice(0, 4)
                  .map((s) => `${s.name}: ${s.notes.split("").join(" ")}`)
                  .join(" · ")}
              </p>
            ) : (
              <p className="mt-2 text-[11px] text-muted">No songs yet</p>
            )}
          </div>
        </div>
      ) : null}
      <SongStaff /* Run 148 SONG_LESSON */ />
      {got && GETS[got] ? (
        <div className="dialog-box get-card pointer-events-none" /* Run 148 GET_CARD */>
          <p className="text-[11px] tracking-[0.22em] text-[#e8d48a] uppercase">Item</p>
          <p className="font-display mt-2 text-2xl leading-snug">{GETS[got].title}</p>
          <p className="mt-2 text-sm text-muted">{padHint(GETS[got].blurb)}</p>
        </div>
      ) : null}
      {mailSend ? (
        <div className="dialog-box">
          <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Send a letter</p>
          <p className="font-display mt-1 mb-3 text-lg">Who gets it?</p>
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {WRITE_TO.filter((p) => (metNpcs ?? []).includes(p.id) || p.id === "mira").map((p) => (
              <button
                key={p.id}
                type="button"
                className="block w-full rounded-md px-3 py-2 text-left text-[#efe6d4] hover:bg-white/15"
                onClick={() => {
                  setComposeTo(p.id);
                  setDraft("");
                  setWriteBack("compose");
                  setMailSend(false);
                  live.mailSend = false;
                  live.talking = true;
                  sfx.select();
                }}
              >
                {p.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="mt-3 text-[11px] text-muted"
            onClick={() => {
              live.mailSend = false;
              live.talking = false;
              setMailSend(false);
            }}
          >
            Close
          </button>
        </div>
      ) : writeBack === "ask" ? (
        <div className="dialog-box">
          <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Letter</p>
          <p className="font-display mt-2 text-lg leading-snug">Write back?</p>
          <div className="mt-4 space-y-1">
            <button
              type="button"
              className={`block w-full rounded-md px-3 py-2 text-left ${againYes ? "bg-white/15 text-[#e8d48a]" : "text-fg/80"}`}
              onClick={() => {
                setAgainYes(true);
                sfx.select();
                setWriteBack("compose");
                setDraft("");
              }}
            >
              {againYes ? "▸ " : "   "}Yes
            </button>
            <button
              type="button"
              className={`block w-full rounded-md px-3 py-2 text-left ${!againYes ? "bg-white/15 text-[#e8d48a]" : "text-fg/80"}`}
              onClick={() => {
                setAgainYes(false);
                sfx.select();
                endTalk();
              }}
            >
              {!againYes ? "▸ " : "   "}No
            </button>
          </div>
          <p className="mt-3 text-[11px] text-muted">{padUi ? "Tap Yes or No" : "W / S or up / down · A or Space to pick"}</p>
        </div>
      ) : writeBack === "compose" ? (
        <div className="dialog-box">
          <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Write back</p>
          <p className="font-display mt-1 mb-2 text-lg">
            To {WRITE_TO.find((p) => p.id === composeTo)?.name ?? letter?.from ?? "them"}
          </p>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={4}
            maxLength={180}
            autoFocus
            placeholder="Type what you want to send…"
            className="w-full resize-none rounded-md border border-white/20 bg-[#1a1410] px-3 py-2 text-base text-[#efe6d4] outline-none"
          />
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="rounded-md bg-white/15 px-4 py-2 text-[#e8d48a]"
              onClick={() => {
                const to = composeTo ?? npcIdFromName(letter?.from ?? "");
                if (!to || !draft.trim()) {
                  sfx.miss();
                  return;
                }
                useGame.getState().sendMail(to, draft.trim());
                setWriteBack(null);
                setDraft("");
                endTalk();
              }}
            >
              Send
            </button>
            <button
              type="button"
              className="rounded-md px-4 py-2 text-[11px] text-muted"
              onClick={() => endTalk()}
            >
              Never mind
            </button>
          </div>
        </div>
      ) : askAgain ? (
        <div className="dialog-box">
          <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Talk</p>
          <p className="font-display mt-2 text-lg leading-snug">Do you want to hear this again?</p>
          <div className="mt-4 space-y-1">
            <button
              type="button"
              className={`block w-full rounded-md px-3 py-2 text-left ${againYes ? "bg-white/15 text-[#e8d48a]" : "text-fg/80"}`}
              onClick={() => {
                setAgainYes(true);
                sfx.select();
                setPage(0);
                setAskAgain(false);
              }}
            >
              {againYes ? "▸ " : "   "}Yes
            </button>
            <button
              type="button"
              className={`block w-full rounded-md px-3 py-2 text-left ${!againYes ? "bg-white/15 text-[#e8d48a]" : "text-fg/80"}`}
              onClick={() => {
                setAgainYes(false);
                sfx.select();
                endTalk();
              }}
            >
              {!againYes ? "▸ " : "   "}No
            </button>
          </div>
          <p className="mt-3 text-[13px] text-muted">{padUi ? "Tap Yes or No" : "W / S or up / down · A or Space to pick"}</p>
        </div>
      ) : line && signBlur ? (
        <div data-sign-blur={talkId ?? ""} className="dialog-box" style={{ background: "#000", color: "#fff", borderColor: "#1a1a1a" }}>
          <p className="text-base font-semibold tracking-[0.14em] text-[#e8d48a] uppercase">{line.speaker}</p>
          <p aria-hidden className="mt-2 text-lg leading-snug text-white select-none" style={{ filter: "blur(7px)" }}>
            {line.text}
          </p>
          <p className="mt-3 text-base text-white/80">The words are blurry. Solve one problem to read it.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="min-h-12 rounded-lg bg-[#3d8b4a] px-5 text-base font-semibold text-white" onClick={askSign}>
              Solve to read
            </button>
            <button type="button" className="min-h-12 rounded-lg bg-white/15 px-5 text-base font-semibold text-white" onClick={() => endTalk()}>
              Walk away
            </button>
          </div>
        </div>
      ) : line?.picks?.length ? (
        <div
          className="dialog-box"
          style={{ background: "#000", color: "#fff", borderColor: "#1a1a1a" }}
          // Run 77: a tap on a pick line that is still typing finishes it, like the plain-line box.
          onClick={lineDone ? undefined : () => setTypedN(Math.max(line.text.length, rawLine?.text.length ?? 0))}
        >
          <p className="text-base font-semibold tracking-[0.14em] text-[#e8d48a] uppercase">{line.speaker}</p>
          <p className="mt-2 text-lg leading-snug text-white">{line.text.slice(0, typedN)}</p>
          {lineDone ? (
          <div className={line.picks.length > 3 ? "mt-2 space-y-0.5" : "mt-3 space-y-1"}>
            {line.picks.map((p, i) => (
              <button
                key={`${p.label}-${i}`}
                type="button"
                className={`block w-full rounded-md px-3 text-left text-white ${line.picks!.length > 3 ? "min-h-11 py-1.5 text-[15px] leading-tight" : "min-h-11 py-2"} ${pickI === i ? "bg-white/15" : ""}`}
                onClick={() => choosePick(p)}
              >
                {pickI === i ? "▸ " : "   "}
                {p.label}
              </button>
            ))}
            <p className="mt-3 text-[13px] text-white/50">{padUi ? "Tap an answer" : `W / S or 1-${Math.min(4, line.picks.length)} · A or Space to pick`}</p>
          </div>
          ) : <span className="mt-2 block h-7" />}
        </div>
      ) : line ? (
        <button type="button" className="dialog-box" style={{ background: "#000", color: "#fff", borderColor: "#1a1a1a" }} onClick={advanceTalk}>
          <p className="text-base font-semibold tracking-[0.14em] text-[#e8d48a] uppercase">{line.speaker}</p>
          <p className="mt-2 text-lg leading-snug text-white">{line.text.slice(0, typedN)}</p>
          {lineDone ? <span className="mt-2 block text-center text-lg text-[#3d9dff]">▼</span> : <span className="mt-2 block h-7" />}
        </button>
      ) : null}
      {skip ? (
        <div className="pointer-events-auto absolute inset-x-0 bottom-8 z-40 flex justify-center px-4">
          <div className="dialog-box w-full max-w-md">
            <p className="text-[13px] tracking-[0.16em] text-[#e8d48a] uppercase">Skip · Tess</p>
            <p className="font-display mt-1 text-lg">Tap when the pebble is in the green. {skip.hits}/3</p>
            <div className="relative mt-3 h-4 overflow-hidden rounded-full bg-[#2a2018]">
              <span className="absolute top-0 h-full bg-[#3d8a32]" style={{ left: "40%", width: "20%" }} />
              <span
                className="absolute top-[-2px] h-5 w-2 rounded-sm bg-[#efe6d4]"
                style={{ left: `${((Math.sin(skip.t * 4.4) + 1) / 2) * 100}%`, transform: "translateX(-50%)" }}
              />
            </div>
            <button
              type="button"
              className="mt-4 min-h-12 w-full rounded-md bg-[#c9a227] text-lg font-semibold text-[#1a1410]"
              onClick={() => {
                const pos = (Math.sin(skip.t * 4.4) + 1) / 2;
                const green = pos > 0.4 && pos < 0.6;
                if (green) {
                  const hits = skip.hits + 1;
                  sfx.ok();
                  if (hits >= 3) {
                    const g = useGame.getState();
                    // Brief 20 phase 6: the Bomb Bag is the Fire Temple's prize now; Tess pays rupees.
                    if ((g.quests?.tessSkip ?? 0) < 2) {
                      g.addCoins(20);
                      g.setQuest("tessSkip", 2);
                      revealItem("coin");
                      setWhisper("Twenty glimmers! Tess cheers. Play again any time.");
                    } else {
                      g.addCoins(12);
                      revealItem("coin");
                      live.hint = "Twelve glimmers. Tess cheers.";
                    }
                    live.skipGame = false;
                    live.paused = false;
                    setSkip(null);
                    return;
                  }
                  setSkip({ t: skip.t, hits, flash: "ok" });
                } else {
                  sfx.miss();
                  live.hint = "Missed. Tess laughs.";
                  live.skipGame = false;
                  live.paused = false;
                  setSkip(null);
                }
              }}
            >
              Skip
            </button>
            <button
              type="button"
              className="mt-2 text-sm text-muted"
              onClick={() => {
                live.skipGame = false;
                live.paused = false;
                setSkip(null);
              }}
            >
              Stop
            </button>
          </div>
        </div>
      ) : null}
      <FightOverlay />
      <KneeBallHud hidden={Boolean(pack || cineKind === "story" || cineKind === "teleport" || cineKind === "mold")} />
      <TouchPad hidden={Boolean(coach || pack || talkId || dinePhase || mailSend || got || nameHorse || skip || cineKind === "teleport")} mapLift={mapOn && !kneePlaying ? mapSize + 12 : 0} />
      <DevPanel />
      {/* Run 158 NO_CHEATS (Payton: "no cheats at bottom"): the cheat button and panel only exist in dev builds or
          with ?dev=1 in the address; the live game shows nothing there. */}
      {DEV_UI ? (
      <div
        className="pointer-events-auto absolute bottom-3 left-3 z-[70]"
        onWheel={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {cheats ? (
          <div className="mb-2 flex max-h-[68vh] w-52 flex-col overflow-hidden rounded-md border border-[#3aa0ff] bg-black text-white">
            <p className="shrink-0 px-2 pt-2 text-[10px] tracking-[0.16em] text-[#6ad0e8] uppercase">Cheats</p>
            <div className="overflow-y-auto px-2 pb-2">
              <button type="button" className="talk-pick" onClick={() => { useGame.getState().enterWorld("meadow"); live.house = null; live.warpTo = { x: HERO_HOME_SPAWN.x, z: HERO_HOME_SPAWN.z }; live.yaw = HERO_HOME_SPAWN.yaw; }}>
                Home
              </button>
              <button type="button" className="talk-pick" onClick={() => {
                const g = useGame.getState();
                const dead = (g.defeated.vault ?? []).filter((id) => id !== "vault-warden");
                useGame.setState({ defeated: { ...g.defeated, vault: dead } });
                g.enterWorld("vault");
                g.grantSword();
                live.hasSword = true;
                live.rookFight = false;
                live.house = null;
                live.day = dayFromHour(11);
                live.bossTitle = "The Fallen King";
                live.bossTitleT = 4;
                live.warpTo = { x: 0, z: roomZ(12) + 10 };
              }}>
                King fight
              </button>
              <button type="button" className="talk-pick" onClick={() => { const on = !live.cheatFast; live.cheatFast = on; setFastOn(on); }}>
                {fastOn ? "Super speed on" : "Super speed"}
              </button>
              <button type="button" className="talk-pick" onClick={() => { const on = !live.cheatFly; live.cheatFly = on; setFlyOn(on); }}>
                {flyOn ? "Fly on — hold Space" : "Fly — hold Space"}
              </button>
              <button type="button" className="talk-pick" onClick={() => {
                const g = useGame.getState();
                useGame.setState({ hp: fillRed(g.hp, playerMaxHp(g.xp, g.outfit, g.heartsExtra ?? 0)) });
                sfx.ok();
              }}>
                Full hearts
              </button>
              <button type="button" className="talk-pick" onClick={() => { useGame.getState().addCoins(500); sfx.ok(); }}>
                500 glimmers
              </button>
              <button type="button" className="talk-pick" onClick={() => { useGame.getState().grantSword(); live.hasSword = true; sfx.ok(); }}>
                Get the sword
              </button>
              <p className="mt-3 text-[10px] tracking-[0.16em] text-[#e8d48a] uppercase">Dungeons</p>
              {CHEAT_PLACES.map((id) => (
                <button key={id} type="button" className="talk-pick" onClick={() => cheatTo(id)}>
                  {WORLD_META[id].name}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {/* Run 21: hidden while a math sheet is open; at z-70 it sat on the tray's Wipe button. */}
        {doorQuiz || combat?.phase === "solve" ? null : (
          <button type="button" className="rounded-md bg-black px-3 py-1 text-xs text-white" onClick={() => setCheats((v) => !v)}>
            Cheats
          </button>
        )}
      </div>
      ) : null}
      <CharViewer />
      <SaveIndicator />
      <CoordsHud />
    </div>
  );
}

/** One stamina carrot: a dim outline plus an orange body clipped to `fill` (0..1) from the left. */
function Carrot({ fill, tired }: { fill: number; tired: boolean }) {
  const id = useId();
  return (
    <svg width="18" height="22" viewBox="0 0 18 22" aria-hidden>
      <defs>
        <clipPath id={id}>
          <rect x="0" y="0" width={18 * fill} height="22" />
        </clipPath>
      </defs>
      <path d="M7 2 L9 6 L11 1 L11.5 6 L14 3 L12 7 Z" fill={fill > 0 ? "#5aa83a" : "#3a4a30"} />
      <path d="M5 7 Q9 5 13 7 L9.5 21 Q9 22 8.5 21 Z" fill="#3a2a1c" stroke="#7a5a3a" strokeWidth="0.8" />
      <g clipPath={`url(#${id})`}>
        <path d="M5 7 Q9 5 13 7 L9.5 21 Q9 22 8.5 21 Z" fill={tired ? "#9a6a48" : "#f08a2a"} />
        <path d="M6.5 10 L9 10.5 M7.5 14 L9.5 14.4" stroke="#b85a18" strokeWidth="0.8" />
      </g>
    </svg>
  );
}
