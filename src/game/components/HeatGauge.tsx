// Run 479 HEAT_GAUGE: small round dial in the left edge, middle height (clear of the touch joystick). The needle swings from blue (cold)
// to red (burning) as the hero gets near a hidden chest or secret, and the rim pulses when it is burning. Reads positions only.
import { useEffect, useState } from "react";
import { heatAt, heatWord } from "../heatGauge";
import { useGame } from "../store";
import { live } from "../world3d/live";

export function HeatGauge({ hidden = false }: { hidden?: boolean }) {
  const world = useGame((s) => s.currentWorld);
  const [h, setH] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => {
      const s = useGame.getState();
      const ok = s.currentWorld === "meadow" && !live.house && (!live.realm || live.realm === "surface");
      const v = ok ? heatAt(live.x, live.z, { openedChests: s.openedChests, seenItems: s.seenItems, hasPole: s.hasPole }) : 0;
      setH((old) => (Math.abs(old - v) > 0.004 ? v : old));
    }, 150);
    return () => window.clearInterval(t);
  }, []);
  if (hidden || world !== "meadow") return null;
  const ang = -120 + 240 * h; // degrees, needle
  const col = h >= 0.6 ? "#ff5a2a" : h >= 0.3 ? "#ffb02a" : h > 0.04 ? "#7fd0ff" : "#5aa0e0";
  const burning = h >= 0.92;
  return (
    <div
      className="pointer-events-none absolute z-30 left-[max(0.5rem,env(safe-area-inset-left))] top-1/2 -translate-y-1/2 flex flex-col items-center"
      data-testid="heat-gauge"
      data-heat={h.toFixed(2)}
      aria-label={"Heat sensor: " + heatWord(h)}
    >
      <style>{"@keyframes heatPulse { 0%,100% { transform: scale(1) } 50% { transform: scale(1.08) } }"}</style>
      <svg viewBox="0 0 80 80" className="h-16 w-16 sm:h-[4.75rem] sm:w-[4.75rem]" style={{ animation: burning ? "heatPulse .6s ease-in-out infinite" : "none", filter: "drop-shadow(0 2px 3px rgba(0,0,0,.6))" }} aria-hidden>
        <circle cx="40" cy="40" r="36" fill="rgb(12 16 22 / 0.78)" stroke="#c9a227" strokeWidth="3" />
        <path d="M14.6 57.5 A30 30 0 1 1 65.4 57.5" fill="none" stroke="url(#heatArc)" strokeWidth="6" strokeLinecap="round" />
        <defs>
          <linearGradient id="heatArc" x1="0" y1="1" x2="1" y2="1">
            <stop offset="0" stopColor="#4aa8ff" />
            <stop offset="0.5" stopColor="#ffd23a" />
            <stop offset="1" stopColor="#ff4a22" />
          </linearGradient>
        </defs>
        {/* little flame in the middle */}
        <path d="M40 30 C44 36 47 39 47 45 C47 50 44 54 40 54 C36 54 33 50 33 45 C33 41 36 39 37 35 C38 38 39 39 40 30 Z" fill={col} opacity={0.35 + 0.65 * h} />
        <g transform={"rotate(" + ang.toFixed(1) + " 40 40)"} style={{ transition: "transform 200ms ease-out" }}>
          <polygon points="40,12 37.5,40 42.5,40" fill="#fff6dc" stroke="#1a1410" strokeWidth="1" />
        </g>
        <circle cx="40" cy="40" r="4" fill="#e8d48a" stroke="#1a1410" strokeWidth="1" />
      </svg>
      <span className="-mt-1 rounded bg-black/55 px-1.5 text-[11px] font-bold leading-4" style={{ color: col }}>{heatWord(h)}</span>
    </div>
  );
}
