import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { gameClock, live } from "./live";
import { npcNightHome } from "./npcLife";
import { FolkRig, type FolkLink, type FolkRefs } from "./people/folkRig";
import { folkSpec } from "./people/folkSpec";
import { openNpcDoor } from "./villageNight";
import {
  CATCH_LAND, CATCH_PLAYERS, CATCH_RELEASE, HOOP_COLORS, HOOP_PLAYERS, HOOP_POST, TOWN_VILLAGERS,
  arcPoint, atDaySpot, catchPhase, createVillager, hoopPhase, stepVillager, townFolkActive, yawTo,
  type V3, type VillagerState,
} from "./newTownFolk";
import { kneePickup, pickupControlsVillager, pickupHidesVillager, takePickupRelease } from "./kneePickup";
import { townGraph } from "./newTownFolk";

/** NUM-230: a friend who stopped following goes back to its own day spot from the nearest path point. */
function releaseToDay(s: VillagerState) {
  const nodes = townGraph().nodes;
  let best = 0;
  let bd = Infinity;
  nodes.forEach((n, i) => {
    const d = Math.hypot(n.x - s.pos.x, n.z - s.pos.z);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  s.a = best;
  s.b = best;
  s.queue = [best];
  s.mode = "day";
  s.stop = 0;
  s.wait = 0;
}

type Sim = {
  states: VillagerState[];
  hands: (THREE.Group | null)[];
  night: boolean;
  catchTime: number;
  hoopTime: number;
  catchReady: boolean;
  hoopReady: boolean;
  elapsed: number;
};

const outdoors = () => !live.house && !live.dungeon && !live.cave;
const talkingTo = (s: VillagerState) => Boolean(live.talking && live.talkNpc === s.v.id);

function newSim(night: boolean): Sim {
  return {
    states: TOWN_VILLAGERS.map((v, i) => createVillager(v, night, i)),
    hands: TOWN_VILLAGERS.map(() => null),
    night, catchTime: 0, hoopTime: 0, catchReady: false, hoopReady: false, elapsed: 0,
  };
}

const CATCH_IDS = CATCH_PLAYERS.map((v) => TOWN_VILLAGERS.indexOf(v));
const HOOP_IDS = HOOP_PLAYERS.map((v) => TOWN_VILLAGERS.indexOf(v));
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * clamp(t);
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };

/** Mounts the villagers only while the player is nearby and outdoors. */
export function NewTownFolk() {
  const [active, setActive] = useState(false);
  const activeRef = useRef(false);
  const sim = useRef<Sim | null>(null);
  useFrame(() => {
    const next = townFolkActive(live.x, live.z, outdoors(), activeRef.current);
    if (next === activeRef.current) return;
    activeRef.current = next;
    if (next) {
      // Returning to town: show the villagers where the current time of day puts them.
      sim.current = newSim(npcNightHome(TOWN_VILLAGERS[0]!.id, gameClock().t));
    }
    setActive(next);
  }, -3);
  if (!active || !sim.current) return null;
  return <TownFolkScene sim={sim.current} />;
}

function TownFolkScene({ sim }: { sim: Sim }) {
  const group = useRef<THREE.Group>(null);
  useFrame((st, rawDt) => {
    const enabled = townFolkActive(live.x, live.z, outdoors(), true);
    if (group.current) group.current.visible = enabled;
    if (!enabled || live.paused) return;
    const dt = Math.max(0, Math.min(rawDt, 0.1));
    const night = npcNightHome(TOWN_VILLAGERS[0]!.id, gameClock().t);
    if (night !== sim.night) {
      sim.night = night;
      sim.catchTime = 0;
      sim.hoopTime = 0;
    }
    sim.elapsed += dt;
    for (const s of sim.states) {
      const id = s.v.id;
      // NUM-230: friends who joined a pickup game follow the hero instead of their daily walk.
      if (takePickupRelease(id)) releaseToDay(s);
      if (pickupControlsVillager(id)) {
        const p = kneePickup.pos[id]!;
        s.pos = { x: p.x, z: p.z };
        s.yaw = p.yaw;
        s.moving = p.moving;
        if (s.moving) s.walked += dt * 1.6;
        live.npcPos[id] = { x: s.pos.x, z: s.pos.z, yaw: s.yaw };
        continue;
      }
      const door = stepVillager(s, dt, night, talkingTo(s));
      if (door) openNpcDoor(door, st.clock.elapsedTime);
      if (s.mode === "inside") delete live.npcPos[id];
      else live.npcPos[id] = { x: s.pos.x, z: s.pos.z, yaw: s.yaw };
    }
    sim.catchReady = !night && CATCH_IDS.every((i) => atDaySpot(sim.states[i]!));
    sim.hoopReady = !night && HOOP_IDS.every((i) => atDaySpot(sim.states[i]!));
    if (sim.catchReady && !CATCH_IDS.some((i) => talkingTo(sim.states[i]!))) sim.catchTime += dt;
    if (sim.hoopReady && !HOOP_IDS.some((i) => talkingTo(sim.states[i]!))) sim.hoopTime += dt;
  }, -2);

  useEffect(() => () => {
    for (const s of sim.states) delete live.npcPos[s.v.id];
  }, [sim]);

  return (
    <group ref={group} name="new-town-folk">
      {sim.states.map((s, i) => <Villager key={s.v.id} s={s} i={i} sim={sim} />)}
      <GameProps sim={sim} />
    </group>
  );
}

type Joint = "torso" | "head" | "lArm" | "rArm" | "lFore" | "rFore" | "lLeg" | "rLeg" | "lShin" | "rShin";
function set(j: RefObject<THREE.Group | null>, x: number, y = 0, z = 0) {
  j.current?.rotation.set(x, y, z);
}

function Tool({ kind }: { kind: "can" | "basket" }) {
  if (kind === "basket") {
    return (
      <group>
        <mesh position={[0, -0.08, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.14, 0.18, 10]} />
          <meshStandardMaterial color="#9b7040" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.03, 0]} scale={[1.4, 0.65, 0.9]} castShadow>
          <sphereGeometry args={[0.13, 8, 6]} />
          <meshStandardMaterial color="#d8a85e" roughness={0.9} />
        </mesh>
      </group>
    );
  }
  return (
    <group position={[0, -0.1, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.12, 0.14, 0.24, 10]} />
        <meshStandardMaterial color="#5d8580" roughness={0.65} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.03, -0.22]} rotation={[-0.95, 0, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.045, 0.34, 7]} />
        <meshStandardMaterial color="#5d8580" roughness={0.65} metalness={0.25} />
      </mesh>
    </group>
  );
}

