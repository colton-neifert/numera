// Run 519 NUM-79 Round 2: every soldier SOUNDS clip is a real file on disk, each of the six camp enemy kinds has its own
// alert / taunt / cheer / "huh?" voice clips (distinct names and distinct audio), and the roll / hop no longer use the
// enemy-dust / step-grass placeholders.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

const root = new URL("../", import.meta.url);
const src = readFileSync(new URL("src/game/world3d/soldiers/Soldiers.tsx", root), "utf8");
const KINDS = { rustback: "rb", thornkin: "tk", cinderjaw: "cj", dunejackal: "dj", frostmaw: "fm", hollowknight: "hk" };
const file = (n) => new URL("public/game/sfx/" + n + ".mp3", root);

function table() {
  const move = src.match(/const MOVE = \{ roll: "([\w-]+)", hop: "([\w-]+)" \}/);
  assert.ok(move, "MOVE roll/hop");
  const out = {};
  for (const kind of Object.keys(KINDS)) {
    const m = src.match(new RegExp("\\n  " + kind + ": \\{([^\\n]*)\\},"));
    assert.ok(m, kind + " row");
    const row = {};
    for (const f of ["hurt", "windup", "swing", "snore", "alert", "taunt", "cheer", "roll", "hop", "search"]) {
      const v = m[1].match(new RegExp("\\b" + f + ': "([\\w-]+)"'));
      if (v) row[f] = v[1];
    }
    const tiers = m[1].match(/hitByTier: \[([^\]]*)\]/);
    row.hitByTier = [...tiers[1].matchAll(/"([\w-]+)"/g)].map((x) => x[1]);
    if (m[1].includes("...MOVE")) { row.roll = move[1]; row.hop = move[2]; }
    out[kind] = row;
  }
  return out;
}

test("every SOUNDS entry (and defeat sound) points to a real mp3 on disk", () => {
  const T = table();
  for (const [kind, row] of Object.entries(T)) {
    for (const f of ["hurt", "windup", "swing", "snore", "alert", "taunt", "cheer", "roll", "hop", "search"]) {
      assert.ok(row[f], kind + " missing " + f);
      assert.ok(existsSync(file(row[f])), kind + " " + f + " -> " + row[f] + " missing on disk");
    }
    for (const h of row.hitByTier) assert.ok(existsSync(file(h)), kind + " hit " + h + " missing");
  }
  const down = src.match(/const DOWN_SOUNDS[^{]*\{([^}]*)\}/)[1];
  for (const [, clip] of down.matchAll(/: "([\w-]+)"/g)) assert.ok(existsSync(file(clip)), clip + " missing");
});

test("every kind has its own dedicated alert, taunt, cheer and search voice clips", () => {
  const T = table();
  for (const [kind, p] of Object.entries(KINDS)) {
    for (const f of ["alert", "taunt", "cheer", "search"]) assert.equal(T[kind][f], p + "-" + f, kind + " " + f);
    // the new voices are not the kind's old wind-up / hurt stand-ins
    for (const f of ["alert", "taunt", "cheer", "search"]) assert.ok(![T[kind].windup, T[kind].hurt, "enemy-warcry"].includes(T[kind][f]), kind + " " + f + " still a placeholder");
  }
});

test("the six species sound distinct: no shared alert / taunt / cheer / search clip, and the audio differs", () => {
  const T = table();
  for (const f of ["alert", "taunt", "cheer", "search"]) {
    const names = Object.keys(KINDS).map((k) => T[k][f]);
    assert.equal(new Set(names).size, names.length, f + " clips shared between kinds: " + names.join(","));
    const hashes = names.map((n) => createHash("sha1").update(readFileSync(file(n))).digest("hex"));
    assert.equal(new Set(hashes).size, hashes.length, f + " clips are identical audio");
  }
  // within one kind, its four voices are different clips too
  for (const k of Object.keys(KINDS)) {
    const hs = ["alert", "taunt", "cheer", "search"].map((f) => createHash("sha1").update(readFileSync(file(T[k][f]))).digest("hex"));
    assert.equal(new Set(hs).size, 4, k + " reuses one clip for several moves");
  }
});

test("roll and hop use the new shared foe-roll / foe-hop clips, not the placeholders", () => {
  const T = table();
  for (const k of Object.keys(KINDS)) {
    assert.equal(T[k].roll, "foe-roll", k);
    assert.equal(T[k].hop, "foe-hop", k);
  }
  assert.ok(!src.includes('roll: "enemy-dust"') && !src.includes('hop: "step-grass"'));
});

test("new clips are short, mono, web-friendly and contain real sound", () => {
  const T = table();
  const names = new Set(["foe-roll", "foe-hop"]);
  for (const k of Object.keys(KINDS)) for (const f of ["alert", "taunt", "cheer", "search"]) names.add(T[k][f]);
  assert.equal(names.size, 26);
  for (const n of names) {
    const p = file(n);
    assert.ok(readFileSync(p).length < 30000, n + " too big");
    const pr = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=channels:format=duration", "-of", "csv=p=0", p.pathname], { encoding: "utf8" });
    assert.equal(pr.status, 0, "ffprobe " + n);
    const [ch, dur] = pr.stdout.trim().split(/\s*\n\s*|\s*,\s*/).map(Number);
    assert.equal(ch, 1, n + " not mono");
    assert.ok(dur > 0.2 && dur < 2.0, n + " duration " + dur);
    const d = spawnSync("ffmpeg", ["-v", "error", "-i", p.pathname, "-f", "f32le", "-ac", "1", "-"], { maxBuffer: 1 << 26 });
    const x = new Float32Array(d.stdout.buffer, d.stdout.byteOffset, Math.floor(d.stdout.length / 4));
    let last = 0, first = -1;
    for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > 1e-3) { if (first < 0) first = i; last = i + 1; }
    assert.ok(last / 44100 > 0.15, n + " too little sound");
    assert.ok((x.length - last) / 44100 < 0.12, n + " trailing silence");
    assert.ok(first / 44100 < 0.06, n + " leading silence");
  }
});
