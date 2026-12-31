/**
 * NUM-185: the new town's villagers, their daily spots, homes and words, and the walk along TOWN_PATHS.
 * Pure data + maths so node tests can load it.
 */
import {
  KNEEBALL_FIELD, NEW_TOWN, TOWN_FENCES, TOWN_GARDENS, TOWN_HOUSES, TOWN_NAME, TOWN_PATHS, TOWN_TREES, TOWN_WELLS,
  doorSpot, houseBoxes, inTown, sideDir, type Box, type TownHouse,
} from "./newTownRules";
import { homeRoute } from "./villageNight";

export type P = { x: number; z: number };
export type V3 = { x: number; y: number; z: number };
const p = (x: number, z: number): P => ({ x, z });
export const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
export const lerpP = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });

export type TownActivity = "catch" | "hoops" | "walk" | "garden" | "chat";
export type TownLook = {
  tunic: string; hair: string; skin: string; pants: string; boots: string;
  longHair?: boolean; elder?: boolean; beard?: boolean; size?: number; build?: "tall" | "stocky" | "slim" | "heavy";
  cap?: string; kit?: string; hairStyle?: string; scarf?: string;
};
export type TownVillager = {
  id: string;
  name: string;
  home: string;
  activity: TownActivity;
  look: TownLook;
  /** First spot is the main day spot; walkers go round all of theirs. */
  day: P[];
  face: P;
  lines: string[];
};

export const HOOP_POST = p(272, 482);
export const HOOP_COLORS = ["#d9534f", "#3f8fd2", "#e0b33c", "#58a66a"];

function folk(
  key: string, name: string, home: string, activity: TownActivity,
  colors: [string, string, string], extra: Partial<TownLook>,
  day: P[], face: P, lines: string[],
): TownVillager {
  return {
    id: "newtown-folk-" + key, name, home, activity,
    look: { tunic: colors[0], hair: colors[1], skin: colors[2], pants: "#51483d", boots: "#4b3222", ...extra },
    day, face, lines,
  };
}

const CATCH_A = p(306, 402);
const CATCH_B = p(314, 402);
const hoop = (i: number): P => [p(267.5, 482), p(272, 486.5), p(276.5, 482), p(272, 477.5)][i]!;

