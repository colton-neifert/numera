/**
 * NUM-148 TELEPORT LAUNCH PADS: at every waystone arrival spot, a little round pad on the ground with a low wooden
 * picket fence round it (a gap on the outer side). Only a real teleport arrival launches the hero: after he lands on
 * the pad it shoots him high up, and a coil spring pops out under the pad and wobbles back and forth (see shortCine).
 * Walking onto a pad without teleporting does nothing. The low rail fence is solid except for its opening on the side
 * away from the waystone, so he can always walk out (teleportShowRules.collideTeleportFence). Each pad is two merged vertex-coloured meshes; the spring is one mesh per pad, hidden when idle.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useDisposable } from "../useDisposable";
import { fieldHeight } from "../field";
import { live } from "../live";
import { TELEPORT_PADS, PAD_R, FENCE_R, FENCE_POSTS, springStretch, springFade, type PadSpot } from "./teleportPadRules";
import { FENCE_GAP_HALF, markLit, placeColor } from "./teleportShowRules";
import { tpFx } from "../teleportShowFx";

function paint(g: THREE.BufferGeometry, hex: string) {
  const c = new THREE.Color(hex);
  const n = g.getAttribute("position").count;
  const arr = new Float32Array(n * 3);
  for (let i = n; i--; ) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute("uv");
  return g;
}

/** The pad: a stone rim, a teal circle top with a gold ring and a little star in the middle. Local y = 0 at ground. */
function padGeo(p: PadSpot) {
  const parts: THREE.BufferGeometry[] = [];
  const ground = (lx: number, lz: number) => fieldHeight(p.x + lx, p.z + lz);
  const y0 = ground(0, 0);
  const rim = new THREE.CylinderGeometry(PAD_R + 0.16, PAD_R + 0.22, 0.22, 28);
  rim.translate(0, 0.09, 0);
  parts.push(paint(rim, "#9a907c"));
  const top = new THREE.CylinderGeometry(PAD_R, PAD_R, 0.06, 28);
  top.translate(0, 0.22, 0);
  parts.push(paint(top, "#3fb9ad"));
  const ring = new THREE.TorusGeometry(PAD_R * 0.72, 0.045, 6, 32);
  ring.rotateX(Math.PI / 2);
  ring.translate(0, 0.26, 0);
  parts.push(paint(ring, "#f0c95a"));
  const star = new THREE.CylinderGeometry(PAD_R * 0.2, PAD_R * 0.2, 0.03, 5);
  star.translate(0, 0.26, 0);
  parts.push(paint(star, "#fff1b8"));
  // fence: posts with pointed caps and two rails, gap on the side facing away from the stone (-yaw direction)
  const gapA = p.yaw; // outward direction in world; local coords are world-aligned
  const wood = "#a8743f";
  const woodHi = "#c99358";
  const postAt: { x: number; z: number; g: number }[] = [];
  for (let i = 0; i < FENCE_POSTS; i++) {
    const a = (i / FENCE_POSTS) * Math.PI * 2;
    const d = Math.abs(((a - gapA + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (d < FENCE_GAP_HALF) continue; // the opening
    const lx = Math.sin(a) * FENCE_R;
    const lz = Math.cos(a) * FENCE_R;
    const g = ground(lx, lz) - y0;
    postAt.push({ x: lx, z: lz, g });
    const post = new THREE.BoxGeometry(0.13, 0.95, 0.13);
    post.translate(lx, g + 0.45, lz);
    parts.push(paint(post, i % 2 ? wood : woodHi));
    const cap = new THREE.ConeGeometry(0.11, 0.18, 4);
    cap.rotateY(Math.PI / 4);
    cap.translate(lx, g + 1.0, lz);
    parts.push(paint(cap, woodHi));
  }
  const m = mergeGeometries(parts, false)!;
  for (const q of parts) q.dispose();
  m.computeVertexNormals();
  return { geo: m, y0, postAt };
}

/** Rails between neighbouring posts (separate so the gap stays open). */
function railGeo(postAt: { x: number; z: number; g: number }[]) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < postAt.length; i++) {
    const a = postAt[i];
    const b = postAt[(i + 1) % postAt.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len > 1.4) continue; // across the gap
    for (const h of [0.38, 0.74]) {
      const rail = new THREE.BoxGeometry(0.06, 0.09, len + 0.04);
      const mid = new THREE.Vector3((a.x + b.x) / 2, (a.g + b.g) / 2 + h, (a.z + b.z) / 2);
      rail.rotateY(Math.atan2(b.x - a.x, b.z - a.z));
      rail.translate(mid.x, mid.y, mid.z);
      parts.push(paint(rail, "#8d5e31"));
    }
  }
  if (!parts.length) return new THREE.BufferGeometry();
  const m = mergeGeometries(parts, false)!;
  for (const q of parts) q.dispose();
  return m;
}

/** A coil spring of unit height (y 0..1), scaled vertically when it stretches. */
function coilGeo() {
  const pts: THREE.Vector3[] = [];
  const turns = 6;
  const N = turns * 18;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const a = u * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * 0.62, u, Math.sin(a) * 0.62));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, N, 0.075, 6, false);
  return g;
}

