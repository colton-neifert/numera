// Run 132/134 (WORLDS=a,b): peak / loudest-300 ms RMS (dBFS) on the ambience bus: the shared cave drip vs each temple accent.
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 480, height: 360 } });
await page.goto(`http://127.0.0.1:${process.env.PORT || 8080}/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
const mu = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes("/src/game/music.ts")).pop());
const res = await page.evaluate(async ([mu, WS]) => {
  const M = await import(mu);
  const ambBus = M.getAmbBus(); const ctx = ambBus.context; await ctx.resume();
  try { M.stopMusic?.(); } catch {}
  const code = `class Tap extends AudioWorkletProcessor { constructor(){super(); this.pk=0; this.ss=0; this.n=0;}
    process(ins){ const c=ins[0]&&ins[0][0]; if(c){ for(let i=0;i<c.length;i++){const v=c[i]; const a=v<0?-v:v; if(a>this.pk)this.pk=a; this.ss+=v*v;} this.n+=c.length; }
      if(this.n>=480){ this.port.postMessage([currentTime,this.pk,this.ss/this.n]); this.pk=0; this.ss=0; this.n=0; } return true; } }
    registerProcessor("tap", Tap);`;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: "application/javascript" })));
  const tap = new AudioWorkletNode(ctx, "tap"); ambBus.connect(tap);
  let frames = []; tap.port.onmessage = (e) => frames.push(e.data);
  const db = (x) => +(20 * Math.log10(Math.max(1e-9, x))).toFixed(1);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};
  const measure = async (name, fire) => {
    // silence the beds first: measure only the one-shot
    await sleep(600); frames = []; fire(); await sleep(4200);
    const pk = Math.max(...frames.map((f) => f[1]));
    let best = 0; for (let i = 0; i + 30 <= frames.length; i++) { let s = 0; for (let j = i; j < i + 30; j++) s += frames[j][2]; best = Math.max(best, s / 30); }
    out[name] = { peak: db(pk), rms300: db(Math.sqrt(best)) };
  };
  await measure("bed-silence", () => {});
  await measure("drip (shared)", () => M.playCaveDrip(1));
  for (const w of WS) await measure(`${M.templeAccent(w).name} (${w})`, () => M.templeAccent(w).play(ctx, ambBus, ctx.currentTime + 0.05));
  return out;
}, [mu, (process.env.WORLDS || "spire,ridge,crater").split(",")]);
console.log(JSON.stringify(res, null, 1));
await browser.close();
