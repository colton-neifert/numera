import { useEffect, useRef, useState } from "react";
import { useGame } from "../store";
import { sfx } from "../audio";
import { live } from "../world3d/live";
import { mayReveal, placeAt, placeKey } from "../world3d/island/placeNames";

/**
 * Run 384 PLACE_NAMES. The first time you walk into one of the big named regions, its name appears at the top of the
 * screen in glowing, lace-patterned white letters: first a bright blur, then each letter sharpens into place (a soft
 * bell rings), it holds a moment and fades. Rare on purpose: once per region ever, at most one per PLACE_COOLDOWN_S,
 * never in houses, caves, talks, fights or while another banner is up. One small DOM node, CSS-only animation, top
 * centre, pointer-events none, so it never touches the iPad's thumb controls.
 */
export const PLACE_EVENT = "numera:place-reveal";
/** Shown for this long in total (ms): blur-in and sharpen about 2.1 s, hold, fade. */
const TOTAL_MS = 6200;

/** Ask the overlay to play a name right now (used by the poller below and by the shot script). */
export function showPlaceReveal(name: string) {
  window.dispatchEvent(new CustomEvent(PLACE_EVENT, { detail: { name } }));
}

const CSS = `
.pr-wrap{position:absolute;left:0;right:0;top:15%;display:flex;flex-direction:column;align-items:center;gap:.8rem;pointer-events:none;z-index:45;animation:pr-fade ${TOTAL_MS}ms ease-in-out both}
.pr-word{display:flex;justify-content:center;font-family:inherit;font-weight:700;font-size:clamp(2.6rem,7.6vw,4.6rem);line-height:1;letter-spacing:.08em;padding:0 1rem}
.pr-ch{display:inline-block;color:transparent;
 background-color:#fff;
 background-image:repeating-linear-gradient(45deg,rgba(150,185,235,.0) 0 3px,rgba(175,205,245,.36) 3px 4.5px),repeating-linear-gradient(-45deg,rgba(255,255,255,0) 0 3px,rgba(150,185,235,.22) 3px 4.5px),linear-gradient(180deg,#fff 0%,#f3f8ff 55%,#cfe0fb 100%);
 -webkit-background-clip:text;background-clip:text;
 animation:pr-ch 2300ms cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(var(--i) * 70ms)}
.pr-sp{width:.4em}
.pr-rule{display:flex;align-items:center;justify-content:center;width:min(78vw,26rem);animation:pr-rule 1700ms ease-out both;transform-origin:center}
.pr-rule svg{width:100%;height:18px;overflow:visible;filter:drop-shadow(0 0 5px rgba(255,255,255,.95))}
@keyframes pr-ch{
 0%{filter:blur(26px) brightness(2.6) drop-shadow(0 0 22px #fff);opacity:0;transform:scale(1.55) translateY(4px)}
 18%{opacity:1}
 55%{filter:blur(9px) brightness(1.7) drop-shadow(0 0 16px #fff);transform:scale(1.18)}
 100%{filter:blur(0) brightness(1) drop-shadow(0 0 9px rgba(255,255,255,.95)) drop-shadow(0 0 24px rgba(255,255,255,.5)) drop-shadow(0 2px 6px rgba(15,25,60,.75));opacity:1;transform:scale(1) translateY(0)}}
@keyframes pr-rule{0%{opacity:0;transform:scaleX(.15)}100%{opacity:1;transform:scaleX(1)}}
@keyframes pr-fade{0%,78%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.pr-ch{animation-duration:900ms}}
`;

/** An original ornamental rule: a long line with leaf curls at both ends and a diamond with two dots in the middle. */
function Rule({ flip }: { flip?: boolean }) {
  return (
    <div className="pr-rule" style={flip ? { transform: "scaleY(-1)" } : undefined}>
      <svg viewBox="0 0 400 18" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round">
        <path d="M6 9 C 20 1, 34 1, 44 9 C 34 17, 22 15, 20 9" />
        <path d="M52 9 H 172" />
        <path d="M394 9 C 380 1, 366 1, 356 9 C 366 17, 378 15, 380 9" />
        <path d="M348 9 H 228" />
        <path d="M200 1.5 L 210 9 L 200 16.5 L 190 9 Z" fill="#fff" />
        <circle cx="178" cy="9" r="2.2" fill="#fff" />
        <circle cx="222" cy="9" r="2.2" fill="#fff" />
      </svg>
    </div>
  );
}

export function PlaceReveal() {
  const [shown, setShown] = useState<{ name: string; n: number } | null>(null);
  const t = useRef<number | undefined>(undefined);
  const opened = useRef(typeof performance !== "undefined" ? performance.now() : 0);
  const lastAt = useRef(-1e9);

  const play = (name: string) => {
    lastAt.current = performance.now();
    sfx.placeReveal();
    setShown((s) => ({ name, n: (s?.n ?? 0) + 1 }));
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setShown(null), TOTAL_MS);
  };

  useEffect(() => {
    const on = (e: Event) => play(String((e as CustomEvent).detail?.name ?? ""));
    window.addEventListener(PLACE_EVENT, on);
    return () => {
      window.removeEventListener(PLACE_EVENT, on);
      window.clearTimeout(t.current);
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      const g = useGame.getState();
      const busy = live.house || live.talking || live.paused || live.cine || live.rookFight || live.bossMax > 0 || live.banner || (live.realm && live.realm !== "surface");
      if (busy || g.currentWorld !== "meadow") return;
      const now = performance.now();
      const p = placeAt(live.x, live.z);
      if (!mayReveal(p, g.quests, (now - lastAt.current) / 1000, (now - opened.current) / 1000)) return;
      g.setQuest(placeKey(p.id), 1);
      play(p.name);
    }, 700);
    return () => window.clearInterval(id);
  }, []);

  if (!shown) return null;
  const letters = Array.from(shown.name);
  return (
    <div key={shown.n} className="pr-wrap" data-testid="place-reveal" aria-live="polite">
      <style>{CSS}</style>
      <Rule />
      <div className="pr-word font-display" aria-label={shown.name}>
        {letters.map((ch, i) =>
          ch === " " ? (
            <span key={i} className="pr-sp" />
          ) : (
            <span key={i} className="pr-ch" style={{ ["--i" as string]: i }} aria-hidden>
              {ch}
            </span>
          ),
        )}
      </div>
      <Rule flip />
    </div>
  );
}
