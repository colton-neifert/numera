/**
 * Run 274 Phase A: stylish pickup cards. Icons plus fancy have / max typography.
 * Pointer-events none; motion is transform/opacity only for iPad.
 */
import { useEffect, useRef, useState } from "react";
import { ItemArt } from "./ItemArt";
import { useGame } from "../store";
import { playerMaxHp } from "../content";
import { live } from "../world3d/live";
import {
  applyCollectEvents,
  collectAria,
  collectSnapshot,
  diffCollects,
  formatHearts,
  shouldPrimeCollects,
  tickCollectCards,
  type CollectCard,
  type CollectEvent,
  type CollectState,
} from "../collectPopup";

function asState(s: ReturnType<typeof useGame.getState>): CollectState {
  return {
    screen: s.screen,
    coins: s.coins,
    coinsMax: s.coinsMax,
    arrows: s.arrows,
    arrowsMax: s.arrowsMax,
    bombs: s.bombs,
    bombsMax: s.bombsMax,
    seeds: s.seeds,
    seedsMax: s.seedsMax,
    apples: s.apples,
    mushrooms: s.mushrooms,
    rocks: s.rocks,
    wood: s.wood,
    fish: s.fish,
    cooked: s.cooked,
    pantry: s.pantry,
    hp: s.hp,
    heartsExtra: s.heartsExtra,
    xp: s.xp,
    maxHp: playerMaxHp(s.xp, s.outfit, s.heartsExtra ?? 0),
  };
}

function heartParts(card: CollectCard): { have: string; max: string | null } {
  return {
    have: formatHearts(card.have * 4),
    max: card.max != null ? formatHearts(card.max * 4) : null,
  };
}

function CountText({ have, max, full }: { have: string | number; max: string | number | null; full: boolean }) {
  return (
    <>
      <span className="collect-have">{have}</span>
      {max != null ? (
        <>
          <span className="collect-slash">/</span>
          <span className="collect-max">{max}</span>
        </>
      ) : null}
      {full ? <span className="collect-full">Full</span> : null}
    </>
  );
}

export function CollectPopup({ hidden }: { hidden?: boolean }) {
  const [cards, setCards] = useState<CollectCard[]>([]);
  const cardsRef = useRef<CollectCard[]>([]);
  const queueRef = useRef<CollectEvent[]>([]);
  const prevRef = useRef<ReturnType<typeof collectSnapshot> | null>(null);
  const screenRef = useRef<string | undefined>(undefined);
  const graceRef = useRef(performance.now() + 800);

  useEffect(() => {
    const s0 = useGame.getState();
    prevRef.current = collectSnapshot(asState(s0), live.keys);
    screenRef.current = s0.screen;
    graceRef.current = performance.now() + 800;

    const apply = (events: CollectEvent[], now = performance.now()) => {
      if (!events.length) return;
      const next = applyCollectEvents(cardsRef.current, queueRef.current, events, now);
      cardsRef.current = next.cards;
      queueRef.current = next.queue;
      setCards(next.cards);
    };

    const ingest = (s: ReturnType<typeof useGame.getState>, keys: number) => {
      const state = asState(s);
      const next = collectSnapshot(state, keys);
      const prev = prevRef.current;
      const prevScreen = screenRef.current;
      if (prevScreen !== "overworld" && s.screen === "overworld") graceRef.current = performance.now() + 800;
      screenRef.current = s.screen;
      if (!prev || shouldPrimeCollects(prevScreen, s.screen) || performance.now() < graceRef.current) {
        prevRef.current = next;
        return;
      }
      const evs = diffCollects(prev, next, state);
      prevRef.current = next;
      apply(evs);
    };

    const unsub = useGame.subscribe((s) => ingest(s, live.keys));
    const poll = window.setInterval(() => {
      const s = useGame.getState();
      if ((prevRef.current?.keys ?? 0) !== (live.keys ?? 0)) ingest(s, live.keys);
    }, 120);

    let raf = 0;
    const tick = (now: number) => {
      const next = tickCollectCards(cardsRef.current, queueRef.current, now);
      const changed =
        next.cards.length !== cardsRef.current.length ||
        next.queue.length !== queueRef.current.length ||
        next.cards.some((c, i) => c.fading !== cardsRef.current[i]?.fading || c.until !== cardsRef.current[i]?.until);
      if (changed) {
        cardsRef.current = next.cards;
        queueRef.current = next.queue;
        setCards(next.cards);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      unsub();
      window.clearInterval(poll);
      cancelAnimationFrame(raf);
    };
  }, []);

  if (hidden || cards.length === 0) return null;

  return (
    <div className="collect-pop" data-testid="collect-pop" aria-live="polite">
      {cards.map((card) => {
        const parts = card.kind === "heart" || card.kind === "container" ? heartParts(card) : { have: card.have, max: card.max };
        return (
          <div
            key={card.key}
            className={`collect-card${card.fading ? " is-out" : ""}${card.full ? " is-full" : ""}`}
            data-testid={`collect-card-${card.id}`}
            role="status"
            aria-label={collectAria(card)}
          >
            <ItemArt id={card.art} className="collect-art" />
            <div className="collect-copy">
              <p className="collect-name">{card.name}</p>
              <p className="collect-count" data-testid="collect-count">
                <CountText have={parts.have} max={parts.max} full={card.full} />
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
