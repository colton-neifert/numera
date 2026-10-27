// Run 154 MINIGAMES (brief 18): one small framework for the side games. Each game keeps its own state and registers
// a HUD read-out here; the screen shows a single overlay for whichever game is running: its title, one info line
// (score, timer, air), a JUMP button when the game wants one, and Stop. `hideHud` games (scripted ones like
// leapfrog) also hide the normal controls the way door cutscenes do; driving games (horse course, sledding, dive)
// keep the normal controls. Stop always calls the game's cancel, which must leave the hero safe and in control.

/** `say`: a speech bubble from the other player (Run 158 LEAP_WIN: "Thanks for playing!"). */
export type MiniHud = { title: string; info: string; jump?: boolean; hideHud?: boolean; say?: string };
export type Mini = { id: string; hud(): MiniHud | null; cancel(): void };

const REG = new Map<string, Mini>();

export function registerMini(m: Mini) {
  REG.set(m.id, m);
}

/** The running game (at most one), with its HUD. */
export function activeMini(): { id: string; hud: MiniHud } | null {
  for (const m of REG.values()) {
    const hud = m.hud();
    if (hud) return { id: m.id, hud };
  }
  return null;
}

export function cancelMini(id?: string) {
  for (const m of REG.values()) if ((!id || m.id === id) && m.hud()) m.cancel();
}

/** Any game hiding the normal HUD (door-style cine). */
export function miniHidesHud() {
  return Boolean(activeMini()?.hud.hideHud);
}

export function fmtTime(s: number) {
  const t = Math.max(0, s);
  return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}.${Math.floor((t % 1) * 10)}`;
}
