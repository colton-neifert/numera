/** East-west gorge. The cliffs are the border. The bridge and the floor trails are the ways across. */

export const N_WALL = -266;
export const S_WALL = -312;
export const WALL_HALF = 7;
export const CANYON_X0 = -400;
export const CANYON_X1 = 400;
export const DECK = 13;
export const RIVER_Z = -289;
/** Run 117: the south trail crosses the gorge here: notch in the north wall, trunk over the river, cleft in the south wall. */
export const NOTCH_X = -197;
export const CLEFT_X = -210;

function inside(z: number, wall: number) {
  return Math.abs(z - wall) < WALL_HALF + 0.6;
}

export function onDeck(x: number, z: number) {
  if (Math.abs(x) > 3.6) return false;
  return z < N_WALL + 20 && z > S_WALL - 20;
}

export function canyonLift(x: number, z: number) {
  let h = 0;
  if (onDeck(x, z)) {
    const northStart = N_WALL + 16;
    const southEnd = S_WALL - 16;
    if (z >= northStart || z <= southEnd) h = 0;
    else if (z > N_WALL) h = DECK * ((northStart - z) / (northStart - N_WALL));
    else if (z < S_WALL) h = DECK * ((z - southEnd) / (S_WALL - southEnd));
    else h = DECK;
  }
  // Run 117: the south trail's notch (x -197) cuts the shelf; its old 7 m ramp at x -200 stood across the notch floor.
  // Run 505 NO_CANYON_WALLS (Kal t1432u): kept. This 7 m grassy shelf along the gorge's north side carries the Hush
  // Wood south trail and the high rest ledges (movement-419 checks rock above them); it is terrain, not a wall.
  if (x < -60 && x > -210 && Math.abs(x - NOTCH_X) > 6 && Math.abs(z - (N_WALL - WALL_HALF - 1.8)) < 1.7) {
    h = Math.max(h, 7);
  }
  if (Math.abs(x - NOTCH_X) < 1.3 && Math.abs(z - RIVER_Z) < 3) h = Math.max(h, 0.75); // walk on the fallen trunk
  // Run 505 NO_CANYON_WALLS: the 8 m lookout block on the north wall went with the walls.
  return h;
}

function gapOpen(x: number, wall: "n" | "s", slab: boolean) {
  if (Math.abs(x) < 5.2) return true;
  if (wall === "n" && Math.abs(x + 180) < 5) return true;
  if (wall === "n" && Math.abs(x - NOTCH_X) < 4.5) return true;
  if (wall === "s" && Math.abs(x - CLEFT_X) < 5) return true;
  if (wall === "s" && Math.abs(x + 120) < 4.5) return true;
  if (wall === "s" && slab && Math.abs(x - 170) < 3.4) return true;
  return false;
}

/** Low rolling banks where the tall canyon walls stood: gentle (slope < 0.3), fading out past the wall ends. */
function bankAt(x: number, z: number, wall: number, seed: number) {
  const dz = (z - wall) / 13;
  if (Math.abs(dz) >= 1) return 0;
  const across = 0.5 + 0.5 * Math.cos(Math.PI * dz);
  const ends = Math.min(1, Math.max(0, (CANYON_X1 + 10 - Math.abs(x)) / 50));
  if (ends <= 0) return 0;
  const roll =
    0.55 +
    0.25 * Math.sin(x * 0.021 + seed) +
    0.14 * Math.sin(x * 0.047 + seed * 2.3) +
    0.08 * Math.sin(x * 0.093 - seed);
  return 3.4 * across * roll * ends * ends * (3 - 2 * ends);
}
/** The ranch (pen 84,-276, rancher 82,-283, tea seller 93,-284) stays flat: banks fade out within ~34 m of it. */
export const RANCH_FLAT = { x: 87, z: -280, r0: 22, r1: 36 };
export function canyonBankLift(x: number, z: number) {
  const d = Math.hypot(x - RANCH_FLAT.x, z - RANCH_FLAT.z);
  if (d < RANCH_FLAT.r0) return 0;
  const t = Math.min(1, (d - RANCH_FLAT.r0) / (RANCH_FLAT.r1 - RANCH_FLAT.r0));
  return Math.max(bankAt(x, z, N_WALL, 1.3), bankAt(x, z, S_WALL, 4.1)) * t * t * (3 - 2 * t);
}

export function collideCanyon(nx: number, nz: number, slab: boolean): { x: number; z: number } | null {
  if (nx < CANYON_X0 || nx > CANYON_X1) return null;
  if (onDeck(nx, nz)) return null;
  // Run 505 NO_CANYON_WALLS (Kal t1432u): the tall walls are gone, replaced by low rolling banks, so nothing
  // blocks walking across where they stood. The river, the old south-side block and the bridge stay as they were.
  const inGap = nz < N_WALL - WALL_HALF && nz > S_WALL + WALL_HALF;
  if (inGap && Math.abs(nz - RIVER_Z) < 2.15 && nx > -250 && nx < 180 && Math.abs(nx) > 16) {
    const stones = [-86, -62];
    if (stones.some((s) => Math.hypot(nx - s, nz - RIVER_Z) < 1.15)) return null;
    if (slab && Math.abs(nx + 40) < 2.2) return null;
    if (Math.abs(nx - NOTCH_X) < 1.3) return null; // the fallen trunk
    return { x: nx, z: nz < RIVER_Z ? RIVER_Z - 2.5 : RIVER_Z + 2.5 };
  }
  if (Math.abs(nx + 2) < 7 && Math.abs(nz - (S_WALL - 26)) < 2.8 && nx < 6) {
    return { x: nx, z: nz > S_WALL - 26 ? S_WALL - 22 : S_WALL - 30 };
  }
  return null;
}
