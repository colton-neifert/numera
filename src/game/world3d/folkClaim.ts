// Run 416 ALIVE_FOLK: the rescue prize. Given once per saved villager (quests["folk-<id>"] = 1 in the save).
import { useGame } from "../store";
import { live } from "./live";
import { folkById, folkPhase } from "./folkSites";
import { giftLine } from "./folkRules";

export function folkClaimed(id: string) {
  return (useGame.getState().quests?.[`folk-${id}`] ?? 0) > 0;
}

/** Call when a talk ends. Returns the whisper line when a prize was given, else "". */
export function claimFolk(id: string): string {
  const s = folkById(id);
  if (!s || !s.gift || folkPhase[id] !== "saved" || folkClaimed(id)) return "";
  const g = useGame.getState();
  g.setQuest(`folk-${id}`, 1);
  folkPhase[id] = "thanked";
  if (s.gift === "meal") {
    // Run 450: never eaten for him. The stew goes to the Backpack (Food) and he eats it from there.
    g.addPantry("stew");
  } else if (s.gift === "roast") {
    g.addPantry("roastMeat", 2);
  } else {
    useGame.setState({ coins: Math.min(g.coinsMax ?? 100, g.coins + 30) });
  }
  return giftLine(s.gift, s.name);
}
