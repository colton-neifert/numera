/** Run 502 RANCH (NUM-58): the rancher's and tea seller's dialogue acts (chronicle.applyTalkAct calls this). */
import { useGame } from "../store";
import { live } from "./live";
import { sfx } from "../audio";
import { HENS_ALL, bottleRoom, fillBottle } from "./ranchRules";

/** Dialogue acts from the rancher and the tea seller (chronicle.applyTalkAct). Returns true when handled. */
export function applyRanchAct(act: string): boolean {
  const g = useGame.getState();
  const q = g.quests ?? {};
  if (act === "ranch-start") {
    if ((q["ranch-q"] ?? 0) < 1) g.setQuest("ranch-q", 1);
    return true;
  }
  if (act === "ranch-reward") {
    if ((q["ranch-q"] ?? 0) >= 2 || (q.ranchHens ?? 0) !== HENS_ALL) return true;
    const room = bottleRoom(q);
    useGame.setState({ quests: { ...q, "ranch-q": 2, drinkBottles: (q.drinkBottles ?? 0) + (room > 0 ? 1 : 0) } });
    sfx.ok();
    live.hint = room > 0 ? "You got a Bottle! Ask for milk to fill it." : "Your bottles are full up. He gave you glimmers instead.";
    if (room <= 0) g.addCoins(20);
    return true;
  }
  if (act === "ranch-milk" || act === "tea-fill") {
    const kind = act === "ranch-milk" ? "milk" : "tea";
    const next = fillBottle(q, g.pantry, kind);
    if (!next) {
      live.hint = "You need an empty bottle.";
      return true;
    }
    useGame.setState({ pantry: next });
    sfx.ok();
    live.hint = kind === "milk" ? "Milk! Two drinks in the bottle. Drink it from the Backpack." : "Tea! Drink it from the Backpack.";
    return true;
  }
  return false;
}

