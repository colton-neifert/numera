/**
 * NUM-94: 2-Player Save-Profile Picker.
 * Requires picking a DIFFERENT real save profile (from existing save slots, or creating a new hero profile right here)
 * to join as Player 2 — loading that profile's real customizer hero look, name, and gear.
 */
import { useState } from "react";
import { activeSlot, createP2SaveSlot, readSlots, type FileSlot } from "../saves";
import { BOY_LOOK, GIRL_LOOK, type HeroLookPick } from "../looks";

const TUNIC_SWATCHES = ["#1f9d85", "#3a6a32", "#3b6ea5", "#9a82c8", "#c24b4b", "#d48a2c"] as const;
const HAIR_SWATCHES = ["#6e4a2d", "#d5ae6d", "#2a201c", "#8a4a26", "#b84a2a", "#d8d0c4"] as const;
const SKIN_SWATCHES = ["#f4d4b8", "#e8b898", "#d69e78", "#b87c54", "#8f5b3c", "#633c26"] as const;
const EYE_SWATCHES = ["#24345e", "#4a2e18", "#2d6a4f", "#5e3c78", "#2a6f97", "#4a4a4a"] as const;
import { useGame } from "../store";
import { sfx } from "../audio";
import { setSplitScreen } from "../world3d/splitCoop";
import {
  eligibleP2Slots,
  profileFromSaveData,
  validateP2SlotChoice,
  type P2ProfileInfo,
} from "../world3d/partnerTagRules";

