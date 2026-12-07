/**
 * Run 419 SITTING (Payton 12/7: "sitting, movements"): the hero can sit down anywhere on the ground.
 * - Sit key: C on foot (C stays the bike wheelie when riding the Big Daddy), or D-pad down on the controller.
 * - iPad: no new button (clean screen). Standing still for AUTO_SIT_S game seconds sits him down by himself.
 * - While seated, the move stick / move keys, Jump or the sit key stand him up.
 * Pure rules; the controller glue is in WorldCanvas (runs outside the `freeze` block, because live.sit freezes).
 */
export const AUTO_SIT_S = 25;
export const STAND_STICK = 0.35;

export type SitState = { still: number; seated: boolean; cool: number };

export function freshSit(): SitState {
  return { still: 0, seated: false, cool: 0 };
}

export type SitInput = {
  /** The sit key / D-pad down was pressed this frame. */
  toggle: boolean;
  /** Move stick / keys push (0..1). */
  stick: number;
  jump: boolean;
  /** Standing on the ground on foot with nothing else going on (not mounted, climbing, swimming, talking...). */
  canSit: boolean;
  /** Seated on a chair / bench / swing that owns the sit (its own rules stand him up). */
  seatSit: boolean;
};

export type SitOut = "sit" | "stand" | null;

export function stepSit(s: SitState, dt: number, i: SitInput): SitOut {
  s.cool = Math.max(0, s.cool - dt);
  if (s.seated) {
    if (!i.canSit || i.seatSit) {
      // Something else took over (a mount, a chair, a hit): give the sit back.
      s.seated = false;
      s.still = 0;
      return null;
    }
    if (s.cool <= 0 && (i.toggle || i.jump || i.stick > STAND_STICK)) {
      s.seated = false;
      s.still = 0;
      s.cool = 0.3;
      return "stand";
    }
    return null;
  }
  if (!i.canSit || i.seatSit || i.stick > 0.1) {
    s.still = 0;
    return null;
  }
  s.still += dt;
  if (s.cool > 0) return null;
  if ((i.toggle && !i.jump) || s.still >= AUTO_SIT_S) {
    s.seated = true;
    s.cool = 0.3;
    s.still = 0;
    return "sit";
  }
  return null;
}
