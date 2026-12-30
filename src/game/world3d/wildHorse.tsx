/**
 * Run 555 (NUM-95 part 2, Kal): wild horses on the open plains.
 *  - Run up loudly and they bolt; sneak up (crouched, or slow) and press F to climb on.
 *  - An untamed horse bucks! LB / B soothes it ("Whoa, whoa!" + warm sparkles) and builds tame progress.
 *    Too slow and it throws you off (a small hurt and a knock back). Tamed, it rides smoothly (steer with the stick).
 * The hero's position follows live.wildX/Z/Yaw (WorldCanvas), and he sits in the riding pose (actors.tsx).
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { npcSolidAt as npcSolid } from "./npcSolid";
import { heightAt } from "./field";
import { sfx, playHeroVocal } from "../audio";
import { useGame } from "../store";
import { consumeTalkOrSpare } from "../input";
import { lamb as matLamb } from "./mats";
import { sparkAt, puffAt } from "./fx";
import { flyAxes } from "./sapphireBell";
import { horseBodyGeo, horseHeadGeo, horseLowerLegGeo, horseManeGeo, horseNeckGeo, horseTailGeo, horseUpperLegGeo } from "./horseGeo";
import { WILD, WILD_HERD, buckHop, clampPlains, makeWildHorse, stepTame, wildCanMount, wildMount, wildSpooks, type WildHorse } from "./num95a2Rules";

const BODY = horseBodyGeo();
const NECK = horseNeckGeo();
const HEAD = horseHeadGeo();
const MANE = horseManeGeo();
const TAIL = horseTailGeo();
const UP_F = horseUpperLegGeo(true);
const UP_B = horseUpperLegGeo(false);
const LOW = horseLowerLegGeo(false);

function Horse({ idx, tint }: { idx: number; tint: string }) {
  const spot = WILD_HERD[idx]!;
  const root = useRef<THREE.Group>(null);
  const neck = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const w = useRef<WildHorse>(makeWildHorse(spot.x, spot.z, idx * 2.1));
  const speed = useRef(0);
  const wander = useRef({ a: idx * 1.7, t: 0 });
  const hide = matLamb(tint, { vertexColors: true, rim: true });
  useFrame((_, dt0) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.min(dt0, 0.1);
    const H = w.current;
    const riding = live.wildRide === idx;
    H.ph += dt;
    // The rider jumped off (WorldCanvas clears live.wildRide on a jump).
    if (!riding && H.st === "buck") {
      H.st = "bolt";
      H.t = WILD.boltT * 0.6;
    }
    const d = Math.hypot(live.x - H.x, live.z - H.z);
    const sneaking = Boolean(live.crouch) && !live.mounted;
    let spd = 0;
    let hop = 0;
    if (riding && H.st === "buck") {
      const soothe = Boolean(live.wildSoothe);
      live.wildSoothe = false;
      const r = stepTame(H, dt, soothe);
      live.wildTame = H.tame;
      live.hint = "LB / B Soothe";
      if (r.soothed) {
        live.listen = "“Whoa, whoa!”";
        sparkAt(H.x, heightAt(H.x, H.z) + 1.9, H.z, 10);
        sfx.chime();
        playHeroVocal("soothe", 1, 1, 0.7, 500); // NUM-99: the hero says "Whoa, whoa!" in his gender + age voice
      }
      if (r.tamed) {
        live.listen = "It's calm now. The wild horse trusts you!";
        live.hint = "";
        sparkAt(H.x, heightAt(H.x, H.z) + 2.0, H.z, 16);
        sfx.neigh();
      } else if (r.thrown) {
        // Bucked off: a small hurt and a knock back, and the horse bolts.
        live.wildRide = -1;
        const fx = -Math.sin(H.yaw);
        const fz = -Math.cos(H.yaw);
        live.knock = { vx: -fx * WILD.throwKnock, vz: -fz * WILD.throwKnock, t: 0.3 };
        useGame.getState().hurtField(WILD.throwHurt, true);
        puffAt(live.x, live.z, heightAt(live.x, live.z) + 0.2, true);
        live.hint = "The wild horse threw you off!";
        sfx.neigh();
      } else {
        // Bucking: lurch about, kick and hop.
        H.yaw += Math.sin(H.ph * 2.3 + idx) * 2.6 * dt;
        spd = 3.2 + Math.abs(Math.sin(H.ph * 1.7)) * 2.5;
        hop = buckHop(H.ph, H.tame);
      }
    } else if (riding && H.st === "tamed") {
      live.wildSoothe = false;
      H.yaw -= flyAxes.steer * WILD.turnRate * dt;
      const want = flyAxes.throttle > 0 ? flyAxes.throttle * WILD.rideSpeed : flyAxes.throttle * 3;
      speed.current += (want - speed.current) * Math.min(1, dt * 3);
      spd = speed.current;
      hop = Math.abs(Math.sin(H.ph * 7)) * 0.05 * Math.min(1, Math.abs(spd) / 6);
    } else if (H.st === "bolt") {
      H.t -= dt;
      spd = WILD.boltSpeed * Math.min(1, 0.4 + H.t);
      if (H.t <= 0) {
        H.st = H.tamed ? "tamed" : "graze";
        H.homeX = H.x;
        H.homeZ = H.z;
      }
    } else {
      // Grazing (or a tamed horse waiting): a slow amble near home.
      const W0 = wander.current;
      W0.t -= dt;
      if (W0.t <= 0) {
        W0.t = 4 + ((idx * 7 + Math.floor(H.ph)) % 5);
        W0.a = Math.atan2(H.homeX - H.x, H.homeZ - H.z) * 0.5 + Math.sin(H.ph * 0.37 + idx) * 2.2;
      }
      const ah = Math.hypot(H.x - H.homeX, H.z - H.homeZ);
      if ((W0.t % 4) > 2.4 || ah > 10) {
        const want = ah > 10 ? Math.atan2(-(H.homeX - H.x), -(H.homeZ - H.z)) : W0.a;
        let dy = want - H.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        H.yaw += dy * Math.min(1, dt * 1.5);
        spd = 1.1;
      }
      if (!live.house && live.wildRide < 0 && !live.mounted) {
        if (wildSpooks(d, live.groundSpeed ?? live.speed, sneaking, H.tamed)) {
          H.st = "bolt";
          H.t = WILD.boltT;
          H.yaw = Math.atan2(-(H.x - live.x), -(H.z - live.z)) + Math.PI;
          sfx.neigh();
          if (d < 9) live.hint = "It bolted! Sneak up quietly.";
        } else if (wildCanMount(d, live.groundSpeed ?? live.speed, sneaking, H.tamed)) {
          live.hint = H.tamed ? "Ride · F" : "Climb on the wild horse · F";
          if (consumeTalkOrSpare()) {
            live.wildRide = idx;
            wildMount(H);
            live.wildTame = H.tame;
            live.wildSoothe = false;
            speed.current = 0;
            sfx.neigh();
            live.hint = H.tamed ? "" : "LB / B Soothe";
          }
        } else if (d < 8 && !H.tamed) live.hint = "A wild horse. Sneak up quietly.";
      }
    }
    // Move (forward = (-sin yaw, -cos yaw)) and stay on the plains.
    if (spd !== 0) {
      const p = clampPlains(H.x - Math.sin(H.yaw) * spd * dt, H.z - Math.cos(H.yaw) * spd * dt);
      const dx = p.x - H.x;
      const dz = p.z - H.z;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
      let sx = H.x;
      let sz = H.z;
      for (let i = 0; i < steps; i++) {
        const tx = sx + dx / steps;
        const tz = sz + dz / steps;
        const hit = npcSolid(tx, tz);
        sx = hit ? hit.x : tx;
        sz = hit ? hit.z : tz;
      }
      H.x = sx;
      H.z = sz;
    }
    if (riding) {
      live.wildX = H.x;
      live.wildZ = H.z;
      live.wildYaw = H.yaw;
      live.wildHop = hop;
      live.wildSpeed = spd;
    }
    const gy = heightAt(H.x, H.z);
    g.position.set(H.x, gy + hop, H.z);
    g.rotation.set(riding && H.st === "buck" ? Math.sin(H.ph * 6.5) * 0.28 : 0, H.yaw, 0);
    // Legs swing with speed; neck tosses while bucking; tail swishes.
    const gait = Math.min(1, Math.abs(spd) / 6);
    const k = H.ph * (4 + gait * 6);
    legs.current.forEach((L, i) => {
      if (L) L.rotation.x = Math.sin(k + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * (0.15 + gait * 0.5);
    });
    if (neck.current) neck.current.rotation.x = riding && H.st === "buck" ? Math.sin(H.ph * 6.5 + 1) * 0.35 : H.st === "graze" && spd === 0 ? 0.6 : 0;
    if (tail.current) tail.current.rotation.y = Math.sin(H.ph * 3) * 0.3;
  });
  const leg = (side: number, front: boolean, i: number) => (
    <group key={i} ref={(m) => { legs.current[i] = m; }} position={[side * 0.215, front ? 0.88 : 0.9, front ? -0.46 : 0.5]}>
      <mesh geometry={front ? UP_F : UP_B} castShadow>
        {hide}
      </mesh>
      <group position={[0, -0.36, 0]}>
        <mesh geometry={LOW} castShadow>
          {hide}
        </mesh>
        <mesh position={[0, -0.439, 0.02]} castShadow>
          <cylinderGeometry args={[0.078, 0.092, 0.09, 6]} />
          <meshLambertMaterial color="#2a2018" />
        </mesh>
      </group>
    </group>
  );
  return (
    <group ref={root} name="wildHorse" position={[spot.x, heightAt(spot.x, spot.z), spot.z]}>
      <mesh geometry={BODY} castShadow>
        {hide}
      </mesh>
      <group ref={neck} position={[0, 1.18, -0.62]}>
        <mesh geometry={NECK} castShadow>
          {hide}
        </mesh>
        <mesh geometry={MANE}>{hide}</mesh>
        <mesh geometry={HEAD} castShadow>
          {hide}
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 0.127, 0.62, -0.64]}>
            <sphereGeometry args={[0.034, 6, 5]} />
            <meshLambertMaterial color="#1a1410" />
          </mesh>
        ))}
        {[-1, 1].map((sd) => (
          <mesh key={"e" + sd} position={[sd * 0.08, 0.77, -0.5]} rotation={[-0.25, 0, sd * 0.22]} castShadow>
            <coneGeometry args={[0.045, 0.17, 7]} />
            {hide}
          </mesh>
        ))}
      </group>
      <group ref={tail} position={[0, 1.18, 0.8]}>
        <mesh geometry={TAIL} castShadow>
          {hide}
        </mesh>
      </group>
      {leg(-1, true, 0)}
      {leg(1, true, 1)}
      {leg(-1, false, 2)}
      {leg(1, false, 3)}
    </group>
  );
}

export function WildHorses() {
  return (
    <group name="wildHerd">
      {WILD_HERD.map((h, i) => (
        <Horse key={i} idx={i} tint={h.tint} />
      ))}
    </group>
  );
}
