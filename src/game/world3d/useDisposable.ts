import { useEffect, useMemo, type DependencyList } from "react";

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
