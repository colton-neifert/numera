/**
 * Brief 7 §hair/§roles: pure per-villager style picks (no React, unit-testable).
 * Looks that name their own hairStyle / hat keep them; everyone else gets a stable pick from their id,
 * so the cast is not one haircut: long-haired folk get long / braid / pony / bun, kids neat or messy,
 * the rest wavy / messy / parted / spiky / short. Farmers often wear a straw hat.
 */
import { idHash } from "./npcBody";

type StyleIn = { hairStyle?: string; longHair?: boolean; kit?: string; hat?: string; cap?: string; kerchief?: string; beard?: boolean; prop?: string };

const LONG = ["long", "braid", "pony", "bun"];
const KID = ["parted", "messy", "pony", "parted"];
const SHORT = ["wavy", "messy", "parted", "spiky", "short", "wavy"];

export function roleHair(id: string | undefined, look: StyleIn, kid?: boolean): string | undefined {
  if (look.hairStyle) return look.hairStyle;
  if (!id) return undefined;
  const h = idHash(id + ":hair");
  if (kid) return look.longHair ? ["pony", "braid", "bun"][h % 3] : KID[h % 2]; // girls: tails/braids, boys neat or messy
  if (look.longHair) return LONG[h % LONG.length];
  if (look.beard) return undefined;
  return SHORT[h % SHORT.length];
}

export type Role = "farmer" | "shopkeeper" | "guard" | "scholar" | "magical" | "child" | "musician" | "villager";
export function npcRole(id: string | undefined, look: StyleIn, kid?: boolean): Role {
  if (kid) return "child";
  switch (look.kit) {
    case "overalls":
    case "smock":
      return "farmer";
    case "apron":
      return "shopkeeper";
    case "guard":
      return "guard";
    case "scholar":
      return "scholar";
    case "cloak":
    case "robe":
      return "magical";
  }
  if (look.prop === "pitchfork" || look.prop === "veggies" || look.prop === "herbs") return "farmer";
  if (look.prop === "bread" || look.prop === "cloth") return "shopkeeper";
  if (look.prop === "book" || look.prop === "scroll") return "scholar";
  if (look.prop === "flute") return "musician";
  // Some plain-vest villagers are the village musicians (lute on the back).
  if (look.kit === "vest" && id && idHash(id + ":lute") % 3 === 0) return "musician";
  return "villager";
}

const CAP_COLS = ["#8a3a2c", "#3a5a78", "#5a6a3a", "#7a4a8a", "#a8742c", "#4a4a52", "#2f6a62"];
const HAT_POOL = ["cap", "beret", "green", "wide", "cap", "beret"];

/** Run 318 VILLAGER_VARIETY (Payton 2026-11-26): more varied hats. Farmers keep straw; shopkeepers, scholars, musicians,
 *  kids and plain villagers get a stable pick of coloured caps, berets, green caps and wide brims (about 55 percent
 *  wear one). Explicit look hats, caps and kerchiefs still win. */
export function roleHat(id: string | undefined, look: StyleIn, role: Role): string | undefined {
  if (look.hat || (look.cap && look.cap !== "none") || look.kerchief) return look.hat;
  if (!id) return undefined;
  if (role === "farmer") return idHash(id + ":hat") % 3 !== 0 ? "straw" : undefined;
  if (role === "guard" || role === "magical") return undefined;
  const h = idHash(id + ":hat");
  if (h % 20 >= 11) return undefined;
  const kind = HAT_POOL[(h >> 3) % HAT_POOL.length]!;
  return kind === "cap" ? "cap:" + CAP_COLS[(h >> 5) % CAP_COLS.length] : kind;
}

const KIT_POOL = ["vest", "cape", "coat", "sweater", "tunic", "cloak"];
/** Run 318: plain villagers (no kit of their own, not kids) get a stable outfit so the village is not one tunic. */
export function roleKit(id: string | undefined, look: StyleIn, role: Role): string | undefined {
  if (look.kit || !id || role !== "villager") return look.kit;
  const h = idHash(id + ":kit");
  if (h % 5 === 0) return undefined;
  return KIT_POOL[(h >> 2) % KIT_POOL.length];
}
