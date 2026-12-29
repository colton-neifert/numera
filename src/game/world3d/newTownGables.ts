/** End walls of the new town's gables. Local y = 0 is the top of the wall beneath the roof. */
export const GABLE_THICKNESS = 0.28;

export function townGable(span: number, rise: number, over = 0.7) {
  const half = span / 2 + over;
  const ang = Math.atan2(rise, half);
  const drop = GABLE_THICKNESS / (2 * Math.cos(ang));
  const underside = (x: number) => rise * (1 - Math.abs(x) / half) - drop;
  const wall = span / 2;
  const edge = underside(wall);
  /** Clockwise/counterclockwise outline from the wall top to the underside of both roof panels. */
  const points: [number, number][] = [
    [-wall, 0],
    [wall, 0],
    [wall, edge],
    [0, underside(0)],
    [-wall, edge],
  ];
  return { half, ang, drop, underside, points };
}

/** Lower slopes of the barn's gambrel roof, continued from the upper roof down past the side walls. */
export function townBarn(w: number) {
  const upperSpan = w * 0.55;
  const upper = townGable(upperSpan, 2.4);
  const lift = 2.2;
  const joint = upperSpan / 2;
  const jointY = lift + upper.underside(joint);
  const outer = w / 2;
  // Lower panel underside passes just above the side wall tops.
  const outerY = 0.1;
  const k = (jointY - outerY) / (outer - joint);
  const ang = Math.atan(k);
  const lowerUnderside = (x: number) => jointY - (Math.abs(x) - joint) * k;
  const end = outer + 0.6;
  const start = joint;
  const mid = (start + end) / 2;
  const drop = GABLE_THICKNESS / (2 * Math.cos(ang));
  const length = (end - start) / Math.cos(ang);
  const points: [number, number][] = [
    [-outer, 0],
    [outer, 0],
    [outer, outerY],
    [joint, jointY],
    [0, lift + upper.underside(0)],
    [-joint, jointY],
    [-outer, outerY],
  ];
  return { upperSpan, lift, joint, jointY, outer, k, ang, lowerUnderside, mid, midY: lowerUnderside(mid) + drop, length, points, upper };
}