export const TOWN_VILLAGERS: TownVillager[] = [
  folk("toby", "Toby", "nt-lshape", "catch", ["#c8553d", "#5a3a22", "#e8b990"], { size: 0.82, cap: "#3f6e9a" },
    [CATCH_A], CATCH_B, [
      "Hi! My friend Emil and I practice catching here every day.",
      "When we're done, we play knee ball at the " + TOWN_NAME + " field. Look for the person with the checkered flag.",
    ]),
  folk("emil", "Emil", "nt-tall", "catch", ["#3d78b5", "#c98a3e", "#a86f4c"], { size: 0.8, hairStyle: "curly" },
    [CATCH_B], CATCH_A, [
      "Toby throws the ball really high. I caught twelve in a row yesterday!",
      "Knee ball is different. Everybody stays on their knees, and the hay bales mark the field.",
      "I live in the tall house right over there.",
    ]),
  folk("lila", "Lila", "nt-tower", "hoops", ["#d9534f", "#2f2520", "#f0c8a0"], { longHair: true },
    [hoop(0)], HOOP_POST, [
      "Welcome to " + TOWN_NAME + "! We're playing Hoop Toss.",
      "We take turns tossing colored hoops onto the wooden post. If your hoop lands on it, you win a point.",
    ]),
  folk("oscar", "Oscar", "nt-porch", "hoops", ["#3f8fd2", "#6b4a2e", "#c98e68"], { build: "stocky" },
    [hoop(1)], HOOP_POST, [
      "An underhand toss works best for Hoop Toss. Slow and steady!",
      "I usually win at Hoop Toss, but Lila always beats me at knee ball.",
    ]),
  folk("mina", "Mina", "nt-barn", "hoops", ["#d9a928", "#7a3424", "#80553c"], { longHair: true, kit: "pinafore" },
    [hoop(2)], HOOP_POST, [
      "My grandpa made these hoops out of willow branches.",
      "At night we put the hoops away, and everybody goes home to their own house.",
    ]),
  folk("samuel", "Samuel", "nt-cross", "hoops", ["#58a66a", "#3b2b20", "#e2ad87"], { beard: true },
    [hoop(3)], HOOP_POST, [
      "It's a good day for Hoop Toss. Would you like to watch my next turn?",
      "The knee ball field is on the north side of town. You can watch the game from the benches.",
    ]),
  folk("ruth", "Ruth", "nt-long", "walk", ["#8a5a9a", "#bdb6ab", "#efc6a4"], { longHair: true, elder: true, kit: "dress" },
    [p(276, 444), p(296, 450), p(306, 452), p(290, 470)], p(296, 450), [
      "Good to see you in " + TOWN_NAME + ". I like to walk the paths and greet my neighbors.",
      "I thank the Maker for this town and for the good neighbors we have here.",
    ]),
  folk("benedict", "Benedict", "nt-wide", "walk", ["#6f7d45", "#2a211b", "#966343"], { cap: "#c9a85c", build: "tall" },
    [p(350, 444), p(362, 466), p(366, 486), p(330, 450)], p(362, 466), [
      "I'm delivering a basket of bread to my neighbors.",
      "The team at the knee ball field gets hungry after a match, so I always save some bread for them.",
    ]),
  folk("hazel", "Hazel", "nt-tall", "garden", ["#c77b3c", "#5c3b2b", "#f1cfae"], { longHair: true, kit: "apron", cap: "#c9a85c" },
    [p(318.3, 383)], p(315, 383), [
      "These are the vegetables I grow beside the tall house.",
      "Pumpkins need lots of sunshine and just the right amount of water.",
    ]),
  folk("george", "George", "nt-barn", "garden", ["#4f6f8f", "#77706a", "#d9a77f"], { beard: true, kit: "overalls", elder: true },
    [p(354.7, 512)], p(358, 512), [
      "Every morning I pull the weeds out of this garden before breakfast.",
      "There's another garden near the porch house on the west side of " + TOWN_NAME + ".",
    ]),
  folk("anna", "Anna", "nt-cross", "chat", ["#b85d75", "#4a3026", "#b47d59"], { longHair: true, scarf: "#e8d7a0" },
    [p(318, 439)], p(319.8, 439), [
      "Hello there! " + TOWN_NAME + " has houses of all different shapes. My favorite is the round tower.",
      "Clara and I were just talking about which vegetables grow best here.",
    ]),
  folk("clara", "Clara", "nt-long", "chat", ["#3f8c86", "#d6b06a", "#f0c9a8"], { longHair: true, kit: "dress" },
    [p(319.8, 439)], p(318, 439), [
      "Anna and I meet here to talk in the afternoon.",
      "You can get fresh water from our wells. Please be careful near the edges.",
    ]),
  // NUM-254: housemates share the new homes and return there at night.
  folk("martha", "Martha", "nt-sage", "chat", ["#b56576", "#4a3528", "#d6a780"], { longHair: true, kit: "dress" },
    [p(351, 429)], p(352.8, 429), ["I share the sage cottage with Eli. We have supper together every evening.", "We walk home when it gets dark, and leave the door ready for each other."]),
  folk("eli", "Eli", "nt-sage", "chat", ["#4e7d6b", "#4a3528", "#d6a780"], { beard: true },
    [p(352.8, 429)], p(351, 429), ["I share the sage cottage with Martha. We have supper together every evening.", "We walk home when it gets dark, and leave the door ready for each other."]),
  folk("nora", "Nora", "nt-blue", "chat", ["#527ca6", "#4a3528", "#d6a780"], { longHair: true, kit: "dress" },
    [p(396.5, 429)], p(394.7, 429), ["I share the blue two-storey house with Felix. We have supper together every evening.", "We walk home when it gets dark, and leave the door ready for each other."]),
  folk("felix", "Felix", "nt-blue", "chat", ["#b68b43", "#4a3528", "#d6a780"], { beard: true },
    [p(394.7, 429)], p(396.5, 429), ["I share the blue two-storey house with Nora. We have supper together every evening.", "We walk home when it gets dark, and leave the door ready for each other."]),
  folk("grace", "Grace", "nt-rose", "chat", ["#a66d45", "#4a3528", "#d6a780"], { longHair: true, kit: "dress" },
    [p(355, 486)], p(356.8, 486), ["I share the rose house with Adam. We have supper together every evening.", "We walk home when it gets dark, and leave the door ready for each other."]),
  folk("adam", "Adam", "nt-rose", "chat", ["#6d719f", "#4a3528", "#d6a780"], { beard: true },
    [p(356.8, 486)], p(355, 486), ["I share the rose house with Grace. We have supper together every evening.", "We walk home when it gets dark, and leave the door ready for each other."]),
  folk("iris", "Iris", "nt-gold", "chat", ["#4f8d8a", "#4a3528", "#d6a780"], { longHair: true, kit: "dress" },
    [p(306, 518.5)], p(306, 516.7), ["I share the golden house with Jonah. We have supper together every evening.", "We walk home when it gets dark, and leave the door ready for each other."]),
  folk("jonah", "Jonah", "nt-gold", "chat", ["#b75e49", "#4a3528", "#d6a780"], { beard: true },
    [p(306, 516.7)], p(306, 518.5), ["I share the golden house with Iris. We have supper together every evening.", "We walk home when it gets dark, and leave the door ready for each other."]),
  folk("lucy", "Lucy", "nt-lilac", "chat", ["#80649e", "#4a3528", "#d6a780"], { longHair: true, kit: "dress" },
    [p(385, 519)], p(385, 517.2), ["I share the lilac house with Peter. We have supper together every evening.", "We walk home when it gets dark, and leave the door ready for each other."]),
  folk("peter", "Peter", "nt-lilac", "chat", ["#6e8548", "#4a3528", "#d6a780"], { beard: true },
    [p(385, 517.2)], p(385, 519), ["I share the lilac house with Lucy. We have supper together every evening.", "We walk home when it gets dark, and leave the door ready for each other."]),
];

