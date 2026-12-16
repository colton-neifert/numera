import { useFrame } from "@react-three/fiber";
import { stepGroundPickups } from "../groundPickup";

/** NUM-80: runs after the hero controller and the pickup sources (default priority), resolves the nearest ground item. */
export function GroundPickupTicker() {
  useFrame(() => stepGroundPickups());
  return null;
}
