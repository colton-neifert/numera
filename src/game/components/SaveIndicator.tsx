import { useEffect, useRef, useState } from "react";
import { SAVED_EVENT } from "../saves";

/** Run 53: a small "Saved" chip in the bottom-left corner after the game writes your save. Autosave runs on
 *  nearly every change, so the chip shows at most once every 30 s (always for the first save of a session),
 *  stays 1.6 s, and never takes clicks. Big enough to read on an iPad at arm's length. */
export function SaveIndicator() {
  const [show, setShow] = useState(false);
  const last = useRef(-1e9);
  const hide = useRef<number | undefined>(undefined);
  useEffect(() => {
    const on = () => {
      const now = performance.now();
      if (now - last.current < 30000) return;
      last.current = now;
      setShow(true);
      window.clearTimeout(hide.current);
      hide.current = window.setTimeout(() => setShow(false), 1600);
    };
    window.addEventListener(SAVED_EVENT, on);
    return () => {
      window.removeEventListener(SAVED_EVENT, on);
      window.clearTimeout(hide.current);
    };
  }, []);
  return (
    <div
      aria-live="polite"
      data-testid="save-indicator"
      className={`pointer-events-none fixed top-[7.5rem] left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-amber-200/60 bg-stone-900/80 px-2.5 py-1 text-xs font-semibold text-amber-50 shadow-lg ${show ? "opacity-100" : "opacity-0 transition-opacity duration-500"}`}
    >
      <svg viewBox="0 0 20 20" className={`h-4 w-4 ${show ? "animate-spin" : ""}`} style={{ animationDuration: "1.6s" }} aria-hidden>
        <path d="M10 2a8 8 0 1 0 8 8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      {show ? "Saved" : ""}
    </div>
  );
}
