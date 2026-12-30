// NUM-187: render the world map offline and check zooming, loading, cleanup and lettering.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);
const CW = 1600, CH = 1000;
const views = {
  full: [1],
  oak: [2.2, 150, 180],
  snow: [1.8, -105.09339372964132, 3195.503211991435],
};

let S, M, V, R, I, F, D, cv, g;
let underLabels = null;
let keepUnderLabels = false;
let frame = null, texts = [], rects = [], drawn = new Set();
// The offline canvas does not allow a zero-sized canvas, so record calls that free one.
const released = new Set();
let terrainBuilds = 0, detailBuilds = 0;
let hooks;
const timers = new Set();
const nativeSetTimeout = globalThis.setTimeout;
const nativeClearTimeout = globalThis.clearTimeout;

function loadCanvas() {
  const candidates = [
    "@napi-rs/canvas",
    process.env.NUMERA_CANVAS_MODULE,
    "/opt/sand/sand-host/node_modules/@napi-rs/canvas/index.js",
  ].filter(Boolean);
  for (const c of candidates) {
    try { return require(c); } catch { /* Try the next installed canvas. */ }
  }
  throw new Error("World map rendering tests need @napi-rs/canvas (install it or set NUMERA_CANVAS_MODULE).");
}

// Execute the real component effects, including the cleanup that runs when the map closes.
const host = {
  slots: [],
  index: 0,
  pending: [],
  useState(initial) {
    const i = host.index++;
    if (!host.slots[i]) host.slots[i] = { value: initial };
    const slot = host.slots[i];
    return [slot.value, (v) => { slot.value = typeof v === "function" ? v(slot.value) : v; }];
  },
  useRef(initial) {
    const i = host.index++;
    if (!host.slots[i]) host.slots[i] = { current: initial };
    return host.slots[i];
  },
  useEffect(fn, deps) {
    const i = host.index++;
    const slot = host.slots[i] ?? (host.slots[i] = {});
    if (!slot.started || !deps || deps.some((d, k) => !Object.is(d, slot.deps[k]))) {
      host.pending.push(() => {
        if (typeof slot.cleanup === "function") slot.cleanup();
        slot.started = true;
        slot.deps = deps;
        slot.cleanup = fn();
      });
    }
  },
};

function setOpen(open) {
  M.worldMap.open = open;
  host.index = 0;
  const tree = S.WorldMapScreen();
  const visit = (n) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) { n.forEach(visit); return; }
    if (n.props?.ref && typeof n.props.ref === "object") n.props.ref.current = cv;
    visit(n.props?.children);
  };
  visit(tree);
  for (const effect of host.pending.splice(0)) effect();
}

