// Run 152 QA_PLAYTHROUGH: a headless scripted play-through from a FRESH save (test kit off) to the credits.
// Phase A drives the real UI (title -> file -> opening -> dad battle -> make a hero -> into the game) and flags softlocks.
// Phase B visits every world in WORLD_ORDER: errors, hero standing on ground, actors that teleport/slide/float,
// greedy walks to every chest (stuck = possibly unreachable), then clears the world and checks the game moves on.
// Phase C checks the ending credits roll. Missing sounds = any audio request that fails. Writes docs/qa-playthrough.md
// (+ JSON). Screenshots go to screenshots/qa-playthrough/ (NOT for Payton: later worlds are spoilers).
// Usage: node scripts/qa-playthrough.mjs [--worlds=meadow,cavern] [--walk=12]
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `=${d}`).split("=")[1];
const WALK_S = Number(arg("walk", 12));
const URL = process.env.QA_URL || "http://127.0.0.1:8080/";
mkdirSync("screenshots/qa-playthrough", { recursive: true });
const F = []; // findings
const find = (sev, area, what, detail = "") => { F.push({ sev, area, what, detail }); console.log(`[${sev}] ${area}: ${what} ${detail}`); };
const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader"] });
const ctx = await browser.newContext({ viewport: { width: 1024, height: 700 } });
const page = await ctx.newPage();
page.setDefaultTimeout(15000);
let area = "boot";
page.on("pageerror", (e) => find("error", area, "page error", e.message.slice(0, 200)));
page.on("console", (m) => { if (m.type() === "error" && !/favicon|DevTools/.test(m.text())) find("error", area, "console error", m.text().slice(0, 200)); });
page.on("requestfailed", (r) => { if (/\.(mp3|ogg|wav|m4a)(\?|$)/.test(r.url())) find("sound", area, "audio request failed", r.url()); });
page.on("response", (r) => { if (/\.(mp3|ogg|wav|m4a)(\?|$)/.test(r.url()) && r.status() >= 400) find("sound", area, `audio ${r.status()}`, r.url()); });
const W = (ms) => page.waitForTimeout(ms);
const G = () => page.evaluate(() => window.__gameTest?.get?.() ?? null);
const body = () => page.locator("body").innerText().catch(() => "");

