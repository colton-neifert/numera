import { HudIcon } from "./ItemArt";
import { useEffect, useRef, useState } from "react";
import { queueJump, queueTarget, queueTargetNext, touchState, lookDrag, noteDown, noteUp } from "../input";
import { useSmallScreen } from "../useSmallScreen";
import { useGame } from "../store";
import { live } from "../world3d/live";
import { sfx, stopOcarina, stopHarp, setMusicDuck } from "../audio";
import { useKneePlaying } from "./useKneePlaying";
import { heroHasBall, kneeLive } from "../world3d/kneeBallLive";
import { touchAimAbort, touchAimCancel, touchAimDrag, touchAimEnd, touchAimMove, touchAimStart, kneeGesture } from "../world3d/kneeBallTouch";

/** mapLift (px): how far the right-hand buttons sit above the bottom-right minimap (0 when there is no map). */
export function TouchPad({ hidden, mapLift = 0 }: { hidden?: boolean; mapLift?: number }) {
  const doorQuiz = useGame((s) => s.doorQuiz);
  const combat = useGame((s) => s.combat);
  const hasShield = useGame((s) => s.hasShield);
  // Run 148 CINE_HUD: the stick and buttons stayed over the Vale flyover and the gem ceremony.
  const [cine, setCine] = useState(false);
  const [show, setShow] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [flute, setFlute] = useState(false);
  const [locked, setLocked] = useState(false);
  const [focusHeld, setFocusHeld] = useState(false);
  const [sprintOn, setSprintOn] = useState(false);
  const [winded, setWinded] = useState(false);
  const sm = useSmallScreen();
  const knee = useKneePlaying();

  useEffect(() => {
    const go = () => {
      const coarse = window.matchMedia("(pointer: coarse)").matches;
      setShow(coarse || navigator.maxTouchPoints > 0);
    };
    go();
    window.addEventListener("resize", go);
    const t = window.setInterval(() => {
      setMounted(Boolean(live.mounted));
      setFlute(Boolean(live.ocarina));
      setCine(Boolean(live.flyover || live.ceremony)); // Run 148 CINE_HUD
      setLocked(Boolean(live.lock && live.lock.kind !== "focus"));
      // A no-target focus lock is still a lock: show Unlock so the second tap reads right.
      setFocusHeld(live.lock?.kind === "focus");
      setSprintOn(touchState.sprintToggle);
      setWinded(Boolean(live.winded));
    }, 200);
    return () => {
      window.removeEventListener("resize", go);
      window.clearInterval(t);
    };
  }, []);

  useEffect(
    () => () => {
      touchState.stickX = 0;
      touchState.stickY = 0;
      touchState.talkHeld = false;
      touchState.swingHeld = false;
      touchState.shieldHeld = false;
      touchState.slideHeld = false;
      touchState.jumpHeld = false;
      touchState.brakeHeld = false;
      touchState.sprintToggle = false;
    },
    [],
  );

  if (!show || hidden || cine || doorQuiz || combat?.phase === "solve") return null;

  return (
    <div className="touch-pad-root pointer-events-none absolute inset-0 z-20">
      <MoveStick sm={sm} />
      {knee ? (
        <KneeBallTouch sm={sm} mapLift={mapLift} />
      ) : (
        <>
      <LookPad />
      {flute ? (
        // Flute notes on touch (keyboard A S D F G H). The pad used to hide entirely while the flute was up, so touch
        // could only play songs from the backpack. Bottom centre, clear of the stick and the action cluster.
        <div className="pointer-events-none absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-10 flex -translate-x-1/2 gap-1.5" data-notes>
          {["A", "S", "D", "F", "G", "H"].map((n) => (
            <Act sm={sm} key={n} label={`♪${n}`} onDown={() => noteDown(n)} onUp={() => noteUp(n)} />
          ))}
        </div>
      ) : null}
      {flute ? (
        <div className="pointer-events-none absolute right-[max(0.75rem,env(safe-area-inset-right))] z-10" style={{ bottom: `calc(max(1rem, env(safe-area-inset-bottom)) + ${mapLift}px)` }}>
          <Act sm={sm} label="Song" gold onDown={() => { live.ocarina = false; live.songBuf = ""; live.songOk = null; live.songLock = false; stopOcarina(); stopHarp(); setMusicDuck(false); sfx.select(); }} onUp={() => {}} />
        </div>
      ) : null}
      {/* Run 158 MOBILE_HUD (Payton): the thumb cluster is down to three: R (shield), Z (lock / centre the camera) and
          Jump. B and A are the real buttons up in the top-right OoT cluster; A takes every context action (and Look,
          Throw, Listen, Put away); Bomb and Song live on the C buttons; Call is in the ☰ menu; Cam is Z with
          nothing to lock. Next and Brake still appear only while they mean something. */}
      <div className={`pointer-events-none absolute right-[max(0.75rem,env(safe-area-inset-right))] z-10 flex flex-col items-end ${sm ? "gap-1.5" : "gap-2"} ${flute ? "hidden" : ""}`} style={{ bottom: `calc(max(1rem, env(safe-area-inset-bottom)) + ${mapLift}px)` }}>
        {locked || mounted ? (
          <div className="flex items-end gap-2">
            {locked ? <Act sm={sm} label="Next ▸" onDown={() => queueTargetNext()} onUp={() => {}} /> : null}
            {mounted ? (
              <Act
                sm={sm}
                label="Brake"
                onDown={() => {
                  touchState.brakeHeld = true;
                }}
                onUp={() => {
                  touchState.brakeHeld = false;
                }}
              />
            ) : null}
          </div>
        ) : null}
        {hasShield && !mounted ? (
          <Act sm={sm} label="R · Guard" icon="shield" tone="r" onDown={() => { touchState.shieldHeld = true; }} onUp={() => { touchState.shieldHeld = false; }} />
        ) : null}
        <div className="flex items-end gap-2">
          {/* Run 294 SPRINT: a toggle on iPad (tap once, then run with the stick); lets go when winded or stopped. */}
          {!mounted ? (
            <Act
              sm={sm}
              label={winded ? "Puff…" : sprintOn ? "Sprint ✓" : "Sprint"}
              gold={sprintOn}
              faded={winded}
              onDown={() => {
                if (live.winded) return;
                touchState.sprintToggle = !touchState.sprintToggle;
                setSprintOn(touchState.sprintToggle);
              }}
              onUp={() => {}}
            />
          ) : null}
          <Act sm={sm} label={locked || focusHeld ? "Z · Off" : "Z · Lock"} gold onDown={() => queueTarget()} onUp={() => {}} />
          <Act
            sm={sm}
            label="Jump"
            onDown={(t) => {
              touchState.jumpHeld = true;
              // Event time, not handler time (a hitch delays the handler; see input.ts noteSpaceDown).
              touchState.jumpAt = t > 0 && t <= performance.now() + 5 ? t : performance.now();
              // Run 152 JUMP (Payton): jump the moment the button goes down (it used to wait for release, and a
              // press longer than 0.16 s crouched instead).
              if (!live.talking) queueJump();
            }}
            onUp={() => {
              touchState.jumpHeld = false;
            }}
          />
        </div>
      </div>
        </>
      )}
    </div>
  );
}

