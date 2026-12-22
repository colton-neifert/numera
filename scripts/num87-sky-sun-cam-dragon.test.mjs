// NUM-87 (Kal's live playtest, Dec 17): one scenic 3D opening story, seamless sky, real sun arc + matching shadows,
// look all the way straight up, the sculpted shadow dragon, and speech-bubble text that always fits.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as Sun from "../src/game/world3d/sunPath.ts";
import * as Cam from "../src/game/world3d/camLookUp.ts";
import * as Geo from "../src/game/world3d/onyxGeo.ts";
import { bubbleFit, BUBBLE_TEXT_W, BUBBLE_TEXT_H } from "../src/game/world3d/bubbleFit.ts";
import { STORY_BY_ID, INTRO_STAGE } from "../src/game/world3d/storyCines.ts";

const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

test("sun arc: east in the morning, high in the south at midday, west in the evening", () => {
  const m = Sun.sunDirAt(7), n = Sun.sunDirAt(12.5), e = Sun.sunDirAt(18);
  for (const d of [m, n, e]) assert.ok(Math.abs(Math.hypot(d.x, d.y, d.z) - 1) < 1e-9);
  assert.ok(m.x > 0.7, "morning sun is east (+X)");
  assert.ok(e.x < -0.7, "evening sun is west (-X)");
  assert.ok(Math.abs(n.x) < 0.02 && n.z > 0, "noon sun is due south (+Z)");
  assert.ok(Sun.sunElev(n) > 1.0 && Sun.sunElev(n) > Sun.sunElev(m) && Sun.sunElev(n) > Sun.sunElev(e), "highest at noon");
  assert.equal(Sun.sunCompass(Sun.sunDirAt(6.6)), "east");
  assert.equal(Sun.sunCompass(n), "south");
  assert.equal(Sun.sunCompass(Sun.sunDirAt(18.4)), "west");
  // Smooth: elevation rises every hour until noon, then falls.
  let prev = -1;
  for (let h = 6; h <= 12.5; h += 0.5) { const el = Sun.sunElev(Sun.sunDirAt(h)); assert.ok(el >= prev - 1e-9); prev = el; }
  for (let h = 12.5; h <= 19; h += 0.5) { const el = Sun.sunElev(Sun.sunDirAt(h)); assert.ok(el <= prev + 1e-9); prev = el; }
  assert.ok(Sun.sunElev(Sun.sunDirAt(5)) >= Sun.MIN_LIGHT_ELEV - 1e-9);
});

test("shadows fall straight away from the sun and are longest at the ends of the day", () => {
  for (const h of [7, 9, 12.5, 15, 18]) {
    const s = Sun.sunDirAt(h), sh = Sun.shadowDirAt(h);
    const l = Math.hypot(s.x, s.z);
    assert.ok(Math.abs(sh.x + s.x / l) < 1e-9 && Math.abs(sh.z + s.z / l) < 1e-9, "shadow = -sun on the ground at " + h);
  }
  assert.ok(Sun.shadowDirAt(8).x < 0, "morning shadows point west");
  assert.ok(Sun.shadowDirAt(17).x > 0, "evening shadows point east");
  assert.ok(Sun.shadowLenAt(7) > Sun.shadowLenAt(12.5) * 3);
  const wc = code(src("src/game/world3d/WorldCanvas.tsx"));
  assert.match(wc, /const sd = sunDirAt\(hr\);/);
  assert.match(wc, /sun\.current\.position\.set\(sx \+ sd\.x \* 140, sy \+ sd\.y \* 140, sz \+ sd\.z \* 140\)/);
  // The sky disc reads the same vector as the shadow light.
  assert.match(wc, /atmo\.sunDir\.copy\(sun\.current\.position\)\.sub\(sun\.current\.target\.position\)\.normalize\(\)/);
  assert.match(code(src("src/game/world3d/lush/sky.tsx")), /uSunDir: \{ value: atmo\.sunDir \}/);
  // Low / iPad casts sun shadows outdoors too (tight box), and the governor can still drop them.
  assert.match(wc, /sun\.current\.castShadow = hi \|\| lowShadow;/);
  assert.match(wc, /gl\.shadowMap\.enabled = true;/);
  assert.match(src("src/game/world3d/lush/post.tsx"), /gl\.shadowMap\.enabled = false;/);
});

