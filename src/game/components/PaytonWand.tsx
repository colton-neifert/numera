import { useEffect, useState } from "react";
import { live } from "../world3d/live";
import { POND, VX, VZ, VR } from "../world3d/field";
import { regionAt } from "../world3d/regionGrade";
import { WORLD_ORDER } from "../content";
import { useGame } from "../store";
import { readSlots, writeActive } from "../saves";
import { runWand, type WandResult } from "../wandCommands";

/**
 * Run 148 PAYTON_WAND: Payton's secret dev menu. Hidden unless unlocked once with ?wand=1 (remembered in
 * localStorage; ?wand=0 hides it again). Big touch targets for the iPad. Nothing here writes the save directly
 * except what the game already does for rupees / hearts / chest items; the Wand chest itself is never saved.
 * The idea box and the "Tell Numeria" settings live in localStorage only; no URL or key is ever in the code.
 */
const K = { on: "numera.wand", ideas: "numera.wandIdeas", url: "numera.wandUrl", key: "numera.wandKey", hdr: "numera.wandHeader" };
const ls = {
  get: (k: string) => {
    try {
      return window.localStorage.getItem(k) ?? "";
    } catch {
      return "";
    }
  },
  set: (k: string, v: string) => {
    try {
      if (v) window.localStorage.setItem(k, v);
      else window.localStorage.removeItem(k);
    } catch {
      /* private mode */
    }
  },
};

const SPOTS: { label: string; x: number; z: number }[] = [
  { label: "Oakstead", x: VX, z: VZ + 8 },
  { label: "Yard", x: 0, z: VZ + VR + 10 },
  { label: "Keep door", x: 0, z: -22 },
  { label: "Pond", x: POND.x, z: POND.z + 8 },
  { label: "Shrine", x: -82, z: 12 },
];
const LOOT: { item: string; coins: number }[] = [
  { item: "coin", coins: 50 },
  { item: "coin", coins: 20 },
  { item: "bombs", coins: 0 },
  { item: "bow", coins: 0 },
  { item: "boom", coins: 0 },
  { item: "sling", coins: 0 },
  { item: "compass", coins: 0 },
  { item: "hook", coins: 0 },
];

function regionName() {
  const w = useGame.getState().currentWorld;
  if (w !== "meadow") return String(w);
  if (live.house) return `house:${live.house}`;
  const r = regionAt(live.x, live.z);
  const best = (Object.entries(r) as [string, number][]).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 0.3 ? best[0] : "field";
}

function inGame() {
  return useGame.getState().currentWorld != null;
}

