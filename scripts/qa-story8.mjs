// Run 259: story-chain QA for the 8-temple main path. For each temple in Payton's order: only the right doors are
// open, the Field door lets you in (walked in for the arch/crack doors; the three special ways in - Mossy Hollow
// roots, pond swirl, Waystone shaft - are entered directly), and the temple's tool chest opens with a real F press
// and grants the tool. Clears are set through the save (bosses are not fought here; see _onyx_real254.mjs).
// node scripts/qa-story8.mjs
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 900, height: 620 } });
const errs = [];
page.on("pageerror", (e) => errs.push("PAGE " + e.message.slice(0, 160)));
page.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.text())) errs.push(m.text().slice(0, 160)); });
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const ORDER = ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"];
const TOOL = { grove: ["gc", "sling"], cavern: ["csling", "bow"], lake: ["lfl", "flippers"], marsh: ["whook", "hook"], crater: ["fc", "bombs"], grave: ["ngg", "goggles"], ridge: null, spire: ["spt", "freeze"] };
const keys = (k) => page.evaluate((k) => window.__controlsTest.setKeys(k), k);
await page.evaluate(() => { const T = window.__gameTest; const g = T.store(); for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen", "wayMet"]) g.setQuest(k, 1); T.set({ hasSword: true, hasShield: true }); T.live().god = true; });
const rows = [];
let bad = 0;
for (let i = 0; i < ORDER.length; i++) {
  const w = ORDER[i];
  const row = { step: i + 1, w };
  await page.evaluate((cl) => window.__gameTest.set({ worldsCleared: cl }), ORDER.slice(0, i));
  if (await page.evaluate(() => window.__gameTest.get().world !== "meadow")) { await page.evaluate(() => window.__gameTest.enter("meadow")); await page.waitForTimeout(7000); }
  row.open = await page.evaluate(async (ORDER) => { const v = await import("/src/game/store.ts"); const g = window.__gameTest.store(); return ORDER.filter((t) => v.worldUnlocked(t, g.worldsCleared, g.gems)); }, ORDER);
  const want = ORDER.slice(0, i + 1);
  row.gateOk = JSON.stringify(row.open) === JSON.stringify(want);
  if (!row.gateOk) bad++;
  // way in
  const mouth = await page.evaluate(async (w) => { const v = await import("/src/game/world3d/village.tsx"); const m = [...v.ARC_MOUTHS, ...v.SECRET_MOUTHS].find((g) => g.world === w); return m ? { x: m.x, z: m.z } : null; }, w);
  if (mouth) {
    await page.evaluate(async (w) => { const v = await import("/src/game/world3d/village.tsx"); const m = [...v.ARC_MOUTHS, ...v.SECRET_MOUTHS].find((g) => g.world === w); const p = v.mouthFront(m, 3.2); const l = window.__gameTest.live(); l.warpTo = { x: p.x, z: p.z }; l.yaw = v.mouthYaw(m) + Math.PI; }, w);
    await page.waitForTimeout(2500);
    let inside = false;
    for (let k = 0; k < 40 && !inside; k++) {
      await page.evaluate(([w, k]) => { const l = window.__gameTest.live(); if (l.roomWarp) return; const t = Math.max(0, 3.2 - k * 0.25); return import("/src/game/world3d/village.tsx").then((v) => { const m = [...v.ARC_MOUTHS, ...v.SECRET_MOUTHS].find((g) => g.world === w); const p = v.mouthFront(m, t); l.x = p.x; l.z = p.z; l.speed = 2.2; }); }, [w, k]);
      await page.waitForTimeout(150);
      inside = await page.evaluate((w) => window.__gameTest.get().world === w, w);
    }
    row.way = inside ? "walked in" : "DOOR DID NOT LET ME IN";
    if (!inside) { bad++; await page.evaluate((w) => window.__gameTest.enter(w), w); }
  } else {
    row.way = "special way in (entered directly)";
    await page.evaluate((w) => window.__gameTest.enter(w), w);
  }
  await page.waitForTimeout(9000);
  row.world = await page.evaluate(() => window.__gameTest.get().world);
  // tool chest
  if (TOOL[w]) {
    const [cid, item] = TOOL[w];
    const ch = await page.evaluate(async ([w, cid]) => { const p = await import("/src/game/world3d/puzzles.ts"); const c = p.PUZZLES[w].chests.find((c) => c.id === cid); return c ? { x: c.x, z: c.z, y: c.y ?? 0 } : null; }, [w, cid]);
    if (!ch) { row.tool = `chest ${cid} MISSING`; bad++; }
    else {
      await page.evaluate((ch) => { const l = window.__gameTest.live(); l.warpTo = { x: ch.x, z: ch.z + 1.3 }; l.yaw = 0; }, ch);
      await page.waitForTimeout(2500);
      const near = await page.evaluate(() => window.__gameTest.live().nearChest);
      await keys(["KeyF"]); await page.waitForTimeout(400); await keys([]); await page.waitForTimeout(1500);
      if (await page.evaluate(() => window.__gameTest.get().quiz)) await page.evaluate(() => window.__gameTest.quiz(true));
      let got = null;
      for (let k = 0; k < 12 && !got; k++) { await page.waitForTimeout(700); got = await page.evaluate(() => window.__gameTest.live().getItem); }
      for (let k = 0; k < 6; k++) { await page.mouse.click(450, 520); await page.waitForTimeout(500); if (!(await page.evaluate(() => window.__gameTest.live().getItem))) break; }
      const owned = await page.evaluate((item) => { const g = window.__gameTest.store(); const q = g.quests || {}; return ({ sling: g.hasSling, bow: g.hasBow, flippers: q.flippers >= 1, hook: q.hook >= 1, bombs: g.hasBombs, goggles: q.goggles >= 1, freeze: q.timeFreezer >= 1 })[item]; }, item);
      row.tool = `${item}: near=${near} got=${got} owned=${owned}`;
      if (!owned) bad++;
    }
  } else row.tool = "no tool chest (Payton's hook comes from Reed Crypt)";
  console.log(JSON.stringify(row));
  rows.push(row);
}
// after all 8: the Far Tower high door must be the only next thing; Pip not found yet
await page.evaluate((cl) => window.__gameTest.set({ worldsCleared: cl }), ORDER);
const end = await page.evaluate(async () => { const tp = await import("/src/game/templePlan.ts"); const g = window.__gameTest.store(); return { all: tp.allTemplesDone(g.worldsCleared), next: tp.nextTemple(g.worldsCleared), foundPip: tp.foundPip(g.quests), hook: (g.quests.hook ?? 0) >= 1 }; });
console.log("after 8", JSON.stringify(end));
console.log("errors", errs.length, JSON.stringify(errs.slice(0, 5)));
console.log("RESULT", bad ? `fail (${bad})` : "ok");
await browser.close();