function KneeBallTouch({ sm, mapLift }: { sm?: boolean; mapLift: number }) {
  const [view, setView] = useState(() => (heroHasBall() ? 1 : 0) | (kneeLive.aim ? 2 : 0));
  const side = useRef({ id: -1, x: 0, y: 0, aim: false });

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setView((heroHasBall() ? 1 : 0) | (kneeLive.aim ? 2 : 0));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      touchAimAbort();
    };
  }, []);

  const has = (view & 1) !== 0;
  const aiming = (view & 2) !== 0;

  return (
    <>
      <div
        data-testid="knee-look"
        className="pointer-events-auto absolute inset-y-0 right-0 w-[62%] touch-none"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (side.current.id !== -1 && side.current.id !== e.pointerId) return;
          const aim = Boolean((kneeLive.aim && !kneeLive.aim.preview) || (kneeGesture.id !== -1 && kneeGesture.aiming));
          side.current = { id: e.pointerId, x: e.clientX, y: e.clientY, aim };
          if (!aim) side.current.aim = touchAimStart(e.pointerId, e.clientX, e.clientY, true);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const t = side.current;
          if (t.id !== e.pointerId) return;
          const dx = e.clientX - t.x, dy = e.clientY - t.y;
          t.x = e.clientX;
          t.y = e.clientY;
          if (kneeGesture.id === e.pointerId) touchAimMove(e.pointerId, e.clientX, e.clientY);
          else if (t.aim || kneeLive.aim) touchAimDrag(dx, dy);
          else if (!live.paused && !live.talking) {
            lookDrag.x -= dx * 0.0075;
            lookDrag.y += dy * 0.0045;
          }
        }}
        onPointerUp={(e) => {
          if (side.current.id !== e.pointerId) return;
          side.current.id = -1;
          touchAimEnd(e.pointerId, e.clientX, e.clientY);
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onPointerCancel={(e) => {
          if (side.current.id !== e.pointerId) return;
          side.current.id = -1;
          touchAimAbort(e.pointerId);
        }}
        onLostPointerCapture={(e) => {
          if (side.current.id !== e.pointerId) return;
          side.current.id = -1;
          touchAimAbort(e.pointerId);
        }}
      />
      <div
        className="pointer-events-none absolute right-[max(0.75rem,env(safe-area-inset-right))] z-10 flex items-center gap-3"
        style={{ bottom: `calc(max(1rem, env(safe-area-inset-bottom)) + ${mapLift}px)` }}
      >
        {aiming ? (
          <button
            type="button"
            data-act="Knee Cancel"
            className="pointer-events-auto min-h-11 touch-none rounded-full border-0 bg-[#1a1410]/85 px-4 text-sm font-semibold text-[#f6f1e6] shadow-md select-none"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              touchAimCancel();
            }}
            onClick={(e) => {
              // Keyboard activation; pointer activation already cancelled on pointer down.
              if (e.detail === 0) touchAimCancel();
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            Cancel
          </button>
        ) : null}
        <button
          type="button"
          data-act={has ? "Knee Throw" : "Knee Tackle"}
          aria-label={has ? "Throw" : "Tackle"}
          className={`pointer-events-auto touch-none rounded-full border border-[#a8c8ff] font-display font-bold text-white shadow-lg select-none [text-shadow:0_1px_2px_#000] ${
            sm ? "size-[5.5rem] text-lg" : "size-28 text-2xl"
          } ${aiming ? "bg-[#c9a227] text-[#1a1410]" : "bg-[#2a5fb0]"}`}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.pointerType === "mouse" && e.button !== 0) return;
            if (touchAimStart(e.pointerId, e.clientX, e.clientY)) {
              e.currentTarget.setPointerCapture(e.pointerId);
            }
          }}
          onPointerMove={(e) => {
            e.stopPropagation();
            touchAimMove(e.pointerId, e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            touchAimEnd(e.pointerId, e.clientX, e.clientY);
            if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          }}
          onPointerCancel={(e) => touchAimAbort(e.pointerId)}
          onLostPointerCapture={(e) => touchAimAbort(e.pointerId)}
          onContextMenu={(e) => e.preventDefault()}
        >
          {has ? "Throw" : "Tackle"}
        </button>
      </div>
    </>
  );
}

