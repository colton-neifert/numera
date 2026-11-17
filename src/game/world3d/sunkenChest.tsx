/**
 * Run 249: the reason to find the Swim Flippers early. A small chest lies on the bed of the woods lake, 3.5 m under
 * the surface. Only a deep dive (Swim Flippers, hold the dive button) reaches it, or a walk on the bed while the lake
 * is drained. Inside: a gold Heart Container (rupees if that heart was already taken). Saved as chest "secret:sunken".
 */
import { useFrame } from "@react-three/fiber";
import { useState } from "react";
import { sfx } from "../audio";
import { revealItem } from "../items";
import { useGame } from "../store";
import { payOnce } from "./discovery";
import { heightAt, POND } from "./field";
import { live } from "./live";
import { isChestOpen, markChestOpen } from "./puzzles";
import { TreasureChest } from "./secrets";

export const SUNKEN_AT = { x: POND.x + 3.4, z: POND.z + 1.0 };
export const SUNKEN_KEY = "secret:sunken";
export const SUNKEN_HEART = "sunken-lake";

export function SunkenChest() {
  const [open, setOpen] = useState(() => isChestOpen(SUNKEN_KEY));
  useFrame(() => {
    if (open || live.house || live.cave || live.mounted) return;
    const d = Math.hypot(live.x - SUNKEN_AT.x, live.z - SUNKEN_AT.z);
    if (d > 4) return;
    const bed = heightAt(SUNKEN_AT.x, SUNKEN_AT.z);
    if (d < 1.5 && live.y < bed + 1.4) {
      markChestOpen(SUNKEN_KEY);
      setOpen(true);
      sfx.chime();
      if (useGame.getState().grantHeartContainer(SUNKEN_HEART)) {
        revealItem("container", true);
        live.hint = "A sunken chest on the lake bed! A gold heart was inside.";
      } else {
        const n = payOnce("sunken-chest", 30);
        if (n > 0) revealItem("coin", true);
        live.hint = "A sunken chest on the lake bed!";
      }
    } else if (live.swim && !live.under && d < 2.6 && !live.hint) {
      live.hint = "Something glints far below.";
    }
  });
  return <TreasureChest id="sunken" x={SUNKEN_AT.x} z={SUNKEN_AT.z} open={open} size="small" />;
}
