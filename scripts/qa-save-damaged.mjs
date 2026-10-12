/**
 * Browser probe for damaged saves: for each bad file (garbage text, a non-array, a slot with no data, a slot from
 * an old build missing most fields) the page must boot to the title without a page error, loading that slot must
 * not throw, and the game must start. Garbage is copied to `numera-files-v2-damaged` before anything overwrites it.
 *
 * Usage: node scripts/qa-save-damaged.mjs   (dev server on 127.0.0.1:8080)
 */
import { chromium } from "playwright";
const BASE = process.env.NUMERA_URL || "http://127.0.0.1:8080/";
const KEY = "numera-files-v2";
const fails = [];
const check = (name, ok, info) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${info ? " " + JSON.stringify(info) : ""}`);
  if (!ok) fails.push(name);
};
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const CASES = {
  garbage: "{this is not json",
  object: JSON.stringify({ slots: 3 }),
  noData: JSON.stringify([{ empty: false }, null, { empty: true }]),
  oldBuild: JSON.stringify([{ empty: false, name: "Old", data: { heroName: "Old", hp: 6, coins: 12 } }, { empty: true }, { empty: true }]),
};
for (const [name, raw] of Object.entries(CASES)) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 600 } });
  await ctx.addInitScript(([k, v]) => {
    if (!sessionStorage.getItem("__seeded")) {
      localStorage.clear();
      localStorage.setItem(k, v);
      sessionStorage.setItem("__seeded", "1");
    }
  }, [KEY, raw]);
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(BASE + "?gfx=low", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(500);
  const skip = page.getByRole("button", { name: /skip/i }).first();
  if (await skip.count()) await skip.click({ force: true }).catch(() => {});
  const ready = await page.waitForFunction(() => Boolean(window.__gameTest?.resume), null, { timeout: 60000 }).then(() => true).catch(() => false);
  check(`${name}: page boots`, ready && errs.length === 0, { errs: errs.slice(0, 2) });
  const r = await page.evaluate(() => {
    try {
      window.__gameTest.resume(0);
      const s = window.__gameTest.store();
      return { ok: true, hp: s.hp, name: s.heroName, coins: s.coins, gems: s.gems, songs: Array.isArray(s.songs) };
    } catch (e) {
      return { ok: false, err: String(e) };
    }
  }).catch((e) => ({ ok: false, err: String(e) }));
  check(`${name}: loading slot 1 does not throw and fills defaults`, r.ok && r.songs && r.gems && typeof r.coins === "number", r);
  if (name === "oldBuild") check("oldBuild: keeps what the old file had", r.name === "Old" && r.coins === 12, r);
  if (name === "garbage") {
    const kept = await page.evaluate((k) => localStorage.getItem(k + "-damaged"), KEY);
    check("garbage: unreadable file kept aside as -damaged", kept === "{this is not json", { kept });
  }
  await page.waitForTimeout(500);
  check(`${name}: no page errors after load`, errs.length === 0, { errs: errs.slice(0, 2) });
  await ctx.close();
}
await browser.close();
console.log(fails.length ? `RESULT FAIL ${fails.length}` : "RESULT ok");
process.exit(fails.length ? 1 : 0);
