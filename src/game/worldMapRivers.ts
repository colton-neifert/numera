/** NUM-187: narrow rivers drawn from the game's own watercourses, which the 15 m map grid misses. */
import { RIVER, STREAM, HORN_WHITEWATER } from "./world3d/lush/waterRuns";
import { STREAM as HUSH_STREAM, WHISPER } from "./world3d/hidden";
import { GORGE_SEGMENTS } from "./world3d/canyonRiver";
import { RIVER_Z } from "./world3d/canyonData";
import { CANYON_RIVER, CANYON_RUN } from "./world3d/island/islandShape";

export type MapPoint = [number, number];
export type MapRiverCourse = { id: string; pts: MapPoint[]; major: boolean; toSea?: boolean };
export type MapRiverLine = { id: string; pts: MapPoint[]; major: boolean; mouth: boolean };

/**
 * Watercourses large enough to read on the world map. CANYON_RUN carries the canyon river on through the beach
 * to the sea. Ponds are never part of this list.
 */
export function mapRiverCourses(): MapRiverCourse[] {
  const gorge0 = GORGE_SEGMENTS[0].x0, gorge1 = GORGE_SEGMENTS[GORGE_SEGMENTS.length - 1]!.x1;
  return [
    { id: "vale", pts: RIVER, major: true, toSea: true },
    // One channel under the old bridge, which splits the carved water into two reaches.
    { id: "oakstead", pts: [[gorge0, RIVER_Z], [gorge1, RIVER_Z]], major: true },
    { id: "canyon", pts: [...CANYON_RIVER, CANYON_RUN[CANYON_RUN.length - 1]!], major: true, toSea: true },
    { id: "stream", pts: STREAM, major: false },
    { id: "horn", pts: HORN_WHITEWATER, major: false },
    { id: "hush", pts: HUSH_STREAM, major: false },
    { id: "whisper", pts: WHISPER, major: false },
  ];
}

function smooth(pts: MapPoint[], step = 8): MapPoint[] {
  if (pts.length < 2) return pts.slice();
  const out: MapPoint[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    const p = pts[Math.max(0, i - 1)]!, q = pts[Math.min(pts.length - 1, i + 2)]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      // Centripetal-like tangents limited to each segment keep long and short segments from overshooting.
      const tangent = (u: MapPoint, v: MapPoint): MapPoint => {
        const dx = (v[0] - u[0]) * 0.5, dz = (v[1] - u[1]) * 0.5;
        const l = Math.hypot(dx, dz);
        const cap = len * 1.25;
        return l > cap ? [dx * cap / l, dz * cap / l] : [dx, dz];
      };
      const m0 = i === 0 ? [b[0] - a[0], b[1] - a[1]] as MapPoint : tangent(p, b);
      const m1 = i === pts.length - 2 ? [b[0] - a[0], b[1] - a[1]] as MapPoint : tangent(a, q);
      const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
      out.push([
        h00 * a[0] + h10 * m0[0] + h01 * b[0] + h11 * m1[0],
        h00 * a[1] + h10 * m0[1] + h01 * b[1] + h11 * m1[1],
      ]);
    }
  }
  out.push(pts[pts.length - 1]!.slice() as MapPoint);
  return out;
}

export function nearestOnLine(pts: MapPoint[], x: number, z: number): { x: number; z: number; d: number } {
  let best = { x: pts[0]![0], z: pts[0]![1], d: Infinity };
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!, b = pts[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1];
    const l = dx * dx + dz * dz;
    const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0;
    const px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { x: px, z: pz, d };
  }
  return best;
}

/**
 * Smooth, slightly wandering courses. A river that reaches the sea stops a little way into it;
 * an end that touches a pond or another river is joined to it.
 */
