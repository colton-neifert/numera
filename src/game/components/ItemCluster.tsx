/**
 * OoT-style item buttons (Run 20 / 177 HUD_OOT): green B = blade, blue A = action, three yellow C (left/down/right)
 * plus small C-up; desktop R shield uses steel chrome (not a fourth yellow). Key badge = dungeon small keys;
 * carrots while riding. Hearts stay in the panel above. Compact: 2.5 rem buttons, one short row.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { actionLabel } from "../actionLabel";
import { useGame } from "../store";
import { live } from "../world3d/live";
import { C_DIRS, C_ITEMS, assignC, bottleIcon, cSlots, ownsC, pressC, type CItem } from "../cButtons";
import { aLabel, pressA, releaseA } from "../aButton";
import { queueSwing, touchState } from "../input";
import { useSmallScreen } from "../useSmallScreen";
import { isGamepadActive, selectedCIndex, subscribePad } from "../padState";
import { XboxGlyph } from "./XboxGlyph";

const C_ICON: Record<CItem, string> = { axe: "🪓", bow: "🏹", sling: "🌰", boom: "🪃", bomb: "💣", pole: "🎣", bottle: "🫙", ocarina: "🎵", hook: "🪝", fire: "🔥", freeze: "⏱️", grow: "🌱", light: "✨", dash: "💨", spark: "⚡" };
const C_NAME: Record<CItem, string> = { axe: "Axe", bow: "Bow", sling: "Sling", boom: "Boomerang", bomb: "Bombs", pole: "Rod", bottle: "Bottle", ocarina: "Flute", hook: "Grapple Hook", fire: "Fire Ring", freeze: "Time Freezer", grow: "Grow", light: "Light", dash: "Dash", spark: "Spark jump" };
function usePadOn() {
  const [on, setOn] = useState(isGamepadActive);
  useEffect(() => subscribePad(() => setOn(isGamepadActive())), []);
  return on;
}

const TRI: Record<string, string> = {
  up: "border-x-[7px] border-b-[10px] border-x-transparent border-b-[#8a6a08]",
  down: "border-x-[7px] border-t-[10px] border-x-transparent border-t-[#8a6a08]",
  left: "border-y-[7px] border-r-[10px] border-y-transparent border-r-[#8a6a08]",
  right: "border-y-[7px] border-l-[10px] border-y-transparent border-l-[#8a6a08]",
};
// Run 158 OOT_HUD: C-up is the small one on top; C-left / C-down / C-right are the big orange-yellow three.
const POS = ["left-[2.55rem] top-0", "left-[5.1rem] top-[1.5rem]", "left-[2.55rem] top-[3.6rem]", "left-0 top-[1.5rem]"];
// Run 158 MOBILE_HUD: phone diamond, every C button 2.5 rem (40 px, still a fair tap), packed tighter.
const POS_SM = ["left-[2.3rem] top-0", "left-[4.6rem] top-[1.95rem]", "left-[2.3rem] top-[3.9rem]", "left-0 top-[1.95rem]"];

/** Run 151 C_BUTTONS: four yellow C buttons in a diamond. Tap = take the item out (again = use it). An empty one
 *  shows a darker arrow pointing its way; tap it (or long-press a full one) to choose what goes there. Keys 3-6. */
