// Run 108: sword timing at 60 fps, from the shipped curves. swingU runs at 4.1/s (0.244 s per light/combo cut);
// the pose target is swingCurve(u).ease; the shown joints follow it by slerp at rate R (actors: 14 while striking).
// Reports, in ms from the button: wind-up end, the target's mid-cut (ease 0.5), the SHOWN mid-cut, the whoosh
// (sfx.swing at UW) and when foes start taking hits (slash window opens at UH).
// swingCurve copied verbatim from src/game/world3d/swingCurve.ts (node 20 cannot import .ts)
function swingCurve(t) {
  const wind = t < 0.24 ? t / 0.24 : Math.max(0, 1 - (t - 0.24) / 0.16);
  const hit = t < 0.24 ? 0 : Math.min(1, (t - 0.24) / 0.32);
  const cut = hit * hit * (3 - 2 * hit);
  const over = t > 0.56 && t < 0.8 ? Math.sin(((t - 0.56) / 0.24) * Math.PI) * 0.08 : 0;
  const r = t > 0.7 ? Math.min(1, (t - 0.7) / 0.3) : 0;
  const rec = r * r * (3 - 2 * r);
  return { wind, ease: (cut + over) * (1 - rec * 0.45) };
}
const run = (R, UW, UH) => {
  let u = 0, shown = 0, t = 0; const dt = 1 / 60; const ev = {};
  while (u < 1.2) {
    const tgt = swingCurve(Math.min(1, u)).ease; shown += (tgt - shown) * (1 - Math.exp(-dt * R));
    if (ev.tgtMid === undefined && tgt >= 0.5) ev.tgtMid = t;
    if (ev.shownMid === undefined && shown >= 0.5) ev.shownMid = t;
    if (ev.whoosh === undefined && u >= UW) ev.whoosh = t;
    if (ev.hits === undefined && u >= UH) ev.hits = t;
    if (ev.windEnd === undefined && u >= 0.24) ev.windEnd = t;
    if (ev.shownBackTo10 === undefined && ev.shownMid !== undefined && u >= 1 && shown < 1.0) ev.end = t;
    u += dt * 4.1; t += dt;
  }
  return Object.fromEntries(Object.entries(ev).map(([k, v]) => [k, Math.round(v * 1000)]));
};
const before = run(14, 0, 0.14), after = run(Number(process.env.R || 30), Number(process.env.UW || 0.2), Number(process.env.UH || 0.3));
console.log("before", JSON.stringify(before)); console.log("after ", JSON.stringify(after));
