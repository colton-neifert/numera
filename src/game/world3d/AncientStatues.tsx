import { useEffect, useMemo } from "react";
import { heightAt } from "./field";
import { lamb } from "./mats";
import { ANCIENT_STATUE_SPOTS, ancientStatueGeometry, ancientStatueSeat } from "./ancientStatueGeo";

export function AncientStatues({ x, y, z }: { x: number; y: number; z: number }) {
  const geometries = useMemo(
    () => ANCIENT_STATUE_SPOTS.map((_, i) => ancientStatueGeometry(i, ancientStatueSeat(x, y, z, i, heightAt))),
    [x, y, z],
  );
  useEffect(() => () => { for (const g of geometries) g.dispose(); }, [geometries]);
  return (
    <group name="ancient-robed-statues">
      {geometries.map((g, i) => {
        const s = ANCIENT_STATUE_SPOTS[i]!;
        return (
          <mesh key={i} name={`ancient-statue-${i}`} geometry={g} position={[s.x, 0, s.z]} castShadow receiveShadow>
            {lamb("#ffffff", { kind: "stone", vertexColors: true })}
          </mesh>
        );
      })}
    </group>
  );
}
