// Run 114 loudness pass. Title screen (no world rendering), an AudioWorklet tap on the SFX bus records every
// sample; each sfx is fired alone 1.3 s apart and measured: peak dBFS and loudest-300 ms RMS dBFS. Then the
// ambience beds one at a time on the ambience bus (2 s steady RMS). Output screenshots/run114/loud-<TAG>.json.
import { chromium } from "playwright";
import fs from "fs";
const TAG = process.env.TAG || "before";
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 480, height: 360 } });
// tone()/noise() sfx run on audio.ts's own AudioContext straight to its destination, not the SFX bus: route every
// context's destination through a tap gain so both graphs can be measured.
await page.addInitScript(() => {
  const C = window.AudioContext; const oc = AudioNode.prototype.connect; window.__ctxs = [];
  window.AudioContext = class extends C { constructor(...a) { super(...a); const t = this.createGain(); oc.call(t, this.destination); this.__tap = t; window.__ctxs.push(this); } };
  AudioNode.prototype.connect = function (d, ...r) { if (d && this.context && d === this.context.destination && this.context.__tap && this !== this.context.__tap) return oc.call(this, this.context.__tap, ...r); return oc.call(this, d, ...r); };
});
await page.goto(`http://127.0.0.1:${process.env.PORT || 8080}/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
// Use the app's own module instances (HMR-versioned URLs), or the probe gets a second, silent audio graph.
const url = (f) => page.evaluate((f) => { const e = performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)); return e.length ? e[e.length - 1] : f; }, f);
const U = { a: await url("/src/game/audio.ts"), m: await url("/src/game/music.ts") };
const res = await page.evaluate(async ([ONLY, U]) => {
  const A = await import(U.a); const M = await import(U.m);
  const sfxBus = M.getSfxBus(); const ambBus = M.getAmbBus(); const ctx = sfxBus.context; await ctx.resume();
  try { M.stopMusic?.(); } catch {}
  const code = `class Tap extends AudioWorkletProcessor { constructor(){super(); this.pk=0; this.ss=0; this.n=0;}
    process(ins){ const c=ins[0]&&ins[0][0]; if(c){ for(let i=0;i<c.length;i++){const v=c[i]; const a=v<0?-v:v; if(a>this.pk)this.pk=a; this.ss+=v*v;} this.n+=c.length; }
      if(this.n>=480){ this.port.postMessage([currentTime,this.pk,this.ss/this.n]); this.pk=0; this.ss=0; this.n=0; } return true; } }
    registerProcessor("tap", Tap);`;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: "application/javascript" })));
  const mk = (src) => { const n = new AudioWorkletNode(ctx, "tap"); const sink = ctx.createGain(); sink.gain.value = 0; src.connect(n); n.connect(sink); sink.connect(ctx.destination); const log = []; n.port.onmessage = (e) => log.push(e.data); return log; };
  A.unlockAudio(); A.setMusicMix(0); M.setScene({ bed: "none", night: 0, water: 0, fire: 0, village: 0, world: "meadow", indoor: true });
  const others = window.__ctxs.filter((c) => c !== ctx);
  for (const c of others) { await c.resume(); await c.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: "application/javascript" }))); }
  const mkOn = (c, src) => { const n = new AudioWorkletNode(c, "tap"); const sink = c.createGain(); sink.gain.value = 0; src.connect(n); n.connect(sink); sink.connect(c.destination); const log = []; n.port.onmessage = (e) => log.push(e.data); return { log, c }; };
  const sL = mk(sfxBus), aL = mk(ambBus);
  const oL = others.map((c) => mkOn(c, c.__tap));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const db = (x) => (x > 1e-9 ? +(20 * Math.log10(x)).toFixed(1) : -180);
  const meas = (log, t0, t1, win) => { const xs = log.filter((e) => e[0] >= t0 && e[0] < t1); let pk = 0; for (const e of xs) pk = Math.max(pk, e[1]);
    const w = Math.max(1, Math.round(win / 0.01)); let best = 0; for (let i = 0; i + w <= xs.length || (i === 0 && xs.length); i++) { const seg = xs.slice(i, i + w); const m = seg.reduce((a, e) => a + e[2], 0) / Math.max(1, seg.length); if (m > best) best = m; if (i + w >= xs.length) break; }
    return { peak: db(pk), rms: db(Math.sqrt(best)) }; };
  const out = { sfx: {}, amb: {} };
  const skip = new Set(["battle", "win", "ocarina", "lowHeart", "morning", "lull", "watch", "rows", "rest", "quiet", "drift", "songOk", "skip", "hide", "fold", "map"]);
  const names = Object.keys(A.sfx).filter((k) => typeof A.sfx[k] === "function" && !skip.has(k) && (!ONLY || ONLY.includes(k)));
  const calls = names.flatMap((k) => (k === "step" ? ["grass", "dirt", "stone", "wood", "water"].map((s) => [`step:${s}`, () => A.sfx.step(s, false)]) : [[k, () => A.sfx[k]()]]));
  for (const [k, fn] of calls) {
    await sleep(150); const t0 = ctx.currentTime; try { fn(); } catch (e) { out.sfx[k] = { err: String(e).slice(0, 60) }; continue; }
    const o0 = others.map((c) => c.currentTime);
    await sleep(1300); const ms = [meas(sL, t0, ctx.currentTime, 0.3), ...oL.map((o, i) => meas(o.log, o0[i], o.c.currentTime, 0.3))];
    out.sfx[k] = ms.reduce((a, b) => (b.rms > a.rms ? b : a));
  }
  const beds = { wind: { night: 0 }, village: { night: 0, village: 1 }, fire: { night: 0, fire: 1 }, insects: { night: 1 }, water: { night: 0, water: 1 }, drone: { night: 0, world: "marsh", bed: "dungeon" } };
  for (const [k, sc] of Object.entries(beds)) {
    M.setScene({ bed: "none", night: 0, water: 0, fire: 0, village: 0, world: "meadow", indoor: true, ...{} }); await sleep(2500);
    const quiet = { bed: "none", night: 0, water: 0, fire: 0, village: 0, world: "meadow", indoor: false };
    const s = { ...quiet, ...sc }; if (k !== "wind" && k !== "drone") s.indoor = false;
    M.setScene(s); await sleep(4000); const t = ctx.currentTime; await sleep(2000);
    out.amb[k] = { ...meas(aL, t, ctx.currentTime, 1.5), targets: window.__amb };
  }
  return out;
}, [ONLY, U]);
fs.writeFileSync(`screenshots/run114/loud-${TAG}.json`, JSON.stringify(res, null, 1));
const rows = Object.entries(res.sfx).filter(([, v]) => v.rms !== undefined).sort((a, b) => b[1].rms - a[1].rms);
const med = rows[Math.floor(rows.length / 2)]?.[1].rms;
console.log("sfx measured", rows.length, "median rms", med);
for (const [k, v] of rows) console.log(k.padEnd(14), "pk", String(v.peak).padStart(6), "rms", String(v.rms).padStart(6), (v.rms - med).toFixed(1));
for (const [k, v] of Object.entries(res.amb)) console.log("amb", k.padEnd(8), "pk", v.peak, "rms", v.rms);
for (const [k, v] of Object.entries(res.sfx)) if (v.err) console.log("ERR", k, v.err);
await browser.close();
