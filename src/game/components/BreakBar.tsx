import { useEffect, useState } from "react";
import { wearState, wearTick, shieldTick } from "../weaponWear";

/** Run 488 DURABILITY: small dim black bar with white text, "Your <item> is about to break!". */
export function BreakBar() {
  const [, setN] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      wearTick();
      shieldTick();
      setN((n) => (n + 1) % 1000);
    }, 150);
    return () => window.clearInterval(id);
  }, []);
  if (!wearState.bar || performance.now() > wearState.barUntil) return null;
  return (
    <div
      data-break-bar
      className="pointer-events-none absolute left-1/2 top-[7.2rem] z-30 -translate-x-1/2 rounded-md px-3 py-1 text-[13px] font-semibold text-white"
      style={{ background: "rgba(0,0,0,0.55)", textShadow: "0 1px 1px rgba(0,0,0,0.6)" }}
    >
      {wearState.bar}
    </div>
  );
}
