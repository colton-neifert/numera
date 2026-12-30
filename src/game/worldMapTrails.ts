/** NUM-187: illustrated trails between places people visit. Only the drawing changes, never the game's terrain paths. */
import { WAYSTONES } from "./world3d/island/waystoneRules";

type Pt = [number, number];
const TRAILS: [string, string][] = [
  ["oakstead", "hushwood"],
  ["hushwood", "marsh"],
  ["oakstead", "beach"],
  ["hushwood", "pinewood"],
  ["pinewood", "westgate"],
  ["westgate", "mirrormere"],
  ["westgate", "farwest"],
  ["oakstead", "ringhold"],
  ["ringhold", "dunes"],
  ["ringhold", "newtown"],
  ["newtown", "windcliff"],
  ["windcliff", "canyon"],
  ["dunes", "canyon"],
  ["newtown", "frost"],
  ["frost", "ember"],
  ["pinewood", "ember"],
  ["frost", "frostreach"],
  ["frostreach", "whitehollow"],
  ["alderhaven", "sunreach"],
  ["sunreach", "savanna"],
  ["alderhaven", "silverleaf"],
];

export function mapTrails(land: (x: number, z: number) => boolean): { pts: Pt[]; half: number }[] {
  const places = new Map<string, Pt>(WAYSTONES.map((w) => [w.id, [w.x, w.z] as Pt]));
  places.set("newtown", [300, 460]);
  const out: { pts: Pt[]; half: number }[] = [];
  TRAILS.forEach(([from, to], index) => {
    const a = places.get(from), b = places.get(to);
    if (!a || !b) return;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 1) return;
    const nx = -dz / len, nz = dx / len;
    const dir = index % 2 === 0 ? 1 : -1;
    let best: Pt[] = [], bestScore = Infinity;
    for (const factor of [1, -1, 1.8, -1.8, 0.55, -0.55, 2.8, -2.8]) {
      const bend = Math.min(230, len * (0.13 + (index % 3) * 0.025));
      const pts: Pt[] = [];
      let water = 0;
      const steps = 64;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const env = Math.sin(Math.PI * t);
        const off = env * (dir * factor * bend
          + Math.sin(t * Math.PI * 2 + index * 1.7) * Math.min(65, len * 0.045)
          + Math.sin(t * Math.PI * 5 + index * 0.9) * Math.min(22, len * 0.018));
        const p: Pt = [a[0] + dx * t + nx * off, a[1] + dz * t + nz * off];
        pts.push(p);
        if (!land(p[0], p[1])) water++;
      }
      const score = water + Math.abs(factor) * 0.15;
      if (score < bestScore) { bestScore = score; best = pts; }
      if (water === 0) break;
    }
    // Leave a little room at each end for the place symbols.
    const trim = Math.min(5, Math.floor((best.length - 1) * 45 / len));
    out.push({ pts: best.slice(trim, best.length - trim), half: 1 });
  });
  return out;
}
