import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { live } from "./live";
import { isChestOpen, markChestOpen } from "./puzzles";
import { consumeTalkOrSpare } from "../input";
import { useGame } from "../store";
import { sfx } from "../audio";
import { BookShelfReal } from "./interiorFurniture";

/**
 * Run 54 — "reasons to enter": every plain village cottage gets its own furniture layout and one find.
 * - ROOM_FLIP mirrors the shared cottage furniture (bunk, table, shelf, stove) left/right per house.
 * - ROOM_SET adds two props unique to whoever lives there (a loom, a birdcage, fishing rods...).
 * - ROOM_FIND is one thing to look at with F: a clue to a real meadow secret, a small one-time reward
 *   (coins, saved by id like a chest so it can't be farmed), or a bit of story.
 * Local room coords are before the flip: the bunk is back-left, the table front-right, the door at +z.
 * Free zones: A back-centre (0.9,-4.1), B right wall between basin and table (4.55,-1.5), C left-middle (-4.45,-1.5).
 * Pip's house ("home") is never flipped: its bunk is the one you sleep in (bunkSpots).
 */
export const ROOM_FLIP: Record<string, 1 | -1> = {
  home: 1, cabin: -1, oak0: -1, oak1: 1, oak2: -1, oak3: 1, oak4: -1, oak5: 1, oak6: -1, oak7: 1, oak8: -1, loft: 1, smith: -1, farm: 1,
  magic0: -1, magic1: 1, magic2: -1, village0: 1, village1: -1, village2: 1, haunt0: -1, haunt1: 1, haunt2: -1,
  mkt0: 1, mkt1: -1, mkt2: 1, mkt3: -1, mkt4: 1, mkt5: -1, mkt6: 1, mkt7: -1, mkt8: 1, mkt9: -1, mkt10: 1, mkt11: -1,
};
export const roomFlip = (id: string): 1 | -1 => ROOM_FLIP[id] ?? 1;

type PropKind =
  | "toybox" | "swords" | "wheel" | "yarn" | "cage" | "herbs" | "books" | "maptable" | "blocks" | "horse" | "rods" | "barrel"
  | "sacks" | "scale" | "pots" | "can" | "block" | "logs" | "sheets" | "crates" | "armor" | "rack" | "canvas" | "anvil" | "tools" | "hay" | "churn";
