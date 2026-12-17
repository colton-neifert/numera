/**
 * Run 397 HORSE_TROT_IN: when the Firefly Whistle calls Bramble she comes in on a short, skippable cinematic:
 * a gallop that eases to a canter and a trot as she nears, dust off dry ground, hoofbeats that follow the ground
 * (grass, dirt road, rock, splashing water), shallow puddles and streams are fine, but she stops at deep water
 * (the pond, the moat) and waits on the bank instead of swimming.
 * Pure helpers only (the scene code lives in actors.tsx / shortCine.tsx / horseDust.tsx).
 */
import { heightAt, pondWetU, moatRing, onDrawbridge, footKind, standingInWater, mainPondSwimY, bigLakeSwimY, seaSwimY } from "./field";
import { trotInStart as trotInStartWith, type HoofGround } from "./horseCallMath";

export { HORSE_CINE_S, HORSE_CINE_FROM, callSpeed, horseDustRate, turnToward, type HoofGround } from "./horseCallMath";

/** Deep water a called horse will not walk into (shallow puddles, fords and streams are fine). */
export function deepForHorse(x: number, z: number): boolean {
  // Anywhere the hero would have to swim: the main lake by its real depth (pondWetU alone let her wade 6 m in).
  return mainPondSwimY(x, z) != null || bigLakeSwimY(x, z) != null || seaSwimY(x, z) != null || pondWetU(x, z) > 0.62 || (moatRing(x, z) > 0.42 && !onDrawbridge(x, z));
}

/** What her hooves land on. A steep grassy slope reads as bare rock (Payton's rocky hills). */
export function horseGround(x: number, z: number): HoofGround {
  if (standingInWater(x, z)) return "water";
  const k = footKind(x, z);
  if (k !== "grass") return k;
  const e = 0.9;
  const slope = Math.max(Math.abs(heightAt(x + e, z) - heightAt(x - e, z)), Math.abs(heightAt(x, z + e) - heightAt(x, z - e))) / (2 * e);
  return slope > 0.55 ? "stone" : "grass";
}

/** Where a far-away horse picks up the trot-in (see horseCallMath), avoiding deep water. */
export function trotInStart(hx: number, hz: number, px: number, pz: number) {
  return trotInStartWith(hx, hz, px, pz, deepForHorse);
}

/**
 * The trot-in camera: low, beside and a little behind the hero, framing him and the horse coming in.
 * u is 0..1 through the cinematic. Returns a shotCam.
 */
export function trotInCam(px: number, py: number, pz: number, hx: number, hy: number, hz: number, u: number) {
  const dx = hx - px;
  const dz = hz - pz;
  const d = Math.hypot(dx, dz) || 1;
  const fx = dx / d;
  const fz = dz / d;
  // Side vector (to the hero's right of the line to her), so both read on screen.
  const sx = fz;
  const sz = -fx;
  const back = 4.6 - u * 0.8;
  const side = 2.4;
  const x = px - fx * back + sx * side;
  const z = pz - fz * back + sz * side;
  const y = Math.max(py + 1.9, heightAt(x, z) + 1.6);
  const look = Math.min(d, 9) * (0.55 + u * 0.2);
  return { x, y, z, lx: px + fx * look, ly: Math.max(py, hy) + 1.1, lz: pz + fz * look };
}
