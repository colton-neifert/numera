import { HERO_OUTFITS, type HeroOutfitId } from "../heroOutfits";
import { useEffect, useMemo, useRef, useState } from "react";
import { PANTRY, PANTRY_IDS, heartsLabel, type PantryId } from "../pantry";
import { PART_IDS, PARTS, type PartId } from "../loot";
import { sfx, setSfxMix, getSfxMix, setTalkMix, getTalkMix, setAmbMix, getAmbMix, setMuted } from "../audio";
import { useGame } from "../store";
import { live } from "../world3d/live";
import { toggleBigDaddy } from "../world3d/bigDaddy";
import { writeActive } from "../saves";
import { SONGS, completeSong } from "../songs";
import { ValeMap, HeartGain } from "./Hud";
import { MixBox } from "./MixBox";
import { spawnOnField } from "../world3d/field";
import { isPad, moveAxes } from "../input";
import { SettingsPanel } from "./SettingsPanel";
import { ItemArt } from "./ItemArt";
import { PackHero } from "./PackHero";
import { playerMaxHp } from "../content";
import { hasSecretMap } from "../world3d/lakeTreasure";
import { FRIEND_NAME, RESCUE_STEPS, foundSteps, rescueDone } from "../rescue";
import { FISH_MAX, PANTRY_MAX } from "../collectPopup";

/** Run 156 BACKPACK: pages on a see-through box (Payton: food, weapons, clothes). Run 394: a Map tab too. */
type PageId = "food" | "gear" | "clothes" | "map";
const PAGES: { id: PageId; name: string }[] = [
  { id: "food", name: "Food" },
  { id: "gear", name: "Weapons & tools" },
  { id: "clothes", name: "Clothes" },
  { id: "map", name: "🗺️ Map" },
];
const ITEM_PAGES = PAGES.filter((p) => p.id !== "map");
const FOOD = new Set<string>(["apple", "mushroom", "fish", "cooked", "bottle", ...PANTRY_IDS]);
const EMPTY_CLEARED: string[] = [];
const EMPTY_QUESTS: Record<string, number> = {};
const CLOTHES = new Set<string>(["waterSuit", "heatSuit", "tunic", "crown", ...HERO_OUTFITS.map((o) => `outfit-${o.id}`)]);
const pageOf = (id: string): Exclude<PageId, "map"> => (FOOD.has(id) ? "food" : CLOTHES.has(id) ? "clothes" : "gear");
/** Hearts each food fills (shown on its tile). */
const HEARTS: Record<string, string> = {
  apple: "+1",
  mushroom: "+1",
  fish: "+1",
  cooked: "+2",
  bottle: "All",
  ...Object.fromEntries(PANTRY_IDS.map((id) => [id, heartsLabel(PANTRY[id].hp)])),
};

export type PackId =
  | "sword"
  | "fire"
  | "ice"
  | "knife"
  | "shiny"
  | "nightfall"
  | "staff"
  | "crown"
  | "secretMap"
  | "shield"
  | "axe"
  | "axes"
  | "bow"
  | "arrows"
  | "sling"
  | "boom"
  | "bomb"
  | "pole"
  | "flute"
  | "compass"
  | "map"
  | "key"
  | "emerald"
  | "ruby"
  | "sapphire"
  | "apple"
  | "mushroom"
  | "fish"
  | "cooked"
  | "wood"
  | "rock"
  | "rupee"
  | "lantern"
  | "flippers"
  | "goggles"
  | "freeze"
  | "waterSuit"
  | "heatSuit"
  | "bottle"
  | "tunic"
  | `outfit-${HeroOutfitId}`
  | PantryId
  | PartId;

type PackEntry = {
  id: PackId;
  name: string;
  blurb: string;
  action: "equip" | "use" | "info";
  hold?: "sword" | "axe" | "axes" | "bow" | "sling" | "boom" | "bomb" | "shield" | "pole";
  count?: number;
  max?: number;
  equipped?: boolean;
  useWhy?: string;
};

let remembered: PackId = "sword";
let rememberedPage: PageId = "gear";

/** Open the pack on this page next time (the corner map uses this so it lands on the 🗺️ Map tab). */
export function rememberPackPage(id: PageId) {
  rememberedPage = id;
}

