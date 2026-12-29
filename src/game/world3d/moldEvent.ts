/**
 * NUM-196 MOLD EVENT: the dark purple build-up before Malverak's mold scene, the schedule that decides when it
 * comes (first showing and repeats), the camp drop-in afterwards, and the Settings replay request.
 * Rules live in moldCine.ts. Everything here is pooled: nothing is allocated per frame.
 */
import { live } from "./live";
import { useGame } from "../store";
import { loadClip, playClipHandle } from "../audio";
import { heroFree } from "./StoryCine";
import { onSurface } from "./realms";
import { soldierRegistry } from "./VillagerReact";
import { makeSoldier } from "./soldiers/soldierBrain";
import { soldiersOn } from "./soldiers/Soldiers";
import {
  MOLD_BUILD_S, MOLD_DUE, MOLD_PLAY, MOLD_QUEST, MOLD_RETURN_S, MOLD_WATCHED, moldBuildU, moldEventDue, moldKingBeaten, moldNextDue,
} from "./moldCine";

type Handle = ReturnType<typeof playClipHandle>;

export const moldEvent = {
  /** idle -> build (purple build-up) -> scene -> back (light returning) */
  phase: "idle" as "idle" | "build" | "scene" | "back",
  /** Build-up clock, seconds. */
  buildT: 0,
  /** Seconds the hero has been busy during the build-up. */
  busyT: 0,
  /** Current darkness / purple strength 0..1 (read by the visuals). */
  mood: 0,
  kind: "first" as "first" | "repeat" | "replay",
  /** The running scene is a short repeat. */
  short: false,
  /** The scene was cut off by death, a load or leaving the world (no soldier return, no save writes). */
  aborted: false,
  /** Wall clock for the wisps (seconds, wraps). */
  clock: 0,
  /** Free outdoor seconds this session, for the first showing. */
  firstFree: 0,
  /** A scene already played this session (first, repeat or replay). */
  sessionShown: false,
  /** Unsaved outdoor seconds not yet written to the save. */
  unsaved: 0,
  /** Settings asked to watch the scene. */
  replayWanted: false,
  sounds: [] as Handle[],
};

/** Knee ball (NUM-186) shows its HUD only while a match is played. */
function kneeBallPlaying() {
  return typeof document !== "undefined" && Boolean(document.querySelector('[data-testid="knee-ball-hud"]'));
}

/** Outdoors on the surface, not in a house or temple. */
export function moldOutdoors(): boolean {
  return onSurface() && !live.house && !live.dungeon && useGame.getState().screen === "overworld";
}

/** Busy: fight, talk, math, menu, house, temple, knee ball, maze run, swimming, gliding, climbing, riding, cutscene. */
export function moldBusy(): boolean {
  if (!heroFree()) return true;
  if (!moldOutdoors()) return true;
  if (live.storyOff || live.storybook) return true;
  if (live.menuOpen || live.gliding || live.mounted || live.cornMazeActive) return true;
  if (live.shopDoor || live.ocarina || live.charView || live.raftRide) return true;
  if (kneeBallPlaying()) return true;
  return false;
}

function quests() {
  return useGame.getState().quests ?? {};
}

function writeQuests(patch: Record<string, number>) {
  useGame.setState({ quests: { ...quests(), ...patch } });
}

function flushPlay() {
  if (moldEvent.unsaved <= 0) return;
  const q = quests();
  const play = (q[MOLD_PLAY] ?? 0) + moldEvent.unsaved;
  moldEvent.unsaved = 0;
  const patch: Record<string, number> = { [MOLD_PLAY]: play };
  if (!((q[MOLD_DUE] ?? 0) > 0)) patch[MOLD_DUE] = moldNextDue(play, Math.random());
  writeQuests(patch);
}

function startSounds() {
  stopSounds(0.1);
  try { moldEvent.sounds.push(playClipHandle("wind-2", 0.55, 0.8, true)); } catch { /* silence */ }
  try { moldEvent.sounds.push(playClipHandle("quake-rumble", 0.35, 0.6, true)); } catch { /* silence */ }
  void loadClip("wind-2");
}
function stopSounds(fade: number) {
  for (const h of moldEvent.sounds.splice(0)) {
    try { h.stop(fade); } catch { /* ended */ }
  }
}

function beginBuild(kind: "first" | "repeat" | "replay") {
  moldEvent.phase = "build";
  moldEvent.kind = kind;
  moldEvent.aborted = false;
  moldEvent.buildT = 0;
  moldEvent.busyT = 0;
  startSounds();
}

/** Settings: "Watch Malverak's scene". Starts the full scene as soon as the hero is free. */
export function requestMoldReplay() {
  moldEvent.replayWanted = true;
}

/** QA / tests: read the event state without touching it. */
export function moldEventState() {
  return moldEvent;
}

let startScene: (short: boolean) => boolean = () => false;
let scenePlaying: () => boolean = () => false;

/** The scene was cut off (death, load, leaving the world, a new busy state): no soldier return, no save writes. */
export function abortMoldScene() {
  moldEvent.aborted = true;
}

/** Leaving the world or loading a save: drop any build-up or light return and the session counters. */
export function resetMoldEvent(session = true) {
  const e = moldEvent;
  if (e.phase === "build" || e.phase === "back") e.phase = "idle";
  e.mood = 0;
  e.buildT = 0;
  e.busyT = 0;
  e.replayWanted = false;
  e.unsaved = 0;
  pending.length = 0;
  stopSounds(0.3);
  if (session) {
    e.sessionShown = false;
    e.firstFree = 0;
  }
}

