// Headless browser environment shared by the knee ball input and exit tests.
import { fileURLToPath } from "node:url";

export async function kneeTestEnv() {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const listeners = new Map();
  const capture = (o) => typeof o === "boolean" ? o : Boolean(o?.capture);
  globalThis.location ??= { search: "", href: "http://localhost/", pathname: "/" };
  globalThis.window = globalThis;
  globalThis.HTMLElement ??= class {};
  globalThis.Element ??= class {};
  globalThis.HTMLCanvasElement ??= class extends globalThis.HTMLElement {};
  globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  globalThis.addEventListener = (type, fn, o) => {
    const key = type + (capture(o) ? ":capture" : ":bubble");
    if (!listeners.has(key)) listeners.set(key, []);
    listeners.get(key).push(fn);
  };
  globalThis.removeEventListener = (type, fn, o) => {
    const key = type + (capture(o) ? ":capture" : ":bubble");
    listeners.set(key, (listeners.get(key) ?? []).filter((f) => f !== fn));
  };
  let clock = performance.now();
  const dispatch = (type, extra = {}) => {
    const e = {
      type, repeat: false, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false,
      timeStamp: ++clock, target: null, defaultPrevented: false, stopped: false, ...extra,
      preventDefault() { this.defaultPrevented = true; },
      stopPropagation() { this.stopped = true; },
      stopImmediatePropagation() { this.stopped = true; },
    };
    for (const phase of ["capture", "bubble"]) {
      for (const fn of [...(listeners.get(type + ":" + phase) ?? [])]) {
        if (e.stopped) return e;
        fn(e);
      }
    }
    return e;
  };
  globalThis.dispatchEvent = (e) => { dispatch(e.type, e); return true; };
  const element = () => ({
    style: {}, setAttribute() {}, appendChild() {}, remove() {}, getContext() { return null; },
    addEventListener() {}, removeEventListener() {},
  });
  globalThis.document = {
    addEventListener() {}, removeEventListener() {}, createElement: element,
    body: { appendChild() {} }, activeElement: null, pointerLockElement: null,
    querySelector() { return null; }, querySelectorAll() { return []; },
  };
  const storage = () => {
    const m = new Map();
    return {
      getItem: (k) => m.has(k) ? m.get(k) : null,
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: (k) => m.delete(k),
      clear: () => m.clear(),
      key: (i) => [...m.keys()][i] ?? null,
      get length() { return m.size; },
    };
  };
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();
  const pad = {
    id: "test controller", index: 0, connected: true, mapping: "standard",
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  };
  const controller = { pad, connected: false };
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { userAgent: "node", maxTouchPoints: 0, getGamepads: () => controller.connected ? [pad] : [] },
  });

  const { createServer } = await import("vite");
  const server = await createServer({
    configFile: false, root, cacheDir: fileURLToPath(new URL("../node_modules/.vite-num186-" + process.pid, import.meta.url)),
    resolve: { alias: { "@": root + "src" } },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: "custom", logLevel: "error",
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  const load = (p) => server.ssrLoadModule("/src/game/" + p);
  const E = {
    server, dispatch, controller, load,
    key: (type, code, extra = {}) => dispatch(type, { code, key: code, ...extra }),
    L: await load("world3d/kneeBallLive.ts"),
    S: await load("world3d/kneeBallSim.ts"),
    R: await load("world3d/kneeBallRules.ts"),
    A: await load("world3d/kneeBallActs.ts"),
    C: await load("world3d/kneeBallControls.ts"),
    T: await load("world3d/kneeBallTouch.ts"),
    I: await load("input.ts"),
    P: await load("padState.ts"),
    PM: await load("padMap.ts"),
    W: await load("world3d/live.ts"),
    ST: await load("store.ts"),
  };
  const { live } = E.W;
  const offKeys = E.I.bindGameKeys();
  const offKnee = E.C.installKneeInput();
  E.tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      E.C.updateKneeInput(1 / 60);
      // Separate controller samples, as in separate animation frames.
      E.P.tickPad(E.P.currentPadMode(), ++clock);
      E.L.applyKneeRequests();
    }
  };
  E.pad = (button, down) => { pad.buttons[E.PM.PAD[button]] = { pressed: down, value: down ? 1 : 0 }; };
  E.start = () => {
    if (E.L.kneeLive.playing) E.A.endKneeBall("load");
    controller.connected = false;
    pad.axes.fill(0);
    pad.buttons.forEach((b) => { b.pressed = false; b.value = 0; });
    for (const code of [...E.I.heldKeys, "Space", "KeyE", "KeyV", "KeyR", "KeyW", "KeyA", "KeyS", "KeyD"]) E.key("keyup", code);
    const reset = () => {
      Object.assign(live, { paused: false, talking: false, passedOut: false, hurtT: 0, holding: "none" });
      E.ST.useGame.setState({ hp: 3, screen: "overworld" });
    };
    reset();
    for (const k of Object.keys(E.I.touchState)) E.I.touchState[k] = typeof E.I.touchState[k] === "number" ? 0 : false;
    E.I.clearQueuedInput();
    const m = E.S.makeMatch(E.R.kneeBallHome());
    E.L.seedKneeSpread(186);
    E.A.attachKneeMatch(m, 0);
    E.m = m;
    E.h = E.S.heroOf(m);
    E.join = () => {
      // Existing gameplay checks run with the test kit, independent of the tournament clock.
      localStorage.setItem("numera.kit", "1");
      // Join in the world, beside the flag man.
      const spot = E.A.kneeExitSpot(E.L.kneeLive.match.field);
      live.x = spot.x;
      live.z = spot.z;
      if (!E.A.joinKneeBall()) throw new Error("Could not join knee ball: " + live.hint);
      for (let i = 0; i < 20; i++) E.A.tickKneeBall(m, 0.05);
      m.pause = 0;
      E.tick();
    };
    return m;
  };
  E.ball = (has = true) => {
    const m = E.m;
    for (const p of m.players) { p.stun = 0; p.tackleCd = 0; p.throwCd = 0; p.reach = 0; }
    m.pause = 0;
    m.events.length = 0;
    if (has) E.S.giveBall(m, E.h);
    else {
      const opp = m.players.find((p) => p.team === 1);
      opp.x = E.h.x + 0.8;
      opp.z = E.h.z;
      E.S.giveBall(m, opp);
    }
  };
  E.close = async () => {
    if (E.L.kneeLive.playing) E.A.endKneeBall("unmount");
    offKnee();
    offKeys();
    await server.close();
    const { rm } = await import("node:fs/promises");
    await rm(fileURLToPath(new URL("../node_modules/.vite-num186-" + process.pid, import.meta.url)), { recursive: true, force: true });
  };
  return E;
}
