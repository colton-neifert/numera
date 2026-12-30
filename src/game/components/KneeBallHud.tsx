import { useGame } from "../store";
import { live } from "../world3d/live";
import { kneeTournamentNotice } from "../world3d/kneeTournament";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { heroHasBall, kneeLive } from "../world3d/kneeBallLive";
import { fmtClock } from "../world3d/kneeBallRules";
import { kneeBoost, kneeDevices, kneeQuit, type KneeDevice } from "../world3d/kneeBallControls";
import { heroOf } from "../world3d/kneeBallSim";
import { getSavedBoosts } from "../world3d/kneeBoosts";
import { useKneePlaying } from "./useKneePlaying";
import { practiceButton, toggleKneePractice } from "../world3d/kneePractice";
import { pollKneeFieldPad, registerKneeFieldButton } from "../world3d/kneeFieldButtons";
import { pickupStartButton, startPickupGame } from "../world3d/kneePickup";

const HINTS: Record<KneeDevice, [string, string, string]> = {
  touch: [
    "Move with the left stick · Tap Tackle near the ball · Tap Boost",
    "Left stick aims · Hold Throw and let go to throw",
    "Drag to aim · Let go to throw · Cancel to keep it",
  ],
  gamepad: [
    "Left stick moves · X tackles · Y/RB boosts · B leaves",
    "Sticks aim · Hold X and let go to throw",
    "Right stick aims · Let go of X to throw · B cancels",
  ],
  keyboard: [
    "WASD moves · V or left click tackles · Shift/F boosts · R leaves",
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
      {playing ? (
        <>
          <BurstBlurOverlay />
          <ScorePanel />
          <TouchBoostButton />
        </>
      ) : (
        <TournamentInvite />
      )}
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
  const boostCount = useRef<HTMLSpanElement>(null);
  const boostBar = useRef<HTMLDivElement>(null);
  const boostBtn = useRef<HTMLButtonElement>(null);
  const message = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    let prevBlue = -1, prevRed = -1, prevClock = -1, prevBoost = -1, prevProg = -1;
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
        const b = getSavedBoosts();
        if (b.count !== prevBoost) {
          prevBoost = b.count;
          setText(boostCount.current, "⚡ " + b.count + "/" + b.max);
          if (boostBtn.current) {
            boostBtn.current.disabled = b.count <= 0;
            boostBtn.current.style.opacity = b.count > 0 ? "1" : "0.5";
          }
        }
        const progPct = Math.round(b.progress * 100);
        if (progPct !== prevProg) {
          prevProg = progPct;
          if (boostBar.current) boostBar.current.style.width = progPct + "%";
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
          ref={boostBtn}
          type="button"
          data-testid="knee-ball-boost-btn"
          aria-label="Use speed boost"
          className="pointer-events-auto relative flex min-h-11 touch-none flex-col items-center justify-center overflow-hidden rounded-full border border-[#6fd4ff]/70 bg-[#14304a]/90 px-3 py-1 text-sm font-extrabold whitespace-nowrap text-[#dff6ff] select-none"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => kneeBoost()}
        >
          <span ref={boostCount} className="leading-tight tabular-nums">⚡ 1/5</span>
          <span className="mt-0.5 block h-1 w-12 overflow-hidden rounded-full bg-white/20">
            <span ref={boostBar} className="block h-full rounded-full bg-[#6fd4ff]" style={{ width: "0%" }} />
          </span>
        </button>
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

/** NUM-220: subtle radial speed-blur overlay ONLY while the hero is bursting. */
function BurstBlurOverlay() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let smooth = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const m = kneeLive.match;
      const target = kneeLive.playing && m && m.heroIn && heroOf(m).burstT > 0 ? 1 : 0;
      smooth += (target - smooth) * (1 - Math.exp(-dt * (target > smooth ? 12 : 7)));
      if (smooth < 0.01 && target === 0) smooth = 0;
      const el = ref.current;
      if (el) {
        el.style.opacity = smooth.toFixed(3);
        el.style.display = smooth > 0.005 ? "block" : "none";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      ref={ref}
      data-testid="knee-ball-burst-blur"
      className="pointer-events-none fixed inset-0 z-20"
      style={{
        display: "none",
        opacity: 0,
        backdropFilter: "blur(1.5px)",
        WebkitBackdropFilter: "blur(1.5px)",
        maskImage: "radial-gradient(circle at 50% 50%, transparent 44%, rgba(0,0,0,0.9) 96%)",
        WebkitMaskImage: "radial-gradient(circle at 50% 50%, transparent 44%, rgba(0,0,0,0.9) 96%)",
        background:
          "repeating-conic-gradient(from 0deg at 50% 50%, rgba(220,248,255,0.14) 0deg 2deg, transparent 2deg 15deg)",
      }}
    />
  );
}

/** NUM-220: dedicated mobile/touch Boost button at the bottom-right when on touch. */
function TouchBoostButton() {
  const [touch, setTouch] = useState(() => kneeDevices.device === "touch");
  const [count, setCount] = useState(() => getSavedBoosts().count);
  useEffect(() => {
    const id = window.setInterval(() => {
      setTouch(kneeDevices.device === "touch");
      setCount(getSavedBoosts().count);
    }, 150);
    return () => window.clearInterval(id);
  }, []);
  if (!touch) return null;
  return (
    <button
      type="button"
      data-knee-hud
      data-testid="knee-ball-touch-boost"
      disabled={count <= 0}
      className="pointer-events-auto fixed z-30 flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 border-[#7ae0ff] bg-[#14304a]/90 font-extrabold text-[#eefaff] shadow-lg select-none"
      style={{
        right: "max(1rem, env(safe-area-inset-right))",
        bottom: "calc(max(1rem, env(safe-area-inset-bottom)) + 7.5rem)",
        opacity: count > 0 ? 1 : 0.45,
        fontFamily: "'Trebuchet MS', sans-serif",
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        kneeBoost();
      }}
    >
      <span className="text-lg leading-none">⚡</span>
      <span className="text-xs leading-tight">Boost {count}</span>
    </button>
  );
}
