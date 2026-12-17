import { useState, type ReactNode } from "react";
import { sfx } from "../audio";
import { CUSTOM_OPTS, HERO_EYE_SHAPES, LEG_H_MAX, LEG_H_MIN, clampLegH, hairsFor, type HeroLookPick } from "../looks";
import { LookCanvas } from "./LookCanvas";

/**
 * NUM-45 Run 547 CHARACTER CUSTOMIZER (Kal): Boy or Girl, five real 3D hair shapes each, hair colour, four eye
 * shapes, eye colour, freckles, blush, tunic colour and skin tone, with a live 3D preview that updates on every tap.
 * Big, round, iPad-sized buttons in four tabs so a kid can pick fast or just press the button with the defaults.
 * Used for Player 1 on New Game / Edit and for Player 2 in the split-screen settings.
 */
export type CustomizerTab = "hair" | "eyes" | "face" | "clothes";

const TABS: { id: CustomizerTab; name: string; icon: string }[] = [
  { id: "hair", name: "Hair", icon: "💇" },
  { id: "eyes", name: "Eyes", icon: "👀" },
  { id: "face", name: "Face", icon: "😊" },
  { id: "clothes", name: "Clothes", icon: "👕" },
];

function Label({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-semibold tracking-[0.16em] text-[#5a4a2a]/70 uppercase">{children}</p>;
}

function Swatches({ opts, value, onPick, testid }: { opts: readonly { name: string; hex: string }[]; value: string; onPick: (hex: string) => void; testid: string }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-2.5" data-testid={testid}>
      {opts.map((o) => {
        const on = value.toLowerCase() === o.hex.toLowerCase();
        return (
          <button
            key={o.hex}
            type="button"
            title={o.name}
            aria-label={o.name}
            aria-pressed={on}
            onClick={() => onPick(o.hex)}
            className={`size-12 rounded-full border-4 shadow-sm transition-transform duration-150 active:scale-90 ${on ? "scale-110 border-[#f2b632] ring-2 ring-white" : "border-white/90"}`}
            style={{ background: o.hex }}
          />
        );
      })}
    </div>
  );
}

function Chips<T extends string>({ opts, value, onPick, testid }: { opts: readonly { id: T; name: string }[]; value: string; onPick: (id: T) => void; testid: string }) {
  return (
    <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid={testid}>
      {opts.map((o) => {
        const on = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(o.id)}
            className={`min-h-12 rounded-xl border-2 px-3 text-sm font-semibold transition-colors duration-150 ${on ? "border-[#f2b632] bg-[#fff1c8] text-[#5a3a12]" : "border-[#e4d6b4] bg-white/80 text-[#5a4a2a] hover:bg-white"}`}
          >
            {o.name}
          </button>
        );
      })}
    </div>
  );
}

