import { useEffect, useRef, useState } from "react";
import { queueJump, queueRoll, queueSwing, queueTalk, queueThrow, queueTarget, queueTargetNext, queueBomb, queueSheathe, touchState, lookDrag, noteDown, noteUp } from "../input";
import { useGame } from "../store";
import { live } from "../world3d/live";
import { actionLabel } from "../actionLabel";
import { sfx, stopOcarina, setMusicDuck } from "../audio";

export function TouchPad({ hidden }: { hidden?: boolean }) {
  const doorQuiz = useGame((s) => s.doorQuiz);
  const combat = useGame((s) => s.combat);
  const hasBombs = useGame((s) => s.hasBombs);
  const hasSword = useGame((s) => s.hasSword);
  const hasShield = useGame((s) => s.hasShield);
  const hasOcarina = useGame((s) => s.hasOcarina);
  const hasHorse = useGame((s) => s.hasHorse);
  // Run 148 CINE_HUD: the stick and buttons stayed over the Vale flyover and the gem ceremony.
  const [cine, setCine] = useState(false);
  const [show, setShow] = useState(false);
  const [carry, setCarry] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [talkLabel, setTalkLabel] = useState("Talk");
  const [drawn, setDrawn] = useState(false);
  const [listen, setListen] = useState(false);
  const [flute, setFlute] = useState(false);
  const [locked, setLocked] = useState(false);
  const [focusHeld, setFocusHeld] = useState(false);

  useEffect(() => {
    const go = () => {
      const coarse = window.matchMedia("(pointer: coarse)").matches;
      setShow(coarse || navigator.maxTouchPoints > 0);
    };
    go();
    window.addEventListener("resize", go);
    const t = window.setInterval(() => {
      setCarry(Boolean(live.heldRock || live.heldWood || live.carry === "cucco"));
      setMounted(Boolean(live.mounted));
      setDrawn(Boolean(live.swordDrawn));
      // Q (listen) had no touch path. Same rule as the "listen" whisper cue: something to hear and you stood still.
      // Run 57: one prompt at a time — when the A button names an action, the round Listen button steps aside.
      setListen(Boolean(live.listen) && live.stillT > 0.9 && !live.talking && !actionLabel());
      setFlute(Boolean(live.ocarina));
      setCine(Boolean(live.flyover || live.ceremony)); // Run 148 CINE_HUD
      setTalkLabel(actionLabel() || (live.hint ? "Look" : ""));
      setLocked(Boolean(live.lock && live.lock.kind !== "focus"));
      // A no-target focus lock is still a lock: show Unlock so the second tap reads right.
      setFocusHeld(live.lock?.kind === "focus");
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
    },
    [],
  );

  if (!show || hidden || cine || doorQuiz || combat?.phase === "solve") return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <MoveStick />
      <LookPad />
      {flute ? (
        // Flute notes on touch (keyboard A S D F G H). The pad used to hide entirely while the flute was up, so touch
        // could only play songs from the backpack. Bottom centre, clear of the stick and the action cluster.
        <div className="pointer-events-none absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-10 flex -translate-x-1/2 gap-1.5" data-notes>
          {["A", "S", "D", "F", "G", "H"].map((n) => (
            <Act key={n} label={`♪${n}`} onDown={() => noteDown(n)} onUp={() => noteUp(n)} />
          ))}
        </div>
      ) : null}
      {flute ? (
        <div className="pointer-events-none absolute right-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-10">
          <Act label="Song" gold onDown={() => { live.ocarina = false; live.songBuf = ""; live.songOk = null; live.songLock = false; stopOcarina(); setMusicDuck(false); sfx.select(); }} onUp={() => {}} />
        </div>
      ) : null}
      <div className={`pointer-events-none absolute right-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 flex flex-col items-end gap-2 ${flute ? "hidden" : ""}`}>
        {listen ? <Act label="Listen" pop onDown={() => { touchState.listenQueued = true; }} onUp={() => {}} /> : null}
        <div className="flex items-end gap-2">
          {hasOcarina ? (
            <Act
              label="Song"
              onDown={() => {
                live.ocarina = !live.ocarina;
                live.songBuf = "";
                live.songOk = null;
                live.songLock = false;
                stopOcarina();
                setMusicDuck(live.ocarina);
                sfx.select();
              }}
              onUp={() => {}}
            />
          ) : null}
          <Act
            label="Cam"
            onDown={() => {
              touchState.camAlignQueued = true;
              sfx.select();
            }}
            onUp={() => {}}
          />
          {hasShield ? (
            <Act label="Guard" onDown={() => { touchState.shieldHeld = true; }} onUp={() => { touchState.shieldHeld = false; }} />
          ) : null}
          <Act
            label="Jump"
            onDown={(t) => {
              touchState.jumpHeld = true;
              // Event time, not handler time (a hitch delays the handler; see input.ts noteSpaceDown).
              touchState.jumpAt = t > 0 && t <= performance.now() + 5 ? t : performance.now();
            }}
            onUp={(t) => {
              const held = (t > 0 && t <= performance.now() + 5 ? t : performance.now()) - (touchState.jumpAt || 0);
              touchState.jumpHeld = false;
              // Same rule as the keyboard: a real tap jumps even if a hitch frame already set crouch.
              if (held < 160 && !live.talking) queueJump();
            }}
          />
        </div>
        <div className="flex items-end gap-3">
          {/* Contextual: big and gold-rimmed with a name (Talk/Mount/Open/...) only when something is there;
              otherwise a small faded "Look" so hidden talk-secrets stay reachable on touch. */}
          <Act
            key={talkLabel || "idle"}
            label={talkLabel || "Look"}
            big={Boolean(talkLabel)}
            faded={!talkLabel}
            pop={Boolean(talkLabel)}
            tone={talkLabel ? "a" : undefined}
            onDown={() => {
              touchState.talkHeld = true;
              queueTalk();
            }}
            onUp={() => {
              touchState.talkHeld = false;
            }}
          />
          {hasBombs ? (
            <Act
              label="Bomb"
              onDown={() => {
                queueBomb();
                touchState.bombHeld = true;
              }}
              onUp={() => {
                touchState.bombHeld = false;
              }}
            />
          ) : null}
          {hasSword ? (
            <Act
              label="B · Sword"
              big
              tone="b"
              onDown={() => {
                queueSwing();
                touchState.swingHeld = true;
              }}
              onUp={() => {
                touchState.swingHeld = false;
              }}
            />
          ) : null}
          {hasSword && drawn ? (
            <Act label="Sheath" onDown={() => queueSheathe()} onUp={() => {}} />
          ) : null}
        </div>
        <div className="flex items-end gap-2">
          <Act label={locked || focusHeld ? "▼ Unlock" : "▼ Lock"} gold onDown={() => queueTarget()} onUp={() => {}} />
          {locked ? <Act label="Next ▸" onDown={() => queueTargetNext()} onUp={() => {}} /> : null}
          {carry ? <Act label="Throw" onDown={() => queueThrow()} onUp={() => {}} /> : null}
          {mounted ? (
            <Act
              label="Brake"
              onDown={() => {
                touchState.brakeHeld = true;
              }}
              onUp={() => {
                touchState.brakeHeld = false;
              }}
            />
          ) : hasHorse ? (
            <Act
              label="Call"
              onDown={() => {
                live.horseCall = true;
                sfx.neigh();
              }}
              onUp={() => {}}
            />
          ) : null}
          <Act
            label="Slide"
            onDown={() => queueRoll()}
            onUp={() => {}}
          />
        </div>
      </div>
    </div>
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

function MoveStick() {
  const base = useRef<HTMLDivElement>(null);
  const nub = useRef<HTMLDivElement>(null);
  const origin = useRef({ x: 0, y: 0 });

  function setNub(dx: number, dy: number) {
    if (nub.current) nub.current.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function apply(clientX: number, clientY: number) {
    const r = 58;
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
      className="pointer-events-auto absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-4 flex size-40 items-center justify-center rounded-full border-2 border-[#c9a227]/55 bg-[#1a1410]/55 shadow-[inset_0_0_0_1px_#5a4818] touch-none select-none"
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
        className="size-16 rounded-full border-2 border-[#e8d48a] bg-[#c9a227]/80 shadow-md will-change-transform"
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
  tone?: "a" | "b";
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
      className={`pointer-events-auto select-none touch-none rounded-full border-2 font-semibold shadow-md ${faded ? "opacity-45" : ""} ${pop ? "act-pop" : ""} ${
        big
          ? "h-[4.6rem] min-w-[4.6rem] px-3 text-lg"
          : "h-14 min-w-14 px-2 text-xs"
      } ${
        tone === "a"
          ? "border-[#a8c8ff] bg-[#2a5fb0] text-white"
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
      {label}
    </button>
  );
}
