/**
 * Hero face life: where the eyes look (nearest NPC, animal, pickup or the horse ahead, with saccades and idle
 * glances) and short expression overrides (surprise on a splash, a smile on a pickup). Plain numbers, no
 * allocation; HeroHead calls updateHeroFace once a frame, LushEyes reads heroGaze, pickFace reads live.faceFx.
 */
import { live } from "./live";
import { useGame } from "../store";

export const heroGaze = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0, hold: 0, target: "" as string, kind: "" as string };
const st = { coins: -1, drops: -1, swimN: -1, plantN: -1, cool: 0 };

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

export function updateHeroFace(dt: number) {
  const g = heroGaze;
  g.hold -= dt;
  if (g.hold <= 0) {
    best.d = 1e9; best.id = ""; best.kind = "";
    for (const id in live.npcPos) { const p = live.npcPos[id]!; consider("npc", id, p.x, p.z, 7, best); }
    for (const id in live.sheep) { const p = live.sheep[id]!; consider("animal", id, p.x, p.z, 6, best); }
    for (const id in live.chickens) { const p = live.chickens[id]!; consider("animal", id, p.x, p.z, 6, best); }
    for (let i = 0; i < live.drops.length; i++) { const p = live.drops[i]!; consider("pickup", p.id, p.x, p.z, 5, best); }
    if (live.horseX != null && live.horseZ != null && !live.mounted) consider("animal", "horse", live.horseX, live.horseZ, 8, best);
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
  st.coins = coins; st.drops = live.drops.length; st.swimN = swimN; st.plantN = plants;
}
