/**
 * NUM-45 SPLIT_COOP + NUM-94 Partner Emotes, Tag Mode, Independent Per-Half Backpack & Death/Respawn:
 * Renders the split-screen divider, P1/P2 badges with real save-profile names, independent P2 Backpack strictly in
 * P2's half, independent per-half Fainted/Respawn screens, the proximity Partner Emote picker (Hug, Jump-up High Five,
 * Circle Dance, Backflip Over), and the Tag Mode toggle + "IT" badge + 5-second freeze countdown!
 */
import { useEffect, useState } from "react";
import {
  splitCoop,
  subscribeSplit,
  connectedPadCount,
  setSplitBackpack,
  respawnSplitNow,
  triggerPartnerEmote,
  setTagMode,
  notifySplit,
} from "../world3d/splitCoop";
import { pickLayout } from "../world3d/splitCoopRules";
import {
  PARTNER_EMOTES,
  halfViewportBox,
  isPlayerTagger,
  isPlayerTagFrozen,
  partnerEmoteDef,
  tagFreezeCountdown,
  equipP2Outfit,
  eatP2Food,
  type P2FoodKind,
  type PartnerEmoteId,
  type SplitPlayerId,
} from "../world3d/partnerTagRules";
import { BOMB_COOLDOWN } from "../bombBall";
import { p2EquippedMelee, p2EquippedBow, equipP2Melee, equipP2Bow } from "../world3d/p2GearRules";
import { ownedGear, RARITY_COLOR, attackText } from "../heroGear";
import { HERO_OUTFITS, type HeroOutfitId } from "../heroOutfits";
import { live } from "../world3d/live";
import { useGame } from "../store";
import { sfx } from "../audio";
import { updateP2SaveSlot } from "../saves";

type P2PackTab = "gear" | "outfits" | "food" | "items";

