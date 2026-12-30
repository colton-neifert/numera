import type { GradeBand, MathProblem } from "./types";

/**
 * NUM-146 (Kal): math problems come straight from the grade the player picked, at that grade's level and a bit hard.
 *  k1  (K-1): counting, + and - within 10 (and a little past), missing numbers, comparing, tens/ones, shapes.
 *  g23 (2-3): two- and three-digit + and -, times tables, sharing (division), fractions of a group, clocks, money, arrays.
 *  g45 (4-5): multi-digit x and /, division with remainders, fraction + and equivalents, decimals, area/perimeter, angles.
 *  g68 (6-8): integers, fraction x and /, percents, ratios, one- and two-step equations, order of operations, exponents.
 * Answers may be whole numbers, negatives, fractions ("3/4"), remainders ("28 R 4") or clock times ("4:30").
 */

const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const pick = <T,>(xs: readonly T[]): T => xs[ri(0, xs.length - 1)]!;
function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
function frac(n: number, d: number): string {
  n = Math.round(n);
  d = Math.round(d);
  if (d < 0) {
    n = -n;
    d = -d;
  }
  if (!d) return String(n);
  const g = gcd(n, d) || 1;
  n /= g;
  d /= g;
  return d === 1 ? String(n) : `${n}/${d}`;
}
const clock = (h: number, m: number) => `${((h - 1 + 1200) % 12) + 1}:${String(((m % 60) + 60) % 60).padStart(2, "0")}`;
const MINUS = "−";
const signed = (n: number) => (n < 0 ? `(${MINUS}${Math.abs(n)})` : String(n));

type P = { prompt: string; answer: string; wrong: (string | number)[]; topic: string };

/** Numeric value of an answer string (numbers, fractions, mixed numbers); null if it isn't one. */
export function answerValue(s: string): number | null {
  const t = s.trim().replace(/,/g, "").replace(/−/g, "-").replace(/\s+/g, " ");
  let m = /^(-?\d+(?:\.\d+)?)$/.exec(t);
  if (m) return Number(m[1]);
  m = /^(-?\d+)\s*\/\s*(\d+)$/.exec(t);
  if (m && Number(m[2]) !== 0) return Number(m[1]) / Number(m[2]);
  m = /^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(t);
  if (m && Number(m[3]) !== 0) return Math.sign(Number(m[1]) || 1) * (Math.abs(Number(m[1])) + Number(m[2]) / Number(m[3]));
  return null;
}

function finish(p: P): MathProblem {
  const choices = new Set<string>([p.answer]);
  const av = answerValue(p.answer);
  const same = (s: string) => {
    if (s === p.answer) return true;
    const v = answerValue(s);
    return av !== null && v !== null && Math.abs(v - av) < 1e-9;
  };
  for (const w of p.wrong) {
    const s = String(w);
    if (same(s)) continue;
    if (s !== "" && !/NaN|undefined|Infinity/.test(s)) choices.add(s);
    if (choices.size >= 4) break;
  }
  const n = Number(p.answer);
  let guard = 0;
  while (choices.size < 4 && guard++ < 80) {
    if (Number.isFinite(n)) {
      const c = String(n + ri(-5, 5));
      if (!same(c)) choices.add(c);
    } else if (!same("__none__") && /^\d+:\d\d$/.test(p.answer)) {
      const [h, m] = p.answer.split(":").map(Number) as [number, number];
      choices.add(clock(h + pick([-1, 1]), m));
      choices.add(clock(h, m + pick([-15, 15, 30])));
    } else if (/^\d+ R \d+$/.test(p.answer)) {
      const [q, r] = p.answer.split(" R ").map(Number) as [number, number];
      choices.add(`${q + pick([-1, 1])} R ${r}`);
      choices.add(`${q} R ${r + 1}`);
    } else if (/^-?\d+\/\d+$/.test(p.answer)) {
      const [a, b] = p.answer.split("/").map(Number) as [number, number];
      choices.add(frac(a + pick([-1, 1]), b) === p.answer ? `${a}/${b + 1}` : frac(a + pick([-1, 1]), b));
      choices.add(`${a}/${b + 1}`);
      choices.add(`${a + 1}/${b}`);
    } else break;
  }
  const list = [...choices].filter((c) => c === p.answer || !same(c));
  return { prompt: p.prompt, answer: p.answer, choices: shuffle(list.slice(0, 4)), topic: p.topic };
}

