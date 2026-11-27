/**
 * Run 319 TOWER_CLEARING (Payton): the Far Tower sits in a mossy woods clearing ringed by
 * weathered ruins. Pure data so tests stay off the scene file. The Far Tower mesh itself is unchanged.
 */
export type ClearingKind = "oak" | "pine" | "tall" | "crooked";
const TRUNK_R: Record<ClearingKind, number> = { oak: 0.4, pine: 0.26, tall: 0.44, crooked: 0.38 };

/** Open ground around the tower foot (past the hook-ring target) before the tree wall. */
export const CLEARING_R = 18;
/** Trees start just outside the clearing and thicken into the West woods. */
export const WOODS_INNER = 19.5;
export const WOODS_OUTER = 54;
/** Keep the high-door / hook approach (east-northeast) open so Pip's door stays reachable. */
export const APPROACH_HALF = 0.52;

/** Same West-woods landmark as fieldLife.FAR_TOWER. Duplicated so tests stay off the scene file. */
export const TOWER_CLEARING_AT = { x: -188, z: -12 };

/** High-door side (farDoor.FD_BALCONY.a). Duplicated so this file stays off farDoor. */
const APPROACH_A = 0.4;

export function approachGap(x: number, z: number, half = APPROACH_HALF): boolean {
  const a = Math.atan2(z - TOWER_CLEARING_AT.z, x - TOWER_CLEARING_AT.x);
  const d = Math.atan2(Math.sin(a - APPROACH_A), Math.cos(a - APPROACH_A));
  const dist = Math.hypot(x - TOWER_CLEARING_AT.x, z - TOWER_CLEARING_AT.z);
  return Math.abs(d) < half && dist < WOODS_OUTER - 6;
}

export function inTowerClearing(x: number, z: number, pad = 0): boolean {
  return Math.hypot(x - TOWER_CLEARING_AT.x, z - TOWER_CLEARING_AT.z) < CLEARING_R + pad;
}

/** Landmarks already in the West woods that the new ring must not swallow. */
const KEEP_CLEAR: { x: number; z: number; r: number }[] = [
  { x: -204, z: -30, r: 5 }, // plainsArt inner oak
  { x: -199, z: -36, r: 3.5 },
  { x: -192, z: 22, r: 8 },
  { x: -200, z: -34, r: 6 },
  { x: -204, z: 14, r: 6 },
  { x: -188, z: 44, r: 6 },
  { x: -172, z: -48, r: 6 },
  { x: -138, z: -38, r: 6 },
  { x: -156, z: 38, r: 6 },
  { x: -132, z: 18, r: 6 },
];

function nearKept(x: number, z: number, extra = 0) {
  return KEEP_CLEAR.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + extra);
}

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export type ClearingTree = { x: number; z: number; s: number; kind: ClearingKind; seed: number };

/** Dense pine-and-oak ring, plus a few eastern flank trees that hide the clearing from the open Field. */
export function clearingTrees(): ClearingTree[] {
  const rnd = seeded(31901);
  const out: ClearingTree[] = [];
  const kinds: ClearingKind[] = ["pine", "tall", "oak", "pine", "crooked", "pine", "tall", "oak"];
  const rings: { r: number; n: number; s0: number; s1: number }[] = [
    { r: 22.5, n: 14, s0: 1.55, s1: 2.15 },
    { r: 29.5, n: 16, s0: 1.7, s1: 2.35 },
    { r: 37, n: 18, s0: 1.8, s1: 2.5 },
    { r: 45, n: 16, s0: 1.85, s1: 2.55 },
    { r: 52, n: 12, s0: 1.7, s1: 2.4 },
  ];
  const tryPush = (x: number, z: number, s: number, kind: ClearingKind, seed: number) => {
    if (Math.hypot(x - TOWER_CLEARING_AT.x, z - TOWER_CLEARING_AT.z) < WOODS_INNER) return;
    if (approachGap(x, z)) return;
    if (nearKept(x, z, 3.2)) return;
    if (out.some((t) => Math.hypot(t.x - x, t.z - z) < 4.2)) return;
    out.push({ x, z, s, kind, seed });
  };
  rings.forEach((ring, ri) => {
    for (let i = 0; i < ring.n; i++) {
      const a = (i / ring.n) * Math.PI * 2 + ri * 0.17 + rnd() * 0.12;
      const r = ring.r + (rnd() - 0.5) * 3.4;
      const x = TOWER_CLEARING_AT.x + Math.cos(a) * r;
      const z = TOWER_CLEARING_AT.z + Math.sin(a) * r;
      const kind = kinds[(i * 3 + ri) % kinds.length]!;
      const s = ring.s0 + rnd() * (ring.s1 - ring.s0);
      tryPush(x, z, s, kind, 31900 + ri * 50 + i);
    }
  });
  // Eastern flank: a short woods path so the tower is not sitting on open grass when you ride west from Oakstead.
  const flanks: [number, number, number, ClearingKind][] = [
    [-152, -8, 2.1, "oak"],
    [-148, -22, 1.85, "pine"],
    [-150, 8, 2.0, "tall"],
    [-140, -14, 1.7, "pine"],
    [-142, 2, 1.9, "oak"],
    [-158, -28, 2.2, "tall"],
    [-160, 10, 1.8, "pine"],
    [-134, -6, 1.65, "crooked"],
    [-136, 14, 1.75, "pine"],
    [-146, -34, 2.05, "oak"],
  ];
  flanks.forEach(([x, z, s, kind], i) => tryPush(x, z, s, kind, 32000 + i));
  return out;
}

