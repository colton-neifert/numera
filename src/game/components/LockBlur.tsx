/**
 * NUM-54 LOCK_BLUR (Kal): a subtle, cheap blur of the background behind the locked-on target. One fixed layer with a
 * CSS backdrop blur, masked so it is strongest in a soft ring behind / around the target and fades out toward the
 * screen edges; the target itself stays sharp. High quality only (skipped on the iPad / Low tier), no shaders.
 */
import { useEffect, useRef } from "react";
import { live } from "../world3d/live";
import { lockScreen } from "../lockAim";

export function LockBlur() {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let shown = false;
    let last = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const e = el.current;
      if (!e) return;
      const on = lockScreen.on && Boolean(live.lock) && live.lock?.kind !== "focus" && live.quality === "high" && !live.paused && !live.cine;
      if (on !== shown) {
        shown = on;
        e.style.display = on ? "block" : "none";
      }
      if (!on) return;
      const key = Math.round(lockScreen.x) + "," + Math.round(lockScreen.y);
      if (key === last) return;
      last = key;
      const m = "radial-gradient(circle at " + key.split(",")[0] + "px " + key.split(",")[1] + "px, transparent 0px, transparent 46px, #000 120px, #000 42%, rgba(0,0,0,0.35) 75%, rgba(0,0,0,0) 100%)";
      e.style.maskImage = m;
      e.style.webkitMaskImage = m;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div
      ref={el}
      aria-hidden
      data-testid="lock-blur"
      className="pointer-events-none fixed inset-0 z-[5]"
      style={{ display: "none", backdropFilter: "blur(3px)", WebkitBackdropFilter: "blur(3px)" }}
    />
  );
}
