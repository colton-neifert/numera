// Run 309: solve the Big Daddy cross-legged pose on the real hero rig (FK in-page, no frames run during the solve).
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
const spec = JSON.parse(readFileSync(process.argv[2] || "scripts/_run309-targets.json", "utf8"));
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(800);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three?.scene?.getObjectByName("nhLeg0"), null, { timeout: 60000 });
await page.waitForTimeout(1500);
const res = await page.evaluate((spec) => {
  const sc = window.__three.scene;
  const g = (n) => sc.getObjectByName(n);
  const frame = g("nhRoot");
  const torso = g("nhTorso");
  const V = frame.position.constructor, Q = frame.quaternion.constructor, M = frame.matrix.constructor;
  torso.position.y = 0.972 + spec.torsoDY; torso.rotation.set(spec.torsoRX, 0, 0);
  const inv = new M();
  const local = (o, p = new V()) => { frame.updateMatrixWorld(true); inv.copy(frame.matrixWorld).invert(); return o.localToWorld(p.clone()).applyMatrix4(inv); };
  const d2 = (a, b) => a.distanceToSquared(new V(...b));
  const solve = (x, cost, iters = 60) => { let best = cost(x); let step = 0.4; for (let it = 0; it < iters; it++) { let imp = false; for (let i = 0; i < x.length; i++) for (const s of [step, -step]) { const y = x.slice(); y[i] += s; const c = cost(y); if (c < best) { best = c; x = y; imp = true; } } if (!imp) step *= 0.6; if (step < 1e-4) break; } return { x, best }; };
  const out = { legs: {}, arms: {} };
  for (const side of ["L", "R"]) {
    const t = spec.legs[side];
    const ix = side === "L" ? 0 : 1;
    const leg = g("nhLeg" + ix), shin = g("nhShin" + ix), boot = g("nhBoot" + ix);
    const toeLocal = new V(...spec.toeLocal);
    const cost = (x) => {
      leg.rotation.set(x[0], x[1], x[2]); shin.rotation.set(x[3], 0, 0); boot.rotation.set(x[4], x[5], x[6]);
      const k = local(shin), a = local(boot), toe = local(boot, toeLocal);
      let c = d2(k, t.knee) * 10 + d2(a, t.ankle) * 10;
      if (t.toe) c += d2(toe, t.toe) * 4;
      c += 0.0005 * (x[4] * x[4] + x[5] * x[5] + x[6] * x[6]);
      return c;
    };
    let best = null;
    for (const s0 of t.starts) { const r = solve(s0.concat([0, 0, 0]).slice(0, 7), cost, 200); if (!best || r.best < best.best) best = r; }
    cost(best.x);
    out.legs[side] = { x: best.x.map((v) => +v.toFixed(3)), cost: best.best, knee: local(shin).toArray().map((v) => +v.toFixed(3)), ankle: local(boot).toArray().map((v) => +v.toFixed(3)), toe: local(boot, toeLocal).toArray().map((v) => +v.toFixed(3)) };
  }
  for (const side of ["L", "R"]) {
    const t = spec.arms[side];
    const ix = side === "L" ? 0 : 1;
    const arm = g("nhArm" + ix), fore = g("nhFore" + ix), hand = g("nhHand" + ix);
    const palmLocal = new V(ix === 0 ? 1 : -1, 0, 0);
    const fingerTo = new V(...t.finger).normalize(), palmTo = new V(...t.palm).normalize();
    const q = new Q(), qf = new Q();
    const cost = (x) => {
      arm.rotation.set(x[0], x[1], x[2]); fore.rotation.set(x[3], x[4], x[5]); hand.rotation.set(x[6], x[7], x[8]);
      const w = local(hand), e = local(fore);
      let c = d2(w, t.wrist) * 10 + d2(e, t.elbow) * 1.5;
      // orientation, measured in the frame: hand local -y = fingers, -z = palm
      hand.getWorldQuaternion(q); frame.getWorldQuaternion(qf); q.premultiply(qf.invert());
      const fy = new V(0, -1, 0).applyQuaternion(q), pz = palmLocal.clone().applyQuaternion(q);
      c += (1 - fy.dot(fingerTo)) * 0.05 + (1 - pz.dot(palmTo)) * 0.05;
      return c;
    };
    let best = null;
    for (const s0 of t.starts) { const r = solve(s0, cost, 250); if (!best || r.best < best.best) best = r; }
    cost(best.x);
    out.arms[side] = { x: best.x.map((v) => +v.toFixed(3)), cost: best.best, wrist: local(hand).toArray().map((v) => +v.toFixed(3)), elbow: local(fore).toArray().map((v) => +v.toFixed(3)) };
  }
  return out;
}, spec);
console.log(JSON.stringify(res, null, 1));
writeFileSync("screenshots/run309/solve.json", JSON.stringify(res, null, 1));
await browser.close();
