/**
 * Run 291 NO_ENEMIES (Payton, Nov 24: "take allll of them away ... add new realistic enemies later").
 * One switch for every monster in the game: field foes, temple foes, wardens, the three temple beasts,
 * Snapjaws, ember bats, drift jellies and the compendium foes. Peaceful animals are untouched.
 *
 * Off (the default): nothing hostile spawns, and anything that needed a kill to move on opens by itself
 * (fight-room doors, boss bars, the wardens' clear stones, the Far Tower's top door, the jewels after the beasts).
 * `?enemies=1` in the address brings them all back for testing; `?enemies=0` forces them off.
 * Saves are untouched: kills already saved stay saved, and nothing new is written until a peaceful clear happens.
 */
export const ENEMIES_ENABLED = false;

let cached: boolean | null = null;

function readFlag(): boolean {
  try {
    if (typeof window !== "undefined" && window.location) {
      const q = new URLSearchParams(window.location.search).get("enemies");
      if (q === "1" || q === "on") return true;
      if (q === "0" || q === "off") return false;
    }
  } catch {
    /* no window (node / tests) */
  }
  return ENEMIES_ENABLED;
}

/** True when monsters spawn. Read once per page load (the flag never changes mid-game). */
export function enemiesOn(): boolean {
  if (cached === null) cached = readFlag();
  return cached;
}

/** Tests only: force the switch (null = read the address / default again). */
export function setEnemiesForTest(on: boolean | null) {
  cached = on;
}
