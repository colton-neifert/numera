// Run 157 PANTRY: the cook fire panel. Each raw food you carry gets a Cook button showing what it turns into and
// the hearts it will fill. Big touch targets; walking away from the fire closes it.
import { HeartGain } from "./Hud";
import { Button } from "@/components/ui/button";
import { sfx } from "../audio";
import { useGame } from "../store";
import { live } from "../world3d/live";
import { COOKS, COOK_ORDER, heartsLabel, PANTRY, type CookRaw } from "../pantry";
import { dishInfo } from "../kitchen106";
import { ING } from "../kitchen106";
import { ItemArt } from "./ItemArt";
import { MixBox } from "./MixBox";

const RAW_NAME = Object.fromEntries(COOK_ORDER.map((r) => [r, ING[r].name])) as Record<CookRaw, string>;

export function CookPanel({ onClose }: { onClose: () => void }) {
  const g = useGame();
  const have = Object.fromEntries(COOK_ORDER.map((r) => [r, r === "fish" ? g.fish ?? 0 : r === "apple" ? g.apples ?? 0 : r === "mushroom" ? g.mushrooms ?? 0 : g.pantry?.[r] ?? 0])) as Record<CookRaw, number>;
  const rows = COOK_ORDER.filter((r) => have[r] > 0);
  const cook = (r: CookRaw) => {
    const name = useGame.getState().cookFood(r);
    if (!name) return sfx.miss();
    sfx.cook(); // NUM-136: recorded cooking sizzle
    live.banner = `${name}! It's in your backpack.`;
    live.bannerMs = 2200;
  };
  return (
    <div className="pointer-events-auto sheet-lift absolute left-1/2 z-30 w-[min(92vw,24rem)] -translate-x-1/2" aria-label="Cook fire">
      <div className="panel rounded-xl px-4 py-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] tracking-[0.16em] text-[#e8d48a] uppercase">Cook fire</p>
          <button type="button" className="rounded px-2 text-sm text-[#d8c8a8]" onClick={onClose} aria-label="Close cook fire">
            ✕
          </button>
        </div>
        <p className="mt-1 text-sm text-muted">{rows.length ? "Cooked food fills more hearts." : "Nothing to cook. Find fish, apples, berries, mushrooms, pumpkins or other wild foods."}</p>
        <div className="mt-3 flex flex-col gap-2">
          {rows.map((r) => {
            const c = COOKS[r];
            const outName = c.to === "cooked" ? c.name : PANTRY[c.to].name;
            return (
              <Button key={r} size="sm" variant="outline" className="h-12 justify-start gap-2" onClick={() => cook(r)} aria-label={`Cook ${RAW_NAME[r]}`}>
                <ItemArt id={r} className="h-9 w-9" />
                <span className="flex-1 text-left">
                  {RAW_NAME[r]} ×{have[r]} → {outName}
                </span>
                <span className="font-bold text-[#ff8a9a]"><HeartGain hp={c.hp} size={13} /></span>
                {(dishInfo(c.to)?.yellow ?? 0) > 0 ? <span className="text-xs font-bold text-[#ffd23a]">+{dishInfo(c.to)!.yellow} yellow</span> : null}
                {(dishInfo(c.to)?.speedS ?? 0) > 0 ? <span className="text-xs font-bold text-[#7cf0b0]">speedy 5:00</span> : null}
              </Button>
            );
          })}
          {rows.length >= 1 ? <MixBox cooked /> : null}
          {rows.some((r) => have[r] >= 2) ? <p className="text-xs text-[#d8c8a8]">Tip: cook 2 or more of the same food together in the mix to get double, triple... hearts!</p> : null}
          <Button size="sm" variant="ghost" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
