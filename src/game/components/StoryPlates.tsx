/**
 * NUM-56 STORYBOOK PLATES (Kal): drawn, non-realistic storybook pictures for story cutscenes. Original hand-painted-style
 * SVG (soft gouache layers, warm ink lines, a paper vignette); no copied art or symbols. iPad-safe: plain DOM SVG, no
 * filters or WebGL; only opacity / transform change per frame. StoryOverlay shows them from storyView().book.
 */
import type { ReactNode } from "react";
import type { BookView, PlateId } from "../world3d/storybookCine";

const INK = "#3b2a1a";
const ink = { stroke: INK, strokeWidth: 2.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const line = { fill: "none", ...ink };

/** A puffy round tree: dark base, mid and light dabs, ink outline, a trunk. fruit = apple colour (or none). */
function Tree({ x, y, s = 1, leaf = ["#4f7a34", "#6f9a3e", "#9cc25a"], fruit, fruitR = 7, glow }: { x: number; y: number; s?: number; leaf?: string[]; fruit?: string; fruitR?: number; glow?: string }) {
  const blobs: [number, number, number][] = [[-30, -70, 30], [0, -88, 34], [30, -70, 30], [-14, -54, 26], [16, -52, 26]];
  const apples: [number, number][] = [[-30, -60], [-6, -86], [22, -74], [8, -50], [-18, -78], [36, -58]];
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      {glow ? <circle cx={0} cy={-70} r={78} fill={glow} opacity={0.35} /> : null}
      {glow ? <circle cx={0} cy={-70} r={56} fill={glow} opacity={0.3} /> : null}
      <path d="M-7 0 Q-5 -30 -10 -50 L10 -50 Q5 -30 8 0 Z" fill="#7a5232" {...ink} />
      {blobs.map(([bx, by, r], i) => <circle key={i} cx={bx} cy={by} r={r} fill={leaf[0]} />)}
      {blobs.map(([bx, by, r], i) => <circle key={"m" + i} cx={bx - 4} cy={by - 5} r={r * 0.78} fill={leaf[1]} />)}
      {blobs.map(([bx, by, r], i) => <circle key={"h" + i} cx={bx - 9} cy={by - 11} r={r * 0.4} fill={leaf[2]} opacity={0.85} />)}
      <path d="M-58 -66 Q-62 -100 -30 -104 Q-14 -126 12 -120 Q40 -124 50 -98 Q66 -84 58 -60 Q60 -36 30 -34 Q0 -26 -30 -34 Q-60 -38 -58 -66 Z" fill="none" stroke={INK} strokeWidth={2.2} strokeLinejoin="round" />
      {fruit ? apples.map(([ax, ay], i) => (
        <g key={"a" + i}>
          <circle cx={ax} cy={ay} r={fruitR} fill={fruit} stroke={INK} strokeWidth={1.6} />
          <circle cx={ax - fruitR * 0.35} cy={ay - fruitR * 0.35} r={fruitR * 0.3} fill="#fff4c8" opacity={0.8} />
        </g>
      )) : null}
    </g>
  );
}

