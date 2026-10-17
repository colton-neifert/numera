/**
 * OoT-style item buttons (Run 20): green B = the blade in hand, blue A = the action/ride state, three yellow C
 * buttons = the selected item (with its count), shield and flute. A small key badge shows the dungeon's small keys
 * (always inside a temple, elsewhere only when you hold one) and carrots join the cluster while riding. Hearts stay
 * in the panel directly above, so the cluster never repeats them. Compact: 2.5 rem buttons, one short row.
 */
import { useEffect, useState } from "react";
import { actionLabel } from "../actionLabel";

/** The A button names the action F/E would perform right now (Brief 8); polled, cheap. */
function useActionLabel() {
  const [a, setA] = useState("");
  useEffect(() => {
    const t = window.setInterval(() => setA(actionLabel()), 150);
    return () => window.clearInterval(t);
  }, []);
  return a;
}

type Props = {
  holding: string;
  hasSword: boolean;
  hasShield: boolean;
  hasOcarina: boolean;
  count: { n: number; max: number } | null;
  keys: number;
  inDungeon: boolean;
  riding: boolean;
  carrots: number;
  tired: boolean;
  hp: number;
  maxHp: number;
  pad: boolean;
};

const ICON: Record<string, string> = {
  sword: "🗡️",
  axe: "🪓",
  axes: "🪓",
  bow: "🏹",
  sling: "🌰",
  boom: "🪃",
  bomb: "💣",
  shield: "🛡️",
  pole: "🎣",
  none: "",
};
const NAME: Record<string, string> = { sword: "Sword", axe: "Axe", axes: "Axe", bow: "Bow", sling: "Sling", boom: "Boomerang", bomb: "Bombs", shield: "Shield", pole: "Rod", none: "Empty" };

function Btn({ color, icon, label, sub, keyName, dim, size = "md" }: { color: "green" | "blue" | "yellow"; icon: string; label: string; sub?: string; keyName?: string; dim?: boolean; size?: "md" | "lg" }) {
  const ring = color === "green" ? "bg-[#2f8a3a] border-[#9fe0a0]" : color === "blue" ? "bg-[#2a5fb0] border-[#a8c8ff]" : "bg-[#e0b62a] border-[#fff0a0]";
  const s = size === "lg" ? "size-11" : "size-9";
  return (
    <div className="relative flex flex-col items-center" title={label} aria-label={label} data-cbtn={label}>
      <div className={`${s} ${ring} ${dim ? "opacity-40" : ""} flex items-center justify-center rounded-full border-2 text-lg leading-none shadow-[0_2px_4px_rgba(0,0,0,0.55)]`}>
        <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">{icon}</span>
      </div>
      {sub ? <span className="absolute -bottom-1.5 rounded bg-[#120e0a]/90 px-1 text-[11px] leading-tight font-semibold tabular text-[#f6f1e6]">{sub}</span> : null}
      {keyName ? <span className="absolute -top-1 -left-1 rounded bg-[#120e0a]/85 px-1 text-[11px] leading-tight font-semibold text-[#e8d48a]">{keyName}</span> : null}
    </div>
  );
}

export function ItemCluster(p: Props) {
  const blade = p.holding === "axe" || p.holding === "axes" ? "axe" : "sword";
  const sel = p.holding === "sword" || p.holding === "shield" || p.holding === "none" ? null : p.holding;
  const low = p.hp <= Math.max(1, p.maxHp * 0.25);
  const act = useActionLabel();
  return (
    <div className="item-cluster pointer-events-none flex items-end gap-1.5 rounded-xl bg-[#120e0a]/45 px-2 pt-1.5 pb-2" data-testid="item-cluster">
      <Btn color="green" size="lg" icon={p.hasSword || blade === "axe" ? ICON[blade]! : ""} label={`B · ${p.hasSword || blade === "axe" ? NAME[blade] : "No blade"}`} keyName={p.pad ? undefined : "V"} dim={!p.hasSword && blade !== "axe"} />
      <div className="relative flex flex-col items-center">
        <Btn color="blue" size="lg" icon={p.riding && !act ? "🐎" : low && !act ? "❤️" : "A"} label={act ? `A · ${act}` : p.riding ? "A · Riding" : low ? "A · Low health" : "A · Action"} sub={low && !act ? `${Math.ceil(p.hp)}/${p.maxHp}` : undefined} keyName={p.pad || !act ? undefined : "F"} dim={!act && !p.riding && !low} />
        {/* Run 55: on iPad the big touch A button already says it; one prompt, not two. */}
        {act && !p.pad ? (
          <span key={act} data-testid="a-action" className="a-pop absolute -top-6 rounded-md border border-[#a8c8ff] bg-[#2a5fb0] px-2 text-[13px] leading-tight font-bold whitespace-nowrap text-white shadow-[0_1px_3px_rgba(0,0,0,0.6)]">
            {act}
          </span>
        ) : null}
      </div>
      <div className="flex gap-1">
        {/* Run 55: on iPad the empty item slot is hidden (touch space is tight; desktop keeps it as the C anchor). */}
        {sel || !p.pad ? <Btn color="yellow" icon={sel ? ICON[sel] ?? "•" : ""} label={`C · ${sel ? NAME[sel] ?? sel : "No item"}`} sub={p.count ? `${p.count.n}` : undefined} dim={!sel} /> : null}
        {/* Run 55: contextual HUD. Shield and flute buttons appear once you own them (an empty, dimmed slot for a
            thing you haven't found just took space; pressing its key still says "No shield yet."). */}
        {p.hasShield ? <Btn color="yellow" icon={ICON.shield!} label="C · Shield" keyName={p.pad ? undefined : "R"} /> : null}
        {p.hasOcarina ? <Btn color="yellow" icon="🎵" label="C · Flute" keyName={p.pad ? undefined : "O"} /> : null}
      </div>
      {p.riding ? (
        <div className="flex flex-col items-center" aria-label={`Carrots ${p.carrots} of 6`} data-cbtn="carrots">
          <span className={`text-lg leading-none ${p.tired ? "opacity-40" : ""}`}>🥕</span>
          <span className="text-xs font-semibold tabular text-[#f6c070]">{p.carrots}/6</span>
        </div>
      ) : null}
      {p.inDungeon || p.keys > 0 ? (
        <div className="flex flex-col items-center" aria-label={`Small keys ${p.keys}`} data-cbtn="keys">
          <span className="text-lg leading-none">🗝️</span>
          <span className="text-xs font-semibold tabular text-[#e8d48a]">×{p.keys}</span>
        </div>
      ) : null}
    </div>
  );
}
