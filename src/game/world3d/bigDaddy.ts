/** Run 315 BIG_DADDY_BIKE (Payton): ★ Big Daddy summons one gold-and-black sportbike. Session only, not saved. */
import { live } from "./live";

/** Cruise cap (m/s). Faster than a horse gallop (20). */
export const BIKE_RUN = 30;
/** Short burst cap when you hit Slide. */
export const BIKE_BURST = 38;

export function onBike() {
  return live.mounted && live.rideKind === "bike";
}

export function bikeExists() {
  return live.bikeX != null && live.bikeZ != null;
}

export type BigDaddyResult = "spawn" | "call" | "on" | "house" | false;

/** Wand / cheat-box phrase: "big daddy", "Big Daddy", "bigdaddy" (any case or spacing). */
export function isBigDaddyCommand(text: string) {
  const compact = text.toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (compact.includes("bigdaddy")) return true;
  const ws = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return ws.includes("big") && ws.includes("daddy");
}


/** Spawn the bike beside the hero, or call it if it already exists. Never duplicates. Clears the old float. */
export function toggleBigDaddy(): BigDaddyResult {
  if (live.bigDaddy) live.bigDaddy = false;
  if (live.house) {
    live.hint = "Go outside first.";
    return "house";
  }
  if (onBike()) {
    live.hint = "You're on Big Daddy!";
    return "on";
  }
  if (live.mounted) {
    live.mounted = false;
    live.mountT = 0;
    live.dismountT = 0;
    live.rideKind = "";
    live.mountCool = 0.4;
  }
  live.sit = false;
  live.hop = null;
  live.cling = 0;
  live.zipping = false;
  live.crouch = false;
  live.gliding = false;
  live.swim = false;
  live.climbing = null;
  if (bikeExists()) {
    live.bikeCall = true;
    live.hint = "Big Daddy is on the way!";
    return "call";
  }
  const side = 2.15;
  live.bikeX = live.x + Math.cos(live.yaw) * side;
  live.bikeZ = live.z - Math.sin(live.yaw) * side;
  live.bikeYaw = live.yaw;
  live.bikeCall = false;
  live.hint = "Big Daddy!";
  return "spawn";
}
