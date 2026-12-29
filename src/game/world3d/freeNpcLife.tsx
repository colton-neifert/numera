/**
 * Free-living villagers across Numeria's meadow, Oakstead, ponds, South Beach, and cottage interiors.
 *
 * Implements Kal's requests:
 * - Villagers mounting, riding, and unmounting stylized horses smoothly (no snapping)
 * - Traveling to the pond and South Beach & swimming smoothly with water ripples
 * - Kids playing a real game of Tag (chasing, dodging, tagging, swapping "it")
 * - Going through real swinging cottage doors & moving around inside buildings
 * - Cooking at a Stone Brick Pizza Oven (both outdoors in Oakstead and inside cottages)
 * - Lying comfortably by a campfire with their legs visibly crossed (smooth kneel -> recline -> rise)
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Flame, HERO_LOOK, Humanoid, type HumanLook } from "./actors";
import { heightAt, POND, pondSurfaceY } from "./field";
import { SEA_Y } from "./island/islandShape";
import { live } from "./live";
import { stepLifeOrder, villagerReload } from "./villagerReact";
import { standingInWater } from "./field";
import { npcSolidAt } from "./npcSolid";
import { openNpcDoor } from "./villageNight";
import { HOUSES, doorInWalk, doorOutSpot } from "./house";
import { setLifePose, clearLifePose } from "./npcLifePose";
import { createRestContact, registerRestContact, resolveRestContact, setRestGround } from "./people/restContact";
import { consumeTalk } from "../input";
import { sfx } from "../audio";
import { useGame } from "../store";
import { VillageFirewood } from "./villageFirewood";
import {
  DISMOUNT_DUR,
  MOUNT_DUR,
  clamp01,
  PIZZA_TALK_RADIUS,
  cookStageAt,
  createPizzaPatienceState,
  stepPizzaPatience,
  talkToPizzaCook,
  createDoorVisitorState,
  createLoungerState,
  createRiderState,
  createSwimmerState,
  createTagGame,
  dismountCurve,
  mountCurve,
  stepDoorVisitorState,
  stepLoungerState,
  stepRiderState,
  stepSwimmerState,
  stepTagGame,
  type DoorVisitorState,
  type LoungerState,
  type RiderState,
  type SwimmerState,
  type TagState,
} from "./npcLifeRules";

export function PizzaOven({
  position,
  rotationY = 0,
  peelRef,
  pizzaInOvenRef,
  scale = 1,
}: {
  position: [number, number, number];
  rotationY?: number;
  peelRef?: React.RefObject<THREE.Group | null>;
  pizzaInOvenRef?: React.RefObject<THREE.Group | null>;
  scale?: number;
}) {
  const smokeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const emberRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (emberRef.current) {
      emberRef.current.color.setHSL(0.06 + Math.sin(t * 5.3) * 0.015, 0.95, 0.52 + Math.sin(t * 7.1) * 0.08);
    }
    for (let i = 0; i < 3; i++) {
      const m = smokeRefs.current[i];
      if (!m) continue;
      const u = (t * 0.45 + i * 0.33) % 1;
      m.position.set(Math.sin(t * 1.4 + i) * 0.12 * u, 2.35 + u * 1.15, -0.35 + Math.cos(t * 1.1 + i) * 0.08 * u);
      const s = 0.12 + u * 0.24;
      m.scale.setScalar(s);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - u) * 0.38;
    }
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale} name="pizza-oven">
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.9, 1.45]} />
        <meshLambertMaterial color="#8c8276" />
      </mesh>
      <mesh position={[0, 0.26, 0.42]}>
        <boxGeometry args={[0.92, 0.46, 0.65]} />
        <meshLambertMaterial color="#2a2018" />
      </mesh>
      {[-0.24, 0, 0.24].map((lx, i) => (
        <mesh key={i} position={[lx, 0.14, 0.55]} rotation={[Math.PI / 2, 0, 0.12 * (i - 1)]}>
          <cylinderGeometry args={[0.07, 0.07, 0.48, 6]} />
          <meshLambertMaterial color="#6e4a2c" />
        </mesh>
      ))}
      <mesh position={[0, 0.94, 0.08]} castShadow receiveShadow>
        <boxGeometry args={[1.82, 0.12, 1.66]} />
        <meshLambertMaterial color="#b4a694" />
      </mesh>
      <mesh position={[0, 1.0, -0.05]} castShadow receiveShadow>
        <sphereGeometry args={[0.78, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshLambertMaterial color="#b85a3a" />
      </mesh>
      <mesh position={[0, 1.24, 0.58]} castShadow>
        <boxGeometry args={[0.78, 0.52, 0.34]} />
        <meshLambertMaterial color="#9e482c" />
      </mesh>
      <mesh position={[0, 1.18, 0.72]}>
        <boxGeometry args={[0.48, 0.36, 0.1]} />
        <meshBasicMaterial ref={emberRef} color="#ff7a22" />
      </mesh>
      <group position={[0, 1.04, 0.52]}>
        <Flame scale={0.42} light={false} floor={false} />
      </group>
      <mesh position={[0, 1.92, -0.35]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.85, 7]} />
        <meshLambertMaterial color="#8a422b" />
      </mesh>
      <mesh position={[0, 2.34, -0.35]}>
        <cylinderGeometry args={[0.21, 0.17, 0.09, 7]} />
        <meshLambertMaterial color="#6e3622" />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => { smokeRefs.current[i] = el; }} position={[0, 2.5, -0.35]}>
          <sphereGeometry args={[1, 6, 5]} />
          <meshBasicMaterial color="#efeae2" transparent opacity={0.28} depthWrite={false} />
        </mesh>
      ))}
      <group position={[1.28, 0, 0.15]}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.82, 0.08, 0.96]} />
          <meshLambertMaterial color="#a67446" />
        </mesh>
        {[[-0.34, -0.38], [0.34, -0.38], [-0.34, 0.38], [0.34, 0.38]].map(([lx, lz], i) => (
          <mesh key={i} position={[lx!, 0.22, lz!]} castShadow>
            <boxGeometry args={[0.08, 0.44, 0.08]} />
            <meshLambertMaterial color="#7d5430" />
          </mesh>
        ))}
        <mesh position={[0, 0.51, 0.06]}>
          <cylinderGeometry args={[0.22, 0.23, 0.035, 10]} />
          <meshLambertMaterial color="#f2dfc0" />
        </mesh>
        <mesh position={[-0.22, 0.53, -0.26]}>
          <cylinderGeometry args={[0.11, 0.08, 0.09, 8]} />
          <meshLambertMaterial color="#c83828" />
        </mesh>
      </group>
      <group ref={peelRef} position={[0.15, 1.04, 1.15]}>
        <mesh position={[0, 0, 0.55]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.028, 0.95, 6]} />
          <meshLambertMaterial color="#b8844c" />
        </mesh>
        <mesh position={[0, 0, 0]} castShadow>
          <boxGeometry args={[0.42, 0.025, 0.44]} />
          <meshLambertMaterial color="#c9965c" />
        </mesh>
        <group ref={pizzaInOvenRef} position={[0, 0.025, 0]}>
          <mesh>
            <cylinderGeometry args={[0.18, 0.19, 0.03, 12]} />
            <meshLambertMaterial color="#d8923a" />
          </mesh>
          <mesh position={[0, 0.018, 0]}>
            <cylinderGeometry args={[0.15, 0.15, 0.012, 12]} />
            <meshLambertMaterial color="#f5cf58" />
          </mesh>
          {[[-0.06, -0.05], [0.07, -0.04], [-0.02, 0.07], [0.06, 0.06], [-0.08, 0.03]].map(([px, pz], i) => (
            <mesh key={i} position={[px!, 0.028, pz!]}>
              <cylinderGeometry args={[0.028, 0.028, 0.01, 7]} />
              <meshLambertMaterial color="#b82e20" />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

function LifeHorse({
  coat = "#8a522c",
  mane = "#3a2214",
  saddle = "#5a321c",
  speedRef,
}: {
  coat?: string;
  mane?: string;
  saddle?: string;
  speedRef: React.RefObject<number>;
}) {
  const legs = useRef<(THREE.Group | null)[]>([]);
  const neck = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const phase = useRef(0);

  useFrame(({ clock }, dt) => {
    const sp = speedRef.current ?? 0;
    const t = clock.elapsedTime;
    if (sp > 0.15) phase.current += dt * (4.5 + sp * 1.4);
    const p = phase.current;
    const amp = Math.min(0.68, sp * 0.16);
    const offsets = [0, Math.PI, Math.PI * 0.85, Math.PI * 1.85];
    for (let i = 0; i < 4; i++) {
      const g = legs.current[i];
      if (!g) continue;
      g.rotation.x = sp > 0.15 ? Math.sin(p + offsets[i]!) * amp : 0;
    }
    if (neck.current) {
      neck.current.rotation.x = sp > 0.15 ? Math.sin(p * 2) * 0.07 : Math.sin(t * 0.9) * 0.06 - 0.08;
    }
    if (tail.current) {
      tail.current.rotation.z = Math.sin(t * 2.4 + sp) * 0.18;
      tail.current.rotation.x = 0.25 + Math.min(0.35, sp * 0.08);
    }
  });

  const legCoords: [number, number, number][] = [
    [-0.24, 0.82, -0.52],
    [0.24, 0.82, -0.52],
    [-0.24, 0.82, 0.56],
    [0.24, 0.82, 0.56],
  ];

  return (
    <group name="life-horse">
      <mesh position={[0, 1.08, 0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.36, 0.88, 6, 10]} />
        <meshLambertMaterial color={coat} />
      </mesh>
      <mesh position={[0, 1.38, 0.02]} castShadow>
        <boxGeometry args={[0.64, 0.12, 0.56]} />
        <meshLambertMaterial color="#c44834" />
      </mesh>
      <mesh position={[0, 1.45, 0.04]} castShadow>
        <boxGeometry args={[0.52, 0.11, 0.44]} />
        <meshLambertMaterial color={saddle} />
      </mesh>
      <group ref={neck} position={[0, 1.24, -0.58]}>
        <mesh position={[0, 0.32, -0.18]} rotation={[0.48, 0, 0]} castShadow>
          <capsuleGeometry args={[0.17, 0.46, 5, 8]} />
          <meshLambertMaterial color={coat} />
        </mesh>
        <mesh position={[0, 0.44, -0.04]} rotation={[0.48, 0, 0]}>
          <boxGeometry args={[0.09, 0.46, 0.14]} />
          <meshLambertMaterial color={mane} />
        </mesh>
        <mesh position={[0, 0.62, -0.44]} rotation={[0.68, 0, 0]} castShadow>
          <boxGeometry args={[0.25, 0.24, 0.52]} />
          <meshLambertMaterial color={coat} />
        </mesh>
        <mesh position={[0, 0.56, -0.58]} rotation={[0.68, 0, 0]}>
          <boxGeometry args={[0.27, 0.05, 0.06]} />
          <meshLambertMaterial color={saddle} />
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={"e" + sd} position={[sd * 0.08, 0.82, -0.34]} rotation={[-0.2, 0, sd * 0.18]}>
            <coneGeometry args={[0.045, 0.17, 6]} />
            <meshLambertMaterial color={coat} />
          </mesh>
        ))}
        {[-1, 1].map((sd) => (
          <mesh key={"eye" + sd} position={[sd * 0.125, 0.68, -0.44]}>
            <sphereGeometry args={[0.032, 6, 5]} />
            <meshLambertMaterial color="#1a1410" />
          </mesh>
        ))}
      </group>
      <group ref={tail} position={[0, 1.24, 0.72]}>
        <mesh position={[0, -0.28, 0.08]} rotation={[0.2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.065, 0.46, 5, 6]} />
          <meshLambertMaterial color={mane} />
        </mesh>
      </group>
      {legCoords.map(([lx, ly, lz], i) => (
        <group key={i} ref={(el) => { legs.current[i] = el; }} position={[lx, ly, lz]}>
          <mesh position={[0, -0.38, 0]} castShadow>
            <cylinderGeometry args={[0.085, 0.068, 0.74, 7]} />
            <meshLambertMaterial color={coat} />
          </mesh>
          <mesh position={[0, -0.77, 0]}>
            <cylinderGeometry args={[0.072, 0.084, 0.1, 7]} />
            <meshLambertMaterial color="#2a2018" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function CozyFirePit({ x, z }: { x: number; z: number }) {
  const y = heightAt(x, z);
  return (
    <group position={[x, y, z]} name="cozy-fire-pit">
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62]} castShadow receiveShadow>
            <dodecahedronGeometry args={[0.17, 0]} />
            <meshLambertMaterial color={i % 2 ? "#7a746c" : "#8d867c"} />
          </mesh>
        );
      })}
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.52, 10]} />
        <meshLambertMaterial color="#2e221a" />
      </mesh>
      {[0, 0.9, 1.8].map((a, i) => (
        <mesh key={i} position={[0, 0.14, 0]} rotation={[0.28, a, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.065, 0.07, 0.78, 6]} />
          <meshLambertMaterial color="#5c3a20" />
        </mesh>
      ))}
      <Flame scale={1.15} light={true} floor={true} />
    </group>
  );
}

const tagTexCache = new Map<string, { tex: THREE.CanvasTexture; aspect: number }>();
function makeWordTex(text: string, color = "#fff6dc") {
  const key = color + "|" + text;
  const hit = tagTexCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  ctx.font = '800 44px "Trebuchet MS", "Segoe UI", sans-serif';
  const w = Math.ceil(ctx.measureText(text).width) + 24;
  const h = 64;
  c.width = w;
  c.height = h;
  ctx.font = '800 44px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#2b1d12";
  ctx.strokeText(text, w / 2, h / 2);
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const out = { tex, aspect: w / h };
  tagTexCache.set(key, out);
  return out;
}

function HorseRiderActor({
  id,
  look,
  route,
  coat,
  mane,
  visitOffset,
  debugKey,
}: {
  id: string;
  look: HumanLook;
  route: readonly { x: number; z: number }[];
  coat: string;
  mane: string;
  visitOffset: { dx: number; dz: number };
  debugKey: string;
}) {
  const stateRef = useRef<RiderState>(createRiderState(route, visitOffset));
  const horseG = useRef<THREE.Group>(null);
  const riderG = useRef<THREE.Group>(null);
  const horseSp = useRef(0);
  const gait = useRef(false);

  useEffect(() => () => clearLifePose(id), [id]);

  useFrame((_, dt) => {
    const s = stateRef.current;
    stepRiderState(s, dt);
    horseSp.current = s.horseSpeed;

    const hy = heightAt(s.horseX, s.horseZ);
    if (horseG.current) {
      horseG.current.position.set(s.horseX, hy, s.horseZ);
      horseG.current.rotation.y = s.horseYaw;
    }

    let liftY = 0;
    if (s.phase === "mounting") {
      const u = clamp01(s.phaseT / MOUNT_DUR);
      liftY = mountCurve(u).heightOffset;
      gait.current = false;
      setLifePose(id, { kind: "mount", u });
    } else if (s.phase === "riding") {
      liftY = 1.06;
      gait.current = false;
      setLifePose(id, { kind: "ride", u: 1, speed: s.horseSpeed });
    } else if (s.phase === "dismounting") {
      const u = clamp01(s.phaseT / DISMOUNT_DUR);
      liftY = dismountCurve(u).heightOffset;
      gait.current = false;
      setLifePose(id, { kind: "dismount", u });
    } else {
      gait.current = s.phase === "walkToHorse" || (s.phase === "visiting" && s.phaseT < 4.5);
      setLifePose(id, null);
    }

    const ry = s.phase === "riding" || s.phase === "mounting" || s.phase === "dismounting" ? hy + liftY : heightAt(s.riderX, s.riderZ);
    if (riderG.current) {
      riderG.current.position.set(s.riderX, ry, s.riderZ);
      riderG.current.rotation.y = s.riderYaw;
    }

    live.npcPos[id] = { x: s.riderX, z: s.riderZ, yaw: s.riderYaw };
    const dbg = getDebugBag();
    dbg[debugKey] = {
      phase: s.phase,
      phaseT: s.phaseT,
      horseX: s.horseX,
      horseZ: s.horseZ,
      riderX: s.riderX,
      riderZ: s.riderZ,
      setPhase: (p: RiderState["phase"], t = 0) => {
        s.phase = p;
        s.phaseT = t;
      },
    };
  });

  return (
    <group name={"rider-" + id}>
      <group ref={horseG} position={[route[0]!.x, heightAt(route[0]!.x, route[0]!.z), route[0]!.z]}>
        <LifeHorse coat={coat} mane={mane} speedRef={horseSp} />
      </group>
      <group ref={riderG} position={[route[0]!.x + visitOffset.dx, heightAt(route[0]!.x, route[0]!.z), route[0]!.z + visitOffset.dz]}>
        <Humanoid look={look} gait={gait} moodId={id} />
      </group>
    </group>
  );
}

function SwimmerActor({
  id,
  look,
  shoreX,
  shoreZ,
  waterX,
  waterZ,
  swimRadius,
  waterYFn,
  debugKey,
}: {
  id: string;
  look: HumanLook;
  shoreX: number;
  shoreZ: number;
  waterX: number;
  waterZ: number;
  swimRadius: number;
  waterYFn: () => number;
  debugKey: string;
}) {
  const stateRef = useRef<SwimmerState>(createSwimmerState(shoreX, shoreZ, waterX, waterZ, swimRadius, "swim"));
  const bodyG = useRef<THREE.Group>(null);
  const rippleG = useRef<THREE.Mesh>(null);
  const gait = useRef(false);

  useEffect(() => () => clearLifePose(id), [id]);

  useFrame(({ clock }, dt) => {
    const s = stateRef.current;
    stepSwimmerState(s, dt);
    const wy = waterYFn();
    const gy = heightAt(s.x, s.z);
    const swimY = Math.max(gy, wy - 0.12);
    const y = gy * (1 - s.swimBlend) + swimY * s.swimBlend;

    if (bodyG.current) {
      bodyG.current.position.set(s.x, y, s.z);
      bodyG.current.rotation.y = s.yaw;
    }

    if (s.swimBlend > 0.05) {
      gait.current = false;
      setLifePose(id, { kind: "swim", u: s.swimBlend });
    } else {
      gait.current = s.phase === "wadeIn" || s.phase === "wadeOut";
      setLifePose(id, null);
    }

    if (rippleG.current) {
      rippleG.current.visible = s.swimBlend > 0.15;
      if (rippleG.current.visible) {
        const u = (clock.elapsedTime * 1.1) % 1;
        rippleG.current.position.set(s.x, wy + 0.04, s.z);
        rippleG.current.scale.setScalar(0.55 + u * 1.25);
        (rippleG.current.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.55 * s.swimBlend;
      }
    }

    live.npcPos[id] = { x: s.x, z: s.z, yaw: s.yaw };
    getDebugBag()[debugKey] = {
      phase: s.phase,
      x: s.x,
      z: s.z,
      swimBlend: s.swimBlend,
      waterY: wy,
    };
  });

  return (
    <group name={"swimmer-" + id}>
      <group ref={bodyG} position={[waterX + swimRadius, waterYFn(), waterZ]}>
        <Humanoid look={look} gait={gait} moodId={id} />
      </group>
      <mesh ref={rippleG} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.42, 0.58, 18]} />
        <meshBasicMaterial color="#e8f7ff" transparent opacity={0.45} depthWrite={false} />
      </mesh>
    </group>
  );
}

const TAG_KID_LOOKS: HumanLook[] = [
  { ...HERO_LOOK, tunic: "#d8642c", sash: "#f0d460", hair: "#4a2c18", skin: "#e6b48c", pants: "#3e4e6a", kit: "vest" },
  { ...HERO_LOOK, tunic: "#3c84a8", sash: "#e8d8b0", hair: "#7c4a24", skin: "#d8a078", pants: "#4a3e32", kit: "dress", longHair: true },
  { ...HERO_LOOK, tunic: "#58944a", sash: "#c89838", hair: "#2b2016", skin: "#e0b08a", pants: "#4e4030", kit: "sweater" },
];

function KidsTagGroup({ centerX, centerZ, radius = 6.2, debugKey = "tag" }: { centerX: number; centerZ: number; radius?: number; debugKey?: string }) {
  const ids = useMemo(() => ["life-tag-0", "life-tag-1", "life-tag-2"], []);
  const stateRef = useRef<TagState>(createTagGame(centerX, centerZ, radius, ids));
  const refs = useRef<(THREE.Group | null)[]>([null, null, null]);
  const gaits = useRef([{ current: true }, { current: true }, { current: true }]);
  const scareLoadSeen = useRef(villagerReload.epoch);
  const shoutRef = useRef<THREE.Sprite>(null);
  const shoutMat = useMemo(() => new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false }), []);

  useEffect(() => () => ids.forEach((id) => clearLifePose(id)), [ids]);

  useFrame(({ clock }, dt) => {
    const s = stateRef.current;
    if (scareLoadSeen.current !== villagerReload.epoch) {
      for (const k of s.kids) {
        const back = villagerReload.places[k.id];
        if (back && back.epoch > scareLoadSeen.current) { k.x = back.x; k.z = back.z; k.vx = 0; k.vz = 0; }
      }
      scareLoadSeen.current = villagerReload.epoch;
    }
    stepTagGame(s, dt, clock.elapsedTime);
    // NUM-165 stage 2: tag kids run from a nearby enemy (or walk back) when the villager director orders it.
    for (const k of s.kids) {
      const mv = stepLifeOrder(k.id, k.x, k.z, dt, standingInWater, npcSolidAt);
      if (mv) { k.x = mv.x; k.z = mv.z; if (mv.moving) { k.yaw = mv.yaw; k.vx = 1; k.vz = 0; } }
    }

    for (let i = 0; i < s.kids.length; i++) {
      const k = s.kids[i]!;
      const g = refs.current[i];
      const y = heightAt(k.x, k.z);
      const hop = k.hopT > 0 ? Math.sin((k.hopT / 0.5) * Math.PI) * 0.36 : 0;
      if (g) {
        g.position.set(k.x, y + hop, k.z);
        g.rotation.y = k.yaw;
      }
      gaits.current[i]!.current = Math.hypot(k.vx, k.vz) > 0.3;
      setLifePose(k.id, k.isIt ? { kind: "tag", u: 1 } : null);
      live.npcPos[k.id] = { x: k.x, z: k.z, yaw: k.yaw };
    }

    if (shoutRef.current) {
      const it = s.kids.find((k) => k.isIt);
      if (it && s.shoutTimer > 0 && s.lastShout) {
        const tex = makeWordTex(s.lastShout, "#ffe066");
        if (shoutMat.map !== tex.tex) {
          shoutMat.map = tex.tex;
          shoutMat.needsUpdate = true;
        }
        shoutRef.current.visible = true;
        const h = 0.42;
        shoutRef.current.scale.set(h * tex.aspect, h, 1);
        shoutRef.current.position.set(it.x, heightAt(it.x, it.z) + 1.95, it.z);
        shoutMat.opacity = Math.min(1, s.shoutTimer * 1.4);
      } else {
        shoutRef.current.visible = false;
      }
    }

    getDebugBag()[debugKey] = {
      centerX,
      centerZ,
      tagCount: s.tagCount,
      itId: s.kids.find((k) => k.isIt)?.id,
      kids: s.kids.map((k) => ({ id: k.id, x: k.x, z: k.z, isIt: k.isIt })),
    };
  });

  return (
    <group name="kids-tag-game">
      {ids.map((id, i) => (
        <group key={id} ref={(el) => { refs.current[i] = el; }} position={[centerX, heightAt(centerX, centerZ), centerZ]}>
          <Humanoid look={TAG_KID_LOOKS[i]!} kid gait={gaits.current[i]} moodId={id} />
        </group>
      ))}
      <sprite ref={shoutRef} material={shoutMat} visible={false} renderOrder={22} />
    </group>
  );
}

function FireLoungerActor({
  id,
  look,
  fireX,
  fireZ,
  spotX,
  spotZ,
  strollX,
  strollZ,
  startLying = true,
  debugKey,
}: {
  id: string;
  look: HumanLook;
  fireX: number;
  fireZ: number;
  spotX: number;
  spotZ: number;
  strollX: number;
  strollZ: number;
  startLying?: boolean;
  debugKey: string;
}) {
  const stateRef = useRef<LoungerState>(createLoungerState(fireX, fireZ, spotX, spotZ, strollX, strollZ, startLying));
  const bodyG = useRef<THREE.Group>(null);
  const gait = useRef(false);

  useEffect(() => () => clearLifePose(id), [id]);
  const resting = useMemo(() => createRestContact("fire", bodyG), []);
  useLayoutEffect(() => registerRestContact(id, resting), [id, resting]);
  const scareLoadSeen = useRef(villagerReload.epoch);

  useFrame((_, dt) => {
    const s = stateRef.current;
    if (scareLoadSeen.current !== villagerReload.epoch) {
      const back = villagerReload.places[id];
      if (back && back.epoch > scareLoadSeen.current) { s.x = back.x; s.z = back.z; }
      scareLoadSeen.current = villagerReload.epoch;
    }
    stepLoungerState(s, dt);
    // NUM-165 stage 2: a lounger gets up and runs from a nearby enemy when ordered.
    const mvL = stepLifeOrder(id, s.x, s.z, dt, standingInWater, npcSolidAt);
    if (mvL) { s.x = mvL.x; s.z = mvL.z; if (mvL.moving) s.yaw = mvL.yaw; if (s.lieU > 0) s.lieU = Math.max(0, s.lieU - dt * 3); }
    const y = heightAt(s.x, s.z);
    if (bodyG.current) {
      bodyG.current.position.set(s.x, y, s.z);
      bodyG.current.rotation.y = s.yaw;
    }

    if (s.lieU > 0.01) {
      gait.current = false;
      setLifePose(id, { kind: "lieCrossed", u: s.lieU });
    } else if (s.phase === "stretch") {
      gait.current = false;
      setLifePose(id, { kind: "stretch", u: clamp01(s.phaseT / 2.2) });
    } else {
      gait.current = s.phase === "walkToFire" || (s.phase === "stroll" && s.phaseT < 4.5);
      setLifePose(id, null);
    }

    resting.active = s.lieU > 0.01;
    resting.u = s.lieU;
    if (resting.active) setRestGround(resting, s.x, s.z, s.yaw, heightAt);
    resolveRestContact(resting);

    live.npcPos[id] = { x: s.x, z: s.z, yaw: s.yaw };
    getDebugBag()[debugKey] = {
      phase: s.phase,
      lieU: s.lieU,
      x: s.x,
      z: s.z,
      fireX,
      fireZ,
      setPhase: (p: LoungerState["phase"], u = 1) => {
        s.phase = p;
        s.phaseT = 0;
        s.lieU = u;
        if (p === "lieCrossed" || p === "lieDown" || p === "getUp") {
          s.x = spotX;
          s.z = spotZ;
        }
      },
    };
  });

  return (
    <group ref={bodyG} position={[spotX, heightAt(spotX, spotZ), spotZ]} name={"lounger-" + id}>
      <Humanoid look={look} gait={gait} moodId={id} />
    </group>
  );
}

function PizzaCookStation({
  id,
  look,
  position,
  rotationY = 0,
  scale = 1,
  houseId,
  debugKey,
}: {
  id: string;
  look: HumanLook;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  houseId?: string;
  debugKey?: string;
}) {
  const peelRef = useRef<THREE.Group>(null);
  const pizzaRef = useRef<THREE.Group>(null);
  const sliceRef = useRef<THREE.Group>(null);
  const cookG = useRef<THREE.Group>(null);
  const gait = useRef(false);
  const patienceRef = useRef(createPizzaPatienceState());
  const sliceGiftTRef = useRef(0);

  useEffect(() => () => clearLifePose(id), [id]);

  useFrame(({ clock }, dtRaw) => {
    if (live.paused) return;
    const dt = Math.min(0.05, dtRaw);
    const { stage, u } = cookStageAt(clock.elapsedTime);
    setLifePose(id, { kind: "cook", u, stage });

    if (peelRef.current) {
      if (stage === "knead") {
        peelRef.current.position.set(0.55, 1.04, 0.92);
        peelRef.current.rotation.set(0, -0.35, 0);
      } else if (stage === "loadPeel") {
        peelRef.current.position.set(0.45 * (1 - u), 1.08, 1.15);
        peelRef.current.rotation.set(0, -0.35 * (1 - u), 0);
      } else if (stage === "slideIn") {
        peelRef.current.position.set(0, 1.08, 1.15 - u * 0.78);
        peelRef.current.rotation.set(0, 0, 0);
      } else if (stage === "tendFire") {
        peelRef.current.position.set(0, 1.08, 0.37 + Math.sin(u * Math.PI * 2) * 0.12);
        peelRef.current.rotation.set(0, Math.sin(u * Math.PI * 2) * 0.08, 0);
      } else if (stage === "pullOut") {
        peelRef.current.position.set(0, 1.08, 0.37 + u * 0.85);
        peelRef.current.rotation.set(0, 0, 0);
      } else {
        peelRef.current.position.set(0.45 * u, 1.12, 1.22);
        peelRef.current.rotation.set(0, -0.3 * u, 0);
      }
    }

    const localCookX = cookG.current ? cookG.current.position.x : 0.08;
    const localCookZ = 1.62;
    if (cookG.current) {
      const targetX = stage === "knead" ? 1.1 : 0.08;
      cookG.current.position.x += (targetX - cookG.current.position.x) * 0.08;
      cookG.current.position.z = localCookZ;
      cookG.current.rotation.y = 0;
    }

    // World/room coordinates of the baker for patience waiting & F-key talk
    const c = Math.cos(rotationY);
    const s = Math.sin(rotationY);
    const cookX = position[0] + (localCookX * c + localCookZ * s) * scale;
    const cookZ = position[2] + (-localCookX * s + localCookZ * c) * scale;
    const inSameSpace = houseId ? live.house === houseId : !live.house;
    if (inSameSpace) {
      live.npcPos[id] = { x: cookX, z: cookZ, yaw: rotationY };
    }

    const patience = patienceRef.current;
    const heroDist = inSameSpace ? Math.hypot(live.x - cookX, live.z - cookZ) : 999;
    stepPizzaPatience(patience, {
      dt,
      stage,
      heroDist,
      heroSwinging: live.swinging || live.spinning,
    });

    const canTalk =
      inSameSpace &&
      heroDist < PIZZA_TALK_RADIUS &&
      !live.talking &&
      !live.nearNpc &&
      !live.mounted &&
      !live.climbing &&
      !live.swim &&
      !live.sit;
    if (canTalk) {
      live.hint = patience.readyToGift ? "Take Pizza · F" : "Pizza Cook · F";
      if (consumeTalk()) {
        const res = talkToPizzaCook(patience, stage);
        live.listen = res.line;
        if (res.gaveSlice) {
          useGame.getState().healGrass();
          sfx.secret();
          sliceGiftTRef.current = 1.8;
        } else {
          sfx.chime();
        }
      }
    }

    // Brief floating hot pizza slice visual when gifted
    if (sliceGiftTRef.current > 0) {
      sliceGiftTRef.current = Math.max(0, sliceGiftTRef.current - dt);
    }
    if (sliceRef.current) {
      const active = sliceGiftTRef.current > 0;
      sliceRef.current.visible = active;
      if (active) {
        const prog = 1 - sliceGiftTRef.current / 1.8;
        sliceRef.current.position.set(localCookX, 1.38 + Math.sin(prog * Math.PI) * 0.42, localCookZ + 0.35 + prog * 0.45);
        sliceRef.current.rotation.set(0.25, prog * Math.PI * 2, 0);
      }
    }

    if (debugKey) {
      getDebugBag()[debugKey] = {
        stage,
        u,
        x: position[0],
        y: position[1],
        z: position[2],
        cookX,
        cookZ,
        waitSec: patience.waitSec,
        readyToGift: patience.readyToGift,
        giftedThisBatch: patience.giftedThisBatch,
        setReadyToGift: () => {
          patience.waitSec = 8;
          patience.readyToGift = true;
          patience.giftedThisBatch = false;
        },
        talkNow: () => {
          const res = talkToPizzaCook(patience, stage);
          live.listen = res.line;
          if (res.gaveSlice) {
            useGame.getState().healGrass();
            sliceGiftTRef.current = 1.8;
          }
          return res;
        },
      };
    }
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale} name={"pizza-station-" + id}>
      <PizzaOven position={[0, 0, 0]} peelRef={peelRef} pizzaInOvenRef={pizzaRef} />
      <group ref={cookG} position={[0.08, 0, 1.62]}>
        <Humanoid look={look} gait={gait} moodId={id} />
      </group>
      {/* Gifted fresh pizza slice visual */}
      <group ref={sliceRef} visible={false}>
        <mesh rotation={[0, 0, 0]}>
          <cylinderGeometry args={[0.22, 0.22, 0.035, 3]} />
          <meshStandardMaterial color="#f2c44d" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.02, 0.02]}>
          <cylinderGeometry args={[0.045, 0.045, 0.015, 7]} />
          <meshStandardMaterial color="#b82c22" roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
}

