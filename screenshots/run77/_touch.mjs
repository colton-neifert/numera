import { boot } from "../run55/_lib.mjs";
// iPad touch: open a real talk with the Talk button, answer the proof on the keypad, advance pages by tapping.
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 }, true);
// Real touch taps at the element centre (locator.tap waits on the busy headless frame loop and times out).
const tapEl = async (loc) => { const b = await loc.boundingBox(); if (!b) throw new Error("no box"); await Promise.race([page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2), new Promise((r) => setTimeout(r, 45000))]); };
const shot = async (n) => page.screenshot({ path: `screenshots/run77/touch-${n}.png` });
const box = () => L(() => { const b = document.querySelector(".dialog-box"); return b ? b.innerText.replace(/\s+/g, " ").slice(0, 80) : "(no box)"; });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 0, z: -100 }; });
await page.waitForTimeout(15000);
await L(() => { const o = window.__scene.getObjectByName("npc-tallow"); const V = window.__scene.position.constructor; const p = o.getWorldPosition(new V()); window.__gameTest.live().warpTo = { x: p.x + 1.2, z: p.z + 0.5 }; });
await page.waitForTimeout(3000);
const talkBtn = page.getByRole("button", { name: /^Talk/i }).first();
console.log("talk btn", await talkBtn.count(), await talkBtn.innerText().catch(() => "?"));
await shot("0-prompt");
await tapEl(talkBtn);
await page.waitForTimeout(2500);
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
  if (a === null) { await shot("quiz-unknown"); break; }
  for (const ch of String(a)) await tapEl(page.locator("button.quiz-key").filter({ hasText: new RegExp("^" + (ch === "-" ? "\\-" : ch) + "$") }).first());
  console.log("typed", await page.getByLabel("Your answer").inputValue());
  await shot(`1-quiz-typed-${i}`);
  await tapEl(page.getByRole("button", { name: /Prove/ })).catch((e) => console.log("prove", e.message));
  await page.waitForTimeout(2500);
}
console.log("talking", await L(() => window.__gameTest.live().talking), "|", await box());
const steps = ["tap", "tap", "tap", "pick", "tap", "tap"];
let n = 2;
for (const s of steps) {
  if (s === "pick") {
    const b = page.locator(".dialog-box button").first();
    if (await b.count()) { console.log("pick", await b.innerText()); await tapEl(b); } else { console.log("no pick buttons; tapping box"); await tapEl(page.locator(".dialog-box").first()); }
  } else await tapEl(page.locator(".dialog-box").first()).catch((e) => console.log("tap fail", e.message));
  await page.waitForTimeout(1500);
  console.log("after", s, "|", await box());
  await shot(`${n++}-${s}`);
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
