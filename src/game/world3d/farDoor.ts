/**
 * Run 235 (Payton's 8-temple plan, phase B): the Far Tower's HIGH DOOR. It sits on the tower's existing first
 * balcony (farTowerGeo: angle 0.4, y 19.2), far too high to walk to. A gold ring above it takes the grappling hook:
 * hook the ring and you are pulled up to the door. The lock has 8 marks, one per temple on Pip's trail; each cleared
 * temple lights one. All 8 lit: the door opens. (The tower inside, Onyx and Pip are later passes.)
 * Pure data + helpers (no React / three scene), so node tests can run them. The Far Tower mesh itself is unchanged.
 * New quest flags only: farDoorSeen (been up once), farDoorOpen (saw it open with all 8).
 */
import { allTemplesDone, templesCleared, TEMPLE_COUNT } from "../templePlan";

/** Same landmark as fieldLife.FAR_TOWER (duplicated so tests stay off the scene file). */
export const FD_TOWER = { x: -188, z: -12 };
/** The existing balcony in farTowerGeo: [angle, slab y, slab radius]. */
export const FD_BALCONY = { a: 0.4, y: 19.2, r: 6.2 };
export const FD_SEEN_QUEST = "farDoorSeen";
export const FD_OPEN_QUEST = "farDoorOpen";

/** Tower wall radius at a local height (farTowerGeo's third drum: 5.4 at y 18.2 -> 4.4 at y 34.2). */
export function wallR(y: number) {
  return 5.4 - ((y - 18.2) / 16) * 1.0;
}

/** Door look (Payton can restyle without code): stone arch, dark slab, 8 lock marks, gold ring above. */
export const FD_LOOK = {
  width: 1.7,
  height: 2.7,
  bottom: FD_BALCONY.y + 0.18,
  stone: "#5a5468",
  slab: "#2a2238",
  markOff: "#4a3c62",
  markOn: "#ffd250",
  ring: "#e8b830",
  openGlow: "#ffd98a",
};

const dir = { x: Math.cos(FD_BALCONY.a), z: Math.sin(FD_BALCONY.a) };
export const FD_DIR = dir;

/** Local (tower-group) point at radius r and height y on the door's side. */
export function doorLocal(r: number, y: number) {
  return { x: dir.x * r, y, z: dir.z * r };
}
/** World xz on the door's side at radius r. */
export function doorWorld(r: number) {
  return { x: FD_TOWER.x + dir.x * r, z: FD_TOWER.z + dir.z * r };
}
/** Yaw that makes a +z-facing plane face out of the tower on the door's side. */
export const FD_FACE_YAW = Math.atan2(dir.x, dir.z);
/** Hero yaw (rig faces -z at yaw 0) when he stands on the balcony looking at the door. */
export const FD_HERO_YAW = Math.atan2(dir.x, dir.z);

/** Ring above the door (local height) and its hook target out on the ground plane (just outside the tower solid). */
export const FD_RING_Y = FD_LOOK.bottom + FD_LOOK.height + 0.75;
export const FD_RING_TARGET_R = 10.3;
export const FD_RING_HIT_R = 1.5;

/** Where the hero stands on the balcony (local, in front of the door). */
export const FD_STAND = doorLocal(FD_BALCONY.r + 0.35, FD_BALCONY.y + 0.16);

export const FD_TIMING = { lift: 1.5, line: 1.7, open: 2.6, drop: 6.4, end: 7.6, canSkipAfter: 0.5 } as const;

export function canSkipFarDoor(t: number) {
  return t > FD_TIMING.canSkipAfter;
}

export function fdU(t: number, a: number, b: number) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a || 1)));
  return u * u * (3 - 2 * u);
}

/** How many of the 8 lock marks glow (one per cleared temple). */
export function marksLit(cleared: readonly string[]) {
  return templesCleared(cleared);
}
export function doorOpens(cleared: readonly string[]) {
  return allTemplesDone(cleared);
}

