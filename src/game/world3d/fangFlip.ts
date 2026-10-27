/**
 * Run 154 (Payton): a real backflip, not a spin in place. Crouch (knees bend, body drops), a big jump, a tight tuck
 * with a snappy rotation in the middle of the arc, gravity on the way down, and a knee-bend landing.
 * `u` runs 0..1 over FLIP_DUR seconds. Rotation is about the body's middle (pivot `c` m above the feet), so the
 * returned y/z offsets keep the feet arcing under it instead of the figure swinging round its toes.
 */
export const FLIP_DUR = 1.05;
const CROUCH = 0.17;
const LAND = 0.84;
export function flipPose(u: number, height = 1.9, c = 0.85) {
  if (u <= 0 || u >= 1) return { y: 0, z: 0, rot: 0, sy: 1, tuck: 0 };
  if (u < CROUCH) {
    const k = u / CROUCH;
    return { y: 0, z: 0, rot: -0.12 * k, sy: 1 - 0.3 * Math.sin(k * Math.PI * 0.5), tuck: 0 };
  }
  if (u < LAND) {
    const k = (u - CROUCH) / (LAND - CROUCH);
    // Ballistic: rises fast, hangs, falls fast (gravity), not a sine bob.
    const h = 4 * height * k * (1 - k);
    // Snappy: slow off the ground, whips through the middle, slows to spot the landing.
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const rot = Math.PI * 2 * e; // + about x tips the top backward (forward is -z)
    const tuck = Math.sin(Math.min(1, k * 1.25) * Math.PI);
    const sy = 1 - 0.28 * tuck; // knees to chest
    return { y: h, z: 0, rot, sy, tuck };
  }
  const k = (u - LAND) / (1 - LAND);
  // Land: knees soak it up, then stand.
  return { y: 0, z: 0, rot: 0, sy: 1 - 0.32 * Math.sin((1 - k) * Math.PI * 0.5) * (k < 0.15 ? k / 0.15 : 1), tuck: 0 };
}
/**
 * Apply a flip pose to a root group whose origin is at the feet, facing `yaw`. Sets rotation order YXZ so the pitch
 * is about the figure's own side axis, and shifts the root so the turn happens about the body's middle.
 */
export function applyFlip(
  o: { position: { x: number; y: number; z: number }; rotation: { x: number; order: string }; scale: { y: number } },
  u: number,
  yaw: number,
  height = 1.9,
  c = 0.85,
  sy0 = 1,
) {
  const p = flipPose(u, height, c);
  if (p.rot === 0 && p.sy === 1 && p.y === 0) return false;
  o.rotation.order = "YXZ";
  o.rotation.x = p.rot;
  const cc = c * p.sy;
  const dzLocal = -cc * Math.sin(p.rot);
  o.position.y += p.y + cc * (1 - Math.cos(p.rot));
  o.position.x += Math.sin(yaw) * dzLocal;
  o.position.z += Math.cos(yaw) * dzLocal;
  o.scale.y = sy0 * p.sy;
  return true;
}
