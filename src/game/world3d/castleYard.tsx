import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { KEEP_Z, MOAT_OUT, fieldHeight, moatGate } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { pushAabb } from "./house";
import { N64Person, type HumanLook } from "./actors";
import { useGame } from "../store";
import { shieldRebought } from "../weaponWear";
import { playerMaxHp } from "../content";
import { touchState, isHeld } from "../input";
import { sfx } from "../audio";
import { GoldPick, Ware } from "./shopWares";
import { StaticMerge } from "./staticMerge";
import { MARKET, MARKET_FLOOR } from "./marketShape";

const GAP = 0.13;

function angDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Keep-gate guard: stocky and bearded, distinct from tall Hal in the village. */
const GATE_LOOK: HumanLook = {
  tunic: "#5a2a2a",
  sash: "#a88830",
  hair: "#1a1410",
  skin: "#d4a07a",
  boots: "#3a2820",
  pants: "#2a2020",
  shirt: "#c8b090",
  kit: "guard",
  hat: "helm",
  beard: true,
  mustache: true,
  build: "stocky",
  size: 1.08,
  wide: 1.08,
  nose: "hook",
  face: "square",
  eyes: "#3a2418",
  eyeShape: "narrow",
  hairStyle: "short",
  mouth: "smile",
};

/** Each stall keeper is their own person (not one apron with a different tunic). */
const KEEPER_LOOKS: Record<string, HumanLook> = {
  // Bram at the arms stall (grown, not the treehouse boy).
  arms: {
    tunic: "#6a3030",
    sash: "#c4a060",
    hair: "#1a1410",
    skin: "#c49670",
    boots: "#3a2418",
    pants: "#3a2020",
    shirt: "#e8d4c0",
    kit: "apron",
    apron: "#8a4040",
    beard: true,
    mustache: true,
    hairStyle: "short",
    build: "stocky",
    size: 1.06,
    wide: 1.08,
    nose: "hook",
    face: "square",
    eyes: "#5a3a22",
    eyeShape: "narrow",
    mouth: "smile",
  },
  // Mira at the buckle (not the same Mira who sits in the apple tree).
  shields: {
    tunic: "#3a5a88",
    sash: "#d4b060",
    hair: "#2a1a12",
    skin: "#e8c4a0",
    boots: "#3a2820",
    pants: "#2a3a58",
    shirt: "#eef0f4",
    kit: "apron",
    apron: "#4a6a98",
    hairStyle: "pony",
    longHair: true,
    lashes: "long",
    build: "slim",
    size: 1.04,
    nose: "pointy",
    face: "fine",
    eyes: "#6aa0c8",
    eyeShape: "round",
    mouth: "smile",
  },
  // Ned, adventure stall.
  adventure: {
    tunic: "#a86830",
    sash: "#c9a227",
    hair: "#c8b070",
    skin: "#d4a07a",
    boots: "#3a2820",
    pants: "#4a3a20",
    shirt: "#efe6d0",
    kit: "apron",
    apron: "#c48a48",
    hairStyle: "messy",
    build: "stocky",
    size: 1.02,
    nose: "wide",
    face: "broad",
    eyes: "#3d6a38",
    eyeShape: "wide",
    mouth: "smile",
  },
  // Lise, food stall.
  food: {
    tunic: "#d8b070",
    sash: "#e8dcc4",
    hair: "#5a3a22",
    skin: "#e0b090",
    boots: "#4a2a18",
    pants: "#6a5030",
    shirt: "#f4ead8",
    kit: "apron",
    apron: "#efe0c0",
    hairStyle: "bun",
    kerchief: "#c47a48",
    build: "heavy",
    size: 0.95,
    wide: 1.12,
    nose: "wide",
    face: "round",
    eyes: "#b07a30",
    eyeShape: "round",
    mouth: "smile",
  },
  // Wren at the potion stall (not the village Wren or the field Wren).
  potion: {
    tunic: "#2a5a48",
    sash: "#c4a060",
    hair: "#8a8478",
    skin: "#e0b090",
    boots: "#3a3028",
    pants: "#1a3a30",
    shirt: "#e8f0e8",
    kit: "apron",
    apron: "#3a6a58",
    hairStyle: "parted",
    glasses: true,
    build: "slim",
    size: 1.03,
    nose: "hook",
    face: "long",
    eyes: "#4a7a68",
    eyeShape: "keen",
    mouth: "smile",
  },
  // Quin, odd stall.
  odd: {
    tunic: "#4a3068",
    sash: "#c4a040",
    hair: "#2a1830",
    skin: "#c49670",
    boots: "#2a1a14",
    pants: "#2a1830",
    shirt: "#d8d0e0",
    kit: "apron",
    apron: "#5a3a78",
    hairStyle: "curly",
    build: "slim",
    size: 0.94,
    nose: "pointy",
    face: "deep",
    eyes: "#c4a040",
    eyeShape: "sharp",
    mouth: "smile",
  },
};

