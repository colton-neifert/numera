import { kneeInputBlocked } from "../input";
/**
 * NUM-5 (Kal): Sapphire's giant bell, her wake, the Dragon-Scale Shield and riding her through the sky.
 * Rules and numbers: sapphireBell.ts. Cave art sits in the crystal-cave pocket (pipCrystal.ts CRYSTAL_AT); the
 * overworld Sapphire waits where you last landed. iPad budget: lathe bell, a few stone pieces, 3 sound rings,
 * no lights, no shadows, no custom shaders.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, inBigLake, inMainPondBasin, pondWetU } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { useGame } from "../store";
import { consumeJump, consumeTalkOrSpare, isJumpHeld, isShieldHeld } from "../input";
import { playClip, rumbleKind } from "../audio";
import { revealItem } from "../items";
import { setClimbRect, clearClimbRects } from "./ledgeClimb";
import { setExtraLadders } from "./climb";
import { beginRealm } from "./realms";
import { Sapphire, type SappDrive } from "./sapphire";
import {
  BELL, CAVE_AT, FLAP_RATE, FLY, LEDGE, MOUNT_HINT, LAND_HINT, OFF_HINT, OUT_QUEST, POS_X, POS_Z, RING_HINT, RIDE_SCALE,
  SAPP_LOCAL, VINE, WAKE_T, canRing, caveWorld, chaseCam, crossedDownstroke, flyAxes, isOut, isWoke, ledgeRect,
  roundPos, safeLanding, sappAct, sappScale, savedSpot, stepFlight, vineLadder, wakePose, wakeQuests, wingFlap,
  bellSwing, soundRing, type FlyState,
} from "./sapphireBell";

const CRYSTAL = "crystal";
const wetAt = (x: number, z: number) => inBigLake(x, z) || inMainPondBasin(x, z) || pondWetU(x, z) > 0.3;
const padHeld = (i: number) => {
  try {
    for (const p of navigator.getGamepads?.() ?? []) if (p?.buttons?.[i]?.pressed) return true;
  } catch {
    /* no pads */
  }
  return false;
};
const keys = new Set<string>();

/** Shared between the cave and overworld parts (one rider, one dragon). */
const ride = {
  fly: null as FlyState | null,
  phase: 0,
  pending: false,
  cam: null as null | { x: number; y: number; z: number; lx: number; ly: number; lz: number },
};

function bellGeo() {
  // bronze bell profile (radius, height), lip flared, rounded crown
  const pts: THREE.Vector2[] = [];
  const prof: [number, number][] = [[0, 0.02], [0.3, 0.02], [0.52, 0.05], [0.7, 0.03], [0.78, -0.02], [0.74, 0.1], [0.6, 0.3], [0.5, 0.62], [0.46, 0.95], [0.38, 1.22], [0.2, 1.4], [0, 1.45]];
  for (const [r, h] of prof) pts.push(new THREE.Vector2(r, h - 1.45));
  const g = new THREE.LatheGeometry(pts, 20);
  g.computeVertexNormals();
  return g;
}

function ledgeGeo() {
  // a chunky rock shelf: an 8-sided column squashed to the ledge footprint, jittered sides, flat top at y = rise
  const w = LEDGE.x1 - LEDGE.x0, d = LEDGE.z1 - LEDGE.z0;
  const g = new THREE.CylinderGeometry(0.5, 0.58, 1, 9, 4, false);
  const p = g.getAttribute("position");
  const col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * 9.1 + y * 4.3 + z * 3.1) * 0.5 + Math.sin(z * 7.7 - y * 6.1) * 0.35 + Math.sin(x * 23.0 + z * 17.0) * 0.15;
    const side = y > 0.49 ? 0 : 0.11 * n;
    p.setXYZ(i, x * (w + 0.5) * (1 + side), (y + 0.5) * LEDGE.rise, z * (d + 0.5) * (1 + side));
    const k = 0.55 + 0.3 * (y + 0.5) + n * 0.14;
    const moss = y > 0.45 ? 0.35 : 0;
    col.push(0.2 * k, (0.26 + moss * 0.3) * k, 0.33 * k);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function archGeo() {
  // stone arch: two square-ish pillars and a half-ring top (merged by hand into one geometry list)
  const pillar = new THREE.CylinderGeometry(0.17, 0.21, 3.1, 6);
  const top = new THREE.TorusGeometry(0.95, 0.19, 6, 12, Math.PI);
  return { pillar, top };
}