/** Short bubble line (fits one bubble) and the longer hint underneath. */
export function farDoorLines(cleared: readonly string[]): { bubble: string; hint: string } {
  const n = marksLit(cleared);
  if (doorOpens(cleared)) {
    return {
      bubble: "All 8 marks glow! It opens!",
      hint: "The high door swings open. Stairs go up into the dark. The magic crystal is up there!",
    };
  }
  return {
    bubble: `Locked! ${n} of ${TEMPLE_COUNT} marks glow.`,
    hint: `The high door has ${TEMPLE_COUNT} marks, one for each temple on the jewel trail. ${n} glow. Clear them all and it will open.`,
  };
}

/** Run 252: where the Far Tower inside starts (generic dungeon room 0 spawn) and where walking out puts you. */
export const TOWER_SPAWN = { x: 0, z: 16.2 };
/** Out on the grass in front of the high-door side, just past the hook-ring target. */
export function towerOutSpot() {
  return doorWorld(FD_RING_TARGET_R + 2.2);
}
/** Run 252: hooking the ring with all 8 marks lit takes you inside after the door opens (no drop back). */
export function farDoorEnters(cleared: readonly string[]) {
  return doorOpens(cleared);
}
/** In the cutscene, when an open door starts the walk-in fade (after the door has slid down). */
export const FD_ENTER_AT = FD_TIMING.open + 1.9;

/** Hint when near the tower on the door side (no cutscene). */
export function farDoorNearHint(hasHook: boolean, seen: boolean): string {
  if (seen) return hasHook ? "The high door. Hook the gold ring to go up again." : "The high door is up there, by the gold ring.";
  return hasHook
    ? "A gold ring shines up by a high door! Aim the grapple hook at it."
    : "A door, way up high, with a gold ring above it. Something that grabs rings could pull you up.";
}

/** Cutscene camera (local to the tower group): out in front of the balcony, a little to the side, looking at the door. */
export function farDoorCam(t: number) {
  const up = fdU(t, 0, FD_TIMING.lift);
  const side = { x: -dir.z, z: dir.x };
  const doorMidY = FD_LOOK.bottom + FD_LOOK.height * 0.55;
  const r = FD_BALCONY.r + 7.5;
  const y = 3 + (doorMidY + 1.6 - 3) * up;
  return {
    x: dir.x * r + side.x * 3.2,
    y,
    z: dir.z * r + side.z * 3.2,
    lx: dir.x * (FD_BALCONY.r - 0.6),
    ly: 2 + (doorMidY - 2) * up,
    lz: dir.z * (FD_BALCONY.r - 0.6),
  };
}

/**
 * Far Tower ledge fix: the little balcony by the high door is a real floor he can stand on, and the tower and the
 * balcony are solid up their whole height, so the kite cannot fly through them. The door itself keeps its lock.
 * Heights here are local to the tower group, whose origin is heightAt(FD_TOWER) - FD_GROUP_SINK.
 */
export const FD_GROUP_SINK = 0.12;
/** Top of the balcony slab (slab centre 19.2, thickness 0.32). */
export const FD_BALCONY_TOP = FD_BALCONY.y + 0.16;
const FD_BALCONY_BOTTOM = FD_BALCONY.y - 0.16;
const FD_BALCONY_SLAB_R = 1.4;
/** Above this local height the tower (crown and merlons, ~49 m) is passed over. */
export const FD_TOWER_TOP = 49.0;
/** Below this the old ground solid (r 9.8, up to ~4.2 m) already stops him. */
const FD_LOW_SOLID_TOP = 4.05;
const HERO_R = 0.32;
const HERO_H = 1.6;

/** Tower wall radius at a local height, following farTowerGeo's drums. */
export function towerBodyR(ly: number) {
  if (ly < 4.2) return 8.6 - (Math.max(0, ly) / 4.2) * 1.0;
  if (ly < 18.2) return 6.6 - ((ly - 4.2) / 14) * 1.0;
  if (ly < 34.2) return 5.4 - ((ly - 18.2) / 16) * 1.0;
  if (ly < 44.2) return 4.5 - ((ly - 34.2) / 10) * 0.7;
  return 5.4;
}

function balconyCentre() {
  return { x: FD_TOWER.x + dir.x * FD_BALCONY.r, z: FD_TOWER.z + dir.z * FD_BALCONY.r };
}