type Prop = { k: PropKind; x: number; z: number; r?: number };
/** Two (or three) props per house, in free zones A/C (and B where the find isn't). */
const ROOM_SET: Record<string, Prop[]> = {
  home: [{ k: "toybox", x: 0.9, z: -4.2 }, { k: "swords", x: -4.75, z: -1.5, r: Math.PI / 2 }],
  cabin: [{ k: "wheel", x: 0.9, z: -4.0 }, { k: "yarn", x: 4.3, z: 3.9 }],
  oak0: [{ k: "cage", x: 0.9, z: -4.3 }, { k: "herbs", x: 4.8, z: 3.2, r: Math.PI / 2 }],
  oak1: [{ k: "books", x: 0.9, z: -4.6 }, { k: "maptable", x: -4.1, z: -1.4 }],
  oak2: [{ k: "blocks", x: 0.7, z: -3.9 }, { k: "horse", x: -4.3, z: -1.3, r: 0.6 }],
  oak3: [{ k: "rods", x: 0.9, z: -4.55 }, { k: "barrel", x: -4.4, z: -1.6 }],
  oak4: [{ k: "sacks", x: 0.9, z: -4.1 }, { k: "scale", x: -4.3, z: -1.4 }],
  oak5: [{ k: "pots", x: 0.9, z: -4.35 }, { k: "can", x: -4.3, z: -1.0 }],
  oak6: [{ k: "block", x: 0.6, z: -4.0 }, { k: "logs", x: -4.5, z: -1.6, r: Math.PI / 2 }],
  oak7: [{ k: "sheets", x: 0.9, z: -4.1 }, { k: "crates", x: -4.3, z: -1.5 }],
  oak8: [{ k: "armor", x: 0.9, z: -4.2 }, { k: "rack", x: -4.8, z: -1.5, r: Math.PI / 2 }],
  loft: [{ k: "canvas", x: -4.4, z: -1.5, r: 1.2 }],
  smith: [{ k: "anvil", x: 0.9, z: -4.0 }, { k: "tools", x: -4.8, z: -1.5, r: Math.PI / 2 }],
  farm: [{ k: "hay", x: 0.9, z: -4.1 }, { k: "churn", x: -4.3, z: -1.2 }],
  magic0: [{ k: "herbs", x: 4.8, z: 3.2, r: Math.PI / 2 }, { k: "yarn", x: 0.9, z: -4.0 }],
  magic1: [{ k: "books", x: 0.9, z: -4.6 }, { k: "cage", x: -4.3, z: -1.3 }],
  magic2: [{ k: "pots", x: 0.9, z: -4.35 }, { k: "barrel", x: 4.4, z: 3.9 }],
  village0: [{ k: "wheel", x: 0.9, z: -4.0 }, { k: "sacks", x: -4.3, z: -1.4 }],
  village1: [{ k: "block", x: 0.6, z: -4.0 }, { k: "crates", x: -4.3, z: -1.5 }],
  village2: [{ k: "pots", x: 0.9, z: -4.35 }, { k: "can", x: -4.3, z: -1.0 }],
  haunt0: [{ k: "sheets", x: 0.9, z: -4.1 }, { k: "books", x: -4.1, z: -1.4 }],
  haunt1: [{ k: "cage", x: 0.9, z: -4.3 }, { k: "crates", x: -4.3, z: -1.5 }],
  haunt2: [{ k: "logs", x: -4.5, z: -1.6, r: Math.PI / 2 }, { k: "barrel", x: 0.9, z: -4.2 }],
  mkt0: [{ k: "sacks", x: 0.9, z: -4.1 }, { k: "scale", x: -4.3, z: -1.4 }],
  mkt1: [{ k: "yarn", x: 0.9, z: -4.0 }, { k: "crates", x: 4.3, z: 3.9 }],
  mkt2: [{ k: "books", x: 0.9, z: -4.6 }, { k: "pots", x: -4.3, z: -1.2 }],
  mkt3: [{ k: "barrel", x: -4.4, z: -1.6 }, { k: "sacks", x: 0.9, z: -4.1 }],
  mkt4: [{ k: "herbs", x: -4.8, z: -1.5, r: Math.PI / 2 }, { k: "can", x: 0.9, z: -4.0 }],
  mkt5: [{ k: "horse", x: 4.3, z: 3.9, r: 0.6 }, { k: "blocks", x: 0.7, z: -3.9 }],
  mkt6: [{ k: "rods", x: 0.9, z: -4.55 }, { k: "barrel", x: -4.4, z: -1.6 }],
  mkt7: [{ k: "maptable", x: 4.1, z: 3.9 }, { k: "books", x: 0.9, z: -4.6 }],
  mkt8: [{ k: "pots", x: 0.9, z: -4.35 }, { k: "wheel", x: -4.3, z: -1.2 }],
  mkt9: [{ k: "crates", x: -4.3, z: -1.5 }, { k: "sacks", x: 0.9, z: -4.1 }],
  mkt10: [{ k: "armor", x: 0.9, z: -4.2 }, { k: "rack", x: -4.8, z: -1.5, r: Math.PI / 2 }],
  mkt11: [{ k: "canvas", x: 4.4, z: 3.9, r: 1.2 }, { k: "pots", x: 0.9, z: -4.2 }],
};
/** Footprint half-sizes for collision (pushAabb in collideFurniture), in local pre-flip coords. */
const PROP_HALF: Partial<Record<PropKind, [number, number]>> = {
  toybox: [0.5, 0.32], swords: [0.2, 0.55], wheel: [0.45, 0.3], cage: [0.3, 0.3], books: [0.75, 0.22], maptable: [0.55, 0.4],
  blocks: [0.4, 0.4], horse: [0.45, 0.3], rods: [0.6, 0.15], barrel: [0.32, 0.32], sacks: [0.7, 0.4], scale: [0.35, 0.3],
  pots: [0.7, 0.25], block: [0.35, 0.35], logs: [0.3, 0.7], sheets: [0.7, 0.45], crates: [0.45, 0.45], armor: [0.32, 0.25],
  rack: [0.2, 0.6], canvas: [0.4, 0.3], anvil: [0.45, 0.3], tools: [0.2, 0.6], hay: [0.7, 0.45], churn: [0.25, 0.25],
};