/** The giant bell on its stone arch, the rock ledge, the vine face and the sound rings (cave-local coords). */
function BellArt({ ringT }: { ringT: { current: number } }) {
  const geo = useMemo(() => ({ bell: bellGeo(), ledge: ledgeGeo(), arch: archGeo(), ring: new THREE.RingGeometry(0.92, 1, 40), leaf: new THREE.CircleGeometry(0.13, 6), vine: new THREE.CylinderGeometry(0.03, 0.04, LEDGE.rise, 5) }), []);
  const mats = useMemo(() => ({
    rock: new THREE.MeshLambertMaterial({ vertexColors: true }),
    ring: new THREE.MeshBasicMaterial({ color: "#9fe8ff", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending }),
  }), []);
  useEffect(() => () => {
    Object.values(geo).forEach((g) => { if (g instanceof THREE.BufferGeometry) g.dispose(); });
    geo.arch.pillar.dispose();
    geo.arch.top.dispose();
    mats.rock.dispose();
    mats.ring.dispose();
  }, [geo, mats]);
  const bell = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = ringT.current;
    if (bell.current) bell.current.rotation.x = bellSwing(t);
    const g = rings.current;
    if (!g) return;
    g.children.forEach((m, i) => {
      const r = soundRing(t, i);
      m.visible = r.a > 0;
      m.scale.setScalar(Math.max(0.01, r.r));
      ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = r.a;
    });
  });
  const cx = (LEDGE.x0 + LEDGE.x1) / 2, cz = (LEDGE.z0 + LEDGE.z1) / 2;
  const top = LEDGE.rise;
  return (
    <group name="sappBell">
      <mesh geometry={geo.ledge} material={mats.rock} position={[cx, -0.05, cz]} />
      {/* vines up the front face: the climbing way up */}
      {[-0.55, -0.15, 0.25, 0.6].map((dx, i) => (
        <group key={i} position={[VINE.x + dx, top / 2, VINE.z - 0.02 - (i % 2) * 0.03]} rotation={[0.08, 0, (i - 1.5) * 0.05]}>
          <mesh geometry={geo.vine}>{lamb("#3a6a2a", { kind: "leaf" })}</mesh>
          {[-1.3, -0.7, -0.1, 0.5, 1.1].map((y, k) => (
            <mesh key={k} geometry={geo.leaf} position={[(k % 2 ? 0.09 : -0.09), y, -0.04]} rotation={[0, Math.PI, (k % 2 ? -0.6 : 0.6)]}>
              {lamb(k % 2 ? "#5a9a3a" : "#4a8a34", { kind: "leaf" })}
            </mesh>
          ))}
        </group>
      ))}
      {/* stone arch on the ledge */}
      <group position={[BELL.x, top, BELL.z]}>
        <mesh geometry={geo.arch.pillar} position={[-0.95, 1.55, 0]}>{lamb("#6e7682", { kind: "stone" })}</mesh>
        <mesh geometry={geo.arch.pillar} position={[0.95, 1.55, 0]}>{lamb("#6e7682", { kind: "stone" })}</mesh>
        <mesh geometry={geo.arch.top} position={[0, 3.05, 0]}>{lamb("#7a828e", { kind: "stone" })}</mesh>
        {/* the giant bell, swinging from the arch's crown */}
        <group ref={bell} position={[0, BELL.hang + 1.45, 0]}>
          <mesh geometry={geo.bell} position={[0, 0, 0]} scale={[BELL.r / 0.78, 1, BELL.r / 0.78]}>
            {lamb("#c08a3a", { kind: "metal", emissive: "#3a2408", emit: 0.35 })}
          </mesh>
          <mesh position={[0, -1.2, 0]}>
            <icosahedronGeometry args={[0.16, 1]} />
            {lamb("#6a4a20", { kind: "metal" })}
          </mesh>
        </group>
        <group ref={rings} position={[0, BELL.hang + 0.3, 0]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} geometry={geo.ring} material={i === 0 ? mats.ring : mats.ring.clone()} rotation={[-Math.PI / 2 + 0.25, 0, 0]} visible={false} />
          ))}
        </group>
      </group>
    </group>
  );
}

