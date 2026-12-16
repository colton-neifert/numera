import { useEffect, useState } from "react";
import { useGame } from "../store";
import { countsOf, labelAlive, labelAlpha, labelText, pickupChanges, type PickupLabel } from "../pickupLabels";

/** Run 488 PICKUP_LABELS: small dark labels, bottom-left above the hint, stacked oldest on top, fading out. */
export function PickupLabels() {
  const [list, setList] = useState<PickupLabel[]>([]);
  const [, setTick] = useState(0);
  useEffect(() => {
    let prev = countsOf(useGame.getState() as unknown as Record<string, unknown>);
    const unsub = useGame.subscribe((s) => {
      const next = countsOf(s as unknown as Record<string, unknown>);
      const now = performance.now();
      setList((cur) => {
        const alive = cur.filter((l) => labelAlive(l, now));
        const upd = pickupChanges(prev, next, now, alive);
        return upd;
      });
      prev = next;
    });
    const iv = setInterval(() => {
      const now = performance.now();
      setList((cur) => (cur.some((l) => !labelAlive(l, now)) ? cur.filter((l) => labelAlive(l, now)) : cur));
      setTick((n) => n + 1);
    }, 100);
    return () => {
      unsub();
      clearInterval(iv);
    };
  }, []);
  if (!list.length) return null;
  const now = performance.now();
  return (
    <div data-pickup-labels className="pointer-events-none absolute left-4 bottom-24 z-30 flex flex-col items-start gap-1.5">
      {list.map((l) => (
        <div
          key={l.id}
          data-pickup-label
          className="rounded-md bg-black/70 px-2.5 py-1 text-sm font-semibold text-white shadow"
          style={{ opacity: labelAlpha(l, now) }}
        >
          {labelText(l)}
        </div>
      ))}
    </div>
  );
}
