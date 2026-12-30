import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import * as THREE from "three";
import * as J from "../src/game/world3d/jumpArms.ts";
function rig() {
    const root = new THREE.Group();
    const torso = new THREE.Group();
    root.add(torso);
    torso.position.y = 0.58;
    torso.rotation.x = -0.3;
    root.rotation.y = 0.7;
    const arms = [];
    const fores = [];
    const hands = [];
    for (const side of [-1, 1]) {
        const arm = new THREE.Group(), fore = new THREE.Group(), hand = new THREE.Group();
        arm.position.set(side * 0.2, 0.41, 0);
        fore.position.y = -0.295;
        hand.position.y = -0.26;
        torso.add(arm);
        arm.add(fore);
        fore.add(hand);
        arms.push(arm);
        fores.push(fore);
        hands.push(hand);
    }
    return { root, torso, arms: arms, fores: fores, hands: hands };
}
function local(r, o) {
    r.root.updateMatrixWorld(true);
    return r.root.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
}
const base = { dt: 1 / 60, grounded: true, airVy: 0, jumpStretch: 0, blocked: false };
test("jump arms hang beside the hips, rise on takeoff, relax in the air and lower on landing", () => {
    for (const dt of [1 / 60, 1 / 30, 0.05]) {
        const s = J.createJumpArms(), r = rig();
        const air = { ...base, dt, grounded: false, airVy: 10, jumpStretch: 1 };
        J.stepJumpArms(s, air);
        assert.equal(s.phase, "windup");
        J.applyJumpArms(s, r);
        for (let i = 0; i < 2; i++) {
            const shoulder = local(r, r.arms[i]), hand = local(r, r.hands[i]);
            const d = hand.clone().sub(shoulder);
            assert.ok(d.y < -0.53, "wind-up arm goes straight down");
            assert.ok(d.z >= 0 && d.z < 0.09, "wind-up arm is only a tiny bit behind the shoulder");
            assert.ok(Math.abs(d.x) > 0.02 && Math.abs(d.x) < 0.1, "wind-up arm stays beside the body");
            assert.ok(r.fores[i].quaternion.angleTo(new THREE.Quaternion()) < 1e-6, "straight elbow");
        }
        let t = 0;
        const advance = (until) => {
            while (t + 1e-9 < until) {
                t += dt;
                J.stepJumpArms(s, { ...air, jumpStretch: Math.max(0, 1 - t * 4) });
            }
            r.arms.forEach((arm) => arm.quaternion.identity());
            r.fores.forEach((fore) => fore.quaternion.identity());
            r.torso.updateMatrixWorld(true);
            J.applyJumpArms(s, r);
        };
        advance(0.12);
        assert.equal(s.phase, "up");
        for (let i = 0; i < 2; i++) {
            const d = local(r, r.hands[i]).sub(local(r, r.arms[i]));
            assert.ok(d.y > 0.4, "both hands are above the shoulders");
                assert.ok((i === 0 ? -d.x : d.x) > 0.1, "raised hands spread outward, away from the face");
        }
        advance(0.34);
        assert.equal(s.phase, "air");
        for (let i = 0; i < 2; i++) {
            const d = local(r, r.hands[i]).sub(local(r, r.arms[i]));
            assert.ok(d.y < -0.25 && d.y > -0.52, "relaxed airborne arms");
        }
        advance(0.45);
        assert.equal(s.weight, 0, "arms are back to normal before landing");
        J.stepJumpArms(s, { ...base, dt });
        assert.equal(s.phase, "idle");
        assert.equal(s.weight, 0, "landing leaves the normal animation alone");
        r.arms.forEach((a) => a.rotation.set(0.1, 0, 0));
        r.fores.forEach((f) => f.rotation.set(0.3, 0, 0));
        for (let k = 0; k < 30; k++)
            J.stepJumpArms(s, { ...base, dt });
        assert.equal(s.phase, "idle");
        J.applyJumpArms(s, r);
        assert.equal(r.arms[0].rotation.x, 0.1, "finished landing leaves normal animation alone");
    }
});
// Run the actual component overlay to verify which other poses retain priority.
const actors = readFileSync(new URL("../src/game/world3d/actors.tsx", import.meta.url), "utf8");
const start = actors.indexOf("  // NUM-240: the jump itself");
const end = actors.indexOf("  // NUM-233: two-handed spear grip");
assert.ok(start >= 0 && end > start);
const overlay = ts.transpileModule(actors.slice(start, end), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
function harness(playerId = "p1") {
    const r = rig();
    const live = {
        grounded: false, airVy: 10, jumpStretch: 1, holding: "sword", itemsAway: true,
        wildRide: -1, flipLand: -1, qaFlip: null, raft: -1,
    };
    const ref = (current) => ({ current });
    let knee = false;
    let callback;
    const p1 = { phase: "idle" }, p2 = { phase: "idle" };
    const ctx = {
        ...J, hero: true, act: null, live,
        useRef: ref, useFrame: (cb) => { callback = cb; },
        kneeCtx: { playerId }, kneeHero: playerId === "p1",
        heroKneeActive: () => knee, heroKneeTransition: () => false,
        spearFlurry: p1, spearFlurryP2: p2,
        root: ref(r.root), torso: ref(r.torso),
        lArm: ref(r.arms[0]), rArm: ref(r.arms[1]), lFore: ref(r.fores[0]), rFore: ref(r.fores[1]),
        lLeg: ref(new THREE.Group()), rLeg: ref(new THREE.Group()),
        lShin: ref(new THREE.Group()), rShin: ref(new THREE.Group()),
        hang: null, sitPose: null, sleep: null, drawAnim: ref(null), eased: ref(new Map()),
    };
    vm.runInNewContext(overlay, ctx);
    return { r, live, p1, p2, setKnee: (v) => { knee = v; }, frame: () => callback({}, 1 / 60) };
}
test("normal jumps animate both players", () => {
    for (const player of ["p1", "p2"]) {
        const h = harness(player);
        h.frame();
        assert.equal(h.r.root.userData.jumpArmsPhase, "windup");
        for (let i = 0; i < 6; i++)
            h.frame();
        assert.equal(h.r.root.userData.jumpArmsPhase, "up");
    }
});
test("knee ball, spear flurry, swimming, climbing and combat keep their poses", () => {
    const cases = [
        ["knee ball", (h) => h.setKnee(true)],
        ["swim", (h) => { h.live.swim = true; }],
        ["climb", (h) => { h.live.climbing = "wall:1"; }],
        ["ledge", (h) => { h.live.ledge = {}; }],
        ["glide", (h) => { h.live.gliding = true; }],
        ["attack", (h) => { h.live.swinging = true; }],
        ...["charge", "flurry", "breath"].flatMap((phase) => ["p1", "p2"].map((player) => [
            player + " spear " + phase,
            (h) => { (player === "p1" ? h.p1 : h.p2).phase = phase; },
            player,
        ])),
    ];
    for (const [name, block, player] of cases) {
        const h = harness(player);
        h.frame();
        block(h);
        h.r.arms.forEach((a, i) => a.rotation.set(0.4 + i * 0.1, 0.2, 0.1));
        const before = h.r.arms.map((a) => a.quaternion.clone());
        h.frame();
        assert.equal(h.r.root.userData.jumpArmsW, 0, name);
        h.r.arms.forEach((a, i) => assert.ok(a.quaternion.angleTo(before[i]) < 1e-6, name));
    }
    const h = harness("p2");
    h.p1.phase = "flurry";
    h.frame();
    assert.equal(h.r.root.userData.jumpArmsPhase, "windup", "P1 spear flurry does not block P2");
});
test("crouching lowers the arms and walking off a ledge keeps the falling pose", () => {
    const s = J.createJumpArms();
    J.stepJumpArms(s, { ...base, crouch: true });
    assert.equal(s.phase, "crouch");
    assert.equal(s.arm, -0.08);
    const f = J.createJumpArms();
    J.stepJumpArms(f, { ...base, grounded: false, airVy: -2 });
    assert.equal(f.phase, "idle");
    assert.equal(f.weight, 0);
});

test("simulated jumps raise the hands while rising and restore normal arms by landing", () => {
    for (const dt of [1 / 120, 1 / 60, 1 / 30, 0.05, 0.1, 0.2]) {
        const s = J.createJumpArms();
        J.stepJumpArms(s, base);
        let raised = false;
        for (let n = 0; n < 1000; n++) {
            const time = n * dt;
            const vy = 12.4 - 48 * time;
            const y = 12.4 * time - 24 * time * time;
            if (time > 0 && y <= 0) break;
            J.stepJumpArms(s, { ...base, dt, grounded: false, airVy: vy, jumpStretch: Math.max(0, 1 - time * 4) });
            if (vy > 0 && s.arm > 2 && s.weight > 0.5) raised = true;
            if (vy < -2.1) assert.ok(s.arm <= 0.280001, "falling arms are lowered");
        }
        // A single very long frame can miss the short rising window; ordinary frame rates must not.
        if (dt <= 0.1) assert.ok(raised, "hands rise before the apex at dt=" + dt);
        J.stepJumpArms(s, { ...base, dt });
        assert.equal(s.phase, "idle");
        assert.equal(s.weight, 0);
    }
    const early = J.createJumpArms();
    const air = { ...base, grounded: false, airVy: 10, jumpStretch: 1 };
    J.stepJumpArms(early, air);
    J.stepJumpArms(early, { ...air, dt: 0.12, jumpStretch: 0.52 });
    assert.ok(early.arm > 2);
    const fall = { ...early };
    J.stepJumpArms(fall, { ...air, dt: 0.01, airVy: -3, jumpStretch: 0.4 });
    assert.ok(fall.arm < 0.3, "an early descent lowers the arms");
    J.stepJumpArms(early, base);
    assert.equal(early.weight, 0, "early uphill landing never raises or retains the arms");
});
