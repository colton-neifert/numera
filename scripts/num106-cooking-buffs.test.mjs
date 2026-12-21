// NUM-106 COOKING & BUFFS (Kal, Dec 19 t1774u): tons of different foods, dishes named by what went in, hearts that
// scale with every ingredient (2 mushrooms = double 1), 5-minute speed foods with a top-right countdown, and yellow
// bonus hearts from hearty dishes that normal healing never refills or wipes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");
const probe = String.raw`
globalThis.location ??= { search: "", href: "http://localhost/", pathname: "/" };
globalThis.window = globalThis;
globalThis.dispatchEvent ??= () => true;
globalThis.addEventListener ??= () => {};
globalThis.removeEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement() { return { getContext() { return null; }, style: {}, setAttribute() {}, removeAttribute() {} }; }, body: { appendChild() {} } };
globalThis.localStorage ??= { getItem() { return null; }, setItem() {}, removeItem() {}, clear() {} };
globalThis.navigator ??= { userAgent: "node", maxTouchPoints: 0 };
const { createServer } = await import(process.cwd() + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ configFile: false, root: process.cwd(), resolve: { alias: { "@": process.cwd() + "/src" } }, server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const K = await server.ssrLoadModule("/src/game/kitchen106.ts");
const P = await server.ssrLoadModule("/src/game/pantry.ts");
const C = await server.ssrLoadModule("/src/game/collectPopup.ts");
const S = await server.ssrLoadModule("/src/game/store.ts");
const SV = await server.ssrLoadModule("/src/game/saves.ts");
const L = await server.ssrLoadModule("/src/game/world3d/live.ts");
const out = {};
const OLD6 = ["morel", "glowshroom", "puffball", "wildberry", "frostberry", "honeycomb"];
out.newFoods = [...K.NEW_FORAGE_FOODS];
out.all18 = [...OLD6, ...K.NEW_FORAGE_FOODS].map((id) => ({ id, inPantry: P.PANTRY_IDS.includes(id), name: P.PANTRY[id]?.name, hp: P.PANTRY[id]?.hp, cookTo: P.COOKS[id]?.to }));
out.cookOrder = P.COOK_ORDER;
out.mixOrder = P.MIX_ORDER;

// proportional scaling: n of the same food = n x one
out.scale = {};
for (const id of ["mushroom", "chanterelle", "sunberry", "meadowTruffle"]) {
  out.scale[id] = [1, 2, 3, 4].map((n) => K.planDish(Array(n).fill(id), true)?.hp ?? null);
}
out.mixed = { a: K.planDish(["mushroom", "sunberry"], true).hp, b: K.planDish(["mushroom", "sunberry", "chanterelle"], true).hp, sum2: K.ING.mushroom.cooked + K.ING.sunberry.cooked, sum3: K.ING.mushroom.cooked + K.ING.sunberry.cooked + K.ING.chanterelle.cooked };
out.five = K.planDish(["mushroom", "mushroom", "mushroom", "mushroom", "mushroom"], true);
out.rawOne = K.planDish(["mushroom"], false);

// names
const ids = [["mushroom"], ["mushroom", "mushroom"], ["mushroom", "mushroom", "mushroom"], ["sunberry", "sunberry"], ["swiftMint", "swiftMint"], ["chanterelle", "riverTrout"], ["hearthPumpkin", "wildSage"], ["apple", "honeyroot", "sunberry"], ["emberPepper", "frostPlum", "sweetAcorn", "cloudberry"]];
out.names = ids.map((l) => K.planDish(l, true).name);
out.namesRaw = ids.filter((l) => l.length > 1).map((l) => K.planDish(l, false).name);
out.orderSame = K.planDish(["sunberry", "mushroom"], true).name === K.planDish(["mushroom", "sunberry"], true).name;
out.dishIdsKept = P.normPantry({ "dish:mushroom.mushroom:c": 2, morel: 1, junk: 3 });
out.dishInfo = P.PANTRY["dish:mushroom.mushroom:c"];

// speed + yellow effects
out.speedS = K.SPEED_FOOD_S;
out.mintFx = K.foodEffects("swiftMint");
out.mintDishFx = K.foodEffects(K.planDish(["swiftMint", "swiftMint"], true).id);
out.sageDishFx = K.foodEffects(K.planDish(["riverTrout", "wildSage"], true).id);
out.appleFx = K.foodEffects("apple");
out.truffleDish = K.planDish(["meadowTruffle", "meadowTruffle"], true);
out.truffleFx = K.foodEffects(K.planDish(["meadowTruffle", "meadowTruffle"], true).id);

// yellow / red-only helpers
const H = {};
H.healRedBelow = K.healRed(10, 20, 4);
H.healRedCap = K.healRed(18, 20, 8);
H.healRedKeepsYellow = K.healRed(26, 20, 8);
H.fillRedKeepsYellow = K.fillRed(26, 20);
H.fillRedFromLow = K.fillRed(6, 20);
H.addYellow = K.addYellow(10, 20, 2);
H.addYellowCap = K.addYellow(20 + 16, 20, 3);
H.keepYellow = K.keepYellow(26, 20, 24);
H.yellowHp = K.yellowHp(26, 20);
out.helpers = H;

// store: eat hearty dish -> yellow hearts; damage eats yellow first; normal food refills red only
const g = () => S.useGame.getState();
const CT = await server.ssrLoadModule("/src/game/content.ts");
const max = () => CT.playerMaxHp(g().xp, g().outfit, g().heartsExtra ?? 0);
const store = {};
try {
  const hearty = K.planDish(["meadowTruffle", "meadowTruffle"], true).id;
  g().addPantry(hearty, 2);
  S.useGame.setState({ hp: 8 });
  g().eatPantry(hearty);
  store.afterHearty = g().hp;
  const m0 = max();
  store.max = m0;
  g().hurtField(4, true);
  store.afterHit = g().hp;
  // normal food while yellow remains and red is full: stays the same
  g().addPantry("apple", 1);
  S.useGame.setState({ apples: 2 });
  const before = g().hp;
  g().eatApple();
  store.appleWhenRedFull = [before, g().hp];
  // red damaged, yellow partly left
  S.useGame.setState({ hp: m0 - 6, apples: 2 });
  store.beforeApple2 = [g().hp, g().apples, m0];
  g().eatApple();
  store.appleHealsRedOnly = g().hp;
  S.useGame.setState({ hp: m0 + 6 });
  g().healAll();
  store.healAll = g().hp;
  S.useGame.setState({ hp: m0 + 6 });
  g().healAtHub();
  store.healAtHub = g().hp;
  // speed food
  L.live.mealFastLeft = 0;
  g().addPantry("swiftMint", 2);
  g().eatPantry("swiftMint");
  store.speedAfterMint = L.live.mealFastLeft;
  g().eatPantry("swiftMint");
  store.speedAfterSecondMint = L.live.mealFastLeft;
  // mix through the store
  S.useGame.setState({ mushrooms: 3 });
  store.mixName = g().mixFoods(["mushroom", "mushroom"], true);
  store.mixLeft = g().mushrooms;
  store.mixStored = Object.entries(g().pantry ?? {}).filter(([k]) => k.startsWith("dish:")).map(([k, v]) => [k, v]);
  // death clears
  L.live.mealFastLeft = 200;
  g().hurtField(9999, true);
  store.speedAfterDeath = L.live.mealFastLeft;
  L.live.mealFastLeft = 200;
  SV.startNew(0, "Tester", g().grade ?? "3", "boy");
  store.speedAfterNew = L.live.mealFastLeft;
  L.live.mealFastLeft = 200;
  SV.loadSlot(0);
  store.speedAfterLoad = L.live.mealFastLeft;
} catch (e) { store.err = String(e && e.stack || e); }
out.store = store;

// popup snapshot includes new dishes
try {
  const snap = C.collectSnapshot({ pantry: { "dish:sunberry.sunberry:c": 1, morel: 2 } });
  out.snapDish = snap["pantry:dish:sunberry.sunberry:c"];
} catch (e) { out.snapErr = String(e); }
await server.close();
console.log(JSON.stringify(out));
process.exit(0);
`;
let R;
const probeFile = "/tmp/num106-probe-run.mjs";
import { writeFileSync, unlinkSync } from "node:fs";
writeFileSync(probeFile, probe);
try {
  const out = execFileSync(process.execPath, [probeFile], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
  R = JSON.parse(out.trim().split("\n").pop());
} finally { unlinkSync(probeFile); }


test("NUM-106: the 6 earlier wild foods plus the 12 new ones are all pantry foods you can cook", () => {
  assert.equal(R.newFoods.length, 12);
  assert.equal(R.all18.length, 18);
  for (const f of R.all18) {
    assert.ok(f.inPantry, f.id + " is in the pantry");
    assert.ok(f.name && f.hp > 0, f.id + " has a name and fills hearts");
    assert.ok(f.cookTo, f.id + " can be cooked on its own");
    assert.ok(R.cookOrder.includes(f.id) && R.mixOrder.includes(f.id), f.id + " is on the cook fire and mix lists");
  }
  assert.equal(new Set(R.all18.map((f) => f.name)).size, 18, "every food has its own name");
});

test("NUM-106: cooked hearts scale with every ingredient (2 = double, 3 = triple, 4 = quadruple)", () => {
  for (const [id, hps] of Object.entries(R.scale)) {
    const [one, two, three, four] = hps;
    assert.ok(one > 0, id);
    assert.equal(two, one * 2, id + " x2");
    assert.equal(three, one * 3, id + " x3");
    assert.equal(four, one * 4, id + " x4");
  }
  assert.equal(R.mixed.a, R.mixed.sum2, "mixed pair adds each food's hearts");
  assert.equal(R.mixed.b, R.mixed.sum3, "mixed trio adds each food's hearts");
  assert.equal(R.five, null, "mixes hold up to 4 foods");
  assert.equal(R.rawOne, null, "one raw food is not a mix");
});

test("NUM-106: dishes get their own names from what went in", () => {
  assert.equal(new Set(R.names).size, R.names.length, JSON.stringify(R.names));
  for (const n of [...R.names, ...R.namesRaw]) assert.ok(typeof n === "string" && n.length > 2, n);
  assert.equal(R.orderSame, true, "order of ingredients does not matter");
  assert.equal(R.dishIdsKept["dish:mushroom.mushroom:c"], 2, "new dishes survive save / load");
  assert.equal(R.dishIdsKept.morel, 1);
  assert.ok(R.dishInfo && R.dishInfo.name.length > 2);
});

test("NUM-106: speed foods give 5 minutes (300 s), capped, and clear on death, new game and load", () => {
  assert.equal(R.speedS, 300);
  assert.equal(R.mintFx.speedS, 300);
  assert.equal(R.mintDishFx.speedS, 300);
  assert.equal(R.sageDishFx.speedS, 300);
  assert.equal(R.appleFx.speedS, 0);
  assert.equal(R.store.err, undefined, R.store.err);
  assert.equal(R.store.speedAfterMint, 300);
  assert.ok(R.store.speedAfterSecondMint <= 300, "never longer than 5 minutes");
  assert.equal(R.store.speedAfterDeath, 0);
  assert.equal(R.store.speedAfterNew, 0);
  assert.equal(R.store.speedAfterLoad, 0);
});

test("NUM-106: hearty dishes give yellow bonus hearts; damage takes yellow first; healing fills red only", () => {
  assert.ok(R.truffleDish.yellow >= 2, "truffle dish is hearty");
  assert.equal(R.truffleFx.yellow, R.truffleDish.yellow);
  const H = R.helpers;
  assert.equal(H.healRedBelow, 14);
  assert.equal(H.healRedCap, 20);
  assert.equal(H.healRedKeepsYellow, 26, "healing never wipes yellow hearts");
  assert.equal(H.fillRedKeepsYellow, 26, "full heal keeps yellow hearts");
  assert.equal(H.fillRedFromLow, 20);
  assert.equal(H.addYellow, 28, "hearty dish fills red and adds yellow on top");
  assert.ok(H.addYellowCap <= 20 + 5 * 4, "yellow hearts cap at 5");
  assert.equal(H.keepYellow, 26, "outfit change keeps yellow hearts");
  assert.equal(H.yellowHp, 6);
  const st = R.store;
  assert.ok(st.max > 0);
  assert.ok(st.afterHearty > st.max, "eating a hearty dish gives yellow hearts (" + st.afterHearty + " > " + st.max + ")");
  assert.equal(st.afterHit, st.afterHearty - 4, "damage comes off the yellow hearts first");
  assert.deepEqual(st.appleWhenRedFull, [st.appleWhenRedFull[0], st.appleWhenRedFull[0]], "normal food does not change full red + yellow");
  assert.ok(st.appleWhenRedFull[0] > st.max);
  assert.equal(st.appleHealsRedOnly, st.max - 6 + 4, "normal food refills red only, never the missing yellow");
  assert.equal(st.healAll, st.max + 6, "heal all keeps yellow");
  assert.equal(st.healAtHub, st.max + 6, "rest at home keeps yellow");
});

test("NUM-106: mixing in the store, new dish popups, backpack drop and HUD art", () => {
  const st = R.store;
  assert.ok(st.mixName && st.mixName.length > 2, "mix returns a dish name");
  assert.equal(st.mixLeft, 1, "two of three mushrooms used");
  assert.ok(st.mixStored.some(([k, v]) => k === "dish:mushroom.mushroom:c" && v === 1), JSON.stringify(st.mixStored));
  assert.equal(R.snapErr, undefined, R.snapErr);
  assert.equal(R.snapDish, 1, "new dishes show in the pickup popup");
  const bp = read("src/game/components/Backpack.tsx");
  assert.match(bp, /isDishId\(id\)/);
  const icons = read("src/game/components/itemIcons76.ts");
  for (const id of R.newFoods) assert.match(icons, new RegExp('add\\("' + id + '", '), id + " has a Backpack picture");
  const hud = read("src/game/components/Hud.tsx");
  assert.match(hud, /heart-yellow/);
  assert.match(hud, /Math\.min\(hp, max\) \/ HP_PER_HEART/);
  assert.match(hud, /meal-buff-tr/);
  assert.match(read("src/styles.css"), /\.heart-icon\.heart-yellow \.heart-fill/);
  const ow = read("src/game/screens/OverworldScreen.tsx");
  assert.match(ow, /<MealBuff touch=\{padUi\}/);
});