function Villager({ s, i, sim }: { s: VillagerState; i: number; sim: Sim }) {
  const place = useRef<THREE.Group>(null);
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const lArm = useRef<THREE.Group>(null);
  const rArm = useRef<THREE.Group>(null);
  const lFore = useRef<THREE.Group>(null);
  const rFore = useRef<THREE.Group>(null);
  const lHand = useRef<THREE.Group>(null);
  const rHand = useRef<THREE.Group>(null);
  const lLeg = useRef<THREE.Group>(null);
  const rLeg = useRef<THREE.Group>(null);
  const lShin = useRef<THREE.Group>(null);
  const rShin = useRef<THREE.Group>(null);
  const lBoot = useRef<THREE.Group>(null);
  const rBoot = useRef<THREE.Group>(null);
  const bodyLift = useRef<THREE.Group>(null);
  const hand = useRef<THREE.Group>(null);
  const heldTool = useRef<THREE.Group>(null);
  const link = useRef<FolkLink>({ followers: [] });
  const refs = useMemo<FolkRefs>(() => ({ root, torso, head, lArm, rArm, lFore, rFore, lHand, rHand, lLeg, rLeg, lShin, rShin, lBoot, rBoot }), []);
  const v = s.v;
  const spec = useMemo(() => folkSpec({ ...v.look }, v.id, false, v.activity === "garden" ? "farmer" : "villager"), [v]);

  useEffect(() => {
    const h = hand.current;
    if (!h) return;
    const rec = { o: h, slot: "rHand" as const };
    const followers = link.current.followers;
    followers.push(rec);
    h.matrixAutoUpdate = false;
    sim.hands[i] = h;
    return () => {
      const k = followers.indexOf(rec);
      if (k >= 0) followers.splice(k, 1);
      sim.hands[i] = null;
    };
  }, [sim, i]);

  useFrame((_, rawDt) => {
    const o = place.current;
    if (!o || !townFolkActive(live.x, live.z, outdoors(), true) || live.paused) return;
    const dt = Math.max(0, Math.min(rawDt, 0.1));
    o.visible = s.mode !== "inside" && !pickupHidesVillager(s.v.id);
    if (!o.visible) return;
    o.position.set(s.pos.x, heightAt(s.pos.x, s.pos.z), s.pos.z);
    const talking = talkingTo(s);
    const want = talking ? yawTo(s.pos, live) : s.yaw;
    let d = want - o.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    o.rotation.y += d * (1 - Math.exp(-dt * 12));

    const t = sim.elapsed + i * 0.73;
    const phase = s.walked * 4.2;
    const walk = s.moving ? 1 : 0;
    const swing = Math.sin(phase);
    const pose: Record<Joint, [number, number, number]> = {
      torso: [0, 0, 0], head: [0, Math.sin(t * 0.6) * 0.08, 0],
      lArm: [-swing * 0.45 * walk, 0, 0.06], rArm: [swing * 0.45 * walk, 0, -0.06],
      lFore: [0.2, 0, 0], rFore: [0.2, 0, 0],
      lLeg: [swing * 0.5 * walk, 0, 0], rLeg: [-swing * 0.5 * walk, 0, 0],
      lShin: [-Math.max(0, -swing) * 0.65 * walk, 0, 0],
      rShin: [-Math.max(0, swing) * 0.65 * walk, 0, 0],
    };

    if (!talking && !s.moving && s.mode === "day") {
      const ci = CATCH_IDS.indexOf(i), hi = HOOP_IDS.indexOf(i);
      if (ci >= 0 && sim.catchReady) {
        const c = catchPhase(sim.catchTime);
        if (ci === c.thrower) {
          // Right arm draws back overhead, swings forward through the release, then relaxes.
          let arm: number;
          if (c.local < CATCH_RELEASE) arm = mix(1.25, 3.65, smooth(c.local / CATCH_RELEASE));
          else if (c.local < CATCH_RELEASE + 0.16) arm = mix(3.65, 1.45, (c.local - CATCH_RELEASE) / 0.16);
          else arm = mix(1.45, 0.35, smooth((c.local - CATCH_RELEASE - 0.16) / 0.65));
          // The previous catch ended with both arms forward; start the next windup at a matching reach.
          pose.rArm = [arm, 0, -0.08];
          pose.rFore = [c.local < CATCH_RELEASE ? 0.35 : 0.18, 0, 0];
          pose.lArm = [c.local < CATCH_RELEASE ? 1.2 : 0.4, 0, 0.08];
          pose.torso = [-0.08 * Math.sin(clamp(c.local / 1.5) * Math.PI), 0, 0];
        } else {
          const reach = c.phase === "windup" ? 0.55
            : c.phase === "flight" ? mix(0.55, 1, smooth(c.flight * 1.6))
            : 1;
          const settle = c.phase === "hold" ? smooth((c.local - CATCH_LAND) / 0.35) : 0;
          const arm = mix(0.15, mix(1.5, 1.25, settle), reach);
          pose.lArm = [arm, 0, -0.16];
          pose.rArm = [arm, 0, 0.16];
          pose.lFore = [mix(0.3, 0.65, settle), 0, 0];
          pose.rFore = [mix(0.3, 0.65, settle), 0, 0];
        }
      } else if (hi >= 0 && sim.hoopReady) {
        const h = hoopPhase(sim.hoopTime);
        if (h.player === hi) {
          let arm: number;
          if (h.phase === "windup") arm = mix(0.2, -0.65, smooth(h.local));
          else if (h.phase === "flight") arm = mix(1.0, 1.45, smooth(h.flight * 3));
          else arm = mix(1.45, 0.2, smooth((h.local - 2.4) / 1.2));
          if (h.phase === "windup" && h.local > 0.88) arm = mix(-0.65, 1.0, (h.local - 0.88) / 0.12);
          pose.rArm = [arm, 0, 0.1];
          pose.rFore = [0.2, 0, 0];
        } else if (h.phase === "landed" && h.hit) {
          pose.lArm = [1.35, 0, -0.25 - Math.sin(t * 12) * 0.15];
          pose.rArm = [1.35, 0, 0.25 + Math.sin(t * 12) * 0.15];
        }
      } else if (atDaySpot(s) && v.activity === "garden") {
        const bend = 0.5 + 0.5 * Math.sin(t * 1.4);
        pose.torso = [-0.25 - bend * 0.3, 0, 0];
        pose.head = [-0.15, 0, 0];
        pose.rArm = [0.85 + Math.sin(t * 2.8) * 0.25, 0, -0.04];
        pose.rFore = [0.45, 0, 0];
        pose.lArm = [0.55 + Math.cos(t * 2.1) * 0.2, 0, 0.04];
        pose.lFore = [0.5, 0, 0];
      } else if (atDaySpot(s) && v.activity === "chat") {
        const speaking = Math.floor(sim.elapsed / 3) % 2 === i % 2;
        pose.rArm = [speaking ? 0.65 + Math.sin(t * 2.4) * 0.25 : 0.1, 0, speaking ? -0.12 : -0.06];
        pose.rFore = [speaking ? 1.0 + Math.sin(t * 3.1) * 0.2 : 0.2, 0, 0];
        pose.head = [Math.sin(t * 2) * (speaking ? 0.04 : 0.1), 0, 0];
      }
    }
    if (v.name === "Benedict" && s.mode !== "inside") {
      pose.rArm = [0.65, 0, -0.05];
      pose.rFore = [0.85, 0, 0];
    }
    if (talking) {
      pose.rArm = [0.45 + Math.sin(t * 2.2) * 0.12, 0, -0.08];
      pose.rFore = [0.85, 0, 0];
    }
    for (const key of Object.keys(pose) as Joint[]) {
      const [x, y, z] = pose[key];
      set(refs[key], x, y, z);
    }
    if (heldTool.current) heldTool.current.visible = v.name === "Benedict" || (!sim.night && atDaySpot(s));
  }, -1);

  return (
    <group ref={place} position={[s.pos.x, heightAt(s.pos.x, s.pos.z), s.pos.z]} rotation={[0, s.yaw, 0]} name={"npc-" + v.id} userData={{ noCamHit: true, noCamFade: true }} visible={s.mode !== "inside"}>
      <group ref={root}>
        <group visible={false}>
          <group ref={bodyLift} position={[0, 0.04, 0]}>
            <group ref={torso} position={[0, 0.58, 0]}>
              <group ref={head} position={[0, 0.5, 0]} />
              <group ref={lArm} position={[-0.24, 0.41, 0]}>
                <group ref={lFore} position={[0, -0.28, 0.01]}><group ref={lHand} position={[0.006, -0.262, 0.035]} /></group>
              </group>
              <group ref={rArm} position={[0.24, 0.41, 0]}>
                <group ref={rFore} position={[0, -0.28, 0.01]}><group ref={rHand} position={[-0.006, -0.262, 0.035]} /></group>
              </group>
            </group>
            <group ref={lLeg} position={[-0.14, 0.52, 0]}>
              <group ref={lShin} position={[0, -0.32, 0]}><group ref={lBoot} position={[0, -0.3, -0.02]} /></group>
            </group>
            <group ref={rLeg} position={[0.14, 0.52, 0]}>
              <group ref={rShin} position={[0, -0.32, 0]}><group ref={rBoot} position={[0, -0.3, -0.02]} /></group>
            </group>
          </group>
        </group>
        <FolkRig spec={spec} refs={refs} link={link} lift={bodyLift} hideRoot={root} talking={talkingTo(s)} moodId={v.id} />
      </group>
      {/* FolkRig moves this tracker onto the visible right hand. */}
      <group ref={hand}>
        {v.activity === "garden" ? <group ref={heldTool}><Tool kind="can" /></group> : null}
        {v.name === "Benedict" ? <group ref={heldTool}><Tool kind="basket" /></group> : null}
      </group>
    </group>
  );
}

