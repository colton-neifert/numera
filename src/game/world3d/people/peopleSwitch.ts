/**
 * Run 293 PEOPLE_SWITCH: the friendly-face villager pass (named eye/mouth/nose presets, bigger painted eyes, larger
 * heads, softly bent idle elbows, legwear presets, knuckled hands) stays OFF by default so the game renders people
 * exactly as live until Payton approves it. Turn it on with `?faces=new` (any page, e.g. CharLab).
 */
export const NEW_FACES: boolean =
  typeof window !== "undefined" && typeof window.location !== "undefined" && new URLSearchParams(window.location.search).get("faces") === "new";
