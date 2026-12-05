// Run 155 MAGIC (Payton): the magic meter and the skills that spend it. Freeing the Stockade's prisoners gives the
// meter and the first skill, the Fire Ring. The meter refills slowly; a skill fires only when it is full.
// Hook for later teachers: call teachSkill(id) from any NPC; add an entry to SKILLS for a new skill.
import { useGame } from "./store";
import { live } from "./world3d/live";
import { sfx } from "./audio";
import { GROW_CAST_S, GROW_COST, canCastGrow, growQuestKey, siteGrown } from "./world3d/growRules";
import { LIGHT_CAST_S, LIGHT_COST, LIGHT_SITE_ID, canCastLight, lightQuestKey, siteLit } from "./world3d/lightRules";
import { DASH_COST, DASH_S, DASH_SITE_ID, canCastDash, dashQuestKey, siteDashed } from "./world3d/dashRules";
import { SHELF_H, SPARK_COST, SPARK_S, SPARK_SITE_ID, canCastSpark, sparkQuestKey, siteSparked } from "./world3d/sparkRules";
import { ROOT_ARCH } from "./world3d/rootArch";
import { startMagicCine } from "./world3d/shortCine";

export type SkillId = "fire" | "grow" | "light" | "dash" | "spark";
export const SKILLS: Record<SkillId, { name: string; icon: string; cost: number; cast: () => void }> = {
  fire: { name: "Fire Ring", icon: "🔥", cost: 1, cast: () => castFireRing() },
  grow: { name: "Grow", icon: "🌱", cost: GROW_COST, cast: () => castGrow() },
  light: { name: "Light", icon: "✨", cost: LIGHT_COST, cast: () => castLight() },
  dash: { name: "Dash", icon: "💨", cost: DASH_COST, cast: () => castDash() },
  spark: { name: "Spark jump", icon: "⚡", cost: SPARK_COST, cast: () => castSpark() },
};
/** Seconds for an empty meter to fill. */
export const MAGIC_REFILL_S = 40;
export const FIRE_RING = { dur: 0.7, r: 6.5, burn: 9 };

export const hasMagic = () => (useGame.getState().quests?.magic ?? 0) >= 1;
export const knowsSkill = (id: SkillId) => (useGame.getState().quests?.[`skill_${id}`] ?? 0) >= 1;

export function teachSkill(id: SkillId) {
  if (knowsSkill(id)) return;
  const g = useGame.getState();
  g.setQuest(`skill_${id}`, 1);
  startMagicCine(SKILLS[id]!.name);
}

export function grantMagic() {
  const g = useGame.getState();
  g.setQuest("magic", 1);
  live.mp = 1;
}

/** Called each frame from the player loop. */
export function stepMagic(dt: number) {
  // Run 338: the bar also refills once the bow slow-mo has switched it on (before magic is taught).
  if (!hasMagic() && !live.slowmoMeter) return;
  live.mp = Math.min(1, (live.mp ?? 0) + dt / MAGIC_REFILL_S);
  if (live.fireRing) {
    live.fireRing.t += dt;
    if (live.fireRing.t > FIRE_RING.dur + 0.35) live.fireRing = null;
  }
  // Run 398: the wall of flame keeps burning until it burns itself out; rain puts it out about 3x faster.
  if (live.fireWall) {
    live.fireWall.t += dt * (live.raining && live.fireWall.t > FIRE_RING.dur ? 3 : 1);
    if (live.fireWall.t > FIRE_RING.burn) live.fireWall = null;
  }
  // Shot pins hold a mid-cast pose; don't let the burst finish under the camera.
  if (live.shotCam) return;
  if (live.growCast) {
    live.growCast.t += dt;
    const c = live.growCast;
    if (c.t >= GROW_CAST_S && !siteGrown(useGame.getState().quests, c.id)) {
      useGame.getState().setQuest(growQuestKey(c.id), 1);
      sfx.ok();
      sfx.rustle();
      live.hint = c.id === "grove-arch" ? "The way is open." : c.id === "grove-wall" ? "The vine is thick enough to climb." : "The plant woke up.";
    }
    if (c.t > GROW_CAST_S + 0.45) live.growCast = null;
  }
  if (live.lightCast) {
    live.lightCast.t += dt;
    const c = live.lightCast;
    if (c.t >= LIGHT_CAST_S && !siteLit(useGame.getState().quests, c.id)) {
      useGame.getState().setQuest(lightQuestKey(c.id), 1);
      sfx.ok();
      sfx.cast();
      live.hint = "The way is lit. Walk in.";
    }
    if (c.t > LIGHT_CAST_S + 0.45) live.lightCast = null;
  }
  if (live.dashCast) {
    live.dashCast.t += dt;
    const c = live.dashCast;
    // Run 406 DASH_LAND: the burst always ends on the far pad. On a slow frame rate the hero stopped ~0.7 m short,
    // dropped into the ravine at the far lip and could not climb out to the arch (found by the real-input playthrough).
    if (c.t >= DASH_S && !c.landed) {
      c.landed = true;
      live.x = c.toX;
      live.z = c.toZ;
    }
    if (c.t >= DASH_S && !siteDashed(useGame.getState().quests, c.id)) {
      useGame.getState().setQuest(dashQuestKey(c.id), 1);
      sfx.ok();
      live.hint = "The way is open. Walk in.";
    }
    if (c.t > DASH_S + 0.3) live.dashCast = null;
  }
  if (live.sparkCast) {
    live.sparkCast.t += dt;
    const c = live.sparkCast;
    if (c.t >= SPARK_S && !siteSparked(useGame.getState().quests, c.id)) {
      useGame.getState().setQuest(sparkQuestKey(c.id), 1);
      sfx.ok();
      live.hint = "The swirl is awake. Swim into the middle.";
    }
    if (c.t > SPARK_S + 0.28) live.sparkCast = null;
  }
}

