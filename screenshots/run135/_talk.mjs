// node screenshots/run135/_talk.mjs TAG — iPad touch 1024x768: quiz header, NPC talk box, companion bubble, hurt flinch from a direct hp hit.
import { boot } from "../run55/_lib.mjs";
const tag = process.argv[2] || "before";
const only = (process.env.ONLY || "quiz,talk,bubble,hurt").split(",");
const { browser, page, errors, L } = await boot("low", { width: 1024, height: 768 }, true);
const shot = (n) => page.screenshot({ path: `screenshots/run135/${tag}-${n}.png`, timeout: 120000 }).catch((e) => console.log("shot", n, e.message.slice(0, 80)));
const sizes = (sel) => L((sel) => [...document.querySelectorAll(sel)].flatMap((b) => [...b.querySelectorAll("p,span,button")]).filter((e) => e.innerText?.trim()).map((e) => [Math.round(parseFloat(getComputedStyle(e).fontSize)), e.innerText.trim().slice(0, 50)]), sel);
const tap = async (loc) => { const b = await loc.boundingBox().catch(() => null); if (!b) return false; await Promise.race([page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2), new Promise((r) => setTimeout(r, 45000))]); return true; };
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 0, z: -100 }; });
await page.waitForTimeout(10000);
const npc = await L(() => { const sc = window.__three.scene; const l = window.__gameTest.live(); let best = null; let bd = 1e9; const V = sc.position.constructor; sc.traverse((o) => { if (!/^npc-/.test(o.name)) return; const p = o.getWorldPosition(new V()); const d = Math.hypot(p.x - l.x, p.z - l.z); if (d < bd) { bd = d; best = [o.name.slice(4), p.x, p.z]; } }); if (best) l.warpTo = { x: best[1] + 1.2, z: best[2] + 0.5 }; return best; });
console.log("npc", JSON.stringify(npc));
await page.waitForTimeout(4000);
if (only.includes("quiz")) {
  console.log("talk btn", await tap(page.getByRole("button", { name: /^Talk/i }).first()));
  await page.waitForTimeout(4000);
  await shot("1-quiz");
  console.log("quiz sizes", JSON.stringify((await L(() => [...document.querySelectorAll("p")].filter((e) => /proof/i.test(e.innerText)).map((e) => [parseFloat(getComputedStyle(e).fontSize), e.innerText.slice(0, 50)])))));
  await tap(page.getByRole("button", { name: /close|×/i }).first());
  await L(async () => { const s = await import("/src/game/store.ts"); s.useGame.setState({ doorQuiz: null }); });
  await page.waitForTimeout(2000);
}
if (only.includes("bubble")) {
  await L(() => { window.__gameTest.live().hint = "Hit the dummies. V slashes. Hold V to spin."; });
  let seen = null;
  for (let i = 0; i < 60 && !seen; i++) {
    seen = await L(() => { const p = [...document.querySelectorAll("p")].find((e) => /dummies|swing|Sword/i.test(e.innerText) && e.closest(".pointer-events-none")); if (!p) return null; const r = p.parentElement.getBoundingClientRect(); return [p.innerText, parseFloat(getComputedStyle(p).fontSize), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; });
    if (!seen) await page.waitForTimeout(300);
  }
  console.log("bubble seen", JSON.stringify(seen));
  // The bubble times out (real-time ms) before a screenshot finishes on this slow box: freeze a copy in place.
  if (seen) await L(() => { const p = [...document.querySelectorAll("p")].find((e) => /dummies|swing|Sword/i.test(e.innerText) && e.closest(".pointer-events-none")); const holder = p.parentElement.parentElement; const c = holder.cloneNode(true); c.id = "bubble-freeze"; holder.parentElement.appendChild(c); });
  if (seen) await page.screenshot({ path: `screenshots/run135/${tag}-3-bubble-clip.png`, clip: { x: Math.max(0, seen[2] - 220), y: Math.max(0, seen[3] - 80), width: Math.min(1024, seen[4] + 440), height: seen[5] + 160 }, timeout: 120000 }).catch((e) => console.log("clip", e.message.slice(0, 60)));
  await shot("3-bubble");
  console.log("bubble", JSON.stringify(await L(() => [...document.querySelectorAll("p")].filter((e) => /dummies|swing/i.test(e.innerText)).map((e) => [parseFloat(getComputedStyle(e).fontSize), e.getBoundingClientRect().width | 0, e.innerText]))));
}
if (only.includes("talk")) {
  await L((id) => { const l = window.__gameTest.live(); l.pendingTalk = id; }, npc?.[0] ?? "rook");
  await page.waitForTimeout(6000);
  await shot("2-talk");
  console.log("talk sizes", JSON.stringify(await sizes(".dialog-box")));
  for (let i = 0; i < 2; i++) { await tap(page.locator(".dialog-box").first()); await page.waitForTimeout(2500); }
  await shot("2-talk-b");
  console.log("talk sizes b", JSON.stringify(await sizes(".dialog-box")));
  await L(() => { const l = window.__gameTest.live(); l.talking = false; });
  for (let i = 0; i < 8 && (await page.locator(".dialog-box").count()); i++) { await tap(page.locator(".dialog-box").first()); await page.waitForTimeout(1500); }
}
if (only.includes("hurt")) {
  // A years-style hit: hp set directly plus a red flash, no hurtField.
  const r = await L(async () => { const t = window.__gameTest; const l = t.live(); const hp = t.store().hp; t.set({ hp: Math.max(1, hp - 3) }); const out = [hp, t.store().hp]; for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 150)); out.push(+l.hurtT.toFixed(3)); } return out; });
  await shot("4-hurt-direct");
  console.log("hurtT after direct hit", JSON.stringify(r));
  await page.waitForTimeout(1500);
  const r2 = await L(async () => { const l = window.__gameTest.live(); l.god = false; window.__gameTest.hurt(1); const out = []; for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 150)); out.push(+l.hurtT.toFixed(3)); } l.god = true; return out; });
  console.log("hurtT after hurtField", JSON.stringify(r2));
}
console.log("errors", JSON.stringify(errors.slice(0, 5)));
await browser.close();
