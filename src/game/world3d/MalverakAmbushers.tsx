import { currentMeleeId } from "./meleeFeel";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { addGear, GEAR } from "../heroGear";
import { autoEquipIfHandsEmpty, offerPickup } from "../groundPickup";
import { playClip, sfx } from "../audio";
import { enemiesOn } from "../foesSwitch";
import { heightAt } from "./field";
import { live } from "./live";
import { FolkRig, type FolkLink, type FolkRefs } from "./people/folkRig";
import { folkSpec } from "./people/folkSpec";
import { TraderPack } from "./traders";
import { splitCoop } from "./splitCoop";
import { p2SlashHits } from "./splitCoopRules";
import {
  CRIMSON_TRI_BOW_ID,
  hash01,
  hitAmbusher,
  hoverPose,
  makeAmbushWorld,
  releaseDeferredAmbushes,
  poseAmount,
  spawnTick,
  stepAmbusher,
  type Ambusher,
} from "./malverakAmbush104";

/** Shared world state (also read by dialogue / OverworldScreen through the helpers below). */
export const ambushWorld = makeAmbushWorld();

const LOOKS = [
  { tunic: "#6a7a4a", sash: "#8a5a2a", hair: "#4a3020", skin: "#e8b890", boots: "#4a3020", pants: "#5a4a38" },
  { tunic: "#5a6a8a", sash: "#6a4a2c", hair: "#2a2018", skin: "#d8a078", boots: "#3a2a1c", pants: "#4a4038" },
  { tunic: "#8a6a3a", sash: "#5a3a22", hair: "#7a5a30", skin: "#f0c8a0", boots: "#5a3a22", pants: "#5a4a3a" },
];

/** NUM-104: a small clean curved crimson bow (limbs + grip + bowstring), shared by the ambushers and their drops. */
let bowCache: { limb: THREE.BufferGeometry; string: THREE.BufferGeometry } | null = null;
function crimsonBowGeo() {
  if (bowCache) return bowCache;
  const limb = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.62, -0.1),
    new THREE.Vector3(0, 0.5, 0.02),
    new THREE.Vector3(0, 0.32, 0.1),
    new THREE.Vector3(0, 0, 0.13),
    new THREE.Vector3(0, -0.32, 0.1),
    new THREE.Vector3(0, -0.5, 0.02),
    new THREE.Vector3(0, -0.62, -0.1),
  ]);
  const string = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.62, -0.1), new THREE.Vector3(0, 0, -0.1), new THREE.Vector3(0, -0.62, -0.1)]);
  bowCache = { limb: new THREE.TubeGeometry(limb, 28, 0.026, 6, false), string: new THREE.TubeGeometry(string, 2, 0.006, 4, false) };
  return bowCache;
}
function CrimsonBowMesh({ drop = false }: { drop?: boolean }) {
  const geo = useMemo(() => crimsonBowGeo(), []);
  return (
    <group>
      <mesh geometry={geo.limb} castShadow>
        <meshLambertMaterial color="#c8202a" emissive={drop ? "#5a0606" : "#3a0404"} />
      </mesh>
      <mesh geometry={geo.string}>
        <meshBasicMaterial color="#f4efe0" />
      </mesh>
      <mesh position={[0, 0, 0.13]}>
        <cylinderGeometry args={[0.036, 0.036, 0.16, 6]} />
        <meshLambertMaterial color="#2e1a14" />
      </mesh>
      {[-0.62, 0.62].map((y) => (
        <mesh key={y} position={[0, y, -0.1]}>
          <sphereGeometry args={[0.034, 6, 5]} />
          <meshLambertMaterial color="#f2e2c0" />
        </mesh>
      ))}
    </group>
  );
}

