import { heightAt } from "./field";
import { sampleH } from "./lush/grid";

/** The lower of gameplay ground and the drawn terrain where the two describe the same surface. */
export function rockGround(x: number, z: number) {
  const h = heightAt(x, z);
  const d = sampleH(x, z);
  if (!Number.isFinite(h)) return Number.isFinite(d) ? d : 0;
  return Number.isFinite(d) && Math.abs(h - d) < 1.0 ? Math.min(h, d) : h;
}
