import { HudIcon } from "./ItemArt";
import { vPull } from "../world3d/field";
import { useEffect, useLayoutEffect, useRef, useId, useState, memo } from "react";
import type { GemId } from "../content";
import { GEM_META, GEM_ORDER, WORLD_META } from "../content";
import { FIRE_NEEDS_WAYSTONE, FOREST_BY_ROOTS, MARSH_BY_POND } from "../order";
import { nextTemple, templeOpen } from "../templePlan";
import { SWIRL } from "../world3d/pondSwirl";
import { DEEP_IN } from "../world3d/forestPocket";
import { GAP } from "../world3d/waystone";
import { live } from "../world3d/live";
import { secretToast } from "../world3d/discovery";
import { ARC_MOUTHS, SECRET_MOUTHS, TEMPLE_GATES, VX, VZ } from "../world3d/village";
import { POND, vWorld, WILD_POND, KEEP_Z, CASTLE_FIELD, FIELD_EAST, ECHO_GLADE, LOOK_AT, RIDE_AT, TREE_HOME, WATCH_SPIRE, ELDER_OAK, HORN_PEAK } from "../world3d/field";
import { ISLAND_ON } from "../world3d/island/islandShape";
import { ISLE_MOUTH } from "../world3d/oldrootShape";
import { askClue, type HintSnap } from "../askHint";
import { useGame } from "../store";
import { sfx } from "../audio";
import { arriveAt, mapDestinations } from "../world3d/island/waystoneRules";
import { startTeleportCine } from "../world3d/shortCine";
import { paintValeMap, placeMapLabels } from "./valeMapArt";

export const HP_PER_HEART = 4;