type Find = { x: number; z: number; look: "note" | "map" | "tin" | "board" | "book" | "flowers" | "purse" | "basket" | "carving"; hint: string; say: string; coins?: number };
/** One find per house, at zone B (right wall, between the basin and the table: in clear view from the room middle). */
const ROOM_FIND: Record<string, Find> = {
  home: { x: -4.45, z: 0.35, look: "note", hint: "A child's drawing · F", say: "A child's drawing: the lone tree, a rock under it with a crack, and a big BOOM. Underneath: \"TREASURE HERE.\"" },
  cabin: { x: 4.55, z: -1.5, look: "tin", hint: "A tin on the stand · F", say: "A tin marked FOR WHOEVER MENDS THE FENCE. Nana left it out for you.", coins: 5 },
  oak0: { x: 4.55, z: -1.5, look: "book", hint: "Wren's bird notes · F", say: "Bird notes: \"Crows at the pond corner at dusk. They keep diving at something shiny by the falls.\"" },
  oak1: { x: -4.45, z: 0.35, look: "map", hint: "A hand-drawn map · F", say: "A hand-drawn map of Oakstead. Someone circled the lookout roof: \"saw a glint up there. Too high for me.\"" },
  oak2: { x: 4.55, z: -1.5, look: "carving", hint: "A loose floorboard · F", say: "Under a loose floorboard: Tess's treasure. Three coins and a note: \"DON'T TELL.\" You won't.", coins: 3 },
  oak3: { x: 4.55, z: -1.5, look: "book", hint: "Brin's fishing log · F", say: "Fishing log: \"Biggest fish: three hands. Biggest lie: five hands. Lizards on the hill by the old watchtower again; fished elsewhere.\"" },
  oak4: { x: 4.55, z: -1.5, look: "board", hint: "A tally board · F", say: "Oat's tally board: a mark for every sack milled. Rows and rows. At the bottom: \"The mill doesn't stop. Neither do I.\"" },
  oak5: { x: 4.55, z: -1.5, look: "flowers", hint: "Pressed flowers · F", say: "Pressed flowers, each labelled. The last one: \"From the fairy ring past the knight. Don't step in without a song.\"" },
  oak6: { x: 4.55, z: -1.5, look: "note", hint: "A note on the chopping block · F", say: "Reed's note: \"The big oak west of town has roots like a hand. Something blue sits between the fingers. Not my axe's business.\"" },
  oak7: { x: 4.55, z: -1.5, look: "purse", hint: "A forgotten purse · F", say: "A crate packed for the far towns and never sent. A purse slipped down the side: four coins.", coins: 4 },
  oak8: { x: 4.55, z: -1.5, look: "book", hint: "An old guard's journal · F", say: "Old guard's journal: \"The knight on the castle road faces the keep. Look behind him, not at him.\"" },
  loft: { x: 4.55, z: -1.5, look: "note", hint: "A sketch · F", say: "A sketch of the stone bridge over the east stream. A tiny gem is drawn right on the top of the arch." },
  smith: { x: 4.55, z: -1.5, look: "book", hint: "Flint's ledger · F", say: "Flint's ledger: \"Horseshoes for the carrot horse. Paid in carrots. Again.\"" },
  farm: { x: -4.45, z: 0.35, look: "basket", hint: "An egg basket · F", say: "The egg basket. Under the straw, two coins and a feather. The hens are better savers than Bramble.", coins: 2 },
  magic0: { x: 4.55, z: -1.5, look: "flowers", hint: "A rose press · F", say: "Pressed roses, still faintly pink. A note: \"Oddwick keeps its colour even in the rain.\"" },
  magic1: { x: -4.45, z: 0.35, look: "book", hint: "A sky chart · F", say: "A handwritten sky chart. Someone circled a blue window: \"The light here is different. Friendly different.\"" },
  magic2: { x: 4.55, z: -1.5, look: "tin", hint: "A honey tin · F", say: "A tin of honeyed biscuits and two coins tucked under the lid. \"For guests,\" the label says.", coins: 2 },
  village0: { x: 4.55, z: -1.5, look: "note", hint: "A hearth note · F", say: "A note by the stove: \"Bread at dawn, soup at dusk. If the fire's lit, you're welcome.\"" },
  village1: { x: 4.55, z: -1.5, look: "board", hint: "A well tally · F", say: "Marks for every bucket drawn. At the bottom: \"The well never lies about the weather.\"" },
  village2: { x: 4.55, z: -1.5, look: "basket", hint: "A warm loaf · F", say: "A basket of cooling bread. Under the cloth, a coin \"for the next traveller.\"", coins: 1 },
  haunt0: { x: 4.55, z: -1.5, look: "book", hint: "A dusty journal · F", say: "The last entry is smudged. You can still read: \"The doors still move. We don't.\"" },
  haunt1: { x: 4.55, z: -1.5, look: "note", hint: "A faded letter · F", say: "A letter never sent. \"If you find this house quiet, it isn't empty. It's waiting.\"" },
  haunt2: { x: 4.55, z: -1.5, look: "carving", hint: "A scratched floor · F", say: "Someone carved a little door in the floorboard. It doesn't open. The real door behind you still does." },
  mkt0: { x: 4.55, z: -1.5, look: "purse", hint: "A stall purse · F", say: "A purse slipped behind the cupboard. Three coins and a market token.", coins: 3 },
  mkt1: { x: 4.55, z: -1.5, look: "note", hint: "A tailor's note · F", say: "\"Measure twice. The fountain makes a good looking-glass if the shop one fogs.\"" },
  mkt2: { x: 4.55, z: -1.5, look: "book", hint: "A recipe book · F", say: "Market recipes. The last one is just: \"Ask Pell. She already knows.\"" },
  mkt3: { x: 4.55, z: -1.5, look: "tin", hint: "A spice tin · F", say: "A spice tin with two coins under the lid and a smell like far roads.", coins: 2 },
  mkt4: { x: 4.55, z: -1.5, look: "flowers", hint: "A window box diary · F", say: "Dates and weather next to flower names. Today's page is blank, waiting." },
  mkt5: { x: 4.55, z: -1.5, look: "carving", hint: "A toy horse · F", say: "A carved horse, worn smooth. On the belly: \"For the child who watches the stalls.\"" },
  mkt6: { x: 4.55, z: -1.5, look: "book", hint: "A fishing tally · F", say: "\"Caught nothing. Bought fish at the stall anyway. The fountain doesn't count.\"" },
  mkt7: { x: 4.55, z: -1.5, look: "map", hint: "A market map · F", say: "A hand map of the square. An X on a house around the ring: \"ours.\"" },
  mkt8: { x: 4.55, z: -1.5, look: "basket", hint: "A bowl of fruit · F", say: "A bowl of late fruit and a coin for whoever washes the bowl.", coins: 1 },
  mkt9: { x: 4.55, z: -1.5, look: "board", hint: "A rent board · F", say: "Names and marks. One line is just a doodle of the fountain." },
  mkt10: { x: 4.55, z: -1.5, look: "note", hint: "A guard's list · F", say: "\"Night watch: walk the ring, check the south lane, don't fall in the fountain again.\"" },
  mkt11: { x: 4.55, z: -1.5, look: "book", hint: "A painter's notes · F", say: "Colour notes for the square. \"The plaster is never just one cream. Look again at dusk.\"" },
};
export const roomFindFlag = (id: string) => `meadow:room-${id}`;

