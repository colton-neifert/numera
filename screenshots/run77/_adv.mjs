import { boot } from "../run55/_lib.mjs";
const tag = process.env.VP === "ipad" ? "ipad" : "desk";
const vp = tag === "ipad" ? { width: 1024, height: 768 } : { width: 1280, height: 800 };
const who = process.env.WHO || "ash";
const { browser, page, errors, L } = await boot("high", vp, false);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 0, z: -100 }; });
await page.waitForTimeout(15000);
await L((who) => { const o = window.__scene.getObjectByName("npc-" + who); const V = window.__scene.position.constructor; const p = o.getWorldPosition(new V()); window.__gameTest.live().warpTo = { x: p.x + 1.2, z: p.z + 0.5 }; }, who);
await page.waitForTimeout(2500);
await page.keyboard.press("f");
const solve = (txt) => {
  const t = txt.replace(/[−–]/g, "-").replace(/[×x]/g, "*").replace(/÷/g, "/");
  let m = t.match(/(\d+)\s*([+\-*/])\s*□\s*=\s*(\d+)/); if (m) { const a = +m[1], c = +m[3]; return { "+": c - a, "-": a - c, "*": c / a, "/": a / c }[m[2]]; }
  m = t.match(/□\s*([+\-*/])\s*(\d+)\s*=\s*(\d+)/); if (m) { const b = +m[2], c = +m[3]; return { "+": c - b, "-": c + b, "*": c / b, "/": c * b }[m[1]]; }
  m = t.match(/(\d+)\s*([+\-*/])\s*(\d+)\s*=\s*□/); if (m) return eval(`${m[1]}${m[2]}${m[3]}`);
  m = t.replace(/\s+/g, "").match(/^(\d+)([+\-*/])(\d+)$/); if (m) return eval(`${m[1]}${m[2]}${m[3]}`);
  return null;
};
for (let i = 0; i < 5; i++) {
  await page.waitForTimeout(1500);
  const inp = page.getByLabel("Your answer");
  if (!(await inp.count())) break;
  const txt = await L(() => document.body.innerText);
  const i0 = txt.search(/PROOF|proof/i); const body = txt.slice(i0).split(/\bWipe\b/)[0].replace(/^.*?(\n|$)/, "").replace(/Write carries up here · answer under the line/, "");
  const prob = body.replace(/\s+/g, " ").trim().replace(/^×\s*/, "");
  const a = solve(prob);
  console.log("quiz", JSON.stringify(prob.slice(0, 80)), "->", a);
  if (a === null) { await page.screenshot({ path: `screenshots/run77/quiz-unknown-${tag}.png` }); break; }
  await inp.fill(String(a));
  await inp.press("Enter", { timeout: 60000 }).catch((e) => console.log("enter", e.message.split("\n")[0]));
  await page.screenshot({ path: `screenshots/run77/quiz-${i}-${tag}.png` });
}
const box = () => L(() => { const b = document.querySelector(".dialog-box"); return b ? b.innerText.replace(/\s+/g, " ").slice(0, 70) : "(no box)"; });
const keys = (process.env.KEYS || "f,f,f,Space,Space,Space,Space").split(",");
await page.waitForTimeout(2500);
console.log("open", await box(), "talkLine", JSON.stringify(await L(() => window.__gameTest.live().talkLine.slice(0, 40))));
let n = 0; let live0;
for (const k of keys) {
  if (k === "tap") await page.locator("button.dialog-box").click({ timeout: 20000 }).catch((e) => console.log("tap fail", e.message.split("\n")[0]));
  else await page.keyboard.press(k === "f" ? "f" : k);
  await page.waitForTimeout(+process.env.GAP || 1200);
  console.log("after", k, "|", await box(), "| line:", await L(() => window.__gameTest.live().talkLine.slice(0, 40)));
  await page.screenshot({ path: `screenshots/run77/adv-${process.env.TAG || "pre"}-${n++}-${k}-${tag}.png` });
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