function keeperLook(shop: { id: string; tunic: string }): HumanLook {
  return KEEPER_LOOKS[shop.id] ?? { ...GATE_LOOK, kit: "apron", beard: false, hat: undefined, tunic: shop.tunic };
}

type Stock = { id: string; name: string; blurb: string; price: number; tint: string; /** Run 161: hearts it fills, shown as heart icons (hp; -1 = all). */ hp?: number };
type Shop = {
  id: string;
  shopName: string;
  keeper: string;
  x: number;
  z: number;
  awning: string;
  tunic: string;
  items: Stock[];
};

const ROW = KEEP_Z - 12.6;
// Run 158 b18 THE MARKET: the stalls moved out of the cramped keep yard into the Market square (realm "market"):
// a curved row on the castle side of the fountain, every counter facing the fountain (−z), a 5 m aisle in the
// middle to the castle lane.
const MROW = (lx: number) => MARKET.z + 9.6 - (Math.abs(lx) / 12.5) * 1.8;
const MX = (lx: number) => MARKET.x + lx;
const SHOPS: Shop[] = [
  {
    id: "arms",
    shopName: "Bram's arms",
    keeper: "Bram",
    x: MX(-12.5),
    z: MROW(-12.5),
    awning: "#8a3030",
    tunic: "#6a3030",
    items: [
      { id: "arrows", name: "Arrow bundle", blurb: "Ten arrows for the bow.", price: 15, tint: "#c4a060" },
      { id: "axes", name: "Throwing axes", blurb: "They fly, stick, and you can pick them up.", price: 60, tint: "#8a8a90" },
      { id: "shield", name: "Oak shield", blurb: "Hold it up. Hits land softer. Fire can burn it.", price: 80, tint: "#2f6a38" },
    ],
  },
  {
    id: "shields",
    shopName: "The buckle",
    keeper: "Mira",
    x: MX(-8),
    z: MROW(-8),
    awning: "#3a5a88",
    tunic: "#3a5a88",
    items: [
      { id: "shield", name: "Oak shield", blurb: "Wood planks and the oak mark. Fire can burn it.", price: 80, tint: "#2f6a38" },
      { id: "steel", name: "Oakstead steel shield", blurb: "Steel with the oak mark in gold. Fire can't burn it.", price: 180, tint: "#9aa2ac" },
      { id: "hearts", name: "Plaster and linen", blurb: "A field dressing.", hp: 4, price: 20, tint: "#e8d0d0" },
    ],
  },
  {
    id: "adventure",
    shopName: "Ned's pack",
    keeper: "Ned",
    x: MX(3.5),
    z: MROW(3.5),
    awning: "#c47a28",
    tunic: "#a86830",
    items: [
      { id: "bombs", name: "Bomb bundle", blurb: "Five bombs.", price: 12, tint: "#4a4a48" },
      { id: "arrows", name: "Arrow bundle", blurb: "Ten arrows.", price: 15, tint: "#c4a060" },
      { id: "seeds", name: "Seed pouch", blurb: "Eight seeds for the sling.", price: 10, tint: "#6a8a40" },
    ],
  },
  {
    id: "food",
    shopName: "Lise's board",
    keeper: "Lise",
    x: MX(8),
    z: MROW(8),
    awning: "#c9a24a",
    tunic: "#d8b070",
    items: [
      { id: "bread", name: "Brown bread", blurb: "Fresh from the oven.", hp: 4, price: 8, tint: "#d8b070" },
      { id: "stew", name: "Castle stew", blurb: "Thick and hot.", hp: 8, price: 18, tint: "#8a4030" },
    ],
  },
  {
    id: "potion",
    shopName: "Wren's bottles",
    keeper: "Wren",
    x: MX(12.5),
    z: MROW(12.5),
    awning: "#3a6a58",
    tunic: "#2a5a48",
    items: [
      { id: "red", name: "Red bottle", blurb: "A red drink in a bottle.", hp: 12, price: 22, tint: "#c04040" },
      { id: "full", name: "Wake tonic", blurb: "Fills every heart.", hp: -1, price: 40, tint: "#e8e0a0" },
    ],
  },
  {
    id: "odd",
    shopName: "Quin's oddments",
    keeper: "Quin",
    x: MX(-3.5),
    z: MROW(-3.5),
    awning: "#5a4080",
    tunic: "#4a3068",
    items: [
      { id: "marble", name: "Odd marble", blurb: "It hums near old rocks. Nothing else. Yet.", price: 5, tint: "#8060c0" },
      { id: "wallet", name: "Stitched purse", blurb: "You can carry more coins.", price: 100, tint: "#c4a060" },
    ],
  },
];