/** World-space collision boxes [cx, cz, hx, hz] for this house's unique props (flip applied). */
export function roomPropBoxes(id: string, hx0: number, hz0: number): [number, number, number, number][] {
  const f = roomFlip(id);
  const out: [number, number, number, number][] = [];
  for (const p of ROOM_SET[id] ?? []) {
    const h = PROP_HALF[p.k];
    if (!h) continue;
    const turned = p.r != null && Math.abs(Math.sin(p.r)) > 0.7;
    out.push([hx0 + p.x * f, hz0 + p.z, turned ? h[1] : h[0], turned ? h[0] : h[1]]);
  }
  const fd = ROOM_FIND[id];
  const fh: Partial<Record<Find["look"], [number, number]>> = { note: [0.25, 0.25], map: [0.3, 0.25], tin: [0.25, 0.25], book: [0.25, 0.25], flowers: [0.25, 0.25], purse: [0.35, 0.3], board: [0.15, 0.45] };
  const h = fd ? fh[fd.look] : undefined;
  if (fd && h) out.push([hx0 + fd.x * f, hz0 + fd.z, h[0], h[1]]);
  return out;
}

const M = ({ c, e = 0 }: { c: string; e?: number }) => <meshStandardMaterial color={c} emissive={e ? c : "#000000"} emissiveIntensity={e} />;
function Box({ p, s, c, r }: { p: [number, number, number]; s: [number, number, number]; c: string; r?: [number, number, number] }) {
  return (
    <mesh position={p} rotation={r} castShadow>
      <boxGeometry args={s} />
      <M c={c} />
    </mesh>
  );
}
function Cyl({ p, rt, rb, h, c, r, seg = 10 }: { p: [number, number, number]; rt: number; rb: number; h: number; c: string; r?: [number, number, number]; seg?: number }) {
  return (
    <mesh position={p} rotation={r} castShadow>
      <cylinderGeometry args={[rt, rb, h, seg]} />
      <M c={c} />
    </mesh>
  );
}
function Ball({ p, r, c, e }: { p: [number, number, number]; r: number; c: string; e?: number }) {
  return (
    <mesh position={p} castShadow>
      <sphereGeometry args={[r, 10, 8]} />
      <M c={c} e={e} />
    </mesh>
  );
}