function LookPad() {
  const last = useRef({ x: 0, y: 0 });
  return (
    <div
      className="pointer-events-auto absolute inset-y-0 right-0 w-[62%] touch-none"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        last.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const dx = e.clientX - last.current.x;
        const dy = e.clientY - last.current.y;
        last.current = { x: e.clientX, y: e.clientY };
        lookDrag.x -= dx * 0.0075;
        lookDrag.y += dy * 0.0045;
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      }}
    />
  );
}

function MoveStick({ sm }: { sm?: boolean }) {
  const base = useRef<HTMLDivElement>(null);
  const nub = useRef<HTMLDivElement>(null);
  const origin = useRef({ x: 0, y: 0 });

  function setNub(dx: number, dy: number) {
    if (nub.current) nub.current.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function apply(clientX: number, clientY: number) {
    const r = sm ? 42 : 58;
    let dx = clientX - origin.current.x;
    let dy = clientY - origin.current.y;
    const m = Math.hypot(dx, dy);
    if (m > r) {
      dx = (dx / m) * r;
      dy = (dy / m) * r;
    }
    touchState.stickX = dx / r;
    touchState.stickY = dy / r;
    setNub(dx, dy);
  }

  function clear() {
    touchState.stickX = 0;
    touchState.stickY = 0;
    setNub(0, 0);
  }

  return (
    <div
      ref={base}
      className={`pointer-events-auto absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] ${sm ? "left-[max(0.75rem,env(safe-area-inset-left))] size-[7.5rem]" : "left-[max(1rem,env(safe-area-inset-left))] size-40"} flex items-center justify-center rounded-full border-0 bg-[#1a1410]/50 shadow-[0_2px_8px_rgba(0,0,0,0.4)] touch-none select-none touch-stick`}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const box = e.currentTarget.getBoundingClientRect();
        origin.current = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        apply(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        apply(e.clientX, e.clientY);
      }}
      onPointerUp={clear}
      onPointerCancel={clear}
      onLostPointerCapture={clear}
    >
      <div
        ref={nub}
        className={`${sm ? "size-12" : "size-16"} rounded-full border-0 bg-[#c9a227]/80 shadow-md will-change-transform`}
      />
    </div>
  );
}

