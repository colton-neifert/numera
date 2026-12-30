/**
 * Run 421 DECLUTTER_HUD piece 2 (Payton): the controller/keyboard hint bar that used to sit under the hero moved
 * here, a Controls page opened from the backpack header. Wood-and-gold, three tabs: Keyboard, Xbox, Touch.
 * Original drawn key caps and the existing XboxGlyph.
 */
import { useState } from "react";
import { sfx } from "../audio";
import { XboxGlyph } from "./XboxGlyph";

type Tab = "keyboard" | "xbox" | "touch";
type Row = { keys: string[]; what: string };

const KEYBOARD: Row[] = [
  { keys: ["W", "A", "S", "D"], what: "Move (arrow keys too)" },
  { keys: ["Space"], what: "Jump · climb-leap on a cliff" },
  { keys: ["Shift"], what: "Sprint" },
  { keys: ["V"], what: "Attack · hold to spin" },
  { keys: ["F", "E"], what: "Talk / use / open" },
  { keys: ["R"], what: "Hold your shield" },
  { keys: ["L"], what: "Target lock" },
  { keys: ["Q", "T"], what: "Turn the camera (Q also listens)" },
  { keys: ["G"], what: "Line the camera up behind you" },
  { keys: ["C"], what: "Sit · wheelie on Big Daddy" },
  { keys: ["Z"], what: "Throw what you carry · target lock" },
  { keys: ["H"], what: "Put the sword away" },
  { keys: ["B"], what: "Hold your shield" },
  { keys: ["B", "Space", "V"], what: "Shield sled anywhere: hold B, jump, then attack" },
  { keys: ["O"], what: "Harp" },
  { keys: ["1", "2"], what: "Sword · shield" },
  { keys: ["3", "4", "5", "6"], what: "C items" },
  { keys: ["Esc"], what: "Backpack (pause menu)" },
  { keys: ["Arrows"], what: "In the Backpack: move square to square" },
  { keys: ["Q", "E"], what: "In the Backpack: switch tabs" },
  { keys: ["Enter"], what: "In the Backpack: open the action list (Equip, Hold, Eat, Drop)" },
  { keys: ["R"], what: "In the Backpack: sort this tab" },
];

const XBOX: Row[] = [
  { keys: ["LS"], what: "Move" },
  { keys: ["RS"], what: "Look around · click: hold your shield" },
  { keys: ["A"], what: "Tap: talk / use · let go of a climb or the kite · Hold A: sprint" },
  { keys: ["X"], what: "Attack · hold to spin" },
  { keys: ["B"], what: "Use item · gallop on a horse, wheelie on Big Daddy" },
  { keys: ["Y"], what: "Jump" },
  { keys: ["LB"], what: "Hold your shield" },
  { keys: ["LB", "Y", "B"], what: "Shield sled anywhere: hold LB, then Y and B" },
  { keys: ["RB"], what: "Tap: next item · hold: item wheel" },
  { keys: ["LT"], what: "Hold to lock on · let go to unlock" },
  { keys: ["RT"], what: "Bow · hold to aim, let go to shoot" },
  { keys: ["D-pad"], what: "Down: sit · left/right: next item" },
  { keys: ["View"], what: "Line the camera up behind you" },
  { keys: ["Start"], what: "Backpack (pause menu)" },
  { keys: ["LS", "D-pad"], what: "In the Backpack: move square to square" },
  { keys: ["LB", "RB", "RS"], what: "In the Backpack: switch tabs" },
  { keys: ["A"], what: "In the Backpack: open the action list, then pick one" },
  { keys: ["B"], what: "In the Backpack: back / close" },
  { keys: ["Y"], what: "In the Backpack: sort this tab (the System tab has Controls, Save, Sound)" },
];

