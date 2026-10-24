// node screenshots/run147/_hair.mjs TAG — hero head in charlab: front, 3/4, side, back (+ full body front). H env = head height.
import { chromium } from "playwright";
const TAG = process.argv[2] || "before";
const H = Number(process.env.H || 1.45), D = Number(process.env.D || 1.5);
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 400, height: 400 } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto(`http://127.0.0.1:8080/charlab?who=hero&cam=custom&p=0,${H},-${D}&t=0,${H},0&fov=30${process.env.NOCAP ? "&nocap=1" : ""}`, { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => document.querySelector("canvas"), null, { timeout: 120000 });
await p.waitForTimeout(9000);
const s = Math.SQRT1_2;
for (const [cam, P, T] of [["front", [0, H, -D], [0, H, 0]], ["three", [D * s, H + 0.1, -D * s], [0, H, 0]], ["side", [D, H, 0], [0, H, 0]], ["left", [-D, H, 0], [0, H, 0]], ["back", [0, H - 0.05, D], [0, H - 0.1, 0]], ["top", [0, H + D, 0.001], [0, H, 0]], ["bottom", [0, H - D, -0.4], [0, H, 0]], ["body", [0, 1.0, -4.2], [0, 0.85, 0]], ["hem", [0.3, 0.6, -0.95], [0, 0.55, 0]]]) {
  await p.evaluate(([pp, tt]) => { const u = new URL(location.href); u.searchParams.set("p", pp.join(",")); u.searchParams.set("t", tt.join(",")); history.replaceState(null, "", u); }, [P, T]);
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `screenshots/run147/hair-${TAG}-${cam}.jpg`, quality: 90 });
}
console.log("errors", errs.slice(0, 3));
await b.close();
