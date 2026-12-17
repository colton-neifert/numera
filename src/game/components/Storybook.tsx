/**
 * Run 220: old-paper storybook opening. Tap to turn, Skip to close. Narration text only (no mumbles).
 * Original hand-drawn-style SVG art. iPad-safe: plain DOM/SVG, no WebGL.
 */
import { useEffect, useState } from "react";
import { live } from "../world3d/live";
import { useGame } from "../store";
import { STORYBOOK_PAGES, STORYBOOK_QUEST, ENDING_PAGES, ENDING_QUEST, storybookShouldOpen, type StoryPic } from "../storybookPages";
import { towerOutSpot } from "../world3d/farDoor";
import { playStoryCine } from "../world3d/StoryCine";

const INK = "#3b2a1a";
const k = { stroke: INK, strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const s = { fill: "none", ...k };

function Wizard({ x, hat }: { x: number; hat: string }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d={`M-18 170 Q-14 120 0 104 Q14 120 18 170 Z`} fill={hat} opacity={0.55} {...k} fillOpacity={0.55} />
      <path d="M-14 104 L0 62 L14 104 Z" fill={hat} {...k} fillOpacity={0.7} />
      <circle cx={0} cy={100} r={9} fill="#f3dfc0" {...k} />
      <path d="M-7 104 Q0 128 7 104" fill="#f4f1e8" {...k} />
      <path d="M18 128 L30 96" {...s} />
      <circle cx={31} cy={92} r={3} fill="#e8b84a" stroke={INK} strokeWidth={2} />
    </g>
  );
}

function Crystal({ cx, cy, glow }: { cx: number; cy: number; glow: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={46} fill={glow} opacity={0.22} />
      <circle cx={cx} cy={cy} r={28} fill={glow} opacity={0.3} />
      <path d={`M${cx} ${cy - 30} L${cx + 16} ${cy - 4} L${cx} ${cy + 30} L${cx - 16} ${cy - 4} Z`} fill={glow} fillOpacity={0.75} {...k} />
      <path d={`M${cx - 16} ${cy - 4} L${cx + 16} ${cy - 4} M${cx} ${cy - 30} L${cx} ${cy + 30}`} {...s} strokeWidth={1.5} />
    </g>
  );
}

function Dragon({ x, y, sc = 1, gold = false }: { x: number; y: number; sc?: number; gold?: boolean }) {
  // Run 221: a clear dragon (S-neck, horns, bat wing, legs, tail spade), not a slug.
  return (
    <g transform={`translate(${x} ${y}) scale(${sc})`} strokeLinecap="round" strokeLinejoin="round">
      {/* tail + diamond spade */}
      <path d="M-20 12 C-46 22 -70 6 -88 18" fill="none" stroke={INK} strokeWidth={5} />
      <path d="M-86 16 L-112 6 L-98 22 L-114 30 L-84 26 Z" fill="#2a2234" fillOpacity={0.9} {...k} />
      {/* hind and fore legs */}
      <path d="M-16 16 L-24 44 L-12 44 L-6 20 Z" fill="#2a2234" fillOpacity={0.88} {...k} />
      <path d="M16 18 L12 46 L26 46 L26 20 Z" fill="#2a2234" fillOpacity={0.88} {...k} />
      <path d="M-24 44 L-28 44 M-12 44 L-8 44 M12 46 L8 46 M26 46 L30 46" {...s} strokeWidth={2} />
      {/* body */}
      <path d="M-24 4 C-26 -12 6 -20 30 -8 C42 -2 40 16 18 24 C-2 30 -26 22 -24 4 Z" fill="#2a2234" fillOpacity={0.9} {...k} />
      {/* S-neck: dips back, then lifts to the head */}
      <path d="M24 -8 C10 -28 28 -44 50 -36 C62 -30 54 -16 70 -22 C80 -26 86 -40 76 -50 C70 -56 62 -52 58 -46 C50 -36 38 -28 32 -14 C30 -10 28 -8 24 -8 Z" fill="#2a2234" fillOpacity={0.9} {...k} />
      {/* head + jaws */}
      <path d="M70 -52 C76 -64 96 -60 112 -46 L98 -42 L114 -38 L94 -34 C84 -32 74 -36 70 -46 Z" fill="#2a2234" fillOpacity={0.92} {...k} />
      {/* two swept horns */}
      <path d="M76 -58 L66 -82 L82 -60 Z" fill="#2a2234" {...k} />
      <path d="M86 -60 L84 -86 L96 -58 Z" fill="#2a2234" {...k} />
      {/* bat wing with finger bones and a scalloped edge */}
      <path d="M6 -8 L-10 -70 L16 -42 L30 -86 L42 -40 L68 -66 L40 -14 L22 -6 Z" fill="#2a2234" fillOpacity={0.55} {...k} />
      <path d="M6 -8 L-10 -70 M6 -8 L16 -42 M6 -8 L30 -86 M6 -8 L68 -66" {...s} strokeWidth={2.2} />
      <path d="M-10 -70 Q3 -56 16 -42 Q23 -64 30 -86 Q36 -54 42 -40 Q55 -53 68 -66" fill="none" stroke={INK} strokeWidth={2} />
      <circle cx={98} cy={-48} r={2.7} fill={gold ? "#ffcc40" : "#b070ff"} />
      {gold ? <path d="M-30 -20 C-10 -40 40 -50 70 -40 M-24 26 C0 34 30 30 44 18" stroke="#e8b040" strokeWidth={2.5} fill="none" strokeDasharray="5 5" /> : null}
    </g>
  );
}

