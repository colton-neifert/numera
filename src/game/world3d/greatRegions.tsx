import { TownHouse } from "./market";
import { enemiesOn } from "../foesSwitch";
import { payOnce } from "./discovery";
import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { KEEP_Z, fieldHeight, heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { rockGeo, rockSolidMaterial } from "./rockMat";
import { LushTree } from "./lush/trees";
import { useGame } from "../store";
import { sfx } from "../audio";
import { playerMaxHp } from "../content";
import { HERO_LOOK, Humanoid, type HumanLook } from "./actors";
import { N64Foe } from "./n64";
import { SheepModel } from "./sheepModel";
import { ChickenModel, type HenPose } from "./chickenModel";

type Prize = "coins" | "map" | "heart" | "none";
type Kind =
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

type Site = {
  id: Kind;
  kind: Kind;
  name: string;
  line: string;
  x: number;
  z: number;
  prize: Prize;
  hx: number;
  hz: number;
};

const DEFS: { kind: Kind; name: string; line: string; prize: Prize }[] = [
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

function site(id: Kind) {
  return SITES.find((s) => s.id === id)!;
}

function seen(id: string) {
  return Boolean(useGame.getState().quests?.[`seen-${id}`]);
}

function got(id: string) {
  return Boolean(useGame.getState().quests?.[`got-${id}`]);
}

function markSeen(s: Site) {
  if (seen(s.id)) return;
  useGame.getState().setQuest(`seen-${s.id}`, 1);
  live.banner = s.name;
  live.objective = s.line;
  sfx.ok();
}

function mapCount() {
  const q = useGame.getState().quests ?? {};
  return ["forest", "temple", "island", "desert", "map"].filter((id) => q[`got-${id}`]).length;
}

function grantPrize(s: Site) {
  if (s.prize === "none" || got(s.id)) return;
  const g = useGame.getState();
  if (s.prize === "coins") {
    payOnce(`greatRegions#1:${s.id}`, 14);
    live.banner = `${s.name}: a hidden cache. +14 rupees.`;
  } else if (s.prize === "heart") {
    payOnce(`greatRegions#2:${s.id}`, 4);
    useGame.setState({ hp: playerMaxHp(g.xp, g.outfit, g.heartsExtra ?? 0) });
    live.banner = `${s.name}: a healing spring. Hearts refilled, +4 rupees.`;
    sfx.heal();
  } else {
    const n = mapCount() + 1;
    live.banner = n >= 5 ? "The map is whole. The world tree will lift you." : `Map piece ${n} of 5.`;
    sfx.chime();
  }
  g.setQuest(`got-${s.id}`, 1);
}

const escape = { on: false, t: 0, x: 0, z: 0 };
const mathStep = { n: 0, on: -1 };

function warp(x: number, z: number, name: string, deck?: { y: number; r: number }) {
  if (live.roomWarp || live.warp || live.bazaar) return;
  if (deck) live.deck = { x, z, y: deck.y, r: deck.r };
  live.roomWarp = { to: "meadow", x, z, t: 0, phase: "out", walkX: live.x, walkZ: live.z };
  live.banner = name;
}

function merchantPos() {
  const ids: Kind[] = ["village", "magic", "desert", "merchant"];
  const i = Math.abs(Math.floor(live.day * 4)) % ids.length;
  const s = site(ids[i]!);
  return { x: s.x + 7, z: s.z + 2 };
}

export function stepRegions(talk: boolean) {
  if (live.bazaar || live.house) return false;
  const m = merchantPos();
  if (talk && Math.hypot(live.x - m.x, live.z - m.z) < 2.4) {
    const g = useGame.getState();
    if (g.quests?.bead) live.banner = "You already have the bead. It glows near old roads.";
    else if (g.coins < 25) live.banner = "One strange bead. Twenty-five coins.";
    else {
      useGame.setState({ coins: g.coins - 25 });
      g.setQuest("bead", 1);
      live.banner = "A bead. It warms when a hidden door is near.";
      sfx.ok();
    }
    return true;
  }
  if (!talk) return false;
  const links: { id: Kind; ox: number; oz: number; go: Kind; name: string; sky?: boolean }[] = [
    { id: "under", ox: 0, oz: 4, go: "below", name: "The world beneath" },
    { id: "below", ox: 0, oz: -4, go: "under", name: "The surface" },
    { id: "rail", ox: 3, oz: 0, go: "machine", name: "The old machine" },
    { id: "machine", ox: -3, oz: 0, go: "rail", name: "The old line" },
    { id: "river", ox: 5, oz: 0, go: "island", name: "The lost island" },
    { id: "island", ox: -4, oz: 0, go: "river", name: "The great river" },
    { id: "fort", ox: 4, oz: 3, go: "ancient", name: "The first road" },
    { id: "castle", ox: -4, oz: 2, go: "below", name: "Under the castle" },
  ];
  for (const L of links) {
    const s = site(L.id);
    if (Math.hypot(live.x - (s.x + L.ox), live.z - (s.z + L.oz)) < 1.8) {
      const dest = site(L.go);
      warp(dest.x, dest.z + 6, L.name);
      return true;
    }
  }
  const tree = site("tree");
  if (Math.hypot(live.x - tree.x, live.z - (tree.z + 3)) < 2) {
    if (mapCount() < 3) {
      live.banner = "The branches stay shut. The map is still missing pieces.";
      return true;
    }
    const sky = site("sky");
    const y = fieldHeight(sky.x, sky.z) + 18;
    warp(sky.x, sky.z, "The high islands", { y, r: 10 });
    return true;
  }
  for (const s of SITES) {
    if (Math.hypot(live.x - (s.x + 2.4), live.z - s.z) > 1.7) continue;
    if (s.id === "optional") {
      useGame.getState().setQuest("opt1", 1);
      live.banner = "A note in the well: follow the broken spears.";
      return true;
    }
    if (s.id === "ruin" && useGame.getState().quests?.opt1 && !useGame.getState().quests?.opt2) {
      useGame.getState().setQuest("opt2", 1);
      payOnce("greatRegions#3", 20);
      live.banner = "Under the spears: the buried gate is real.";
      return true;
    }
    if (s.id === "below" && useGame.getState().quests?.opt2 && !useGame.getState().quests?.opt3) {
      useGame.getState().setQuest("opt3", 1);
      payOnce("greatRegions#4", 40);
      live.banner = "You were not supposed to find this. Good.";
      sfx.chime();
      return true;
    }
    if (s.id === "math") {
      live.banner = mathStep.n >= 2 ? "The hall heard you." : "Three plus five. Step that stone.";
      if (mathStep.n >= 2) grantPrize(s);
      return true;
    }
    if (s.id === "escape" && !escape.on) {
      grantPrize(s);
      escape.on = true;
      escape.t = 9;
      escape.x = live.x;
      escape.z = live.z;
      live.banner = "The bridge is going. Run!";
      return true;
    }
    grantPrize(s);
    return true;
  }
  return false;
}

export function collideRegions(nx: number, nz: number) {
  if (live.house) return null;
  for (const s of SITES) {
    if (Math.abs(nx - s.x) > 24 || Math.abs(nz - s.z) > 24) continue;
    const dx = nx - s.x;
    const dz = nz - s.z;
    if (Math.abs(dx) > s.hx + 0.4 || Math.abs(dz) > s.hz + 0.4) continue;
    const px = s.hx + 0.4 - Math.abs(dx);
    const pz = s.hz + 0.4 - Math.abs(dz);
    if (px < pz) return { x: s.x + Math.sign(dx || 1) * (s.hx + 0.4), z: nz };
    return { x: nx, z: s.z + Math.sign(dz || 1) * (s.hz + 0.4) };
  }
  return null;
}

/**
 * Pass 5: the far-travel sites were raw coloured boxes. SBox keeps their layout but draws each part as what it is:
 * stone-grey/tan parts become chunky rock masses, near-black parts become a shadowed opening (an arched dark recess),
 * flat wood becomes planks, wood posts/beams become round timber; bright painted parts (walls, roofs) stay blocks.
 */
function hexRgb(c: string) {
  const v = parseInt(c.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255] as const;
}
let _arch: THREE.BufferGeometry | null = null;
function archGeo() {
  if (_arch) return _arch;
  const sh = new THREE.Shape();
  sh.moveTo(-0.5, 0);
  sh.lineTo(-0.5, 0.55);
  sh.absarc(0, 0.55, 0.5, Math.PI, 0, true);
  sh.lineTo(0.5, 0);
  sh.lineTo(-0.5, 0);
  _arch = new THREE.ShapeGeometry(sh, 10);
  return _arch;
}
/**
 * Look pass 6: "The broken spears" as a real ruin (was three rock lumps): a stretch of coursed wall built stone by
 * stone with a broken, stepped top; a standing arch pier with the springing of its arch; a fallen pier as drums in
 * the grass; rubble; and a few weathered wooden spear shafts leaning in the ground. Bloodless; ~2 m footprint core
 * so the site trigger and collision are unchanged.
 */
const RUIN_STONES = (() => {
  const out: { x: number; y: number; z: number; sx: number; sy: number; sz: number; v: number; c: string; ry: number }[] = [];
  const tones = ["#9a9284", "#8a8274", "#a49c8c", "#7e776a"];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // wall: 5 m long along x at z = -1.6, courses of ~0.5 m; the top steps down toward the broken end
  for (let c = 0; c < 6; c++) {
    let x = -3 + (c % 2) * 0.35;
    while (x < 2.4) {
      const len = 0.62 + rnd() * 0.4;
      const top = 3.0 - Math.max(0, x + 0.6) * 0.95 + Math.sin(x * 2.3) * 0.25;
      const y = 0.2 + c * 0.48;
      if (y < top) out.push({ x: x + len / 2, y, z: -1.6 + (rnd() - 0.5) * 0.08, sx: len * 0.62, sy: 0.5, sz: 0.4, v: Math.floor(rnd() * 8), c: tones[Math.floor(rnd() * 4)]!, ry: (rnd() - 0.5) * 0.08 });
      x += len + 0.03;
    }
  }
  // arch pier (stacked blocks) and the first voussoirs leaning in
  // (pass 6b: the pier itself is squared masonry, built in RuinPier below)
  // rubble at the wall foot
  for (let j = 0; j < 9; j++) out.push({ x: -2.6 + rnd() * 6, y: 0.1, z: -0.9 + rnd() * 0.9, sx: 0.22 + rnd() * 0.25, sy: 0.25 + rnd() * 0.2, sz: 0.22 + rnd() * 0.22, v: j & 7, c: tones[j % 4]!, ry: rnd() * 3 });
  return out;
})();

/**
 * Pass 6b: the standing arch pier as squared, coursed masonry (was a thin stack of single lumps): a stepped plinth,
 * a shaft of dressed blocks laid two to a course in alternating bond, a projecting impost course, and the first three
 * voussoirs of the fallen arch springing toward the wall. Blocks are slightly irregular and weathered.
 */
const PIER_TONES = ["#a49c8c", "#968e80", "#aaa292", "#8e877a"];
function RuinPier({ x, z, y }: { x: number; z: number; y: number }) {
  const blocks: { p: [number, number, number]; s: [number, number, number]; r: number; c: string }[] = [];
  let seed = 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // plinth: one wide course
  blocks.push({ p: [0, 0.18, 0], s: [1.35, 0.42, 1.2], r: 0.02, c: "#8e877a" });
  const H = 0.46;
  for (let c = 0; c < 7; c++) {
    const yy = 0.39 + c * H + H / 2;
    const alt = c % 2 === 0;
    for (let k = 0; k < 2; k++) {
      const off = (k - 0.5) * 0.5;
      const jitter = (rnd() - 0.5) * 0.03;
      blocks.push({
        p: alt ? [off + jitter, yy, 0] : [jitter, yy, off],
        s: alt ? [0.49, H - 0.03, 0.98] : [0.98, H - 0.03, 0.49],
        r: (rnd() - 0.5) * 0.04,
        c: PIER_TONES[Math.floor(rnd() * 4)]!,
      });
    }
  }
  const top = 0.39 + 7 * H;
  blocks.push({ p: [0, top + 0.13, 0], s: [1.2, 0.26, 1.12], r: 0.01, c: "#a49c8c" }); // impost
  // springing of the arch toward the wall (-x): three wedge blocks stepping up and in
  // (each sits on the one below and steps out toward the arch, joints turning a little more each course)
  for (let j = 0; j < 3; j++) blocks.push({ p: [-0.12 - j * 0.36, top + 0.26 + 0.2 + j * 0.38, 0], s: [0.62, 0.4, 0.9], r: 0, c: PIER_TONES[(j + 1) % 4]! });
  return (
    <group position={[x, y, z]}>
      {blocks.map((b, i) => (
        <mesh key={i} position={b.p} rotation={[0, b.r, i > blocks.length - 4 ? (i - blocks.length + 4) * 0.12 : 0]} castShadow receiveShadow>
          <boxGeometry args={b.s} />
          <primitive object={rockSolidMaterial(b.c, 0.3, 0.6)} attach="material" />
        </mesh>
      ))}
    </group>
  );
}

function RuinSite({ sx, sz, y0 }: { sx: number; sz: number; y0: number }) {
  // follow the hillside: each stone sits on the ground under it, not on the site centre's height
  const g = (x: number, z: number) => heightAt(sx + x, sz + z + 0.6) - y0 - 0.06;
  return (
    <group position={[0, 0, 0.6]}>
      {RUIN_STONES.map((b, i) => (
        <mesh key={i} geometry={rockGeo(1, b.v)} material={rockSolidMaterial(b.c, 0.14, 1.0)} position={[b.x, b.y + g(b.x, b.z), b.z]} rotation={[0, b.ry, 0]} scale={[b.sx, b.sy, b.sz]} castShadow receiveShadow />
      ))}
      {/* mortared core behind the face stones, so no daylight shows between them */}
      {Array.from({ length: 9 }, (_, j) => {
        const x = -2.7 + j * 0.6;
        const top = 3.0 - Math.max(0, x + 0.6) * 0.95 + Math.sin(x * 2.3) * 0.25 - 0.35;
        return top > 0.3 ? (
          <mesh key={`c${j}`} position={[x, top / 2 + g(x, -1.6) - 0.2, -1.6]} material={rockSolidMaterial("#6e685c", 0.14, 1.0)}>
            <boxGeometry args={[0.62, top + 0.4, 0.42]} />
          </mesh>
        ) : null;
      })}
      <RuinPier x={3.4} z={-1.6} y={g(3.4, -1.6)} />
      {/* fallen pier: column drums in the grass */}
      {[0, 1, 2].map((j) => (
        <mesh key={`d${j}`} position={[-1.2 + j * 0.95, 0.34 + g(-1.2 + j * 0.95, 1.6 + j * 0.18), 1.6 + j * 0.18]} rotation={[0, 0.3 + j * 0.15, Math.PI / 2]} castShadow receiveShadow material={rockSolidMaterial("#9a9284", 0.14, 1.0)}>
          <cylinderGeometry args={[0.36, 0.38, 0.8, 12]} />
        </mesh>
      ))}
      {/* weathered spear shafts, leaning */}
      {[
        [-0.6, 0.6, 0.3, 0.2],
        [0.4, 0.9, -0.25, 0.35],
        [1.4, 0.4, 0.15, -0.3],
      ].map(([x, z, rx, rz], j) => (
        <group key={`s${j}`} position={[x!, g(x!, z!), z!]} rotation={[rx!, j * 1.1, rz!]}>
          <mesh position={[0, 0.9, 0]} castShadow>
            <cylinderGeometry args={[0.025, 0.032, 1.8, 6]} />
            {lamb("#6a5440", { kind: "wood" })}
          </mesh>
          <mesh position={[0, 1.88, 0]}>
            <coneGeometry args={[0.05, 0.2, 4]} />
            {lamb("#5a5650", { kind: "metal" })}
          </mesh>
        </group>
      ))}
    </group>
  );
}

function SBox({ p, a, c, y = 0 }: { p: [number, number, number]; a: [number, number, number]; c: string; y?: number }) {
  const [r, g, b] = hexRgb(c);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const lum = r * 0.3 + g * 0.55 + b * 0.15;
  const sat = mx - mn;
  const pos: [number, number, number] = [p[0], p[1] + y, p[2]];
  if (lum < 0.13) {
    // an opening: dark arch on the front face, sunk a touch so it reads as depth
    return (
      <mesh geometry={archGeo()} position={[p[0], p[1] + y - a[1] / 2, p[2] + a[2] / 2 + 0.02]} scale={[a[0], a[1] / 1.05, 1]}>
        <meshBasicMaterial color="#0c0a08" />
      </mesh>
    );
  }
  const dims = [...a].sort((u, v) => u - v);
  // brown masses thicker than a metre are earth / dirt-stone (cliffs, mounds), not timber
  const wood = r > g && g > b && sat > 0.1 && lum < 0.5 && dims[0]! < 1.0;
  const stone = !wood && ((sat < 0.14 && lum < 0.82) || (r > g && g >= b && lum < 0.5 && dims[0]! >= 1.0));
  if (stone) {
    return <mesh geometry={rockGeo(1, Math.round((p[0] + p[2]) * 7) & 7)} material={rockSolidMaterial(c, 0.14, 1.0)} position={pos} scale={[a[0] * 0.62, a[1] * 0.6, a[2] * 0.62]} castShadow receiveShadow />;
  }
  if (wood) {
    const thin = dims[0]! < 0.45;
    const post = dims[1]! < 0.75;
    const axis = a.indexOf(dims[2]!);
    if (post) {
      const rad = (dims[0]! + dims[1]!) / 4;
      const rot: [number, number, number] = axis === 0 ? [0, 0, Math.PI / 2] : axis === 2 ? [Math.PI / 2, 0, 0] : [0, 0, 0];
      return (
        <mesh position={pos} rotation={rot} castShadow receiveShadow>
          <cylinderGeometry args={[rad * 0.92, rad, dims[2]!, 9]} />
          {lamb(c, { kind: "wood" })}
        </mesh>
      );
    }
    if (thin) {
      // planks across the shorter wide side, each its own tone and a hair of gap
      const thinAx = a.indexOf(dims[0]!);
      const longAx = axis;
      const acrossAx = [0, 1, 2].find((k) => k !== thinAx && k !== longAx)!;
      const n = Math.max(2, Math.round(a[acrossAx]! / 0.32));
      const w = a[acrossAx]! / n;
      return (
        <group position={pos}>
          {Array.from({ length: n }, (_, k) => {
            const o: [number, number, number] = [0, 0, 0];
            o[acrossAx] = (k - (n - 1) / 2) * w;
            o[thinAx] = ((k * 7) % 3) * 0.008;
            const sz: [number, number, number] = [a[0], a[1], a[2]];
            sz[acrossAx] = w - 0.025;
            sz[longAx] = a[longAx]! * (0.97 + ((k * 5) % 3) * 0.015);
            const tone = 0.86 + ((k * 37) % 5) * 0.06;
            return (
              <mesh key={k} position={o} castShadow receiveShadow>
                <boxGeometry args={sz} />
                {lamb(`#${new THREE.Color(r * tone, g * tone, b * tone).getHexString()}`, { kind: "wood" })}
              </mesh>
            );
          })}
        </group>
      );
    }
    // a big wooden mass (a stump, a crate stack): round timber standing on its long axis
    const rot: [number, number, number] = axis === 0 ? [0, 0, Math.PI / 2] : axis === 2 ? [Math.PI / 2, 0, 0] : [0, 0, 0];
    return (
      <mesh position={pos} rotation={rot} castShadow receiveShadow>
        <cylinderGeometry args={[dims[1]! * 0.46, dims[1]! * 0.5, dims[2]!, 12]} />
        {lamb(c, { kind: "wood" })}
      </mesh>
    );
  }
  return (
    <mesh position={pos} castShadow receiveShadow>
      <boxGeometry args={a} />
      {lamb(c)}
    </mesh>
  );
}

function Box({ p, a, c, y = 0 }: { p: [number, number, number]; a: [number, number, number]; c: string; y?: number }) {
  return (
    <mesh position={[p[0], p[1] + y, p[2]]} castShadow receiveShadow>
      <boxGeometry args={a} />
      {lamb(c)}
    </mesh>
  );
}

// Run 158 PLACEHOLDER_NPCS: the wolves were box stacks; now the real gray-fang wolf rig, trotting and facing its path.
function Wolf({ ox, oz, seed }: { ox: number; oz: number; seed: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime * 0.35 + seed;
    ref.current.position.set(ox + Math.sin(t) * 2.2, 0, oz + Math.cos(t * 0.8) * 1.6);
    ref.current.rotation.y = Math.atan2(Math.cos(t) * 2.2, -Math.sin(t * 0.8) * 1.28);
  });
  return (
    <group ref={ref}>
      <N64Foe kind="grayfang" seed={seed} pose="walk" />
    </group>
  );
}

// Run 158 PLACEHOLDER_NPCS: real villager rigs for the far-travel sites (were absent / box people).
const SITE_FOLK: HumanLook[] = [
  { ...HERO_LOOK, tunic: "#8a3a38", shirt: "#efe6d4", kit: "apron", apron: "#e8dcc4", pants: "#4a3a30", pantsOwn: true, hairStyle: "bun", hair: "#5a3a22" },
  { ...HERO_LOOK, tunic: "#5a3a22", shirt: "#c8a060", kit: "vest", hairStyle: "curly", hair: "#2a1e16", pants: "#3a5a88", pantsOwn: true, beard: true },
  { ...HERO_LOOK, tunic: "#3a6a8a", shirt: "#efe6d4", kit: "dress", longHair: true, hair: "#a8742e", pants: "#3a6a8a", pantsOwn: true },
];
const MERCHANT: HumanLook = { ...HERO_LOOK, tunic: "#6a4a7a", shirt: "#e8d8b8", kit: "robe", hair: "#8a8278", beard: true, mustache: true, hat: "#5a3a28", pants: "#3a3028", pantsOwn: true, build: "heavy" };

function SiteFolk({ x, z, yaw, i }: { x: number; z: number; yaw: number; i: number }) {
  const chore = (["wipe", "hammer", "pick"] as const)[i % 3];
  return (
    <group position={[x, 0, z]} rotation={[0, yaw, 0]}>
      <Humanoid look={SITE_FOLK[i % SITE_FOLK.length]!} chore={chore} moodId="smile" />
    </group>
  );
}

const HEN_POSE: HenPose = { peck: 0, look: 0, flap: 0, moving: 0 };

function SiteView({ s }: { s: Site }) {
  const y = heightAt(s.x, s.z);
  const k = s.kind;
  return (
    <group position={[s.x, y, s.z]}>
      {k === "castle" ? (
        <>
          {/* Pass 6: a garden pavilion wing and clipped shrubs instead of a box with a red slab */}
          <group position={[0, 0, -0.4]} scale={0.7}>
            <TownHouse w={4.4} d={3.2} h={4.4} i={2} plaster="#efe4cc" />
          </group>
          <LushTree kind="bush" variant={1} scale={0.9} position={[-3.2, 0, 1]} />
          <LushTree kind="bush" variant={3} scale={0.75} position={[3.0, 0, 1.2]} />
          <SBox p={[2.2, 0.7, -1]} a={[1.1, 1.4, 1.1]} c="#6a5340" />
        </>
      ) : null}
      {k === "forest" ? (
        <>
          {/* Pass 6: real lush trees (were cone-on-a-stick toys) */}
          {[0, 1, 2, 3, 4].map((i) => (
            <LushTree key={i} kind={i % 2 ? "pine" : "oak"} variant={i} scale={i % 2 ? 0.85 + (i % 3) * 0.12 : 0.9} rotation={[0, i * 1.3, 0]} position={[Math.cos(i) * 3.6, 0, Math.sin(i) * 2.8]} />
          ))}
        </>
      ) : null}
      {k === "under" || k === "below" ? (
        <>
          <SBox p={[0, 1.6, 0]} a={[4, 3.2, 1.2]} c="#3a3834" />
          <SBox p={[0, 1.1, 0.4]} a={[1.6, 2, 0.8]} c="#141210" />
          {k === "below" ? <SBox p={[2.4, 0.4, 2]} a={[2, 0.3, 2]} c="#3a6858" /> : null}
        </>
      ) : null}
      {k === "climb" ? (
        <>
          <SBox p={[0, 3.2, 0]} a={[6, 6.4, 1.4]} c="#7a6248" />
          <SBox p={[1.2, 2.2, 0.75]} a={[0.8, 0.5, 0.1]} c="#c9a24a" />
          <SBox p={[-1, 1.2, 0.8]} a={[0.3, 1.4, 0.2]} c="#3f6a32" />
        </>
      ) : null}
      {k === "fang" ? (
        <>
          <SBox p={[0, 0.8, 0]} a={[3.4, 1.6, 2.2]} c="#5a5048" />
          <SBox p={[0, 0.5, 1.4]} a={[1.4, 0.9, 0.8]} c="#1a1814" />
          {/* Run 291 NO_ENEMIES: the gray-fang wolves wait behind enemiesOn(). */}
          {enemiesOn() ? (
            <>
              <Wolf ox={4} oz={1} seed={1} />
              <Wolf ox={-3} oz={4} seed={2} />
              <Wolf ox={2} oz={-4} seed={4} />
            </>
          ) : null}
        </>
      ) : null}
      {k === "village" || k === "magic" || k === "haunt" ? (
        <>
          {/* Pass 6: real little timber-framed cottages (the Market house kit at 3/4 size: framed windows, door,
              eaves, chimney) instead of 2 m toy boxes with a prism roof. Oddwick keeps its bright plasters. */}
          {[-3.6, 0, 3.6].map((x, i) => (
            <group key={x} position={[x, 0, -0.3]} rotation={[0, (i - 1) * 0.12, 0]} scale={0.72}>
              <TownHouse
                w={4.2}
                d={3.4}
                h={4.4}
                i={i + (k === "magic" ? 3 : 0)}
                plaster={k === "magic" ? ["#e0a0b0", "#a8c0e0", "#f0dc90"][i]! : k === "haunt" ? "#8a8676" : undefined}
              />
            </group>
          ))}
          {k !== "haunt" ? [0, 1, 2].map((i) => <SiteFolk key={i} i={i + (k === "magic" ? 1 : 0)} x={-3.2 + i * 3.2 + 0.6} z={1.9 + (i % 2) * 0.6} yaw={(i - 1) * 0.5} />) : null}
        </>
      ) : null}
      {k === "river" ? (
        <>
          <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[14, 3.2]} />
            {lamb("#2a6aaa")}
          </mesh>
          <SBox p={[0, 0.4, 0]} a={[2.2, 0.25, 3.4]} c="#6a5340" />
          <SBox p={[4, 1.2, -2]} a={[1.6, 2.4, 1.6]} c="#d8c8a8" />
        </>
      ) : null}
      {k === "temple" || k === "math" ? (
        <>
          <SBox p={[0, 1.5, -1]} a={[5, 3, 1]} c="#d8d0c4" />
          {[0, 1, 2].map((i) => (
            <SBox key={i} p={[-1.4 + i * 1.4, 0.08, 1.6]} a={[0.9, 0.16, 0.9]} c={i === 2 ? "#c9a24a" : "#8a8478"} />
          ))}
        </>
      ) : null}
      {k === "ruin" ? <RuinSite sx={s.x} sz={s.z} y0={y} /> : null}
      {k === "ancient" || k === "fort" ? (
        <>
          <SBox p={[-1.5, 1.2, 0]} a={[0.6, 2.4, 2]} c={k === "fort" ? "#6a5848" : "#8a8478"} />
          <SBox p={[1.6, 0.7, 0.4]} a={[0.5, 1.4, 1.6]} c="#6a6860" />
          <SBox p={[0, 1.8, -1]} a={[0.4, 1.6, 0.4]} c="#5a5048" />
        </>
      ) : null}
      {k === "beast" && enemiesOn() ? <Beast /> : null}
      {k === "island" ? (
        <>
          <mesh position={[0, -0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[8, 20]} />
            {lamb("#2a6aaa")}
          </mesh>
          <SBox p={[0, 0.5, 0]} a={[3, 0.4, 3]} c="#c4a56c" />
          <SBox p={[0, 1.3, 0]} a={[1.6, 1.2, 1.4]} c="#e7d6b8" />
        </>
      ) : null}
      {k === "fire" ? (
        <>
          <SBox p={[0, 1.4, 0]} a={[4, 2.8, 3]} c="#2a2424" />
          <SBox p={[0.4, 1.2, 1.2]} a={[1.2, 0.2, 0.3]} c="#e07030" />
          <SBox p={[-0.8, 2, 0.8]} a={[0.4, 0.2, 0.8]} c="#ffb060" />
        </>
      ) : null}
      {k === "snow" ? (
        <>
          <SBox p={[0, 1, 0]} a={[2.4, 2, 2]} c="#d8e4ee" />
          <SBox p={[0, 2.3, 0]} a={[2.6, 0.3, 2.2]} c="#8aa0b0" />
          <SBox p={[2.4, 1.5, 0]} a={[0.3, 3, 0.3]} c="#6a5040" />
        </>
      ) : null}
      {k === "desert" ? (
        <>
          <mesh position={[0, 0.6, 0]} castShadow>
            <coneGeometry args={[3.2, 1.4, 5]} />
            {lamb("#e0c080")}
          </mesh>
          <SBox p={[2, 1.6, 1]} a={[0.6, 3.2, 0.6]} c="#c4b090" />
        </>
      ) : null}
      {k === "machine" ? (
        <>
          <SBox p={[0, 1.5, 0]} a={[3.4, 3, 2]} c="#6a6860" />
          <mesh position={[0, 2.2, 1.1]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.9, 0.9, 0.3, 8]} />
            {lamb("#a09060")}
          </mesh>
        </>
      ) : null}
      {k === "archery" ? (
        <>
          {[0, 1, 2].map((i) => (
            <SBox key={i} p={[i * 1.6 - 1.6, 1.2, -2 - i]} a={[0.8, 1.4, 0.15]} c={i === 1 ? "#c04040" : "#efe6d4"} />
          ))}
        </>
      ) : null}
      {k === "animals" ? (
        <>
          <group position={[-1, 0, 0]} rotation={[0, 0.6, 0]}>
            <SheepModel />
          </group>
          <group position={[1.4, 0, 0.8]} rotation={[0, -1.1, 0]}>
            <SheepModel />
          </group>
          <group position={[0, 0, -1.4]} rotation={[0, 2.2, 0]}>
            <ChickenModel look="brown" pose={HEN_POSE} seed={3} />
          </group>
        </>
      ) : null}
      {k === "rail" ? (
        <>
          <SBox p={[0, 0.08, 0]} a={[1.2, 0.12, 8]} c="#5a4030" />
          <SBox p={[0, 0.4, 1]} a={[1, 0.5, 1.4]} c="#6a5340" />
        </>
      ) : null}
      {k === "tree" ? (
        <>
          {/* Pass 5: a real broad oak (was a box trunk under a sphere) */}
          <LushTree kind="oak" variant={3} scale={2.4} />
        </>
      ) : null}
      {k === "map" ? <SBox p={[0, 0.8, 0]} a={[2.2, 1.2, 1.2]} c="#d8d0c0" /> : null}
      {k === "optional" ? (
        <>
          <SBox p={[0, 0.5, 0]} a={[1.6, 1, 1.6]} c="#8a8478" />
          <SBox p={[0, 0.4, 0]} a={[0.7, 0.5, 0.7]} c="#1a1814" />
        </>
      ) : null}
      {k === "sky" ? (
        <>
          <SBox p={[0, 18, 0]} a={[8, 0.4, 6]} c="#e8eef8" />
          <SBox p={[3, 19.2, 1]} a={[1.2, 2, 1.2]} c="#d8d0c4" />
          <SBox p={[-2, 18.4, -1]} a={[1, 0.6, 1]} c="#8aa0b0" />
        </>
      ) : null}
      {k === "escape" ? (
        <>
          <SBox p={[0, 0.3, 0]} a={[2, 0.2, 8]} c="#6a5340" />
          <SBox p={[0, 1.2, -3]} a={[2.4, 2, 0.3]} c="#5a4030" />
        </>
      ) : null}
      {/* Pass 5: the cache marker is a little cairn with a pale capstone (was a cream cube) */}
      <group position={[2.4, 0, 0]}>
        <mesh geometry={rockGeo(1, 2)} material={rockSolidMaterial("#8a8274", 0.12, 1.0)} position={[0, 0.18, 0]} scale={[0.42, 0.26, 0.38]} castShadow receiveShadow />
        <mesh geometry={rockGeo(1, 4)} material={rockSolidMaterial("#7a7264", 0.12, 1.0)} position={[0.04, 0.46, 0.02]} scale={[0.3, 0.2, 0.28]} rotation={[0, 1.1, 0]} castShadow />
        <mesh geometry={rockGeo(1, 1)} material={rockSolidMaterial("#d8c890", 0.12, 0.9)} position={[0, 0.66, 0]} scale={[0.2, 0.14, 0.18]} rotation={[0, 2.3, 0]} castShadow />
      </group>
    </group>
  );
}

