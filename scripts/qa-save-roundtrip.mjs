/**
 * Browser round-trip for saves: new game with a custom look → play → save → reload → Continue.
 * Checks the resume position, the custom look, that the finished-game kit is granted once (not refilled
 * on every entry), that a bogus (0,12) meadow place falls back to a safe spawn, that the horse is restored
 * where she was left (or her paddock when that spot is wet), and that the title screen never autosaves.
 *
 * Usage: node scripts/qa-save-roundtrip.mjs   (dev server on 127.0.0.1:8080)
 */
import { chromium } from "playwright";

const BASE = process.env.NUMERA_URL || "http://127.0.0.1:8080/";
const LOOK = { hair: "#1a1410", eyeShape: "sharp", hairStyle: "lowpony", tunic: "#2f8aa0", pants: "#5a3a22" };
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
    return { horseLeft: l.horseLeft, horseX: l.horseX, horseZ: l.horseZ, x: +l.x.toFixed(2), z: +l.z.toFixed(2), world: s.currentWorld, look: s.heroLook, gender: s.heroGender, kitGiven: s.kitGiven, coins: s.coins, arrows: s.arrows, hasSword: s.hasSword, place: l.place };
  });

await open();
await page.evaluate(() => { localStorage.clear(); localStorage.setItem("numera.kit", "1"); }); // Run 149: the test kit is opt-in per device now
await open();
await page.evaluate((look) => window.__gameTest.newGame("Ada", "boy", look), LOOK);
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

// Back at the saved spot, leave the horse nearby, save again, then reload and Continue.
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.warpTo = { x: 60, z: -30 };
  l.horseLeft = { x: 63, z: -27 };
  l.horseX = 63;
  l.horseZ = -27;
});
await page.waitForTimeout(2500);
await page.evaluate(() => window.__gameTest.save());
await open();
// Sitting on the title screen must never write into the slot, even when the store changes or the tab hides.
const slotBefore = await page.evaluate(() => localStorage.getItem("numera-files-v2"));
await page.evaluate(() => {
  window.__gameTest.set({ coins: 4242, arrows: 1 });
  window.dispatchEvent(new Event("pagehide"));
  document.dispatchEvent(new Event("visibilitychange"));
});
await page.waitForTimeout(1500);
const slotAfter = await page.evaluate(() => localStorage.getItem("numera-files-v2"));
check("title screen does not autosave into the active slot", slotBefore === slotAfter);
await page.evaluate(() => window.__gameTest.resume(0));
await inWorld();
await page.waitForTimeout(2000);
const cont = await snap();
check("continue restores the position", cont.world === "meadow" && Math.hypot(cont.x - 60, cont.z + 30) < 1.5, { world: cont.world, x: cont.x, z: cont.z });
check("continue restores the custom look", cont.gender === "boy" && Object.entries(LOOK).every(([k, v]) => cont.look[k] === v), cont.look);
check(
  "continue puts the horse back where she was left",
  cont.horseLeft && Math.hypot(cont.horseLeft.x - 63, cont.horseLeft.z + 27) < 0.01 && Math.hypot(cont.horseX - 63, cont.horseZ + 27) < 5,
  { horseLeft: cont.horseLeft, horseX: cont.horseX, horseZ: cont.horseZ },
);
check("continue keeps spent rupees/arrows (kit not re-granted)", cont.coins === 123 && cont.arrows === 7 && cont.kitGiven === true, { coins: cont.coins, arrows: cont.arrows });

// A save carrying the untouched live default (0,12) must not spawn there. Write it after the reload
// (leaving the page flushes an autosave with the real position).
await open();
await page.evaluate(() => {
  const slots = JSON.parse(localStorage.getItem("numera-files-v2"));
  slots[0].data.place = { world: "meadow", x: 0, z: 12, house: null };
  // ...and a horse spot out in the moat: she must go home to the paddock instead.
  slots[0].data.horse = { x: 26, z: 96 };
  localStorage.setItem("numera-files-v2", JSON.stringify(slots));
  window.__gameTest.resume(0);
});
await inWorld();
await page.waitForTimeout(2000);
const bogus = await snap();
check("a wet horse spot falls back to the paddock", bogus.horseLeft === null, { horseLeft: bogus.horseLeft, horseX: bogus.horseX, horseZ: bogus.horseZ });
check("bogus (0,12) place falls back to a safe spawn", Math.hypot(bogus.x, bogus.z - 12) > 3 && Math.hypot(bogus.x - 60, bogus.z + 30) > 3 && bogus.world === "meadow", { x: bogus.x, z: bogus.z });

await browser.close();
log(fails.length ? `RESULT FAIL ${fails.join(", ")}` : "RESULT ok");
process.exit(fails.length ? 1 : 0);
