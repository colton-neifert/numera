/** NUM-177: body hits use recorded thumps; only contact with metal armor or metal shields clangs. */
export type FoeHitSound = "thump" | "metal" | "wood" | "stone";
export const BODY_HIT_CLIPS = ["hit-thump-1", "hit-thump-2", "hit-thump-3", "hit-thump-4"] as const;
export const BODY_HIT_VOLUME = { normal: 0.7, heavy: 1.3 } as const;
export const BODY_HIT_RATE = { normal: 1, heavy: 0.86 } as const;

let last = -1;
export function pickBodyHit(heavy = false) {
  let i = last < 0 ? Math.floor(Math.random() * BODY_HIT_CLIPS.length) : Math.floor(Math.random() * (BODY_HIT_CLIPS.length - 1));
  if (last >= 0 && i >= last) i++;
  last = i;
  return {
    clip: BODY_HIT_CLIPS[i]!,
    volume: heavy ? BODY_HIT_VOLUME.heavy : BODY_HIT_VOLUME.normal,
    rate: (heavy ? BODY_HIT_RATE.heavy : BODY_HIT_RATE.normal) * (0.96 + Math.random() * 0.08),
  };
}

const TEMPLE_CREATURES = new Set(["grove", "lake", "marsh", "crater", "grave", "ridge", "tower"]);

export function fieldHitSound(kind: string, world = ""): FoeHitSound {
  const k = kind.toLowerCase();
  // These temples replace the armored Hollow Warden with their own creatures; Spire has a robot owl,
  // and the keep has King Malverak in armor.
  if (k === "warden") return TEMPLE_CREATURES.has(world) ? "thump" : "metal";
  if (["leftover", "armoredfang", "stonefang", "hollowknight", "gloomknight", "ironhulk", "ironback", "metal"].includes(k)) return "metal";
  if (/^(metal|steel|iron|armou?red)[-_]?/.test(k) && (/metal|steel/.test(k) || /^armou?red/.test(k))) return "metal";
  return "thump";
}

export function soldierHitSound(kind: string, front = true): FoeHitSound {
  if (kind === "hollowknight") return "metal";
  // Cinderjaws have an iron chest plate; their backs are scales.
  if (kind === "cinderjaw" && front) return "metal";
  return "thump";
}

export function soldierGuardSound(kind: string, shield: string): FoeHitSound {
  if (kind === "frostmaw") return "thump"; // hide and ice shields
  if (kind === "thornkin" || shield === "wooden_shield" || shield === "bark_shield") return "wood";
  if (["iron_shield", "spiked_shield", "tower_shield", "relic_shield"].includes(shield)) return "metal";
  return "thump";
}

export function compendiumHitSound(sp: string, glance = false, armorFront = false): FoeHitSound {
  if (sp === "ironback" || sp === "gloomknight" || sp === "ironhulk") return glance || armorFront ? "metal" : "thump";
  if (glance) {
    if (sp === "rattlebones" || sp === "maskedgob" || sp === "maskedcolossus") return "wood";
    if (sp === "stonesentry" || sp === "sentinelnight" || sp === "rubblehulk" || sp === "cairntitan") return "stone";
  }
  return "thump";
}
