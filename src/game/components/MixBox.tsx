// Run 157 MIXES: pick two or more foods (one of each tap) and make a mixed dish. Used in the backpack (raw mix)
// and at the cook fire (cooked mix, fills more). Shows the dish picture and its hearts as heart icons.
import { useState } from "react";
import { sfx } from "../audio";
import { useGame } from "../store";
import { live } from "../world3d/live";
import { MIX_ORDER, PANTRY, type DishIng } from "../pantry";
import { ING, dishInfo } from "../kitchen106";
import { planDish } from "../kitchen106";
import { ItemArt } from "./ItemArt";
import { HeartGain } from "./Hud";

const RAW_NAME = Object.fromEntries(MIX_ORDER.map((r) => [r, ING[r].name])) as Record<DishIng, string>;

export function MixBox({ cooked, onMade }: { cooked: boolean; onMade?: (name: string) => void }) {
  const g = useGame();
  const [picked, setPicked] = useState<DishIng[]>([]);
  const have = Object.fromEntries(MIX_ORDER.map((r) => [r, r === "fish" ? g.fish ?? 0 : r === "apple" ? g.apples ?? 0 : r === "mushroom" ? g.mushrooms ?? 0 : g.pantry?.[r] ?? 0])) as Record<DishIng, number>;
  const left = (r: DishIng) => have[r] - picked.filter((x) => x === r).length;
  const plan = planDish(picked, cooked);
  const make = () => {
    const name = useGame.getState().mixFoods(picked, cooked);
    if (!name) return sfx.miss();
    if (cooked) sfx.cook(); // NUM-136
    else sfx.pick();
    setPicked([]);
    live.banner = `${name}! It's in your backpack.`;
    live.bannerMs = 2400;
    onMade?.(name);
  };
  const rows = MIX_ORDER.filter((r) => have[r] > 0);
  if (rows.length === 0 && picked.length === 0) return <p className="text-sm text-[#d8c8a8]">Find a few foods to mix.</p>;
  return (
    <div className="rounded-lg border border-[#6a5030] bg-[#1c140e] p-2" aria-label={cooked ? "Cook a mix" : "Mix foods"}>
      <p className="text-xs tracking-[0.12em] text-[#e8d48a] uppercase">{cooked ? "Cook a mix" : "Mix foods"} · tap 2 or more</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {rows.map((r) => (
          <button
            key={r}
            type="button"
            aria-label={`Add ${RAW_NAME[r]}`}
            disabled={left(r) <= 0}
            className="relative h-12 w-12 rounded-md border border-[#c9a227] disabled:opacity-40"
            onClick={() => { sfx.select(); setPicked((p) => (p.length < 4 ? [...p, r] : p)); }}
          >
            <ItemArt id={r} className="h-full w-full" />
            <span className="absolute right-0.5 bottom-0 text-[10px] font-bold text-white" style={{ textShadow: "0 1px 2px #000" }}>{left(r)}</span>
          </button>
        ))}
      </div>
      <div className="mt-2 flex min-h-12 items-center gap-2">
        {picked.map((r, i) => (
          <button key={i} type="button" aria-label={`Take out ${RAW_NAME[r]}`} className="h-8 w-8" onClick={() => setPicked((p) => p.filter((_, k) => k !== i))}>
            <ItemArt id={r} className="h-full w-full" />
          </button>
        ))}
        {plan ? (
          <>
            <span className="text-[#e8d48a]">→</span>
            <ItemArt id={plan.id} className="h-10 w-10" />
            <span className="flex-1 text-sm text-[#f6f1e6]">{plan.name}</span>
            <span className="text-[#ff8a9a]"><HeartGain hp={plan.hp} size={13} /></span>
            {plan.yellow > 0 ? <span className="text-xs font-bold text-[#ffd23a]" aria-label={plan.yellow + " yellow bonus hearts"}>+{plan.yellow} yellow</span> : null}
            {plan.speedS > 0 ? <span className="text-xs font-bold text-[#7cf0b0]" aria-label="Speedy feet for 5 minutes">speedy 5:00</span> : null}
          </>
        ) : (
          <span className="text-xs text-[#d8c8a8]">{picked.length ? "Add one more." : ""}</span>
        )}
      </div>
      <div className="mt-1 flex gap-2">
        <button type="button" disabled={!plan} className="min-h-11 flex-1 rounded-lg border-2 border-[#c9a227] bg-[#c9a227] px-3 text-sm font-semibold text-[#1a1410] disabled:opacity-40" onClick={make}>
          {cooked ? "Cook mix" : "Mix"}
        </button>
        {picked.length ? (
          <button type="button" className="min-h-11 rounded-lg border border-[#c9a227] px-3 text-sm text-[#e8d48a]" onClick={() => setPicked([])}>
            Clear
          </button>
        ) : null}
      </div>
    </div>
  );
}