function DoorVisitorActor({
  id,
  look,
  houseId,
  errandOffset,
  debugKey,
}: {
  id: string;
  look: HumanLook;
  houseId: string;
  errandOffset: { dx: number; dz: number };
  debugKey: string;
}) {
  const hut = useMemo(() => HOUSES.find((h) => h.id === houseId), [houseId]);
  const stateRef = useRef<DoorVisitorState | null>(null);
  const bodyG = useRef<THREE.Group>(null);
  const gait = useRef(false);

  if (!stateRef.current && hut) {
    const out = doorOutSpot(hut);
    const inn = doorInWalk(hut);
    stateRef.current = createDoorVisitorState(
      houseId,
      out.x + errandOffset.dx,
      out.z + errandOffset.dz,
      out.x,
      out.z,
      inn.x,
      inn.z,
      "walkToDoor",
    );
  }

  useEffect(() => () => clearLifePose(id), [id]);

  useFrame(({ clock }, dt) => {
    const s = stateRef.current;
    if (!s || !bodyG.current) return;
    stepDoorVisitorState(s, dt);

    if (s.doorOpen) {
      openNpcDoor(s.houseId, clock.elapsedTime, 1.0);
    }

    bodyG.current.visible = !s.isInside;
    if (!s.isInside) {
      const y = heightAt(s.x, s.z);
      bodyG.current.position.set(s.x, y, s.z);
      bodyG.current.rotation.y = s.yaw;
      gait.current = s.phase !== "outsideErrand" || s.phaseT < 4.0;
      if (s.doorReach > 0.05) {
        setLifePose(id, { kind: "doorReach", u: s.doorReach });
      } else {
        setLifePose(id, null);
      }
      live.npcPos[id] = { x: s.x, z: s.z, yaw: s.yaw };
    } else {
      setLifePose(id, null);
    }

    getDebugBag()[debugKey] = {
      houseId,
      phase: s.phase,
      isInside: s.isInside,
      doorOpen: s.doorOpen,
      x: s.x,
      z: s.z,
      setPhase: (p: DoorVisitorState["phase"], t = 0) => {
        s.phase = p;
        s.phaseT = t;
      },
    };
  });

  if (!hut) return null;
  const out = doorOutSpot(hut);
  return (
    <group ref={bodyG} position={[out.x + errandOffset.dx, heightAt(out.x, out.z), out.z + errandOffset.dz]} name={"door-visitor-" + id}>
      <Humanoid look={look} gait={gait} moodId={id} />
    </group>
  );
}

