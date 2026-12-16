/** Run 471 OAK_HILL: the hill village's own solid props (well, fire ring, sign). Pure. */
import { OAK_WELL, OAK_FIRE, OAK_SIGN, OAK_WALLS } from "./oakHill";

/** Run 475: push out of a terrace wall block (plus the walker's radius) through its nearest side. */
function wall(nx: number, nz: number, r = 0.3): { x: number; z: number } | null {
  for (const w of OAK_WALLS) {
    const x0 = w.x0 - r, x1 = w.x1 + r, z0 = w.z0 - r, z1 = w.z1 + r;
    if (nx <= x0 || nx >= x1 || nz <= z0 || nz >= z1) continue;
    const dl = nx - x0, dr = x1 - nx, dn = nz - z0, ds = z1 - nz;
    const m = Math.min(dl, dr, dn, ds);
    if (m === dl) return { x: x0, z: nz };
    if (m === dr) return { x: x1, z: nz };
    if (m === dn) return { x: nx, z: z0 };
    return { x: nx, z: z1 };
  }
  return null;
}

function ring(nx: number, nz: number, cx: number, cz: number, r: number) {
  const dx = nx - cx;
  const dz = nz - cz;
  const d = Math.hypot(dx, dz);
  if (d >= r || d < 1e-6) return null;
  return { x: cx + (dx / d) * r, z: cz + (dz / d) * r };
}

export function collideOakHill(nx: number, nz: number): { x: number; z: number } | null {
  if (nx < 0 || nx > 240 || nz > -280 || nz < -420) return null;
  return ring(nx, nz, OAK_WELL.x, OAK_WELL.z, 1.35) ?? ring(nx, nz, OAK_FIRE.x, OAK_FIRE.z, 1.25) ?? ring(nx, nz, OAK_SIGN.x, OAK_SIGN.z, 0.4) ?? wall(nx, nz);
}
