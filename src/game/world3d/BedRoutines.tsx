import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sfx } from "../audio";
import { NPCS } from "../dialogue";
import { Humanoid } from "./actors";
import { COTTAGE_MATTRESS_TOP, createRestContact, registerRestContact, resolveRestContact } from "./people/restContact";
import { heightAt } from "./field";
import { live, gameClock } from "./live";
import { roomFlip } from "./roomFinds";
import {
  bedBlanketState,
  bedModeForHour,
  DEFAULT_BLANKET,
  OAK_HOUSE_VILLAGERS,
  resetHouseBlanket,
  setHouseBlanket,
  softBlanketVertex,
  stepHeroBedEnter,
  stepVillagerBedtime,
  stepVillagerWakeup,
  type BedMode,
  type BlanketPose,
} from "./bedRoutine";

const SEG_U = 18;
const SEG_V = 12;

/**
 * Real soft, deformable cloth blanket (NUM-134).
 * Drapes over the mattress edges, mounds softly over a tucked-in sleeper, ripples when kicked,
 * and folds/slides toward the foot when pushed away.
 */
export function SoftBlanket({
  houseId,
  length,
  width,
  color,
  trimColor = "#f2ead8",
  position = [0, 0, 0],
  rotationY = 0,
  pillowSide = -1,
  staticPose,
}: {
  houseId?: string;
  length: number;
  width: number;
  color: string;
  trimColor?: string;
  position?: [number, number, number];
  rotationY?: number;
  /** -1 = pillow at -length/2 (default), +1 = pillow at +length/2 */
  pillowSide?: -1 | 1;
  staticPose?: BlanketPose;
}) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(length, width, SEG_U, SEG_V);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [length, width]);

  const cuffGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.24, width * 0.99, 3, SEG_V);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [width]);

  useEffect(() => {
    return () => {
      geo.dispose();
      cuffGeo.dispose();
    };
  }, [geo, cuffGeo]);

  const lastKey = useRef("");

  const applyPose = (pose: BlanketPose) => {
    const key = [
      pose.pull.toFixed(3),
      pose.tuck.toFixed(3),
      pose.kickAmt.toFixed(3),
      pose.kickPhase.toFixed(2),
      pose.breath.toFixed(2),
    ].join(":");
    if (key === lastKey.current) return;
    lastKey.current = key;

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const halfL = length * 0.5;
    const halfW = width * 0.5;
    const cols = SEG_U + 1;
    const rows = SEG_V + 1;

    for (let r = 0; r < rows; r++) {
      const v = (r / SEG_V) * 2 - 1;
      const z = v * halfW;
      for (let c = 0; c < cols; c++) {
        const u = c / SEG_U;
        const { y, uMapped } = softBlanketVertex(u, v, pose);
        const xLocal = pillowSide < 0 ? -halfL + uMapped * length : halfL - uMapped * length;
        const idx = r * cols + c;
        pos.setXYZ(idx, xLocal, y, z);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    const cPos = cuffGeo.attributes.position as THREE.BufferAttribute;
    const cCols = 4;
    for (let r = 0; r < rows; r++) {
      const v = (r / SEG_V) * 2 - 1;
      const z = v * halfW * 0.99;
      for (let c = 0; c < cCols; c++) {
        const uCuff = (c / 3) * 0.08;
        const { y, uMapped } = softBlanketVertex(uCuff, v, pose);
        const xLocal = pillowSide < 0 ? -halfL + uMapped * length : halfL - uMapped * length;
        const idx = r * cCols + c;
        cPos.setXYZ(idx, xLocal, y + 0.014, z);
      }
    }
    cPos.needsUpdate = true;
    cuffGeo.computeVertexNormals();
  };

  useMemo(() => {
    const pose = staticPose ?? (houseId ? bedBlanketState[houseId] : undefined) ?? DEFAULT_BLANKET;
    applyPose(pose);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo, cuffGeo]);

  useFrame(() => {
    const pose = staticPose ?? (houseId ? bedBlanketState[houseId] : undefined) ?? DEFAULT_BLANKET;
    applyPose(pose);
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.92} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={cuffGeo} castShadow receiveShadow>
        <meshStandardMaterial color={trimColor} roughness={0.9} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/**
 * Draws the Oakstead cottage's villager indoors during evening bedtime, night sleep, and morning wake-up (NUM-134).
 * Applies bed poses in priority-2 useFrame so they layer cleanly after Humanoid's own animation.
 */
export function IndoorBedVillager({ hut }: { hut: { id: string; x: number; z: number } }) {
  const isOak = hut.id in OAK_HOUSE_VILLAGERS;
  const npc = useMemo(() => (isOak ? NPCS.find((n) => n.id === hut.id) : undefined), [isOak, hut.id]);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const sleepRef = useRef(false);
  const gaitRef = useRef(false);
  const resting = useMemo(() => createRestContact("bed", rootRef), []);
  useLayoutEffect(() => {
    if (!isOak || !npc) return;
    return registerRestContact(npc.id, resting);
  }, [isOak, npc, resting]);

  const stateRef = useRef<{
    mode: BedMode;
    t: number;
    cues: Set<string>;
    override: BedMode | null;
  }>({
    mode: "day",
    t: 0,
    cues: new Set(),
    override: null,
  });

  useEffect(() => {
    return () => {
      resetHouseBlanket(hut.id);
    };
  }, [hut.id]);

  useEffect(() => {
    if (!isOak || typeof window === "undefined") return;
    const w = window as unknown as {
      __bedRoutine?: {
        houseId: string;
        trigger: (mode: BedMode | null, t?: number) => void;
        state: () => { mode: BedMode; t: number; blanket: BlanketPose };
      };
    };
    w.__bedRoutine = {
      houseId: hut.id,
      trigger: (mode, t = 0) => {
        stateRef.current.override = mode;
        stateRef.current.mode = mode ?? bedModeForHour(gameClock().t);
        stateRef.current.t = t;
        stateRef.current.cues.clear();
      },
      state: () => ({
        mode: stateRef.current.mode,
        t: stateRef.current.t,
        blanket: bedBlanketState[hut.id] ?? DEFAULT_BLANKET,
      }),
    };
    return () => {
      if (w.__bedRoutine?.houseId === hut.id) delete w.__bedRoutine;
    };
  }, [hut.id, isOak]);

  useFrame((_st, rawDt) => {
    if (!isOak || !npc || !rootRef.current || !bodyRef.current) return;
    const dt = Math.min(rawDt, 0.05);
    const here = live.house === hut.id;
    if (!here) return;

    if (live.bedLie || live.sleepPhase !== "") {
      rootRef.current.visible = false;
      resting.active = false;
      resolveRestContact(resting);
      return;
    }

    const st = stateRef.current;
    const hourMode = st.override ?? bedModeForHour(gameClock().t);
    if (hourMode !== st.mode) {
      if (!(st.mode === "wakeup" && hourMode === "day" && st.t < 10)) {
        st.mode = hourMode;
        st.t = 0;
        st.cues.clear();
      }
    }

    if (st.mode === "day") {
      rootRef.current.visible = false;
      resetHouseBlanket(hut.id);
      resting.active = false;
      resolveRestContact(resting);
      return;
    }

    rootRef.current.visible = true;
    st.t += dt;

    const fl = roomFlip(hut.id);
    const floorY = heightAt(hut.x, hut.z);
    const bedCenterX = hut.x + fl * (-5.35 + 4.5 * 0.48);
    const bedCenterZ = hut.z + (-5.12 + 2.28 * 0.5);
    const mattressTopY = floorY + COTTAGE_MATTRESS_TOP;

    const sideX = hut.x + fl * (-5.35 + 4.5 * 0.46);
    const sideZ = hut.z + (-5.12 + 2.28 + 0.58);
    const roomX = hut.x + fl * -0.6;
    const roomZ = hut.z + -0.8;

    const fireCue = (key: string, fn: () => void) => {
      if (!st.cues.has(key)) {
        st.cues.add(key);
        fn();
      }
    };

    let pose;
    if (st.mode === "bedtime") {
      pose = stepVillagerBedtime(st.t);
      if (st.t >= 1.32) fireCue("jumpIn", () => sfx.bedJumpIn());
      if (st.t >= 2.15) fireCue("blanket", () => sfx.bedBlanket(0.95));
    } else if (st.mode === "wakeup") {
      pose = stepVillagerWakeup(st.t);
      if (st.t >= 0.15) fireCue("yawn", () => sfx.bedYawn(npc.kid ? 1.18 : 0.96));
      if (st.t >= 1.85) fireCue("blanket1", () => sfx.bedBlanket(1.02));
      if (st.t >= 2.85) fireCue("blanket2", () => sfx.bedBlanket(0.94));
      if (st.t >= 4.02) fireCue("jumpOut", () => sfx.bedJumpOut());
    } else {
      pose = {
        phase: "sleep" as const,
        bedLerp: 1,
        hopY: 0,
        lieTilt: 1,
        leanFwd: 0,
        armRaise: 0,
        legKickL: 0,
        legKickR: 0,
        headPitch: 0,
        walking: false,
        sleeping: true,
        blanket: { pull: 0.96, tuck: 1, kickAmt: 0, kickPhase: 0, breath: st.t * 1.5 },
        done: true,
      };
    }

    sleepRef.current = pose.sleeping;
    gaitRef.current = pose.walking;
    setHouseBlanket(hut.id, pose.blanket);

    let wx = sideX + (bedCenterX - sideX) * pose.bedLerp;
    let wz = sideZ + (bedCenterZ - sideZ) * pose.bedLerp;
    let wy = floorY + (mattressTopY - floorY) * pose.bedLerp + pose.hopY;
    let yaw = Math.PI;

    if (st.mode === "bedtime" && pose.phase === "walk") {
      const u = Math.min(1, st.t / 0.85);
      wx = roomX + (sideX - roomX) * u;
      wz = roomZ + (sideZ - roomZ) * u;
      wy = floorY;
      yaw = Math.atan2(sideX - roomX, sideZ - roomZ);
    } else if (st.mode === "wakeup" && pose.phase === "startDay") {
      const u = Math.max(0, Math.min(1, (st.t - 5.35) / 1.2));
      wx = sideX + (roomX - sideX) * u;
      wz = sideZ + (roomZ - sideZ) * u;
      wy = floorY;
      yaw = u > 0.01 ? Math.atan2(roomX - sideX, roomZ - sideZ) : 0;
    } else if (pose.lieTilt > 0.01) {
      const lieYaw = fl > 0 ? Math.PI / 2 : -Math.PI / 2;
      yaw = Math.PI + (lieYaw - Math.PI) * pose.lieTilt;
    }

    rootRef.current.position.set(wx, wy, wz);
    rootRef.current.rotation.set(0, yaw, 0);

    const body = bodyRef.current;
    body.rotation.set(pose.leanFwd - pose.lieTilt * (Math.PI * 0.48), 0, 0);
    body.position.set(0, pose.lieTilt * 0.14, pose.lieTilt * 0.35);
    resting.u = pose.lieTilt;
    resting.active = pose.lieTilt > 0.01;
    resting.hop = pose.hopY;
    resting.surfaceY = wy - pose.hopY;
    resting.yaw = yaw;
    resting.shiftZ = pose.lieTilt * 0.35;
    resting.kickL = pose.legKickL;
    resting.kickR = pose.legKickR;
    resolveRestContact(resting);

    const legL = body.getObjectByName("npcLegL");
    const legR = body.getObjectByName("npcLegR");
    if (legL && (Math.abs(pose.legKickL) > 0.001 || pose.lieTilt > 0.5)) {
      legL.rotation.x = pose.legKickL;
    }
    if (legR && (Math.abs(pose.legKickR) > 0.001 || pose.lieTilt > 0.5)) {
      legR.rotation.x = pose.legKickR;
    }
  }, 2);

  if (!isOak || !npc || !npc.look) return null;

  return (
    <group ref={rootRef} name={"bed-villager-" + hut.id} visible={false}>
      <group ref={bodyRef}>
        <Humanoid look={npc.look} kid={npc.kid} sleep={sleepRef} gait={gaitRef} moodId={npc.id} />
      </group>
    </group>
  );
}

/**
 * Animates the hero's get-into-bed routine (hands on bed -> jump in -> pull soft blanket up)
 * BEFORE the screen fades to black (NUM-134). Runs at useFrame priority 2.
 */
export function HeroBedAnimator({
  getBedTarget,
}: {
  getBedTarget: (houseId: string) => {
    floorY: number;
    mattressY: number;
    sideX: number;
    sideZ: number;
    bedX: number;
    bedZ: number;
    lieYaw: number;
    faceBedYaw: number;
  } | null;
}) {
  const cues = useRef(new Set<string>());
  const activeHouse = useRef<string | null>(null);
  const savedTorsoRotX = useRef<number | null>(null);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const houseId = live.house;
    const entering = live.sleepPhase === "enter";
    const sleeping = entering || live.sleepPhase === "out" || live.sleepPhase === "hold" || live.sleepPhase === "in";

    if (!sleeping || !houseId) {
      if (activeHouse.current) {
        resetHouseBlanket(activeHouse.current);
        activeHouse.current = null;
        cues.current.clear();
      }
      if (savedTorsoRotX.current !== null) {
        const torso = state.scene.getObjectByName("heroTorso");
        if (torso?.parent) {
          torso.parent.rotation.x = 0;
          torso.parent.position.y = 0;
        }
        savedTorsoRotX.current = null;
      }
      return;
    }

    const target = getBedTarget(houseId);
    if (!target) {
      if (entering) live.sleepPhase = "out";
      return;
    }

    if (activeHouse.current !== houseId) {
      activeHouse.current = houseId;
      cues.current.clear();
    }

    if (entering) {
      live.bedT += dt;
    }

    const pose = stepHeroBedEnter(entering ? live.bedT : 3.0);

    if (entering) {
      if (live.bedT >= 0.48 && !cues.current.has("jumpIn")) {
        cues.current.add("jumpIn");
        sfx.bedJumpIn();
      }
      if (live.bedT >= 1.28 && !cues.current.has("blanket")) {
        cues.current.add("blanket");
        sfx.bedBlanket(1.0);
      }
      if (pose.done) {
        live.sleepPhase = "out";
      }
    }

    setHouseBlanket(houseId, pose.blanket);

    live.x = target.sideX + (target.bedX - target.sideX) * pose.bedLerp;
    live.z = target.sideZ + (target.bedZ - target.sideZ) * pose.bedLerp;
    live.y = target.floorY + (target.mattressY - target.floorY) * pose.bedLerp + pose.hopY;
    live.yaw = target.faceBedYaw + (target.lieYaw - target.faceBedYaw) * pose.lieTilt;
    live.speed = 0;

    const torso = state.scene.getObjectByName("heroTorso");
    if (torso?.parent) {
      const rig = torso.parent;
      savedTorsoRotX.current = 0;
      rig.rotation.x = pose.leanFwd - pose.lieTilt * (Math.PI * 0.48);
      rig.position.y = pose.lieTilt * 0.14;
      if (Math.abs(pose.legKickL) > 0.001) {
        for (const ch of rig.children) {
          if (ch !== torso && Math.abs(ch.position.x) > 0.08 && ch.position.y > 0.3 && ch.position.y < 0.72) {
            ch.rotation.x = ch.position.x < 0 ? pose.legKickL : pose.legKickR;
          }
        }
      }
    }
  }, 2);

  return null;
}
