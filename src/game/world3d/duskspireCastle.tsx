import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { sfx } from "../audio";
import { useGame } from "../store";
import {
  DUSKSPIRE,
  DUSKSPIRE_TOWERS,
  GHOST_GUARD_SPOTS,
  GUARD_CLOUD_S,
  GUARD_FALL_S,
  createGhostGuards,
  damageGhostGuard,
  stepGhostGuard,
  type GhostGuardState,
} from "./duskspireCastleRules";

const CULL_R = 520;
const GUARD_CULL_R = 140;

/**
 * NUM-162 DUSKSPIRE KEEP (Kal Dec 28):
 * Grand island castle covering almost the entire small temperate Duskspire Isle in The Middle Sound,
 * guarded by translucent purple ghostly warriors with spears.
 */
export function DuskspireCastle() {
  const root = useRef<THREE.Group>(null);
  const { x, z, y, wallHalfX: wx, wallHalfZ: wz, wallThick: wt, wallHeight: wh, gateHalfZ: gh, hallHalfX: hx, hallHalfZ: hz, hallHeight: hh } = DUSKSPIRE;
  const westSegLen = wz - gh;
  const westSegOff = gh + westSegLen * 0.5;

  const merlons = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let dx = -wx + 4; dx <= wx - 4; dx += 6.5) {
      out.push([dx, wh + 0.85, wz], [dx, wh + 0.85, -wz]);
    }
    for (let dz = -wz + 4; dz <= wz - 4; dz += 6.5) {
      out.push([wx, wh + 0.85, dz]);
      if (Math.abs(dz) > gh + 2.5) out.push([-wx, wh + 0.85, dz]);
    }
    return out;
  }, [wx, wz, wh, gh]);

  useFrame(() => {
    const g = root.current;
    if (!g) return;
    const vis = !live.house && !live.dungeon && (!live.realm || live.realm === "surface") && Math.hypot(live.x - x, live.z - z) < CULL_R;
    g.visible = vis;
  });

  const dockLen = DUSKSPIRE.dockX1 - DUSKSPIRE.dockX0;
  const dockCx = (DUSKSPIRE.dockX0 + DUSKSPIRE.dockX1) * 0.5 - x;

  return (
    <group ref={root} position={[x, y, z]} name="duskspire-castle">
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[wx * 1.94, 0.14, wz * 1.94]} />
        <meshStandardMaterial color="#7a7874" roughness={0.92} />
      </mesh>
      <mesh position={[-wx * 0.5, 0.14, 0]} receiveShadow>
        <boxGeometry args={[wx * 0.92, 0.06, 7.6]} />
        <meshStandardMaterial color="#9a9588" roughness={0.88} />
      </mesh>
      <mesh position={[0, wh * 0.5, wz]} castShadow receiveShadow>
        <boxGeometry args={[wx * 2, wh, wt]} />
        <meshStandardMaterial color="#6e6d74" roughness={0.88} />
      </mesh>
      <mesh position={[0, wh * 0.5, -wz]} castShadow receiveShadow>
        <boxGeometry args={[wx * 2, wh, wt]} />
        <meshStandardMaterial color="#6e6d74" roughness={0.88} />
      </mesh>
      <mesh position={[wx, wh * 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[wt, wh, wz * 2]} />
        <meshStandardMaterial color="#6e6d74" roughness={0.88} />
      </mesh>
      <mesh position={[-wx, wh * 0.5, -westSegOff]} castShadow receiveShadow>
        <boxGeometry args={[wt, wh, westSegLen]} />
        <meshStandardMaterial color="#6e6d74" roughness={0.88} />
      </mesh>
      <mesh position={[-wx, wh * 0.5, westSegOff]} castShadow receiveShadow>
        <boxGeometry args={[wt, wh, westSegLen]} />
        <meshStandardMaterial color="#6e6d74" roughness={0.88} />
      </mesh>
      <mesh position={[-wx, wh - 1.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[wt + 1.4, 3.2, gh * 2 + 2.4]} />
        <meshStandardMaterial color="#585660" roughness={0.86} />
      </mesh>
      <mesh position={[-wx - 0.6, wh - 3.6, 0]}>
        <boxGeometry args={[0.35, 1.8, gh * 1.9]} />
        <meshStandardMaterial color="#2f2b36" metalness={0.5} roughness={0.5} />
      </mesh>
      {merlons.map((p, i) => (
        <mesh key={i} position={p} castShadow>
          <boxGeometry args={[2.2, 1.7, 2.2]} />
          <meshStandardMaterial color="#7d7c84" roughness={0.9} />
        </mesh>
      ))}
      {DUSKSPIRE_TOWERS.map((t, i) => (
        <group key={i} position={[t.x - x, 0, t.z - z]}>
          <mesh position={[0, t.h * 0.5, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[t.r * 0.94, t.r * 1.04, t.h, 12]} />
            <meshStandardMaterial color="#66656e" roughness={0.88} />
          </mesh>
          <mesh position={[0, t.h + 4.4, 0]} castShadow>
            <coneGeometry args={[t.r * 1.15, 8.8, 12]} />
            <meshStandardMaterial color="#3c3456" roughness={0.78} />
          </mesh>
          <mesh position={[0, t.h + 9.4, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 3.2, 6]} />
            <meshStandardMaterial color="#d8c088" metalness={0.4} roughness={0.5} />
          </mesh>
          <mesh position={[1.1, t.h + 10.1, 0]}>
            <boxGeometry args={[2.2, 0.95, 0.12]} />
            <meshStandardMaterial color="#7a3eb8" emissive="#421b6e" emissiveIntensity={0.35} roughness={0.7} />
          </mesh>
        </group>
      ))}
      <group position={[0, 0, 0]}>
        <mesh position={[0, hh * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[hx * 2, hh, hz * 2]} />
          <meshStandardMaterial color="#76737d" roughness={0.85} />
        </mesh>
        <mesh position={[0, hh + 3.8, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[hx * 1.18, 7.6, 4]} />
          <meshStandardMaterial color="#3a3052" roughness={0.75} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s} position={[-hx + 2.2, 0, s * (hz - 2.2)]}>
            <mesh position={[0, (hh + 7) * 0.5, 0]} castShadow>
              <cylinderGeometry args={[2.8, 3.2, hh + 7, 10]} />
              <meshStandardMaterial color="#5f5d68" roughness={0.86} />
            </mesh>
            <mesh position={[0, hh + 10.2, 0]} castShadow>
              <coneGeometry args={[3.5, 6.8, 10]} />
              <meshStandardMaterial color="#352a4c" roughness={0.74} />
            </mesh>
          </group>
        ))}
        <mesh position={[-hx - 0.35, 3.2, 0]}>
          <boxGeometry args={[0.9, 6.4, 4.6]} />
          <meshStandardMaterial color="#462f1e" roughness={0.85} />
        </mesh>
        <mesh position={[-hx - 0.55, 6.6, 0]}>
          <boxGeometry args={[1.3, 1.0, 5.6]} />
          <meshStandardMaterial color="#9c8a66" roughness={0.72} />
        </mesh>
        {[-3.4, 3.4].map((dz, idx) => (
          <group key={idx} position={[-hx - 1.6, 0, dz]}>
            <mesh position={[0, 1.1, 0]} castShadow>
              <cylinderGeometry args={[0.55, 0.72, 2.2, 8]} />
              <meshStandardMaterial color="#4b4852" roughness={0.85} />
            </mesh>
            <mesh position={[0, 2.55, 0]}>
              <sphereGeometry args={[0.55, 8, 8]} />
              <meshStandardMaterial color="#c47aff" emissive="#9b4dff" emissiveIntensity={1.6} />
            </mesh>
          </group>
        ))}
      </group>
      <group position={[dockCx, -y - 1.2, 0]}>
        <mesh position={[0, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[dockLen, 0.45, DUSKSPIRE.dockHalfW * 2]} />
          <meshStandardMaterial color="#7b5836" roughness={0.9} />
        </mesh>
        {[-0.42, -0.14, 0.14, 0.42].map((f, i) => (
          <group key={i} position={[dockLen * f, -1.6, 0]}>
            <mesh position={[0, 0, -DUSKSPIRE.dockHalfW + 0.35]}>
              <cylinderGeometry args={[0.24, 0.28, 3.8, 7]} />
              <meshStandardMaterial color="#583c24" roughness={0.92} />
            </mesh>
            <mesh position={[0, 0, DUSKSPIRE.dockHalfW - 0.35]}>
              <cylinderGeometry args={[0.24, 0.28, 3.8, 7]} />
              <meshStandardMaterial color="#583c24" roughness={0.92} />
            </mesh>
          </group>
        ))}
      </group>
      <DuskspireGuards />
    </group>
  );
}

