/**
 * Graphics quality toggle. Auto picks High on a desktop / strong GPU (MacBook),
 * and keeps the iPad on the current safe Low tier. Other systems read
 * qualitySettings() / live.quality; this panel only changes the choice.
 */
import { useEffect, useState } from "react";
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

export function SettingsPanel({ onClose }: { onClose?: () => void }) {
  const [, bump] = useState(0);
  useEffect(() => subscribeQuality(() => bump((n) => n + 1)), []);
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
