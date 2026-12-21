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
  type PartnerEmoteId,
  type SplitPlayerId,
} from "../world3d/partnerTagRules";
import { live } from "../world3d/live";
import { useGame } from "../store";
import { sfx } from "../audio";
import { updateP2SaveSlot } from "../saves";

function P2BackpackPanel() {
  const [, bump] = useState(0);
  const prof = splitCoop.p2Profile;
  const ui = splitCoop.ui.p2;
  const box = halfViewportBox("p2", splitCoop.layout);

  const eatFood = (kind: "apples" | "mushrooms" | "fish" | "cooked", heal: number) => {
    if (!prof || prof[kind] <= 0) return;
    prof[kind] = Math.max(0, prof[kind] - 1);
    const nextHp = Math.min(ui.maxHp, ui.hp + heal);
    splitCoop.ui = { ...splitCoop.ui, p2: { ...ui, hp: nextHp } };
    prof.hp = nextHp;
    updateP2SaveSlot(prof.slotIndex, { [kind]: prof[kind], hp: nextHp });
    try { sfx.munch(); } catch { /* ignore */ }
    notifySplit();
    bump((n) => n + 1);
  };

  return (
    <div
      className="pointer-events-auto absolute z-40 flex flex-col overflow-y-auto border-t-2 border-[#3fe0c0]/70 bg-[#071316]/90 px-4 py-3 text-[#f3ecdc]"
      style={box}
      data-testid="backpack-p2"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2">
        <div className="flex items-center gap-2">
          <span className="rounded bg-[#3fe0c0] px-1.5 py-0.5 text-[11px] font-black text-[#0c2a24]">P2</span>
          <span className="font-display text-lg font-bold text-[#3fe0c0]">
            {prof ? prof.heroName + "’s Backpack" : "Player 2 Backpack"}
          </span>
          <span className="ml-2 text-xs text-white/75">
            ❤️ {Math.ceil(ui.hp / 4)} / {Math.ceil(ui.maxHp / 4)}
          </span>
          {prof ? <span className="text-xs text-amber-300">🪙 {prof.coins}</span> : null}
        </div>
        <button
          type="button"
          data-testid="p2-pack-close"
          onClick={() => setSplitBackpack("p2", false)}
          className="rounded-lg border border-white/25 bg-white/10 px-3 py-1 text-xs font-bold text-white hover:bg-white/20"
        >
          Close (\)
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-white/15 bg-black/30 p-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#3fe0c0]">Gear</div>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <span className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1">⚔️ {prof?.hasSword !== false ? "Sword Ready" : "No Sword"}</span>
            {prof?.hasShield ? <span className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1">🛡️ Shield</span> : null}
            {prof?.hasBow ? <span className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1">🏹 Bow</span> : null}
            {prof?.hasAxe ? <span className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1">🪓 Axe</span> : null}
          </div>
          <p className="mt-2 text-[11px] text-white/60">Player 1 keeps playing in the top half while your backpack is open.</p>
        </div>

        <div className="rounded-xl border border-white/15 bg-black/30 p-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#ffd54a]">Food (Eat to Heal)</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                ["apples", "🍎 Apple", 4],
                ["mushrooms", "🍄 Mushroom", 4],
                ["fish", "🐟 Fish", 6],
                ["cooked", "🍲 Meal", 12],
              ] as const
            ).map(([key, label, heal]) => {
              const count = prof ? prof[key] : 0;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={count <= 0}
                  onClick={() => eatFood(key, heal)}
                  className={
                    "rounded-lg border px-2.5 py-1.5 text-xs font-bold " +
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
      </div>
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

      {toast ? (
        <div className={badge + " top-14 left-1/2 -translate-x-1/2 bg-black/65 px-3 py-1.5 text-sm font-semibold text-[#f6f1e6]"}>
          {toast}
        </div>
      ) : null}
    </div>
  );
}
