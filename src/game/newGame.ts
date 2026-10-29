/**
 * Run 149 NEWGAME (Payton: replay from the very start to see the videos). `?newgame=1` (or the Wand's New Game)
 * copies every progress key in localStorage to `<key>.backup.<ts>` plus one bundle `numeria.save.backup.<ts>`, clears
 * them, and strips the flag from the URL, before any store reads them. The session is marked so a signed-in
 * cloud save is not pulled back over the fresh game (App.tsx loadProgress).
 * Settings (graphics, Wand, the one-time nag) and sign-in are left alone.
 */
const KEEP = /^(numera\.|numera-saw-nag$|grok-auth|__)/;
const PROGRESS = /^(numera-|numeria-|vale-return)/;
const SESSION = "numera-newgame-session";
export const BACKUP_PREFIX = "numeria.save.backup.";

function progressKeys(): string[] {
  const out: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || KEEP.test(k) || k.includes(".backup.") || !PROGRESS.test(k)) continue;
    out.push(k);
  }
  return out;
}

/** Back up and clear all progress. Returns the backup id (timestamp). */
export function wipeForNewGame(): string {
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  const bundle: Record<string, string> = {};
  for (const k of progressKeys()) {
    const v = localStorage.getItem(k);
    if (v == null) continue;
    bundle[k] = v;
    try {
      localStorage.setItem(`${k}.backup.${ts}`, v);
    } catch {
      /* quota: the bundle below still has it */
    }
  }
  localStorage.setItem(BACKUP_PREFIX + ts, JSON.stringify(bundle));
  for (const k of Object.keys(bundle)) localStorage.removeItem(k);
  try {
    sessionStorage.setItem(SESSION, "1");
  } catch {
    /* private mode */
  }
  return ts;
}

export function newGameSession(): boolean {
  try {
    return typeof sessionStorage !== "undefined" && sessionStorage.getItem(SESSION) === "1";
  } catch {
    return false;
  }
}

export function listBackups(): string[] {
  const out: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(BACKUP_PREFIX)) out.push(k.slice(BACKUP_PREFIX.length));
  }
  return out.sort().reverse();
}

/** Put a backup bundle back (replacing current progress). Caller reloads. */
export function restoreBackup(ts: string): boolean {
  const raw = localStorage.getItem(BACKUP_PREFIX + ts);
  if (!raw) return false;
  const bundle = JSON.parse(raw) as Record<string, string>;
  for (const k of progressKeys()) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(bundle)) localStorage.setItem(k, v);
  try {
    sessionStorage.removeItem(SESSION);
  } catch {
    /* ignore */
  }
  return true;
}

/** Boot hook: handles ?newgame=1 once and removes it from the address bar. */
export function runNewGameFlag() {
  if (typeof window === "undefined") return;
  try {
    const u = new URL(window.location.href);
    if (u.searchParams.get("newgame") !== "1") return;
    wipeForNewGame();
    u.searchParams.delete("newgame");
    window.history.replaceState(window.history.state, "", u.pathname + (u.search ? u.search : "") + u.hash);
  } catch {
    /* never block boot */
  }
}