/** A little girl (Gran when she was small): braids, a dress, an apron. */
function Girl({ x, y, s = 1, dress = "#c8584a", hair = "#7a4a2a", arms = "basket" }: { x: number; y: number; s?: number; dress?: string; hair?: string; arms?: "basket" | "up" | "sad" }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      <path d="M-6 0 L-6 14 M6 0 L6 14" {...line} strokeWidth={3} />
      <path d="M-16 2 Q-12 -26 0 -32 Q12 -26 16 2 Z" fill={dress} {...ink} />
      <path d="M-8 -2 Q0 -24 8 -2 Z" fill="#f4ead0" opacity={0.9} />
      {arms === "up" ? <path d="M-10 -24 L-22 -44 M10 -24 L22 -44" {...line} strokeWidth={3} /> : null}
      {arms === "sad" ? <path d="M-10 -24 L-6 -10 M10 -24 L6 -12" {...line} strokeWidth={3} /> : null}
      {arms === "basket" ? (
        <g>
          <path d="M10 -24 L20 -12 M-10 -24 L-2 -12" {...line} strokeWidth={3} />
          <path d="M-6 -14 L24 -14 L20 0 L-2 0 Z" fill="#c89a52" {...ink} />
          <path d="M0 -14 Q9 -30 18 -14" {...line} strokeWidth={2} />
          <circle cx={4} cy={-17} r={6} fill="#f2b233" stroke={INK} strokeWidth={1.4} />
          <circle cx={14} cy={-18} r={6} fill="#e8a028" stroke={INK} strokeWidth={1.4} />
        </g>
      ) : null}
      <circle cx={0} cy={-42} r={11} fill="#f3dcc0" {...ink} />
      <path d="M-11 -44 Q-10 -56 0 -55 Q10 -56 11 -44 Q6 -50 0 -49 Q-6 -50 -11 -44 Z" fill={hair} {...ink} strokeWidth={1.8} />
      <path d="M-11 -44 Q-17 -36 -14 -26 M11 -44 Q17 -36 14 -26" stroke={hair} strokeWidth={4} fill="none" strokeLinecap="round" />
      <circle cx={-4} cy={-42} r={1.4} fill={INK} />
      <circle cx={4} cy={-42} r={1.4} fill={INK} />
      {arms === "sad" ? <path d="M-3 -36 Q0 -38 3 -36" {...line} strokeWidth={1.4} /> : <path d="M-3 -37 Q0 -34 3 -37" {...line} strokeWidth={1.4} />}
      <circle cx={-7} cy={-38} r={2.2} fill="#ee9a8a" opacity={0.6} />
      <circle cx={7} cy={-38} r={2.2} fill="#ee9a8a" opacity={0.6} />
    </g>
  );
}

/** A miner: round helmet with a lamp, a vest, a pickaxe (or arms up in surprise / over the head). */
function Miner({ x, y, s = 1, pose = "pick", flip = false }: { x: number; y: number; s?: number; pose?: "pick" | "duck" | "wow"; flip?: boolean }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + (flip ? -s : s) + " " + s + ")"}>
      <path d="M-7 0 L-8 16 M7 0 L8 16" {...line} strokeWidth={3.4} />
      <path d="M-15 2 Q-15 -28 0 -30 Q15 -28 15 2 Z" fill="#5a6a8a" {...ink} />
      <path d="M-8 -28 L-8 0 M8 -28 L8 0" stroke="#3e4a64" strokeWidth={2} />
      {pose === "pick" ? (
        <g>
          <path d="M12 -22 L26 -36" {...line} strokeWidth={3} />
          <path d="M24 -48 L30 -24" stroke="#7a5232" strokeWidth={4} strokeLinecap="round" />
          <path d="M14 -48 Q27 -56 40 -46" fill="none" stroke="#8a8f98" strokeWidth={5} strokeLinecap="round" />
          <path d="M-12 -22 L-20 -8" {...line} strokeWidth={3} />
        </g>
      ) : null}
      {pose === "duck" ? <path d="M-12 -22 L-14 -48 L-2 -52 M12 -22 L14 -48 L2 -52" {...line} strokeWidth={3} /> : null}
      {pose === "wow" ? <path d="M-12 -22 L-26 -46 M12 -22 L26 -46" {...line} strokeWidth={3} /> : null}
      <circle cx={0} cy={-40} r={11} fill="#efd2b0" {...ink} />
      <path d="M-13 -42 Q-12 -58 0 -58 Q12 -58 13 -42 Z" fill="#d8a03a" {...ink} />
      <path d="M-15 -42 L15 -42" {...line} strokeWidth={3} />
      <circle cx={0} cy={-51} r={3.6} fill="#fff3b0" stroke={INK} strokeWidth={1.4} />
      <circle cx={-4} cy={-38} r={1.4} fill={INK} />
      <circle cx={4} cy={-38} r={1.4} fill={INK} />
      {pose === "wow" ? <ellipse cx={0} cy={-32} rx={2.6} ry={3.2} fill={INK} /> : <path d="M-3 -33 Q0 -30 3 -33" {...line} strokeWidth={1.4} />}
      <path d="M-9 -30 Q0 -24 9 -30" fill="none" stroke="#8a6a4a" strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

