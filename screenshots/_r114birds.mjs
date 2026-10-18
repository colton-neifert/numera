// Run 114: do the ground birds flutter off? Stand 9 m from the first open bird spot (shot), walk in to 3 m
// (shot mid take-off), and log how many birds near the spot are above 1 m.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("low", { width: 640, height: 480 });
const spots = await L(async () => (await import("/src/game/world3d/groundBirds.tsx")).birdSpots());
console.log("open bird spots", JSON.stringify(spots));
const [bx, bz] = spots[Number(process.env.SPOT || 0)];
const up = () => L(([bx, bz]) => { const s = window.__scene; let n = 0, all = 0; s.traverse((o) => { if (o.isGroup && o.children.length === 4 && o.children[0].geometry?.parameters?.radius === 0.09) { all++; if (o.position.y - 0 > 0 && Math.hypot(o.position.x - bx, o.position.z - bz) < 40) { const gy = o.userData.gy; } } });
  const birds = []; s.traverse((o) => { if (o.isGroup && o.children.length === 4 && o.children[0].geometry?.parameters?.radius === 0.09) birds.push(o); });
  return birds.filter((o) => Math.hypot(o.position.x - bx, o.position.z - bz) < 30).map((o) => o.position.y.toFixed(1)).join(","); }, [bx, bz]);
await L(([bx, bz]) => { const l = window.__gameTest.live(); l.god = true; l.x = bx; l.z = bz + 9; l.yaw = Math.PI; l.speed = 0; }, [bx, bz]);
await page.waitForTimeout(6000);
console.log("at 9 m, bird heights", await up());
await page.screenshot({ path: `screenshots/run114/birds-${process.env.SPOT || 0}-a.jpg`, quality: 70 });
await L(([bx, bz]) => { const l = window.__gameTest.live(); l.z = bz + 3; }, [bx, bz]);
await page.waitForTimeout(2500);
await page.screenshot({ path: `screenshots/run114/birds-${process.env.SPOT || 0}-b.jpg`, quality: 70 });
console.log("at 3 m, bird heights", await up());
await page.waitForTimeout(6000);
console.log("later", await up());
await browser.close();