/** Run 253: a little kid (hero or Pip) in ink. */
function Kid({ x, y, hair, tunic, scarf, wave = false, sc = 1 }: { x: number; y: number; hair: string; tunic: string; scarf?: string; wave?: boolean; sc?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${sc})`}>
      <path d="M-9 0 L-7 -22 L7 -22 L9 0 Z" fill={tunic} fillOpacity={0.75} {...k} />
      <path d="M-5 0 L-5 12 M5 0 L5 12" {...s} />
      <path d={wave ? "M7 -18 L16 -32" : "M7 -18 L12 -6"} {...s} />
      <path d="M-7 -18 L-12 -6" {...s} />
      <circle cx={0} cy={-30} r={8} fill="#f3dfc0" {...k} />
      <path d="M-8 -32 Q-6 -42 0 -40 Q6 -42 8 -32 Q4 -36 0 -35 Q-4 -36 -8 -32 Z" fill={hair} {...k} strokeWidth={2} />
      {scarf ? <path d="M-7 -22 Q0 -18 7 -22 L10 -12 L6 -13" fill={scarf} stroke={INK} strokeWidth={2} /> : null}
      <path d="M-3 -27 Q0 -24 3 -27" {...s} strokeWidth={1.5} />
    </g>
  );
}

function Pic({ pic }: { pic: StoryPic }) {
  switch (pic) {
    case "wizards":
      return (
        <g>
          <path d="M20 172 Q160 160 300 172" {...s} />
          <Wizard x={90} hat="#4a6ab0" />
          <Wizard x={160} hat="#7a4a9a" />
          <Wizard x={230} hat="#3a8a6a" />
          <path d="M120 70 l4 -8 l4 8 M196 58 l4 -8 l4 8" {...s} strokeWidth={2} />
        </g>
      );
    case "crystal":
      return (
        <g>
          <path d="M20 160 Q80 130 140 150 Q200 120 300 150" {...s} />
          {[40, 70, 250, 280].map((x) => <path key={x} d={`M${x} 160 L${x + 10} 124 L${x + 20} 160 Z`} fill="#3c6a4a" fillOpacity={0.5} {...k} />)}
          <Crystal cx={160} cy={84} glow="#f2c64a" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i / 8) * Math.PI * 2;
            return <path key={i} d={`M${160 + Math.cos(a) * 52} ${84 + Math.sin(a) * 52} L${160 + Math.cos(a) * 70} ${84 + Math.sin(a) * 70}`} stroke="#d9a630" strokeWidth={2.5} strokeLinecap="round" />;
          })}
        </g>
      );
    case "shadow":
      return (
        <g>
          <Crystal cx={230} cy={70} glow="#8a5ad0" />
          <path d="M200 90 Q160 110 140 100 Q120 90 100 110" stroke="#5a3a8a" strokeWidth={3} fill="none" strokeDasharray="6 6" />
          <Dragon x={120} y={130} />
        </g>
      );
    case "tower":
      return (
        <g>
          <path d="M20 176 Q160 166 300 176" {...s} />
          <path d="M140 176 L148 60 L172 60 L180 176 Z" fill="#5a5560" fillOpacity={0.6} {...k} />
          <path d="M140 60 L140 50 L148 50 L148 56 L156 56 L156 50 L164 50 L164 56 L172 56 L172 50 L180 50 L180 60 Z" fill="#5a5560" fillOpacity={0.6} {...k} />
          {[90, 120, 150].map((y) => <path key={y} d={`M158 ${y} l0 10`} stroke="#9a6ad8" strokeWidth={3} strokeLinecap="round" />)}
          <Crystal cx={160} cy={36} glow="#9a6ad8" />
          <Dragon x={196} y={56} sc={0.55} />
        </g>
      );
    case "wake":
      return (
        <g>
          <path d="M40 150 L280 150 L280 170 L40 170 Z" fill="#c88a50" fillOpacity={0.5} {...k} />
          <path d="M60 150 Q60 128 90 128 L250 128 Q270 128 270 150" fill="#6a9a5a" fillOpacity={0.45} {...k} />
          <circle cx={78} cy={132} r={14} fill="#f3dfc0" {...k} />
          <path d="M70 128 q8 -10 16 0" {...s} strokeWidth={2} />
          <path d="M210 40 L270 40 L270 100 L210 100 Z M240 40 L240 100 M210 70 L270 70" {...s} />
          <circle cx={252} cy={56} r={8} fill="#f2c64a" fillOpacity={0.8} stroke={INK} strokeWidth={2} />
          <path d="M110 100 l6 -6 M120 92 l8 -4" {...s} strokeWidth={2} />
        </g>
      );
    case "found":
      return (
        <g>
          <path d="M20 170 L300 170" {...s} />
          <path d="M60 170 L60 60 M260 170 L260 60" {...s} strokeWidth={2} />
          <Kid x={140} y={158} hair="#d5ae6d" tunic="#3a6a32" sc={1.5} />
          <Kid x={182} y={158} hair="#c8501e" tunic="#3a6a9a" scarf="#d4302a" wave sc={1.5} />
          <path d="M160 90 q-6 -10 0 -14 q6 4 0 14 M160 90 q6 -10 0 -14" fill="#d4302a" fillOpacity={0.7} stroke={INK} strokeWidth={1.5} />
        </g>
      );
    case "take":
      return (
        <g>
          <path d="M120 170 L200 170 L190 150 L130 150 Z" fill="#8a7a68" fillOpacity={0.5} {...k} />
          <Crystal cx={160} cy={96} glow="#f2c64a" />
          {[0, 1, 2].map((i) => <path key={i} d={`M${130 + i * 30} 70 q-10 -20 4 -36 q10 -12 -2 -24`} stroke="#5a3a8a" strokeWidth={2.5} fill="none" strokeDasharray="4 6" opacity={0.6} />)}
          <Kid x={98} y={168} hair="#d5ae6d" tunic="#3a6a32" wave sc={1.3} />
        </g>
      );
    case "goldOnyx":
      return (
        <g>
          <circle cx={160} cy={95} r={80} fill="#f2c64a" opacity={0.18} />
          <Dragon x={140} y={118} gold />
        </g>
      );
    case "light":
      return (
        <g>
          <path d="M20 160 Q80 130 140 150 Q200 120 300 150" {...s} />
          {[40, 70, 250, 280].map((x) => <path key={x} d={`M${x} 160 L${x + 10} 124 L${x + 20} 160 Z`} fill="#3c6a4a" fillOpacity={0.5} {...k} />)}
          <path d="M150 170 L154 70 L166 70 L170 170 Z" fill="#5a5560" fillOpacity={0.5} {...k} />
          <Crystal cx={160} cy={50} glow="#f2c64a" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
            const a = (i / 10) * Math.PI * 2;
            return <path key={i} d={`M${160 + Math.cos(a) * 40} ${50 + Math.sin(a) * 40} L${160 + Math.cos(a) * 80} ${50 + Math.sin(a) * 80}`} stroke="#d9a630" strokeWidth={2} strokeLinecap="round" />;
          })}
        </g>
      );
    case "glider":
      return (
        <g>
          <path d="M90 60 Q160 20 230 60 Q160 46 90 60 Z" fill="#5a9a3a" fillOpacity={0.75} {...k} />
          <path d="M160 32 L160 58 M120 50 L160 40 L200 50" {...s} strokeWidth={1.8} />
          <path d="M150 58 L160 80 L170 58" {...s} strokeWidth={1.5} />
          <Kid x={160} y={112} hair="#d5ae6d" tunic="#3a6a32" sc={1.1} />
          <path d="M30 170 Q100 150 160 165 Q230 150 300 168" {...s} />
          {[60, 100, 230, 270].map((x) => <path key={x} d={`M${x} 140 q6 -6 12 0`} {...s} strokeWidth={1.5} />)}
        </g>
      );
    case "party":
      return (
        <g>
          <path d="M20 172 L300 172" {...s} />
          <path d="M30 40 Q90 60 160 40 Q230 60 290 40" stroke={INK} strokeWidth={1.5} fill="none" />
          {[50, 80, 110, 140, 170, 200, 230, 260].map((x, i) => <path key={x} d={`M${x} ${46 + (i % 2) * 4} l6 12 l6 -12 Z`} fill={["#d4302a", "#e8b040", "#3a6a9a", "#5a9a3a"][i % 4]} {...k} strokeWidth={1.2} />)}
          <Dragon x={80} y={120} sc={0.6} gold />
          <g transform="translate(250 150) scale(0.5)"><path d="M-20 10 C-20 -10 20 -14 30 0 C36 10 20 20 0 20 Z" fill="#4a8ad8" fillOpacity={0.8} {...k} /><path d="M24 -2 C34 -16 50 -14 52 -4 L40 0 Z" fill="#4a8ad8" fillOpacity={0.8} {...k} /><path d="M0 -6 L-14 -30 L10 -12 Z" fill="#4a8ad8" fillOpacity={0.5} {...k} /></g>
          <Kid x={150} y={160} hair="#d5ae6d" tunic="#3a6a32" wave />
          <Kid x={180} y={160} hair="#c8501e" tunic="#3a6a9a" scarf="#d4302a" wave />
          <Wizard x={215} hat="#7a4a9a" />
        </g>
      );
    case "end":
      return (
        <g>
          <Crystal cx={160} cy={92} glow="#f2c64a" />
          <path d="M70 160 Q160 130 250 160" {...s} />
          <path d="M100 40 l3 -8 l3 8 M220 50 l3 -8 l3 8 M60 80 l3 -8 l3 8 M260 90 l3 -8 l3 8" {...s} strokeWidth={2} />
        </g>
      );
    case "note":
      return (
        <g>
          <path d="M80 30 L240 36 L236 170 L84 164 Z" fill="#fbf3dc" {...k} />
          {[64, 84, 104].map((y) => <path key={y} d={`M100 ${y} Q160 ${y - 4} 220 ${y + 2}`} stroke="#8a7050" strokeWidth={2} fill="none" />)}
          <path d="M210 132 q10 -14 20 0 q-10 10 -20 0" fill="#c8402a" fillOpacity={0.8} stroke={INK} strokeWidth={2} />
          <path d="M110 140 Q140 128 168 142" stroke="#c8402a" strokeWidth={5} fill="none" strokeLinecap="round" />
        </g>
      );
  }
}

export function Storybook() {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [replay, setReplay] = useState(false);
  const [ending, setEnding] = useState(false);

  useEffect(() => {
    const t = window.setInterval(() => {
      if (open) return;
      const flag = live.storybook;
      if (!flag) return;
      live.storybook = null;
      // NUM-87 OPENING (Kal): no more 2D stick-figure book at the start. A new game marks it read (the live 3D opening
      // cutscene, storyCines.ts INTRO, tells the story at a real spot in Numeria); "watch the story again" from the
      // menu replays that 3D opening. Only the ending book still opens here.
      if (flag === "new") {
        useGame.getState().setQuest(STORYBOOK_QUEST, 1);
        return;
      }
      if (flag === "replay") {
        playStoryCine("intro");
        return;
      }
      if (!storybookShouldOpen(flag, useGame.getState().quests)) return;
      setReplay(false);
      setEnding(flag === "ending");
      setPage(0);
      setOpen(true);
      live.storyOpen = true;
      live.paused = true;
    }, 120);
    return () => window.clearInterval(t);
  }, [open]);

  const pages = ending ? ENDING_PAGES : STORYBOOK_PAGES;
  const close = () => {
    if (ending) {
      // Run 253: the ending book closes back on the Field, at the foot of the Far Tower (gold Onyx on top).
      useGame.getState().setQuest(ENDING_QUEST, 1);
      if (useGame.getState().currentWorld === "tower" && !live.roomWarp && !live.warp) {
        const o = towerOutSpot();
        live.roomWarp = { to: "meadow", x: o.x, z: o.z, t: 0, phase: "out" };
      }
      live.hint = "Pip is safe! Onyx is good again. Jump to use your leaf glider!";
    } else if (!replay) useGame.getState().setQuest(STORYBOOK_QUEST, 1);
    setOpen(false);
    setEnding(false);
    live.storyOpen = false;
    live.paused = false;
  };

  if (!open) return null;
  const p = pages[page]!;
  const last = page >= pages.length - 1;
  const isNote = p.pic === "note";
  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[90] flex items-center justify-center bg-[#140c06] p-3"
      data-testid="storybook"
      onClick={() => (last ? close() : setPage((n) => n + 1))}
    >
      <div
        className="relative flex w-full max-w-2xl flex-col items-center rounded-lg border-4 border-[#6a4a2a] px-5 py-4 text-center shadow-2xl sm:px-8 sm:py-6"
        style={{
          background: "radial-gradient(ellipse at 50% 40%, #f6e7c4 0%, #ead3a2 70%, #d6b67e 100%)",
          color: INK,
          fontFamily: "Georgia, 'Times New Roman', serif",
          maxHeight: "94vh",
        }}
      >
        <p className="text-xs tracking-widest uppercase opacity-60">{ending ? "The Rescue of Pip" : "The Legend of Numeria"}</p>
        <h2 className="mt-1 text-2xl font-bold sm:text-3xl">{p.title}</h2>
        <svg viewBox="0 0 320 190" className="my-2 w-full max-w-md" style={{ maxHeight: "42vh" }} aria-hidden>
          <Pic pic={p.pic} />
        </svg>
        <p className={`max-w-xl text-lg leading-snug sm:text-xl ${isNote ? "italic" : ""}`} style={isNote ? { fontFamily: "'Comic Sans MS', 'Chalkboard SE', cursive" } : undefined}>
          {isNote ? `“${p.text}”` : p.text}
        </p>
        <div className="mt-3 flex w-full items-center justify-between text-sm">
          <span className="opacity-60">{page + 1} / {pages.length}</span>
          <span className="opacity-70">{last ? (ending ? "Tap to finish" : "Tap to begin") : "Tap to turn the page"}</span>
          <button
            type="button"
            data-testid="storybook-skip"
            className="min-h-11 rounded-md border-2 border-[#6a4a2a] bg-[#f6e7c4] px-4 font-bold"
            onClick={(e) => { e.stopPropagation(); close(); }}
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}
