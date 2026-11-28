/**
 * Run 337 HOPPER_LOOT: what a defeated island critter leaves behind.
 * Normal animals drop raw meat (cooks at a fire for more hearts). Gross / bog critters drop a clean creature
 * part (bone, horn, tooth or scale) instead of meat — never guts. Part ids sell to traveling traders who walk the island with a big backpack.
 */
export const PART_IDS = ["bone", "horn", "tooth", "scale"] as const;
export type PartId = (typeof PART_IDS)[number];
export type LootKind = "meat" | PartId;

export const PARTS: Record<PartId, { name: string; blurb: string }> = {
  bone: { name: "Old Bone", blurb: "A clean bone from a creature. A traveling trader will buy this." },
  horn: { name: "Curved Horn", blurb: "A hard little horn. A traveling trader will buy this." },
  tooth: { name: "Sharp Tooth", blurb: "A pointy tooth. A traveling trader will buy this." },
  scale: { name: "Bog Scale", blurb: "A slick green scale. A traveling trader will buy this." },
};

export const LOOT_MAX = 99;

/** Per hopper kind. Ember, Frost, Dune and Bark hoppers are animals (meat). The Bog Hopper is the gross one (a scale). */
export const FOE_DROPS: Record<string, LootKind> = {
  ember: "meat",
  frost: "meat",
  dunes: "meat",
  pine: "meat",
  marsh: "scale",
};

export function foeDrop(kind: string): LootKind {
  return FOE_DROPS[kind] ?? "meat";
}

export function isPartId(id: string): id is PartId {
  return (PART_IDS as readonly string[]).includes(id);
}

export function isLootKind(id: string): id is LootKind {
  return id === "meat" || isPartId(id);
}

export function lootName(kind: LootKind) {
  return kind === "meat" ? "Raw Meat" : PARTS[kind].name;
}

export function normParts(raw: unknown): Partial<Record<PartId, number>> {
  const out: Partial<Record<PartId, number>> = {};
  if (!raw || typeof raw !== "object") return out;
  const rec = raw as Record<string, unknown>;
  for (const id of PART_IDS) {
    const n = rec[id];
    if (typeof n === "number" && Number.isFinite(n) && n > 0) out[id] = Math.min(LOOT_MAX, Math.floor(n));
  }
  return out;
}
