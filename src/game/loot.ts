/**
 * Run 337 HOPPER_LOOT: what a defeated island critter leaves behind.
 * Normal animals drop raw meat (cooks at a fire for more hearts). Gross / bog critters drop a clean creature
 * part (bone, horn, tooth or scale) instead of meat. Part ids sell to traveling traders who walk the island with a big backpack.
 *
 * NUM-124 MORE_DROPS (Kal, Dec 22: "make more things for enemies when you kill them, like more guts and stuff like that,
 * not just a sharp tooth"): camp soldiers no longer always leave a Sharp Tooth; every enemy family leaves parts that fit
 * it, picked from a small table, including cartoony (not gory) Gooey Guts, Curved Claws, Soft Feathers, Shiny Shells,
 * Pointy Stingers, Wobbly Jelly, Big Tusks and Sticky Silk. The wild foes around the island (CompendiumFoes) also leave a
 * fitting part next to their coins / hearts.
 */
// NUM-8 FORAGE: wildflowers, herbs, acorns and pinecones picked off the ground are Materials too (traders buy them).
export const FORAGE_PART_IDS = ["sunblossom", "skybell", "mint", "acorn", "pinecone"] as const;
export const CREATURE_PART_IDS = ["bone", "horn", "tooth", "scale", "guts", "claw", "feather", "shell", "stinger", "jelly", "tusk", "silk"] as const;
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
  // NUM-124: new creature parts. Cartoony and silly, never gory.
  guts: { name: "Gooey Guts", blurb: "A squishy purple coil of cartoon guts. Gross, but a traveling trader will buy this." },
  claw: { name: "Curved Claw", blurb: "A sharp curved claw. A traveling trader will buy this." },
  feather: { name: "Soft Feather", blurb: "A soft feather from a flying creature. A traveling trader will buy this." },
  shell: { name: "Shiny Shell", blurb: "A hard shiny shell piece from a bug or a turtle. A traveling trader will buy this." },
  stinger: { name: "Pointy Stinger", blurb: "A pointy stinger. Watch out, it still looks pokey! A traveling trader will buy this." },
  jelly: { name: "Wobbly Jelly", blurb: "A wobbly blob of jelly that still jiggles. A traveling trader will buy this." },
  tusk: { name: "Big Tusk", blurb: "A big curved tusk. A traveling trader will buy this." },
  silk: { name: "Sticky Silk", blurb: "A little bundle of sticky spider silk. A traveling trader will buy this." },
  sunblossom: { name: "Sunblossom", blurb: "A big sunny yellow wildflower from the meadows. Traders buy them for dyes." },
  skybell: { name: "Skybell Flower", blurb: "Little blue bells on a bent stem. They grow on hillsides and by the water. Traders buy them." },
  mint: { name: "Meadow Mint", blurb: "A fresh green herb that grows near lakes and in the grass. It smells cool. Traders buy it." },
  acorn: { name: "Acorn", blurb: "A shiny brown acorn with a little cap, from under the oaks. Traders buy them." },
  // NUM-108: glowing fireflies caught in the dark woods (only the special golden ones can be caught).
  firefly: { name: "Firefly", blurb: "A little golden firefly caught in the dark woods before it flew too high. It still glows softly. Traveling traders buy them." },
  pinecone: { name: "Pinecone", blurb: "A woody pinecone from the pine forests. Traders buy them for kindling." },
};

export const LOOT_MAX = 99;

/** Per hopper kind. Ember, Frost, Dune and Bark hoppers are animals (meat). The Bog Hopper is the gross one (a scale or guts). */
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

/** NUM-124: pick one entry from a drop table with u in [0,1). */
function pick<T>(table: readonly T[], u: number): T {
  const i = Math.min(table.length - 1, Math.max(0, Math.floor((Number.isFinite(u) ? u : 0) * table.length)));
  return table[i]!;
}

/** NUM-124: the Bog Hopper sometimes leaves Gooey Guts instead of its scale. Other hoppers still drop meat. */
export function hopperDrop(kind: string, u: number): LootKind {
  if (kind === "marsh") return pick<LootKind>(["scale", "guts", "scale", "guts"], u);
  return foeDrop(kind);
}

