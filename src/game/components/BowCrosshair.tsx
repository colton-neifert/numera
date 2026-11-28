import { useEffect, useRef } from "react";
import { live } from "../world3d/live";
import { aiming } from "../world3d/aimReticle";

/**
 * Run 341 BOW_AIM_PLAY (Payton): the bow's aiming mark. Four short lines around the centre of the screen: one above
 * pointing up, one below pointing down, one left and one right, with an empty gap in the middle. The arrow goes
 * where the gap is. Turns warm red while it sits on a foe. Driven from a rAF loop (no React re-renders).
 */
export const CROSSHAIR_LINES = ["up", "down", "left", "right"] as const;

export function BowCrosshair() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let shown = false;
    let red = false;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const r = root.current;
      if (!r) return;
      const on = aiming() && !live.shotCam && !live.cine && !live.paused && !live.talking;
      if (on !== shown) {
        shown = on;
        r.style.display = on ? "block" : "none";
      }
      if (!on) return;
      const foe = live.aimHit?.kind === "foe";
      if (foe !== red) {
        red = foe;
        r.style.setProperty("--xh", foe ? "#ff6a4a" : "#fff3c4");
      }
      // The lines open a touch as the string comes back, then settle.
      r.style.setProperty("--xg", `${(11 - Math.min(1, live.slingPull) * 3).toFixed(1)}px`);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const line = (k: (typeof CROSSHAIR_LINES)[number]) => {
    const vertical = k === "up" || k === "down";
    const len = "clamp(12px, 2.6vmin, 24px)";
    const thick = "clamp(3px, 0.5vmin, 5px)";
    const base: React.CSSProperties = {
      position: "absolute",
      background: "var(--xh, #fff3c4)",
      borderRadius: 3,
      boxShadow: "0 0 0 1.5px rgba(30,24,16,0.75), 0 0 8px rgba(255,214,120,0.55)",
      width: vertical ? thick : len,
      height: vertical ? len : thick,
    };
    if (k === "up") return { ...base, left: `calc(50% - ${thick} / 2)`, bottom: `calc(50% + var(--xg, 11px))` };
    if (k === "down") return { ...base, left: `calc(50% - ${thick} / 2)`, top: `calc(50% + var(--xg, 11px))` };
    if (k === "left") return { ...base, top: `calc(50% - ${thick} / 2)`, right: `calc(50% + var(--xg, 11px))` };
    return { ...base, top: `calc(50% - ${thick} / 2)`, left: `calc(50% + var(--xg, 11px))` };
  };
  return (
    <div ref={root} className="pointer-events-none absolute inset-0 z-[25]" style={{ display: "none" }} data-testid="bow-crosshair" aria-hidden>
      {CROSSHAIR_LINES.map((k) => (
        <div key={k} data-line={k} style={line(k)} />
      ))}
    </div>
  );
}
