/**
 * Run 329 ROUND_CITY (Payton: "a big round cement wall with big gates you go through, tons of houses in there, no
 * grass, no dirt"). Ringhold is a walled round city on the open flat east of the ridge, between the Stone Road cut
 * and the long east road. Pure data + collision (no three.js) so tests can run it.
 *
 * Local frame: (sin a, cos a) * r from the centre, so a = PI points north (-z) and a = -PI/2 points west (-x).
 */
export const CITY = { x: 500, z: 30 };
export const CITY_NAME = "Ringhold";
/** Flat floor of the whole city and its apron (the ground here is ~0.6 m already). */
export const CITY_Y = 0.7;
/** Wall centre line, thickness and height. Inner face at R - T/2. */
export const CITY_R = 62;
export const WALL_T = 3.4;
export const WALL_H = 10.5;
export const WALL_TOWER_H = WALL_H + 4.5;
export const GATE_TOWER_H = WALL_H + 7;
export const FOUNTAIN_H = 3.2;
export const LAMP_H = 3.5;
export const WALL_IN = CITY_R - WALL_T / 2;
export const WALL_OUT = CITY_R + WALL_T / 2;
/** Ground is flattened out to here, then eased back to the natural field over FLAT_EASE metres. */
export const FLAT_R = CITY_R + 14;
export const FLAT_EASE = 22;
/** Central plaza and fountain. */
export const PLAZA_R = 17;
export const FOUNTAIN_R = 3.6;
/** Gate passage: half-width (horse and bike fit), the gatehouse depth (radial) and the flanking tower radius. */
export const GATE_HW = 3.6;
export const GATE_DEPTH = 9;
export const GATE_TOWER_R = 3.8;
export const GATES = [
  { id: "north", a: Math.PI, name: "North Gate" },
  { id: "west", a: -Math.PI / 2, name: "West Gate" },
] as const;
/** The cobbled step out of each gate runs out to here (radius). */
export const APRON_R = CITY_R + GATE_DEPTH / 2 + 16;
/** Round towers standing on the wall between the gates. */
export const WALL_TOWER_R = 3.4;
export const WALL_TOWERS = [Math.PI / 4, (3 * Math.PI) / 4, -Math.PI / 4, -(3 * Math.PI) / 4, 0, Math.PI / 2];

/** Ring roads (inner/outer radius) and the radial streets (angle, half-width). */
export const RING_ROADS = [
  { r0: 23.5, r1: 29.5 },
  { r0: 42, r1: 48 },
  { r0: 54, r1: WALL_IN },
];
export const RADIALS: { a: number; hw: number }[] = [
  { a: Math.PI, hw: 4.2 }, // north avenue (gate)
  { a: -Math.PI / 2, hw: 4.2 }, // west avenue (gate)
  { a: 0, hw: 2.8 },
  { a: Math.PI / 2, hw: 2.8 },
  { a: Math.PI / 4, hw: 2.5 },
  { a: (3 * Math.PI) / 4, hw: 2.5 },
  { a: -Math.PI / 4, hw: 2.5 },
  { a: -(3 * Math.PI) / 4, hw: 2.5 },
];

/** House bands: radius of the band's inner edge, depth, which way the doors face, and storeys. */
const BANDS = [
  { id: "a", r0: 17.5, d: 6, face: "in" as "in" | "out", floors: [3, 3, 2] },
  { id: "b", r0: 29.5, d: 6, face: "in" as const, floors: [2, 3, 2, 2] },
  { id: "c", r0: 36, d: 6, face: "out" as const, floors: [3, 2, 2, 3] },
  { id: "d", r0: 48, d: 6, face: "in" as const, floors: [2, 2, 3] },
];

export type CityHouse = {
  id: string;
  band: string;
  i: number;
  /** Local centre (relative to CITY), world centre, yaw (local +z = door side), size. */
  lx: number;
  lz: number;
  x: number;
  z: number;
  yaw: number;
  w: number;
  d: number;
  floors: number;
  /** Total wall height (eaves). */
  h: number;
  seed: number;
};

export const GROUND_H = 3.1;
export const FLOOR_H = 2.75;

