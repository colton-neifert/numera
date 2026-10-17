import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`http://127.0.0.1:8080/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const L = (fn, a) => page.evaluate(fn, a);
const res = []; const check = (n, ok, info) => { res.push(ok); console.log(ok ? "PASS" : "FAIL", n, info ?? ""); };
await L(() => { window.__gameTest.set({ hasHorse: true }); const l = window.__gameTest.live(); l.x = 60; l.z = -30; l.horseX = 60; l.horseZ = -30; l.yaw = Math.PI / 2; l.horseYaw = Math.PI / 2; l.mounted = true; l.mountT = 1; l.speed = 0; l.horseStam = 1; l.steerOverride = 0; });
console.log("right after set", JSON.stringify(await L(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, hx: l.horseX, hz: l.horseZ, m: l.mounted }; })));
await page.waitForTimeout(2500);
console.log("after settle", JSON.stringify(await L(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(1), z: +l.z.toFixed(1), hx: l.horseX, hz: l.horseZ, m: l.mounted, yaw: +l.yaw.toFixed(2) }; })));
const G = () => L(() => window.__gameTest.live().playT);
const waitG = async (sec) => { const a = await G(); const t0 = Date.now(); while ((await G()) - a < sec && Date.now() - t0 < 60000) await page.waitForTimeout(60); };
const S = () => L(() => { const l = window.__gameTest.live(); return { sp: +l.speed.toFixed(2), st: +l.horseStam.toFixed(3), g: l.horseGallop, t: l.horseTired, m: l.mounted, x: +l.x.toFixed(1), z: +l.z.toFixed(1), h: l.hint }; });
await L(() => { const l = window.__gameTest.live(); l.x = 60; l.z = -30; l.horseX = 60; l.horseZ = -30; l.yaw = Math.PI / 2; l.horseYaw = Math.PI / 2; l.speed = 0; l.steerOverride = 0.5; });
await page.keyboard.down("w");
const ramp = []; for (let i = 0; i < 8; i++) { ramp.push(await S()); await waitG(0.25); }
console.log("ramp", ramp.map((r) => `${r.sp}@${r.x},${r.z}`).join(" "));
check("gradual start (not at cap on first samples)", ramp[1].sp < 11 && ramp[ramp.length - 1].sp > ramp[1].sp, "");
await waitG(2.5);
const trot = await S(); check("trot cap ~13", trot.sp > 10 && trot.sp < 14.5, `${trot.sp}@${trot.x},${trot.z}`);
await page.keyboard.press("c");
await waitG(0.5);
const g = await S(); check("burst spends one carrot + gallops", g.st < 0.86 && (g.g || g.sp > 14), JSON.stringify(g));
const peak = []; for (let i = 0; i < 4; i++) { peak.push((await S()).sp); await waitG(0.2); }
check("burst speed > 14", Math.max(...peak) > 14, peak.join(" "));
for (let i = 0; i < 7; i++) { await page.keyboard.press("c"); await waitG(0.7); }
const tired = await S(); check("all carrots spent -> winded", tired.t, JSON.stringify(tired));
await waitG(3.0);
const ts = await S(); check("winded cap <= 9", ts.sp < 9.2, ts.sp);
await page.keyboard.up("w");
const dec = []; for (let i = 0; i < 6; i++) { dec.push((await S()).sp); await waitG(0.25); }
console.log("coast", dec.join(" "));
check("gradual stop (still moving 0.25 s after release)", dec[1] > 1, "");
const a = await S(); await waitG(4.0); const b = await S();
check("stamina recovers", b.st > a.st, `${a.st} -> ${b.st}`);
console.log("errors", errors.length); console.log(res.every(Boolean) ? "ALL PASS" : "SOME FAIL", res.filter(Boolean).length + "/" + res.length);


await page.screenshot({ path: "screenshots/run79/ride-end-" + (process.env.N || 0) + ".png" });
await browser.close();
