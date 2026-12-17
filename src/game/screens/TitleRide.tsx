import { useEffect, useRef, useState } from "react";
import { playTheme, unlockAudio } from "../audio";
import { TitlePeakScene } from "./TitlePeak";

/**
 * Run 152 TITLE (Payton): the title.
 * Run 451 PEAK_OPENING (Payton 12/10): the horse-ride title is gone. The game opens on one painted picture: the hero
 * on a very tall mountain peak, one foot up on a rock, sword out, looking over forests and land far below at sunset
 * (an original oil-style painting, public/game/title/peak-opening.jpg). A slow push-in runs for a few seconds, then
 * the NUMERIA logo rises in. A tap, any key or the controller's A skips straight to the logo; the next tap starts.
 * - Left alone for 30 s, the attract video plays (real game footage); any tap goes back to the title.
 * NUM-63 TITLE_PEAK (Kal t1284u-t1295u): the painting is replaced by the REAL 3D hero on the island's real highest
 * summit at a warm painted sunset (TitlePeak.tsx / world3d/titlePeak.ts), same pose and framing, logo still in the
 * upper-right sky. The painting stays only as the fallback when the device has no WebGL (or ?paintedtitle).
 */
/** Seconds of slow push-in before the logo rises on its own. */
export const PEAK_CINE_S = 7;
export const PEAK_SRC = "/game/title/peak-opening.jpg";
const IDLE = 30;
export const ATTRACT_SRC = "/game/attract/attract.mp4";
const ATTRACT_ON_IDLE = false;

/** NUM-63: the live 3D peak shows unless WebGL is missing (or ?paintedtitle asks for the old painting). */
export function liveTitleOk(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (new URLSearchParams(window.location.search).has("paintedtitle")) return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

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
  const vid = useRef<HTMLVideoElement>(null);
  const [live3d] = useState(liveTitleOk);
  const [peakReady, setPeakReady] = useState(false);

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

  // The painted opening: after PEAK_CINE_S the logo rises on its own.
  useEffect(() => {
    if (mode !== "dusk") return;
    const t = window.setTimeout(() => setMode("title"), PEAK_CINE_S * 1000);
    return () => window.clearTimeout(t);
  }, [mode]);

  useEffect(() => {
    if (mode === "title") playTheme("chamber");
    else playTheme("none");
  }, [mode]);

  const tapRef = useRef<() => void>(() => {});
  // Controller: A (button 0) acts like a tap (edge-triggered).
  useEffect(() => {
    let id = 0;
    let prev = false;
    const tick = () => {
      const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
      let a = false;
      for (const p of pads) if (p) a = a || Boolean(p.buttons[0]?.pressed);
      if (a && !prev) tapRef.current();
      prev = a;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);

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

  tapRef.current = tap;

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
      {mode !== "attract" ? (
        <div className="peak-open absolute inset-0 overflow-hidden bg-[#2a1a2a]" data-testid="peak-opening">
          {live3d ? (
            <>
              <TitlePeakScene onReady={() => setPeakReady(true)} />
              {/* Black until the first frames are drawn, then the sunset fades in. */}
              <div className={`pointer-events-none absolute inset-0 bg-black transition-opacity duration-[1400ms] ${peakReady ? "opacity-0" : "opacity-100"}`} />
            </>
          ) : (
            <img src={PEAK_SRC} alt="" draggable={false} className="peak-open-img absolute inset-0 size-full object-cover" />
          )}
          {/* Soft shade in the top middle so the logo reads over the bright sunset sky. */}
          <div className={`pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_50%_45%,rgba(20,8,16,0.42)_0%,rgba(20,8,16,0)_100%)] transition-opacity duration-[1200ms] ${mode === "title" ? "opacity-100" : "opacity-0"}`} />
        </div>
      ) : null}
      {mode === "attract" ? (
        <video ref={vid} className="absolute inset-0 size-full object-cover" src={ATTRACT_SRC} autoPlay muted playsInline onEnded={() => setMode("title")} onError={() => setMode("title")} data-testid="attract" />
      ) : null}
      <button
        type="button"
        aria-label={mode === "title" ? "Tap to start" : "Tap"}
        className="absolute inset-0 flex cursor-pointer flex-col items-end justify-start px-6 pt-[11%] pr-[9%] text-center touch-manipulation" /* Run 451: logo in the sky, upper right, clear of the hero */
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          tap();
        }}
      >
        {mode === "title" ? (
          <div className="title-rise pointer-events-none flex w-[52%] flex-col items-center">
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
