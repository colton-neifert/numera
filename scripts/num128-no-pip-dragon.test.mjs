// NUM-128 (Kal, Dec 22): the story is told without Pip and without the story dragon.
// Scans player-facing string literals in src (comments ignored) for "Pip", "Onyx" and "shadow dragon".
// Internal ids ("pip", "pip-hideout", "onyx", clip paths, data-testid) are lowercase and stay.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(n)) files.push(p);
  }
})(join(root, "src"));

// Old boss / meadow cine code that is no longer mounted anywhere (kept for saves and geometry tests).
const UNMOUNTED = ["src/game/world3d/onyxBoss.tsx", "src/game/world3d/onyxFieldCine.tsx"];
const NAMED = /\bPip\b|\bOnyx\b|[Ss]hadow [Dd]ragon/;

function literals(file) {
  const src = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out = [];
  (function visit(n) {
    if (
      ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) ||
      ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isJsxText(n)
    ) {
      // GLSL shader chunks are template literals that can carry // comments; those are not shown to players.
      const shown = n.text.replace(/\/\/[^\n]*/g, "");
      if (NAMED.test(shown)) {
        const { line } = sf.getLineAndCharacterOfPosition(n.getStart());
        out.push(`${file.slice(root.length)}:${line + 1}: ${n.text.trim().slice(0, 120)}`);
      }
    }
    ts.forEachChild(n, visit);
  })(sf);
  return out;
}

test("NUM-128: no player-facing story text names Pip, Onyx or the shadow dragon", () => {
  const hits = files
    .filter((f) => !UNMOUNTED.some((u) => f.endsWith(u)))
    .flatMap(literals);
  assert.deepEqual(hits, []);
});

test("NUM-128: the unmounted Onyx boss and meadow dragon cine are not drawn by the game", () => {
  const users = files.filter((f) => {
    const s = readFileSync(f, "utf8");
    return /from "\.\/onyxBoss"|<OnyxBoss\b|<OnyxCine\b/.test(s) && !f.endsWith("onyxBoss.tsx");
  });
  assert.deepEqual(users.map((f) => f.slice(root.length)), []);
  assert.doesNotMatch(readFileSync(join(root, "src/game/world3d/farTowerTopArt.tsx"), "utf8"), /MINI_CINE_CLIPS\.farTowerPip/);
});

test("NUM-128: story data tells the Three Jewels story", async () => {
  const rescue = readFileSync(join(root, "src/game/rescue.ts"), "utf8");
  assert.match(rescue, /export const FRIEND_NAME = "the Three Jewels";/);
  const book = readFileSync(join(root, "src/game/storybookPages.ts"), "utf8");
  assert.match(book, /Three Jewels/);
  const crystal = readFileSync(join(root, "src/game/world3d/pipCrystal.ts"), "utf8");
  assert.match(crystal, /CHEST_BANNER = "You found 50 glimmers hidden here!";/);
  const boss = readFileSync(join(root, "src/game/world3d/templeBoss.tsx"), "utf8");
  assert.match(boss, /tower: \{ name: "The Hollow Warden"/);
});