const MARK_N = 8;
function marksGeo() {
  const g = new THREE.PlaneGeometry(0.16, 0.34);
  g.rotateX(-Math.PI / 2);
  return g;
}

function OnePad({ p, coil, marks }: { p: PadSpot; coil: THREE.BufferGeometry; marks: THREE.BufferGeometry }) {
  const built = useMemo(() => padGeo(p), [p]);
  const rails = useMemo(() => railGeo(built.postAt), [built]);
  const pad = useDisposable(() => built.geo, [built]);
  const rail = useDisposable(() => rails, [rails]);
  const spring = useRef<THREE.Group>(null);
  const markRef = useRef<THREE.InstancedMesh>(null);
  const tint = useMemo(() => new THREE.Color(placeColor(p.id)), [p.id]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const placed = useRef(false);
  const disc = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const s = live.tpSpring;
    const on = Boolean(s && s.id === p.id);
    const g = spring.current;
    // NUM-148: before the launch the coil sits squashed under the pad top, ready to boing.
    const squash = !on && tpFx.on && tpFx.toPad === p.id && (tpFx.phase === "arrive" || tpFx.phase === "launch");
    if (g && squash) {
      g.visible = true;
      g.scale.set(1.08, 0.16, 1.08);
      g.rotation.set(0, 0, 0);
    } else if (g) {
      g.visible = on;
      if (on && s) {
        const h = springStretch(s.t);
        g.scale.set(1, Math.max(0.05, h), 1);
        const f = springFade(s.t);
        g.scale.x = g.scale.z = 0.6 + 0.4 * f;
        // side-to-side wobble as it bounces
        g.rotation.z = Math.sin(s.t * 9) * 0.08 * Math.exp(-s.t * 0.8);
        g.rotation.x = Math.cos(s.t * 7.3) * 0.06 * Math.exp(-s.t * 0.8);
      }
    }
    const mk = markRef.current;
    if (mk) {
      if (!placed.current) {
        placed.current = true;
        for (let i = 0; i < MARK_N; i++) {
          const a = (i / MARK_N) * Math.PI * 2 + Math.PI / MARK_N;
          dummy.position.set(Math.sin(a) * PAD_R * 0.74, 0.262, Math.cos(a) * PAD_R * 0.74);
          dummy.rotation.set(0, a, 0);
          dummy.updateMatrix();
          mk.setMatrixAt(i, dummy.matrix);
        }
        mk.instanceMatrix.needsUpdate = true;
      }
      const leaving = tpFx.on && tpFx.phase === "out" && tpFx.fromPad === p.id;
      const arriving = tpFx.on && tpFx.toPad === p.id && tpFx.phase !== "out";
      const idle = on && s ? 0.5 * springFade(s.t) : 0;
      for (let i = 0; i < MARK_N; i++) {
        let lit = 0;
        if (leaving) lit = markLit(i, MARK_N, "out", tpFx.u);
        else if (arriving) lit = markLit(i, MARK_N, tpFx.phase, tpFx.u);
        lit = Math.max(lit, idle);
        mk.setColorAt(i, tint.clone().multiplyScalar(0.35 + lit * 1.6));
      }
      if (mk.instanceColor) mk.instanceColor.needsUpdate = true;
    }
    if (disc.current) {
      // the pad top pops up a little with the spring
      disc.current.position.y = on && s ? 0.24 + springStretch(s.t) : 0.24;
    }
  });
  return (
    <group position={[p.x, built.y0, p.z]}>
      <mesh geometry={pad} castShadow receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.85} />
      </mesh>
      <instancedMesh ref={markRef} args={[marks, undefined, MARK_N]} frustumCulled={false}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <mesh geometry={rail} castShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>
      {/* the pad's round top, lifted by the spring while it bounces */}
      <mesh ref={disc} position={[0, 0.24, 0]} visible={false}>
        <cylinderGeometry args={[PAD_R, PAD_R, 0.08, 28]} />
        <meshStandardMaterial color="#3fb9ad" flatShading />
      </mesh>
      <group ref={spring} visible={false} position={[0, 0.2, 0]}>
        <mesh geometry={coil} castShadow>
          <meshStandardMaterial color="#d8dde3" metalness={0.55} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}

export function TeleportPads() {
  const coil = useDisposable(() => coilGeo(), []);
  const marks = useDisposable(() => marksGeo(), []);
  useFrame((_, dt) => {
    const s = live.tpSpring;
    if (!s) return;
    s.t += Math.min(0.05, dt);
    if (s.t > 3.2) live.tpSpring = null;
  });
  return (
    <>
      {TELEPORT_PADS.map((p) => (
        <OnePad key={p.id} p={p} coil={coil} marks={marks} />
      ))}
    </>
  );
}