before(async () => {
  const canvasLib = loadCanvas();
  const ts = require("typescript");
  globalThis.__num187 = {
    host,
    frame(f) {
      frame = f;
      if (keepUnderLabels) underLabels = new Uint8ClampedArray(g.getImageData(0, 0, CW, CH).data);
    },
    terrainBuilt() { terrainBuilds++; },
    detailBuilt() { detailBuilds++; },
    released(c) { if (c) released.add(c); },
      };
  const mapFile = join(root, "src/game/components/WorldMapScreen.tsx");
  const scheduleFile = join(root, "src/game/worldMapSchedule.ts");
  const reactMock = "data:text/javascript," + encodeURIComponent(
    "export const useState=(...a)=>globalThis.__num187.host.useState(...a);" +
    "export const useRef=(...a)=>globalThis.__num187.host.useRef(...a);" +
    "export const useEffect=(...a)=>globalThis.__num187.host.useEffect(...a);"
  );
  hooks = registerHooks({
    resolve(spec, ctx, next) {
      if (spec === "react" && ctx.parentURL === pathToFileURL(mapFile).href)
        return { url: reactMock, shortCircuit: true };
      if (spec.startsWith("@/")) spec = pathToFileURL(join(root, "src", spec.slice(2))).href;
      if (!ctx.parentURL?.includes("/node_modules/") && (spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("file:")) && ctx.parentURL?.startsWith("file:")) {
        const p = fileURLToPath(new URL(spec, ctx.parentURL));
        for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx", ".js"]) {
          const file = p + ext;
          if (existsSync(file) && statSync(file).isFile()) return next(pathToFileURL(file).href, ctx);
        }
      }
      return next(spec, ctx);
    },
    load(url, ctx, next) {
      if (url.startsWith("file:") && !url.includes("/node_modules/") && /\.tsx?$/.test(url)) {
        const p = fileURLToPath(url);
        let source = ts.transpileModule(readFileSync(p, "utf8"), {
          fileName: p,
          compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
        }).outputText;
        const insert = (needle, replacement) => {
          assert.ok(source.includes(needle), "test instrumentation could not find " + needle + " in " + p);
          source = source.replace(needle, replacement);
        };
        if (p === mapFile) {
          insert("const schedule = () => {",
            "globalThis.__num187.detail = () => ({ cache, terrain, canvas, job, timer });\nconst schedule = () => {");
          insert("terrain = yield* prepareDetailTerrain(",
            "globalThis.__num187.terrainBuilt(); terrain = yield* prepareDetailTerrain(");
          insert("cache = { ...region, canvas, removed, requestedScale: desired };",
            "globalThis.__num187.detailBuilt(); cache = { ...region, canvas, removed, requestedScale: desired };");
          insert("drawLabels(g, placed, dpr);",
            "globalThis.__num187.frame({ placed, view, corners }); drawLabels(g, placed, dpr);");
          source += "\nexport const __num187State = () => ({ baked, loadingPreview, detail: globalThis.__num187.detail?.() });\n";
        }
        if (p === scheduleFile) {
          insert("export function releaseMapCanvas(c) {",
            "export function releaseMapCanvas(c) {\nglobalThis.__num187.released(c);");
        }
        return { format: "module", source, shortCircuit: true };
      }
      return next(url, ctx);
    },
  });

  globalThis.window = globalThis;
  window.location = { search: "?island=1", href: "http://x/?island=1" };
  window.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.localStorage = window.localStorage;
  window.devicePixelRatio = 1;
  window.addEventListener = () => {};
  window.removeEventListener = () => {};
  window.requestAnimationFrame = () => 0;
  window.cancelAnimationFrame = () => {};
  window.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
  window.setTimeout = (fn, ms, ...args) => {
    const id = nativeSetTimeout(() => { timers.delete(id); fn(...args); }, ms);
    timers.add(id);
    return id;
  };
  window.clearTimeout = (id) => { timers.delete(id); nativeClearTimeout(id); };
  globalThis.document = {
    createElement: (t) => t === "canvas" ? canvasLib.createCanvas(1, 1) : {},
    addEventListener() {},
    removeEventListener() {},
    documentElement: { style: {} },
  };
  canvasLib.GlobalFonts.registerFromPath(join(root, "src/game/fonts/Allura-Regular.ttf"), "Allura");
  canvasLib.GlobalFonts.registerFromPath(join(root, "src/game/fonts/IMFellEnglishSC-Regular.ttf"), "IM Fell English SC");

  const load = (p) => import(pathToFileURL(join(root, "src/game", p)).href);
  S = await load("components/WorldMapScreen.tsx");
  M = await load("worldMap.ts");
  V = await load("worldMapView.ts");
  R = await load("worldMapRules.ts");
  D = await load("worldMapDetail.ts");
  I = await load("world3d/island/islandShape.ts");
  F = await load("world3d/field.ts");
  (await load("worldMapFonts.ts")).markMapFontsReady();
  const St = await load("store.ts");
  const W = await load("world3d/island/waystoneRules.ts");
  const quests = { ...(St.useGame.getState().quests ?? {}) };
  for (const w of W.WAYSTONES) quests[W.wayKey(w.id)] = 1;
  St.useGame.setState({ quests });

  cv = canvasLib.createCanvas(CW, CH);
  cv.clientWidth = CW;
  cv.clientHeight = CH;
  cv.style = {};
  cv.addEventListener = () => {};
  cv.removeEventListener = () => {};
  g = cv.getContext("2d");
  const fillText = g.fillText.bind(g), fillRect = g.fillRect.bind(g), drawImage = g.drawImage.bind(g);
  g.fillText = (text, x, y, ...rest) => {
    texts.push({ text: String(text), x, y, width: g.measureText(String(text)).width });
    return fillText(text, x, y, ...rest);
  };
  g.fillRect = (x, y, w, h) => {
    const m = g.getTransform();
    const corners = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]
      .map(([u, v]) => [m.a * u + m.c * v + m.e, m.b * u + m.d * v + m.f]);
    const xs = corners.map((p) => p[0]), ys = corners.map((p) => p[1]);
    const visibleArea =
      Math.max(0, Math.min(CW, Math.max(...xs)) - Math.max(0, Math.min(...xs))) *
      Math.max(0, Math.min(CH, Math.max(...ys)) - Math.max(0, Math.min(...ys)));
    rects.push({ x, y, w, h, color: typeof g.fillStyle === "string" ? g.fillStyle : "gradient", visibleArea });
    return fillRect(x, y, w, h);
  };
  g.drawImage = (img, ...args) => {
    drawn.add(img);
    return drawImage(img, ...args);
  };
});

