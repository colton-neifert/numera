/**
 * Run 420 CUTSCENES: plays the story cutscenes from storyCines.ts in the engine.
 * - Director: when the hero is free (no fight, talk, warp, swim, climb, menu...) for a moment, the first unseen beat
 *   that is ready plays. Its `sc_<id>` flag is saved as it starts, so each one plays once.
 * - Camera: slow orbits / push-ins around the hero, two-shots with a villager, over-the-shoulder looks at the castle.
 * - Acting: cheer, turn to look, idle gestures (kick, tug, look about), face the villager.
 * - FX: one glow ball, one light, 48 motes and a light beam, all reused (iPad-safe).
 * The words, letterbox, fades and Skip are DOM (StoryOverlay.tsx).
 */
import { useMemo, useRef } from "react";
import { setHeroCue } from "./heroExpr";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { sfx, playClip, playClipHandle, rumbleKind } from "../audio";
import { heroAgeNow } from "../timeSkip";
import { playCutsceneVoice, preloadCutsceneVoice, stopCutsceneVoice } from "./cutsceneVoicePlayer";
import {
  bookView, quakeAmp, quakeShake, quakeStarts, quakeRockSeeds, spawnRock, rockStep, voiceFor, musicCue,
  QUAKE_ROCKS, QUAKE_SFX, BOOK_MUSIC, TENSE_MUSIC, NO_BOOK, HERO_GASP, type Rock,
} from "./storybookCine";
import { live } from "./live";
import { clearKneeCutscene, interruptKneeForStory, kneeMatchBusy, takeKneeCutscene } from "./kneeMatchBusy";
import { kneeLive } from "./kneeBallLive";
import { MOSS_QUEST } from "./mossCine";
import { tryStartMossCine, MOSS_DEFERRED } from "./mossCineStart";
import { heightAt, KEEP_Z } from "./field";
import { onSurface } from "./realms";
import { FAR_TOWER_AT } from "./pipHideout";
import { turnToward } from "./horseCall";
import { softDot } from "./softDot";
import { HandGlow } from "./HandGlow";
import { idleCue } from "./heroVary";
import {
  STORY_BY_ID, STORY_CINES, STORY_SETTLE_S, camBlend, cineLength, isSeen, nextStory, storyAt, storyKey, storyMigrate, nextShotT,
  typedChars, fillName, shotDur, STORY_TYPE_CPS, type Fx, type StoryCine as Cine, type StoryState, type Shot,
} from "./storyCines";

export function isStoryCine() {
  return live.cine?.kind === "story";
}
export function storyCineNow(): Cine | null {
  const c = live.cine;
  return c?.kind === "story" && c.name ? STORY_BY_ID[c.name] ?? null : null;
}

/** QA: `?nostory` in the URL (or localStorage numera.storyOff = 1) keeps story cutscenes from starting on their own. */
function storyOffNow() {
  if (live.storyOff) return true;
  try {
    return typeof window !== "undefined" && (/[?&]nostory\b/.test(window.location.search) || localStorage.getItem("numera.storyOff") === "1");
  } catch {
    return false;
  }
}
let settle = 0;
let migratedFor: object | null = null;
/** The hero's yaw when the cutscene began: hero shots orbit from this, so his turning does not swing the camera. */
let baseYaw = 0;
let lastShot = -1;
let afterTalk: string | null = null;

function storyState(): StoryState {
  const g = useGame.getState();
  const surf = onSurface() && (g.currentWorld ?? "meadow") === "meadow";
  return {
    world: g.currentWorld ?? "meadow",
    surface: surf,
    house: Boolean(live.house),
    cleared: g.worldsCleared ?? [],
    quests: g.quests ?? {},
    met: g.metNpcs ?? [],
    castleD: surf ? Math.hypot(live.x, live.z - KEEP_Z) : Infinity,
    jewels: (["emerald", "ruby", "sapphire"] as const).filter((j) => Boolean(g.gems?.[j])).length,
  };
}

/** Nothing else is going on: safe to take the camera for a while. */
export function heroFree() {
  const g = useGame.getState();
  // NUM-216: story and mold cutscenes wait until the knee ball match and the join window are over.
  if (kneeMatchBusy()) return false;
  return (
    !live.cine && !live.shotCam && !live.talking && !live.pendingTalk && !live.paused && !live.storyOpen && !live.storybook &&
    !live.doorMath && !g.doorQuiz && g.screen === "overworld" && !live.engaged && live.aggroIds.size === 0 && !(live.bossHp > 0) &&
    !live.rookFight && !live.climbing && !live.swim && !live.hook && !live.sled && !live.balloonRide && !live.liftUp &&
    !live.passedOut && !live.realmWarp && !live.roomWarp && !live.warpTo && !live.gateCross &&
    !live.townBack && !live.flyover && !live.tunnel && !live.swirl && !live.wakeHome && live.sleepPhase === "" &&
    !live.chestOpen && !live.zipping && !live.leap && !live.lavaSink && live.grounded && g.hp > 0
  );
}

