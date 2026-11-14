// Moss placement (pure data, no React) so scripts/moss-audit.mjs can check it in plain node.
import { heightAt, ROCKS, rockGone, rockRadius, treeSolids, pondU } from "./field";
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
  // Cap boulder moss — densest visual win, iPad-safe
  let nRock = 0;
  for (const r of ROCKS) {
    if (nRock > 280) break;
    if (rockGone(r.x, r.z)) continue;
    const rad = rockRadius(r.s);
    if (rad < 0.85) continue;
    // Run 205: the boulder is a 0.72 dodecahedron scaled (s, 0.78s, 0.92s) and centred 0.28s up (bombRocks.tsx), so its flat top
    // sits at ~0.72s. The old 0.34s put every top patch inside the stone (only a green sliver showed through).
    const topY = heightAt(r.x, r.z) + r.s * 0.72;
    const nt = 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < nt; i++) {
      const a = rnd() * Math.PI * 2;
      const d = rnd() * rad * 0.35;
      push({
        x: r.x + Math.cos(a) * d, y: topY + 0.02, z: r.z + Math.sin(a) * d,
        // Run 205: sized to the stone (a top face is ~0.4s across) so it reads as a moss cap, not a speck.
        sx: r.s * (0.3 + rnd() * 0.22), sy: 0.1 + rnd() * 0.08, sz: r.s * (0.26 + rnd() * 0.2), ry: rnd() * 6,
      });
      nRock++;
    }
    if (rnd() > 0.45) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 0.9;
      push({
        x: r.x + Math.cos(a) * rad * 0.98, // at the stone's foot, on the shady (north) side
        y: heightAt(r.x, r.z) + 0.03 + rnd() * 0.12,
        z: r.z + Math.sin(a) * rad * 0.98,
        sx: r.s * (0.3 + rnd() * 0.25), sy: 0.1 + rnd() * 0.08, sz: r.s * (0.22 + rnd() * 0.2),
        ry: a + Math.PI / 2,
      });
      nRock++;
    }
  }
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

