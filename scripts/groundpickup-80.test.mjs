import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
// NUM-80: loads the real game modules (store, live, pantry, action label) by bundling them with rolldown,
// since plain node cannot resolve the extensionless / "@/" imports or JSX.
import { rolldown } from "rolldown";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
globalThis.window ??= { location: { search: "", href: "http://localhost/" }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }), devicePixelRatio: 1, innerWidth: 1024, innerHeight: 768 };
globalThis.localStorage ??= window.localStorage;
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, getContext: () => null }), documentElement: { style: {} }, body: { appendChild() {} } };

const dir = mkdtempSync(join(tmpdir(), "gp80-"));
const entry = join(dir, "entry.ts");
writeFileSync(
  entry,
  [
    "src/game/world3d/live.ts as liveM",
    "src/game/store.ts as storeM",
    "src/game/groundPickup.ts as gp",
    "src/game/actionLabel.ts as al",
    "src/game/aButton.ts as ab",
    "src/game/world3d/pantryPlay.tsx as pantry",
    "src/game/heroGear.ts as gear",
    "src/game/padMap.ts as pad",
    "src/game/input.ts as input",
  ]
    .map((l) => {
      const [p, a] = l.split(" as ");
      return "export * as " + a + ' from "' + root + p + '";';
    })
    .join("\n"),
);
const bundle = await rolldown({
  input: entry,
  platform: "node",
  resolve: { alias: { "@": join(root, "src") } },
  external: [/^node:/],
  transform: { define: { "import.meta.env.DEV": "false", "import.meta.env.PROD": "true", "import.meta.env.SSR": "true", "import.meta.env.MODE": '"test"', "import.meta.env.BASE_URL": '"/"' } },
});
const outFile = join(dir, "out.mjs");
await bundle.write({ file: outFile, format: "esm" });
const M = await import(pathToFileURL(outFile).href);
const { live } = M.liveM;
const { useGame } = M.storeM;
const { offerPickup, stepGroundPickups, resetGroundPickups, pickupPrompt, tapPickupPrompt, nearestOffer, handsEmpty, autoEquipIfHandsEmpty, dropPrompt } = M.gp;
const { actionLabel } = M.al;
const { pressPadA } = M.ab;
const { stepPantry, FLOWERS, pantryState } = M.pantry;
const { GEAR, addGear } = M.gear;
const { PAD, emptySample, freshHolds, mapPadFrame } = M.pad;
const { consumeTalk } = M.input;

function resetLive() {
  Object.assign(live, {
    x: 0, z: 0, y: 0, paused: false, talking: false, house: null, mounted: false, passedOut: false,
    carry: null, potHeld: false, nearNpc: null, nearHouse: null, nearChest: null, nearBed: null, sit: false,
    nearChair: false, nearMail: false, nearPet: null, nearDungeonExit: false, spareTalkT: -9, playT: 10,
    holding: "sword", realm: "surface", swim: false, realmWarp: false, itemsAway: false, hasSword: true,
  });
  resetGroundPickups();
}
function press() { live.spareTalkT = live.playT; }

describe("NUM-80 ground pickups", () => {
  beforeEach(resetLive);

  it("standing near an item shows the prompt and does NOT pick it up", () => {
    let taken = 0;
    offerPickup({ key: "a", x: 0.5, z: 0, r: 1.5, verb: "Pick up", name: "Egg", take: () => taken++ });
    stepGroundPickups();
    assert.equal(taken, 0);
    assert.equal(pickupPrompt()?.name, "Egg");
    stepGroundPickups();
    assert.equal(taken, 0);
  });

  it("pressing the action button collects the nearest item only", () => {
    const got = [];
    offerPickup({ key: "far", x: 1.2, z: 0, r: 1.5, verb: "Take", name: "Far", take: () => got.push("far") });
    offerPickup({ key: "near", x: 0.3, z: 0, r: 1.5, verb: "Take", name: "Near", take: () => got.push("near") });
    offerPickup({ key: "out", x: 5, z: 0, r: 1.5, verb: "Take", name: "Out", take: () => got.push("out") });
    press();
    stepGroundPickups();
    assert.deepEqual(got, ["near"]);
    assert.equal(live.spareTalkT, -9, "press is used up");
  });

  it("nearestOffer ignores items out of reach", () => {
    const list = [{ key: "x", x: 3, z: 0, r: 1, verb: "", name: "", take() {} }];
    assert.equal(nearestOffer(list, 0, 0), null);
  });

  it("tapping the prompt on touch collects it", () => {
    let taken = 0;
    offerPickup({ key: "a", x: 0, z: 0, r: 1.5, verb: "Pick up", name: "Apple", take: () => taken++ });
    stepGroundPickups();
    tapPickupPrompt();
    offerPickup({ key: "a", x: 0, z: 0, r: 1.5, verb: "Pick up", name: "Apple", take: () => taken++ });
    stepGroundPickups();
    assert.equal(taken, 1);
  });

  it("a stale press (older than the window) does not collect", () => {
    let taken = 0;
    live.spareTalkT = live.playT - 1;
    offerPickup({ key: "a", x: 0, z: 0, r: 1.5, verb: "Pick up", name: "Apple", take: () => taken++ });
    stepGroundPickups();
    assert.equal(taken, 0);
  });

  it("no prompt while talking to someone", () => {
    live.nearNpc = "mira";
    offerPickup({ key: "a", x: 0, z: 0, r: 1.5, verb: "Pick up", name: "Apple", take() {} });
    stepGroundPickups();
    assert.equal(pickupPrompt(), null);
  });

  it("drop prompt names", () => {
    assert.equal(dropPrompt("heart", 4).name, "Blue Heart");
    assert.equal(dropPrompt("coin", 5).name, "5 Aqua Glimmers");
  });
});

