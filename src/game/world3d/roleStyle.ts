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

export function roleHat(id: string | undefined, look: StyleIn, role: Role): string | undefined {
  if (look.hat || (look.cap && look.cap !== "none") || look.kerchief) return look.hat;
  if (role === "farmer" && id && idHash(id + ":hat") % 3 !== 0) return "straw";
  return undefined;
}
