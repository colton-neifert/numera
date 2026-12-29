import type { StepGround } from "./stepGround";

/** NUM-166: pure, preallocated state for the hero's fading footprints. */
export const HERO_PRINT_CAP = 60;

export const HERO_PRINT_STYLE = {
  sand: { life: 12, alpha: 0.48, color: "#79552f" },
  snow: { life: 12, alpha: 0.52, color: "#506f98" },
  dirt: { life: 6, alpha: 0.42, color: "#2e2117" },
} as const;

export type PrintGround = keyof typeof HERO_PRINT_STYLE;
export type FootSide = -1 | 1; // -1 left, +1 right

export function printGround(g: StepGround): g is PrintGround {
  return g === "sand" || g === "snow" || g === "dirt";
}

export function heroPrintIndoor(s: { world: string; house: boolean; dungeon: boolean; realm: string | null | undefined; cave?: boolean }): boolean {
  return s.house || s.dungeon || Boolean(s.cave) || (s.world !== "meadow" && s.world !== "arena") || Boolean(s.realm && s.realm !== "surface");
}

/** The animated foot that strikes at this gait phase: left at +sin, right at -sin. */
export function phaseFoot(phase: number): FootSide {
  if (!Number.isFinite(phase)) return -1;
  const k = Math.floor((phase - Math.PI / 2) / Math.PI);
  return (k & 1) !== 0 ? 1 : -1;
}

export type PrintAlphaState = { age: number; life: number; strength: number };

export function printAlpha(age: number, life: number, strength: number): number {
  if (!(life > 0) || age >= life) return 0;
  const u = Math.max(0, age) / life;
  // Hold briefly, then ease smoothly to nothing.
  const t = u <= 0.15 ? 0 : (u - 0.15) / 0.85;
  return strength * (1 - t * t * (3 - 2 * t));
}

export type HeroPrint = {
  active: boolean;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  yaw: number;
  side: FootSide;
  ground: PrintGround;
  age: number;
  life: number;
  strength: number;
  scale: number;
};

export const HERO_PRINT_LIFT = 0.015;

/** Placement and print rotation for the hero, whose model faces local -z. Print toes are local +z. */
export function heroPrintPose(
  side: FootSide,
  hero: { x: number; z: number; yaw: number },
  boot: { x: number; z: number } | null = null,
): { x: number; z: number; yaw: number } {
  return {
    x: boot ? boot.x : hero.x + Math.cos(hero.yaw) * side * 0.14,
    z: boot ? boot.z : hero.z - Math.sin(hero.yaw) * side * 0.14,
    yaw: hero.yaw + Math.PI,
  };
}

/** A pause longer than this starts a new walk, whose first print may use the detected foot. */
export const HERO_PRINT_WALK_GAP = 1.2;

export function createHeroPrints(cap = HERO_PRINT_CAP) {
  const prints: HeroPrint[] = [];
  for (let i = 0; i < cap; i++) {
    prints.push({ active: false, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, yaw: 0, side: -1, ground: "sand", age: 0, life: 0, strength: 0, scale: 1 });
  }
  const s = {
    prints,
    next: 0,
    used: 0,
    active: 0,
    lastSide: 0 as 0 | FootSide,
    lastPrintSide: 0 as 0 | FootSide,
    lastPrintTime: -Infinity,
    /** Frames may skip a boot pose; consecutive prints in one continuous walk must still alternate. */
    chooseSide(detected: FootSide, time: number): FootSide {
      if (s.lastPrintSide !== 0 && time - s.lastPrintTime <= HERO_PRINT_WALK_GAP && detected === s.lastPrintSide) {
        return detected === -1 ? 1 : -1;
      }
      return detected;
    },
    /** Every step advances the gait, even on hard ground, so soft-ground prints match the animated feet. */
    step(initial: FootSide = -1): FootSide {
      const side: FootSide = s.lastSide === 0 ? initial : s.lastSide === -1 ? 1 : -1;
      s.lastSide = side;
      return side;
    },
    add(ground: StepGround, side: FootSide, x: number, z: number, yaw: number, height: (x: number, z: number) => number, scale = 1): number {
      if (!printGround(ground) || !Number.isFinite(x) || !Number.isFinite(z)) return -1;
      const y = height(x, z);
      if (!Number.isFinite(y)) return -1;
      const d = 0.2;
      let hx = (height(x + d, z) - height(x - d, z)) / (2 * d);
      let hz = (height(x, z + d) - height(x, z - d)) / (2 * d);
      if (!Number.isFinite(hx)) hx = 0;
      if (!Number.isFinite(hz)) hz = 0;
      const len = Math.sqrt(hx * hx + 1 + hz * hz);
      const i = s.next;
      const p = prints[i]!;
      if (!p.active) s.active++;
      const st = HERO_PRINT_STYLE[ground];
      p.active = true;
      p.nx = -hx / len;
      p.ny = 1 / len;
      p.nz = -hz / len;
      p.x = x + p.nx * HERO_PRINT_LIFT;
      p.y = y + p.ny * HERO_PRINT_LIFT;
      p.z = z + p.nz * HERO_PRINT_LIFT;
      // A slight outward turn gives the left and right boot a natural stance.
      p.yaw = yaw - side * 0.07;
      p.side = side;
      p.ground = ground;
      p.age = 0;
      p.life = st.life;
      p.strength = st.alpha;
      p.scale = scale;
      s.next = (i + 1) % cap;
      if (s.used < cap) s.used++;
      return i;
    },
    rememberPrint(side: FootSide, time: number) {
      s.lastPrintSide = side;
      s.lastPrintTime = time;
    },
    advance(dt: number) {
      if (s.active === 0 || !(dt > 0)) return;
      for (let i = 0; i < s.used; i++) {
        const p = prints[i]!;
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          s.active--;
        }
      }
    },
    clear() {
      for (let i = 0; i < prints.length; i++) {
        const p = prints[i]!;
        p.active = false;
        p.age = 0;
        p.life = 0;
      }
      s.next = 0;
      s.used = 0;
      s.active = 0;
      s.lastSide = 0;
      s.lastPrintSide = 0;
      s.lastPrintTime = -Infinity;
    },
  };
  return s;
}

export type HeroPrints = ReturnType<typeof createHeroPrints>;

/** Soft boot-print mask: separate heel and a slightly asymmetric sole. u across, v from heel (0) to toe (1). */
export function bootPrintMask(u: number, v: number): number {
  const x = (u - 0.5) * 2;
  const y = (v - 0.5) * 2;
  // Sole: wider at the front, narrower toward the arch.
  const sy = (y - 0.36) / 0.51;
  const soleW = 0.57 + 0.13 * Math.max(-1, Math.min(1, sy));
  const sx = (x - (0.08 - 0.1 * sy)) / soleW;
  const sole = Math.sqrt(sx * sx + sy * sy);
  // Heel.
  const hy = (y + 0.57) / 0.28;
  const hx = x / 0.55;
  const heel = Math.sqrt(hx * hx + hy * hy);
  const a = soft(sole, 0.62, 1.12);
  const b = soft(heel, 0.6, 1.12);
  if (u <= 0 || u >= 1 || v <= 0 || v >= 1) return 0;
  return Math.max(a * (0.78 + 0.22 * (1 - Math.min(1, sole))), b * (0.86 + 0.14 * (1 - Math.min(1, heel))));
}

function soft(d: number, a: number, b: number) {
  const t = Math.max(0, Math.min(1, (d - a) / (b - a)));
  return 1 - t * t * (3 - 2 * t);
}
