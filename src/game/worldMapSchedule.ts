/** Cooperative work for the world map. Each call always advances, then yields when its time budget ends. */
export type MapSteps<T> = Generator<void, T, void>;

export const MAP_MAX_CANVAS = 4096;

export function runMapSlice<T>(
  it: Iterator<void, T, void>,
  budgetMs: number,
  now: () => number = () => performance.now(),
): { done: boolean; elapsed: number } {
  const start = now();
  let done = false;
  do {
    done = !!it.next().done;
  } while (!done && now() - start < budgetMs);
  return { done, elapsed: now() - start };
}

export function finishMapSteps<T>(it: Iterator<void, T, void>): T {
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

export function makeMapCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.min(MAP_MAX_CANVAS, Math.ceil(w)));
  c.height = Math.max(1, Math.min(MAP_MAX_CANVAS, Math.ceil(h)));
  return c;
}

/** iOS keeps canvas memory until the backing store is resized. */
export function releaseMapCanvas(c: HTMLCanvasElement | null | undefined) {
  if (!c) return;
  c.width = 0;
  c.height = 0;
}

type IdleWindow = Window & {
  requestIdleCallback?: (cb: (d: { timeRemaining: () => number; didTimeout: boolean }) => void, o?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

export function scheduleMapTurn(cb: (budget: number) => void, interactive: boolean): () => void {
  const w = window as IdleWindow;
  let cancelled = false;
  let raf = 0, timer = 0, idle = 0;
  const cancel = () => {
    cancelled = true;
    if (raf) window.cancelAnimationFrame(raf);
    if (timer) window.clearTimeout(timer);
    if (idle) w.cancelIdleCallback?.(idle);
  };
  const run = (budget: number) => {
    if (cancelled) return;
    cancel();
    cb(budget);
  };
  if (interactive) {
    // One slice per frame; the timer is a fallback for slow or hidden frames.
    raf = window.requestAnimationFrame(() => run(12));
    timer = window.setTimeout(() => run(12), 40);
  } else if (w.requestIdleCallback) {
    idle = w.requestIdleCallback((d) => run(d.didTimeout ? 4 : Math.max(2, Math.min(8, d.timeRemaining() - 1))), { timeout: 250 });
  } else {
    timer = window.setTimeout(() => run(6), 32);
  }
  return cancel;
}