/** The stall's wares in board order, for the panel's slot strip. */
export function bazaarStock(id: string) {
  return shopById(id).items.map((i) => ({ id: i.id, name: i.name, price: i.price }));
}

function shopById(id: string) {
  return SHOPS.find((s) => s.id === id) ?? SHOPS[0]!;
}

function showItem(shop: Shop, index: number, note = "") {
  const item = shop.items[index]!;
  live.bazaar = {
    shop: shop.id,
    shopName: shop.shopName,
    index,
    ask: false,
    yes: true,
    note,
    name: item.name,
    blurb: item.blurb,
    price: item.price,
    hp: item.hp,
  };
}

function pay(price: number) {
  const g = useGame.getState();
  if (g.coins < price) return false;
  useGame.setState({ coins: g.coins - price });
  return true;
}

function heal(amount: number, full = false) {
  const g = useGame.getState();
  const max = playerMaxHp(g.xp, g.outfit, g.heartsExtra ?? 0);
  const hp = full ? max : Math.min(max, g.hp + amount);
  useGame.setState({ hp });
}

function grant(id: string): string {
  const g = useGame.getState();
  if (id === "arrows") {
    if (!g.hasBow) return "You need a bow first.";
    if (g.coins < 15) return "You cannot afford that.";
    const got = g.addArrows(10);
    if (!got) return "Your quiver is full.";
    pay(15);
    return "Ten arrows.";
  }
  if (id === "bombs") {
    if (!g.hasBombs) return "You need a bomb bag first.";
    if (g.coins < 12) return "You cannot afford that.";
    const got = g.addBombs(5);
    if (!got) return "Your bomb bag is full.";
    pay(12);
    return "Five bombs.";
  }
  if (id === "seeds") {
    if (!g.hasSling) return "You need the sling first.";
    if (g.coins < 10) return "You cannot afford that.";
    const got = g.addSeeds(8);
    if (!got) return "Your seed pouch is full.";
    pay(10);
    return "Eight seeds.";
  }
  if (id === "axes") {
    if (g.hasThrowAxes) return "You already carry these.";
    if (g.coins < 60) return "You cannot afford that.";
    if (!pay(60)) return "You cannot afford that.";
    g.grantThrowAxes();
    return "Throwing axes. Equip them.";
  }
  if (id === "steel") {
    // Run 502: remember a wooden shield he has now, so a broken steel one can fall back to it
    if (g.hasShield && !(g.quests?.metalShield)) g.setQuest("shieldWood", 1);
    if (g.quests?.metalShield && !((g.quests?.dur_shield_metal ?? 1) <= 0)) return "You already carry the steel shield.";
    if (!pay(180)) return "You cannot afford that.";
    g.setQuest("metalShield", 1);
    shieldRebought("metal");
    useGame.setState({ hasShield: true });
    live.hasShield = true;
    live.shieldFire = 0;
    live.shieldChar = 0;
    return "The Oakstead steel shield is yours. Fire can't burn it.";
  }
  if (id === "shield") {
    if (g.hasShield) return "You already have a shield.";
    if (!g.buyShield()) return "You cannot afford that.";
    return "The oak shield is yours.";
  }
  if (id === "hearts" || id === "bread" || id === "stew" || id === "red") {
    const price = id === "bread" ? 8 : id === "stew" ? 18 : id === "red" ? 22 : 20;
    const n = id === "bread" ? 4 : id === "stew" ? 8 : id === "red" ? 12 : 4;
    if (!pay(price)) return "You cannot afford that.";
    heal(n);
    sfx.heal();
    return "That helps.";
  }
  if (id === "full") {
    if (!pay(40)) return "You cannot afford that.";
    heal(0, true);
    sfx.heal();
    return "You feel steady.";
  }
  if (id === "marble") {
    if (g.quests?.oddMarble) return "You already bought the marble.";
    if (!pay(5)) return "You cannot afford that.";
    g.setQuest("oddMarble", 1);
    return "It hums near old rocks.";
  }
  if (id === "wallet") {
    if (!g.buyWallet()) return (g.coinsMax ?? 100) >= 200 ? "Your purse is already stitched." : "You cannot afford that.";
    return "Your purse holds more.";
  }
  return "Not for sale.";
}

