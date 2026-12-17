/** Designed climb faces (walls.tsx draws them). Pure data, shared with wallSolids.ts. */
export type Face = {
  id: string;
  x: number;
  z: number;
  along: "x" | "z";
  /** -1: climb from the lesser side. +1: climb from the greater side. */
  side: 1 | -1;
  half: number;
  h: number;
  vine: boolean;
  prize: "coins" | "heart" | "heal" | "arrows";
  n?: number;
  line: string;
};

/** Designed faces only. A plain cliff is not one of these. */
export const FACES: Face[] = [
  {
    id: "west",
    x: -108,
    z: -72,
    along: "z",
    side: 1,
    half: 2.05,
    h: 3.3,
    vine: false,
    prize: "heart",
    line: "A heart, on a ledge the road never shows you.",
  },
  {
    id: "woods",
    x: -70,
    z: -166,
    along: "x",
    side: 1,
    half: 1.85,
    h: 3.2,
    vine: true,
    prize: "heal",
    line: "Above the trees. Your health fills.",
  },
  {
    id: "ringvine",
    x: -98,
    z: 140,
    along: "z",
    side: 1,
    half: 2.2,
    h: 7.5,
    vine: true,
    prize: "coins",
    n: 15,
    line: "The vines were the only way up. The rest of the cliff is bare.",
  },
  {
    id: "rangevine",
    x: -108,
    z: 258,
    along: "x",
    side: -1,
    half: 2.4,
    h: 8,
    vine: true,
    prize: "coins",
    n: 20,
    line: "Only this patch of vines. The mountain does not offer another.",
  },
  {
    id: "gate",
    x: 32,
    z: 16,
    along: "z",
    side: -1,
    half: 1.75,
    h: 3.25,
    vine: false,
    prize: "arrows",
    n: 8,
    line: "Arrows, left on the cliff above the road.",
  },
];
