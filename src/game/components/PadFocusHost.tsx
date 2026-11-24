/**
 * Always-on gamepad loop. In menus it moves a visible focus ring and clicks with A,
 * goes back with B, and toggles the menu with Start. In the field it hands the tick
 * to input.applyFieldPad. Keyboard and touch keep working; this only runs when a
 * standard-mapping controller is connected.
 */
import { useEffect, useState } from "react";
import { applyFieldPad } from "../input";
import { cSlots, pressC } from "../cButtons";
import { useGame } from "../store";
import { live } from "../world3d/live";
import {
  currentPadMode,
  getWheelHover,
  isGamepadActive,
  isWheelOpen,
  setSelectedC,
  setWheelHover,
  setWheelOpen,
  subscribePad,
  tickPad,
} from "../padState";
import { SettingsPanel } from "./SettingsPanel";
import { WeaponWheel } from "./WeaponWheel";
import { XboxGlyph } from "./XboxGlyph";

const FOCUS_ATTR = "data-pad-focused";

function visible(el: HTMLElement): boolean {
  if (el.closest("[hidden]") || el.getAttribute("aria-hidden") === "true") return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const st = window.getComputedStyle(el);
  return st.visibility !== "hidden" && st.display !== "none" && st.opacity !== "0";
}

function roots(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      "[data-pad-ui], .pack-panel, .quiz-tray, .dialog-box, [data-testid='pad-menu'], .ware-strip, .ware-list, [data-testid='c-picker'], [role='dialog']",
    ),
  ).filter(visible);
}

function candidates(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      "button:not([disabled]), [data-pad-focus], a[href], input, select, textarea, [role='button']",
    ),
  ).filter((el) => visible(el) && !el.hasAttribute("data-pad-skip"));
}

function allCandidates(): HTMLElement[] {
  const rs = roots();
  if (!rs.length) {
    // Title / hub screens: any obvious menu buttons.
    return Array.from(document.querySelectorAll<HTMLElement>("button:not([disabled])")).filter(visible).slice(0, 24);
  }
  // Topmost overlay last in DOM.
  const root = rs[rs.length - 1]!;
  const list = candidates(root);
  return list.length ? list : candidates(rs[0]!);
}

function markFocus(el: HTMLElement | null) {
  document.querySelectorAll(`[${FOCUS_ATTR}]`).forEach((n) => n.removeAttribute(FOCUS_ATTR));
  if (!el) return;
  el.setAttribute(FOCUS_ATTR, "true");
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function moveFocus(dir: "up" | "down" | "left" | "right") {
  const list = allCandidates();
  if (!list.length) return;
  const cur = document.querySelector<HTMLElement>(`[${FOCUS_ATTR}]`);
  let i = cur ? list.indexOf(cur) : -1;
  if (i < 0) {
    markFocus(list[0]!);
    return;
  }
  const vertical = dir === "up" || dir === "down";
  // Prefer a neighbour in that direction; fall back to list order.
  const here = list[i]!.getBoundingClientRect();
  const cx = here.left + here.width / 2;
  const cy = here.top + here.height / 2;
  let best: { el: HTMLElement; score: number } | null = null;
  for (const el of list) {
    if (el === list[i]) continue;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2 - cx;
    const y = r.top + r.height / 2 - cy;
    const along = vertical ? y : x;
    const across = vertical ? x : y;
    const want = dir === "down" || dir === "right" ? 1 : -1;
    if (along * want <= 4) continue;
    const score = Math.abs(along) + Math.abs(across) * 2;
    if (!best || score < best.score) best = { el, score };
  }
  if (best) markFocus(best.el);
  else {
    const next = dir === "up" || dir === "left" ? (i - 1 + list.length) % list.length : (i + 1) % list.length;
    markFocus(list[next]!);
  }
}

function confirmFocus() {
  const el = document.querySelector<HTMLElement>(`[${FOCUS_ATTR}]`) ?? allCandidates()[0];
  if (!el) return;
  if (el instanceof HTMLInputElement && (el.type === "text" || el.type === "search" || el.inputMode === "decimal")) {
    el.focus();
    return;
  }
  el.click();
}

function goBack() {
  const close =
    document.querySelector<HTMLElement>("[data-pad-back]") ??
    Array.from(document.querySelectorAll<HTMLElement>("button")).find((b) =>
      /^(close|back|leave|don’t buy|dont buy|no)$/i.test(b.textContent?.trim() ?? ""),
    );
  if (close && visible(close)) {
    close.click();
    return;
  }
  if (live.bazaar) {
    const ev = new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true });
    window.dispatchEvent(ev);
    // bazaarLeave is also a button labelled Leave
    const leave = Array.from(document.querySelectorAll<HTMLElement>("button")).find((b) => /^leave$/i.test(b.textContent?.trim() ?? ""));
    leave?.click();
    return;
  }
  if (live.talking) {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
    return;
  }
  live.wantPause = true;
}

