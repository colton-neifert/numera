// node screenshots/run137/_getitem.mjs TAG — item-get outside a chest (an NPC gift, a catch): pose + card at iPad 1024x768.
import { boot } from "../run55/_lib.mjs";
const tag = process.argv[2] || "before";
const { browser, page, errors, L } = await boot("low", { width: 1024, height: 768 }, true);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 6, z: -96 }; });
await page.waitForTimeout(12000);
for (const id of (process.env.ITEMS || "bombs,fish").split(",")) {
  // Hold getItem on (the card's 3 s real-time timer clears it before a screenshot finishes on this slow box).
  // Pin getItem on (the card's 3 s real-time timer clears it before a screenshot finishes on this slow box).
  await L((id) => { const l = window.__gameTest.live(); window.__holdGet = id; if (!window.__pinned) { window.__pinned = true; let v = null; Object.defineProperty(l, "getItem", { configurable: true, get: () => window.__holdGet ?? v, set: (x) => { v = x; } }); } }, id);
  await page.waitForTimeout(+(process.env.WAIT || 6000));
  const m = await L(() => { const { scene, camera } = window.__three; const l = window.__gameTest.live(); const V = scene.position.constructor; const f = new V(); camera.getWorldDirection(f); return { camToHero: +Math.hypot(camera.position.x - l.x, camera.position.z - l.z).toFixed(2), getItem: l.getItem, yaw: +l.yaw.toFixed(2), camFacesHero: +(-(Math.sin(l.yaw)) * f.x + -(Math.cos(l.yaw)) * f.z).toFixed(2), card: document.querySelector(".dialog-box")?.innerText.slice(0, 60) ?? null }; });
  console.log(id, JSON.stringify(m));
  await page.screenshot({ path: `screenshots/run139/${tag}-get-${id}.png`, timeout: 120000 }).catch((e) => console.log("shot", e.message.slice(0, 60)));
  await L(() => { window.__holdGet = null; window.__gameTest.live().getItem = null; });
  await page.waitForTimeout(5000);
  console.log(" back", JSON.stringify(await L(() => { const { camera, scene } = window.__three; const l = window.__gameTest.live(); const V = scene.position.constructor; const f = new V(); camera.getWorldDirection(f); return { camFacesHero: +(-(Math.sin(l.yaw)) * f.x + -(Math.cos(l.yaw)) * f.z).toFixed(2), camToHero: +Math.hypot(camera.position.x - l.x, camera.position.z - l.z).toFixed(2) }; })));
}
console.log("errors", JSON.stringify(errors.slice(0, 3)));
await browser.close();
