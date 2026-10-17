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
  if (a === null) { await page.screenshot({ path: `screenshots/run74/quiz-unknown-${tag}.png` }); break; }
  await inp.fill(String(a));
  await inp.press("Enter", { timeout: 60000 }).catch((e) => console.log("enter", e.message.split("\n")[0]));
  await page.screenshot({ path: `screenshots/run74/quiz-${i}-${tag}.png` });
}
await page.waitForTimeout(1500);
const info = await L(async () => { const g = await import("/src/game/world3d/talkGesture.ts"); const e = await import("/src/game/world3d/expression.ts"); const l = window.__gameTest.live(); return { npc: l.talkNpc, talking: l.talking, line: l.talkLine, kind: g.gestureFor(l.talkLine, e.lineExpr(l.talkLine)) }; });
console.log("real", JSON.stringify(info));
await page.screenshot({ path: `screenshots/run74/real-game-cam-${tag}.png` });
if (info.talking) {
  // Frame the speaker (camera only; the conversation itself is the real one).
  await L(() => { const l = window.__gameTest.live(); const o = window.__scene.getObjectByName("npc-" + l.talkNpc); const V = window.__scene.position.constructor; const p = o.getWorldPosition(new V()); const q = new V(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new o.quaternion.constructor())); l.shotCam = { x: p.x - q.x * 1.5 + q.z * 2.0, y: p.y + 1.25, z: p.z - q.z * 1.5 - q.x * 2.0, lx: p.x, ly: p.y + 0.8, lz: p.z }; });
  for (const n of ["a", "b"]) { await page.waitForTimeout(n === "a" ? 1500 : 600); await page.screenshot({ path: `screenshots/run74/real-${info.npc}-${info.kind}-${n}-${tag}.png` }); }
  console.log("still talking", await L(() => window.__gameTest.live().talking));
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
