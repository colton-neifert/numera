// Run 127: foe survey (R / TY env: camera distance / target height) in /charlab (who=foe). Per kind x pose, four camera views (front = the rig's -z toward the camera).
// Page screenshots. TAG names the shots.
import { chromium } from "playwright";
const TAG = process.argv[2] || "survey";
const KINDS = (process.env.KINDS || "grayfang,driplet,glyphite,emberling,umbral,warden").split(",");
const POSES = (process.env.POSES || "idle,walk,swipe").split(",");
const CAMS = (process.env.CAMS || "front,side,back,three").split(",");
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 420, height: 420 } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
for (const k of KINDS) for (const pose of POSES) {
  await p.goto(`http://127.0.0.1:8080/charlab?who=foe&foe=${k}&pose=${pose}&cam=custom&p=0,1.2,-4.6&t=0,0.7,0&fov=30`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => document.querySelector("canvas"), null, { timeout: 120000 });
  await p.waitForTimeout(9000);
  for (const cam of CAMS) {
    // Cam reads p/t from the URL every frame only for cam=custom.
    const R = Number(process.env.R || 4.6), H = Number(process.env.TY || 0.7);
    const P = { front: [0, H + 0.5, -R], side: [-R, H + 0.3, 0], back: [0, H + 0.5, R], three: [-R * 0.7, H + 0.7, -R * 0.7] }[cam];
    await p.evaluate(([pp, h]) => { const u = new URL(location.href); u.searchParams.set("p", pp.join(",")); u.searchParams.set("t", `0,${h},0`); history.replaceState(null, "", u); }, [P, H]);
    await p.waitForTimeout(4000);
    // Page screenshot (the lab has no DOM overlay): canvas toDataURL kept handing back the first view.
    await p.screenshot({ path: `screenshots/${process.env.OUT || "run127"}/${TAG}-${k}-${pose}-${cam}.jpg`, quality: 85 });
  }
  console.log(k, pose, "ok");
}
console.log("errors", errs.slice(0, 3));
await b.close();
