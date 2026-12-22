/**
 * Run 223: Pip's secret tunnel and the hidden crystal cave (pure helpers).
 * New quest keys only; old saves stay safe. Far Tower / hero mesh not touched.
 */
// Kept here (not imported) so unit tests can load this file alone; must match pipHideout.ts.
const TREE_AT = { x: -90, z: -145 };
const TREE_YAW = -0.5;
function treeLocal(x: number, z: number) {
  const c = Math.cos(TREE_YAW);
  const s = Math.sin(TREE_YAW);
  return { x: TREE_AT.x + x * c + z * s, z: TREE_AT.z - x * s + z * c };
}
export const HATCH_HINT = "A hatch in the floor. Tap to climb down to the crystal cave.";

export const CRYSTAL_AT = { x: 3900, z: 3800 };
export const CRYSTAL_REALM = "crystal";
export const CRYSTAL_NAME = "A crystal cave";

export const CRYSTAL_QUEST = "pipCrystalOpen";
export const SAPP_CINE_QUEST = "pipSapphireCine";
export const SAPP_CHEST = "pip-crystal";
export const SAPP_DRAW = "pip-sapphire-draw";
export const CHEST_COINS = 50;

export const EXIT_HINT = "Climb back up to the tree hideout.";
export const SAPP_HINT = "She's fast asleep.";
export const SAPP_LINE = "A baby dragon... sleeping!";
export const SAPP_SLEEP_NOTE = "She's fast asleep. Maybe she'll wake when the time is right.";
export const CHEST_HINT = "A big chest. Tap to open.";
export const CHEST_BANNER = "You found 50 glimmers hidden here!";
export const DRAW_HINT = "An old drawing is pinned to the stone. Tap to look.";
export const DRAW_FROM = "Old sketch";
export const DRAW_LINES = [
  "I saw a smaller shadow in the cave under my tree. It was sleeping, and its scales shone blue like the crystals.",
  "It did not look mean. It slept so peacefully among the blue crystals.",
];

export const SAPP_TIMING = {
  skipAfter: 0.4,
  bubble: 0.9,
  end: 3.5,
};

/** Tunnel is along local -Z, chamber centered a little +Z. */
export const TUNNEL_Z0 = -15.6;
export const TUNNEL_Z1 = -3.2;
export const TUNNEL_HALF = 1.28;
export const CHAMBER = { x: 0, z: 2.2, rx: 7.2, rz: 8.6 };

export function crystalLocal(x: number, z: number) {
  return { x: CRYSTAL_AT.x + x, z: CRYSTAL_AT.z + z };
}

export function worldToCrystal(wx: number, wz: number) {
  return { x: wx - CRYSTAL_AT.x, z: wz - CRYSTAL_AT.z };
}

export function tunnelStart() {
  return crystalLocal(0, TUNNEL_Z0 + 1.15);
}

/** Stand in the hideout room, not on the hatch, when climbing back up. */
export function hatchReturn() {
  return treeLocal(0.05, 0.35);
}

export function hatchWorld() {
  return treeLocal(0.15, -1.2);
}

export function inTunnel(lx: number, lz: number) {
  return lz >= TUNNEL_Z0 - 0.4 && lz <= TUNNEL_Z1 + 0.4 && Math.abs(lx) < TUNNEL_HALF;
}

export function inChamber(lx: number, lz: number) {
  const dx = (lx - CHAMBER.x) / CHAMBER.rx;
  const dz = (lz - CHAMBER.z) / CHAMBER.rz;
  return dx * dx + dz * dz < 1;
}

export function inCrystalSpace(lx: number, lz: number) {
  return inTunnel(lx, lz) || inChamber(lx, lz);
}

export function collideCrystal(nx: number, nz: number) {
  const p = worldToCrystal(nx, nz);
  if (inCrystalSpace(p.x, p.z)) return null;
  // Push back to the nearest point on the tunnel or chamber.
  if (p.z < TUNNEL_Z1) {
    const x = Math.max(-TUNNEL_HALF + 0.08, Math.min(TUNNEL_HALF - 0.08, p.x));
    const z = Math.max(TUNNEL_Z0, Math.min(TUNNEL_Z1, p.z));
    const w = crystalLocal(x, z);
    return { x: w.x, z: w.z };
  }
  const dx = p.x - CHAMBER.x;
  const dz = p.z - CHAMBER.z;
  const L = Math.hypot(dx / CHAMBER.rx, dz / CHAMBER.rz) || 1;
  const w = crystalLocal(
    CHAMBER.x + (dx / L) * ((CHAMBER.rx - 0.25) / CHAMBER.rx),
    CHAMBER.z + (dz / L) * ((CHAMBER.rz - 0.25) / CHAMBER.rz),
  );
  return { x: w.x, z: w.z };
}

export function sappAt() {
  return crystalLocal(2.6, 3.4);
}

export function chestAt() {
  return crystalLocal(-3.6, 1.6);
}

export function drawAt() {
  return crystalLocal(-5.4, -0.4);
}

export function fallsAt() {
  return crystalLocal(-0.2, 8.2);
}

export function sappCam(ground: number, t: number) {
  const u = Math.max(0, Math.min(1, t / 2.2));
  const ease = u * u * (3 - 2 * u);
  const s = sappAt();
  const cam = crystalLocal(2.6 - 4.2 + 1.1 * ease, 3.4 - 5.6 + 1.4 * ease);
  return {
    x: cam.x,
    y: ground + 1.55 + 0.15 * ease,
    z: cam.z,
    lx: s.x,
    ly: ground + 0.45,
    lz: s.z,
  };
}

export function canSkipSapp(t: number) {
  return t > SAPP_TIMING.skipAfter;
}

export function sappPark() {
  const s = sappAt();
  const p = crystalLocal(0.35, -0.55);
  return { x: p.x, z: p.z, yaw: Math.atan2(s.x - p.x, s.z - p.z) };
}