const INDOOR_COOK_LOOK: HumanLook = {
  ...HERO_LOOK,
  tunic: "#b84a32",
  sash: "#f0e2c8",
  hair: "#4a2c18",
  skin: "#e2b28c",
  pants: "#4a3c30",
  kit: "apron",
  apron: "#f5efe2",
};

const INDOOR_WALKER_LOOK: HumanLook = {
  ...HERO_LOOK,
  tunic: "#487498",
  sash: "#d4a848",
  hair: "#6a4224",
  skin: "#d8a47c",
  pants: "#3c342c",
  kit: "vest",
};

export function IndoorNpcLife({ id, hut, y }: { id: string; hut: { x: number; z: number; kind?: string }; y: number }) {
  const eligible = id === "home" || id === "cabin" || id === "oak0" || id === "oak1" || id === "farm" || id === "oak2" || id === "oak3";
  const walkerG = useRef<THREE.Group>(null);
  const gait = useRef(false);
  const wpIdx = useRef(0);
  const waitT = useRef(0);
  const pos = useRef({ x: 0.4, z: 1.6, yaw: 0 });

  const waypoints = useMemo(
    () => [
      { x: 0.6, z: 1.8 },
      { x: -1.6, z: -0.4 },
      { x: 0.0, z: 3.4 },
      { x: 1.8, z: -1.2 },
    ],
    [],
  );

  useFrame((_, dt) => {
    if (!eligible || !walkerG.current) return;
    const stepDt = Math.min(0.1, dt);
    if (waitT.current > 0) {
      waitT.current -= stepDt;
      gait.current = false;
    } else {
      const tgt = waypoints[wpIdx.current % waypoints.length]!;
      const dx = tgt.x - pos.current.x;
      const dz = tgt.z - pos.current.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.2) {
        wpIdx.current = (wpIdx.current + 1) % waypoints.length;
        waitT.current = 2.6;
        gait.current = false;
      } else {
        const sp = Math.min(d, 1.35 * stepDt);
        pos.current.x += (dx / d) * sp;
        pos.current.z += (dz / d) * sp;
        pos.current.yaw = Math.atan2(-dx, -dz);
        gait.current = true;
      }
    }
    walkerG.current.position.set(pos.current.x, 0, pos.current.z);
    walkerG.current.rotation.y = pos.current.yaw;
  });

  if (!eligible) return null;

  return (
    <group position={[hut.x, y, hut.z]} name={"indoor-npc-life-" + id}>
      <PizzaCookStation
        id={"indoor-cook-" + id}
        look={INDOOR_COOK_LOOK}
        position={[-2.9, 0, -2.5]}
        rotationY={Math.PI * 0.28}
        scale={0.82}
        debugKey={"indoorCook_" + id}
      />
      <group ref={walkerG} position={[0.4, 0, 1.6]}>
        <Humanoid look={INDOOR_WALKER_LOOK} gait={gait} moodId={"indoor-walk-" + id} />
      </group>
    </group>
  );
}

