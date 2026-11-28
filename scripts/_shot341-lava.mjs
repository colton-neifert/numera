// Run 341 wide lava QA: river network overview views (hero + camera held, page screenshots).
import { boot, hold, release, snap } from "./_qa340.mjs";
const out = "screenshots/run341/lava";
const V = { x: -900, z: 870 };
const { browser, page } = await boot(process.env.Q || "low");
const views = {
  "rivers-south": { x: V.x + 60, y: 430, z: V.z - 560, lx: V.x - 20, ly: 60, lz: V.z - 60 },
  "rivers-east": { x: V.x + 560, y: 340, z: V.z - 100, lx: V.x - 40, ly: 50, lz: V.z - 60 },
  "rivers-high": { x: V.x + 30, y: 640, z: V.z - 150, lx: V.x, ly: 0, lz: V.z - 10 },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(views);
for (const k of names) {
  const c = views[k];
  await hold(page, { x: V.x + 160, z: V.z - 130, heroY: "g+0", cam: c });
  await page.waitForTimeout(9000);
  await snap(page, `${out}/${k}.png`);
  await release(page);
}
await browser.close();
