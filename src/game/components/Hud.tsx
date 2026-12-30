import { HudIcon } from "./ItemArt";
import { useEffect, useLayoutEffect, useRef, useId, useState, memo } from "react";
import { toastMaxWidth, toastShiftX } from "../toastFit";
import type { GemId } from "../content";
import { GEM_META, GEM_ORDER } from "../content";
import { live } from "../world3d/live";
import { VX, VZ } from "../world3d/village";
import { secretToast } from "../world3d/discovery";
import { askClue, type HintSnap } from "../askHint";
import { useGame } from "../store";
import { sfx } from "../audio";

export const HP_PER_HEART = 4;

export function Hearts({ hp, max, size = 15 }: { hp: number; max: number; size?: number; extra?: number }) {
  const total = Math.max(1, Math.min(24, Math.round(max / HP_PER_HEART)));
  const fill = Math.min(hp, max) / HP_PER_HEART;
  const states = Array.from({ length: total }, (_, i) => {
    const left = fill - i;
    return left >= 0.99 ? "full" : left >= 0.4 ? "half" : "empty";
  }) as ("full" | "half" | "empty")[];
  // Run 158 b27 HEART_PULSE (Payton, OoT): the last heart that still has health in it beats gently (CSS transform
  // only, so it stays on the compositor on iPad). It moves as health changes.
  let beat = -1;
  for (let i = states.length - 1; i >= 0; i--) if (states[i] !== "empty") { beat = i; break; }
  // NUM-106 (Kal): yellow bonus hearts from hearty dishes sit right after the red hearts, bright golden-yellow.
  const yellow = Math.max(0, hp - max) / HP_PER_HEART;
  const yellowStates = Array.from({ length: Math.min(8, Math.ceil(yellow - 1e-6)) }, (_, i) => (yellow - i >= 0.99 ? "full" : "half")) as ("full" | "half")[];
  return (
    <div className="heart-row" aria-label={yellowStates.length ? `${Math.min(hp, max)} of ${max} health, ${Math.round(yellow * 4) / 4} yellow bonus hearts` : `${Math.min(hp, max)} of ${max} health`}>
      {states.map((state, i) => (
        <HeartIcon key={i} state={state} size={size} beat={i === beat} />
      ))}
      {yellowStates.map((state, i) => (
        <HeartIcon key={`y${i}`} state={state} size={size} yellow />
      ))}
    </div>
  );
}

const HEART_PATH =
  "M12 21.35 10.55 20.03C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";

/** Run 157 (Payton): heart gains as heart icons, not numbers. Takes hp (4 per heart) or a "+1½" style label. */
export function HeartGain({ hp, label, size = 14, className = "" }: { hp?: number; label?: string; size?: number; className?: string }) {
  if (label === "All") return <span className={className}>All <HeartIcon state="full" size={size} /></span>;
  let h = hp != null ? hp / HP_PER_HEART : 0;
  if (label != null) {
    const m = label.replace("+", "");
    h = (parseInt(m, 10) || 0) + (m.includes("½") ? 0.5 : 0);
  }
  const whole = Math.floor(h + 1e-6);
  const half = h - whole >= 0.4;
  return (
    <span className={`inline-flex items-center gap-[1px] align-middle ${className}`} aria-label={`plus ${h} hearts`}>
      <span className="mr-[1px]">+</span>
      {Array.from({ length: whole }, (_, i) => <HeartIcon key={i} state="full" size={size} />)}
      {half ? <HeartIcon state="half" size={size} /> : null}
    </span>
  );
}

export function HeartIcon({ state, size, beat = false, yellow = false }: { state: "full" | "half" | "empty"; size: number; beat?: boolean; yellow?: boolean }) {
  const gid = useId().replace(/:/g, "");
  // Run 430 HUD_CLEAN (Payton): plain solid red hearts with a gold outline, no shiny highlight, no gradient.
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`heart-icon ${state}${beat ? " heart-beat" : ""}${yellow ? " heart-yellow" : ""}`}
      aria-hidden
    >
      {state === "half" ? (
        <defs>
          <clipPath id={`${gid}c`}>
            <rect x="0" y="0" width="12" height="24" />
          </clipPath>
        </defs>
      ) : null}
      {/* Dark base: the whole empty heart, and the right half of a half heart. */}
      <path d={HEART_PATH} className="heart-empty" />
      {state !== "empty" ? (
        <path d={HEART_PATH} className="heart-fill" clipPath={state === "half" ? `url(#${gid}c)` : undefined} />
      ) : null}
      <path d={HEART_PATH} className="heart-rim" />
    </svg>
  );
}

