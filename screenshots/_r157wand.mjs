// Run 157 WAND_COMMANDS: type commands in the Wand box and check each did its thing.
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/?wand=1`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
const D = "screenshots/run157/wand";
await page.getByRole("button", { name: "Payton's Wand" }).click();
await page.waitForTimeout(400);
const box = page.getByRole("textbox", { name: "Wand command" });
const cmds = ["take me to the haunted house", "go to jail", "sled hill", "castle", "give 10 bombs", "give 100 coins", "heal", "make it night", "horse", "go to the marsh realm", "oakstead", "fly to the moon", "go to the shrne"];
let i = 0;
for (const c of cmds) {
  await box.fill(c);
  await box.press("Enter");
  await page.waitForTimeout(c.includes("realm") ? 2500 : 1800);
  const st = await L(() => { const l = window.__gameTest.live(); const s = window.__gameTest.store(); return { x: Math.round(l.x), z: Math.round(l.z), w: s.currentWorld, bombs: s.bombs, coins: s.coins, day: +l.day.toFixed(2) }; });
  const msg = await page.locator('[aria-live="polite"]').first().innerText().catch(() => "?");
  console.log(JSON.stringify(c), "->", msg.replace(/\n/g, " | "), JSON.stringify(st));
  if (["take me to the haunted house", "go to jail", "fly to the moon", "go to the shrne"].includes(c)) await page.screenshot({ path: `${D}/${i++}-${c.replace(/\W+/g, "-")}.png` });
}
await browser.close();
