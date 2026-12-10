import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
// Run 451 PEAK_OPENING (Payton 12/10): the horse-ride title and the dad battle are gone. The title is one painted
// picture of the hero on a tall mountain peak; the story text goes straight on to making the hero.
const title = readFileSync("src/game/screens/TitleRide.tsx", "utf8");
const screen = readFileSync("src/game/screens/TitleScreen.tsx", "utf8");
test("Run 451: the title shows the painted peak opening, not the horse ride", () => {
  assert.equal(existsSync("src/game/intro/RideCanvas.tsx"), false);
  assert.doesNotMatch(title, /RideCanvas/);
  assert.match(title, /PEAK_SRC = "\/game\/title\/peak-opening\.jpg"/);
  assert.ok(existsSync("public/game/title/peak-opening.jpg"));
  assert.match(title, /data-testid="peak-opening"/);
});
test("Run 451: the painted opening pushes in slowly, then the logo rises; a tap / key / pad A skips to the logo", () => {
  assert.match(title, /setTimeout\(\(\) => setMode\("title"\), PEAK_CINE_S \* 1000\)/);
  assert.match(title, /if \(mode === "dusk" \|\| mode === "attract"\) setMode\("title"\);/);
  assert.match(title, /p\.buttons\[0\]\?\.pressed/);
  const css = readFileSync("src/styles.css", "utf8");
  assert.match(css, /@keyframes peak-push/);
});
test("Run 451: no dad battle in the opening; after the story text comes making the hero", () => {
  assert.equal(existsSync("src/game/intro/DadBattle.tsx"), false);
  assert.equal(existsSync("src/game/intro/battleCrowd.tsx"), false);
  assert.doesNotMatch(screen, /DadBattle|phase === "dad"/);
  const after = screen.slice(screen.indexOf("function goAfterStory()"));
  assert.match(after.slice(0, 300), /setPhase\("hero"\)/);
});
