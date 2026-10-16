/**
 * Hero face life: where the eyes look (nearest NPC, animal, pickup or the horse ahead, with saccades and idle
 * glances) and short expression overrides (surprise on a splash, a smile on a pickup). Plain numbers, no
 * allocation; HeroHead calls updateHeroFace once a frame, LushEyes reads heroGaze, pickFace reads live.faceFx.
 */
import { live } from "./live";
import { BELL_AT, TREE_TRUNK } from "./field";
import { useGame } from "../store";

export const heroGaze = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0, hold: 0, target: "" as string, kind: "" as string };
const st = { coins: -1, drops: -1, swimN: -1, plantN: -1, cool: 0, streak: -1, near: "" as string | null };
/** Brief 7: moods this module set on villagers, with time left; only cleared if still ours. */
const cheer: Record<string, { mood: string; t: number }> = {};
function setCheer(id: string, mood: "excited" | "surprised" | "happy" | "curious", t: number, force: boolean) {
  const cur = live.npcMood[id];
  if (cur && !force && !cheer[id]) return; // someone else's mood (feast, scare, worry) wins
  if (cur && cheer[id] === undefined && force && (cur === "mad" || cur === "sleep" || cur === "talk")) return;
  live.npcMood[id] = mood;
  cheer[id] = { mood, t };
}

function consider(kind: string, id: string, x: number, z: number, maxD: number, best: { d: number; a: number; id: string; kind: string }) {
  const dx = x - live.x, dz = z - live.z;
  const d = Math.hypot(dx, dz);
  if (d > maxD || d < 0.4) return;
  // Angle relative to facing (forward is (-sin yaw, -cos yaw)); only things in front (±~75°).
  const a = Math.atan2(-dx, -dz) - live.yaw;
  const w = Math.atan2(Math.sin(a), Math.cos(a));
  if (Math.abs(w) > 1.3) return;
  const score = d * (kind === "pickup" ? 0.6 : 1) * (1 + Math.abs(w) * 0.4);
  if (score < best.d) { best.d = score; best.a = w; best.id = id; best.kind = kind; }
}
const best = { d: 0, a: 0, id: "", kind: "" };

/** Run 32c: a short-lived sound the hero turns to look at (explosions, the bell). Any direction but straight behind. */
const cue = { x: 0, z: 0, t: 0 };
export function soundCue(x: number, z: number) {
  if (Math.hypot(x - live.x, z - live.z) > 40) return;
  cue.x = x;
  cue.z = z;
  cue.t = 1.4;
  heroGaze.hold = 0;
}
/** Landmarks an idle hero glances at now and then (meadow only): the Oak and the castle keep. */
const LANDMARKS: { id: string; world: string; x: number; z: number }[] = [
  { id: "oak", world: "meadow", x: TREE_TRUNK.x, z: TREE_TRUNK.z },
  { id: "keep", world: "meadow", x: 0, z: 86 },
];
let stillT = 0;

