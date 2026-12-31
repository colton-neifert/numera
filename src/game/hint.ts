import { live } from "./world3d/live";
import { FRIEND_QUEST_KEY } from "./world3d/bestFriendRules";
import type { GemId } from "./content";
import { useGame } from "./store";
import { foundPip, nextTemple, TEMPLE_COUNT, TEMPLE_NAME, TEMPLE_WHERE, templesCleared } from "./templePlan";

export function nextStep(s: {
  hasSword: boolean;
  hasOcarina: boolean;
  songs: string[];
  metNpcs: string[];
  worldsCleared: string[];
  gems: Record<GemId, boolean>;
  gemsPlaced: GemId[];
  hasHorse: boolean;
  hasBow: boolean;
  currentWorld: string | null;
}): string {
  const met = s.metNpcs;
  const cleared = s.worldsCleared;
  if (!met.includes("oak-note") && !s.hasSword) {
    return (useGame.getState().quests?.[FRIEND_QUEST_KEY] ?? 0) === 0
      ? "You're home in New Town. Say hello to Milo, just outside Grandpa and Mom's house!"
      : "Explore New Town and play knee ball. When you're ready, Ash in Oakstead can give you a sword.";
  }
  if (!s.hasSword) {
    return "Ash in the paddock hall will put a blade in your hand. Or walk the keep road — a lone cedar hides a chest.";
  }
  // Run 234 (Payton's 8-temple plan): one temple after another, in his order. Only the next one is named.
  const q = useGame.getState().quests;
  const nt = nextTemple(cleared);
  if (nt) {
    const n = templesCleared(cleared);
    const lead = n === 0 ? `${TEMPLE_NAME[nt]} is first on the jewel trail.` : `${n} of ${TEMPLE_COUNT} temples done. ${TEMPLE_NAME[nt]} is next.`;
    if (nt === "crater") {
      return (q?.wayMet ?? 0) < 1
        ? `${lead} Find the dark gap in the cliff beside the old north road, just north of the green. Garrow keeps a camp in there, by an old stone.`
        : `${lead} The shaft in Waystone Hollow drops into the Cinder Pit. Light the bowls the way the wall counts: one, then two, then three.`;
    }
    if (nt === "marsh") return `${lead} A swirl turns in the village pond south of Oakstead. Swim right into it. Push matching stones. Hit the eye. The wall’s colors are not left to right.`;
    if (nt === "cavern") return `${lead} Mossy Hollow, past your own tree — the old roots are open. Sun Hollow is a whole jungle temple: stones, a four-mouth hall, then numbers, suns, and a bow.`;
    return `${lead} ${TEMPLE_WHERE[nt]}`;
  }
  if (!foundPip(q)) {
    return `All ${TEMPLE_COUNT} temples are done! The magic crystal is at the top of the Far Tower, hidden in the West woods. Its door is high up.`;
  }
  // NUM-117: Three Ancient Jewels -> 3-slot Jewel Stand -> Locked Floor Trap Door in Numeria Castle.
  if (s.gems.emerald && s.gems.ruby && s.gems.sapphire && s.gemsPlaced.length < 3) {
    return "You have all three Ancient Jewels! Bring them to the 3-slot stand in the middle of Numeria Castle to open the floor trap door.";
  }
  if (!s.hasOcarina) {
    return "A harp sits in a chest near the shrine. Walk up to it.";
  }
  if (!s.songs.includes("oak")) {
    return "Mira will teach you a song for the harp. Talk to her.";
  }
  if (!s.hasHorse) {
    return s.hasSword
      ? "A horse waits west of the sword chest. Walk up and name her."
      : "The first blade is in a chest near the meadow. A horse waits west of it.";
  }
  if (s.hasHorse && !s.songs.includes("horse")) {
    return "Hal at the keep can teach you a song to call the horse.";
  }
  return "The valley is safe. Walk around. The Arena is still there.";
}

export function flavorHint(world: string | null): string | null {
  const bits: string[] = [];
  if (world === "meadow") {
    if (!live.sawWellBoy) bits.push("Tallow keeps looking at the well.");
    if (live.night && !live.sawWellBoy) bits.push("A small shape waits at the counting well after dark.");
    if (live.jail.on) bits.unshift(live.jail.tip || "Look at the box. Then look up.");
    if (live.turned.length) bits.push("The Lizard King puts people in a coffin in the moon hall. They come out as fangs.");
    if (live.night && !live.house) bits.push("If too many fangs stand around you, they take you to jail.");
    if (!live.hideSeek?.done && !live.hideSeek?.hiding) bits.push("Tallow wants a game. Talk to him after you know Sun’s Count.");
    if (!live.foundBoot) bits.push("Cobb loses things in Holt’s rows after dark.");
    const q = useGame.getState().quests ?? {};
    if ((q.ash ?? 0) < 1) bits.push("Ash trains east of the square, by the sheep fence. Brown vest, cream shirt.");
    if ((q.ash ?? 0) === 2) bits.push("Ash is waiting at Pell’s at half past six.");
    if ((q.ash ?? 0) === 3) bits.push("Ash wants a real fight. Talk to him.");
    if ((q.ash ?? 0) === 4) bits.push("Ash is with you. West of Oakstead, a ring of stones.");
    bits.push("Numeria Castle stands tall on the hill—inside, a 3-jewel stand guards a locked trap door in the middle of the floor.");
    if ((q["nana-broth"] ?? 0) < 2) bits.push("Nana wants three mushrooms for a broth. They grow at the trees.");
    if ((q["mill-wood"] ?? 0) < 2) bits.push("The miller will pay for five stacks of wood. Chop a tree three times, then chop the fallen log for more.");
    if ((q["flint-ore"] ?? 0) < 2) bits.push("Flint at the east forge buys five rocks. The crater east of the mill coughs them up.");
    if ((q["bramble-crow"] ?? 0) < 2) bits.push("Bramble’s farm is east of the mill. The scarecrow in her rows wants a swing.");
    if ((q["tess-apple"] ?? 0) < 3) bits.push("Tess lost an apple. Brin hid it under his bunk in the west log house.");
    bits.push("A man with a big pack buys fish and firewood at the Oakstead gate.");
    bits.push("The scarecrows turn after the lanterns die. Play for them.");
    bits.push("The red mailbox by the road has a letter. Tallow cannot reach it.");
    bits.push("Play a song under the little birdhouse. Something lives in it.");
    bits.push("The mill keeps a purse in the grain bin. Ask the miller, or look.");
    bits.push("Someone kicked a glimmer under the wagon.");
    bits.push("The woodpile by the west cottages hid a coin.");
    bits.push("The tan cat in Oakstead winds around kind feet.");
    bits.push("The little birds by the birdhouse drop a seed if you swing.");
    bits.push("Your mailbox sits by your house. Prove it open. Then put your hand in.");
    bits.push("East of Pell’s table, a loft still keeps the first drawings of the Vale. Walk in.");
  }
  if (world && world !== "meadow" && world !== "keep" && world !== "arena") {
    bits.push("Count the floating digits as you walk. Do not skip one.");
    bits.push("The last hall has a warden. The light will not take you until it falls.");
  }
  if (!bits.length) return null;
  return bits[Math.floor(Date.now() / 28000) % bits.length] ?? null;
}