const nudge = { t: 0 };
/** The keep-gate guard stands by the keep door, left of the aisle (clear of every stall and its talk spot). */
const GATE_GUARD = { x: -1.75, z: KEEP_Z - 9.9 };

export function stepCastleShop(talk: boolean) {
  if (!live.bazaar) {
    if (!talk || live.house) return false;
    let best: Shop | null = null;
    let bestD = 2.3;
    for (const s of SHOPS) {
      const d = Math.hypot(live.x - s.x, live.z - (s.z - 1.6));
      if (d < bestD) {
        best = s;
        bestD = d;
      }
    }
    // The guard only answers when you are nearer him than any counter.
    const gd = Math.hypot(live.x - GATE_GUARD.x, live.z - GATE_GUARD.z);
    if (gd < Math.min(1.9, bestD)) {
      live.banner = moatGate.down > 0.7 ? "One guard. The bridge is down. The keep is open." : "The bridge is up until morning.";
      return true;
    }
    if (!best) return false;
    if (moatGate.down < 0.55) {
      live.banner = "The bridge is up. The market sleeps.";
      return true;
    }
    showItem(best, 0);
    live.speed = 0;
    sfx.open();
    return true;
  }
  const shop = shopById(live.bazaar.shop);
  const left = touchState.stickX < -0.55 || isHeld("ArrowLeft") || isHeld("KeyA");
  const right = touchState.stickX > 0.55 || isHeld("ArrowRight") || isHeld("KeyD");
  nudge.t -= 1 / 60;
  if (nudge.t <= 0 && (left || right)) {
    nudge.t = 0.22;
    if (live.bazaar.ask) {
      live.bazaar = { ...live.bazaar, yes: !live.bazaar.yes, note: "" };
    } else {
      const n = shop.items.length;
      const index = (live.bazaar.index + (right ? 1 : -1) + n) % n;
      showItem(shop, index);
    }
  }
  if (talk) {
    if (!live.bazaar.ask) {
      live.bazaar = { ...live.bazaar, ask: true, yes: true, note: "" };
    } else if (live.bazaar.yes) {
      const item = shop.items[live.bazaar.index]!;
      const note = grant(item.id);
      const bad = note.startsWith("You ");
      if (!bad) sfx.ok();
      showItem(shop, live.bazaar.index, note);
      if (live.bazaar) live.bazaar = { ...live.bazaar, ask: false };
    } else {
      showItem(shop, live.bazaar.index, "");
    }
  }
  return true;
}

/** Run 133: tap a ware on the board (iPad: the slots were pictures only; the stick was the one way to look). */
export function bazaarPick(index: number) {
  if (!live.bazaar) return;
  const shop = shopById(live.bazaar.shop);
  if (index < 0 || index >= shop.items.length || (index === live.bazaar.index && !live.bazaar.ask)) return;
  showItem(shop, index);
  sfx.tick();
}

export function bazaarLeave() {
  live.bazaar = null;
  live.shotCam = null;
}

export function bazaarChoose(yes: boolean) {
  if (!live.bazaar) return;
  if (!live.bazaar.ask) {
    live.bazaar = { ...live.bazaar, ask: true, yes, note: "" };
    return;
  }
  live.bazaar = { ...live.bazaar, yes };
  stepCastleShop(true);
}

/**
 * Solid round towers that stick out past KEEP_COL. MeadowKeep is scaled 0.92 around (0, KEEP_Z), and its
 * corner towers reach about 2 m beyond the AABB, so you could walk into their skirts. KEEP_COL stays
 * as it is: these circles only cover the parts outside it.
 */
const KEEP_S = 0.92;
const TOWER_COLS = [
  { x: -12.4, z: 6.15, r: 2.12 },
  { x: 12.4, z: 6.15, r: 2.12 },
  { x: -13.15, z: -6.35, r: 2.52 },
  { x: 13.15, z: -6.35, r: 2.52 },
  { x: 0, z: -7.15, r: 2.82 },
].map((t) => ({ x: t.x * KEEP_S, z: KEEP_Z + t.z * KEEP_S, r: t.r * 1.08 * KEEP_S + 0.3 }));

/** Run 148 STALL_CAM: set while the camera marches its line through collideWorld. */
export const stallCamProbe = { on: false };

