// NUM-188 FOOD WINDOWS: runtime state shared by the 3D windows, the overlay UI and tests.
import { useGame } from "../store";
import { sfx } from "../audio";
import { live } from "./live";
import {
  HOT_S,
  dishName,
  foodWindowById,
  learnRecipe,
  markReady,
  orderView,
  placeOrder,
  recipeById,
  takeDish,
  teachLine,
  wallNow,
  type OrderView,
} from "../foodWindow188";

export type PanelKind = "menu" | "lesson" | "recipes";
export const fwUi = {
  /** Window whose panel is open. */
  open: null as null | { id: string; kind: PanelKind; recipe?: string; teacher?: string },
  /** Recipe being shown in a lesson. */
  version: 0,
  hotUntil: 0,
  hotDish: "",
  /** Debug / screenshot: force a panel. */
};

const listeners = new Set<() => void>();
export function subscribeFw(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function bump() {
  fwUi.version++;
  for (const fn of listeners) fn();
}

export function openPanel(id: string, kind: PanelKind, extra?: { recipe?: string; teacher?: string }) {
  fwUi.open = { id, kind, ...extra };
  bump();
}
export function closePanel() {
  if (!fwUi.open) return;
  fwUi.open = null;
  bump();
}

function quests() {
  return useGame.getState().quests ?? {};
}

export function viewOf(id: string): OrderView {
  return orderView(quests(), id);
}

export function buy(id: string, idx: number): string {
  const g = useGame.getState();
  const res = placeOrder(g.quests, g.coins, id, idx, wallNow());
  if (!res.ok) {
    sfx.miss();
    return res.line;
  }
  useGame.setState({ quests: res.quests, coins: res.coins });
  sfx.chime();
  closePanel();
  return res.line;
}

/** Called every frame: flip finished cooks to "ready" in the save. */
export function settleOrders() {
  const q = quests();
  for (const id of Object.keys(q)) {
    if (!id.startsWith("fw188:") || !id.endsWith(":st")) continue;
    const wid = id.slice(6, -3);
    const next = markReady(q, wid);
    if (next) {
      useGame.setState({ quests: next });
      const w = foodWindowById(wid);
      live.banner = `${w?.cookName ?? "The cook"}: Your ${dishName(orderView(next, wid).dish)} is ready! It's on the counter.`;
      live.bannerMs = 3200;
      sfx.sizzle();
    }
  }
}

export function pickup(id: string): string {
  const g = useGame.getState();
  const res = takeDish(g.quests, id, (dish) => (((g.pantry ?? {}) as Record<string, number>)[dish] ?? 0) < 99, wallNow());
  if (!res.ok) {
    if (res.reason === "full") return "Your backpack can't hold any more of that. It'll wait here on the counter.";
    return "";
  }
  useGame.setState({ quests: res.quests });
  g.addPantry(res.dish as never);
  fwUi.hotUntil = wallNow() + HOT_S;
  fwUi.hotDish = res.dish;
  sfx.sizzle();
  return `${dishName(res.dish)}! It's steaming hot. It's in your backpack.`;
}

export function askRecipe(recipeId: string): string {
  const r = recipeById(recipeId);
  if (!r) return "";
  const g = useGame.getState();
  const res = learnRecipe(g.quests, recipeId);
  if (res.isNew) useGame.setState({ quests: res.quests });
  sfx.chime();
  return teachLine(r, res.isNew);
}
