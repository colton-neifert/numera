// NUM-146: timing model for the Seal Trials added to the three jewel temples.
// node scripts/... after bundling, or via /tmp/n146b build. Estimates added seconds for a perfect player who knows every order.
import * as M from "/tmp/n146b/out/entry.mjs";
const roomZ = (i) => 16 - i * 64;
const SPEED = 6.0; // m/s average while running between stones (run speed 8.2, turns and stops)
const STEP_S = 0.6; // settle on a stone
const READ_S = 2.0; // glance at the tablet (known player)
const base = { cavern: 4.9, marsh: 6.6, crater: 5.1 };
for (const w of ["cavern", "marsh", "crater"]) {
  let add = 0; const rows = [];
  for (const t of M.trialsFor(w)) {
    // enter from the south, just past the previous gate / room entry
    let px = 0, pz = Math.max(...t.runes.map((r) => r.z)) + 8;
    let dist = 0;
    for (const n of t.order) {
      const r = t.runes.find((q) => q.n === n);
      dist += Math.hypot(r.x - px, r.z - pz); px = r.x; pz = r.z;
    }
    dist += Math.hypot(0 - px, t.z - 1.5 - pz);
    const s = dist / SPEED + STEP_S * t.order.length + READ_S;
    add += s; rows.push(t.id + " " + s.toFixed(0) + "s");
  }
  console.log(w, "trials", rows.length, "added", (add / 60).toFixed(1), "min; base", base[w], "min; estimate", (base[w] + add / 60).toFixed(1), "min");
  console.log("  ", rows.join(", "));
}