/** The ride hero hints / A-button label, set each frame. */
function setAct(label: string) {
  sappAct.label = label;
  if (label) live.hint = label;
}

export function SapphireBell() {
  const ground = useMemo(() => heightAt(CAVE_AT.x, CAVE_AT.z), []);
  const woke = useGame((s) => isWoke(s.quests));
  const cave = useRef<THREE.Group>(null);
  const caveSapp = useRef<THREE.Group>(null);
  const wild = useRef<THREE.Group>(null);
  const ringT = useRef(-1);
  const drive = useRef<SappDrive>({ awake: 0, yawn: 0, stretch: 0, eyes: 0, flap: 0, fly: 0 });
  const yawned = useRef(false);
  const gifted = useRef(false);

  useEffect(() => {
    setClimbRect({ ...ledgeRect(ground), show: false });
    setExtraLadders("sappbell", [vineLadder()]);
    const dn = (e: KeyboardEvent) => {
      if (e.code !== "Escape" && kneeInputBlocked(e)) return;
      keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener("keydown", dn);
    window.addEventListener("keyup", up);
    return () => {
      clearClimbRects("sappbell:");
      setExtraLadders("sappbell", []);
      window.removeEventListener("keydown", dn);
      window.removeEventListener("keyup", up);
      sappAct.label = "";
      if (live.dragonRide) {
        live.dragonRide = false;
        live.shotCam = null;
      }
    };
  }, [ground]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(0.05, dtRaw);
    const g = useGame.getState();
    const q = g.quests ?? {};
    const here = live.realm === CRYSTAL;
    sappAct.label = "";
    if (cave.current) cave.current.visible = here || live.cine?.kind === "sapp";
    if (ringT.current >= 0) ringT.current += dt;
    if (ringT.current > 6) ringT.current = -1;

    // ---- the wake ----
    const w = live.sappWake;
    if (w) {
      w.t += dt;
      if (w.t >= WAKE_T.yawn && !yawned.current) {
        yawned.current = true;
        playClip("sapphire-yawn", 1);
      }
      if (w.t >= WAKE_T.gift && !gifted.current) {
        gifted.current = true;
        useGame.setState({ quests: wakeQuests(useGame.getState().quests ?? {}), hasShield: true });
        live.hasShield = true;
        revealItem("dragonShield", true);
      }
      // a fixed shot from the ledge side looking down at her
      const s = caveWorld(SAPP_LOCAL.x, SAPP_LOCAL.z);
      // while the bell booms: a wide shot of the bell on its ledge with her asleep below; then down to her
      const bw = caveWorld(BELL.x, BELL.z);
      live.shotCam = w.t < WAKE_T.stir
        ? { x: CAVE_AT.x - 2.6, y: ground + 2.4, z: CAVE_AT.z - 3.8, lx: bw.x - 0.6, ly: ground + 3.0, lz: bw.z - 1.6 }
        : { x: s.x - 4.6, y: ground + 3.4, z: s.z - 4.2, lx: s.x, ly: ground + 1.1, lz: s.z + 0.6 };
      if (w.t >= WAKE_T.ready) {
        live.sappWake = null;
        live.shotCam = null;
        if (!isWoke(useGame.getState().quests)) useGame.setState({ quests: wakeQuests(useGame.getState().quests ?? {}) });
        live.banner = "Sapphire is awake! Climb on her back to fly.";
        live.bannerMs = 2600;
      }
    }
    const pose = wakePose(w ? w.t : null, woke || isWoke(q));
    const D = drive.current;
    D.awake = pose.awake;
    D.yawn = pose.yawn;
    D.stretch = pose.stretch;
    D.eyes = pose.eyes;
    if (caveSapp.current) {
      caveSapp.current.visible = !isOut(q);
      caveSapp.current.scale.setScalar(sappScale(pose.grow));
    }

    // ---- in the cave: ring the bell, then climb on ----
    if (here && !live.dragonRide && !live.realmWarp && !live.talking && !live.storyOpen && !live.cine) {
      if (!isWoke(q) && !w && canRing(live.x, live.y, live.z, ground, false)) {
        setAct(RING_HINT);
        if (consumeTalkOrSpare()) {
          live.sappWake = { t: 0 };
          yawned.current = false;
          gifted.current = false;
          ringT.current = 0;
          playClip("sapphire-bell", 1, { rate: 0.8 });
          rumbleKind("bigImpact");
          live.trauma = Math.min(1, live.trauma + 0.6);
        }
      } else if (isWoke(q) && !w && !isOut(q)) {
        const s = caveWorld(SAPP_LOCAL.x, SAPP_LOCAL.z);
        if (Math.hypot(live.x - s.x, live.z - s.z) < 2.9 && live.y < ground + 1) {
          setAct(MOUNT_HINT);
          if (consumeTalkOrSpare()) {
            // she carries you up and out of the cave: a fade, then you are in the sky over Pip's woods
            const st: Record<string, number> = { ...useGame.getState().quests, [OUT_QUEST]: 1 };
            const first = savedSpot(st)!;
            st[POS_X] = first.x;
            st[POS_Z] = first.z;
            useGame.setState({ quests: st });
            ride.pending = true;
            beginRealm("surface", "", first.x, first.z, Math.PI);
          }
        }
      }
    }

    // ---- overworld: start the pending ride once the fade lands ----
    if (ride.pending && live.realm !== CRYSTAL && !live.realmWarp) {
      ride.pending = false;
      startRide(savedSpot(useGame.getState().quests) ?? { x: live.x, z: live.z }, true);
    }

    // ---- overworld: walk up to her and hop on ----
    const sp = savedSpot(useGame.getState().quests);
    if (!live.dragonRide && sp && live.realm !== CRYSTAL && !live.house && !live.dungeon && !live.realmWarp && !live.talking && !live.cine) {
      const d = Math.hypot(live.x - sp.x, live.z - sp.z);
      if (d < 3.4) {
        setAct(MOUNT_HINT);
        if (consumeTalkOrSpare()) startRide(sp, false);
      }
    }

    // ---- riding ----
    if (live.dragonRide && ride.fly) tickRide(dt, D);
    else {
      D.fly += (0 - D.fly) * Math.min(1, dt * 2);
      D.flap = 0;
    }

    // overworld dragon placement
    if (wild.current) {
      const f = ride.fly;
      const show = Boolean((live.dragonRide && f) || (sp && live.realm !== CRYSTAL));
      wild.current.visible = show;
      if (show) {
        const x = live.dragonRide && f ? f.x : sp!.x;
        const z = live.dragonRide && f ? f.z : sp!.z;
        const alt = live.dragonRide && f ? f.alt : 0;
        const yaw = live.dragonRide && f ? f.yaw : (wild.current.userData.yaw ?? 0);
        wild.current.position.set(x, heightAt(x, z) + alt, z);
        wild.current.rotation.set(0, yaw + Math.PI, live.dragonRide && f ? Math.max(-0.35, Math.min(0.35, flyAxes.steer * 0.3)) : 0);
        wild.current.userData.yaw = yaw;
      }
    }
  });

  return (
    <>
      <group ref={cave} visible={false} position={[CAVE_AT.x, ground, CAVE_AT.z]} userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
        <BellArt ringT={ringT} />
        <group ref={caveSapp} position={[SAPP_LOCAL.x, 0, SAPP_LOCAL.z]} rotation={[0, -0.7, 0]}>
          <Sapphire pose="sleep" drive={drive} />
        </group>
      </group>
      <group ref={wild} visible={false} scale={RIDE_SCALE} userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
        <Sapphire pose="stand" drive={drive} />
      </group>
    </>
  );
}