/** NUM-87 OPENING: where the hero was before a staged cutscene moved him to its scenic spot. */
let stageBack: { x: number; y: number; z: number; yaw: number } | null = null;
function enterStage(c: Cine) {
  if (!c.stage || stageBack || !onSurface() || (useGame.getState().currentWorld ?? "meadow") !== "meadow") return;
  stageBack = { x: live.x, y: live.y, z: live.z, yaw: live.yaw };
  live.x = c.stage.x;
  live.z = c.stage.z;
  live.y = heightAt(c.stage.x, c.stage.z);
  live.yaw = c.stage.yaw;
  live.speed = 0;
}
function leaveStage() {
  if (!stageBack) return;
  live.x = stageBack.x;
  live.y = stageBack.y;
  live.z = stageBack.z;
  live.yaw = stageBack.yaw;
  live.speed = 0;
  stageBack = null;
}

const deferredKey = (id: string) => "kneeDeferred_" + id;
let deferredReplay: string | null = null;

/** A first meeting or replay that knee ball postponed. The director calls this once the hero is free. */
export function startDeferredStory(): boolean {
  if (kneeMatchBusy() || live.cine) return false;
  const replay = deferredReplay;
  deferredReplay = null;
  if (replay && playStoryCine(replay)) return true;
  const g = useGame.getState();
  const quests = g.quests ?? {};
  if (quests[MOSS_DEFERRED]) {
    if ((quests[MOSS_QUEST] ?? 0) === 1) g.setQuest(MOSS_DEFERRED, 0);
    else if (tryStartMossCine()) {
      g.setQuest(MOSS_DEFERRED, 0);
      return true;
    }
  }
  const meet = STORY_CINES.find((s) => quests[deferredKey(s.id)] && !isSeen(quests, s.id));
  if (!meet) return false;
  live.storyNpc = meet.npc ?? null;
  begin(meet);
  return true;
}

function begin(c: Cine) {
  if (kneeMatchBusy()) return;
  clearKneeCutscene();
  const g = useGame.getState();
  g.setQuest(storyKey(c.id), 1);
  if (useGame.getState().quests?.[deferredKey(c.id)]) g.setQuest(deferredKey(c.id), 0);
  const st = storyState();
  for (const k of c.alsoSeen?.(st) ?? []) g.setQuest(k, 1);
  enterStage(c);
  live.cine = { kind: "story", phase: "pose", t: 0, short: false, name: c.id };
  baseYaw = live.yaw;
  lastShot = -1;
  clampState.d = NaN;
  live.speed = 0;
  sfx.chime();
}

/** First talk with a key villager: the meet cutscene first, then the normal talk. False if seen / not a key villager. */
export function tryStartMeetCine(npc: string) {
  const c = STORY_BY_ID[`meet_${npc}`];
  if (!c || live.cine || storyOffNow()) return false;
  const g = useGame.getState();
  if (isSeen(g.quests, c.id) || (g.metNpcs ?? []).includes(npc)) return false;
  // The normal talk marks the villager as met, so remember this meeting and play its cutscene afterwards.
  if (kneeMatchBusy()) {
    g.setQuest(deferredKey(c.id), 1);
    return false;
  }
  live.storyNpc = npc;
  afterTalk = npc;
  begin(c);
  return true;
}

/** QA / Payton's "watch again" hook: play one by id even if seen (does not change the save). */
export function playStoryCine(id: string) {
  const c = STORY_BY_ID[id];
  if (!c || live.cine) return false;
  if (kneeMatchBusy()) {
    deferredReplay = id;
    return false;
  }
  clearKneeCutscene();
  enterStage(c);
  live.cine = { kind: "story", phase: "pose", t: 0, short: false, name: c.id };
  if (c.npc) live.storyNpc = c.npc;
  baseYaw = live.yaw;
  lastShot = -1;
  clampState.d = NaN;
  return true;
}