/** World y of the balcony top. */
export function farBalconyTopY(groupY: number) {
  return groupY + FD_BALCONY_TOP;
}

/** Is (x, z) over the little balcony slab (shrunk a little so he does not stand on the very lip)? */
export function onFarBalcony(x: number, z: number, pad = 0) {
  const c = balconyCentre();
  return Math.hypot(x - c.x, z - c.z) <= FD_BALCONY_SLAB_R - 0.08 + pad;
}

/** The balcony is a floor once he is at its level (coming down onto it), else 0. */
export function farBalconyFloor(x: number, z: number, feetY: number, groupY: number) {
  const top = farBalconyTopY(groupY);
  if (feetY <= top - 0.55) return 0;
  return onFarBalcony(x, z) ? top : 0;
}

/**
 * Push (x, z) out of the tower body above the old low solid, and out of the balcony slab when his body meets its
 * side or underside. Standing on the balcony top is never pushed. Returns null when nothing changed.
 */
/** On the kite the canopy rides above his head (~3.2 m over his feet) and spreads ~1.1 m to each side. */
export const KITE_TOP = 3.3;
export const KITE_HALF_SPAN = 1.0;
export function collideFarTower(x: number, z: number, feetY: number, groupY: number, kite = false) {
  const ly = feetY - groupY;
  const bodyH = kite ? KITE_TOP : HERO_H;
  const bodyR = kite ? KITE_HALF_SPAN : HERO_R;
  if (ly > FD_TOWER_TOP || ly < FD_LOW_SOLID_TOP) return null;
  let nx = x;
  let nz = z;
  let hit = false;
  // Tower wall: use the widest radius his body spans.
  const rr = Math.max(towerBodyR(ly), towerBodyR(Math.min(FD_TOWER_TOP, ly + bodyH))) + bodyR;
  const dx = nx - FD_TOWER.x;
  const dz = nz - FD_TOWER.z;
  const d = Math.hypot(dx, dz);
  if (d < rr) {
    const ux = d > 1e-4 ? dx / d : dir.x;
    const uz = d > 1e-4 ? dz / d : dir.z;
    nx = FD_TOWER.x + ux * rr;
    nz = FD_TOWER.z + uz * rr;
    hit = true;
  }
  // Balcony slab sides / underside.
  const onTop = ly >= FD_BALCONY_TOP - 0.22;
  if (!onTop && ly + bodyH > FD_BALCONY_BOTTOM) {
    const c = balconyCentre();
    const sr = FD_BALCONY_SLAB_R + bodyR;
    const bx = nx - c.x;
    const bz = nz - c.z;
    const bd = Math.hypot(bx, bz);
    if (bd < sr) {
      const ux = bd > 1e-4 ? bx / bd : dir.x;
      const uz = bd > 1e-4 ? bz / bd : dir.z;
      nx = c.x + ux * sr;
      nz = c.z + uz * sr;
      hit = true;
    }
  }
  return hit ? { x: nx, z: nz } : null;
}

/**
 * NUM-164: once the ledge fix leaves him standing on the balcony, the gold ring's hook target sits out past the
 * balcony (behind him), so he could not try the door again from up there. Standing on the balcony near the door,
 * walking into it or pressing the action button tries it: all 8 lit opens it and takes him in, otherwise the
 * bubble says how many marks glow.
 */
export function onBalconyNearFarDoor(x: number, z: number, feetY: number, groupY: number) {
  const top = farBalconyTopY(groupY);
  if (feetY < top - 0.6 || feetY > top + 1.2) return false;
  return onFarBalcony(x, z, 0.45);
}

/** He has walked in toward the door from the standing spot (stand is at radius FD_BALCONY.r + 0.35). The door
 *  stops him at about FD_BALCONY.r + 0.08, so the line sits between that and the standing spot. */
export function walkedIntoFarDoor(x: number, z: number) {
  const along = (x - FD_TOWER.x) * dir.x + (z - FD_TOWER.z) * dir.z;
  return along < FD_BALCONY.r + 0.22;
}

/** Seconds the balcony door bubble stays up. */
export const FD_BALCONY_BUBBLE_S = 3.2;