// ---------------- K-1 ----------------
const K1: (() => P)[] = [
  () => {
    const a = ri(1, 6), b = ri(1, 10 - a), s = a + b;
    return { prompt: `${a} + ${b} = ?`, answer: String(s), wrong: [s + 1, s - 1, a + b + 2, Math.abs(a - b)], topic: "Addition" };
  },
  () => {
    const a = ri(4, 10), b = ri(1, a - 1), d = a - b;
    return { prompt: `${a} ${MINUS} ${b} = ?`, answer: String(d), wrong: [d + 1, d - 1, a + b, d + 2], topic: "Subtraction" };
  },
  () => {
    const a = ri(6, 14), b = ri(2, 9), s = a + b;
    return { prompt: `${a} + ${b} = ?`, answer: String(s), wrong: [s + 1, s - 1, s + 10, s - 2], topic: "Addition" };
  },
  () => {
    const a = ri(11, 20), b = ri(2, 9), d = a - b;
    return { prompt: `${a} ${MINUS} ${b} = ?`, answer: String(d), wrong: [d + 1, d - 1, d + 10, a + b], topic: "Subtraction" };
  },
  () => {
    const s = ri(5, 10), a = ri(1, s - 1);
    return { prompt: `${a} + ? = ${s}`, answer: String(s - a), wrong: [s - a + 1, s - a - 1, s + a, s], topic: "Missing number" };
  },
  () => {
    const a = ri(3, 9), d = ri(1, a - 1);
    return { prompt: `? ${MINUS} ${d} = ${a - d}`, answer: String(a), wrong: [a + 1, a - 1, Math.abs(a - 2 * d), a + d], topic: "Missing number" };
  },
  () => {
    const start = ri(1, 12), step = pick([1, 1, 2, 2, 5, 10]);
    const seq = [0, 1, 2, 3].map((i) => start + i * step);
    const nx = start + 4 * step;
    return { prompt: `What comes next?  ${seq.join(", ")}, ?`, answer: String(nx), wrong: [nx + step, start + 3 * step, nx + 1, nx - 1], topic: "Counting" };
  },
  () => {
    const a = ri(1, 20);
    let b = ri(1, 20);
    while (b === a) b = ri(1, 20);
    const big = Math.random() < 0.5;
    return { prompt: `Which is ${big ? "bigger" : "smaller"}: ${a} or ${b}?`, answer: String(big ? Math.max(a, b) : Math.min(a, b)), wrong: [big ? Math.min(a, b) : Math.max(a, b)], topic: "Comparing" };
  },
  () => {
    const t = ri(1, 6), o = ri(0, 9), n = t * 10 + o;
    return Math.random() < 0.5
      ? { prompt: `${t} tens and ${o} ones = ?`, answer: String(n), wrong: [o * 10 + t, t + o, n + 10, n - 1], topic: "Tens and ones" }
      : { prompt: `How many tens are in ${n}?`, answer: String(t), wrong: [o === t ? o + 1 : o, t + 1, n, t - 1], topic: "Tens and ones" };
  },
  () => {
    const shapes: [string, number][] = [["triangle", 3], ["square", 4], ["rectangle", 4], ["pentagon", 5], ["hexagon", 6]];
    const [name, sides] = pick(shapes);
    return { prompt: `How many sides does a ${name} have?`, answer: String(sides), wrong: [sides + 1, sides - 1, sides + 2, sides + 3], topic: "Shapes" };
  },
  () => {
    const a = ri(4, 12), more = Math.random() < 0.5, k = ri(1, 3);
    const ans = more ? a + k : a - k;
    return { prompt: `What is ${k} ${more ? "more" : "less"} than ${a}?`, answer: String(ans), wrong: [more ? a - k : a + k, ans + 1, a, ans - 1], topic: more ? "Addition" : "Subtraction" };
  },
  () => {
    const a = ri(2, 6), b = ri(2, 5), c = ri(1, Math.min(4, a + b - 1));
    const ans = a + b - c;
    return { prompt: `${a} + ${b} ${MINUS} ${c} = ?`, answer: String(ans), wrong: [a + b + c, ans + 1, ans - 1, a + b], topic: "Plus and minus" };
  },
];