/** Run 177 RUPEE_POP: OoT-style bump when the wallet gains coins. */
export function Rupees({ n, max }: { n: number; max?: number }) {
  const prev = useRef(n);
  const [pop, setPop] = useState(false);
  useEffect(() => {
    if (n > prev.current) {
      setPop(false);
      // re-trigger animation
      requestAnimationFrame(() => setPop(true));
      const t = window.setTimeout(() => setPop(false), 420);
      prev.current = n;
      return () => window.clearTimeout(t);
    }
    prev.current = n;
  }, [n]);
  return (
    <span className={`rupee-count${pop ? " rupee-pop" : ""}`} aria-label={`${n} glimmers`}>
      <RupeeGem />
      <span className="tabular">{max ? `${n}/${max}` : n}</span>
    </span>
  );
}

// NUM-129: the HUD currency icon is a four-point amber sparkle star (a glimmer), not a green six-sided gem.
function RupeeGem() {
  const gid = useId().replace(/:/g, "");
  return (
    <svg className="rupee-gem" viewBox="0 0 24 24" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="12" y1="1" x2="12" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffe6a8" />
          <stop offset="0.5" stopColor="#f2a33c" />
          <stop offset="1" stopColor="#c9741a" />
        </linearGradient>
      </defs>
      <polygon points="12.0,1.0 14.5,9.5 23.0,12.0 14.5,14.5 12.0,23.0 9.5,14.5 1.0,12.0 9.5,9.5" fill="#a85a10" stroke="#a85a10" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="12.0,2.0 14.3,9.7 22.0,12.0 14.3,14.3 12.0,22.0 9.7,14.3 2.0,12.0 9.7,9.7" fill={`url(#${gid})`} />
      <polygon points="10.6,7.4 11.2,10.0 13.8,10.6 11.2,11.2 10.6,13.8 10.0,11.2 7.4,10.6 10.0,10.0" fill="#fff6dc" opacity="0.75" />
    </svg>
  );
}

const CARDINALS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

/** Screen degrees clockwise from north. Yaw 0 faces −Z (north); +yaw turns west. */
function yawToClockwiseDeg(yaw: number) {
  let deg = ((-yaw * 180) / Math.PI) % 360;
  if (deg < 0) deg += 360;
  return deg;
}

function headingOf(yaw: number) {
  return CARDINALS[Math.round(yawToClockwiseDeg(yaw) / 45) % 8]!;
}

export const CompassRose = memo(function CompassRose() {
  const face = useRef<SVGGElement>(null);
  const home = useRef<SVGGElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      const yaw = live.yaw;
      const faceDeg = yawToClockwiseDeg(yaw);
      if (face.current) face.current.setAttribute("transform", `rotate(${faceDeg} 36 36)`);
      const ang = Math.atan2(-(VX - live.x), -(VZ - live.z));
      const homeDeg = yawToClockwiseDeg(ang);
      if (home.current) home.current.setAttribute("transform", `rotate(${homeDeg} 36 36)`);
      if (label.current) {
        const next = headingOf(yaw);
        if (label.current.textContent !== next) label.current.textContent = next;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div
      className="flex shrink-0 items-center gap-1.5"
      role="img"
      aria-label="Compass. White arrow is the way you face. Gold mark finds Oakstead. North stays at the top."
      title="White arrow · the way you face · gold · Oakstead"
    >
      {/* Run 115: N/S/E/W were 9-10 units in a 56 px rose: 5.7-6.4 px on screen in the collapsed (0.82) HUD on an iPad.
          Now 16 units in a 72 px box (13.1 px collapsed, 16 px open), with the rose drawn at 0.76 so the letters sit
          outside its rim. */}
      <svg viewBox="0 0 72 72" className="h-[4.5rem] w-[4.5rem] shrink-0 drop-shadow" aria-hidden>
        <g transform="translate(36 36) scale(0.76) translate(-36 -36)">
        <circle cx="36" cy="36" r="23.5" fill="#1a2418" stroke="none" />
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          const outer = 20.2;
          const inner = i % 2 === 0 ? 16.2 : 17.8;
          const x1 = 36 + Math.sin(a) * inner;
          const y1 = 36 - Math.cos(a) * inner;
          const x2 = 36 + Math.sin(a) * outer;
          const y2 = 36 - Math.cos(a) * outer;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={i === 0 ? "#e8d48a" : "#6a6558"}
              strokeWidth={i % 2 === 0 ? 1.5 : 1}
              strokeLinecap="round"
            />
          );
        })}
        </g>
        <text x="36" y="13" textAnchor="middle" fill="#e8d48a" fontSize="16" fontWeight="700" fontFamily="ui-sans-serif, system-ui, sans-serif">
          N
        </text>
        <text x="36" y="71" textAnchor="middle" fill="#c8bca8" fontSize="16" fontWeight="700" fontFamily="ui-sans-serif, system-ui, sans-serif">
          S
        </text>
        <text x="65.5" y="41.8" textAnchor="middle" fill="#c8bca8" fontSize="16" fontWeight="700" fontFamily="ui-sans-serif, system-ui, sans-serif">
          E
        </text>
        <text x="6.5" y="41.8" textAnchor="middle" fill="#c8bca8" fontSize="16" fontWeight="700" fontFamily="ui-sans-serif, system-ui, sans-serif">
          W
        </text>
        <g transform="translate(36 36) scale(0.76) translate(-36 -36)">
        <g ref={face}>
          <polygon
            points="36,11.4 41.6,24.2 37.2,21.6 37.2,49.2 36,55.2 34.8,49.2 34.8,21.6 30.4,24.2"
            fill="#f6f1e6"
          />
        </g>
        <g ref={home}>
          <polygon points="36,14.6 38.6,20.4 36,18.8 33.4,20.4" fill="#e8c040" />
        </g>
        <circle cx="36" cy="36" r="2.5" fill="#c9a227" />
        </g>
      </svg>
      <span ref={label} className="min-w-[1.4em] text-center text-[16px] font-bold leading-none tracking-wide text-[#e8d48a]">
        N
      </span>
    </div>
  );
});