export function PaytonWand() {
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  const [ideas, setIdeas] = useState("");
  const [url, setUrl] = useState("");
  const [key, setKey] = useState("");
  const [hdr, setHdr] = useState("");
  const [toast, setToast] = useState("");
  const [cfg, setCfg] = useState(false);
  const [cmd, setCmd] = useState("");
  const [res, setRes] = useState<WandResult | null>(null);
  const [hearing, setHearing] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("wand");
    if (q === "1") ls.set(K.on, "1");
    if (q === "0") ls.set(K.on, "");
    setOn(ls.get(K.on) === "1");
    setIdeas(ls.get(K.ideas));
    setUrl(ls.get(K.url));
    setKey(ls.get(K.key));
    setHdr(ls.get(K.hdr));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 1800);
    return () => window.clearTimeout(t);
  }, [toast]);
  if (!on) return null;

  const say = (s: string) => setToast(s);
  const go = (fn: () => void, msg: string) => () => {
    if (!inGame()) return say("Start the game first");
    fn();
    say(msg);
  };
  const chest = go(() => {
    const l = LOOT[Math.floor(Math.random() * LOOT.length)]!;
    const d = 2.4;
    live.wandChest = { x: live.x - Math.sin(live.yaw) * d, z: live.z - Math.cos(live.yaw) * d, yaw: live.yaw, item: l.item, coins: l.coins, opened: false };
  }, "Chest! Walk to it");
  const horse = go(() => {
    live.horseCall = true;
  }, "Calling the horse");
  const rupees = go(() => {
    useGame.getState().addCoins(100);
  }, "+100 glimmers");
  const hearts = go(() => {
    useGame.getState().healAll();
  }, "Full hearts");
  const time = go(() => {
    live.day = (Math.round(live.day * 4) / 4 + 0.25) % 1;
  }, "Time moved on");
  const warp = (x: number, z: number) => () => {
    if (!inGame()) return say("Start the game first");
    const g = useGame.getState();
    if (g.currentWorld !== "meadow") g.enterWorld("meadow");
    live.house = null;
    live.cave = false;
    live.pit = 0;
    live.dungeon = false;
    live.warpTo = { x, z };
    say("Whoosh!");
  };
  const world = (w: (typeof WORLD_ORDER)[number]) => () => {
    if (!inGame()) return say("Start the game first");
    live.house = null;
    useGame.getState().enterWorld(w);
    say("Whoosh!");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ideas);
      say("Copied!");
    } catch {
      const t = document.getElementById("wand-ideas") as HTMLTextAreaElement | null;
      t?.select();
      document.execCommand?.("copy");
      say("Copied!");
    }
  };
  const send = async () => {
    try {
      const h = hdr.trim() || "Authorization";
      const v = h.toLowerCase() === "authorization" ? `Bearer ${key.trim()}` : key.trim();
      const r = await fetch(url.trim(), {
        method: "POST",
        headers: { "Content-Type": "application/json", [h]: v },
        body: JSON.stringify({ message: ideas, region: regionName(), time: new Date().toISOString() }),
      });
      say(r.ok ? "Sent!" : "Didn't send");
    } catch {
      say("Didn't send");
    }
  };
  const doCmd = (text: string) => {
    const r = runWand(text);
    setRes(r);
    if (r.ok) setCmd("");
  };
  type Rec = { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void; start: () => void };
  const SR = typeof window !== "undefined" ? ((window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition) : undefined;
  const listen = () => {
    if (!SR || hearing) return;
    try {
      const r = new SR();
      r.lang = "en-US";
      r.interimResults = false;
      r.onresult = (e) => {
        const t = e.results[0]?.[0]?.transcript ?? "";
        setCmd(t);
        doCmd(t);
      };
      r.onend = () => setHearing(false);
      r.onerror = () => setHearing(false);
      setHearing(true);
      r.start();
    } catch {
      setHearing(false);
    }
  };
  const canSend = Boolean(url.trim() && key.trim() && ideas.trim());

  const B = "rounded-lg bg-[#2a2016] border border-[#c9a24a] px-3 py-2 text-sm text-[#f4e6c0] active:bg-[#4a3820] min-h-[44px]";
  const F = "w-full rounded-md bg-black/60 border border-[#c9a24a]/60 px-2 py-2 text-sm text-white";
  return (
    <>
      <button
        type="button"
        aria-label="Payton's Wand"
        onClick={() => setOpen((o) => !o)}
        className="fixed left-3 top-[42%] z-[75] h-12 w-12 rounded-full border-2 border-[#c9a24a] bg-[#1c140c]/85 text-2xl"
      >
        🪄
      </button>
      {open ? (
        <div className="fixed left-16 top-[8%] z-[75] max-h-[84%] w-[min(340px,80vw)] overflow-y-auto rounded-xl border-2 border-[#c9a24a] bg-[#14100a]/95 p-3 text-[#f4e6c0] shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <b>Payton's Wand</b>
            <button type="button" className={B} onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
          <div className="mb-3">
            <div className="text-xs opacity-80">Command</div>
            <form
              className="mt-1 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                doCmd(cmd);
              }}
            >
              <input aria-label="Wand command" className={F} placeholder="take me to the castle" value={cmd} onChange={(e) => setCmd(e.target.value)} />
              {SR ? (
                <button type="button" aria-label="Say a command" className={B} onClick={listen}>
                  {hearing ? "…" : "🎤"}
                </button>
              ) : null}
              <button type="submit" className={B}>Go</button>
            </form>
            {res ? (
              <div className="mt-1 text-sm" aria-live="polite">
                <span className={res.ok ? "text-[#9be89b]" : "text-[#ffb08a]"}>{res.msg}</span>
                {res.suggest?.length ? (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {res.suggest.map((x) => (
                      <button key={x} type="button" className="rounded border border-[#c9a24a]/60 px-2 py-1 text-xs" onClick={() => { setCmd(x); doCmd(x); }}>
                        {x}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={B} onClick={chest}>Chest</button>
            <button type="button" className={B} onClick={horse}>Horse</button>
            <button type="button" className={B} onClick={rupees}>+100 glimmers</button>
            <button type="button" className={B} onClick={hearts}>Full hearts</button>
            <button type="button" className={B} onClick={time}>Next time of day</button>
            <button
              type="button"
              className={B}
              onClick={() => {
                // Run 152 WAND_NEW_GAME: save this file, then play the opening on the first empty file. Never erases.
                const free = readSlots().findIndex((x) => x.empty);
                if (free < 0) {
                  window.alert("All three files are in use. Erase one on the file screen first.");
                  return;
                }
                if (!window.confirm(`Start a new game on File ${free + 1}? This file is saved first.`)) return;
                try {
                  writeActive();
                } catch {
                  /* keep going */
                }
                sessionStorage.setItem("numera.newgame", String(free));
                setOpen(false);
                useGame.setState({ screen: "title" });
              }}
            >
              New Game
            </button>
            <button
              type="button"
              className={B}
              onClick={() => {
                // Run 149 FRESH_START: the all-gear / finished-quest test kit is per device and off by default.
                const on = localStorage.getItem("numera.kit") === "1";
                if (!window.confirm(on ? "Turn the test kit OFF? (new files start fresh)" : "Turn the test kit ON? Every file you enter gets all gear and a finished quest.")) return;
                if (on) localStorage.removeItem("numera.kit");
                else localStorage.setItem("numera.kit", "1");
                window.location.reload();
              }}
            >
              Test kit {typeof localStorage !== "undefined" && localStorage.getItem("numera.kit") === "1" ? "ON" : "off"}
            </button>
          </div>
          <div className="mt-3 text-xs opacity-80">Teleport</div>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {SPOTS.map((s) => (
              <button key={s.label} type="button" className={B} onClick={warp(s.x, s.z)}>
                {s.label}
              </button>
            ))}
            {WORLD_ORDER.filter((w) => w !== "meadow").map((w) => (
              <button key={w} type="button" className={B} onClick={world(w)}>
                {w}
              </button>
            ))}
          </div>
          <div className="mt-3 text-xs opacity-80">Idea box</div>
          <textarea
            id="wand-ideas"
            className={F + " mt-1 h-24"}
            value={ideas}
            placeholder="Write your ideas here..."
            onChange={(e) => {
              setIdeas(e.target.value);
              ls.set(K.ideas, e.target.value);
            }}
          />
          <div className="mt-2 flex gap-2">
            <button type="button" className={B} onClick={copy}>Copy</button>
            {canSend ? (
              <button type="button" className={B} onClick={send}>Send to Numeria</button>
            ) : null}
            <button type="button" className={B} onClick={() => setCfg((c) => !c)}>⚙</button>
          </div>
          {cfg ? (
            <div className="mt-2 grid gap-2">
              <input className={F} placeholder="Message URL" value={url} onChange={(e) => { setUrl(e.target.value); ls.set(K.url, e.target.value); }} />
              <input className={F} placeholder="Key" type="password" value={key} onChange={(e) => { setKey(e.target.value); ls.set(K.key, e.target.value); }} />
              <input className={F} placeholder="Header (default Authorization: Bearer)" value={hdr} onChange={(e) => { setHdr(e.target.value); ls.set(K.hdr, e.target.value); }} />
            </div>
          ) : null}
        </div>
      ) : null}
      {toast ? (
        <div className="pointer-events-none fixed left-1/2 top-[18%] z-[76] -translate-x-1/2 rounded-lg bg-black/80 px-4 py-2 text-[#f4e6c0]">{toast}</div>
      ) : null}
    </>
  );
}
