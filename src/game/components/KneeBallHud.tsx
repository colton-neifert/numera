import { useGame } from "../store";
import { live } from "../world3d/live";
import { kneeTournamentNotice } from "../world3d/kneeTournament";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { heroHasBall, kneeLive } from "../world3d/kneeBallLive";
import { fmtClock } from "../world3d/kneeBallRules";
import { kneeBoost, kneeCallPass, kneeDevices, kneeQuit } from "../world3d/kneeBallControls";
import { heroOf } from "../world3d/kneeBallSim";
import { getSavedBoosts } from "../world3d/kneeBoosts";
import { getHeroTeam, getKneeDifficulty, onKneeSettingsChange, setHeroTeam, setKneeDifficulty } from "../world3d/kneeSettings";
import { kneeBallHome, TEAM_COLORS } from "../world3d/kneeBallRules";
import { useKneePlaying } from "./useKneePlaying";
import { practiceButton, toggleKneePractice } from "../world3d/kneePractice";
import { benchWatchButton, toggleKneeBenchWatch } from "../world3d/kneeBallActs";
import { pollKneeFieldPad, registerKneeFieldButton } from "../world3d/kneeFieldButtons";
import { pickupStartButton, startPickupGame } from "../world3d/kneePickup";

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
          <TouchCallButton />
          <TouchBoostButton />
        </>
      ) : (
        <>
          <TournamentInvite />
          <KneeSetupBar />
          <BenchWatchButton />
        </>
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
  const blueScore = useRef<HTMLSpanElement>(null);
  const redScore = useRef<HTMLSpanElement>(null);
  const blueDot = useRef<HTMLSpanElement>(null);
  const redDot = useRef<HTMLSpanElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const boostCount = useRef<HTMLSpanElement>(null);
  const boostBar = useRef<HTMLSpanElement>(null);
  const boostBtn = useRef<HTMLButtonElement>(null);
  const callBtn = useRef<HTMLButtonElement>(null);
  const message = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    let prevBlue = -1, prevRed = -1, prevClock = -1, prevBoost = -1, prevProg = -1, prevTeam = -1;
    let prevMessage: string | null = null;
    let prevHasBall: boolean | null = null;
    let prevTouch: boolean | null = null;
    const tick = () => {
      const m = kneeLive.match;
      if (kneeLive.playing && m) {
        const blue = m.score[0], red = m.score[1];
        if (blue !== prevBlue) {
          prevBlue = blue;
          setText(blueScore.current, String(blue));
        }
        if (red !== prevRed) {
          prevRed = red;
          setText(redScore.current, String(red));
        }
        const ht = heroOf(m).team;
        if (ht !== prevTeam) {
          prevTeam = ht;
          if (blueDot.current) blueDot.current.style.boxShadow = ht === 0 ? "0 0 0 2px #fff" : "none";
          if (redDot.current) redDot.current.style.boxShadow = ht === 1 ? "0 0 0 2px #fff" : "none";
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
            boostBtn.current.style.opacity = b.count > 0 ? "1" : "0.45";
          }
        }
        const progPct = Math.round(b.progress * 100);
        if (progPct !== prevProg) {
          prevProg = progPct;
          if (boostBar.current) boostBar.current.style.width = progPct + "%";
        }
        const has = heroHasBall();
        const touch = kneeDevices.device === "touch";
        if (has !== prevHasBall || touch !== prevTouch) {
          prevHasBall = has;
          prevTouch = touch;
          if (boostBtn.current) boostBtn.current.style.display = touch ? "" : "none";
          if (callBtn.current) callBtn.current.style.display = touch && !has ? "inline-flex" : "none";
        }
        if (kneeLive.message !== prevMessage) {
          prevMessage = kneeLive.message;
          setText(message.current, prevMessage);
          if (message.current) message.current.style.display = prevMessage ? "block" : "none";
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
    background: "rgba(28,20,10,0.82)",
    border: "1.5px solid rgba(216,176,72,0.8)",
    boxShadow: "0 2px 10px rgba(0,0,0,0.4)",
    color: "#fff5cc",
    borderRadius: 999,
  };

  return (
    <div
      data-knee-hud
      data-testid="knee-ball-hud"
      className="pointer-events-none absolute inset-x-0 top-[max(0.65rem,env(safe-area-inset-top))] z-30 flex flex-col items-center gap-1.5 text-center"
      style={{
        paddingLeft: "max(0.5rem, env(safe-area-inset-left))",
        paddingRight: "max(0.5rem, env(safe-area-inset-right))",
        fontFamily: "'Trebuchet MS', sans-serif",
      }}
    >
      <div className="flex max-w-full items-center gap-2.5 px-3.5 py-1.5" style={chip}>
        <div className="flex items-center gap-1.5 text-lg font-extrabold tabular-nums" aria-live="polite">
          <span ref={blueDot} className="inline-block h-3.5 w-3.5 rounded-full" style={{ background: TEAM_COLORS[0] }} title="Blue" />
          <span ref={blueScore} className="text-[#8fc2ff]">0</span>
          <span className="text-xs text-[#d8b048]">–</span>
          <span ref={redScore} className="text-[#ff8f7a]">0</span>
          <span ref={redDot} className="inline-block h-3.5 w-3.5 rounded-full" style={{ background: TEAM_COLORS[1] }} title="Red" />
        </div>
        <span ref={clock} aria-label="Time left" role="timer" className="border-l border-[#d8b048]/45 pl-2.5 text-sm font-bold tabular-nums text-[#f6f1e6]">
          1:30
        </span>
        <button
          ref={boostBtn}
          type="button"
          data-testid="knee-ball-boost-btn"
          aria-label="Use speed boost"
          style={{ display: kneeDevices.device === "touch" ? undefined : "none" }}
          className="pointer-events-auto relative flex min-h-9 touch-none flex-col items-center justify-center rounded-full border border-[#6fd4ff]/70 bg-[#14304a]/90 px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap text-[#dff6ff] select-none"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => kneeBoost()}
        >
          <span ref={boostCount} className="leading-tight tabular-nums">⚡ 1/5</span>
          <span className="mt-0.5 block h-0.5 w-9 overflow-hidden rounded-full bg-white/20">
            <span ref={boostBar} className="block h-full rounded-full bg-[#6fd4ff]" style={{ width: "0%" }} />
          </span>
        </button>
        <button
          ref={callBtn}
          type="button"
          data-testid="knee-ball-call-btn"
          aria-label="Call for a pass"
          style={{ display: kneeDevices.device === "touch" && !heroHasBall() ? "inline-flex" : "none" }}
          title="Call for a pass (E / Space)"
          className="pointer-events-auto inline-flex min-h-9 touch-none items-center justify-center rounded-full border border-[#ffe27a]/70 bg-[#523b0e]/85 px-2.5 text-xs font-extrabold whitespace-nowrap text-[#fff3b8] select-none"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => kneeCallPass()}
        >
          ✋ Pass
        </button>
        <button
          type="button"
          className="pointer-events-auto min-h-9 touch-none rounded-full border-0 bg-white/10 px-2.5 text-xs font-bold whitespace-nowrap text-[#e6dfd2] select-none"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => kneeQuit()}
        >
          Leave
        </button>
      </div>
      <div
        ref={message}
        role="status"
        aria-live="polite"
        className="max-w-[min(28rem,92vw)] rounded-full px-3.5 py-1 text-sm leading-tight font-bold text-[#f6f1e6]"
        style={{ ...chip, display: "none" }}
      />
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

