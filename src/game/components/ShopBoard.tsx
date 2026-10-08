/**
 * Shop chrome that belongs to the world: a carved plank board with a gold-trimmed chamfered edge, wares
 * in round wooden slots, and a parchment price tag. The ware you're on wears a gold ring — the same
 * ring the counter shows in 3D.
 */
import type { ReactNode } from "react";
import { ItemArt, WARE_ART } from "./ItemArt";

export function WareBoard({ title, sub, children, className = "" }: { title: string; sub?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`ware-board ${className}`}>
      <div className="ware-board-in">
        <div className="ware-plate">
          <span className="ware-nail" />
          <p className="font-display">{title}</p>
          <span className="ware-nail" />
        </div>
        {sub ? <div className="ware-sub">{sub}</div> : null}
        {children}
      </div>
    </div>
  );
}

export function WareSlot({ id, on, size = "md" }: { id: string; on?: boolean; size?: "sm" | "md" }) {
  return (
    <span className={`ware-slot ware-slot-${size}`} data-on={on ? "true" : "false"}>
      <ItemArt id={WARE_ART[id] ?? id} className="ware-art" />
    </span>
  );
}

export function WareRow({
  id,
  label,
  price,
  on,
  disabled,
  onPick,
  onBuy,
}: {
  id: string;
  label: string;
  price: string;
  on: boolean;
  disabled?: boolean;
  onPick: () => void;
  onBuy: () => void;
}) {
  return (
    <button
      type="button"
      className="ware-row"
      data-on={on ? "true" : "false"}
      disabled={disabled}
      onMouseEnter={onPick}
      onFocus={onPick}
      onClick={onBuy}
    >
      <WareSlot id={id} on={on && !disabled} size="sm" />
      <span className="ware-label">{label}</span>
      <span className="ware-tag tabular">{price}</span>
    </button>
  );
}
