/**
 * Run 432 SECRET_GUEST (Payton): special-guest message + the secret that gives the Secret Skull Mask.
 * Only when the hero's name contains "evie" or "heidi" (see secretGuest.ts).
 */
import { useEffect, useRef, useState } from "react";
import { useGame } from "../store";
import { live } from "../world3d/live";
import { playFanfare } from "../audio";
import { writeActive } from "../saves";
import {
  GOT_BLURB,
  GOT_TITLE,
  GUEST_SPEAKER,
  RB_COUNT,
  RB_WINDOW_MS,
  SECRET_SKULL_ON_QUEST,
  SECRET_SKULL_QUEST,
  TRIPLE_TAP_COUNT,
  TRIPLE_TAP_MS,
  countPress,
  GUEST_SEEN_QUEST,
  guestLines,
  guestMessageDue,
  inRect,
  isSpecialGuest,
} from "../secretGuest";

const RB = 5;

function busy() {
  return Boolean(live.storybook || live.story || live.cine || live.talking || live.paused);
}

export function SecretGuest() {
  const heroName = useGame((s) => s.heroName);
  const guest = isSpecialGuest(heroName);
  const [msgPage, setMsgPage] = useState(-1); // -1 hidden, else line index
  const [got, setGot] = useState(false);
  const tapTimes = useRef<number[]>([]);
  const rbTimes = useRef<number[]>([]);

  // Special-guest message (NUM-86): only after the main story is finished, only once per save (secretGuestSeen is
  // saved right when it appears, so rejoining / reloading never shows it again), once nothing else is up.
  useEffect(() => {
    if (!guest) return;
    const id = window.setInterval(() => {
      const st = useGame.getState();
      const q = st.quests ?? {};
      if ((q[GUEST_SEEN_QUEST] ?? 0) > 0) return window.clearInterval(id);
      if (!guestMessageDue(st.heroName, q)) {
        // Already owns the mask: never needs the hint; remember that so it stays quiet.
        if ((q[SECRET_SKULL_QUEST] ?? 0) > 0) {
          st.setQuest(GUEST_SEEN_QUEST, 1);
          try {
            writeActive();
          } catch {
            /* the zustand save still holds it */
          }
          return window.clearInterval(id);
        }
        return;
      }
      if (busy()) return;
      st.setQuest(GUEST_SEEN_QUEST, 1);
      try {
        writeActive();
      } catch {
        /* the zustand save still holds it */
      }
      setMsgPage(0);
      window.clearInterval(id);
    }, 700);
    return () => window.clearInterval(id);
  }, [guest]);

  // Triggers: triple tap on the minimap, or RB x5 within 1.5 s.
  useEffect(() => {
    if (!guest) return;
    const grant = () => {
      const st = useGame.getState();
      if ((st.quests?.[SECRET_SKULL_QUEST] ?? 0) > 0) return;
      st.setQuest(SECRET_SKULL_QUEST, 1);
      st.setQuest(SECRET_SKULL_ON_QUEST, 1);
      try {
        writeActive();
      } catch {
        /* the zustand save still holds it */
      }
      playFanfare("full");
      setMsgPage(-1);
      setGot(true);
    };
    const onPointer = (e: PointerEvent) => {
      const el = document.querySelector('[data-testid="minimap"]');
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || !inRect(e.clientX, e.clientY, r)) return;
      const res = countPress(tapTimes.current, performance.now(), TRIPLE_TAP_MS, TRIPLE_TAP_COUNT);
      tapTimes.current = res.times;
      if (res.hit) grant();
    };
    window.addEventListener("pointerdown", onPointer, true);

    let raf = 0;
    let prevRb = false;
    const poll = () => {
      const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
      let rb = false;
      for (const p of pads) if (p && p.buttons[RB]?.pressed) rb = true;
      if (rb && !prevRb) {
        const res = countPress(rbTimes.current, performance.now(), RB_WINDOW_MS, RB_COUNT);
        rbTimes.current = res.times;
        if (res.hit) grant();
      }
      prevRb = rb;
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      cancelAnimationFrame(raf);
    };
  }, [guest]);

  useEffect(() => {
    if (!got) return;
    const t = window.setTimeout(() => setGot(false), 3800);
    return () => window.clearTimeout(t);
  }, [got]);

  const lines = guestLines();
  return (
    <>
      {msgPage >= 0 ? (
        <div className="pointer-events-auto absolute inset-x-0 bottom-6 z-[70] flex justify-center px-4">
          <button
            type="button"
            data-testid="secret-guest-msg"
            className="dialog-box w-full max-w-xl text-left"
            style={{ background: "#000", color: "#fff", borderColor: "#1a1a1a" }}
            onClick={() => setMsgPage((p) => (p + 1 < lines.length ? p + 1 : -1))}
          >
            <p className="text-base font-semibold tracking-[0.14em] text-[#e8d48a] uppercase">{GUEST_SPEAKER}</p>
            <p className="mt-2 text-lg leading-snug text-white">{lines[msgPage]}</p>
            <span className="mt-2 block text-center text-lg text-[#3d9dff]">▼</span>
          </button>
        </div>
      ) : null}
      {got ? (
        <div className="dialog-box get-card pointer-events-none" data-testid="secret-skull-got">
          <p className="text-[11px] tracking-[0.22em] text-[#e8d48a] uppercase">Secret</p>
          <p className="font-display mt-2 text-2xl leading-snug">{GOT_TITLE}</p>
          <p className="mt-2 text-sm text-muted">{GOT_BLURB}</p>
        </div>
      ) : null}
    </>
  );
}
