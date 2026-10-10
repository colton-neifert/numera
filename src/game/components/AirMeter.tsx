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