// Run 158 PLACEHOLDER_NPCS: the enormous thing was a box stack; now a giant gray-fang wolf rig, slowly looking around.
function Beast() {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.2) * 0.35;
  });
  return (
    <group ref={ref} position={[6, 0, 2]} scale={2.6}>
      <N64Foe kind="grayfang" seed={7} pose="idle" />
    </group>
  );
}

// Run 158 PLACEHOLDER_NPCS: a real wagon (bed, wheels, canvas hood) and a real merchant rig instead of four boxes.
function Wagon() {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const p = merchantPos();
    if (!ref.current) return;
    ref.current.position.set(p.x, heightAt(p.x, p.z), p.z);
  });
  return (
    <group ref={ref}>
      {/* Pass 6: planked bed (floor, side boards with gaps, corner stakes) instead of one brown box */}
      <Box p={[0, 0.62, 0]} a={[1.44, 0.08, 2.56]} c="#5a3824" />
      {[-1, 1].flatMap((sx) =>
        [0.74, 0.92].map((y, k) => (
          <mesh key={`sb${sx}${k}`} position={[sx * 0.74, y, 0]} castShadow>
            <boxGeometry args={[0.05, 0.15, 2.6]} />
            {lamb(k ? "#7a5236" : "#6a4430", { kind: "wood" })}
          </mesh>
        )),
      )}
      {[-1.28, 1.28].flatMap((z) =>
        [0.74, 0.92].map((y, k) => (
          <mesh key={`eb${z}${k}`} position={[0, y, z]}>
            <boxGeometry args={[1.5, 0.15, 0.05]} />
            {lamb(k ? "#7a5236" : "#6a4430", { kind: "wood" })}
          </mesh>
        )),
      )}
      {[-1, 1].flatMap((sx) =>
        [-1.26, 0, 1.26].map((z) => (
          <mesh key={`st${sx}${z}`} position={[sx * 0.77, 0.86, z]}>
            <cylinderGeometry args={[0.035, 0.04, 0.6, 6]} />
            {lamb("#4a2c20", { kind: "wood" })}
          </mesh>
        )),
      )}
      {[-1, 1].map((sx) =>
        [-0.85, 0.85].map((wz) => (
          <group key={`${sx}${wz}`} position={[sx * 0.82, 0.48, wz]} rotation={[0, Math.PI / 2, 0]}>
            <mesh castShadow>
              <torusGeometry args={[0.42, 0.06, 6, 14]} />
              {lamb("#3a2618")}
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <mesh key={k} rotation={[0, 0, (k * Math.PI) / 6]}>
                <cylinderGeometry args={[0.022, 0.03, 0.8, 5]} />
                {lamb("#5a3a24", { kind: "wood" })}
              </mesh>
            ))}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.09, 0.09, 0.16, 10]} />
              {lamb("#3a2a1c", { kind: "wood" })}
            </mesh>
          </group>
        )),
      )}
      <mesh position={[0, 1.02, -0.1]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.78, 0.78, 2.1, 10, 1, true, Math.PI / 2, Math.PI]} />
        <meshLambertMaterial color="#e8dcc0" side={THREE.DoubleSide} />
      </mesh>
      {/* shafts, a small barrel and a tied sack for cargo */}
      {[-0.3, 0.3].map((x) => (
        <mesh key={`sh${x}`} position={[x, 0.66, 1.85]} rotation={[Math.PI / 2 - 0.12, 0, 0]}>
          <cylinderGeometry args={[0.035, 0.045, 1.3, 6]} />
          {lamb("#5a3a24", { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0.32, 0.92, 0.75]} castShadow>
        <cylinderGeometry args={[0.17, 0.17, 0.42, 12]} />
        {lamb("#8a5a34", { kind: "wood" })}
      </mesh>
      <mesh position={[0.32, 0.92, 0.75]}>
        <cylinderGeometry args={[0.185, 0.185, 0.05, 12]} />
        {lamb("#3a3028", { kind: "metal" })}
      </mesh>
      <mesh position={[-0.3, 0.86, 0.8]} rotation={[0.08, 0.4, -0.06]} castShadow>
        <cylinderGeometry args={[0.13, 0.21, 0.36, 9]} />
        {lamb("#b8a070")}
      </mesh>
      <mesh position={[-0.3, 1.04, 0.8]}>
        <coneGeometry args={[0.07, 0.14, 6]} />
        {lamb("#a89060")}
      </mesh>
      <group position={[1.35, 0, 0.9]} rotation={[0, 0.5, 0]}>
        <Humanoid look={MERCHANT} moodId="smile" offer />
      </group>
    </group>
  );
}

export function GreatRegions() {
  const [near, setNear] = useState<Kind[]>([]);
  const deckOwn = useRef(false);
  useFrame((_, dt) => {
    const ids = SITES.filter((s) => Math.hypot(live.x - s.x, live.z - s.z) < 120).map((s) => s.id);
    setNear((prev) => (prev.join() === ids.join() ? prev : ids));
    for (const s of SITES) {
      if (Math.hypot(live.x - s.x, live.z - s.z) < 16) markSeen(s);
    }
    const tree = site("tree");
    const sky = site("sky");
    const onSky = Math.hypot(live.x - sky.x, live.z - sky.z) < 10 && (live.deck?.y ?? 0) > fieldHeight(sky.x, sky.z) + 8;
    const onTree = Math.hypot(live.x - tree.x, live.z - tree.z) < 3.2 && mapCount() >= 3;
    if (onSky) {
      live.deck = { x: sky.x, z: sky.z, y: fieldHeight(sky.x, sky.z) + 18, r: 10 };
      deckOwn.current = true;
    } else if (onTree) {
      live.deck = { x: tree.x, z: tree.z + 1, y: fieldHeight(tree.x, tree.z) + 6, r: 2.4 };
      deckOwn.current = true;
    } else if (deckOwn.current) {
      live.deck = null;
      deckOwn.current = false;
    }
    if (site("math")) {
      const m = site("math");
      const stones = [-1.4, 0, 1.4];
      let on = -1;
      for (let i = 0; i < 3; i++) {
        if (Math.hypot(live.x - (m.x + stones[i]!), live.z - (m.z + 1.6)) < 0.7) on = i;
      }
      if (on !== mathStep.on) {
        mathStep.on = on;
        if (on >= 0) {
          if (on === mathStep.n) mathStep.n += 1;
          else mathStep.n = on === 0 ? 1 : 0;
          live.banner = mathStep.n >= 3 ? "The hall heard you." : "Keep the count.";
        }
      }
    }
    if (escape.on) {
      escape.t -= dt;
      const far = Math.hypot(live.x - escape.x, live.z - escape.z);
      if (far > 16) {
        escape.on = false;
        payOnce("greatRegions#5", 18);
        live.banner = "You got off the bridge.";
        sfx.chime();
      } else if (escape.t <= 0) {
        escape.on = false;
        useGame.getState().setQuest("got-escape", 0);
        live.banner = "The bridge went. Try the far end again.";
      }
    }
  });
  return (
    <group>
      {near.map((id) => (
        <SiteView key={id} s={site(id)} />
      ))}
      <Wagon />
      {/* Run 42 (Payton): a bare cream slab stood here with no purpose or label (a leftover marker); removed. */}
    </group>
  );
}
