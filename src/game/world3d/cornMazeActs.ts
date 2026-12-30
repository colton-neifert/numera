/**
 * NUM-97 CORN_MAZE: runtime controller & dialogue acts for Farmer Barnaby's 30-second Golden Corn Maze.
 * Handles starting runs, blocking kite/mount cheesing, ticking the 30s countdown, awarding & auto-equipping
 * the Giant Glowing Sword (without duplicating on replay), celebratory fanfare, and clean resets.
 */
import { useGame } from "../store";
import { live } from "./live";
import { playClip, sfx } from "../audio";
import { playFanfare, playCue } from "../music";
import { heightAt } from "./field";
import { addGear, ownsGear, setEquipped } from "../heroGear";
import {
  CORN_MAZE_LIMIT_S,
  MAZE_RUN_SPAWN,
  beginCornMazeState,
  cancelCornMazeState,
  createCornMazeState,
  inCornMazeBounds,
  stepCornMazeState,
} from "./cornMazeRules";

const state = createCornMazeState();

function syncLive() {
  live.cornMazeActive = state.active;
  live.cornMazeLeft = state.left;
  live.cornMazeElapsed = state.elapsed;
}

export function isCornMazeActive(): boolean {
  return state.active;
}

export function resetCornMazeRun() {
  cancelCornMazeState(state);
  syncLive();
  live.cornMazeBanner = null;
}

export function setCornMazeBanner(kind: "start" | "win" | "timeout", text: string, sub?: string, ms = 4200) {
  live.cornMazeBanner = {
    kind,
    text,
    sub,
    until: (typeof performance !== "undefined" ? performance.now() : Date.now()) + ms,
  };
}

/** Position the hero cleanly at the Start Arch and begin a fresh 30-second maze run. */
export function startCornMazeRun() {
  // Dismount / pack kite cleanly so every run starts fairly on foot
  live.gliding = false;
  live.henGlide = false;
  live.mounted = false;
  live.balloonRide = false;
  live.climbing = null;
  live.climbH = 0;
  live.x = MAZE_RUN_SPAWN.x;
  live.z = MAZE_RUN_SPAWN.z;
  live.y = heightAt(MAZE_RUN_SPAWN.x, MAZE_RUN_SPAWN.z);
  live.yaw = MAZE_RUN_SPAWN.yaw;
  live.speed = 0;
  live.grounded = true;

  beginCornMazeState(state);
  syncLive();
  playClip("maze-start", 0.8);
  sfx.ok();
  setCornMazeBanner("start", "GO! 30 SECONDS!", "Find the glowing Golden Finish Arch!", 2400);
  live.hint = "Run to the glowing Finish Arch before time runs out!";
}

/** Dialogue act hook called by chronicle.applyTalkAct. */
export function applyCornMazeAct(act: string): boolean {
  if (act === "corn-maze-start") {
    startCornMazeRun();
    return true;
  }
  return false;
}

/** Called each overworld frame while in meadow (and resets cleanly if world/house/dungeon changes). */
export function stepCornMazeRun(dt: number, worldId: string) {
  if (!state.active) return;
  if (worldId !== "meadow" || live.house || live.dungeon || live.passedOut) {
    resetCornMazeRun();
    return;
  }
  // Pause countdown cleanly while talking or paused, without losing the run
  if (live.paused || live.talking || live.doorMath) return;

  // Anti-cheese: block kite/glider during an active timed run
  if (live.gliding || live.henGlide) {
    live.gliding = false;
    live.henGlide = false;
    live.hint = "No gliding during the bush maze race — run on foot!";
  }
  // Anti-cheese: cancel cleanly if mounted, flying, or airborne over the cornstalk walls
  const gy = heightAt(live.x, live.z);
  if (live.mounted || live.balloonRide || live.cheatFly || (inCornMazeBounds(live.x, live.z, 1) && live.y > gy + 2.4)) {
    resetCornMazeRun();
    sfx.miss();
    setCornMazeBanner("timeout", "Run Cancelled", "Stay on foot inside the bush maze! Talk to Farmer Barnaby to retry.", 3600);
    live.hint = "On foot only! Talk to Farmer Barnaby to try again.";
    return;
  }

  const res = stepCornMazeState(state, dt, live.x, live.z);
  syncLive();

  if (res === "won") {
    const elapsedS = Math.max(0.1, +state.elapsed.toFixed(1));
    const elapsedMs = Math.round(elapsedS * 1000);
    const g = useGame.getState();
    const q = { ...(g.quests ?? {}) };
    const prevBest = q.cornMazeBestMs ?? 0;
    const isNewBest = prevBest <= 0 || elapsedMs < prevBest;
    if (isNewBest) q.cornMazeBestMs = elapsedMs;
    q.cornMazeWon = 1;

    const alreadyOwned = ownsGear(q, "giant_glowing_sword");
    if (!alreadyOwned) {
      addGear(q, "giant_glowing_sword", 1);
      setEquipped(q, "melee", "giant_glowing_sword");
      useGame.setState({ quests: q, holding: "sword" });
      live.holding = "sword";
      setCornMazeBanner(
        "win",
        `MAZE COMPLETE! (${elapsedS.toFixed(1)}s)`,
        "Unlocked & Equipped: Giant Glowing Sword!",
        5600,
      );
      live.hint = "You won the Giant Glowing Sword! Swing it to see its golden glow!";
    } else {
      useGame.setState({ quests: q });
      const bestLabel = isNewBest ? "New Best Time!" : `Best: ${(q.cornMazeBestMs / 1000).toFixed(1)}s`;
      setCornMazeBanner("win", `MAZE COMPLETE! (${elapsedS.toFixed(1)}s)`, bestLabel, 4600);
      live.hint = `Finished in ${elapsedS.toFixed(1)}s! ${bestLabel}`;
    }

    // Celebratory fanfare audio
    playClip("maze-finish", 0.85);
    playFanfare("full");
    playCue("victory");
    sfx.ok();
  } else if (res === "timeout") {
    sfx.miss();
    setCornMazeBanner(
      "timeout",
      "Time's Up!",
      "So close! Talk to Farmer Barnaby to try again anytime.",
      4200,
    );
    live.hint = "Time's up! Talk to Farmer Barnaby outside the Start Arch to retry.";
  } else if (res === "cancelled") {
    live.hint = "Left the bush maze — talk to Farmer Barnaby anytime to race again.";
  }
}

export { CORN_MAZE_LIMIT_S };

let lastRustle = 0;
let rustleN = 0;
/** NUM-217: leafy rustle when the hero brushes a bush-maze hedge. */
export function playHedgeRustle() {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (now - lastRustle < 420) return;
  lastRustle = now;
  rustleN = (rustleN % 3) + 1;
  playClip("hedge-rustle-" + rustleN, 0.55, { rate: 0.94 + Math.random() * 0.12 });
}
