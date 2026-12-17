/**
 * NUM-87 BUBBLE_FIT (Kal t1461u): speech-bubble text always fits inside the bubble with generous padding.
 * Pure (the caller passes a text measurer), so node tests can check it with a fake measurer.
 */
/** Inner text box of the 512 x 160 bubble canvas (body 8..504 x 12..118): ~46 px clear of each side border. */
export const BUBBLE_TEXT_W = 404;
export const BUBBLE_TEXT_H = 86;
export const BUBBLE_MAX_PX = 34;
export const BUBBLE_MIN_PX = 16;

export type BubbleFit = { font: string; lines: string[]; lineH: number; px: number };

/** Biggest font whose lines all fit BUBBLE_TEXT_W: one line if it fits, else two balanced lines. */
export function bubbleFit(text: string, measureWith: (font: string) => (s: string) => { width: number }): BubbleFit {
  const words = text.split(/\s+/).filter(Boolean);
  for (let px = BUBBLE_MAX_PX; px >= BUBBLE_MIN_PX; px -= 2) {
    const font = "600 " + px + "px Georgia, serif";
    const m = measureWith(font);
    const lineH = Math.round(px * 1.18);
    if (m(text).width <= BUBBLE_TEXT_W) return { font, lines: [text], lineH, px };
    if (lineH * 2 > BUBBLE_TEXT_H || words.length < 2) continue;
    let best: string[] | null = null;
    let bestW = Infinity;
    for (let k = 1; k < words.length; k++) {
      const a = words.slice(0, k).join(" "), b = words.slice(k).join(" ");
      const w = Math.max(m(a).width, m(b).width);
      if (w < bestW) {
        bestW = w;
        best = [a, b];
      }
    }
    if (best && bestW <= BUBBLE_TEXT_W) return { font, lines: best, lineH, px };
  }
  const px = BUBBLE_MIN_PX;
  return { font: "600 " + px + "px Georgia, serif", lines: [text], lineH: Math.round(px * 1.18), px };
}
