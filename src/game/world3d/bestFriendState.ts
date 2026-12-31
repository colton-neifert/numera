/**
 * NUM-249: Runtime state, voice playback, cutscene overlay bridge, and dialogue act handler for Milo.
 */
import { useGame } from "../store";
import { playClip } from "../audio";
import { live } from "./live";
import { NO_BOOK } from "./storybookCine";
import {
  BATTLES_BEFORE_MOM,
  FRIEND_ACT_ACCEPT,
  FRIEND_ACT_DECLINE,
  FRIEND_CLIPS,
  FRIEND_FIGHTS_KEY,
  FRIEND_GOODBYE_SHOTS,
  FRIEND_HOME,
  FRIEND_NAME,
  FRIEND_PLAY_SHOTS,
  FRIEND_QUEST_KEY,
  friendFightsFromQuests,
  friendStageFromQuests,
  type FriendCineShot,
  type FriendStage,
} from "./bestFriendRules";

export type FriendSlash = {
  x: number;
  z: number;
  r: number;
  dmg: number;
  hit: string[];
  swingId: number;
};

export type FriendCineKind = "play" | "goodbye";

export type FriendCineState = {
  kind: FriendCineKind;
  shots: FriendCineShot[];
  t: number;
  shotIdx: number;
  playedShot: number;
  originX: number;
  originZ: number;
  originYaw: number;
};

export const friendLive = {
  x: FRIEND_HOME.x as number,
  y: 0,
  z: FRIEND_HOME.z as number,
  yaw: 0,
  speed: 0,
  slash: null as FriendSlash | null,
  cine: null as FriendCineState | null,
  /** Set of foe IDs Milo has struck in the current fight so kills count cleanly once per foe. */
  engagedFoes: new Set<string>(),
  lastVoiceT: -10,
  battleVoiceIdx: 0,
  idleVoiceIdx: 0,
  /** Pending goodbye trigger once combat clears. */
  goodbyePending: false,
  /** Walking home animation after goodbye. */
  walkingHome: false,
  /** Overhead battle/play callout text for Milo. */
  callout: "" as string,
  calloutLeft: 0,
};

const FRIEND_VOICE_RATE = 1.07;

export function playFriendVoice(clip: string, minGap = 0): void {
  const now = live.playT;
  if (minGap > 0 && now - friendLive.lastVoiceT < minGap) return;
  friendLive.lastVoiceT = now;
  try {
    playClip(clip, 0.96, { rate: FRIEND_VOICE_RATE });
  } catch {
    /* audio optional in headless/muted environments */
  }
}

export function playFriendBattleCallout(text: string): void {
  const clips = FRIEND_CLIPS.battle;
  const clip = clips[friendLive.battleVoiceIdx % clips.length]!;
  friendLive.battleVoiceIdx++;
  playFriendVoice(clip, 4.2);
  friendLive.callout = text;
  friendLive.calloutLeft = 2.4;
}

export function playFriendTalkVoice(): void {
  const q = useGame.getState().quests;
  const stage = friendStageFromQuests(q);
  if (stage === 0) {
    playFriendVoice(FRIEND_CLIPS.askFriends);
  } else if (stage === 1) {
    const clip = FRIEND_CLIPS.battle[friendLive.battleVoiceIdx % FRIEND_CLIPS.battle.length]!;
    friendLive.battleVoiceIdx++;
    playFriendVoice(clip);
  } else {
    const clip = FRIEND_CLIPS.idle[friendLive.idleVoiceIdx % FRIEND_CLIPS.idle.length]!;
    friendLive.idleVoiceIdx++;
    playFriendVoice(clip);
  }
}

export function getFriendStage(): FriendStage {
  return friendStageFromQuests(useGame.getState().quests);
}

export function startFriendCine(kind: FriendCineKind): boolean {
  if (live.cine && live.cine.kind !== "friend") return false;
  const shots = kind === "play" ? FRIEND_PLAY_SHOTS : FRIEND_GOODBYE_SHOTS;
  // The play cutscene always uses the open plaza beside Milo's home in Alderhaven.
  const atHome = kind === "play" && !live.house && Math.hypot(live.x - FRIEND_HOME.x, live.z - FRIEND_HOME.z) < 86;
  friendLive.cine = {
    kind,
    shots,
    t: 0,
    shotIdx: 0,
    playedShot: -1,
    originX: atHome ? FRIEND_HOME.x - 1.8 : live.x,
    originZ: atHome ? FRIEND_HOME.z + 0.6 : live.z,
    originYaw: live.yaw,
  };
  live.cine = { kind: "friend", phase: "talk", t: 0, short: false };
  return true;
}

