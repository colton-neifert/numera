import { useEffect, useState } from "react";
import { live } from "../world3d/live";
import { BREATH } from "../relics";
import { showAirMeter } from "../world3d/num95bRules";

/** Breath ring above the hearts (Run 556: hidden for surface-only swimming). */
export function AirMeter() {
  const [a, setA] = useState(1);
  useEffect(() => {
    const id = window.setInterval(() => {
      const v = Math.round((live.air / BREATH.max) * 40) / 40;
      setA((p) => (p === v ? p : v));
    }, 125);
    return () => window.clearInterval(id);
  }, []);
  if (!showAirMeter() || a >= 1) return null;
  const low = a < 0.3;
  return (
    <div className="pointer-events-none absolute left-1/2 top-24 z-30 -translate-x-1/2" data-testid="air-meter" aria-label={`Breath ${Math.round(a * 100)}%`}>
      <div className="flex items-center gap-2 rounded-full border border-[#c9a227] bg-[#1a120c]/80 px-3 py-1">
        <span className="text-xs font-semibold text-[#cfeef0]">Air</span>
        <div className="h-2.5 w-32 overflow-hidden rounded-full bg-[#0c1a20]">
          <div className={`h-full ${low ? "bg-[#f07a5a]" : "bg-[#7ad0e8]"}`} style={{ width: `${a * 100}%`, transition: "width 120ms linear" }} />
        </div>
      </div>
    </div>
  );
}

/** Blue-green wash over the view while diving (camera under the surface). Polls live.diveU at 8 Hz. */
export function UnderTint() {
  const [u, setU] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      const v = Math.round(Math.max(0, Math.min(1, ((live.diveU ?? 0) - 0.35) / 0.65)) * 10) / 10;
      setU((p) => (p === v ? p : v));
    }, 125);
    return () => window.clearInterval(id);
  }, []);
  if (!showAirMeter() || u <= 0) return null;
  return (
    <div
      className="pointer-events-none absolute inset-0 z-20"
      data-testid="under-tint"
      style={{ background: "radial-gradient(ellipse at 50% 30%, rgba(60,170,170,0.28), rgba(10,60,80,0.55))", opacity: u, transition: "opacity 150ms linear" }}
    />
  );
}

/**
 * Run 254: Dark Goggles on (dark place + goggles owned). A soft green-teal rim at the screen edges and a small
 * goggles chip under the hearts, so a player knows the tool is working. One static gradient, no canvas cost.
 */
export function GoggleRim() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => setOn((p) => (p === live.gogglesOn ? p : live.gogglesOn)), 250);
    return () => window.clearInterval(id);
  }, []);
  if (!on) return null;
  return (
    <>
      <div
        className="pointer-events-none absolute inset-0 z-[5]"
        data-testid="goggle-rim"
        style={{ background: "radial-gradient(ellipse 75% 70% at 50% 50%, rgba(0,0,0,0) 62%, rgba(40,200,150,0.16) 88%, rgba(10,60,44,0.38) 100%)" }}
      />
      <div className="pointer-events-none absolute left-3 top-[7rem] z-30 flex items-center gap-1.5 rounded-full border border-[#3ad8a8]/60 bg-[#0c1a16]/75 px-2.5 py-0.5 text-xs font-semibold text-[#c8fff0] [@media(pointer:coarse)]:text-sm">
        <svg viewBox="0 0 100 60" width="22" height="13" aria-hidden>
          <rect x="44" y="24" width="12" height="8" fill="#c9a227" />
          <circle cx="28" cy="28" r="18" fill="#8a6a2a" />
          <circle cx="72" cy="28" r="18" fill="#8a6a2a" />
          <circle cx="28" cy="28" r="12" fill="#3ad8a8" />
          <circle cx="72" cy="28" r="12" fill="#3ad8a8" />
        </svg>
        Goggles on
      </div>
    </>
  );
}

/** Run 254: Time Freezer running: a cool blue wash and a "Time stopped!" chip. Polls the game clock at 8 Hz. */
export function TimeFreezeTint() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      const v = Math.max(0, Math.ceil(live.timeFreezeUntil - live.playT));
      setLeft((p) => (p === v ? p : v));
    }, 125);
    return () => window.clearInterval(id);
  }, []);
  if (left <= 0) return null;
  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-[5]" data-testid="time-freeze" style={{ background: "radial-gradient(ellipse 80% 75% at 50% 50%, rgba(150,210,255,0.06) 40%, rgba(120,190,255,0.28) 100%)" }} />
      <div className="pointer-events-none absolute bottom-24 left-1/2 z-30 -translate-x-1/2 rounded-full border border-[#bfe8ff]/70 bg-[#0c1a2a]/80 px-3 py-1 text-sm font-semibold text-[#e0f4ff]">
        Time stopped! {left}
      </div>
    </>
  );
}