// ---------------- Grades 2-3 ----------------
const G23: (() => P)[] = [
  () => {
    const a = ri(23, 79), b = ri(15, 89), s = a + b;
    return { prompt: `${a} + ${b} = ?`, answer: String(s), wrong: [s + 10, s - 10, s + 1, s - 1, s + 9], topic: "Addition" };
  },
  () => {
    const a = ri(120, 680), b = ri(110, 300), s = a + b;
    return { prompt: `${a} + ${b} = ?`, answer: String(s), wrong: [s + 100, s - 10, s + 10, s - 100], topic: "Addition" };
  },
  () => {
    const a = ri(40, 99), b = ri(12, a - 5), d = a - b;
    return { prompt: `${a} ${MINUS} ${b} = ?`, answer: String(d), wrong: [d + 10, d - 10, d + 1, d - 2, a + b], topic: "Subtraction" };
  },
  () => {
    const a = ri(300, 950), b = ri(120, a - 50), d = a - b;
    return { prompt: `${a} ${MINUS} ${b} = ?`, answer: String(d), wrong: [d + 100, d - 10, d + 10, d - 100], topic: "Subtraction" };
  },
  () => {
    const a = ri(3, 10), b = ri(3, 10), p = a * b;
    return { prompt: `${a} × ${b} = ?`, answer: String(p), wrong: [p + a, p - b, a + b, p + b, p - a], topic: "Multiplication" };
  },
  () => {
    const b = ri(2, 10), q = ri(2, 10), a = b * q;
    return { prompt: `${a} ÷ ${b} = ?`, answer: String(q), wrong: [q + 1, q - 1, a - b, q + 2], topic: "Division" };
  },
  () => {
    const rows = ri(3, 6), cols = ri(3, 8);
    return { prompt: `An array has ${rows} rows with ${cols} in each row. How many in all?`, answer: String(rows * cols), wrong: [rows + cols, rows * cols + cols, rows * cols - rows, rows * cols + 1], topic: "Arrays" };
  },
  () => {
    const d = pick([2, 3, 4]), n = ri(1, d - 1), each = ri(2, 6), total = d * each;
    return { prompt: `What is ${frac(n, d)} of ${total}?`, answer: String(n * each), wrong: [each === n * each ? each + 1 : each, total - n * each === n * each ? n * each + 2 : total - n * each, n * each + 1, total], topic: "Fractions" };
  },
  () => {
    const h = ri(1, 12), m = pick([0, 15, 30, 45]), add = pick([15, 30, 45, 60, 90, 120]);
    const tot = h * 60 + m + add;
    const at = (t: number) => clock(Math.floor(t / 60), t % 60);
    const hrs = add % 60 === 0 ? `${add / 60} hour${add > 60 ? "s" : ""}` : `${add} minutes`;
    return { prompt: `It is ${clock(h, m)}. What time will it be in ${hrs}?`, answer: at(tot), wrong: [at(tot + 60), at(tot - 30), at(tot + 15), clock(h, m)], topic: "Time" };
  },
  () => {
    const q = ri(1, 3), dm = ri(0, 4), nk = ri(0, 2), p = ri(0, 4);
    const total = q * 25 + dm * 10 + nk * 5 + p;
    const parts: string[] = [`${q} quarter${q > 1 ? "s" : ""}`];
    if (dm) parts.push(`${dm} dime${dm > 1 ? "s" : ""}`);
    if (nk) parts.push(`${nk} nickel${nk > 1 ? "s" : ""}`);
    if (p) parts.push(`${p} penn${p > 1 ? "ies" : "y"}`);
    return { prompt: `How many cents are ${parts.join(", ")} worth?`, answer: String(total), wrong: [total + 5, total - 5, total + 10, total + 1, q + dm + nk + p], topic: "Money" };
  },
  () => {
    const b = ri(3, 9), a = ri(3, 9), p = a * b;
    return { prompt: `? × ${b} = ${p}`, answer: String(a), wrong: [a + 1, a - 1, p - b, b === a ? b + 1 : b], topic: "Multiplication" };
  },
  () => {
    const n = ri(120, 980);
    const to = pick([10, 100]);
    const ans = Math.round(n / to) * to;
    return { prompt: `Round ${n} to the nearest ${to}.`, answer: String(ans), wrong: [ans + to, ans - to, n === ans ? n + 1 : n, ans + to / 2], topic: "Rounding" };
  },
  () => {
    const a = ri(200, 600), b = ri(50, 190), c = ri(20, 150);
    const ans = a - b + c;
    return { prompt: `${a} ${MINUS} ${b} + ${c} = ?`, answer: String(ans), wrong: [a - b - c, ans + 10, ans - 10, ans + 1], topic: "Plus and minus" };
  },
];

