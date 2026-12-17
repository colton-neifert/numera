/**
 * NUM-59 HERO_TIMESKIP overlay: drives the time-skip director every frame and draws what his eyes see (blur, slow
 * half-blinks, the heartbeat throb at the edges, black) and Nana's line. Plain DOM + CSS (backdrop blur, gradients):
 * no canvas, no shaders, iPad-safe. Hides the HUD and touch controls (body.timeskip) while it plays.
 */
import { useEffect, useRef } from "react";
import { tickTimeSkip, skipRun } from "../world3d/timeSkipLive";
import { SKIP_LINE, SKIP_SPEAKER } from "../timeSkip";

const HIDE_CSS = "body.timeskip .z-20, body.timeskip .z-30 { opacity: 0 !important; pointer-events: none !important; } body.timeskip .z-20 *, body.timeskip .z-30 * { pointer-events: none !important; }";

export function TimeSkipOverlay() {
  const root = useRef<HTMLDivElement>(null);
  const blur = useRef<HTMLDivElement>(null);
  const vig = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const bot = useRef<HTMLDivElement>(null);
  const black = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const st = document.createElement("style");
    st.textContent = HIDE_CSS;
    document.head.appendChild(st);
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const v = tickTimeSkip(dt);
      const on = Boolean(v && skipRun.on);
      if (document.body.classList.contains("timeskip") !== on) document.body.classList.toggle("timeskip", on);
      if (root.current) root.current.style.display = on ? "block" : "none";
      if (on && v) {
        const f = "blur(" + v.blur.toFixed(2) + "px)";
        if (blur.current) {
          blur.current.style.backdropFilter = f;
          (blur.current.style as unknown as Record<string, string>).webkitBackdropFilter = f;
          blur.current.style.opacity = v.blur > 0.05 ? "1" : "0";
        }
        if (vig.current) vig.current.style.opacity = String(Math.min(1, (v.where === "ground" ? 0.35 : 0.15) + v.pulse * 0.6));
        const lid = (v.lid * 51).toFixed(2) + "%";
        if (top.current) top.current.style.height = lid;
        if (bot.current) bot.current.style.height = lid;
        if (black.current) black.current.style.opacity = String(v.black);
        if (line.current) line.current.style.opacity = v.line ? "1" : "0";
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      st.remove();
      document.body.classList.remove("timeskip");
    };
  }, []);
  const lidStyle = { position: "absolute", left: "-5%", right: "-5%", height: "0%", background: "#050302" } as const;
  return (
    <div ref={root} className="pointer-events-none absolute inset-0" style={{ display: "none", zIndex: 55 }}>
      <div ref={blur} className="absolute inset-0" />
      <div
        ref={vig}
        className="absolute inset-0"
        style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 38%, rgba(60,8,6,0.55) 78%, rgba(20,2,2,0.9) 100%)", opacity: 0 }}
      />
      <div ref={top} style={{ ...lidStyle, top: 0, borderRadius: "0 0 50% 50% / 0 0 38% 38%", boxShadow: "0 10px 40px 18px #050302" }} />
      <div ref={bot} style={{ ...lidStyle, bottom: 0, borderRadius: "50% 50% 0 0 / 38% 38% 0 0", boxShadow: "0 -10px 40px 18px #050302" }} />
      <div ref={black} className="absolute inset-0" style={{ background: "#000", opacity: 0 }} />
      <div
        ref={line}
        className="absolute left-1/2 -translate-x-1/2"
        style={{ bottom: "9%", width: "min(88%, 640px)", opacity: 0, transition: "opacity 0.35s", background: "rgba(250,242,222,0.94)", color: "#3a2a1a", borderRadius: 18, padding: "14px 22px", boxShadow: "0 6px 24px rgba(0,0,0,0.35)", fontSize: "clamp(17px, 2.6vw, 24px)", lineHeight: 1.35 }}
      >
        <div style={{ fontWeight: 700, color: "#8a4a2a", fontSize: "0.8em", marginBottom: 2 }}>{SKIP_SPEAKER}</div>
        {SKIP_LINE}
      </div>
    </div>
  );
}
