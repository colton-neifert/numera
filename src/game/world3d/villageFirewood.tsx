import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { live } from "./live";
import { Humanoid, type HumanLook } from "./actors";
import { HOUSES, houseSize } from "./house";
import { BUNDLE_LEN } from "./treeChop";
import { useGame } from "../store";
import { sfx } from "../audio";
import { revealItem } from "../items";
import { consumeTalk } from "../input";
import { GRAB_T } from "./grabPose";
import { clearLifePose, setLifePose } from "./npcLifePose";
import {
  PICKUP_WOOD_DUR,
  PLACE_WOOD_DUR,
  PUT_FLAME_DUR,
  RUB_STICKS_DUR,
  createFireLighterState,
  makeThreeLogStack,
  pickupSparkleAt,
  stepFireLighter,
  stepVillageLogRespawn,
  type FireLighterPhase,
  type FireLighterState,
  type VillageLogBundle,
} from "./npcLifeRules";

// NUM-248: spelled out (was ...HERO_LOOK) so this module never reads actors' HERO_LOOK while actors is still
// initialising (circular import crashed /charlab with "Cannot access 'HERO_LOOK' before initialization").
const FIRELIGHTER_LOOK: HumanLook = {
  boots: "#5a3a22",
  shirt: "#e8dcc4",
  mouth: "cat",
  brows: "neutral",
  eyes: "#4a2e18",
  eyeShape: "keen",
  nose: "hero",
  blush: "#e8a090",
  blushAmt: 0.06,
  hairStyle: "parted",
  tunic: "#5c6f48",
  sash: "#b87838",
  hair: "#4c3220",
  skin: "#e0aa84",
  pants: "#3c342c",
  kit: "vest",
};

const STACK_HOUSES: readonly { id: string; side: 1 | -1; zBias: number; yaw: number }[] = [
  { id: "home", side: 1, zBias: 0.16, yaw: 0.18 },
  { id: "cabin", side: -1, zBias: 0.18, yaw: -0.14 },
  { id: "oak0", side: 1, zBias: 0.15, yaw: 0.08 },
  { id: "oak1", side: -1, zBias: 0.15, yaw: -0.1 },
];

/**
 * One chopped-tree log (same bark, pale cut ends and 7-sided shape as the logs in a chopped tree's wood bundle),
 * lying along x. A village stack is three of these: two side by side and one on top, so about three logs.
 */
function makeSingleLogGeo() {
  const bark = new THREE.Color("#6a4526");
  const cut = new THREE.Color("#e1c690");
  const r = 0.085;
  const g = new THREE.CylinderGeometry(r, r * 1.04, BUNDLE_LEN, 7, 1);
  g.rotateZ(Math.PI / 2);
  const n = g.getAttribute("normal");
  const arr: number[] = [];
  for (let i = 0; i < n.count; i++) {
    const c = Math.abs(n.getX(i)) > 0.9 ? cut : bark;
    arr.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(arr, 3));
  g.deleteAttribute("uv");
  const out = g.index ? g.toNonIndexed() : g;
  out.computeBoundingSphere();
  return out;
}

function getDebugBag(): Record<string, unknown> {
  const w = window as unknown as { __npcLifeDebug?: Record<string, unknown> };
  if (!w.__npcLifeDebug) w.__npcLifeDebug = {};
  return w.__npcLifeDebug;
}

