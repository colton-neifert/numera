// Run 157 VILLAGE_SHRINK audit: aerial + street views of Oakstead, and a function check: every meadow house door is
// reachable on foot from the spawn and gives its Enter prompt; every NPC stands somewhere walkable.
// usage: node _r157village.mjs <tag>
import { chromium } from "playwright";
import fs from "fs";
const tag = process.argv[2] ?? "before";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
const D = "screenshots/run157/village";
const spawn = await L(() => { const l = window.__gameTest.live(); return [l.x, l.z]; });
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 3, z: -92 }; }); await page.waitForTimeout(2000); }
await page.waitForTimeout(4000);
const views = [
  ["top", { x: 0, y: 150, z: -60, lx: 0, ly: 0, lz: -112 }],
  ["south", { x: 10, y: 45, z: -205, lx: 0, ly: 4, lz: -110 }],
  ["north", { x: -8, y: 40, z: -20, lx: 0, ly: 4, lz: -110 }],
  ["street", { x: 14, y: 12, z: -70, lx: -4, ly: 5, lz: -112 }],
  ["street2", { x: 2, y: 11, z: -78, lx: -4, ly: 4, lz: -110 }],
];
for (const [n, c] of views) {
  await L((c) => { window.__gameTest.live().shotCam = c; }, c);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${D}/${tag}-${n}.png` });
}
await L(() => { window.__gameTest.live().shotCam = null; });
const res = await L(async () => {
  const H = await import("/src/game/world3d/house.tsx");
  const l = window.__gameTest.live();
  const houses = H.HOUSES.filter((h) => h.world === "meadow" && !["yours", "jail", "keep", "shrine"].includes(h.id) && h.kind !== "shrine").map((h) => {
    const { d } = H.houseSize(h);
    return { id: h.id, kind: h.kind, x: h.x, z: h.z, dz: h.kind === "mill" ? 3.45 : d * 0.5 + 0.2 };
  });
  // flood from the spawn street on a 1 m grid
  const S = 1;
  const seen = new Set();
  const key = (x, z) => `${x},${z}`;
  const q = [[3, -92]];
  seen.add(key(3, -92));
  while (q.length) {
    const [x, z] = q.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx * S, nz = z + dz * S;
      if (Math.hypot(nx, nz + 108) > 125 || seen.has(key(nx, nz))) continue;
      const r = window.__collide(x, z, nx, nz);
      if (Math.hypot(r.x - nx, r.z - nz) > 0.4) continue;
      seen.add(key(nx, nz));
      q.push([nx, nz]);
    }
  }
  const near = (x, z) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (seen.has(key(Math.round(x) + a, Math.round(z) + b))) return true; return false; };
  const doors = houses.map((h) => ({ ...h, reach: near(h.x, h.z + h.dz + 1.2) }));
  const npcs = Object.entries(l.npcPos).filter(([, p]) => Math.hypot(p.x, p.z + 108) < 125).map(([id, p]) => ({ id, x: +p.x.toFixed(1), z: +p.z.toFixed(1), reach: near(p.x, p.z) }));
  return { reachN: seen.size, doors, npcs };
});
// door prompts
for (const d of res.doors) {
  // warp (not a raw x/z poke: the prompt only refreshes on a real move) and give it a moment; one retry if stale
  for (let k = 0; k < 2; k++) {
    await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [d.x, d.z + d.dz + 0.5]);
    await page.waitForTimeout(900);
    if ((await L(() => window.__gameTest.live().nearHouse)) === d.id) break;
  }
  d.prompt = await L(() => window.__gameTest.live().nearHouse);
}
fs.writeFileSync(`/tmp/village-${tag}.json`, JSON.stringify(res, null, 1));
console.log("reach", res.reachN, "doors", res.doors.length, "unreach", res.doors.filter((d) => !d.reach).map((d) => d.id).join(","), "noprompt", res.doors.filter((d) => d.prompt !== d.id).map((d) => `${d.id}:${d.prompt}`).join(","));
console.log("npcs", res.npcs.length, "unreach", res.npcs.filter((n) => !n.reach).map((n) => n.id).join(","));
await browser.close();
