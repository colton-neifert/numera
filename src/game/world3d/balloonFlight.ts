import { live } from "./live";
import { heightAt, POND, RIDE_AT, VX, VZ, WILD_POND, vPull } from "./field";
import { sfx } from "../audio";

/**
 * Run 152 BALLOON (Payton): Gale's balloon takes you places. Ten rupees, step in, and Gale's map opens (the camera
 * pulls up high). Tap a place: the balloon rises, flies there and sets down, and you step out. No walking or
 * swimming in the basket; foes ignore you while you're up (WorldCanvas aggro). After you walk off, Gale flies the
 * empty balloon home to the east field.
 */
export const BALLOON_PRICE = 10;
export const BALLOON_STOPS: { id: string; label: string; x: number; z: number }[] = [
  { id: "field", label: "Gale's field", x: RIDE_AT.x + 3, z: RIDE_AT.z + 3 },
  { id: "oak", label: "Oakstead", ...vPull(VX + 6, VZ + 14) },
  { id: "keep", label: "The Keep", ...vPull(6, -30) },
  // Run 158 (Payton): this pond sits inside Whispering Woods (WorldCanvas region box), so the stop says so.
  { id: "pond", label: "Whispering Woods pond", x: POND.x + 16, z: POND.z + 10 },
  { id: "shrine", label: "Old shrine", x: -76, z: 16 },
  { id: "hush", label: "Hush Wood", x: -222, z: -226 },
  { id: "wild", label: "Wild pond", x: WILD_POND.x + 26, z: WILD_POND.z + 6 },
];
export const CRUISE = 22;
const RISE = 2.2;
const FALL = 2.4;
const SPEED = 16;

export function openBalloonMap() {
  live.balloonMap = true;
  live.balloonFlying = false;
}
export function flyTo(x: number, z: number) {
  live.balloonFrom = { x: live.balloonX, z: live.balloonZ };
  live.balloonTo = { x, z };
  live.balloonAirT = 0;
  live.balloonMap = false;
  live.balloonFlying = true;
  sfx.wind();
}
export function flightDur() {
  const d = Math.hypot(live.balloonTo.x - live.balloonFrom.x, live.balloonTo.z - live.balloonFrom.z);
  return RISE + d / SPEED + FALL;
}
/** Where the flight puts the basket at time t: x, z and height above the ground. */
export function flightAt(t: number) {
  const dur = flightDur();
  const cruiseT = dur - RISE - FALL;
  const u = Math.min(1, Math.max(0, (t - RISE) / Math.max(0.01, cruiseT)));
  const e = u * u * (3 - 2 * u);
  const x = live.balloonFrom.x + (live.balloonTo.x - live.balloonFrom.x) * e;
  const z = live.balloonFrom.z + (live.balloonTo.z - live.balloonFrom.z) * e;
  let h: number;
  if (t < RISE) h = 2.4 + (CRUISE - 2.4) * smooth(t / RISE);
  else if (t < dur - FALL) h = CRUISE;
  else h = 0.35 + (CRUISE - 0.35) * (1 - smooth((t - (dur - FALL)) / FALL));
  return { x, z, h, done: t >= dur };
}
function smooth(u: number) {
  const c = Math.min(1, Math.max(0, u));
  return c * c * (3 - 2 * c);
}
/** Landed: step out beside the basket. */
export function landBalloon() {
  live.balloonRide = false;
  live.balloonFlying = false;
  live.balloonMap = false;
  live.balloonH = 0;
  live.x = live.balloonX + 1.7;
  live.z = live.balloonZ;
  live.y = heightAt(live.x, live.z);
  live.grounded = true;
  live.balloonAway = 0.001;
  sfx.ok();
}
/** Each frame while parked away from Gale: once you're well clear (or after a while), it goes home. */
export function tickBalloonHome(dt: number) {
  if (live.balloonAway <= 0 || live.balloonRide) return;
  live.balloonAway += dt;
  const far = Math.hypot(live.x - live.balloonX, live.z - live.balloonZ) > 30;
  if (far || live.balloonAway > 60) {
    live.balloonX = RIDE_AT.x;
    live.balloonZ = RIDE_AT.z;
    live.balloonAway = 0;
  }
}