export function FairyHint({ text }: { text: string }) {
  return (
    <div className="fairy-hint">
      <p>{text}</p>
    </div>
  );
}

export function QuestWhisper({ text }: { text: string }) {
  const box = useRef<HTMLDivElement>(null);
  // NUM-88: measure after layout and slide the box back inside the screen if any edge would clip (any width, iPad or Mac).
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !text || typeof window === "undefined") return;
    const fit = () => {
      el.style.transform = "";
      el.style.maxWidth = toastMaxWidth(window.innerWidth) + "px";
      const r = el.getBoundingClientRect();
      const dx = toastShiftX(r.left, r.right, window.innerWidth);
      if (dx) el.style.transform = "translateX(" + dx + "px)";
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [text]);
  if (!text) return null;
  return (
    // Run 135: 16 px on touch (14 px read small over the field on iPad), a little wider so a tip stays two lines.
    // NUM-88: always wraps (break-words, normal white-space) and never wider than the screen minus its margins.
    <div
      ref={box}
      data-testid="quest-whisper"
      style={{ maxWidth: "min(21.25rem, calc(100vw - 24px))" }}
      className="pointer-events-none w-max rounded-lg border-0 bg-[#120e0a]/80 px-3 py-2 text-sm break-words whitespace-normal text-[#f6f1e6] shadow-[0_2px_8px_rgba(0,0,0,0.45)] [@media(pointer:coarse)]:text-base"
    >
      <p className="break-words whitespace-normal">{text}</p>
    </div>
  );
}

export function StonesMark() {
  return (
    <svg className="stones-mark" viewBox="0 0 64 56" aria-hidden>
      <polygon points="32,4 48,32 16,32" />
      <polygon points="16,32 32,52 2,52" />
      <polygon points="48,32 62,52 32,52" />
    </svg>
  );
}

export function GemRow({ gems }: { gems: Record<GemId, boolean> }) {
  return (
    <div className="flex items-center gap-1.5" aria-label="Spiritual gems">
      {GEM_ORDER.map((id) => (
        <span
          key={id}
          title={GEM_META[id].name}
          className="inline-block size-3.5 rotate-45 border"
          style={{
            background: gems[id] ? GEM_META[id].color : "transparent",
            borderColor: GEM_META[id].color,
            opacity: gems[id] ? 1 : 0.35,
          }}
        />
      ))}
    </div>
  );
}

function snapFromGame(): HintSnap {
  const g = useGame.getState();
  return {
    hasSword: g.hasSword,
    hasOcarina: g.hasOcarina,
    hasHorse: g.hasHorse,
    hasAxe: g.hasAxe,
    hasBow: g.hasBow,
    hasShield: g.hasShield,
    hasPole: Boolean(g.hasPole),
    hasBombs: Boolean(g.hasBombs),
    songs: g.songs ?? [],
    metNpcs: g.metNpcs ?? [],
    worldsCleared: g.worldsCleared ?? [],
    gems: g.gems,
    gemsPlaced: g.gemsPlaced ?? [],
    quests: g.quests ?? {},
    mushrooms: g.mushrooms ?? 0,
    wood: g.wood ?? 0,
    rocks: g.rocks ?? 0,
    currentWorld: g.currentWorld,
  };
}