// ---------------- Grades 4-5 ----------------
const G45: (() => P)[] = [
  () => {
    const a = ri(13, 48), b = ri(6, 19), p = a * b;
    return { prompt: `${a} × ${b} = ?`, answer: String(p), wrong: [p + a, p - b, p + 10, p - 10], topic: "Multiplication" };
  },
  () => {
    const a = ri(120, 860), b = ri(3, 9), p = a * b;
    return { prompt: `${a} × ${b} = ?`, answer: String(p), wrong: [p + a, p - a, p + 10, p - 100], topic: "Multiplication" };
  },
  () => {
    const b = ri(4, 12), q = ri(12, 60), a = b * q;
    return { prompt: `${a} ÷ ${b} = ?`, answer: String(q), wrong: [q + 1, q - 1, q + 10, q - 10], topic: "Division" };
  },
  () => {
    const b = ri(3, 9), q = ri(6, 40), r = ri(1, b - 1), a = b * q + r;
    const ans = `${q} R ${r}`;
    return { prompt: `${a} ÷ ${b} = ? (quotient and remainder)`, answer: ans, wrong: [`${q} R ${(r % (b - 1)) + 1 === r ? (r % (b - 1)) : (r % (b - 1)) + 1}`, `${q + 1} R ${r}`, `${q - 1} R ${r}`, `${q} R ${r - 1}`], topic: "Remainders" };
  },
  () => {
    const d = pick([4, 5, 6, 8, 10, 12]);
    const a = ri(1, d - 2), b = ri(1, d - 1 - a);
    return { prompt: `${a}/${d} + ${b}/${d} = ?`, answer: frac(a + b, d), wrong: [`${a + b}/${d + d}`, frac(a + b + 1, d), `${a * b}/${d}`, frac(Math.abs(a - b) || d - 1, d)], topic: "Fractions" };
  },
  () => {
    const d = pick([2, 3, 4, 5]), k = ri(2, 4), n = ri(1, d - 1);
    return { prompt: `${n * k}/${d * k} = ?/${d}`, answer: String(n), wrong: [n + 1, n * k, n - 1 || d - 1, d - n], topic: "Equivalent fractions" };
  },
  () => {
    const pairs: [string, string][] = [["0.5", "1/2"], ["0.25", "1/4"], ["0.75", "3/4"], ["0.2", "1/5"], ["0.1", "1/10"], ["1.5", "3/2"], ["0.8", "4/5"], ["0.6", "3/5"]];
    const [dec, f] = pick(pairs);
    const [fn, fd] = f.split("/").map(Number) as [number, number];
    return { prompt: `Write ${dec} as a fraction.`, answer: f, wrong: [frac(fn + 1, fd) === f ? `${fn}/${fd + 1}` : frac(fn + 1, fd), "1/3", `${fn}/${fd + 1}`, "2/3"], topic: "Decimals" };
  },
  () => {
    const a = ri(11, 89) / 10, b = ri(11, 89) / 10, s = Math.round((a + b) * 10) / 10;
    return { prompt: `${a.toFixed(1)} + ${b.toFixed(1)} = ?`, answer: s.toFixed(1), wrong: [(s + 1).toFixed(1), (s - 0.1).toFixed(1), (s + 0.1).toFixed(1), (Math.round((a + b) * 10) / 100).toFixed(2)], topic: "Decimals" };
  },
  () => {
    const w = ri(4, 15), h = ri(3, 12);
    if (w === h) return G45[0]!();
    if (Math.random() < 0.5) return { prompt: `A rectangle is ${w} long and ${h} wide. What is its area?`, answer: String(w * h), wrong: [2 * (w + h), w + h, w * h + w, w * h - h], topic: "Area" };
    return { prompt: `A rectangle is ${w} long and ${h} wide. What is its perimeter?`, answer: String(2 * (w + h)), wrong: [w * h, w + h, 2 * (w + h) + 2, 2 * w + h], topic: "Perimeter" };
  },
  () => {
    const a = ri(20, 80), b = ri(15, 150 - a);
    const ans = 180 - a - b;
    return { prompt: `A triangle has angles of ${a}° and ${b}°. What is the third angle?`, answer: String(ans), wrong: [360 - a - b, a + b, ans + 10, ans - 10], topic: "Angles" };
  },
  () => {
    const d = pick([3, 4, 6, 8]);
    const n = ri(1, d - 1);
    const k = ri(2, 5);
    return { prompt: `${n}/${d} = ?/${d * k}`, answer: String(n * k), wrong: [n + k, n * k + 1, n * k - 1, d * k - n], topic: "Equivalent fractions" };
  },
  () => {
    const each = ri(3, 9), kids = ri(3, 8), total = each * kids;
    return { prompt: `${total} stickers are shared equally by ${kids} friends. How many does each get?`, answer: String(each), wrong: [each + 1, each - 1, total - kids, kids === each ? kids + 2 : kids], topic: "Division" };
  },
  () => {
    const h = ri(1, 12), m = pick([5, 10, 20, 25, 35, 40, 50]), add = ri(2, 5) * 10 + pick([0, 5]);
    const tot = h * 60 + m + add;
    const at = (t: number) => clock(Math.floor(t / 60), t % 60);
    return { prompt: `A movie starts at ${clock(h, m)} and lasts ${add} minutes. When does it end?`, answer: at(tot), wrong: [at(tot + 60), at(tot - 10), clock(h, m), at(tot + 5)], topic: "Time" };
  },
];