export type RuinPiece = {
  kind: "wall" | "stub" | "fallen" | "boulder";
  x: number;
  z: number;
  y: number;
  sx: number;
  sy: number;
  sz: number;
  ry: number;
  rx: number;
  rz: number;
  variant?: number;
};

/** Weathered walls, fallen pillars and mossy boulders around the tower foot. Local xz; y is lift above ground. */
export function clearingRuins(): RuinPiece[] {
  const rnd = seeded(31911);
  const out: RuinPiece[] = [];
  // Broken wall arcs — leave the door-side gap open.
  const walls = 11;
  for (let i = 0; i < walls; i++) {
    const a = (i / walls) * Math.PI * 2 + 0.22;
    if (Math.abs(Math.atan2(Math.sin(a - APPROACH_A), Math.cos(a - APPROACH_A))) < APPROACH_HALF + 0.08) continue;
    const r = 13.4 + (rnd() - 0.5) * 1.4;
    const h = 0.95 + rnd() * 1.15;
    out.push({
      kind: "wall",
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      y: h * 0.28,
      sx: 2.15 + rnd() * 1.15,
      sy: h,
      sz: 0.58 + rnd() * 0.16,
      ry: a + Math.PI / 2 + (rnd() - 0.5) * 0.18,
      rx: (rnd() - 0.5) * 0.08,
      rz: (rnd() - 0.5) * 0.1,
    });
  }
  // Standing stubs and fallen pillars.
  const pillars: [number, number, number][] = [
    [0.85, 15.6, 2.35],
    [2.15, 14.4, 1.55],
    [3.6, 16.2, 1.95],
    [4.4, 13.8, 1.2],
    [5.2, 15.1, 2.1],
  ];
  pillars.forEach(([a, r, h], i) => {
    if (Math.abs(Math.atan2(Math.sin(a - APPROACH_A), Math.cos(a - APPROACH_A))) < APPROACH_HALF) return;
    out.push({
      kind: "stub",
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      y: h * 0.42,
      sx: 0.42 + (i % 3) * 0.06,
      sy: h,
      sz: 0.42 + (i % 2) * 0.05,
      ry: a + 0.2,
      rx: (i % 2 ? 0.06 : -0.04),
      rz: 0.03,
    });
  });
  // Fallen drums, slightly sunk into the moss.
  const fallen: [number, number, number][] = [
    [1.4, 16.8, 2.6],
    [2.7, 15.2, 2.2],
    [4.9, 16.4, 2.4],
  ];
  fallen.forEach(([a, r, len]) => {
    if (Math.abs(Math.atan2(Math.sin(a - APPROACH_A), Math.cos(a - APPROACH_A))) < APPROACH_HALF) return;
    out.push({
      kind: "fallen",
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      y: 0.32,
      sx: 0.38,
      sy: len,
      sz: 0.38,
      ry: a + 0.4,
      rx: Math.PI / 2 - 0.08,
      rz: 0.05,
    });
  });
  // Mossy boulders — rockGeo variants, seated in the grass.
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + 0.55;
    if (Math.abs(Math.atan2(Math.sin(a - APPROACH_A), Math.cos(a - APPROACH_A))) < APPROACH_HALF * 0.85) continue;
    const r = 11.4 + (i % 3) * 2.4 + rnd() * 1.8;
    const s = 0.7 + rnd() * 0.55;
    out.push({
      kind: "boulder",
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      y: s * 0.28,
      sx: s * (1.05 + rnd() * 0.2),
      sy: s * (0.75 + rnd() * 0.2),
      sz: s * (0.95 + rnd() * 0.2),
      ry: rnd() * 6,
      rx: (rnd() - 0.5) * 0.2,
      rz: (rnd() - 0.5) * 0.15,
      variant: i % 6,
    });
  }
  return out;
}

