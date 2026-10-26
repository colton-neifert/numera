import { useEffect, useState } from "react";
import { live } from "../world3d/live";
import { BALLOON_STOPS, flyTo, landBalloon } from "../world3d/balloonFlight";
import { sfx } from "../audio";

/**
 * Run 152 BALLOON: Gale's own map, hand-drawn on parchment. It opens when you step in the basket (the camera
 * pulls up behind it). Tap a place to fly there; "Stay here" puts you back on the ground.
 */
export function BalloonMap() {
  const [open, setOpen] = useState(false);
  const [here, setHere] = useState({ x: 0, z: 0 });
  useEffect(() => {
    const t = window.setInterval(() => {
      setOpen(live.balloonMap && live.balloonRide);
      setHere({ x: live.balloonX, z: live.balloonZ });
    }, 120);
    return () => window.clearInterval(t);
  }, []);
  if (!open) return null;
  const xs = BALLOON_STOPS.map((s) => s.x);
  const zs = BALLOON_STOPS.map((s) => s.z);
  const minX = Math.min(...xs) - 40;
  const maxX = Math.max(...xs) + 40;
  const minZ = Math.min(...zs) - 40;
  const maxZ = Math.max(...zs) + 40;
  // North (-z) up.
  const px = (x: number) => ((x - minX) / (maxX - minX)) * 100;
  const pz = (z: number) => ((z - minZ) / (maxZ - minZ)) * 100;
  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/0" data-testid="balloon-map">
      <div className="relative w-[min(80vw,520px)] rounded-xl border-4 border-[#7a5230] bg-[#ecd9a8] p-3 shadow-[0_6px_24px_rgba(0,0,0,0.6)]">
        <div className="mb-1 text-center font-serif text-xl font-bold text-[#5a3a1c]">Gale’s Map</div>
        <div className="text-center text-sm text-[#6a4a2a]">Tap where you want to fly.</div>
        <div className="relative mx-auto mt-2 aspect-[4/3] w-full overflow-hidden rounded-lg border-2 border-[#a07850] bg-[radial-gradient(circle_at_40%_45%,#f3e4bc,#dcc28a)]">
          <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            {BALLOON_STOPS.map((s, i) =>
              i ? <line key={s.id} x1={px(BALLOON_STOPS[0]!.x)} y1={pz(BALLOON_STOPS[0]!.z)} x2={px(s.x)} y2={pz(s.z)} stroke="#a07850" strokeWidth="0.4" strokeDasharray="1.5 1.2" /> : null,
            )}
          </svg>
          <div className="absolute top-1 right-2 text-xs font-bold text-[#7a5230]">N ↑</div>
          <div className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#d8433a]" style={{ left: `${px(here.x)}%`, top: `${pz(here.z)}%` }} title="You" />
          {BALLOON_STOPS.map((s) => {
            const at = Math.hypot(s.x - here.x, s.z - here.z) < 12;
            return (
              <button
                key={s.id}
                type="button"
                data-stop={s.id}
                disabled={at}
                onClick={() => {
                  sfx.select();
                  flyTo(s.x, s.z);
                }}
                className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center ${at ? "opacity-50" : ""}`}
                style={{ left: `${px(s.x)}%`, top: `${pz(s.z)}%` }}
              >
                <span className="text-2xl leading-none drop-shadow">{at ? "🎈" : "📍"}</span>
                <span className="mt-0.5 rounded bg-[#fff6dc]/90 px-1.5 text-xs font-semibold whitespace-nowrap text-[#4a2e14] shadow">{s.label}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex justify-center">
          <button type="button" data-stop="stay" className="rounded-lg bg-[#7a5230] px-4 py-1.5 text-sm font-semibold text-[#fff6dc]" onClick={() => landBalloon()}>
            Stay here
          </button>
        </div>
      </div>
    </div>
  );
}