/** MoldCine registers how to start its scene. */
export function bindMoldScene(start: (short: boolean) => boolean, playing: () => boolean) {
  startScene = start;
  scenePlaying = playing;
}

/**
 * Advance the event. Called every frame by MoldCine while its scene is not playing.
 * Returns nothing; starts the scene through the bound starter.
 */
export function stepMoldEvent(dt: number) {
  const e = moldEvent;
  const g = useGame.getState();
  const q = g.quests ?? {};

  stepPendingRestores();

  if (e.phase === "scene") {
    if (scenePlaying()) return;
    // scene finished (or was skipped)
    e.sessionShown = true;
    if (e.aborted) {
      e.aborted = false;
      e.phase = "back";
      stopSounds(0.6);
      return;
    }
    restoreCamps();
    const play = (q[MOLD_PLAY] ?? 0) + e.unsaved;
    e.unsaved = 0;
    writeQuests({ [MOLD_WATCHED]: 1, [MOLD_QUEST]: 1, [MOLD_PLAY]: play, [MOLD_DUE]: moldNextDue(play, Math.random()) });
    e.phase = "back";
    stopSounds(1.2);
    return;
  }

  if (e.phase === "back") {
    e.mood = Math.max(0, e.mood - dt / MOLD_RETURN_S);
    if (e.mood <= 0) e.phase = "idle";
    return;
  }

  if (g.screen !== "overworld") {
    if (e.phase !== "idle" || e.mood > 0) resetMoldEvent(false);
    return;
  }
  const outdoors = moldOutdoors();
  const busy = moldBusy();

  if (e.phase === "build") {
    if (busy) {
      e.busyT += dt;
      if (e.busyT > 3) {
        // fade out cleanly and try again later
        e.mood = Math.max(0, e.mood - dt / 1.5);
        if (e.mood <= 0) {
          e.phase = "idle";
          stopSounds(0.5);
        }
      }
      return;
    }
    e.busyT = 0;
    e.buildT += dt;
    e.mood = moldBuildU(e.buildT);
    if (e.buildT >= MOLD_BUILD_S) {
      if (startScene(e.kind === "repeat")) {
        e.phase = "scene";
        e.short = e.kind === "repeat";
        e.mood = 1;
        stopSounds(0.8);
      }
    }
    return;
  }

  // idle
  if (e.mood > 0) e.mood = Math.max(0, e.mood - dt / 1.5);
  if (outdoors && g.hp > 0) {
    e.unsaved += dt;
    if (e.unsaved >= 15) flushPlay();
  }
  if (e.replayWanted && !busy && !live.cine) {
    e.replayWanted = false;
    // Settings replay: same darkness and purple smoke first, full-length scene.
    beginBuild("replay");
    return;
  }
  if (busy) return;
  if (!moldHasWatchedSafe(q)) e.firstFree += dt;
  const due = moldEventDue({ quests: q, introSeen: (q.sc_intro ?? 0) >= 1, sessionShown: e.sessionShown, firstFree: e.firstFree });
  if (due) beginBuild(due);
}

function moldHasWatchedSafe(q: Record<string, number>) {
  return (q[MOLD_WATCHED] ?? 0) >= 1 || moldKingBeaten(q);
}

// ------------------------------------------------------------------ camps

type UnitLike = { s: { st: string; seatX: number; seatZ: number; knockY: number; ky: number; id: string }; goneT: number; seed: number };
type CampLike = { camp: { id: string; x: number; z: number }; units: UnitLike[]; active: boolean };

/** Defeated soldiers waiting for the hero to walk away from their seat. */
const pending: { camp: CampLike; i: number }[] = [];
const DEAD = new Set(["fall", "char", "crumble", "gone"]);
const SEE_R = 70;
const SAFE_R = 6;

function restoreOne(c: CampLike, i: number, drop: boolean) {
  const u = c.units[i]!;
  Object.assign(u.s, makeSoldier(c.camp as never, i, u.seed + 17));
  u.goneT = 0;
  if (drop) {
    u.s.knockY = 7;
    u.s.ky = -2;
  }
}

/** After a scene: bring defeated camp soldiers back. Only soldiers, the camp enemies active now. */
export function restoreCamps() {
  if (!soldiersOn()) return 0;
  const camps = (soldierRegistry.camps ?? []) as unknown as CampLike[];
  let n = 0;
  for (const c of camps) {
    const dc = Math.hypot(c.camp.x - live.x, c.camp.z - live.z);
    c.units.forEach((u, i) => {
      if (!DEAD.has(u.s.st)) return;
      const ds = Math.hypot(u.s.seatX - live.x, u.s.seatZ - live.z);
      if (ds < SAFE_R) {
        pending.push({ camp: c, i });
        return;
      }
      restoreOne(c, i, dc < SEE_R);
      n++;
    });
  }
  return n;
}

/** Retry deferred restores once the hero is away from the seat. */
export function stepPendingRestores() {
  for (let k = pending.length - 1; k >= 0; k--) {
    const p = pending[k]!;
    const u = p.camp.units[p.i];
    if (!u || !DEAD.has(u.s.st)) { pending.splice(k, 1); continue; }
    if (Math.hypot(u.s.seatX - live.x, u.s.seatZ - live.z) < SAFE_R) continue;
    const dc = Math.hypot(p.camp.camp.x - live.x, p.camp.camp.z - live.z);
    restoreOne(p.camp, p.i, dc < SEE_R);
    pending.splice(k, 1);
  }
}

export function moldPendingCount() {
  return pending.length;
}

export function moldFlushPlay() {
  flushPlay();
}