/** NUM-56: cutscene music handles (storybook piano, quake bed), the falling rocks and the villager's mood. */
type ClipH = ReturnType<typeof playClipHandle>;
const cineMusic: { book: ClipH | null; tense: ClipH | null } = { book: null, tense: null };
const rocks: Rock[] = [];
let rockHitAt = -1;
let moodNpc: string | null = null;
let bookPick = 0;
function stopCineMusic(fade = 1.2) {
  cineMusic.book?.stop(fade);
  cineMusic.tense?.stop(fade);
  cineMusic.book = null;
  cineMusic.tense = null;
}
function clearNpcMood() {
  if (moodNpc) delete live.npcMood[moodNpc];
  moodNpc = null;
}
/** Ground under (x, z) for the rocks: the terrain on the surface (same offset as his feet), else his floor. */
function rockGround(x: number, z: number) {
  const hy = floorY();
  if (!(onSurface() && !live.dungeon)) return hy;
  return heightAt(x, z) - (heightAt(live.x, live.z) - hy);
}
/** The earthquake hits: rumble SFX, a big controller rumble and rocks dropped in a ring around the hero. */
function quakeHit() {
  playClip(QUAKE_SFX.rumble, 0.9);
  rumbleKind("bigImpact");
  rumbleKind("rockFall");
  rocks.length = 0;
  rockHitAt = -1;
  for (const s of quakeRockSeeds(QUAKE_ROCKS)) {
    const dx = Math.sin(s.ang), dz = Math.cos(s.ang);
    rocks.push(spawnRock(s, live.x, live.z, rockGround(live.x + dx * s.dist, live.z + dz * s.dist)));
  }
  window.setTimeout(() => playClip(QUAKE_SFX.fall, 0.85), 450);
}
/** Shot start: the speaker's real spoken line, music cues and the quake. */
function shotStart(c: Cine, index: number) {
  const s = c.shots[index]!;
  const gender = useGame.getState().heroGender === "girl" ? "girl" : "boy";
  const age = heroAgeNow.age;
  stopCutsceneVoice(0.05);
  const v = voiceFor(s, 0, { cineId: c.id, index, gender, age });
  if (v) playCutsceneVoice(v.clip, { vol: v.clip === HERO_GASP ? 0.75 : 0.94, rate: v.rate });
  const nextShot = c.shots[index + 1];
  if (nextShot) {
    const nv = voiceFor(nextShot, 0, { cineId: c.id, index: index + 1, gender, age });
    if (nv) preloadCutsceneVoice(nv.clip);
  }
  const m = musicCue(c.shots, index);
  if (m === "book") {
    cineMusic.book?.stop(0.3);
    cineMusic.book = playClipHandle(BOOK_MUSIC[bookPick++ % BOOK_MUSIC.length]!, 0.5);
  } else if (m === "bookEnd") {
    cineMusic.book?.stop(2.2);
    cineMusic.book = null;
  } else if (m === "tense") {
    cineMusic.tense?.stop(0.2);
    cineMusic.tense = playClipHandle(TENSE_MUSIC, 0.32, 0.94, true);
  } else if (m === "tenseEnd") {
    cineMusic.tense?.stop(2.6);
    cineMusic.tense = null;
  }
  if (quakeStarts(c.shots, index)) quakeHit();
}

export function finishStoryCine() {
  leaveStage();
  // Even when skipped, a cutscene that interrupted a knee ball match leaves the hero beside the flag man.
  const kneeReturn = takeKneeCutscene();
  if (
    kneeReturn &&
    (useGame.getState().currentWorld ?? "meadow") === "meadow" &&
    !live.house && !live.dungeon && !live.passedOut && useGame.getState().hp > 0 &&
    !live.warp && !live.warpTo && !live.realmWarp && !live.roomWarp
  ) {
    live.x = kneeReturn.x;
    live.y = kneeReturn.y;
    live.z = kneeReturn.z;
    live.yaw = kneeReturn.yaw;
    live.speed = 0;
    live.grounded = true;
    live.place = { world: "meadow", x: live.x, z: live.z, house: null };
  }
  stopCutsceneVoice(0.08);
  stopCineMusic();
  clearNpcMood();
  rocks.length = 0;
  live.cine = null;
  live.shotCam = null;
  live.storyNpc = null;
  idleCue.kind = null;
  live.storyHand = 0;
  live.handGlow = 0;
  if (afterTalk) {
    live.pendingTalk = afterTalk;
    live.talking = true;
    afterTalk = null;
  }
}

/** Tap on the words: show the whole line, or (if it is all there) go on to the next shot. */
export function storyTap() {
  const c = live.cine;
  const s = storyCineNow();
  if (!c || !s) return;
  const at = storyAt(s, c.t);
  const text = at.shot.say ?? "";
  const tIn = c.t - at.start;
  if (text && typedChars(text, tIn) < text.length) c.t = at.start + text.length / STORY_TYPE_CPS + 0.2;
  else c.t = nextShotT(s, c.t) + 0.001;
}

