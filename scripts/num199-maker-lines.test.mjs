// NUM-199: occasional villager remarks about the Maker.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test, { after, beforeEach } from "node:test";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const g = globalThis;
g.location ??= { search: "", href: "http://localhost/", pathname: "/" };
g.window = g;
g.dispatchEvent ??= () => true;
g.addEventListener ??= () => {};
g.removeEventListener ??= () => {};
g.document ??= { addEventListener() {}, removeEventListener() {}, createElement() { return { getContext() { return null; }, style: {}, setAttribute() {}, removeAttribute() {} }; }, body: { appendChild() {} } };
const mem = {};
g.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; }, clear() {} };
const { createServer } = await import(new URL("../node_modules/vite/dist/node/index.js", import.meta.url).href);

async function load() {
  const server = await createServer({
    configFile: false, root, appType: "custom", resolve: { alias: { "@": root + "src" } },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null }, logLevel: "error",
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{
      name: "maker-test-errand",
      enforce: "pre",
      transform(code, id) {
        // None of these villagers currently gives an errand. Give one an errand only in this test.
        if (id === root + "src/game/errands.ts") {
          return { code: code + '\nbyNpc.set("kettle", { ...ERRANDS[0], id: "test-maker-errand", npc: "kettle", who: "Kettle" });\n', map: null };
        }
        return null;
      },
    }],
  });
  return server;
}
const server = await load();
const warn = console.warn;
console.warn = () => {};
const D = await server.ssrLoadModule("/src/game/dialogue.ts");
const L = await server.ssrLoadModule("/src/game/world3d/live.ts");
const A = await server.ssrLoadModule("/src/game/world3d/alderhavenRules.ts");
const M = await server.ssrLoadModule("/src/game/makerTalk.ts");
const S = await server.ssrLoadModule("/src/game/store.ts");
const C = await server.ssrLoadModule("/src/game/companion.ts");
after(async () => { console.warn = warn; await server.close(); });

const { live } = L;
const entries = Object.entries(M.MAKER_LINES);
const isPassing = (id) => id.startsWith("alder-");
const talks = entries.filter(([id]) => !isPassing(id)).map(([id]) => id);
const makerTexts = new Set(entries.flatMap(([, ls]) => ls.map((l) => l.text)));
const found = (ls) => ls.filter((l) => makerTexts.has(l.text));

function setTime(hour, raining = true) {
  live.day = L.dayFromHour(hour);
  live.raining = raining;
}
function setQuests(extra = {}) {
  S.useGame.setState({ quests: { "errand:test-maker-errand": 2, ...extra } });
}
function context(id, extra = {}) {
  return { name: "Hero", cleared: [], met: [id], quests: S.useGame.getState().quests, hour: L.gameClock().h, ...extra };
}
function ordinary(id, extra = {}) {
  const saved = [live.talking, live.talkNpc];
  live.talking = false;
  live.talkNpc = null;
  try { return D.npcById(id).lines(context(id, extra)); }
  finally { [live.talking, live.talkNpc] = saved; }
}
function talk(id, extra = {}) {
  live.talkNpc = id;
  live.talking = true;
  M.startMakerConversation();
  return D.npcById(id).lines(context(id, extra));
}

beforeEach(() => {
  setTime(12, true);
  setQuests();
  live.cine = null;
  live.story = null;
  live.storyNpc = null;
  live.storybook = null;
  live.rookThanks = false;
});

