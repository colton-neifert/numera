/** Run 394c: full-screen travel map, opened from the backpack Map button. */
import { live } from "../world3d/live";
import { ValeMap } from "./Hud";

export function WorldMap({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 bg-[#1a1410]"
      data-testid="world-map"
      role="dialog"
      aria-label="Map"
      style={{ touchAction: "none" }}
    >
      <div className="absolute inset-0 h-full w-full">
        <ValeMap you={{ x: live.x, z: live.z }} onTravel={onClose} fill />
      </div>
      <p
        className="pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 font-display text-[11px] font-semibold tracking-[0.28em] text-[#3a2a18] sm:text-sm"
        style={{
          top: "max(0.7rem, env(safe-area-inset-top))",
          textShadow: "0 0 4px #f4ead0, 0 1px 0 #f4ead0, 1px 0 0 #f4ead0, -1px 0 0 #f4ead0",
        }}
      >
        WHERE YOU HAVE BEEN
      </p>
      <button
        type="button"
        data-testid="world-map-close"
        aria-label="Close the map"
        className="absolute z-30 flex items-center justify-center rounded-full border-2 border-[#c9a227] bg-[#1a1410]/90 text-3xl leading-none font-semibold text-[#f6e6a8] shadow-lg"
        style={{
          top: "max(0.65rem, env(safe-area-inset-top))",
          right: "max(0.65rem, env(safe-area-inset-right))",
          width: 48,
          height: 48,
        }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }}
      >
        ×
      </button>
    </div>
  );
}
