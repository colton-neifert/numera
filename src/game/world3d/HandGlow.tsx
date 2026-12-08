/**
 * Run 420 polish: the First Spark glow on the hero's raised right hand (story cutscenes). Emissive warm-white/gold
 * hand, a small additive halo sprite and a tiny gold star mark. Parented to the hand bone so it follows the pose.
 * One group, reused (iPad-safe). live.handGlow 0..1.
 */
import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { softDot } from "./softDot";

let starTex: THREE.CanvasTexture | null = null;
function star(): THREE.CanvasTexture | null {
  if (starTex) return starTex;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.translate(32, 32);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 28 : 11;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fillStyle = "#fff4c0";
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = "#f0b830";
  g.stroke();
  starTex = new THREE.CanvasTexture(c);
  starTex.needsUpdate = true;
  return starTex;
}

const EMISSIVE = new THREE.Color("#ffcf6a");

export function HandGlow() {
  const scene = useThree((s) => s.scene);
  const fx = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Sprite>(null);
  const mark = useRef<THREE.Sprite>(null);
  const hand = useRef<THREE.Object3D | null>(null);
  const lit = useRef<{ m: THREE.MeshStandardMaterial; e: THREE.Color; i: number }[]>([]);
  const k = useRef(0);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  const findHand = () => {
    let h: THREE.Object3D | null = null;
    scene.traverse((o) => {
      if (!h && o.name === "heroHandR") h = o;
    });
    return h as THREE.Object3D | null;
  };
  const collect = (h: THREE.Object3D) => {
    lit.current = [];
    h.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (!m || Array.isArray(m)) return;
      const s = m as THREE.MeshStandardMaterial;
      if (s.emissive) lit.current.push({ m: s, e: s.emissive.clone(), i: s.emissiveIntensity ?? 1 });
    });
  };

  useFrame(({ clock }, dt) => {
    const want = live.handGlow ?? 0;
    k.current += (want - k.current) * (1 - Math.exp(-Math.min(0.1, dt) * 6));
    const v = k.current < 0.01 ? 0 : k.current;
    const f = fx.current;
    if (!f) return;
    if (v === 0) {
      f.visible = false;
      for (const l of lit.current) {
        l.m.emissive.copy(l.e);
        l.m.emissiveIntensity = l.i;
      }
      lit.current = [];
      return;
    }
    if (!hand.current || !hand.current.parent) {
      hand.current = findHand();
      if (hand.current) collect(hand.current);
    }
    const h = hand.current;
    if (!h) {
      f.visible = false;
      return;
    }
    if (f.parent !== h) h.add(f);
    f.visible = true;
    const pulse = 0.85 + Math.sin(clock.elapsedTime * 7) * 0.15;
    for (const l of lit.current) {
      l.m.emissive.lerpColors(l.e, EMISSIVE, v);
      l.m.emissiveIntensity = l.i + v * 1.6 * pulse;
    }
    if (halo.current) {
      const s = (0.26 + 0.05 * pulse) * v;
      halo.current.scale.set(s, s, 1);
      (halo.current.material as THREE.SpriteMaterial).opacity = 0.85 * v;
    }
    if (mark.current) {
      const s = 0.11 * v;
      mark.current.scale.set(s, s, 1);
      (mark.current.material as THREE.SpriteMaterial).opacity = v;
      mark.current.material.rotation = clock.elapsedTime * 0.8;
    }
    void tmp;
  });

  return (
    <group ref={fx} visible={false} position={[0, -0.05, -0.07]}>
      <sprite ref={halo}>
        <spriteMaterial map={softDot()} color="#ffd98a" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite ref={mark} position={[0, 0, -0.02]} renderOrder={5}>
        <spriteMaterial map={star()} transparent opacity={0} depthWrite={false} depthTest={false} toneMapped={false} />
      </sprite>
    </group>
  );
}