after(() => {
  if (S && M) {
    for (const slot of host.slots) if (typeof slot?.cleanup === "function") slot.cleanup();
    S.__num187State().detail && M.worldMap.open && setOpen(false);
  }
  for (const id of timers) nativeClearTimeout(id);
  timers.clear();
  globalThis.setTimeout = nativeSetTimeout;
  globalThis.clearTimeout = nativeClearTimeout;
  hooks?.deregister();
});

function setView([zoom, x = 150, z = 180]) {
  const B = R.MAP_BOUNDS;
  S.mapView.zoom = zoom;
  S.mapView.panU = zoom === 1 ? 614 / 2 : (x - B.x0) / 15;
  S.mapView.panV = zoom === 1 ? 467 / 2 : (z - B.z0) / 15;
}

function resetCapture() {
  frame = null;
  underLabels = null;
  texts = [];
  rects = [];
  drawn = new Set();
  g.setTransform(1, 0, 0, 1, 0, 0);
}

function render(view, interactive = false) {
  if (view) setView(view);
  for (let i = 0; i < 40; i++) {
    resetCapture();
    S.draw(g, CW, CH, 1, interactive);
    if (S.__num187State().baked) return { frame, texts, rects, drawn, detail: S.__num187State().detail };
    if (interactive) return { frame, texts, rects, drawn, detail: S.__num187State().detail };
  }
  throw new Error("world map did not finish drawing");
}

const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const isWaterColor = (r, g, b) => b > r + 10 && g > r + 10;
const isLandColor = (r, g, b) => r > b + 25 && g > b + 10;

function assertTerrain(result, name) {
  assert.ok(result.frame, name + ": map frame was drawn");
  const { view } = result.frame;
  const data = g.getImageData(0, 0, CW, CH).data;
  let samples = 0, opaque = 0, terrainPixels = 0;
  const colors = new Set();
  for (let y = 20; y < CH - 20; y += 10) for (let x = 20; x < CW - 20; x += 10) {
    const p = V.mapUnproject(view, x, y);
    if (p.u < 3 || p.v < 3 || p.u > view.W - 3 || p.v > view.H - 3) continue;
    const o = (y * CW + x) * 4;
    samples++;
    if (data[o + 3] === 255) opaque++;
    colors.add((data[o] >> 3) + "," + (data[o + 1] >> 3) + "," + (data[o + 2] >> 3));
  }
  assert.ok(samples > 100, name + ": map occupies the screen");
  assert.equal(opaque, samples, name + ": no transparent holes");
  assert.ok(colors.size > 20, name + ": terrain has visible variation, got " + colors.size + " colors");
  assert.ok(result.drawn.size > 0, name + ": terrain image was drawn");

  // Compare rendered pixels with independently sampled world geography.
  const height = V.mapHeightWith(F.fieldHeight);
  let checked = 0, matched = 0;
  for (let y = 40; y < CH - 40; y += 20) for (let x = 40; x < CW - 40; x += 20) {
    const p = V.mapUnproject(view, x, y);
    if (p.u < 3 || p.v < 3 || p.u > view.W - 3 || p.v > view.H - 3) continue;
    const w = S.screenToWorld(view, x, y);
    const sea = I.coastQ(w.x, w.z) > 1.28 || height(w.x, w.z) < I.SEA_Y - 1;
    const land = I.coastQ(w.x, w.z) < 0.9 && height(w.x, w.z) > I.SEA_Y + 4;
    if (!sea && !land) continue;
    const o = (y * CW + x) * 4;
    const r = data[o], gg = data[o + 1], b = data[o + 2];
    checked++;
    if ((sea && isWaterColor(r, gg, b)) || (land && (isLandColor(r, gg, b) || (r > 200 && gg > 200 && b > 180) || (gg > r && gg > b)))) matched++;
  }
  terrainPixels = matched;
  assert.ok(checked > 100, name + ": enough geography samples");
  assert.ok(terrainPixels / checked > 0.85, name + ": rendered land and water match the world (" + terrainPixels + "/" + checked + ")");
  assert.equal(result.texts.some((t) => t.text === "Drawing the map…"), false, name + ": completed map has no loading message");
}

async function waitForDetail() {
  const start = Date.now();
  while (Date.now() - start < 15000) {
    await new Promise((r) => nativeSetTimeout(r, 20));
    const d = S.__num187State().detail;
    if (d?.canvas && d.cache && !d.job && d.timer === null) {
      const cache = d.cache;
      const area = D.visibleDetailArea(S.currentMapView(CW, CH, 1));
      if (cache.u0 <= area.u0 + .2 && cache.v0 <= area.v0 + .2 &&
          cache.u0 + cache.width / cache.scale >= area.u1 - .2 &&
          cache.v0 + cache.height / cache.scale >= area.v1 - .2) return;
    }
  }
  assert.fail("zoomed terrain did not finish in the background");
}

