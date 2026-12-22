/**
 * Graphics quality toggle. Auto picks High on a desktop / strong GPU (MacBook),
 * and keeps the iPad on the current safe Low tier. Other systems read
 * qualitySettings() / live.quality; this panel only changes the choice.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useGame } from "../store";
import { CharacterCustomizer } from "../screens/CharacterCustomizer";
import { distinctP2Look } from "../looks";
import {
  getQuality,
  getQualityChoice,
  qualitySettings,
  setQuality,
  subscribeQuality,
  wasAutoDropped,
  type QualityChoice,
} from "../quality";
import { sfx } from "../audio";
import { splitCoop, subscribeSplit, setSplitScreen, setTagMode } from "../world3d/splitCoop";
import { P2ProfilePicker } from "./P2ProfilePicker";
import { cameraInvert, setCameraInvert, subscribeCameraInvert } from "../cameraSettings";

export function SettingsPanel({ onClose }: { onClose?: () => void }) {
  const [, bump] = useState(0);
  useEffect(() => subscribeQuality(() => bump((n) => n + 1)), []);
  useEffect(() => subscribeSplit(() => bump((n) => n + 1)), []);
  useEffect(() => subscribeCameraInvert(() => bump((n) => n + 1)), []);
  const camInv = cameraInvert();
  const [p2Open, setP2Open] = useState(false);
  const [p2Picker, setP2Picker] = useState(false);
  const choice = getQualityChoice();
  const now = getQuality();
  const s = qualitySettings();
  const pick = (c: QualityChoice) => {
    sfx.select();
    setQuality(c);
  };
  return (
    <div className="rounded-lg bg-black/25 p-3" data-pad-ui="settings">
      <p className="text-xs tracking-[0.16em] text-[#e8d48a] uppercase">Graphics</p>
      <p className="mt-1 text-sm text-[#c8b090]">
        Now: {now === "high" ? "High" : "Low"}
        {choice === "auto" ? " (Auto)" : ""}
        {wasAutoDropped() ? " — Auto dropped to Low to stay smooth." : ""}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {(["auto", "high", "low"] as const).map((c) => (
          <button
            key={c}
            type="button"
            data-pad-focus="1"
            className={`min-h-11 rounded-md border px-3 text-sm font-semibold ${
              choice === c
                ? "border-[#e8d48a] bg-[#e8d48a]/20 text-[#f6f1e6]"
                : "border-[#8a6a38] bg-[#1a1410] text-[#d8c8a8]"
            }`}
            onClick={() => pick(c)}
          >
            {c === "auto" ? "Auto" : c === "high" ? "High" : "Low"}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[#a89878]">
        High is for a computer like a MacBook: farther view, sharper shadows, smoother edges, and denser
        grass hooks. The iPad stays on Low unless you pick High. You can also add{" "}
        <span className="text-[#e8d48a]">?quality=high</span> or <span className="text-[#e8d48a]">?quality=low</span> to
        the link. Changing this may refresh the scene for a moment.
      </p>
      {now === "high" ? (
        <p className="mt-1 text-[11px] text-[#8a9a7a]">
          High: view {s.drawDistance} m · shadows {s.shadowMapSize} · {s.antialias ? "MSAA on" : "no AA"} · pixel{" "}
          {s.pixelRatio} · grass hook {s.grassDensity}
        </p>
      ) : null}
      {/* NUM-119: right-stick camera invert, both Off by default (stick right looks right, stick up looks up). */}
      <p className="mt-3 text-xs tracking-[0.16em] text-[#e8d48a] uppercase">Camera</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {(
          [
            ["invertRightStickY", "Invert Right Stick Y", "invert-stick-y"],
            ["invertRightStickX", "Invert Right Stick X", "invert-stick-x"],
          ] as const
        ).map(([key, label, tid]) => (
          <button
            key={key}
            type="button"
            data-pad-focus="1"
            data-testid={tid}
            aria-pressed={camInv[key]}
            className={
              "min-h-11 rounded-md border px-3 text-sm font-semibold " +
              (camInv[key] ? "border-[#e8d48a] bg-[#e8d48a]/20 text-[#f6f1e6]" : "border-[#8a6a38] bg-[#1a1410] text-[#d8c8a8]")
            }
            onClick={() => {
              sfx.select();
              setCameraInvert({ [key]: !camInv[key] });
            }}
          >
            {label}: {camInv[key] ? "On" : "Off"}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-[#a89878]">
        Normally, pushing the right stick up looks up and pushing it right looks right. Turn one On to flip that
        direction. Works for Player 1 and Player 2.
      </p>
      {/* NUM-45 SPLIT_COOP (Run 545): local 2-player split screen, off by default. */}
      <p className="mt-3 text-xs tracking-[0.16em] text-[#e8d48a] uppercase">2 Players</p>
      <button
        type="button"
        data-pad-focus="1"
        data-testid="split-toggle"
        aria-pressed={splitCoop.on}
        className={
          "mt-1.5 min-h-11 rounded-md border px-3 text-sm font-semibold " +
          (splitCoop.on ? "border-[#3fe0c0] bg-[#3fe0c0]/20 text-[#f6f1e6]" : "border-[#8a6a38] bg-[#1a1410] text-[#d8c8a8]")
        }
        onClick={() => {
          sfx.select();
          if (splitCoop.on) setSplitScreen(false);
          else setP2Picker(true);
        }}
      >
        2-Player Split Screen: {splitCoop.on ? "On" : "Off"}
      </button>
      {splitCoop.on ? (
        <button
          type="button"
          data-pad-focus="1"
          data-testid="settings-tag-toggle"
          aria-pressed={splitCoop.tag.active}
          className={
            "mt-1.5 ml-2 min-h-11 rounded-md border px-3 text-sm font-semibold " +
            (splitCoop.tag.active ? "border-red-400 bg-red-600/25 text-red-100" : "border-[#8a6a38] bg-[#1a1410] text-[#d8c8a8]")
          }
          onClick={() => {
            sfx.select();
            setTagMode(!splitCoop.tag.active, "p1");
          }}
        >
          🔴 Tag Mode: {splitCoop.tag.active ? "On" : "Off"}
        </button>
      ) : null}
      {/* NUM-45 Run 547 CUSTOMIZER: Player 2 makes their own hero (defaults to a different look from Player 1). */}
      <button
        type="button"
        data-pad-focus="1"
        data-testid="p2-look-open"
        className="mt-1.5 ml-2 min-h-11 rounded-md border border-[#8a6a38] bg-[#1a1410] px-3 text-sm font-semibold text-[#d8c8a8]"
        onClick={() => {
          sfx.select();
          // First visit: start Player 2 from their own default, nudged away from Player 1's look.
          const st = useGame.getState();
          if (!st.p2Picked) st.setP2Look(distinctP2Look(st.heroLook, st.p2Look));
          setP2Open(true);
        }}
      >
        Player 2 Look
      </button>
      {p2Open && typeof document !== "undefined" ? createPortal(<P2Customizer onClose={() => setP2Open(false)} />, document.body) : null}
      {/* NUM-118: the 2-Player Split Screen button opens the Player 2 save picker (it used to set p2Picker but never render it). */}
      {p2Picker && typeof document !== "undefined"
        ? createPortal(
            <P2ProfilePicker
              onClose={() => setP2Picker(false)}
              onJoined={() => {
                setP2Picker(false);
                onClose?.();
              }}
            />,
            document.body,
          )
        : null}
      <p className="mt-1.5 text-xs leading-relaxed text-[#a89878]">
        Play together! Player 2 (their own look) uses a second Xbox controller, or the Arrow keys to walk, Right Shift to
        jump and the . key to swing.
      </p>
      {onClose ? (
        <button
          type="button"
          data-pad-focus="1"
          className="mt-2 min-h-11 rounded-md border border-[#8a6a38] bg-[#1a1410] px-3 text-sm text-[#d8c8a8]"
          onClick={onClose}
        >
          Close
        </button>
      ) : null}
    </div>
  );
}

export function useQualityTick() {
  const [q, setQ] = useState(getQuality);
  useEffect(() => subscribeQuality((next) => setQ(next)), []);
  return q;
}

/** Run 547: Player 2's Character Customizer, full screen over the game (bright backdrop, live 3D preview). */
function P2Customizer({ onClose }: { onClose: () => void }) {
  const look = useGame((s) => s.p2Look);
  const gender = useGame((s) => s.p2Gender);
  const setP2Look = useGame((s) => s.setP2Look);
  const setP2Gender = useGame((s) => s.setP2Gender);
  return (
    <div className="fixed inset-0 z-[400] flex flex-col bg-gradient-to-b from-[#9fd0f2] to-[#fbf1d6] pt-4" data-testid="p2-customizer" onPointerDown={(e) => e.stopPropagation()}>
      <CharacterCustomizer
        look={look}
        gender={gender}
        kicker="Split screen"
        title="Player 2's hero"
        onLook={(p) => setP2Look(p)}
        onGender={(g) => setP2Gender(g)}
        footer={
          <button
            type="button"
            data-pad-focus="1"
            data-testid="p2-look-done"
            className="min-h-14 w-full rounded-xl bg-[#3a6ab0] text-lg font-bold text-white"
            onClick={() => {
              sfx.select();
              onClose();
            }}
          >
            Done
          </button>
        }
      />
    </div>
  );
}
