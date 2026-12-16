/** Hearth terrace walls and cottages (solid boxes) and the terrace wall height. Pure data, shared by terraces.tsx and wallSolids.ts. */
export const WALL = 2.7;
export type Box = { x: number; z: number; hx: number; hz: number };

export const COTTAGES: Box[] = [
  { x: -68.2, z: -111.2, hx: 1.75, hz: 1.45 },
  { x: -59.4, z: -111.2, hx: 1.75, hz: 1.45 },
  { x: -66, z: -86.2, hx: 1.85, hz: 1.5 },
];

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

