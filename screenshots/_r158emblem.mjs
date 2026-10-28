// Run 158: render the shield emblem canvas alone (via the dev server module) for comparison with the reference.
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: 600, height: 600 } });
await p.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
const url = await p.evaluate(async () => {
  const m = await import("/src/game/world3d/dekuShield.tsx");
  return m.__emblemDataUrl();
});
const fs = await import("fs");
fs.writeFileSync(process.argv[2] || "/tmp/emblem.png", Buffer.from(url.split(",")[1], "base64"));
await b.close();