const WOOD = "#7a5432";
const DARK = "#4a3220";
function PropMesh({ k }: { k: PropKind }) {
  switch (k) {
    case "toybox":
      return (<group><Box p={[0, 0.3, 0]} s={[0.95, 0.6, 0.6]} c="#b8563a" /><Box p={[0, 0.63, 0]} s={[1, 0.07, 0.64]} c="#d8a040" /><Ball p={[0.25, 0.75, 0.05]} r={0.13} c="#4a7ad0" /><Box p={[-0.2, 0.78, 0]} s={[0.2, 0.2, 0.2]} c="#e8d050" r={[0, 0.5, 0]} /></group>);
    case "swords":
      return (<group><Box p={[0, 0.5, 0]} s={[1.1, 1.0, 0.08]} c={DARK} />{[-0.35, 0, 0.35].map((x) => <Box key={x} p={[x, 0.65, 0.07]} s={[0.07, 0.75, 0.03]} c="#b89a6a" />)}<Box p={[0, 0.42, 0.08]} s={[1, 0.06, 0.06]} c="#9a6a3a" /></group>);
    case "wheel":
      return (<group><Box p={[0, 0.3, 0]} s={[0.9, 0.08, 0.3]} c={WOOD} /><mesh position={[0.15, 0.75, 0]} castShadow><torusGeometry args={[0.38, 0.035, 6, 18]} /><M c={WOOD} /></mesh><Cyl p={[0.15, 0.75, 0]} rt={0.05} rb={0.05} h={0.12} c={DARK} r={[Math.PI / 2, 0, 0]} />{[-0.35, 0.35].map((x) => <Cyl key={x} p={[x, 0.15, 0]} rt={0.03} rb={0.03} h={0.3} c={DARK} />)}<Cyl p={[-0.32, 0.6, 0]} rt={0.06} rb={0.06} h={0.5} c="#e8e0c8" /></group>);
    case "yarn":
      return (<group><Cyl p={[0, 0.18, 0]} rt={0.32} rb={0.26} h={0.36} c="#a07a48" /><Ball p={[-0.1, 0.4, 0]} r={0.14} c="#c05a6a" /><Ball p={[0.12, 0.4, 0.06]} r={0.12} c="#5a8ac0" /><Ball p={[0.02, 0.44, -0.12]} r={0.11} c="#e8c050" /></group>);
    case "cage":
      return (<group><Cyl p={[0, 0.55, 0]} rt={0.06} rb={0.1} h={1.1} c={DARK} /><Cyl p={[0, 1.35, 0]} rt={0.22} rb={0.26} h={0.5} c="#c8a048" seg={8} /><Ball p={[0, 1.33, 0]} r={0.09} c="#e8c020" /><mesh position={[0, 1.64, 0]}><sphereGeometry args={[0.24, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2]} /><M c="#c8a048" /></mesh></group>);
    case "herbs":
      return (<group><Box p={[0, 1.9, 0]} s={[0.06, 0.06, 1.2]} c={WOOD} />{[-0.45, -0.15, 0.15, 0.45].map((z, i) => <Cyl key={z} p={[0, 1.65, z]} rt={0.1} rb={0.02} h={0.45} c={["#6a8a3a", "#8a7a3a", "#5a7a4a", "#9a8a4a"][i]} seg={6} />)}</group>);
    case "books":
      return <BookShelfReal />;
      return (<group><Box p={[0, 0.9, 0]} s={[1.5, 1.8, 0.4]} c={DARK} />{[0.35, 0.95, 1.5].map((y) => <group key={y}>{[-0.55, -0.35, -0.15, 0.1, 0.3, 0.5].map((x, i) => <Box key={x} p={[x, y, 0.05]} s={[0.15, 0.4, 0.3]} c={["#8a3a2a", "#3a5a8a", "#5a7a3a", "#a08040", "#6a3a6a", "#3a6a6a"][(i + y * 3) % 6 | 0]} />)}</group>)}</group>);
    case "maptable":
      return (<group><Box p={[0, 0.72, 0]} s={[1.1, 0.07, 0.8]} c={WOOD} />{[[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]].map(([x, z]) => <Box key={`${x}${z}`} p={[x, 0.36, z]} s={[0.07, 0.72, 0.07]} c={DARK} />)}<Box p={[0, 0.77, 0]} s={[0.9, 0.01, 0.6]} c="#e8d8a8" /><Box p={[0.1, 0.78, 0.05]} s={[0.3, 0.01, 0.02]} c="#8a3a2a" r={[0, 0.6, 0]} /></group>);
    case "blocks":
      return (<group>{[[0, 0.12, 0, "#d05a3a"], [0.26, 0.12, 0.05, "#3a7ad0"], [0.1, 0.36, 0.02, "#e8c040"], [-0.25, 0.12, -0.2, "#4aa05a"], [0.2, 0.12, -0.28, "#a05ac0"]].map(([x, y, z, c]) => <Box key={`${x}${z}${y}`} p={[x as number, y as number, z as number]} s={[0.24, 0.24, 0.24]} c={c as string} r={[0, (x as number) * 2, 0]} />)}</group>);
    case "horse":
      return (<group><Box p={[0, 0.06, 0]} s={[0.9, 0.06, 0.12]} c={DARK} r={[0, 0, 0]} /><Box p={[0, 0.45, 0]} s={[0.7, 0.28, 0.24]} c="#c89a5a" /><Box p={[0.42, 0.68, 0]} s={[0.2, 0.36, 0.18]} c="#c89a5a" r={[0, 0, -0.3]} />{[-0.25, 0.25].map((x) => <Box key={x} p={[x, 0.2, 0]} s={[0.06, 0.32, 0.2]} c={DARK} />)}<Box p={[0.35, 0.82, 0]} s={[0.12, 0.2, 0.2]} c="#5a3a20" /></group>);
    case "rods":
      return (<group>{[-0.4, 0, 0.4].map((x, i) => <Cyl key={x} p={[x, 1.1, 0.05]} rt={0.015} rb={0.03} h={2.1} c="#9a7a4a" r={[0, 0, 0.08 * (i - 1)]} seg={5} />)}<Box p={[0, 0.6, 0.12]} s={[1.0, 0.7, 0.02]} c="#b8b098" /></group>);
    case "barrel":
      return (<group><Cyl p={[0, 0.45, 0]} rt={0.3} rb={0.3} h={0.9} c="#8a5a30" /><Cyl p={[0, 0.2, 0]} rt={0.315} rb={0.315} h={0.06} c="#3a3a3a" /><Cyl p={[0, 0.72, 0]} rt={0.315} rb={0.315} h={0.06} c="#3a3a3a" /><Cyl p={[0, 0.91, 0]} rt={0.26} rb={0.26} h={0.02} c="#5a8aa0" /></group>);
    case "sacks":
      return (<group>{[[-0.4, 0], [0.35, 0.05], [0, 0.1]].map(([x, z], i) => <Ball key={i} p={[x, i === 2 ? 0.75 : 0.32, z]} r={0.34} c="#d8c8a0" />)}</group>);
    case "scale":
      return (<group><Cyl p={[0, 0.5, 0]} rt={0.04} rb={0.08} h={1.0} c={DARK} /><Box p={[0, 1.0, 0]} s={[0.7, 0.04, 0.04]} c="#b89040" />{[-0.32, 0.32].map((x) => <Cyl key={x} p={[x, 0.8, 0]} rt={0.14} rb={0.1} h={0.05} c="#b89040" />)}</group>);
    case "pots":
      return (<group><Box p={[0, 0.4, 0]} s={[1.4, 0.06, 0.45]} c={WOOD} />{[-0.5, 0, 0.5].map((x, i) => <group key={x}><Cyl p={[x, 0.55, 0]} rt={0.14} rb={0.1} h={0.24} c="#b8603a" /><Ball p={[x, 0.78, 0]} r={0.17 + i * 0.03} c={["#4a8a3a", "#5a9a4a", "#3a7a3a"][i]} /></group>)}{[-0.6, 0.6].map((x) => <Box key={x} p={[x, 0.2, 0]} s={[0.06, 0.4, 0.4]} c={DARK} />)}</group>);
    case "can":
      return (<group><Cyl p={[0, 0.2, 0]} rt={0.16} rb={0.18} h={0.4} c="#7a8a8a" /><Cyl p={[0.22, 0.32, 0]} rt={0.02} rb={0.04} h={0.4} c="#7a8a8a" r={[0, 0, -0.9]} /><Ball p={[-0.35, 0.18, 0.1]} r={0.18} c="#4a8a3a" /></group>);
    case "block":
      return (<group><Cyl p={[0, 0.3, 0]} rt={0.34} rb={0.38} h={0.6} c="#8a6a40" /><Box p={[0.05, 0.75, 0]} s={[0.04, 0.5, 0.04]} c="#7a5432" r={[0, 0, -0.35]} /><Box p={[0.14, 0.95, 0]} s={[0.22, 0.12, 0.03]} c="#9a9a9a" r={[0, 0, -0.35]} /></group>);
    case "logs":
      return (<group>{[[-0.22, 0.17], [0.22, 0.17], [0, 0.48]].map(([x, y], i) => <Cyl key={i} p={[x, y, 0]} rt={0.17} rb={0.17} h={1.3} c="#8a6038" r={[Math.PI / 2, 0, 0]} />)}</group>);
    case "sheets":
      return (<group><Box p={[0, 0.45, 0]} s={[1.3, 0.9, 0.8]} c="#e0d8c8" /><Box p={[0.25, 1.05, 0]} s={[0.6, 0.35, 0.6]} c="#d8d0c0" r={[0, 0.3, 0]} /></group>);
    case "crates":
      return (<group><Box p={[0, 0.3, 0]} s={[0.8, 0.6, 0.8]} c="#9a7448" /><Box p={[0.05, 0.85, 0.05]} s={[0.6, 0.5, 0.6]} c="#a8804e" r={[0, 0.4, 0]} /></group>);
    case "armor":
      return (<group><Cyl p={[0, 0.6, 0]} rt={0.04} rb={0.04} h={1.2} c={DARK} /><Box p={[0, 1.15, 0]} s={[0.5, 0.55, 0.28]} c="#8a8f98" /><Ball p={[0, 1.6, 0]} r={0.17} c="#9aa0a8" /><Box p={[0, 0.03, 0]} s={[0.5, 0.06, 0.4]} c={DARK} /></group>);
    case "rack":
      return (<group><Box p={[0, 0.8, 0]} s={[0.1, 1.6, 1.2]} c={DARK} />{[-0.4, 0, 0.4].map((z) => <Box key={z} p={[0.08, 0.95, z]} s={[0.03, 1.1, 0.06]} c="#a0a4aa" />)}<Box p={[0.1, 0.25, 0]} s={[0.06, 0.08, 1.1]} c={WOOD} /></group>);
    case "canvas":
      return (<group>{[0, 0.12, 0.24].map((z, i) => <Box key={z} p={[0, 0.45 + i * 0.03, z]} s={[0.7, 0.9, 0.04]} c={["#e8e0d0", "#d8c8a8", "#c8d8e8"][i]} r={[-0.15, 0, 0]} />)}</group>);
    case "anvil":
      return (<group><Box p={[0, 0.25, 0]} s={[0.35, 0.5, 0.35]} c="#5a4a3a" /><Box p={[0, 0.6, 0]} s={[0.8, 0.2, 0.3]} c="#4a4e56" /><Cyl p={[0.48, 0.62, 0]} rt={0.01} rb={0.1} h={0.25} c="#4a4e56" r={[0, 0, Math.PI / 2]} seg={6} /></group>);
    case "tools":
      return (<group><Box p={[0, 1.3, 0]} s={[0.06, 0.08, 1.2]} c={WOOD} />{[-0.4, -0.1, 0.2, 0.45].map((z, i) => <group key={z}><Box p={[0.05, 0.95, z]} s={[0.03, 0.6, 0.04]} c={WOOD} /><Box p={[0.05, i % 2 ? 0.7 : 0.66, z]} s={[0.04, 0.12, 0.18]} c="#6a6e76" /></group>)}</group>);
    case "hay":
      return (<group><Box p={[0, 0.35, 0]} s={[1.3, 0.7, 0.8]} c="#d8b860" /><Box p={[0, 0.36, 0.41]} s={[1.32, 0.05, 0.02]} c="#8a6a30" /><Box p={[0.2, 0.95, 0]} s={[0.8, 0.5, 0.6]} c="#e0c068" r={[0, 0.2, 0]} /></group>);
    case "churn":
      return (<group><Cyl p={[0, 0.38, 0]} rt={0.18} rb={0.24} h={0.76} c="#b8b0a0" /><Cyl p={[0, 0.9, 0]} rt={0.02} rb={0.02} h={0.4} c={WOOD} /><Cyl p={[0.4, 0.3, 0.1]} rt={0.15} rb={0.18} h={0.6} c="#a8a090" /></group>);
  }
  return null;
}

