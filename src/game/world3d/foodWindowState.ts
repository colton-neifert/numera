// NUM-188 FOOD WINDOWS: runtime state shared by the 3D windows, the overlay UI and tests.
import { useGame } from "../store";
import { sfx } from "../audio";
import { live } from "./live";
import { BAY_DEPTH, BAY_HALF_W, windowSpots } from "./foodWindowSpots";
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
  live.banner = `${foodWindowById(id)?.cookName ?? "The cook"}: ${res.line}`;
  live.bannerMs = 3200;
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

/* ------------------------------------------------------------------ talk press */

/** The window the hero is standing in front of, facing its counter (null if none). */
export function facingWindow(): string | null {
  if (live.house || live.mounted || live.talking) return null;
  // The hero's forward direction is (-sin yaw, -cos yaw).
  const fx = -Math.sin(live.yaw);
  const fz = -Math.cos(live.yaw);
  for (const s of windowSpots()) {
    const dx = live.x - s.x;
    const dz = live.z - s.z;
    const lx = dx * s.nz - dz * s.nx;
    const lz = dx * s.nx + dz * s.nz;
    if (lz < BAY_DEPTH - 0.2 || lz > BAY_DEPTH + 2.6) continue;
    if (Math.abs(lx) > BAY_HALF_W + 0.5) continue;
    // Facing the counter: looking back toward the wall (against the outward normal).
    if (fx * -s.nx + fz * -s.nz < 0.2) continue;
    return s.id;
  }
  return null;
}

/**
 * Called from the hero controller right after it reads the talk press, before doors and villager talk.
 * Returns true when the food window used the press, so the caller drops it and one press does one thing.
 */
export function routeFoodWindowTalk(talk: boolean): boolean {
  if (!talk) return false;
  if (fwUi.open) return true; // the open menu handles its own buttons; the press does nothing else
  const id = facingWindow();
  if (!id) return false;
  const v = viewOf(id);
  if (v.phase === "ready") {
    const msg = pickup(id);
    if (msg) {
      live.banner = msg;
      live.bannerMs = 3000;
    }
    return true;
  }
  openPanel(id, "menu");
  sfx.ok();
  return true;
}
