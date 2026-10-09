/**
 * Browser round-trip for saves: new game with a custom look → play → save → reload → Continue.
 * Checks the resume position, the custom look, that the finished-game kit is granted once (not refilled
 * on every entry), and that a bogus (0,12) meadow place falls back to a safe spawn.
 *
 * Usage: node scripts/qa-save-roundtrip.mjs   (dev server on 127.0.0.1:8080)
 */
import { chromium } from "playwright";

const BASE = process.env.NUMERA_URL || "http://127.0.0.1:8080/";
const LOOK = { hair: "#1a1410", eyeShape: "sharp", hairStyle: "pony", tunic: "#2f8aa0", pants: "#5a3a22" };
const log = (m) => process.stdout.write(String(m) + "\n");
const fails = [];
const check = (name, ok, info) => {
  log(`${ok ? "ok  " : "FAIL"} ${name}${info ? " " + JSON.stringify(info) : ""}`);
  if (!ok) fails.push(name);
};

const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
page.on("pageerror", (e) => log("PAGE " + e.message));

async function open() {
  await page.goto(BASE + "?gfx=low", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(400);
  const skip = page.getByRole("button", { name: /skip/i }).first();
  if (await skip.count()) await skip.click({ force: true }).catch(() => {});
  await page.waitForFunction(() => Boolean(window.__gameTest?.resume), null, { timeout: 20000 });
}
const inWorld = () =>
  page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 40000 });
const snap = () =>
  page.evaluate(() => {
    const s = window.__gameTest.state();
    const l = window.__gameTest.live();
    return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), world: s.currentWorld, look: s.heroLook, gender: s.heroGender, kitGiven: s.kitGiven, coins: s.coins, arrows: s.arrows, hasSword: s.hasSword, place: l.place };
  });

await open();
await page.evaluate(() => localStorage.clear());
await open();
await page.evaluate((look) => window.__gameTest.newGame("Ada", "girl", look), LOOK);
await inWorld();
await page.waitForTimeout(1500);
const fresh = await snap();
check("new game keeps the creator look", Object.entries(LOOK).every(([k, v]) => fresh.look[k] === v), fresh.look);
check("new game grants the kit once", fresh.kitGiven === true && fresh.hasSword === true, { kitGiven: fresh.kitGiven, coins: fresh.coins });

// Spend some of the kit and move somewhere specific, then save.
await page.evaluate(() => {
  window.__gameTest.set({ coins: 123, arrows: 7 });
  window.__gameTest.live().warpTo = { x: 60, z: -30 };
});
await page.waitForTimeout(2500);
await page.evaluate(() => window.__gameTest.save());
const before = await snap();
check("place recorded at the warp spot", Math.hypot(before.x - 60, before.z + 30) < 1.5, { x: before.x, z: before.z });

// Re-enter the overworld in the same session (e.g. back from a dungeon): kit must not refill.
await page.evaluate(() => window.__gameTest.enter("grave"));
await page.waitForTimeout(2500);
await page.evaluate(() => window.__gameTest.enter("meadow"));
await inWorld();
await page.waitForTimeout(1500);
const reentry = await snap();
check("re-entry does not refill rupees/arrows", reentry.coins === 123 && reentry.arrows === 7, { coins: reentry.coins, arrows: reentry.arrows });

// Back at the saved spot, save again, then reload and Continue.
await page.evaluate(() => {
  window.__gameTest.live().warpTo = { x: 60, z: -30 };
});
await page.waitForTimeout(2500);
await page.evaluate(() => window.__gameTest.save());
await open();
await page.evaluate(() => window.__gameTest.resume(0));
await inWorld();
await page.waitForTimeout(2000);
const cont = await snap();
check("continue restores the position", cont.world === "meadow" && Math.hypot(cont.x - 60, cont.z + 30) < 1.5, { world: cont.world, x: cont.x, z: cont.z });
check("continue restores the custom look", cont.gender === "girl" && Object.entries(LOOK).every(([k, v]) => cont.look[k] === v), cont.look);
check("continue keeps spent rupees/arrows (kit not re-granted)", cont.coins === 123 && cont.arrows === 7 && cont.kitGiven === true, { coins: cont.coins, arrows: cont.arrows });

// A save carrying the untouched live default (0,12) must not spawn there. Write it after the reload
// (leaving the page flushes an autosave with the real position).
await open();
await page.evaluate(() => {
  const slots = JSON.parse(localStorage.getItem("numera-files-v2"));
  slots[0].data.place = { world: "meadow", x: 0, z: 12, house: null };
  localStorage.setItem("numera-files-v2", JSON.stringify(slots));
  window.__gameTest.resume(0);
});
await inWorld();
await page.waitForTimeout(2000);
const bogus = await snap();
check("bogus (0,12) place falls back to a safe spawn", Math.hypot(bogus.x, bogus.z - 12) > 3 && Math.hypot(bogus.x - 60, bogus.z + 30) > 3 && bogus.world === "meadow", { x: bogus.x, z: bogus.z });

await browser.close();
log(fails.length ? `RESULT FAIL ${fails.join(", ")}` : "RESULT ok");
process.exit(fails.length ? 1 : 0);