function Toggle({ on, label, onChange, testid }: { on: boolean; label: string; onChange: (v: boolean) => void; testid: string }) {
  return (
    <button
      type="button"
      data-testid={testid}
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className={`flex min-h-14 w-full items-center justify-between rounded-xl border-2 px-4 text-base font-semibold ${on ? "border-[#f2b632] bg-[#fff1c8] text-[#5a3a12]" : "border-[#e4d6b4] bg-white/80 text-[#5a4a2a]"}`}
    >
      <span>{label}</span>
      <span className={`relative h-7 w-12 rounded-full transition-colors ${on ? "bg-[#4caf50]" : "bg-[#cfc4a8]"}`}>
        <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

export function CharacterCustomizer({
  look,
  gender,
  onLook,
  onGender,
  title,
  kicker,
  footer,
}: {
  look: HeroLookPick;
  gender: "boy" | "girl";
  onLook: (patch: Partial<HeroLookPick>) => void;
  onGender: (g: "boy" | "girl") => void;
  title: string;
  kicker?: string;
  footer?: ReactNode;
}) {
  const [tab, setTab] = useState<CustomizerTab>("hair");
  const pick = (patch: Partial<HeroLookPick>) => {
    try {
      sfx.select();
    } catch {
      /* audio must never block a pick */
    }
    onLook(patch);
  };
  return (
    <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-4 overflow-hidden px-4 pt-2 pb-4 md:flex-row" data-testid="character-customizer">
      <div className="relative min-h-64 flex-1 overflow-hidden rounded-3xl border-4 border-white/80 shadow-xl md:min-h-0">
        <LookCanvas look={look} gender={gender} zoom={tab === "clothes" ? "full" : "face"} className="absolute inset-0 size-full" />
        <div className="pointer-events-none absolute top-3 left-4">
          {kicker ? <p className="text-[11px] font-semibold tracking-[0.2em] text-[#2a4a6a]/70 uppercase">{kicker}</p> : null}
          <h1 className="font-display text-3xl leading-none font-semibold text-[#2a3a5a] drop-shadow-[0_1px_0_rgba(255,255,255,0.8)]">{title}</h1>
        </div>
      </div>
      <div className="flex w-full flex-col overflow-hidden rounded-3xl border-4 border-white/80 bg-[#fbf3de] shadow-xl md:w-[25rem]">
        <div className="grid grid-cols-2 gap-2 p-3 pb-2" data-testid="gender-pick">
          {(["boy", "girl"] as const).map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={gender === g}
              onClick={() => {
                try {
                  sfx.select();
                } catch {
                  /* ignore */
                }
                onGender(g);
              }}
              className={`min-h-12 rounded-xl border-2 text-lg font-bold ${gender === g ? "border-[#f2b632] bg-[#ffd86a] text-[#4a2a08]" : "border-[#e4d6b4] bg-white text-[#6a5a3a]"}`}
            >
              {g === "boy" ? "Boy" : "Girl"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1.5 px-3" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              data-testid={`tab-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`flex min-h-12 flex-col items-center justify-center rounded-xl text-xs font-semibold ${tab === t.id ? "bg-[#3a6ab0] text-white" : "bg-white/70 text-[#5a4a2a]"}`}
            >
              <span className="text-lg leading-none">{t.icon}</span>
              {t.name}
            </button>
          ))}
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-3 pt-3">
          {tab === "hair" ? (
            <>
              <div>
                <Label>Hair style</Label>
                <Chips opts={hairsFor(gender)} value={look.hairStyle} onPick={(id) => pick({ hairStyle: id })} testid="hair-styles" />
              </div>
              <div>
                <Label>Hair color</Label>
                <Swatches opts={CUSTOM_OPTS.hair} value={look.hair} onPick={(hex) => pick({ hair: hex })} testid="hair-colors" />
              </div>
            </>
          ) : tab === "eyes" ? (
            <>
              <div>
                <Label>Eye shape</Label>
                <Chips opts={HERO_EYE_SHAPES} value={look.eyeShape} onPick={(id) => pick({ eyeShape: id })} testid="eye-shapes" />
              </div>
              <div>
                <Label>Eye color</Label>
                <Swatches opts={CUSTOM_OPTS.eyes} value={look.eyes} onPick={(hex) => pick({ eyes: hex })} testid="eye-colors" />
              </div>
            </>
          ) : tab === "face" ? (
            <>
              <div className="space-y-2">
                <Toggle on={look.freckles} label="Freckles" onChange={(v) => pick({ freckles: v })} testid="freckles-toggle" />
                <Toggle on={look.blushOn} label="Blush" onChange={(v) => pick({ blushOn: v, blush: look.blush || "#e89088" })} testid="blush-toggle" />
              </div>
              <div>
                <Label>Skin</Label>
                <Swatches opts={CUSTOM_OPTS.skin} value={look.skin} onPick={(hex) => pick({ skin: hex })} testid="skin-colors" />
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div>
                <Label>Tunic color</Label>
                <Swatches opts={CUSTOM_OPTS.tunic} value={look.tunic} onPick={(hex) => pick({ tunic: hex })} testid="tunic-colors" />
              </div>
              {/* NUM-93 (Kal t1496u): a smooth drag slider (not left/right steppers), a subtle natural range. */}
              <div>
                <Label>Leg height</Label>
                <div className="mt-2 flex items-center gap-3">
                  <span className="text-xs font-semibold text-[#5a4a2a]/70">Shorter</span>
                  <input
                    type="range"
                    min={LEG_H_MIN}
                    max={LEG_H_MAX}
                    step={0.005}
                    value={clampLegH(look.legH)}
                    onChange={(e) => onLook({ legH: clampLegH(Number(e.target.value)) })}
                    aria-label="Leg height"
                    data-testid="leg-height"
                    className="h-3 w-full cursor-pointer accent-[#f2b632]"
                  />
                  <span className="text-xs font-semibold text-[#5a4a2a]/70">Longer</span>
                </div>
              </div>
            </div>
          )}
        </div>
        {footer ? <div className="border-t-2 border-[#ecdcb4] p-3">{footer}</div> : null}
      </div>
    </div>
  );
}