export function castSkill(id: SkillId) {
  if (!hasMagic() || !knowsSkill(id)) return;
  const s = SKILLS[id];
  if ((live.mp ?? 0) < s.cost - 1e-6) {
    sfx.locked();
    live.hint = "Not enough magic yet. The meter fills slowly.";
    return;
  }
  if (id === "grow") {
    const check = canCastGrow({
      hasMagic: true,
      knows: true,
      mp: live.mp ?? 0,
      x: live.x,
      z: live.z,
      quests: useGame.getState().quests,
    });
    if (!check.ok) {
      sfx.locked();
      live.hint = check.reason === "grown" ? "This plant is already awake." : "Nothing here wants to grow.";
      return;
    }
  }
  if (id === "light") {
    const st = useGame.getState();
    const check = canCastLight({
      hasMagic: true,
      knows: true,
      mp: live.mp ?? 0,
      x: live.x,
      z: live.z,
      site: ROOT_ARCH,
      quests: st.quests,
      cleared: st.worldsCleared,
    });
    if (!check.ok) {
      sfx.locked();
      live.hint = check.reason === "lit" ? "This place is already lit." : "Nothing here needs Light.";
      return;
    }
  }
  if (id === "dash") {
    const check = canCastDash({
      hasMagic: true,
      knows: true,
      mp: live.mp ?? 0,
      x: live.x,
      z: live.z,
      casting: Boolean(live.dashCast),
    });
    if (!check.ok) {
      sfx.locked();
      live.hint = check.reason === "empty" ? "Not enough magic yet. The meter fills slowly." : "Dash from the edge of a gap.";
      return;
    }
  }
  if (id === "spark") {
    const check = canCastSpark({
      hasMagic: true,
      knows: true,
      mp: live.mp ?? 0,
      x: live.x,
      z: live.z,
      casting: Boolean(live.sparkCast),
    });
    if (!check.ok) {
      sfx.locked();
      live.hint = check.reason === "empty" ? "Not enough magic yet. The meter fills slowly." : "Spark jump from the foot of a high shelf.";
      return;
    }
  }
  live.mp = Math.max(0, (live.mp ?? 0) - s.cost);
  s.cast();
}

function castFireRing() {
  live.fireRing = { x: live.x, z: live.z, y: live.y, t: 0 };
  live.fireWall = { x: live.x, z: live.z, y: live.y, t: 0 };
  sfx.fire();
  sfx.flare();
  live.trauma = Math.min(1, live.trauma + 0.35);
}

function castGrow() {
  const check = canCastGrow({
    hasMagic: true,
    knows: true,
    mp: 1,
    x: live.x,
    z: live.z,
    quests: useGame.getState().quests,
  });
  if (!check.ok) return;
  const site = check.site;
  live.growCast = { id: site.id, x: site.x, z: site.z, y: live.y, t: 0 };
  sfx.cast();
  sfx.rustle();
}

/** Current ring radius (0 when none): what foes and grass feel as a slash. */
export function fireRingR() {
  const f = live.fireRing;
  if (!f || f.t > FIRE_RING.dur) return 0;
  const u = f.t / FIRE_RING.dur;
  return 0.8 + (1 - (1 - u) * (1 - u)) * FIRE_RING.r;
}

function castLight() {
  const st = useGame.getState();
  const check = canCastLight({
    hasMagic: true,
    knows: true,
    mp: 1,
    x: live.x,
    z: live.z,
    site: ROOT_ARCH,
    quests: st.quests,
    cleared: st.worldsCleared,
  });
  if (!check.ok) return;
  live.lightCast = { id: LIGHT_SITE_ID, x: ROOT_ARCH.x, z: ROOT_ARCH.z, y: live.y, t: 0 };
  sfx.cast();
}

function castDash() {
  const check = canCastDash({
    hasMagic: true,
    knows: true,
    mp: 1,
    x: live.x,
    z: live.z,
    casting: Boolean(live.dashCast),
  });
  if (!check.ok) return;
  const d = check.dest;
  live.dashCast = {
    id: DASH_SITE_ID,
    fromX: d.from.x,
    fromZ: d.from.z,
    toX: d.to.x,
    toZ: d.to.z,
    yaw: d.yaw,
    y: live.y,
    t: 0,
  };
  live.yaw = d.yaw;
  live.speed = 0;
  sfx.cast();
  sfx.spin();
}

function castSpark() {
  const check = canCastSpark({
    hasMagic: true,
    knows: true,
    mp: 1,
    x: live.x,
    z: live.z,
    casting: Boolean(live.sparkCast),
  });
  if (!check.ok) return;
  const d = check.dest;
  const fromY = live.y;
  live.sparkCast = {
    id: SPARK_SITE_ID,
    fromX: d.from.x,
    fromZ: d.from.z,
    toX: d.to.x,
    toZ: d.to.z,
    fromY,
    toY: fromY + SHELF_H,
    yaw: d.yaw,
    t: 0,
  };
  live.yaw = d.yaw;
  live.speed = 0;
  sfx.cast();
  sfx.flare();
}