// Zoom is continuous; sample the whole range across different parts of the island.
const zoomCases = [
  views.full,
  [1.05, 150, 180],
  [1.25, -105, 3195],
  [1.5, 1930, 350],
  views.snow,
  views.oak,
  [4, -105, 3195],
  [6, 1930, 350],
];

test("NUM-187: the loading message is a small notice and never covers the full map", () => {
  const realNow = performance.now.bind(performance);
  try {
    for (const view of zoomCases) {
      setView(view);
      resetCapture();
      // Force a partial initial bake, as on a slow device.
      let clock = realNow();
      performance.now = () => (clock += 6000);
      try { S.draw(g, CW, CH, 1, true); } finally { performance.now = realNow; }
      assert.equal(S.__num187State().baked, null);
      const loading = texts.filter((t) => /Drawing the map/.test(t.text));
      assert.equal(loading.length, 1, "loading message is shown while the initial map is incomplete");
      assert.ok(loading[0].width > 0 && loading[0].width < CW * 0.4, "loading text is small");
      // The first fill is the normal map background, clipped to the map itself.
      assert.equal(rects[0]?.color, "#668f8a", "map background");
      const notice = rects.slice(1);
      assert.equal(notice.length, 1, "one small loading notice");
      for (const r of notice) {
        assert.ok(Math.abs(r.w * r.h) < CW * CH * 0.05,
          "loading notice covers too much of the map: " + JSON.stringify(r));
      }
      assert.ok(drawn.has(S.__num187State().loadingPreview), "terrain is shown while the map loads");
    }
  } finally {
    performance.now = realNow;
  }
});

const labeled = new Map();
function checkLabeledView(name, result) {
  const f = result.frame;
  assert.ok(f, name + ": labels drawn");
  const placed = f.placed;
  assert.ok(placed.length >= 10, name + ": expected map names are visible");
  const overlaps = [];
  for (let i = 0; i < placed.length; i++) {
    const a = placed[i].box;
    assert.ok([a.x0, a.y0, a.x1, a.y1].every(Number.isFinite) && a.x1 > a.x0 && a.y1 > a.y0, placed[i].text);
    for (let j = i + 1; j < placed.length; j++) {
      if (overlap(a, placed[j].box)) overlaps.push(placed[i].text + " overlaps " + placed[j].text);
    }
  }
  assert.deepEqual(overlaps, [], name + ": names must not overlap");
  assert.equal(new Set(placed.map((p) => p.text)).size, placed.length, name + ": each name appears once");
}

test("NUM-187: every zoom level draws visible terrain", () => {
  const preview = S.__num187State().loadingPreview;
  for (const view of zoomCases) {
    const name = Object.keys(views).find((n) => views[n] === view);
    keepUnderLabels = !!name;
    let result;
    try { result = render(view); } finally { keepUnderLabels = false; }
    const zoom = view[0];
    assertTerrain(result, "zoom " + zoom);
    if (zoom > 1.05) {
      assert.ok(result.detail?.cache, "zoom " + zoom + ": detailed terrain exists");
      assert.ok(result.drawn.has(result.detail.canvas), "zoom " + zoom + ": detailed terrain is displayed");
      assert.ok(result.detail.cache.scale > 1, "zoom " + zoom + ": detailed terrain is sharper than the overview");
    }
    if (name) labeled.set(name, { frame, underLabels });
  }
  assert.equal(S.__num187State().loadingPreview, null, "loading preview is dropped after baking");
  if (preview) assert.ok(released.has(preview), "loading preview canvas is released");
});