export const CATCH_PLAYERS = TOWN_VILLAGERS.filter((v) => v.activity === "catch");
export const HOOP_PLAYERS = TOWN_VILLAGERS.filter((v) => v.activity === "hoops");

export function townVillagerById(id: string) {
  return TOWN_VILLAGERS.find((v) => v.id === id);
}

/** Segment against an expanded axis-aligned box. Returns entry and exit parameters, or null. */
export function segmentBox(a: P, b: P, box: Box, pad = 0): [number, number] | null {
  let lo = 0, hi = 1;
  const axes: [number, number, number, number][] = [
    [a.x, b.x - a.x, box.x0 - pad, box.x1 + pad],
    [a.z, b.z - a.z, box.z0 - pad, box.z1 + pad],
  ];
  for (const [o, d, min, max] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (o <= min || o >= max) return null;
    } else {
      let t0 = (min - o) / d, t1 = (max - o) / d;
      if (t0 > t1) [t0, t1] = [t1, t0];
      lo = Math.max(lo, t0);
      hi = Math.min(hi, t1);
      if (lo >= hi) return null;
    }
  }
  return [lo, hi];
}

function project(q: P, a: P, b: P): P {
  const dx = b.x - a.x, dz = b.z - a.z;
  const l = dx * dx + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / l)) : 0;
  return { x: a.x + dx * t, z: a.z + dz * t };
}

export function inHouse(q: P, pad = 0) {
  return TOWN_HOUSES.some((h) => houseBoxes(h).some((b) => q.x > b.x0 - pad && q.x < b.x1 + pad && q.z > b.z0 - pad && q.z < b.z1 + pad));
}

export function housesClear(a: P, b: P, pad = 0.4) {
  return !TOWN_HOUSES.some((h) => houseBoxes(h).some((box) => segmentBox(a, b, box, pad) !== null));
}