function getDebugBag(): Record<string, unknown> {
  const w = window as unknown as { __npcLifeDebug?: Record<string, unknown> };
  if (!w.__npcLifeDebug) w.__npcLifeDebug = {};
  return w.__npcLifeDebug;
}

const RIDER_MEADOW_LOOK: HumanLook = {
  ...HERO_LOOK,
  tunic: "#48683a",
  sash: "#c89a3c",
  hair: "#5a381e",
  skin: "#e0ae86",
  pants: "#4a3c2c",
  kit: "vest",
  hat: "straw",
};

const RIDER_BEACH_LOOK: HumanLook = {
  ...HERO_LOOK,
  tunic: "#3a6e8c",
  sash: "#e8d080",
  hair: "#3a2416",
  skin: "#d69e74",
  pants: "#5c4a38",
  kit: "vest",
};

const SWIMMER_POND_LOOK: HumanLook = {
  ...HERO_LOOK,
  tunic: "#d85848",
  sash: "#f4e0a0",
  hair: "#8c5428",
  skin: "#e4b48c",
  pants: "#2e5e78",
};

const SWIMMER_BEACH_LOOK: HumanLook = {
  ...HERO_LOOK,
  tunic: "#2c8c8a",
  sash: "#f0d46a",
  hair: "#4c321c",
  skin: "#d49c72",
  pants: "#3a4a68",
  longHair: true,
};

