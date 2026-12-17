/**
 * NUM-45 SPLIT_COOP (Run 545): the split-screen frame over the 3D view — a thin divider between the two views and small
 * "P1" / "P2" corner badges (Player 1 gold, Player 2 teal, matching the Player 2 tunic). Also shows a short note when a
 * second controller is plugged in. With split screen off and no new controller it renders nothing.
 */
import { useEffect, useState } from "react";
import { splitCoop, subscribeSplit, connectedPadCount } from "../world3d/splitCoop";
import { pickLayout } from "../world3d/splitCoopRules";

export function SplitCoopOverlay() {
  const [on, setOn] = useState(splitCoop.on);
  const [stack, setStack] = useState(() => typeof window !== "undefined" && pickLayout(window.innerWidth, window.innerHeight) === "stack");
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => subscribeSplit(() => setOn(splitCoop.on)), []);
  useEffect(() => {
    const rs = () => setStack(pickLayout(window.innerWidth, window.innerHeight) === "stack");
    window.addEventListener("resize", rs);
    let hide = 0;
    const pad = () => {
      if (connectedPadCount() < 2) return;
      setToast(splitCoop.on ? "Player 2 controller ready!" : "Player 2 controller found! Turn on 2-Player Split Screen in Settings.");
      window.clearTimeout(hide);
      hide = window.setTimeout(() => setToast(null), 4500);
    };
    window.addEventListener("gamepadconnected", pad);
    return () => {
      window.removeEventListener("resize", rs);
      window.removeEventListener("gamepadconnected", pad);
      window.clearTimeout(hide);
    };
  }, []);
  if (!on && !toast) return null;
  const badge = "absolute rounded-md px-1.5 py-0.5 text-[11px] font-bold tracking-wide shadow";
  return (
    <div className="pointer-events-none absolute inset-0 z-[4]" data-testid="split-coop-overlay">
      {on ? (
        stack ? (
          <div className="absolute top-1/2 right-0 left-0 h-[3px] -translate-y-1/2 bg-[#1a1410]/85 shadow-[0_0_0_1px_rgba(240,220,160,0.35)]" />
        ) : (
          <div className="absolute top-0 bottom-0 left-1/2 w-[3px] -translate-x-1/2 bg-[#1a1410]/85 shadow-[0_0_0_1px_rgba(240,220,160,0.35)]" />
        )
      ) : null}
      {on ? (
        <>
          <span className={badge + " bg-[#e8d48a]/85 text-[#2a1e10]"} style={{ left: 8, top: 8 }}>
            P1
          </span>
          <span className={badge + " bg-[#3fe0c0]/85 text-[#0c2a24]"} style={stack ? { left: 8, top: "calc(50% + 8px)" } : { left: "calc(50% + 8px)", top: 8 }}>
            P2
          </span>
        </>
      ) : null}
      {toast ? (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 rounded-lg bg-black/65 px-3 py-1.5 text-sm font-semibold text-[#f6f1e6]">{toast}</div>
      ) : null}
    </div>
  );
}
