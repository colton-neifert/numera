import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { heightAt, RIDE_AT, vPull } from "./field";
import { live } from "./live";

/**
 * Run 100 (Payton): Gale's hot air balloon, rebuilt. Ten coloured gores (red, gold, sky blue, green, purple twice
 * round) on a rounded envelope that tapers to the mouth, a gold crown ring on top, a load ring at the mouth, four
 * ropes down to a wicker basket with a padded rim (open on top, so the hero stands in it), and a small burner.
 * About 1.6x the old one. Every static part is one merged mesh with vertex colours (one draw call); only the
 * flame is separate so it can flicker. The basket floor is the group origin, as the ride code expects
 * (hero y = ground + balloonH, group y = ground + balloonH).
 */
const GORES = ["#d8433a", "#f2b632", "#4aa6dc", "#4fae54", "#8e5bc6"];
const WICKER = "#c69a58";
const WICKER_DARK = "#8f6a38";
const RIM = "#6a4426";
const ROPE = "#4a3420";
const METAL = "#6c6f74";
const GOLD = "#e8b83a";

/** Old parked spot (live.ts default): moved out to the field. */
const OLD_AT = { ...vPull(2.2, -120) };

function paint(g: THREE.BufferGeometry, color: string) {
  const geo = g.index ? g.toNonIndexed() : g;
  geo.deleteAttribute("uv");
  const c = new THREE.Color(color);
  const n = geo.getAttribute("position").count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, color: string) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return paint(g, color);
}

/** A thin cylinder from a to b. */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, color: string) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, 5, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  const m = a.clone().add(b).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return paint(g, color);
}

function envelope() {
  // Profile (radius, height) from the mouth up to the crown.
  const prof: [number, number][] = [
    [0.52, 3.55], [0.95, 3.9], [1.45, 4.4], [2.05, 5.1], [2.6, 5.95], [2.9, 6.85], [2.98, 7.6],
    [2.86, 8.4], [2.5, 9.15], [1.9, 9.75], [1.15, 10.12], [0.5, 10.3], [0.001, 10.34],
  ];
  const lathe = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 30);
  lathe.computeVertexNormals();
  const geo = lathe.toNonIndexed();
  geo.deleteAttribute("uv");
  const pos = geo.getAttribute("position");
  const col = new Float32Array(pos.count * 3);
  const cs = GORES.map((h) => new THREE.Color(h));
  for (let t = 0; t < pos.count; t += 3) {
    const cx = (pos.getX(t) + pos.getX(t + 1) + pos.getX(t + 2)) / 3;
    const cz = (pos.getZ(t) + pos.getZ(t + 1) + pos.getZ(t + 2)) / 3;
    // LatheGeometry puts a point at (sin phi, cos phi) * r: measure phi the same way so gore edges sit on segment lines.
    const a = (Math.atan2(cx, cz) + Math.PI * 2) % (Math.PI * 2);
    // 30 lathe segments, 10 gores of 3 segments each: a gore's edges sit on segment lines, so stripes are crisp.
    const gore = Math.floor((a / (Math.PI * 2)) * 10 + 1e-4) % 10;
    const c = cs[gore % 5]!;
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (t + k) * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}

