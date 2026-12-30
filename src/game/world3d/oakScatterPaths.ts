// NUM-211: short worn-dirt trails from the extra Oakstead houses, and three yard objects.
import { OAK_SCATTER, worldToLocal, scatterLocalBoxes, type ScatterHouse } from "./oakScatterLayout";
import { scatterEntry } from "./oakScatterEntry";

export type OakPathPoint = [number, number];
export type OakFootpath = { id: string; pts: OakPathPoint[] };
export type OakYard = {
  house: string;
  kind: "woodpile" | "barrel";
  x: number; z: number; y: number; low: number; yaw: number; r: number;
};

export const OAK_FOOTPATH_HALF = 0.68;
/** Each trail starts at the foot of its door's steps and fades out on the way to the nearest village path. */
export const OAK_FOOTPATHS: OakFootpath[] = [
  {"id":"os-gate","pts":[[31.079,-314.499],[31.501,-313.904],[31.856,-313.289],[32.15,-312.655],[32.388,-312.006],[32.576,-311.342],[32.719,-310.665],[32.822,-309.977],[32.891,-309.281],[32.931,-308.577],[32.947,-307.869],[32.945,-307.156],[32.931,-306.443],[32.908,-305.729],[32.884,-305.018],[32.862,-304.31],[32.849,-303.608],[32.851,-302.914],[32.871,-302.23],[32.916,-301.557],[32.991,-300.896]]},
  {"id":"os-pair-a","pts":[[84.162,-399.747],[84.412,-399.955],[84.673,-400.14],[84.942,-400.302],[85.219,-400.444],[85.503,-400.568],[85.793,-400.675],[86.089,-400.768],[86.389,-400.848],[86.692,-400.918],[86.998,-400.979],[87.306,-401.034],[87.615,-401.083],[87.924,-401.13],[88.231,-401.175],[88.538,-401.222],[88.841,-401.271],[89.141,-401.325],[89.437,-401.386],[89.727,-401.456],[90.011,-401.536]]},
  {"id":"os-pair-b","pts":[[59.767,-389.827],[59.475,-389.289],[59.26,-388.742],[59.115,-388.186],[59.035,-387.621],[59.012,-387.05],[59.041,-386.472],[59.116,-385.89],[59.23,-385.304],[59.377,-384.715],[59.551,-384.123],[59.745,-383.531],[59.953,-382.939],[60.17,-382.347],[60.388,-381.758],[60.602,-381.171],[60.805,-380.589],[60.991,-380.011],[61.154,-379.44],[61.287,-378.875],[61.385,-378.319]]},
  {"id":"os-north","pts":[[106.473,-320.461],[106.71,-320.989],[106.838,-321.51],[106.866,-322.024],[106.803,-322.531],[106.657,-323.033],[106.437,-323.528],[106.153,-324.019],[105.814,-324.504],[105.428,-324.986],[105.004,-325.463],[104.552,-325.937],[104.08,-326.408],[103.597,-326.877],[103.112,-327.343],[102.634,-327.808],[102.173,-328.271],[101.737,-328.734],[101.334,-329.197],[100.975,-329.659],[100.667,-330.123]]},
  {"id":"os-east","pts":[[233.339,-314.894],[232.883,-314.703],[232.424,-314.551],[231.962,-314.435],[231.497,-314.352],[231.03,-314.299],[230.562,-314.272],[230.092,-314.268],[229.622,-314.284],[229.151,-314.318],[228.68,-314.365],[228.209,-314.422],[227.74,-314.487],[227.271,-314.557],[226.805,-314.627],[226.34,-314.695],[225.878,-314.758],[225.419,-314.813],[224.964,-314.856],[224.512,-314.884],[224.065,-314.894]]},
  {"id":"os-yard-a","pts":[[181.787,-429.491],[182.165,-429.096],[182.462,-428.673],[182.684,-428.224],[182.838,-427.751],[182.931,-427.257],[182.968,-426.744],[182.957,-426.215],[182.905,-425.673],[182.817,-425.119],[182.701,-424.557],[182.562,-423.988],[182.409,-423.415],[182.246,-422.842],[182.082,-422.269],[181.922,-421.701],[181.773,-421.138],[181.642,-420.585],[181.535,-420.042],[181.459,-419.514],[181.42,-419.001]]},
  {"id":"os-yard-b","pts":[[200.095,-427.584],[199.683,-427.153],[199.359,-426.692],[199.116,-426.202],[198.948,-425.686],[198.847,-425.147],[198.806,-424.588],[198.818,-424.011],[198.876,-423.419],[198.971,-422.815],[199.098,-422.201],[199.249,-421.581],[199.417,-420.956],[199.594,-420.33],[199.773,-419.706],[199.948,-419.085],[200.11,-418.472],[200.253,-417.868],[200.37,-417.276],[200.453,-416.699],[200.495,-416.14]]},
  {"id":"os-yard-c","pts":[[192.349,-439.015],[192.42,-438.323],[192.513,-437.642],[192.623,-436.972],[192.751,-436.311],[192.894,-435.659],[193.05,-435.015],[193.218,-434.379],[193.397,-433.75],[193.583,-433.127],[193.777,-432.51],[193.975,-431.897],[194.177,-431.289],[194.38,-430.684],[194.584,-430.082],[194.785,-429.481],[194.983,-428.882],[195.176,-428.284],[195.362,-427.686],[195.539,-427.087],[195.706,-426.486]]},
  {"id":"os-high","pts":[[113.875,-434.752],[114.114,-434.29],[114.304,-433.819],[114.449,-433.342],[114.553,-432.859],[114.62,-432.37],[114.654,-431.878],[114.658,-431.381],[114.638,-430.882],[114.596,-430.38],[114.537,-429.877],[114.465,-429.373],[114.384,-428.87],[114.297,-428.367],[114.209,-427.867],[114.123,-427.368],[114.045,-426.873],[113.976,-426.382],[113.923,-425.896],[113.888,-425.415],[113.875,-424.941]]},
  {"id":"os-pond","pts":[[239.487,-438.523],[239.686,-438.006],[239.808,-437.492],[239.856,-436.98],[239.839,-436.47],[239.763,-435.962],[239.634,-435.456],[239.458,-434.952],[239.242,-434.45],[238.992,-433.95],[238.715,-433.452],[238.418,-432.957],[238.106,-432.463],[237.786,-431.971],[237.465,-431.482],[237.149,-430.994],[236.845,-430.508],[236.558,-430.024],[236.295,-429.543],[236.064,-429.063],[235.869,-428.585]]},
];
export const OAK_YARDS: OakYard[] = [
  {"house":"os-gate","kind":"woodpile","x":20.57,"z":-317.96,"y":-0.762,"low":-0.841,"yaw":2.234,"r":1.05},
  {"house":"os-east","kind":"barrel","x":235.24,"z":-321.57,"y":8.909,"low":8.874,"yaw":0.4363,"r":0.5},
  {"house":"os-yard-c","kind":"woodpile","x":197.73,"z":-441.19,"y":34.465,"low":34.458,"yaw":1.6581,"r":1.05},
];

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const inArea = (x: number, z: number) => x > 5 && x < 265 && z > -465 && z < -270;

