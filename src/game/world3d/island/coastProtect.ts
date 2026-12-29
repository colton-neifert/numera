/**
 * NUM-170: places the rough coast must not flood or cut off.
 * Plain coordinates only: the Duskspire and Alderhaven rule files import islandShape, so islandShape
 * cannot import them back. scripts/num170-coast.test.mjs checks these copies against the source tables.
 * r = radius (m) around the spot kept as it was; dry = the spot must end up dry even if it sat in the wet sand.
 */
export type CoastKeep = { id: string; x: number; z: number; r: number; dry?: boolean };

export const COAST_KEEP: readonly CoastKeep[] = [
  // Duskspire Keep: the castle covers almost its whole small island.
  { id: "duskspire-site", x: 1930, z: -220, r: 104 },
  { id: "duskspire-waystone", x: 1858, z: -220, r: 30 },
  { id: "duskspire-landing", x: 1846, z: -220, r: 30 },
  // Middle Sound ferries and their landings.
  { id: "ferry-west-sound", x: 1588, z: -220, r: 36 },
  { id: "sound-spot", x: 1510, z: -220, r: 36 },
  { id: "ferry-alderhaven", x: 2548, z: -420, r: 40 },
  { id: "alderhaven-harbor", x: 2560, z: -420, r: 36 },
  // Alderhaven village.
  { id: "alderhaven", x: 2680, z: -420, r: 100 },
  // Desert chest sat in the wet sand; keep it dry.
  { id: "chest-desert", x: 1222, z: -798, r: 34, dry: true },
  { id: "desert-land", x: 1180, z: -780, r: 40 },
  { id: "desert-trip", x: 1140, z: -760, r: 36 },
  // South beach, ruins, painting door.
  { id: "paint-door", x: -420, z: -1480, r: 40 },
  { id: "south-beach", x: -40, z: -1335, r: 50 },
  { id: "ruins", x: 40, z: -1380, r: 46 },
  { id: "ruins-chest", x: 40, z: -1374, r: 30 },
  { id: "river-mouth", x: 14, z: -1400, r: 36 },
  // Other named islands and coastal waystones.
  { id: "lantern", x: 1480, z: -1560, r: 60 },
  { id: "ferncrest", x: 1860, z: 920, r: 70 },
  { id: "cinderwake", x: -2150, z: -2050, r: 70 },
  { id: "driftwood", x: 3760, z: 1680, r: 70 },
  { id: "farwest", x: -4000, z: -300, r: 60 },
  { id: "cloud-pier", x: -160, z: 3460, r: 50 },
  { id: "marsh", x: -820, z: -820, r: 50 },
  { id: "swamp", x: -1020, z: -820, r: 46 },
  { id: "swamp-chest", x: -1036, z: -812, r: 30 },
  { id: "geyser", x: 1480, z: -220, r: 30 },
  { id: "conch", x: 1580, z: 180, r: 30 },
  { id: "crab", x: 1640, z: 140, r: 26 },
  // Additional authored coastal objects and access to the southern raft.
  { id: "duskspire-dock", x: 1825, z: -220, r: 30 },
  { id: "lost-cart", x: -920, z: -860, r: 24 },
  { id: "fox", x: 920, z: 1080, r: 20 },
  { id: "red-shroom", x: 640, z: -920, r: 20 },
  { id: "valley-arch", x: -420, z: -1200, r: 30 },
  { id: "valley-camp", x: 140, z: -1400, r: 28 },
  { id: "south-camp", x: 70, z: -1450, r: 20 },
  { id: "south-light", x: 80, z: -1720, r: 20 },
  { id: "east-secret", x: 1400, z: 400, r: 22 },
  { id: "south-actor", x: -160, z: -1100, r: 18 },
  { id: "canyon-river", x: 1560, z: 291, r: 20 },
  { id: "canyon-river-mouth", x: 1640, z: 280, r: 20 },
  { id: "shore-tree-sw", x: -1029.55, z: -1037.6, r: 8 },
  { id: "shore-tree-se-1", x: 779.87, z: -1051.38, r: 8 },
  { id: "shore-tree-se-2", x: 723.87, z: -1183.01, r: 8 },
];

/** Road stretches near the shore that must stay walkable (sampled as a chain of kept discs). */
export const COAST_KEEP_PATHS: readonly { id: string; pts: readonly (readonly [number, number])[]; r: number }[] = [
  { id: "south-road", pts: [[8, -360], [40, -1400]], r: 26 },
  { id: "north-road", pts: [[-40, 900], [-100, 2000], [-160, 3460]], r: 26 },
  { id: "east-road", pts: [[800, -200], [1800, -320]], r: 26 },
];

/** Ferry crossings: preserve the original water as well as both landings. */
export const COAST_KEEP_FERRIES: readonly { id: string; pts: readonly (readonly [number, number])[]; r: number }[] = [
  { id: "ferry-crossing-west", pts: [[1588, -220], [1852, -220]], r: 22 },
  { id: "ferry-crossing-dusk", pts: [[1820, -220], [2045, -281]], r: 22 },
  { id: "ferry-crossing-east", pts: [[2040, -286], [2560, -420]], r: 22 },
  { id: "ferry-crossing-alderhaven", pts: [[2548, -420], [2040, -278], [1990, -260]], r: 22 },
  { id: "south-raft", pts: [[-40, -1540], [-40, -1760]], r: 24 },
];