export function Hearts({ hp, max, size = 15 }: { hp: number; max: number; size?: number; extra?: number }) {
  const total = Math.max(1, Math.min(24, Math.round(max / HP_PER_HEART)));
  const fill = hp / HP_PER_HEART;
  const states = Array.from({ length: total }, (_, i) => {
    const left = fill - i;
    return left >= 0.99 ? "full" : left >= 0.4 ? "half" : "empty";
  }) as ("full" | "half" | "empty")[];
  // Run 158 b27 HEART_PULSE (Payton, OoT): the last heart that still has health in it beats gently (CSS transform
  // only, so it stays on the compositor on iPad). It moves as health changes.
  let beat = -1;
  for (let i = states.length - 1; i >= 0; i--) if (states[i] !== "empty") { beat = i; break; }
  return (
    <div className="heart-row" aria-label={`${hp} of ${max} health`}>
      {states.map((state, i) => (
        <HeartIcon key={i} state={state} size={size} beat={i === beat} />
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

export function HeartIcon({ state, size, beat = false }: { state: "full" | "half" | "empty"; size: number; beat?: boolean }) {
  const gid = useId().replace(/:/g, "");
  const fill = state !== "empty";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`heart-icon ${state}${beat ? " heart-beat" : ""}`}
      aria-hidden
    >
      <defs>
        <linearGradient id={`${gid}g`} x1="6" y1="3" x2="17" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffc4cc" />
          <stop offset="0.28" stopColor="#ff5a72" />
          <stop offset="0.62" stopColor="#c41c38" />
          <stop offset="1" stopColor="#6a1020" />
        </linearGradient>
        <radialGradient id={`${gid}h`} cx="36%" cy="30%" r="46%">
          <stop offset="0" stopColor="#fff6f7" stopOpacity="0.9" />
          <stop offset="0.4" stopColor="#ff9aaa" stopOpacity="0.28" />
          <stop offset="1" stopColor="#ff9aaa" stopOpacity="0" />
        </radialGradient>
        {state === "half" ? (
          <clipPath id={`${gid}c`}>
            <rect x="0" y="0" width="12" height="24" />
          </clipPath>
        ) : null}
      </defs>
      <path d={HEART_PATH} className="heart-empty" />
      {fill ? (
        <path d={HEART_PATH} fill={`url(#${gid}g)`} clipPath={state === "half" ? `url(#${gid}c)` : undefined} />
      ) : null}
      {fill ? (
        <path d={HEART_PATH} fill={`url(#${gid}h)`} clipPath={state === "half" ? `url(#${gid}c)` : undefined} />
      ) : null}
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
    <span className={`rupee-count${pop ? " rupee-pop" : ""}`} aria-label={`${n} rupees`}>
      <RupeeGem />
      <span className="tabular">{max ? `${n}/${max}` : n}</span>
    </span>
  );
}

function RupeeGem() {
  const gid = useId().replace(/:/g, "");
  return (
    <svg className="rupee-gem" viewBox="0 0 20 28" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="10" y1="0" x2="10" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#c8ffb0" />
          <stop offset="0.45" stopColor="#4fd86a" />
          <stop offset="1" stopColor="#2a9a44" />
        </linearGradient>
      </defs>
      <polygon points="10,0 20,8.4 20,19.6 10,28 0,19.6 0,8.4" fill={`url(#${gid})`} />
      <polygon points="10,2.2 17.4,8.6 17.4,19.2 10,25.6 10,2.2" fill="#e8ffd4" opacity="0.38" />
      <polygon points="10,3.4 10,24.4 3.2,18.8 3.2,9.2" fill="#1e7a34" opacity="0.28" />
      <polygon points="10,4 14.6,8.8 10,12.4" fill="#ffffff" opacity="0.45" />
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
  if (!text) return null;
  return (
    // Run 135: 16 px on touch (14 px read small over the field on iPad), a little wider so a tip stays two lines.
    <div className="pointer-events-none max-w-xs rounded-lg border-0 bg-[#120e0a]/80 px-3 py-2 text-sm text-[#f6f1e6] shadow-[0_2px_8px_rgba(0,0,0,0.45)] [@media(pointer:coarse)]:max-w-sm [@media(pointer:coarse)]:text-base">
      <p>{text}</p>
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

const MILL = vWorld(2, -116);
const PELL = vWorld(32, -112);
const LOFT = vWorld(46, -94);

const MAP_MARKS: { id: string; label: string; x: number; z: number; kind: "town" | "keep" | "shrine" | "cave" | "water" | "gate"; need?: string }[] = [
  { id: "oak", label: "Oakstead", ...vPull(VX, VZ), kind: "town" },
  { id: "home", label: "Home", x: TREE_HOME.x, z: TREE_HOME.z, kind: "town" },
  { id: "keep", label: "Oakstead Field · Keep", x: 0, z: KEEP_Z, kind: "keep" },
  { id: "pond", label: "Pond", x: POND.x, z: POND.z, kind: "water" },
  { id: "mill", label: "Mill", x: MILL.x, z: MILL.z, kind: "town" },
  { id: "pell", label: "Pell", x: PELL.x, z: PELL.z, kind: "town" },
  { id: "loft", label: "Loft", x: LOFT.x, z: LOFT.z, kind: "town" },
  { id: "wild", label: "Wild Pond", x: WILD_POND.x, z: WILD_POND.z, kind: "water", need: "map_wild" },
  { id: "echo", label: "Echo", x: ECHO_GLADE.x, z: ECHO_GLADE.z, kind: "shrine", need: "map_echo" },
  { id: "lookout", label: "Lookout", x: LOOK_AT.x, z: LOOK_AT.z, kind: "town", need: "map_look" },
  { id: "watch", label: "Watch", x: WATCH_SPIRE.x, z: WATCH_SPIRE.z, kind: "keep", need: "map_watch" },
  { id: "elder", label: "Elder Oak", x: ELDER_OAK.x, z: ELDER_OAK.z, kind: "shrine", need: "map_elder" },
  { id: "horn", label: "Horn Peak", x: HORN_PEAK.x, z: HORN_PEAK.z, kind: "keep", need: "map_horn" },
  { id: "balloon", label: "Balloon", x: RIDE_AT.x, z: RIDE_AT.z, kind: "town", need: "map_balloon" },
  { id: "field", label: "Mill Vale", x: 62, z: -16, kind: "town", need: "map_field" },
  { id: "pale", label: "Pale Stones", x: 96, z: 408, kind: "shrine", need: "map_pale" },
  { id: "gorge", label: "The Gorge", x: 0, z: -280, kind: "gate", need: "map_gorge" },
  { id: "green", label: "Greenreach", x: 8, z: -340, kind: "town", need: "map_green" },
  { id: "valley", label: "Hidden Valley", x: 364, z: 80, kind: "shrine", need: "map_valley" },
  { id: "root", label: "Oldroot Cave", x: ISLAND_ON ? ISLE_MOUTH.x : -86, z: ISLAND_ON ? ISLE_MOUTH.z : -16, kind: "cave", need: "map_oldroot" },
];

export const MAP_ZOOM_MIN = 1;
export const MAP_ZOOM_MAX = 4;

export function ValeMap({ you, onTravel, fill = false }: { you?: { x: number; z: number }; onTravel?: () => void; fill?: boolean }) {
  const quests = useGame((s) => s.quests);
  // Brief 20 phase 2: the map marks the NEXT jewel temple only (once its entrance is open), not every temple mouth.
  const cleared = useGame((s) => s.worldsCleared);
  // Run 234: the map marks the NEXT temple on Payton's 8-temple trail (once its way in is open), not every mouth.
  const nt = nextTemple(cleared);
  const next = nt && templeOpen(nt, cleared, quests) ? nt : null;
  const mouths = [
    ...TEMPLE_GATES,
    ...ARC_MOUTHS,
    ...SECRET_MOUTHS.map((m) => ({ ...m, color: "#d8c890" })),
  ];
  const found = !next
    ? []
    : next === "crater" && FIRE_NEEDS_WAYSTONE
      ? [{ world: "crater" as const, x: GAP.x, z: GAP.z, color: "#d42838", label: "Waystone Hollow" }]
      : next === "marsh" && MARSH_BY_POND
        ? [{ world: "marsh" as const, x: SWIRL.x, z: SWIRL.z, color: "#2a6ad8", label: "The swirl" }]
        : next === "cavern" && FOREST_BY_ROOTS
          ? [{ world: "cavern" as const, x: DEEP_IN.x, z: DEEP_IN.z, color: "#e07a28", label: "Mossy Hollow" }]
          : mouths.filter((g) => g.world === next).map((g) => ({ world: g.world, x: g.x, z: g.z, color: g.color, label: "" }));
  const youRef = useRef<HTMLSpanElement>(null);
  const shown = MAP_MARKS.filter((m) => !m.need || (quests?.[m.need] ?? 0) >= 1);
  const stones = mapDestinations(quests);
  const pts = [
    ...shown.map((m) => ({ x: m.x, z: m.z })),
    ...found.map((g) => ({ x: g.x, z: g.z })),
    ...stones.map((w) => ({ x: w.x, z: w.z })),
    { x: you?.x ?? live.x, z: you?.z ?? live.z },
  ];
  let x0 = Math.min(...pts.map((p) => p.x));
  let x1 = Math.max(...pts.map((p) => p.x));
  let z0 = Math.min(...pts.map((p) => p.z));
  let z1 = Math.max(...pts.map((p) => p.z));
  const pad = 48;
  x0 -= pad;
  x1 += pad;
  z0 -= pad;
  z1 += pad;
  const minX = 220;
  const minZ = 180;
  if (x1 - x0 < minX) {
    const m = (x0 + x1) / 2;
    x0 = m - minX / 2;
    x1 = m + minX / 2;
  }
  if (z1 - z0 < minZ) {
    const m = (z0 + z1) / 2;
    z0 = m - minZ / 2;
    z1 = m + minZ / 2;
  }
  const px = (x: number) => ((x - x0) / (x1 - x0)) * 100;
  const pz = (z: number) => ((z - z0) / (z1 - z0)) * 100;
  const proj = useRef({ px, pz });
  proj.current = { px, pz };
  useEffect(() => {
    let id = 0;
    const tick = () => {
      const el = youRef.current;
      if (el) {
        const p = proj.current;
        const left = Math.max(3, Math.min(97, p.px(live.x)));
        const top = Math.max(3, Math.min(97, p.pz(live.z)));
        el.style.left = `${left}%`;
        el.style.top = `${top}%`;
        el.style.transform = `translate(-50%, -50%) rotate(${(-live.yaw * 180) / Math.PI}deg)`;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  // Run 394: one-finger / mouse drag to pan, two-finger pinch or wheel to zoom (1x–4x), starting on the hero.
  // A drag must not count as a travel tap.
  const boxRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const view = useRef({ x: 0, y: 0, z: 0 });
  const mapDrag = useRef({ moved: false });
  const applyView = () => {
    const el = layerRef.current;
    const v = view.current;
    if (el) el.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.z})`;
  };
  const clampView = (w: number, h: number) => {
    const v = view.current;
    v.z = Math.min(MAP_ZOOM_MAX, Math.max(MAP_ZOOM_MIN, v.z));
    v.x = Math.min(0, Math.max(w - w * v.z, v.x));
    v.y = Math.min(0, Math.max(h - h * v.z, v.y));
  };
  const centerHero = () => {
    const box = boxRef.current;
    if (!box) return;
    const w = box.clientWidth, h = box.clientHeight;
    if (w < 8 || h < 8) return;
    if (view.current.z < MAP_ZOOM_MIN) {
      // Fit the vale (ridge + a little margin) so it fills most of the screen.
      const want = 560;
      const zFit = Math.min((x1 - x0) / want, (z1 - z0) / want);
      view.current.z = Math.min(MAP_ZOOM_MAX, Math.max(MAP_ZOOM_MIN, zFit));
    }
    const z = view.current.z;
    const hx = (px(you?.x ?? live.x) / 100) * w;
    const hy = (pz(you?.z ?? live.z) / 100) * h;
    view.current.x = w / 2 - hx * z;
    view.current.y = h / 2 - hy * z;
    clampView(w, h);
    applyView();
  };
  const artRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const box = boxRef.current;
    const paint = () => {
      centerHero();
      const c = artRef.current;
      const b = boxRef.current;
      if (!c || !b) return;
      const w = Math.max(320, Math.min(1400, Math.round(b.clientWidth * 2) || 800));
      const h = Math.max(240, Math.min(1400, Math.round(b.clientHeight * 2) || 600));
      if (c.width !== w) c.width = w;
      if (c.height !== h) c.height = h;
      const ctx = c.getContext("2d");
      if (ctx) paintValeMap(ctx, w, h, { x0, x1, z0, z1 });
    };
    paint();
    if (!box || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => paint());
    ro.observe(box);
    return () => ro.disconnect();
  }, [x0, x1, z0, z1, you?.x, you?.z]);
  useEffect(() => {
    const set = (z: number) => {
      view.current.z = z;
      centerHero();
    };
    (window as unknown as { __valeMapSetZoom?: (z: number) => void }).__valeMapSetZoom = set;
    return () => {
      const w = window as unknown as { __valeMapSetZoom?: (z: number) => void };
      if (w.__valeMapSetZoom === set) delete w.__valeMapSetZoom;
    };
  }, [x0, x1, z0, z1, you?.x, you?.z]);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const pts = new Map<number, { x: number; y: number }>();
    const start = { x: 0, y: 0, vx: 0, vy: 0, vz: 1, dist: 0, midX: 0, midY: 0 };
    const values = () => [...pts.values()];
    const distOf = () => {
      const a = values();
      return a.length < 2 ? 0 : Math.hypot(a[0]!.x - a[1]!.x, a[0]!.y - a[1]!.y);
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      try { box.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) {
        mapDrag.current.moved = false;
        start.x = e.clientX; start.y = e.clientY;
        start.vx = view.current.x; start.vy = view.current.y; start.vz = view.current.z;
      } else if (pts.size === 2) {
        start.dist = distOf() || 1;
        start.vz = view.current.z;
        const a = values();
        start.midX = (a[0]!.x + a[1]!.x) / 2;
        start.midY = (a[0]!.y + a[1]!.y) / 2;
        start.vx = view.current.x; start.vy = view.current.y;
      }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = box.getBoundingClientRect();
      const w = r.width, h = r.height;
      if (pts.size >= 2) {
        mapDrag.current.moved = true;
        const d = distOf() || start.dist;
        const z = Math.min(MAP_ZOOM_MAX, Math.max(MAP_ZOOM_MIN, start.vz * (d / (start.dist || 1))));
        const cx = start.midX - r.left, cy = start.midY - r.top;
        const contentX = (cx - start.vx) / (start.vz || 1);
        const contentY = (cy - start.vy) / (start.vz || 1);
        view.current.z = z;
        view.current.x = cx - contentX * z;
        view.current.y = cy - contentY * z;
        clampView(w, h);
        applyView();
        return;
      }
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.hypot(dx, dy) > 10) mapDrag.current.moved = true;
      if (mapDrag.current.moved) {
        view.current.x = start.vx + dx;
        view.current.y = start.vy + dy;
        clampView(w, h);
        applyView();
      }
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (pts.size === 1) {
        const p = values()[0]!;
        start.x = p.x; start.y = p.y;
        start.vx = view.current.x; start.vy = view.current.y; start.vz = view.current.z;
      }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = box.getBoundingClientRect();
      const cx = e.clientX - r.left, cy = e.clientY - r.top;
      const z0 = view.current.z;
      const z = Math.min(MAP_ZOOM_MAX, Math.max(MAP_ZOOM_MIN, z0 * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
      const contentX = (cx - view.current.x) / (z0 || 1);
      const contentY = (cy - view.current.y) / (z0 || 1);
      view.current.z = z;
      view.current.x = cx - contentX * z;
      view.current.y = cy - contentY * z;
      clampView(r.width, r.height);
      applyView();
    };
    box.addEventListener("pointerdown", down);
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerup", up);
    box.addEventListener("pointercancel", up);
    box.addEventListener("wheel", wheel, { passive: false });
    return () => {
      box.removeEventListener("pointerdown", down);
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerup", up);
      box.removeEventListener("pointercancel", up);
      box.removeEventListener("wheel", wheel);
    };
  }, []);

  const youX = you?.x ?? live.x;
  const youZ = you?.z ?? live.z;
  const labelItems = [
    ...shown.map((m) => ({ id: `m:${m.id}`, x: px(m.x), y: pz(m.z), text: m.label })),
    ...found.map((g) => ({ id: `f:${g.world}`, x: Math.max(4, Math.min(96, px(g.x))), y: Math.max(6, Math.min(94, pz(g.z))), text: g.label || (WORLD_META[g.world]?.name ?? "temple") })),
    ...stones.map((w) => ({ id: `w:${w.id}`, x: px(w.x), y: pz(w.z), text: w.name })),
  ];
  const labels = placeMapLabels(labelItems);
  const ink: { fontFamily: string; fontWeight: number; fontSize: number; color: string; textShadow: string; letterSpacing: string; whiteSpace: "nowrap"; pointerEvents: "none" } = {
    fontFamily: 'Palatino, "Palatino Linotype", "Book Antiqua", Georgia, serif',
    fontWeight: 700,
    fontSize: 11,
    color: "#2c2012",
    textShadow: "0 0 3px #f4ead0, 0 1px 0 #f4ead0, 1px 0 0 #f4ead0, -1px 0 0 #f4ead0, 0 -1px 0 #f4ead0",
    letterSpacing: "0.01em",
    whiteSpace: "nowrap",
    pointerEvents: "none",
  };
  const markIcon = (kind: string) => {
    if (kind === "keep") return "♜";
    if (kind === "shrine") return "✦";
    if (kind === "cave") return "⌒";
    if (kind === "water") return "≈";
    if (kind === "gate") return "⊓";
    return "⌂";
  };

  return (
    <div
      ref={boxRef}
      className={fill ? "vale-map vale-map-fill overflow-hidden" : "vale-map relative h-full min-h-[16rem] w-full overflow-hidden rounded-lg border-2 border-[#c9a227]/70"}
      style={{ touchAction: "none", cursor: "grab" }}
      data-testid="vale-map"
    >
      <style>{`@keyframes wayGlow { 0%,100% { filter: drop-shadow(0 0 2px #7ff0e0) } 50% { filter: drop-shadow(0 0 7px #7ff0e0) } }`}</style>
      <div ref={layerRef} className="absolute inset-0 origin-top-left will-change-transform" data-testid="vale-map-layer">
        <canvas ref={artRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
        {shown.map((m) => (
          <span
            key={`i${m.id}`}
            className="pointer-events-none absolute z-[4] -translate-x-1/2 -translate-y-1/2 text-[12px] leading-none text-[#3a2a14]"
            style={{ left: `${px(m.x)}%`, top: `${pz(m.z)}%`, textShadow: "0 0 3px #f4ead0" }}
            aria-hidden
          >
            {markIcon(m.kind)}
          </span>
        ))}
        {found.map((g) => (
          <span
            key={`fi${g.world}`}
            className="pointer-events-none absolute z-[4] -translate-x-1/2 -translate-y-1/2 text-[12px] leading-none"
            style={{ left: `${Math.max(4, Math.min(96, px(g.x)))}%`, top: `${Math.max(6, Math.min(94, pz(g.z)))}%`, color: g.color, textShadow: "0 0 3px #f4ead0" }}
            aria-hidden
          >
            ▽
          </span>
        ))}
        {labels.map((l) => {
          const leader = Math.hypot(l.ox, l.oy) > 5.2;
          return (
            <span key={l.id}>
              {leader ? (
                <svg className="pointer-events-none absolute inset-0 z-[5] h-full w-full" aria-hidden>
                  <line
                    x1={`${l.x}%`}
                    y1={`${l.y}%`}
                    x2={`${l.x + l.ox}%`}
                    y2={`${l.y + l.oy}%`}
                    stroke="#5a4030"
                    strokeWidth="0.8"
                    strokeOpacity="0.55"
                  />
                </svg>
              ) : null}
              <span
                className="absolute z-[6] -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${l.x + l.ox}%`, top: `${l.y + l.oy}%`, ...ink }}
              >
                {l.text}
              </span>
            </span>
          );
        })}
        {stones.map((w) => {
          const here = Math.hypot(youX - w.x, youZ - w.z) < 8;
          return (
            <button
              key={`way:${w.id}`}
              type="button"
              title={here ? `You are at ${w.name}` : `Travel to ${w.name}`}
              className="absolute z-[8] -translate-x-1/2 -translate-y-1/2 bg-transparent p-0"
              style={{ left: `${px(w.x)}%`, top: `${pz(w.z)}%`, minWidth: 44, minHeight: 44 }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (mapDrag.current.moved) return;
                if (Math.hypot(live.x - w.x, live.z - w.z) < 8) {
                  live.hint = `You are already at ${w.name}.`;
                  return;
                }
                const a = arriveAt(w);
                startTeleportCine(a.x, a.z, a.yaw, w.name);
                onTravel?.();
              }}
            >
              <svg width="18" height="24" viewBox="0 0 18 24" className="mx-auto block" style={{ animation: "wayGlow 2.2s ease-in-out infinite" }} aria-hidden>
                <polygon points="4,7 14,7 15,22 3,22" fill="#8a8070" stroke="#4a4438" strokeWidth="0.8" />
                <polygon points="6,9 12,9 12.5,20 5.5,20" fill="#6e6658" />
                <path d="M9 10 v8" stroke="#7ff0e0" strokeWidth="1.1" strokeLinecap="round" opacity="0.95" />
                <circle cx="9" cy="5" r="3.1" fill="#4ad8c8" stroke="#e8fff9" strokeWidth="0.7" />
              </svg>
            </button>
          );
        })}
        <span
          ref={youRef}
          className="absolute z-10"
          style={{ left: "50%", top: "50%" }}
          title="You"
        >
          <span className="block h-0 w-0 border-l-[5px] border-r-[5px] border-b-[11px] border-l-transparent border-r-transparent border-b-[#e8c040] drop-shadow" />
        </span>
      </div>
      <svg
        className="pointer-events-none absolute z-20"
        viewBox="0 0 56 56"
        aria-hidden
        data-testid="map-compass"
        style={{
          left: "max(0.55rem, env(safe-area-inset-left))",
          bottom: "max(1.85rem, calc(env(safe-area-inset-bottom) + 1.4rem))",
          width: 54,
          height: 54,
          opacity: 0.82,
          filter: "drop-shadow(0 0 3px #f4ead0)",
        }}
      >
        <circle cx="28" cy="28" r="16.5" fill="rgba(236,220,180,0.45)" stroke="#5a4030" strokeWidth="1.1" />
        <path d="M28 8 L31.4 28 L28 25.5 L24.6 28 Z" fill="#8a2018" stroke="#3a1810" strokeWidth="0.5" />
        <path d="M28 48 L31.4 28 L28 30.5 L24.6 28 Z" fill="#efe6d0" stroke="#3a2a18" strokeWidth="0.5" />
        <path d="M48 28 L28 24.6 L30.5 28 L28 31.4 Z" fill="#efe6d0" stroke="#3a2a18" strokeWidth="0.5" />
        <path d="M8 28 L28 24.6 L25.5 28 L28 31.4 Z" fill="#efe6d0" stroke="#3a2a18" strokeWidth="0.5" />
        <text x="28" y="7.2" textAnchor="middle" fill="#3a2a18" fontSize="7.5" fontFamily="Palatino, Georgia, serif" fontWeight="700">N</text>
      </svg>
      <span className="pointer-events-none absolute left-1 bottom-1 z-20 rounded bg-[#1a1410]/55 px-1 py-0.5 text-[9px] tracking-wide text-[#f4ead0]"
        style={{ marginLeft: "max(0px, env(safe-area-inset-left))", marginBottom: "max(0px, env(safe-area-inset-bottom))" }}>
        drag or pinch · tap a stone to travel
      </span>
      <span className="pointer-events-none absolute right-1 bottom-1 z-20 rounded bg-[#1a1410]/55 px-1 py-0.5 text-[10px] tracking-wide text-[#e8d48a]"
        style={{ marginRight: "max(0px, env(safe-area-inset-right))", marginBottom: "max(0px, env(safe-area-inset-bottom))" }}>
        you · gold
      </span>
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
      <svg viewBox="0 0 12 20" className="h-5 w-3" aria-hidden><polygon points="6,0 12,5 12,15 6,20 0,15 0,5" fill="#3ec86a" stroke="#1a5a2a" /></svg>
      +{gain} {gain === 1 ? "rupee" : "rupees"}
    </div>
  );
}

/** Run 416 ALIVE_FOLK: the home-cooked meal's quick-feet chip under the hearts (shown only while it lasts). */
export function MealBuff() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setLeft(Math.ceil(live.mealFastLeft ?? 0)), 500);
    return () => window.clearInterval(t);
  }, []);
  if (left <= 0) return null;
  const label = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <div
      data-testid="meal-buff"
      title="Home-cooked meal: quick feet"
      style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 4, padding: "2px 10px 2px 6px", borderRadius: 999, background: "rgba(40,26,12,0.72)", border: "1px solid #d8b048", color: "#ffe9a8", font: "700 13px/1.4 'Trebuchet MS', sans-serif", pointerEvents: "none" }}
    >
      <HudIcon id="stew" className="size-5" />
      <span>Speedy</span>
      <span style={{ fontVariantNumeric: "tabular-nums" }}>{label}</span>
    </div>
  );
}
