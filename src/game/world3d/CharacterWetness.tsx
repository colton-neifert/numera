import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WorldId } from "../types";
import { live } from "./live";
import { heightAt, standingInWater } from "./field";
import { lakeWadeAt } from "./lakePool";
import { CharacterDrips } from "./characterDrips";
import {
  CharacterWetLook, DRIP_CLOTH, DRIP_HAIR, DRIP_LEGS, DRIP_SLEEVE,
  faceShine, visibleUnder, type DripAnchor,
} from "./characterWetMaterial";
import { dripRate, observeSplashes, stepLookWet, type LookInput } from "./characterWetState";

type Person = {
  look: CharacterWetLook;
  x: number; z: number;
  initialized: boolean;
  runTime: number;
  seen: number;
};

function createRuntime() {
  return {
    hero: null as CharacterWetLook | null,
    people: [] as Person[],
    peopleMap: new Map<THREE.Object3D, Person>(),
    drips: new CharacterDrips(),
    discovery: 0,
    scan: 0,
    discoveryId: 0,
    acc: 0,
    legAcc: 0,
    cycle: 0,
    seed: 181,
    wash: false,
    world: "" as string,
    house: null as string | null,
    lastX: 0, lastZ: 0,
    observer: null as ReturnType<typeof observeSplashes> | null,
    input: { swim: false, wade: false, rain: false, running: false, gameplay: 0, splash: 0 } as LookInput,
    point: new THREE.Vector3(),
    center: new THREE.Vector3(),
    scene: null as THREE.Scene | null,
  };
}
type Runtime = ReturnType<typeof createRuntime>;

function random(r: Runtime) {
  r.seed = (r.seed * 16807) % 2147483647;
  return (r.seed - 1) / 2147483646;
}

function connected(o: THREE.Object3D, scene: THREE.Scene) {
  let c: THREE.Object3D | null = o;
  while (c) {
    if (c === scene) return true;
    c = c.parent;
  }
  return false;
}

function discoverNode(r: Runtime, o: THREE.Object3D) {
  if (o.userData.characterWetFx) return;
  if (o.userData.heroRoot) {
    if (!r.hero || !connected(r.hero.root, r.scene!)) {
      r.hero?.dispose();
      r.hero = new CharacterWetLook(o, true);
    }
    return;
  }
  if (o.userData.folkRig) {
    let p = r.peopleMap.get(o);
    if (!p) {
      p = { look: new CharacterWetLook(o, false), x: 0, z: 0, initialized: false, runTime: 0, seen: 0 };
      r.people.push(p);
      r.peopleMap.set(o, p);
    }
    p.seen = r.discoveryId;
    return;
  }
  const children = o.children;
  for (let i = 0; i < children.length; i++) discoverNode(r, children[i]!);
}

function discover(r: Runtime, scene: THREE.Scene) {
  r.scene = scene;
  r.discoveryId++;
  discoverNode(r, scene);
  for (let i = r.people.length - 1; i >= 0; i--) {
    const p = r.people[i]!;
    if (p.seen === r.discoveryId) continue;
    p.look.dispose();
    r.peopleMap.delete(p.look.root);
    const last = r.people.pop()!;
    if (i < r.people.length) r.people[i] = last;
  }
}

// Two hair, two sleeve and three clothing drops per cycle; legs have their own rate.
const CYCLE = [DRIP_HAIR, DRIP_CLOTH, DRIP_SLEEVE, DRIP_HAIR, DRIP_SLEEVE, DRIP_CLOTH, DRIP_CLOTH];

