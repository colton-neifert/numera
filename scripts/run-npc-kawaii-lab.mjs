import { chromium } from "playwright";
import { mkdirSync } from "fs";

const out = process.argv[2] || "screenshots/run-npc-kawaii";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 400)));

async function shot(url, file, wait = 2800) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.waitForSelector("canvas", { timeout: 30000 });
      await page.waitForTimeout(wait);
      const path = `${out}/${file}`;
      await page.screenshot({ path, type: "jpeg", quality: 92 });
      console.log("wrote", file, "attempt", attempt);
      return;
    } catch (err) {
      console.log("retry", file, String(err).slice(0, 200));
      await page.waitForTimeout(1500);
    }
  }
  throw new Error("failed " + file);
}

const base = "http://127.0.0.1:8080/charlab?island=0&mood=happy";

await shot(`${base}&who=village&cam=village&t=${Date.now()}`, "lineup.jpg", 4500);
await shot(`${base}&who=village&cam=villageclose&t=${Date.now()}`, "lineup-close.jpg", 4000);
await shot(`${base}&who=village&cam=villagefaces&t=${Date.now()}`, "lineup-faces.jpg", 4000);

// Left / right of the front row.
await shot(`${base}&who=village&cam=custom&p=-8,1.9,-7.2&t=-6,1.15,0.4&fov=34&t2=${Date.now()}`, "lineup-left.jpg", 3500);
await shot(`${base}&who=village&cam=custom&p=8,1.9,-7.2&t=6,1.15,0.4&fov=34&t2=${Date.now()}`, "lineup-right.jpg", 3500);

const ELDERS = "nana,gran,silo,odd,orrin,tuck,pell,moss";
await shot(`${base}&who=village&ids=${ELDERS}&cols=8&gap=1.9&cam=custom&p=0,1.6,-6.6&t=0,1.15,0&fov=32&t2=${Date.now()}`, "elders.jpg", 3500);
await shot(`${base}&who=village&ids=${ELDERS}&cols=8&gap=1.9&cam=custom&p=0,1.4,-4.2&t=0,1.2,0&fov=30&t2=${Date.now()}`, "elders-close.jpg", 3500);

const KIDS = "pip,tallow,bram,sela,oak2,oak3,nima";
await shot(`${base}&who=village&ids=${KIDS}&cols=7&gap=1.5&cam=custom&p=0,1.25,-5.2&t=0,0.9,0&fov=30&t2=${Date.now()}`, "kids.jpg", 3500);

const FEATURED = "juniper,mossbeard,mira,pip,nana,odd,hal,shopkeep,lila,kettle";
await shot(`${base}&who=village&ids=${FEATURED}&cols=10&gap=1.7&cam=custom&p=0,1.55,-6.4&t=0,1.15,0&fov=32&t2=${Date.now()}`, "featured.jpg", 3500);
await shot(`${base}&who=village&ids=${FEATURED}&cols=10&gap=1.7&cam=custom&p=-3.4,1.45,-3.8&t=-1,1.15,0&fov=30&t2=${Date.now()}`, "featured-34.jpg", 3500);

const portraits = [
  ["juniper", "0,1.55,-1.25", "0,1.42,0", 26],
  ["mossbeard", "0,1.95,-1.7", "0,1.72,0", 26],
  ["mira", "0,1.58,-1.25", "0,1.45,0", 26],
  ["pip", "0,1.28,-1.15", "0,1.15,0", 26],
  ["nana", "0,1.42,-1.25", "0,1.28,0", 26],
  ["odd", "0,1.45,-1.25", "0,1.32,0", 26],
  ["hal", "0,1.7,-1.35", "0,1.55,0", 26],
  ["shopkeep", "0,1.55,-1.25", "0,1.42,0", 26],
  ["lila", "0,1.55,-1.25", "0,1.42,0", 26],
  ["kettle", "0,1.55,-1.25", "0,1.42,0", 26],
  ["tallow", "0,1.28,-1.15", "0,1.15,0", 26],
  ["gran", "0,1.45,-1.25", "0,1.32,0", 26],
];
for (const [id, p, t, fov] of portraits) {
  await shot(`${base}&who=npc&npc=${id}&cam=custom&p=${p}&t=${t}&fov=${fov}&x=${Date.now()}`, `lab-${id}-face.jpg`, 2800);
}
// Three-quarter bodies
const bodies = [
  ["juniper", "-2.2,1.25,-3.4", "0,0.95,0"],
  ["mossbeard", "-2.5,1.55,-4.0", "0,1.2,0"],
  ["mira", "-2.2,1.25,-3.4", "0,0.95,0"],
  ["pip", "-2.0,1.05,-3.1", "0,0.8,0"],
  ["nana", "-2.2,1.2,-3.4", "0,0.9,0"],
];
for (const [id, p, t] of bodies) {
  await shot(`${base}&who=npc&npc=${id}&cam=custom&p=${p}&t=${t}&fov=30&x=${Date.now()}`, `lab-${id}-three.jpg`, 2600);
}

await browser.close();
console.log("done", out);
