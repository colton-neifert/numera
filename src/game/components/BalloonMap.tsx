import { useEffect, useState } from "react";
import { live } from "../world3d/live";
import { landBalloon } from "../world3d/balloonFlight";

/**
 * Run 152 BALLOON / Run 158 BALLOON_CHART: the map itself is now Gale's parchment in the 3D basket (balloonChart.tsx),
 * which the camera leans onto. This bar only says what to do and offers "Stay here".
 */
export function BalloonMap() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = window.setInterval(() => setOpen(live.balloonMap && live.balloonRide), 120);
    return () => window.clearInterval(t);
  }, []);
  if (!open) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center" data-testid="balloon-map">
      <div className="pointer-events-auto flex items-center gap-3 rounded-xl border-2 border-[#7a5230] bg-[#ecd9a8]/95 px-4 py-2 shadow-[0_4px_16px_rgba(0,0,0,0.5)]">
        <span className="font-serif text-sm font-semibold text-[#5a3a1c]">Tap a pin on Gale’s map to fly there.</span>
        <button type="button" data-stop="stay" className="rounded-lg bg-[#7a5230] px-3 py-1 text-sm font-semibold text-[#fff6dc]" onClick={() => landBalloon()}>
          Stay here
        </button>
      </div>
    </div>
  );
}
