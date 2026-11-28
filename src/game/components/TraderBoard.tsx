/**
 * Run 339 TRAVELING_TRADERS: wood-and-gold buy/sell board. Same carved-plank chrome as the stall and bazaar.
 */
import { WareBoard, WareRow } from "./ShopBoard";
import { useGame } from "../store";
import { bagFromStore, closeTrader, traderAct, traderPick, traderTab } from "../world3d/traderShop";
import { BUY_WARES, SELL_LABELS, SELL_ORDER, SELL_PRICES, TRADER_GREET, sellCount, type SellId } from "../world3d/traderRules";
import { live } from "../world3d/live";

export function TraderBoard({
  shop,
}: {
  shop: { id: string; name: string; tab: "sell" | "buy"; index: number; note: string };
}) {
  const coins = useGame((s) => s.coins);
  const parts = useGame((s) => s.parts);
  const pantry = useGame((s) => s.pantry);
  const bag = bagFromStore();
  // Re-read counts when the bags tick.
  void parts;
  void pantry;
  const sellRows = SELL_ORDER.map((id, i) => ({
    id,
    i,
    label: SELL_LABELS[id],
    price: SELL_PRICES[id],
    have: sellCount(bag, id as SellId),
  }));
  return (
    <div className="pointer-events-auto absolute bottom-3 left-1/2 z-40 w-[min(92vw,23rem)] -translate-x-1/2">
      <WareBoard title={`${shop.name} the trader`} sub={TRADER_GREET}>
        <div className="ware-btns mb-2">
          <button type="button" className="ware-btn" data-on={shop.tab === "sell" ? "true" : "false"} onClick={() => traderTab("sell")}>
            Sell
          </button>
          <button type="button" className="ware-btn" data-on={shop.tab === "buy" ? "true" : "false"} onClick={() => traderTab("buy")}>
            Buy
          </button>
        </div>
        <div className="ware-list">
          {shop.tab === "sell"
            ? sellRows.map((r) => (
                <WareRow
                  key={r.id}
                  id={r.id}
                  label={r.have > 0 ? `${r.label} ×${r.have}` : r.label}
                  price={`${r.price}`}
                  on={shop.index === r.i}
                  disabled={r.have < 1}
                  onPick={() => traderPick(r.i)}
                  onBuy={() => {
                    traderPick(r.i);
                    traderAct();
                  }}
                />
              ))
            : BUY_WARES.map((w, i) => (
                <WareRow
                  key={w.id}
                  id={w.id}
                  label={w.name}
                  price={`${w.price}`}
                  on={shop.index === i}
                  onPick={() => traderPick(i)}
                  onBuy={() => {
                    traderPick(i);
                    traderAct();
                  }}
                />
              ))}
        </div>
        <div className="text-center">
          <p className="mt-1.5 text-sm text-[#c8b090]">you have {coins}</p>
          {shop.note && shop.note !== TRADER_GREET ? <p className="mt-1 text-sm text-[#ffd54a]">{shop.note}</p> : null}
        </div>
        <div className="ware-btns mt-2">
          <button
            type="button"
            className="ware-btn"
            onClick={() => {
              closeTrader();
              live.hint = "Safe travels.";
            }}
          >
            Leave
          </button>
        </div>
      </WareBoard>
    </div>
  );
}
