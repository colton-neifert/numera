/** Run 471 OAK_HILL: the hill village's own solid props (well, fire ring, sign). Pure. */
import { OAK_WELL, OAK_FIRE, OAK_SIGN, OAK_WALLS } from "./oakHill";

const OAK_BOUNDS = (() => {
  let x0 = Math.min(OAK_WELL.x, OAK_FIRE.x, OAK_SIGN.x);
  let x1 = Math.max(OAK_WELL.x, OAK_FIRE.x, OAK_SIGN.x);
  let z0 = Math.min(OAK_WELL.z, OAK_FIRE.z, OAK_SIGN.z);
  let z1 = Math.max(OAK_WELL.z, OAK_FIRE.z, OAK_SIGN.z);
  for (const w of OAK_WALLS) {
    if (w.x0 < x0) x0 = w.x0;
    if (w.x1 > x1) x1 = w.x1;
    if (w.z0 < z0) z0 = w.z0;
    if (w.z1 > z1) z1 = w.z1;
  }
  return { x0: x0 - 4, x1: x1 + 4, z0: z0 - 4, z1: z1 + 4 };
})();

/** Run 475: push out of terrace wall blocks (plus the walker's radius) through nearest sides. */
function pushWalls(nx: number, nz: number, r = 0.3): { x: number; z: number } | null {
  let x = nx;
  let z = nz;
  let hit = false;
  for (let pass = 0; pass < 2; pass++) {
    let moved = false;
    for (const w of OAK_WALLS) {
      const x0 = w.x0 - r, x1 = w.x1 + r, z0 = w.z0 - r, z1 = w.z1 + r;
      if (x <= x0 || x >= x1 || z <= z0 || z >= z1) continue;
      const dl = x - x0, dr = x1 - x, dn = z - z0, ds = z1 - z;
      const m = Math.min(dl, dr, dn, ds);
      if (m === dl) x = x0;
      else if (m === dr) x = x1;
      else if (m === dn) z = z0;
      else z = z1;
      hit = true;
      moved = true;
    }
    if (!moved) break;
  }
  return hit ? { x, z } : null;
}

function ring(nx: number, nz: number, cx: number, cz: number, r: number) {
  const dx = nx - cx;
  const dz = nz - cz;
  const d = Math.hypot(dx, dz);
  if (d >= r) return null;
  if (d < 1e-6) return { x: cx + r, z: cz };
  return { x: cx + (dx / d) * r, z: cz + (dz / d) * r };
}

export function collideOakHill(nx: number, nz: number): { x: number; z: number } | null {
  if (nx < OAK_BOUNDS.x0 || nx > OAK_BOUNDS.x1 || nz > OAK_BOUNDS.z1 || nz < OAK_BOUNDS.z0) return null;
  let x = nx;
  let z = nz;
  let hit = false;
  const apply = (p: { x: number; z: number } | null) => {
    if (p) { x = p.x; z = p.z; hit = true; }
  };
  apply(ring(x, z, OAK_WELL.x, OAK_WELL.z, 1.35));
  apply(ring(x, z, OAK_FIRE.x, OAK_FIRE.z, 1.25));
  apply(ring(x, z, OAK_SIGN.x, OAK_SIGN.z, 0.4));
  apply(pushWalls(x, z));
  return hit ? { x, z } : null;
}