function HiddenRig({ a }: { a: Ambusher }) {
  const root = useRef<THREE.Group>(null);
  const bodyLift = useRef<THREE.Group>(null);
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
  const link = useRef<FolkLink>({ followers: [] });
  const rigWrap = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const bow = useRef<THREE.Group>(null);
  const pack = useRef<THREE.Group>(null);
  const tinted = useRef(false);
  const refs: FolkRefs = { root, torso, head, lArm, rArm, lFore, rFore, lHand, rHand, lLeg, rLeg, lShin, rShin, lBoot, rBoot };
  const spec = useMemo(() => {
    const L = LOOKS[Math.floor(hash01(a.seed * 3) * LOOKS.length) % LOOKS.length]!;
    return folkSpec({ ...L }, a.id, false, "traveler");
  }, [a.id, a.seed]);

  useFrame((st) => {
    const hostile = a.phase !== "disguised";
    const u = poseAmount(a);
    const p = hoverPose(u);
    const t = st.clock.elapsedTime;
    const set = (r: { current: THREE.Group | null }, x: number, y = 0, z = 0) => r.current?.rotation.set(x, y, z);
    // idle breathing sway while disguised / standing
    const idle = u < 0.01 ? Math.sin(t * 1.8 + a.seed) * 0.04 : 0;
    set(torso, p.torsoX + idle);
    set(head, p.headX);
    set(lArm, p.lArmX, 0, p.lArmZ + idle);
    set(rArm, p.rArmX, 0, p.rArmZ - idle);
    set(lFore, p.lForeX);
    set(rFore, p.rForeX);
    set(lLeg, p.lLegX, 0, p.lLegZ);
    set(rLeg, p.rLegX, 0, p.rLegZ);
    set(lShin, p.lShinX);
    set(rShin, p.rShinX);
    if (a.phase === "defeated") {
      // topple over
      const k = Math.min(1, a.t / 0.6);
      root.current?.rotation.set(-1.45 * k, a.yaw, 0);
    } else root.current?.rotation.set(0, a.yaw, 0);

    // crimson tint once revealed (clone the shared villager materials so nobody else turns red)
    const wrap = rigWrap.current;
    if (wrap && hostile && !tinted.current) {
      tinted.current = true;
      wrap.traverse((o) => {
        const m = o as THREE.SkinnedMesh;
        if (!m.isMesh) return;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        const out = mats.map((mm) => {
          const c = (mm as THREE.MeshLambertMaterial).clone();
          if (c.color) c.color.lerp(new THREE.Color("#d8181a"), 0.62);
          if ("emissive" in c) (c as THREE.MeshLambertMaterial).emissive = new THREE.Color("#5a0606");
          return c;
        });
        m.material = Array.isArray(m.material) ? out : out[0]!;
      });
    }
    if (eyes.current) {
      eyes.current.visible = hostile && a.phase !== "gone";
      const pulse = 1 + Math.sin(t * 9) * 0.12;
      eyes.current.scale.setScalar(pulse);
    }
    if (bow.current) bow.current.visible = hostile && a.phase !== "defeated";
    if (pack.current) pack.current.visible = !hostile || a.phase === "transforming";
    // red flash / puff while transforming
    if (wrap && a.phase === "transforming") {
      const s = 1 + Math.sin(a.t * 30) * 0.04;
      wrap.scale.setScalar(s);
    } else if (wrap) wrap.scale.setScalar(1);
  });

  return (
    <group ref={root}>
      {/* hidden joints: FolkRig copies their rotations every frame */}
      <group visible={false}>
        <group ref={bodyLift} position={[0, 0.04, 0]}>
          <group ref={torso} position={[0, 0.58, 0]}>
            <group ref={head} position={[0, 0.5, 0]} />
            <group ref={lArm} position={[-0.24, 0.41, 0]}>
              <group ref={lFore} position={[0, -0.28, 0.01]}>
                <group ref={lHand} position={[0.006, -0.262, 0.035]} />
              </group>
            </group>
            <group ref={rArm} position={[0.24, 0.41, 0]}>
              <group ref={rFore} position={[0, -0.28, 0.01]}>
                <group ref={rHand} position={[-0.006, -0.262, 0.035]} />
              </group>
            </group>
          </group>
          <group ref={lLeg} position={[-0.14, 0.52, 0]}>
            <group ref={lShin} position={[0, -0.32, 0]}>
              <group ref={lBoot} position={[0, -0.3, -0.02]} />
            </group>
          </group>
          <group ref={rLeg} position={[0.14, 0.52, 0]}>
            <group ref={rShin} position={[0, -0.32, 0]}>
              <group ref={rBoot} position={[0, -0.3, -0.02]} />
            </group>
          </group>
        </group>
      </group>
      <group ref={rigWrap}>
        <FolkRig spec={spec} refs={refs} link={link} lift={bodyLift} hideRoot={root} talking={live.talkNpc === a.id && live.talking} />
      </group>
      <group ref={pack}>
        <TraderPack cloth="#7a5a36" frame="#5a3a22" roll="#8a3a2c" />
      </group>
      {/* glowing red eyes on reveal */}
      <group ref={eyes} position={[0, 1.5, -0.17]} visible={false}>
        {[-0.065, 0.065].map((x) => (
          <mesh key={x} position={[x, 0, 0]}>
            <sphereGeometry args={[0.035, 8, 6]} />
            <meshBasicMaterial color="#ff2020" toneMapped={false} />
          </mesh>
        ))}
        <pointLight color="#ff2020" intensity={0.6} distance={2.2} />
      </group>
      {/* crimson bow in the left hand area while fighting */}
      <group ref={bow} position={[-0.05, 1.25, -0.62]} visible={false}>
        <CrimsonBowMesh />
      </group>
    </group>
  );
}

