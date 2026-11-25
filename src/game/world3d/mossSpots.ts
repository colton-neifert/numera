// Moss placement (pure data, no React) so scripts/moss-audit.mjs can check it in plain node.
import { heightAt, treeSolids, pondU } from "./field";
import { RIDGE_C, RIDGE_RX, RIDGE_RZ, ellipseR } from "./ridgeData";

export type Patch = { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; ci: number; fuzz: boolean };

// Run 205: mid and yellowy greens with a few darker spots; the old near-black 0x1a3a18/0x2a4a20 read as holes on grey stone.
export const GREENS = [0x4a6a30, 0x5a7a32, 0x6a8a38, 0x4a8a50, 0x5a8a40, 0x7a9a30, 0x8aaa28, 0x9aaa30, 0x6a7a28, 0x3f6a30, 0x34562a, 0x6a9a3a, 0x7a8a2c];

export function buildPatches(): Patch[] {
  const out: Patch[] = [];
  let seed = 91;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const push = (p: Omit<Patch, "fuzz" | "ci"> & { ci?: number; fuzz?: boolean }) => {
    const thick = p.sx * p.sz > 0.14;
    out.push({
      ...p,
      ci: p.ci ?? Math.floor(rnd() * GREENS.length),
      fuzz: p.fuzz ?? (thick && rnd() > 0.28),
    });
  };
  // Look pass run301: field boulders carry a thin shader moss on the stone itself. The old
  // cap discs and tall stick-fuzz sat like pads on the crown, so they are no longer placed here.
  let nTree = 0;
  for (const list of treeSolids.values()) {
    for (const tr of list) {
      if (nTree > 160) break;
      if (rnd() > 0.5) continue;
      const a = rnd() * Math.PI * 2;
      push({
        x: tr.x + Math.cos(a) * (tr.r + 0.15 + rnd() * 0.3),
        y: heightAt(tr.x, tr.z) + 0.04,
        z: tr.z + Math.sin(a) * (tr.r + 0.15 + rnd() * 0.3),
        sx: 0.22 + rnd() * 0.25, sy: 0.07 + rnd() * 0.05, sz: 0.2 + rnd() * 0.22, ry: rnd() * 6,
      });
      nTree++;
    }
  }
  // Cliff feet — sparse samples
  for (let i = 0; i < 55; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = ellipseR(a, RIDGE_RX, RIDGE_RZ);
    const d = rad - (1.5 + rnd() * 4.5);
    const x = RIDGE_C.x + Math.cos(a) * d;
    const z = RIDGE_C.z + Math.sin(a) * d;
    push({
      x, y: heightAt(x, z) + 0.04 + rnd() * 0.25, z,
      sx: 0.32 + rnd() * 0.45, sy: 0.09 + rnd() * 0.08, sz: 0.28 + rnd() * 0.4,
      ry: a + Math.PI / 2,
    });
  }
  for (let i = 0; i < 28; i++) {
    const a = rnd() * Math.PI * 2;
    const x = -104 + Math.cos(a) * (8 + rnd() * 6);
    const z = -176 + Math.sin(a) * (8 + rnd() * 6);
    if (pondU(x, z) <= 0) continue;
    push({
      x, y: heightAt(x, z) + 0.03, z,
      sx: 0.26 + rnd() * 0.3, sy: 0.07 + rnd() * 0.05, sz: 0.24 + rnd() * 0.28, ry: rnd() * 6,
    });
  }
  return out;
}

