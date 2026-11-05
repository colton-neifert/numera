// Run 177 FIDELITY: render compendium foes in the lab (screenshots/foelab) -> <out>/<sp>-<tag>.png
// node screenshots/_r177fid.mjs <outdir> sp1,sp2 [tag] [json opts]
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.argv[2], ONLY = process.argv[3].split(","), TAG = process.argv[4] ?? "lab", OPT = JSON.parse(process.argv[5] ?? "{}");
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
const errs = [];
page.on("pageerror", (e) => errs.push(e.message));
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errs.push(m.text().slice(0, 300)); });
await page.goto(`http://127.0.0.1:${process.env.LABPORT ?? 8131}/`, { waitUntil: "load" });
await page.waitForFunction(() => window.ready, null, { timeout: 60000 }).catch((e) => { console.log("NOT READY", errs.join("\n")); throw e; });
// card-matching camera per species (yaw: 0 = straight at its face, -1.57 = its left side, facing screen-right)
const CARD_VIEW = {
  tuskrump: -1.05, dashclaw: -1.15, flitwing: 0, frostwing: 0, cinderwing: 0, stingtail: -1.2, gritant: -0.9, shellbug: -0.9,
  ironback: -0.8, webskitter: -0.5, broodweaver: -0.6, hisslet: -0.5, coilcrusher: -0.6, snapshell: -1.0, boulderback: -1.0,
  rookbeak: -1.0, grubgob: -0.25, hogbrute: -0.5, rattlebones: -0.3, gulpblob: -0.5, snapvine: 0, lanternwisp: 0, hangspinner: 0,
  shambler: -0.2, hopplegs: -0.5, emberhop: -0.5, needlewasp: -1.1, stonesentry: -0.4, maskedgob: -0.2, ropesnap: -0.6, buzzbee: -0.6, brambleback: -0.3,
  whirlgust: 0.35, bubbleclutch: 0.4, finfolk: 0.15, finfolkspear: 0.15,
};
for (const sp of ONLY) {
  const FLY = { flitwing: 0.9, frostwing: 0.9, cinderwing: 0.9, needlewasp: 0.9, buzzbee: 0.9, rookbeak: 0.9, lanternwisp: 0.9, whirlgust: 0.85, bubbleclutch: 0.7 };
  const views = (OPT.views ?? [{ yaw: CARD_VIEW[sp] ?? 0.75 }]).map((v) => (FLY[sp] && v.lift === undefined ? { lift: FLY[sp], camY: 0.06, ...v } : v));
  for (let i = 0; i < views.length; i++) {
    const r = await page.evaluate((o) => window.shot(o), { sp, ...OPT, ...views[i] });
    const c = await page.$("canvas");
    const name = views.length > 1 ? `${sp}-${TAG}${i}` : `${sp}-${TAG}`;
    await c.screenshot({ path: `${OUT}/${name}.png` });
    console.log("ok", name, JSON.stringify(r));
  }
}
if (errs.length) console.log("ERR", errs.slice(0, 8).join("\n"));
await browser.close();