type Seg = { ax: number; az: number; dx: number; dz: number; l2: number; t0: number; t1: number; tail: boolean };
const buckets = new Map<number, Seg[]>();
const key = (ix: number, iz: number) => (ix + 512) * 2048 + iz + 512;
for (const p of OAK_FOOTPATHS) {
  const cum = [0];
  for (let i = 1; i < p.pts.length; i++) {
    const a = p.pts[i - 1]!, b = p.pts[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[cum.length - 1]!;
  for (let i = 1; i < p.pts.length; i++) {
    const a = p.pts[i - 1]!, b = p.pts[i]!;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const seg: Seg = { ax: a[0], az: a[1], dx, dz, l2: dx * dx + dz * dz, t0: cum[i - 1]! / total, t1: cum[i]! / total, tail: i === p.pts.length - 1 };
    for (let ix = Math.floor((Math.min(a[0], b[0]) - 1.2) / 4); ix <= Math.floor((Math.max(a[0], b[0]) + 1.2) / 4); ix++)
      for (let iz = Math.floor((Math.min(a[1], b[1]) - 1.2) / 4); iz <= Math.floor((Math.max(a[1], b[1]) + 1.2) / 4); iz++) {
        const k = key(ix, iz);
        const list = buckets.get(k);
        if (list) list.push(seg); else buckets.set(k, [seg]);
      }
  }
}

/** 0 … 1 strength of the worn earth: soft edges and a gradual fade over the last third. */
export function oakFootpathU(x: number, z: number) {
  if (!inArea(x, z)) return 0;
  const list = buckets.get(key(Math.floor(x / 4), Math.floor(z / 4)));
  if (!list) return 0;
  let best = 0;
  for (const s of list) {
    const raw = ((x - s.ax) * s.dx + (z - s.az) * s.dz) / (s.l2 || 1);
    if (s.tail && raw > 1) continue;
    const t = clamp(raw);
    const dist = Math.hypot(x - s.ax - s.dx * t, z - s.az - s.dz * t);
    if (dist > 1) continue;
    const along = s.t0 + (s.t1 - s.t0) * t;
    const fade = 1 - smooth((along - 0.62) / 0.38);
    const half = OAK_FOOTPATH_HALF * (0.72 + 0.28 * fade) + 0.06 * Math.sin(x * 1.7 + z * 1.3);
    const edge = 1 - smooth((dist - half * 0.45) / (half * 0.55));
    best = Math.max(best, edge * fade);
  }
  return best;
}

export function oakFootpathDistance(x: number, z: number, pts: OakPathPoint[]) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1));
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
}

