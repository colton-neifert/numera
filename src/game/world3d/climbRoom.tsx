import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { setClimbRect, clearClimbRects } from "./ledgeClimb";
import { setExtraLadders } from "./climb";
import { heightAt, isDungeon } from "./field";
import { roomZ } from "./dungeonLayout";
import { live } from "./live";
import { payOnce } from "./discovery";
import { lamb } from "./mats";
import { sfx } from "../audio";
import type { WorldId } from "../types";

/**
 * Run 175 CLIMB_ROOMS: a small climbing corner in room 2 of each temple: a tall stone balcony (3.3 m, too tall to
 * grab) with a wooden ladder up its face, and a chest-high step beside it (mantle up, then jump and grab the
 * balcony). A purse waits on top. Uses the ledge registry (carved stone drawn by LedgeStones) and a run-time ladder.
 */
const HI = { x0: -31, x1: -25, z0: 2, z1: 8, rise: 3.3 };
const MID = { x0: -31, x1: -28.4, z0: 8.2, z1: 10.6, rise: 1.4 };
const LAD_X = -24.75, LAD_DZ = 5;

export function ClimbRoom({ worldId }: { worldId: WorldId }) {
  const on = isDungeon(worldId) && worldId !== "cavern" && worldId !== "tower"; // Run 252: no climb balcony in the Far Tower
  const z = roomZ(2);
  const paid = useRef(false);
  useEffect(() => {
    if (!on) return;
    const base = heightAt(-28, z - 6);
    setClimbRect({ id: "croom:hi", x0: HI.x0, x1: HI.x1, z0: z + HI.z0, z1: z + HI.z1, top: base + HI.rise, show: true, base: base - 0.1 });
    setClimbRect({ id: "croom:mid", x0: MID.x0, x1: MID.x1, z0: z + MID.z0, z1: z + MID.z1, top: base + MID.rise, show: true, base: base - 0.1 });
    // Face the rungs: forward is -Z at yaw 0, so yaw pi/2 faces -X (the balcony's east face).
    setExtraLadders("croom", [{ id: "croom:ladder", x: LAD_X, z: z + LAD_DZ, yaw: Math.PI / 2, h: HI.rise, half: 0.95, deck: true }]);
    return () => {
      clearClimbRects("croom:");
      setExtraLadders("croom", []);
    };
  }, [on, z]);
  useFrame(() => {
    if (!on || paid.current || live.house || live.ledge || live.climbing) return;
    if (live.x > HI.x0 && live.x < HI.x1 && live.z > z + HI.z0 && live.z < z + HI.z1 && live.grounded && live.y > heightAt(live.x, live.z) + HI.rise - 0.6) {
      paid.current = true;
      const n = payOnce(`climbroom-${worldId}`, 10);
      if (n > 0) {
        sfx.chest();
        live.hint = "A purse on the balcony: 10 glimmers!";
      }
    }
  });
  const g = useMemo(() => {
    const rail = new THREE.CylinderGeometry(0.045, 0.05, HI.rise + 0.35, 6);
    const rung = new THREE.CylinderGeometry(0.03, 0.03, 0.56, 6);
    rung.rotateX(Math.PI / 2);
    return { rail, rung };
  }, []);
  if (!on) return null;
  const y0 = heightAt(LAD_X, z + LAD_DZ);
  const rungs = Math.floor(HI.rise / 0.32);
  return (
    <group position={[LAD_X, y0, z + LAD_DZ - 0.21]}>
      <mesh geometry={g.rail} position={[0, (HI.rise + 0.35) / 2, -0.3]} castShadow>{lamb("#7a5532")}</mesh>
      <mesh geometry={g.rail} position={[0, (HI.rise + 0.35) / 2, 0.3]} castShadow>{lamb("#7a5532")}</mesh>
      {Array.from({ length: rungs }, (_, i) => (
        <mesh key={i} geometry={g.rung} position={[0, 0.3 + i * 0.32, 0]}>{lamb("#8f6a40")}</mesh>
      ))}
    </group>
  );
}
