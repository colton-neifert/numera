// NUM-152 (Kal, Dec 22): Settings box where a player writes what went wrong (or an idea) and sends it
// to the Numeria helper. Stored on the game server's disk. Ideas are kept to ask Kal first; nothing is
// added automatically. If sending fails, the message waits on this device and is sent later.
import { useEffect, useState } from "react";
import { useGame } from "../store";
import { live } from "../world3d/live";
import { sfx } from "../audio";

type Kind = "problem" | "idea";
type Payload = Record<string, unknown> & { message: string; kind: Kind };
const QUEUE_KEY = "numera.problemReports.unsent";

function readQueue(): Payload[] {
  try {
    const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    return Array.isArray(q) ? q : [];
  } catch {
    return [];
  }
}
function writeQueue(q: Payload[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-20)));
  } catch {
    /* storage full or blocked */
  }
}

async function post(p: Payload): Promise<boolean> {
  try {
    const res = await fetch("/api/problem-report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(p),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function flushQueue() {
  const q = readQueue();
  if (!q.length) return;
  const left: Payload[] = [];
  for (const p of q) if (!(await post(p))) left.push(p);
  writeQueue(left);
}

async function gameVersion(): Promise<string> {
  try {
    const res = await fetch("/version.txt", { cache: "no-store" });
    if (res.ok) return (await res.text()).trim().slice(0, 40);
  } catch {
    /* offline */
  }
  return "dev";
}

async function context(): Promise<Record<string, unknown>> {
  const st = useGame.getState();
  return {
    version: await gameVersion(),
    place: live.region || live.realmName || "",
    world: st.currentWorld ?? "",
    realm: live.realm ?? "",
    x: live.x,
    y: live.y,
    z: live.z,
    clientTime: new Date().toISOString(),
    device: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 200) : "",
    screen: typeof window !== "undefined" ? window.innerWidth + "x" + window.innerHeight : "",
  };
}

export function ProblemReportBox() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("problem");
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "saved">("idle");
  useEffect(() => {
    void flushQueue();
  }, []);

  const send = async () => {
    const message = text.trim();
    if (message.length < 2 || state === "sending") return;
    sfx.select();
    setState("sending");
    const p: Payload = { ...(await context()), kind, message };
    if (await post(p)) {
      setState("sent");
    } else {
      writeQueue([...readQueue(), p]);
      setState("saved");
    }
    setText("");
  };

  if (!open) {
    return (
      <button
        type="button"
        data-pad-focus="1"
        data-testid="report-open"
        className="mt-1.5 min-h-11 rounded-md border border-[#8a6a38] bg-[#1a1410] px-3 text-sm font-semibold text-[#d8c8a8]"
        onClick={() => {
          sfx.select();
          setOpen(true);
          setState("idle");
        }}
      >
        ✉️ Tell us what went wrong
      </button>
    );
  }

  const done = state === "sent" || state === "saved";
  return (
    <div
      className="mt-2 rounded-md border border-[#8a6a38] bg-black/25 p-2.5"
      data-testid="report-box"
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {done ? (
        <>
          <p className="text-sm text-[#f6f1e6]" data-testid="report-thanks">
            {state === "sent" ? "Thank you! Your message was sent. 💛" : "Thank you! Your message is saved and will be sent soon. 💛"}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              data-pad-focus="1"
              className="min-h-11 rounded-md border border-[#8a6a38] bg-[#1a1410] px-3 text-sm text-[#d8c8a8]"
              onClick={() => setState("idle")}
            >
              Write another
            </button>
            <button
              type="button"
              data-pad-focus="1"
              className="min-h-11 rounded-md border border-[#8a6a38] bg-[#1a1410] px-3 text-sm text-[#d8c8a8]"
              onClick={() => setOpen(false)}
            >
              Done
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm font-semibold text-[#f6f1e6]">What happened?</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {(
              [
                ["problem", "Something broke"],
                ["idea", "I have an idea"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                data-pad-focus="1"
                data-testid={"report-kind-" + k}
                aria-pressed={kind === k}
                className={
                  "min-h-11 rounded-md border px-3 text-sm font-semibold " +
                  (kind === k ? "border-[#e8d48a] bg-[#e8d48a]/20 text-[#f6f1e6]" : "border-[#8a6a38] bg-[#1a1410] text-[#d8c8a8]")
                }
                onClick={() => {
                  sfx.select();
                  setKind(k);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <textarea
            data-testid="report-text"
            value={text}
            maxLength={1000}
            rows={3}
            placeholder={kind === "idea" ? "Tell us your idea..." : "Tell us what went wrong..."}
            className="mt-2 w-full rounded-md border border-[#8a6a38] bg-[#1a1410] p-2 text-base text-[#f6f1e6] placeholder:text-[#8a7a5a]"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            onKeyUp={(e) => e.stopPropagation()}
          />
          <p className="mt-1 text-xs leading-relaxed text-[#a89878]">
            Please don't write passwords. We also save where you were and the game version, so it is easier to fix.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              data-pad-focus="1"
              data-testid="report-send"
              disabled={text.trim().length < 2 || state === "sending"}
              className="min-h-11 rounded-md border border-[#e8d48a] bg-[#e8d48a]/20 px-4 text-sm font-semibold text-[#f6f1e6] disabled:opacity-50"
              onClick={() => void send()}
            >
              {state === "sending" ? "Sending..." : "Send"}
            </button>
            <button
              type="button"
              data-pad-focus="1"
              className="min-h-11 rounded-md border border-[#8a6a38] bg-[#1a1410] px-3 text-sm text-[#d8c8a8]"
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
          </div>
        </>
      )}
    </div>
  );
}
