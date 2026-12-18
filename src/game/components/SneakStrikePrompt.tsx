import { useEffect, useState } from "react";
import { sneakPrompt, subscribeSneakPrompt, tapSneakStrike, type SneakFoe } from "../world3d/combatFeel557";

/**
 * NUM-96 SNEAK_STRIKE: shows "Hit X for Sneak Strike" when the hero is close to an unaware or sleeping enemy.
 * Works on keyboard (X or V), gamepad (X), and mobile/iPad (tap the prompt directly).
 */
export function SneakStrikePrompt() {
  const [target, setTarget] = useState<SneakFoe | null>(sneakPrompt);
  useEffect(() => subscribeSneakPrompt(() => setTarget(sneakPrompt())), []);
  if (!target) return null;
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-[10.8rem] z-30 flex justify-center"
      data-sneak-strike-prompt={target.id}
    >
      <button
        type="button"
        className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-amber-300/60 bg-black/70 py-1.5 pl-2 pr-4 text-sm font-bold tracking-wide text-white shadow-lg backdrop-blur-xs active:scale-95"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          tapSneakStrike();
        }}
        aria-label="Hit X for Sneak Strike"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-white text-xs font-black text-neutral-900 shadow-inner">
          X
        </span>
        <span>Hit X for Sneak Strike</span>
      </button>
    </div>
  );
}