function AmbusherView({ a }: { a: Ambusher }) {
  const g = useRef<THREE.Group>(null);
  const arrows = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current) return;
    g.current.position.set(a.x, heightAt(a.x, a.z) + a.h, a.z);
    g.current.visible = a.phase !== "gone";
    const grp = arrows.current;
    if (grp) {
      for (let i = 0; i < grp.children.length; i++) {
        const r = a.arrows[i];
        const c = grp.children[i]!;
        if (!r) {
          c.visible = false;
          continue;
        }
        c.visible = true;
        c.position.set(r.x, r.y, r.z);
        c.lookAt(r.x + r.vx, r.y + r.vy, r.z + r.vz);
      }
    }
  });
  return (
    <>
      <group ref={g}>
        <HiddenRig a={a} />
      </group>
      <group ref={arrows}>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} visible={false}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.018, 0.018, 0.7, 5]} />
              <meshLambertMaterial color="#5a2a1a" />
            </mesh>
            <mesh position={[0, 0, -0.38]} rotation={[-Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.045, 0.12, 5]} />
              <meshBasicMaterial color="#ff3030" toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
}

function BowDrops() {
  const [, force] = useState(0);
  useFrame(() => {
    for (const b of ambushWorld.bows) {
      if (b.taken) continue;
      if (Math.hypot(live.x - b.x, live.z - b.z) > 4.5) continue;
      offerPickup({
        key: b.id,
        x: b.x,
        z: b.z,
        r: 2.35,
        verb: "Pick up",
        name: GEAR[CRIMSON_TRI_BOW_ID]?.name ?? "Crimson Tri-Bow",
        take: () => {
          if (b.taken) return;
          b.taken = true;
          const cur = { ...(useGame.getState().quests ?? {}) };
          addGear(cur, CRIMSON_TRI_BOW_ID, 1);
          useGame.setState({ quests: cur, hasBow: true });
          autoEquipIfHandsEmpty(CRIMSON_TRI_BOW_ID, "bow");
          playClip("loot-pick", 0.85, { rate: 1.05 });
          live.hint = "Got the Crimson Tri-Bow! It shoots 3 arrows at once for the cost of 1.";
          force((n) => n + 1);
        },
      });
    }
  });
  return (
    <group>
      {ambushWorld.bows.map((b) =>
        b.taken ? null : (
          <group key={b.id} position={[b.x, heightAt(b.x, b.z) + 0.08, b.z]} rotation={[Math.PI / 2, 0.6, 0]}>
            <CrimsonBowMesh drop />
          </group>
        ),
      )}
    </group>
  );
}

