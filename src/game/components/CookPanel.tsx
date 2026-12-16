// Run 157 PANTRY: the cook fire panel. Each raw food you carry gets a Cook button showing what it turns into and
// the hearts it will fill. Big touch targets; walking away from the fire closes it.
import { HeartGain } from "./Hud";
import { Button } from "@/components/ui/button";
import { sfx } from "../audio";
import { useGame } from "../store";
import { live } from "../world3d/live";
import { COOKS, RAW_ORDER, heartsLabel, PANTRY, type RawFood } from "../pantry";
import { ItemArt } from "./ItemArt";
import { MixBox } from "./MixBox";

const RAW_NAME: Record<RawFood, string> = { fish: "Fish", apple: "Apple", mushroom: "Heart Mushroom", banana: "Banana", flower: "Sweet Flower", meat: "Raw Meat", egg: "Egg" };

export function CookPanel({ onClose }: { onClose: () => void }) {
  const g = useGame();
  const have: Record<RawFood, number> = {
    fish: g.fish ?? 0,
    apple: g.apples ?? 0,
    mushroom: g.mushrooms ?? 0,
    banana: g.pantry?.banana ?? 0,
    flower: g.pantry?.flower ?? 0,
    meat: g.pantry?.meat ?? 0,
    egg: g.pantry?.egg ?? 0,
  };
  const rows = RAW_ORDER.filter((r) => have[r] > 0);
  const cook = (r: RawFood) => {
    const name = useGame.getState().cookFood(r);
    if (!name) return sfx.miss();
    sfx.sizzle();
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
        <p className="mt-1 text-sm text-muted">{rows.length ? "Cooked food fills more hearts." : "Nothing to cook. Find fish, apples, bananas, flowers, heart mushrooms or meat."}</p>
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
              </Button>
            );
          })}
          {rows.length >= 2 || rows.some((r) => have[r] >= 2) ? <MixBox cooked /> : null}
          <Button size="sm" variant="ghost" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
