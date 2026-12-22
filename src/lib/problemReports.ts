// NUM-152 (Kal, Dec 22): player problem reports from Settings.
// Reports are appended as one JSON line each to a file on the game server's disk, OUTSIDE the
// release folders (deploys replace /var/www/numera/releases/*), so they survive deploys and restarts.
// The embedded PGLite database is in memory only, so it is not used here.
// Read them later with: ssh hp 'cat /var/www/numera/reports/problem-reports.jsonl'
import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

export type ReportKind = "problem" | "idea";

export type StoredReport = {
  id: string;
  receivedAt: string;
  kind: ReportKind;
  /** "new" for problems; "ask-kal" for ideas: never add a requested feature before asking Kal. */
  status: "new" | "ask-kal";
  message: string;
  version: string;
  place: string;
  world: string;
  realm: string;
  x: number | null;
  y: number | null;
  z: number | null;
  clientTime: string;
  device: string;
  screen: string;
};

export function reportsDir(): string {
  const env = typeof process !== "undefined" ? process.env.NUMERA_REPORTS_DIR : undefined;
  if (env && env.trim()) return env.trim();
  if (typeof process !== "undefined" && process.env.NODE_ENV === "production") return "/var/www/numera/reports";
  return join(process.cwd(), ".data", "reports");
}

export const REPORTS_FILE = "problem-reports.jsonl";

const clean = (v: unknown, max: number): string =>
  typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max) : "";
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10) / 10 : null);

/** Keep only the known, safe fields. Nothing about accounts, cookies, passwords or tokens is accepted. */
export function normalizeReport(body: unknown): Omit<StoredReport, "id" | "receivedAt" | "status"> | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const message = clean(b.message, 1000);
  if (message.length < 2) return null;
  const kind: ReportKind = b.kind === "idea" ? "idea" : "problem";
  return {
    kind,
    message,
    version: clean(b.version, 64),
    place: clean(b.place, 80),
    world: clean(b.world, 40),
    realm: clean(b.realm, 60),
    x: num(b.x),
    y: num(b.y),
    z: num(b.z),
    clientTime: clean(b.clientTime, 40),
    device: clean(b.device, 200),
    screen: clean(b.screen, 20),
  };
}

// Simple flood guard: at most 8 reports per sender per 10 minutes.
const hits = new Map<string, number[]>();
export function allowReport(sender: string, now = Date.now()): boolean {
  const list = (hits.get(sender) ?? []).filter((t) => now - t < 10 * 60_000);
  if (list.length >= 8) {
    hits.set(sender, list);
    return false;
  }
  list.push(now);
  hits.set(sender, list);
  return true;
}

export async function saveReport(r: Omit<StoredReport, "id" | "receivedAt" | "status">, dir = reportsDir()): Promise<StoredReport> {
  const stored: StoredReport = {
    id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
    receivedAt: new Date().toISOString(),
    status: r.kind === "idea" ? "ask-kal" : "new",
    ...r,
  };
  await mkdir(dir, { recursive: true });
  await appendFile(join(dir, REPORTS_FILE), JSON.stringify(stored) + "\n", { encoding: "utf8", mode: 0o640 });
  return stored;
}