function Act({
  label,
  onDown,
  onUp,
  big,
  primary,
  gold,
  faded,
  pop,
  tone,
  sm,
  icon,
}: {
  label: string;
  onDown: (t: number) => void;
  onUp: (t: number) => void;
  big?: boolean;
  primary?: boolean;
  gold?: boolean;
  faded?: boolean;
  pop?: boolean;
  /** OoT button colours: A blue (action), B green (sword). */
  tone?: "a" | "b" | "r";
  /** Run 158 MOBILE_HUD: phone size, 44 px (still a comfortable tap). */
  sm?: boolean;
  /** Run 418 REAL_ICONS_418: drawn picture (HudIcon id) shown with a small key tag. */
  icon?: string;
}) {
  // Run 113: a held button that unmounts never got its pointerup: holding the context button to talk hid the
  // pad (the talk opens) and touchState.talkHeld stayed true through the talk and after it (a stuck F: the next
  // stone you walked up to was grabbed). Same when the label changed under the finger and the button remounted.
  // Release on unmount and on lost capture, once per press.
  const held = useRef(false);
  const upRef = useRef(onUp);
  upRef.current = onUp;
  useEffect(
    () => () => {
      if (held.current) {
        held.current = false;
        upRef.current(performance.now());
      }
    },
    [],
  );
  const release = (t: number) => {
    if (!held.current) return;
    held.current = false;
    onUp(t);
  };
  return (
    <button
      type="button"
      data-act={label}
      className={`pointer-events-auto select-none touch-none rounded-full border-0 font-semibold shadow-md ${faded ? "opacity-45" : ""} ${pop ? "act-pop" : ""} ${
        big
          ? "h-[4.6rem] min-w-[4.6rem] px-3 text-lg"
          : sm
          ? "h-11 min-w-11 px-1.5 text-[11px]"
          : "h-[3.25rem] min-w-[3.25rem] px-2 text-xs"
      } ${
        tone === "a"
          ? "border-[#a8c8ff] bg-[#2a5fb0] text-white"
          : tone === "r"
          ? "border-[#ffe9a0] bg-[radial-gradient(circle_at_35%_30%,#9aa4b0,#5a6470_70%,#3a424c)] text-white"
          : tone === "b"
          ? "border-[#9fe0a0] bg-[#2f8a3a] text-white"
          : gold
          ? "border-[#ffe44a] bg-[#f4d050] text-[#1a1410]"
          : primary
          ? "border-[#c9a227] bg-[#c9a227] text-[#1a1410]"
          : "border-[#c9a227]/70 bg-[#1a1410]/80 text-[#f6f1e6]"
      }`}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        held.current = true;
        onDown(e.timeStamp);
      }}
      onPointerUp={(e) => release(e.timeStamp)}
      onPointerCancel={(e) => release(e.timeStamp)}
      onLostPointerCapture={(e) => release(e.timeStamp)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {icon ? (
        <span className="flex flex-col items-center leading-none">
          <HudIcon id={icon} className={sm ? "size-6" : "size-7"} />
          <span className="mt-0.5 text-[10px] font-bold text-[#ffe9a0] [text-shadow:0_1px_1px_#000]">{label.split(" · ")[0]}</span>
        </span>
      ) : (
        label
      )}
    </button>
  );
}