function FindMesh({ look, taken }: { look: Find["look"]; taken: boolean }) {
  switch (look) {
    case "note":
      return (<group><Box p={[0, 0.5, 0]} s={[0.5, 1.0, 0.5]} c={WOOD} /><Box p={[0, 1.02, 0]} s={[0.36, 0.01, 0.26]} c="#efe6cc" r={[0, 0.3, 0]} /></group>);
    case "map":
      return (<group><Box p={[0, 0.5, 0]} s={[0.6, 1.0, 0.5]} c={WOOD} /><Box p={[0, 1.02, 0]} s={[0.5, 0.01, 0.4]} c="#e8d8a8" /><Box p={[0.08, 1.03, -0.05]} s={[0.1, 0.01, 0.1]} c="#a03020" /></group>);
    case "tin":
      return (<group><Box p={[0, 0.5, 0]} s={[0.5, 1.0, 0.5]} c={WOOD} /><Cyl p={[0, 1.08, 0]} rt={0.14} rb={0.14} h={0.15} c="#6a8aa8" />{taken ? null : <Cyl p={[0, 1.17, 0]} rt={0.145} rb={0.145} h={0.03} c="#8aaac8" />}</group>);
    case "board":
      return (<group><Box p={[0, 1.0, 0]} s={[0.08, 1.2, 0.9]} c="#5a4028" />{[0.7, 0.85, 1.0, 1.15, 1.3].map((y) => <Box key={y} p={[0.05, y, 0]} s={[0.01, 0.04, 0.7]} c="#e8e0cc" />)}<Box p={[0, 0.2, 0]} s={[0.3, 0.4, 0.3]} c={DARK} /></group>);
    case "book":
      return (<group><Box p={[0, 0.5, 0]} s={[0.5, 1.0, 0.5]} c={WOOD} /><Box p={[0, 1.04, 0]} s={[0.34, 0.06, 0.26]} c="#7a3a2a" r={[0, -0.4, 0]} /><Box p={[0, 1.075, 0]} s={[0.3, 0.01, 0.22]} c="#efe6cc" r={[0, -0.4, 0]} /></group>);
    case "flowers":
      return (<group><Box p={[0, 0.5, 0]} s={[0.5, 1.0, 0.5]} c={WOOD} /><Box p={[0, 1.02, 0]} s={[0.4, 0.02, 0.3]} c="#efe6cc" />{[[-0.1, "#d06a8a"], [0.05, "#e8c040"], [0.15, "#8a6ad0"]].map(([x, c]) => <Ball key={x as number} p={[x as number, 1.04, 0]} r={0.03} c={c as string} />)}</group>);
    case "purse":
      return (<group><Box p={[0, 0.3, 0]} s={[0.7, 0.6, 0.6]} c="#9a7448" />{taken ? null : <Ball p={[0.1, 0.65, 0.05]} r={0.09} c="#8a5a30" />}</group>);
    case "basket":
      return (<group><Cyl p={[0, 0.18, 0]} rt={0.28} rb={0.2} h={0.32} c="#b08a50" />{[[-0.08, 0], [0.08, 0.05], [0, -0.08]].map(([x, z], i) => <Ball key={i} p={[x, 0.34, z]} r={0.07} c="#f2ead8" />)}</group>);
    case "carving":
      return (<group><Box p={[0, 0.02, 0]} s={[0.9, 0.04, 0.22]} c={taken ? "#3a2614" : "#8a6038"} r={[0, 0.2, 0]} /><Box p={[0.1, 0.12, 0]} s={[0.22, 0.14, 0.08]} c="#c89a5a" /></group>);
  }
  return null;
}

