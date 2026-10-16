/**
 * Run 32c distinct outfits: 47 villagers were dressed from ~10 tunic colours, nearly all with the same gold sash,
 * so crowds read as clones. Any villager whose tunic+sash pair repeats an earlier one gets its own sash from a
 * small earthy palette and a slight tunic shade shift (hashed from its id, so it is stable). Guards keep their
 * uniform; the hero is not touched.
 */
import * as THREE from "three";
import type { HumanLook } from "./world3d/actors";

const SASHES = ["#8a3a38", "#3a6a8a", "#6a8a3a", "#8a6a2a", "#5a3a6a", "#2a6a5a", "#a85a2a", "#4a4a6a", "#7a5a3a", "#3a5a3a"];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function distinctLooks<T extends { id: string; look?: HumanLook }>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.map((n) => {
    const look = n.look;
    if (!look || look.kit === "guard") return n;
    const key = `${look.tunic}|${look.sash}`;
    if (!seen.has(key)) {
      seen.add(key);
      return n;
    }
    const h = hash(n.id);
    const c = new THREE.Color(look.tunic);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL((hsl.h + ((h % 7) - 3) * 0.012 + 1) % 1, hsl.s, Math.min(0.8, Math.max(0.08, hsl.l * (0.9 + (h % 5) * 0.05))));
    const sash = SASHES[h % SASHES.length]!;
    const next = { ...look, tunic: `#${c.getHexString()}`, sash: sash === look.tunic ? SASHES[(h + 1) % SASHES.length]! : sash };
    seen.add(`${next.tunic}|${next.sash}`);
    return { ...n, look: next };
  });
}
