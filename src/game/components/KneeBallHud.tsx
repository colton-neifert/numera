import { useGame } from "../store";
import { live } from "../world3d/live";
import { kneeTournamentNotice } from "../world3d/kneeTournament";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { heroHasBall, kneeLive } from "../world3d/kneeBallLive";
import { fmtClock } from "../world3d/kneeBallRules";
import { kneeDevices, kneeQuit, type KneeDevice } from "../world3d/kneeBallControls";
import { useKneePlaying } from "./useKneePlaying";
import { practiceButton, toggleKneePractice } from "../world3d/kneePractice";
import { pollKneeFieldPad, registerKneeFieldButton } from "../world3d/kneeFieldButtons";
import { pickupStartButton, startPickupGame } from "../world3d/kneePickup";

const HINTS: Record<KneeDevice, [string, string, string]> = {
  touch: [
    "Move with the left stick · Tap Tackle near the ball",
    "Left stick aims · Hold Throw and let go to throw",
    "Drag to aim · Let go to throw · Cancel to keep it",
  ],
  gamepad: [
    "Left stick moves · X tackles · B leaves",
    "Sticks aim · Hold X and let go to throw",
    "Right stick aims · Let go of X to throw · B cancels",
  ],
  keyboard: [
    "WASD moves · V or left click tackles · R leaves",
    "WASD / arrows aim · Hold V or left click, let go to throw",
    "Mouse or Q/T aims · Z/C distance · Esc / R cancels",
  ],
};

function setText(el: HTMLElement | null, text: string) {
  if (el && el.textContent !== text) el.textContent = text;
}

export function KneeBallHud({ hidden = false }: { hidden?: boolean }) {
  const playing = useKneePlaying();
  if (hidden) return null;
  return (
    <>
      {playing ? <ScorePanel /> : <TournamentInvite />}
      <PracticeButton />
      <PickupStartButton />
    </>
  );
}