function buildBalloon() {
  const parts: THREE.BufferGeometry[] = [envelope()];
  // Crown ring on top and the load ring at the mouth.
  const crown = new THREE.TorusGeometry(0.95, 0.09, 6, 20);
  crown.rotateX(Math.PI / 2);
  crown.translate(0, 10.16, 0);
  parts.push(paint(crown, GOLD));
  const mouth = new THREE.TorusGeometry(0.54, 0.07, 6, 16);
  mouth.rotateX(Math.PI / 2);
  mouth.translate(0, 3.55, 0);
  parts.push(paint(mouth, RIM));
  // Basket: floor, four walls (open top), two darker weave bands, a padded rim.
  const W = 1.62;
  const H = 0.95;
  const T = 0.07;
  parts.push(box(W, 0.08, W, 0, 0.04, 0, WICKER_DARK));
  for (const s of [-1, 1]) {
    parts.push(box(W, H, T, 0, H / 2, s * (W / 2 - T / 2), WICKER));
    parts.push(box(T, H, W - 2 * T, s * (W / 2 - T / 2), H / 2, 0, WICKER));
    for (const y of [0.3, 0.62]) {
      parts.push(box(W + 0.01, 0.07, 0.02, 0, y, s * (W / 2 + 0.005), WICKER_DARK));
      parts.push(box(0.02, 0.07, W + 0.01, s * (W / 2 + 0.005), y, 0, WICKER_DARK));
    }
    parts.push(box(W + 0.1, 0.13, 0.16, 0, H + 0.03, s * (W / 2), RIM));
    parts.push(box(0.16, 0.13, W - 0.06, s * (W / 2), H + 0.03, 0, RIM));
  }
  // Ropes from the mouth ring to the basket's rim corners, and the burner hung between them.
  const top = 3.52;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const a = new THREE.Vector3(sx * 0.38, top, sz * 0.38);
    const b = new THREE.Vector3(sx * (W / 2 - 0.06), H + 0.08, sz * (W / 2 - 0.06));
    parts.push(rod(a, b, 0.022, ROPE));
    // Burner frame: a short strut from each rope in to the burner.
    const f = a.clone().lerp(b, 0.36);
    parts.push(rod(f, new THREE.Vector3(sx * 0.2, f.y, sz * 0.2), 0.02, METAL));
  }
  const burnerY = top - (top - (H + 0.08)) * 0.36;
  const burner = new THREE.CylinderGeometry(0.22, 0.17, 0.3, 10);
  burner.translate(0, burnerY, 0);
  parts.push(paint(burner, METAL));
  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  return { geo: merged, burnerY };
}

export function TownBalloon() {
  const g = useRef<THREE.Group>(null);
  const flame = useRef<THREE.Mesh>(null);
  const stake = useRef<THREE.Group>(null);
  const { geo, burnerY } = useMemo(buildBalloon, []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  useEffect(() => {
    // The balloon used to park in Oakstead (live.ts default). Its home is now out on the field.
    if (!live.balloonRide && Math.hypot(live.balloonX - OLD_AT.x, live.balloonZ - OLD_AT.z) < 0.5) {
      live.balloonX = RIDE_AT.x;
      live.balloonZ = RIDE_AT.z;
    }
    return () => {
      geo.dispose();
      mat.dispose();
    };
  }, [geo, mat]);
  useFrame(({ clock }) => {
    const x = live.balloonRide ? live.x : live.balloonX;
    const z = live.balloonRide ? live.z : live.balloonZ;
    const y0 = heightAt(x, z);
    const parked = 0.02 + Math.sin(clock.elapsedTime * 0.7) * 0.035;
    const h = live.balloonRide ? live.balloonH : parked;
    if (g.current) g.current.position.set(x, y0 + h, z);
    if (flame.current) {
      const hot = live.balloonRide ? 1.35 : 0.85;
      const w = hot * (0.85 + Math.sin(clock.elapsedTime * 16) * 0.16);
      flame.current.scale.set(w, hot * (0.75 + Math.sin(clock.elapsedTime * 21) * 0.28), w);
    }
    if (stake.current) {
      stake.current.visible = !live.balloonRide;
      const sx = live.balloonX + 1.75;
      const sz = live.balloonZ + 0.15;
      stake.current.position.set(sx, heightAt(sx, sz), sz);
    }
    if (!live.balloonRide && !live.house && !live.talking) {
      const d = Math.hypot(live.x - x, live.z - z);
      if (d < 1.8) live.hint = live.balloonTicket ? "Hit F." : "Pay Gale first.";
    }
  });
  return (
    <>
      <group ref={g} position={[live.balloonX, heightAt(live.balloonX, live.balloonZ), live.balloonZ]}>
        <mesh geometry={geo} material={mat} castShadow receiveShadow />
        <mesh ref={flame} position={[0, burnerY + 0.32, 0]}>
          <coneGeometry args={[0.13, 0.42, 6]} />
          <meshLambertMaterial color="#ffb04a" emissive="#ff8a20" emissiveIntensity={1.5} />
        </mesh>
      </group>
      <group ref={stake}>
        <mesh position={[0, 0.42, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.08, 0.84, 6]} />
          <meshLambertMaterial color="#4a3018" />
        </mesh>
        <mesh position={[-0.47, 0.82, -0.07]} rotation={[0, 0.15, Math.PI / 2 - 0.12]}>
          <cylinderGeometry args={[0.02, 0.02, 0.95, 4]} />
          <meshLambertMaterial color="#c4a36e" />
        </mesh>
      </group>
    </>
  );
}
