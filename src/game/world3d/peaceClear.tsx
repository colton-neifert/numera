import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { useGame } from "../store";
import { revealItem } from "../items";
import { sfx } from "../audio";
import { live } from "./live";

/**
 * Run 291 NO_ENEMIES: stands in for a temple beast while enemies are off (foesSwitch.ts). Step into its arena and the
 * fight counts as won, exactly as the beast's own defeat does: the quest step is saved, the one-time golden heart is
 * given, and the jewel appears where it always does. No fight, no foe on screen.
 */
export function PeaceClear({
  quest,
  heart,
  inArena,
  hint,
}: {
  quest: string;
  heart: string;
  inArena: (x: number, z: number) => boolean;
  hint: string;
}) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current || live.roomWarp || !inArena(live.x, live.z)) return;
    done.current = true;
    const g = useGame.getState();
    if ((g.quests?.[quest] ?? 0) < 1) g.setQuest(quest, 1);
    const got = g.grantHeartContainer(heart);
    if (got) revealItem("container", true);
    sfx.secret();
    live.hint = got ? `A golden heart! Your life grew. ${hint}` : hint;
    live.bossTitle = null;
    live.bossHp = 0;
    live.bossMax = 0;
  });
  return null;
}
