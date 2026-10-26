import { useEffect, useState } from "react";
import { useGame } from "../store";
import { WORLD_META, WORLD_ORDER } from "../content";
import { playTheme } from "../audio";

/**
 * Run 149 FINISHABLE: there was no ending. After the Crown Cave (vault) is cleared the hub shows this once:
 * a slow roll of the places you made safe, then "The End". Tap to skip; Continue goes back to the hub.
 * Shown once per file (quests.ending = 1).
 */
export function EndingCredits() {
  const cleared = useGame((s) => s.worldsCleared);
  const heroName = useGame((s) => s.heroName);
  const seen = useGame((s) => (s.quests?.ending ?? 0) >= 1);
  const [t, setT] = useState(0);
  const on = cleared.includes("vault") && !seen;
  useEffect(() => {
    if (!on) return;
    try {
      playTheme("ending");
    } catch {
      /* music is optional */
    }
    const id = window.setInterval(() => setT((v) => v + 1), 1000);
    return () => window.clearInterval(id);
  }, [on]);
  if (!on) return null;
  const places = WORLD_ORDER.filter((w) => cleared.includes(w)).map((w) => WORLD_META[w]?.name ?? w);
  const done = () => useGame.getState().setQuest("ending", 1);
  const lines = ["The Legend of Numera", ...places, `${heroName || "Hero"}, the Vale is safe.`, "The End"];
  const shown = Math.min(lines.length, 1 + Math.floor(t / 2));
  return (
    <div className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-black text-center" onClick={() => setT((v) => v + 40)}>
      <div className="space-y-3">
        {lines.slice(0, shown).map((l, i) => (
          <p
            key={i}
            className={i === 0 || i === lines.length - 1 ? "font-display text-4xl text-[#e8d48a] transition-opacity duration-1000" : "text-lg text-white/80 transition-opacity duration-1000"}
          >
            {l}
          </p>
        ))}
      </div>
      {shown >= lines.length ? (
        <button type="button" className="mt-10 rounded-lg border border-[#c9a24a] px-6 py-3 text-[#f4e6c0]" onClick={(e) => { e.stopPropagation(); done(); }}>
          Continue
        </button>
      ) : null}
    </div>
  );
}