export function collideCastle(nx: number, nz: number): { x: number; z: number } | null {
  if (live.house || live.doorUse) return null;
  if (Math.abs(nz - KEEP_Z) > 16 || Math.abs(nx) > 18) return null;
  let x = nx;
  let z = nz;
  let hit = false;
  for (const t of TOWER_COLS) {
    const dx = x - t.x;
    const dz = z - t.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= t.r * t.r) continue;
    const d = Math.sqrt(d2) || 0.001;
    x = t.x + (dx / d) * t.r;
    z = t.z + (dz / d) * t.r;
    hit = true;
  }
  // Stall counters and back racks are solid (the keeper's nook between them is part of the box).
  // Run 148 STALL_CAM: not for the camera's wall march: stalls are under 3 m and the camera rides over them (the
  // sight ray fades them instead), so walking the aisle no longer pulls the view to 1.7 m.
  void ROW;
  return hit ? { x, z } : null;
}

/** Run 158 b18: stall counters and back racks in the Market square are solid (not for the camera's wall march). */
export function collideStalls(nx: number, nz: number): { x: number; z: number } | null {
  let x = nx;
  let z = nz;
  let hit = false;
  if (!stallCamProbe.on) {
    for (const s of SHOPS) {
      // Run 148 STALL_GAP (playtest): the box now runs on to the keep facade (z 86.8). The strip behind the front-row
      // stalls was a dead-end pocket: you slid in beside the aisle and the camera, behind you, was inside the stall.
      // Run 158 STALL_FLIP: stalls now face the yard (−z), so the counter front is at s.z − 0.95 and the back rack
      // (s.z + 1.15) runs on to the keep facade.
      const z0 = s.z - (STALL_Z0 + STALL_D);
      const z1 = s.z - STALL_Z0;
      const p = pushAabb(x, z, s.x, (z0 + z1) / 2, STALL_HW, (z1 - z0) / 2, 0.3);
      if (p) {
        x = p.x;
        z = p.z;
        hit = true;
      }
    }
  }
  return hit ? { x, z } : null;
}

/** Stall footprint, stall-local: x ±STALL_HW, z from STALL_Z0 (back rack) to the counter front. */
const STALL_HW = 1.2;
const STALL_Z0 = -1.15;
const STALL_D = 2.0;


const SHELF: Record<string, string[]> = {
  arms: ["shield", "arrows", "axes", "arrows"],
  shields: ["shield", "linen", "shield"],
  adventure: ["bombBag", "quiver", "seedBag", "bombs"],
  food: ["bread", "apples", "stew", "jar"],
  potion: ["red", "full", "jarRed", "red", "full"],
  odd: ["jar", "marble", "wallet", "jarRed"],
};
const WARE_OF: Record<string, string> = { hearts: "linen" };
const COUNTER_Z = 0.45;
const COUNTER_TOP = 0.98;

const SIGN_TEX = new Map<string, THREE.CanvasTexture>();
/** Painted shop-name board: cream lettering on the shop colour, dark wood border. Six small textures total. */
export function signTex(name: string, color: string) {
  const key = name + color;
  let t = SIGN_TEX.get(key);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 108;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "rgba(255,240,210,0.55)";
  g.lineWidth = 5;
  g.strokeRect(10, 10, c.width - 20, c.height - 20);
  g.fillStyle = "#fbf1dc";
  g.font = "bold 60px Georgia, 'Times New Roman', serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "rgba(0,0,0,0.45)";
  g.shadowOffsetY = 3;
  g.fillText(name, c.width / 2, c.height / 2 + 3, c.width - 60);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  SIGN_TEX.set(key, t);
  return t;
}

let glowT: THREE.CanvasTexture | null = null;
function lanternGlowTex() {
  if (glowT) return glowT;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,210,140,1)");
  r.addColorStop(1, "rgba(255,170,80,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  glowT = new THREE.CanvasTexture(c);
  return glowT;
}

function LanternGlow() {
  const ref = useRef<THREE.Sprite>(null);
  useFrame(() => {
    const m = ref.current?.material as THREE.SpriteMaterial | undefined;
    if (m) m.opacity = 0.15 + Math.max(0, Math.min(1, (live.dusk - 0.2) / 0.4)) * 0.6;
  });
  return (
    <sprite ref={ref} position={[0, -0.08, 0]} scale={[0.9, 0.9, 0.9]}>
      <spriteMaterial map={lanternGlowTex()} transparent opacity={0.2} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  );
}