function emitFrom(r: Runtime, hero: CharacterWetLook, kind: number, worldId: WorldId) {
  const anchors = hero.anchors;
  const n = anchors.length;
  if (!n) return;
  const start = Math.floor(random(r) * n);
  let chosen: DripAnchor | null = null;
  for (let j = 0; j < n; j++) {
    const a = anchors[(start + j) % n]!;
    if (a.kind !== kind || !visibleUnder(a.mesh, hero.root)) continue;
    chosen = a;
    break;
  }
  if (!chosen) return;
  const p = r.point.copy(chosen.local).applyMatrix4(chosen.mesh.matrixWorld);
  r.center.setFromMatrixPosition(hero.root.matrixWorld);
  let dx = p.x - r.center.x;
  let dz = p.z - r.center.z;
  const len = Math.hypot(dx, dz);
  if (len > 0.001) { dx /= len; dz /= len; }
  else {
    const angle = random(r) * Math.PI * 2;
    dx = Math.cos(angle); dz = Math.sin(angle);
  }
  p.x += dx * 0.035;
  p.z += dz * 0.035;
  const out = 0.18 + random(r) * 0.48;
  const vx = dx * out;
  const vz = dz * out;
  const inside = Boolean(live.house) || live.dungeon || live.cave ||
    (worldId !== "meadow" && worldId !== "arena") || Boolean(live.realm && live.realm !== "surface");
  let ground = live.y;
  if (!inside && worldId === "meadow") {
    // Approximate landing point so slopes don't leave floating or buried spots.
    const fall = Math.sqrt(Math.max(0, (p.y - live.y) * 2 / 11));
    const h = heightAt(p.x + vx * fall, p.z + vz * fall);
    if (Number.isFinite(h) && Math.abs(h - live.y) < 0.85) ground = h;
  }
  if (p.y <= ground + 0.025) return;
  r.drips.emit(p.x, p.y, p.z, vx, vz, ground, 0.035 + random(r) * 0.022);
}

