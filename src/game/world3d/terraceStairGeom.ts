import { heightAt } from "./field";
import type { StairStyle } from "./terraceStairStyles";

/**
 * Run 536 TERRACE_STAIRS geometry (pure, no React): the pieces of one terraced-house stair flight in its style.
 * See terraceStairs.tsx for the drawing. Local frame: u runs along the climb from the foot (u0, low) to the top
 * (u1, high), v across the flight.
 */
export type StairFlightSpec = {
  style: StairStyle;
  /** World position of the local origin. */
  ox: number;
  oz: number;
  /** Unit vector of local +u (up the flight) in world xz. */
  dx: number;
  dz: number;
  u0: number;
  u1: number;
  half: number;
  n: number;
  seed: number;
  /** Optional extra ground lift at (x, z): the old Hearth terraces add terraceLift on top of the terrain. */
  lift?: (x: number, z: number) => number;
  /**
   * Run 551 SOLID_STAIRS (NUM-92): the ground under the flight is stepped (oakHill oakStairLift), so draw each step as a
   * closed solid block from below the foot up to its tread (closed riser, no grass showing under it), stepped side
   * stringers that run into the ground, treads flush with the walking surface, and no stringer log under the treads.
   */
  solid?: boolean;
};

export type StairPiece = {
  shape: "box" | "log" | "rock";
  p: [number, number, number];
  s: [number, number, number];
  r: [number, number, number];
  c: string;
  wood: boolean;
};

