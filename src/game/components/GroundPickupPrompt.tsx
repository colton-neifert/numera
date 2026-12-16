import { useEffect, useState } from "react";
import { isGamepadActive, subscribePad } from "../padState";
import { pickupPrompt, subscribePickupPrompt, tapPickupPrompt, type PickupPrompt } from "../groundPickup";

/**
 * NUM-80 GROUND_PICKUP (Kal): a compact original button-cluster prompt near the bottom centre when the hero stands
 * by a ground item: four round face buttons in a diamond, the bottom one (A) lit white, the other three dark,
 * then the action and item name. Tap it on touch to collect. Our own shapes, no copied art.
 */
function usePrompt(): PickupPrompt | null {
  const [p, setP] = useState<PickupPrompt | null>(pickupPrompt);
  useEffect(() => subscribePickupPrompt(() => setP(pickupPrompt())), []);
  return p;
}
function usePadOn() {
  const [on, setOn] = useState(isGamepadActive);
  useEffect(() => subscribePad(() => setOn(isGamepadActive())), []);
  return on;
}

const DARK = "#1b1b1f";
function Btn({ cx, cy, lit, label }: { cx: number; cy: number; lit?: boolean; label: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={6.2} fill={lit ? "#ffffff" : DARK} stroke={lit ? "#d9d9d9" : "#4a4a52"} strokeWidth={1} />
      <text x={cx} y={cy + 2.6} textAnchor="middle" fontSize={7.2} fontWeight={800} fill={lit ? "#15151a" : "#8d8d96"} fontFamily="system-ui, sans-serif">
        {label}
      </text>
    </g>
  );
}

export function GroundPickupPrompt() {
  const p = usePrompt();
  const pad = usePadOn();
  if (!p) return null;
  // With a controller: A bottom (lit), Y top, X left, B right. On keyboard the lit button shows E.
  const lit = pad ? "A" : "E";
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[7.5rem] z-30 flex justify-center" data-ground-pickup-prompt={p.key}>
      <button
        type="button"
        className="pointer-events-auto flex items-center gap-2 rounded-full bg-black/55 py-1 pl-1.5 pr-3 text-sm font-semibold text-white shadow"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          tapPickupPrompt();
        }}
        aria-label={p.verb + " " + p.name}
      >
        <svg width={40} height={40} viewBox="0 0 40 40" aria-hidden="true">
          <Btn cx={20} cy={7.5} label={pad ? "Y" : ""} />
          <Btn cx={7.5} cy={20} label={pad ? "X" : ""} />
          <Btn cx={32.5} cy={20} label={pad ? "B" : ""} />
          <Btn cx={20} cy={32.5} lit label={lit} />
        </svg>
        <span>
          <span className="opacity-80">{p.verb}</span> {p.name}
        </span>
      </button>
    </div>
  );
}
