// Run 158 SWING_TRAIL (Payton's combat brief 7): the old swing FX were a pale torus "line" floating in front of the
// hero and a glowing circle on the ground at a spin release. Both are gone; the blade itself now leaves a short,
// colourful ribbon along the exact path it cut (sampled from the hero's blade every frame, smoothed with a
// Catmull-Rom pass so a 30 fps iPad still draws a clean curve). Additive vertex colours, no texture, one draw call.
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { melee } from "./meleeFeel";
import { heldGearInfo } from "./spearPose";
import { createWeaponTrail } from "./weaponTrail";
import { splitCoop } from "./splitCoop";

const LVL = ["", "#5aa8ff", "#ffd84a", "#ff4a3a"];

export function SwordTrail() {
  const { scene } = useThree();
  const blades = useRef<THREE.Object3D[]>([]);
  const scan = useRef(0);
  // Player 1 and co-op player 2 each reuse their own trail mesh.
  const trails = useMemo(() => [createWeaponTrail(), createWeaponTrail()], []);
  useEffect(() => () => trails.forEach((t) => t.dispose()), [trails]);

  useFrame((_, dtRaw) => {
    // QA (screenshots/_r158swing.mjs): window.__trailHold freezes the trail so a slow headless shot can catch it.
    if ((window as unknown as { __trailHold?: boolean }).__trailHold) return;
    if (live.paused) return;
    const dt = Math.min(0.1, dtRaw);
    scan.current -= dt;
    const needP2 = splitCoop.on && blades.current.length < 2;
    const missing = blades.current.length === 0 || blades.current.some((b) => !b.parent);
    if ((missing || needP2) && scan.current <= 0) {
      const found: (THREE.Object3D | null)[] = [null, null];
      scene.traverse((o) => {
        if (o.name !== "heroBlade") return;
        let p2 = false;
        for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q.name === "coopP2-nhRoot") p2 = true;
        o.userData.trailP2 = p2;
        const i = p2 ? 1 : 0;
        if (!found[i]) found[i] = o;
      });
      blades.current = found.flatMap((o, i) => {
        if (o) o.userData.trailSlot = i;
        return o ? [o] : [];
      });
      scan.current = 0.5;
    }
    for (let i = 0; i < trails.length; i++) {
      const bl = blades.current.find((o) => o.userData.trailSlot === i) ?? null;
      const info = heldGearInfo(bl);
      const spear = info?.type === "spear";
      const p2 = Boolean(bl?.userData.trailP2);
      let active = false;
      let shown = Boolean(bl);
      if (bl) {
        for (let o: THREE.Object3D | null = bl; o; o = o.parent) {
          if (!o.visible) {
            shown = false;
            break;
          }
        }
      }
      if (bl && shown) {
        if (p2) {
          const u = Number(bl.userData.trailU ?? 0);
          active = Boolean(bl.userData.meleeSwinging) && (spear ? u >= 0.16 && u < 0.6 : u > 0.04 && u < 0.9);
        } else if (live.holding === "sword") {
          active = spear
            ? live.swinging && (live.swingKind === 3 ? live.swingU >= 0.5 : live.swingU >= 0.16 && live.swingU < 0.6)
            : (live.swinging && live.swingU > 0.04 && live.swingU < 0.9) || live.spinning;
        }
      }
      const level = !p2 && live.spinning ? live.spinLvl : 0;
      const seq = p2 ? Number(bl?.userData.trailSeq ?? 0) : melee.seq;
      trails[i]!.update(bl, dt, active, seq,
        info && /fire/.test(info.id) ? "fire" : info && /frost|ice/.test(info.id) ? "ice" : live.blade || "steel",
        level, level > 0 ? LVL[level] ?? "" : "");
    }
  });
  // Keep trail vertices in world space.
  return (
    <>
      {trails.map((t, i) => <primitive key={i} object={t.mesh} />)}
    </>
  );
}

// Run 158 BLADE_GLOW (Payton's combat brief 6): the charge used to float a separate glowing ball beside the hero.
// Now the blade itself glows: two crossed soft-edged cards along the blade (a canvas gradient, additive), ramping
// in with the charge and taking the level colour (blue, then yellow, then red). Sits inside the hero's blade group.
let GLOW_TEX: THREE.CanvasTexture | null = null;
function glowTex() {
  if (GLOW_TEX) return GLOW_TEX;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d")!;
  const img = g.createImageData(64, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 64; x++) {
      const u = (x - 31.5) / 32, v = (y - 127.5) / 128;
      // a capsule falloff: bright core down the middle, soft at the edges and both ends
      const d = Math.sqrt(u * u + Math.pow(Math.max(0, Math.abs(v) - 0.72) / 0.28, 2));
      const a = Math.max(0, 1 - d);
      const k = Math.pow(a, 1.6) + Math.pow(Math.max(0, 1 - d * 3.2), 2) * 0.8;
      const i = (y * 64 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.min(255, k * 255);
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  GLOW_TEX = new THREE.CanvasTexture(c);
  return GLOW_TEX;
}

export function BladeGlow() {
  const g = useRef<THREE.Group>(null);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: glowTex(), color: "#5aa8ff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }),
    [],
  );
  const amt = useRef(0);
  useFrame((_, dt) => {
    if (!g.current) return;
    const lvl = live.charging ? live.chargeLvl : 0;
    const want = live.charging ? Math.min(1, 0.35 + live.chargeU * 0.65) * (lvl > 0 ? 1 : 0.4) : 0;
    amt.current += (want - amt.current) * Math.min(1, dt * 10);
    g.current.visible = amt.current > 0.02;
    if (!g.current.visible) return;
    mat.color.set(LVL[Math.max(1, lvl)]!);
    const pulse = 1 + Math.sin(live.playT * (10 + lvl * 4)) * 0.12;
    mat.opacity = Math.min(1, amt.current * pulse);
    g.current.scale.set(0.8 + amt.current * 0.5 * pulse, 1, 1);
  });
  return (
    <group ref={g} visible={false} position={[0, -0.44, 0]}>
      <mesh material={mat} renderOrder={999}>
        <planeGeometry args={[0.34, 0.86]} />
      </mesh>
      <mesh material={mat} renderOrder={999} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.34, 0.86]} />
      </mesh>
    </group>
  );
}
