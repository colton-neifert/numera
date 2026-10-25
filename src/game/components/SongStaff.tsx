// Run 148 SONG_LESSON: the OoT-style staff. While a teacher plays, each note appears on the staff as it sounds;
// on the hero's turn (and whenever he plays the flute) every note he hits shows as a yellow circle with its
// button letter in black. A wrong note in a lesson shows red.
import { useEffect, useState } from "react";
import { cancelLesson, songOf } from "../songLesson";
import { live } from "../world3d/live";

const ROW: Record<string, number> = { A: 5, S: 4, D: 3, F: 2, G: 1, H: 0 };

const lessonAt = new WeakMap<object, { x: number; z: number }>();

type View = { title: string; sub: string; notes: string; bad: boolean; key: string } | null;

function readView(): View {
  const L = live.lesson;
  if (L) {
    const song = songOf(L.song);
    if (!song) return null;
    const who = L.teacher.charAt(0).toUpperCase() + L.teacher.slice(1);
    if (L.phase === "teach") return { title: `${who} plays ${song.name}`, sub: "Listen…", notes: song.notes.slice(0, L.shown), bad: false, key: "t" + L.tries };
    if (L.phase === "repeat") return { title: "Your turn", sub: `Play ${song.name} back`, notes: L.played, bad: false, key: "r" + L.tries };
    if (L.phase === "wrong") return { title: "Not quite", sub: "Listen again", notes: L.played, bad: true, key: "r" + L.tries };
    return { title: `You learned ${song.name}!`, sub: song.blurb, notes: L.played, bad: false, key: "d" };
  }
  if (live.ocarina) {
    const buf = live.songBuf.slice(-8);
    return { title: live.songOk ? `You played ${live.songOk}!` : "Reed Flute", sub: "", notes: live.songOk ? "" : buf, bad: false, key: "f" };
  }
  return null;
}

export function SongStaff() {
  const [v, setV] = useState<View>(null);
  useEffect(() => {
    let raf = 0;
    let last = "";
    const tick = () => {
      // Walked off or put the flute away mid-lesson: the teacher stops.
      const L = live.lesson;
      if (L) {
        // Run 148: measured from where the lesson began (a teacher's npcPos can lag or belong to a twin drawn elsewhere).
        const at = lessonAt.get(L) ?? { x: live.x, z: live.z };
        lessonAt.set(L, at);
        if (L.phase === "repeat" && !live.ocarina) cancelLesson("Talk to them again to learn it.");
        else if (Math.hypot(live.x - at.x, live.z - at.z) > 9 && L.phase !== "done") cancelLesson("Too far away. Talk to them again.");
      }
      const nv = readView();
      const sig = nv ? `${nv.title}|${nv.notes}|${nv.bad}|${nv.sub}` : "";
      if (sig !== last) { last = sig; setV(nv); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  if (!v) return null;
  const slots = 8;
  const W = 420, H = 118, x0 = 34, dx = (W - x0 - 22) / slots, top = 30, gap = 11;
  return (
    <div className="pointer-events-none absolute left-1/2 z-40 -translate-x-1/2" style={{ bottom: "calc(max(1rem, env(safe-area-inset-bottom)) + 76px)" }} data-song-staff>
      <div className="rounded-xl border border-[#c9a227]/70 bg-black/70 px-3 pt-2 pb-1 shadow-lg" style={{ width: W + 24 }}>
        <p className="font-display text-center text-base text-[#e8d48a]">{v.title}</p>
        {v.sub ? <p className="text-center text-[11px] text-white/70">{v.sub}</p> : null}
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {[0, 1, 2, 3, 4].map((i) => (
            <line key={i} x1={8} x2={W - 8} y1={top + i * gap * 2 - 6} y2={top + i * gap * 2 - 6} stroke="#e8d48a" strokeOpacity={0.55} strokeWidth={1.5} />
          ))}
          {v.notes.split("").slice(-slots).map((n, i, arr) => {
            const bad = v.bad && i === arr.length - 1;
            const cy = top - 6 + (ROW[n] ?? 3) * gap * 1.45 + 4;
            const cx = x0 + 20 + i * dx;
            return (
              <g key={`${v.key}-${i}-${n}`} className="song-note-pop">
                <circle cx={cx} cy={cy} r={15} fill={bad ? "#d8463a" : "#f7d33c"} stroke="#000" strokeWidth={2} />
                <text x={cx} y={cy + 6} textAnchor="middle" fontSize={17} fontWeight={800} fill="#000" fontFamily="system-ui, sans-serif">{n}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <style>{`.song-note-pop{animation:songPop .22s ease-out;transform-box:fill-box;transform-origin:center}@keyframes songPop{from{transform:scale(1.6);opacity:.2}to{transform:scale(1);opacity:1}}`}</style>
    </div>
  );
}
