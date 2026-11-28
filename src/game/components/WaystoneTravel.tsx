import { useEffect, useState } from "react";
import { useGame } from "../store";
import { sfx } from "../audio";
import { live } from "../world3d/live";
import { WAYSTONES, arriveAt, destinations } from "../world3d/island/waystoneRules";
import { wayState } from "../world3d/island/waystones";

/** Run 330 WAYSTONES: the Travel button (shown only while standing at a woken waystone) and its list of woken stones. */
export function WaystoneTravel() {
  const [near, setNear] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const quests = useGame((s) => s.quests);
  useEffect(() => {
    const id = window.setInterval(() => setNear(wayState.near), 250);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (!near) setOpen(false);
  }, [near]);
  const list = destinations(near, quests);
  if (!near || list.length === 0) return null;
  const here = WAYSTONES.find((w) => w.id === near);
  return (
    <div style={{ position: "fixed", left: "50%", bottom: 96, transform: "translateX(-50%)", zIndex: 40, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
      {open && (
        <div className="rounded-xl border border-[#5fbfb0] p-2" style={{ background: "rgba(16,28,30,0.92)", maxHeight: "50vh", overflowY: "auto" }}>
          <div className="px-2 pb-1 text-center text-sm text-[#bff4ea]">From {here?.name}, travel to…</div>
          {list.map((w) => (
            <button
              key={w.id}
              type="button"
              className="m-1 block min-h-11 w-56 rounded-lg border border-[#3f8f86] px-3 text-left text-[#e8fff9]"
              style={{ background: "#173430" }}
              onPointerDown={() => {
                const a = arriveAt(w);
                live.warpTo = { x: a.x, z: a.z };
                live.yaw = a.yaw;
                live.camYaw = a.yaw;
                live.hint = `Arrived at ${w.name}.`;
                sfx.warp();
                setOpen(false);
              }}
            >
              {w.name}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className="min-h-11 rounded-full border-2 border-[#7ff0e0] px-6 text-base font-semibold text-[#e8fff9]"
        style={{ background: "rgba(23,64,58,0.9)" }}
        onPointerDown={() => {
          sfx.select();
          setOpen((o) => !o);
        }}
      >
        {open ? "Close" : "Travel"}
      </button>
    </div>
  );
}