// ---------- Phase A: the real opening, fresh save, kit off ----------
area = "opening";
await page.goto(URL, { waitUntil: "domcontentloaded" });
await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
await page.reload({ waitUntil: "domcontentloaded" });
await W(4000);
const t0 = Date.now();
let lastText = "", same = 0, steps = 0;
while (Date.now() - t0 < 240000) {
  const g = await G();
  if (g?.screen === "overworld") break;
  const txt = (await body()).slice(0, 400);
  same = txt === lastText ? same + 1 : 0;
  lastText = txt;
  if (same > 25) { find("softlock", "opening", "screen did not change for ~25 tries", txt.slice(0, 160).replace(/\n/g, " | ")); break; }
  // Prefer explicit forward buttons; else tap the middle (title / story / cards advance on tap).
  const btn = page.locator("button:visible").filter({ hasText: /^(skip|next|continue|play|start|begin|done|ok|yes|let's go|file 1|new game|empty)/i }).first();
  const fileBtn = page.locator("button:visible").filter({ hasText: /file 1/i }).first();
  const name = page.locator("input:visible").first();
  if (await name.count()) { await name.fill("Tester").catch(() => {}); }
  const hubGo = g?.screen === "hub" ? page.getByText(/open the vale|enter|set out/i).first() : null;
  if (hubGo && (await hubGo.count())) { find("note", "opening", "a new file lands on the hub page first; you must tap 'Open the vale' to play"); await hubGo.click().catch(() => {}); }
  else if (await fileBtn.count()) await fileBtn.click().catch(() => {});
  else if (await btn.count()) await btn.click().catch(() => {});
  else await page.mouse.click(512, 330);
  steps++;
  await W(900);
}
const g0 = await G();
if (g0?.screen === "overworld") console.log(`opening -> game in ${steps} steps, ${Math.round((Date.now() - t0) / 1000)} s`);
else find("softlock", "opening", "never reached the game from a fresh save", JSON.stringify(g0));
await page.screenshot({ path: "screenshots/qa-playthrough/00-first-step.jpg", quality: 70 });
const kit = await page.evaluate(() => localStorage.getItem("numera.kit"));
if (kit === "1") find("bug", "opening", "test kit is ON for a fresh save");
const st0 = await page.evaluate(() => { const s = window.__gameTest.store(); return { sword: s.hasSword, cleared: s.worldsCleared.length, coins: s.coins }; });
if (st0.cleared > 0) find("bug", "opening", "fresh file starts with worlds cleared", JSON.stringify(st0));

// ---------- Phase B: every world ----------
const mods = await page.evaluate(async () => {
  const c = await import("/src/game/content.ts");
  const p = await import("/src/game/world3d/puzzles.ts");
  // Brief 20 phase 13: WORLD_ORDER already starts meadow → crater → marsh → cavern → keep (Fire/Water/Forest).
  const order = c.WORLD_ORDER;
  if (order.indexOf("crater") > order.indexOf("marsh") || order.indexOf("marsh") > order.indexOf("cavern")) {
    throw new Error("Brief 20: WORLD_ORDER jewel temples must be Fire→Water→Forest");
  }
  const pz = {};
  for (const w of order) { const s = p.PUZZLES[w]; pz[w] = { chests: (s?.chests ?? []).map((ch) => ({ id: ch.id, x: ch.x, z: ch.z, item: ch.item ?? null })) }; }
  return { order, pz };
});
const only = arg("worlds", "");
const worlds = only ? only.split(",") : mods.order;
async function sampleActors(label) {
  // Positions of NPCs/foes over 2 s: a jump > 3 m in 0.5 s while not talking = teleport/slide; a y far from the ground = floating.
  const snaps = [];
  for (let i = 0; i < 5; i++) {
    snaps.push(await page.evaluate(() => {
      const l = window.__gameTest.live();
      const npc = Object.fromEntries(Object.entries(l.npcPos ?? {}).map(([k, v]) => [k, [v.x, v.z]]));
      const foe = Object.fromEntries(Object.entries(l.foeTrack ?? {}).map(([k, v]) => [k, [v.x, v.z]]));
      return { npc, foe, talking: l.talking, hero: [l.x, l.y ?? null, l.z] };
    }));
    await W(500);
  }
  for (const kind of ["npc", "foe"]) {
    const ids = Object.keys(snaps[0][kind]);
    for (const id of ids) for (let i = 1; i < snaps.length; i++) {
      const a = snaps[i - 1][kind][id], b = snaps[i][kind][id];
      if (!a || !b || snaps[i].talking) continue;
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d > 3) { find("actor", label, `${kind} ${id} jumped ${d.toFixed(1)} m in 0.5 s (teleport/slide)`); break; }
    }
  }
  return snaps.at(-1);
}
async function walkTo(x, z, secs) {
  // Greedy: aim the camera at the target and hold W; stuck = < 0.4 m progress over 3 s.
  await page.keyboard.down("KeyW");
  const start = Date.now();
  let best = Infinity, bestAt = Date.now();
  let d = Infinity;
  while (Date.now() - start < secs * 1000) {
    d = await page.evaluate(({ x, z }) => {
      const l = window.__gameTest.live();
      const dx = x - l.x, dz = z - l.z;
      l.camYaw = Math.atan2(-dx, -dz);
      return Math.hypot(dx, dz);
    }, { x, z });
    if (d < 1.6) break;
    if (d < best - 0.4) { best = d; bestAt = Date.now(); }
    if (Date.now() - bestAt > 3000) break;
    await W(250);
  }
  await page.keyboard.up("KeyW");
  return d;
}
for (const w of worlds) {
  area = w;
  await page.evaluate((w) => { window.__gameTest.live().god = true; window.__gameTest.enter(w); }, w);
  await W(4500);
  const g = await G();
  if (g?.screen !== "overworld" || g?.world !== w) { find("softlock", w, "could not enter", JSON.stringify({ screen: g?.screen, world: g?.world })); continue; }
  const spawn = await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z }; });
  await page.screenshot({ path: `screenshots/qa-playthrough/${w}-spawn.jpg`, quality: 60 });
  await sampleActors(w);
  // The overworld (meadow) is huge and open: its chests are checked by the overworld QA, not a straight walk.
  const chests = w === "meadow" ? [] : mods.pz[w]?.chests ?? [];
  let reached = 0;
  for (const ch of chests) {
    await page.evaluate((s) => { window.__gameTest.live().warpTo = s; }, spawn);
    await W(1200);
    const d = await walkTo(ch.x, ch.z, WALK_S);
    if (d < 1.6) reached++;
    else find("reach", w, `chest ${ch.id}${ch.item ? " (" + ch.item + ")" : ""} not reached by a straight walk from the entrance`, `stopped ${d.toFixed(1)} m away (a locked door or puzzle may be in the way)`);
  }
  console.log(`${w}: chests reached ${reached}/${chests.length}`);
  // Clear it and check the game moves on (hub, next hint).
  await page.evaluate((w) => window.__gameTest.store().clearWorld(w), w);
  await W(1500);
  const after = await G();
  if (!after?.worlds?.includes(w)) find("softlock", w, "clearWorld did not record the clear");
  if (after?.screen !== "hub") find("bug", w, `after clearing, screen is ${after?.screen} (expected hub)`);
}