export function AskClue({ hidden }: { hidden?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [a, setA] = useState("");
  const [think, setThink] = useState(false);
  const box = useRef<HTMLInputElement>(null);

  useEffect(() => {
    live.paused = open;
    if (open) window.setTimeout(() => box.current?.focus(), 40);
    return () => {
      if (open) live.paused = false;
    };
  }, [open]);

  if (hidden) return null;

  function submit() {
    if (think) return;
    const text = q.trim();
    if (!text) return;
    sfx.select();
    setThink(true);
    setA("");
    window.setTimeout(() => {
      setA(askClue(text, snapFromGame()));
      setThink(false);
    }, 420);
  }

  return (
    <div className="ask-clue pointer-events-auto">
      {open ? (
        <div className="ask-clue-panel">
          <div className="flex items-center justify-between gap-2">
            <p className="ask-clue-tag">Ask for a clue</p>
            <button
              type="button"
              className="text-xs text-[#e8d48a] hover:text-white"
              onClick={() => {
                sfx.select();
                setOpen(false);
                live.paused = false;
              }}
            >
              Close
            </button>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-[#c8b090]">
            Type what you want to do. You’ll get a hint, not the whole path.
          </p>
          <div className="mt-2 flex gap-2">
            <input
              ref={box}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
                if (e.key === "Escape") {
                  setOpen(false);
                  live.paused = false;
                }
              }}
              placeholder="How do I get my horse?"
              className="ask-clue-input"
              maxLength={80}
            />
            <button type="button" className="ask-clue-go" onClick={submit}>
              Ask
            </button>
          </div>
          {think ? <p className="mt-2 text-xs text-[#e8d48a]">Thinking…</p> : null}
          {a ? <p className="ask-clue-answer">{a}</p> : null}
        </div>
      ) : (
        <button
          type="button"
          className="ask-clue-btn"
          onClick={() => {
            sfx.select();
            setOpen(true);
          }}
        >
          ?
        </button>
      )}
    </div>
  );
}

/**
 * Run 152 (Payton): no vague "Secret found!" text. A secret still chimes and sparkles; if it paid rupees,
 * the reward itself shows (a rupee and "+N"), OoT style. A secret that gives an item uses the item-get.
 */
export function SecretToast() {
  const [gain, setGain] = useState(0);
  const hist = useRef<{ t: number; c: number }[]>([]);
  const seen = useRef(secretToast.n);
  const pend = useRef<number | null>(null);
  const shownAt = useRef(0);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const now = performance.now();
      const c = useGame.getState().coins;
      hist.current.push({ t: now, c });
      while (hist.current.length && now - hist.current[0]!.t > 2000) hist.current.shift();
      if (secretToast.n !== seen.current && secretToast.t >= 0) {
        seen.current = secretToast.n;
        pend.current = secretToast.t;
      }
      // Rupees paid within 0.9 s either side of the secret.
      if (pend.current != null && now - pend.current > 900) {
        const before = hist.current.find((h) => h.t >= pend.current! - 900)?.c ?? c;
        const d = c - before;
        pend.current = null;
        if (d > 0) {
          setGain(d);
          shownAt.current = now;
        }
      }
      if (shownAt.current && now - shownAt.current > 2200) {
        shownAt.current = 0;
        setGain(0);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  if (gain <= 0) return null;
  return (
    <div className="secret-toast pointer-events-none fixed left-1/2 top-[12%] z-40 flex items-center gap-2 rounded-lg border border-[#c9a227]/70 bg-[#120e0a]/85 px-4 py-2 text-lg font-semibold text-[#f3d27a] shadow-lg" role="status" data-testid="secret-toast">
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden><polygon points="12.0,1.0 14.5,9.5 23.0,12.0 14.5,14.5 12.0,23.0 9.5,14.5 1.0,12.0 9.5,9.5" fill="#f2a33c" stroke="#a85a10" strokeWidth="1.4" strokeLinejoin="round" /><polygon points="10.6,7.4 11.2,10.0 13.8,10.6 11.2,11.2 10.6,13.8 10.0,11.2 7.4,10.6 10.0,10.0" fill="#fff6dc" opacity="0.75" /></svg>
      +{gain} {gain === 1 ? "glimmer" : "glimmers"}
    </div>
  );
}

/** Run 416 ALIVE_FOLK: the home-cooked meal's quick-feet chip under the hearts (shown only while it lasts). */
export function MealBuff({ touch = false, hidden = false }: { touch?: boolean; hidden?: boolean } = {}) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setLeft(Math.ceil(live.mealFastLeft ?? 0)), 500);
    return () => window.clearInterval(t);
  }, []);
  if (left <= 0 || hidden) return null;
  const label = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <div
      data-testid="meal-buff"
      data-corner="top-right"
      className={touch ? "meal-buff-tr meal-buff-touch" : "meal-buff-tr"}
      title="Speedy feet from food"
      style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "2px 10px 2px 6px", borderRadius: 999, background: "rgba(40,26,12,0.72)", border: "1px solid #d8b048", color: "#ffe9a8", font: "700 13px/1.4 'Trebuchet MS', sans-serif", pointerEvents: "none" }}
    >
      <HudIcon id="stew" className="size-5" />
      <span>Speedy</span>
      <span style={{ fontVariantNumeric: "tabular-nums" }}>{label}</span>
    </div>
  );
}