function P2BackpackPanel() {
  const [, bump] = useState(0);
  const [tab, setTab] = useState<P2PackTab>("gear");
  const prof = splitCoop.p2Profile;
  const ui = splitCoop.ui.p2;
  const box = halfViewportBox("p2", splitCoop.layout);

  const eqMelee = p2EquippedMelee(prof);
  const eqBow = p2EquippedBow(prof);
  const meleeOwned = prof ? ownedGear(prof.quests, "melee") : [];
  const bowOwned = prof ? ownedGear(prof.quests, "bow") : [];

  const onEquipMelee = (gearId: string | null) => {
    if (!prof) return;
    const res = equipP2Melee(prof, gearId);
    splitCoop.p2Profile = res.profile;
    updateP2SaveSlot(prof.slotIndex, res.patch as Parameters<typeof updateP2SaveSlot>[1]);
    try { sfx.ok(); } catch { /* ignore */ }
    notifySplit();
    bump((n) => n + 1);
  };

  const onEquipBow = (gearId: string | null) => {
    if (!prof) return;
    const res = equipP2Bow(prof, gearId);
    splitCoop.p2Profile = res.profile;
    updateP2SaveSlot(prof.slotIndex, res.patch as Parameters<typeof updateP2SaveSlot>[1]);
    try { sfx.ok(); } catch { /* ignore */ }
    notifySplit();
    bump((n) => n + 1);
  };

  const onEquipOutfit = (heroOutfit: HeroOutfitId | "", wearSuit: "" | "water" | "heat" = "") => {
    if (!prof) return;
    const res = equipP2Outfit(prof, heroOutfit, wearSuit);
    splitCoop.p2Profile = res.profile;
    updateP2SaveSlot(prof.slotIndex, res.patch as Parameters<typeof updateP2SaveSlot>[1]);
    try { sfx.ok(); } catch { /* ignore */ }
    notifySplit();
    bump((n) => n + 1);
  };

  const eatFood = (kind: P2FoodKind) => {
    if (!prof) return;
    const res = eatP2Food(prof, kind, ui.hp, ui.maxHp);
    if (!res.ok) return;
    splitCoop.p2Profile = res.profile;
    splitCoop.ui = { ...splitCoop.ui, p2: { ...ui, hp: res.nextHp } };
    updateP2SaveSlot(prof.slotIndex, res.patch as Parameters<typeof updateP2SaveSlot>[1]);
    try { sfx.munch(); } catch { /* ignore */ }
    notifySplit();
    bump((n) => n + 1);
  };

  const tabBtn = (id: P2PackTab, label: string) => (
    <button
      key={id}
      type="button"
      data-testid={"p2-pack-tab-" + id}
      onClick={() => setTab(id)}
      className={
        "rounded-lg px-2.5 py-1 text-xs font-bold transition " +
        (tab === id
          ? "bg-[#3fe0c0] text-[#0c2a24] shadow"
          : "border border-white/15 bg-white/5 text-[#f3ecdc]/80 hover:bg-white/15")
      }
    >
      {label}
    </button>
  );

  const partEntries = prof ? Object.entries(prof.parts).filter(([, n]) => n > 0) : [];
  const pantryEntries = prof ? Object.entries(prof.pantry).filter(([, n]) => n > 0) : [];

  return (
    <div
      className="pointer-events-auto absolute z-40 flex flex-col overflow-y-auto border-t-2 border-[#3fe0c0]/70 bg-[#071316]/92 px-4 py-3 text-[#f3ecdc]"
      style={box}
      data-testid="backpack-p2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2">
        <div className="flex items-center gap-2">
          <span className="rounded bg-[#3fe0c0] px-1.5 py-0.5 text-[11px] font-black text-[#0c2a24]">P2</span>
          <span className="font-display text-lg font-bold text-[#3fe0c0]">
            {prof ? prof.heroName + "’s Backpack" : "Player 2 Backpack"}
          </span>
          <span className="ml-1 text-xs text-white/80">
            ❤️ {Math.ceil(ui.hp / 4)} / {Math.ceil(ui.maxHp / 4)}
          </span>
          {prof ? <span className="text-xs text-amber-300">🪙 {prof.coins}</span> : null}
          {prof?.hasBow ? <span className="text-xs text-sky-300">🏹 {prof.arrows}/{prof.arrowsMax}</span> : null}
        </div>
        <div className="flex items-center gap-1.5">
          {tabBtn("gear", "⚔️ Gear")}
          {tabBtn("outfits", "🧥 Outfits")}
          {tabBtn("food", "🍎 Food")}
          {tabBtn("items", "🪵 Items")}
          <button
            type="button"
            data-testid="p2-pack-close"
            onClick={() => setSplitBackpack("p2", false)}
            className="ml-1 rounded-lg border border-white/25 bg-white/10 px-3 py-1 text-xs font-bold text-white hover:bg-white/20"
          >
            Close (\)
          </button>
        </div>
      </div>

      {tab === "gear" ? (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-white/15 bg-black/30 p-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[#3fe0c0]">Swords &amp; Weapons</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {prof?.hasSword !== false ? (
                <button
                  type="button"
                  data-testid="p2-equip-hero-sword"
                  onClick={() => onEquipMelee(null)}
                  className={
                    "rounded-lg border px-2.5 py-1.5 text-xs font-bold " +
                    (!eqMelee
                      ? "border-[#3fe0c0] bg-[#3fe0c0]/25 text-white"
                      : "border-white/15 bg-white/5 text-white/80 hover:bg-white/15")
                  }
                >
                  ⚔️ Hero’s Sword (ATK 1){!eqMelee ? " ✓" : ""}
                </button>
              ) : null}
              {meleeOwned.map((g) => {
                const active = eqMelee?.id === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    data-testid={"p2-equip-gear-" + g.id}
                    onClick={() => onEquipMelee(g.id)}
                    style={{ borderColor: active ? "#3fe0c0" : RARITY_COLOR[g.rarity] }}
                    className={
                      "rounded-lg border px-2.5 py-1.5 text-xs font-bold " +
                      (active ? "bg-[#3fe0c0]/25 text-white" : "bg-white/5 text-white/85 hover:bg-white/15")
                    }
                  >
                    ⚔️ {g.name} (ATK {attackText(g.attack)}){active ? " ✓" : ""}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-white/15 bg-black/30 p-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[#ffd54a]">Bows, Shield &amp; Bombs</div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {prof?.hasBow ? (
                <button
                  type="button"
                  data-testid="p2-equip-std-bow"
                  onClick={() => onEquipBow(null)}
                  className={
                    "rounded-lg border px-2.5 py-1.5 font-bold " +
                    (!eqBow
                      ? "border-[#3fe0c0] bg-[#3fe0c0]/25 text-white"
                      : "border-white/15 bg-white/5 text-white/80 hover:bg-white/15")
                  }
                >
                  🏹 Bow ({prof.arrows} arrows){!eqBow ? " ✓" : ""}
                </button>
              ) : (
                <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-white/45">🏹 No Bow</span>
              )}
              {bowOwned.map((g) => {
                const active = eqBow?.id === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    data-testid={"p2-equip-bow-" + g.id}
                    onClick={() => onEquipBow(g.id)}
                    style={{ borderColor: active ? "#3fe0c0" : RARITY_COLOR[g.rarity] }}
                    className={
                      "rounded-lg border px-2.5 py-1.5 font-bold " +
                      (active ? "bg-[#3fe0c0]/25 text-white" : "bg-white/5 text-white/85 hover:bg-white/15")
                    }
                  >
                    🏹 {g.name}{active ? " ✓" : ""}
                  </button>
                );
              })}
              {prof?.hasShield ? (
                <span className="rounded-lg border border-sky-400/50 bg-sky-400/15 px-2.5 py-1.5 font-bold text-sky-200">
                  🛡️ Shield Equipped
                </span>
              ) : null}
              <span className="rounded-lg border border-cyan-400/50 bg-cyan-400/15 px-2.5 py-1.5 font-bold text-cyan-200">
                💣 Rechargeable Bombs (1.2s)
              </span>
            </div>
            <p className="mt-2 text-[11px] text-white/60">
              Player 1 keeps playing in the top half while your backpack is open. Changes save right to your file!
            </p>
          </div>
        </div>
      ) : null}

      {tab === "outfits" ? (
        <div className="mt-3 rounded-xl border border-white/15 bg-black/30 p-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#3fe0c0]">Outfits &amp; Suits</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="p2-outfit-default"
              onClick={() => onEquipOutfit("", "")}
              className={
                "rounded-lg border px-2.5 py-1.5 text-xs font-bold " +
                (!prof?.heroOutfit && !prof?.wearSuit
                  ? "border-[#3fe0c0] bg-[#3fe0c0]/25 text-white"
                  : "border-white/15 bg-white/5 text-white/80 hover:bg-white/15")
              }
            >
              👕 Hero Tunic{!prof?.heroOutfit && !prof?.wearSuit ? " ✓" : ""}
            </button>
            {HERO_OUTFITS.map((o) => {
              const active = prof?.heroOutfit === o.id && !prof?.wearSuit;
              return (
                <button
                  key={o.id}
                  type="button"
                  data-testid={"p2-outfit-" + o.id}
                  onClick={() => onEquipOutfit(o.id, "")}
                  className={
                    "rounded-lg border px-2.5 py-1.5 text-xs font-bold " +
                    (active
                      ? "border-[#3fe0c0] bg-[#3fe0c0]/25 text-white"
                      : "border-white/15 bg-white/5 text-white/80 hover:bg-white/15")
                  }
                >
                  <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: o.tunic }} />
                  {o.name}{active ? " ✓" : ""}
                </button>
              );
            })}
            {prof?.hasWaterSuit ? (
              <button
                type="button"
                data-testid="p2-outfit-suit-water"
                onClick={() => onEquipOutfit(prof.heroOutfit, "water")}
                className={
                  "rounded-lg border px-2.5 py-1.5 text-xs font-bold " +
                  (prof.wearSuit === "water" ? "border-[#3fe0c0] bg-[#3fe0c0]/25 text-white" : "border-white/15 bg-white/5 text-white/80")
                }
              >
                🌊 Water Suit{prof.wearSuit === "water" ? " ✓" : ""}
              </button>
            ) : null}
            {prof?.hasHeatSuit ? (
              <button
                type="button"
                data-testid="p2-outfit-suit-heat"
                onClick={() => onEquipOutfit(prof.heroOutfit, "heat")}
                className={
                  "rounded-lg border px-2.5 py-1.5 text-xs font-bold " +
                  (prof.wearSuit === "heat" ? "border-[#3fe0c0] bg-[#3fe0c0]/25 text-white" : "border-white/15 bg-white/5 text-white/80")
                }
              >
                🔥 Heat Suit{prof.wearSuit === "heat" ? " ✓" : ""}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === "food" ? (
        <div className="mt-3 rounded-xl border border-white/15 bg-black/30 p-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#ffd54a]">Food (Eat to Heal)</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                ["apples", "🍎 Apple (+1❤️)"],
                ["mushrooms", "🍄 Mushroom (+1❤️)"],
                ["fish", "🐟 Fish (+1.5❤️)"],
                ["cooked", "🍲 Meal (+3❤️)"],
              ] as const
            ).map(([key, label]) => {
              const count = prof ? prof[key] : 0;
              return (
                <button
                  key={key}
                  type="button"
                  data-testid={"p2-eat-" + key}
                  disabled={count <= 0}
                  onClick={() => eatFood(key)}
                  className={
                    "rounded-lg border px-3 py-1.5 text-xs font-bold " +
                    (count > 0
                      ? "border-[#ffd54a]/60 bg-[#ffd54a]/15 text-[#fff6dc] hover:bg-[#ffd54a]/30"
                      : "border-white/10 bg-white/5 text-white/35")
                  }
                >
                  {label} ×{count}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {tab === "items" ? (
        <div className="mt-3 rounded-xl border border-white/15 bg-black/30 p-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#3fe0c0]">Materials &amp; Pouch</div>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <span className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 font-bold text-amber-200">
              🪙 Coins: {prof?.coins ?? 0}
            </span>
            <span className="rounded-lg border border-sky-400/40 bg-sky-400/10 px-2.5 py-1 font-bold text-sky-200">
              🏹 Arrows: {prof?.arrows ?? 0} / {prof?.arrowsMax ?? 30}
            </span>
            <span className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1">
              🪵 Wood: {prof?.wood ?? 0}
            </span>
            <span className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1">
              🪨 Rocks: {prof?.rocks ?? 0}
            </span>
            {partEntries.map(([k, n]) => (
              <span key={"part-" + k} className="rounded-lg border border-purple-400/30 bg-purple-400/10 px-2.5 py-1">
                ✨ {k}: ×{n}
              </span>
            ))}
            {pantryEntries.map(([k, n]) => (
              <span key={"pan-" + k} className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1">
                🧺 {k}: ×{n}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function HalfDeathCard({ player }: { player: SplitPlayerId }) {
  const ui = splitCoop.ui[player];
  if (!ui.dead) return null;
  const box = halfViewportBox(player, splitCoop.layout);
  const name = player === "p1" ? useGame.getState().heroName || "Player 1" : splitCoop.p2Profile?.heroName || "Player 2";
  const secs = Math.max(1, Math.ceil(ui.respawnTimer));
  return (
    <div
      className="pointer-events-auto absolute z-40 flex flex-col items-center justify-center bg-black/80 px-4 text-center text-white"
      style={box}
      data-testid={"split-death-" + player}
    >
      <p className="font-display text-3xl font-black tracking-tight text-red-400">
        {name} FAINTED!
      </p>
      <p className="mt-1 text-sm text-white/80">
        Respawning in <span className="font-black text-[#ffd54a]">{secs}s</span>…
      </p>
      <button
        type="button"
        data-testid={"split-respawn-now-" + player}
        onClick={() => respawnSplitNow(player)}
        className="mt-3 rounded-xl bg-[#3fe0c0] px-4 py-2 text-sm font-black text-[#0c2a24] shadow hover:bg-[#5ff0d2]"
      >
        Respawn Now
      </button>
    </div>
  );
}

export function SplitCoopOverlay() {
  const [, bump] = useState(0);
  const [stack, setStack] = useState(() => typeof window !== "undefined" && pickLayout(window.innerWidth, window.innerHeight) === "stack");
  const [toast, setToast] = useState<string | null>(null);
  const p1Name = useGame((s) => s.heroName) || "Player 1";

  useEffect(() => subscribeSplit(() => bump((n) => n + 1)), []);

  useEffect(() => {
    const rs = () => setStack(pickLayout(window.innerWidth, window.innerHeight) === "stack");
    window.addEventListener("resize", rs);
    let hide = 0;
    const pad = () => {
      if (connectedPadCount() < 2) return;
      setToast(splitCoop.on ? "Player 2 controller ready!" : "Player 2 controller found! Turn on 2-Player Split Screen in Settings.");
      window.clearTimeout(hide);
      hide = window.setTimeout(() => setToast(null), 4500);
    };
    window.addEventListener("gamepadconnected", pad);
    return () => {
      window.removeEventListener("resize", rs);
      window.removeEventListener("gamepadconnected", pad);
      window.clearTimeout(hide);
    };
  }, []);

  // Keyboard shortcuts while 2P split screen is active: Backslash toggles P2 Backpack, 1-4 triggers Partner Emotes when close!
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!splitCoop.on) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.code === "Backslash" || e.code === "NumpadAdd") {
        e.preventDefault();
        setSplitBackpack("p2", !splitCoop.ui.p2.backpackOpen);
        return;
      }
      if (splitCoop.emoteNear && !splitCoop.emote) {
        const map: Record<string, PartnerEmoteId> = {
          Digit1: "hug",
          Digit2: "highfive",
          Digit3: "circle_dance",
          Digit4: "backflip_over",
        };
        const em = map[e.code];
        if (em) {
          e.preventDefault();
          triggerPartnerEmote(
            em,
            { x: live.x, y: live.y, z: live.z },
            { x: splitCoop.p2.x, y: splitCoop.p2.y, z: splitCoop.p2.z },
          );
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const on = splitCoop.on;
  if (!on && !toast) return null;

  const badge = "absolute rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide shadow";
  const p2Name = splitCoop.p2Profile?.heroName || "Player 2";
  const p2Hearts = Math.max(0, Math.ceil(splitCoop.ui.p2.hp / 4));
  const p2MaxHearts = Math.max(1, Math.ceil(splitCoop.ui.p2.maxHp / 4));

  const tag = splitCoop.tag;
  const p1It = isPlayerTagger(tag, "p1");
  const p2It = isPlayerTagger(tag, "p2");
  const p1FreezeSec = tagFreezeCountdown(tag, "p1");
  const p2FreezeSec = tagFreezeCountdown(tag, "p2");

  const runEmote = (id: PartnerEmoteId) => {
    triggerPartnerEmote(
      id,
      { x: live.x, y: live.y, z: live.z },
      { x: splitCoop.p2.x, y: splitCoop.p2.y, z: splitCoop.p2.z },
    );
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-[15] overflow-hidden" data-testid="split-coop-overlay">
      {/* Split-screen divider */}
      {on ? (
        stack ? (
          <div className="absolute top-1/2 right-0 left-0 h-[3px] -translate-y-1/2 bg-[#1a1410]/85 shadow-[0_0_0_1px_rgba(240,220,160,0.35)]" />
        ) : (
          <div className="absolute top-0 bottom-0 left-1/2 w-[3px] -translate-x-1/2 bg-[#1a1410]/85 shadow-[0_0_0_1px_rgba(240,220,160,0.35)]" />
        )
      ) : null}

      {/* P1 & P2 corner badges + P2 hearts + P2 Backpack button + Tag Mode toggle */}
      {on ? (
        <>
          <div className="absolute left-2 top-2 flex items-center gap-1.5">
            <span className="rounded-md bg-[#e8d48a]/90 px-2 py-0.5 text-[11px] font-black text-[#2a1e10] shadow">
              P1 · {p1Name}
            </span>
            {tag.active ? (
              <span
                data-testid="tag-badge-p1"
                className={
                  "rounded-md px-2 py-0.5 text-[11px] font-black shadow " +
                  (p1It ? "bg-red-600 text-white" : "bg-emerald-600/90 text-white")
                }
              >
                {p1It ? "🔴 IT!" : "💨 RUN!"}
              </span>
            ) : null}
          </div>

          <div
            className="pointer-events-auto absolute flex items-center gap-1.5"
            style={stack ? { left: 8, top: "calc(50% + 8px)" } : { left: "calc(50% + 8px)", top: 8 }}
          >
            <span className="rounded-md bg-[#3fe0c0]/90 px-2 py-0.5 text-[11px] font-black text-[#0c2a24] shadow">
              P2 · {p2Name}
            </span>
            <span className="rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-bold text-red-300 shadow" data-testid="p2-hearts">
              {"❤️".repeat(Math.min(5, p2Hearts))}
              {p2MaxHearts > 5 ? ` ${p2Hearts}/${p2MaxHearts}` : ""}
            </span>
            <button
              type="button"
              data-testid="p2-pack-toggle"
              onClick={() => setSplitBackpack("p2", !splitCoop.ui.p2.backpackOpen)}
              className="rounded-md border border-[#3fe0c0]/70 bg-[#0d2420]/85 px-2 py-0.5 text-[11px] font-bold text-[#3fe0c0] shadow hover:bg-[#143933]"
            >
              🎒 Pack
            </button>
            <span
              data-testid="p2-bomb-badge"
              className={
                "rounded-md px-2 py-0.5 text-[11px] font-bold shadow " +
                (splitCoop.p2Bomb.phase === "cooldown"
                  ? "bg-slate-800/85 text-cyan-200"
                  : splitCoop.p2Bomb.phase === "held" || splitCoop.p2Bomb.phase === "world"
                    ? "bg-cyan-500/90 text-[#062229]"
                    : "bg-[#0d2420]/85 text-cyan-300")
              }
            >
              {splitCoop.p2Bomb.phase === "cooldown"
                ? `💣 ${Math.max(0, Math.round((1 - splitCoop.p2Bomb.cool / BOMB_COOLDOWN) * 100))}%`
                : splitCoop.p2Bomb.phase === "held"
                  ? "💣 Throw!"
                  : splitCoop.p2Bomb.phase === "world"
                    ? "💣 Detonate!"
                    : "💣 Ready"}
            </span>
            {splitCoop.p2Profile?.hasBow ? (
              <span className="rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-bold text-sky-200 shadow" data-testid="p2-arrows">
                🏹 {splitCoop.p2Profile.arrows}
              </span>
            ) : null}
            {splitCoop.tether.active ? (
              <span
                data-testid="p2-tether-badge"
                className="animate-pulse rounded-md bg-[#3fe0c0]/90 px-2 py-0.5 text-[11px] font-black text-[#0c2a24] shadow"
              >
                🧲 Pulling to P1 · {Math.round(splitCoop.tether.dist)}m
              </span>
            ) : null}
            {tag.active ? (
              <span
                data-testid="tag-badge-p2"
                className={
                  "rounded-md px-2 py-0.5 text-[11px] font-black shadow " +
                  (p2It ? "bg-red-600 text-white" : "bg-emerald-600/90 text-white")
                }
              >
                {p2It ? "🔴 IT!" : "💨 RUN!"}
              </span>
            ) : null}
          </div>

          {/* Quick Tag Mode toggle pill on the right edge of the divider */}
          <button
            type="button"
            data-testid="tag-mode-toggle"
            onClick={() => {
              sfx.open();
              setTagMode(!tag.active, "p1");
            }}
            className={
              "pointer-events-auto absolute right-3 z-20 -translate-y-1/2 rounded-full border px-3 py-1 text-xs font-black shadow-lg transition " +
              (tag.active
                ? "border-red-300 bg-red-600 text-white hover:bg-red-500"
                : "border-[#e8d48a]/60 bg-[#1a1410]/90 text-[#f6f1e6] hover:bg-[#2c2118]")
            }
            style={{ top: "50%" }}
          >
            {tag.active ? "🔴 Tag Mode: ON" : "🏷️ Tag Mode"}
          </button>
        </>
      ) : null}

      {/* Interactive Partner Emote Wheel / Picker when standing close */}
      {on && splitCoop.emoteNear && !splitCoop.emote && !splitCoop.ui.p1.dead && !splitCoop.ui.p2.dead ? (
        <div
          data-testid="partner-emote-picker"
          className="pointer-events-auto absolute left-1/2 z-30 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-2xl border border-[#ffd54a]/70 bg-[#14100d]/92 px-2.5 py-1.5 shadow-2xl"
          style={{ top: "50%" }}
        >
          <span className="hidden text-[10px] font-black uppercase tracking-wider text-[#ffd54a] sm:inline">
            Emotes
          </span>
          {PARTNER_EMOTES.map((em, idx) => (
            <button
              key={em.id}
              type="button"
              data-testid={"partner-emote-" + em.id}
              onClick={() => runEmote(em.id)}
              className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-bold text-[#f6f1e6] transition hover:scale-105 hover:border-[#ffd54a] hover:bg-[#ffd54a]/20"
              title={em.label}
            >
              <span>{em.icon}</span>
              <span>{em.shortLabel}</span>
              <span className="text-[10px] text-white/50">{idx + 1}</span>
            </button>
          ))}
        </div>
      ) : null}

      {/* Active Partner Emote joyful banner */}
      {on && splitCoop.emote ? (
        <div
          data-testid="partner-emote-active"
          className="pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#ffd54a]/80 bg-[#1a1410]/90 px-4 py-1 text-xs font-black text-[#ffd54a] shadow-lg"
          style={{ top: "50%" }}
        >
          {partnerEmoteDef(splitCoop.emote.id).icon} {partnerEmoteDef(splitCoop.emote.id).label}!
        </div>
      ) : null}

      {/* Tag Mode 5-second freeze countdown strictly inside the frozen player's half */}
      {on && isPlayerTagFrozen(tag, "p1") ? (
        <div
          data-testid="tag-freeze-p1"
          className="pointer-events-none absolute z-30 flex items-center justify-center"
          style={halfViewportBox("p1", splitCoop.layout)}
        >
          <div className="rounded-2xl border-2 border-red-400 bg-black/75 px-6 py-3 text-center shadow-2xl">
            <div className="text-xs font-black uppercase tracking-widest text-red-400">TAGGED! YOU ARE IT!</div>
            <div className="font-display text-4xl font-black text-white">FROZEN · {p1FreezeSec}</div>
            <div className="text-xs text-white/75">Give {p2Name} a head start!</div>
          </div>
        </div>
      ) : null}
      {on && isPlayerTagFrozen(tag, "p2") ? (
        <div
          data-testid="tag-freeze-p2"
          className="pointer-events-none absolute z-30 flex items-center justify-center"
          style={halfViewportBox("p2", splitCoop.layout)}
        >
          <div className="rounded-2xl border-2 border-red-400 bg-black/75 px-6 py-3 text-center shadow-2xl">
            <div className="text-xs font-black uppercase tracking-widest text-red-400">TAGGED! YOU ARE IT!</div>
            <div className="font-display text-4xl font-black text-white">FROZEN · {p2FreezeSec}</div>
            <div className="text-xs text-white/75">Give {p1Name} a head start!</div>
          </div>
        </div>
      ) : null}

      {/* Independent P2 Backpack strictly in P2's bottom half */}
      {on && splitCoop.ui.p2.backpackOpen ? <P2BackpackPanel /> : null}

      {/* Independent per-half Death / Respawn screens */}
      {on ? <HalfDeathCard player="p1" /> : null}
      {on ? <HalfDeathCard player="p2" /> : null}

      {/* Compact P2 controls hint strip in bottom-right of P2's half */}
      {on && !splitCoop.ui.p2.backpackOpen && !splitCoop.ui.p2.dead ? (
        <div
          data-testid="p2-controls-hint"
          className="pointer-events-none absolute right-2 bottom-2 rounded-lg bg-black/55 px-2.5 py-1 text-[10px] font-semibold text-[#f6f1e6]/85 shadow"
        >
          {splitCoop.p2Pad !== null
            ? "P2 Pad: Stick Move · A Jump · X/B Sword · Y Bomb · LB/RS Shield · LS/RB Sprint · LT Roll · RT Bow"
            : "P2 Keys: Arrows Move · RShift Jump · . Sword · ; Bomb · , Shield · RCtrl/' Sprint · - Roll · = Bow · \\ Pack"}
        </div>
      ) : null}

      {toast ? (
        <div className={badge + " top-14 left-1/2 -translate-x-1/2 bg-black/65 px-3 py-1.5 text-sm font-semibold text-[#f6f1e6]"}>
          {toast}
        </div>
      ) : null}
    </div>
  );
}
