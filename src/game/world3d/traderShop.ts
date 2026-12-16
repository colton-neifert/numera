/**
 * Run 339 TRAVELING_TRADERS: open/close the buy/sell board and apply a trade to the live save bags.
 * Kept free of React / Three so talk hooks and tests can import it safely.
 */
import { live } from "./live";
import { sfx } from "../audio";
import { useGame } from "../store";
import { playerMaxHp } from "../content";
import {
  applyBuy,
  applySell,
  BUY_WARES,
  isTraderId,
  SELL_ORDER,
  TRADERS,
  TRADER_GREET,
  traderById,
  type BuyId,
  type SellId,
  type TradeBag,
} from "./traderRules";

const POTION_MS = 28_000;

export type TraderShop = {
  id: string;
  name: string;
  tab: "sell" | "buy";
  index: number;
  note: string;
};

export function bagFromStore(): TradeBag {
  const g = useGame.getState();
  return {
    coins: g.coins ?? 0,
    coinsMax: g.coinsMax ?? 100,
    hp: g.hp ?? 0,
    hpMax: playerMaxHp(g.xp, g.outfit, g.heartsExtra ?? 0),
    parts: { ...(g.parts ?? {}) },
    pantry: { ...(g.pantry ?? {}) },
    arrows: g.arrows ?? 0,
    arrowsMax: g.arrowsMax ?? 30,
    bombs: g.bombs ?? 0,
    bombsMax: g.bombsMax ?? 20,
    hasBow: Boolean(g.hasBow),
    hasBombs: Boolean(g.hasBombs),
  };
}

function commitBag(next: TradeBag) {
  useGame.setState({
    coins: next.coins,
    parts: next.parts,
    pantry: next.pantry,
    arrows: next.arrows,
    bombs: next.bombs,
    hp: next.hp,
  });
}

function setShop(s: TraderShop | null) {
  live.trader = s;
  if (s) {
    live.talking = true;
    live.talkNpc = s.id;
    live.pendingTalk = null;
  } else if (isTraderId(live.talkNpc)) {
    live.talking = false;
    live.talkNpc = null;
  }
}

export function openTrader(id: string) {
  const t = traderById(id);
  if (!t) return;
  setShop({ id, name: t.name, tab: "sell", index: 0, note: TRADER_GREET });
  sfx.ok();
}

export function closeTrader() {
  setShop(null);
}

export function traderTab(tab: "sell" | "buy") {
  if (!live.trader) return;
  live.trader = { ...live.trader, tab, index: 0, note: TRADER_GREET };
}

export function traderPick(index: number) {
  if (!live.trader) return;
  live.trader = { ...live.trader, index, note: live.trader.note === TRADER_GREET ? TRADER_GREET : "" };
}

export function traderAct() {
  const shop = live.trader;
  if (!shop) return;
  const bag = bagFromStore();
  if (shop.tab === "sell") {
    const id = SELL_ORDER[shop.index] as SellId | undefined;
    if (!id) return;
    const r = applySell(bag, id);
    if (!r.ok) {
      live.trader = { ...shop, note: r.reason };
      sfx.miss();
      return;
    }
    commitBag(r.bag);
    sfx.coin();
    live.trader = { ...shop, note: r.note };
    return;
  }
  const ware = BUY_WARES[shop.index];
  if (!ware) return;
  const r = applyBuy(bag, ware.id as BuyId);
  if (!r.ok) {
    live.trader = { ...shop, note: r.reason };
    sfx.miss();
    return;
  }
  commitBag(r.bag);
  if (r.effect?.potion === "blue") live.potionFastUntil = performance.now() + POTION_MS;
  if (r.effect?.potion === "green") live.potionJumpUntil = performance.now() + POTION_MS;
  sfx.ok();
  live.trader = { ...shop, note: r.note };
}