const LOUNGER_OAK_LOOK: HumanLook = {
  ...HERO_LOOK,
  tunic: "#8c5238",
  sash: "#d8b46c",
  hair: "#5a3a22",
  skin: "#e2b28a",
  pants: "#4e4234",
  kit: "sweater",
};

const LOUNGER_POND_LOOK: HumanLook = {
  ...HERO_LOOK,
  tunic: "#5e4c78",
  sash: "#e0c480",
  hair: "#2e2018",
  skin: "#d4a078",
  pants: "#3c342c",
  kit: "sweater",
  longHair: true,
};

const OUTDOOR_BAKER_LOOK: HumanLook = {
  ...HERO_LOOK,
  tunic: "#c45638",
  sash: "#f4ead4",
  hair: "#6a3c20",
  skin: "#e4b690",
  pants: "#504032",
  kit: "apron",
  apron: "#f8f2e6",
};

const DOOR_VISITOR_LOOK_1: HumanLook = {
  ...HERO_LOOK,
  tunic: "#648248",
  sash: "#d8b868",
  hair: "#4c301c",
  skin: "#e0ae86",
  pants: "#4a3e32",
  kit: "dress",
  longHair: true,
};

const DOOR_VISITOR_LOOK_2: HumanLook = {
  ...HERO_LOOK,
  tunic: "#7a523c",
  sash: "#c8a048",
  hair: "#3a281a",
  skin: "#d6a078",
  pants: "#3e362e",
  kit: "coat",
};

