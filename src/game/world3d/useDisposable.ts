import { useEffect, useMemo, useState, type DependencyList } from "react";

type Disposable = { dispose: () => void };
const isDisp = (v: unknown): v is Disposable => Boolean(v) && typeof (v as Disposable).dispose === "function";

/** Dispose a built geometry (or array / plain object of them) when it is rebuilt or its component unmounts. */
export function disposeDeep(v: unknown, depth = 0) {
  if (!v || depth > 2) return;
  if (isDisp(v)) {
    v.dispose();
    return;
  }
  if (Array.isArray(v)) for (const x of v) disposeDeep(x, depth + 1);
  else if (typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) for (const x of Object.values(v)) disposeDeep(x, depth + 1);
}

/**
 * useMemo for GPU resources. R3F only disposes resources it created declaratively; a geometry handed in through
 * `geometry={geo}` is never freed, so each remount (world change, dungeon, revisits) left its buffers on the GPU.
 * Disposing a shared/cached geometry is safe too: three re-uploads it the next time anything draws it.
 */
export function useDisposable<T>(factory: () => T, deps: DependencyList): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const v = useMemo(factory, deps);
  useEffect(() => () => disposeDeep(v), [v]);
  return v;
}

/**
 * Run 501 MEM_SHARE: like useDisposable, but builds a few frames after mount instead of inside the mount, so a heavy
 * one-off mesh does not hold up the first frames. Returns null until it is built; render nothing for null.
 */
export function useDeferredDisposable<T>(factory: () => T, deps: DependencyList, frames = 2): T | null {
  const [v, setV] = useState<T | null>(null);
  useEffect(() => {
    let left = Math.max(1, frames), id = 0, alive = true;
    let built: T | null = null;
    const tick = () => {
      if (!alive) return;
      if (--left > 0) {
        id = requestAnimationFrame(tick);
        return;
      }
      built = factory();
      setV(built);
    };
    id = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(id);
      if (built) disposeDeep(built);
      setV(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return v;
}
