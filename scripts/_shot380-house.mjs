// Run 380: HUD inside a house (the map is hidden, hearts stay top-left, buttons drop back to the corner).
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { cityHouses } from "../src/game/world3d/cityShape.ts";
import { interiorStyleIdOf } from "../src/game/world3d/interiorStyle.ts";
const out = process.env.OUT || "screenshots/run380/hud";
mkdirSync(out, { recursive: true });
const W = +(process.env.W || 1180), H = +(process.env.H || 820);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGEERR", e.message.slice(0, 200)));
await page.goto("http://127.0.0.1:8080/?quality=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 60000 });
await page.waitForTimeout(2500);
for (let i = 0; i < 6; i++) { const sk = page.getByRole("button", { name: /skip/i }).first(); if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {}); await page.evaluate(() => { window.__gameTest.live().cine = null; }); await page.waitForTimeout(100); }
await page.evaluate(() => window.__gameTest.set({ hasShield: true, hasSword: true }));
const hs = cityHouses();
const h = hs.find((q) => interiorStyleIdOf(q.id) === "brick" && q.id !== "ring-a0");
const outp = { x: h.x + Math.sin(h.yaw) * (h.d / 2 + 2.2), z: h.z + Math.cos(h.yaw) * (h.d / 2 + 2.2) };
await page.evaluate(({ x, z, yaw }) => { const L = window.__gameTest.live(); L.house = null; L.doorUse = null; L.paused = false; L.cine = null; L.speed = 0; L.yaw = yaw; L.day = 0.42; L.night = false; L.warpTo = { x, z }; }, { ...outp, yaw: h.yaw + Math.PI });
await page.waitForTimeout(3500);
await page.keyboard.down("w"); await page.waitForTimeout(900); await page.keyboard.up("w");
await page.evaluate((id) => { const L = window.__gameTest.live(); L.doorUse = { id, t: 0, dir: "in", opened: false }; L.doorReach = true; }, h.id);
for (let i = 0; i < 40; i++) { await page.waitForTimeout(250); if ((await page.evaluate(() => window.__gameTest.live().house)) === h.id) break; }
await page.waitForTimeout(2500);
console.log("house", await page.evaluate(() => window.__gameTest.live().house));
const f = `${out}/after-ipad${W}-house.png`;
await page.screenshot({ path: f });
const geo = await page.evaluate(() => ({ minimap: !!document.querySelector('[data-testid="minimap"]'), hearts: !!document.querySelector(".oot-hearts"), acts: [...document.querySelectorAll("[data-act]")].map((e) => { const b = e.getBoundingClientRect(); return { a: e.getAttribute("data-act"), b: Math.round(b.bottom), r: Math.round(b.right) }; }) }));
console.log("wrote", f, JSON.stringify(geo));
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