/** What the overlay shows right now. */
export function storyView() {
  const c = live.cine;
  const s = storyCineNow();
  if (!c || !s) return null;
  const at = storyAt(s, c.t);
  const tIn = c.t - at.start;
  const total = cineLength(s);
  const name = useGame.getState().heroName ?? "";
  const text = fillName(at.shot.say ?? "", name);
  const d = shotDur(at.shot);
  const clamp = (x: number) => Math.max(0, Math.min(1, x));
  const firstFade = at.index === 0 && at.shot.fade === "in" ? clamp(1 - tIn / 0.8) : 0;
  const lastFade = at.shot.fade === "out" ? clamp((tIn - (d - 1.4)) / 1.4) : 0;
  return {
    id: s.id,
    who: at.shot.who,
    text,
    chars: typedChars(text, tIn),
    title: at.shot.title ?? null,
    titleK: at.shot.title ? clamp(tIn / 0.6) * clamp((d - tIn) / 0.6) : 0,
    shot: at.index,
    shots: s.shots.length,
    fade: Math.max(firstFade, lastFade),
    book: s.shots.some((x) => x.book) ? bookView(s.shots, at.index, tIn, d) : NO_BOOK,
    bars: Math.min(1, c.t / 0.5) * Math.min(1, Math.max(0, total - c.t) / 0.5),
  };
}

const _f = { x: 0, z: 0 };
function rot(x: number, z: number, a: number) {
  const c = Math.cos(a), s = Math.sin(a);
  _f.x = x * c - z * s;
  _f.z = x * s + z * c;
  return _f;
}
function floorY() {
  // Run 420 polish: live.y is where his feet are (in Oakstead it is ~1.2 m below heightAt, which floated the camera
  // and look point above his head and pushed him out of frame).
  if (Number.isFinite(live.y)) return live.y;
  return heightAt(live.x, live.z);
}

/** Where the camera goes for this shot at u (0..1). */
function shotCam(s: Shot, u: number) {
  const k = camBlend(s.from, s.to, u);
  const surf = onSurface() && !live.dungeon;
  let focus = s.focus ?? "hero";
  const hy = floorY();
  if (!surf && focus !== "hero" && focus !== "npc") focus = "hero";
  // Run 420 polish: aim a little ABOVE him so his head (and anyone behind him) has room under the top letterbox.
  // The dialogue box covers the bottom, so he still reads in the upper-middle.
  let cx = 0, cz = 0, cy = hy + k.h, lx = live.x, ly = hy + (k.ly ?? 1.2) + (focus === "hero" ? 0.35 : 0.2), lz = live.z;
  if (focus === "npc") {
    const p = live.storyNpc ? live.npcPos[live.storyNpc] : undefined;
    const px = p?.x ?? live.x - Math.sin(baseYaw) * 2, pz = p?.z ?? live.z - Math.cos(baseYaw) * 2;
    const mx = (px + live.x) / 2, mz = (pz + live.z) / 2;
    let dx = px - live.x, dz = pz - live.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    const n = rot(-dz, dx, k.a);
    cx = mx + n.x * k.r; cz = mz + n.z * k.r;
    lx = mx; lz = mz;
  } else if (focus === "castle" || focus === "tower") {
    const tx = focus === "castle" ? 0 : FAR_TOWER_AT.x, tz = focus === "castle" ? KEEP_Z : FAR_TOWER_AT.z;
    let dx = tx - live.x, dz = tz - live.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    const b = rot(-dx, -dz, k.a);
    cx = live.x + b.x * k.r; cz = live.z + b.z * k.r;
    lx = tx; lz = tz; ly = heightAt(tx, tz) + (k.ly ?? 12);
  } else {
    // hero / sky: a = 0 is in front of his face (he faces (-sin yaw, -cos yaw)).
    const f = rot(-Math.sin(baseYaw), -Math.cos(baseYaw), k.a);
    cx = live.x + f.x * k.r; cz = live.z + f.z * k.r;
    if (focus === "sky") {
      lx = live.x - f.x * 6; lz = live.z - f.z * 6; ly = hy + (k.ly ?? 9);
    }
  }
  if (surf) {
    const off = heightAt(live.x, live.z) - hy; // heightAt's offset from his real feet, so the terrain clamp uses the same floor
    cy = Math.max(cy, heightAt(cx, cz) - off + 0.7);
  }
  // Castle shots look far past the hero: a ray from way over there would stop at the first distant tree, so no clamp.
  if (focus === "hero" || focus === "npc") {
    const wx = live.x, wy = floorY() + 1.15, wz = live.z;
    const f = clampCam(wx, wy, wz, cx, cy, cz, frameDt);
    camLog.want = Math.hypot(cx - wx, cy - wy, cz - wz);
    camLog.got = Math.hypot(f.x - wx, f.y - wy, f.z - wz);
    camLog.cands = candidates().length;
    cx = f.x; cy = f.y; cz = f.z;
  }
  live.shotCam = { x: cx, y: cy, z: cz, lx, ly, lz };
}