function DuskspireGuards() {
  const states = useRef<GhostGuardState[]>(createGhostGuards());
  const refs = useRef<(THREE.Group | null)[]>([]);
  const cloudRefs = useRef<(THREE.Group | null)[]>([]);
  const spearRefs = useRef<(THREE.Group | null)[]>([]);

  const puffDirs = useMemo(
    () =>
      Array.from({ length: 10 }, (_, k) => {
        const a = (k / 10) * Math.PI * 2;
        return { dx: Math.cos(a), dz: Math.sin(a), dy: 0.4 + (k % 3) * 0.45, r: 0.45 + (k % 3) * 0.18 };
      }),
    [],
  );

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

      if (g.phase === "patrol" || g.phase === "chase") {
        const dHero = Math.hypot(live.x - g.x, live.z - g.z);
        let hit = live.swinging && live.swingU > 0.25 && live.swingU < 0.78 && dHero < 3.4;
        if (!hit && live.playT - (live.foeHitT[g.id] ?? -99) < 0.5) hit = true;
        if (hit && damageGhostGuard(g, live.x, live.z, 1)) {
          try { sfx.hit?.(); } catch { /* ignore */ }
        }
      }

      const struckHero = stepGhostGuard(g, spot, live.x, live.z, airborneHigh, dt);
      if (g.boomPending) {
        try { sfx.bomb(); } catch { /* ignore */ }
      }
      if (struckHero && live.heroFlash < 0.2 && !live.shieldUp) {
        const gs = useGame.getState();
        const hp = Math.max(2, gs.hp - 2);
        if (hp !== gs.hp) {
          useGame.setState({ hp });
          live.heroFlash = 0.75;
          try { sfx.ouch(); } catch { /* ignore */ }
        }
      }

      if (grp) {
        const aliveOrFall = g.phase === "patrol" || g.phase === "chase" || g.phase === "fall";
        grp.visible = aliveOrFall;
        if (aliveOrFall) {
          const hover = g.phase === "fall" ? 0 : 0.35 + Math.sin(t * 2.8 + i * 1.4) * 0.16;
          grp.position.set(g.x - DUSKSPIRE.x, hover, g.z - DUSKSPIRE.z);
          grp.rotation.y = g.yaw;
          grp.rotation.z = g.phase === "fall" ? Math.min(1, g.timer / GUARD_FALL_S) * (Math.PI * 0.48) : 0;
        }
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
          const sc = 0.4 + u * 2.6;
          cld.scale.set(sc, sc * (1 - u * 0.25), sc);
        }
      }
    }
  });

  return (
    <group name="duskspire-ghost-guards">
      {GHOST_GUARD_SPOTS.map((s, i) => (
        <group key={s.id}>
          <group ref={(el) => { refs.current[i] = el; }} position={[s.x - DUSKSPIRE.x, 0.35, s.z - DUSKSPIRE.z]}>
            <mesh position={[0, 1.05, 0]} castShadow>
              <coneGeometry args={[0.62, 1.9, 9]} />
              <meshStandardMaterial color="#7e38c9" emissive="#4d1a8a" emissiveIntensity={0.65} transparent opacity={0.82} roughness={0.45} />
            </mesh>
            <mesh position={[0, 1.62, 0]}>
              <boxGeometry args={[1.08, 0.34, 0.56]} />
              <meshStandardMaterial color="#57228f" emissive="#3c1468" emissiveIntensity={0.5} transparent opacity={0.88} roughness={0.4} />
            </mesh>
            <mesh position={[0, 2.08, 0]}>
              <sphereGeometry args={[0.38, 10, 10]} />
              <meshStandardMaterial color="#6728a8" emissive="#3b1266" emissiveIntensity={0.6} transparent opacity={0.88} roughness={0.4} />
            </mesh>
            <mesh position={[-0.13, 2.1, -0.32]}>
              <sphereGeometry args={[0.07, 6, 6]} />
              <meshStandardMaterial color="#f2d8ff" emissive="#e4a8ff" emissiveIntensity={2.2} />
            </mesh>
            <mesh position={[0.13, 2.1, -0.32]}>
              <sphereGeometry args={[0.07, 6, 6]} />
              <meshStandardMaterial color="#f2d8ff" emissive="#e4a8ff" emissiveIntensity={2.2} />
            </mesh>
            <group ref={(el) => { spearRefs.current[i] = el; }} position={[0.56, 1.38, -0.35]} rotation={[Math.PI * 0.48, 0, 0]}>
              <mesh position={[0, 0, 0]}>
                <cylinderGeometry args={[0.045, 0.055, 2.8, 6]} />
                <meshStandardMaterial color="#2b2038" metalness={0.5} roughness={0.5} />
              </mesh>
              <mesh position={[0, 1.62, 0]}>
                <coneGeometry args={[0.15, 0.62, 6]} />
                <meshStandardMaterial color="#d28aff" emissive="#a84dff" emissiveIntensity={1.4} metalness={0.3} roughness={0.25} />
              </mesh>
            </group>
          </group>
          <group ref={(el) => { cloudRefs.current[i] = el; }} visible={false}>
            {puffDirs.map((p, k) => (
              <mesh key={k} position={[p.dx * 0.65, p.dy * 0.5, p.dz * 0.65]}>
                <sphereGeometry args={[p.r, 8, 8]} />
                <meshStandardMaterial color="#9c48e8" emissive="#6d22b8" emissiveIntensity={0.85} transparent opacity={0.72} roughness={0.8} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
    </group>
  );
}