function useOwned(): PackEntry[] {
  const g = useGame();
  const holding = g.holding;
  const pad = isPad();
  const list: PackEntry[] = [];
  if (g.hasSword)
    list.push({
      id: "sword",
      name: "Hero’s Sword",
      blurb: pad ? "Equip it, then tap Sword to swing." : "Equip it, then press V to swing.",
      action: "equip",
      hold: "sword",
      equipped: holding === "sword" && live.blade === "steel",
    });
  if ((g.quests?.fireblade ?? 0) > 0)
    list.push({
      id: "fire",
      name: "Fire Sword",
      blurb: "Flames along the blade. The gray fangs in the snow hate it.",
      action: "equip",
      hold: "sword",
      equipped: holding === "sword" && live.blade === "fire",
    });
  if ((g.quests?.iceblade ?? 0) > 0)
    list.push({
      id: "ice",
      name: "Ice Sword",
      blurb: "Frost grown around the steel. Grove lizards hate the cold.",
      action: "equip",
      hold: "sword",
      equipped: holding === "sword" && live.blade === "ice",
    });
  // Run 229: the giant treasure under the lake.
  if ((g.quests?.treasureShiny ?? 0) > 0 && g.hasSword)
    list.push({
      id: "shiny",
      name: "Shiny Magic Sword",
      blurb: "From the treasure under the lake. A hit freezes an enemy for a moment.",
      action: "equip",
      hold: "sword",
      equipped: holding === "sword" && live.blade === "shiny",
    });
  if ((g.quests?.treasureNightfall ?? 0) > 0 && g.hasSword)
    list.push({
      id: "nightfall",
      name: "Nightfall",
      blurb: "A big black two-handed sword. Twice the damage, but heavy and slow, like an axe.",
      action: "equip",
      hold: "sword",
      equipped: holding === "sword" && live.blade === "nightfall",
    });
  if ((g.quests?.knives ?? 0) > 0)
    list.push({
      id: "knife",
      name: "Throwing Knives",
      blurb: pad ? "Equip them, then tap Sword. One knife flies." : "Equip them, then press V. One knife flies.",
      action: "equip",
      hold: "sword",
      equipped: holding === "sword" && live.blade === "knife",
    });
  if (g.hasShield)
    list.push({
      id: "shield",
      name: "Hero’s Shield",
      blurb: "Raises to block scratches. Equip it to keep it ready.",
      action: "equip",
      hold: "shield",
      equipped: holding === "shield" || live.shieldUp,
    });
  if (g.hasAxe)
    list.push({
      id: "axe",
      name: "Forest Axe",
      blurb: "Chop a tree three times. Chop the fallen log for wood.",
      action: "equip",
      hold: "axe",
      equipped: holding === "axe",
    });
  if (g.hasThrowAxes)
    list.push({
      id: "axes",
      name: "Throwing Axes",
      blurb: pad ? "Equip them, then tap Sword. They stick where they land." : "Equip them, then press V. They stick in the ground.",
      action: "equip",
      hold: "axes",
      equipped: holding === "axes",
    });
  if (g.hasBow)
    list.push({
      id: "bow",
      name: "Hero’s Bow",
      blurb: pad ? "Lock on, then Sword to shoot." : "Lock on, then V to shoot.",
      action: "equip",
      hold: "bow",
      equipped: holding === "bow",
    });
  if (g.hasBow)
    list.push({
      id: "arrows",
      name: "Arrows",
      blurb: "For the Hero’s Bow. Cut grass if you run out.",
      action: "info",
      count: g.arrows ?? 0,
      max: g.arrowsMax ?? 20,
    });
  if (g.hasSling)
    list.push({
      id: "sling",
      name: "Slingshot",
      blurb: pad
        ? "Lock on, then Sword for a snap shot. Without a lock, it zooms in so you draw and let go."
        : "Lock on, then V for a snap shot. Without a lock, it zooms in so you draw and let go.",
      action: "equip",
      hold: "sling",
      equipped: holding === "sling",
      count: g.seeds ?? 0,
      max: g.seedsMax ?? 20,
    });
  if (g.hasBoom)
    list.push({
      id: "boom",
      name: "Boomerang",
      blurb: pad
        ? "Sword throws it. It flies a wide circle, spinning, and comes back."
        : "V throws it. It flies a wide circle, spinning, and comes back.",
      action: "equip",
      hold: "boom",
      equipped: holding === "boom",
    });
  if (g.hasBombs)
    list.push({
      id: "bomb",
      name: "Bombs",
      blurb: pad ? "Sword throws. They bounce, then burst." : "V throws. They bounce, then burst.",
      action: "equip",
      hold: "bomb",
      count: g.bombs ?? 0,
      max: g.bombsMax ?? 20,
      equipped: holding === "bomb",
    });
  if ((g.quests?.tonic ?? 0) >= 1)
    list.push({
      id: "bottle",
      name: (g.quests?.tonic ?? 0) >= 2 ? "Nana’s Drink" : "Empty Bottle",
      blurb: (g.quests?.tonic ?? 0) >= 2 ? "Drink it. Every heart fills. Nana refills it for ten rupees." : "Empty. Nana fills it for ten rupees.",
      action: "use",
      useWhy: (g.quests?.tonic ?? 0) < 2 ? "Empty. Nana fills it for ten rupees." : g.hp >= 999 ? "Hearts are full." : undefined,
    });
  if (g.hasPole)
    list.push({
      id: "pole",
      name: "Fishing Pole",
      blurb: "Hold it. Stand still by the pond. The line goes in. Pull when it bites.",
      action: "equip",
      hold: "pole",
      equipped: holding === "pole",
    });
  if (g.hasOcarina)
    list.push({
      id: "flute",
      name: "Reed Flute",
      blurb: "Play a song you have learned. People in Oakstead teach them.",
      action: "use",
      useWhy: (g.songs ?? []).length ? undefined : "No songs yet. Talk to people.",
    });
  if (g.hasCompass)
    list.push({
      id: "compass",
      name: "Hero’s Compass",
      blurb: "White arrow is the way you face. Gold mark finds Oakstead. North stays at the top.",
      action: "info",
    });
  if (g.hasWaterSuit)
    list.push({
      id: "waterSuit",
      name: "Water Suit",
      blurb: g.wearSuit === "water" ? "Worn. You never run out of air underwater. Use to take it off." : "Use to wear it. You never run out of air underwater.",
      action: "use",
      equipped: g.wearSuit === "water",
    });
  if (g.hasHeatSuit)
    list.push({
      id: "heatSuit",
      name: "Heat Suit",
      blurb: g.wearSuit === "heat" ? "Worn. Lava heat cannot hurt you. Use to take it off." : "Use to wear it. Lava heat cannot hurt you.",
      action: "use",
      equipped: g.wearSuit === "heat",
    });
  if (g.hasLantern)
    list.push({
      id: "lantern",
      name: "Lantern",
      blurb: "Hangs on your hip. It lights up by itself in dark places.",
      action: "info",
    });
  if ((g.quests?.flippers ?? 0) >= 1)
    list.push({
      id: "flippers",
      name: "Swim Flippers",
      blurb: "You put them on by yourself in the water. Swim faster. In deep water, hold the dive button to sink to the bottom.",
      action: "info",
    });
  if ((g.quests?.goggles ?? 0) >= 1)
    list.push({
      id: "goggles",
      name: "Dark Goggles",
      blurb: "They go on by themselves in dark places. The dark gets lighter, and hidden stones show from far away.",
      action: "info",
    });
  if ((g.quests?.timeFreezer ?? 0) >= 1)
    list.push({
      id: "freeze",
      name: "Time Freezer",
      blurb: "Put it on a C button (hold a C button to pick). Press it: monsters near you freeze, and a ticking lever stops. Then it winds up again.",
      action: "info",
    });
  {
    // Run 161 SHIRT_OFF (Payton): the boy hero can take the tunic off here (villagers will have something to say).
    const canStrip = g.heroGender !== "girl" && !g.wearSuit;
    list.push({
      id: "tunic",
      name: "Hero’s Tunic",
      blurb: g.heroOutfit
        ? "In your backpack. Use the outfit you have on again to take it off."
        : g.wearSuit
        ? "Under the suit you have on. Use the suit again to take it off."
        : g.shirtOff && canStrip
          ? "In your backpack. Use it to put it back on. People in town are staring!"
          : canStrip
            ? "What you have on now. Use to take it off. Swipe on yourself to spin around and look."
            : "What you have on now. Swipe on yourself to spin around and look.",
      action: canStrip ? "use" : "info",
      equipped: !g.wearSuit && !g.shirtOff && !g.heroOutfit,
    });
  }
  // Run 158 b36 (Payton): the ten outfits, worn on the hero himself. Use one to put it on, again to take it off.
  for (const o of HERO_OUTFITS) {
    const on = g.heroOutfit === o.id;
    list.push({
      id: `outfit-${o.id}`,
      name: o.name,
      blurb: `${on ? "Worn. " : ""}${o.blurb} Protects from ${o.guards}.${on ? " Use to take it off." : " Use to wear it."}`,
      action: "use",
      equipped: on,
    });
  }
  if (hasSecretMap(g.openedChests) && (g.quests?.lakeDoorOpen ?? 0) !== 1)
    list.push({ id: "secretMap", name: "Secret Map", blurb: "Found in the sunken library. It shows a round door under the lake.", action: "info" });
  if ((g.quests?.treasureStaff ?? 0) > 0)
    list.push({ id: "staff", name: "First Wizard’s Staff", blurb: "Made by the first wizards. While it is in your pack, it slowly heals you.", action: "info" });
  if ((g.quests?.treasureCrown ?? 0) > 0) {
    const on = (g.quests?.crownOn ?? 0) === 1;
    list.push({ id: "crown", name: "Golden Crown", blurb: on ? "Worn. It just looks fancy. Use to take it off." : "It just looks fancy. Use to wear it.", action: "use", equipped: on });
  }
  if (live.keys > 0)
    list.push({
      id: "key",
      name: "Small Key",
      blurb: "Opens a locked door in this place.",
      action: "info",
      count: live.keys,
    });
  if (g.gems?.emerald)
    list.push({ id: "emerald", name: "Sun Jewel", blurb: "The orange jewel. Take it to the castle altar.", action: "info" });
  if (g.gems?.ruby)
    list.push({ id: "ruby", name: "Fire Jewel", blurb: "The red jewel. Take it to the castle altar.", action: "info" });
  if (g.gems?.sapphire)
    list.push({ id: "sapphire", name: "Water Jewel", blurb: "The blue jewel. Take it to the castle altar.", action: "info" });
  if ((g.apples ?? 0) > 0)
    list.push({
      id: "apple",
      name: "Apple",
      blurb: "Eat it for one heart.",
      action: "use",
      count: g.apples,
      useWhy: g.hp >= 999 ? "Hearts are full." : undefined,
    });
  if ((g.mushrooms ?? 0) > 0)
    list.push({
      id: "mushroom",
      name: "Heart Mushroom",
      blurb: "Eat it for one heart.",
      action: "use",
      count: g.mushrooms,
    });
  if ((g.fish ?? 0) > 0)
    list.push({
      id: "fish",
      name: "Fish",
      blurb: "Eat raw for one heart, or cook it on a fire for two.",
      action: "use",
      count: g.fish,
      max: FISH_MAX,
    });
  if ((g.cooked ?? 0) > 0)
    list.push({
      id: "cooked",
      name: "Cooked Fish",
      blurb: "Eat it for two hearts.",
      action: "use",
      count: g.cooked,
    });
  for (const id of PANTRY_IDS) {
    const c = g.pantry?.[id] ?? 0;
    if (c > 0) list.push({ id, name: PANTRY[id].name, blurb: PANTRY[id].blurb, action: "use", count: c, max: PANTRY_MAX });
  }
  for (const id of PART_IDS) {
    const c = g.parts?.[id] ?? 0;
    if (c > 0) list.push({ id, name: PARTS[id].name, blurb: PARTS[id].blurb, action: "info", count: c });
  }
  if ((g.wood ?? 0) > 0)
    list.push({
      id: "wood",
      name: "Wood",
      blurb: "Add it to the village fire at night.",
      action: "use",
      count: g.wood,
    });
  if ((g.rocks ?? 0) > 0)
    list.push({
      id: "rock",
      name: "Rocks",
      blurb: "Throw them. Sometimes a heart or a rupee is hiding inside.",
      action: "info",
      count: g.rocks,
    });
  list.push({
    id: "rupee",
    name: "Rupees",
    blurb: "Spend them at shops in Oakstead.",
    action: "info",
    count: g.coins,
    max: g.coinsMax ?? 100,
  });
  return list;
}