function rnd(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function angDiff(a: number, b: number) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

/** Is local angle `a` at radius `r` inside a radial street (plus `pad` metres)? */
export function onRadial(a: number, r: number, pad = 0) {
  for (const s of RADIALS) {
    const off = Math.abs(Math.sin(angDiff(a, s.a))) * r;
    if (Math.abs(angDiff(a, s.a)) < Math.PI / 2 && off < s.hw + pad) return true;
  }
  return false;
}

let HOUSES_CACHE: CityHouse[] | null = null;
/** Every house in Ringhold: dense rows along the rings, broken only by the radial streets. */
export function cityHouses(): CityHouse[] {
  if (HOUSES_CACHE) return HOUSES_CACHE;
  const out: CityHouse[] = [];
  const r = rnd(32901);
  for (const b of BANDS) {
    const rc = b.r0 + b.d / 2;
    // spacing is measured on the band's narrow (inner) edge so neighbours never overlap
    const rn = b.r0 + 0.2;
    const norm = RADIALS.map((s) => ({ ...s, a: ((s.a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) })).sort((p, q) => p.a - q.a);
    let k = 0;
    for (let si = 0; si < norm.length; si++) {
      const s0 = norm[si]!;
      const s1 = norm[(si + 1) % norm.length]!;
      const a0 = s0.a + (s0.hw + 0.6) / rn;
      let a1 = s1.a - (s1.hw + 0.6) / rn;
      if (a1 < a0) a1 += 2 * Math.PI;
      const span = (a1 - a0) * rn;
      // split the run into houses of about 6 m with 0.35 m alleys (jittered widths, filling the run exactly)
      const n = span < 4.5 ? 0 : Math.max(1, Math.round(span / 6.1));
      if (!n) continue;
      const jit = Array.from({ length: n }, () => 0.82 + r() * 0.36);
      const js = jit.reduce((p, q) => p + q, 0);
      const free = span - 0.35 * (n - 1);
      const widths = jit.map((j) => (j / js) * free);
      const k2 = 1;
      let at = 0;
      for (const w0 of widths) {
        const w = w0 * k2;
        const a = a0 + (at + w / 2) / rn;
        at += w + 0.35 * k2;
        const floors = b.floors[k % b.floors.length]!;
        const h = GROUND_H + (floors - 1) * FLOOR_H;
        const lx = Math.sin(a) * rc;
        const lz = Math.cos(a) * rc;
        const yaw = b.face === "in" ? a + Math.PI : a;
        out.push({
          id: `ring-${b.id}${k}`,
          band: b.id,
          i: out.length,
          lx,
          lz,
          x: CITY.x + lx,
          z: CITY.z + lz,
          yaw,
          w: w - 0.05,
          d: b.d,
          floors,
          h,
          seed: Math.floor(r() * 1e6),
        });
        k++;
      }
    }
  }
  HOUSES_CACHE = out;
  return out;
}

/** Run 358: EVERY Ringhold house can be walked into (Payton: every visible house enterable). Ids are the cityHouses() ids. */
const TRADES = ["Lamplighter", "Weaver", "Baker", "Potter", "Clockmaker", "Miller", "Cooper", "Tanner", "Glazier", "Chandler", "Fletcher", "Mason", "Cobbler", "Dyer", "Brewer", "Thatcher", "Carter", "Saddler", "Ropemaker", "Scribe", "Gardener", "Fisher", "Shepherd", "Carpenter"];

export function cityEnterHouses() {
  return cityHouses().map((h, n) => ({
    id: h.id,
    world: "meadow" as const,
    kind: "cottage" as const,
    always: true as const,
    kit: "town" as const,
    yaw: h.yaw,
    w: h.w,
    d: h.d,
    h: Math.min(h.h, 6.4),
    x: h.x,
    z: h.z,
    name: `${TRADES[n % TRADES.length]!}'s house, ${CITY_NAME}`,
  }));
}

export const CITY_ENTER_IDS = cityHouses().map((h) => h.id);

export function cityLocal(x: number, z: number) {
  const lx = x - CITY.x;
  const lz = z - CITY.z;
  return { lx, lz, r: Math.hypot(lx, lz), a: Math.atan2(lx, lz) };
}

/** Inside the wall (the paved city floor). */
export function inCity(x: number, z: number, pad = 0) {
  return Math.hypot(x - CITY.x, z - CITY.z) < WALL_IN + pad;
}

/** Near enough to bother with city collision / art. */
export function nearCity(x: number, z: number, pad = 0) {
  return Math.hypot(x - CITY.x, z - CITY.z) < WALL_OUT + GATE_DEPTH + 8 + pad;
}

/** No grass, flowers or dirt: the whole floor inside the wall (and under it) is paving. */
export function cityGroundCut(x: number, z: number) {
  const L = cityLocal(x, z);
  if (L.r < WALL_OUT + 1.5) return true;
  if (L.r > APRON_R + 1) return false;
  // the cobbled gate passages and their front steps
  for (const g of GATES) {
    const da = angDiff(L.a, g.a);
    if (Math.abs(da) < Math.PI / 2 && Math.abs(Math.sin(da) * L.r) < GATE_HW + 1.8) return true;
  }
  return false;
}

/** Height: the city and apron are one flat floor that eases back into the field. */
export function cityFlatten(x: number, z: number, natural: number) {
  const d = Math.hypot(x - CITY.x, z - CITY.z);
  if (d >= FLAT_R + FLAT_EASE) return natural;
  if (d <= FLAT_R) return CITY_Y;
  const u = (d - FLAT_R) / FLAT_EASE;
  const s = u * u * (3 - 2 * u);
  return CITY_Y + (natural - CITY_Y) * s;
}

/** Which gate (if any) a local angle sits in, and the tangential offset from its centre line. */
export function gateAt(a: number, r: number) {
  for (const g of GATES) {
    const da = angDiff(a, g.a);
    if (Math.abs(da) > Math.PI / 2) continue;
    const v = Math.sin(da) * r;
    const u = Math.cos(da) * r;
    if (Math.abs(v) < GATE_HW + GATE_TOWER_R * 2 + 1) return { g, u, v };
  }
  return null;
}

function pushCircle(x: number, z: number, cx: number, cz: number, rad: number) {
  const dx = x - cx;
  const dz = z - cz;
  const d = Math.hypot(dx, dz);
  if (d >= rad) return null;
  const k = rad / (d || 0.001);
  return { x: cx + dx * k, z: cz + dz * k };
}

/** Push out of an oriented box (local half sizes hx along the house's x, hz along its z). */
function pushBox(x: number, z: number, cx: number, cz: number, yaw: number, hx: number, hz: number) {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const rx = x - cx;
  const rz = z - cz;
  const along = rx * fx + rz * fz; // local z
  const side = rx * fz - rz * fx; // local x
  if (Math.abs(along) >= hz || Math.abs(side) >= hx) return null;
  const px = hx - Math.abs(side);
  const pz = hz - Math.abs(along);
  let s = side;
  let a = along;
  if (px < pz) s = Math.sign(side || 1) * hx;
  else a = Math.sign(along || 1) * hz;
  return { x: cx + a * fx + s * fz, z: cz + a * fz - s * fx };
}

const BODY = 0.32;

/** Solid wall (gates open), gatehouse sides, towers, houses, fountain and lamp posts. */
export function collideCity(nx: number, nz: number, y?: number): { x: number; z: number } | null {
  let x = nx;
  let z = nz;
  let hit = false;
  let L = cityLocal(x, z);
  if (L.r > WALL_OUT + GATE_DEPTH + 6) return null;
  const apply = (p: { x: number; z: number } | null) => {
    if (!p) return;
    x = p.x;
    z = p.z;
    hit = true;
    L = cityLocal(x, z);
  };
  // the ring wall and the gatehouses
  const gate = gateAt(L.a, L.r);
  const inPassage = gate && Math.abs(gate.v) < GATE_HW - BODY;
  const ga = gate ? gate.g.a : 0;
  const below = (topH: number) => y === undefined || y < CITY_Y + topH;
  if (below(WALL_H)) {
    if (gate && gate.u > CITY_R - GATE_DEPTH / 2 - BODY && gate.u < CITY_R + GATE_DEPTH / 2 + BODY) {
      // gatehouse block: only the passage is open
      const half = GATE_HW + GATE_TOWER_R * 2;
      if (!inPassage && Math.abs(gate.v) < half + BODY) {
        // push sideways back into the passage if just inside it, else out of the block front/back
        const dv = GATE_HW - BODY - Math.abs(gate.v);
        const toFront = CITY_R + GATE_DEPTH / 2 + BODY - gate.u;
        const toBack = gate.u - (CITY_R - GATE_DEPTH / 2 - BODY);
        const toSide = half + BODY - Math.abs(gate.v);
        const best = Math.min(-dv, toFront, toBack, toSide);
        let u = gate.u;
        let v = gate.v;
        if (best === -dv) v = Math.sign(v) * (GATE_HW - BODY);
        else if (best === toFront) u = CITY_R + GATE_DEPTH / 2 + BODY;
        else if (best === toBack) u = CITY_R - GATE_DEPTH / 2 - BODY;
        else v = Math.sign(v) * (half + BODY);
        const ca = Math.cos(ga);
        const sa = Math.sin(ga);
        // local position = u * (sin ga, cos ga) + v * (cos ga, -sin ga)
        apply({ x: CITY.x + u * sa + v * ca, z: CITY.z + u * ca - v * sa });
      }
    } else if (L.r > WALL_IN - BODY && L.r < WALL_OUT + BODY) {
      const k = L.r < CITY_R ? (WALL_IN - BODY) / L.r : (WALL_OUT + BODY) / L.r;
      apply({ x: CITY.x + L.lx * k, z: CITY.z + L.lz * k });
    }
  }
  // the big round towers either side of each gate (they stand proud of the gatehouse front)
  if (below(GATE_TOWER_H)) {
    for (const t of gateTowers()) apply(pushCircle(x, z, t.x, t.z, GATE_TOWER_R + BODY));
  }
  // round towers on the wall
  if (below(WALL_TOWER_H)) {
    for (const a of WALL_TOWERS) apply(pushCircle(x, z, CITY.x + Math.sin(a) * CITY_R, CITY.z + Math.cos(a) * CITY_R, WALL_TOWER_R + BODY));
  }
  if (L.r < WALL_IN) {
    if (below(FOUNTAIN_H)) apply(pushCircle(x, z, CITY.x, CITY.z, FOUNTAIN_R + BODY));
    for (const h of cityHouses()) {
      if (!below(h.h + 1.5)) continue;
      const dx = x - h.x;
      const dz = z - h.z;
      if (dx * dx + dz * dz > 40) continue;
      apply(pushBox(x, z, h.x, h.z, h.yaw, h.w / 2 + BODY - 0.05, h.d / 2 + BODY - 0.05));
    }
    if (below(LAMP_H)) {
      for (const p of cityLamps()) apply(pushCircle(x, z, p.x, p.z, 0.16 + BODY));
    }
  }
  return hit ? { x, z } : null;
}

/** World centres of the flanking gate towers. */
export function gateTowers() {
  const out: { x: number; z: number }[] = [];
  for (const g of GATES) {
    const u = CITY_R + GATE_DEPTH / 2 - GATE_TOWER_R + 1.2;
    for (const sd of [-1, 1]) {
      const v = sd * (GATE_HW + GATE_TOWER_R);
      out.push({ x: CITY.x + u * Math.sin(g.a) + v * Math.cos(g.a), z: CITY.z + u * Math.cos(g.a) - v * Math.sin(g.a) });
    }
  }
  return out;
}

/** Lamp posts: along both sides of the ring roads and the two gate avenues. World positions. */
let LAMPS: { x: number; z: number }[] | null = null;
export function cityLamps() {
  if (LAMPS) return LAMPS;
  const out: { x: number; z: number }[] = [];
  // never in front of a door
  const doors = cityHouses().map((h) => ({ x: h.x + Math.sin(h.yaw) * (h.d / 2 + 0.5), z: h.z + Math.cos(h.yaw) * (h.d / 2 + 0.5) }));
  const put = (a: number, r: number) => {
    const p = { x: CITY.x + Math.sin(a) * r, z: CITY.z + Math.cos(a) * r };
    if (doors.some((d) => Math.hypot(d.x - p.x, d.z - p.z) < 2.0)) return;
    out.push(p);
  };
  // plaza ring
  for (let i = 0; i < 8; i++) put((i + 0.5) * (Math.PI / 4), PLAZA_R - 1.6);
  // ring roads (outer edge of road 1 and road 2), skipping street mouths
  for (const [rr, n] of [
    [RING_ROADS[0]!.r0 + 0.8, 18],
    [RING_ROADS[1]!.r1 - 0.8, 44],
    [WALL_IN - 1.0, 32],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      if (onRadial(a, rr, 1.4)) continue;
      put(a, rr);
    }
  }
  // gate avenues
  for (const g of GATES) {
    for (const r of [33, 39, 51]) {
      for (const sd of [-1, 1]) {
        const a = g.a + (sd * 3.5) / r;
        put(a, r);
      }
    }
  }
  LAMPS = out;
  return out;
}

/** Strolling townsfolk: closed loops on the open roads (never through a house). World points. */
export function cityRoutes() {
  const loop = (r: number, n: number, dir: 1 | -1, a0 = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = a0 + dir * (i / n) * Math.PI * 2;
      return { x: CITY.x + Math.sin(a) * r, z: CITY.z + Math.cos(a) * r };
    });
  return [
    loop(26.2, 28, 1, 0.3),
    loop(27.4, 28, -1, 2.1),
    loop(44.6, 40, 1, 1.0),
    loop(45.8, 40, -1, 4.0),
    loop(57.0, 48, 1, 2.6),
    loop(12.5, 20, -1, 0.9),
    loop(26.8, 28, 1, 3.9),
    loop(45.2, 40, -1, 5.5),
  ];
}