export function P2ProfilePicker({ onClose, onJoined }: { onClose: () => void; onJoined: (profile: P2ProfileInfo) => void }) {
  const p1Slot = activeSlot();
  const [slots, setSlots] = useState<FileSlot[]>(() => readSlots());
  const [error, setError] = useState<string | null>(null);
  const [creatingSlot, setCreatingSlot] = useState<number | null>(null);
  const [newName, setNewName] = useState("");
  const [newGender, setNewGender] = useState<"boy" | "girl">("boy");
  const [newLook, setNewLook] = useState<HeroLookPick>(() => ({ ...BOY_LOOK, tunic: "#1f9d85" }));

  const eligible = eligibleP2Slots(slots, p1Slot);

  const joinWithProfile = (profile: P2ProfileInfo) => {
    const st = useGame.getState();
    st.setP2Gender(profile.heroGender);
    st.setP2Look(profile.heroLook);
    setSplitScreen(true, profile);
    sfx.ok();
    onJoined(profile);
  };

  const handlePickSlot = (idx: number) => {
    const v = validateP2SlotChoice(slots, p1Slot, idx);
    if (!v.ok) {
      setError(v.message);
      return;
    }
    setError(null);
    joinWithProfile(v.profile);
  };

  const handleCreate = () => {
    if (creatingSlot === null) return;
    const trimmed = newName.trim();
    if (!trimmed) {
      setError("Enter a hero name for Player 2.");
      return;
    }
    const created = createP2SaveSlot(creatingSlot, trimmed, newGender, newLook);
    const updated = readSlots();
    setSlots(updated);
    if (!created.empty) {
      const prof = profileFromSaveData(creatingSlot, created.data);
      setError(null);
      joinWithProfile(prof);
    }
  };

  const switchGender = (g: "boy" | "girl") => {
    setNewGender(g);
    const base = g === "girl" ? GIRL_LOOK : BOY_LOOK;
    setNewLook((cur) => ({ ...base, tunic: cur.tunic, skin: cur.skin, hair: cur.hair, eyes: cur.eyes }));
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[400] flex items-center justify-center bg-black/75 p-4"
      data-testid="p2-profile-picker"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-[#3fe0c0]/70 bg-[#1a1410] p-5 text-[#f6f1e6] shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl tracking-tight text-[#3fe0c0]">Choose Player 2 Profile</h2>
            <p className="mt-1 text-xs text-[#f6f1e6]/75">
              Pick a different save profile for Player 2, or create a brand-new hero right here.
            </p>
          </div>
          <button
            type="button"
            className="rounded-lg border border-white/20 px-2.5 py-1 text-sm font-bold text-[#f6f1e6]/80 hover:bg-white/10"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        {error ? (
          <div className="mt-3 rounded-lg border border-red-400/60 bg-red-950/60 px-3 py-2 text-xs font-semibold text-red-200">
            {error}
          </div>
        ) : null}

        <div className="mt-4 space-y-2.5">
          {slots.map((slot, i) => {
            const isP1 = i === p1Slot;
            if (isP1) {
              const p1Name = !slot.empty ? slot.name : useGame.getState().heroName || "Player 1";
              return (
                <div
                  key={i}
                  data-testid={"p2-slot-" + i}
                  className="flex items-center justify-between rounded-xl border border-[#e8d48a]/40 bg-[#e8d48a]/10 px-4 py-3 opacity-75"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#e8d48a] px-1.5 py-0.5 text-[10px] font-black text-[#1a1410]">P1</span>
                      <span className="font-bold text-[#f6f1e6]">File {i + 1}: {p1Name}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#e8d48a]/85">Player 1 active profile — pick a different slot for Player 2</p>
                  </div>
                  <span className="text-xs font-bold text-[#e8d48a]/70">In Use</span>
                </div>
              );
            }
            if (!slot.empty) {
              const prof = profileFromSaveData(i, slot.data);
              return (
                <button
                  key={i}
                  type="button"
                  data-testid={"p2-slot-" + i}
                  onClick={() => handlePickSlot(i)}
                  className="flex w-full items-center justify-between rounded-xl border border-[#3fe0c0]/50 bg-[#122622] px-4 py-3 text-left transition hover:border-[#3fe0c0] hover:bg-[#16332d]"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/30 text-lg font-black shadow"
                      style={{ background: prof.heroLook.tunic }}
                    >
                      {prof.heroGender === "girl" ? "👧" : "🧑"}
                    </span>
                    <div>
                      <div className="font-bold text-[#f6f1e6]">
                        File {i + 1}: {prof.heroName}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#f6f1e6]/75">
                        <span>❤️ {Math.round(prof.maxHp / 4)} Hearts</span>
                        <span>🪙 {prof.coins}</span>
                        {prof.hasSword ? <span>⚔️ Sword</span> : null}
                        {prof.hasShield ? <span>🛡️ Shield</span> : null}
                        {prof.hasBow ? <span>🏹 Bow</span> : null}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-lg bg-[#3fe0c0] px-3 py-1.5 text-xs font-black text-[#0c2a24]">
                    Join as P2
                  </span>
                </button>
              );
            }
            const openForm = creatingSlot === i;
            return (
              <div
                key={i}
                data-testid={"p2-slot-" + i}
                className="rounded-xl border border-dashed border-[#8a6a38]/70 bg-[#231b14] px-4 py-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-[#f6f1e6]/90">File {i + 1}: Empty Slot</div>
                    <div className="text-xs text-[#f6f1e6]/60">Create a real new hero save profile for Player 2</div>
                  </div>
                  <button
                    type="button"
                    data-testid={"p2-create-slot-" + i}
                    onClick={() => {
                      setCreatingSlot(openForm ? null : i);
                      setError(null);
                    }}
                    className="rounded-lg border border-[#3fe0c0]/70 bg-[#3fe0c0]/15 px-3 py-1.5 text-xs font-bold text-[#3fe0c0] hover:bg-[#3fe0c0]/25"
                  >
                    {openForm ? "Cancel" : "+ New Hero"}
                  </button>
                </div>

                {openForm ? (
                  <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#f6f1e6]/80">Hero Name</label>
                      <input
                        type="text"
                        maxLength={18}
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="e.g. Kalmar, Mira, Wren..."
                        className="mt-1 w-full rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-[#3fe0c0]"
                      />
                    </div>
                    <div className="flex gap-2">
                      {(["boy", "girl"] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => switchGender(g)}
                          className={
                            "flex-1 rounded-lg border px-3 py-1.5 text-xs font-bold " +
                            (newGender === g
                              ? "border-[#3fe0c0] bg-[#3fe0c0]/20 text-white"
                              : "border-white/20 bg-black/30 text-white/70")
                          }
                        >
                          {g === "boy" ? "Boy Hero" : "Girl Hero"}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-white/70">Tunic</span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {TUNIC_SWATCHES.slice(0, 6).map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setNewLook((l) => ({ ...l, tunic: c }))}
                              className={"h-6 w-6 rounded-full border-2 " + (newLook.tunic === c ? "border-white scale-110" : "border-black/40")}
                              style={{ background: c }}
                            />
                          ))}
                        </div>
                      </div>
                      <div>
                        <span className="text-white/70">Hair</span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {HAIR_SWATCHES.slice(0, 6).map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setNewLook((l) => ({ ...l, hair: c }))}
                              className={"h-6 w-6 rounded-full border-2 " + (newLook.hair === c ? "border-white scale-110" : "border-black/40")}
                              style={{ background: c }}
                            />
                          ))}
                        </div>
                      </div>
                      <div>
                        <span className="text-white/70">Skin</span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {SKIN_SWATCHES.slice(0, 6).map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setNewLook((l) => ({ ...l, skin: c }))}
                              className={"h-6 w-6 rounded-full border-2 " + (newLook.skin === c ? "border-white scale-110" : "border-black/40")}
                              style={{ background: c }}
                            />
                          ))}
                        </div>
                      </div>
                      <div>
                        <span className="text-white/70">Eyes</span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {EYE_SWATCHES.slice(0, 6).map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setNewLook((l) => ({ ...l, eyes: c }))}
                              className={"h-6 w-6 rounded-full border-2 " + (newLook.eyes === c ? "border-white scale-110" : "border-black/40")}
                              style={{ background: c }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="p2-create-confirm"
                      onClick={handleCreate}
                      className="w-full rounded-lg bg-[#3fe0c0] py-2 text-sm font-black text-[#0c2a24] hover:bg-[#5ff0d2]"
                    >
                      Create Profile & Join as Player 2
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {eligible.filled.length === 0 && eligible.empty.length === 0 ? (
          <p className="mt-3 text-xs text-amber-200">No other save slots available.</p>
        ) : null}
      </div>
    </div>
  );
}
