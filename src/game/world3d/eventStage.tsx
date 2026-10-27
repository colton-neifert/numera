import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { BONES, CAMP, CARAVAN, EV, STALL, eventClock, eventRows, eventState } from "./worldEvents";
import { BoneFolk } from "./skeletonMesh";
import { HERO_LOOK, Humanoid, type HumanLook } from "./actors";

// Run 158 PLACEHOLDER_FOLK (Payton): the travellers were box bodies with cube heads round a brown box "cart", and the
// smoke was a stack of dark cubes. Now real townsfolk figures, a plank cart on spoked wheels, soft fading smoke puffs,
// a ridge tent and an awning stall.
const TRADER: HumanLook = { ...HERO_LOOK, tunic: "#6a5038", shirt: "#e8d8b8", kit: "vest", hair: "#5a3a22", beard: true, hat: "#7a5a34", pants: "#3a3028", pantsOwn: true, build: "stocky" };
const DRIVER: HumanLook = { ...HERO_LOOK, tunic: "#3e4a62", shirt: "#d8d0bc", kit: "apron", apron: "#c8b898", hair: "#2a1e16", pants: "#3a3a3a", pantsOwn: true, build: "tall" };
const HELPER: HumanLook = { ...HERO_LOOK, tunic: "#7a6848", shirt: "#efe6d4", kit: "dress", longHair: true, hair: "#a8742e", pants: "#7a6848", pantsOwn: true };
const ROGUE_A: HumanLook = { ...HERO_LOOK, tunic: "#3a3430", shirt: "#5a5048", kit: "cloak", hair: "#1e1a16", pants: "#2a2622", pantsOwn: true, build: "slim" };
const ROGUE_B: HumanLook = { ...HERO_LOOK, tunic: "#4a3a30", shirt: "#6a5a48", kit: "cloak", hair: "#3a2a1e", mustache: true, pants: "#2e2a26", pantsOwn: true };

function Folk({ look, x = 0, z = 0, yaw = 0 }: { look: HumanLook; x?: number; z?: number; yaw?: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, yaw, 0]}>
      <Humanoid look={look} moodId="smile" />
    </group>
  );
}