/** NUM-220: pre-match Team Color (Blue/Red) and Difficulty (1–9) picker near the knee ball field. */
function KneeSetupBar() {
  const [show, setShow] = useState(false);
  const [team, setTeam] = useState<0 | 1>(() => getHeroTeam());
  const [diff, setDiff] = useState<number>(() => getKneeDifficulty());

  useEffect(() => {
    const off = onKneeSettingsChange(() => {
      setTeam(getHeroTeam());
      setDiff(getKneeDifficulty());
    });
    const update = () => {
      const g = useGame.getState();
      const f = kneeLive.match?.field ?? kneeBallHome();
      const near = Math.hypot(live.x - f.x, live.z - f.z) < 42;
      const busy =
        kneeLive.playing || live.paused || live.menuOpen || live.cine || live.flyover || live.storybook ||
        live.storyOpen || live.house || live.dungeon || live.cave || live.doorUse || live.passedOut ||
        live.sleepPhase !== "" || live.dragonRide || live.cornMazeActive || g.screen !== "overworld" ||
        (g.currentWorld ?? "meadow") !== "meadow" || (live.realm && live.realm !== "surface");
      setShow(Boolean(near && !busy));
    };
    update();
    const id = window.setInterval(update, 250);
    return () => {
      off();
      window.clearInterval(id);
    };
  }, []);

  if (!show) return null;

  return (
    <div
      data-knee-hud
      data-testid="knee-ball-setup-bar"
      className="pointer-events-auto fixed z-30 flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2 text-xs font-bold shadow-lg select-none sm:text-sm"
      style={{
        right: "max(0.75rem, env(safe-area-inset-right))",
        bottom: "calc(max(0.75rem, env(safe-area-inset-bottom)) + 0.5rem)",
        background: "rgba(38,26,10,0.92)",
        border: "1.5px solid #d8b048",
        color: "#fff2b2",
        fontFamily: "'Trebuchet MS', sans-serif",
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-1">
        <span className="mr-0.5 text-[#f2df9b]">Team:</span>
        <button
          type="button"
          data-testid="knee-pick-blue"
          className="min-h-9 touch-none rounded-full px-3 py-1 font-extrabold transition"
          style={{
            background: team === 0 ? TEAM_COLORS[0] : "rgba(255,255,255,0.1)",
            color: "#ffffff",
            border: team === 0 ? "2px solid #ffffff" : "1px solid rgba(255,255,255,0.25)",
          }}
          onClick={() => setHeroTeam(0)}
        >
          Blue
        </button>
        <button
          type="button"
          data-testid="knee-pick-red"
          className="min-h-9 touch-none rounded-full px-3 py-1 font-extrabold transition"
          style={{
            background: team === 1 ? TEAM_COLORS[1] : "rgba(255,255,255,0.1)",
            color: "#ffffff",
            border: team === 1 ? "2px solid #ffffff" : "1px solid rgba(255,255,255,0.25)",
          }}
          onClick={() => setHeroTeam(1)}
        >
          Red
        </button>
      </div>
      <div className="flex items-center gap-1 border-l border-[#d8b048]/40 pl-2">
        <span className="mr-0.5 text-[#f2df9b]">Level:</span>
        <button
          type="button"
          data-testid="knee-diff-down"
          aria-label="Easier opponent"
          className="min-h-9 min-w-9 touch-none rounded-full bg-white/15 font-extrabold text-white"
          onClick={() => setKneeDifficulty(diff - 1)}
        >
          −
        </button>
        <span data-testid="knee-diff-val" className="min-w-[2.2rem] text-center text-sm font-extrabold tabular-nums text-white">
          {diff}/9
        </span>
        <button
          type="button"
          data-testid="knee-diff-up"
          aria-label="Harder opponent"
          className="min-h-9 min-w-9 touch-none rounded-full bg-white/15 font-extrabold text-white"
          onClick={() => setKneeDifficulty(diff + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}

/** NUM-220: dedicated mobile/touch "Pass to me!" button right above Boost when not holding the ball. */
function TouchCallButton() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => {
      setShow(kneeDevices.device === "touch" && !heroHasBall());
    }, 150);
    return () => window.clearInterval(id);
  }, []);
  if (!show) return null;
  return (
    <button
      type="button"
      data-knee-hud
      data-testid="knee-ball-touch-call"
      className="pointer-events-auto fixed z-30 flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 border-[#ffe27a] bg-[#523b0e]/90 font-extrabold text-[#fff4c2] shadow-lg select-none"
      style={{
        right: "max(1rem, env(safe-area-inset-right))",
        bottom: "calc(max(1rem, env(safe-area-inset-bottom)) + 12.2rem)",
        fontFamily: "'Trebuchet MS', sans-serif",
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        kneeCallPass();
      }}
    >
      <span className="text-lg leading-none">✋</span>
      <span className="text-xs leading-tight">Pass!</span>
    </button>
  );
}

/** NUM-220: sit on a sideline bench and watch a knee ball match while waiting for the next one. */
function BenchWatchButton() {
  const [mode, setMode] = useState<"sit" | "stand" | null>(null);
  useEffect(() => {
    const update = () => setMode(benchWatchButton());
    update();
    const id = window.setInterval(update, 180);
    return () => window.clearInterval(id);
  }, []);
  if (!mode) return null;
  return (
    <button
      type="button"
      data-knee-hud
      data-testid="knee-ball-bench-watch"
      className="pointer-events-auto fixed z-30 min-h-11 touch-none rounded-full border-2 border-[#d8b048] bg-[#2c1e0a]/90 px-4 py-2 text-sm font-extrabold text-[#fff2b2] shadow-lg select-none"
      style={{
        left: "50%",
        transform: "translateX(-50%)",
        bottom: "calc(max(1rem, env(safe-area-inset-bottom)) + 4.5rem)",
        fontFamily: "'Trebuchet MS', sans-serif",
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => {
        toggleKneeBenchWatch();
        setMode(benchWatchButton());
      }}
    >
      {mode === "sit" ? "🪑 Sit on bench & watch" : "Stand up"}
    </button>
  );
}
