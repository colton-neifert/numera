// Run 450 BACKPACK_PAD / Run 467 BACKPACK_BOTW (Payton: the backpack must work and feel just like the Breath-of-the-Wild
// menu, with our own art and words). Pure helpers, no imports, so node tests can load this file directly. The scene lives in
// components/Backpack.tsx.
//
// Tabs across the top, in order. LB / RB / the right stick (or Q / E, or a tap) switch tabs; the left stick and D-pad move
// square to square on a grid of 5 columns. The last tab ("System") is the Controls / Save / Sound page, not an item grid.

export type PackTabId = "weapons" | "bows" | "shields" | "outfits" | "materials" | "food" | "key" | "gear" | "system";

export const PACK_TABS: { id: PackTabId; name: string }[] = [
  { id: "weapons", name: "Weapons" },
  { id: "bows", name: "Bows & Arrows" },
  { id: "shields", name: "Shields" },
  { id: "outfits", name: "Outfits" },
  { id: "materials", name: "Materials" },
  { id: "food", name: "Food" },
  { id: "key", name: "Key Items" },
  { id: "gear", name: "Gear" },
  { id: "system", name: "System" },
];

/** Grid width (squares per row). Fixed so up / down math is the same on every screen. */
export const PACK_COLS = 5;
/** Every item tab shows at least this many squares (empty ones are dim placeholders) so the grid always looks full. */
export const PACK_MIN_SLOTS = 20;

/** How many squares to draw for n items: whole rows, never fewer than PACK_MIN_SLOTS. */
export function padSlots(n: number, cols: number = PACK_COLS, min: number = PACK_MIN_SLOTS): number {
  return Math.max(min, Math.ceil(Math.max(0, n) / cols) * cols);
}

/** Next tab with wrap-around (RB = +1, LB = -1). */
export function stepTab(i: number, dir: 1 | -1, n: number = PACK_TABS.length): number {
  if (n <= 0) return 0;
  return (((i + dir) % n) + n) % n;
}

export type PackSort = "type" | "name" | "most";
export const PACK_SORTS: { id: PackSort; label: string }[] = [
  { id: "type", label: "by type" },
  { id: "name", label: "by name" },
  { id: "most", label: "most first" },
];
/** The Y button steps through the sorts. */
export function nextSort(s: PackSort): PackSort {
  const i = PACK_SORTS.findIndex((x) => x.id === s);
  return PACK_SORTS[(i + 1) % PACK_SORTS.length]!.id;
}
/** Sort a tab's items (a new array; "type" keeps the order they came in). */
export function sortPackItems<T extends { name: string; count?: number }>(items: readonly T[], mode: PackSort): T[] {
  const list = items.slice();
  if (mode === "name") return list.sort((a, b) => a.name.localeCompare(b.name));
  if (mode === "most") return list.sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.name.localeCompare(b.name));
  return list;
}

export type PackCell = { row: number; col: number; section: number };

/**
 * Lay items out in rows of `cols`. `sections` gives how many items each section holds, in order; every section starts on a
 * fresh row.
 */
export function layoutGrid(sections: number[], cols: number = PACK_COLS): PackCell[] {
  const cells: PackCell[] = [];
  let row = 0;
  sections.forEach((n, section) => {
    for (let i = 0; i < n; i++) cells.push({ row: row + Math.floor(i / cols), col: i % cols, section });
    row += Math.ceil(n / cols);
  });
  return cells;
}

export type PackDir = "up" | "down" | "left" | "right";

/**
 * Move one square. Left / right walk the items in order (stepping from the end of a row to the start of the next);
 * up / down go to the nearest-column square of the row above / below. Never wraps, never leaves the grid; stays put at an edge.
 */
export function moveInGrid(cells: readonly PackCell[], idx: number, dir: PackDir): number {
  if (!cells.length) return 0;
  const at = Math.max(0, Math.min(cells.length - 1, idx));
  if (dir === "left") return Math.max(0, at - 1);
  if (dir === "right") return Math.min(cells.length - 1, at + 1);
  const me = cells[at]!;
  const rows = [...new Set(cells.map((c) => c.row))].sort((a, b) => a - b);
  const ri = rows.indexOf(me.row);
  const target = rows[ri + (dir === "down" ? 1 : -1)];
  if (target == null) return at;
  let best = -1;
  let bestD = Infinity;
  cells.forEach((c, i) => {
    if (c.row !== target) return;
    const d = Math.abs(c.col - me.col);
    if (d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best < 0 ? at : best;
}