/** NUM-104: rare disguised Malverak backpack travelers + their crimson bow drops. */
export function MalverakAmbushers() {
  const [, force] = useState(0);
  const seen = useRef(0);
  const lastSlash = useRef<unknown>(null);
  const heroCool = useRef(0);
  useEffect(() => () => {
    for (const a of ambushWorld.list) delete live.npcPos[a.id];
  }, []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    if (live.paused) return;
    const w = ambushWorld;
    if (enemiesOn()) spawnTick(w, dt, live);
    heroCool.current = Math.max(0, heroCool.current - dt);
    const slash = live.slash;
    const slashNew = slash && slash !== lastSlash.current;
    lastSlash.current = slash;

    if (!live.cine && !live.talking && !live.pendingTalk && !live.passedOut) releaseDeferredAmbushes(w);
    for (const a of w.list) {
      if (a.phase === "gone") {
        delete live.npcPos[a.id];
        continue;
      }
      // talkable only while disguised
      if (a.phase === "disguised") live.npcPos[a.id] = { x: a.x, z: a.z, yaw: a.yaw };
      else delete live.npcPos[a.id];

      // hero sword
      if (slashNew && slash && Math.hypot(slash.x - a.x, slash.z - a.z) < (slash.r ?? 2) + 0.6 && Math.abs(live.y - heightAt(a.x, a.z) - a.h) < 3.2) {
        const r = hitAmbusher(w, a, 1, live.x, live.z, live.swinging && !live.spinning ? currentMeleeId() : undefined);
        if (r.hit) {
          sfx.hit?.();
        }
      }
      // Player 2 sword
      if (splitCoop.p2Slash && p2SlashHits(splitCoop.p2Slash, a.id, a.x, a.z, 0.5, live.playT, splitCoop.p2FoeHitT)) {
        hitAmbusher(w, a, 1, splitCoop.p2.x, splitCoop.p2.z);
      }
      // hero arrows
      if (a.phase !== "defeated") {
        for (let i = live.arrows.length - 1; i >= 0; i--) {
          const ar = live.arrows[i]!;
          const ay = heightAt(a.x, a.z) + a.h;
          if (Math.hypot(ar.x - a.x, ar.z - a.z) < 0.75 && ar.y > ay - 0.1 && ar.y < ay + 2.0) {
            live.arrows.splice(i, 1);
            hitAmbusher(w, a, ar.dmg ?? 1, ar.x - ar.vx, ar.z - ar.vz);
          }
        }
      }

      const shieldUp = Boolean(useGame.getState().hasShield) && live.shieldUp;
      const hits = stepAmbusher(w, a, dt, {
        hero: { x: live.x, y: live.y, z: live.z },
        groundY: heightAt,
        shieldBlocks: () => shieldUp,
      });
      if (hits > 0 && heroCool.current <= 0) {
        heroCool.current = 0.8;
        useGame.getState().hurtField(1, false, { x: a.x, z: a.z });
      }
    }
    // loot
    for (const l of w.loot) {
      const stamp = live.playT.toFixed(2);
      live.drops.push({ id: "malv-c-" + stamp + "-" + Math.random().toString(36).slice(2, 6), kind: "coin", x: l.x - 0.4, z: l.z + 0.2, y: 0.5, n: l.coins });
      live.drops.push({ id: "malv-a-" + stamp + "-" + Math.random().toString(36).slice(2, 6), kind: "arrow", x: l.x + 0.3, z: l.z - 0.3, y: 0.5, n: l.arrows });
    }
    w.loot.length = 0;
    for (const e of w.events) {
      if (e.k === "reveal") {
        live.hint = "For King Malverak! The traveler pulls out a bow!";
        sfx.kingFall?.();
      } else if (e.k === "shoot") playClip("bow-release", 0.6, { rate: 1.0 });
    }
    w.events.length = 0;
    // re-render when the roster changes
    const sig = w.list.length * 7 + w.bows.length * 3 + w.list.filter((a) => a.phase === "gone").length;
    if (sig !== seen.current) {
      seen.current = sig;
      force((n) => n + 1);
    }
  });

  return (
    <group>
      {ambushWorld.list.filter((a) => a.phase !== "gone").map((a) => (
        <AmbusherView key={a.id} a={a} />
      ))}
      <BowDrops />
    </group>
  );
}