const orient = (a: P, b: P, c: P) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
function segDistance(a: P, b: P, c: P, d: P) {
  const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b);
  if (o1 * o2 < 0 && o3 * o4 < 0) return 0;
  return Math.min(dist(a, project(a, c, d)), dist(b, project(b, c, d)), dist(c, project(c, a, b)), dist(d, project(d, a, b)));
}

const FIELD: Box = {
  x0: KNEEBALL_FIELD.x - KNEEBALL_FIELD.w / 2, x1: KNEEBALL_FIELD.x + KNEEBALL_FIELD.w / 2,
  z0: KNEEBALL_FIELD.z - KNEEBALL_FIELD.d / 2, z1: KNEEBALL_FIELD.z + KNEEBALL_FIELD.d / 2,
};

/** Clear of houses, gardens, fences, wells, trees, the hoop post and the knee ball field. */
export function walkClear(a: P, b: P, pad = 0.4) {
  if (!housesClear(a, b, pad)) return false;
  if (TOWN_GARDENS.some((g) => segmentBox(a, b, g, 0.2))) return false;
  if (TOWN_FENCES.some(([x0, z0, x1, z1]) => segDistance(a, b, p(x0, z0), p(x1, z1)) < 0.25)) return false;
  if (TOWN_WELLS.some((w) => dist(w, project(w, a, b)) < 1.9)) return false;
  if (TOWN_TREES.some((t) => dist(t, project(t, a, b)) < 0.42 * t.s + 0.35)) return false;
  if (dist(HOOP_POST, project(HOOP_POST, a, b)) < 0.6) return false;
  if (segmentBox(a, b, FIELD, 0.2)) return false;
  return true;
}

/** Clear standing space directly in front of a house door. */
export function doorApproach(h: TownHouse): Box {
  const d = doorSpot(h), f = sideDir(h.door);
  const ex = d.x + f.x * 3, ez = d.z + f.z * 3;
  const sx = Math.abs(f.z) * 1.4, sz = Math.abs(f.x) * 1.4;
  return {
    x0: Math.min(d.x, ex) - sx, x1: Math.max(d.x, ex) + sx,
    z0: Math.min(d.z, ez) - sz, z1: Math.max(d.z, ez) + sz,
  };
}

function otherDoorsClear(a: P, b: P, own?: string) {
  return !TOWN_HOUSES.some((h) => h.id !== own && segmentBox(a, b, doorApproach(h)) !== null);
}

export function homeOf(v: TownVillager) {
  const h = TOWN_HOUSES.find((q) => q.id === v.home);
  if (!h) throw new Error("No home for " + v.name);
  const d = doorSpot(h), f = sideDir(h.door);
  const step = p(d.x + f.x * 1.5, d.z + f.z * 1.5);
  // The villager steps into the doorway and disappears just before crossing the wall.
  const threshold = p(d.x + f.x * 0.15, d.z + f.z * 0.15);
  return { house: h, door: d, step, threshold, route: homeRoute(h.id, step, threshold) };
}

type Edge = { a: P; b: P };

/** Parts of each town path outside the houses (some paths are drawn right up to a door). */
function pathEdges(): Edge[] {
  const out: Edge[] = [];
  for (const path of TOWN_PATHS) {
    for (let i = 1; i < path.pts.length; i++) {
      const a = p(path.pts[i - 1]![0], path.pts[i - 1]![1]), b = p(path.pts[i]![0], path.pts[i]![1]);
      let cuts: [number, number][] = [[0, 1]];
      const len = dist(a, b);
      for (const h of TOWN_HOUSES) for (const box of houseBoxes(h)) {
        const hit = segmentBox(a, b, box, 0.6);
        if (!hit) continue;
        const eps = len ? 0.03 / len : 0;
        const lo = hit[0] - eps, hi = hit[1] + eps;
        const next: [number, number][] = [];
        for (const [s, e] of cuts) {
          if (hi <= s || lo >= e) next.push([s, e]);
          else {
            if (lo > s) next.push([s, lo]);
            if (hi < e) next.push([hi, e]);
          }
        }
        cuts = next;
      }
      for (const [s, e] of cuts) if ((e - s) * len > 0.05) out.push({ a: lerpP(a, b, s), b: lerpP(a, b, e) });
    }
  }
  return out;
}

