/**
 * Run 515 ENEMY_MUSIC (NUM-77): how many camp soldiers (Rustbacks, Thornkin, Cinderjaws, Dune Jackals, Frostmaws,
 * Hollow Knights) have spotted the hero and are fighting him right now. Soldiers.tsx publishes it every frame; the music
 * check (music.ts) reads it so the enemy music fades in when a camp soldier notices him. No imports.
 */
type CampLike = { camp?: { id: string }; units: { s: { alerted: boolean; st: string } }[] };

let camps: CampLike[] | null = null;

const DEAD = new Set(["fall", "char", "crumble", "gone"]);

export function publishSoldierCamps(c: CampLike[] | null) {
  camps = c;
}

/** Camps whose soldiers have all been defeated no longer need sneaking music. */
export function clearedSoldierCamps(): Set<string> {
  const out = new Set<string>();
  if (camps) for (const c of camps) if (c.camp && c.units.length && c.units.every((u) => DEAD.has(u.s.st))) out.add(c.camp.id);
  return out;
}

/** Alerted soldiers that are still alive (chasing, attacking, recovering, going back...). */
export function alertedSoldiers(): number {
  if (!camps) return 0;
  let n = 0;
  for (const c of camps) for (const u of c.units) if (u.s.alerted && !DEAD.has(u.s.st)) n++;
  return n;
}