/** Distance to the built ground of one house, including its porch and steps. */
export function scatterBuiltDistance(h: ScatterHouse, x: number, z: number) {
  const L = worldToLocal(h, x, z);
  let best = Infinity;
  if (h.shape === "tower") best = Math.max(0, Math.hypot(L.lx, L.lz) - h.w / 2 - 0.6);
  else for (const b of scatterLocalBoxes(h)) {
    best = Math.min(best, Math.max(0, Math.hypot(Math.max(b.lx0 - L.lx, 0, L.lx - b.lx1), Math.max(b.lz0 - L.lz, 0, L.lz - b.lz1)) - 0.2));
  }
  for (const b of scatterEntry(h).blocks)
    best = Math.min(best, Math.hypot(Math.max(b.lx0 - L.lx, 0, L.lx - b.lx1), Math.max(b.lz0 - L.lz, 0, L.lz - b.lz1)));
  return best;
}

/** Grass is cleared under the houses, steps and yard objects, and thins along the fading trails. */
export function oakScatterBare(x: number, z: number) {
  if (!inArea(x, z)) return false;
  const u = oakFootpathU(x, z);
  if (u > 0.18) {
    // A stable scatter lets the grass return gradually where the dirt fades.
    const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    if (u > 0.55 || n - Math.floor(n) < u / 0.55) return true;
  }
  for (const h of OAK_SCATTER) {
    if (Math.abs(x - h.x) > 25 || Math.abs(z - h.z) > 25) continue;
    if (scatterBuiltDistance(h, x, z) < 0.15) return true;
  }
  for (const y of OAK_YARDS) if (Math.abs(x - y.x) < y.r && Math.abs(z - y.z) < y.r && Math.hypot(x - y.x, z - y.z) < y.r) return true;
  return false;
}

/** Trees that would stand in a new house, its doorway trail or its yard object are not drawn. */
export function oakScatterClearsTree(x: number, z: number, radius = 0.6) {
  if (x < -5 || x > 275 || z < -475 || z > -260) return false;
  let nearby = false;
  for (const h of OAK_SCATTER) {
    if (Math.abs(x - h.x) > 28 + radius || Math.abs(z - h.z) > 28 + radius) continue;
    nearby = true;
    if (scatterBuiltDistance(h, x, z) < radius + 0.8) return true;
    const L = worldToLocal(h, x, z);
    const e = scatterEntry(h);
    if (L.lz >= h.d / 2 && L.lz <= e.end + 2 && Math.abs(L.lx) < 1.5 + radius) return true;
  }
  if (nearby) {
    for (const p of OAK_FOOTPATHS) if (oakFootpathDistance(x, z, p.pts) < radius + 0.85) return true;
    for (const y of OAK_YARDS) if (Math.hypot(x - y.x, z - y.z) < y.r + radius + 0.2) return true;
  }
  return false;
}

export function collideOakYards(nx: number, nz: number, y?: number, pad = 0.42) {
  if (!inArea(nx, nz)) return null;
  let x = nx, z = nz, hit = false;
  for (const p of OAK_YARDS) {
    if (y !== undefined && y > p.y + (p.kind === "woodpile" ? 1.1 : 1.05)) continue;
    if (p.kind === "barrel") {
      const dx = x - p.x, dz = z - p.z, dist = Math.hypot(dx, dz), r = 0.45 + pad;
      if (dist < r) {
        x = p.x + (dist > 1e-6 ? dx / dist : 1) * r;
        z = p.z + (dist > 1e-6 ? dz / dist : 0) * r;
        hit = true;
      }
      continue;
    }
    const L = worldToLocal(p, x, z);
    const ax = 0.85 + pad, az = 0.48 + pad;
    if (Math.abs(L.lx) >= ax || Math.abs(L.lz) >= az) continue;
    let lx = L.lx, lz = L.lz;
    if (ax - Math.abs(lx) < az - Math.abs(lz)) lx = (lx < 0 ? -1 : 1) * ax;
    else lz = (lz < 0 ? -1 : 1) * az;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    x = p.x + lx * c + lz * s;
    z = p.z - lx * s + lz * c;
    hit = true;
  }
  return hit ? { x, z } : null;
}