/** Market stall: counter of real wares up front, a stocked rack behind the keeper, striped awning on posts. */
function Stall({ shop, y }: { shop: Shop; y: number }) {
  const items = useRef<(THREE.Group | null)[]>([]);
  const pick = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    const selected = live.bazaar?.shop === shop.id ? live.bazaar.index : -1;
    items.current.forEach((g, i) => {
      if (!g) return;
      const on = selected === i;
      const want = on ? 1.22 : 1;
      const s = g.scale.x + (want - g.scale.x) * (1 - Math.exp(-dt * 10));
      g.scale.setScalar(s);
      g.rotation.y = on ? Math.sin(clock.elapsedTime * 1.4) * 0.5 : 0;
      g.position.y = COUNTER_TOP + (on ? 0.04 + Math.sin(clock.elapsedTime * 3) * 0.015 : 0);
    });
    if (pick.current) {
      pick.current.visible = selected >= 0;
      if (selected >= 0) pick.current.position.x = (selected - (shop.items.length - 1) / 2) * 0.7;
    }
  });
  const shelf = SHELF[shop.id] ?? [];
  const stripes = 6;
  return (
    <group position={[shop.x, y, shop.z]} rotation={[0, Math.PI, 0]} userData={{ camFade: true }} /* Run 148 STALL_CAM; Run 158 STALL_FLIP: fronts face the yard, not the keep wall */>
      {/* Run 140 (iPad): the six stalls were ~1/8 of all overworld draw calls from the yard (dozens of little boxes each).
          The stall never moves, so bake it; the counter stock and the pick ring move and stay live. */}
      <StaticMerge>
      {/* counter */}
      <mesh position={[0, 0.47, COUNTER_Z]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 0.94, 0.72]} />
        {lamb("#7a5634", { kind: "wood", flat: true })}
      </mesh>
      <mesh position={[0, COUNTER_TOP - 0.03, COUNTER_Z + 0.02]} castShadow receiveShadow>
        <boxGeometry args={[2.46, 0.06, 0.84]} />
        {lamb("#a07848", { kind: "wood", flat: true })}
      </mesh>
      {[-0.78, 0, 0.78].flatMap((x) => [x, x + 1000]).map((xx) => {
        const x = xx > 500 ? xx - 1000 : xx;
        const back = xx > 500;
        return (
        <mesh key={xx} position={[x, 0.47, COUNTER_Z + (back ? -0.365 : 0.365)]}>
          <boxGeometry args={[0.08, 0.9, 0.02]} />
          {lamb("#4a3220", { kind: "wood" })}
        </mesh>
        );
      })}
      <mesh position={[0, 0.62, COUNTER_Z + 0.37]}>
        <boxGeometry args={[2.2, 0.16, 0.02]} />
        {lamb(shop.awning, { kind: "cloth" })}
      </mesh>
      {/* back rack */}
      {[-1.1, 1.1].map((x) => (
        <mesh key={x} position={[x, 0.95, -0.85]} castShadow>
          <boxGeometry args={[0.1, 1.9, 0.1]} />
          {lamb("#4a3220", { kind: "wood" })}
        </mesh>
      ))}
      {[0.62, 1.22].map((h) => (
        <mesh key={h} position={[0, h, -0.85]} castShadow receiveShadow>
          <boxGeometry args={[2.3, 0.05, 0.42]} />
          {lamb("#8a6440", { kind: "wood", flat: true })}
        </mesh>
      ))}
      {/* Pass 5: the back is seven weathered planks of uneven height and tone, not one flat brown board. */}
      {[0, 1, 2, 3, 4, 5, 6].map((k) => (
        <mesh key={`pl${k}`} position={[(k - 3) * 0.315, 0.95 + ((k * 37) % 5) * 0.012, -1.06 - (k % 2) * 0.008]} rotation={[0, 0, ((k * 13) % 5 - 2) * 0.006]}>
          <boxGeometry args={[0.3, 1.9 - ((k * 29) % 3) * 0.03, 0.035]} />
          {lamb(["#5a3e26", "#654630", "#503620", "#6a4a30", "#5e4028", "#4e3520", "#62442c"][k]!, { kind: "wood" })}
        </mesh>
      ))}
      {shelf.map((k, i) => {
        const row = i % 2;
        const n = Math.ceil(shelf.length / 2);
        const col = Math.floor(i / 2);
        const x = (col - (n - 1) / 2) * 0.85 + (row ? 0.3 : -0.15);
        return <Ware key={`${k}${i}`} kind={k} position={[x, row ? 1.245 : 0.645, -0.82]} rotation={0.3 - i * 0.25} scale={0.85} />;
      })}
      {/* awning on posts, striped, sloped to the customer */}
      {[-1.2, 1.2].map((x) =>
        [COUNTER_Z + 0.4, -1.0].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 1.1, z]} castShadow>
            <cylinderGeometry args={[0.05, 0.06, 2.2, 5]} />
            {lamb("#4a3220", { kind: "wood" })}
          </mesh>
        )),
      )}
      <group position={[0, 2.18, -0.2]} rotation={[0.2, 0, 0]}>
        {Array.from({ length: stripes }, (_, i) => (
          <mesh key={i} position={[(i - (stripes - 1) / 2) * (2.7 / stripes), 0, 0]} castShadow>
            <boxGeometry args={[2.7 / stripes, 0.06, 1.9]} />
            {lamb(i % 2 ? "#efe6d4" : shop.awning, { kind: "cloth", flat: true })}
          </mesh>
        ))}
        {Array.from({ length: stripes }, (_, i) => (
          <mesh key={`v${i}`} position={[(i - (stripes - 1) / 2) * (2.7 / stripes), -0.07, 0.96]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.1, 0.1, 2.7 / stripes - 0.02, 3, 1, false, 0, Math.PI]} />
            {lamb(i % 2 ? shop.awning : "#efe6d4", { kind: "cloth", flat: true })}
          </mesh>
        ))}
      </group>
      {/* Big name sign standing on the awning ridge: painted name plus the shop's ware, readable from the yard. */}
      <group position={[0, 2.62, 0.55]} rotation={[-0.08, 0, 0]}>
        {[-1.0, 1.0].map((x) => (
          <mesh key={x} position={[x, -0.28, -0.02]}>
            <boxGeometry args={[0.07, 0.5, 0.07]} />
            {lamb("#3a2818", { kind: "wood" })}
          </mesh>
        ))}
        <mesh castShadow>
          <boxGeometry args={[2.5, 0.62, 0.08]} />
          {lamb("#5a3e26", { kind: "wood", flat: true })}
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[2.36, 0.5]} />
          <meshLambertMaterial map={signTex(shop.shopName, shop.awning)} />
        </mesh>
        {[-1, 1].map((sx) => (
          <mesh key={`cap${sx}`} position={[sx * 1.29, 0, 0]} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.26, 0.26, 0.1]} />
            {lamb(shop.awning, { kind: "cloth", flat: true })}
          </mesh>
        ))}
        <group position={[0, 0.5, 0.02]} scale={0.8}>
          <Ware kind={WARE_OF[shop.items[0]!.id] ?? shop.items[0]!.id} position={[0, -0.12, 0]} />
        </group>
      </group>
      {/* Lantern hung off the front awning post: warm by dusk, no real light. */}
      <group position={[1.38, 1.88, COUNTER_Z + 0.42]}>
        <mesh position={[-0.09, 0.16, 0]}>
          <boxGeometry args={[0.2, 0.03, 0.03]} />
          {lamb("#2a2018", { kind: "metal" })}
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <coneGeometry args={[0.12, 0.1, 4]} />
          {lamb("#2a2018", { kind: "metal" })}
        </mesh>
        <mesh position={[0, -0.08, 0]}>
          <boxGeometry args={[0.15, 0.2, 0.15]} />
          <meshBasicMaterial color="#ffc870" toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.2, 0]}>
          <boxGeometry args={[0.18, 0.03, 0.18]} />
          {lamb("#2a2018", { kind: "metal" })}
        </mesh>
        <LanternGlow />
      </group>
      {/* stock on the counter + the gold pick ring */}
      <group ref={pick} position={[0, COUNTER_TOP, COUNTER_Z]} visible={false} userData={{ live: true }}>
        <GoldPick radius={0.28} />
      </group>
      {shop.items.map((item, i) => (
        <group key={item.id} ref={(n) => (items.current[i] = n)} position={[(i - (shop.items.length - 1) / 2) * 0.7, COUNTER_TOP, COUNTER_Z]} userData={{ live: true }}>
          {/* Run 148 PERF_MERGE (iPad): each ware bakes on its own (the item group still bobs when picked). */}
          <StaticMerge><Ware kind={WARE_OF[item.id] ?? item.id} /></StaticMerge>
        </group>
      ))}
      </StaticMerge>
    </group>
  );
}

