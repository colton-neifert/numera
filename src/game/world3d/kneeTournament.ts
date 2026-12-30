/**
 * NUM-216 KNEE BALL TOURNAMENT: when tournaments happen on the game clock, the join window, the announcer's reach,
 * and where the players wait between tournaments. Pure (no React, no three), so node tests can load it.
 *
 * Kal (Dec 29): "there should also be like different times in the day when kneeball starts, so it shouldn't just be
 * playing the whole time. So every once in a while you should hear like trumpets and then hear a guy in a
 * [megaphone] yelling really loud saying the kneeball tournament is now starting."
 *
 * A game day is 640 real seconds. Two tournaments a day, at 9:00 and 16:30, each with a 120 real second join window.
 */
import { dayFromHour } from "./live";
import { inTown, KNEEBALL_BENCHES } from "./newTownRules";
import { toLocal, type KneeField } from "./kneeBallRules";
import type { KneeMatch } from "./kneeBallSim";

/** Real seconds in one game day (WorldCanvas: live.day += dt / 640). */
export const GAME_DAY_S = 640;

export type TournamentSlot = { id: "morning" | "afternoon"; hour: number; name: string; when: string };

/** Two tournaments per game day, on the game clock (hour 0..24). */
export const TOURNAMENTS: readonly TournamentSlot[] = [
  { id: "morning", hour: 9, name: "morning", when: "this morning" },
  { id: "afternoon", hour: 16.5, name: "afternoon", when: "this afternoon" },
];

/** The join window stays open 120 real seconds. */
export const JOIN_WINDOW_S = 120;
/** "Last call" this many real seconds before the window closes. */
export const LAST_CALL_S = 25;
/** Players walk out from the benches (and back) over about this long. */
export const WALK_OUT_S = 7;
/** Trumpets, then the announcer after this many seconds (the trumpets are about 3 s long). */
export const ANNOUNCER_DELAY_S = 3.3;
export const HEAR_RANGE_M = 250;

export function hourOf(day: number) {
  return (((day * 24 + 6) % 24) + 24) % 24;
}

/** Real seconds from one clock hour until a later one (wrapping past midnight). */
export function secondsUntilHour(fromHour: number, toHour: number) {
  let dh = toHour - fromHour;
  if (dh <= 0) dh += 24;
  return (dh / 24) * GAME_DAY_S;
}

/** Real seconds since a clock hour (0 if it is exactly that hour). */
export function secondsSinceHour(hour: number, fromHour: number) {
  let dh = hour - fromHour;
  if (dh < 0) dh += 24;
  return (dh / 24) * GAME_DAY_S;
}

/** The tournament whose join window holds this clock hour, with seconds since it started; null between windows. */
export function windowAt(day: number): { slot: TournamentSlot; since: number } | null {
  const h = hourOf(day);
  for (const t of TOURNAMENTS) {
    const since = secondsSinceHour(h, t.hour);
    if (since < JOIN_WINDOW_S) return { slot: t, since };
  }
  return null;
}

/** Which tournament start the clock crossed going from prevDay to day (forward only, less than half a day). */
export function crossedStart(prevDay: number, day: number): TournamentSlot | null {
  let adv = day - prevDay;
  if (adv < 0) adv += 1;
  if (adv <= 0 || adv > 0.5) return null;
  const prevH = hourOf(prevDay);
  for (const t of TOURNAMENTS) {
    let d = t.hour - prevH;
    if (d <= 0) d += 24;
    if (d < 24 && (d / 24) * GAME_DAY_S <= adv * GAME_DAY_S + 1e-9) return t;
  }
  return null;
}

/** The next tournament after this clock hour, and whether it is tomorrow. */
export function nextTournament(hour: number): { slot: TournamentSlot; tomorrow: boolean } {
  for (const t of TOURNAMENTS) if (t.hour > hour + 1e-6) return { slot: t, tomorrow: false };
  return { slot: TOURNAMENTS[0]!, tomorrow: true };
}

