// NUM-45: Friends-only online multiplayer rules, private room registry, 10s chat bubbles,
// proximity voice gain math, remote hero interpolation, and UI/scene wiring.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

function loadTsModule(relPath, mocks = {}) {
  const src = readFileSync(new URL(relPath, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  const req = (id) => {
    if (mocks[id]) return mocks[id];
    throw new Error("Unexpected require in unit test: " + id);
  };
  new Function("require", "module", "exports", outputText)(req, mod, mod.exports);
  return mod.exports;
}

const dummyLook = {
  hair: "#d5ae6d",
  skin: "#e8b898",
  eyes: "#4a2e18",
  eyeShape: "sharp",
  lashes: "none",
  mouth: "cat",
  nose: "pointy",
  brows: "neutral",
  blush: "#e89088",
  blushAmt: 0.12,
  tunic: "#4e5c36",
  pants: "#3b2a20",
  boots: "#5a3a22",
  cap: "",
  hairStyle: "parted",
  freckles: false,
  blushOn: false,
  legH: 1,
};

const rules = loadTsModule("../src/game/online/onlineRules.ts", {
  "../looks": { BOY_LOOK: dummyLook, HAIR_STYLES: ["parted", "swept", "curly", "crop", "lowpony"].map((id) => ({ id })) },
});

test("room codes are 6 unambiguous uppercase chars and normalize cleanly", () => {
  const code = rules.generateRoomCode();
  assert.equal(code.length, 6);
  assert.ok(rules.isValidRoomCode(code));
  assert.equal(rules.normalizeRoomCode("ab-c 234!"), "ABC234");
  assert.equal(rules.isValidRoomCode("OOOOOO"), false); // O excluded
  assert.equal(rules.isValidRoomCode("111111"), false); // 1 excluded
  assert.equal(rules.isValidRoomCode("ABC"), false);
});

test("friends-only private room registry: create, reject unknown codes, join, sync state/chat/voice signals, leave", () => {
  const reg = new rules.OnlineRoomRegistry();
  const t0 = 1_000_000;

  // Reject joining nonexistent room (no auto-create / no strangers)
  const bad = reg.joinRoom("K7M4P9", "p2", "Sam", {}, t0);
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Room not found/i);

  // Create private room
  const created = reg.createRoom("p1", "Kal", { x: 1, y: 2, z: 3, look: { ...dummyLook, tunic: "#aa2222" } }, t0);
  assert.equal(created.ok, true);
  assert.ok(rules.isValidRoomCode(created.code));
  assert.equal(created.peers.length, 0);

  // Friend joins with code
  const joined = reg.joinRoom(created.code.toLowerCase(), "p2", "Beth", { x: 4, y: 2, z: 5, gender: "girl", micOn: true }, t0 + 100);
  assert.equal(joined.ok, true);
  assert.equal(joined.peers.length, 1);
  assert.equal(joined.peers[0].name, "Kal");
  assert.equal(joined.peers[0].state.look.tunic, "#aa2222");

  // p1 sends chat + voice offer to p2
  const s1 = reg.syncPeer(
    created.code,
    "p1",
    {
      state: { x: 2, y: 2, z: 4, swinging: true, swingU: 0.5, micOn: true },
      chatText: "  Hello   friend!  ",
      signals: [{ from: "p1", to: "p2", kind: "offer", payload: { sdp: "v=0" } }],
      chatCursor: 0,
      signalCursor: 0,
    },
    t0 + 200,
  );
  assert.equal(s1.ok, true);
  assert.equal(s1.peers.length, 1);
  assert.equal(s1.peers[0].id, "p2");

  // p2 receives chat + offer + p1's swinging action
  const s2 = reg.syncPeer(created.code, "p2", { chatCursor: 0, signalCursor: 0 }, t0 + 250);
  assert.equal(s2.ok, true);
  assert.equal(s2.chats.length, 1);
  assert.equal(s2.chats[0].text, "Hello friend!");
  assert.equal(s2.chats[0].fromName, "Kal");
  assert.equal(s2.signals.length, 1);
  assert.equal(s2.signals[0].kind, "offer");
  assert.equal(s2.peers[0].state.swinging, true);

  // Stale peer eviction after PEER_TTL_MS
  const s3 = reg.syncPeer(created.code, "p2", { chatCursor: s2.chatCursor, signalCursor: s2.signalCursor }, t0 + 250 + rules.PEER_TTL_MS + 100);
  assert.equal(s3.ok, true);
  assert.equal(s3.peers.length, 0);

  // Leaving deletes empty room
  reg.leaveRoom(created.code, "p2");
  assert.equal(reg.roomCount, 0);
});

test("proximity voice gain needs the friend's mic on, unmuted, same room, and rolls off smoothly with distance", () => {
  const base = { localMicOn: true, remoteMicOn: true, muted: false, sameRoom: true };
  assert.equal(rules.proximityVoiceGain(0, base), 1);
  assert.equal(rules.proximityVoiceGain(rules.VOICE_NEAR_DIST, base), 1);
  const mid = rules.proximityVoiceGain((rules.VOICE_NEAR_DIST + rules.VOICE_MAX_DIST) / 2, base);
  assert.ok(mid > 0.1 && mid < 0.9, "mid-distance gain should be between 0 and 1");
  assert.equal(rules.proximityVoiceGain(rules.VOICE_MAX_DIST, base), 0);
  assert.equal(rules.proximityVoiceGain(100, base), 0);

  // NUM-164: your own mic can be off while you listen. Off when the friend's mic is off, muted, or in another building/world
  assert.equal(rules.proximityVoiceGain(1, { ...base, localMicOn: false }), 1);
  assert.equal(rules.proximityVoiceGain(1, { ...base, remoteMicOn: false }), 0);
  assert.equal(rules.proximityVoiceGain(1, { ...base, muted: true }), 0);
  assert.equal(rules.proximityVoiceGain(1, { ...base, sameRoom: false }), 0);
});

test("remote hero smooth interpolation eases position, wraps yaw shortest-path, and snaps on teleport", () => {
  const target = rules.sanitizeHeroState({ x: 10, y: 2, z: 0, yaw: -Math.PI + 0.1, speed: 5, grounded: true });
  const cur = { x: 8, y: 2, z: 0, yaw: Math.PI - 0.1, walkPhase: 0, dashW: 0, roomKey: "meadow||surface" };
  const next = rules.stepRemoteSmooth(cur, target, 0.05);
  assert.ok(next.x > 8 && next.x < 10);
  // Shortest path across PI boundary increases yaw past PI (or wraps near PI), not swinging through 0
  assert.ok(Math.abs(rules.angleDelta(next.yaw, target.yaw)) < Math.abs(rules.angleDelta(cur.yaw, target.yaw)));
  assert.ok(next.walkPhase > 0, "walkPhase advances while walking");

  // Teleport > 12m snaps immediately
  const far = rules.stepRemoteSmooth(cur, rules.sanitizeHeroState({ x: 50, y: 2, z: 0 }), 0.05);
  assert.equal(far.x, 50);
});

test("online multiplayer is wired into WorldCanvas, SettingsPanel, OverworldScreen, and input typing guard", () => {
  const wc = readFileSync(new URL("../src/game/world3d/WorldCanvas.tsx", import.meta.url), "utf8");
  const settings = readFileSync(new URL("../src/game/components/SettingsPanel.tsx", import.meta.url), "utf8");
  const screen = readFileSync(new URL("../src/game/screens/OverworldScreen.tsx", import.meta.url), "utf8");
  const input = readFileSync(new URL("../src/game/input.ts", import.meta.url), "utf8");
  const api = readFileSync(new URL("../src/routes/api/online.ts", import.meta.url), "utf8");

  assert.ok(wc.includes("<OnlinePlayersHost worldId={worldId} />"));
  const app = readFileSync(new URL("../src/game/App.tsx", import.meta.url), "utf8");
  assert.ok(app.includes("<OnlineOverlay />"));
  assert.match(settings, /settings-online-open/);
  assert.match(screen, /menu-online-friends/);
  assert.match(input, /activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA"/);
  assert.ok(api.includes('createFileRoute("/api/online")'));
  // Never exposes public room list
  assert.doesNotMatch(api, /listRooms/);
});

test("remote online heroes carry their own age and wear the real hero sword and shield", () => {
  assert.equal(rules.sanitizeHeroState({ age: "teen" }).age, "teen");
  assert.equal(rules.sanitizeHeroState({}).age, "young");
  assert.equal(rules.sanitizeHeroState({ age: "old" }).age, "young");
  const reg = new rules.OnlineRoomRegistry();
  const c = reg.createRoom("a", "A", { age: "teen" }, 5);
  const j = reg.joinRoom(c.code, "b", "B", { age: "young" }, 6);
  assert.equal(j.peers[0].state.age, "teen");

  const remote = readFileSync(new URL("../src/game/world3d/OnlinePlayers.tsx", import.meta.url), "utf8");
  assert.match(remote, /<HeroSword \/>/);
  assert.match(remote, /<HeroShield/);
  assert.doesNotMatch(remote, /boxGeometry args=\{\[0\.06, 0\.72/);
  assert.match(remote, /questsOverride: st\.age === "teen"/);
  const client = readFileSync(new URL("../src/game/online/onlineClient.ts", import.meta.url), "utf8");
  assert.match(client, /age: heroAgeOf\(/);
});

test("NUM-234: older online peers become the boy hero and gender is no longer synced", () => {
  const legacy = rules.sanitizeHeroState({ gender: "girl", look: { ...dummyLook, hairStyle: "bob", lashes: "long", nose: "round", tunic: "#aa2222" } });
  assert.equal("gender" in legacy, false);
  assert.equal(legacy.look.hairStyle, "parted");
  assert.equal(legacy.look.lashes, dummyLook.lashes);
  assert.equal(legacy.look.nose, dummyLook.nose);
  assert.equal(legacy.look.tunic, "#aa2222");
  assert.deepEqual(rules.sanitizeHeroState({ gender: "girl" }).look.hairStyle, "parted");
  assert.equal(rules.sanitizeHeroState({ look: { ...dummyLook, hairStyle: "curly" } }).look.hairStyle, "curly");
  const client = readFileSync(new URL("../src/game/online/onlineClient.ts", import.meta.url), "utf8");
  assert.doesNotMatch(client, /heroGender/);
});
