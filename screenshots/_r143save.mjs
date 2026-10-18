// Run 143: mathSpots survives save -> reload -> Continue; a file without mathSpots (old save) loads as empty.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("low");
await L(() => { window.__gameTest.set({ mathSpots: { signs: ["oak-note"], doors: ["cabin"], at: { any: 5 } } }); window.__gameTest.save(); });
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest?.resume), null, { timeout: 60000 });
await L(() => window.__gameTest.resume(0));
await page.waitForTimeout(3000);
const a = await L(() => window.__gameTest.state().mathSpots);
console.log((a?.signs?.includes("oak-note") && a?.doors?.includes("cabin") ? "PASS" : "FAIL") + " mathSpots survives save/reload " + JSON.stringify(a));
// Strip it before the app boots (an edit from the running page would be re-written by the pagehide autosave).
await page.addInitScript(() => { if (sessionStorage.getItem("strip")) return; sessionStorage.setItem("strip", "1");
  const k = "numera-files-v2"; const f = JSON.parse(localStorage.getItem(k) || "[]"); for (const s of f) if (s && s.data) delete s.data.mathSpots; localStorage.setItem(k, JSON.stringify(f));
  const z = JSON.parse(localStorage.getItem("numera-save-v2") || "{}"); if (z.state) delete z.state.mathSpots; localStorage.setItem("numera-save-v2", JSON.stringify(z)); });
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest?.resume), null, { timeout: 60000 });
await L(() => window.__gameTest.resume(0));
await page.waitForTimeout(3000);
const b = await L(() => ({ m: window.__gameTest.state().mathSpots, scr: window.__gameTest.get().screen }));
console.log((b.m && b.m.signs.length === 0 && b.m.doors.length === 0 ? "PASS" : "FAIL") + " old save (no mathSpots) loads empty " + JSON.stringify(b));
await browser.close();
