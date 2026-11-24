/**
 * Run 275: head-anchored collect popups. No box. Rolling gold counts, green + / red −,
 * a quick snap, and a clink per tick. Transform/opacity only for iPad.
 */
import { useEffect, useRef, useState } from "react";
import { ItemArt } from "./ItemArt";
import { useGame } from "../store";
import { playerMaxHp } from "../content";
import { live } from "../world3d/live";
import {
  applyCollectEvents,
  CAM_FOV,
  collectAria,
  collectSnapshot,
  diffCollects,
  formatDelta,
  formatHearts,
  headPopupWorld,
  projectWorldToScreen,
  shouldPrimeCollects,
  showCap,
  tickCollectCards,
  type CollectCard,
  type CollectEvent,
  type CollectState,
  type Vec3,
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

function readCam(): Vec3 | null {
  const hook = (window as unknown as { __controlsTest?: { cam?: () => Vec3 } }).__controlsTest;
  const c = hook?.cam?.();
  if (c && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.z)) return c;
  // Don't invent a camera: a bad guess parks the popup off-screen. Fall back to the un-anchored layout.
  return null;
}

function headScreen(): { x: number; y: number } | null {
  const cam = readCam();
  const canvas = document.querySelector("canvas");
  if (!cam || !canvas) return null;
  const r = canvas.getBoundingClientRect();
  if (r.width < 8 || r.height < 8) return null;
  const look = { x: live.x, y: live.y + 1.32, z: live.z };
  const hero = { x: live.x, y: live.y, z: live.z };
  const world = headPopupWorld(hero, cam, look);
  const p = projectWorldToScreen(world.x, world.y, world.z, cam, look, CAM_FOV, r.width / r.height, r.width, r.height);
  if (!p) return null;
  return { x: r.left + p.x, y: r.top + p.y };
}

let actx: AudioContext | null = null;
function audio(): AudioContext | null {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!actx) actx = new AC();
  if (actx.state === "suspended") void actx.resume();
  return actx;
}

function playSnap() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(1680, t);
  o.frequency.exponentialRampToValueAtTime(920, t + 0.05);
  g.gain.setValueAtTime(0.05, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + 0.08);
}

function playClink(i = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const o2 = c.createOscillator();
  const g = c.createGain();
  o.type = "sine";
  o2.type = "triangle";
  const f = 1840 + (i % 3) * 80;
  o.frequency.value = f;
  o2.frequency.value = f * 2.12;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.065, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  o.connect(g);
  o2.connect(g);
  g.connect(c.destination);
  o.start(t);
  o2.start(t);
  o.stop(t + 0.07);
  o2.stop(t + 0.07);
}

function shownLabel(card: CollectCard): string {
  if (card.kind === "heart" || card.kind === "container") return formatHearts(card.shown * 4);
  return String(Math.round(card.shown));
}

export function CollectPopup({ hidden }: { hidden?: boolean }) {
  const [cards, setCards] = useState<CollectCard[]>([]);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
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
      if (next.snaps > 0) playSnap();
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
      // Shot/QA hook: freeze the popup so a slow screenshot can catch mid-roll color.
      if ((window as unknown as { __collectHold?: boolean }).__collectHold) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const next = tickCollectCards(cardsRef.current, queueRef.current, now);
      const changed =
        next.cards.length !== cardsRef.current.length ||
        next.queue.length !== queueRef.current.length ||
        next.clinks > 0 ||
        next.cards.some((c, i) => {
          const p = cardsRef.current[i];
          return !p || c.fading !== p.fading || c.until !== p.until || c.shown !== p.shown;
        });
      if (changed) {
        if (next.clinks > 0) {
          const n = Math.min(next.clinks, 4);
          for (let i = 0; i < n; i++) window.setTimeout(() => playClink(i), i * 55);
        }
        cardsRef.current = next.cards;
        queueRef.current = next.queue;
        setCards(next.cards);
      }
      const at = headScreen();
      if (at) {
        setAnchor((prev) => (prev && Math.abs(prev.x - at.x) < 0.6 && Math.abs(prev.y - at.y) < 0.6 ? prev : at));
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

  const style = anchor
    ? { left: `${Math.round(anchor.x)}px`, top: `${Math.round(anchor.y)}px` }
    : undefined;

  return (
    <div className={`collect-pop${anchor ? " is-anchored" : ""}`} style={style} data-testid="collect-pop" aria-live="polite">
      {cards.map((card) => {
        const rolling = card.shown !== card.have;
        const tone = rolling ? (card.dir === "down" ? "is-down" : "is-up") : "is-idle";
        const delta = card.have - card.from;
        const cap = showCap(card.have, card.max, card.full);
        const maxLabel = card.kind === "heart" || card.kind === "container"
          ? (card.max != null ? formatHearts(card.max * 4) : null)
          : card.max;
        return (
          <div
            key={card.key}
            className={`collect-card ${tone}${card.fading ? " is-out" : ""}${card.full ? " is-full" : ""}`}
            data-testid={`collect-card-${card.id}`}
            role="status"
            aria-label={collectAria(card)}
          >
            <ItemArt id={card.art} className="collect-art" />
            <div className="collect-copy">
              <p className="collect-count" data-testid="collect-count">
                {delta ? <span className="collect-delta">{formatDelta(delta)}</span> : null}
                <span className="collect-have">{shownLabel(card)}</span>
                {cap && maxLabel != null ? (
                  <>
                    <span className="collect-slash">/</span>
                    <span className="collect-max">{maxLabel}</span>
                  </>
                ) : null}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