function GameProps({ sim }: { sim: Sim }) {
  const ball = useRef<THREE.Mesh>(null);
  const hoop = useRef<THREE.Mesh>(null);
  const postY = useMemo(() => heightAt(HOOP_POST.x, HOOP_POST.z), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const flights = useRef<{
    catchTurn: number; catchFrom: V3 | null; catchLast: V3 | null;
    hoopTurn: number; hoopFrom: V3 | null; hoopLast: V3 | null;
  }>({ catchTurn: -1, catchFrom: null, catchLast: null, hoopTurn: -1, hoopFrom: null, hoopLast: null });

  const updateRef = useRef<() => void>(() => {});
  const propsGroup = useRef<THREE.Group>(null);

  // The renderer updates world matrices after every animation callback, including FolkRig.
  // Place the props then, so they meet the hands visible in this same frame.
  useLayoutEffect(() => {
    const g = propsGroup.current;
    if (!g) return;
    const original = g.updateMatrixWorld;
    g.updateMatrixWorld = function (force?: boolean) {
      updateRef.current();
      original.call(this, force);
    };
    return () => { g.updateMatrixWorld = original; };
  }, []);

  useFrame(() => {
    updateRef.current = updateProps;
  });

  function updateProps() {
    if (!townFolkActive(live.x, live.z, outdoors(), true) || live.paused) return;
    const hand = (i: number): V3 => {
      const h = sim.hands[i];
      if (h) {
        h.updateWorldMatrix(true, false);
        h.getWorldPosition(tmp);
        return { x: tmp.x, y: tmp.y, z: tmp.z };
      }
      const s = sim.states[i]!;
      return { x: s.pos.x, y: heightAt(s.pos.x, s.pos.z) + 1, z: s.pos.z };
    };
    const f = flights.current;
    const b = ball.current;
    if (b) {
      b.visible = sim.catchReady;
      if (b.visible) {
        const c = catchPhase(sim.catchTime);
        if (f.catchTurn !== c.turn) {
          f.catchTurn = c.turn;
          f.catchFrom = null;
        }
        let at: V3;
        if (c.phase === "windup") at = hand(CATCH_IDS[c.thrower]!);
        else if (c.phase === "flight") {
          if (!f.catchFrom) f.catchFrom = f.catchLast ? { ...f.catchLast } : hand(CATCH_IDS[c.thrower]!);
          at = arcPoint(f.catchFrom, hand(CATCH_IDS[c.catcher]!), c.flight, 1.6);
        } else at = hand(CATCH_IDS[c.catcher]!);
        b.position.set(at.x, at.y, at.z);
        f.catchLast = { ...at };
        b.rotation.x = sim.catchTime * 5;
      } else {
        f.catchTurn = -1;
        f.catchFrom = null;
        f.catchLast = null;
      }
    }

    const hmesh = hoop.current;
    if (hmesh) {
      hmesh.visible = sim.hoopReady;
      if (hmesh.visible) {
        const h = hoopPhase(sim.hoopTime);
        if (f.hoopTurn !== h.turn) {
          f.hoopTurn = h.turn;
          f.hoopFrom = null;
        }
        const material = hmesh.material as THREE.MeshStandardMaterial;
        material.color.set(HOOP_COLORS[h.player % HOOP_COLORS.length]!);
        const target: V3 = h.hit
          ? { x: HOOP_POST.x, y: postY + 1.65, z: HOOP_POST.z }
          : { x: HOOP_POST.x + 0.85, y: postY + 0.06, z: HOOP_POST.z + 0.55 };
        let at: V3;
        if (h.phase === "windup") at = hand(HOOP_IDS[h.player]!);
        else if (h.phase === "flight") {
          if (!f.hoopFrom) f.hoopFrom = hand(HOOP_IDS[h.player]!);
          at = arcPoint(f.hoopFrom, target, h.flight, 1.35);
        } else if (h.phase === "landed") {
          at = { ...target, y: h.hit ? mix(target.y, postY + 0.08, smooth((h.local - 2.4) / 0.3)) : target.y };
        } else {
          const next = (h.player + 1) % HOOP_IDS.length;
          at = hand(HOOP_IDS[next]!);
          hmesh.visible = false;
        }
        hmesh.position.set(at.x, at.y, at.z);
      } else {
        f.hoopTurn = -1;
        f.hoopFrom = null;
      }
    }
  }
  return (
    <group ref={propsGroup} name="new-town-games">
      <mesh ref={ball} visible={false} castShadow name="new-town-catch-ball">
        <sphereGeometry args={[0.13, 12, 10]} />
        <meshStandardMaterial color="#d65a32" roughness={0.7} />
      </mesh>
      <group position={[HOOP_POST.x, postY, HOOP_POST.z]} name="new-town-hoop-post">
        <mesh position={[0, 0.75, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.12, 1.5, 10]} />
          <meshStandardMaterial color="#8a6038" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.34, 0.4, 0.08, 12]} />
          <meshStandardMaterial color="#5e4027" roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.53, 0]} castShadow>
          <sphereGeometry args={[0.13, 10, 8]} />
          <meshStandardMaterial color="#e0b33c" roughness={0.7} />
        </mesh>
      </group>
      <mesh ref={hoop} visible={false} rotation={[Math.PI / 2, 0, 0]} castShadow name="new-town-hoop">
        <torusGeometry args={[0.3, 0.035, 8, 24]} />
        <meshStandardMaterial color={HOOP_COLORS[0]} roughness={0.55} />
      </mesh>
    </group>
  );
}
