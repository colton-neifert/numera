// Run 385 kite-energy shots: gold kite meter (gliding / refilling) vs the green magic bar.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.env.OUT || "screenshots/run385/kite-energy";
mkdirSync(out, { recursive: true });
const tag = process.env.TAG || "after";
const W = +(process.env.W || 1100);
const H = +(process.env.H || 640);

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
await page.goto((process.env.NUMERA_URL || "http://127.0.0.1:8080") + "/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 60000 });
await page.waitForTimeout(2500);
for (let i = 0; i < 8; i++) {
  const sk = page.getByRole("button", { name: /skip/i }).first();
  if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {});
  await page.evaluate(() => { window.__gameTest.live().cine = null; });
  await page.waitForTimeout(100);
}
// Hide only the touch pad / action buttons so the meters stay visible.
await page.addStyleTag({ content: `[data-act], .talk-prompt, [data-testid=place-reveal] { opacity: 0 !important; } .pointer-events-none.absolute.inset-x-0.top-20 { opacity: 0 !important; }` });

await page.evaluate(() => {
  window.__gameTest.store().grantGlider();
  const g = window.__gameTest.get();
  window.__gameTest.set({ hasShield: true, hasSword: true, quests: { ...(g.quests ?? {}), magic: 1 } });
});

const AT = process.env.AT === 'oak' ? { x: 7.5, z: -92.5 } : { x: 30, z: -236 };
await page.evaluate(({ x, z }) => {
  const L = window.__gameTest.live();
  L.house = null; L.paused = false; L.cine = null; L.mounted = false; L.swim = false; L.climbing = null;
  L.speed = 0; L.warpTo = { x, z };
}, AT);
await page.waitForFunction(({ x, z }) => {
  const L = window.__gameTest.live();
  return Math.hypot(L.x - x, L.z - z) < 6 && !L.warpTo;
}, AT, { timeout: 20000 }).catch(() => console.log("warp slow"));
await page.waitForTimeout(1500);
await page.evaluate(() => window.__miniBakeNow?.());

const hourToDay = (hr) => (((hr - 6) / 24) % 1 + 1) % 1;
const yaw = process.env.AT === 'oak' ? -Math.PI/2 : Math.atan2(60, -46);

async function pin({ n, air, kite, mp, hour, back, up, ahead, lookDy }) {
  await page.evaluate((s) => {
    const fY = (x, z) => window.__fieldLedges?.heightAt?.(x, z) ?? window.__gameTest.live().y;
    const day = (((s.hour - 6) / 24) % 1 + 1) % 1;
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    const gy = fY(s.x, s.z);
    const hy = s.air ? s.air : gy;
    const cam = {
      x: s.x - fx * s.back, y: hy + s.up, z: s.z - fz * s.back,
      lx: s.x + fx * s.ahead, ly: hy + s.lookDy, lz: s.z + fz * s.ahead,
    };
    window.__pinState = { cam, hx: s.x, hy, hz: s.z, yaw: s.yaw, air: s.air, kite: s.kite, mp: s.mp, day };
    window.__pinDay = day;
    if (!window.__pinTick) {
      window.__pinTick = true;
      const hold = () => {
        const L = window.__gameTest.live();
        const p = window.__pinState;
        if (!p) return;
        L.x = p.hx; L.y = p.hy; L.z = p.hz; L.yaw = p.yaw;
        L.speed = 0; L.cine = null; L.house = null; L.paused = false; L.swim = false; L.mounted = false;
        L.hop = null; L.climbing = null;
        L.grounded = !p.air;
        L.gliding = Boolean(p.air);
        L.kite = p.kite;
        L.mp = p.mp;
        L.slowmoMeter = false;
        L.shotCam = p.cam;
        L.day = p.day;
        if (window.__kiteDebug) window.__kiteDebug.forceOpen = p.air ? 1 : 0;
        requestAnimationFrame(hold);
      };
      hold();
    }
  }, { x: AT.x, z: AT.z, yaw, air, kite, mp, hour, back, up, ahead, lookDy });
  await page.waitForTimeout(+(process.env.WAIT || 4000));
  const info = await page.evaluate(() => {
    const L = window.__gameTest.live();
    const kiteEl = document.querySelector("[data-testid=kite-meter]");
    const magEl = document.querySelector("[data-testid=magic-meter]");
    return {
      y: +L.y.toFixed(1), gliding: L.gliding, kite: +L.kite.toFixed(2), mp: +L.mp.toFixed(2),
      kiteMeter: kiteEl ? kiteEl.getAttribute("aria-label") : null,
      magicMeter: magEl ? magEl.getAttribute("aria-label") : null,
    };
  });
  const f = `${out}/${tag}-${n}.png`;
  await page.screenshot({ path: f });
  console.log("wrote", f, JSON.stringify(info));
}

// 1) On the cliff lip, both meters: magic mid (green), kite refilling (gold) — proof they are independent.
await pin({ n: "ground-refill", air: 0, kite: 0.38, mp: 0.72, hour: 12.5, back: 6.2, up: 2.2, ahead: 8, lookDy: 1.4 });
// 2) Same, kite almost empty (warm low colour), magic still mid.
await pin({ n: "ground-low", air: 0, kite: 0.14, mp: 0.72, hour: 12.5, back: 6.2, up: 2.2, ahead: 8, lookDy: 1.4 });
// 3) Mid-glide, kite half, magic still mid (must not have been spent).
await pin({ n: "glide-day", air: 43, kite: 0.55, mp: 0.72, hour: 12.5, back: 6.0, up: 3.0, ahead: 18, lookDy: -5.0 });
// 4) Mid-glide at dusk, kite lower.
await pin({ n: "glide-dusk", air: 43, kite: 0.28, mp: 0.72, hour: 18.4, back: 6.0, up: 3.0, ahead: 18, lookDy: -5.0 });
// 5) Full kite, not gliding: the gold meter should hide; magic still mid so only the green bar shows.
await pin({ n: "ground-full-hidden", air: 0, kite: 1, mp: 0.72, hour: 12.5, back: 6.2, up: 2.2, ahead: 8, lookDy: 1.4 });

await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