test("every Maker line belongs to a real person and is wired into the game", () => {
  assert.equal(entries.reduce((n, [, ls]) => n + ls.length, 0), 15);
  for (const [id] of entries) {
    const npc = isPassing(id) ? A.ALDERHAVEN_NPCS.find((n) => n.id === id) : D.npcById(id);
    assert.ok(npc, "missing person " + id);
    assert.ok(npc.name && (!npc.kind || npc.kind === "person"), id);
    if (!isPassing(id)) assert.equal(typeof npc.lines, "function", id);
  }
  assert.match(source("src/game/dialogue.ts"), /\.map\(withMakerTalk\)/);
  assert.match(source("src/game/screens/OverworldScreen.tsx"), /live\.talking = true;\s*startMakerConversation\(\);/);
  assert.match(source("src/game/world3d/WorldCanvas.tsx"), /live\.listen = hitNpc\.name \+ ": " \+ .*nextMakerLine\(hitNpc\.id/);
  assert.equal(M.nextMakerLine("nobody", { hour: 12, raining: true }), null);
});

test("the words say the Maker and never God or Jesus", () => {
  for (const [id, ls] of entries) for (const { text } of ls) {
    assert.match(text, /\bthe Maker\b/, id);
    assert.doesNotMatch(text.replaceAll("the Maker", ""), /maker|mecca|makka|maykuh|may-kuh/i, text);
    assert.doesNotMatch(text, /\b(god|gods|god's|jesus|christ|lord)\b/i, text);
  }
});

test("text fits the talk box or the shorter passing message", () => {
  for (const [id, ls] of entries) for (const { text } of ls) {
    assert.ok(text.trim().length > 0, id);
    assert.doesNotMatch(text, /\n|\{|\}|undefined/, text);
    if (isPassing(id)) {
      const npc = A.ALDERHAVEN_NPCS.find((n) => n.id === id);
      const msg = npc.name + ": " + text;
      assert.ok(text.length <= 60, msg);
      assert.equal(C.listenLine(msg), msg, "passing message is shown as written");
      const longest = Math.max(...A.ALDERHAVEN_NPCS.map((n) => (n.name + ": " + n.line).length));
      assert.ok(msg.length <= longest, msg);
    } else {
      assert.ok(text.length <= 120, text);
    }
  }
});

test("meal, sunset, sunrise and rain lines only fit their own times", () => {
  const all = entries.flatMap(([, ls]) => ls);
  const topic = (t) => all.find((l) => l.topic === t);
  for (let q = 0; q < 96; q++) {
    const hour = q / 4;
    for (const raining of [false, true]) {
      const time = { hour, raining };
      const meal = (hour >= 7 && hour < 9) || (hour >= 11.5 && hour < 13.5) || (hour >= 17 && hour < 19.5);
      assert.equal(M.fitsMakerLine(topic("meal"), time), meal, "meal " + hour);
      assert.equal(M.fitsMakerLine(topic("sunset"), time), !raining && hour >= 17 && hour < 20.25, "sunset " + hour);
      assert.equal(M.fitsMakerLine(topic("sunrise"), time), !raining && hour >= 5.5 && hour < 8, "sunrise " + hour);
      assert.equal(M.fitsMakerLine(topic("rain"), time), raining, "rain " + hour);
    }
  }
});

test("the first talk with each person is ordinary", () => {
  for (const [id, ls] of entries) {
    if (isPassing(id)) {
      const time = { hour: id === "alder-rowan" ? 18 : 12, raining: id !== "alder-rowan" };
      assert.ok(ls.some((l) => M.fitsMakerLine(l, time)), id);
      assert.equal(M.nextMakerLine(id, time), null, id);
    } else {
      assert.ok(M.MAKER_LINES[id].some((l) => M.fitsMakerLine(l, { hour: 12, raining: true })), id);
      const expected = ordinary(id, { met: [] });
      const first = talk(id, { met: [] });
      assert.equal(found(first).length, 0, id);
      assert.deepEqual(first, expected, id);
    }
  }
});

test("Maker lines appear on the second and then every fourth eligible talk", () => {
  for (const [id, ls] of entries) {
    for (let n = 2; n <= 12; n++) {
      // Conversations at an unsuitable time do not count as eligible talks.
      if (id === "cobb" || id === "alder-tamsin") {
        setTime(2, false);
        if (isPassing(id)) assert.equal(M.nextMakerLine(id, { hour: 2, raining: false }), null);
        else assert.equal(found(talk(id)).length, 0);
      }
      setTime(12, true);
      if (id === "alder-rowan") setTime(18, false);
      let text;
      if (isPassing(id)) {
        text = M.nextMakerLine(id, { hour: L.gameClock().t, raining: live.raining })?.text ?? null;
      } else {
        const result = talk(id);
        const added = found(result);
        assert.ok(added.length <= 1, id);
        text = added[0]?.text ?? null;
        if (added.length) {
          assert.equal(added[0].speaker, D.npcById(id).name);
          const baseline = ordinary(id);
          assert.deepEqual(result.flatMap((l) => l.picks ?? []).map((p) => p.label),
            baseline.flatMap((l) => l.picks ?? []).map((p) => p.label), id + " keeps choices");
          const choice = result.findIndex((l) => l.picks?.length);
          if (choice >= 0) assert.ok(result.indexOf(added[0]) < choice, id + " line is reachable");
        }
      }
      const expected = n % 4 === 2;
      assert.equal(text !== null, expected, id + " eligible talk " + n);
      if (text !== null) {
        const line = ls.find((l) => l.text === text);
        assert.ok(line, id + " says its own line");
        assert.ok(M.fitsMakerLine(line, { hour: L.gameClock().t, raining: live.raining }), id);
      }
    }
  }
  setTime(12, true);
});

test("one conversation keeps the same line when re-rendered", () => {
  for (const id of talks) {
    for (let n = 0; n < 4; n++) {
      setTime(12, true);
      const first = talk(id);
      const chosen = found(first).map((l) => l.text);
      assert.deepEqual(D.npcById(id).lines(context(id)), first, id);
      for (const hour of [2, 18]) {
        setTime(hour, false);
        const again = D.npcById(id).lines(context(id));
        assert.deepEqual(found(again).map((l) => l.text), chosen, id);
      }
      setTime(12, true);
      assert.deepEqual(D.npcById(id).lines(context(id)), first, id);
    }
  }
});

test("active quests and errands keep the original conversation", () => {
  const cases = [
    ["nora", { "nora-basket": 1 }, {}],
    ["cobb", { "holt-four": 1 }, {}],
    ["cobb", { "arc:sack": 1 }, { met: ["cobb", "sack-tag"] }],
    ["kettle", { "errand:test-maker-errand": 0 }, {}],
    ["kettle", { "errand:test-maker-errand": 1 }, {}],
  ];
  for (const [id, quests, extra] of cases) {
    for (let n = 0; n < 8; n++) {
      setQuests(quests);
      // The turn-in conversation itself must stay unchanged too.
      live.smashed.norathanks = false;
      live.smashed.cobbfour = false;
      const result = talk(id, extra);
      assert.equal(found(result).length, 0, id + " " + JSON.stringify(quests));
      setQuests(quests);
      live.smashed.norathanks = false;
      live.smashed.cobbfour = false;
      assert.deepEqual(result, ordinary(id, extra), id);
    }
  }
  // After the errand is finished, the same villager can mention the Maker again.
  setQuests();
  assert.ok([1, 2, 3, 4].some(() => found(talk("kettle")).length > 0));
});

test("cutscenes and reading lines outside a conversation stay unchanged", () => {
  for (const flag of ["cine", "story", "storyNpc", "storybook"]) {
    live[flag] = flag === "cine" ? { kind: "story" } : "test";
    for (const id of talks) {
      for (let n = 0; n < 4; n++) {
        const result = talk(id);
        assert.equal(found(result).length, 0, id + " during " + flag);
        assert.deepEqual(result, ordinary(id));
      }
    }
    live[flag] = null;
  }
  for (const id of talks) {
    for (let n = 0; n < 5; n++) assert.equal(found(ordinary(id)).length, 0, id);
  }
  assert.match(source("src/game/world3d/WorldCanvas.tsx"), /live\.cine \|\| live\.story \|\| live\.storyNpc \|\| live\.storybook \? null : nextMakerLine/);
});

test("Maker dialogue does not introduce an import cycle", () => {
  const imports = source("src/game/makerTalk.ts").match(/^import .*$/gm) ?? [];
  assert.deepEqual(imports, ['import type { Mood } from "./babble";']);
});
