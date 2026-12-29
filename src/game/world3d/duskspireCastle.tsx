import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { VioletFlames } from "./shadowCloneLook";
import { sfx } from "../audio";
import { enemyVoice, foeDeathBoom } from "../enemyVoices";
import { useGame } from "../store";
import { SEA_Y } from "./island/islandShape";
import {
  DUSKSPIRE,
  DUSKSPIRE_TOWERS,
  GHOST_GUARD_SPOTS,
  GUARD_CLOUD_S,
  GUARD_FALL_S,
  SOUND_FERRIES,
  createGhostGuards,
  damageGhostGuard,
  stepGhostGuard,
  type GhostGuardState,
} from "./duskspireCastleRules";

const CULL_R = 540;
const GUARD_CULL_R = 145;

/** Wooden coastal ferry skiffs moored on The Middle Sound shores (Westland, Duskspire Isle, Alderhaven). */
function MiddleSoundFerries() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const show = !live.house && !live.dungeon && (!live.realm || live.realm === "surface");
    for (let i = 0; i < SOUND_FERRIES.length; i++) {
      const g = refs.current[i];
      const f = SOUND_FERRIES[i]!;
      if (!g) continue;
      g.visible = show && Math.hypot(live.x - f.x, live.z - f.z) < 340;
      if (g.visible) {
        g.position.y = SEA_Y + 0.35 + Math.sin(t * 2.1 + i * 1.7) * 0.14;
        g.rotation.z = Math.sin(t * 1.6 + i) * 0.04;
      }
    }
  });
  return (
    <group name="middle-sound-ferries">
      {SOUND_FERRIES.map((f, i) => (
        <group key={f.id} ref={(el) => { refs.current[i] = el; }} position={[f.x, SEA_Y + 0.35, f.z]}>
          <mesh position={[0, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.4, 0.75, 2.2]} />
            <meshStandardMaterial color="#7a5230" roughness={0.88} />
          </mesh>
          <mesh position={[0, 1.9, 0]}>
            <cylinderGeometry args={[0.09, 0.12, 3.8, 7]} />
            <meshStandardMaterial color="#583a22" roughness={0.9} />
          </mesh>
          <mesh position={[0.15, 2.1, 0]} castShadow>
            <boxGeometry args={[0.12, 2.4, 1.85]} />
            <meshStandardMaterial color="#f5ebd6" roughness={0.8} />
          </mesh>
          <mesh position={[0, 3.85, 0]}>
            <sphereGeometry args={[0.24, 8, 8]} />
            <meshStandardMaterial color="#ffd76a" emissive="#ffaa22" emissiveIntensity={1.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function DuskspireCastle() {
  const root = useRef<THREE.Group>(null);
  const { x, z, y, wallHalfX: wx, wallHalfZ: wz, wallThick: wt, wallHeight: wh, gateHalfZ: gh, hallHalfX: hx, hallHalfZ: hz, hallHeight: hh } = DUSKSPIRE;
  const westSegLen = wz - gh;
  const westSegOff = gh + westSegLen * 0.5;

  const merlons = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let dx = -wx + 4; dx <= wx - 4; dx += 6.5) out.push([dx, wh + 0.85, wz], [dx, wh + 0.85, -wz]);
    for (let dz = -wz + 4; dz <= wz - 4; dz += 6.5) {
      out.push([wx, wh + 0.85, dz]);
      if (Math.abs(dz) > gh + 2.5) out.push([-wx, wh + 0.85, dz]);
    }
    return out;
  }, [wx, wz, wh, gh]);

  useFrame(() => {
    const g = root.current;
    if (!g) return;
    g.visible = !live.house && !live.dungeon && (!live.realm || live.realm === "surface") && Math.hypot(live.x - x, live.z - z) < CULL_R;
  });

  const dockLen = DUSKSPIRE.dockX1 - DUSKSPIRE.dockX0;
  const dockCx = (DUSKSPIRE.dockX0 + DUSKSPIRE.dockX1) * 0.5 - x;

  return (
    <>
      <MiddleSoundFerries />
      <group ref={root} position={[x, y, z]} name="duskspire-castle">
        <mesh position={[0, 0.06, 0]} receiveShadow>
          <boxGeometry args={[wx * 1.94, 0.14, wz * 1.94]} />
          <meshStandardMaterial color="#7a7874" roughness={0.92} />
        </mesh>
        <mesh position={[-wx * 0.5, 0.14, 0]} receiveShadow>
          <boxGeometry args={[wx * 0.92, 0.06, 7.6]} />
          <meshStandardMaterial color="#9a9588" roughness={0.88} />
        </mesh>
        <mesh position={[0, wh * 0.5, wz]} castShadow receiveShadow><boxGeometry args={[wx * 2, wh, wt]} /><meshStandardMaterial color="#6e6d74" roughness={0.88} /></mesh>
        <mesh position={[0, wh * 0.5, -wz]} castShadow receiveShadow><boxGeometry args={[wx * 2, wh, wt]} /><meshStandardMaterial color="#6e6d74" roughness={0.88} /></mesh>
        <mesh position={[wx, wh * 0.5, 0]} castShadow receiveShadow><boxGeometry args={[wt, wh, wz * 2]} /><meshStandardMaterial color="#6e6d74" roughness={0.88} /></mesh>
        <mesh position={[-wx, wh * 0.5, -westSegOff]} castShadow receiveShadow><boxGeometry args={[wt, wh, westSegLen]} /><meshStandardMaterial color="#6e6d74" roughness={0.88} /></mesh>
        <mesh position={[-wx, wh * 0.5, westSegOff]} castShadow receiveShadow><boxGeometry args={[wt, wh, westSegLen]} /><meshStandardMaterial color="#6e6d74" roughness={0.88} /></mesh>
        <mesh position={[-wx, wh - 1.5, 0]} castShadow receiveShadow><boxGeometry args={[wt + 1.4, 3.2, gh * 2 + 2.4]} /><meshStandardMaterial color="#585660" roughness={0.86} /></mesh>
        <mesh position={[-wx - 0.6, wh - 3.6, 0]}><boxGeometry args={[0.35, 1.8, gh * 1.9]} /><meshStandardMaterial color="#2f2b36" metalness={0.5} roughness={0.5} /></mesh>
        {merlons.map((p, i) => (<mesh key={i} position={p} castShadow><boxGeometry args={[2.2, 1.7, 2.2]} /><meshStandardMaterial color="#7d7c84" roughness={0.9} /></mesh>))}
        {DUSKSPIRE_TOWERS.map((t, i) => (
          <group key={i} position={[t.x - x, 0, t.z - z]}>
            <mesh position={[0, t.h * 0.5, 0]} castShadow receiveShadow><cylinderGeometry args={[t.r * 0.94, t.r * 1.04, t.h, 12]} /><meshStandardMaterial color="#66656e" roughness={0.88} /></mesh>
            <mesh position={[0, t.h + 4.4, 0]} castShadow><coneGeometry args={[t.r * 1.15, 8.8, 12]} /><meshStandardMaterial color="#3c3456" roughness={0.78} /></mesh>
            <mesh position={[0, t.h + 9.4, 0]}><cylinderGeometry args={[0.1, 0.1, 3.2, 6]} /><meshStandardMaterial color="#d8c088" metalness={0.4} roughness={0.5} /></mesh>
            <mesh position={[1.1, t.h + 10.1, 0]}><boxGeometry args={[2.2, 0.95, 0.12]} /><meshStandardMaterial color="#7a3eb8" emissive="#421b6e" emissiveIntensity={0.35} roughness={0.7} /></mesh>
          </group>
        ))}
        <group position={[0, 0, 0]}>
          <mesh position={[0, hh * 0.5, 0]} castShadow receiveShadow><boxGeometry args={[hx * 2, hh, hz * 2]} /><meshStandardMaterial color="#76737d" roughness={0.85} /></mesh>
          <mesh position={[0, hh + 3.8, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[hx * 1.18, 7.6, 4]} /><meshStandardMaterial color="#3a3052" roughness={0.75} /></mesh>
          {[-1, 1].map((s) => (
            <group key={s} position={[-hx + 2.2, 0, s * (hz - 2.2)]}>
              <mesh position={[0, (hh + 7) * 0.5, 0]} castShadow><cylinderGeometry args={[2.8, 3.2, hh + 7, 10]} /><meshStandardMaterial color="#5f5d68" roughness={0.86} /></mesh>
              <mesh position={[0, hh + 10.2, 0]} castShadow><coneGeometry args={[3.5, 6.8, 10]} /><meshStandardMaterial color="#352a4c" roughness={0.74} /></mesh>
            </group>
          ))}
          <mesh position={[-hx - 0.35, 3.2, 0]}><boxGeometry args={[0.9, 6.4, 4.6]} /><meshStandardMaterial color="#462f1e" roughness={0.85} /></mesh>
          <mesh position={[-hx - 0.55, 6.6, 0]}><boxGeometry args={[1.3, 1.0, 5.6]} /><meshStandardMaterial color="#9c8a66" roughness={0.72} /></mesh>
          {[-3.4, 3.4].map((dz, idx) => (
            <group key={idx} position={[-hx - 1.6, 0, dz]}>
              <mesh position={[0, 1.1, 0]} castShadow><cylinderGeometry args={[0.55, 0.72, 2.2, 8]} /><meshStandardMaterial color="#4b4852" roughness={0.85} /></mesh>
              <mesh position={[0, 2.55, 0]}><sphereGeometry args={[0.55, 8, 8]} /><meshStandardMaterial color="#c47aff" emissive="#9b4dff" emissiveIntensity={1.6} /></mesh>
            </group>
          ))}
        </group>
        <group position={[dockCx, -y - 1.2, 0]}>
          <mesh position={[0, 0, 0]} castShadow receiveShadow><boxGeometry args={[dockLen, 0.45, DUSKSPIRE.dockHalfW * 2]} /><meshStandardMaterial color="#7b5836" roughness={0.9} /></mesh>
          {[-0.42, -0.14, 0.14, 0.42].map((f, i) => (
            <group key={i} position={[dockLen * f, -1.6, 0]}>
              <mesh position={[0, 0, -DUSKSPIRE.dockHalfW + 0.35]}><cylinderGeometry args={[0.24, 0.28, 3.8, 7]} /><meshStandardMaterial color="#583c24" roughness={0.92} /></mesh>
              <mesh position={[0, 0, DUSKSPIRE.dockHalfW - 0.35]}><cylinderGeometry args={[0.24, 0.28, 3.8, 7]} /><meshStandardMaterial color="#583c24" roughness={0.92} /></mesh>
            </group>
          ))}
        </group>
        <DuskspireGuards />
      </group>
    </>
  );
}

/** Armored dark-purple shadowy humanoid spear soldiers with flickering bright violet flames & smoke. */
function DuskspireGuards() {
  const states = useRef<GhostGuardState[]>(createGhostGuards());
  /** NUM-165 stage 3A: last frame's phase per guard, to hear when one starts chasing. */
  const guardPhase = useRef<string[]>([]);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const cloudRefs = useRef<(THREE.Group | null)[]>([]);
  const spearRefs = useRef<(THREE.Group | null)[]>([]);
  const flameRefs = useRef<(THREE.Group | null)[]>([]);

  const puffDirs = useMemo(() => Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * Math.PI * 2;
    return { dx: Math.cos(a), dz: Math.sin(a), dy: 0.35 + (k % 3) * 0.45, r: 0.45 + (k % 3) * 0.18 };
  }), []);

  const auraSpots = useMemo(() => [
    [-0.58, 1.55, 0.05], [0.58, 1.55, 0.05], [-0.42, 0.95, 0.22], [0.42, 0.95, 0.22],
    [0, 2.38, 0.08], [-0.28, 1.98, 0.24], [0.28, 1.98, 0.24], [0, 1.25, 0.32],
  ] as const, []);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    if (live.paused || live.house || live.dungeon) return;
    if (Math.hypot(live.x - DUSKSPIRE.x, live.z - DUSKSPIRE.z) > GUARD_CULL_R) return;
    const t = clock.elapsedTime;
    const airborneHigh = live.y - DUSKSPIRE.y > 4.2;

    for (let i = 0; i < states.current.length; i++) {
      const g = states.current[i]!;
      const spot = GHOST_GUARD_SPOTS[i]!;
      const grp = refs.current[i];
      const cld = cloudRefs.current[i];
      const sp = spearRefs.current[i];
      const fl = flameRefs.current[i];

      if (g.phase === "patrol" || g.phase === "chase") {
        const dHero = Math.hypot(live.x - g.x, live.z - g.z);
        let hit = live.swinging && live.swingU > 0.25 && live.swingU < 0.78 && dHero < 3.4;
        if (!hit && live.playT - (live.foeHitT[g.id] ?? -99) < 0.5) hit = true;
        if (hit && damageGhostGuard(g, live.x, live.z, 1)) {
          // NUM-165 stage 3A: hurt voice, or its death voice when this hit fells it
          enemyVoice("duskguard", g.hp <= 0 ? "death" : "hurt", g.x, g.z, g.id, 1, g.hp <= 0 ? 0.9 : 0.7);
        }
      }

      const struckHero = stepGhostGuard(g, spot, live.x, live.z, airborneHigh, dt);
      if (g.boomPending) { try { foeDeathBoom(g.x, g.z); } catch { /* ignore */ } }
      // NUM-165 stage 3A: notice when it starts chasing, attack sound when the spear strikes
      {
        const was = guardPhase.current[i];
        if (g.phase === "chase" && was !== "chase") enemyVoice("duskguard", "notice", g.x, g.z, g.id);
        guardPhase.current[i] = g.phase;
      }
      if (struckHero) enemyVoice("duskguard", "attack", g.x, g.z, g.id);
      if (struckHero && live.heroFlash < 0.2 && !live.shieldUp) {
        const gs = useGame.getState();
        const hp = Math.max(2, gs.hp - 2);
        if (hp !== gs.hp) { useGame.setState({ hp }); live.heroFlash = 0.75; try { sfx.ouch(); } catch { /* ignore */ } }
      }

      if (grp) {
        const aliveOrFall = g.phase === "patrol" || g.phase === "chase" || g.phase === "fall";
        grp.visible = aliveOrFall;
        if (aliveOrFall) {
          grp.position.set(g.x - DUSKSPIRE.x, 0.04, g.z - DUSKSPIRE.z);
          grp.rotation.y = g.yaw;
          grp.rotation.z = g.phase === "fall" ? Math.min(1, g.timer / GUARD_FALL_S) * (Math.PI * 0.48) : 0;
        }
      }
      if (fl) {
        fl.children.forEach((ch, idx) => {
          const p = (t * 6.5 + i * 1.7 + idx * 0.9) % 1;
          const base = auraSpots[idx]!;
          ch.position.set(base[0] + Math.sin(t * 9 + idx) * 0.05, base[1] + p * 0.34, base[2]);
          const sc = (1 - p * 0.55) * (0.85 + Math.sin(t * 14 + idx * 2) * 0.22);
          ch.scale.set(sc, sc * 1.35, sc);
        });
      }
      if (sp) {
        const thrust = g.lungeT > 0 ? Math.sin((g.lungeT / 0.28) * Math.PI) * 1.15 : 0;
        sp.position.z = -0.35 - thrust;
      }
      if (cld) {
        cld.visible = g.phase === "cloud";
        if (g.phase === "cloud") {
          const u = Math.min(1, g.timer / GUARD_CLOUD_S);
          cld.position.set(g.x - DUSKSPIRE.x, 0.9 + u * 1.5, g.z - DUSKSPIRE.z);
          const sc = 0.45 + u * 2.8;
          cld.scale.set(sc, sc * (1 - u * 0.25), sc);
        }
      }
    }
  });

  return (
    <group name="duskspire-ghost-guards">
      {GHOST_GUARD_SPOTS.map((s, i) => (
        <group key={s.id}>
          <group ref={(el) => { refs.current[i] = el; }} position={[s.x - DUSKSPIRE.x, 0.04, s.z - DUSKSPIRE.z]}>
            {/* Flat dark-purple armored legs & greaves */}
            <mesh position={[-0.2, 0.42, 0]} castShadow><boxGeometry args={[0.24, 0.84, 0.26]} /><meshStandardMaterial color="#1a0b2e" roughness={0.65} /></mesh>
            <mesh position={[0.2, 0.42, 0]} castShadow><boxGeometry args={[0.24, 0.84, 0.26]} /><meshStandardMaterial color="#1a0b2e" roughness={0.65} /></mesh>
            {/* Armored dark-purple torso & lighter-purple chest plate highlight */}
            <mesh position={[0, 1.24, 0]} castShadow><boxGeometry args={[0.78, 0.92, 0.44]} /><meshStandardMaterial color="#1d0d33" roughness={0.58} /></mesh>
            <mesh position={[0, 1.32, -0.21]}><boxGeometry args={[0.58, 0.56, 0.08]} /><meshStandardMaterial color="#3b1d66" emissive="#2a104a" emissiveIntensity={0.35} roughness={0.48} /></mesh>
            {/* Armored pauldrons & gauntleted arms */}
            <mesh position={[-0.52, 1.56, 0]} castShadow><sphereGeometry args={[0.24, 8, 8]} /><meshStandardMaterial color="#36185e" roughness={0.5} /></mesh>
            <mesh position={[0.52, 1.56, 0]} castShadow><sphereGeometry args={[0.24, 8, 8]} /><meshStandardMaterial color="#36185e" roughness={0.5} /></mesh>
            <mesh position={[-0.5, 1.14, 0]} castShadow><boxGeometry args={[0.2, 0.68, 0.22]} /><meshStandardMaterial color="#1b0c30" roughness={0.6} /></mesh>
            <mesh position={[0.5, 1.14, -0.1]} castShadow><boxGeometry args={[0.2, 0.68, 0.22]} /><meshStandardMaterial color="#1b0c30" roughness={0.6} /></mesh>
            {/* Armored knight helm with crest & glowing light-purple/white eyes */}
            <mesh position={[0, 1.98, 0]} castShadow><boxGeometry args={[0.52, 0.54, 0.52]} /><meshStandardMaterial color="#1c0c32" roughness={0.52} /></mesh>
            <mesh position={[0, 2.32, 0.04]}><boxGeometry args={[0.12, 0.28, 0.46]} /><meshStandardMaterial color="#4a2280" emissive="#6d2bc2" emissiveIntensity={0.55} /></mesh>
            <mesh position={[-0.12, 1.98, -0.27]}><boxGeometry args={[0.11, 0.06, 0.04]} /><meshStandardMaterial color="#faf4ff" emissive="#e5b8ff" emissiveIntensity={2.8} /></mesh>
            <mesh position={[0.12, 1.98, -0.27]}><boxGeometry args={[0.11, 0.06, 0.04]} /><meshStandardMaterial color="#faf4ff" emissive="#e5b8ff" emissiveIntensity={2.8} /></mesh>
            {/* Flickering bright violet flames & wispy shadow-smoke around outline */}
            <group ref={(el) => { flameRefs.current[i] = el; }}>
              {auraSpots.map((pt, idx) => (
                <mesh key={idx} position={[pt[0], pt[1], pt[2]]}>
                  <coneGeometry args={[idx % 2 === 0 ? 0.19 : 0.23, idx % 2 === 0 ? 0.56 : 0.46, 6]} />
                  <meshStandardMaterial
                    color={idx % 2 === 0 ? "#c864ff" : "#5e22a8"}
                    emissive={idx % 2 === 0 ? "#b03aff" : "#401278"}
                    emissiveIntensity={idx % 2 === 0 ? 3.2 : 2.2}
                    transparent
                    opacity={0.95}
                  />
                </mesh>
              ))}
            </group>
            {/* NUM-165 stage 3B: more violet flames rising off the guard */}
            <VioletFlames seed={i * 1.3} fixed={{ cx: 0, cz: 0, r: 0.62, y0: 0.1, h: 2.3 }} />
            {/* Armored soldier spear with glowing violet flame tip */}
            <group ref={(el) => { spearRefs.current[i] = el; }} position={[0.56, 1.32, -0.35]} rotation={[Math.PI * 0.48, 0, 0]}>
              <mesh position={[0, 0, 0]}><cylinderGeometry args={[0.045, 0.055, 3.0, 6]} /><meshStandardMaterial color="#231436" metalness={0.5} roughness={0.45} /></mesh>
              <mesh position={[0, 1.72, 0]}><coneGeometry args={[0.16, 0.66, 6]} /><meshStandardMaterial color="#e09eff" emissive="#b84dff" emissiveIntensity={1.8} metalness={0.3} roughness={0.25} /></mesh>
            </group>
          </group>
          {/* Purple smoke cloud burst on death */}
          <group ref={(el) => { cloudRefs.current[i] = el; }} visible={false}>
            {puffDirs.map((pk, k) => (
              <mesh key={k} position={[pk.dx * 0.65, pk.dy * 0.5, pk.dz * 0.65]}>
                <sphereGeometry args={[pk.r, 8, 8]} />
                <meshStandardMaterial color="#a248f0" emissive="#7622c8" emissiveIntensity={0.95} transparent opacity={0.76} roughness={0.8} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
    </group>
  );
}