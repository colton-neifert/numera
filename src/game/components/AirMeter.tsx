import { useEffect, useState } from "react";
import { live } from "../world3d/live";
import { BREATH } from "../relics";

/** Breath ring above the hearts, only while it is draining or refilling. Polls live.air at 8 Hz. */
export function AirMeter() {
  const [a, setA] = useState(1);
  useEffect(() => {
    const id = window.setInterval(() => {
      const v = Math.round((live.air / BREATH.max) * 40) / 40;
      setA((p) => (p === v ? p : v));
    }, 125);
    return () => window.clearInterval(id);
  }, []);
  if (a >= 1) return null;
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
  if (u <= 0) return null;
  return (
    <div
      className="pointer-events-none absolute inset-0 z-20"
      data-testid="under-tint"
      style={{ background: "radial-gradient(ellipse at 50% 30%, rgba(60,170,170,0.28), rgba(10,60,80,0.55))", opacity: u, transition: "opacity 150ms linear" }}
    />
  );
}
