import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";
import * as P from "../src/game/world3d/partnerTagRules.ts";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(path.join(root, p), "utf8");

test("NUM-212: no partner emote controls, labels, or animations remain", () => {
  const files = [];
  const walk = (dir) => {
    for (const e of readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx?|jsx?|css|json)$/.test(e.name)) files.push(p);
    }
  };
  walk("src");
  for (const p of files) {
    let s = read(p).replace(/remote|ZoneMote|ZONE_MOTES/gi, "");
    if (p === "src/lib/multiplayer/p2p.ts") {
      s = s.replace(/\/\/ Older clients[^\n]*/g, "").replace(/partner_emote/g, "");
    }
    assert.doesNotMatch(s, /emote|Jump-up High Five|Circle Dance|Backflip Over|backflip_over|circle_dance/i, p);
  }
  const overlay = read("src/game/components/SplitCoopOverlay.tsx");
  assert.doesNotMatch(overlay, /Digit[1-4]|["']Hug["']|>\s*Hug\s*</);
  assert.match(overlay, /tag-mode-toggle/);
  assert.match(overlay, /e\.code === "Backslash"/);
  assert.equal(Object.keys(P).some((k) => /emote/i.test(k)), false);
});

test("NUM-212: legacy emote messages are dropped while normal multiplayer messages still arrive", () => {
  const js = ts.transpileModule(read("src/lib/multiplayer/p2p.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText.replaceAll("import.meta.env", "({ VITE_STUN_URLS: undefined })");
  const exports = {};
  vm.runInNewContext(js, { exports, console });
  const received = [];
  const room = new exports.P2PRoom({
    room: "test", selfId: "me",
    onMessage: (_from, data) => received.push(JSON.parse(JSON.stringify(data))),
  });
  const channel = { label: "reliable", readyState: "open", send() {} };
  room.attachChannel({ info: { id: "friend" } }, channel);
  const send = (wire) => channel.onmessage({ data: JSON.stringify(wire) });

  for (const id of ["hug", "highfive", "circle_dance", "backflip_over", "unknown"]) {
    const packet = { type: "partner_emote", id, initiator: "p1", partner: "p2", midX: 0, midY: 0, midZ: 0, axisYaw: 0 };
    send({ t: "d", d: packet });
    send(packet);
    send({ t: "partner_emote", d: packet });
  }
  send(null);
  channel.onmessage({ data: "not json" });
  assert.deepEqual(received, []);

  const normal = [{ type: "partner_tag", active: true }, { x: 1, y: 2, z: 3 }];
  for (const d of normal) send({ t: "d", d });
  assert.deepEqual(received, normal);

});

test("NUM-212: an old save with leftover emote data still loads for co-op", () => {
  const probe = [
    'import assert from "node:assert/strict";',
    'import { pathToFileURL } from "node:url";',
    'const mem = new Map();',
    'globalThis.localStorage = {',
    '  getItem: (k) => mem.has(k) ? mem.get(k) : null,',
    '  setItem: (k, v) => mem.set(k, String(v)),',
    '  removeItem: (k) => mem.delete(k),',
    '};',
    'globalThis.window = { location: { search: "" }, localStorage: globalThis.localStorage, addEventListener() {} };',
    'const load = (p) => import(pathToFileURL(process.cwd() + "/" + p).href);',
    'const S = await load("src/game/saves.ts");',
    'const SC = await load("src/game/world3d/splitCoop.ts");',
    'const P = await load("src/game/world3d/partnerTagRules.ts");',
    'const created = S.createP2SaveSlot(1, "Mira", "girl", { tunic: "#9a82c8", hair: "#8a4a26" });',
    'assert.equal(created.empty, false);',
    'const slots = S.readSlots();',
    'slots[1].data.emote = { id: "hug" };',
    'slots[1].data.emotes = ["hug", "highfive"];',
    'localStorage.setItem("numera-files-v2", JSON.stringify(slots));',
    'const saved = S.readSlots()[1];',
    'assert.equal(saved.empty, false);',
    'S.loadSlot(1);',
    'const profile = P.profileFromSaveData(1, saved.data);',
    'assert.equal(profile.heroName, "Mira");',
    'SC.setSplitScreen(true, profile);',
    'assert.equal(SC.splitCoop.on, true);',
    'assert.equal("emote" in SC.splitCoop, false);',
    'assert.equal("emoteNear" in SC.splitCoop, false);',
    'SC.setTagMode(true);',
    'assert.equal(SC.splitCoop.tag.active, true);',
    'SC.setSplitScreen(false);',
  ].join("\n");
  // Self-contained TS loader (committed scripts/_tsregister.mjs can't compile parameter properties, and
  // _tsxregister.mjs stubs the real store): resolves extensionless .ts/.tsx and "@/" -> src/, keeps the real store.
  const loaderHooks = String.raw`
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) {
    const base = new URL(ROOT + spec.slice(2));
    const p = fileURLToPath(base);
    for (const ext of ["", ".ts", ".tsx", ".js", "/index.ts"]) {
      if (existsSync(p + ext) && /\.[jt]sx?$/.test(p + ext)) return next(base.href + ext, ctx);
    }
  }
  if ((spec.startsWith(".") || spec.startsWith("/")) && ctx.parentURL?.startsWith("file:")) {
    const base = new URL(spec, ctx.parentURL);
    const p = fileURLToPath(base);
    for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
      if (/\.(ts|tsx)$/.test(p + ext) && existsSync(p + ext)) return next(base.href + ext, ctx);
    }
  }
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url.startsWith("file:") && /\.tsx?$/.test(url)) {
    const s = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(s, { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
`;
  const tsUrl = new URL("../node_modules/typescript/lib/typescript.js", import.meta.url).href;
  const srcRoot = new URL("../src/", import.meta.url).href;
  const loader =
    'import { existsSync, readFileSync } from "node:fs";\n' +
    'import { fileURLToPath } from "node:url";\n' +
    `import ts from ${JSON.stringify(tsUrl)};\n` +
    `const ROOT = ${JSON.stringify(srcRoot)};\n` +
    loaderHooks;
  const registerSrc = `import { register } from "node:module"; register(${JSON.stringify("data:text/javascript," + encodeURIComponent(loader))}, import.meta.url);`;
  execFileSync(process.execPath, ["--import", "data:text/javascript," + encodeURIComponent(registerSrc), "--input-type=module", "-e", probe], {
    cwd: root, stdio: "inherit",
  });
});
