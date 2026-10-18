// node screenshots/run133/_ui.mjs TAG — iPad touch 1024x768: talk box, bazaar board, hurt flash, companion bubble.
import { boot } from "../run55/_lib.mjs";
const tag = process.argv[2] || "before";
const { browser, page, errors, L } = await boot("low", { width: 1024, height: 768 }, true);
const shot = (n) => page.screenshot({ path: `screenshots/run133/${tag}-${n}.png`, timeout: 120000 }).catch((e) => console.log("shot", n, e.message.slice(0, 80)));
const fonts = () => L(() => [...document.querySelectorAll("p,span,button")].filter((e) => e.offsetParent && e.innerText.trim() && !e.closest("canvas")).map((e) => [Math.round(parseFloat(getComputedStyle(e).fontSize)), e.innerText.trim().slice(0, 40)]).filter((x) => x[0] < 14).slice(0, 30));
if (!process.env.BAZ) {
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 0, z: -100 }; });
await page.waitForTimeout(12000);
console.log("npc", await L(() => { const sc = window.__scene ?? window.__three.scene; const l = window.__gameTest.live(); let best = null; let bd = 1e9; const V = sc.position.constructor; sc.traverse((o) => { if (!/^npc-/.test(o.name)) return; const p = o.getWorldPosition(new V()); const d = Math.hypot(p.x - l.x, p.z - l.z); if (d < bd) { bd = d; best = [o.name, p.x, p.z]; } }); if (best) l.warpTo = { x: best[1] + 1.2, z: best[2] + 0.5 }; return JSON.stringify(best); }));
await page.waitForTimeout(4000);
await shot("0-prompt");
const talk = page.getByRole("button", { name: /^Talk/i }).first();
const b = await talk.boundingBox().catch(() => null);
if (b) await Promise.race([page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2), new Promise((r) => setTimeout(r, 45000))]);
await page.waitForTimeout(4000);
await shot("1-quiz");
const solve = (t0) => {
  const t = t0.replace(/[−–]/g, "-").replace(/[×]/g, "*").replace(/÷/g, "/");
  let m = t.match(/(\d+)\s*([+\-*/])\s*□\s*=\s*(\d+)/); if (m) { const a = +m[1], c = +m[3]; return { "+": c - a, "-": a - c, "*": c / a, "/": a / c }[m[2]]; }
  m = t.match(/□\s*([+\-*/])\s*(\d+)\s*=\s*(\d+)/); if (m) { const b = +m[2], c = +m[3]; return { "+": c - b, "-": c + b, "*": c / b, "/": c * b }[m[1]]; }
  m = t.replace(/\s+/g, "").match(/^(\d+)([+\-*/])(\d+)$/); if (m) return eval(`${m[1]}${m[2]}${m[3]}`);
  return null;
};
for (let i = 0; i < 4; i++) {
  if (!(await page.getByLabel("Your answer").count())) break;
  const txt = await L(() => document.body.innerText);
  const body = txt.slice(txt.search(/proof/i)).split(/\n(1\n2\n3|Wipe)\b/)[0].replace(/^.*?(\n|$)/, "");
  const prob = body.replace(/Write carries up here · answer under the line/, "").replace(/\s+/g, " ").trim().replace(/^×\s*/, "");
  const a = solve(prob);
  console.log("quiz", JSON.stringify(prob.slice(0, 60)), "->", a);
  if (a === null) break;
  await page.getByLabel("Your answer").fill(String(a)).catch(() => {});
  await page.getByRole("button", { name: /Prove/ }).click({ force: true, timeout: 45000 }).catch((e) => console.log("prove", e.message.slice(0, 60)));
  await page.waitForTimeout(3000);
}
await shot("1-talk");
console.log("talk small", JSON.stringify(await fonts()));
await L(() => { const l = window.__gameTest.live(); l.talking = false; });
await page.keyboard.press("Escape");
await page.waitForTimeout(1500);
// hurt
await L(async () => { const s = await import("/src/game/store.ts"); window.__gameTest.live().god = false; s.useGame.getState().hurtField(1); });
await page.waitForTimeout(250);
await shot("2-hurt");
await L(() => { window.__gameTest.live().god = true; });
}
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; });
// bazaar
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: -8.6, z: 85.1 }; });
await page.waitForTimeout(12000);
await page.keyboard.press("f");
await page.waitForTimeout(3000);
console.log("bazaar", await L(() => window.__gameTest.live().bazaar?.shop ?? null));
await shot("3-bazaar");
console.log("bazaar small", JSON.stringify(await fonts()));
const slots = page.locator(".ware-pick");
console.log("ware buttons", await slots.count());
if (await slots.count()) {
  let bb = null;
  for (let k = 0; k < 4 && !bb; k++) {
    bb = await slots.nth(2).boundingBox().catch(() => null);
    if (!bb) { await page.keyboard.press("f"); await page.waitForTimeout(3000); }
  }
  await Promise.race([page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2), new Promise((r) => setTimeout(r, 45000))]);
  await page.waitForTimeout(2500);
  console.log("after tap", await L(() => JSON.stringify({ i: window.__gameTest.live().bazaar?.index, name: window.__gameTest.live().bazaar?.name })));
  await shot("4-tapped");
}
console.log("errors", JSON.stringify(errors.slice(0, 5)));
await browser.close();
