/**
 * Run 293 PEOPLE_SWITCH: the friendly-face villager pass (named eye/mouth/nose presets, bigger painted eyes, larger
 * heads, softly bent idle elbows, legwear presets, knuckled hands) is ON by default since Run 314 (Payton, 2026-11-24: friendly
 * stylized people, bigger expressive eyes). `?faces=old` restores the previous villagers.
 */
export const NEW_FACES: boolean =
  typeof window !== "undefined" && typeof window.location !== "undefined" && new URLSearchParams(window.location.search).get("faces") !== "old";
