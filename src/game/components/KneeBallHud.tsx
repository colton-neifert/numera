import { useGame } from "../store";
import { live } from "../world3d/live";
import { flagManWorld, joinKneeBall, KNEE_FLAGMAN_FAR_M } from "../world3d/kneeBallActs";
import { kneeBallHome } from "../world3d/kneeBallRules";
import { closeKneeInvitation, JOIN_WINDOW_S, kneeInvitationOpen, kneeTestKitOn, windowAt } from "../world3d/kneeTournament";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { heroHasBall, kneeLive } from "../world3d/kneeBallLive";
import { fmtClock } from "../world3d/kneeBallRules";
import { kneeDevices, kneeQuit, type KneeDevice } from "../world3d/kneeBallControls";
import { useKneePlaying } from "./useKneePlaying";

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
  // Keep tracking visits and matches while this banner is hidden or replaced by the score.
  useEffect(() => {
    const id = window.setInterval(trackInvitation, 250);
    return () => window.clearInterval(id);
  }, []);
  if (hidden) return null;
  return playing ? <ScorePanel /> : <TournamentInvite />;
}

function trackInvitation() {
  const f = kneeLive.match?.field ?? kneeBallHome();
  const flag = flagManWorld(f);
  const far = Boolean(live.house) || Math.hypot(live.x - flag.x, live.z - flag.z) > KNEE_FLAGMAN_FAR_M;
  return kneeInvitationOpen(live.day, f, live.x, live.z, far, kneeLive.playing || kneeLive.pendingJoin);
}

/** An invitation during the join window, so a far-away or indoor hero can still pick Play. With the test kit, any time. */
function TournamentInvite() {
  const [view, setView] = useState({ show: false, seconds: 0, test: false });
  useEffect(() => {
    const update = () => {
      const g = useGame.getState();
      const win = windowAt(live.day);
      const test = kneeTestKitOn();
      const invited = trackInvitation();
      const busy =
        kneeLive.playing || kneeLive.pendingJoin || live.talking || live.pendingTalk || live.paused || live.menuOpen ||
        live.cine || live.flyover || live.storybook || live.storyOpen || live.dungeon || live.cave ||
        live.doorUse || live.doorMath || g.doorQuiz || live.dragonRide || live.cornMazeActive || live.passedOut ||
        live.sleepPhase !== "" || live.dine || g.screen !== "overworld" || (g.currentWorld ?? "meadow") !== "meadow" ||
        (live.realm && live.realm !== "surface");
      const available = Boolean((win || test) && (kneeLive.match || live.house));
      const show = Boolean(!busy && available && invited);
      const seconds = win ? Math.max(1, Math.ceil(JOIN_WINDOW_S - win.since)) : 0;
      const isTest = test && !win;
      setView((v) => (v.show === show && v.seconds === seconds && v.test === isTest ? v : { show, seconds, test: isTest }));
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, []);
  if (!view.show) return null;
  const button: CSSProperties = {
    pointerEvents: "auto", touchAction: "none", minHeight: 44, border: 0, borderRadius: 999,
    padding: "0 16px", fontWeight: 800, fontSize: 15, cursor: "pointer",
  };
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
      onPointerDown={(e) => e.stopPropagation()}
    >
      <span>{view.test ? "Knee ball (test kit)" : "Knee ball tournament · " + view.seconds + " s to join"}</span>
      <button
        type="button"
        style={{ ...button, background: "#2457c5", color: "#fff" }}
        onClick={() => {
          if (joinKneeBall()) closeKneeInvitation(live.day);
          setView((v) => ({ ...v, show: false }));
        }}
      >
        Play!
      </button>
      <button
        type="button"
        style={{ ...button, background: "rgba(26,20,16,0.8)", color: "#f6f1e6" }}
        onClick={() => {
          closeKneeInvitation(live.day);
          setView((v) => ({ ...v, show: false }));
        }}
      >
        Not now
      </button>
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
