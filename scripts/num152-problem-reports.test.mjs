// NUM-152 (Kal, Dec 22): Settings problem reports are stored durably on the game server disk.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";

const root = new URL("../", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");

async function loadStore() {
  const src = read("src/lib/problemReports.ts");
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
}

test("reports are appended to a file outside the release folders and survive re-reads", async () => {
  const m = await loadStore();
  const dir = mkdtempSync(join(tmpdir(), "num152-"));
  const a = m.normalizeReport({ message: "My hand sticks out", kind: "problem", version: "abc", place: "Village", x: 1.234, password: "secret", cookie: "x" });
  const b = m.normalizeReport({ message: "Please add a pet dragon", kind: "idea" });
  await m.saveReport(a, dir);
  await m.saveReport(b, dir);
  const lines = readFileSync(join(dir, m.REPORTS_FILE), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(lines.length, 2);
  assert.equal(lines[0].message, "My hand sticks out");
  assert.equal(lines[0].status, "new");
  assert.equal(lines[0].x, 1.2);
  assert.ok(lines[0].receivedAt);
  assert.equal(lines[1].kind, "idea");
  assert.equal(lines[1].status, "ask-kal");
  assert.ok(!("password" in lines[0]) && !("cookie" in lines[0]));
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  delete process.env.NUMERA_REPORTS_DIR;
  assert.equal(m.reportsDir(), "/var/www/numera/reports");
  if (saved === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = saved;
});

test("empty or junk reports are refused, long ones trimmed, flood limited", async () => {
  const m = await loadStore();
  assert.equal(m.normalizeReport({ message: " " }), null);
  assert.equal(m.normalizeReport(null), null);
  assert.equal(m.normalizeReport({ message: "x".repeat(5000) }).message.length, 1000);
  assert.equal(m.normalizeReport({ message: "hello", kind: "weird" }).kind, "problem");
  let ok = 0;
  for (let i = 0; i < 12; i++) if (m.allowReport("t1")) ok++;
  assert.equal(ok, 8);
  const dir = mkdtempSync(join(tmpdir(), "num152-"));
  assert.ok(!existsSync(join(dir, m.REPORTS_FILE)));
});

test("Settings shows the kid-friendly report box and the route is wired", () => {
  const panel = read("src/game/components/SettingsPanel.tsx");
  assert.match(panel, /<ProblemReportBox \/>/);
  const box = read("src/game/components/ProblemReportBox.tsx");
  for (const s of ["Tell us what went wrong", "Something broke", "I have an idea", "Send", "/api/problem-report", "/version.txt", "QUEUE_KEY"]) assert.ok(box.includes(s), s);
  assert.ok(!/heroName|password:/i.test(box.replace(/Please don't write passwords/g, "")), "no names or passwords sent");
  assert.match(read("src/routes/api/problem-report.ts"), /saveReport/);
  assert.match(read("src/routeTree.gen.ts"), /api\/problem-report/);
  assert.match(read("src/game/components/Backpack.tsx"), /tag === "TEXTAREA"/);
});