/**
 * Run 420 polish: temple rooms and houses have close walls. Raycast from the look point out to the wanted camera spot
 * and pull the camera in front of the first solid thing (walls, big props). Skips the hero, villagers, see-through
 * effects and huge terrain meshes; picks up instanced walls.
 */
/** QA: wanted vs clamped camera distance for the last story shot. */
export const camLog = { want: 0, got: 0, cands: 0 };
const _rc = new THREE.Raycaster();
const _from = new THREE.Vector3(), _dir = new THREE.Vector3(), _size = new THREE.Vector3();
let camScene: THREE.Scene | null = null;
let cand: { t: number; scene: THREE.Scene | null; list: THREE.Object3D[] } = { t: 0, scene: null, list: [] };
function nearActor(px: number, pz: number) {
  if (Math.hypot(px - live.x, pz - live.z) < 0.75) return true;
  for (const id in live.npcPos) {
    const q = live.npcPos[id]!;
    if (Math.hypot(px - q.x, pz - q.z) < 0.65) return true;
  }
  return false;
}
function candidates() {
  const now = performance.now();
  if (!camScene) return [];
  if (cand.scene === camScene && now - cand.t < 800) return cand.list;
  const list: THREE.Object3D[] = [];
  camScene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!(m.isMesh || (o as THREE.InstancedMesh).isInstancedMesh)) return;
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    if (!mat || mat.transparent || mat.depthWrite === false) return;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible || p.userData.noCamHit || p.userData.hero || p.userData.npc) return;
    // World size: instanced meshes (temple walls are instanced) span far more than their one piece's geometry.
    if (!(o as THREE.InstancedMesh).isInstancedMesh) {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      m.geometry.boundingBox!.getSize(_size);
      if (Math.max(_size.x, _size.y, _size.z) * o.matrixWorld.getMaxScaleOnAxis() > 220) return;
    }
    list.push(o);
  });
  cand = { t: now, scene: camScene, list };
  return list;
}
function clearDist(fx: number, fy: number, fz: number, cx: number, cy: number, cz: number) {
  _from.set(fx, fy, fz);
  _dir.set(cx - fx, cy - fy, cz - fz);
  const len = _dir.length();
  if (len < 0.3) return len;
  _rc.set(_from, _dir.multiplyScalar(1 / len));
  _rc.near = 0.3;
  _rc.far = len + 0.35;
  for (const h of _rc.intersectObjects(candidates(), false)) {
    if (nearActor(h.point.x, h.point.z)) continue; // the hero / a villager in the way is not a wall
    if (h.distance > 0.35) return Math.min(len, Math.max(0.9, h.distance - 0.35));
  }
  return len;
}
/**
 * Pull the camera in along its own line when a wall is between it and the hero. No sideways turning (that could pop
 * the shot), and the pulled-in distance is eased over time so it never jumps or jitters.
 */
export function clampCam(fx: number, fy: number, fz: number, cx: number, cy: number, cz: number, dt = 0.05) {
  const len = Math.hypot(cx - fx, cy - fy, cz - fz);
  if (!camScene || len < 0.3) return { x: cx, y: cy, z: cz };
  const clear = clearDist(fx, fy, fz, cx, cy, cz);
  const target = Math.min(len, clear);
  if (!Number.isFinite(clampState.d)) clampState.d = target;
  // Pull in quickly (don't sit inside a wall), ease back out slowly.
  const rate = target < clampState.d ? 14 : 3;
  clampState.d += (target - clampState.d) * (1 - Math.exp(-Math.min(0.1, dt) * rate));
  if (Math.abs(clampState.d - len) < 0.02) clampState.d = len;
  const k = Math.max(0.25, Math.min(1, clampState.d / len));
  return { x: fx + (cx - fx) * k, y: fy + (cy - fy) * k, z: fz + (cz - fz) * k };
}
const clampState = { d: NaN };
let frameDt = 0.016;

