// NUM-78 EQUIP_ONE (Kal: "if you equipped a weapon, it should automatically unequip the other weapon").
// Loads the real game modules through Vite's SSR loader (node only, no browser) and drives the D-pad quick-select,
// the gear equip / swap functions and the slot sync, checking only one weapon per slot is equipped.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const root = new URL("..", import.meta.url).pathname.replace(/\/$/, "");

let W, S, Q, L, H, C;
before(async () => {
  globalThis.location ??= { search: "", href: "http://localhost/", pathname: "/" };
  globalThis.window = globalThis;
  globalThis.addEventListener ??= () => {};
  globalThis.removeEventListener ??= () => {};
  globalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement() { return { getContext() { return null; }, style: {}, setAttribute() {}, removeAttribute() {} }; }, body: { appendChild() {} } };
  globalThis.localStorage ??= { getItem() { return null; }, setItem() {}, removeItem() {} };
  globalThis.navigator ??= { userAgent: "node", maxTouchPoints: 0 };
  const { createServer } = await import(root + "/node_modules/vite/dist/node/index.js");
  const server = await createServer({ configFile: false, root, resolve: { alias: { "@": root + "/src" } }, server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
  W = await server.ssrLoadModule("/src/game/weaponWear.ts");
  S = await server.ssrLoadModule("/src/game/store.ts");
  Q = await server.ssrLoadModule("/src/game/quickSelect.ts");
  L = await server.ssrLoadModule("/src/game/world3d/live.ts");
  H = await server.ssrLoadModule("/src/game/heroGear.ts");
  C = await server.ssrLoadModule("/src/game/cButtons.ts");
  await server.close();
});

const MELEE_GEAR = "rusty_cleaver";
const MELEE_GEAR2 = "zephyr_blade";
const BOW_GEAR = "hunter_bow";
const BOW_GEAR2 = "ranger_bow";

function reset() {
  const q = { knives: 1, [H.gearCountKey(MELEE_GEAR)]: 1, [H.gearCountKey(MELEE_GEAR2)]: 1, [H.gearCountKey(BOW_GEAR)]: 1, [H.gearCountKey(BOW_GEAR2)]: 1 };
  S.useGame.setState({ hasSword: true, hasAxe: true, hasThrowAxes: true, hasBow: true, hasSling: true, quests: q, holding: "none" });
  L.live.holding = "none";
  L.live.blade = "steel";
  L.live.paused = false;
}

function hold(h) {
  S.useGame.setState({ holding: h });
  L.live.holding = h;
}

/** D-pad quick-select: open the row, hover the entry, let go to equip. */
function quickPick(cat, key) {
  L.live.paused = false;
  Q.openQuick(cat);
  assert.ok(Q.quickSel.open, "quick-select opened");
  const i = Q.quickSel.list.findIndex((e) => e.key === key);
  assert.ok(i >= 0, "quick-select lists " + key + " in " + cat + ": " + Q.quickSel.list.map((e) => e.key).join(","));
  Q.quickSel.hover = i;
  Q.closeQuick(true);
}

/** What the Backpack marks equipped (same rules as useOwned in Backpack.tsx). */
function packEquipped() {
  const g = S.useGame.getState();
  const holding = g.holding;
  const mg = H.equippedGear(g.quests, "melee");
  const bg = H.equippedGear(g.quests, "bow");
  const out = [];
  if (!mg && holding === "sword" && L.live.blade === "steel") out.push("sword");
  if (!mg && holding === "sword" && L.live.blade === "knife") out.push("knife");
  for (const gg of [...H.ownedGear(g.quests, "melee"), ...H.ownedGear(g.quests, "bow")]) {
    const on = gg.kind === "bow" ? holding === "bow" && bg === gg.id : holding === "sword" && mg === gg.id;
    if (on) out.push("gear-" + gg.id);
  }
  if (holding === "axe") out.push("axe");
  if (holding === "axes") out.push("axes");
  if (!bg && holding === "bow") out.push("bow");
  if (holding === "sling") out.push("sling");
  return out;
}
function quickEquipped(cat) {
  return Q.quickEntries(cat).filter((e) => e.equipped).map((e) => e.key);
}
const storedMelee = () => H.equippedGear(S.useGame.getState().quests, "melee");
const storedBow = () => H.equippedGear(S.useGame.getState().quests, "bow");

function checkOne(label, wantPack, cat, wantQuick) {
  const p = packEquipped();
  assert.deepEqual(p, [wantPack], label + ": Backpack shows only " + wantPack + " (got " + p.join(",") + ")");
  const qe = quickEquipped(cat);
  assert.deepEqual(qe, [wantQuick], label + ": quick-select " + cat + " marks only " + wantQuick + " (got " + qe.join(",") + ")");
}

test("quick-select melee: sword <-> gear <-> knives <-> axe, only one equipped and stored gear stays clean", () => {
  reset();
  quickPick("melee", "blade-steel");
  checkOne("sword", "sword", "melee", "blade-steel");

  quickPick("melee", "gear-" + MELEE_GEAR);
  checkOne("gear after sword", "gear-" + MELEE_GEAR, "melee", "gear-" + MELEE_GEAR);
  assert.equal(storedMelee(), MELEE_GEAR);

  quickPick("melee", "gear-" + MELEE_GEAR2);
  checkOne("gear after gear", "gear-" + MELEE_GEAR2, "melee", "gear-" + MELEE_GEAR2);

  quickPick("melee", "blade-knife");
  checkOne("knives after gear", "knife", "melee", "blade-knife");
  assert.equal(storedMelee(), null, "knives put the gear weapon away");

  quickPick("melee", "gear-" + MELEE_GEAR);
  quickPick("melee", "axe");
  checkOne("axe after gear", "axe", "melee", "axe");
  assert.equal(storedMelee(), null, "the axe puts the gear weapon away");
  assert.equal(S.useGame.getState().quests.gearMelee ?? 0, 0);

  // drawing the sword again (key 1) must not bring the old gear weapon back
  hold("sword");
  L.live.blade = "steel";
  checkOne("sword after axe", "sword", "melee", "blade-steel");

  quickPick("melee", "gear-" + MELEE_GEAR);
  // throwing axes take the melee slot too
  hold("axes");
  W.syncGearSlots();
  assert.deepEqual(packEquipped(), ["axes"]);
  assert.equal(storedMelee(), null, "throwing axes put the gear weapon away");

  quickPick("melee", "axe");
  quickPick("melee", "blade-steel");
  checkOne("sword after axe", "sword", "melee", "blade-steel");
  quickPick("melee", "blade-knife");
  quickPick("melee", "gear-" + MELEE_GEAR2);
  checkOne("gear after knives", "gear-" + MELEE_GEAR2, "melee", "gear-" + MELEE_GEAR2);
  assert.notEqual(L.live.blade, "knife", "a gear weapon is not the knives");
});

test("quick-select bows: Hero's Bow <-> gear bow <-> slingshot, only one equipped", () => {
  reset();
  quickPick("bow", "bow");
  checkOne("hero bow", "bow", "bow", "bow");
  quickPick("bow", "gear-" + BOW_GEAR);
  checkOne("gear bow", "gear-" + BOW_GEAR, "bow", "gear-" + BOW_GEAR);
  quickPick("bow", "gear-" + BOW_GEAR2);
  checkOne("gear bow after gear bow", "gear-" + BOW_GEAR2, "bow", "gear-" + BOW_GEAR2);
  quickPick("bow", "bow");
  checkOne("hero bow after gear bow", "bow", "bow", "bow");
  assert.equal(storedBow(), null);

  quickPick("bow", "gear-" + BOW_GEAR);
  quickPick("bow", "sling");
  checkOne("sling after gear bow", "sling", "bow", "sling");
  assert.equal(storedBow(), null, "the slingshot puts the gear bow away");
  hold("bow"); // RT / C bow pulls the bow out again
  checkOne("bow after sling", "bow", "bow", "bow");
});

test("C buttons: the axe and slingshot put stored gear away", () => {
  reset();
  S.useGame.setState({ quests: { ...S.useGame.getState().quests, c0: 1, c1: 3 } }); // c0 = axe, c1 = sling
  W.selectWeapon("melee", MELEE_GEAR);
  assert.equal(storedMelee(), MELEE_GEAR);
  C.pressC(0);
  assert.equal(L.live.holding === "axe" || S.useGame.getState().holding === "axe", true, "axe in hand");
  assert.equal(storedMelee(), null, "C axe puts the gear weapon away");

  W.selectWeapon("bow", BOW_GEAR);
  assert.equal(storedBow(), BOW_GEAR);
  C.pressC(1);
  assert.equal(storedBow(), null, "C slingshot puts the gear bow away");
});

test("slot sync catches any path that puts the axe, throwing axes or slingshot in hand (grants, chests)", () => {
  reset();
  W.selectWeapon("melee", MELEE_GEAR);
  S.useGame.setState({ holding: "axe" }); // e.g. grantAxe from a chest
  W.wearTick();
  assert.equal(storedMelee(), null);
  W.selectWeapon("bow", BOW_GEAR);
  L.live.holding = "sling";
  W.syncGearSlots();
  assert.equal(storedBow(), null);
  // the sword / bow in hand keeps its gear
  W.selectWeapon("melee", MELEE_GEAR);
  W.selectWeapon("bow", BOW_GEAR);
  W.syncGearSlots();
  assert.equal(storedMelee(), MELEE_GEAR);
  assert.equal(storedBow(), BOW_GEAR);
});

test("every equip path is wired to put the other weapon away", () => {
  const bp = read("src/game/components/Backpack.tsx");
  assert.ok(bp.includes('if (cur.hold === "sword" || cur.hold === "axe" || cur.hold === "axes") putAwayGear("melee");'));
  assert.ok(bp.includes('if (cur.id === "bow" || cur.id === "sling") putAwayGear("bow");'));
  assert.ok(bp.includes('if (!gg || !equipGear(gg.kind, gg.id)) {'));
  const qs = read("src/game/quickSelect.ts");
  assert.ok(qs.includes('putAwayGear("melee"); // NUM-78'));
  assert.ok(qs.includes('putAwayGear("bow"); // NUM-78'));
  assert.ok(read("src/game/cButtons.ts").includes('if (it === "axe") putAwayGear("melee");'));
  assert.ok(read("src/game/world3d/lakeTreasureArt.tsx").includes("normalMeleeEquipped();"));
  assert.ok(read("src/game/world3d/bladeAltars.tsx").includes("normalMeleeEquipped();"));
  assert.ok(read("src/game/weaponWear.ts").includes("syncGearSlots(); // NUM-78"));
});