function buildGraph() {
  const base = pathEdges();
  const nodes: P[] = [];
  const adj: number[][] = [];
  const node = (q: P) => {
    const i = nodes.findIndex((n) => dist(n, q) < 0.001);
    if (i >= 0) return i;
    nodes.push({ x: q.x, z: q.z });
    adj.push([]);
    return nodes.length - 1;
  };
  const link = (i: number, j: number) => {
    if (i === j || adj[i]!.includes(j)) return;
    adj[i]!.push(j);
    adj[j]!.push(i);
  };

  const spots: { q: P; home?: string }[] = [];
  for (const v of TOWN_VILLAGERS) {
    spots.push(...v.day.map((q) => ({ q })), { q: homeOf(v).step, home: v.home });
  }
  const connectors: Edge[] = [];
  for (const { q: s, home } of spots) {
    const candidates = base.map((e) => {
      const q = project(s, e.a, e.b);
      return { q, d: dist(s, q) };
    }).sort((x, y) => x.d - y.d);
    // Keep daytime shortcuts out of doorways; residents still walk up to their own front door.
    const outside = (c: { q: P }) => otherDoorsClear(c.q, c.q, home) && otherDoorsClear(s, c.q, home);
    const best = candidates.find((c) => walkClear(s, c.q) && outside(c)) ?? candidates.find((c) => walkClear(s, c.q));
    if (!best) throw new Error("No clear path to town spot " + s.x + "," + s.z);
    connectors.push({ a: s, b: best.q });
  }

  for (const e of base) {
    const cuts = [e.a, e.b];
    for (const c of connectors) if (dist(c.b, project(c.b, e.a, e.b)) < 0.001) cuts.push(c.b);
    cuts.sort((x, y) => dist(x, e.a) - dist(y, e.a));
    for (let i = 1; i < cuts.length; i++) link(node(cuts[i - 1]!), node(cuts[i]!));
  }
  for (const c of connectors) link(node(c.a), node(c.b));
  return { nodes, adj };
}

let graphCache: ReturnType<typeof buildGraph> | null = null;
export function townGraph() {
  return (graphCache ??= buildGraph());
}

export function nodeIndex(q: P) {
  const i = townGraph().nodes.findIndex((n) => dist(n, q) < 0.01);
  if (i < 0) throw new Error("Unknown town waypoint " + q.x + "," + q.z);
  return i;
}

/** Shortest walk over the path graph, including both ends. */
export function graphPath(from: number, to: number, ownHome?: string): { nodes: number[]; length: number } {
  const { nodes, adj } = townGraph();
  const cost = nodes.map(() => Infinity);
  const prev = nodes.map(() => -1);
  const done = nodes.map(() => false);
  cost[from] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i]! < Infinity && (u < 0 || cost[i]! < cost[u]!)) u = i;
    if (u < 0 || u === to) break;
    done[u] = true;
    for (const v of adj[u]!) {
      if (ownHome !== undefined && !otherDoorsClear(nodes[u]!, nodes[v]!, ownHome)) continue;
      const c = cost[u]! + dist(nodes[u]!, nodes[v]!);
      if (c < cost[v]!) {
        cost[v] = c;
        prev[v] = u;
      }
    }
  }
  if (!Number.isFinite(cost[to]!)) throw new Error("Town waypoints are not connected");
  const out = [to];
  while (out[0] !== from) out.unshift(prev[out[0]!]!);
  return { nodes: out, length: cost[to]! };
}

/** Prefer a route that leaves other people's doorways clear. */
function villagerPath(v: TownVillager, from: number, to: number) {
  try {
    return graphPath(from, to, v.home);
  } catch {
    return graphPath(from, to);
  }
}

export function nightRoute(v: TownVillager, from: P = v.day[0]!): P[] {
  const g = townGraph();
  const home = homeOf(v);
  return [...villagerPath(v, nodeIndex(from), nodeIndex(home.step)).nodes.map((i) => ({ ...g.nodes[i]! })), { ...home.threshold }];
}