describe("NUM-80 empty-hand weapon pickup", () => {
  beforeEach(resetLive);
  const melee = Object.values(GEAR).find((g) => g.kind === "melee");
  const bow = Object.values(GEAR).find((g) => g.kind === "bow");

  it("hands empty: the weapon goes straight into the hands", () => {
    live.holding = "none";
    useGame.setState({ holding: "none" });
    const q = { ...(useGame.getState().quests ?? {}) };
    addGear(q, melee.id);
    useGame.setState({ quests: q });
    assert.equal(autoEquipIfHandsEmpty(melee.id), true);
    assert.equal(live.holding, "sword");
    assert.equal((useGame.getState().quests ?? {}).gearMelee, Object.keys(GEAR).indexOf(melee.id) + 1);
  });

  it("hands empty: a bow goes into the hands", () => {
    live.holding = "none";
    const q = { ...(useGame.getState().quests ?? {}) };
    addGear(q, bow.id);
    useGame.setState({ quests: q });
    assert.equal(autoEquipIfHandsEmpty(bow.id), true);
    assert.equal(live.holding, "bow");
  });

  it("already holding a weapon: it stays in the Backpack", () => {
    live.holding = "sword";
    const before = (useGame.getState().quests ?? {}).gearMelee;
    assert.equal(autoEquipIfHandsEmpty(melee.id), false);
    assert.equal(live.holding, "sword");
    assert.equal((useGame.getState().quests ?? {}).gearMelee, before);
    assert.equal(handsEmpty("none"), true);
    assert.equal(handsEmpty("bow"), false);
  });
});

describe("NUM-80 Xbox A picks flowers (Kal t1443u)", () => {
  beforeEach(() => {
    resetLive();
    pantryState.flower.fill(0);
  });

  function standByFlower() {
    const f = FLOWERS[0];
    live.x = f.x;
    live.z = f.z;
    pantryState.flower[0] = 0;
  }

  it("standing by a flower offers it and does not auto-pick", () => {
    standByFlower();
    const before = useGame.getState().pantry?.flower ?? 0;
    stepPantry(0.016, false);
    stepGroundPickups();
    assert.equal(pickupPrompt()?.name, "Flower");
    assert.equal(useGame.getState().pantry?.flower ?? 0, before);
  });

  it("with the sword out, the A label is Pick (not Put away), so Xbox A sends the action press", () => {
    standByFlower();
    stepPantry(0.016, false);
    stepGroundPickups();
    assert.equal(actionLabel(), "Pick");
    consumeTalk();
    pressPadA();
    assert.equal(consumeTalk(), true, "Xbox A queues the action press by a flower");
  });

  it("Xbox A pad mapping reports A hold/release in the field", () => {
    const mk = (a) => ({ connected: true, buttons: a ? Object.assign([], { [PAD.A]: true }) : [], axes: [0, 0, 0, 0] });
    const prev = mk(false);
    const curr = mk(true);
    const out = mapPadFrame(prev, curr, "field", 100, freshHolds(), false);
    assert.ok(out.actions.some((a) => a.type === "aHold" && a.held));
  });

  it("the action press picks the flower", () => {
    standByFlower();
    const before = useGame.getState().pantry?.flower ?? 0;
    stepPantry(0.016, true); // keyboard F used to pick directly; now it waits for the prompt step
    assert.equal(useGame.getState().pantry?.flower ?? 0, before);
    press();
    stepGroundPickups();
    assert.equal(useGame.getState().pantry?.flower ?? 0, before + 1);
  });
});
