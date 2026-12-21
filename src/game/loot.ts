/**
 * Run 337 HOPPER_LOOT: what a defeated island critter leaves behind.
 * Normal animals drop raw meat (cooks at a fire for more hearts). Gross / bog critters drop a clean creature
 * part (bone, horn, tooth or scale) instead of meat — never guts. Part ids sell to traveling traders who walk the island with a big backpack.
 */
// NUM-8 FORAGE: wildflowers, herbs, acorns and pinecones picked off the ground are Materials too (traders buy them).
export const FORAGE_PART_IDS = ["sunblossom", "skybell", "mint", "acorn", "pinecone"] as const;
export const CREATURE_PART_IDS = ["bone", "horn", "tooth", "scale"] as const;
export const PART_IDS = [...CREATURE_PART_IDS, ...FORAGE_PART_IDS, "firefly"] as const;
export type PartId = (typeof PART_IDS)[number];
/** Only creature parts drop from critters (forage materials are picked off the ground). */
export type CreaturePartId = (typeof CREATURE_PART_IDS)[number];
export type LootKind = "meat" | CreaturePartId;

export const PARTS: Record<PartId, { name: string; blurb: string }> = {
  bone: { name: "Old Bone", blurb: "A clean bone from a creature. A traveling trader will buy this." },
  horn: { name: "Curved Horn", blurb: "A hard little horn. A traveling trader will buy this." },
  tooth: { name: "Sharp Tooth", blurb: "A pointy tooth. A traveling trader will buy this." },
  scale: { name: "Bog Scale", blurb: "A slick green scale. A traveling trader will buy this." },
  sunblossom: { name: "Sunblossom", blurb: "A big sunny yellow wildflower from the meadows. Traders buy them for dyes." },
  skybell: { name: "Skybell Flower", blurb: "Little blue bells on a bent stem. They grow on hillsides and by the water. Traders buy them." },
  mint: { name: "Meadow Mint", blurb: "A fresh green herb that grows near lakes and in the grass. It smells cool. Traders buy it." },
  acorn: { name: "Acorn", blurb: "A shiny brown acorn with a little cap, from under the oaks. Traders buy them." },
  // NUM-108: glowing fireflies caught in the dark woods (only the special golden ones can be caught).
  firefly: { name: "Firefly", blurb: "A little golden firefly caught in the dark woods before it flew too high. It still glows softly. Traveling traders buy them." },
  pinecone: { name: "Pinecone", blurb: "A woody pinecone from the pine forests. Traders buy them for kindling." },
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
  return id === "meat" || (CREATURE_PART_IDS as readonly string[]).includes(id);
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