function CDiamond({ pad, sm }: { pad: boolean; count: { n: number; max: number } | null; ammo?: Partial<Record<CItem, number>>; sm?: boolean }) {
  const g = useGame();
  const slots = cSlots(g);
  const [pick, setPick] = useState<number | null>(null);
  const [press, setPress] = useState<number | null>(null);
  const padOn = usePadOn();
  const [sel, setSel] = useState(selectedCIndex);
  useEffect(() => subscribePad(() => setSel(selectedCIndex())), []);
  const hold = useRef(0);
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.repeat || (document.activeElement && /input|textarea/i.test(document.activeElement.tagName))) return;
      const i = ["Digit3", "Digit4", "Digit5", "Digit6"].indexOf(e.code);
      if (i < 0) return;
      if (useGame.getState().screen !== "overworld" || live.engaged) return;
      if (e.shiftKey || !cSlots(useGame.getState())[i]) setPick(i);
      else pressC(i);
    };
    window.addEventListener("keydown", t);
    return () => window.removeEventListener("keydown", t);
  }, []);
  const owned = C_ITEMS.filter((it) => ownsC(g, it));
  return (
    <div className={`pointer-events-auto relative ${sm ? "h-[6.4rem] w-[7.1rem]" : "h-[6.2rem] w-[7.6rem]"}`} data-testid="c-diamond">
      {C_DIRS.map((d, i) => {
        const it = slots[i];
        const icon = it === "bottle" ? bottleIcon(g) : it ? C_ICON[it] : "";
        // Run 274 Phase A: ammo counts live on the collect popup and in the backpack, not on the C buttons.
        const small = d === "up" && !pad;
        return (
          <button
            key={d}
            type="button"
            data-cbtn={`C-${d}`}
            aria-label={`C ${d} · ${it ? C_NAME[it] : "Empty"}`}
            className={`absolute ${(sm ? POS_SM : POS)[i]} flex ${small ? "size-[1.9rem] text-sm" : "size-[2.5rem] text-xl"} items-center justify-center rounded-full border-0 bg-[radial-gradient(circle_at_35%_30%,#ffd968,#e89a1c_70%,#b86a10)] leading-none shadow-[0_2px_6px_rgba(0,0,0,0.55)] ${press === i ? "scale-90" : ""} ${it && (g.holding === it) ? "brightness-125" : ""} ${padOn && sel === i ? "ring-2 ring-white" : ""}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              setPress(i);
              window.clearTimeout(hold.current);
              hold.current = window.setTimeout(() => {
                hold.current = -1;
                setPick(i);
              }, 550);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setPress(null);
              if (hold.current === -1) {
                hold.current = 0;
                return;
              }
              window.clearTimeout(hold.current);
              hold.current = 0;
              if (!it) setPick(i);
              else pressC(i);
            }}
            onPointerLeave={() => {
              setPress(null);
              if (hold.current > 0) window.clearTimeout(hold.current);
              hold.current = 0;
            }}
          >
            {it ? <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">{icon}</span> : <span className={`block size-0 ${TRI[d]}`} />}
            {padOn ? <span className="absolute -top-1 -left-1"><XboxGlyph name={i === 0 ? "D-pad" : i === 1 ? "RB" : "Y"} /></span> : !pad ? <span className="absolute -top-1 -left-1 rounded bg-[#120e0a]/85 px-0.5 text-[9px] leading-tight font-semibold text-[#e8d48a]">{i + 3}</span> : null}
          </button>
        );
      })}
      {pick != null ? (
        // Run 158 C_PICK_FIT: a small centred card, not a drop-down off the cluster (it ran off-screen and over the HUD on iPad).
        <div data-testid="c-picker" className="fixed top-[38%] left-1/2 z-[70] w-56 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#e8d48a]/60 bg-[#120e0a]/95 p-2 text-[#f6f1e6] shadow-lg" onPointerDown={(e) => e.stopPropagation()}>
          <div className="mb-1 text-xs font-semibold text-[#e8d48a]">Put on C {C_DIRS[pick]}:</div>
          {owned.length === 0 ? <div className="text-xs opacity-80">No items yet. (The sword stays on B.)</div> : null}
          <div className="grid grid-cols-4 gap-1">
            {owned.map((it) => (
              <button key={it} type="button" data-cpick={it} title={C_NAME[it]} className="flex size-11 items-center justify-center rounded-full border-0 bg-[#e0b62a] text-lg shadow-[0_2px_6px_rgba(0,0,0,0.45)]" onClick={() => { assignC(pick, it); setPick(null); }}>
                {it === "bottle" ? bottleIcon(g) : C_ICON[it]}
              </button>
            ))}
          </div>
          <div className="mt-1.5 flex gap-1">
            {slots[pick] ? <button type="button" className="rounded bg-[#5a3a2a] px-2 py-0.5 text-xs" onClick={() => { assignC(pick, null); setPick(null); }}>Clear</button> : null}
            <button type="button" className="rounded bg-[#333] px-2 py-0.5 text-xs" onClick={() => setPick(null)}>Close</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** The A button names the action F/E would perform right now (Brief 8); polled, cheap. */
function useActionLabel() {
  const [a, setA] = useState("");
  useEffect(() => {
    const t = window.setInterval(() => setA(actionLabel()), 150);
    return () => window.clearInterval(t);
  }, []);
  return a;
}

type Props = {
  holding: string;
  hasSword: boolean;
  hasShield: boolean;
  hasOcarina: boolean;
  count: { n: number; max: number } | null;
  keys: number;
  inDungeon: boolean;
  riding: boolean;
  carrots: number;
  tired: boolean;
  hp: number;
  maxHp: number;
  pad: boolean;
  /** Run 158 OOT_HUD: ammo shown on every C button that holds a counted item. */
  ammo?: Partial<Record<CItem, number>>;
};

const ICON: Record<string, string> = {
  sword: "🗡️",
  axe: "🪓",
  axes: "🪓",
  bow: "🏹",
  sling: "🌰",
  boom: "🪃",
  bomb: "💣",
  shield: "🛡️",
  pole: "🎣",
  none: "",
};
const NAME: Record<string, string> = { sword: "Sword", axe: "Axe", axes: "Axe", bow: "Bow", sling: "Sling", boom: "Boomerang", bomb: "Bombs", shield: "Shield", pole: "Rod", none: "Empty" };

function Btn({ color, icon, label, sub, keyName, dim, size = "md" }: { color: "green" | "blue" | "yellow" | "steel"; icon: string; label: string; sub?: string; keyName?: string; dim?: boolean; size?: "sm" | "md" | "lg" }) {
  const ring =
    color === "green"
      ? "bg-[radial-gradient(circle_at_35%_30%,#6ad86a,#2f9a3a_65%,#1e6a26)] border-[#c8f0c0]"
      : color === "blue"
        ? "bg-[radial-gradient(circle_at_35%_30%,#7aa8ff,#2a5fd0_65%,#1a3a8a)] border-[#c8dcff]"
        : color === "steel"
          ? "bg-[radial-gradient(circle_at_35%_30%,#d8dde8,#7a8498_65%,#3a4458)] border-[#e8ecf4]"
          : "bg-[radial-gradient(circle_at_35%_30%,#ffd968,#e89a1c_70%,#b86a10)] border-[#ffe9a0]";
  const s = size === "lg" ? "size-14 text-2xl" : size === "sm" ? "size-11 text-xl" : "size-9 text-lg";
  return (
    <div className="relative flex flex-col items-center" title={label} aria-label={label} data-cbtn={label}>
      <div className={`${s} ${ring} ${dim ? "opacity-40" : ""} flex items-center justify-center rounded-full border-0 leading-none shadow-[0_2px_6px_rgba(0,0,0,0.55)]`}>
        <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">{icon}</span>
      </div>
      {sub ? <span className="absolute -bottom-1.5 rounded bg-[#120e0a]/90 px-1 text-[11px] leading-tight font-semibold tabular text-[#f6f1e6]">{sub}</span> : null}
      {keyName ? <span className="absolute -top-1 -left-1 rounded bg-[#120e0a]/85 px-1 text-[11px] leading-tight font-semibold text-[#e8d48a]">{keyName}</span> : null}
    </div>
  );
}

/** Run 158 MOBILE_HUD: on touch the top-right B and A are the real buttons (the bottom B · Sword / Look copies are gone).
 *  Press and hold, released on unmount or lost capture like the pad buttons. */
function Press({ on, onDown, onUp, children, label }: { on: boolean; onDown: () => void; onUp: () => void; children: ReactNode; label: string }) {
  const held = useRef(false);
  const upRef = useRef(onUp);
  upRef.current = onUp;
  useEffect(() => () => {
    if (held.current) {
      held.current = false;
      upRef.current();
    }
  }, []);
  if (!on) return <>{children}</>;
  const rel = () => {
    if (!held.current) return;
    held.current = false;
    onUp();
  };
  return (
    <button
      type="button"
      aria-label={label}
      data-act={label}
      className="pointer-events-auto touch-none select-none rounded-full active:scale-90"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        held.current = true;
        onDown();
      }}
      onPointerUp={rel}
      onPointerCancel={rel}
      onLostPointerCapture={rel}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

function usePadA(pad: boolean) {
  const [a, setA] = useState("");
  useEffect(() => {
    if (!pad) return;
    const t = window.setInterval(() => setA(aLabel()), 150);
    return () => window.clearInterval(t);
  }, [pad]);
  return a;
}

export function ItemCluster(p: Props) {
  const padOn = usePadOn();
  const blade = p.holding === "axe" || p.holding === "axes" ? "axe" : "sword";
  const low = p.hp <= Math.max(1, p.maxHp * 0.25);
  const sm = useSmallScreen() && p.pad;
  const actKey = useActionLabel();
  const padA = usePadA(p.pad);
  const act = p.pad ? padA : actKey;
  return (
    <div className={`item-cluster pointer-events-none flex items-start ${sm ? "gap-1" : "gap-1.5"} px-1 pt-1`} data-testid="item-cluster">
      <Press
        on={p.pad && (p.hasSword || blade === "axe")}
        label={`B · ${NAME[blade]}`}
        onDown={() => {
          queueSwing();
          touchState.swingHeld = true;
        }}
        onUp={() => {
          touchState.swingHeld = false;
        }}
      >
        <Btn color="green" size={sm ? "sm" : "lg"} icon={p.hasSword || blade === "axe" ? ICON[blade]! : ""} label={`${padOn ? "X" : "B"} · ${p.hasSword || blade === "axe" ? NAME[blade] : "No blade"}`} keyName={p.pad ? undefined : padOn ? "X" : "V"} dim={!p.hasSword && blade !== "axe"} />
      </Press>
      <Press on={p.pad} label={act ? `A · ${act}` : "A"} onDown={pressA} onUp={releaseA}>
      <div className="relative flex flex-col items-center">
        {/* Run 158 OOT_HUD: the blue A button carries its context word on its face (Talk, Open, Check…). */}
        <div
          className={`flex ${sm ? "h-11 min-w-11 px-1.5" : "h-14 min-w-14 px-2"} items-center justify-center rounded-full border-0 bg-[radial-gradient(circle_at_35%_30%,#7aa8ff,#2a5fd0_65%,#1a3a8a)] shadow-[0_2px_6px_rgba(0,0,0,0.55)] ${!act && !p.riding && !low ? "opacity-60" : ""}`}
          title={act ? `A · ${act}` : "A · Action"}
          aria-label={act ? `A · ${act}` : p.riding ? "A · Riding" : low ? "A · Low health" : "A · Action"}
          data-cbtn={act ? `A · ${act}` : "A · Action"}
        >
          <span key={act} data-testid={act ? "a-action" : undefined} className={`a-pop font-display ${sm ? "text-[12px]" : "text-[15px]"} leading-none font-bold whitespace-nowrap text-white [text-shadow:0_1px_2px_#000]`}>
            {act || (p.riding ? "🐎" : low ? "❤️" : "A")}
          </span>
        </div>
        {low && !act ? <span className="absolute -bottom-1.5 rounded bg-[#120e0a]/90 px-1 text-[11px] font-semibold tabular text-[#f6f1e6]">{`${Math.ceil(p.hp)}/${p.maxHp}`}</span> : null}
        {act && !p.pad && !padOn ? <span className="absolute -top-1 -left-1 rounded bg-[#120e0a]/85 px-1 text-[11px] leading-tight font-semibold text-[#e8d48a]">F</span> : null}
        {padOn ? <span className="absolute -top-1 -left-1"><XboxGlyph name="A" /></span> : null}
      </div>
      </Press>
      {/* on touch the shield is the R button down by the thumb, so it doesn't repeat up here */}
      {/* Run 177 HUD_OOT: shield is R (steel), not a fourth yellow C — keeps the three yellow item buttons readable. */}
      {p.hasShield && !p.pad ? <Btn color="steel" icon={ICON.shield!} label={padOn ? "RT · Shield" : "R · Shield"} keyName={padOn ? "RT" : "R"} /> : null}
      <CDiamond pad={p.pad} count={p.count} ammo={p.ammo} sm={sm} />
      {p.riding ? (
        <div className="flex flex-col items-center" aria-label={`Carrots ${p.carrots} of 6`} data-cbtn="carrots">
          <span className={`text-lg leading-none ${p.tired ? "opacity-40" : ""}`}>🥕</span>
          <span className="text-xs font-semibold tabular text-[#f6c070]">{p.carrots}/6</span>
        </div>
      ) : null}
      {/* Run 274 Phase A: key counts moved to the collect popup and the backpack. */}
    </div>
  );
}
