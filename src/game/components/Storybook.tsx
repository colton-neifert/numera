/**
 * Run 220: old-paper storybook opening. Tap to turn, Skip to close. Narration text only (no mumbles).
 * Original hand-drawn-style SVG art. iPad-safe: plain DOM/SVG, no WebGL.
 */
import { useEffect, useState } from "react";
import { live } from "../world3d/live";
import { useGame } from "../store";
import { STORYBOOK_PAGES, STORYBOOK_QUEST, storybookShouldOpen, type StoryPic } from "../storybookPages";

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

function Dragon({ x, y, sc = 1 }: { x: number; y: number; sc?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${sc})`}>
      <path d="M-60 10 Q-20 -6 10 0 Q30 -14 44 -30 L52 -26 Q44 -10 30 6 Q10 20 -30 18 Q-60 30 -88 22" fill="#2a2234" fillOpacity={0.85} {...k} />
      <path d="M-20 0 Q-30 -50 -70 -60 Q-60 -40 -66 -30 Q-50 -34 -48 -20 Q-34 -24 -30 -8" fill="#2a2234" fillOpacity={0.7} {...k} />
      <path d="M44 -30 L40 -40 M50 -28 L50 -40" {...s} />
      <circle cx={46} cy={-24} r={2.5} fill="#b070ff" />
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

  useEffect(() => {
    const t = window.setInterval(() => {
      if (open) return;
      const flag = live.storybook;
      if (!flag) return;
      live.storybook = null;
      if (!storybookShouldOpen(flag, useGame.getState().quests)) return;
      setReplay(flag === "replay");
      setPage(0);
      setOpen(true);
      live.storyOpen = true;
      live.paused = true;
    }, 120);
    return () => window.clearInterval(t);
  }, [open]);

  const close = () => {
    if (!replay) useGame.getState().setQuest(STORYBOOK_QUEST, 1);
    setOpen(false);
    live.storyOpen = false;
    live.paused = false;
  };

  if (!open) return null;
  const p = STORYBOOK_PAGES[page]!;
  const last = page >= STORYBOOK_PAGES.length - 1;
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
        <p className="text-xs tracking-widest uppercase opacity-60">The Legend of Numeria</p>
        <h2 className="mt-1 text-2xl font-bold sm:text-3xl">{p.title}</h2>
        <svg viewBox="0 0 320 190" className="my-2 w-full max-w-md" style={{ maxHeight: "42vh" }} aria-hidden>
          <Pic pic={p.pic} />
        </svg>
        <p className={`max-w-xl text-lg leading-snug sm:text-xl ${isNote ? "italic" : ""}`} style={isNote ? { fontFamily: "'Comic Sans MS', 'Chalkboard SE', cursive" } : undefined}>
          {isNote ? `“${p.text}”` : p.text}
        </p>
        <div className="mt-3 flex w-full items-center justify-between text-sm">
          <span className="opacity-60">{page + 1} / {STORYBOOK_PAGES.length}</span>
          <span className="opacity-70">{last ? "Tap to begin" : "Tap to turn the page"}</span>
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
