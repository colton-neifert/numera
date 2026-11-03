// Run 148 SONG_LESSON: the OoT-style staff. While a teacher plays, each note appears on the staff as it sounds;
// on the hero's turn (and whenever he plays the flute) every note he hits shows as a yellow circle with its
// button letter in black. A wrong note in a lesson shows red.
import { useEffect, useState } from "react";
import { cancelLesson, songOf } from "../songLesson";
import { live } from "../world3d/live";

const ROW: Record<string, number> = { A: 5, S: 4, D: 3, F: 2, G: 1, H: 0 };

const lessonAt = new WeakMap<object, { x: number; z: number }>();

/** Run 176 SONG_PLAY: `ghost` = full song outline (see-through); `notes` = solid yellow (or red) ones so far. */
type View = { title: string; sub: string; notes: string; ghost: string; bad: boolean; key: string } | null;

function readView(): View {
  const L = live.lesson;
  if (L) {
    const song = songOf(L.song);
    if (!song) return null;
    const who = L.teacher.charAt(0).toUpperCase() + L.teacher.slice(1);
    // Repeat/wrong: show the whole song as see-through ghosts; played notes turn solid yellow (last wrong = red).
    if (L.phase === "teach") return { title: `${who} plays ${song.name}`, sub: "Listen…", notes: song.notes.slice(0, L.shown), ghost: song.notes, bad: false, key: "t" + L.tries };
    if (L.phase === "repeat") return { title: "Your turn", sub: `Play ${song.name} back`, notes: L.played, ghost: song.notes, bad: false, key: "r" + L.tries };
    if (L.phase === "wrong") return { title: "Not quite", sub: "Listen again", notes: L.played, ghost: song.notes, bad: true, key: "r" + L.tries };
    return { title: `You played ${song.name}!`, sub: song.blurb, notes: L.played, ghost: "", bad: false, key: "d" };
  }
  if (live.ocarina) {
    const buf = live.songBuf.slice(-8);
    return { title: live.songOk ? `You played ${live.songOk}!` : "Reed Flute", sub: "", notes: live.songOk ? "" : buf, ghost: "", bad: false, key: "f" };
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
      const sig = nv ? `${nv.title}|${nv.notes}|${nv.ghost}|${nv.bad}|${nv.sub}` : "";
      if (sig !== last) { last = sig; setV(nv); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  if (!v) return null;
  const slots = 8;
  // Run 148 STAFF_OOT: an OoT-like ocarina staff, all our own drawing. Five red lines on a soft dark band (no boxed
  // panel), a hand-drawn clef, and each note sitting on a line or in a space: A on the bottom line up to H in the
  // top space (the old spacing let A drop off the bottom edge and notes floated between nothing).
  const W = 470, H = 112, x0 = 70, dx = (W - x0 - 24) / slots, line0 = 26, lg = 17;
  const bottom = line0 + lg * 4;
  return (
    <div className="pointer-events-none absolute left-1/2 z-40 -translate-x-1/2" style={{ bottom: "calc(max(1rem, env(safe-area-inset-bottom)) + 76px)" }} data-song-staff>
      <div
        className="px-4 pt-1.5 pb-1"
        style={{ width: W + 32, background: "linear-gradient(90deg, rgba(10,6,18,0) 0%, rgba(10,6,18,.72) 12%, rgba(10,6,18,.72) 88%, rgba(10,6,18,0) 100%)" }}
      >
        <p className="font-display text-center text-base text-white" style={{ textShadow: "0 2px 0 #000, 0 0 6px rgba(0,0,0,.8)" }}>{v.title}</p>
        {v.sub ? <p className="text-center text-[11px] text-white/80" style={{ textShadow: "0 1px 0 #000" }}>{v.sub}</p> : null}
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {[0, 1, 2, 3, 4].map((i) => (
            <line key={i} x1={10} x2={W - 10} y1={line0 + i * lg} y2={line0 + i * lg} stroke="#d2343c" strokeWidth={2.2} strokeLinecap="round" />
          ))}
          {/* Clef: our own simple curl and stem. */}
          <g fill="none" stroke="#f2ead8" strokeWidth={3.2} strokeLinecap="round">
            <path d={`M34 ${bottom + 12} L34 ${line0 - 14}`} />
            <path d={`M34 ${line0 - 14} C48 ${line0 - 6}, 46 ${line0 + 18}, 28 ${line0 + 34} C16 ${line0 + 46}, 22 ${bottom - 6}, 36 ${bottom - 8} C50 ${bottom - 10}, 50 ${line0 + 40}, 36 ${line0 + 40} C26 ${line0 + 40}, 24 ${line0 + 52}, 32 ${line0 + 56}`} />
            <circle cx={28} cy={bottom + 12} r={3.4} fill="#f2ead8" />
          </g>
          {/* Run 176 SONG_PLAY: ghost (see-through) outline of the whole song; solid yellow fills in as each note is played. */}
          {(v.ghost || v.notes).split("").slice(0, slots).map((n, i) => {
            const played = i < v.notes.length;
            const letter = played ? v.notes[i]! : n;
            const bad = v.bad && played && i === v.notes.length - 1;
            const row = 5 - (ROW[letter] ?? 2);
            const cy = bottom - row * (lg / 2);
            const cx = x0 + 22 + i * dx;
            if (!played) {
              return (
                <g key={`${v.key}-g${i}-${letter}`} opacity={0.38}>
                  <circle cx={cx} cy={cy} r={14} fill="none" stroke="#f7d33c" strokeWidth={2.4} strokeDasharray="3 3" />
                  <text x={cx} y={cy + 6} textAnchor="middle" fontSize={16} fontWeight={700} fill="#f7d33c" fontFamily="system-ui, sans-serif">{letter}</text>
                </g>
              );
            }
            return (
              <g key={`${v.key}-${i}-${letter}`} className="song-note-pop">
                <circle cx={cx + 1.5} cy={cy + 2.5} r={14} fill="#000" opacity={0.45} />
                <circle cx={cx} cy={cy} r={14} fill={bad ? "#d8463a" : "#f7d33c"} stroke="#000" strokeWidth={2.2} />
                <circle cx={cx - 4} cy={cy - 5} r={4} fill="#fff" opacity={0.55} />
                <text x={cx} y={cy + 6} textAnchor="middle" fontSize={16} fontWeight={900} fill="#000" fontFamily="system-ui, sans-serif">{letter}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <style>{`.song-note-pop{animation:songPop .22s ease-out;transform-box:fill-box;transform-origin:center}@keyframes songPop{from{transform:scale(1.6);opacity:.2}to{transform:scale(1);opacity:1}}`}</style>
    </div>
  );
}
