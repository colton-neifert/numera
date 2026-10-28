// Run 161 HAIR_WIND QA (charlab): weight map of the shader on the real hair geometry per style, plus
// exaggerated-wind vs no-wind shots of the hero and a villager. node screenshots/_r161hairlab.mjs
import { chromium } from "playwright";
const OUT = "screenshots/run161";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 700, height: 700 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
const stats = [];
for (const [name, q] of [["hero", "who=hero&cam=front"], ["girl", "who=girl&cam=front"]]) {
  await p.goto(`http://127.0.0.1:8080/charlab?${q}`, { waitUntil: "domcontentloaded" });
  await p.waitForSelector("canvas"); await p.waitForTimeout(9000);
  if (name === "hero") {
    stats.push(await p.evaluate(async () => {
      const m = await import("/src/game/world3d/hairLocks.ts");
      const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      const out = {};
      for (const st of ["center", "wavy", "messy", "parted", "long", "pony", "braid"]) {
        const g = m.hairGeos(st); let n = 0, still = 0, moving = 0, max = 0;
        for (const k of ["dark", "mid", "base", "lit"]) {
          const a = g[k].attributes.position.array;
          for (let i = 0; i < a.length; i += 3) {
            const x = a[i], y = a[i + 1], z = a[i + 2];
            const e = Math.hypot(x / 0.292, (y - 0.8) / 0.326, (z - 0.02) / 0.278);
            const w = sm(1.0, 1.28, e) * 0.6 + sm(0.72, 0.3, y);
            const d = w * (0.022 + 0.006 + 0.008); n++; if (w < 0.05) still++; if (w > 0.3) moving++; max = Math.max(max, d);
          }
        }
        out[st] = { verts: n, nearRootStill: +(still / n).toFixed(2), clearlyMoving: +(moving / n).toFixed(2), maxShiftCm: +(max * 100).toFixed(1) };
      }
      return out;
    }));
  }
  await p.evaluate(() => { window.__hairWind.amt.value = 0; }); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/hairlab-${name}-calm.png` });
  await p.evaluate(() => { window.__hairWind.amt.value = 6; }); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/hairlab-${name}-x6.png` });
  await p.evaluate(() => { window.__hairWind.amt.value = 1; }); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/hairlab-${name}-normal.png` });
}
console.log(JSON.stringify({ stats, nErr: errs.length, errs: errs.slice(0, 4) }, null, 1));
await b.close();