/** NUM-181: look-only wetness, dripping and face shine. */
export function CharacterWetness({ worldId }: { worldId: WorldId }) {
  const r = useMemo(createRuntime, []);

  useEffect(() => {
    r.observer = observeSplashes(live);
    return () => {
      r.observer?.stop();
      r.observer = null;
      r.hero?.dispose();
      r.hero = null;
      for (const p of r.people) p.look.dispose();
      r.people.length = 0;
      r.peopleMap.clear();
      r.drips.dispose();
    };
  }, [r]);

  useFrame(({ scene }, rawDt) => {
    const dt = live.paused ? 0 : Math.min(0.1, Math.max(0, rawDt));
    const moved = (live.x - r.lastX) ** 2 + (live.z - r.lastZ) ** 2;
    if (r.world !== worldId || r.house !== live.house || moved > 64) {
      r.drips.clear();
      r.world = worldId;
      r.house = live.house;
      r.discovery = 0;
    }
    r.lastX = live.x;
    r.lastZ = live.z;

    if (!r.hero || !connected(r.hero.root, scene)) {
      if (r.hero) {
        r.hero.dispose();
        r.hero = null;
      }
    }
    r.discovery -= rawDt;
    if (r.discovery <= 0 || (!r.hero && r.discovery < 1.5)) {
      // Finding newly mounted characters: a bounded cadence keeps whole-scene walks rare.
      r.discovery = r.hero ? 3 : 0.5;
      discover(r, scene);
    }

    const i = r.input;
    const sheltered = Boolean(live.house) || live.dungeon || live.cave;
    i.swim = Boolean(live.swim);
    const airborne = !live.grounded && !live.swim && live.y - (worldId === "meadow" && !sheltered ? heightAt(live.x, live.z) : live.y) > 0.65;
    i.wade = !i.swim && !live.mounted && !airborne && !live.house && (
      (worldId === "meadow" && standingInWater(live.x, live.z)) ||
      (worldId === "lake" && lakeWadeAt(live.x, live.z))
    );
    i.rain = !sheltered && (live.raining || live.rainT > 0);
    const actual = Math.abs(live.groundSpeed);
    i.running = !live.mounted && !live.swim && !live.gliding && !live.climbing &&
      actual > 2.4 && (live.sprintBoost || live.sprinting || actual > 3.45);
    i.gameplay = live.wetT;
    i.splash = r.observer?.pending ?? 0;

    const hero = r.hero;
    r.scan -= dt;
    const rescan = r.scan <= 0;
    if (rescan) r.scan = 0.75;

    if (hero) {
      stepLookWet(hero.state, i, dt);
      const s = hero.state;
      const active = s.body > 0 || s.legs > 0 || s.sweat > 0;
      const fading = (live.cineHeroAlpha ?? 1) < 0.999;
      if (active && !fading && (rescan || hero.body === hero.root && hero.root.getObjectByName("nhRoot"))) hero.refresh();
      if (active) hero.root.updateWorldMatrix(true, true);
      hero.update(fading);

      const shown = visibleUnder(hero.root);
      if (dt > 0 && shown && !live.swim && (s.body > 0 || s.legs > 0)) {
        const enteringDry = !r.wash;
        if (enteringDry && hero.anchors.length) {
          r.acc = Math.max(r.acc, s.body > 0.3 ? 4 : 0);
          r.legAcc = Math.max(r.legAcc, s.legs > 0.3 ? 2 : 0);
          r.wash = true;
        }
        r.acc += dripRate(s, false) * dt;
        const legOnly = Math.max(0, s.legs - s.body);
        r.legAcc += (19 * 0.38 * Math.pow(s.legs, 1.8) * (s.body > 0.015 ? 0.65 : 1)) * dt;
        if (legOnly <= 0 && s.legs <= 0) r.legAcc = 0;
        let budget = 8;
        while (r.acc >= 1 && budget-- > 0) {
          r.acc -= 1;
          emitFrom(r, hero, CYCLE[r.cycle++ % CYCLE.length]!, worldId);
        }
        while (r.legAcc >= 1 && budget-- > 0) {
          r.legAcc -= 1;
          if (!i.wade) emitFrom(r, hero, DRIP_LEGS, worldId);
        }
        if (r.acc > 2) r.acc = 1;
        if (r.legAcc > 2) r.legAcc = 1;
      } else if (live.swim || (s.body <= 0 && s.legs <= 0)) {
        r.wash = false;
        r.acc = 0;
        r.legAcc = 0;
      }
    }
    if (r.observer && dt > 0) r.observer.pending = 0;

    // Outdoor rain can continue while the hero is inside a house.
    const villageRain = worldId === "meadow" && !live.dungeon && (live.raining || live.rainT > 0);
    for (let k = 0; k < r.people.length; k++) {
      const p = r.people[k]!;
      const look = p.look;
      const e = look.root.matrixWorld.elements;
      const x = e[12]!, z = e[14]!;
      const dx = x - p.x, dz = z - p.z;
      const dist2 = (x - live.x) ** 2 + (z - live.z) ** 2;
      let running = false;
      if (dt > 0) {
        const d = Math.sqrt(dx * dx + dz * dz);
        running = p.initialized && d < 3 && d / dt > 2.6;
        p.x = x; p.z = z; p.initialized = true;
      }
      const s = look.state;
      const near = dist2 < 55 * 55;
      if (!near && s.body === 0 && s.legs === 0 && s.sweat === 0) continue;
      const visible = near && visibleUnder(look.root);
      let inside = !visible;
      if (!inside && live.house && dist2 < 20 * 20) inside = true;
      if (!inside && (look.head === null)) inside = true;
      if (!inside) {
        // Indoor walking villagers are named by their containing group.
        let c: THREE.Object3D | null = look.root;
        for (let depth = 0; c && depth < 5; depth++, c = c.parent) {
          if (c.name.startsWith("npc-indoor-walk-")) { inside = true; break; }
        }
      }
      const pi = villagerInput;
      pi.rain = villageRain && !inside;
      pi.running = visible && running;
      if (s.body === 0 && s.legs === 0 && s.sweat === 0 && !pi.rain && !pi.running) {
        if (s.runT) s.runT = 0;
        look.update();
        continue;
      }
      stepLookWet(s, pi, dt);
      if (rescan && faceShine(s) > 0 && visible) {
        look.root.updateWorldMatrix(true, false);
        look.refresh();
      }
      if (faceShine(s) > 0 && look.head) look.head.updateWorldMatrix(true, false);
      look.update();
    }

    let nx = 0, ny = 1, nz = 0;
    if ((r.drips.dropMesh.visible || r.acc > 0 || r.legAcc > 0) && worldId === "meadow" && !sheltered) {
      const a = heightAt(live.x - 0.2, live.z), b = heightAt(live.x + 0.2, live.z);
      const c = heightAt(live.x, live.z - 0.2), d = heightAt(live.x, live.z + 0.2);
      if (Number.isFinite(a + b + c + d) && Math.abs(a - b) < 1 && Math.abs(c - d) < 1) {
        nx = (a - b) / 0.4;
        nz = (c - d) / 0.4;
        const l = Math.sqrt(nx * nx + 1 + nz * nz);
        nx /= l; ny = 1 / l; nz /= l;
      }
    }
    r.drips.update(dt, nx, ny, nz);
  });

  return <primitive object={r.drips.group} dispose={null} />;
}

const villagerInput: LookInput = { swim: false, wade: false, rain: false, running: false, gameplay: 0, splash: 0 };
