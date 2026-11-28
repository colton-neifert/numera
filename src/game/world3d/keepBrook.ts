/**
 * Run 331 KEEP_BROOK (Payton: the keep-road creek was "a flat solid dark-blue rectangle lying on the grass"): a real
 * shallow brook that crosses the keep road at WOW_BRIDGE. The ground is cut into a channel with sloped muddy banks
 * (field.ts takes keepBrookCarve off the height), the water is a ribbon in the lush water shader (wowPlay.tsx) and the
 * plank footbridge stands on the banks with its deck above the water (keepBridgeDeck lifts you onto it).
 * PURE MATH (no three.js / React).
 */
export const KEEP_BROOK = { x: 0.2, z: -10, x0: -15, x1: 15.5, half: 1.45, bank: 3.3, depth: 0.78 };

/** Centre-line z of the brook at x: a lazy meander. */
export function keepBrookZ(x: number) {
  return KEEP_BROOK.z + Math.sin(x * 0.31 + 0.6) * 0.75 + Math.sin(x * 0.12 - 1.1) * 0.9;
}

/** Centre-line points, for the ribbon. */
export function keepBrookPts(step = 2): [number, number][] {
  const out: [number, number][] = [];
  for (let x = KEEP_BROOK.x0; x <= KEEP_BROOK.x1 + 1e-6; x += step) out.push([x, keepBrookZ(x)]);
  return out;
}

function sm(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** 0 off the brook .. 1 in the bed: distance-based, tapering out at both ends (spring and sink pools). */
export function keepBrookU(x: number, z: number) {
  const B = KEEP_BROOK;
  if (x < B.x0 - B.bank || x > B.x1 + B.bank) return 0;
  const dz = Math.abs(z - keepBrookZ(x));
  if (dz > B.bank + 0.5) return 0;
  const along = Math.min(sm(B.x0 - 1, B.x0 + 5, x), sm(B.x1 + 1, B.x1 - 5, x));
  return (1 - sm(B.half * 0.55, B.bank, dz)) * along;
}

/** Metres to sink the ground: flat-ish bed, banks sloping up over ~1.6 m to the lip. */
export function keepBrookCarve(x: number, z: number) {
  const u = keepBrookU(x, z);
  return u > 0 ? B_DEPTH * u * (0.88 + 0.12 * Math.sin(x * 1.7 + z)) : 0;
}
const B_DEPTH = KEEP_BROOK.depth;

/** True on the plank bridge: it crosses the brook along z (the keep road), 2.7 m wide. */
export const KEEP_BRIDGE = { x: 0.2, half: 1.4, span: 3.7 };
export function onKeepBridge(x: number, z: number) {
  const zc = keepBrookZ(KEEP_BRIDGE.x);
  return Math.abs(x - KEEP_BRIDGE.x) < KEEP_BRIDGE.half && Math.abs(z - zc) < KEEP_BRIDGE.span;
}