function PipTrail() {
  const cleared = useGame((s) => s.worldsCleared ?? EMPTY_CLEARED);
  const quests = useGame((s) => s.quests ?? EMPTY_QUESTS);
  const safe = rescueDone(cleared, quests);
  const n = foundSteps(cleared, quests).length;
  return (
    <p className="mt-0.5 text-xs font-semibold tracking-wide text-amber-100/90" data-testid="find-pip-pack">
      {safe ? `${FRIEND_NAME} is safe!` : `Find ${FRIEND_NAME}: ${n} / ${RESCUE_STEPS.length}`}
    </p>
  );
}

export function Backpack({ onClose }: { onClose: () => void }) {
  const items = useOwned();
  const holdTool = useGame((s) => s.holdTool);
  const eatApple = useGame((s) => s.eatApple);
  const eatMushroom = useGame((s) => s.eatMushroom);
  const eatFish = useGame((s) => s.eatFish);
  const eatCooked = useGame((s) => s.eatCooked);
  const songs = useGame((s) => s.songs) ?? [];
  const muted = useGame((s) => s.muted);
  const [mixOpen, setMixOpen] = useState(false);
  const [page, setPage] = useState<PageId>(rememberedPage);
  const [sel, setSel] = useState(() => {
    const i = items.findIndex((x) => x.id === remembered);
    return i >= 0 ? i : 0;
  });
  const [shift, setShift] = useState(0);
  const [eat, setEat] = useState<{ id: PackId; gain: string; k: number } | null>(null);
  const hp = useGame((s) => s.hp);
  const maxHp = useGame((s) => playerMaxHp(s.xp, s.outfit, s.heartsExtra ?? 0));
  const eatT = useRef(0);
  const ate = (id: PackId) => {
    setEat({ id, gain: HEARTS[id] ?? "", k: Date.now() });
    window.clearTimeout(eatT.current);
    eatT.current = window.setTimeout(() => setEat(null), 1800);
  };
  const busy = useRef(false);
  const [saved, setSaved] = useState(false);
  const [sfxVol, setSfxVol] = useState(getSfxMix);
  const [talkVol, setTalkVol] = useState(getTalkMix);
  const [ambVol, setAmbVol] = useState(getAmbMix);
  const n = items.length;
  const cur = items[sel] ?? items[0];
  const stepRef = useRef<(d: 1 | -1) => void>(() => {});
  const primaryRef = useRef<() => void>(() => {});

  useEffect(() => {
    try {
      sfx.open();
    } catch {
      /* ignore */
    }
    live.paused = true;
    return () => {
      live.paused = false;
    };
  }, []);

  useEffect(() => {
    if (cur) remembered = cur.id;
  }, [cur]);

  const step = (dir: 1 | -1) => {
    if (busy.current || n < 2) return;
    busy.current = true;
    try {
      sfx.select();
    } catch {
      /* ignore */
    }
    setShift(dir);
    window.setTimeout(() => {
      setSel((s) => (s + dir + n) % n);
      setShift(0);
      busy.current = false;
    }, 200);
  };
  stepRef.current = step;

  const doEquip = () => {
    if (!cur?.hold) return;
    if (cur.id === "fire") live.blade = "fire";
    else if (cur.id === "ice") live.blade = "ice";
    else if (cur.id === "knife") live.blade = "knife";
    else if (cur.id === "shiny") live.blade = "shiny";
    else if (cur.id === "nightfall") live.blade = "nightfall";
    else if (cur.hold === "sword") live.blade = "steel";
    holdTool(cur.hold);
    live.holding = cur.hold;
    live.shieldUp = cur.hold === "shield";
    try {
      sfx.equip();
    } catch {
      /* ignore */
    }
    writeActive();
  };

  const doUse = () => {
    if (!cur) return;
    if (cur.id === "apple") {
      eatApple();
      ate(cur.id);
      sfx.heart();
      return;
    }
    if (cur.id === "mushroom") {
      eatMushroom();
      ate(cur.id);
      sfx.heart();
      return;
    }
    if (cur.id === "fish") {
      eatFish();
      ate(cur.id);
      sfx.heart();
      return;
    }
    if (cur.id === "cooked") {
      eatCooked();
      ate(cur.id);
      sfx.heart();
      return;
    }
    if ((PANTRY_IDS as string[]).includes(cur.id)) {
      if (useGame.getState().eatPantry(cur.id as PantryId)) {
        ate(cur.id);
        sfx.heart();
      }
      return;
    }
    if (cur.id === "crown") {
      const st = useGame.getState();
      st.setQuest("crownOn", (st.quests?.crownOn ?? 0) === 1 ? 0 : 1);
      sfx.ok();
      return;
    }
    if (cur.id === "tunic") {
      const st = useGame.getState();
      st.setShirtOff(!st.shirtOff);
      sfx.ok();
      return;
    }
    if (cur.id.startsWith("outfit-")) {
      const o = cur.id.slice(7) as HeroOutfitId;
      const st = useGame.getState();
      st.setHeroOutfit(st.heroOutfit === o ? "" : o);
      sfx.ok();
      return;
    }
    if (cur.id === "waterSuit" || cur.id === "heatSuit") {
      const w = cur.id === "waterSuit" ? "water" : "heat";
      const st = useGame.getState();
      st.setWear(st.wearSuit === w ? "" : w);
      sfx.ok();
      return;
    }
    if (cur.id === "bottle") {
      if (useGame.getState().drinkTonic()) {
        ate("bottle");
        sfx.heart();
      }
      return;
    }
    if (cur.id === "wood") {
      if ((useGame.getState().wood ?? 0) < 1) return;
      useGame.setState({ wood: useGame.getState().wood - 1 });
      live.pendingFire = true;
      sfx.fire();
      onClose();
      return;
    }
    if (cur.id === "flute") {
      const first = SONGS.find((s) => songs.includes(s.id));
      if (!first) return;
      completeSong(first.id);
      sfx.ok();
      onClose();
    }
  };

  const doPrimary = () => {
    if (cur?.action === "equip") doEquip();
    else if (cur?.action === "use" && !cur.useWhy) doUse();
  };
  primaryRef.current = doPrimary;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepRef.current(-1);
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        stepRef.current(1);
      }
      if (e.key === "Enter") {
        e.preventDefault();
        primaryRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    let acc = 0;
    const id = window.setInterval(() => {
      const a = moveAxes();
      if (a.steer < -0.55) {
        if (acc !== 1) {
          acc = 1;
          stepRef.current(1);
        }
      } else if (a.steer > 0.55) {
        if (acc !== -1) {
          acc = -1;
          stepRef.current(-1);
        }
      } else acc = 0;
    }, 90);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-3 sm:p-6">
      <style>{`@keyframes packGlow { 0%,100% { opacity: .45 } 50% { opacity: 1 } } @keyframes packEat { 0% { transform: translateY(10px) scale(.6); opacity: 0 } 15% { transform: none; opacity: 1 } 70% { transform: translate(-14px, 6px) scale(.8); opacity: 1 } 100% { transform: translate(-22px, 8px) scale(.2); opacity: 0 } } @keyframes packGain { 0% { transform: translateY(8px); opacity: 0 } 20% { opacity: 1 } 100% { transform: translateY(-18px); opacity: 0 } }`}</style>
      <div
        className="pack-panel flex max-h-full w-full max-w-3xl flex-col overflow-y-auto rounded-2xl border-4 px-4 py-4 sm:px-6 sm:py-5"
        style={{
          // Same plank boards as the shop WareBoard (courses every 32 px over warm wood).
          background:
            "repeating-linear-gradient(180deg, rgb(0 0 0 / 0) 0 30px, rgb(0 0 0 / 0.28) 30px 32px, rgb(255 230 180 / 0.05) 32px 33px), linear-gradient(100deg, #4a321e, #5e3f24 40%, #4e3420 70%, #5a3c22)",
          borderColor: "#c9a227",
          boxShadow: "0 18px 50px rgba(0,0,0,0.55), inset 0 0 0 2px #6a4a22",
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-display text-2xl tracking-wide text-[#e8d48a] sm:text-3xl">Backpack</p>
            <PipTrail />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              data-testid="pack-big-daddy"
              className="min-h-12 min-w-24 rounded-lg border-2 border-[#e8c547] bg-[#2a1a0a] px-3 text-sm font-semibold text-[#f6e6a8]"
              onPointerDown={() => {
                toggleBigDaddy();
                sfx.select();
                onClose();
              }}
            >
              Big Daddy
            </button>
            <button
              type="button"
              className="min-h-12 min-w-20 rounded-lg border-2 border-[#c9a227] bg-[#2a1e14] px-3 text-sm font-semibold text-[#e8d48a]"
              onPointerDown={() => {
                writeActive();
                sfx.save();
                setSaved(true);
                window.setTimeout(() => setSaved(false), 1400);
              }}
            >
              {saved ? "Saved" : "Save"}
            </button>
            <button
              type="button"
              className="min-h-12 min-w-20 rounded-lg border-2 border-[#c9a227] bg-[#c9a227] px-3 text-sm font-semibold text-[#1a1410]"
              onPointerDown={onClose}
            >
              Close
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 [@media(max-height:760px)]:mt-2!">
          {/* The hero in what he has on (swipe to spin), eating with the hearts filling under him. */}
          <div className="relative flex flex-col overflow-hidden rounded-xl" style={{ background: "#1c140e", border: "2px solid #6a5030" }}>
            <div className="relative h-56 sm:h-64 [@media(max-height:760px)]:h-44!">
              <PackHero />
              {eat ? (
                <div key={eat.k} className="pointer-events-none absolute top-[38%] right-[22%] h-14 w-14" style={{ animation: "packEat 1.8s ease-out forwards" }}>
                  <ItemArt id={eat.id} className="h-full w-full" />
                </div>
              ) : null}
              {eat?.gain ? (
                <p key={`g${eat.k}`} className="pointer-events-none absolute top-[18%] left-0 w-full text-center font-display text-2xl text-[#ff8a9a]" style={{ animation: "packGain 1.8s ease-out forwards", textShadow: "0 2px 4px #000" }}>
                  {eat.gain === "All" ? "All hearts!" : <HeartGain label={eat.gain} size={26} />}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap justify-center gap-[2px] px-2 pb-2" aria-label={`Hearts ${Math.ceil(hp / 4)} of ${Math.round(maxHp / 4)}`}>
              {Array.from({ length: Math.round(maxHp / 4) }, (_, i) => {
                const f = Math.max(0, Math.min(1, (hp - i * 4) / 4));
                return (
                  <span key={i} className="relative inline-block h-4 w-4 text-[15px] leading-4">
                    <span className="absolute inset-0 text-[#4a2a2a]">♥</span>
                    <span className="absolute inset-0 overflow-hidden text-[#ff4a5e]" style={{ width: `${f * 100}%`, transition: "width 600ms ease" }}>♥</span>
                  </span>
                );
              })}
            </div>
          </div>
          <PackBox items={items} sel={sel} startPage={rememberedPage} onPage={setPage} onTravel={onClose} onPick={(i) => { try { sfx.select(); } catch { /* ignore */ } setSel(i); }} />
        </div>

        {page === "map" ? (
          <div className="mt-4 text-center">
            <p className="font-display text-2xl text-[#f6f1e6] sm:text-3xl">🗺️ Map</p>
            <p className="mt-1 text-sm leading-relaxed text-[#d8c8a8] sm:text-base">The gold arrow is you. Tap a woken stone to travel.</p>
          </div>
        ) : cur ? (
          <div className="mt-4 text-center">
            <p className="font-display text-2xl text-[#f6f1e6] sm:text-3xl">{cur.name}</p>
            <p className="mt-1 text-sm leading-relaxed text-[#d8c8a8] sm:text-base">{cur.blurb}</p>
            <p className="mt-1 text-sm text-[#e8d48a]">
              {cur.count != null ? (
                <span className="pack-count text-xl sm:text-2xl" data-testid="pack-count">
                  <span className="collect-have">{cur.count}</span>
                  {cur.max != null ? (
                    <>
                      <span className="collect-slash"> / </span>
                      <span className="collect-max">{cur.max}</span>
                    </>
                  ) : null}
                </span>
              ) : null}
              {cur.equipped ? (cur.count != null ? "  ·  Equipped" : "Equipped") : null}
            </p>
          </div>
        ) : (
          <p className="mt-6 text-center text-[#d8c8a8]">The backpack is empty.</p>
        )}

        {cur && pageOf(cur.id) === "food" ? (
          <div className="mx-auto mt-2 w-full max-w-md">
            {mixOpen ? <MixBox cooked={false} onMade={() => setMixOpen(false)} /> : (
              <button type="button" className="min-h-11 w-full rounded-lg border border-[#c9a227] bg-[#2a1e14] px-3 text-sm text-[#e8d48a]" onPointerDown={() => setMixOpen(true)}>
                Mix foods
              </button>
            )}
          </div>
        ) : null}

        {cur?.id === "flute" && songs.length > 0 ? (
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {SONGS.filter((s) => songs.includes(s.id)).map((s) => (
              <button
                key={s.id}
                type="button"
                className="min-h-11 rounded-lg border border-[#c9a227] bg-[#2a1e14] px-3 text-sm text-[#e8d48a]"
                onPointerDown={() => {
                  completeSong(s.id);
                  sfx.ok();
                  onClose();
                }}
              >
                {s.name}
                <span className="ml-2 text-xs tracking-[0.16em] text-[#c9a227]/80">{s.notes.split("").join(" ")}</span>
              </button>
            ))}
          </div>
        ) : null}

        {page !== "map" ? (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={cur?.action !== "equip"}
                className="min-h-14 min-w-32 rounded-xl px-6 text-lg font-semibold disabled:opacity-40"
                style={{ background: "#c9a227", color: "#1a1410" }}
                onPointerDown={() => {
                  if (cur?.action === "equip") doEquip();
                }}
              >
                Equip
              </button>
              <button
                type="button"
                disabled={cur?.action !== "use" || Boolean(cur?.useWhy)}
                className="min-h-14 min-w-32 rounded-xl border-2 border-[#c9a227] px-6 text-lg font-semibold text-[#e8d48a] disabled:opacity-40"
                style={{ background: "#2a1e14" }}
                onPointerDown={() => {
                  if (cur?.action === "use" && !cur.useWhy) doUse();
                }}
              >
                Use
              </button>
              <button
                type="button"
                className="min-h-14 min-w-28 rounded-xl border-2 border-[#8a6a38] px-6 text-lg font-semibold text-[#d8c8a8]"
                style={{ background: "#1a1410" }}
                onPointerDown={onClose}
                data-pad-back="1"
              >
                Back
              </button>
            </div>
            {cur?.action !== "equip" ? (
              <p className="mt-2 text-center text-sm text-[#a89878]">
                {cur?.action === "use" && cur.useWhy ? cur.useWhy : cur?.action === "use" ? "Use never happens just by tapping the picture." : "This stays in the pack. It cannot be equipped."}
              </p>
            ) : (
              <p className="mt-2 text-center text-sm text-[#a89878]">Tapping a picture only selects it. Press Equip to hold it.</p>
            )}
          </>
        ) : null}

        {/* Run 57: on a short screen (1024×700) the panel scrolled with no sign of it; the carousel and sound rows tighten so it fits. */}
        <div className="mt-3 rounded-lg bg-black/25 p-3 [@media(max-height:760px)]:mt-2! [@media(max-height:760px)]:py-2!">
          <p className="text-xs tracking-[0.16em] text-[#e8d48a] uppercase">Sound</p>
          <label className="mt-2 flex items-center gap-3 text-sm text-[#efe6d4] [@media(max-height:760px)]:mt-1!">
            Sounds
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={sfxVol}
              className="h-2 flex-1 accent-[#c9a227]"
              onChange={(e) => {
                const v = Number(e.target.value);
                setSfxVol(v);
                setSfxMix(v);
                useGame.getState().setVol("sfx", v);
              }}
            />
          </label>
          <label className="mt-2 flex items-center gap-3 text-sm text-[#efe6d4] [@media(max-height:760px)]:mt-1!">
            Voices
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={talkVol}
              className="h-2 flex-1 accent-[#c9a227]"
              onChange={(e) => {
                const v = Number(e.target.value);
                setTalkVol(v);
                setTalkMix(v);
                useGame.getState().setVol("talk", v);
              }}
            />
          </label>
          <label className="mt-2 flex items-center gap-3 text-sm text-[#efe6d4] [@media(max-height:760px)]:mt-1!">
            Ambient
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={ambVol}
              className="h-2 flex-1 accent-[#c9a227]"
              onChange={(e) => {
                const v = Number(e.target.value);
                setAmbVol(v);
                setAmbMix(v);
                useGame.getState().setVol("amb", v);
              }}
            />
          </label>
          <button
            type="button"
            className="mt-2 mr-2 min-h-11 rounded-lg border border-[#8a6a38] px-4 text-sm text-[#e8d48a]"
            style={{ background: "#1a1410" }}
            onPointerDown={() => {
              useGame.getState().toggleMute();
              setMuted(useGame.getState().muted);
              sfx.select();
            }}
          >
            {muted ? "Unmute all" : "Mute all"}
          </button>
          <button
            type="button"
            className="mt-2 min-h-11 rounded-lg border border-[#8a6a38] px-4 text-sm text-[#d8c8a8]"
            style={{ background: "#1a1410" }}
            onPointerDown={() => {
              // Recovery for a stuck hero: back to this world's own entrance (dry, open ground in every world).
              const w = useGame.getState().currentWorld;
              if (!w) return;
              const p = spawnOnField(w, null);
              live.warpTo = { x: p.x, z: p.z };
              live.swim = false;
              live.climbing = null;
              live.hint = "Back at a safe spot.";
              sfx.select();
              onClose();
            }}
          >
            Stuck? Return to a safe spot
          </button>
          <div className="mt-3">
            <SettingsPanel />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Run 156 BACKPACK (Payton: an OoT-style see-through box you swipe to turn): three glass faces on a turning prism,
 * one page each. Swipe sideways on it (or tap a tab) and it rotates to the next page; tap a tile to pick it.
 */
function PackBox({ items, sel, onPick, startPage, onPage, onTravel }: {
  items: PackEntry[];
  sel: number;
  onPick: (i: number) => void;
  startPage?: PageId;
  onPage?: (p: PageId) => void;
  onTravel?: () => void;
}) {
  const [sheet, setSheet] = useState<PageId>(startPage ?? pageOf(items[sel]?.id ?? "sword"));
  const show = (p: PageId) => {
    setSheet(p);
    rememberedPage = p;
    onPage?.(p);
  };
  const curPage = ITEM_PAGES.findIndex((p) => p.id === (sheet === "map" ? "gear" : pageOf(items[sel]?.id ?? "sword")));
  const [turn, setTurn] = useState(Math.max(0, curPage));
  useEffect(() => {
    if (sheet === "map") return;
    if (curPage < 0) return;
    // Follow the picked item (arrow keys) to its page, turning the short way round.
    setTurn((t) => {
      const at = ((t % 3) + 3) % 3;
      if (at === curPage) return t;
      const d = (curPage - at + 3) % 3 === 1 ? 1 : -1;
      return t + d;
    });
  }, [curPage, sheet]);
  const sw = useRef({ x: 0, on: false });
  const page = ((turn % 3) + 3) % 3;
  const go = (d: number) => {
    try { sfx.select(); } catch { /* ignore */ }
    setTurn((t) => t + d);
    const target = ITEM_PAGES[(((turn + d) % 3) + 3) % 3]!.id;
    show(target);
    const first = items.findIndex((it) => pageOf(it.id) === target);
    if (first >= 0) onPick(first);
  };
  const R = 9.2; // rem: prism apothem
  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex flex-wrap justify-center gap-1">
        {PAGES.map((p, i) => (
          <button
            key={p.id}
            type="button"
            data-testid={p.id === "map" ? "pack-tab-map" : undefined}
            className="min-h-10 rounded-t-lg px-2 text-xs font-semibold sm:px-3 sm:text-sm"
            style={{ background: sheet === p.id ? "#c9a227" : "#2a1e14", color: sheet === p.id ? "#1a1410" : "#e8d48a", border: "2px solid #c9a227", borderBottom: "none" }}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (p.id === "map") {
                try { sfx.select(); } catch { /* ignore */ }
                show("map");
                return;
              }
              if (sheet === "map") {
                try { sfx.select(); } catch { /* ignore */ }
                show(p.id);
                const first = items.findIndex((it) => pageOf(it.id) === p.id);
                if (first >= 0) onPick(first);
                const idx = ITEM_PAGES.findIndex((x) => x.id === p.id);
                if (idx >= 0) setTurn(idx);
                return;
              }
              const d = (i - page + 3) % 3;
              if (d) go(d === 1 ? 1 : -1);
            }}
          >
            {p.name}
          </button>
        ))}
      </div>
      {sheet === "map" ? (
        <div className="relative h-64 overflow-hidden rounded-xl sm:h-80 [@media(max-height:760px)]:h-56!" style={{ background: "#120c08", border: "2px solid #6a5030" }} data-testid="pack-map">
          <ValeMap you={{ x: live.x, z: live.z }} onTravel={onTravel} />
        </div>
      ) : (
      <div
        className="relative h-56 touch-pan-y overflow-hidden rounded-xl sm:h-64 [@media(max-height:760px)]:h-48!"
        style={{ perspective: "900px", background: "radial-gradient(ellipse at 50% 40%, #2a2016, #120c08)", border: "2px solid #6a5030" }}
        onPointerDown={(e) => { sw.current = { x: e.clientX, on: true }; }}
        onPointerUp={(e) => {
          if (!sw.current.on) return;
          sw.current.on = false;
          const dx = e.clientX - sw.current.x;
          if (dx < -40) go(1);
          else if (dx > 40) go(-1);
        }}
        onPointerCancel={() => { sw.current.on = false; }}
        aria-label="Backpack pages. Swipe to turn the box."
      >
        <div
          className="absolute inset-0"
          style={{ transformStyle: "preserve-3d", transform: `translateZ(-${R}rem) rotateY(${-turn * 120}deg)`, transition: "transform 520ms cubic-bezier(.3,1.3,.5,1)" }}
        >
          {PAGES.map((p, i) => {
            const list = items.map((it, idx) => ({ it, idx })).filter(({ it }) => pageOf(it.id) === p.id);
            return (
              <div
                key={p.id}
                className="absolute inset-x-[8%] inset-y-3 overflow-y-auto rounded-xl p-2"
                style={{
                  transform: `rotateY(${i * 120}deg) translateZ(${R}rem)`,
                  backfaceVisibility: "hidden",
                  // Glass: tinted, see-through edges with a bright rim like a crystal case.
                  background: "linear-gradient(160deg, rgb(200 230 255 / 0.16), rgb(120 160 200 / 0.06) 60%, rgb(255 255 255 / 0.1))",
                  border: "2px solid rgb(220 240 255 / 0.45)",
                  boxShadow: "inset 0 0 24px rgb(180 220 255 / 0.18), 0 0 18px rgb(0 0 0 / 0.5)",
                }}
              >
                {list.length ? (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {list.map(({ it, idx }) => (
                      <button
                        key={it.id}
                        type="button"
                        aria-label={it.name}
                        className="relative aspect-square rounded-lg"
                        style={{
                          background: "rgb(20 14 8 / 0.55)",
                          border: idx === sel ? "3px solid #ffd54a" : "2px solid rgb(220 240 255 / 0.25)",
                          boxShadow: idx === sel ? "0 0 12px 2px rgb(255 213 74 / 0.55)" : "none",
                        }}
                        onPointerDown={(e) => { e.stopPropagation(); onPick(idx); }}
                      >
                        <ItemArt id={it.id} className="h-full w-full" />
                        {it.count != null ? <span className="pack-count absolute right-1 bottom-0.5 text-[11px] leading-none sm:text-xs" style={{ textShadow: "0 1px 2px #000" }}>{it.max != null ? `${it.count} / ${it.max}` : it.count}</span> : null}
                        {HEARTS[it.id] ? <span className="absolute top-0.5 left-1 text-xs font-bold text-[#ff8a9a]" style={{ textShadow: "0 1px 2px #000" }}><HeartGain label={HEARTS[it.id]} size={11} /></span> : null}
                        {it.equipped ? <span className="absolute top-0.5 right-1 text-xs text-[#ffd54a]">●</span> : null}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-8 text-center text-sm text-[#d8c8a8]">{p.id === "food" ? "No food yet. Apples, bananas, flowers, fish and heart mushrooms go here." : "Nothing here yet."}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
      )}
    </div>
  );
}