const TOUCH: Row[] = [
  { keys: ["Stick"], what: "Bottom left: move" },
  { keys: ["Drag"], what: "Drag the world to look around" },
  { keys: ["Jump"], what: "Jump · climb-leap on a cliff" },
  { keys: ["Sword"], what: "Top right green button: attack" },
  { keys: ["A"], what: "Top right blue button: talk / use" },
  { keys: ["C"], what: "Yellow buttons: items" },
  { keys: ["Shield"], what: "Hold your shield" },
  { keys: ["Shield", "Jump", "Sword"], what: "Shield sled anywhere: hold Shield, jump, then attack" },
  { keys: ["Lock"], what: "Target lock" },
  { keys: ["Sprint"], what: "Tap to sprint" },
  { keys: ["☰"], what: "Top right: backpack, map, story" },
];

const TABS: { id: Tab; name: string; rows: Row[] }[] = [
  { id: "keyboard", name: "Keyboard", rows: KEYBOARD },
  { id: "xbox", name: "Xbox", rows: XBOX },
  { id: "touch", name: "Touch", rows: TOUCH },
];

const XBOX_NAMES = new Set(["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "LS", "RS", "D-pad", "View", "Start"]);

function KeyCap({ k, tab }: { k: string; tab: Tab }) {
  if (tab === "xbox" && XBOX_NAMES.has(k)) return <XboxGlyph name={k} size="md" />;
  return (
    <span className="inline-flex min-h-6 min-w-6 items-center justify-center rounded-md border-2 border-[#8a6a22] bg-gradient-to-b from-[#fff1c0] to-[#e0b85a] px-1.5 text-xs font-bold leading-none text-[#2a1a08] shadow-[0_2px_0_#6a4a14]">
      {k}
    </span>
  );
}

export function ControlsPage({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<Tab>("keyboard");
  const rows = TABS.find((t) => t.id === tab)!.rows;
  return (
    <div
      className="absolute inset-0 z-20 flex flex-col rounded-xl border-4 p-3 sm:p-4"
      data-testid="controls-page"
      style={{
        background:
          "repeating-linear-gradient(180deg, rgb(0 0 0 / 0) 0 30px, rgb(0 0 0 / 0.28) 30px 32px, rgb(255 230 180 / 0.05) 32px 33px), linear-gradient(100deg, #4a321e, #5e3f24 40%, #4e3420 70%, #5a3c22)",
        borderColor: "#c9a227",
        boxShadow: "inset 0 0 0 2px #6a4a22",
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-2xl tracking-wide text-[#e8d48a] sm:text-3xl">Controls</p>
        <button
          type="button"
          data-testid="controls-back"
          className="min-h-11 min-w-20 rounded-lg border-2 border-[#c9a227] bg-[#c9a227] px-3 text-sm font-semibold text-[#1a1410]"
          onPointerDown={() => {
            try { sfx.select(); } catch { /* ignore */ }
            onBack();
          }}
        >
          Back
        </button>
      </div>
      <div className="mt-2 flex gap-1.5" role="tablist" aria-label="Controls type">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            data-testid={`controls-tab-${t.id}`}
            className="min-h-10 flex-1 rounded-t-lg border-2 border-b-0 px-3 text-sm font-semibold"
            style={{ background: tab === t.id ? "#c9a227" : "#2a1e14", color: tab === t.id ? "#1a1410" : "#e8d48a", borderColor: "#c9a227" }}
            onPointerDown={() => {
              try { sfx.select(); } catch { /* ignore */ }
              setTab(t.id);
            }}
          >
            {t.name}
          </button>
        ))}
      </div>
      <div
        className="min-h-0 flex-1 overflow-y-auto rounded-b-xl rounded-tr-xl border-2 p-2 sm:p-3"
        style={{ borderColor: "#c9a227", background: "linear-gradient(160deg, rgb(20 12 6 / 0.55), rgb(40 26 12 / 0.45))" }}
      >
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {rows.map((r) => (
            <div key={r.what} className="flex items-center gap-2 rounded-lg bg-black/25 px-2 py-1.5">
              <span className="flex shrink-0 flex-wrap items-center gap-1">
                {r.keys.map((k) => (
                  <KeyCap key={k} k={k} tab={tab} />
                ))}
              </span>
              <span className="text-sm text-[#f6ecd2]">{r.what}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
