// Run 158: render the swing yells offline to a WAV (and print their levels) for a listen.
import { chromium } from "playwright";
import fs from "fs";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage();
await p.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
const r = await p.evaluate(async () => {
  const V = await import("/src/game/sfxVoices.ts");
  const sr = 44100, ctx = new OfflineAudioContext(1, sr * 3.2, sr);
  [0, 1, 2, 3].forEach((k, i) => V.kidYell(ctx, ctx.destination, 0.1 + i * 0.6, k));
  V.kidYell(ctx, ctx.destination, 2.6, 1); V.kidYell(ctx, ctx.destination, 2.71, 3);
  const buf = await ctx.startRendering();
  const d = buf.getChannelData(0);
  let peak = 0, sum = 0; for (const x of d) { peak = Math.max(peak, Math.abs(x)); sum += x * x; }
  const pcm = new Int16Array(d.length); for (let i = 0; i < d.length; i++) pcm[i] = Math.max(-1, Math.min(1, d[i] * 4)) * 32767;
  return { peak, rms: Math.sqrt(sum / d.length), pcm: Array.from(pcm) };
});
const pcm = Int16Array.from(r.pcm); const h = Buffer.alloc(44);
h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length * 2, 40);
fs.writeFileSync(process.argv[2] || "screenshots/run158/combat14/swing-yells.wav", Buffer.concat([h, Buffer.from(pcm.buffer)]));
console.log("peak", r.peak.toFixed(3), "rms", r.rms.toFixed(4));
await b.close();