export type VillagerMode = "day" | "home" | "entering" | "inside" | "leaving";
export type VillagerState = {
  v: TownVillager;
  pos: P;
  /** FolkRig faces local -z. */
  yaw: number;
  mode: VillagerMode;
  /** Current graph edge; a === b when standing on a node. */
  a: number;
  b: number;
  queue: number[];
  stop: number;
  wait: number;
  moving: boolean;
  walked: number;
};

export const yawTo = (a: P, b: P) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

export function createVillager(v: TownVillager, night: boolean, index = 0): VillagerState {
  const home = homeOf(v);
  const start = v.day[0]!;
  const n = nodeIndex(night ? home.step : start);
  return {
    v, pos: { ...(night ? home.threshold : start) },
    yaw: night ? yawTo(home.threshold, home.step) : yawTo(start, v.face),
    mode: night ? "inside" : "day",
    a: n, b: n, queue: [], stop: 0, wait: 1 + (index % 4), moving: false, walked: 0,
  };
}

function setTarget(s: VillagerState, target: P) {
  const goal = nodeIndex(target);
  const g = townGraph();
  let best = villagerPath(s.v, s.a, goal);
  const cost = best.length + dist(s.pos, g.nodes[s.a]!);
  if (s.b !== s.a) {
    const other = villagerPath(s.v, s.b, goal);
    if (other.length + dist(s.pos, g.nodes[s.b]!) < cost) best = other;
  }
  s.queue = best.nodes.filter((n, i) => i > 0 || dist(s.pos, g.nodes[n]!) > 0.001);
}

/** Move toward one point; returns the unused distance. */
function stepToward(s: VillagerState, target: P, amount: number) {
  const d = dist(s.pos, target);
  if (d > 0.0001 && amount > 0) {
    s.yaw = yawTo(s.pos, target);
    s.moving = true;
    s.walked += Math.min(d, amount);
  }
  if (d <= amount) {
    s.pos = { x: target.x, z: target.z };
    return amount - d;
  }
  s.pos = lerpP(s.pos, target, amount / d);
  return 0;
}

function follow(s: VillagerState, amount: number) {
  const g = townGraph();
  let remaining = amount;
  while (s.queue.length) {
    const next = s.queue[0]!;
    const target = g.nodes[next]!;
    if (s.a === s.b && s.a !== next) s.b = next;
    if (s.a !== s.b && s.a !== next && s.b !== next) throw new Error("Villager left its path");
    remaining = stepToward(s, target, remaining);
    if (dist(s.pos, target) > 0.0001) return;
    s.a = next;
    s.b = next;
    s.queue.shift();
    if (remaining <= 0) return;
  }
}

/**
 * NUM-230: a villager who stopped following the hero for a pickup game walks back to its day spot along the town
 * paths, starting from the path point nearest to where it stands now.
 */
