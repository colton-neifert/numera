/** NUM-199: a few people sometimes speak warmly about the Maker in everyday life. */
import type { Mood } from "./babble";

export type MakerTime = { hour: number; raining: boolean };
export type MakerTopic = "meal" | "sunrise" | "sunset" | "baby" | "rain" | "comfort" | "goodbye";
export type MakerLine = { topic: MakerTopic; text: string; mood?: Mood };

const meal = (h: number) => (h >= 7 && h < 9) || (h >= 11.5 && h < 13.5) || (h >= 17 && h < 19.5);
const sunrise = (h: number) => h >= 5.5 && h < 8;
const sunset = (h: number) => h >= 17 && h < 20.25;

export const MAKER_LINES: Record<string, readonly MakerLine[]> = {
  // Oakstead
  nora: [
    { topic: "meal", text: "Sit a moment, dear. Before I eat, I like to thank the Maker for our food.", mood: "happy" },
    { topic: "goodbye", text: "Bye now, dear. May the Maker keep you safe on your way.", mood: "happy" },
  ],
  cobb: [
    { topic: "rain", text: "The rows were getting dry. I'm thankful to the Maker for this rain.", mood: "happy" },
  ],
  hilda: [
    { topic: "comfort", text: "If Malverak scares you, sweetie, sit with me. I trust the Maker to watch over us.", mood: "neutral" },
    { topic: "sunset", text: "Look at that sunset, sweetie. I thank the Maker for another lovely day.", mood: "happy" },
  ],
  tallow: [
    { topic: "baby", text: "I saw a newborn lamb today!! It was so little!! I thanked the Maker for it!!", mood: "happy" },
  ],
  // Alderhaven (short, because these show as a passing message)
  "alder-tamsin": [
    { topic: "meal", text: "Before I eat, I thank the Maker for this food." },
  ],
  "alder-rowan": [
    { topic: "sunset", text: "What a sunset! I'm thankful to the Maker for it." },
    { topic: "rain", text: "Thank the Maker for this rain! My berry bushes were so dry." },
  ],
  "alder-toby": [
    { topic: "baby", text: "I saw a brand-new baby lamb! I thanked the Maker!" },
  ],
  "alder-garrick": [
    { topic: "comfort", text: "If Malverak scares you, we're here. I trust the Maker." },
  ],
  // Travelers on the roads
  kettle: [
    { topic: "meal", text: "Time to eat by the road. First, I thank the Maker for this meal.", mood: "happy" },
    { topic: "goodbye", text: "Safe roads, friend. May the Maker watch over you.", mood: "neutral" },
  ],
  orrin: [
    { topic: "sunrise", text: "Lost map or not, what a sunrise! I thank the Maker for a new day.", mood: "happy" },
    { topic: "rain", text: "The road was dry and dusty. I'm thanking the Maker for this rain.", mood: "happy" },
  ],
};

export function fitsMakerLine(line: MakerLine, { hour, raining }: MakerTime): boolean {
  const h = ((hour % 24) + 24) % 24;
  switch (line.topic) {
    case "meal": return meal(h);
    case "sunrise": return sunrise(h) && !raining;
    case "sunset": return sunset(h) && !raining;
    case "rain": return raining;
    case "baby": return h >= 8 && h < 17;
    case "comfort":
    case "goodbye": return true;
  }
}

const visits = new Map<string, { eligible: number; last: string | null }>();

/** Count one conversation or interaction. The first is always ordinary; after that, every fourth eligible one. */
export function nextMakerLine(id: string, time: MakerTime): MakerLine | null {
  if (!Object.hasOwn(MAKER_LINES, id)) return null;
  const eligible = MAKER_LINES[id]!.filter((l) => fitsMakerLine(l, time));
  if (!eligible.length) return null;
  const st = visits.get(id) ?? { eligible: 0, last: null };
  visits.set(id, st);
  st.eligible += 1;
  if (st.eligible % 4 !== 2) return null;
  // Timely remarks about the weather or sky come first, unless that was the last thing this person said.
  const priority = (l: MakerLine) => (l.text === st.last ? 2 : l.topic === "comfort" || l.topic === "goodbye" ? 1 : 0);
  const chosen = eligible.slice().sort((a, b) => priority(a) - priority(b))[0]!;
  st.last = chosen.text;
  return chosen;
}

let session = 0;
const current = new Map<string, { session: number; line: MakerLine | null }>();

/** Called when a new conversation starts, so re-rendering the same one never changes its lines. */
export function startMakerConversation() {
  session += 1;
  current.clear();
}

export function makerLineForTalk(id: string, active: boolean, read: () => MakerTime, blocked = false): MakerLine | null {
  if (!active || !Object.hasOwn(MAKER_LINES, id)) return null;
  const known = current.get(id);
  if (known && known.session === session) return known.line;
  const line = blocked ? null : nextMakerLine(id, read());
  current.set(id, { session, line });
  return line;
}

const livingRemarks = new WeakSet<object>();
export function markLivingRemark<T extends object>(line: T): T {
  livingRemarks.add(line);
  return line;
}

type Line = { speaker: string; text: string; picks?: unknown[]; mood?: Mood };

/** Keep every original and quest line. Put the new line where the player can reach it, before any required choice. */
export function withMakerLine<T extends Line>(lines: T[], speaker: string, line: MakerLine): T[] {
  if (!lines.length) return lines;
  const out = lines.filter((l, i) => !(i === lines.length - 1 && livingRemarks.has(l)));
  if (!out.length) return lines;
  const choice = out.findIndex((l) => Boolean(l.picks?.length));
  const reachableEnd = choice < 0 ? out.length : choice;
  // A greeting stays first when it can; goodbyes wait until the end of the reachable talk.
  const at = line.topic === "goodbye" || line.topic === "comfort" ? reachableEnd : Math.min(1, reachableEnd);
  out.splice(at, 0, { speaker, text: line.text, mood: line.mood ?? "neutral" } as T);
  return out;
}
