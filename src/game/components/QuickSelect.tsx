/**
 * NUM-54 D-PAD QUICK-SELECT overlay: dim + blur over the paused world, a row of squares starting at the screen centre
 * and going right (it slides left as the highlight moves right). Original art (ItemIcon, the Backpack pictures), iPad-safe: one CSS blur.
 */
import { useEffect, useState } from "react";
import { quickSel, subscribeQuick, type QuickCat } from "../quickSelect";
import { ItemIcon } from "./ItemArt";

const TITLE: Record<QuickCat, string> = { melee: "Weapons", shield: "Shields", arrow: "Arrows", bow: "Bows" };
const SQ = 72;
const GAP = 12;

export function QuickSelect() {
  const [, bump] = useState(0);
  useEffect(() => subscribeQuick(() => bump((n) => n + 1)), []);
  if (!quickSel.open || !quickSel.cat) return null;
  const list = quickSel.list;
  const hover = quickSel.hover;
  const cur = list[hover];
  const step = SQ + GAP;
  return (
    <div
      className="pointer-events-none fixed inset-0 z-[82]"
      data-testid="quick-select"
      data-quick-cat={quickSel.cat}
      data-quick-hover={hover}
      style={{ background: "rgba(8,10,16,0.42)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}
    >
      <div className="absolute left-1/2 -translate-x-1/2 text-center" style={{ top: "calc(50% - 92px)" }}>
        <p className="font-display text-lg text-[#f6f1e6] drop-shadow">{TITLE[quickSel.cat]}</p>
      </div>
      <div className="absolute top-1/2 left-1/2 h-0 w-0">
        {list.length === 0 ? (
          <p className="absolute -translate-y-1/2 whitespace-nowrap text-sm text-[#f6f1e6]" style={{ left: 0 }}>
            Nothing here yet
          </p>
        ) : (
          <div
            className="absolute"
            style={{ top: -SQ / 2, left: 0, transform: `translateX(${-hover * step}px)`, transition: "transform 120ms ease-out" }}
          >
            {list.map((e, n) => {
              const on = n === hover;
              return (
                <div
                  key={e.key}
                  data-quick-item={e.key}
                  className="absolute flex items-center justify-center rounded-xl"
                  style={{
                    left: n * step,
                    top: 0,
                    width: SQ,
                    height: SQ,
                    background: on ? "rgba(255,236,170,0.95)" : "rgba(30,26,22,0.78)",
                    border: on ? "3px solid #fff" : e.equipped ? "3px solid #9fd8ff" : "2px solid rgba(230,220,190,0.55)",
                    boxShadow: e.tint ? `0 0 0 3px ${e.tint}, 0 3px 10px rgba(0,0,0,0.45)` : "0 3px 10px rgba(0,0,0,0.45)",
                    transform: on ? "scale(1.12)" : "scale(1)",
                    transition: "transform 120ms ease-out",
                  }}
                >
                  <ItemIcon id={e.icon} className="size-[84%]" />
                  {e.count != null ? (
                    <span className="absolute right-1 bottom-0.5 text-xs font-bold text-[#fff6dc] drop-shadow">{e.count}</span>
                  ) : null}
                  {e.equipped ? <span className="absolute top-0.5 left-1 text-[10px] font-bold text-[#2a6fa8]">E</span> : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {cur ? (
        <p className="absolute left-1/2 -translate-x-1/2 text-center font-display text-base text-[#fff6dc] drop-shadow" style={{ top: "calc(50% + 52px)" }}>
          {cur.name}
        </p>
      ) : null}
    </div>
  );
}