function Wheel({ x, z, broken }: { x: number; z: number; broken?: boolean }) {
  return (
    <group position={[x, 0.36, z]} rotation={[0, 0, Math.PI / 2]}>
      <mesh castShadow>
        <torusGeometry args={[0.32, 0.05, 6, 14]} />
        {lamb("#3a2a1c", { kind: "wood" })}
      </mesh>
      {(broken ? [0, 1] : [0, 1, 2, 3]).map((i) => (
        <mesh key={i} rotation={[0, (i * Math.PI) / 4, 0]}>
          <boxGeometry args={[0.035, 0.035, 0.6]} />
          {lamb("#5a4028", { kind: "wood" })}
        </mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 0.14, 8]} />
        {lamb("#4a3a2a", { kind: "wood" })}
      </mesh>
    </group>
  );
}

function Cart({ wreck }: { wreck: boolean }) {
  const wood = wreck ? "#5a4030" : "#8a5a32";
  return (
    <group rotation={[0, 0, wreck ? 0.16 : 0]}>
      {/* Bed of planks, low side boards, two shafts forward. */}
      <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.3, 0.08, 2.0]} />
        {lamb(wood, { kind: "wood" })}
      </mesh>
      {[-0.63, 0.63].map((x) => (
        <mesh key={x} position={[x, 0.8, 0]} castShadow>
          <boxGeometry args={[0.05, 0.3, 2.0]} />
          {lamb("#6a4a28", { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 0.8, -0.98]} castShadow>
        <boxGeometry args={[1.3, 0.3, 0.05]} />
        {lamb("#6a4a28", { kind: "wood" })}
      </mesh>
      {[-0.4, 0.4].map((x) => (
        <mesh key={x} position={[x, 0.5, 1.55]} rotation={[0.12, 0, 0]} castShadow>
          <boxGeometry args={[0.06, 0.06, 1.3]} />
          {lamb("#5a4028", { kind: "wood" })}
        </mesh>
      ))}
      {/* Cargo: a crate and two tied sacks. */}
      <mesh position={[-0.25, 0.9, -0.4]} rotation={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.5, 0.48, 0.5]} />
        {lamb("#9a7448", { kind: "wood" })}
      </mesh>
      {[[0.3, -0.3], [0.25, 0.35]].map(([x, z], i) => (
        <mesh key={i} position={[x!, 0.86, z!]} rotation={[Math.PI / 2, 0, 0.3]} castShadow>
          <cylinderGeometry args={[0.2, 0.24, 0.5, 7]} />
          {lamb("#c8b088", { kind: "cloth" })}
        </mesh>
      ))}
      <Wheel x={0.72} z={0.45} />
      <Wheel x={-0.72} z={0.45} broken={wreck} />
      <Wheel x={0.72} z={-0.55} />
      {!wreck ? <Wheel x={-0.72} z={-0.55} /> : null}
    </group>
  );
}

function Smoke() {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const k = g.current;
    if (!k) return;
    k.children.forEach((c, i) => {
      const u = (clock.elapsedTime * 0.35 + i / 4) % 1;
      c.position.set(0.2 + Math.sin(u * 5 + i) * 0.25, 1.4 + u * 3.2, -0.2 + u * 0.4);
      c.scale.setScalar(0.35 + u * 0.9);
      const m = (c as THREE.Mesh).material as THREE.MeshLambertMaterial;
      m.opacity = 0.5 * (1 - u);
    });
  });
  return (
    <group ref={g}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i}>
          <dodecahedronGeometry args={[0.6, 0]} />
          <meshLambertMaterial color="#8a847c" transparent opacity={0.4} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Tent() {
  return (
    <group>
      {/* A ridge tent: two cloth slopes over a ridge pole, open at the front. */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.48, 0.62, 0]} rotation={[0, 0, s * -0.86]} castShadow receiveShadow>
          <boxGeometry args={[1.5, 0.04, 1.6]} />
          {lamb("#8a7a58", { kind: "cloth" })}
        </mesh>
      ))}
      <mesh position={[0, 1.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 1.8, 6]} />
        {lamb("#4a3220", { kind: "wood" })}
      </mesh>
    </group>
  );
}