/** Plain words for the flag man between tournaments, e.g. "Come back this afternoon!" */
export function nextTournamentWords(hour: number) {
  const n = nextTournament(hour);
  if (n.tomorrow) return "Come back tomorrow morning!";
  return "Come back " + n.slot.when + "!";
}

/** 1 right at the field, fading to 0 at HEAR_RANGE_M. */
export function announcerVolume(dist: number) {
  if (!Number.isFinite(dist) || dist >= HEAR_RANGE_M) return 0;
  const k = 1 - Math.max(0, dist) / HEAR_RANGE_M;
  return Math.min(1, 0.25 + 0.75 * k);
}

export type QuietFlags = {
  talking?: boolean;
  cine?: unknown;
  flyover?: unknown;
  storybook?: unknown;
  storyOpen?: boolean;
  house?: unknown;
  dungeon?: boolean;
  cave?: boolean;
  realm?: string;
  paused?: boolean;
};

/** Never during cutscenes, talks, temples or indoors. */
export function announcerQuiet(f: QuietFlags) {
  if (f.talking) return true;
  if (f.cine || f.flyover || f.storybook || f.storyOpen) return true;
  if (f.house) return true;
  if (f.dungeon || f.cave) return true;
  if (f.realm && f.realm !== "surface") return true;
  return false;
}

/** Test kit (the Wand's "Test kit", localStorage numera.kit = "1"), read live so toggling works without a reload. */
export function kneeTestKitOn() {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem("numera.kit") === "1";
  } catch {
    return false;
  }
}

export type TourPhase = "idle" | "gather" | "open" | "closing" | "leaving";

export const tournament = {
  phase: "idle" as TourPhase,
  slot: null as TournamentSlot | null,
  prevDay: null as number | null,
  /** Walk progress 0..1 (out during gather, back during leaving). */
  walk: 0,
  /** A test kit match started outside a tournament. */
  kitMatch: false,
  /** Tournament number. */
  count: 0,
  /** Seconds until the delayed announcer plays; < 0 when nothing is waiting. */
  announcerIn: -1,
  /** A start call waiting because the hero is somewhere quiet or too far. */
  pendingCall: false,
  lastCallDone: false,
  /** Walk start positions (world), per villager index. */
  from: [] as { x: number; z: number }[],
  /** Clock when the players last walked back, so the same window does not call them out again. */
  leftAt: null as number | null,
};

function dayDiff(a: number, b: number) {
  let d = b - a;
  if (d < 0) d += 1;
  return d;
}

function sameWindowAsLeft(day: number, slot: TournamentSlot, crossed: TournamentSlot | null) {
  const at = tournament.leftAt;
  if (at == null || crossed) return false;
  const w = windowAt(at);
  return Boolean(w && w.slot === slot && dayDiff(at, day) < 0.5);
}

/** True while the join window is open (players gathering or playing). */
export function windowOpen() {
  return tournament.phase === "gather" || tournament.phase === "open";
}

/** The flag man lets you join while the window is open, or any time with the test kit. */
export function canJoinTournament(kit = kneeTestKitOn()) {
  return windowOpen() || kit;
}

export function resetTournament() {
  tournament.phase = "idle";
  tournament.slot = null;
  tournament.prevDay = null;
  tournament.walk = 0;
  tournament.kitMatch = false;
  tournament.announcerIn = -1;
  tournament.pendingCall = false;
  tournament.lastCallDone = false;
  tournament.from = [];
  tournament.leftAt = null;
  tournament.count = 0;
}

export const dayAt = dayFromHour;

/* ------------------------------------------------------------------ where players wait */

/** Bench spots in world coords, spread along the three benches (8 players). */
export function benchSpots(f?: KneeField) {
  void f;
  const out: { x: number; z: number }[] = [];
  const per = [3, 3, 2];
  KNEEBALL_BENCHES.forEach((b, i) => {
    const n = per[i] ?? 2;
    for (let k = 0; k < n; k++) out.push({ x: b.x + (k - (n - 1) / 2) * 1.0, z: b.z + 0.1 });
  });
  return out;
}

type RestMatch = KneeMatch & { resting?: boolean };

export function isResting(m: KneeMatch) {
  return Boolean((m as RestMatch).resting);
}

