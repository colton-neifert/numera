import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { live } from "./live";
import { FIRE_PIT, BEACONS } from "./village";
import { useGame } from "../store";
import { setFireNear } from "../music";

/**
 * Run 114: a fire you stand by crackles. The ambience used to hear fire only while sitting or cooking, so the
 * village fire pit at night, a fire the hero lit and a lit temple beacon were silent. Full within 3 m, half at
 * 5.5 m, gone past 8 m. Checked a few times a second, no allocation.
 */
export function FireNear({ worldId }: { worldId: string }) {
  const cleared = useGame((s) => s.worldsCleared);
  const t = useRef(0);
  useEffect(() => () => setFireNear(0), []);
  useFrame((_, dt) => {
    live.beaconsLit = BEACONS.filter((b) => cleared.includes(b.world)).length;
    t.current -= dt;
    if (t.current > 0) return;
    t.current = 0.25;
    if (worldId !== "meadow" || live.house) {
      setFireNear(0);
      return;
    }
    let d = Infinity;
    const at = (x: number, z: number) => {
      const e = Math.hypot(live.x - x, live.z - z);
      if (e < d) d = e;
    };
    if (live.night) {
      at(FIRE_PIT.x, FIRE_PIT.z);
      for (const f of live.fires) at(f.x, f.z);
    }
    for (const b of BEACONS) if (cleared.includes(b.world)) at(b.x, b.z);
    setFireNear((8 - d) / 5);
  });
  return null;
}
