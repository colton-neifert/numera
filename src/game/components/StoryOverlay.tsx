/**
 * Run 420 CUTSCENES: the words for a story cutscene. Tall letterbox bars, a wood-and-gold dialogue box with the
 * speaker's gold name plate and a typewriter line, a region/power title card, and black fades.
 * Tap the box (or A / Space / Enter) to read on; Skip (or Start / Escape) ends the whole cutscene.
 */
import { useEffect, useRef, useState } from "react";
import { live } from "../world3d/live";
import { storyTap, storyView } from "../world3d/StoryCine";
import { friendCineTap, friendCineView } from "../world3d/bestFriendState";
import { speakerName } from "../world3d/storyCines";
import { useGame } from "../store";
import { StoryPlates } from "./StoryPlates";

type View = NonNullable<ReturnType<typeof storyView>>;

export function StoryOverlay() {
  const [v, setV] = useState<View | null>(null);
  const heroName = useGame((s) => s.heroName);
  const padPrev = useRef<boolean[]>([]);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      setV(storyView() ?? friendCineView());
      // Controller: A reads on, Start skips (edge-triggered).
      const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of pads) {
        if (!p) continue;
        const a = Boolean(p.buttons[0]?.pressed), st = Boolean(p.buttons[9]?.pressed);
        if (a && !padPrev.current[0]) { if (live.cine?.kind === "friend") friendCineTap(); else storyTap(); }
        if (st && !padPrev.current[9] && live.cine && live.cine.t > 0.4) live.cine.skip = true;
        padPrev.current[0] = a;
        padPrev.current[9] = st;
        break;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    const key = (e: KeyboardEvent) => {
      if (live.cine?.kind !== "story" && live.cine?.kind !== "friend") return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        (live.cine.kind === "friend" ? friendCineTap() : storyTap());
      } else if (e.key === "Escape" && live.cine.t > 0.4) {
        e.preventDefault();
        live.cine.skip = true;
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("keydown", key);
    };
  }, []);
  if (!v) return null;
  const bar = `${(v.bars * 11).toFixed(2)}%`;
  const who = speakerName(v.who, heroName ?? "");
  const shown = v.text.slice(0, v.chars);
  const narr = !who;
  return (
    <div className="story-ov pointer-events-none absolute inset-0 z-[41]" data-story={v.id}>
      {/* NUM-56: drawn storybook plates while a villager tells a story, dissolving back into the live 3D scene. */}
      <StoryPlates book={v.book} />
      <div className="absolute inset-x-0 top-0 bg-black" style={{ height: bar }} />
      <div className="absolute inset-x-0 bottom-0 bg-black" style={{ height: bar }} />
      {v.fade > 0.01 ? <div className="absolute inset-0 bg-black" style={{ opacity: v.fade }} /> : null}
      {v.title && v.titleK > 0.01 ? (
        <div className="absolute inset-x-0 top-[15%] text-center" style={{ opacity: v.titleK }}>
          <div className="story-title inline-block px-10 py-4">
            <p className="text-[12px] tracking-[0.3em] text-[#e8c860] uppercase">{v.title.kicker}</p>
            <p className="font-display mt-1 text-4xl text-[#fff6dc] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{v.title.name}</p>
          </div>
        </div>
      ) : null}
      {v.text ? (
        <button
          type="button"
          className="story-box pointer-events-auto absolute bottom-[12.5%] left-1/2 w-[min(92%,46rem)] -translate-x-1/2 text-left"
          aria-label="Next"
          onClick={() => (live.cine?.kind === "friend" ? friendCineTap() : storyTap())}
        >
          {who ? <span className="story-name">{who}</span> : null}
          <span className={`story-line ${narr ? "story-narr" : ""}`}>
            {shown}
            <span className="opacity-0">{v.text.slice(v.chars)}</span>
          </span>
          {v.chars >= v.text.length ? <span className="story-next">▼</span> : null}
          <span className="story-dots" aria-hidden>
            {Array.from({ length: v.shots }, (_, i) => (
              <i key={i} className={i <= v.shot ? "on" : ""} />
            ))}
          </span>
        </button>
      ) : null}
    </div>
  );
}
