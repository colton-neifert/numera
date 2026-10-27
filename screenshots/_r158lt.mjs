// Run 158: live-site probe (errors, failed requests, body text). node screenshots/_r158lt.mjs [url]
import { chromium } from "playwright";
const url = process.argv[2] ?? "https://numera.hppth.com/";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on("console", (m) => console.log("CONSOLE", m.type(), m.text().slice(0, 200)));
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
p.on("requestfailed", (r) => console.log("FAILED", r.url().slice(0, 120), r.failure()?.errorText));
p.on("response", (r) => { if (r.status() >= 400) console.log("HTTP", r.status(), r.url().slice(0, 120)); });
await p.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
await p.waitForFunction(() => document.body.innerText.includes("TAP"), null, { timeout: 150000 }).catch(() => console.log("no TAP"));
await p.waitForTimeout(3000);
console.log("TEXT", JSON.stringify((await p.evaluate(() => document.body.innerText)).slice(0, 300)));
console.log("HTML", (await p.evaluate(() => document.body.innerHTML)).slice(0, 700));
await p.screenshot({ path: "/tmp/lt.png" });
const clicks = (process.argv[3] ?? "").split("|").filter(Boolean);
for (const [i, c] of clicks.entries()) {
  if (c === "TAPSCREEN") await p.mouse.click(640, 400);
  else await p.getByText(c, { exact: false }).first().click({ timeout: 15000 }).catch((e) => console.log("noclick", c));
  await p.waitForTimeout(+(process.env.STEPWAIT ?? 12000));
  console.log("STEP", c, JSON.stringify((await p.evaluate(() => document.body.innerText)).slice(0, 300)));
  console.log("BUTTONS", await p.evaluate(() => [...document.querySelectorAll("button")].map((b) => b.innerText.trim()).filter(Boolean).slice(0, 25).join(" | ")));
  await p.screenshot({ path: `/tmp/lt${i}.png` });
}
await b.close();