function act(s: Shot, first: boolean, dt: number) {
  const a = s.act;
  // NUM-57: the shot's hero expression / gesture, held while the shot runs (the cue lapses a moment after it ends).
  const ex = s.expr ?? (a === "cheer" ? "happy" : "");
  if (ex || s.gesture) setHeroCue(ex, s.gesture ?? "none", 0.2);
  if (first) {
    if (a === "cheer") live.cheerT = 0.9;
    if (a === "kick" || a === "tug" || a === "lookabout" || a === "sneeze") idleCue.kind = a;
    if (a === "look" && (s.focus ?? "hero") === "hero") idleCue.kind = "lookabout";
  }
  if (a === "look" && (s.focus === "castle" || s.focus === "tower") && onSurface()) {
    const tx = s.focus === "castle" ? 0 : FAR_TOWER_AT.x, tz = s.focus === "castle" ? KEEP_Z : FAR_TOWER_AT.z;
    live.yaw = turnToward(live.yaw, tx - live.x, tz - live.z, dt, 3, 0.5, 9999);
  } else if (a === "face" || s.focus === "npc") {
    const p = live.storyNpc ? live.npcPos[live.storyNpc] : undefined;
    if (p) live.yaw = turnToward(live.yaw, p.x - live.x, p.z - live.z, dt, 3, 0.3, 40);
    else if (live.shotCam) live.yaw = turnToward(live.yaw, live.shotCam.x - live.x, live.shotCam.z - live.z, dt, 2.2, 0.3, 60);
  }
}

const FX_COLOR: Record<Fx, string> = {
  glow: "#ffd98a", spark: "#9fd8ff", dark: "#6a3a8a", beam: "#fff0b8", fire: "#ff9a4a", leaf: "#9ae070", light: "#fffbe8", wind: "#c8f0ff",
};
const MOTES = 48;
const DUST_PER = 5;
/** NUM-56: a few warm stone tones so the falling rocks are not all one grey. */
const ROCK_TONES = [new THREE.Color("#a08a70"), new THREE.Color("#8a7660"), new THREE.Color("#b49c7c"), new THREE.Color("#7a6a58")];

