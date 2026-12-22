import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { setClimbRect, clearClimbRects } from "./ledgeClimb";
import { heightAt } from "./field";
import { live } from "./live";
import { payOnce } from "./discovery";
import { sfx } from "../audio";

/**
 * Run 175 LEDGE_CLIMB: the Climbing Stones just north of the start, so the three automatic climbs are right there:
 * a knee-high stone (hop), a chest-high one on top of it (mantle) and a tall one over his head (jump, grab, pull up),
 * with a purse on the top. Straight off the ground the top stone is too tall: you have to go step by step.
 */
const X0 = -27.0, X1 = -24.6;
const STEPS = [
  { id: "steps:1", z0: -146.6, z1: -144.6, rise: 0.55 },
  { id: "steps:2", z0: -144.6, z1: -142.6, rise: 0.55 + 1.15 },
  { id: "steps:3", z0: -142.6, z1: -140.4, rise: 0.55 + 1.15 + 2.0 },
];

export function ClimbSteps({ worldId }: { worldId: string }) {
  const paid = useRef(false);
  useEffect(() => {
    if (worldId !== "meadow") return;
    let base = Infinity;
    for (const s of STEPS) for (const [x, z] of [[X0, s.z0], [X1, s.z0], [X0, s.z1], [X1, s.z1]] as const) base = Math.min(base, heightAt(x, z));
    if (!Number.isFinite(base)) base = 0;
    for (const s of STEPS) setClimbRect({ id: s.id, x0: X0, x1: X1, z0: s.z0, z1: s.z1, top: base + s.rise, show: true, base: base - 0.1 });
    return () => clearClimbRects("steps:");
  }, [worldId]);
  useFrame(() => {
    if (worldId !== "meadow" || paid.current || live.house || live.ledge) return;
    const s = STEPS[2]!;
    if (live.x > X0 && live.x < X1 && live.z > s.z0 && live.z < s.z1 && live.grounded && live.y > heightAt(live.x, live.z) + s.rise - 0.6) {
      paid.current = true;
      const n = payOnce("climb-steps", 10);
      if (n > 0) {
        sfx.chest();
        live.hint = "A purse on the top stone: 10 glimmers!";
      }
    }
  });
  return null;
}