/** A hooded First One with a staff and a little light. */
function Elder({ x, y, s = 1, robe = "#6a5aa0" }: { x: number; y: number; s?: number; robe?: string }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      <path d="M-14 0 Q-12 -30 0 -40 Q12 -30 14 0 Z" fill={robe} {...ink} />
      <path d="M-9 -34 Q0 -52 9 -34 Q0 -38 -9 -34 Z" fill={robe} {...ink} />
      <ellipse cx={0} cy={-34} rx={5} ry={4} fill="#2a2030" />
      <path d="M12 -24 L20 4" stroke="#7a5232" strokeWidth={3} strokeLinecap="round" />
      <circle cx={11} cy={-28} r={7} fill="#ffe08a" opacity={0.45} />
      <circle cx={11} cy={-28} r={3} fill="#fff3c0" />
    </g>
  );
}

function Stars({ seed = 1, n = 40, h = 180 }: { seed?: number; n?: number; h?: number }) {
  const out: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i * 97 * seed + 31) % 640, y = (i * 53 * seed + 17) % h, r = 0.8 + ((i * 7) % 3) * 0.6;
    out.push(<circle key={i} cx={x} cy={y} r={r} fill="#fff8dc" opacity={0.55 + ((i * 3) % 4) * 0.12} />);
  }
  return <g>{out}</g>;
}

/** Soft painterly dabs (brush texture) in one colour over an area. */
function Dabs({ color, y0, y1, n = 26, seed = 1, op = 0.18 }: { color: string; y0: number; y1: number; n?: number; seed?: number; op?: number }) {
  const out: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i * 131 * seed + 47) % 660 - 10, y = y0 + ((i * 71 * seed) % Math.max(1, y1 - y0));
    out.push(<ellipse key={i} cx={x} cy={y} rx={18 + ((i * 13) % 20)} ry={5 + ((i * 5) % 6)} fill={color} opacity={op} />);
  }
  return <g>{out}</g>;
}