/** The unique props for this house: drawn inside the (possibly flipped) room group. */
export function RoomSet({ id }: { id: string }) {
  const set = ROOM_SET[id];
  if (!set) return null;
  return (
    <group>
      {set.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} rotation={[0, p.r ?? 0, 0]}>
          <PropMesh k={p.k} />
        </group>
      ))}
    </group>
  );
}

/** The house's find: drawn inside the flipped room group; F within reach reads it (and pays once). */
export function RoomFind({ id, hx0, hz0 }: { id: string; hx0: number; hz0: number }) {
  const f = ROOM_FIND[id];
  const glint = useRef<THREE.Mesh>(null);
  const taken = useGame((s) => (s.openedChests ?? []).includes(roomFindFlag(id)));
  const flip = roomFlip(id);
  useFrame(({ clock }) => {
    if (!f) return;
    if (glint.current) {
      glint.current.visible = !(f.coins && taken) && live.house === id;
      const s = 0.8 + Math.sin(clock.elapsedTime * 3.1) * 0.25;
      glint.current.scale.setScalar(s);
    }
    if (live.house !== id || live.doorUse) return;
    const wx = hx0 + f.x * flip;
    const wz = hz0 + f.z;
    if (Math.hypot(live.x - wx, live.z - wz) > 1.45) return;
    live.hint = f.hint;
    if (!consumeTalkOrSpare()) return;
    if (f.coins && !isChestOpen(roomFindFlag(id))) {
      const g = useGame.getState();
      if ((g.coins ?? 0) >= (g.coinsMax ?? 100)) {
        live.listen = `${f.say} Your purse is full, so you leave them for later.`;
      } else {
        markChestOpen(roomFindFlag(id));
        g.addCoins(f.coins);
        live.listen = f.say;
        sfx.secretFound();
      }
    } else {
      live.listen = f.coins ? "Just the empty spot now. Someone was kind to you here." : f.say;
      const clueKey = "room-clue:" + id;
      if (!f.coins && !live.smashed[clueKey]) {
        live.smashed[clueKey] = true;
        sfx.secretFound();
      } else sfx.ok();
    }
  });
  if (!f) return null;
  return (
    <group position={[f.x, 0, f.z]}>
      <FindMesh look={f.look} taken={Boolean(f.coins && taken)} />
      <mesh ref={glint} position={[0, f.look === "board" ? 1.5 : f.look === "basket" || f.look === "carving" ? 0.5 : f.look === "purse" ? 0.85 : 1.25, 0]}>
        <octahedronGeometry args={[0.06, 0]} />
        <meshBasicMaterial color="#fff2b0" transparent opacity={0.85} />
      </mesh>
    </group>
  );
}
