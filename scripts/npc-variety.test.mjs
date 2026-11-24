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


const actorsSrc = readFileSync("src/game/world3d/actors.tsx", "utf8");
const heroesSrc = readFileSync("src/game/world3d/heroes.tsx", "utf8");
const KIDS = new Set(["tallow", "pip", "bram", "sela", "oak2", "oak3", "nima"]);

function field(look, key) {
  const m = look.match(new RegExp(`(?:^|[,\\s{])${key}:\\s*("[^"]+"|[0-9.]+|true|false)`));
  return m ? m[1] : "";
}

function tunicOf(look) {
  const m = look.match(/L\("([^"]+)"/);
  return m ? m[1] : "";
}

function lookOf(ident) {
  const needle = `\n    id: "${ident}"`;
  const at = dialogue.indexOf(needle);
  if (at < 0) return "";
  const lookAt = dialogue.indexOf("look:", at);
  const nextId = dialogue.indexOf("\n    id: ", at + needle.length);
  if (lookAt < 0 || (nextId > 0 && lookAt > nextId)) return "";
  const open = dialogue.indexOf("L(", lookAt);
  if (open < 0 || (nextId > 0 && open > nextId)) return "";
  let depth = 0;
  for (let i = open + 2; i < dialogue.length; i++) {
    if (dialogue[i] === "(") depth++;
    else if (dialogue[i] === ")") {
      if (depth === 0) return dialogue.slice(lookAt, i + 1);
      depth--;
    }
  }
  return "";
}

test("no two adults share the same kit, shirt, tunic and pants", () => {
  const seen = new Map();
  const dups = [];
  const vestClones = [];
  for (const id of personIds()) {
    if (KIDS.has(id)) continue;
    const look = lookOf(id);
    assert.ok(look, id);
    const sig = [field(look, "kit"), field(look, "shirt"), tunicOf(look), field(look, "pants")].join("|");
    if (seen.has(sig)) dups.push(`${id} same clothes as ${seen.get(sig)} (${sig})`);
    else seen.set(sig, id);
    if (field(look, "kit") === '"vest"') {
      const vestSig = [field(look, "shirt"), field(look, "pants")].join("|");
      vestClones.push(`${id}:${vestSig}`);
    }
  }
  assert.equal(dups.length, 0, dups.join("; "));
  assert.equal(vestClones.length, 0, "adults still in vests: " + vestClones.join("; "));
});

test("grey-haired elders have distinct silhouettes", () => {
  const nana = lookOf("nana");
  const gran = lookOf("gran");
  const silo = lookOf("silo");
  const odd = lookOf("odd");
  const orrin = lookOf("orrin");
  assert.match(nana, /kit: "cape"/);
  assert.match(nana, /stoop: 0.18/);
  assert.match(nana, /prop: "stick"/);
  assert.match(nana, /build: "slim"/);
  assert.match(gran, /kit: "sweater"/);
  assert.match(gran, /shawl: "#c45c48"/);
  assert.match(gran, /kerchief: "#d8b090"/);
  assert.match(gran, /build: "heavy"/);
  assert.match(silo, /kit: "coat"/);
  assert.match(silo, /build: "tall"/);
  assert.match(silo, /hairStyle: "short"/);
  assert.doesNotMatch(silo, /hairStyle: "greybun"/);
  assert.match(odd, /kit: "suspenders"/);
  assert.match(odd, /stoop: 0.16/);
  assert.match(orrin, /kit: "coat"/);
  assert.match(orrin, /hat: "wide"/);
  assert.match(orrin, /beard: true/);
  const silhouettes = ["nana", "gran", "silo", "odd", "orrin", "tuck", "pell", "moss"].map((id) => {
    const look = lookOf(id);
    return [id, field(look, "kit"), field(look, "build"), field(look, "hat"), field(look, "shawl"), field(look, "kerchief"), field(look, "prop"), field(look, "stoop"), field(look, "size")].join("|");
  });
  assert.equal(new Set(silhouettes).size, silhouettes.length, silhouettes.join(" / "));
});

test("new clothing kits exist, pants colors are honored, scholar robes use tunic color", () => {
  assert.match(heroesSrc, /kit === "coat"/);
  assert.match(heroesSrc, /kit === "smock"/);
  assert.match(heroesSrc, /kit === "sweater"/);
  assert.match(heroesSrc, /kit === "cape"/);
  assert.match(heroesSrc, /kit === "suspenders"/);
  assert.match(heroesSrc, /kit === "tunic"/);
  assert.match(heroesSrc, /look.shawl/);
  assert.match(heroesSrc, /hat === "hood"/);
  assert.match(actorsSrc, /const pantsCol = (lw\?\.color \?\? )?look.pants/); // Run 293: a named legwear preset may set it
  assert.doesNotMatch(actorsSrc, /pantsOwn \? look.pants : "#3a5a88"/);
  assert.doesNotMatch(heroesSrc, /kit === "scholar" \? "#3a4a68"/);
  assert.match(curious, /kit: "sweater"/);
});
