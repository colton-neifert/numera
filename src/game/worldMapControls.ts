/** NUM-187: pointer, wheel and stick navigation through the tilted map camera. */
import { MAP_BOUNDS } from "./worldMapRules";
import { clampPan, mapProject, mapUnproject, type MapView } from "./worldMapView";

export const MAP_MAX_ZOOM = 6;
export type ScreenPoint = { x: number; y: number };

export function normalizeMapView(view: MapView): MapView {
  const zoom = Number.isFinite(view.zoom) ? Math.max(1, Math.min(MAP_MAX_ZOOM, view.zoom!)) : 1;
  return { ...view, zoom: zoom < 1.001 ? 1 : zoom };
}

function bounded(view: MapView): MapView {
  return { ...view, ...clampPan(view) };
}

/** Move the displayed map by a screen-space offset, before boundary clamping. */
function shifted(view: MapView, dx: number, dy: number): MapView {
  const zoom = view.zoom ?? 1;
  if (zoom <= 1) return view;
  const flat = { ...view, zoom: 1 };
  const p = mapProject(flat, view.panU ?? view.W / 2, view.panV ?? view.H / 2);
  const pan = mapUnproject(flat, p.x + dx / (1 - zoom), p.y + dy / (1 - zoom));
  return { ...view, panU: pan.u, panV: pan.v };
}

export function dragMap(view: MapView, dx: number, dy: number): MapView {
  return bounded(shifted(bounded(normalizeMapView(view)), dx, dy));
}

/** Keep the world point under (x, y) at the destination point, unless a map edge prevents it. */
export function zoomMapAt(view: MapView, nextZoom: number, x: number, y: number, toX = x, toY = y): MapView {
  const start = bounded(normalizeMapView(view));
  const next = normalizeMapView({ ...start, zoom: nextZoom });
  if (next.zoom === 1) return bounded(next);
  const anchor = mapUnproject(start, x, y);
  const p = mapProject(next, anchor.u, anchor.v);
  return bounded(shifted(next, toX - p.x, toY - p.y));
}

export function mapWorldPoint(view: MapView, u: number, v: number): ScreenPoint {
  return mapProject(view, ((u - MAP_BOUNDS.x0) / (MAP_BOUNDS.x1 - MAP_BOUNDS.x0)) * view.W, ((v - MAP_BOUNDS.z0) / (MAP_BOUNDS.z1 - MAP_BOUNDS.z0)) * view.H);
}

export function pickMapPoint(view: MapView, x: number, y: number): { x: number; z: number } | null {
  const p = mapUnproject(view, x, y);
  if (!Number.isFinite(p.u) || !Number.isFinite(p.v) || p.u < 0 || p.v < 0 || p.u > view.W || p.v > view.H) return null;
  const b = MAP_BOUNDS;
  return { x: b.x0 + (p.u / view.W) * (b.x1 - b.x0), z: b.z0 + (p.v / view.H) * (b.z1 - b.z0) };
}

/** Follow the stick cursor when it approaches the edge of the zoomed view. */
export function followMapCursor(view: MapView, x: number, z: number): MapView {
  if ((view.zoom ?? 1) <= 1) return view;
  const flat = { ...view, zoom: 1 };
  const nw = mapProject(flat, 0, 0), se = mapProject(flat, view.W, view.H);
  const p = mapWorldPoint(view, x, z);
  const mx = Math.min(45 * view.dpr, (se.x - nw.x) * 0.15);
  const my = Math.min(45 * view.dpr, (se.y - nw.y) * 0.15);
  const left = Math.max(nw.x, mx * 0.5) + mx;
  const right = se.x - mx;
  const top = Math.max(0, nw.y) + my;
  const bottom = Math.min(view.ch, se.y) - my;
  const dx = p.x < left ? left - p.x : p.x > right ? right - p.x : 0;
  const dy = p.y < top ? top - p.y : p.y > bottom ? bottom - p.y : 0;
  return dx || dy ? dragMap(view, dx, dy) : view;
}

export type MapControlHost = {
  getView: () => MapView;
  setView: (view: MapView) => void;
  tap: (point: { x: number; z: number }, screen: ScreenPoint, view: MapView) => void;
};

/** Attach to the canvas; returns a cleanup function. */
export function attachMapControls(c: HTMLCanvasElement, host: MapControlHost): () => void {
  const pointers = new Map<number, ScreenPoint>();
  let down: ScreenPoint | null = null;
  let moved = false;

  const pos = (e: { clientX: number; clientY: number }): ScreenPoint => {
    const r = c.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * c.width) / Math.max(1, r.width),
      y: ((e.clientY - r.top) * c.height) / Math.max(1, r.height),
    };
  };
  const pair = () => {
    const pts = [...pointers.values()];
    const a = pts[0]!, b = pts[1]!;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  };

  const onDown = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const p = pos(e);
    if (pointers.size === 0) {
      down = { x: e.clientX, y: e.clientY };
      moved = false;
    } else {
      moved = true;
    }
    pointers.set(e.pointerId, p);
    try {
      c.setPointerCapture(e.pointerId);
    } catch {
      /* capture can fail if the pointer already ended */
    }
  };
  const onMove = (e: PointerEvent) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    e.preventDefault();
    e.stopPropagation();
    const p = pos(e);
    const view = host.getView();
    if (pointers.size >= 2) {
      const before = pair();
      pointers.set(e.pointerId, p);
      const after = pair();
      const ratio = before.d > 0.5 && after.d > 0.5 ? after.d / before.d : 1;
      host.setView(zoomMapAt(view, (view.zoom ?? 1) * ratio, before.x, before.y, after.x, after.y));
      moved = true;
      return;
    }
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) moved = true;
    if (moved) {
      host.setView(dragMap(view, p.x - prev.x, p.y - prev.y));
      pointers.set(e.pointerId, p);
    }
  };
  const onUp = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return;
    e.preventDefault();
    e.stopPropagation();
    const p = pos(e);
    if (!moved && pointers.size === 1 && e.type === "pointerup") {
      const view = host.getView();
      const point = pickMapPoint(view, p.x, p.y);
      if (point) host.tap(point, p, view);
    }
    pointers.delete(e.pointerId);
    if (pointers.size === 0) down = null;
    try {
      if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const view = host.getView();
    const p = pos(e);
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? Math.max(1, c.clientHeight) : 1;
    const delta = Math.max(-600, Math.min(600, e.deltaY * unit));
    host.setView(zoomMapAt(view, (view.zoom ?? 1) * Math.exp(-delta * 0.002), p.x, p.y));
  };
  const cancel = () => {
    pointers.clear();
    down = null;
    moved = false;
  };
  const lost = (e: PointerEvent) => {
    if (pointers.has(e.pointerId)) {
      pointers.delete(e.pointerId);
      moved = true;
      if (!pointers.size) down = null;
    }
  };

  c.style.touchAction = "none";
  c.style.cursor = "grab";
  c.addEventListener("pointerdown", onDown);
  c.addEventListener("pointermove", onMove);
  c.addEventListener("pointerup", onUp);
  c.addEventListener("pointercancel", onUp);
  c.addEventListener("lostpointercapture", lost);
  c.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("blur", cancel);
  return () => {
    c.removeEventListener("pointerdown", onDown);
    c.removeEventListener("pointermove", onMove);
    c.removeEventListener("pointerup", onUp);
    c.removeEventListener("pointercancel", onUp);
    c.removeEventListener("lostpointercapture", lost);
    c.removeEventListener("wheel", onWheel);
    window.removeEventListener("blur", cancel);
    cancel();
  };
}