function Plate({ id, k }: { id: PlateId; k: string }) {
  const g = (n: string) => id + "-" + k + "-" + n;
  switch (id) {
    case "orchardGold":
      return (
        <g>
          <defs>
            <linearGradient id={g("sky")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff0bf" /><stop offset="0.6" stopColor="#ffd27a" /><stop offset="1" stopColor="#f5b45a" /></linearGradient>
            <radialGradient id={g("sun")}><stop offset="0" stopColor="#fffbe6" /><stop offset="0.35" stopColor="#ffe9a0" stopOpacity="0.9" /><stop offset="1" stopColor="#ffd27a" stopOpacity="0" /></radialGradient>
          </defs>
          <rect width="640" height="400" fill={"url(#" + g("sky") + ")"} />
          <circle cx="500" cy="118" r="120" fill={"url(#" + g("sun") + ")"} />
          <circle cx="500" cy="118" r="34" fill="#fff6d0" stroke="#e8b84a" strokeWidth={2} />
          <path d="M0 230 Q120 180 250 215 Q380 170 520 205 Q590 190 640 200 L640 400 L0 400 Z" fill="#d8c070" />
          <path d="M0 265 Q150 230 300 255 Q450 225 640 250 L640 400 L0 400 Z" fill="#b8c25c" />
          <Dabs color="#f4e08a" y0={240} y1={300} seed={2} op={0.35} />
          <path d="M0 305 Q200 280 360 300 Q520 282 640 296 L640 400 L0 400 Z" fill="#94b24a" />
          <Dabs color="#cfe07a" y0={310} y1={390} seed={3} op={0.3} />
          <path d="M150 60 q8 -6 16 0 q8 -6 16 0 M210 84 q6 -5 12 0 q6 -5 12 0" {...line} strokeWidth={2} />
          <Tree x={95} y={300} s={1.05} leaf={["#6f8a2c", "#a8b640", "#e2d05a"]} fruit="#f2b233" fruitR={10} />
          <Tree x={235} y={276} s={0.8} leaf={["#6f8a2c", "#a8b640", "#e2d05a"]} fruit="#f2b233" fruitR={10} />
          <Tree x={540} y={310} s={1.15} leaf={["#6f8a2c", "#a8b640", "#e2d05a"]} fruit="#f2b233" fruitR={10} />
          <Tree x={410} y={270} s={0.7} leaf={["#6f8a2c", "#a8b640", "#e2d05a"]} fruit="#f2b233" fruitR={10} />
          <g>
            <circle cx="352" cy="252" r="24" fill="#f2b233" {...ink} />
            <circle cx="344" cy="243" r="7" fill="#fff4c8" opacity={0.8} />
            <path d="M352 228 Q354 218 360 214" {...line} />
            <path d="M358 220 Q370 212 376 220 Q366 226 358 220 Z" fill="#7aa23a" {...ink} strokeWidth={1.8} />
          </g>
          <Girl x={306} y={272} s={1.5} />
        </g>
      );
    case "orchardGlow":
      return (
        <g>
          <defs>
            <linearGradient id={g("sky")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1c2452" /><stop offset="0.55" stopColor="#3b3f7a" /><stop offset="1" stopColor="#6a5a8a" /></linearGradient>
          </defs>
          <rect width="640" height="400" fill={"url(#" + g("sky") + ")"} />
          <Stars n={46} h={190} />
          <path d="M560 52 a26 26 0 1 0 18 44 a20 20 0 1 1 -18 -44 Z" fill="#fff2c4" />
          <path d="M0 270 Q160 236 320 262 Q480 232 640 258 L640 400 L0 400 Z" fill="#2e3a4a" />
          <path d="M0 315 Q200 290 380 310 Q520 296 640 306 L640 400 L0 400 Z" fill="#26323a" />
          <Tree x={120} y={300} s={1} leaf={["#2e4a3a", "#4a6a44", "#7a9a52"]} fruit="#f6c24a" fruitR={9} glow="#ffd27a" />
          <Tree x={300} y={276} s={0.85} leaf={["#2e4a3a", "#4a6a44", "#7a9a52"]} fruit="#f6c24a" fruitR={9} glow="#ffd27a" />
          <Tree x={500} y={304} s={1.1} leaf={["#2e4a3a", "#4a6a44", "#7a9a52"]} fruit="#f6c24a" fruitR={9} glow="#ffd27a" />
          {[[200, 220], [250, 250], [420, 230], [460, 200], [380, 280], [160, 210], [560, 240], [80, 240]].map(([fx, fy], i) => (
            <g key={i}><circle cx={fx} cy={fy} r={7} fill="#ffe58a" opacity={0.3} /><circle cx={fx} cy={fy} r={2.4} fill="#fff6c0" /></g>
          ))}
          <g>
            <path d="M24 330 L24 280 L64 252 L104 280 L104 330 Z" fill="#8a6a52" {...ink} />
            <path d="M16 284 L64 246 L112 284" fill="none" stroke="#5a3a2a" strokeWidth={6} strokeLinecap="round" />
            <rect x="52" y="292" width="22" height="18" fill="#ffd27a" stroke={INK} strokeWidth={2} />
            <path d="M63 292 L63 310 M52 301 L74 301" stroke={INK} strokeWidth={1.6} />
          </g>
          <Girl x={392} y={272} s={1.3} dress="#7a5aa8" arms="up" />
        </g>
      );
    case "orchardGrey":
      return (
        <g>
          <defs>
            <linearGradient id={g("sky")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c4beb2" /><stop offset="1" stopColor="#9a948c" /></linearGradient>
          </defs>
          <rect width="640" height="400" fill={"url(#" + g("sky") + ")"} />
          <path d="M0 250 Q150 222 320 244 Q480 222 640 240 L640 400 L0 400 Z" fill="#a8a488" />
          <path d="M0 300 Q200 280 380 296 Q520 284 640 292 L640 400 L0 400 Z" fill="#8e9272" />
          <Dabs color="#c8c4b0" y0={250} y1={380} seed={5} op={0.25} />
          <Tree x={110} y={300} s={0.95} leaf={["#6a7254", "#848a66", "#a2a682"]} fruit="#b89a52" fruitR={4} />
          <Tree x={300} y={280} s={0.75} leaf={["#6a7254", "#848a66", "#a2a682"]} fruit="#b89a52" fruitR={4} />
          <Tree x={520} y={306} s={1.05} leaf={["#6a7254", "#848a66", "#a2a682"]} fruit="#b89a52" fruitR={4} />
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={i} d={"M" + (90 + i * 110) + " " + (220 - (i % 2) * 20) + " C" + (160 + i * 110) + " " + (160 - i * 6) + " " + (220 + i * 90) + " " + (210 - i * 10) + " " + (300 + i * 80) + " " + (130 - i * 14)} fill="none" stroke="#f2c650" strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" opacity={0.75} />
          ))}
          {[[620, 110], [596, 80], [630, 150]].map(([fx, fy], i) => <circle key={i} cx={fx} cy={fy} r={4} fill="#f6d77a" opacity={0.6} />)}
          <Girl x={330} y={272} s={1.4} dress="#9a6a62" arms="sad" />
          <circle cx="339" cy="256" r="5" fill="#b89a52" stroke={INK} strokeWidth={1.4} />
        </g>
      );
    case "mineRoad":
      return (
        <g>
          <defs>
            <linearGradient id={g("sky")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9fc4e8" /><stop offset="1" stopColor="#f2d8a8" /></linearGradient>
            <radialGradient id={g("door")}><stop offset="0" stopColor="#fff2b0" /><stop offset="0.6" stopColor="#f5b44a" /><stop offset="1" stopColor="#c8742a" /></radialGradient>
          </defs>
          <rect width="640" height="400" fill={"url(#" + g("sky") + ")"} />
          <path d="M0 220 L90 120 L160 190 L250 90 L330 170 L420 70 L520 170 L600 110 L640 150 L640 400 L0 400 Z" fill="#8a8ab0" opacity={0.7} />
          <path d="M-20 400 L-20 300 L140 160 L300 110 L470 180 L660 280 L660 400 Z" fill="#a8825a" {...ink} />
          <Dabs color="#c8a070" y0={180} y1={330} seed={7} op={0.35} />
          <path d="M260 140 L340 140 L344 210 L256 210 Z" fill="#7a6a5a" {...ink} />
          <path d="M268 210 L268 160 Q300 126 332 160 L332 210 Z" fill={"url(#" + g("door") + ")"} {...ink} />
          <circle cx="300" cy="128" r="9" fill="#e8c860" stroke={INK} strokeWidth={2} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * Math.PI * 2; return <path key={i} d={"M" + (300 + Math.cos(a) * 12) + " " + (128 + Math.sin(a) * 12) + " L" + (300 + Math.cos(a) * 18) + " " + (128 + Math.sin(a) * 18)} stroke={INK} strokeWidth={1.8} strokeLinecap="round" />; })}
          <path d="M300 212 Q230 240 330 266 Q440 296 270 330 Q160 356 260 400" fill="none" stroke="#e6cf9a" strokeWidth={26} strokeLinecap="round" />
          <path d="M300 212 Q230 240 330 266 Q440 296 270 330 Q160 356 260 400" fill="none" stroke={INK} strokeWidth={1.6} strokeDasharray="10 14" />
          <Elder x={352} y={236} s={0.9} />
          <Elder x={306} y={258} s={1.05} robe="#4a7a8a" />
          <Elder x={384} y={274} s={1.2} robe="#8a5a6a" />
        </g>
      );
    case "mineShake":
      return (
        <g>
          <defs>
            <radialGradient id={g("cave")} cx="0.5" cy="0.55" r="0.75"><stop offset="0" stopColor="#8a6a4a" /><stop offset="0.7" stopColor="#4a362a" /><stop offset="1" stopColor="#2a1e18" /></radialGradient>
          </defs>
          <rect width="640" height="400" fill={"url(#" + g("cave") + ")"} />
          <path d="M0 0 L640 0 L640 70 Q520 40 420 80 Q320 30 200 76 Q90 40 0 80 Z" fill="#3a2a20" />
          <path d="M0 330 Q200 300 320 320 Q460 300 640 326 L640 400 L0 400 Z" fill="#6a5040" {...ink} />
          <path d="M140 336 L190 352 L220 340 L262 362 M420 330 L450 346 L500 336" fill="none" stroke={INK} strokeWidth={2.4} />
          {[[120, 110, 22, -20], [230, 70, 30, 15], [470, 90, 26, 30], [560, 150, 18, -10], [380, 150, 16, 0], [180, 190, 14, 25]].map(([rx, ry, r, a], i) => (
            <g key={i} transform={"translate(" + rx + " " + ry + ") rotate(" + a + ")"}>
              <path d={"M" + -r + " 0 L" + -r * 0.4 + " " + -r * 0.9 + " L" + r * 0.7 + " " + -r * 0.7 + " L" + r + " " + r * 0.2 + " L" + r * 0.2 + " " + r * 0.9 + " L" + -r * 0.8 + " " + r * 0.6 + " Z"} fill="#9a8268" {...ink} />
              <path d={"M" + -r * 0.3 + " " + -r * 0.5 + " L" + r * 0.4 + " " + -r * 0.4} stroke="#c8b090" strokeWidth={3} strokeLinecap="round" />
              <path d={"M" + -r * 1.4 + " " + -r * 1.6 + " L" + -r * 1.1 + " " + -r * 1.1 + " M0 " + -r * 1.9 + " L0 " + -r * 1.3 + " M" + r * 1.4 + " " + -r * 1.6 + " L" + r * 1.1 + " " + -r * 1.1} stroke="#f0e0c0" strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />
            </g>
          ))}
          {[[150, 330], [470, 326], [330, 318]].map(([dx, dy], i) => (
            <g key={"d" + i} opacity={0.55}><ellipse cx={dx} cy={dy} rx={46} ry={14} fill="#c8b08a" /><ellipse cx={dx + 20} cy={dy - 12} rx={26} ry={12} fill="#d8c4a0" /></g>
          ))}
          <path d="M60 230 q10 -8 20 0 q10 8 20 0 M560 230 q10 -8 20 0 q10 8 20 0 M80 260 q10 -8 20 0 M540 262 q10 -8 20 0" {...line} stroke="#f0e0c0" strokeWidth={2.4} />
          <Miner x={320} y={290} s={1.6} pose="duck" />
        </g>
      );
    case "mineGlow":
      return (
        <g>
          <defs>
            <radialGradient id={g("cave")} cx="0.5" cy="0.45" r="0.8"><stop offset="0" stopColor="#7a5a3a" /><stop offset="1" stopColor="#24180f" /></radialGradient>
            <radialGradient id={g("glow")}><stop offset="0" stopColor="#fff6c8" stopOpacity="0.95" /><stop offset="0.4" stopColor="#ffd060" stopOpacity="0.55" /><stop offset="1" stopColor="#ffb030" stopOpacity="0" /></radialGradient>
          </defs>
          <rect width="640" height="400" fill={"url(#" + g("cave") + ")"} />
          <circle cx="330" cy="170" r="190" fill={"url(#" + g("glow") + ")"} />
          <path d="M200 40 L250 120 L230 170 L300 210 L280 260 L340 300 M250 120 L320 110 L360 150 L430 130 M300 210 L380 200 L420 240" fill="none" stroke="#ffe27a" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M200 40 L250 120 L230 170 L300 210 L280 260 L340 300 M250 120 L320 110 L360 150 L430 130 M300 210 L380 200 L420 240" fill="none" stroke="#fffbe6" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          {[[360, 150, 1], [420, 240, 0.8], [240, 170, 0.9], [300, 260, 0.7]].map(([cx, cy, sc], i) => (
            <g key={i} transform={"translate(" + cx + " " + cy + ") scale(" + sc + ")"}>
              <path d="M0 -26 L12 -4 L0 24 L-12 -4 Z" fill="#ffd860" fillOpacity={0.85} {...ink} strokeWidth={2} />
              <path d="M-12 -4 L12 -4 M0 -26 L0 24" stroke={INK} strokeWidth={1.2} />
            </g>
          ))}
          {[[180, 120], [470, 90], [520, 200], [140, 230], [400, 60], [260, 70]].map(([sx2, sy2], i) => (
            <path key={"s" + i} d={"M" + sx2 + " " + (sy2 - 8) + " L" + (sx2 + 2) + " " + (sy2 - 2) + " L" + (sx2 + 8) + " " + sy2 + " L" + (sx2 + 2) + " " + (sy2 + 2) + " L" + sx2 + " " + (sy2 + 8) + " L" + (sx2 - 2) + " " + (sy2 + 2) + " L" + (sx2 - 8) + " " + sy2 + " L" + (sx2 - 2) + " " + (sy2 - 2) + " Z"} fill="#fff6c0" />
          ))}
          <path d="M0 336 Q200 312 330 328 Q470 310 640 334 L640 400 L0 400 Z" fill="#5a4030" {...ink} />
          <Miner x={200} y={290} s={1.5} pose="wow" />
        </g>
      );
  }
  return null;
}