function setResting(m: KneeMatch, v: boolean) {
  (m as RestMatch).resting = v;
}

function villagers(m: KneeMatch) {
  return m.players.filter((p) => !p.hero);
}

function snapshot(m: KneeMatch) {
  tournament.from = villagers(m).map((p) => ({ x: p.x, z: p.z }));
}

function homeWorld(m: KneeMatch, p: KneeMatch["players"][number]) {
  const f = m.field;
  const c = Math.cos(f.rotation);
  const s = Math.sin(f.rotation);
  return { x: f.x + p.home.u * c + p.home.v * s, z: f.z - p.home.u * s + p.home.v * c };
}

function moveWalk(m: KneeMatch, to: "field" | "bench", k: number) {
  const benches = benchSpots();
  const e = k * k * (3 - 2 * k);
  villagers(m).forEach((p, i) => {
    const start = tournament.from[i] ?? { x: p.x, z: p.z };
    const end = to === "field" ? homeWorld(m, p) : benches[i % benches.length]!;
    const nx = start.x + (end.x - start.x) * e;
    const nz = start.z + (end.z - start.z) * e;
    const d = Math.hypot(nx - p.x, nz - p.z);
    if (d > 1e-4) p.yaw = Math.atan2(-(nx - p.x), -(nz - p.z));
    p.x = nx;
    p.z = nz;
    p.speed = k < 1 ? 1.2 : 0;
    p.gait += p.speed * 0.05 * 5.2;
  });
}

function parkOnBenches(m: KneeMatch) {
  const benches = benchSpots();
  villagers(m).forEach((p, i) => {
    const b = benches[i % benches.length]!;
    p.x = b.x;
    p.z = b.z;
    p.speed = 0;
    p.yaw = Math.atan2(-(m.field.x - b.x), -(m.field.z - b.z));
  });
  m.ball.x = m.field.x;
  m.ball.z = m.field.z;
}

function beginGather(m: KneeMatch, slot: TournamentSlot | null, announce: boolean) {
  tournament.phase = "gather";
  tournament.slot = slot;
  tournament.walk = 0;
  tournament.count++;
  tournament.lastCallDone = false;
  tournament.pendingCall = announce;
  tournament.announcerIn = -1;
  setResting(m, true);
  // A test kit match starts with a kick-off that puts everyone on the field: send them back to the benches first.
  if (slot == null) parkOnBenches(m);
  snapshot(m);
}

function beginLeaving(m: KneeMatch) {
  tournament.phase = "leaving";
  tournament.walk = 0;
  tournament.kitMatch = false;
  tournament.leftAt = tournament.prevDay;
  setResting(m, true);
  snapshot(m);
}

export type TourCue = "trumpets" | "announcer" | "lastcall";

/**
 * Advance the tournament with the game clock. heroBusy: the hero is in his match (it always finishes).
 * Returns sound cues for this step (the caller decides loudness and quiet places).
 */
