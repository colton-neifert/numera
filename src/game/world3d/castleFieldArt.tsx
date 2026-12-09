import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CASTLE_FIELD, castleFieldD } from "./field";
import { live } from "./live";
import { CanyonRing } from "./canyonWall";

/**
 * Oakstead Field art. Run 425 OPEN_FIELD (Payton): the canyon wall, its gate arches and the fading gate paths are
 * gone, so the field is open ground on every side; only the rock outcrops round the cracked doorways stay.
 */
export function CastleFieldRing() {
  return (
    <group>
      {/* Run 425: only the doorway outcrops of the old canyon ring. */}
      <CanyonRing />
    </group>
  );
}

/** Draws its children (the castle) only while the hero is in Oakstead Field or at its gates. */
/** Run 425 OPEN_FIELD: no wall hides the castle now, so it shows from this far past the old field edge (m). */
export const CASTLE_SEEN = 150;

export function InCastleField({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = castleFieldD(live.x, live.z) < CASTLE_FIELD.r + CASTLE_SEEN;
  });
  return <group ref={g}>{children}</group>;
}