/** One plate on the page, with the paper vignette and a slow push. */
function PlateLayer({ id, k, opacity, push, out }: { id: PlateId; k: string; opacity: number; push: number; out: boolean }) {
  const sc = out ? 1.06 + (push - 1) * 0.12 : 1.02 + push * 0.04;
  const tx = out ? 0 : (push - 0.5) * -1.2;
  return (
    <div
      className="absolute inset-0"
      data-plate={id}
      style={{ opacity, transform: "translate3d(" + tx.toFixed(2) + "%,0,0) scale(" + sc.toFixed(4) + ")", willChange: "opacity, transform" }}
    >
      <svg viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <radialGradient id={"paper-" + k} cx="0.5" cy="0.5" r="0.72">
            <stop offset="0.62" stopColor="#f1e2c0" stopOpacity="0" />
            <stop offset="1" stopColor="#e6d2a6" stopOpacity="0.75" />
          </radialGradient>
        </defs>
        <Plate id={id} k={k} />
        <rect width="640" height="400" fill={"url(#paper-" + k + ")"} />
        <rect x="8" y="8" width="624" height="384" rx="6" fill="none" stroke="#5a3e22" strokeWidth={2} opacity={0.35} />
      </svg>
    </div>
  );
}

/** The storybook layer: the plate (and the next one crossfading over it), fading in from / dissolving back into 3D. */
export function StoryPlates({ book }: { book: BookView }) {
  if (!book.a || book.k <= 0.003) return null;
  return (
    <div className="story-plates pointer-events-none absolute inset-0 overflow-hidden bg-[#f1e2c0]" style={{ opacity: book.k }} data-book={book.b ?? book.a}>
      <PlateLayer id={book.a} k="a" opacity={1} push={book.b ? 1 : book.push} out={book.out} />
      {book.b ? <PlateLayer id={book.b} k="b" opacity={book.mix} push={book.push} out={false} /> : null}
    </div>
  );
}
