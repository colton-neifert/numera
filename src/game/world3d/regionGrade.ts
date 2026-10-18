import { VX, VZ, VR, KEEP_Z } from "./field";
import { HUSH, FORGOT } from "./hidden";

/**
 * Run 114: per-region light and air on the meadow. Oakstead is warm (honey haze and key light), the hush and
 * forgotten woods are a close blue-green murk with a dimmer sun, and round the castle the air clears and cools so
 * its warm stone stands out. Weights follow the hero with soft edges and ease in over ~1.5 s, so nothing pops.
 */
export type RegionW = { village: number; forest: number; castle: number };

const sm = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** Raw region weights at a point (pure; the probe reads it too). */
export function regionAt(x: number, z: number): RegionW {
  const village = 1 - sm(VR * 0.55, VR + 10, Math.hypot(x - VX, z - VZ));
  const forest = Math.max(1 - sm(24, 46, Math.hypot(x - HUSH.x, z - HUSH.z)), 1 - sm(16, 34, Math.hypot(x - FORGOT.x, z - FORGOT.z)));
  const castle = 1 - sm(30, 75, Math.hypot(x, z - KEEP_Z));
  return { village, forest, castle };
}

const cur: RegionW = { village: 0, forest: 0, castle: 0 };
let last = 0;
/** Eased weights for this frame; `snap` jumps straight there (world change, teleport). */
export function regionEase(x: number, z: number, snap = false): RegionW {
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  const dt = Math.min(0.5, Math.max(0, (now - last) / 1000));
  last = now;
  const t = regionAt(x, z);
  const k = snap ? 1 : 1 - Math.exp(-dt * 2);
  cur.village += (t.village - cur.village) * k;
  cur.forest += (t.forest - cur.forest) * k;
  cur.castle += (t.castle - cur.castle) * k;
  return cur;
}