// ---------------- Grades 6-8 ----------------
const G68: (() => P)[] = [
  () => {
    const a = ri(-15, 15), b = ri(-15, 15), s = a + b;
    return { prompt: `${signed(a)} + ${signed(b)} = ?`, answer: String(s), wrong: [a - b, -s, s + 1, s - 1, Math.abs(a) + Math.abs(b)], topic: "Integers" };
  },
  () => {
    const a = ri(-12, 12), b = ri(-12, 12), d = a - b;
    return { prompt: `${signed(a)} ${MINUS} ${signed(b)} = ?`, answer: String(d), wrong: [a + b, -d, d + 1, d - 2], topic: "Integers" };
  },
  () => {
    const a = ri(-9, 9) || 3, b = ri(-9, 9) || -4, p = a * b;
    return { prompt: `${signed(a)} × ${signed(b)} = ?`, answer: String(p), wrong: [-p, p + a, a + b, p - b], topic: "Integers" };
  },
  () => {
    const d1 = pick([2, 3, 4, 5]), d2 = pick([2, 3, 4, 6]), n1 = ri(1, d1 * 2 - 1), n2 = ri(1, d2 * 2 - 1);
    const ans = frac(n1 * n2, d1 * d2);
    return { prompt: `${n1}/${d1} × ${n2}/${d2} = ?`, answer: ans, wrong: [frac(n1 + n2, d1 + d2), frac(n1 * d2, d1 * n2), `${n1 * n2}/${d1 * d2 + 1}`, frac(n1 * n2 + 1, d1 * d2)], topic: "Fractions" };
  },
  () => {
    const d1 = pick([2, 3, 4, 5]), d2 = pick([2, 3, 4, 6]), n1 = ri(1, d1 * 2 - 1), n2 = ri(1, d2 * 2 - 1);
    const ans = frac(n1 * d2, d1 * n2);
    return { prompt: `${n1}/${d1} ÷ ${n2}/${d2} = ?`, answer: ans, wrong: [frac(n1 * n2, d1 * d2), frac(d1 * n2, n1 * d2), frac(n1 * d2 + 1, d1 * n2), frac(n1 * d2, d1 * n2 + 1)], topic: "Fractions" };
  },
  () => {
    const pct = pick([5, 10, 15, 20, 25, 30, 40, 50, 60, 75]);
    const base = pick([20, 40, 60, 80, 120, 150, 200, 240, 300]);
    const ans = (pct * base) / 100;
    return { prompt: `What is ${pct}% of ${base}?`, answer: String(ans), wrong: [ans * 2, ans / 2, base - ans, ans + 10, pct + base / 10], topic: "Percents" };
  },
  () => {
    const a = ri(2, 6), b = ri(2, 7), k = ri(3, 12);
    return { prompt: `A recipe uses ${a} cups of flour for every ${b} cups of sugar. For ${a * k} cups of flour, how many cups of sugar?`, answer: String(b * k), wrong: [b * k + b, a * k, b + k, b * k - 1], topic: "Ratios" };
  },
  () => {
    const x = ri(-9, 12) || 4, a = ri(2, 9), b = ri(-15, 20), c = a * x + b;
    const bs = b < 0 ? `${MINUS} ${-b}` : `+ ${b}`;
    return { prompt: `Solve: ${a}x ${b === 0 ? "" : bs} = ${c}. What is x?`, answer: String(x), wrong: [x + 1, x - 1, -x || x + 2, c - b, Math.round((c + b) / a)], topic: "Equations" };
  },
  () => {
    const x = ri(2, 12);
    const a = ri(3, 7), c = ri(1, a - 1);
    const b = ri(-8, 8), d = (a - c) * x + b;
    const bs = b < 0 ? `${MINUS} ${-b}` : `+ ${b}`;
    const ds = d < 0 ? `${MINUS} ${-d}` : `+ ${d}`;
    return { prompt: `Solve: ${a}x ${b === 0 ? "" : bs} = ${c}x ${d === 0 ? "" : ds}. What is x?`, answer: String(x), wrong: [x + 1, x - 1, -x, d - b], topic: "Equations" };
  },
  () => {
    const a = ri(2, 9), b = ri(2, 9), c = ri(2, 12), ans = a + b * c;
    return { prompt: `${a} + ${b} × ${c} = ?`, answer: String(ans), wrong: [(a + b) * c, ans + b, ans - c, a * b + c], topic: "Order of operations" };
  },
  () => {
    const a = ri(2, 6), b = ri(2, 9), c = ri(1, 9), ans = a * (b + c) - c;
    return { prompt: `${a} × (${b} + ${c}) ${MINUS} ${c} = ?`, answer: String(ans), wrong: [a * (b + c) + c, a * b, ans + a, a * b + c], topic: "Order of operations" };
  },
  () => {
    const base = pick([2, 3, 4, 5, 6, 10]), e = base === 2 ? ri(3, 8) : base <= 4 ? ri(2, 4) : ri(2, 3);
    const ans = base ** e;
    const sup = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸"][e];
    return { prompt: `${base}${sup} = ?`, answer: String(ans), wrong: [base * e, ans + base, ans - base, base ** (e - 1)], topic: "Exponents" };
  },
  () => {
    const d = pick([2, 4, 5, 8]), n = ri(1, d - 1), whole = ri(2, 20) * d;
    const ans = Math.round((n / d) * whole * 1000) / 1000;
    return { prompt: `What is ${n}/${d} of ${whole}?`, answer: String(ans), wrong: [ans + 1, Math.round(whole / n), n * d, ans - 1], topic: "Fractions" };
  },
  () => {
    const a = ri(2, 20), b = ri(3, 25), ans = a + b;
    return { prompt: `|${MINUS}${a}| + ${b} = ?`, answer: String(ans), wrong: [b - a, a - b, ans + 1, -ans], topic: "Absolute value" };
  },
  () => {
    const price = pick([20, 40, 50, 60, 80, 120]), off = pick([10, 20, 25, 50]);
    const ans = price - (price * off) / 100;
    return { prompt: `A ${price}-coin shield is ${off}% off. What does it cost now?`, answer: String(ans), wrong: [(price * off) / 100, price - off, ans + 5, price], topic: "Percents" };
  },
];

const BY_GRADE: Record<GradeBand, (() => P)[]> = { k1: K1, g23: G23, g45: G45, g68: G68 };

let lastPrompt = "";

/** A problem at the level of the chosen grade (never the same prompt twice in a row). */
export function makeGradeProblem(grade: GradeBand): MathProblem {
  const pool = BY_GRADE[grade] ?? G23;
  let p = finish(pick(pool)());
  for (let i = 0; i < 6 && p.prompt === lastPrompt; i++) p = finish(pick(pool)());
  lastPrompt = p.prompt;
  return p;
}
