import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
const p = await b.newPage({ viewport: { width: 640, height: 400 } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto("http://127.0.0.1:8080/charlab?cinema=1", { waitUntil: "domcontentloaded" });
for (let i = 0; i < 16; i++) { await p.waitForTimeout(4000); await p.screenshot({ path: `screenshots/run147/cin-${process.argv[2]}-${String(i).padStart(2, "0")}.jpg`, quality: 70 }); }
console.log("errors", errs.slice(0, 3)); await b.close();