const bazCam = { x: 0, z: 0 };

/** Push a point (radius r) out of any stall's footprint: counter, rack and awning posts. For Fang and other walkers. */
export function stallAvoid(x: number, z: number, r = 0.35): { x: number; z: number } | null {
  if (Math.abs(z - (MARKET.z + 9)) > 6 || Math.abs(x - MARKET.x) > 20) return null;
  for (const s of SHOPS) {
    const x0 = s.x - 1.4 - r;
    const x1 = s.x + 1.4 + r;
    const z0 = s.z - COUNTER_Z - 0.5 - r;
    const z1 = s.z + 1.15 + r;
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    // Shortest way out.
    const out = [
      [x0 - x, 0],
      [x1 - x, 0],
      [0, z0 - z],
      [0, z1 - z],
    ].sort((a, b) => Math.abs(a[0]! + a[1]!) - Math.abs(b[0]! + b[1]!))[0]!;
    return { x: x + out[0]!, z: z + out[1]! };
  }
  return null;
}

const BAZ_CAM_R = 4.1;
const BAZ_CAM_UP = 2.95;
const BAZ_SIDE = 1.65;

/** First offset from the stall that sits clear of the keep's tower skirts (camera and hero both). */
function clearSpot(s: Shop, offs: [number, number][], pad: number): [number, number] | null {
  for (const [ox, oz] of offs) {
    const x = s.x + ox;
    const z = s.z + oz;
    if (TOWER_COLS.every((t) => Math.hypot(x - t.x, z - t.z) > t.r + pad)) return [x, z];
  }
  return null;
}

