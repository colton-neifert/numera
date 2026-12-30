// NUM-146: simulate checkpoint math pacing. Usage: node --experimental-strip-types scripts/num146-checkpoint-sim.mjs
import { checkpointChance, CHECK_QUIET_MS } from "../src/game/checkpointRules.ts";

const KINDS = ["door", "map", "pack", "sit", "cook", "sleep", "chest", "mail", "leave", "temple", "mount", "menu", "pause"];
function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// A play session: checkpoints arrive at random (Poisson) with mean gap `gapS` seconds, each a random kind.
function session(gapS, hours, seed, answerS = 20) {
  const rnd = mulberry(seed);
  let t = 0, last = 0, passed = 0; const asks = []; const end = hours * 3600;
  while (t < end) {
    t += -Math.log(1 - rnd()) * gapS;
    const since = (t - last) * 1000;
    if (since >= CHECK_QUIET_MS) passed++;
    const kind = KINDS[Math.floor(rnd() * KINDS.length)];
    const p = checkpointChance(kind, since, passed - 1);
    if (rnd() < p) { asks.push(t); last = t + answerS; passed = 0; }
  }
  const gaps = []; let prev = 0;
  for (const a of asks) { gaps.push((a - prev) / 60); prev = a; }
  return { gaps, n: asks.length };
}
const pct = (arr, q) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
for (const gapS of [10, 15, 20, 30, 45, 60, 90]) {
  let gaps = [];
  for (let seed = 1; seed <= 40; seed++) gaps = gaps.concat(session(gapS, 3, seed).gaps);
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const under3 = gaps.filter((g) => g < 2.5).length / gaps.length;
  console.log(`checkpoint every ~${gapS}s: problems ${gaps.length}, mean gap ${mean.toFixed(2)} min, median ${pct(gaps, 0.5).toFixed(2)}, p10 ${pct(gaps, 0.1).toFixed(2)}, p90 ${pct(gaps, 0.9).toFixed(2)}, share under 2.5 min ${(under3 * 100).toFixed(1)}%`);
}
