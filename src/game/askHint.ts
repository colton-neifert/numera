import type { GemId } from "./content";
import { live } from "./world3d/live";
import { leaveExempt } from "./townKit";
import { foundPip, nextTemple, TEMPLE_COUNT, TEMPLE_NAME, TEMPLE_WHERE, templesCleared } from "./templePlan";

export type HintSnap = {
  hasSword: boolean;
  hasOcarina: boolean;
  hasHorse: boolean;
  hasAxe: boolean;
  hasBow: boolean;
  hasShield: boolean;
  hasPole: boolean;
  hasBombs: boolean;
  songs: string[];
  metNpcs: string[];
  worldsCleared: string[];
  gems: Record<GemId, boolean>;
  gemsPlaced: GemId[];
  quests: Record<string, number>;
  mushrooms: number;
  wood: number;
  rocks: number;
  currentWorld: string | null;
};


function has(q: string, ...words: string[]) {
  return words.some((w) => q.includes(w));
}

export function askClue(raw: string, s: HintSnap): string {
  const q = raw
    .toLowerCase()
    .replace(/[^a-z0-9 +'/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!q) return "Ask what you want to do next. I’ll give a clue, not the whole path.";

  if (has(q, "trap door", "trapdoor", "book", "true names", "vault", "pedestal", "stand", "castle", "jewel", "jewels")) {
    const haveCount = (["emerald", "ruby", "sapphire"] as const).filter((j) => Boolean(s.gems[j])).length;
    if (s.gemsPlaced.length >= 3) {
      return "All three jewels are set in the castle stand! Step into the open floor trap door in the middle of Numeria Castle to enter the Underground Vault.";
    }
    if (haveCount >= 3) {
      return "You have all three Ancient Jewels! Walk into Numeria Castle and place them in the 3-slot stand in front of the locked floor trap door.";
    }
    return `The trap door in the middle of Numeria Castle ONLY opens when all three dungeon jewels (Forest, Fire, Water) are placed in its stand. You have ${haveCount} of 3 so far—rumor says the Book of True Names is hidden underneath.`;
  }

  if (has(q, "horse", "ride", "epona", "pony", "mount")) {
    if (s.hasHorse) {
      if (!s.songs.includes("horse")) return "You already have one. The man who still stands the keep door knows a song to call it.";
      return "You already have it. Play the call if it wandered. Hal taught it.";
    }
    if (!s.worldsCleared.includes("keep") && !s.hasSword) return "Get a blade first. Ash or the cedar chest. Then a horse waits west of that chest.";
    return "West of the cedar chest on the keep road, in the long grass. Walk up and name her.";
  }

  if (has(q, "sword", "blade", "weapon", "b button")) {
    if (s.hasSword) return "You already carry it. B swings. Hold B, then let go, for a spin.";
    if (!s.metNpcs.includes("oak-note")) return "Enjoy New Town with your friends first. When you want a sword, visit Ash at his hall in Oakstead.";
    return "Ash in the paddock hall will hand you one. Or follow the keep road to a lone cedar and open the chest.";
  }

  if (has(q, "harp", "flute", "ocarina", "reed", "pipe", "instrument")) {
    if (!s.hasOcarina) return "A small chest sits near the shrine in the west field. Not inside it. Beside it.";
    if (!s.songs.includes("oak")) return "The girl picking apples will put a song in your mouth if you talk to her.";
    return "O takes it out. Letters play notes. Songs you already know do something. Songs you don’t are just wind.";
  }

  if (has(q, "song", "oak", "mira", "bars", "gate")) {
    if (!s.hasOcarina) return "You need the harp first. It sleeps in a chest by the west shrine.";
    if (!s.songs.includes("oak")) return "Talk to the apple-picker. She will not write the notes down twice if you weren’t listening.";
    if (!s.gems.emerald) return "Play the first song she taught at the bars of the west stone house. Then go in.";
    return "Different songs do different things. Talk to people in houses. They keep the rest.";
  }

  if (has(q, "gem", "shrine", "sum", "orange", "spiritual", "jewel")) {
    if (!s.gems.emerald || !s.gems.ruby || !s.gems.sapphire) return trailClue(s) ?? "Follow the jewel trail. The jewels come with the temples.";
    if (s.gemsPlaced.length < 3) return "You hold all three. Walk them to the old stone door on the hill.";
    return "They already sit. What happens next is not a gift.";
  }

  if (has(q, "cavern", "cave", "dark mouth", "sun hollow", "emerald")) {
    return "Sun Hollow, under Mossy Hollow. Gold stone on gold, fire stone on fire. The middle hall has four mouths — east first for a key. Two then three then five. Little sun, bigger, biggest. The chest holds a bow for the far eye.";
  }

  if (has(q, "marsh", "blue", "sapphire", "wet", "crypt")) {
    return "South of Oakstead, the village pond. Swim into the swirl in the middle.";
  }

  if (has(q, "bomb", "bombs", "crag", "rock", "ruby", "cinder", "crater")) {
    if (has(q, "crag", "ruby", "cinder", "crater")) return `The Cinder Pit is fifth on the jewel trail. ${fireWay(s).replace("Fire first. ", "")} Light the bowls one, two, three.`;
    if (!s.hasBombs) return "The Cinder Pit, the fire temple, hides a chest of coins.";
    return "Cracked walls break if you hit them. Look for the cracks.";
  }

  if (has(q, "jail", "prison", "caught", "locker", "fang", "turn")) {
    if (live.jail.on) return live.jail.tip || "The box is a stair. The little key is not for the big door. Fire likes the wall.";
    return "The Lizard King puts people in a coffin cage in the moon hall under the hill. They come out as fangs. If a bunch of them stand around you, they take you to a jail. Look at the box first.";
  }

  if (has(q, "keep", "king", "veyr", "nag", "lizard king", "castle")) {
    if (s.gemsPlaced.length < 3) return "Three gems have to sit in the sockets before the keep will let you in as a guest.";
    if (s.worldsCleared.includes("keep")) return "The keep already remembers. Walk Some Meadow. People still talk.";
    return "Walk in. Wait till he swings. Then cut. Do not rush the first strike.";
  }

  if (has(q, "axe", "chop", "tree", "wood")) {
    if (!s.hasAxe) return "Not at the start. West of the village, after you have a blade and a reed. A chest that does not look like a sword chest.";
    if ((s.quests["mill-wood"] ?? 0) >= 1 && (s.quests["mill-wood"] ?? 0) < 2) {
      return s.wood >= 5
        ? "You have enough stacks. The miller is waiting by the wheel."
        : "Three chops drop a tree. Chop the fallen log three more times. Pick up the piles. He asked for five.";
    }
    return "Hold B with the axe to spin. Chop a tree three times. Chop the log on the ground for three more stacks.";
  }

  if (has(q, "mushroom", "nana", "broth", "cap")) {
    if ((s.quests["nana-broth"] ?? 0) >= 2) return "Nana already has her three. Sit if you like.";
    if ((s.quests["nana-broth"] ?? 0) < 1) return "The old woman in the east cabin likes caps from the feet of trees.";
    return s.mushrooms >= 3
      ? "You have three. Take them back to Nana."
      : "Walk up to a mushroom and press F. She will not start the pot on two.";
  }

  if (has(q, "apple", "tess", "brin", "bunk")) {
    if ((s.quests["tess-apple"] ?? 0) >= 3) return "Tess already has it. The top bunk is still hers.";
    if ((s.quests["tess-apple"] ?? 0) >= 2) return "You found it. Tess lives in a house in Oakstead. Give it back.";
    return "A boy in the west log house hid it. Look under a bunk, not on it.";
  }

  if (has(q, "bow", "arrow", "fairy bow")) {
    if (s.hasBow) return "You have it. Equip it in the backpack. Cut grass for arrows if you run out.";
    return "Bigger chests in later temples hide it. Not the first meadow chest.";
  }

  if (has(q, "bomb", "grotto", "crack")) {
    return "A cracked wall east of the meadow breaks if you hit it with your weapon.";
  }

  if (has(q, "shield", "block")) {
    if (s.hasShield) return "Hold R, or equip it. It has to be in front of you. After they swing, they are open.";
    return "Bess in the shop will sell one if you have the glimmers.";
  }

  if (has(q, "fish", "pole", "fishing", "pond")) {
    if (!s.hasPole) return "A chest by the dock, a little off the water. Don’t open it while you swim.";
    return "Hold the pole. Stand still at the dark water. The line goes in by itself. Pull when it bites.";
  }

  if (has(q, "sell", "market", "stall", "pax", "pack merchant", "firewood")) {
    return "A man with a big pack stands behind a stall at the Oakstead gate. He buys fish, cooked fish, mushrooms, wood, apples, seeds, and rocks. He will not buy your sword.";
  }

  if (has(q, "flint", "forge", "blacksmith", "smith", "anvil", "ore")) {
    if ((s.quests["flint-ore"] ?? 0) >= 2) return "Flint still buys five rocks at a time. The crater east of the mill coughs them.";
    if ((s.quests["flint-ore"] ?? 0) >= 1) {
      return (s.rocks ?? 0) >= 5
        ? "You have five. Flint is at the forge east of the square."
        : "Grey rocks. The crater east of the mill coughs them up.";
    }
    return "Flint hammers east of the square, past Ash’s hall. He pays for five rocks.";
  }

  if (has(q, "bramble", "farm", "scarecrow", "crow", "chicken")) {
    if ((s.quests["bramble-crow"] ?? 0) >= 2) return "Bramble’s rows are quiet. She mentioned foxes on the north hill.";
    if ((s.quests["bramble-crow"] ?? 0) >= 1) return "You hit the scarecrow. Tell Bramble. East farm, past the mill.";
    return "Bramble’s farm is east of the mill. The straw man in her rows wants a swing.";
  }

  if (has(q, "shuttered", "boarded", "manor", "locked house")) {
    return "West of the inn a house is boarded. Someone still lights a lamp. The weeds behind it hid a purse.";
  }

  if (has(q, "village", "oakstead", "town", "people")) {
    return "South of the meadow. A long walk toward the mill and the pond. The gold mark on the compass points there if you have one.";
  }

  if (has(q, "target", "lock on", "l button")) {
    return "Walk close till a yellow mark shows. Then L. The camera stays with them. Side-step with A and D.";
  }

  if (has(q, "door", "house", "go in")) {
    return "Walk up and press F. A math problem lets you in. Wrong answers put you back out. Fangs stay outside.";
  }

  if (has(q, "dungeon", "temple", "puzzle", "plate", "eye", "stuck")) {
    if (s.currentWorld && s.currentWorld !== "meadow") {
      return "Push matching stones onto matching rings. Hit the red eye. Pick up the key. Then the wall in the next hall is the real puzzle — match the pictures, not the seats. Wrong order just resets. F at the mouth takes you home.";
    }
    return "Temples open on the map after you wake Sum. Each one is a handful of halls. The wall paintings are the answers.";
  }

  if (has(q, "hide", "seek", "tallow")) {
    return "The loud boy will play after you know Sun’s Count. Think of wheels. Then walls. Then water.";
  }

  if (has(q, "cobb", "boot", "carrot", "holt")) {
    return "After dark, one gardener jumps the other’s rows. Something gets left in the dirt.";
  }

  if (has(q, "well", "tallow boy", "small king")) {
    return "A small shape waits at the counting well after the lanterns die. Wave and it goes in.";
  }

  if (has(q, "heart", "heal", "dying", "health")) {
    return "Apples, mushrooms, cooked fish. Grass sometimes. Nana’s broth. Or the backpack math for a heart if you have nothing left.";
  }

  if (has(q, "save", "backpack")) {
    return "Cole in a house teaches a rest song. There is also a save in the backpack. The world remembers you.";
  }

  if (has(q, "map", "where", "go next", "what now", "stuck", "help")) {
    return nextClue(s);
  }

  if (has(q, "fight", "lizard", "fang", "combat")) {
    return "Walk up and press B. No math for fighting. Wait till they swing, then hit. Hold the shield if you have one.";
  }

  if (has(q, "swim", "dive", "underwater")) {
    return "The dark blue is deep. Hold F to go under. Lily pads hold you. A gold coin sleeps in the middle if you dive.";
  }

  return nextClue(s);
}

/** Brief 20 phase 5: the Fire Temple's only way in is the shaft in Waystone Hollow (Garrow's camp). */
function fireWay(s: HintSnap): string {
  if ((s.quests?.wayMet ?? 0) < 1) return "Fire first. A dark gap in the cliff beside the old north road, just north of the green. A man called Garrow camps inside.";
  return "Fire first. The shaft in Waystone Hollow drops straight down into the Cinder Pit.";
}

/** Run 234: the next temple on Payton's 8-temple trail, or the Far Tower once all 8 are done (null once Pip is found). */
function trailClue(s: HintSnap): string | null {
  const nt = nextTemple(s.worldsCleared);
  if (!nt) return foundPip(s.quests) ? null : `All ${TEMPLE_COUNT} temples are done. The magic crystal is up the Far Tower. The door is high. Look up.`;
  const n = templesCleared(s.worldsCleared);
  const lead = n === 0 ? `${TEMPLE_NAME[nt]} first.` : `${TEMPLE_NAME[nt]} next.`;
  if (nt === "crater") return fireWay(s).replace("Fire first.", lead);
  return `${lead} ${TEMPLE_WHERE[nt]}`;
}

function nextClue(s: HintSnap): string {
  if (!s.metNpcs.includes("oak-note") && !s.hasSword) return "Start by exploring New Town and talking to Milo, outside your home.";
  if (!s.hasSword) return "The first blade is not in a house. It is under a tree in the field.";
  // Brief 20 phase 3: nobody leaves Oakstead without a sword AND a shield.
  if (!s.hasShield && !leaveExempt(s)) return "Ash gives a shield after his lesson. Swing three times, then hold V for a big spin. Nobody leaves Oakstead without both.";
  // Run 234 (Payton's 8-temple plan): one temple after another; only the next one is named.
  const t = trailClue(s);
  if (t) return t;
  if (!s.hasOcarina) return "After the blade, look west. A smaller chest keeps a quieter gift.";
  if (!s.songs.includes("oak")) return "Someone in the village still sings to the trees.";
  if (!s.hasHorse) return s.hasSword ? "West of the first blade. Name her." : "The sword is in a chest in the meadow. A horse waits just west of it.";
  return "The count is whole enough. Walk. Ask something smaller if you are stuck on a thing.";
}