/** NUM-230: "Start game" on the field once friends have joined a pickup game (sits above the practice button). */
function PickupStartButton() {
  const [show, setShow] = useState(false);
  const showRef = useRef(false);
  useEffect(() => {
    const update = () => {
      const next = pickupStartButton();
      if (next !== showRef.current) {
        showRef.current = next;
        setShow(next);
      }
    };
    update();
    const id = window.setInterval(update, 120);
    const off = registerKneeFieldButton({
      id: "pickup-start",
      show: () => pickupStartButton(),
      press: () => {
        startPickupGame(true);
        update();
      },
    });
    return () => {
      window.clearInterval(id);
      off();
    };
  }, []);
  if (!show) return null;
  return (
    <button
      type="button"
      data-testid="knee-pickup-start-button"
      className="pointer-events-auto absolute z-30 min-h-11 touch-none rounded-full px-4 text-sm font-extrabold whitespace-nowrap select-none"
      style={{
        left: "max(0.75rem, env(safe-area-inset-left))",
        bottom: "calc(max(1rem, env(safe-area-inset-bottom)) + 15rem)",
        background: "rgba(20,52,96,0.92)",
        color: "#eaf3ff",
        border: "1.5px solid #7fb0e8",
        boxShadow: "0 2px 10px rgba(0,0,0,0.45)",
        fontFamily: "'Trebuchet MS', sans-serif",
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => {
        startPickupGame(true);
        const next = pickupStartButton();
        showRef.current = next;
        setShow(next);
      }}
    >
      Start game
    </button>
  );
}

/** NUM-230: small bottom-left button on the field: "Get on your knees" to practise, "Stand up" to stop. */
function PracticeButton() {
  const [mode, setMode] = useState<"kneel" | "stand" | null>(null);
  const modeRef = useRef<"kneel" | "stand" | null>(null);
  useEffect(() => {
    const update = () => {
      const next = practiceButton();
      if (next !== modeRef.current) {
        modeRef.current = next;
        setMode(next);
      }
      pollKneeFieldPad();
    };
    update();
    const id = window.setInterval(update, 120);
    const off = registerKneeFieldButton({
      id: "practice",
      show: () => practiceButton() !== null,
      press: () => {
        toggleKneePractice();
        update();
      },
    });
    return () => {
      window.clearInterval(id);
      off();
    };
  }, []);
  if (!mode) return null;
  return (
    <button
      type="button"
      data-testid="knee-practice-button"
      className="pointer-events-auto absolute z-30 min-h-11 touch-none rounded-full px-4 text-sm font-extrabold whitespace-nowrap select-none"
      style={{
        left: "max(0.75rem, env(safe-area-inset-left))",
        bottom: "calc(max(1rem, env(safe-area-inset-bottom)) + 11.5rem)",
        background: "rgba(44,30,10,0.9)",
        color: "#fff2b2",
        border: "1.5px solid #d8b048",
        boxShadow: "0 2px 10px rgba(0,0,0,0.45)",
        fontFamily: "'Trebuchet MS', sans-serif",
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => {
        toggleKneePractice();
        const next = practiceButton();
        modeRef.current = next;
        setMode(next);
      }}
    >
      {mode === "kneel" ? "Get on your knees" : "Stand up"}
    </button>
  );
}

/** Countdown shown only in New Town. The player joins by talking to the flag man at the field. */
function TournamentInvite() {
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    const update = () => {
      const g = useGame.getState();
      const busy =
        kneeLive.playing || live.talking || live.pendingTalk || live.paused || live.menuOpen ||
        live.cine || live.flyover || live.storybook || live.storyOpen || live.dungeon || live.cave ||
        live.doorUse || live.doorMath || g.doorQuiz || live.dragonRide || live.cornMazeActive || live.passedOut ||
        live.sleepPhase !== "" || live.dine || g.screen !== "overworld" || (g.currentWorld ?? "meadow") !== "meadow" ||
        (live.realm && live.realm !== "surface");
      setNotice(busy ? null : kneeTournamentNotice(live.x, live.z, live.day, kneeLive.playing));
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, []);
  if (!notice) return null;
  return (
    <div
      data-testid="knee-ball-invite"
      className="pointer-events-none absolute left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-3xl px-3 py-2 text-sm font-bold"
      style={{
        top: "calc(max(0.75rem, env(safe-area-inset-top)) + 4.5rem)",
        width: "max-content", maxWidth: "calc(100vw - 1.5rem)", flexWrap: "wrap", justifyContent: "center",
        background: "rgba(44,30,10,0.88)", color: "#fff2b2", border: "1.5px solid #d8b048",
        fontFamily: "'Trebuchet MS', sans-serif",
      }}
    >
      <span>{notice}</span>
    </div>
  );
}

function ScorePanel() {
  const score = useRef<HTMLSpanElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const message = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    let prevBlue = -1, prevRed = -1, prevClock = -1;
    let prevMessage: string | null = null;
    let prevDevice: KneeDevice | null = null;
    let prevHint = -1;
    const tick = () => {
      const m = kneeLive.match;
      if (kneeLive.playing && m) {
        const blue = m.score[0], red = m.score[1];
        if (blue !== prevBlue || red !== prevRed) {
          prevBlue = blue;
          prevRed = red;
          setText(score.current, "Blue " + blue + " - " + red + " Red");
        }
        const seconds = Math.max(0, Math.ceil(m.clock));
        if (seconds !== prevClock) {
          prevClock = seconds;
          setText(clock.current, fmtClock(seconds));
        }
        if (kneeLive.message !== prevMessage) {
          prevMessage = kneeLive.message;
          setText(message.current, prevMessage);
          if (message.current) message.current.style.display = prevMessage ? "block" : "none";
        }
        const device = kneeDevices.device;
        const h = m.phase === "over" ? 3 : kneeLive.aim && !kneeLive.aim.preview ? 2 : heroHasBall() ? 1 : 0;
        if (device !== prevDevice || h !== prevHint) {
          prevDevice = device;
          prevHint = h;
          setText(hint.current, h === 3 ? "Match over" : HINTS[device][h]!);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    const down = (e: PointerEvent) => {
      if (e.pointerType === "touch" || e.pointerType === "pen") kneeDevices.device = "touch";
    };
    window.addEventListener("pointerdown", down, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointerdown", down, true);
    };
  }, []);

  const chip: CSSProperties = {
    background: "rgba(44,30,10,0.84)",
    border: "1.5px solid #d8b048",
    boxShadow: "0 2px 10px rgba(0,0,0,0.45)",
    color: "#fff2b2",
    borderRadius: 16,
  };

  return (
    <div
      data-knee-hud
      data-testid="knee-ball-hud"
      className="pointer-events-none absolute inset-x-0 z-30 flex flex-col items-center gap-1 text-center top-[max(0.75rem,env(safe-area-inset-top))] max-[1100px]:top-[calc(max(0.5rem,env(safe-area-inset-top))+3.6rem)] max-[600px]:top-[calc(max(0.5rem,env(safe-area-inset-top))+4rem)]"
      style={{
        paddingLeft: "max(0.5rem, env(safe-area-inset-left))",
        paddingRight: "max(0.5rem, env(safe-area-inset-right))",
        fontFamily: "'Trebuchet MS', sans-serif",
      }}
    >
      <div className="flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 px-3 py-1.5 sm:gap-x-3 sm:px-4" style={chip}>
        <span ref={score} className="text-[17px] font-extrabold whitespace-nowrap tabular-nums sm:text-xl" aria-live="polite" />
        <span ref={clock} aria-label="Time left" role="timer" className="border-l border-[#d8b048]/60 pl-2 text-base font-bold tabular-nums text-[#f6f1e6] sm:text-lg" />
        <button
          type="button"
          className="pointer-events-auto min-h-11 touch-none rounded-full border-0 bg-[#1a1410]/80 px-3 text-sm font-bold whitespace-nowrap text-[#f6f1e6] select-none"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => kneeQuit()}
        >
          Leave game
        </button>
      </div>
      <div ref={message} role="status" aria-live="polite" className="max-w-[min(34rem,100%)] px-3 py-1 text-base leading-tight font-bold text-[#f6f1e6] sm:text-lg" style={{ ...chip, display: "none" }} />
      <div ref={hint} className="max-w-[min(36rem,100%)] rounded-xl bg-[#1a1410]/80 px-3 py-1 text-sm leading-tight font-semibold text-[#f6f1e6] sm:text-base" />
    </div>
  );
}