export type MossSpot = { x: number; z: number; y: number; sx: number; sy: number; sz: number; ry: number; ci: number };

/** Soft-edged moss on ruin stone and tree roots only — never on the tower, signs or houses. */
export function clearingMoss(ruins: RuinPiece[], trees: ClearingTree[]): MossSpot[] {
  const rnd = seeded(31921);
  const out: MossSpot[] = [];
  const greensN = 13;
  for (const p of ruins) {
    if (p.kind === "boulder") {
      // Shader moss already veils the boulder tops; a soft pillow at the seat and one on the crown.
      out.push({
        x: p.x, z: p.z, y: p.y * 0.15 + 0.05,
        sx: p.sx * 1.05, sy: 0.12 + rnd() * 0.06, sz: p.sz * 1.05,
        ry: p.ry, ci: Math.floor(rnd() * greensN),
      });
      out.push({
        x: p.x + (rnd() - 0.5) * p.sx * 0.35, z: p.z + (rnd() - 0.5) * p.sz * 0.35,
        y: p.y + p.sy * 0.35,
        sx: p.sx * 0.55, sy: 0.1 + rnd() * 0.05, sz: p.sz * 0.55,
        ry: p.ry + 0.4, ci: Math.floor(rnd() * greensN),
      });
      continue;
    }
    const n = p.kind === "wall" ? 3 : 2;
    for (let k = 0; k < n; k++) {
      out.push({
        x: p.x + (rnd() - 0.5) * p.sx * 0.7,
        z: p.z + (rnd() - 0.5) * p.sz * 0.5,
        y: (p.kind === "fallen" ? 0.28 : p.sy * (0.45 + rnd() * 0.35)) + 0.05,
        sx: 0.7 + rnd() * 0.7,
        sy: 0.11 + rnd() * 0.08,
        sz: 0.55 + rnd() * 0.5,
        ry: p.ry + (rnd() - 0.5),
        ci: Math.floor(rnd() * greensN),
      });
    }
  }
  // Root moss at the inner tree line.
  for (const t of trees) {
    const d = Math.hypot(t.x - TOWER_CLEARING_AT.x, t.z - TOWER_CLEARING_AT.z);
    if (d > 28 || d < WOODS_INNER) continue;
    if (rnd() > 0.55) continue;
    const a = rnd() * Math.PI * 2;
    const rr = 0.7 + rnd() * 0.5;
    out.push({
      x: t.x - TOWER_CLEARING_AT.x + Math.cos(a) * rr,
      z: t.z - TOWER_CLEARING_AT.z + Math.sin(a) * rr,
      y: 0.05,
      sx: 0.55 + rnd() * 0.45,
      sy: 0.1 + rnd() * 0.06,
      sz: 0.5 + rnd() * 0.4,
      ry: rnd() * 6,
      ci: Math.floor(rnd() * greensN),
    });
  }
  return out;
}

export function clearingSolids(trees: ClearingTree[], ruins: RuinPiece[]): { x: number; z: number; r: number }[] {
  const solids = trees
    .map((t) => ({ x: t.x, z: t.z, r: TRUNK_R[t.kind] * t.s * 1.15 }))
    .filter((t) => t.r >= 0.3);
  for (const p of ruins) {
    const wr = p.kind === "boulder" ? Math.max(p.sx, p.sz) * 0.55 : p.kind === "fallen" ? p.sy * 0.35 : Math.max(p.sx, p.sz) * 0.7;
    solids.push({ x: TOWER_CLEARING_AT.x + p.x, z: TOWER_CLEARING_AT.z + p.z, r: Math.max(0.45, wr) });
  }
  return solids;
}