export function prepareMapRivers(
  isSea: (x: number, z: number) => boolean,
  standingWater: { x: number; z: number; r: number }[],
): MapRiverLine[] {
  const courses = mapRiverCourses();
  const lines: MapRiverLine[] = [];
  courses.forEach((course, ci) => {
    let pts = smooth(course.pts);
    let mouth = false;
    if (course.toSea) {
      for (let i = 1; i < pts.length; i++) {
        if (!isSea(pts[i]![0], pts[i]![1])) continue;
        // Continue past the ink shoreline so the mouth opens into the sea.
        let end = i, extra = 0;
        while (end < pts.length - 1 && extra < 32) {
          extra += Math.hypot(pts[end + 1]![0] - pts[end]![0], pts[end + 1]![1] - pts[end]![1]);
          end++;
        }
        pts = pts.slice(0, end + 1);
        if (extra < 32) {
          const a = pts[pts.length - 2]!, b = pts[pts.length - 1]!;
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          pts.push([b[0] + (b[0] - a[0]) / l * (32 - extra), b[1] + (b[1] - a[1]) / l * (32 - extra)]);
        }
        mouth = true;
        break;
      }
    }
    const first = pts[0]!, last = pts[pts.length - 1]!;
    for (const end of [0, pts.length - 1]) {
      const p = end === 0 ? first : last;
      const lake = standingWater.find((w) => {
        const d = Math.hypot(p[0] - w.x, p[1] - w.z);
        const d0 = Math.hypot(first[0] - w.x, first[1] - w.z), d1 = Math.hypot(last[0] - w.x, last[1] - w.z);
        // Only the nearer end belongs to this pond: the other may simply end on the grass beside it.
        return d < w.r + 14 && d <= Math.min(d0, d1);
      });
      if (lake && Math.hypot(p[0] - lake.x, p[1] - lake.z) > 1) {
        const q: MapPoint = [lake.x, lake.z];
        if (end === 0) pts.unshift(q); else pts.push(q);
      }
    }
    const dist = [0];
    for (let i = 1; i < pts.length; i++) dist.push(dist[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    const total = dist[dist.length - 1]! || 1;
    const phase = ci * 1.73 + 0.6;
    const amp = Math.min(course.major ? 7 : 3.5, total * 0.055);
    const wobbled: MapPoint[] = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!;
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      const s = dist[i]!;
      const pin = Math.min(1, s / 30, (total - s) / 30);
      const wave = 0.72 * Math.sin(s / 48 + phase) + 0.28 * Math.sin(s / 23 + phase * 1.9);
      const off = amp * Math.max(0, pin) * wave;
      return [p[0] - dz / l * off, p[1] + dx / l * off];
    });

    // Join tributaries to the wobbling centre of the river they meet.
    for (const end of [0, wobbled.length - 1]) {
      const e = wobbled[end]!;
      for (let j = 0; j < courses.length; j++) {
        if (j === ci || !courses[j]!.major || (course.major && j >= ci)) continue;
        const other = courses[j]!;
        const near = nearestOnLine(other.pts, e[0], e[1]);
        if (near.d > 9) continue;
        const target = lines[j] ? nearestOnLine(lines[j]!.pts, e[0], e[1]) : near;
        if (end === 0) wobbled.unshift([target.x, target.z]);
        else wobbled.push([target.x, target.z]);
        break;
      }
    }
    lines.push({ id: course.id, pts: wobbled, major: course.major, mouth });
  });
  return lines;
}

/** Dark ink edge first for every course, then the blue, so joining rivers have no bar across them. */
export function drawMapRivers(g: CanvasRenderingContext2D, lines: MapRiverLine[], toPx: (x: number, z: number) => MapPoint, widthScale = 1) {
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  g.setLineDash([]);
  const paths = lines.map((line) => line.pts.map(([x, z]) => toPx(x, z)));
  for (const ink of [true, false]) {
    g.strokeStyle = ink ? "rgba(40, 34, 24, 0.92)" : "#6f9fae";
    for (let majorPass = 0; majorPass < 2; majorPass++) {
      lines.forEach((line, n) => {
        if (line.major !== (majorPass === 1)) return;
        const ps = paths[n]!;
        if (ps.length < 2) return;
        const width = (line.major ? 0.95 : 0.58) * widthScale;
        g.lineWidth = ink ? width + 0.48 * widthScale : width;
        g.beginPath();
        g.moveTo(ps[0]![0], ps[0]![1]);
        for (let i = 1; i < ps.length; i++) g.lineTo(ps[i]![0], ps[i]![1]);
        g.stroke();
      });
    }
  }
  g.restore();
}