/** NUM-97 CORN_MAZE: top-center golden 30-second countdown chip (pulses under 8s) + golden finish/unlock banner. */
export function CornMazeHud({ hidden = false }: { hidden?: boolean } = {}) {
  const [snap, setSnap] = useState<{
    active: boolean;
    left: number;
    banner: null | { kind: "start" | "win" | "timeout"; text: string; sub?: string };
  }>({ active: false, left: 0, banner: null });

  useEffect(() => {
    const read = () => {
      const now = performance.now();
      const b = live.cornMazeBanner && now < live.cornMazeBanner.until ? live.cornMazeBanner : null;
      setSnap({
        active: Boolean(live.cornMazeActive),
        left: Math.max(0, live.cornMazeLeft ?? 0),
        banner: b ? { kind: b.kind, text: b.text, sub: b.sub } : null,
      });
    };
    read();
    const t = window.setInterval(read, 80);
    return () => window.clearInterval(t);
  }, []);

  if (hidden) return null;
  if (!snap.active && !snap.banner) return null;
  const urgent = snap.active && snap.left <= 8;

  return (
    <>
      {snap.active ? (
        <div
          data-testid="corn-maze-timer"
          className={urgent ? "corn-maze-timer corn-maze-urgent" : "corn-maze-timer"}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "5px 14px",
            borderRadius: 999,
            background: urgent ? "rgba(74,24,10,0.88)" : "rgba(44,30,10,0.84)",
            border: urgent ? "2px solid #ff9442" : "2px solid #f2c84b",
            boxShadow: urgent ? "0 0 14px rgba(255,148,66,0.55)" : "0 2px 10px rgba(0,0,0,0.45)",
            color: urgent ? "#fff0d6" : "#fff2b2",
            font: "800 16px/1.2 'Trebuchet MS', sans-serif",
            pointerEvents: "none",
          }}
        >
          <span aria-hidden="true" style={{ fontSize: 16 }}>🍃</span>
          <span style={{ fontSize: 12, letterSpacing: "0.06em", textTransform: "uppercase", color: "#ffd866" }}>Maze</span>
          <span style={{ fontVariantNumeric: "tabular-nums", minWidth: 46, textAlign: "right" }}>
            {snap.left.toFixed(1)}s
          </span>
        </div>
      ) : null}
      {snap.banner ? (
        <div
          data-testid="corn-maze-banner"
          className="corn-maze-banner"
          style={{
            padding: "10px 20px",
            borderRadius: 16,
            background: snap.banner.kind === "win" ? "linear-gradient(135deg, rgba(64,42,8,0.94), rgba(112,74,14,0.92))" : "rgba(38,26,12,0.88)",
            border: snap.banner.kind === "win" ? "2px solid #ffe45a" : "1.5px solid #d8a642",
            boxShadow: snap.banner.kind === "win" ? "0 0 24px rgba(255,224,90,0.5)" : "0 4px 16px rgba(0,0,0,0.45)",
            color: "#fff7cc",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ font: "800 18px/1.25 'Trebuchet MS', sans-serif", letterSpacing: "0.03em", color: snap.banner.kind === "win" ? "#ffe978" : "#ffe6a8" }}>
            {snap.banner.kind === "win" ? "✨ " : ""}{snap.banner.text}{snap.banner.kind === "win" ? " ✨" : ""}
          </div>
          {snap.banner.sub ? (
            <div style={{ marginTop: 3, font: "700 13px/1.3 'Trebuchet MS', sans-serif", color: "#fff8e0" }}>
              {snap.banner.sub}
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
