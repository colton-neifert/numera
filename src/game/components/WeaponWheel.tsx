/** Hold RB (LB is sprint since run 294) to open a C-item wheel; release or press A to use the highlighted item. */
import { useEffect, useState } from "react";
import { type CItem } from "../cButtons";
import { wheelEntries, pickWheelEntry, type WheelEntry } from "../wheelEntries";
import { useGame } from "../store";
import { getWheelHover, isWheelOpen, setWheelHover, setWheelOpen, subscribePad } from "../padState";
import { HudIcon } from "./ItemArt";
import { XboxGlyph } from "./XboxGlyph";


const NAME: Record<CItem, string> = {
  axe: "Axe",
  bow: "Bow",
  sling: "Sling",
  boom: "Boomerang",
  bomb: "Bombs",
  pole: "Rod",
  bottle: "Bottle",
  ocarina: "Flute",
  hook: "Grapple Hook",
  fire: "Fire Ring",
  freeze: "Time Freezer",
  grow: "Grow",
  light: "Light",
  dash: "Dash",
  spark: "Spark jump",
};
export function WeaponWheel() {
  const g = useGame();
  const [, bump] = useState(0);
  useEffect(() => subscribePad(() => bump((n) => n + 1)), []);
  if (!isWheelOpen()) return null;
  // Run 503 HERO_GEAR: C items, then weapons to swap to
  const filled: WheelEntry[] = wheelEntries(g);
  const label = (e: WheelEntry) => (e.k === "c" ? NAME[e.it] : e.name);
  const hover = filled.length ? getWheelHover() % filled.length : 0;
  return (
    <div
      className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center bg-black/35"
      data-pad-ui="wheel"
    >
      <div className="relative size-64">
        {filled.length === 0 ? (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-[#f6f1e6]">No items yet</p>
        ) : (
          filled.map((row, n) => {
            const ang = (n / filled.length) * Math.PI * 2 - Math.PI / 2;
            const x = Math.cos(ang) * 86;
            const y = Math.sin(ang) * 86;
            const on = n === hover;
            return (
              <button
                key={row.k === "c" ? "c" + row.i : row.kind + (row.id ?? "hero")}
                type="button"
                data-pad-focus="1"
                className={`pointer-events-auto absolute flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-0 text-2xl shadow-lg ${
                  on ? "scale-110 bg-[#ffd968] ring-2 ring-white" : "bg-[#e89a1c]"
                }`}
                onClick={() => {
                  pickWheelEntry(row);
                  setWheelOpen(false);
                }}
                onPointerEnter={() => setWheelHover(n)}
                aria-label={label(row)}
                style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)`, ...(row.k === "weapon" && row.tint ? { boxShadow: "0 0 0 3px " + row.tint } : {}) }}
              >
                <HudIcon id={row.k === "c" ? row.it : row.icon} className="size-[70%]" />
              </button>
            );
          })
        )}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center text-[#f6f1e6]">
          <p className="font-display text-lg">{filled[hover] ? label(filled[hover]!) : "Items"}</p>
          <p className="mt-1 flex items-center justify-center gap-1 text-xs text-[#c8b090]">
            <XboxGlyph name="A" /> use · <XboxGlyph name="B" /> close
          </p>
        </div>
      </div>
    </div>
  );
}
