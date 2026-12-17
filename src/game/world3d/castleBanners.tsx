import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { CASTLE_FIELD, castleFieldD, heightAt } from "./field";

/**
 * Run 120: the castle's banners were two small flags on poles by the moat; walking up, nothing on the walls said
 * "royal castle". Now four long hanging banners: one on each gatehouse tower face either side of the arch, and two
 * higher and bigger on the keep's facade behind, deep red with a gold border and a gold crown, swallowtail hem,
 * swaying slowly. 4 meshes sharing one material and texture (drawn once on a canvas); shown within 260 m.
 */
type B = { x: number; z: number; w: number; h: number; pole: number; phase: number };
/**
 * NUM-89 Run 552 GROUNDED_BANNERS (Kal): the four crown banners hung at fixed heights (12.8 m / 22.2 m) where the
 * ground is about 4.4 m, so they floated in the air with nothing holding them. Each now hangs from the crossbar of its
 * own wooden pole, rooted in the ground under it (heightAt), and they are scaled to a pole-sized banner.
 */
export const BANNER_POLE_SINK = 0.45;
export const BANNERS: B[] = [
  { x: -7.6, z: 67.0, w: 1.35, h: 3.3, pole: 5.0, phase: 0 },
  { x: 7.6, z: 67.0, w: 1.35, h: 3.3, pole: 5.0, phase: 1.7 },
  { x: -6.4, z: 93.0, w: 1.5, h: 3.8, pole: 5.6, phase: 0.9 },
  { x: 6.4, z: 93.0, w: 1.5, h: 3.8, pole: 5.6, phase: 2.6 },
];
/** World y of a banner's crossbar (its top edge): the pole's foot on the ground plus the pole height. */
export function bannerTop(b: B) {
  return heightAt(b.x, b.z) + b.pole;
}

function bannerTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 320;
  const g = c.getContext("2d")!;
  g.fillStyle = "#9e1f24";
  g.fillRect(0, 0, 128, 320);
  g.strokeStyle = "#e3b444";
  g.lineWidth = 9;
  g.strokeRect(9, 9, 110, 302);
  // Crown: band, five points with balls, a jewel.
  g.fillStyle = "#f0c24e";
  g.fillRect(28, 150, 72, 20);
  g.beginPath();
  g.moveTo(28, 152);
  [[28, 104], [46, 132], [64, 96], [82, 132], [100, 104], [100, 152]].forEach(([x, y]) => g.lineTo(x!, y!));
  g.closePath();
  g.fill();
  for (const [x, y] of [[28, 100], [64, 90], [100, 100]]) {
    g.beginPath();
    g.arc(x!, y!, 7, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#3a6ad0";
  g.beginPath();
  g.arc(64, 160, 6, 0, Math.PI * 2);
  g.fill();
  // A band of gold below, like a trim.
  g.fillStyle = "#e3b444";
  g.fillRect(9, 220, 110, 8);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Unit banner: top edge at y 0, hangs to y -1, 1 wide, swallowtail notch cut up the middle of the hem. */
function bannerGeo() {
  const g = new THREE.PlaneGeometry(1, 1, 2, 10).translate(0, -0.5, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.99 && Math.abs(p.getX(i)) < 0.01) p.setY(i, -0.86);
  g.computeVertexNormals();
  return g;
}

export function CastleBanners() {
  const { geo, mat, uni, rod, post } = useMemo(() => {
    const uni = { uTime: { value: 0 } };
    const mat = new THREE.MeshLambertMaterial({ map: bannerTexture(), side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uni.uTime;
      sh.vertexShader = sh.vertexShader
        .replace("void main() {", "uniform float uTime;\nvoid main() {")
        .replace(
          "#include <begin_vertex>",
          // Hangs still at the rod, sways more toward the hem; phase from the instance's world x.
          "#include <begin_vertex>\n  float hang = -position.y;\n  float ph = modelMatrix[3].x * 0.37;\n  transformed.z += sin(uTime * 1.5 + ph + hang * 2.4) * 0.035 * hang + sin(uTime * 0.7 + ph) * 0.02 * hang;",
        );
    };
    mat.customProgramCacheKey = () => "castleBanner";
    return { geo: bannerGeo(), mat, uni, rod: new THREE.CylinderGeometry(0.07, 0.07, 1, 6).rotateZ(Math.PI / 2), post: new THREE.CylinderGeometry(0.075, 0.1, 1, 8).translate(0, 0.5, 0) };
  }, []);
  useEffect(
    () => () => {
      geo.dispose();
      rod.dispose();
      post.dispose();
      mat.map?.dispose();
      mat.dispose();
    },
    [geo, rod, post, mat],
  );
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    uni.uTime.value = clock.elapsedTime;
    // Run 158 b24b: like the castle itself, only while he is inside Oakstead Field's wall (never seen from beyond it).
    if (group.current) group.current.visible = !live.house && castleFieldD(live.x, live.z) < CASTLE_FIELD.r + 150; // Run 425: open field
  });
  return (
    <group ref={group}>
      {BANNERS.map((b, i) => {
        const gy = heightAt(b.x, b.z);
        const top = gy + b.pole;
        return (
          // Faces south (toward the approach): the plane's front is +z, so turn it round.
          <group key={i} position={[b.x, 0, b.z]} rotation={[0, Math.PI, 0]}>
            {/* the pole, rooted into the ground, with an iron cap */}
            <mesh geometry={post} position={[0, gy - BANNER_POLE_SINK, 0.12]} scale={[1, b.pole + BANNER_POLE_SINK + 0.25, 1]} castShadow receiveShadow>
              <meshLambertMaterial color="#6a4a2e" />
            </mesh>
            <mesh position={[0, top + 0.32, 0.12]} castShadow>
              <sphereGeometry args={[0.13, 10, 8]} />
              <meshLambertMaterial color="#3a3a40" />
            </mesh>
            <group position={[0, top, 0]}>
              <mesh geometry={geo} material={mat} scale={[b.w, b.h, 1]} castShadow />
              <mesh geometry={rod} scale={[b.w + 0.3, 1, 1]} position={[0, 0.02, 0.06]}>
                <meshLambertMaterial color="#c79a3a" />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
}
