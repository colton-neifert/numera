import { useEffect, useRef, useState } from "react";
import { bombBall, BOMB_COOLDOWN } from "../bombBall";
import { HudIcon } from "./ItemArt";

/** NUM-109: square bombs are infinite with a short recharge after each blast; show it as a ring, never a number. */

/** 0 right after a blast, 1 when the next bomb is ready. */
export function bombRechargeFrac(): number {
  if (bombBall.phase !== "cooldown") return 1;
  return Math.max(0, Math.min(1, 1 - bombBall.cool / BOMB_COOLDOWN));
}

function useBombCooling(): boolean {
  const [cooling, setCooling] = useState(bombBall.phase === "cooldown");
  useEffect(() => {
    const t = window.setInterval(() => setCooling(bombBall.phase === "cooldown"), 60);
    return () => window.clearInterval(t);
  }, []);
  return cooling;
}

/** SVG ring whose filled arc grows from empty to full as the bomb recharges. Updates every frame via the DOM. */
function Ring({ size, stroke = 3 }: { size: number; stroke?: number }) {
  const ref = useRef<SVGCircleElement>(null);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = ref.current;
      if (el) el.style.strokeDashoffset = String(c * (1 - bombRechargeFrac()));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [c]);
  return (
    <svg width={size} height={size} viewBox={"0 0 " + size + " " + size} className="absolute inset-0 -rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(10,8,6,0.55)" strokeWidth={stroke} />
      <circle
        ref={ref}
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#7fe7ff"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c}
        style={{ filter: "drop-shadow(0 0 2px rgba(127,231,255,0.9))" }}
      />
    </svg>
  );
}

/** Overlay for the touch Bombs button: dims the button and draws the recharge ring while cooling. */
export function BombCooldownRing() {
  const cooling = useBombCooling();
  if (!cooling) return null;
  return (
    <span className="pointer-events-none absolute -inset-[3px] rounded-full" data-testid="bomb-cooldown-ring" aria-label="Bombs recharging">
      <span className="absolute inset-[3px] rounded-full bg-[#0a0806]/45" />
      <Ring size={46} stroke={3.5} />
    </span>
  );
}

/**
 * Small bomb chip with the recharge ring for screens where the C buttons are hidden (desktop / mouse) or when
 * Bombs are not on a C button. Only appears while recharging.
 */
export function BombRechargeBadge({ hidden }: { hidden?: boolean }) {
  const cooling = useBombCooling();
  if (!cooling || hidden) return null;
  return (
    <div
      className="pointer-events-none relative flex size-10 items-center justify-center rounded-full bg-[#120e0a]/80 shadow-[0_2px_6px_rgba(0,0,0,0.55)]"
      data-testid="bomb-recharge-badge"
      aria-label="Bombs recharging"
    >
      <HudIcon id="bomb" className="size-[58%] opacity-60" />
      <Ring size={40} stroke={3.5} />
    </div>
  );
}
