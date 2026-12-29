import { terraceCottageBoxes } from "./terraceCottageShapes";
/** Hearth terrace walls and cottages (solid boxes) and the terrace wall height. Pure data, shared by terraces.tsx and wallSolids.ts. */
export const WALL = 2.7;
export type Box = { x: number; z: number; hx: number; hz: number };

// NUM-184: the bigger cottages (main block plus B's side wing). Boxes come from terraceCottageShapes.ts.
export const COTTAGES: Box[] = terraceCottageBoxes();

export const WALLS: Box[] = [
  { x: -90, z: -68, hx: 0.55, hz: 8 },
  { x: -90, z: -46, hx: 0.55, hz: 8 },
  { x: -78, z: -36, hx: 10, hz: 0.55 },
  { x: -48, z: -36, hx: 8, hz: 0.55 },
  { x: -80, z: -78, hx: 8, hz: 0.55 },
  { x: -52, z: -78, hx: 6, hz: 0.55 },
  { x: -78, z: -101.6, hx: 6, hz: 0.38 },
  { x: -60, z: -101.6, hx: 4, hz: 0.38 },
  { x: -70, z: -118.4, hx: 8, hz: 0.38 },
];


// Run 536: terraceLift moved here from terraces.tsx (same math) so the pure stair geometry and node tests can use it.
const MID = 2.2;
const TOP = 4.0;
function clamp01(u: number) {
  return Math.min(1, Math.max(0, u));
}

function ramp(x: number, z: number, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, along: "x" | "z") {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minZ = Math.min(z0, z1);
  const maxZ = Math.max(z0, z1);
  if (x < minX || x > maxX || z < minZ || z > maxZ) return 0;
  const u = along === "x" ? (x - x0) / (x1 - x0 || 1) : (z - z0) / (z1 - z0 || 1);
  return y0 + (y1 - y0) * clamp01(u);
}

function pad(x: number, z: number, cx: number, cz: number, hx: number, hz: number, h: number) {
  if (Math.abs(x - cx) > hx || Math.abs(z - cz) > hz) return 0;
  return h;
}

/** Extra metres above the lawn. Zero everywhere else. */
export function terraceLift(x: number, z: number) {
  if (x < -120 || x > -30 || z < -130 || z > -20) return 0;
  let y = 0;
  y = Math.max(y, ramp(x, z, -46, -56, -108.4, -105.2, 0, MID, "x"));
  y = Math.max(y, pad(x, z, -66, -110, 12, 8.2, MID));
  y = Math.max(y, ramp(x, z, -68.6, -65.2, -102, -93, MID, TOP, "z"));
  y = Math.max(y, pad(x, z, -66, -86.5, 10, 6.2, TOP));
  y = Math.max(y, ramp(x, z, -68, -64, -81.5, -74.5, TOP, 0, "z"));
  y = Math.max(y, ramp(x, z, -91.3, -88.7, -78, -72.2, 0, WALL, "z"));
  y = Math.max(y, pad(x, z, -90, -68, 0.7, 5.5, WALL));
  y = Math.max(y, pad(x, z, -90, -46, 0.7, 5.5, WALL));
  return y;
}