export function updateHeroFace(dt: number) {
  const g = heroGaze;
  g.hold -= dt;
  stillT = Math.abs(live.speed) < 0.3 && !live.talking ? stillT + dt : 0;
  if (live.bellT > 0 && cue.t <= 0 && !live.house) soundCue(BELL_AT.x, BELL_AT.z);
  if (cue.t > 0) {
    cue.t -= dt;
    const a = Math.atan2(-(cue.x - live.x), -(cue.z - live.z)) - live.yaw;
    const w = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(w) < 2.4) {
      g.tx = Math.max(-1, Math.min(1, -w / 0.9));
      g.ty = 0;
      g.ta = Math.max(-0.95, Math.min(0.95, w * 0.7));
      g.target = "sound";
      g.kind = "sound";
      g.hold = Math.max(g.hold, 0.2);
    }
  } else if (g.hold <= 0) {
    best.d = 1e9; best.id = ""; best.kind = "";
    for (const id in live.npcPos) { const p = live.npcPos[id]!; consider("npc", id, p.x, p.z, 7, best); }
    for (const id in live.sheep) { const p = live.sheep[id]!; consider("animal", id, p.x, p.z, 6, best); }
    for (const id in live.chickens) { const p = live.chickens[id]!; consider("animal", id, p.x, p.z, 6, best); }
    for (let i = 0; i < live.drops.length; i++) { const p = live.drops[i]!; consider("pickup", p.id, p.x, p.z, 5, best); }
    if (live.horseX != null && live.horseZ != null && !live.mounted) consider("animal", "horse", live.horseX, live.horseZ, 8, best);
    // Standing still a while with nothing near: sometimes look over at a landmark in view.
    if (!best.id && stillT > 2.5 && !live.house && !live.dungeon && Math.random() < 0.35) {
      // Only the current world's landmarks (the overworld meadow is currentWorld null).
      const w = useGame.getState().currentWorld ?? "meadow";
      for (const m of LANDMARKS) if (m.world === w) consider("landmark", m.id, m.x, m.z, 160, best);
    }
    if (best.id) {
      // Eyes lead (left/right is screen-mirrored: +a is to the hero's left).
      g.tx = Math.max(-1, Math.min(1, -best.a / 0.9));
      g.ty = -0.15;
      g.ta = Math.max(-0.7, Math.min(0.7, best.a * 0.6));
      g.target = best.id; g.kind = best.kind;
      g.hold = 0.5 + Math.random() * 1.1;
    } else {
      // Nothing to look at: the odd idle glance, mostly straight ahead.
      const r = Math.random();
      g.tx = r < 0.55 ? 0 : (Math.random() - 0.5) * 1.4;
      g.ty = r < 0.55 ? 0 : (Math.random() - 0.5) * 0.6;
      g.target = ""; g.kind = ""; g.ta = 0;
      g.hold = 1.2 + Math.random() * 2.8;
    }
  }
  // Saccade: eyes jump quickly to the new target.
  const k = 1 - Math.exp(-dt * 22);
  g.x += (g.tx - g.x) * k;
  g.y += (g.ty - g.y) * k;
  // The head follows the eyes, slower.
  g.a += (g.ta - g.a) * (1 - Math.exp(-dt * 4));

  live.gazeAt = g.target;
  live.gazeA = g.a;
  live.gazeX = g.x;
  // Expressions.
  const fx = live.faceFx;
  if (fx.t > 0) fx.t = Math.max(0, fx.t - dt);
  st.cool = Math.max(0, st.cool - dt);
  const coins = useGame.getState().coins ?? 0;
  const swimN = live.swimEnterN ?? 0;
  if (st.coins >= 0 && coins > st.coins) { fx.kind = "smile"; fx.t = 1.3; }
  if (st.drops >= 0 && live.drops.length < st.drops && live.grabT > 0) { fx.kind = "smile"; fx.t = 1.3; }
  if (live.grabT > 0 && fx.t <= 0) { fx.kind = "smile"; fx.t = 0.9; }
  if (st.swimN >= 0 && swimN > st.swimN && st.cool <= 0) { fx.kind = "surprise"; fx.t = 0.85; st.cool = 2; }
  // A big running splash in the shallows startles too (now and then).
  const plants = live.waterPlantN ?? 0;
  if (st.plantN >= 0 && plants > st.plantN && Math.abs(live.speed) > 9 && st.cool <= 0 && Math.random() < 0.25) { fx.kind = "surprise"; fx.t = 0.6; st.cool = 3; }
  // Solved a math puzzle: the hero beams, nearby villagers celebrate, kids look amazed.
  const streak = useGame.getState().mathStreak ?? 0;
  if (st.streak >= 0 && streak > st.streak) {
    fx.kind = "smile"; fx.t = 1.6;
    for (const id in live.npcPos) {
      const p = live.npcPos[id]!;
      if (Math.hypot(p.x - live.x, p.z - live.z) < 14) setCheer(id, p.kid ? "surprised" : "excited", 2.8, true);
    }
  }
  st.streak = streak;
  // Greeting: whoever the hero walks up to brightens (a shopkeeper smiles), curious kids perk up.
  if (live.nearNpc !== st.near) {
    if (live.nearNpc) setCheer(live.nearNpc, live.npcPos[live.nearNpc]?.kid ? "curious" : "happy", 2.4, false);
    st.near = live.nearNpc;
  }
  for (const id in cheer) {
    const c = cheer[id]!;
    c.t -= dt;
    if (c.t <= 0) { if (live.npcMood[id] === c.mood) delete live.npcMood[id]; delete cheer[id]; }
    else if (live.npcMood[id] !== c.mood) delete cheer[id];
  }
  st.coins = coins; st.drops = live.drops.length; st.swimN = swimN; st.plantN = plants;
}