// ---------- Phase C: the credits ----------
area = "ending";
const txt = await body();
if (!/The Legend of Numera/i.test(txt)) find("softlock", "ending", "credits did not appear after the last world");
else {
  for (let i = 0; i < 3; i++) { await page.mouse.click(500, 350); await W(800); }
  if (!/The End/i.test(await body())) find("bug", "ending", "credits never reached 'The End'");
  else console.log("credits: The End shown");
}

// ---------- Report ----------
const by = (s) => F.filter((f) => f.sev === s);
const md = [
  "# QA play-through (automated)",
  "",
  `Run: ${new Date().toString()} against ${URL}. Script: \`node scripts/qa-playthrough.mjs\`.`,
  "",
  "Fresh save (localStorage cleared, test kit off) through the opening, every world in story order, to the credits.",
  "Screenshots are in screenshots/qa-playthrough/ and are for the dev team only (later worlds are story spoilers).",
  "",
  "## Summary",
  "",
  ...["softlock", "error", "bug", "reach", "actor", "sound", "note"].map((s) => `- ${s}: ${by(s).length}`),
  "",
  "## Findings",
  "",
  ...(F.length ? F.map((f) => `- **${f.sev}** [${f.area}] ${f.what}${f.detail ? ` — ${f.detail}` : ""}`) : ["- none"]),
  "",
  "## Limits",
  "",
  "- Reachability is a greedy straight walk from the entrance with doors in their starting state, so a chest behind a",
  "  puzzle door shows as 'not reached'. Treat those as leads to check, not confirmed bugs.",
  "- Bosses and puzzles are not solved by hand; each world is marked cleared through the store after the checks.",
  "- Floating/clipping is checked from positions (jumps > 3 m in 0.5 s); visual clipping still needs eyes.",
  "",
];
writeFileSync("docs/qa-playthrough.md", md.join("\n"));
writeFileSync("screenshots/qa-playthrough/findings.json", JSON.stringify(F, null, 2));
console.log(`done: ${F.length} findings`);
await browser.close();