test("camera can look all the way straight up (and stops right before flipping)", () => {
  assert.equal(Cam.pitchPos(-2), Cam.PITCH_POS_MIN);
  assert.equal(Cam.pitchPos(0.3), 0.3);
  assert.equal(Cam.lookUpExtra(0), 0);
  assert.ok(Cam.LOOK_UP_MAX >= 1.48 && Cam.LOOK_UP_MAX < Math.PI / 2);
  assert.equal(Cam.clampPitch(5, 0.1), Cam.PITCH_DOWN_MAX);
  const cam = { x: 0, y: 2, z: 0 };
  for (const base of [-0.3, 0, 0.2, 0.5]) {
    const lo = Cam.clampPitch(-99, base);
    const t = { x: 0, y: 2 + Math.tan(base) * 6, z: -6 };
    const up = Cam.tiltUp(cam, t, Cam.lookUpExtra(lo));
    const el = Cam.elevOf(cam, up.x, up.y, up.z);
    assert.ok(Math.abs(el - Cam.LOOK_UP_MAX) < 1e-6, "reaches straight up from base " + base);
    assert.ok(up.z < 0 && Math.abs(up.x) < 1e-9, "keeps the heading");
  }
  const over = Cam.tiltUp(cam, { x: 0, y: 2, z: -6 }, 9);
  assert.ok(Cam.elevOf(cam, over.x, over.y, over.z) <= Cam.LOOK_UP_MAX + 1e-9, "never past straight up");
  const wc = code(src("src/game/world3d/WorldCanvas.tsx"));
  assert.ok(!/Math\.max\(-0\.55, Math\.min\(0\.85, camPitch\.current/.test(wc), "old pitch clamp gone");
  assert.match(wc, /camPitch\.current = clampPitch\(camPitch\.current \+ padAwareLookY\(lookDrag\.y, padLookY\.v, invertRightStickY\(\)\), lookBaseElev\.current\);/);
  assert.match(wc, /pitchPos\(camPitch\.current\) \* 1\.6/);
  assert.match(wc, /tiltUp\(camera\.position, \{ x: ltx, y: camLookY\.current, z: ltz \}, ex\)/);
});

test("ONE opening story at a real scenic spot: no brick-wall Three Jewels text, no stick-figure book", () => {
  const ts = code(src("src/game/screens/TitleScreen.tsx"));
  assert.ok(!/setPhase\("story"\)/.test(ts), "new files no longer play the old text prologue");
  const sb = code(src("src/game/components/Storybook.tsx"));
  assert.match(sb, /if \(flag === "new"\) \{\s*useGame\.getState\(\)\.setQuest\(STORYBOOK_QUEST, 1\);\s*return;/);
  assert.match(sb, /playStoryCine\("intro"\)/);
  const c = STORY_BY_ID.intro;
  assert.deepEqual(c.stage, INTRO_STAGE);
  assert.ok(Number.isFinite(INTRO_STAGE.x) && Number.isFinite(INTRO_STAGE.z));
  const all = c.shots.map((s) => s.say ?? "").join(" ");
  assert.ok(/Book of True Names/i.test(all)); // NUM-117: Kal's Zelda + Wingfeather 3-Jewel Trap Door & Book of True Names opening
  // NUM-128 (Kal): Pip and the story dragon are out of the opening.
  assert.doesNotMatch(all, /\bPip\b|Onyx|dragon/i);
  assert.match(all, /trap door/i);
  assert.match(all, /Three Jewels/i);
  assert.equal(c.shots[0].fade, "in");
  assert.equal(c.shots.at(-1).fade, "out");
  const sc = code(src("src/game/world3d/StoryCine.tsx"));
  assert.match(sc, /function finish\(\) \{\s*leaveStage\(\);/, "the hero goes back to his start when it ends or is skipped");
  assert.match(sc, /enterStage\(c\);\s*live\.cine = \{ kind: "story"/);
});

test("sky has no repeating square tiles", () => {
  const pf = code(src("src/game/world3d/PainterlyFinish.tsx"));
  assert.ok(!/createRadialGradient/.test(pf), "no big soft dabs repeating every tile");
  assert.match(src("src/game/world3d/lush/sky.tsx"), /p = R \* p \* 2\.03/);
});

test("shadow dragon is one connected sculpt", () => {
  const pts = Geo.onyxBodyPts();
  const last = pts.at(-1);
  assert.deepEqual(Geo.ONYX_HEAD_AT, [last.x, last.y, last.z], "head sits on the neck tip");
  // Smooth rising neck: no up-down zigzag in the neck control points.
  for (let i = 3; i < pts.length; i++) assert.ok(pts[i].y >= pts[i - 1].y, "neck rises smoothly at " + i);
  // Every back spine is rooted inside the body.
  for (const r of Geo.onyxRidgeRoots(pts, Geo.onyxBodyRadii(), 9, 0.08, 0.9, 0.72)) assert.ok(r.root.distanceTo(r.centre) < r.r * 0.95);
  for (const r of Geo.onyxRidgeRoots(Geo.onyxTailPts(), Geo.onyxTailRadii(), 5, 0.06, 0.8, 0.7)) assert.ok(r.root.distanceTo(r.centre) < r.r * 0.95);
  // Jaw hinges at the back of the skull and opens only so far, so it never floats off.
  const skull = Geo.onyxSkullGeo();
  skull.computeBoundingBox();
  const bb = skull.boundingBox;
  const [hx, hy, hz] = Geo.ONYX_JAW_HINGE;
  assert.ok(hz > bb.min.z && hz < bb.min.z + 0.25 && hy > bb.min.y && hy < bb.max.y && hx === 0);
  assert.ok(Geo.ONYX_JAW_MAX <= 0.45);
  // Jaw reaches from inside the cheeks to the snout tip.
  const jaw = Geo.onyxJawGeo();
  jaw.computeBoundingBox();
  assert.ok(jaw.boundingBox.min.z < 0 && jaw.boundingBox.max.z + hz > bb.max.z - 0.15);
  assert.ok(jaw.boundingBox.max.y + hy > bb.min.y, "throat wedge reaches up into the skull");
  const n = Geo.measureOnyxTris();
  assert.ok(n > 1200 && n < 4000, "tris " + n);
  assert.ok(Geo.ONYX_DRAWS <= 20, "merged parts keep draw calls low");
  const ox = code(src("src/game/world3d/onyx.tsx"));
  assert.match(ox, /<group ref=\{neck\} position=\{ONYX_HEAD_AT\}>/);
  assert.match(ox, /<group ref=\{jawG\} position=\{ONYX_JAW_HINGE\}>/);
  assert.match(ox, /Math\.min\(ONYX_JAW_MAX,/);
});

test("speech-bubble text always fits inside the bubble", () => {
  const meas = (font) => { const px = Number(/(\d+)px/.exec(font)[1]); return (s) => ({ width: s.length * px * 0.56 }); };
  for (const t of ["A shadow falls over the Field.", "Hi!", "Pip went alone? Hang on, Pip. I'm coming right now, wait for me!"]) {
    const f = bubbleFit(t, meas);
    const m = meas(f.font);
    for (const ln of f.lines) assert.ok(m(ln).width <= BUBBLE_TEXT_W, t);
    assert.ok(f.lines.length * f.lineH <= BUBBLE_TEXT_H + 1);
    assert.equal(f.lines.join(" "), t);
  }
  for (const f of ["src/game/world3d/onyxFieldCine.tsx", "src/game/world3d/pipCrystalCine.tsx", "src/game/world3d/mossMeetCine.tsx", "src/game/world3d/pipHideoutCine.tsx"]) {
    const s = code(src(f));
    assert.match(s, /bubbleFit\(text,/, f);
    assert.ok(!/ctx\.fillText\(text, 256, 64\)/.test(s), f);
  }
});