export function StoryCine() {
  const core = useRef<THREE.Sprite>(null);
  const halo = useRef<THREE.Sprite>(null);
  const glow = useRef<THREE.Group>(null);
  const beam = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const pts = useRef<THREE.Points>(null);
  const seeds = useMemo(() => Array.from({ length: MOTES }, (_, i) => ({ a: (i / MOTES) * Math.PI * 2 * 3.7, r: 0.4 + ((i * 37) % 11) / 11, s: 0.6 + ((i * 13) % 7) / 7, y: ((i * 29) % 17) / 17 })), []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3));
    return g;
  }, []);
  const col = useMemo(() => new THREE.Color(), []);

  // NUM-56: the quake rocks (one instanced mesh, one material) and their dust puffs (one points cloud).
  const rockMesh = useRef<THREE.InstancedMesh>(null);
  const dust = useRef<THREE.Points>(null);
  const dustGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(QUAKE_ROCKS * DUST_PER * 3), 3));
    return g;
  }, []);
  const dustT = useMemo(() => new Float32Array(QUAKE_ROCKS).fill(-1), []);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3() }), []);
  const stepRocks = (dt: number, t: number) => {
    const im = rockMesh.current;
    if (!im) return;
    if (rocks.length === 0) dustT.fill(-1);
    let shown = 0;
    for (let i = 0; i < rocks.length; i++) {
      const r = rocks[i]!;
      const ev = rockStep(r, dt, rockGround(r.x, r.z));
      if (ev === "hit") {
        dustT[i] = 0;
        if (t - rockHitAt > 0.3) {
          rockHitAt = t;
          playClip(QUAKE_SFX.hit, 0.55, { rate: 0.7 + (i % 3) * 0.1 });
          rumbleKind("bigImpact");
        }
      } else if (ev === "roll" && i % 4 === 0) playClip(QUAKE_SFX.roll, 0.5, { rate: 0.9 + (i % 3) * 0.08 });
      if (r.wait > 0) continue;
      tmp.e.set(r.rx, 0, r.rz);
      tmp.q.setFromEuler(tmp.e);
      tmp.v.set(r.x, r.y, r.z);
      tmp.s.setScalar(r.size);
      tmp.m.compose(tmp.v, tmp.q, tmp.s);
      im.setColorAt(shown, ROCK_TONES[i % ROCK_TONES.length]!);
      im.setMatrixAt(shown++, tmp.m);
    }
    im.count = shown;
    im.visible = shown > 0;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    // Dust: a few puffs spread out from each hard landing and fade (0.9 s).
    const d = dust.current;
    if (d) {
      const arr = (dustGeo.getAttribute("position") as THREE.BufferAttribute).array as Float32Array;
      let any = false;
      for (let i = 0; i < QUAKE_ROCKS; i++) {
        const r = rocks[i];
        if (dustT[i]! >= 0) dustT[i] = dustT[i]! + dt;
        const dt0 = dustT[i]!;
        const on = Boolean(r) && dt0 >= 0 && dt0 < 0.9;
        for (let j = 0; j < DUST_PER; j++) {
          const o = (i * DUST_PER + j) * 3;
          if (!on || !r) {
            arr[o] = live.x; arr[o + 1] = -9999; arr[o + 2] = live.z;
            continue;
          }
          any = true;
          const a = (j / DUST_PER) * Math.PI * 2 + i;
          const k = dt0 * 1.6;
          arr[o] = r.x + Math.cos(a) * (0.25 + k);
          arr[o + 1] = rockGround(r.x, r.z) + 0.15 + k * 0.35;
          arr[o + 2] = r.z + Math.sin(a) * (0.25 + k);
        }
      }
      d.visible = any;
      if (any) dustGeo.getAttribute("position").needsUpdate = true;
    }
  };

  const scene = useThree((st) => st.scene);
  useFrame((_, rawDt) => {
    camScene = scene;
    frameDt = Math.min(0.05, rawDt);
    const dt = Math.min(0.05, rawDt);
    const g = useGame.getState();
    // Old saves: mark beats they are already past as seen, once.
    if (migratedFor !== g.quests && !(g.quests?.scInit) && g.screen === "overworld") {
      migratedFor = g.quests;
      const keys = storyMigrate(storyState());
      if (keys.length) useGame.setState({ quests: { ...(g.quests ?? {}), ...Object.fromEntries(keys.map((k) => [k, 1])) } });
    }
    const c = live.cine;
    const s = storyCineNow();
    if (!c || !s) {
      if (live.storyNpc && !live.cine) live.storyNpc = null;
      // Director: wait until the hero has been free a moment, then play the next ready beat.
      if (storyOffNow() || !heroFree()) settle = 0;
      else {
        settle += dt;
        if (settle >= STORY_SETTLE_S) {
          settle = 0;
          if (!startDeferredStory()) {
            const next = nextStory(storyState());
            if (next) begin(next);
          }
        }
      }
      if (glow.current) glow.current.visible = false;
      if (beam.current) beam.current.visible = false;
      if (pts.current) pts.current.visible = false;
      if (light.current) { light.current.visible = false; light.current.intensity = 0; }
      if (rockMesh.current) rockMesh.current.visible = false;
      if (dust.current) dust.current.visible = false;
      return;
    }
    if (c.skip) {
      finishStoryCine();
      return;
    }
    // A story scene must never run alongside a match, whichever frame callback runs first.
    if (kneeLive.playing) interruptKneeForStory();
    if (!c.hold) c.t += dt;
    const at = storyAt(s, c.t);
    if (at.done) {
      finishStoryCine();
      return;
    }
    {
      const wantHand = at.shot.hand ? 1 : 0;
      live.storyHand += (wantHand - live.storyHand) * (1 - Math.exp(-dt * 3.5));
      live.handGlow += (wantHand - live.handGlow) * (1 - Math.exp(-dt * 3.5));
    }
    const first = at.index !== lastShot;
    if (first) clampState.d = NaN; // a new shot starts from its own camera, no leftover pull-in
    lastShot = at.index;
    shotCam(at.shot, at.u);
    act(at.shot, first, dt);
    live.speed = 0;
    if (first) shotStart(s, at.index);
    // NUM-56: the villager's mood for this shot (scared body when the ground shakes, a laugh after).
    if (live.storyNpc && at.shot.npcMood) {
      live.npcMood[live.storyNpc] = at.shot.npcMood;
      moodNpc = live.storyNpc;
    } else if (moodNpc) clearNpcMood();
    // NUM-56: earthquake camera shake.
    {
      const amp = quakeAmp(s.shots, at.index, c.t - at.start);
      if (amp > 0 && live.shotCam) {
        const o = quakeShake(c.t, amp);
        live.shotCam = { ...live.shotCam, x: live.shotCam.x + o.x, y: live.shotCam.y + o.y, z: live.shotCam.z + o.z, ly: live.shotCam.ly + o.y * 0.6 };
      }
    }
    stepRocks(dt, c.t);

    // FX around the hero.
    const fx = at.shot.fx;
    const hy = floorY();
    const t = c.t;
    if (glow.current) {
      const on = fx === "glow" || fx === "spark" || fx === "light" || fx === "fire";
      glow.current.visible = on;
      if (on) {
        glow.current.position.set(live.x, hy + 1.15, live.z);
        glow.current.scale.setScalar(0.85 + Math.sin(t * 3) * 0.05);
        if (core.current) (core.current.material as THREE.SpriteMaterial).color.set(fx === "spark" ? "#e8f6ff" : "#fff6d8");
        if (halo.current) (halo.current.material as THREE.SpriteMaterial).color.set(FX_COLOR[fx!]);
      }
    }
    if (beam.current) {
      const on = fx === "beam";
      beam.current.visible = on;
      if (on) {
        beam.current.position.set(live.x, hy + 14, live.z);
        const m = beam.current.material as THREE.MeshBasicMaterial;
        m.opacity = 0.22 + Math.sin(t * 5) * 0.06;
      }
    }
    if (light.current) {
      const on = Boolean(fx) && fx !== "dark";
      light.current.visible = on;
      light.current.intensity = on ? 2 + Math.sin(t * 4) * 0.5 : 0;
      light.current.position.set(live.x, hy + 1.6, live.z);
      if (fx) light.current.color.set(FX_COLOR[fx]);
    }
    if (pts.current) {
      pts.current.visible = Boolean(fx);
      if (fx) {
        const arr = (geo.getAttribute("position") as THREE.BufferAttribute).array as Float32Array;
        const up = fx === "dark" ? -0.6 : fx === "leaf" ? 0.35 : 0.9;
        const spin = fx === "wind" ? 3.2 : fx === "dark" ? -0.7 : 1.1;
        for (let i = 0; i < MOTES; i++) {
          const sd = seeds[i]!;
          const life = (sd.y + t * 0.28 * sd.s) % 1;
          const a = sd.a + t * spin * sd.s;
          const r = (fx === "beam" ? 0.5 : 0.7 + life * 0.9) * sd.r + 0.25;
          arr[i * 3] = live.x + Math.cos(a) * r;
          arr[i * 3 + 1] = hy + (up >= 0 ? 0.1 + life * 2.6 * up * 1.3 : 2.8 + life * 2.6 * up);
          arr[i * 3 + 2] = live.z + Math.sin(a) * r;
        }
        geo.getAttribute("position").needsUpdate = true;
        geo.computeBoundingSphere();
        const m = pts.current.material as THREE.PointsMaterial;
        col.set(FX_COLOR[fx]);
        m.color.copy(col);
        m.blending = fx === "dark" ? THREE.NormalBlending : THREE.AdditiveBlending;
      }
    }
  });

  return (
    <group>
      {/* Run 420 polish: a small bright core + soft additive halo (billboard sprites), never a big flat disc. */}
      <group ref={glow} visible={false}>
        <sprite ref={halo} scale={[0.85, 0.85, 1]}>
          <spriteMaterial map={softDot()} color="#ffd98a" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
        <sprite ref={core} scale={[0.3, 0.3, 1]}>
          <spriteMaterial map={softDot()} color="#fff6d8" transparent opacity={1} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      </group>
      <mesh ref={beam} visible={false} frustumCulled={false}>
        <cylinderGeometry args={[0.35, 0.9, 28, 12, 1, true]} />
        <meshBasicMaterial color="#fff0b8" transparent opacity={0.25} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </mesh>
      <points ref={pts} geometry={geo} visible={false} frustumCulled={false}>
        <pointsMaterial map={softDot()} size={0.2} color="#ffd98a" transparent opacity={0.9} depthWrite={false} sizeAttenuation />
      </points>
      <pointLight ref={light} intensity={0} distance={9} visible={false} />
      <instancedMesh ref={rockMesh} args={[undefined, undefined, QUAKE_ROCKS]} visible={false} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#ffffff" roughness={1} flatShading />
      </instancedMesh>
      <points ref={dust} geometry={dustGeo} visible={false} frustumCulled={false}>
        <pointsMaterial map={softDot()} size={1.1} color="#d8c6a4" transparent opacity={0.7} depthWrite={false} sizeAttenuation />
      </points>
      <HandGlow />
    </group>
  );
}

if (typeof window !== "undefined") {
  (window as unknown as { __story?: unknown }).__story = { camLog, playStoryCine, storyView, storyTap, heroFree, isStoryCine, rocks };
}
