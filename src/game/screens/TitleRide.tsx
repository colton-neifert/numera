import { useEffect, useRef, useState } from "react";
import { RideCanvas } from "../intro/RideCanvas";
import { introMood } from "../intro/mood";
import { playTheme, unlockAudio } from "../audio";

/**
 * Run 152 TITLE (Payton): the title is a dark dusk ride (the hero on his horse, cut between four camera angles).
 * - First tap: the NUMERIA logo (the I is a sword) rises in and the title music starts.
 * - Next tap: start (file select).
 * - Left alone for 30 s, the attract video plays (real game footage); any tap goes back to the title.
 */
const IDLE = 30;
export const ATTRACT_SRC = "/game/attract/attract.mp4";
const ATTRACT_ON_IDLE = false;

export function NumeriaLogo({ className = "" }: { className?: string }) {
  return (
    <h1 className={`font-display flex items-end justify-center leading-none font-semibold tracking-[0.06em] ${className}`} aria-label="Numeria">
      <span className="title-gold">NUMER</span>
      <svg viewBox="0 0 40 140" className="mx-[0.04em] h-[1.18em] w-[0.36em] -translate-y-[0.04em] drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]" aria-hidden>
        <defs>
          <linearGradient id="nb" x1="0" x2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.5" stopColor="#dfe6f0" />
            <stop offset="1" stopColor="#9aa6b8" />
          </linearGradient>
          <linearGradient id="ng" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff1b0" />
            <stop offset="1" stopColor="#c8901e" />
          </linearGradient>
        </defs>
        <polygon points="20,2 27,16 27,98 13,98 13,16" fill="url(#nb)" />
        <line x1="20" y1="14" x2="20" y2="96" stroke="#8a96a8" strokeWidth="1.4" />
        <rect x="2" y="98" width="36" height="7" rx="3" fill="url(#ng)" />
        <rect x="16" y="105" width="8" height="22" rx="2" fill="#6a3e22" />
        <circle cx="20" cy="132" r="6" fill="url(#ng)" />
      </svg>
      <span className="title-gold">A</span>
    </h1>
  );
}

export function TitleRide({ onStart }: { onStart: () => void }) {
  const [mode, setMode] = useState<"dusk" | "title" | "attract">("dusk");
  const idle = useRef(0);
  const fadeEl = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const w = window as Window & { __titleMode?: (m: string) => void };
    w.__titleMode = (m) => setMode(m as typeof mode);
    return () => {
      delete w.__titleMode;
    };
  }, []);

  // Idle clock: 30 s with no input on the dusk or title screen starts the attract video.
  useEffect(() => {
    idle.current = 0;
    // Run 154 STORY_FIX (Payton: "it plays over and over"): the old attract video (pre-Oakstead-Field footage) looped
    // every 30 s of idle. It no longer starts on its own; the title just stays on the sunset ride.
    if (mode === "attract" || !ATTRACT_ON_IDLE) return;
    const t = window.setInterval(() => {
      idle.current += 1;
      if (idle.current >= IDLE) setMode("attract");
    }, 1000);
    return () => window.clearInterval(t);
  }, [mode]);

  // The ride's shot-change fade (RideCanvas writes introMood.rideFade).
  useEffect(() => {
    let raf = 0;
    const f = () => {
      if (fadeEl.current) fadeEl.current.style.opacity = String(introMood.rideFade ?? 0);
      raf = requestAnimationFrame(f);
    };
    f();
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (mode === "title") playTheme("chamber");
    else playTheme("none");
  }, [mode]);

  const tap = () => {
    idle.current = 0;
    try {
      unlockAudio();
    } catch {
      /* audio must never block */
    }
    if (mode === "dusk" || mode === "attract") setMode("title");
    else onStart();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === "Tab" || k === "Shift" || k === "Meta" || k === "Control" || k === "Alt") return;
      e.preventDefault();
      tap();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="absolute inset-0 z-20" data-testid="title-ride" data-mode={mode}>
      {mode !== "attract" ? <RideCanvas /> : null}
      <div ref={fadeEl} className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: 0 }} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(8,4,16,0.65))]" />
      {mode === "attract" ? (
        <video ref={vid} className="absolute inset-0 size-full object-cover" src={ATTRACT_SRC} autoPlay muted playsInline onEnded={() => setMode("title")} onError={() => setMode("title")} data-testid="attract" />
      ) : null}
      <button
        type="button"
        aria-label={mode === "title" ? "Tap to start" : "Tap"}
        className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center px-6 pb-24 text-center touch-manipulation"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          tap();
        }}
      >
        {mode === "title" ? (
          <div className="title-rise pointer-events-none flex flex-col items-center">
            <p className="text-[12px] tracking-[0.46em] text-white/60 uppercase">The Legend of</p>
            <NumeriaLogo className="mt-4 text-6xl sm:text-8xl" />
            <p className="mt-12 animate-pulse rounded-full border border-white/25 bg-black/35 px-6 py-3 text-base tracking-[0.28em] text-white uppercase">Tap to start</p>
          </div>
        ) : mode === "dusk" ? (
          <p className="pointer-events-none absolute bottom-16 animate-pulse text-sm tracking-[0.4em] text-white/70 uppercase">Tap</p>
        ) : (
          <p className="pointer-events-none absolute bottom-6 rounded bg-black/40 px-3 py-1 text-xs tracking-[0.3em] text-white/80 uppercase">Tap for the title</p>
        )}
      </button>
    </div>
  );
}