export function stepTournament(m: KneeMatch, day: number, dt: number, heroBusy: boolean, quiet = false): TourCue[] {
  const cues: TourCue[] = [];
  // NUM-230: while the hero practises alone, the benches stay as they are (practice ends itself if a tournament starts).
  if ((m as KneeMatch & { practice?: boolean; pickup?: boolean }).practice || (m as KneeMatch & { pickup?: boolean }).pickup) {
    tournament.prevDay = day;
    return cues;
  }
  const first = tournament.prevDay == null;
  const crossed = first ? null : crossedStart(tournament.prevDay!, day);
  tournament.prevDay = day;
  const win = windowAt(day);

  if (tournament.phase === "idle") {
    if (win) {
      // A window is open: it just started, or a save was loaded inside it (then no trumpets unless it just began).
      // Not again for the window the players just walked back from.
      if (!sameWindowAsLeft(day, win.slot, crossed)) {
        beginGather(m, win.slot, Boolean(crossed) || (first && win.since < 2));
      } else if (tournament.kitMatch && heroBusy) {
        beginGather(m, win.slot, false);
      }
      if (tournament.phase === "idle") {
        if (!heroBusy) tournament.kitMatch = false;
        return cues;
      }
    } else {
      if (!isResting(m)) {
        setResting(m, true);
        parkOnBenches(m);
      }
      // Test kit match outside a tournament: players come out from the benches.
      if (tournament.kitMatch && heroBusy) beginGather(m, null, false);
      else if (!heroBusy) tournament.kitMatch = false;
      return cues;
    }
  }

  if (tournament.phase === "gather") {
    tournament.walk = Math.min(1, tournament.walk + dt / WALK_OUT_S);
    moveWalk(m, "field", tournament.walk);
    if (tournament.walk >= 1) {
      tournament.phase = "open";
      setResting(m, false);
    }
  }

  if (tournament.phase === "open" || tournament.phase === "closing") {
    const stillKit = tournament.kitMatch && heroBusy;
    if (!win && !stillKit) {
      if (heroBusy) tournament.phase = "closing";
      else beginLeaving(m);
    }
  }

  if (tournament.phase === "leaving") {
    tournament.walk = Math.min(1, tournament.walk + dt / WALK_OUT_S);
    moveWalk(m, "bench", tournament.walk);
    if (tournament.walk >= 1) {
      tournament.phase = "idle";
      tournament.slot = null;
      parkOnBenches(m);
      // The next window may already be open (test kit match ended right as one starts).
      if (win) beginGather(m, win.slot, Boolean(crossed));
    }
  }

  // Sound cues. While the hero is somewhere quiet (talking, a cutscene, indoors) a call waits until he can hear it.
  if (tournament.pendingCall && win) {
    if (!quiet) {
      cues.push("trumpets");
      tournament.pendingCall = false;
      tournament.announcerIn = ANNOUNCER_DELAY_S;
    }
  } else if (tournament.pendingCall && !win) {
    tournament.pendingCall = false;
  }
  if (tournament.announcerIn >= 0) {
    if (!win) tournament.announcerIn = -1;
    else if (!quiet) {
      tournament.announcerIn -= dt;
      if (tournament.announcerIn <= 0) {
        tournament.announcerIn = -1;
        cues.push("announcer");
      }
    }
  }
  if (win && !tournament.lastCallDone && win.since >= JOIN_WINDOW_S - LAST_CALL_S) {
    if (!quiet) {
      tournament.lastCallDone = true;
      cues.push("lastcall");
    }
  }
  if (!win) tournament.lastCallDone = false;
  return cues;
}

/** Called when the hero picks Play with the test kit outside a window. */
export function noteKitJoin() {
  if (!windowOpen()) tournament.kitMatch = true;
}

/* ------------------------------------------------------------------ countdown in New Town */

/** Only New Town shows the tournament countdown. No buttons: walk to the field and talk to the flag man. */
export function kneeTournamentNotice(x: number, z: number, day: number, playing = false): string | null {
  if (playing || !inTown(x, z)) return null;
  const win = windowAt(day);
  if (!win) return null;
  const seconds = Math.max(1, Math.ceil(JOIN_WINDOW_S - win.since));
  return "Knee ball tournament starts in " + seconds + " s";
}

export { toLocal };

/** NUM-227: pose for villagers resting or walking between the field and the benches. */
const waitingSpots = benchSpots();
export function waitingBenchPose(m: KneeMatch, p: KneeMatch["players"][number]): "sit" | "walk" | "none" {
  if (!isResting(m) || p.hero) return "none";
  const extra = m as KneeMatch & { practice?: boolean; pickup?: boolean };
  if (extra.practice || extra.pickup) return "none";
  let i = -1;
  for (const q of m.players) {
    if (q.hero) continue;
    i++;
    if (q === p) break;
  }
  const b = waitingSpots.length && i >= 0 ? waitingSpots[i % waitingSpots.length] : undefined;
  if (!b) return "none";
  const d = Math.hypot(p.x - b.x, p.z - b.z);
  if (tournament.phase === "idle") return d < 0.5 ? "sit" : "none";
  if (tournament.phase === "gather" || tournament.phase === "leaving") return d < 0.5 ? "sit" : "walk";
  return "none";
}
