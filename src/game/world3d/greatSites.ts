// Data-only far-travel sites. Kept out of greatRegions.tsx so house.tsx can list
// Oddwick / Hearth / Quiet-street cottages without a circular import through actors.
import { KEEP_Z } from "./field";

export type Prize = "coins" | "map" | "heart" | "none";
export type SiteKind =
  | "castle"
  | "forest"
  | "under"
  | "climb"
  | "fang"
  | "village"
  | "river"
  | "temple"
  | "ruin"
  | "beast"
  | "island"
  | "fire"
  | "snow"
  | "desert"
  | "machine"
  | "magic"
  | "archery"
  | "haunt"
  | "animals"
  | "rail"
  | "ancient"
  | "fort"
  | "tree"
  | "merchant"
  | "map"
  | "optional"
  | "math"
  | "sky"
  | "escape"
  | "below";

export type Site = {
  id: SiteKind;
  kind: SiteKind;
  name: string;
  line: string;
  x: number;
  z: number;
  prize: Prize;
  hx: number;
  hz: number;
};

const DEFS: { kind: SiteKind; name: string; line: string; prize: Prize }[] = [
  { kind: "castle", name: "Castle gardens", line: "Courtyards, a library wing, and a stair that goes under the wall.", prize: "coins" },
  { kind: "forest", name: "The Deepwood", line: "Giant trees, a clearing, and a path that forgets you.", prize: "map" },
  { kind: "under", name: "A dark mouth", line: "This cave does not end. It goes under the world.", prize: "none" },
  { kind: "climb", name: "The carved cliffs", line: "Dirt stone, old brick, and vines. The path is upward.", prize: "heart" },
  { kind: "fang", name: "Gray Fang wilds", line: "Dens, tracks, and wolves that are not statues.", prize: "coins" },
  { kind: "village", name: "Hearth town", line: "Houses, a well, a barn, and people with different work.", prize: "coins" },
  { kind: "river", name: "The great river", line: "A bridge, a mill, and a log that makes a crossing.", prize: "none" },
  { kind: "temple", name: "The thinking temple", line: "Plates in the floor. Step them in order.", prize: "map" },
  { kind: "ruin", name: "The broken spears", line: "Something ended here. The walls still remember.", prize: "coins" },
  { kind: "beast", name: "The wide tracks", line: "Something enormous walks this valley.", prize: "none" },
  { kind: "island", name: "The lost island", line: "You only get here if you mean to.", prize: "map" },
  { kind: "fire", name: "Fire mountain", line: "Black rock, orange cracks, and a path that fails.", prize: "heart" },
  { kind: "snow", name: "The frozen north", line: "Cabins, ice, and prints that are not yours.", prize: "coins" },
  { kind: "desert", name: "The buried dunes", line: "A statue's shadow points at a door.", prize: "map" },
  { kind: "machine", name: "The old machine", line: "Gears bigger than a house. It used to move.", prize: "coins" },
  { kind: "magic", name: "Oddwick", line: "A town of strange, friendly people.", prize: "heart" },
  { kind: "archery", name: "The long butts", line: "Targets far enough that you have to mean it.", prize: "coins" },
  { kind: "haunt", name: "The quiet street", line: "Nobody lives here now. The doors still move.", prize: "none" },
  { kind: "animals", name: "The herds", line: "They eat, wander, and leave when you run.", prize: "coins" },
  { kind: "rail", name: "The old line", line: "A cart. It still knows the way.", prize: "none" },
  { kind: "ancient", name: "The first road", line: "Statues of people who were here before Oakstead.", prize: "map" },
  { kind: "fort", name: "The gray fortress", line: "Walls, a side door, and more than one way in.", prize: "coins" },
  { kind: "tree", name: "The world tree", line: "Roots, a hollow, and branches above the weather.", prize: "none" },
  { kind: "merchant", name: "The wagon road", line: "He is not always here.", prize: "none" },
  { kind: "map", name: "The map table", line: "One piece of a map that does not match the roads.", prize: "map" },
  { kind: "optional", name: "A ordinary well", line: "Nothing important. Probably.", prize: "none" },
  { kind: "math", name: "The number hall", line: "The door listens for three plus five.", prize: "heart" },
  { kind: "sky", name: "The high islands", line: "Above Numeria. Waterfalls go down forever.", prize: "coins" },
  { kind: "escape", name: "The failing bridge", line: "When it starts, you run. The ground does not wait.", prize: "coins" },
  { kind: "below", name: "The world beneath", line: "A whole place under the one you knew.", prize: "heart" },
];

function spot(i: number) {
  const a = (i / DEFS.length) * Math.PI * 2 + 0.4;
  const rad = 540 + (i % 5) * 80;
  return { x: Math.cos(a) * rad, z: Math.sin(a) * rad };
}

export const SITES: Site[] = DEFS.map((d, i) => {
  // Castle gardens sit on the island behind the keep; (24, KEEP_Z + 10) was in the middle of the moat.
  const p = d.kind === "castle" ? { x: 8, z: KEEP_Z + 13 } : spot(i);
  return { ...d, id: d.kind, x: p.x, z: p.z, hx: d.kind === "beast" ? 3.2 : 1.6, hz: d.kind === "beast" ? 4.2 : 1.6 };
});


export function siteById(id: SiteKind) {
  return SITES.find((s) => s.id === id)!;
}
