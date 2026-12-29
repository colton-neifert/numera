// NUM-153 (Kal): no old oak, its leaf, or the oak lesson in the story.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const FILES = [
  "src/game/story.ts",
  "src/game/storybookPages.ts",
  "src/game/world3d/storyCines.ts",
  "src/game/intro/ForgeCinema.tsx",
  "src/game/chronicle.ts",
  "src/game/hearts.ts",
  "src/game/mail.ts",
  "src/lib/mailAi.ts",
  "src/game/mysteryTalk.ts",
  "src/game/songs.ts",
  "src/game/dialogue.ts",
  "src/game/screens/HubScreen.tsx",
  "src/game/screens/MarketScreen.tsx",
];
const BAD = /old oak|\bthe oak\b|oak's|oak’s|last leaf|green leaf|sleeping doors|story\/oak\.mp4/i;

test("NUM-153: story text never mentions the old oak, its leaf, or the oak lesson", () => {
  for (const f of FILES) {
    const src = read(f)
      .split("\n")
      .filter((l) => !/^\s*(\/\/|\*)/.test(l)) // comments are not shown to players
      .join("\n");
    const m = src.match(BAD);
    assert.equal(m, null, f + " still says: " + (m && m[0]));
  }
});

test("NUM-153: the jewels, trap door, Book of True Names and Malverak stay", () => {
  const intro = read("src/game/world3d/storyCines.ts");
  for (const s of ["Three Jewels", "trap door", "Book of True Names", "Malverak"]) assert.ok(intro.includes(s), s);
  const book = read("src/game/storybookPages.ts");
  for (const s of ["jewels", "trap door", "Book of True Names", "Malverak"]) assert.ok(book.includes(s), s);
});

test("NUM-153: Vale Song still opens the night well (songOk is the song name)", () => {
  assert.match(read("src/game/songs.ts"), /id: "oak", name: "Vale Song"/);
  assert.match(read("src/game/world3d/secrets.tsx"), /oak\|vale/);
});

test("NUM-153: the rewritten opening line never plays the old oak recording", () => {
  const cines = read("src/game/world3d/storyCines.ts");
  assert.ok(cines.includes("This morning, one brave kid from Oakstead sets out to find the three jewels before Malverak does."));
  const clip = fileURLToPath(new URL("../public/game/sfx/cutscenes/intro-5.mp3", import.meta.url));
  const pcm = execFileSync("ffmpeg", ["-v", "error", "-i", clip, "-f", "s16le", "-ac", "1", "-"]);
  assert.ok(pcm.length > 0);
  let peak = 0;
  for (let i = 0; i + 1 < pcm.length; i += 2) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)));
  assert.ok(peak <= 2, "intro-5 must remain silent until the rewritten line has matching narration");
});
