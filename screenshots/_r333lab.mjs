// Run 333: outfits on the real hero in /charlab (light canvas). OUT, IDS, VIEWS (front,q,side,back), SIZE
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run333/outfits"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const W = +(process.env.W || 640), H = +(process.env.H || 860);
const p = await b.newPage({ viewport: { width: W, height: H } });
p.setDefaultTimeout(300000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text().slice(0, 300)); });
const CAMS = {
  front: "p=0,1.2,-5.0&t=0,0.88,0",
  q: "p=-3.0,1.25,-3.9&t=0,0.88,0",
  side: "p=-5.0,1.2,0&t=0,0.88,0",
  back: "p=0.4,1.3,5.0&t=0,0.88,0",
  headq: "p=-0.9,1.55,-1.2&t=0,1.38,0",
  legs: "p=-1.2,0.55,-1.9&t=0,0.4,0",
};
const views = (process.env.VIEWS || "front,q").split(",");
const open = async (v, id) => {
  await p.goto(`${process.env.URL || "http://127.0.0.1:8080"}/charlab?who=hero&cam=custom&${CAMS[v]}${id && id !== "base" ? "&outfit=" + id : ""}`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => window.__labGame, null, { timeout: 300000 });
  await p.waitForTimeout(+(process.env.BOOT || 4000));
};
await open(views[0], "base");
const ids = (process.env.IDS || "base,iron,fire,jungle,skull,heavy,cliff,snow,royal,sky,desert,suit-water,suit-heat").split(",");
for (const id of ids) {
  if (!(await p.evaluate(() => Boolean(window.__labGame)))) await open(views[0], id);
  await p.evaluate((id) => window.__labGame.setState(id.startsWith("suit-") ? { heroOutfit: "", wearSuit: id.slice(5) } : { heroOutfit: id === "base" ? "" : id, wearSuit: "" }), id);
  for (const v of views) {
    if (!(await p.evaluate(() => Boolean(window.__labGame)))) await open(v, id);
    await p.evaluate((q) => { history.replaceState(null, "", "/charlab?who=hero&cam=custom&" + q); }, CAMS[v]);
    await p.waitForTimeout(+(process.env.WAIT || 1800));
    await p.screenshot({ path: `${OUT}/${id}-${v}.png` });
  }
  console.log("shot", id);
}
console.log("done errors", errs.length, errs.slice(0, 4).join(" | "));
await b.close();
