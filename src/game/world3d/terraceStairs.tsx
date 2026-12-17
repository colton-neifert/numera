import { useMemo } from "react";
import * as THREE from "three";
import { lamb } from "./mats";
import { StaticMerge } from "./staticMerge";

import { stairPieces, type StairFlightSpec } from "./terraceStairGeom";

export type { StairFlightSpec } from "./terraceStairGeom";

/**
 * Run 536 TERRACE_STAIRS art: draws one terraced-house stair flight in its own style. The walking surface is still the
 * smooth collision ramp under the treads; every tread top sits within a few cm of that ramp (like the old planks at
 * +0.13 m), so nothing snags or floats. Side pieces (log stringers, stone cheeks) sit outside the walking width.
 * Local frame: u runs along the climb from the foot (u0, low) to the top (u1, high), v across the flight.
 */
const BOX = new THREE.BoxGeometry(1, 1, 1);
const LOG = new THREE.CylinderGeometry(1, 1, 1, 8);

export function TerraceStairs({ flights }: { flights: StairFlightSpec[] }) {
  const pieces = useMemo(() => flights.flatMap(stairPieces), [flights]);
  return (
    <StaticMerge>
      {pieces.map((q, i) => (
        <mesh key={i} geometry={q.shape === "log" ? LOG : BOX} position={q.p} scale={q.s} rotation={q.r} castShadow receiveShadow>
          {lamb(q.c, { kind: q.wood ? "wood" : "stone" })}
        </mesh>
      ))}
    </StaticMerge>
  );
}
