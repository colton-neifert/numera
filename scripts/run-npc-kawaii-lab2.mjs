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
async function shot(url, file, wait = 3000) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("canvas", { timeout: 30000 });
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${file}`, type: "jpeg", quality: 92 });
  console.log("wrote", file);
}
const base = "http://127.0.0.1:8080/charlab?island=0&mood=happy";
await shot(`${base}&who=village&cam=village&x=${Date.now()}`, "lineup.jpg", 4500);
await shot(`${base}&who=village&cam=villageclose&x=${Date.now()}`, "lineup-close.jpg", 4000);
await shot(`${base}&who=village&cam=custom&p=0,1.85,-7.4&t=0,1.2,0.6&fov=34&x=${Date.now()}`, "lineup-faces.jpg", 4000);
await shot(`${base}&who=village&cam=custom&p=-7.5,1.85,-8&t=-5,1.15,0.4&fov=34&x=${Date.now()}`, "lineup-left.jpg", 3500);
await shot(`${base}&who=village&cam=custom&p=7.5,1.85,-8&t=5,1.15,0.4&fov=34&x=${Date.now()}`, "lineup-right.jpg", 3500);

const ELDERS = "nana,gran,silo,odd,orrin,tuck,pell,moss";
await shot(`${base}&who=village&ids=${ELDERS}&cols=8&gap=1.9&cam=custom&p=0,1.7,-8.5&t=0,1.15,0&fov=32&x=${Date.now()}`, "elders.jpg", 3500);
await shot(`${base}&who=village&ids=${ELDERS}&cols=8&gap=1.9&cam=custom&p=0,1.55,-6.2&t=0,1.15,0&fov=32&x=${Date.now()}`, "elders-close.jpg", 3500);

const KIDS = "pip,tallow,bram,sela,oak2,oak3,nima";
await shot(`${base}&who=village&ids=${KIDS}&cols=7&gap=1.55&cam=custom&p=0,1.35,-8.2&t=0,0.9,0&fov=32&x=${Date.now()}`, "kids.jpg", 3500);

const FEATURED = "juniper,mossbeard,mira,pip,nana,odd,hal,shopkeep,lila,kettle";
await shot(`${base}&who=village&ids=${FEATURED}&cols=10&gap=1.75&cam=custom&p=0,1.65,-8&t=0,1.15,0&fov=32&x=${Date.now()}`, "featured.jpg", 3500);
await shot(`${base}&who=village&ids=${FEATURED}&cols=10&gap=1.75&cam=custom&p=-4.2,1.5,-5.2&t=-1.2,1.15,0&fov=30&x=${Date.now()}`, "featured-34.jpg", 3500);

await shot(`${base}&who=npc&npc=juniper&cam=custom&p=0,1.52,-1.45&t=0,1.38,0&fov=26&x=${Date.now()}`, "lab-juniper-face.jpg");
await shot(`${base}&who=npc&npc=juniper&cam=custom&p=-2.2,1.25,-3.4&t=0,0.95,0&fov=30&x=${Date.now()}`, "lab-juniper-three.jpg");
await shot(`${base}&who=npc&npc=mossbeard&cam=custom&p=0,1.82,-2.15&t=0,1.52,0&fov=28&x=${Date.now()}`, "lab-mossbeard-face.jpg");
await shot(`${base}&who=npc&npc=mossbeard&cam=custom&p=-2.6,1.55,-4.2&t=0,1.2,0&fov=30&x=${Date.now()}`, "lab-mossbeard-three.jpg");
await shot(`${base}&who=npc&npc=mira&cam=custom&p=0,1.52,-1.45&t=0,1.38,0&fov=26&x=${Date.now()}`, "lab-mira-face.jpg");
await shot(`${base}&who=npc&npc=mira&cam=custom&p=-2.2,1.25,-3.4&t=0,0.95,0&fov=30&x=${Date.now()}`, "lab-mira-three.jpg");
await shot(`${base}&who=npc&npc=pip&cam=custom&p=0,1.12,-1.4&t=0,0.98,0&fov=26&x=${Date.now()}`, "lab-pip-face.jpg");
await shot(`${base}&who=npc&npc=pip&cam=custom&p=-2.0,1.05,-3.2&t=0,0.8,0&fov=30&x=${Date.now()}`, "lab-pip-three.jpg");
await shot(`${base}&who=npc&npc=nana&cam=custom&p=0,1.38,-1.45&t=0,1.22,0&fov=26&x=${Date.now()}`, "lab-nana-face.jpg");
await shot(`${base}&who=npc&npc=odd&cam=custom&p=0,1.42,-1.45&t=0,1.28,0&fov=26&x=${Date.now()}`, "lab-odd-face.jpg");
await shot(`${base}&who=npc&npc=hal&cam=custom&p=0,1.65,-1.55&t=0,1.48,0&fov=26&x=${Date.now()}`, "lab-hal-face.jpg");
await shot(`${base}&who=npc&npc=shopkeep&cam=custom&p=0,1.52,-1.45&t=0,1.38,0&fov=26&x=${Date.now()}`, "lab-shopkeep-face.jpg");
await shot(`${base}&who=npc&npc=lila&cam=custom&p=0,1.52,-1.45&t=0,1.38,0&fov=26&x=${Date.now()}`, "lab-lila-face.jpg");
await shot(`${base}&who=npc&npc=kettle&cam=custom&p=0,1.52,-1.45&t=0,1.38,0&fov=26&x=${Date.now()}`, "lab-kettle-face.jpg");
await shot(`${base}&who=npc&npc=tallow&cam=custom&p=0,1.12,-1.4&t=0,0.98,0&fov=26&x=${Date.now()}`, "lab-tallow-face.jpg");
await shot(`${base}&who=npc&npc=gran&cam=custom&p=0,1.42,-1.45&t=0,1.28,0&fov=26&x=${Date.now()}`, "lab-gran-face.jpg");
await browser.close();
console.log("done");