export function finishFriendCine(): void {
  const fc = friendLive.cine;
  if (!fc) return;
  const kind = fc.kind;
  friendLive.cine = null;
  live.shotCam = null;
  if (live.cine?.kind === "friend") live.cine = null;
  const g = useGame.getState();
  if (kind === "play") {
    g.setQuest(FRIEND_QUEST_KEY, 1);
    live.hint = `${FRIEND_NAME} is now your companion! He'll follow you and help fight monsters.`;
  } else if (kind === "goodbye") {
    g.setQuest(FRIEND_QUEST_KEY, 2);
    friendLive.goodbyePending = false;
    friendLive.walkingHome = true;
    live.hint = `${FRIEND_NAME} headed home to Alderhaven. You can still visit and chat with him anytime!`;
  }
}

/** Dialogue act hook called by chronicle.applyTalkAct. */
export function applyFriendAct(act: string): boolean {
  if (act === FRIEND_ACT_ACCEPT) {
    // Close dialogue cleanly and kick off the voiced in-engine play cutscene on the next frame.
    live.talking = false;
    live.talkNpc = null;
    startFriendCine("play");
    return true;
  }
  if (act === FRIEND_ACT_DECLINE) {
    playFriendVoice(FRIEND_CLIPS.declineOk);
    return true;
  }
  return false;
}

/** Called by WorldCanvas / CompendiumFoes when Milo's sword lands on a foe. */
export function onFriendHitFoe(foeId: string, killed: boolean): void {
  friendLive.engagedFoes.add(foeId);
  const g = useGame.getState();
  if (friendStageFromQuests(g.quests) !== 1) return;
  if (killed) {
    const next = friendFightsFromQuests(g.quests) + 1;
    g.setQuest(FRIEND_FIGHTS_KEY, next);
    friendLive.engagedFoes.delete(foeId);
    if (next >= BATTLES_BEFORE_MOM) {
      friendLive.goodbyePending = true;
    }
  }
}

/** Called when any foe Milo engaged dies (even if the hero lands the final blow!). */
export function checkFriendEngagedKill(foeId: string): void {
  if (!friendLive.engagedFoes.has(foeId)) return;
  friendLive.engagedFoes.delete(foeId);
  const g = useGame.getState();
  if (friendStageFromQuests(g.quests) !== 1) return;
  const next = friendFightsFromQuests(g.quests) + 1;
  g.setQuest(FRIEND_FIGHTS_KEY, next);
  if (next >= BATTLES_BEFORE_MOM) {
    friendLive.goodbyePending = true;
  }
}

/** StoryOverlay-compatible view for Milo's play & goodbye cutscenes. */
export function friendCineView() {
  const fc = friendLive.cine;
  if (!fc || live.cine?.kind !== "friend") return null;
  let elapsed = 0;
  let shotIdx = 0;
  let tIn = fc.t;
  for (let i = 0; i < fc.shots.length; i++) {
    const d = fc.shots[i]!.dur;
    if (fc.t < elapsed + d || i === fc.shots.length - 1) {
      shotIdx = i;
      tIn = Math.max(0, fc.t - elapsed);
      break;
    }
    elapsed += d;
  }
  const shot = fc.shots[shotIdx]!;
  const total = fc.shots.reduce((a, s) => a + s.dur, 0);
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const bars = clamp(Math.min(fc.t / 0.35, (total - fc.t) / 0.35));
  const chars = Math.min(shot.text.length, Math.floor(tIn * 44));
  const fade = fc.t < 0.25 ? 1 - fc.t / 0.25 : total - fc.t < 0.25 ? 1 - (total - fc.t) / 0.25 : 0;
  return {
    id: `friend-${fc.kind}`,
    who: shot.speaker as string | undefined,
    text: shot.text,
    chars,
    title: null as { kicker: string; name: string } | null,
    titleK: 0,
    shot: shotIdx,
    shots: fc.shots.length,
    fade: clamp(fade),
    book: NO_BOOK,
    bars,
  };
}

export function friendCineTap(): void {
  const fc = friendLive.cine;
  if (!fc) return;
  let elapsed = 0;
  for (let i = 0; i < fc.shots.length; i++) {
    const s = fc.shots[i]!;
    if (fc.t < elapsed + s.dur) {
      const tIn = fc.t - elapsed;
      const chars = Math.floor(tIn * 44);
      if (chars < s.text.length) {
        fc.t = elapsed + s.text.length / 44 + 0.15;
      } else {
        fc.t = elapsed + s.dur + 0.01;
      }
      return;
    }
    elapsed += s.dur;
  }
  finishFriendCine();
}

export function friendCineSkip(): void {
  finishFriendCine();
}
