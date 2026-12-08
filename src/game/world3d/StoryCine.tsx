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
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { sfx } from "../audio";
import { live } from "./live";
import { heightAt, KEEP_Z } from "./field";
import { onSurface } from "./realms";
import { FAR_TOWER_AT } from "./pipHideout";
import { turnToward } from "./horseCall";
import { softDot } from "./softDot";
import { idleCue } from "./heroVary";
import {
  STORY_BY_ID, STORY_SETTLE_S, camBlend, cineLength, isSeen, nextStory, storyAt, storyKey, storyMigrate, nextShotT,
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
  };
}

/** Nothing else is going on: safe to take the camera for a while. */
export function heroFree() {
  const g = useGame.getState();
  return (
    !live.cine && !live.shotCam && !live.talking && !live.pendingTalk && !live.paused && !live.storyOpen && !live.storybook &&
    !live.doorMath && !g.doorQuiz && g.screen === "overworld" && !live.engaged && live.aggroIds.size === 0 && !(live.bossHp > 0) &&
    !live.rookFight && !live.climbing && !live.swim && !live.hook && !live.sled && !live.balloonRide && !live.liftUp &&
    !live.passedOut && !live.realmWarp && !live.roomWarp && !live.warpTo && !live.gateCross && !live.wallPath &&
    !live.townBack && !live.flyover && !live.tunnel && !live.swirl && !live.wakeHome && live.sleepPhase === "" &&
    !live.chestOpen && !live.zipping && !live.leap && !live.lavaSink && live.grounded && g.hp > 0
  );
}

function begin(c: Cine) {
  const g = useGame.getState();
  g.setQuest(storyKey(c.id), 1);
  const st = storyState();
  for (const k of c.alsoSeen?.(st) ?? []) g.setQuest(k, 1);
  live.cine = { kind: "story", phase: "pose", t: 0, short: false, name: c.id };
  baseYaw = live.yaw;
  lastShot = -1;
  live.speed = 0;
  sfx.chime();
}

/** First talk with a key villager: the meet cutscene first, then the normal talk. False if seen / not a key villager. */
export function tryStartMeetCine(npc: string) {
  const c = STORY_BY_ID[`meet_${npc}`];
  if (!c || live.cine || storyOffNow()) return false;
  const g = useGame.getState();
  if (isSeen(g.quests, c.id) || (g.metNpcs ?? []).includes(npc)) return false;
  live.storyNpc = npc;
  afterTalk = npc;
  begin(c);
  return true;
}

/** QA / Payton's "watch again" hook: play one by id even if seen (does not change the save). */
export function playStoryCine(id: string) {
  const c = STORY_BY_ID[id];
  if (!c || live.cine) return false;
  live.cine = { kind: "story", phase: "pose", t: 0, short: false, name: c.id };
  if (c.npc) live.storyNpc = c.npc;
  baseYaw = live.yaw;
  lastShot = -1;
  return true;
}

function finish() {
  live.cine = null;
  live.shotCam = null;
  live.storyNpc = null;
  idleCue.kind = null;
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
  if (!onSurface() || live.dungeon) return Number.isFinite(live.y) ? live.y : 0;
  const gy = heightAt(live.x, live.z);
  return Math.max(gy, Number.isFinite(live.y) ? live.y : gy);
}

/** Where the camera goes for this shot at u (0..1). */
function shotCam(s: Shot, u: number) {
  const k = camBlend(s.from, s.to, u);
  const surf = onSurface() && !live.dungeon;
  let focus = s.focus ?? "hero";
  const hy = floorY();
  if (!surf && focus !== "hero" && focus !== "npc") focus = "hero";
  // Look a little BELOW him so he sits in the middle of the frame, above the dialogue box.
  let cx = 0, cz = 0, cy = hy + k.h, lx = live.x, ly = hy + (k.ly ?? 1.2) - (focus === "hero" ? 0.55 : 0), lz = live.z;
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
  if (surf) cy = Math.max(cy, heightAt(cx, cz) + 0.9);
  live.shotCam = { x: cx, y: cy, z: cz, lx, ly, lz };
}

function act(s: Shot, first: boolean, dt: number) {
  const a = s.act;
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

export function StoryCine() {
  const glow = useRef<THREE.Mesh>(null);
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

  useFrame((_, rawDt) => {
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
          const next = nextStory(storyState());
          if (next) begin(next);
        }
      }
      if (glow.current) glow.current.visible = false;
      if (beam.current) beam.current.visible = false;
      if (pts.current) pts.current.visible = false;
      if (light.current) { light.current.visible = false; light.current.intensity = 0; }
      return;
    }
    if (c.skip) {
      finish();
      return;
    }
    if (!c.hold) c.t += dt;
    const at = storyAt(s, c.t);
    if (at.done) {
      finish();
      return;
    }
    const first = at.index !== lastShot;
    lastShot = at.index;
    shotCam(at.shot, at.u);
    act(at.shot, first, dt);
    live.speed = 0;

    // FX around the hero.
    const fx = at.shot.fx;
    const hy = floorY();
    const t = c.t;
    if (glow.current) {
      const on = fx === "glow" || fx === "spark" || fx === "light" || fx === "fire";
      glow.current.visible = on;
      if (on) {
        glow.current.position.set(live.x, hy + 1.15, live.z);
        glow.current.scale.setScalar(0.55 + Math.sin(t * 3) * 0.08 + Math.min(1, (t - at.start) / 0.8) * 0.4);
        const m = glow.current.material as THREE.MeshBasicMaterial;
        m.color.set(FX_COLOR[fx!]);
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
      <mesh ref={glow} visible={false} frustumCulled={false}>
        <sphereGeometry args={[0.7, 14, 10]} />
        <meshBasicMaterial color="#ffd98a" transparent opacity={0.14} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={beam} visible={false} frustumCulled={false}>
        <cylinderGeometry args={[0.35, 0.9, 28, 12, 1, true]} />
        <meshBasicMaterial color="#fff0b8" transparent opacity={0.25} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </mesh>
      <points ref={pts} geometry={geo} visible={false} frustumCulled={false}>
        <pointsMaterial map={softDot()} size={0.2} color="#ffd98a" transparent opacity={0.9} depthWrite={false} sizeAttenuation />
      </points>
      <pointLight ref={light} intensity={0} distance={9} visible={false} />
    </group>
  );
}

if (typeof window !== "undefined") {
  (window as unknown as { __story?: unknown }).__story = { playStoryCine, storyView, storyTap, heroFree, isStoryCine };
}