const MEADOW_RIDE_ROUTE = [
  { x: 42, z: -288 },
  { x: 12, z: -252 },
  { x: -34, z: -214 },
  { x: -84, z: -182 },
] as const;

const BEACH_RIDE_ROUTE = [
  { x: -46, z: -1332 },
  { x: -22, z: -1340 },
  { x: -64, z: -1342 },
] as const;

export function NpcLife() {
  const oakOvenY = heightAt(58, -293);

  return (
    <group name="npc-life-root">
      <PizzaCookStation
        id="life-baker-oak"
        look={OUTDOOR_BAKER_LOOK}
        position={[58, oakOvenY, -293]}
        rotationY={0}
        debugKey="oakPizza"
      />

      <CozyFirePit x={72} z={-292} />
      <FireLoungerActor
        id="life-lounger-oak"
        look={LOUNGER_OAK_LOOK}
        fireX={72}
        fireZ={-292}
        spotX={74.1}
        spotZ={-291.2}
        strollX={78.5}
        strollZ={-294.5}
        startLying={true}
        debugKey="loungerOak"
      />

      <CozyFirePit x={-90} z={-169} />
      <FireLoungerActor
        id="life-lounger-pond"
        look={LOUNGER_POND_LOOK}
        fireX={-90}
        fireZ={-169}
        spotX={-88.0}
        spotZ={-168.3}
        strollX={-84.5}
        strollZ={-172.0}
        startLying={true}
        debugKey="loungerPond"
      />

      <HorseRiderActor
        id="life-rider-meadow"
        look={RIDER_MEADOW_LOOK}
        route={MEADOW_RIDE_ROUTE}
        coat="#8c502a"
        mane="#362012"
        visitOffset={{ dx: 3.2, dz: 2.0 }}
        debugKey="riderMeadow"
      />
      <HorseRiderActor
        id="life-rider-beach"
        look={RIDER_BEACH_LOOK}
        route={BEACH_RIDE_ROUTE}
        coat="#9a948c"
        mane="#4a4640"
        visitOffset={{ dx: 3.0, dz: 2.2 }}
        debugKey="riderBeach"
      />

      <SwimmerActor
        id="life-swim-pond"
        look={SWIMMER_POND_LOOK}
        shoreX={POND.x + POND.r + 1.2}
        shoreZ={POND.z + 1.5}
        waterX={POND.x}
        waterZ={POND.z}
        swimRadius={3.8}
        waterYFn={pondSurfaceY}
        debugKey="swimPond"
      />
      <SwimmerActor
        id="life-swim-beach"
        look={SWIMMER_BEACH_LOOK}
        shoreX={-32}
        shoreZ={-1344}
        waterX={-32}
        waterZ={-1356}
        swimRadius={3.2}
        waterYFn={() => SEA_Y}
        debugKey="swimBeach"
      />

      <KidsTagGroup centerX={86} centerZ={-288} radius={6.0} debugKey="tagOak" />

      <DoorVisitorActor
        id="life-door-home"
        look={DOOR_VISITOR_LOOK_1}
        houseId="home"
        errandOffset={{ dx: 2.2, dz: 2.6 }}
        debugKey="doorHome"
      />
      <DoorVisitorActor
        id="life-door-cabin"
        look={DOOR_VISITOR_LOOK_2}
        houseId="cabin"
        errandOffset={{ dx: -2.0, dz: 2.6 }}
        debugKey="doorCabin"
      />
      <VillageFirewood />
    </group>
  );
}