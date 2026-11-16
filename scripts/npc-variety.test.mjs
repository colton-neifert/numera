// Run 238: every villager/shopkeeper is a different person (explicit body, face, hair, clothes).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const dialogue = readFileSync("src/game/dialogue.ts", "utf8");
const yard = readFileSync("src/game/world3d/castleYard.tsx", "utf8");
const curious = readFileSync("src/game/world3d/curious.tsx", "utf8");
const face = readFileSync("src/game/world3d/lush/face.tsx", "utf8");
const body = readFileSync("src/game/world3d/npcBody.ts", "utf8");

const REQUIRED = ["build:", "nose:", "face:", "eyes:", "hair:", "hairStyle:", "shirt:", "pants:"];
const KEEP = new Set(["mossbeard"]);
// Notes, stones, and the well are not drawn as people; they may omit a look.
const NOT_PERSON = new Set([
  "oak-note",
  "well",
  "loft-note",
  "gossip-oak",
  "hush-carving",
  "sack-tag",
  "camp-ash",
  "forgot-letter",
  "veil-post",
  "veyr-scrap",
]);

function sliceLook(src, ident) {
  const needle = `id: "${ident}"`;
  const at = src.indexOf(needle);
  if (at < 0) return "";
  const lookAt = src.indexOf("look:", at);
  const nextId = src.indexOf("\n    id: ", at + needle.length);
  if (lookAt < 0 || (nextId > 0 && lookAt > nextId)) return "";
  const open = src.indexOf("L(", lookAt);
  if (open < 0 || (nextId > 0 && open > nextId)) return "";
  let depth = 0;
  for (let i = open + 1; i < src.length; i++) {
    if (src[i] === "(") depth++;
    else if (src[i] === ")") {
      if (depth === 0) return src.slice(lookAt, i + 1);
      depth--;
    }
  }
  return src.slice(lookAt, lookAt + 2000);
}

function personIds() {
  const ids = [...dialogue.matchAll(/\n    id: "([^"]+)"/g)].map((m) => m[1]);
  return ids.filter((id) => !KEEP.has(id) && !NOT_PERSON.has(id));
}

function signature(look) {
  const grab = (k) => {
    const m = look.match(new RegExp(`${k}:\\s*("[^"]+"|[0-9.]+|true|false)`));
    return m ? m[1] : "";
  };
  // Clothing + body + face + hair: two people must not share this whole mix.
  return [
    grab("build"),
    grab("size"),
    grab("wide"),
    grab("nose"),
    grab("face"),
    grab("eyes"),
    grab("hair"),
    grab("hairStyle"),
    grab("kit"),
    grab("hat"),
    grab("tunic") || (look.match(/L\("([^"]+)"/) || [])[1] || "",
    grab("shirt"),
    grab("pants"),
  ].join("|");
}

test("every person (except Mossbeard) names a distinct body, face, hair and clothes", () => {
  const ids = personIds();
  assert.ok(ids.includes("mira") && ids.includes("juniper") && ids.includes("napper"));
  assert.ok(!ids.includes("mossbeard"));
  const seen = new Map();
  const missing = [];
  for (const id of ids) {
    const look = sliceLook(dialogue, id);
    if (!look) {
      missing.push(id + ":no-look");
      continue;
    }
    for (const key of REQUIRED) {
      if (!look.includes(key)) missing.push(id + ":" + key);
    }
    const sig = signature(look);
    if (seen.has(sig)) missing.push(`${id}:same-as-${seen.get(sig)}`);
    else seen.set(sig, id);
  }
  assert.equal(missing.length, 0, missing.join("; "));
});

test("Juniper keeps blond braids and overalls; Mossbeard is unchanged", () => {
  const juniper = sliceLook(dialogue, "juniper");
  assert.match(juniper, /hair: "#d4b05a"/);
  assert.match(juniper, /hairStyle: "braid"/);
  assert.match(juniper, /kit: "overalls"/);
  assert.match(juniper, /shirt: "#efe6d4"/);
  assert.match(juniper, /pants: "#3a5478"/);
  const moss = dialogue.slice(dialogue.indexOf('id: "mossbeard"'), dialogue.indexOf('id: "mossbeard"') + 2200);
  assert.match(moss, /kit: "robe"/);
  assert.match(moss, /hat: "wizard"/);
  assert.match(moss, /beardLong: true/);
  assert.match(moss, /stars: true/);
  assert.match(moss, /nose: "bulb"/);
  assert.match(moss, /bushyBrows: true/);
  assert.match(moss, /eyes: "#5eb3f0"/);
  assert.match(moss, /build: "heavy"/);
  assert.match(moss, /wide: 1.26/);
});

test("keep stall keepers and the gate guard are each their own person", () => {
  assert.match(yard, /const GATE_LOOK: HumanLook/);
  assert.match(yard, /const KEEPER_LOOKS: Record<string, HumanLook>/);
  assert.match(yard, /look=\{GATE_LOOK\}/);
  assert.match(yard, /look=\{keeperLook\(s\)\}/);
  const ids = ["arms", "shields", "adventure", "food", "potion", "odd"];
  const seen = new Set();
  for (const id of ids) {
    const at = yard.indexOf(`  ${id}: {`);
    assert.ok(at > 0, id);
    const block = yard.slice(at, at + 700);
    for (const key of ["build:", "nose:", "face:", "eyes:", "hair:", "hairStyle:", "kit:"]) {
      assert.ok(block.includes(key), `${id} missing ${key}`);
    }
    const sig = signature(block);
    assert.ok(!seen.has(sig), `${id} clones another keeper`);
    seen.add(sig);
  }
  // Gate is not a copy of village Hal (tall, clean-jawed rust hair).
  assert.match(yard, /build: "stocky"/);
  assert.match(yard, /beard: true/);
});

test("Dozy the napper has his own sleepy look, not Kettle's stall clothes", () => {
  assert.match(curious, /hairStyle: "messy"/);
  assert.match(curious, /build: "heavy"/);
  assert.match(curious, /nose: "button"/);
  assert.match(curious, /face: "round"/);
  assert.doesNotMatch(curious, /hat: "green"/);
  const dozy = sliceLook(dialogue, "napper");
  const kettle = sliceLook(dialogue, "kettle");
  assert.ok(dozy && kettle);
  assert.notEqual(signature(dozy), signature(kettle));
});

test("new nose and face options exist, and no new boxy nose", () => {
  assert.match(body, /fine: \[0.88/);
  assert.match(body, /square: \[1.10/);
  assert.match(face, /nose === "hook"/);
  assert.match(face, /nose === "wide"/);
  assert.match(face, /nose === "button"/);
  assert.match(face, /cylinderGeometry/);
  // The thin "line" nose used to be a rectangular brick; it is a cylinder now.
  const lineAt = face.indexOf('nose === "line"');
  const lineBlock = face.slice(lineAt, lineAt + 280);
  assert.ok(lineBlock.includes("cylinderGeometry"));
  assert.ok(!lineBlock.includes("boxGeometry"));
});

test("art stays original and faith-friendly (no Nintendo names, no Veyr)", () => {
  for (const [name, src] of [
    ["dialogue", dialogue],
    ["castleYard", yard],
    ["curious", curious],
    ["face", face],
  ]) {
    assert.doesNotMatch(src, /Zelda|Nintendo|\bLink\b|Ganon|Korok|Kokiri/i, name);
    assert.doesNotMatch(src, /\bVeyr\b/, name);
  }
});
