/**
 * Run 212: Maple's horse races through the flower Field (Payton).
 * Clock mode and a versus race against cousin Buck on a shiny black horse.
 */
export const MAPLE_AT = { x: 56, z: -72 };
export const BUCK_WAIT = { x: 70, z: -58 };
export const MAPLE_WIN = "Yeehaw! Nice ridin'!";
export const BUCK_WIN = "Nobody beats me!";
export const BUCK_NAME = "Buck";
export const RACE_PAR = 28;
export const RACE_RUPEES = 25;
export const VS_RUPEES = 30;
export const HEART_ID = "maple-race";
export const PAY_KEY = "maple-race-rupees";
export const PAY_VS = "maple-race-vs";

export type RaceGate = { x: number; z: number; yaw: number };

export function yawToward(ax: number, az: number, bx: number, bz: number) {
  return Math.atan2(-(bx - ax), -(bz - az));
}

const RAW: [number, number][] = [
  [62, -68],
  [72, -80],
  [84, -80],
  [108, -72],
  [120, -50],
  [108, -30],
  [86, -38],
  [70, -52],
];

export const RACE_GATES: RaceGate[] = RAW.map((p, i) => {
  const n = RAW[(i + 1) % RAW.length]!;
  return { x: p[0]!, z: p[1]!, yaw: yawToward(p[0]!, p[1]!, n[0]!, n[1]!) };
});

export const CLOCK_START = RACE_GATES[0]!;
export const VS_START: RaceGate = { x: 68, z: -60, yaw: yawToward(68, -60, 72, -80) };

export const MAPLE_LOGS: { x: number; z: number; half: number; h: number; alongX?: boolean; maple?: boolean }[] = [
  { x: 68, z: -76, half: 2.3, h: 0.85, maple: true },
  { x: 84, z: -80, half: 2.5, h: 0.9, maple: true },
  { x: 94, z: -34, half: 2.3, h: 0.85, alongX: true, maple: true },
];

export function trackLength(gates = RACE_GATES) {
  let n = 0;
  for (let i = 0; i < gates.length; i++) {
    const a = gates[i]!;
    const b = gates[(i + 1) % gates.length]!;
    n += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return n;
}

export function insideGate(x: number, z: number, g: { x: number; z: number }, r = 2.7) {
  return Math.hypot(x - g.x, z - g.z) < r;
}

export type Prize = { rupees: number; heart: boolean; line: string };

export function clockPrize(time: number, par = RACE_PAR, paidRupees = false, paidHeart = false): Prize {
  const good = time <= par;
  return {
    rupees: paidRupees ? 0 : RACE_RUPEES,
    heart: good && !paidHeart,
    line: good ? MAPLE_WIN : "Finished! Ride it again if you want a faster time.",
  };
}

export function versusPrize(playerFirst: boolean, paid = false): Prize {
  return {
    rupees: playerFirst && !paid ? VS_RUPEES : 0,
    heart: false,
    line: playerFirst ? MAPLE_WIN : BUCK_WIN,
  };
}

export const BUCK_LINES = [
  "I'll be at the finish before you smell the flowers!",
  "My horse is the fastest in the Field — you'll see!",
  "Don't blink or you'll miss me!",
];

export const BUCK_LOSE = "Aw, you're faster than you look! Rematch anytime.";
