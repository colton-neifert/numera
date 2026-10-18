// Run 118: console check on a fresh page: errors and React warnings (deps array size) at spawn, the hush, the Sun Ring.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("high", { width: 480, height: 360 });
const msgs = [];
page.on("console", (m) => { const t = m.text(); if (m.type() === "error" || m.type() === "warning") msgs.push(m.type() + " " + t.slice(0, 220)); });
page.on("pageerror", (e) => msgs.push("pageerror " + String(e).slice(0, 220)));
for (const [x, z] of [[-20, -100], [-190, -236], [150, 92], [-70, 132], [52, 140]]) {
  await L(([x, z]) => { const l = window.__gameTest.live(); l.god = true; l.x = x; l.z = z; l.speed = 0; }, [x, z]);
  await page.waitForTimeout(6000);
}
console.log(JSON.stringify([...new Set(msgs)], null, 1));
await browser.close();
