// NUM-56: storybook story cutscenes, cutscene voices and the earthquake / rolling rocks beat (pure rules + wiring checks).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "book56-"));
const tr = (src, out) => writeFileSync(join(dir, out), ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
tr("src/game/world3d/storybookCine.ts", "b.mjs");
tr("src/game/world3d/storyCines.ts", "s.mjs");
const b = await import(pathToFileURL(join(dir, "b.mjs")).href);
const s = await import(pathToFileURL(join(dir, "s.mjs")).href);
const read = (f) => readFileSync(f, "utf8");
const flint = s.STORY_BY_ID.meet_flint;
const mira = s.STORY_BY_ID.meet_mira;
const near = (a, x, eps = 1e-6) => assert.ok(Math.abs(a - x) <= eps, a + " ~ " + x);

test("Flint and Mira tell their stories with drawn storybook plates, then go back to the live 3D scene", () => {
  for (const c of [flint, mira]) {
    const books = c.shots.map((x, i) => [x.book, i]).filter(([p]) => p);
    assert.ok(books.length >= 3, c.id + " has at least three plates");
    for (const [p] of books) assert.ok(b.PLATE_IDS.includes(p), p + " is a known plate");
    const last = books[books.length - 1][1];
    assert.ok(last < c.shots.length - 1 && !c.shots[last + 1].book, "a live 3D shot follows the last plate");
    assert.ok(!c.shots[0].book, "starts in 3D");
    for (const [, i] of books) assert.ok(c.shots[i].who && c.shots[i].say, "the villager tells each plate");
    assert.ok(b.hasBook(c.shots));
  }
  assert.equal(mira.early, true, "Mira's book is spoiler-free for pictures");
});

test("every plate is drawn in StoryPlates.tsx and is spoiler-free", () => {
  const src = read("src/game/components/StoryPlates.tsx");
  for (const p of b.PLATE_IDS) assert.ok(src.includes('case "' + p + '":'), p + " is drawn");
  for (const p of b.PLATE_IDS) assert.ok(b.PLATE_EARLY.includes(p));
  assert.ok(!/<filter|feGaussianBlur|<image|href=/.test(src), "no SVG filters or bitmap images (iPad-safe, original art)");
  const said = [...flint.shots, ...mira.shots].map((x) => x.say).join(" ");
  assert.ok(!/malverak|dragon|castle|tower|keep|onyx/i.test(said), "no spoilers in the storybook stories");
});

test("plates fade in from 3D, crossfade into each other and dissolve back into 3D on time", () => {
  const sh = mira.shots;
  const first = sh.findIndex((x) => x.book);
  const v0 = b.bookView(sh, first, 0, 5);
  assert.equal(v0.a, sh[first].book);
  near(v0.k, 0);
  near(b.bookView(sh, first, b.BOOK_IN_S, 5).k, 1);
  assert.ok(b.bookView(sh, first, b.BOOK_IN_S / 2, 5).k > 0.3);
  // crossfade
  const x0 = b.bookView(sh, first + 1, 0, 5);
  assert.equal(x0.a, sh[first].book);
  assert.equal(x0.b, sh[first + 1].book);
  near(x0.mix, 0);
  near(x0.k, 1);
  near(b.bookView(sh, first + 1, b.BOOK_XFADE_S / 2, 5).mix, 0.5);
  near(b.bookView(sh, first + 1, b.BOOK_XFADE_S, 5).mix, 1);
  near(b.bookView(sh, first + 1, b.BOOK_XFADE_S + 2, 5).mix, 1);
  // mix only rises
  let prev = -1;
  for (let t = 0; t <= b.BOOK_XFADE_S; t += 0.05) {
    const m = b.bookView(sh, first + 1, t, 5).mix;
    assert.ok(m >= prev - 1e-9);
    prev = m;
  }
  // dissolve back into 3D
  const lastBook = sh.map((x) => Boolean(x.book)).lastIndexOf(true);
  const o0 = b.bookView(sh, lastBook + 1, 0, 5);
  assert.equal(o0.out, true);
  near(o0.k, 1);
  assert.equal(o0.a, sh[lastBook].book);
  assert.ok(b.bookView(sh, lastBook + 1, b.BOOK_OUT_S * 0.5, 5).k < 0.75);
  assert.equal(b.bookView(sh, lastBook + 1, b.BOOK_OUT_S, 5).a, null);
  assert.equal(b.bookView(sh, 0, 1, 5).a, null, "no book on plain shots");
  // push across a plate
  assert.ok(b.bookView(sh, first, 4, 5).push > b.bookView(sh, first, 1, 5).push);
});

test("book camera holds still behind the page so the 3D scene comes back from the next shot's start", () => {
  const sh = flint.shots;
  const lastBook = sh.map((x) => Boolean(x.book)).lastIndexOf(true);
  const next = sh[lastBook + 1];
  for (const x of sh.filter((y) => y.book)) assert.deepEqual(x.from, next.from);
});

test("an earthquake hits MID-cutscene in Flint's story, after the plates, and settles before the end", () => {
  const sh = flint.shots;
  const qi = sh.findIndex((x) => (x.quake ?? 0) > 0);
  const lastBook = sh.map((x) => Boolean(x.book)).lastIndexOf(true);
  assert.ok(qi > lastBook && qi < sh.length - 1, "mid cutscene, after the story");
  assert.equal(b.quakeStarts(sh, qi), true);
  assert.equal(sh.filter((_, i) => b.quakeStarts(sh, i)).length, 1, "one quake hit");
  const end = sh.findIndex((_, i) => b.quakeEnds(sh, i));
  assert.ok(end > qi && end < sh.length, "it calms down");
  assert.ok(!(sh[sh.length - 1].quake > 0));
  // shaking shots: hero and Flint look scared, knees bent and hands out
  for (let i = qi; i < end; i++) {
    const x = sh[i];
    assert.ok(x.expr === "scared" || x.expr === "surprised", "hero scared / surprised");
    assert.equal(x.gesture, "handsOut", "hands out (knees bent)");
    assert.ok(x.npcMood === "scared" || x.npcMood === "surprised", "Flint looks scared too");
  }
  assert.ok(sh.slice(qi, end).some((x) => x.who === "Flint" && x.say), "Flint keeps talking to the hero during the quake");
  assert.ok(sh.slice(qi, end).some((x) => x.who === "{name}"), "the hero reacts");
  assert.ok(!mira.shots.some((x) => x.quake), "no quake in Mira's story");
});

test("quake shake snaps in on the hit, glides down and eases out", () => {
  const sh = flint.shots;
  const qi = sh.findIndex((x) => (x.quake ?? 0) > 0);
  near(b.quakeAmp(sh, qi, 0), 0);
  near(b.quakeAmp(sh, qi, 0.25), sh[qi].quake);
  near(b.quakeAmp(sh, qi, 2), sh[qi].quake);
  const q2 = b.quakeAmp(sh, qi + 1, 0);
  near(q2, sh[qi].quake, 1e-6);
  near(b.quakeAmp(sh, qi + 1, 5), sh[qi + 1].quake);
  const end = sh.findIndex((_, i) => b.quakeEnds(sh, i));
  assert.ok(b.quakeAmp(sh, end, 0) > 0, "eases out, no snap to still");
  near(b.quakeAmp(sh, end, 1.2), 0);
  near(b.quakeAmp(sh, 0, 1), 0);
  for (let t = 0; t < 5; t += 0.013) {
    const o = b.quakeShake(t, 1);
    assert.ok(Math.abs(o.x) < 0.2 && Math.abs(o.y) < 0.2 && Math.abs(o.z) < 0.2, "gentle enough not to make anyone sick");
  }
  const z = b.quakeShake(1.3, 0);
  assert.deepEqual([z.x, z.y, z.z].map(Math.abs), [0, 0, 0]);
});

test("rocks fall around the hero, crash, then roll AWAY from him and come to rest", () => {
  const seeds = b.quakeRockSeeds();
  assert.equal(seeds.length, b.QUAKE_ROCKS);
  assert.ok(b.QUAKE_ROCKS <= 12, "lean: one instanced mesh, a handful of rocks");
  let hits = 0, rolls = 0;
  for (const sd of seeds) {
    const r = b.spawnRock(sd, 10, 20, 5);
    assert.ok(Math.hypot(r.x - 10, r.z - 20) >= 2.5, "never lands on the hero");
    assert.ok(r.y > 5 + 6, "drops from the sky");
    const d0 = Math.hypot(r.x - 10, r.z - 20);
    let t = 0, lastD = d0, minD = d0;
    while (t < 20 && !r.rest) {
      const ev = b.rockStep(r, 1 / 60, 5);
      if (ev === "hit") hits++;
      if (ev === "roll") rolls++;
      assert.ok(r.y >= 5 + r.size - 1e-9, "never sinks into the ground");
      const d = Math.hypot(r.x - 10, r.z - 20);
      minD = Math.min(minD, d);
      lastD = d;
      t += 1 / 60;
    }
    assert.ok(r.rest, "comes to rest");
    assert.ok(lastD > d0 + 0.5, "rolled outward");
    assert.ok(minD >= d0 - 1e-6, "never rolls toward the hero");
    assert.ok(r.bounces >= 1);
    assert.ok(Math.abs(r.rx) + Math.abs(r.rz) > 0.5, "it tumbles / rolls");
  }
  assert.equal(hits, b.QUAKE_ROCKS, "each rock crashes once (crash SFX, dust and rumble)");
  assert.ok(rolls >= 1);
  // staggered: not all at once
  assert.ok(new Set(seeds.map((x) => x.delay.toFixed(2))).size >= 5);
  const w = b.spawnRock(seeds[seeds.length - 1], 0, 0, 0);
  if (w.wait > 0) {
    const y0 = w.y;
    b.rockStep(w, 0.01, 0);
    assert.equal(w.y, y0, "waits before falling");
  }
});

test("every spoken cutscene shot maps to a real spoken clip (NUM-112: no gibberish/babble)", () => {
  const qi = flint.shots.findIndex((x) => (x.quake ?? 0) > 0);
  const hit = b.voiceFor(flint.shots[qi], 0.3, { cineId: flint.id, index: qi, gender: "boy", age: "young" });
  assert.ok(hit && hit.clip.startsWith("cutscenes/"), "quake shot with dialogue plays real spoken clip");
  const flIdx = flint.shots.findIndex((x) => x.who === "Flint");
  const flVoice = b.voiceFor(flint.shots[flIdx], 0.5, { cineId: flint.id, index: flIdx });
  assert.equal(flVoice.clip, "cutscenes/meet_flint-" + flIdx);
  const narVoice = b.voiceFor(flint.shots[0], 0.5, { cineId: flint.id, index: 0 });
  assert.equal(narVoice.clip, "cutscenes/meet_flint-0", "narration has real spoken voice");
  const heroIdx = mira.shots.findIndex((x) => x.who === "{name}");
  assert.equal(b.voiceFor(mira.shots[heroIdx], 0.1, { cineId: mira.id, index: heroIdx, gender: "boy" }).clip, "cutscenes/meet_mira-" + heroIdx + "-boy");
  assert.equal(b.voiceFor(mira.shots[heroIdx], 0.1, { cineId: mira.id, index: heroIdx, gender: "girl" }).clip, "cutscenes/meet_mira-" + heroIdx + "-girl");
  // every speaking villager in a meet cutscene has a real spoken clip (never babble/mumble)
  for (const c of s.STORY_CINES.filter((x) => x.kind === "meet")) {
    c.shots.forEach((x, idx) => {
      if (x.say) {
        const v = b.voiceFor(x, 0.5, { cineId: c.id, index: idx });
        assert.ok(v && v.clip.startsWith("cutscenes/"), c.id + "[" + idx + "]: " + (x.who ?? "narrator"));
      }
    });
  }
  const clips = new Set([b.HERO_GASP, ...Object.values(b.QUAKE_SFX), ...b.BOOK_MUSIC, b.TENSE_MUSIC]);
  for (const c of clips) {
    const f = "public/game/sfx/" + c + ".mp3";
    assert.ok(existsSync(f), f);
    assert.ok(statSync(f).size > 2000 && statSync(f).size < 900000, f + " size");
  }
  for (const c of ["quake-rumble", "rocks-fall", "rock-roll", "hero-babble", "hero-gasp", "flint-babble"]) {
    const buf = readFileSync("public/game/sfx/" + c + ".mp3");
    // MPEG frame header after any ID3 tag: channel mode bits 11 = mono.
    let i = 0;
    if (buf.slice(0, 3).toString() === "ID3") i = 10 + ((buf[6] << 21) | (buf[7] << 14) | (buf[8] << 7) | buf[9]);
    while (i < buf.length - 4 && !(buf[i] === 0xff && (buf[i + 1] & 0xe0) === 0xe0)) i++;
    assert.equal((buf[i + 3] >> 6) & 3, 3, c + " is mono");
    assert.ok(statSync("public/game/sfx/" + c + ".mp3").size < 80000, c + " is short");
  }
});

test("music: soft piano under the storybook, a tense bed under the quake, both faded out after", () => {
  const cues = flint.shots.map((_, i) => b.musicCue(flint.shots, i)).filter(Boolean);
  assert.deepEqual(cues, ["book", "bookEnd", "tense", "tenseEnd"]);
  const mc = mira.shots.map((_, i) => b.musicCue(mira.shots, i)).filter(Boolean);
  assert.deepEqual(mc, ["book", "bookEnd"]);
});

test("wiring: StoryCine plays voices, music, the quake (SFX, rumble, rocks, shake, moods) and cleans up", () => {
  const src = read("src/game/world3d/StoryCine.tsx");
  for (const k of ['rumbleKind("bigImpact")', 'rumbleKind("rockFall")', "QUAKE_SFX.rumble", "QUAKE_SFX.fall", "QUAKE_SFX.hit", "QUAKE_SFX.roll", "voiceFor(", "musicCue(", "quakeShake(", "quakeAmp(", "rockStep(", "spawnRock(", "instancedMesh", "live.npcMood[live.storyNpc] = at.shot.npcMood", "shotStart(s, at.index)", "bookView("])
    assert.ok(src.includes(k), "StoryCine uses " + k);
  const fin = src.slice(src.indexOf("function finish()"), src.indexOf("function finish()") + 300);
  assert.ok(fin.includes("stopCineMusic()") && fin.includes("clearNpcMood()") && fin.includes("rocks.length = 0"), "finish / skip stops music, clears moods and rocks");
  assert.ok(src.includes("setHeroCue(ex, s.gesture"), "the shot's expr / gesture still drive the NUM-57 hero face hooks");
  const ov = read("src/game/components/StoryOverlay.tsx");
  assert.ok(ov.includes("<StoryPlates book={v.book} />"));
  const scs = read("src/game/world3d/storyCines.ts");
  assert.ok(/book\?: import\("\.\/storybookCine"\)\.PlateId/.test(scs) && /quake\?: number/.test(scs));
});
