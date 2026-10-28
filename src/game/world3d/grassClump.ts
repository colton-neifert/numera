// Run 161 GRASS_CLUMP (brief 19: no stacked primitives): a wild-grass clump of curved, tapered blades to replace the
// 5-sided cone "tufts" that read as green pyramids in the fields. Each blade is a 4-segment strip that leans out
// and arcs over, narrowing to a point; both windings are built so it reads from any side with a single-sided
// material. Normals lean toward straight up (the usual foliage trick) so a clump lights like the ground it sits in
// instead of showing dark facets. Unit-ish size (r ~0.32, h ~0.42) to drop in where the cone tuft was.
import * as THREE from "three";

let cached: THREE.BufferGeometry | null = null;

export function grassClumpGeo() {
  if (cached) return cached;
  const pos: number[] = [];
  const nrm: number[] = [];
  const N = 9;
  const SEG = 4;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let b = 0; b < N; b++) {
    const yaw = (b / N) * Math.PI * 2 + rnd() * 0.5;
    const lean = 0.35 + rnd() * 0.5; // how far it leans out
    const h = 0.3 + rnd() * 0.2;
    const w = 0.05 + rnd() * 0.025;
    const r0 = 0.03 + rnd() * 0.05;
    const dx = Math.cos(yaw), dz = Math.sin(yaw);
    const sx = -dz, sz = dx; // blade width direction
    const pts: [number, number, number, number][] = [];
    for (let k = 0; k <= SEG; k++) {
      const t = k / SEG;
      const out = r0 + lean * h * t * t * 0.9;
      const y = h * (t - 0.18 * lean * t * t);
      pts.push([dx * out, y, dz * out, w * (1 - t) * (1 - t * 0.15) + 0.002]);
    }
    for (let k = 0; k < SEG; k++) {
      const [ax, ay, az, aw] = pts[k]!;
      const [bx, by, bz, bw] = pts[k + 1]!;
      const q = [
        [ax - sx * aw, ay, az - sz * aw],
        [ax + sx * aw, ay, az + sz * aw],
        [bx + sx * bw, by, bz + sz * bw],
        [bx - sx * bw, by, bz - sz * bw],
      ];
      const tris = [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]];
      for (const tri of tris) for (const i of tri) {
        pos.push(...(q[i] as [number, number, number]));
        // Up-leaning normal with a little outward tilt so the clump still shades by side.
        const n = new THREE.Vector3(dx * 0.35, 1, dz * 0.35).normalize();
        nrm.push(n.x, n.y, n.z);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.computeBoundingSphere();
  cached = g;
  return g;
}
