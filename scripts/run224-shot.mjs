import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run224";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 280)));

await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2000);
await page.addStyleTag({ content: `
  body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }
  [data-testid="minimap"] { display: none !important; opacity: 0 !important; }
` });

const CRYSTAL = { x: 3900, z: 3800 };
const SAPP = { x: 3900 + 2.6, z: 3800 + 3.4 };
const YAW = -0.7;
const around = (lx, ly, lz, g) => {
  const c = Math.cos(YAW), s = Math.sin(YAW);
  return { x: SAPP.x + lx * c + lz * s, y: g + ly, z: SAPP.z - lx * s + lz * c };
};
const L = (x, z) => ({ x: CRYSTAL.x + x, z: CRYSTAL.z + z });

await page.evaluate((p) => {
  const l = window.__gameTest.live();
  const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
  const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
  for (const k of ["pipHideoutOpen", "pipCrystalOpen", "pipSapphireCine", "onyxFieldSwoop", "mossbeardMeet", "storybookSeen"]) setQ?.(k, 1);
  l.house = null;
  l.realm = "crystal";
  l.realmName = "A crystal cave";
  l.realmWarp = null;
  l.cine = null;
  l.shotCam = null;
  l.sappHold = false;
  l.speed = 0;
  l.x = p.x;
  l.z = p.z;
  l.y = 20;
  l.grounded = false;
}, { x: CRYSTAL.x, z: CRYSTAL.z });
await page.waitForTimeout(3500);
const caveG = await page.evaluate(() => window.__gameTest.live().y);
console.log("cave ground", caveG, await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { realm: l.realm, x: +l.x.toFixed(1), z: +l.z.toFixed(1) };
}));

const shots = [
  {
    n: "cave-wide",
    x: L(0, -0.4).x, z: L(0, -0.4).z,
    cam: { x: L(0.2, -4.8).x, y: caveG + 2.1, z: L(0.2, -4.8).z, lx: L(0.4, 4.2).x, ly: caveG + 0.7, lz: L(0.4, 4.2).z },
  },
  {
    n: "cave-sapphire",
    x: L(0.35, -0.55).x, z: L(0.35, -0.55).z,
    cam: { x: L(-0.4, 0.2).x, y: caveG + 1.15, z: L(-0.4, 0.2).z, lx: SAPP.x, ly: caveG + 0.32, lz: SAPP.z },
  },
  {
    n: "sapp-close-a",
    x: L(0, -8).x, z: L(0, -8).z,
    cam: (() => {
      const c = around(-1.15, 0.72, 0.95, caveG);
      const t = around(0.05, 0.32, 0.28, caveG);
      return { x: c.x, y: c.y, z: c.z, lx: t.x, ly: t.y, lz: t.z };
    })(),
  },
  {
    n: "sapp-close-b",
    x: L(0, -8).x, z: L(0, -8).z,
    cam: (() => {
      const c = around(1.25, 0.7, -0.55, caveG);
      const t = around(0.08, 0.3, 0.1, caveG);
      return { x: c.x, y: c.y, z: c.z, lx: t.x, ly: t.y, lz: t.z };
    })(),
  },
  {
    n: "cave-falls",
    x: L(-0.2, 4.4).x, z: L(-0.2, 4.4).z,
    cam: { x: L(1.5, 4.4).x, y: caveG + 1.55, z: L(1.5, 4.4).z, lx: L(-0.2, 8.0).x, ly: caveG + 1.0, lz: L(-0.2, 8.0).z },
  },
  {
    n: "tunnel",
    x: L(0, -9.4).x, z: L(0, -9.4).z,
    cam: { x: L(0, -14.2).x, y: caveG + 1.35, z: L(0, -14.2).z, lx: L(0, -6.5).x, ly: caveG + 1.0, lz: L(0, -6.5).z },
  },
  {
    n: "sapp-cine",
    x: L(0.35, -0.55).x, z: L(0.35, -0.55).z,
    cam: null,
    cine: { kind: "sapp", phase: "open", t: 1.4, short: true },
    hold: true,
  },
];

for (const s of shots) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    const g = window.__gameTest.get?.() ?? window.__gameTest.store?.() ?? {};
    const setQ = g.setQuest ?? window.__gameTest.store?.().setQuest;
    setQ?.("pipSapphireCine", p.cine?.kind === "sapp" ? 0 : 1);
    setQ?.("pipCrystalOpen", 1);
    setQ?.("onyxFieldSwoop", 1);
    l.sappHold = !!p.hold;
    l.realm = "crystal";
    l.realmName = "A crystal cave";
    l.realmWarp = null;
    l.house = null;
    l.storyOpen = false;
    l.speed = 0;
    l.x = p.x;
    l.z = p.z;
    l.y = p.y;
    l.grounded = true;
    l.cine = p.cine ?? null;
    l.shotCam = p.cam;
  }, { ...s, y: caveG });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  console.log("wrote", s.n, await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { y: +l.y.toFixed(2), cine: l.cine && l.cine.kind, cam: l.shotCam && { x: +l.shotCam.x.toFixed(1), y: +l.shotCam.y.toFixed(1), z: +l.shotCam.z.toFixed(1) } };
  }));
}

await browser.close();
console.log("done", out);