test("NUM-187: closing frees zoomed terrain and reopening rebuilds it", async () => {
  setOpen(true);
  try {
    const first = render(views.oak);
    assert.ok(first.detail?.terrain && first.detail.cache);
    const oldCanvas = first.detail.canvas;
    const oldPixels = Buffer.from(g.getImageData(0, 0, CW, CH).data);
    const builds = terrainBuilds, details = detailBuilds;
    released.delete(oldCanvas);

    M.closeWorldMap();
    setOpen(false);
    const closed = S.__num187State().detail;
    assert.equal(closed.cache, null, "cached zoom image is dropped");
    assert.equal(closed.terrain, null, "zoomed terrain arrays are dropped");
    assert.equal(closed.canvas, null, "zoom canvas reference is dropped");
    assert.equal(closed.job, null);
    assert.equal(closed.timer, null);
    assert.ok(released.has(oldCanvas), "zoom canvas backing store is released");
    assert.ok(S.__num187State().baked, "overview remains available");

    setOpen(true);
    assert.equal(S.__num187State().detail.terrain, null);
    const overview = render(null, true);
    assert.equal(S.mapView.zoom, 1, "opening the map starts at the whole view");
    assertNoExtraLoading(overview);
    // The player zooms in again after reopening.
    const initial = render(views.oak, true);
    assertTerrain(initial, "reopened map before detail");
    assert.equal(initial.detail.cache, null, "zoomed detail is still loading");
    assertNoExtraLoading(initial);
    await waitForDetail();
    const reopened = render(null, true);
    assertTerrain(reopened, "reopened map");
    assert.equal(terrainBuilds, builds + 1, "reopening rebuilds zoomed terrain");
    assert.ok(detailBuilds > details, "reopening redraws zoom detail");
    assert.ok(reopened.detail.canvas && reopened.detail.canvas !== oldCanvas);
    assert.ok(reopened.drawn.has(reopened.detail.canvas));
    assert.ok(Buffer.from(g.getImageData(0, 0, CW, CH).data).equals(oldPixels), "reopened zoom matches the original");

    // Closing while another zoom is still being prepared cancels that work.
    render([5, -2400, 500], true);
    const pendingCanvas = S.__num187State().detail.canvas;
    setOpen(false);
    const stoppedAt = detailBuilds;
    await new Promise((r) => nativeSetTimeout(r, 180));
    const afterClose = S.__num187State().detail;
    assert.equal(afterClose.terrain, null);
    assert.equal(afterClose.cache, null);
    assert.equal(afterClose.canvas, null);
    assert.equal(afterClose.job, null);
    assert.equal(afterClose.timer, null);
    assert.equal(detailBuilds, stoppedAt, "closed map does not rebuild detail in the background");
    if (pendingCanvas) assert.ok(released.has(pendingCanvas));
  } finally {
    if (M.worldMap.open) setOpen(false);
  }
});

function assertNoExtraLoading(result) {
  assert.equal(result.texts.some((t) => /Drawing the map/.test(t.text)), false);
  assert.equal(result.rects[0]?.color, "#668f8a", "normal map background");
  for (const r of result.rects.slice(1)) {
    // Paper stains are faint gradients. Houses and other symbols use small transformed rectangles.
    if (r.color === "gradient" || r.color === "#668f8a") continue; // Paper stains or a redrawn map background.
    assert.ok(r.visibleArea < CW * CH * .15, "unexpected overlay: " + JSON.stringify(r));
  }
}

test("NUM-187: no two names overlap in the whole, Oakstead and Frostreach views", () => {
  for (const name of Object.keys(views)) {
    if (!labeled.has(name)) labeled.set(name, { frame: render(views[name]).frame });
    checkLabeledView(name, labeled.get(name));
  }
});

test("NUM-187: The Middle Sound sits on water in every view", () => {
  const height = V.mapHeightWith(F.fieldHeight);
  for (const name of Object.keys(views)) {
    let entry = labeled.get(name);
    if (!entry?.underLabels) {
      keepUnderLabels = true;
      try { render(views[name]); entry = { frame, underLabels }; }
      finally { keepUnderLabels = false; }
    }
    const label = entry.frame.placed.find((p) => p.text === "The Middle Sound");
    assert.ok(label, name + ": The Middle Sound is visible");
    const b = label.box;
    let total = 0, waterColors = 0;
    // Check the terrain beneath the letters; their ink and paper halo are not water-colored.
    const data = entry.underLabels;
    assert.ok(data, name + ": terrain captured before lettering");
    for (let y = Math.ceil(b.y0); y < Math.floor(b.y1); y += 2) {
      for (let x = Math.ceil(b.x0); x < Math.floor(b.x1); x += 2) {
        const w = S.screenToWorld(entry.frame.view, x + .5, y + .5);
        const h = I.coastQ(w.x, w.z) > 1.28 ? I.SEA_Y - 9 : height(w.x, w.z);
        assert.ok(h < I.SEA_Y + .05, name + ": The Middle Sound touches land at " + w.x.toFixed(1) + ", " + w.z.toFixed(1));
        total++;
        const o = (y * CW + x) * 4;
        if (isWaterColor(data[o], data[o + 1], data[o + 2])) waterColors++;
      }
    }
    assert.ok(total > 0);
    assert.ok(waterColors / total > .7, name + ": lettering is drawn over water (" + waterColors + "/" + total + ")");
  }
  labeled.clear();
});