export function releaseVillagerToDay(s: VillagerState) {
  const g = townGraph();
  let best = 0;
  let bd = Infinity;
  g.nodes.forEach((n, i) => {
    const d = dist(n, s.pos);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  s.mode = "day";
  s.a = best;
  s.b = best;
  s.stop = 0;
  s.wait = 0;
  const goal = nodeIndex(s.v.day[0]!);
  let route: number[];
  try {
    route = villagerPath(s.v, best, goal).nodes;
  } catch {
    route = [best, goal];
  }
  s.queue = route.filter((n, i) => i > 0 || dist(s.pos, g.nodes[n]!) > 0.05);
}

export function atDaySpot(s: VillagerState) {
  return s.mode === "day" && !s.queue.length && (s.v.activity === "walk" || dist(s.pos, s.v.day[0]!) < 0.03);
}

/** Advance one villager. Returns the house whose door should be held open, if any. */
export function stepVillager(s: VillagerState, dt: number, night: boolean, talking = false): string | null {
  s.moving = false;
  if (talking) return null;
  const v = s.v;
  const home = homeOf(v);
  const speed = v.look.elder ? 1.35 : night ? 1.85 : 1.45;

  if (night) {
    if (s.mode === "day") {
      s.mode = "home";
      setTarget(s, home.step);
    } else if (s.mode === "leaving") s.mode = "entering";
  } else if (s.mode === "inside" || s.mode === "entering") {
    s.mode = "leaving";
  } else if (s.mode === "home") {
    s.mode = "day";
    s.stop = 0;
    setTarget(s, v.day[0]!);
  }

  if (s.mode === "inside") return null;
  if (s.mode === "entering") {
    stepToward(s, home.threshold, 1.5 * dt);
    if (dist(s.pos, home.threshold) < 0.001) s.mode = "inside";
    return home.house.id;
  }
  if (s.mode === "leaving") {
    stepToward(s, home.step, 1.5 * dt);
    if (dist(s.pos, home.step) < 0.001) {
      s.a = s.b = nodeIndex(home.step);
      s.mode = "day";
      s.stop = 0;
      s.wait = 0;
      setTarget(s, v.day[0]!);
    }
    return home.house.id;
  }

  if (s.queue.length) {
    follow(s, speed * dt);
    if (!s.queue.length) s.wait = 2.5;
  }

  if (s.mode === "home") {
    if (!s.queue.length) s.mode = "entering";
    return s.mode === "entering" ? home.house.id : null;
  }

  if (s.queue.length) return null;
  if (v.activity === "walk") {
    s.wait -= dt;
    if (s.wait <= 0) {
      s.stop = (s.stop + 1) % v.day.length;
      setTarget(s, v.day[s.stop]!);
      s.wait = 2.5;
    }
  } else if (!s.moving) s.yaw = yawTo(s.pos, v.face);
  return null;
}

/** Parabolic flight between two points. */
export function arcPoint(a: V3, b: V3, t: number, height = 1.6): V3 {
  const u = Math.max(0, Math.min(1, t));
  if (u === 0) return { x: a.x, y: a.y, z: a.z };
  if (u === 1) return { x: b.x, y: b.y, z: b.z };
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u + 4 * height * u * (1 - u),
    z: a.z + (b.z - a.z) * u,
  };
}

/** One throw every 3 seconds: wind up, release, fly, hold. */
export const CATCH_TURN = 3;
export const CATCH_RELEASE = 0.7;
export const CATCH_LAND = 2.1;
export function catchPhase(time: number) {
  const t = Math.max(0, time);
  const turn = Math.floor(t / CATCH_TURN);
  const local = t - turn * CATCH_TURN;
  const thrower = turn % 2;
  const phase: "windup" | "flight" | "hold" = local < CATCH_RELEASE ? "windup" : local < CATCH_LAND ? "flight" : "hold";
  return {
    turn, local, thrower, catcher: 1 - thrower, phase,
    flight: Math.max(0, Math.min(1, (local - CATCH_RELEASE) / (CATCH_LAND - CATCH_RELEASE))),
  };
}

/** Hoop Toss: each player takes a turn; one toss in three lands beside the post. */
export const HOOP_TURN = 4;
export function hoopPhase(time: number) {
  const t = Math.max(0, time);
  const turn = Math.floor(t / HOOP_TURN);
  const local = t - turn * HOOP_TURN;
  return {
    turn, local,
    player: turn % HOOP_PLAYERS.length,
    hit: turn % 3 !== 2,
    phase: (local < 1 ? "windup" : local < 2.4 ? "flight" : local < 3.2 ? "landed" : "reset") as "windup" | "flight" | "landed" | "reset",
    flight: Math.max(0, Math.min(1, (local - 1) / 1.4)),
  };
}

/** Only near the town and outdoors. A little hysteresis keeps the boundary from flickering. */
export function townFolkActive(x: number, z: number, outdoors: boolean, wasActive = false) {
  if (!outdoors) return false;
  const pad = wasActive ? 65 : 50;
  return inTown(x, z, pad) || Math.hypot(x - NEW_TOWN.x, z - NEW_TOWN.z) < pad;
}