function startRide(at: { x: number; z: number }, airborne: boolean) {
  live.dragonRide = true;
  ride.fly = { x: at.x, z: at.z, alt: airborne ? 14 : 0, yaw: live.yaw, speed: airborne ? FLY.cruise * 0.6 : 0, mode: airborne ? "fly" : "takeoff", t: 0 };
  ride.cam = null;
  consumeJump();
  playClip("sapphire-flap", 0.7);
}

function stopRide() {
  const f = ride.fly;
  live.dragonRide = false;
  live.shotCam = null;
  if (!f) return;
  // step off beside her left wing, facing the way she faces
  const sx = f.x + Math.cos(f.yaw) * -2.2, sz = f.z - Math.sin(f.yaw) * -2.2;
  live.x = sx;
  live.z = sz;
  live.y = heightAt(sx, sz);
  live.yaw = f.yaw;
  live.grounded = true;
  live.speed = 0;
  const q = { ...(useGame.getState().quests ?? {}), [OUT_QUEST]: 1, [POS_X]: roundPos(f.x), [POS_Z]: roundPos(f.z) };
  useGame.setState({ quests: q });
  ride.fly = null;
}

function tickRide(dt: number, D: SappDrive) {
  const f = ride.fly!;
  const up = isJumpHeld() || padHeld(3);
  const down = keys.has("ShiftLeft") || keys.has("ShiftRight") || padHeld(6) || isShieldHeld();
  if (f.mode === "ground") {
    setAct(OFF_HINT);
    if (consumeJump() || up) {
      f.mode = "takeoff";
      f.t = 0;
      playClip("sapphire-flap", 0.8);
    } else if (consumeTalkOrSpare()) {
      stopRide();
      return;
    }
  } else {
    consumeJump();
    if (f.mode === "fly") {
      setAct(LAND_HINT);
      if (consumeTalkOrSpare()) {
        if (safeLanding(f.x, f.z, heightAt, wetAt)) {
          f.mode = "land";
        } else {
          live.hint = "No safe ground below. Fly over dry land to set down.";
        }
      }
    }
  }
  const n = stepFlight(f, { steer: flyAxes.steer, throttle: flyAxes.throttle, up, down }, dt, heightAt);
  // over a rising hill she lifts with it: keep at least her minimum height over the ground ahead
  Object.assign(f, n);
  // wings: slow, big beats in the air; a downstroke whoomp
  const rate = f.mode === "ground" ? 0 : up ? FLAP_RATE.hover : FLAP_RATE.fly;
  const prev = ride.phase;
  ride.phase += rate * dt;
  if (rate > 0 && crossedDownstroke(prev, ride.phase)) playClip("sapphire-flap", 0.55, { rate: 0.95 + Math.random() * 0.1 });
  D.flap = rate > 0 ? wingFlap(ride.phase) : 0;
  D.fly += ((f.mode === "ground" ? 0 : 1) - D.fly) * Math.min(1, dt * 2.5);
  D.awake = 1;
  D.eyes = 1;
  const gy = heightAt(f.x, f.z) + f.alt;
  // the hero sits on her shoulders
  live.x = f.x - Math.sin(f.yaw) * 0.25;
  live.z = f.z - Math.cos(f.yaw) * 0.25;
  live.y = gy + 0.56 * RIDE_SCALE - 0.66 + D.fly * 0.3 * RIDE_SCALE;
  live.yaw = f.yaw;
  live.grounded = false;
  live.speed = 0;
  live.vx = 0;
  const want = chaseCam(f.x, gy, f.z, f.yaw, f.speed);
  const c = ride.cam ?? want;
  const k = Math.min(1, dt * 3);
  ride.cam = { x: c.x + (want.x - c.x) * k, y: c.y + (want.y - c.y) * k, z: c.z + (want.z - c.z) * k, lx: c.lx + (want.lx - c.lx) * k, ly: c.ly + (want.ly - c.ly) * k, lz: c.lz + (want.lz - c.lz) * k };
  // never below the ground under the camera
  const cg = heightAt(ride.cam.x, ride.cam.z) + 1.2;
  if (ride.cam.y < cg) ride.cam.y = cg;
  live.shotCam = { ...ride.cam };
}