function Stall() {
  return (
    <group>
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.4, 0.08, 0.7]} />
        {lamb("#8a5a32", { kind: "wood" })}
      </mesh>
      {[-0.65, 0.65].map((x) => (
        <mesh key={x} position={[x, 0.75, -0.3]} castShadow>
          <boxGeometry args={[0.07, 1.5, 0.07]} />
          {lamb("#5a4028", { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 1.5, 0]} rotation={[0.35, 0, 0]} castShadow>
        <boxGeometry args={[1.6, 0.04, 1.0]} />
        {lamb("#c45a3a", { kind: "cloth" })}
      </mesh>
      {[-0.35, 0, 0.35].map((x, i) => (
        <mesh key={x} position={[x, 0.62, 0.05]} castShadow>
          <dodecahedronGeometry args={[0.1, 0]} />
          {lamb(["#c03a2a", "#e0b03a", "#6a9a3a"][i]!)}
        </mesh>
      ))}
    </group>
  );
}

export function WorldEvents() {
  const cart = useRef<THREE.Group>(null);
  const band = useRef<THREE.Group>(null);
  const bones = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const st = eventState("caravan");
    if (cart.current) {
      const show = st === EV.spawning || st === EV.active || st === EV.escalating || st === EV.failed;
      cart.current.visible = show;
      const walk = st === EV.active ? Math.min(8, eventClock("caravan") * 0.7) : st === EV.escalating ? 8 : 0;
      const y = heightAt(CARAVAN.x, CARAVAN.z + walk);
      cart.current.position.set(CARAVAN.x, y, CARAVAN.z + walk);
    }
    if (band.current) {
      const on = eventState("caravan") === EV.escalating;
      band.current.visible = on;
      const u = Math.min(1, eventClock("caravan") / 6);
      band.current.position.set(CARAVAN.x + 7 - u * 5, heightAt(CARAVAN.x + 4, CARAVAN.z + 8), CARAVAN.z + 8);
    }
    if (bones.current) {
      const b = eventState("bones");
      bones.current.visible = b === EV.spawning || b === EV.active;
      const y = heightAt(BONES.x, BONES.z);
      bones.current.position.set(BONES.x, y, BONES.z);
    }
    if (arm.current) arm.current.rotation.z = Math.sin(t * 6) * 0.6;
  });
  const smoke = eventState("caravan") === EV.spawning;
  const wreck = eventState("caravan") === EV.failed;
  const stall = eventState("caravan") === EV.aftermath;
  const campOn = eventState("camp") === EV.spawning || eventState("camp") === EV.active || eventState("camp") === EV.resolved;
  return (
    <group>
      <group ref={cart}>
        <Cart wreck={wreck} />
        <Folk look={TRADER} x={-1.2} z={0.4} yaw={-0.6} />
        <Folk look={DRIVER} x={1.2} z={-0.2} yaw={0.5} />
        <Folk look={HELPER} x={0.2} z={1.7} yaw={Math.PI} />
        {smoke ? <Smoke /> : null}
      </group>
      <group ref={band}>
        <Folk look={ROGUE_A} yaw={-Math.PI / 2} />
        <Folk look={ROGUE_B} x={1.1} z={0.4} yaw={-Math.PI / 2} />
      </group>
      {campOn
        ? [0, 1, 2, 3, 4].map((i) => {
            const x = CARAVAN.x + ((CAMP.x - CARAVAN.x) * (i + 1)) / 6;
            const z = CARAVAN.z + ((CAMP.z - CARAVAN.z) * (i + 1)) / 6;
            return (
              <mesh key={i} position={[x, heightAt(x, z) + 0.05, z]}>
                <boxGeometry args={[0.28, 0.06, 0.45]} />
                {lamb("#3a3228")}
              </mesh>
            );
          })
        : null}
      {campOn ? (
        <group position={[CAMP.x, heightAt(CAMP.x, CAMP.z), CAMP.z]}>
          <Tent />
        </group>
      ) : null}
      {stall ? (
        <group position={[STALL.x, heightAt(STALL.x, STALL.z), STALL.z]}>
          <Stall />
          <Folk look={TRADER} x={0} z={-0.75} />
        </group>
      ) : null}
      <group ref={bones}>
        <group position={[-0.7, 0, 0]}>
          <BoneFolk horns walk={false} />
        </group>
        <group position={[0.75, 0, 0.15]}>
          <BoneFolk hat cloth="#3a4038" sword walk={false} />
        </group>
      </group>
      <EventDebug />
    </group>
  );
}

function EventDebug() {
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const el = document.createElement("div");
    el.style.cssText =
      "display:none;position:fixed;left:8px;bottom:8px;z-index:40;padding:6px 8px;background:rgba(12,10,8,0.82);color:#efe6d4;font:11px ui-monospace,monospace;white-space:pre;pointer-events:none";
    document.body.appendChild(el);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Backquote") live.eventDebug = !live.eventDebug;
    };
    window.addEventListener("keydown", onKey);
    const id = window.setInterval(() => {
      const on = live.eventDebug;
      el.style.display = on ? "block" : "none";
      if (!on) return;
      el.textContent = eventRows()
        .map((r) => `${r.id}  state ${r.state}  t ${r.t.toFixed(1)}  realm ${live.realm || "surface"}`)
        .join("\n");
    }, 400);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("keydown", onKey);
      el.remove();
    };
  }, []);
  return null;
}
