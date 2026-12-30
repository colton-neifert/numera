/** NUM-245: hold shield, jump, then press the second button quickly. */
export const SLED_COMBO_MS = 1000;
let jumpedAt = -1;
let pending = false;

export function resetSledCombo() {
  jumpedAt = -1;
  pending = false;
}
export function sledComboJump(shieldHeld: boolean, now = performance.now()) {
  jumpedAt = shieldHeld ? now : -1;
}
export function watchSledCombo(shieldHeld: boolean, now = performance.now()) {
  if (!shieldHeld || (jumpedAt >= 0 && now - jumpedAt > SLED_COMBO_MS)) jumpedAt = -1;
}
export function sledComboFinish(shieldHeld: boolean, now = performance.now()) {
  const ok = shieldHeld && jumpedAt >= 0 && now >= jumpedAt && now - jumpedAt <= SLED_COMBO_MS;
  jumpedAt = -1;
  if (ok) pending = true;
  return ok;
}
export function consumeSledCombo() {
  const p = pending;
  pending = false;
  return p;
}
