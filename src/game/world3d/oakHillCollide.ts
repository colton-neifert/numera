/** Run 471 OAK_HILL: the hill village's own solid props (well, fire ring, sign). Pure. */
import { OAK_WELL, OAK_FIRE, OAK_SIGN } from "./oakHill";

function ring(nx: number, nz: number, cx: number, cz: number, r: number) {
  const dx = nx - cx;
  const dz = nz - cz;
  const d = Math.hypot(dx, dz);
  if (d >= r || d < 1e-6) return null;
  return { x: cx + (dx / d) * r, z: cz + (dz / d) * r };
}

export function collideOakHill(nx: number, nz: number): { x: number; z: number } | null {
  if (nx < 0 || nx > 240 || nz > -280 || nz < -420) return null;
  return ring(nx, nz, OAK_WELL.x, OAK_WELL.z, 1.35) ?? ring(nx, nz, OAK_FIRE.x, OAK_FIRE.z, 1.25) ?? ring(nx, nz, OAK_SIGN.x, OAK_SIGN.z, 0.4);
}
