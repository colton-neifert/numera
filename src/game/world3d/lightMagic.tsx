// Run 390 LIGHT: a dark veil in the Mossy Hollow root mouth, a warm orb that parts it, and the teach/hint hook.
// Low-poly on purpose (two curtain halves, one orb, a handful of motes, no point lights) so it stays iPad-safe.
import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { useGame } from "../store";
import { autoAssignC } from "../cButtons";
import { grantMagic, hasMagic, knowsSkill, teachSkill } from "../skills";
import { sfx } from "../audio";
import { ROOT_ARCH } from "./rootArch";
import {
  LIGHT_SITE_ID,
  isNearLightSite,
  lightProgress,
  lightWayOpen,
  siteLit,
  siteLightU,
  canTeachLightAt,
} from "./lightRules";

function teachLightOnce() {
  if (knowsSkill("light")) return;
  if (!hasMagic()) grantMagic();
  teachSkill("light");
  autoAssignC("light");
  live.mp = 1;
  live.banner = "You learned Light! When the green meter is full, press ✨ near the dark mouth.";
  live.bannerMs = 5200;
  sfx.secretFound();
}

function VeilAndOrb() {
  const group = useRef<THREE.Group>(null);
  const left = useRef<THREE.Mesh>(null);
  const right = useRef<THREE.Mesh>(null);
  const veilMat = useRef<THREE.MeshBasicMaterial>(null);
  const veilMatR = useRef<THREE.MeshBasicMaterial>(null);
  const orb = useRef<THREE.Mesh>(null);
  const orbMat = useRef<THREE.MeshBasicMaterial>(null);
  const glowMat = useRef<THREE.MeshBasicMaterial>(null);
  const motes = useRef<THREE.Group>(null);
  const y = heightAt(ROOT_ARCH.x, ROOT_ARCH.z);
  useFrame(({ clock }) => {
    const q = useGame.getState().quests;
    const cleared = useGame.getState().worldsCleared;
    const already = (cleared ?? []).includes("cavern") || siteLit(q);
    const u = already ? 1 : siteLightU(q, live.lightCast);
    const casting = Boolean(live.lightCast && live.lightCast.id === LIGHT_SITE_ID);
    if (group.current) group.current.visible = true;
    const fade = 1 - u;
    const split = u * 1.55;
    if (left.current) {
      left.current.position.x = -0.7 - split;
      left.current.visible = fade > 0.04;
    }
    if (right.current) {
      right.current.position.x = 0.7 + split;
      right.current.visible = fade > 0.04;
    }
    if (veilMat.current) veilMat.current.opacity = 0.97 * fade;
    if (veilMatR.current) veilMatR.current.opacity = 0.97 * fade;
    if (orb.current && orbMat.current) {
      orb.current.visible = casting || (u > 0.05 && u < 0.98);
      const pulse = 0.55 + Math.sin(clock.elapsedTime * 6) * 0.08;
      const s = (0.25 + u * 0.85) * (casting ? pulse + 0.2 : 1);
      orb.current.scale.setScalar(Math.max(0.05, s));
      orbMat.current.opacity = casting ? 0.95 : 0.55 * fade;
    }
    if (glowMat.current) glowMat.current.opacity = already ? 0.22 + Math.sin(clock.elapsedTime * 1.6) * 0.04 : u * 0.28;
    if (motes.current) {
      motes.current.visible = casting;
      const t = clock.elapsedTime;
      motes.current.children.forEach((ch, i) => {
        const a = t * 1.8 + i * 0.7;
        const r = 0.35 + lightProgress(live.lightCast?.t ?? 0) * 0.7;
        ch.position.set(Math.cos(a) * r, 1.2 + (i % 5) * 0.28 + Math.sin(t * 2.4 + i) * 0.1, 0.2 + Math.sin(a) * 0.2);
      });
    }
  });
  return (
    <group ref={group} position={[ROOT_ARCH.x, y, ROOT_ARCH.z]} rotation={[0, ROOT_ARCH.a, 0]}>
      <mesh ref={left} position={[-0.7, 2.15, -0.55]} renderOrder={2}>
        <planeGeometry args={[2.4, 3.9]} />
        <meshBasicMaterial ref={veilMat} color="#0a0614" transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={right} position={[0.7, 2.15, -0.55]} renderOrder={2}>
        <planeGeometry args={[2.4, 3.9]} />
        <meshBasicMaterial ref={veilMatR} color="#0a0614" transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={orb} position={[0, 1.85, -0.75]} visible={false} renderOrder={3}>
        <sphereGeometry args={[0.55, 10, 8]} />
        <meshBasicMaterial ref={orbMat} color="#ffe9a0" transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh position={[0, 2.0, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.15, 20]} />
        <meshBasicMaterial ref={glowMat} color="#ffd878" transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0} />
      </mesh>
      <group ref={motes} visible={false}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.06 + (i % 3) * 0.02, 6, 5]} />
            <meshBasicMaterial color={i % 2 ? "#fff4c0" : "#ffd878"} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function LightMagic() {
  const [, bump] = useState(0);
  useFrame(() => {
    if (live.lightCast) bump((n) => n + 1);
    if (live.house || live.talking || live.cine || live.paused) return;
    const site = ROOT_ARCH;
    if (!isNearLightSite(live.x, live.z, site, 6.2)) return;
    const q = useGame.getState().quests;
    const cleared = useGame.getState().worldsCleared;
    const open = lightWayOpen(q, cleared, live.lightCast);
    if (open) {
      live.hint = live.hint || "The way is lit. Walk in.";
      return;
    }
    // Only teach / hint at the mouth once the roots themselves have opened.
    if ((q?.rootsOpen ?? 0) < 1) return;
    if (!knowsSkill("light")) {
      // Run 406 TEACH_REACH: teach only within cast reach.
      if (canTeachLightAt(live.x, live.z, site)) teachLightOnce();
      else live.hint = live.hint || "The way is dark. Walk up close.";
      return;
    }
    if ((live.mp ?? 0) < 1 - 1e-6) live.hint = live.hint || "The green meter is still filling.";
    else live.hint = live.hint || "The way is dark. Use Light when the green meter is full.";
  });
  return <VeilAndOrb />;
}