let fieldAppliedAt = -1;

export function applyPadActionsNow() {
  const now = performance.now();
  const mode = currentPadMode();
  const tick = tickPad(mode, now);
  if (!tick.used && !isGamepadActive()) return;
  if (mode === "field") {
    applyFieldPad(tick, now);
    fieldAppliedAt = now;
    return;
  }
  for (const a of tick.actions) {
    if (a.type === "nav") {
      if (isWheelOpen()) {
        const n = useGame.getState();
        const filled = cSlots(n).filter(Boolean).length;
        if (filled) {
          const dir = a.dir === "left" || a.dir === "up" ? -1 : 1;
          setWheelHover((getWheelHover() + dir + filled) % filled);
        }
      } else moveFocus(a.dir);
    } else if (a.type === "confirm") {
      if (isWheelOpen()) {
        const slots = cSlots(useGame.getState());
        const filled = slots.map((it, i) => (it ? i : -1)).filter((i) => i >= 0);
        const i = filled[getWheelHover() % Math.max(1, filled.length)];
        if (i != null && i >= 0) {
          setSelectedC(i);
          pressC(i);
        }
        setWheelOpen(false);
      } else confirmFocus();
    } else if (a.type === "back") {
      if (isWheelOpen()) setWheelOpen(false);
      else goBack();
    } else if (a.type === "menu") {
      live.wantPause = true;
    } else if (a.type === "wheel") {
      setWheelOpen(a.open);
    }
  }
}

export function PadFocusHost() {
  const [settings, setSettings] = useState(false);
  const [padOn, setPadOn] = useState(false);
  const [mode, setMode] = useState<"field" | "menu">("field");
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      applyPadActionsNow();
      const on = isGamepadActive();
      const m = currentPadMode();
      setPadOn((prev) => (prev === on ? prev : on));
      setMode((prev) => (prev === m ? prev : m));
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    const onList = () => applyPadActionsNow();
    window.addEventListener("gamepadconnected", onList);
    window.addEventListener("gamepaddisconnected", onList);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("gamepadconnected", onList);
      window.removeEventListener("gamepaddisconnected", onList);
    };
  }, []);
  useEffect(() => subscribePad(() => setPadOn(isGamepadActive())), []);

  useEffect(() => {
    (window as unknown as { __openQuality?: () => void }).__openQuality = () => setSettings(true);
    return () => {
      delete (window as unknown as { __openQuality?: () => void }).__openQuality;
    };
  }, []);

  return (
    <>
      <WeaponWheel />
      {settings ? (
        <div className="pointer-events-auto fixed inset-0 z-[85] flex items-center justify-center bg-black/55 p-4" data-pad-ui="settings-modal">
          <div className="w-full max-w-md rounded-2xl border-4 border-[#c9a227] bg-[#3a2a18] p-4">
            <p className="font-display text-xl text-[#f6f1e6]">Settings</p>
            <div className="mt-3">
              <SettingsPanel onClose={() => setSettings(false)} />
            </div>
          </div>
        </div>
      ) : null}
      {padOn && mode === "field" ? (
        <div className="pointer-events-none fixed bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#120e0a]/75 px-3 py-1 text-[11px] font-semibold text-[#f6f1e6] shadow">
          <span className="inline-flex items-center gap-1"><XboxGlyph name="A" /> Jump / Talk</span>
          <span className="inline-flex items-center gap-1"><XboxGlyph name="X" /> Attack</span>
          <span className="inline-flex items-center gap-1"><XboxGlyph name="B" /> Roll</span>
          <span className="inline-flex items-center gap-1"><XboxGlyph name="Y" /> Item</span>
          <span className="inline-flex items-center gap-1"><XboxGlyph name="LT" /> Target</span>
          <span className="inline-flex items-center gap-1"><XboxGlyph name="Start" /> Menu</span>
        </div>
      ) : null}
    </>
  );
}