/** Small 4-point star geometry for the subtle occasional pickup sparkle (not the sword spark). */
function makeSparkleStarGeo() {
  const shape = new THREE.Shape();
  const outer = 0.065;
  const inner = 0.018;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

/**
 * Real stacks of 3 logs beside village houses (reusing the chopped-tree wood bundle geometry and F pickup),
 * subtle occasional pickup sparkles, and a villager who picks up logs, carries them to an unlit fire pit,
 * places them, rubs two sticks together until sparks and a little flame appear, and puts the flame in to light it.
 */
export function VillageFirewood() {
  const bundleGeo = useMemo(() => makeSingleLogGeo(), []);
  const bundleMat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const starGeo = useMemo(() => makeSparkleStarGeo(), []);
  const starMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#fff4c2",
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [],
  );

  // Build 3-log stacks neatly beside active Oakstead houses + unlit fire pit near home
  const { initialStacks, fireSpot } = useMemo(() => {
    const list: VillageLogBundle[] = [];
    let fx = 66;
    let fz = -298;
    for (const cfg of STACK_HOUSES) {
      const h = HOUSES.find((hh) => hh.id === cfg.id);
      if (!h) continue;
      const sz = houseSize(h);
      const sx = h.x + cfg.side * (sz.w * 0.5 + 1.15);
      const szPos = h.z + sz.d * cfg.zBias;
      list.push(...makeThreeLogStack("stack-" + cfg.id, sx, szPos, cfg.yaw));
      if (cfg.id === "home") {
        // Place the unlit fire pit in the open grass just out front-right of Posy's house
        fx = sx + 4.4;
        fz = szPos + 3.2;
      }
    }
    return { initialStacks: list, fireSpot: { x: fx, z: fz } };
  }, []);

  const bundlesRef = useRef<VillageLogBundle[]>(initialStacks);
  const lighterRef = useRef<FireLighterState>(
    createFireLighterState("life-firelighter-oak", fireSpot.x, fireSpot.z, fireSpot.x + 1.4, fireSpot.z + 1.2),
  );

  const stackMeshRef = useRef<THREE.InstancedMesh>(null);
  const sparkleMeshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const sparkleTint = useMemo(() => new THREE.Color(), []);

  // Villager & props refs
  const bodyG = useRef<THREE.Group>(null);
  const carryBundleG = useRef<THREE.Group>(null);
  const sticksG = useRef<THREE.Group>(null);
  const stickLRef = useRef<THREE.Mesh>(null);
  const stickRRef = useRef<THREE.Mesh>(null);
  const sparkGroupRef = useRef<THREE.Group>(null);
  const stickFlameRef = useRef<THREE.Mesh>(null);
  const gait = useRef(false);

  // Unlit -> lit fire pit refs
  const pitLogsRef = useRef<THREE.Group>(null);
  const pitFlame1Ref = useRef<THREE.Mesh>(null);
  const pitFlame2Ref = useRef<THREE.Mesh>(null);
  const pitLightRef = useRef<THREE.PointLight>(null);

  const fireY = heightAt(fireSpot.x, fireSpot.z);

  useEffect(() => {
    return () => {
      clearLifePose("life-firelighter-oak");
      bundleGeo.dispose();
      bundleMat.dispose();
      starGeo.dispose();
      starMat.dispose();
    };
  }, [bundleGeo, bundleMat, starGeo, starMat]);

  useFrame(({ clock, camera }, dtRaw) => {
    if (live.paused) return;
    const dt = Math.min(0.05, dtRaw);
    const t = clock.elapsedTime;
    const bundles = bundlesRef.current;
    const s = lighterRef.current;

    stepVillageLogRespawn(bundles, dt);
    stepFireLighter(s, bundles, dt);

    // 1. Hero F-key pickup on any available log bundle in the village stacks (same as TreeChopFx)
    let near: VillageLogBundle | null = null;
    let nearD = 1.65;
    if (!live.house) {
      for (const b of bundles) {
        if (b.taken) continue;
        const gy = heightAt(b.x, b.z) + b.yOff;
        const d = Math.hypot(live.x - b.x, live.z - b.z);
        if (d < nearD && Math.abs(live.y - gy) < 1.6) {
          nearD = d;
          near = b;
        }
      }
    }
    if (near && !live.talking && !live.nearNpc && !live.mounted && !live.climbing && !live.swim && !live.sit) {
      live.hint = "Wood Bundle · F";
      if (consumeTalk()) {
        near.taken = true;
        near.respawnT = 55;
        near.reservedBy = null;
        const st = useGame.getState();
        const had = st.wood ?? 0;
        st.addWood(1);
        if (had === 0) revealItem("wood", true);
        sfx.pick();
        live.grabT = GRAB_T;
      }
    }

    // 2. Render all visible stack bundles via InstancedMesh
    const im = stackMeshRef.current;
    if (im) {
      let count = 0;
      for (const b of bundles) {
        if (b.taken) continue;
        const gy = heightAt(b.x, b.z) + b.yOff;
        dummy.position.set(b.x, gy, b.z);
        dummy.rotation.set(0, b.yaw, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        im.setMatrixAt(count++, dummy.matrix);
      }
      im.count = count;
      im.instanceMatrix.needsUpdate = true;
    }

    // 3. Render subtle occasional pickup sparkles (2 small stars every ~3.2 s per stack)
    const sm = sparkleMeshRef.current;
    if (sm) {
      let sc = 0;
      for (let i = 0; i < bundles.length; i++) {
        const b = bundles[i]!;
        if (b.taken) continue;
        // Sparkle on the top bundle (or any remaining bundle) so each stack twinkles softly
        const glints = pickupSparkleAt(t, i * 1.13 + 0.5);
        const gy = heightAt(b.x, b.z) + b.yOff;
        for (const gl of glints) {
          if (!gl.active) continue;
          dummy.position.set(b.x + gl.ox, gy + gl.oy, b.z + gl.oz);
          dummy.quaternion.copy(camera.quaternion);
          dummy.rotateZ(t * 2.2 + i);
          // Fade in and out smoothly: the glint grows and its colour eases up from dark to full brightness.
          const fade = Math.max(0, Math.min(1, gl.alpha / 0.85));
          dummy.scale.setScalar(gl.scale * (0.35 + 0.65 * fade));
          dummy.updateMatrix();
          sm.setMatrixAt(sc, dummy.matrix);
          sm.setColorAt(sc, sparkleTint.setScalar(0.08 + 0.92 * fade));
          sc++;
        }
      }
      sm.count = sc;
      sm.instanceMatrix.needsUpdate = true;
      if (sm.instanceColor) sm.instanceColor.needsUpdate = true;
    }

    // 4. Update fire-lighting villager transform, pose & handheld props
    gait.current = s.speed > 0.2;
    if (s.phase === "carryToFire") {
      setLifePose(s.id, { kind: "carryWood", u: 1 });
    } else if (s.phase === "pickUp") {
      setLifePose(s.id, { kind: "crouchPlace", u: Math.min(1, s.phaseT / PICKUP_WOOD_DUR) });
    } else if (s.phase === "placeLogs") {
      setLifePose(s.id, { kind: "crouchPlace", u: Math.min(1, s.phaseT / PLACE_WOOD_DUR) });
    } else if (s.phase === "rubSticks") {
      setLifePose(s.id, { kind: "rubSticks", u: Math.min(1, s.phaseT / RUB_STICKS_DUR) });
    } else if (s.phase === "putFlameIn") {
      setLifePose(s.id, { kind: "placeFlame", u: Math.min(1, s.phaseT / PUT_FLAME_DUR) });
    } else {
      clearLifePose(s.id);
    }

    if (bodyG.current) {
      bodyG.current.position.set(s.x, heightAt(s.x, s.z), s.z);
      bodyG.current.rotation.set(0, s.yaw, 0);
    }
    live.npcPos[s.id] = { x: s.x, z: s.z, yaw: s.yaw };

    if (carryBundleG.current) {
      carryBundleG.current.visible = s.carryingWood;
      carryBundleG.current.position.set(0, 0.96, -0.34);
      carryBundleG.current.rotation.set(0.12, 0, 0);
    }

    const showSticks = s.phase === "rubSticks" || s.phase === "putFlameIn";
    if (sticksG.current) {
      sticksG.current.visible = showSticks;
      const pushZ = s.phase === "putFlameIn" ? -0.42 - Math.min(1, s.phaseT / PUT_FLAME_DUR) * 0.42 : -0.46;
      const pushY = s.phase === "putFlameIn" ? 0.46 - Math.min(1, s.phaseT / PUT_FLAME_DUR) * 0.24 : 0.56;
      sticksG.current.position.set(0, pushY, pushZ);
    }
    if (stickLRef.current && stickRRef.current && showSticks) {
      const rub = s.phase === "rubSticks" ? Math.sin(t * 24) * 0.09 : 0;
      stickLRef.current.position.set(-0.04, 0, rub);
      stickRRef.current.position.set(0.04, 0.03, -rub);
    }
    if (sparkGroupRef.current) {
      sparkGroupRef.current.visible = s.sparksActive;
      if (s.sparksActive) {
        sparkGroupRef.current.rotation.y = t * 14;
        const pulse = 0.7 + Math.abs(Math.sin(t * 28)) * 0.7;
        sparkGroupRef.current.scale.setScalar(pulse);
      }
    }
    if (stickFlameRef.current) {
      stickFlameRef.current.visible = s.stickFlame;
      if (s.stickFlame) {
        const fl = 0.85 + Math.sin(t * 22) * 0.22;
        stickFlameRef.current.scale.set(fl, fl * 1.35, fl);
      }
    }

    // 5. Update unlit -> lit fire pit visuals
    if (pitLogsRef.current) {
      pitLogsRef.current.visible = s.fireHasLogs || s.fireHeat > 0.02;
    }
    const h = s.fireHeat;
    if (pitFlame1Ref.current) {
      pitFlame1Ref.current.visible = h > 0.02;
      const f = h * (0.88 + Math.sin(t * 11) * 0.16);
      pitFlame1Ref.current.scale.set(f, h * (1.0 + Math.cos(t * 13) * 0.2), f);
    }
    if (pitFlame2Ref.current) {
      pitFlame2Ref.current.visible = h > 0.05;
      const f = h * (0.85 + Math.cos(t * 15) * 0.18);
      pitFlame2Ref.current.scale.set(f, h * (1.1 + Math.sin(t * 17) * 0.22), f);
    }
    if (pitLightRef.current) {
      pitLightRef.current.intensity = h * (2.6 + Math.sin(t * 12) * 0.35);
    }

    // 6. Debug hooks for screenshots & QA
    const dbg = getDebugBag();
    dbg.woodStacks = bundles.map((b) => ({
      id: b.id,
      stackId: b.stackId,
      x: b.x,
      y: heightAt(b.x, b.z) + b.yOff,
      z: b.z,
      taken: b.taken,
    }));
    dbg.fireLighter = {
      phase: s.phase,
      phaseT: s.phaseT,
      x: s.x,
      y: heightAt(s.x, s.z),
      z: s.z,
      fireX: s.fireX,
      fireY,
      fireZ: s.fireZ,
      carryingWood: s.carryingWood,
      fireHasLogs: s.fireHasLogs,
      sparksActive: s.sparksActive,
      stickFlame: s.stickFlame,
      fireLit: s.fireLit,
      fireHeat: s.fireHeat,
      setPhase: (p: FireLighterPhase, pt = 0) => {
        s.phase = p;
        s.phaseT = pt;
        if (p === "carryToFire") {
          s.carryingWood = true;
          s.fireHasLogs = false;
          s.fireLit = false;
          s.fireHeat = 0;
          s.x = s.fireX + 2.6;
          s.z = s.fireZ + 1.4;
          s.yaw = Math.atan2(-(s.fireX - s.x), -(s.fireZ - s.z));
        } else if (p === "rubSticks") {
          s.carryingWood = false;
          s.fireHasLogs = true;
          s.fireLit = false;
          s.fireHeat = 0;
          s.x = s.fireX + 1.05;
          s.z = s.fireZ + 0.65;
          s.yaw = Math.atan2(-(s.fireX - s.x), -(s.fireZ - s.z));
        } else if (p === "putFlameIn") {
          s.carryingWood = false;
          s.fireHasLogs = true;
          s.fireLit = pt >= PUT_FLAME_DUR * 0.65;
          s.fireHeat = s.fireLit ? 0.55 : 0;
          s.x = s.fireX + 1.05;
          s.z = s.fireZ + 0.65;
          s.yaw = Math.atan2(-(s.fireX - s.x), -(s.fireZ - s.z));
        } else if (p === "warmHands") {
          s.carryingWood = false;
          s.fireHasLogs = true;
          s.fireLit = true;
          s.fireHeat = 1;
          s.litTimeLeft = 20;
          s.x = s.fireX + 1.15;
          s.z = s.fireZ + 0.72;
          s.yaw = Math.atan2(-(s.fireX - s.x), -(s.fireZ - s.z));
        }
      },
    };
  });

  return (
    <group name="village-firewood-root">
      {/* Real 3-log stacks beside Oakstead houses (same geometry & F pickup as chopped trees) */}
      <instancedMesh
        ref={stackMeshRef}
        args={[bundleGeo, bundleMat, Math.max(12, initialStacks.length)]}
        frustumCulled={false}
        castShadow={false}
      />

      {/* Subtle occasional golden-white pickup sparkles */}
      <instancedMesh
        ref={sparkleMeshRef}
        args={[starGeo, starMat, Math.max(24, initialStacks.length * 2)]}
        frustumCulled={false}
      />

      {/* Unlit -> lit village fire pit */}
      <group position={[fireSpot.x, fireY, fireSpot.z]} name="unlit-village-firepit">
        {/* Ring of field stones */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62]}>
              <dodecahedronGeometry args={[0.17, 0]} />
              <meshStandardMaterial color={i % 2 === 0 ? "#7a746c" : "#645e56"} roughness={0.95} />
            </mesh>
          );
        })}
        {/* Ash / cold hearth bed */}
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.52, 12]} />
          <meshStandardMaterial color="#3c3732" roughness={0.98} />
        </mesh>
        {/* Logs placed into the pit by the villager */}
        <group ref={pitLogsRef} visible={false}>
          <mesh geometry={bundleGeo} material={bundleMat} position={[0, 0.04, 0]} rotation={[0, 0.4, 0]} />
          <mesh position={[0, 0.14, 0]} rotation={[0.15, 1.35, Math.PI / 2]}>
            <cylinderGeometry args={[0.075, 0.085, 0.85, 7]} />
            <meshStandardMaterial color="#5c3a1e" roughness={0.92} />
          </mesh>
        </group>
        {/* Flames when caught */}
        <mesh ref={pitFlame1Ref} position={[0, 0.42, 0]} visible={false}>
          <coneGeometry args={[0.28, 0.72, 7]} />
          <meshBasicMaterial color="#ff721c" />
        </mesh>
        <mesh ref={pitFlame2Ref} position={[0.04, 0.36, -0.03]} visible={false}>
          <coneGeometry args={[0.17, 0.5, 6]} />
          <meshBasicMaterial color="#ffe055" />
        </mesh>
        <pointLight ref={pitLightRef} position={[0, 0.75, 0]} color="#ff9236" intensity={0} distance={10} decay={2} />
      </group>

      {/* Villager who fetches firewood, rubs sticks to make sparks + little flame, and lights the fire */}
      <group ref={bodyG} position={[fireSpot.x + 1.4, fireY, fireSpot.z + 1.2]} name="npc-firelighter-oak">
        <Humanoid look={FIRELIGHTER_LOOK} gait={gait} moodId="life-firelighter-oak" />

        {/* Carried wood bundle cradled in front of chest */}
        <group ref={carryBundleG} visible={false}>
          <mesh geometry={bundleGeo} material={bundleMat} rotation={[0, Math.PI / 2, 0]} />
        </group>

        {/* Two rubbing sticks + sparks + little flame */}
        <group ref={sticksG} visible={false}>
          <mesh ref={stickLRef} rotation={[Math.PI / 2, 0.25, 0.2]}>
            <cylinderGeometry args={[0.018, 0.02, 0.38, 6]} />
            <meshStandardMaterial color="#6e4a2a" roughness={0.9} />
          </mesh>
          <mesh ref={stickRRef} rotation={[Math.PI / 2, -0.25, -0.2]}>
            <cylinderGeometry args={[0.018, 0.02, 0.38, 6]} />
            <meshStandardMaterial color="#7d5632" roughness={0.9} />
          </mesh>
          {/* Bright friction sparks */}
          <group ref={sparkGroupRef} position={[0, 0.04, 0]} visible={false}>
            {[0, 1, 2, 3, 4].map((i) => {
              const a = (i / 5) * Math.PI * 2;
              return (
                <mesh key={i} position={[Math.cos(a) * 0.09, 0.03 + (i % 2) * 0.06, Math.sin(a) * 0.09]}>
                  <octahedronGeometry args={[0.022, 0]} />
                  <meshBasicMaterial color={i % 2 === 0 ? "#fff6a8" : "#ff9b24"} />
                </mesh>
              );
            })}
          </group>
          {/* Little flame on the stick tip */}
          <mesh ref={stickFlameRef} position={[0, 0.08, -0.08]} visible={false}>
            <coneGeometry args={[0.055, 0.16, 6]} />
            <meshBasicMaterial color="#ff9d22" />
          </mesh>
        </group>
      </group>
    </group>
  );
}
