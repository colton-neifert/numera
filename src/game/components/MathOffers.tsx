/**
 * Run 143 (Payton): optional math offers in calm spots. Inside the backpack: a skippable bonus problem (5 rupees,
 * cooldown) and, when hurt, "Solve for a free heart". Outside, a small free-heart button shows when hurt and calm
 * for a few seconds. All of it goes through canAskMath() (mathSpots.ts); the quiz sheet itself is unchanged.
 */
import { useEffect, useState } from "react";
import { sfx } from "../audio";
import { heartOfferReady, noteMathAsked, packBonusReady, PACK_REWARD, stoneBonusReady } from "../mathSpots";
import { useGame } from "../store";
import { live } from "../world3d/live";

const btn = "min-h-12 rounded-lg px-4 text-base font-semibold shadow-md";

/** Bottom card over the open backpack. closePack hides the pack (the quiz then takes the screen). */
export function PackOffers({ closePack }: { closePack: () => void }) {
  const [bonus] = useState(() => packBonusReady());
  const [heart] = useState(() => heartOfferReady());
  const [skipped, setSkipped] = useState(false);
  useEffect(() => {
    // Shown once = the bonus cooldown starts, so it never comes back on every open.
    if (bonus) noteMathAsked("pack");
  }, [bonus]);
  // Skip hides only the bonus; the free-heart offer stays.
  const showBonus = bonus && !skipped;
  if (!showBonus && !heart) return null;
  return (
    <div data-math-offer="pack" className="pointer-events-auto absolute inset-x-0 bottom-32 z-[45] flex justify-center px-3">
      <div className="w-full max-w-xl rounded-xl border-2 border-[#c9a227] bg-[#1a1410]/95 p-3 text-[#f6f1e6] shadow-xl">
        {heart ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 text-base leading-snug">You are hurt. Solve one problem for a free heart.</p>
            <button
              type="button"
              className={`${btn} bg-[#c0392b] text-white`}
              onClick={() => {
                sfx.select();
                noteMathAsked("heart");
                closePack();
                live.paused = false;
                useGame.getState().startHeartQuiz();
              }}
            >
              ♥ Free heart
            </button>
          </div>
        ) : null}
        {showBonus ? (
          <div className={`flex flex-wrap items-center gap-3 ${heart ? "mt-3" : ""}`}>
            <p className="flex-1 text-base leading-snug">Bonus! Solve one problem for {PACK_REWARD} glimmers.</p>
            <button
              type="button"
              className={`${btn} bg-[#3d8b4a] text-white`}
              onClick={() => {
                sfx.select();
                closePack();
                useGame.getState().startBonusQuiz();
              }}
            >
              Solve
            </button>
            <button type="button" className={`${btn} bg-white/15 text-white`} onClick={() => setSkipped(true)}>
              Skip
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Small "Solve for a free heart" button in the field: hurt, calm for 3 s, cooldown ready. */
export function CalmHeartOffer({ hidden }: { hidden: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let calm = 0;
    const id = window.setInterval(() => {
      const ok = !hidden && !live.talking && !live.paused && heartOfferReady();
      calm = ok ? calm + 0.5 : 0;
      setShow(calm >= 3);
    }, 500);
    return () => window.clearInterval(id);
  }, [hidden]);
  if (!show || hidden) return null;
  return (
    <div data-math-offer="heart" className="pointer-events-auto absolute top-24 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border-2 border-[#c9a227] bg-[#1a1410]/90 py-1 pr-1 pl-1 shadow-lg">
      <button
        type="button"
        className="min-h-11 rounded-full px-4 text-base font-semibold text-[#f6f1e6]"
        onClick={() => {
          sfx.select();
          noteMathAsked("heart");
          setShow(false);
          useGame.getState().startHeartQuiz();
        }}
      >
        <span className="text-[#e05545]">♥</span> Solve for a free heart
      </button>
      <button
        type="button"
        aria-label="No thanks"
        className="min-h-11 min-w-11 rounded-full text-xl text-white/70"
        onClick={() => {
          noteMathAsked("heart");
          setShow(false);
        }}
      >
        ×
      </button>
    </div>
  );
}

/** Stones and wells: an optional bonus problem offered over the talk box (use key={talkId}). */
export function TalkBonus({ id }: { id: string }) {
  const [ready] = useState(() => stoneBonusReady(id));
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (ready) noteMathAsked("stone");
  }, [ready]);
  if (!ready || gone) return null;
  return (
    <div data-math-offer="stone" className="pointer-events-auto absolute inset-x-0 top-24 z-[45] flex justify-center px-3">
      <div className="flex w-full max-w-md flex-wrap items-center gap-3 rounded-xl border-2 border-[#c9a227] bg-[#1a1410]/95 p-3 text-[#f6f1e6] shadow-xl">
        <p className="flex-1 text-base leading-snug">Bonus! Solve one problem for {PACK_REWARD} glimmers.</p>
        <button
          type="button"
          className={`${btn} bg-[#3d8b4a] text-white`}
          onClick={() => {
            sfx.select();
            setGone(true);
            useGame.getState().startBonusQuiz(`stone:${id}`);
          }}
        >
          Solve
        </button>
        <button type="button" className={`${btn} bg-white/15 text-white`} onClick={() => setGone(true)}>
          No thanks
        </button>
      </div>
    </div>
  );
}
