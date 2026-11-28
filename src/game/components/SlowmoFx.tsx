import { useEffect, useRef } from "react";
import { live } from "../world3d/live";

/**
 * Run 338 AIR_SLOWMO: a cheap look for the bow slow-mo. A cool vignette (a CSS gradient, nearly free) and, on the
 * High tier only, a light edge blur (a masked backdrop blur). The iPad / Low tier gets the vignette alone.
 * It follows live.slowmoU straight from a rAF loop (no React re-renders) and is display:none when slow-mo is off.
 */
export function SlowmoFx() {
  const root = useRef<HTMLDivElement>(null);
  const blur = useRef<HTMLDivElement>(null);
  const vig = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let shown = false;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const u = live.slowmoU;
      const r = root.current;
      if (!r) return;
      if (u < 0.01) {
        if (shown) {
          r.style.display = "none";
          shown = false;
        }
        return;
      }
      if (!shown) {
        r.style.display = "block";
        shown = true;
        if (blur.current) blur.current.style.display = live.quality === "high" ? "block" : "none";
      }
      if (vig.current) vig.current.style.opacity = String(Math.min(1, u * 0.95).toFixed(3));
      if (blur.current && live.quality === "high") blur.current.style.opacity = String(u.toFixed(3));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const mask = "radial-gradient(ellipse at 50% 52%, transparent 38%, #000 100%)";
  return (
    <div ref={root} className="pointer-events-none absolute inset-0 z-[26]" style={{ display: "none" }} data-testid="slowmo-fx" aria-hidden>
      <div
        ref={blur}
        className="absolute inset-0"
        style={{ display: "none", backdropFilter: "blur(2.5px)", WebkitBackdropFilter: "blur(2.5px)", maskImage: mask, WebkitMaskImage: mask }}
      />
      <div
        ref={vig}
        className="absolute inset-0"
        style={{ background: "radial-gradient(ellipse at 50% 52%, rgba(40,70,120,0) 34%, rgba(18,34,70,0.5) 70%, rgba(8,16,40,0.82) 100%)" }}
      />
    </div>
  );
}