function h(i: number, k: number) {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

const PAL: Record<StairStyle, { a: string[]; b: string; side: string; extra?: string }> = {
  timber: { a: ["#8a6232", "#7a552b"], b: "#5a3d24", side: "#6b4a2a" },
  logs: { a: ["#9a7244", "#8a6438"], b: "#6a4a2a", side: "#5e4026" },
  fieldstone: { a: ["#8f877a", "#7e776b", "#9a9284", "#857e72"], b: "#6e685e", side: "#7a7368" },
  mossflag: { a: ["#8c8a7c", "#7f8072", "#969484"], b: "#6c6e62", side: "#76786a", extra: "#5a8a3c" },
  sandstone: { a: ["#c9a46e", "#bd9862", "#d3b07c", "#c2a06a"], b: "#a9865a", side: "#b08c5c" },
  slate: { a: ["#6f7882", "#646d77", "#7b848d", "#6a727c"], b: "#565e67", side: "#5f6770", extra: "#e6edf2" },
};

export function stairPieces(f: StairFlightSpec): StairPiece[] {
  const out: StairPiece[] = [];
  const P = PAL[f.style];
  const len = f.u1 - f.u0;
  const dir = len >= 0 ? 1 : -1;
  const L = Math.abs(len);
  const yaw = Math.atan2(f.dx, f.dz);
  const at = (u: number, v: number): [number, number] => [f.ox + f.dx * u - f.dz * v, f.oz + f.dz * u + f.dx * v];
  const W = f.half * 2;
  const n = Math.max(3, f.n);
  const step = L / n;
  const gy = (u: number, v = 0) => {
    const [x, z] = at(u, v);
    return heightAt(x, z) + (f.lift ? f.lift(x, z) : 0);
  };
  const wood = f.style === "timber" || f.style === "logs";
  const put = (shape: StairPiece["shape"], u: number, y: number, v: number, s: [number, number, number], c: string, rx = 0, ry = 0, rz = 0) => {
    const [x, z] = at(u, v);
    out.push({ shape, p: [x, y, z], s, r: [rx, yaw + ry, rz], c, wood });
  };
  // Solid flights: the stepped ground's riser takes the first ~18% of each cell; the tread covers the whole cell, so the
  // riser face of each block meets the tread above it (the tread centre is on the flat part, flush with the ground).
  const treadU = (k: number) => f.u0 + dir * ((k + 0.5) * step);
  const tone = (k: number) => P.a[Math.floor(h(f.seed * 17 + k, 3) * P.a.length)]!;
  const footY = gy(f.u0 - dir * 0.3);
  /** Tread depth along the climb: a solid flight's tread covers the flat part of its cell. */
  const tread = f.solid ? step + 0.02 : step;

  if (f.solid) {
    for (let k = 0; k < n; k++) {
      const u0 = f.u0 + dir * (k * step);
      const top = gy(treadU(k));
      const bot = Math.min(footY, gy(u0 - dir * 0.05)) - 0.45;
      const uc = u0 + dir * (step / 2);
      // The step body: a closed block from the ground to just under the tread, full flight width, riser face included.
      put("box", uc, (top - 0.1 + bot) / 2, 0, [W + 0.02, top - 0.1 - bot, step + 0.02], k % 2 ? P.b : P.side);
      // Stepped stringers (cheeks) each side, a hand above the tread and down into the ground.
      for (const sv of [-1, 1]) put("box", uc, (top + 0.12 + bot) / 2, sv * (f.half + 0.09), [0.18, top + 0.12 - bot, step + 0.02], P.side);
    }
  }

  for (let k = 0; k < n; k++) {
    const u = treadU(k);
    const g = gy(u) - (f.solid ? 0.09 : 0);
    const sd = f.seed * 31 + k;
    switch (f.style) {
      case "timber":
        // One plank per tread (slightly proud of the ramp, like the old planks).
        put("box", u, g + 0.05, 0, [W - 0.1, 0.16, tread * 0.96], k % 2 ? P.a[1]! : P.a[0]!);
        break;
      case "logs": {
        // Split logs laid across the flight, slightly uneven.
        const r = Math.min(0.17, tread * 0.46);
        put("log", u, g + 0.13 - r, 0, [r, W - 0.06, r], k % 2 ? P.a[1]! : P.a[0]!, 0, (h(sd, 4) - 0.5) * 0.05, Math.PI / 2);
        break;
      }
      case "fieldstone": {
        // Two or three weathered blocks per tread, joints offset from tread to tread.
        const m = 2 + (k % 2);
        const cuts = [-(W / 2)];
        for (let j = 1; j < m; j++) cuts.push(-W / 2 + (W * j) / m + (h(sd, j) - 0.5) * 0.3);
        cuts.push(W / 2);
        for (let j = 0; j < m; j++) {
          const a = cuts[j]! + 0.025, b = cuts[j + 1]! - 0.025;
          put("box", u + (h(sd, 7 + j) - 0.5) * 0.05, g + 0.055, (a + b) / 2, [b - a, 0.17, tread * 0.94], tone(sd + j), 0, (h(sd, 9 + j) - 0.5) * 0.06);
        }
        break;
      }
      case "mossflag": {
        put("box", u, g + 0.05, (h(sd, 2) - 0.5) * 0.08, [W - 0.04, 0.14, tread * 0.92], tone(sd), 0, (h(sd, 5) - 0.5) * 0.05);
        // Moss creeping in from the edges.
        const s = h(sd, 6) < 0.5 ? -1 : 1;
        put("box", u + dir * tread * 0.3, g + 0.125, s * (W / 2 - 0.22 - h(sd, 8) * 0.2), [0.34 + h(sd, 9) * 0.2, 0.025, tread * 0.3], P.extra!, 0, h(sd, 10));
        if (h(sd, 11) < 0.45) put("box", u - dir * tread * 0.25, g + 0.125, -s * (W / 2 - 0.18), [0.26, 0.025, tread * 0.26], P.extra!, 0, h(sd, 12));
        break;
      }
      case "sandstone":
        put("box", u, g + 0.06, 0, [W + 0.06, 0.18, tread * 0.97], tone(sd));
        break;
      case "slate": {
        put("box", u, g + 0.045, (h(sd, 2) - 0.5) * 0.06, [W - 0.02, 0.12, tread * 0.9], tone(sd), 0, (h(sd, 5) - 0.5) * 0.04);
        // A dusting of snow along the back edge of some treads.
        if (h(sd, 6) < 0.7) put("box", u - dir * tread * 0.3, g + 0.115, (h(sd, 7) - 0.5) * 0.3, [W * (0.55 + h(sd, 8) * 0.35), 0.03, tread * 0.26], P.extra!);
        break;
      }
    }
  }

  // Sides.
  const uA = f.u0 - dir * 0.1, uB = f.u1 + dir * 0.1;
  const yA = gy(f.u0 - dir * 0.05), yB = gy(f.u1 + dir * 0.05);
  const pitch = Math.atan2(yB - yA, L + 0.2) * dir; // rotation about local x: positive tips +z end down
  const sideLen = Math.hypot(L + 0.2, yB - yA);
  for (const s of [-1, 1]) {
    const v = s * (f.half + 0.12);
    if ((f.style === "timber" || f.style === "logs") && !f.solid) {
      // Log stringer under the tread ends.
      const r = f.style === "logs" ? 0.15 : 0.12;
      put("log", (uA + uB) / 2, (yA + yB) / 2 - r + 0.06, s * (f.half + 0.02), [r, sideLen, r], P.side, Math.PI / 2 - pitch, 0, 0);
    }
    if (f.style === "timber") {
      for (const [u, y] of [[f.u0 - dir * 0.2, yA], [f.u1 + dir * 0.2, yB]] as [number, number][]) put("box", u, y + 0.5, v, [0.14, 1.0, 0.14], P.b);
      put("box", (uA + uB) / 2, (yA + yB) / 2 + 0.95, v, [0.09, 0.09, sideLen], P.a[0]!, -pitch, 0, 0);
    } else if (f.style === "logs") {
      for (const [u, y] of [[f.u0 - dir * 0.2, yA], [f.u1 + dir * 0.2, yB]] as [number, number][]) put("log", u, y + 0.52, v, [0.09, 1.04, 0.09], P.b);
      put("log", (uA + uB) / 2, (yA + yB) / 2 + 0.98, v, [0.065, sideLen, 0.065], P.a[0]!, Math.PI / 2 - pitch, 0, 0);
    } else {
      // Stone cheek wall: chunky blocks stepping up beside the treads, a little proud of them.
      const m = Math.max(2, Math.round(n / 2));
      for (let j = 0; j < m; j++) {
        const ua = f.u0 + dir * ((j / m) * L), ub = f.u0 + dir * (((j + 1) / m) * L);
        const um = (ua + ub) / 2;
        const gTop = Math.max(gy(ua), gy(ub), gy(um));
        const top = gTop + 0.34 + h(f.seed * 7 + j + (s > 0 ? 3 : 0), 13) * 0.06;
        const bot = Math.min(gy(ua), gy(ub)) - 0.35;
        const c = f.style === "mossflag" && j % 2 === 0 ? P.a[1]! : P.side;
        put("box", um, (top + bot) / 2, s * (f.half + 0.2), [0.36, top - bot, Math.abs(ub - ua) + 0.02], c);
        if (f.style === "mossflag" && h(f.seed + j, 14 + s) < 0.6) put("box", um, top + 0.015, s * (f.half + 0.2), [0.3, 0.03, Math.abs(ub - ua) * 0.6], P.extra!);
        if (f.style === "slate" && h(f.seed + j, 15 + s) < 0.7) put("box", um, top + 0.02, s * (f.half + 0.2), [0.34, 0.04, Math.abs(ub - ua) * 0.8], P.extra!);
      }
    }
  }
  return out;
}

