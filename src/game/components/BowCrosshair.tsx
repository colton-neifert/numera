import { useEffect, useRef } from "react";
import { live } from "../world3d/live";
import { aiming } from "../world3d/aimReticle";
import { useGame } from "../store";
import { crosshairGap, CROSSHAIR_GAP_LOOSE } from "../bowAim";
import { arrowsAreFire } from "../world3d/grassFire";

/**
 * Run 342 CROSSHAIR (Payton, age 11): while the bow or slingshot is out and aiming, four short lines sit around the
 * centre of the screen (up, down, left, right) with an empty gap in the middle. When the string is loose the gap is
 * wide; as you draw, the lines ease in closer (they never touch). The arrow (or seed) count sits just to the right of
 * the mark, and the lines turn warm red on a foe. No other aiming mark (the gold sight line is gone).
 * Driven from a rAF loop so the gap and the count update without a React re-render.
 */
export const CROSSHAIR_LINES = ["up", "down", "left", "right"] as const;

export function BowCrosshair() {
  const root = useRef<HTMLDivElement>(null);
  const ammo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let shown = false;
    let red = false;
    let lastN = -1;
    let lastFire = false;
    let lastKind: "bow" | "sling" | "" = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const r = root.current;
      if (!r) return;
      // Run 424 (Payton): the grapple shows only its laser, no crosshair.
      const on = aiming() && live.holding !== "hook" && !live.shotCam && !live.cine && !live.paused && !live.talking;
      if (on !== shown) {
        shown = on;
        r.style.display = on ? "block" : "none";
        if (on) {
          const foe0 = live.aimHit?.kind === "foe";
          r.style.setProperty("--xh", foe0 ? "#ff6a4a" : "#fff3c4");
          r.style.setProperty("--xhglow", foe0 ? "rgba(255,90,60,0.7)" : "rgba(255,214,120,0.55)");
        }
      }
      if (!on) return;
      const hook = live.holding === "hook";
      const foe = !hook && live.aimHit?.kind === "foe";
      const hookStick = hook && Boolean(live.hookSight?.stick);
      const col = hook ? (hookStick ? "#3dcc4a" : "#d8dde4") : foe ? "#ff6a4a" : "#fff3c4";
      const glow = hook ? (hookStick ? "rgba(60,200,80,0.7)" : "rgba(180,188,200,0.5)") : foe ? "rgba(255,90,60,0.7)" : "rgba(255,214,120,0.55)";
      if (foe !== red || hook) {
        red = foe;
        r.style.setProperty("--xh", col);
        r.style.setProperty("--xhglow", glow);
      }
      const gap = hook ? crosshairGap(1) : crosshairGap(live.slingPull);
      r.style.setProperty("--xg", `${gap.toFixed(1)}px`);
      const g = useGame.getState();
      const sling = live.holding === "sling";
      const n = sling ? (g.seeds ?? 0) : (g.arrows ?? 0);
      const fire = !sling && arrowsAreFire();
      const kind: "bow" | "sling" = sling ? "sling" : "bow";
      if (ammo.current) ammo.current.style.display = hook ? "none" : "";
      if (ammo.current && !hook && (n !== lastN || fire !== lastFire || kind !== lastKind)) {
        lastN = n;
        lastFire = fire;
        lastKind = kind;
        ammo.current.textContent = String(n);
        ammo.current.style.color = n <= 0 ? "#ffb0a0" : fire ? "#ffb060" : "var(--xh, #fff3c4)";
        ammo.current.dataset.empty = n <= 0 ? "1" : "0";
        ammo.current.dataset.fire = fire ? "1" : "0";
        ammo.current.dataset.kind = kind;
      }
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
      boxShadow: "0 0 0 1.5px rgba(30,24,16,0.75), 0 0 8px var(--xhglow, rgba(255,214,120,0.55))",
      width: vertical ? thick : len,
      height: vertical ? len : thick,
    };
    const g = `var(--xg, ${CROSSHAIR_GAP_LOOSE}px)`;
    if (k === "up") return { ...base, left: `calc(50% - ${thick} / 2)`, bottom: `calc(50% + ${g})` };
    if (k === "down") return { ...base, left: `calc(50% - ${thick} / 2)`, top: `calc(50% + ${g})` };
    if (k === "left") return { ...base, top: `calc(50% - ${thick} / 2)`, right: `calc(50% + ${g})` };
    return { ...base, top: `calc(50% - ${thick} / 2)`, left: `calc(50% + ${g})` };
  };
  return (
    <div ref={root} className="pointer-events-none absolute inset-0 z-[25]" style={{ display: "none" }} data-testid="bow-crosshair" aria-hidden>
      {CROSSHAIR_LINES.map((k) => (
        <div key={k} data-line={k} style={line(k)} />
      ))}
      <div
        ref={ammo}
        data-ammo
        style={{
          position: "absolute",
          left: "calc(50% + var(--xg, 18px) + 26px)",
          top: "calc(50% - 0.55em)",
          fontFamily: 'ui-sans-serif, system-ui, "Segoe UI", sans-serif',
          fontSize: "clamp(13px, 2.2vmin, 18px)",
          fontWeight: 700,
          letterSpacing: "0.02em",
          color: "var(--xh, #fff3c4)",
          textShadow: "-1px -1px 0 #1e1810, 1px -1px 0 #1e1810, -1px 1px 0 #1e1810, 1px 1px 0 #1e1810, 0 0 6px rgba(0,0,0,0.55)",
          WebkitTextStroke: "0.5px #1e1810",
        }}
      />
    </div>
  );
}
