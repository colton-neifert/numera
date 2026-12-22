import { useRef, type ReactNode } from "react";
import type * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { live } from "./live";
import { dayCritterAmt, dayCritterLift } from "../nightCritters";

/**
 * NUM-121: wraps daytime birds / butterflies so they fly up and away at dusk and stay away all night, then return at dawn.
 * The children keep running their own animation; this outer group only lifts and hides them.
 */
export function DayCritters({ children, lift = true }: { children: ReactNode; lift?: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const o = g.current;
    if (!o) return;
    const a = dayCritterAmt(live.dusk);
    o.visible = a > 0.01;
    if (lift) o.position.y = dayCritterLift(live.dusk);
  });
  return <group ref={g}>{children}</group>;
}
