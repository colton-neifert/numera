// Run 177 FIDELITY lab (see vite.config.mjs). window.shot({ sp, st, yaw, dist, h, w, hgt }) renders one foe.
import * as THREE from "three";
import { modelFor } from "../../src/game/world3d/compendium/foeModels";
import { pose } from "../../src/game/world3d/compendium/foePose";
import { FOE_MAT } from "../../src/game/world3d/compendium/foeMats";
import { FOE_GLASS } from "../../src/game/world3d/compendium/foeGlass";
import { SPECIES, type SpeciesId } from "../../src/game/world3d/compendium/foeDefs";

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color("#9cc4e8");
// the meadow's own light rig (WorldCanvas.tsx, high gfx)
scene.add(new THREE.AmbientLight("#ffffff", 0.58));
scene.add(new THREE.HemisphereLight("#ffe8c4", "#6a8a3c", 0.92));
const sun = new THREE.DirectionalLight("#ffb060", 1.62);
sun.position.set(68, 22, -52).normalize().multiplyScalar(10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 30 });
scene.add(sun);
const fill = new THREE.DirectionalLight("#e8f0ff", 0.62);
fill.position.set(-28, 18, 22);
scene.add(fill);
const rim = new THREE.DirectionalLight("#ffe2b0", 0.48);
rim.position.set(18, 14, -40);
scene.add(rim);
const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshLambertMaterial({ color: "#6aa23c" }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 200);
let holder: THREE.Group | null = null;

function build(sp: SpeciesId) {
  const model = modelFor(sp);
  const root = new THREE.Group();
  const parts: Record<string, THREE.Group> = {};
  let verts = 0;
  for (const p of model.parts) {
    const g = new THREE.Group();
    g.position.set(...p.at);
    g.name = p.name;
    const m = new THREE.Mesh(p.geo, p.glass ? FOE_GLASS : FOE_MAT);
    if (p.glass) m.renderOrder = 2; else m.castShadow = true;
    g.add(m);
    parts[p.name] = g;
    verts += p.geo.getAttribute("position").count;
  }
  for (const p of model.parts) (p.parent ? parts[p.parent]! : root).add(parts[p.name]!);
  return { root, parts, model, verts };
}

(window as unknown as { shot: unknown }).shot = (o: { sp: SpeciesId; st?: string; yaw?: number; dist?: number; h?: number; w?: number; hgt?: number; clock?: number; age?: number; sunYaw?: number; camY?: number; refUrl?: string; refX?: number; refScale?: number }) => {
  const W = o.w ?? 512, H = o.hgt ?? 512;
  renderer.setSize(W, H, false);
  cam.aspect = W / H;
  if (holder) scene.remove(holder);
  const b = build(o.sp);
  holder = new THREE.Group();
  holder.add(b.root);
  // Optional concept "paper" card beside the model for fidelity lining-up.
  if (o.refUrl) {
    const loader = new THREE.TextureLoader();
    const tex = loader.load(o.refUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = o.refScale ?? 2.2;
    const paper = new THREE.Mesh(
      new THREE.PlaneGeometry(s * 0.72, s),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
    );
    paper.position.set(o.refX ?? 1.55, s * 0.5, 0);
    holder.add(paper);
  }
  scene.add(holder);
  const f = { st: o.st ?? "idle", clock: o.clock ?? 0.6, age: o.age ?? 0.3, t: 1, y: 0, yaw: 0, hp: 3, sp: o.sp } as never;
  pose(o.sp, f, b.parts, b.root);
  b.root.scale.setScalar(SPECIES[o.sp].scale);
  holder.position.y = (o as { lift?: number }).lift ?? 0;
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(b.root);
  const ctr = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const a = o.yaw ?? 0.75;
  const fit = Math.max(size.y, Math.max(size.x, size.z) * 0.95) / (2 * Math.tan((cam.fov * Math.PI) / 360));
  const dist = fit * 1.18 * (o.dist ?? 1);
  const el = o.camY ?? 0.18;
  cam.position.set(ctr.x + Math.sin(a) * dist * Math.cos(el), ctr.y + Math.sin(el) * dist, ctr.z + Math.cos(a) * dist * Math.cos(el));
  cam.lookAt(ctr);
  cam.updateProjectionMatrix();
  renderer.render(scene, cam);
  return { verts: b.verts, parts: b.model.parts.length };
};
(window as unknown as { ready: boolean }).ready = true;
