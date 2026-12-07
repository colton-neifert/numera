import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const emoji = /[\u{1F300}-\u{1FAFF}]|[\u{2600}-\u{26FF}\u{2700}-\u{2712}\u{2714}-\u{27BF}]\uFE0F|☰/u;

test("418: touch HUD buttons use drawn HudIcon pictures, not emoji glyphs", () => {
  for (const f of ["src/game/components/ItemCluster.tsx", "src/game/components/WeaponWheel.tsx"]) {
    const src = readFileSync(f, "utf8").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
    assert.ok(!emoji.test(src.replace(/🥕/g, "")), `${f} still has an emoji icon`);
    assert.match(src, /<HudIcon /);
  }
  const ow = readFileSync("src/game/screens/OverworldScreen.tsx", "utf8");
  assert.match(ow, /<HudIcon id="menu"/);
  const tp = readFileSync("src/game/components/TouchPad.tsx", "utf8");
  assert.match(tp, /label="R · Guard" icon="shield"/);
});

test("418: HudIcon has original drawings for sword, shield, the C magics and menu", () => {
  const art = readFileSync("src/game/components/ItemArt.tsx", "utf8");
  const hud = art.slice(art.indexOf("const HUD: Record<string, string> = {"), art.indexOf("export function HudIcon"));
  for (const id of ["sword", "shield", "spark", "dash", "grow", "light", "menu"]) assert.ok(hud.includes(`  ${id}: \``), id);
});