/** NUM-124: camp soldiers leave parts that fit them (was always a Sharp Tooth). */
export const SOLDIER_PARTS: Record<string, readonly CreaturePartId[]> = {
  rustback: ["claw", "bone", "tooth", "claw"],
  thornkin: ["shell", "claw", "silk"],
  cinderjaw: ["tusk", "tooth", "bone"],
  dunejackal: ["claw", "tooth", "bone"],
  frostmaw: ["horn", "claw", "tooth"],
  hollowknight: ["bone", "bone", "guts"],
};

export function soldierPart(kind: string, u: number): CreaturePartId {
  return pick(SOLDIER_PARTS[kind] ?? ["tooth", "bone", "claw"], u);
}

/**
 * NUM-124: wild foes (compendium species) leave a fitting part. null = no part (plants, rocks, bombs, magic).
 * A table with repeats weights the pick.
 */
export const WILD_PARTS: Record<string, readonly CreaturePartId[] | null> = {
  tuskrump: ["tusk", "tusk", "tooth"],
  hogbrute: ["tusk", "tooth", "bone"],
  maskedgob: ["tooth", "claw", "bone"],
  grubgob: ["tooth", "claw", "guts"],
  flitwing: ["feather", "feather", "claw"],
  frostwing: ["feather", "feather", "claw"],
  cinderwing: ["feather", "feather", "claw"],
  rookbeak: ["feather", "feather", "feather", "claw"],
  snapvine: ["guts", "silk"],
  brambleback: ["shell", "guts"],
  hopplegs: ["claw", "shell", "guts"],
  emberhop: ["claw", "shell", "guts"],
  stingtail: ["stinger", "stinger", "shell", "claw"],
  gritant: ["shell", "claw"],
  shellbug: ["shell", "shell", "claw"],
  ironback: ["shell", "shell", "horn"],
  webskitter: ["silk", "silk", "guts"],
  broodweaver: ["silk", "silk", "guts", "claw"],
  hangspinner: ["silk", "bone", "guts"],
  gildedhang: ["silk", "silk", "bone"],
  hisslet: ["scale", "scale", "guts"],
  ropesnap: ["scale", "guts"],
  coilcrusher: ["scale", "scale", "tooth", "guts"],
  rattlebones: ["bone", "bone", "guts"],
  bonesarcher: ["bone", "bone", "guts"],
  shambler: ["bone", "guts", "guts"],
  wrapwalker: ["bone", "guts"],
  tombshuffler: ["bone", "guts"],
  needlewasp: ["stinger", "stinger", "feather"],
  buzzbee: ["stinger", "feather", "feather"],
  dashclaw: ["claw", "claw", "tooth", "feather"],
  snapshell: ["shell", "shell", "scale"],
  boulderback: ["shell", "shell", "scale"],
  reedarcher: ["scale", "claw", "tooth"],
  finfolk: ["scale", "scale", "tooth"],
  finfolkspear: ["scale", "scale", "tooth"],
  glowgulper: ["scale", "jelly"],
  snapfin: ["scale", "jelly"],
  gulpblob: ["jelly", "jelly", "guts"],
  blazejelly: ["jelly", "jelly"],
  frostjelly: ["jelly", "jelly"],
  glimmerbub: ["jelly", "guts"],
  bubbleclutch: ["jelly"],
  cragmaw: ["tooth", "tusk", "scale", "bone"],
  cragpup: ["tooth", "scale", "bone"],
  gloomknight: ["bone", "claw"],
  ironhulk: ["bone", "claw"],
  gullbrig: ["tooth", "bone"],
  lanternwisp: ["jelly", "guts"],
  // plants, stone, bombs, magic and wind leave no creature parts
  stonesentry: null,
  sentinelnight: null,
  maskedcolossus: null,
  hexrobe: null,
  duskmage: null,
  tidemage: null,
  stonemage: null,
  whirlgust: null,
  fusemouse: null,
  blastbloom: null,
  bomblet: null,
  mossgolem: null,
  thornhulk: null,
  rubblehulk: null,
  cairntitan: null,
  magmahulk: null,
};

export function wildPart(sp: string, u: number): CreaturePartId | null {
  const t = WILD_PARTS[sp];
  if (t === null) return null;
  return pick(t ?? ["bone", "tooth", "claw"], u);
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