export function CastleYard() {
  useFrame(() => {
    const gateZ = KEEP_Z - MOAT_OUT - 3;
    if (!live.bazaar && !live.house && Math.hypot(live.x, live.z - gateZ) < 5) {
      live.hint = moatGate.down > 0.7 ? "The bridge is down." : "The bridge is up until morning.";
    }
  });
  return (
    <group>
      <N64Person look={GATE_LOOK} x={GATE_GUARD.x} z={GATE_GUARD.z} facing={Math.PI} stay seed={11} id="keep-gate" />
    </group>
  );
}

/** Run 158 b18: the six stalls, their keepers and the counter camera, in the Market square (realm "market"). */
export function MarketStalls() {
  const y = MARKET_FLOOR;
  const camOwned = useRef(false);
  useFrame(() => {
    if (live.bazaar) {
      const s = shopById(live.bazaar.shop);
      if (!camOwned.current) {
        // Step up to the counter, off to one side, so the wares stay in view past your shoulder.
        // Swing the camera around the counter until it clears the keep's tower skirts, then stand the hero
        // a step to the side of that sightline so the wares stay in view.
        // Run 136: on an iPad (4:3) the camera 3.2 m out and 2.2 m up sat 2 m behind the hero's head, so head and
        // shoulder filled the left quarter. Now further out and higher (BAZ_CAM_R / BAZ_CAM_UP), hero a little wider.
        let placed = false;
        for (const deg of [0, 30, -30, 50, -50, 65, -65]) {
          const th = (deg * Math.PI) / 180;
          const cx = s.x + Math.sin(th) * BAZ_CAM_R;
          const cz = s.z - COUNTER_Z - Math.cos(th) * BAZ_CAM_R;
          if (!clearSpot(s, [[cx - s.x, cz - s.z]], 0.45)) continue;
          const lineX = s.x + Math.sin(th) * 1.15;
          const hz = s.z - 1.65;
          const side = [-BAZ_SIDE, BAZ_SIDE].find((o) => clearSpot(s, [[lineX + o - s.x, hz - s.z]], 0.35));
          if (side == null) continue;
          live.x = lineX + side;
          live.z = hz;
          bazCam.x = cx;
          bazCam.z = cz;
          placed = true;
          break;
        }
        if (!placed) {
          live.x = s.x - 1.05;
          live.z = s.z - 1.75;
          bazCam.x = s.x + 0.35;
          bazCam.z = s.z - 3.6;
        }
        live.yaw = Math.PI;
      }
      live.shotCam = { x: bazCam.x, y: y + BAZ_CAM_UP, z: bazCam.z, lx: s.x, ly: y + 0.75, lz: s.z - COUNTER_Z + 0.2 };
      camOwned.current = true;
      live.speed = 0;
    } else if (camOwned.current) {
      live.shotCam = null;
      camOwned.current = false;
    }
  });
  return (
    <group>
      {SHOPS.map((s) => (
        <Stall key={s.id} shop={s} y={y} />
      ))}
      {SHOPS.map((s) => (
        <N64Person
          key={s.id}
          look={keeperLook(s)}
          x={s.x - 0.35}
          z={s.z + 0.3}
          floorY={y}
          facing={0}
          stay
          seed={s.x}
          id={`keep-shop-${s.id}`}
        />
      ))}
    </group>
  );
}
