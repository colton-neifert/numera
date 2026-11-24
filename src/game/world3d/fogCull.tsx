import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { BALLOON_AT, GIANT_AT, KEEP_Z, LIGHT_AT, MILL_AT, SPIRE_AT, STAR_HILL, fieldHeight } from "./field";
import { TREE } from "./giantTreeData";
import { SUN_RING } from "./eastFields";
import { live } from "./live";
import { CORE as ISLE_CORE, ISLAND_ON } from "./island/islandShape";

/**
 * Run 142 (iPad): distance culling past the fog. The overworld had no distance culling, so a view across the map drew ~2000
 * calls, most of them props that the fog already paints solid fog colour. A mesh whose nearest point is past fog.far + HIDE
 * is taken off camera layer 0 (the renderer then skips it); it comes back once it is inside fog.far + SHOW (hysteresis, and
 * both are past the point where the fog is opaque, so nothing pops). Layers, not .visible, so game code that toggles
 * visibility (StaticMerge, quest props) is untouched.
 *
 * Never culled: anything big (radius > BIG: terrain, mountains, cliffs, merged spans), anything tall (top more than TALL over
 * the ground: towers, the balloon, the giant tree, the spire), anything inside a landmark zone (castle, Sun Ring, balloon,
 * giant tree, mill, lighthouse...), and anything whose material ignores fog (glows, sky, water shaders), since those still
 * show past the fog. Tag a subtree userData.noCull to keep it out too.
 */
const HIDE = 40;
/** Also hide props that would cover less than PX_HIDE pixels across (back above PX_SHOW): sub-pixel, so nothing visibly pops. */
const PX_HIDE = 1.0;
const PX_SHOW = 1.6;
/** The pixel rule never applies closer than this (m). */
const PX_NEAR = 80;
/**
 * Run 151 (iPad "slow"): on the low tier about a third of all draw calls were specks under 1.5 px (bounding-sphere
 * diameter, so the real thing is smaller), many of them inside landmark zones (every shopkeeper at the castle keep is
 * ~30 meshes, drawn as dots from across the map). The low tier hides under 1.5 px from 45 m out, inside zones too
 * (zones still keep the fog rule off, so landmark silhouettes stay), and the frame governor (lush/post.tsx) can scale
 * the threshold up when the frame rate is still low. High tier unchanged.
 */
export const cullPx = { hide: PX_HIDE, show: PX_SHOW, near: PX_NEAR, zones: false, scale: 1, npc: 1, npcNear: PX_NEAR, npcFar: Infinity };
function lowTierPx() {
  cullPx.hide = 1.5;
  cullPx.show = 2.2;
  cullPx.near = 45;
  cullPx.zones = true;
  cullPx.npc = 4; // Run 148
  cullPx.npcNear = 30;
  // Run 148 PERF_NPCFAR (iPad): a whole figure past 130 m is a few px tall but 8-18 draws (the six keep shopkeepers
  // cost ~65 calls seen from the village); low tier drops them past 130 m, back inside 118 m.
  cullPx.npcFar = 130;
}
const SHOW = 20;
const BIG = 30;
const TALL = 18;
const PER_FRAME = 1200;
const RESCAN = 3;
const ZONES: { x: number; z: number; r: number }[] = [
  { x: 0, z: KEEP_Z, r: 75 },
  { x: SUN_RING.x, z: SUN_RING.z, r: 30 },
  { x: BALLOON_AT.x, z: BALLOON_AT.z, r: 30 },
  { x: TREE.x, z: TREE.z, r: 60 },
  { x: SPIRE_AT.x, z: SPIRE_AT.z, r: 30 },
  { x: MILL_AT.x, z: MILL_AT.z, r: 20 },
  { x: LIGHT_AT.x, z: LIGHT_AT.z, r: 40 },
  { x: STAR_HILL.x, z: STAR_HILL.z, r: 30 },
  { x: GIANT_AT.x, z: GIANT_AT.z, r: 30 },
];

type Item = { o: THREE.Mesh; r: number; c: THREE.Vector3; hidden: boolean; g: unknown; ver: number; npc: boolean };

/** (Re)measure the local bounding sphere. Instanced bounds are re-taken whenever the instance matrices change
 *  (they are often filled after mount, so a first-scan sphere can be a tiny single instance). */
function measure(it: Item) {
  const m = it.o;
  const inst = m as unknown as THREE.InstancedMesh;
  it.g = m.geometry;
  if (inst.isInstancedMesh) {
    it.ver = inst.instanceMatrix.version;
    inst.computeBoundingSphere();
    it.r = inst.boundingSphere!.radius;
    it.c.copy(inst.boundingSphere!.center);
  } else if (m.geometry) {
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    it.r = m.geometry.boundingSphere!.radius;
    it.c.copy(m.geometry.boundingSphere!.center);
  }
}
function stale(it: Item) {
  const inst = it.o as unknown as THREE.InstancedMesh;
  return it.g !== it.o.geometry || (inst.isInstancedMesh && inst.instanceMatrix.version !== it.ver);
}
const v = new THREE.Vector3();
const camPos = new THREE.Vector3();

function fogSafe(m: THREE.Material | THREE.Material[]) {
  for (const a of Array.isArray(m) ? m : [m]) {
    const s = a as THREE.Material & { fog?: boolean; isShaderMaterial?: boolean };
    if (s.fog === false || s.isShaderMaterial) return false;
  }
  return true;
}

function collect(scene: THREE.Scene, out: Item[], known: Map<THREE.Object3D, Item>) {
  const seen = new Set<THREE.Object3D>();
  const walk = (o: THREE.Object3D, npc: boolean) => {
    if (o.userData.noCull) return;
    npc = npc || o.name.startsWith("npc-");
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as unknown as THREE.SkinnedMesh).isSkinnedMesh) {
      seen.add(m);
      if (!known.has(m) && fogSafe(m.material)) {
        const it: Item = { o: m, r: 0, c: new THREE.Vector3(), hidden: false, g: null, ver: -1, npc };
        measure(it);
        known.set(m, it);
        out.push(it);
      }
    }
    for (const ch of o.children) walk(ch, npc);
  };
  walk(scene, false);
  // Drop unmounted meshes (and make sure they leave on layer 0).
  for (let i = out.length - 1; i >= 0; i--) {
    const it = out[i]!;
    if (!seen.has(it.o)) {
      if (it.hidden) it.o.layers.enable(0);
      known.delete(it.o);
      out.splice(i, 1);
    }
  }
}

/** Never-cull tests that depend on where the mesh is now (it may move). */
function exemptSize(wx: number, wy: number, wz: number, wr: number) {
  if (wr > BIG) return true;
  return wy + wr - fieldHeight(wx, wz) > TALL;
}
function inZone(wx: number, wz: number, wr: number) {
  for (const zn of ZONES) if (Math.hypot(wx - zn.x, wz - zn.z) < zn.r + wr) return true;
  return false;
}

function check(it: Item, cam: THREE.Vector3, far: number, pxPerM: number) {
  const o = it.o;
  if (stale(it)) measure(it);
  v.copy(it.c).applyMatrix4(o.matrixWorld);
  const e = o.matrixWorld.elements;
  const sc = Math.sqrt(Math.max(e[0]! * e[0]! + e[1]! * e[1]! + e[2]! * e[2]!, e[4]! * e[4]! + e[5]! * e[5]! + e[6]! * e[6]!, e[8]! * e[8]! + e[9]! * e[9]! + e[10]! * e[10]!));
  const wr = it.r * sc;
  const dc = v.distanceTo(cam);
  const d = dc - wr;
  // Pixels across the bounding sphere at this distance (pxPerM = viewport px per metre at 1 m).
  const px = (2 * wr * pxPerM) / Math.max(1, dc);
  // Run 148 (iPad): a far villager's buttons, eyes and buckles are a few px; on the low tier NPC parts go at 4x the
  // speck size from npcNear out (the body, head and hair stay, so the figure still reads).
  const nk = it.npc ? cullPx.npc : 1;
  const ik = isleK > 1 && dc > ISLE_NEAR ? isleK : 1;
  const tiny = dc > (it.npc ? cullPx.npcNear : cullPx.near) && (it.hidden ? px < cullPx.show * cullPx.scale * nk * ik : px < cullPx.hide * cullPx.scale * nk * ik);
  const npcGone = it.npc && dc > (it.hidden ? cullPx.npcFar - 12 : cullPx.npcFar);
  const fogged = (it.hidden ? d > far + SHOW : d > far + HIDE) || npcGone;
  const hide = (fogged || tiny) && !exemptSize(v.x, v.y, v.z, wr) && ((tiny && cullPx.zones) || npcGone || !inZone(v.x, v.z, wr));
  if (hide !== it.hidden) {
    it.hidden = hide;
    if (hide) o.layers.disable(0);
    else o.layers.enable(0);
  }
}

/**
 * Island Plan Phase 1 (flag only): out on the island the haze opens to ~1.7 km, so a lookout sees the whole heartland and
 * every pier lump, fence post and villager button in it (~1800 calls on the low tier). While the camera is out past the
 * heartland, props farther than ISLE_NEAR m use ISLE_K times the speck size (houses and trees still read; lumps a few px
 * across go). Back in the heartland this is 1 and nothing changes.
 */
const ISLE_NEAR = 260;
const ISLE_K = 4;
let isleK = 1;

const dbs = new THREE.Vector2();
/** Drawing-buffer pixels per metre at 1 m distance for this camera (vertical); fall back to a 60° view. */
function pxPerMetre(camera: THREE.Camera, gl: THREE.WebGLRenderer) {
  const h = gl.getDrawingBufferSize(dbs).y;
  const fov = (camera as THREE.PerspectiveCamera).isPerspectiveCamera ? (camera as THREE.PerspectiveCamera).fov : 60;
  return h / (2 * Math.tan((fov * Math.PI) / 360));
}

export function FogCull() {
  const { scene, camera, gl } = useThree();
  const st = useRef({ items: [] as Item[], known: new Map<THREE.Object3D, Item>(), i: 0, t: RESCAN, off: false });
  useEffect(() => {
    if (live.quality !== "high") lowTierPx();
    const s = st.current;
    const restore = () => {
      for (const it of s.items) if (it.hidden) {
        it.hidden = false;
        it.o.layers.enable(0);
      }
    };
    if (import.meta.env.DEV && typeof window !== "undefined") {
      // Probes: cull for a given eye now (own-camera renders), or switch it off/on for a same-frame before/after.
      (window as unknown as { __fogCull?: unknown }).__fogCull = {
        at(x: number, y: number, z: number) {
          collect(scene, s.items, s.known);
          const fog = scene.fog;
          if (s.off || !(fog instanceof THREE.Fog)) return 0;
          const p = new THREE.Vector3(x, y, z);
          scene.updateMatrixWorld(true);
          let n = 0;
          const k = pxPerMetre(camera, gl);
          for (const it of s.items) {
            check(it, p, fog.far, k);
            if (it.hidden) n++;
          }
          return n;
        },
        enable(on: boolean) {
          s.off = !on;
          if (!on) restore();
        },
        count: () => s.items.filter((it) => it.hidden).length,
      };
    }
    return restore;
  }, [scene, camera, gl]);
  useFrame((_, dt) => {
    const s = st.current;
    const fog = scene.fog;
    if (s.off || !(fog instanceof THREE.Fog)) return;
    s.t += dt;
    if (s.t >= RESCAN) {
      s.t = 0;
      collect(scene, s.items, s.known);
    }
    const n = s.items.length;
    if (!n) return;
    const cam = camera.getWorldPosition(camPos);
    isleK = ISLAND_ON && Math.hypot(cam.x - ISLE_CORE.x, cam.z - ISLE_CORE.z) > 480 ? ISLE_K : 1;
    const px = pxPerMetre(camera, gl);
    for (let k = 0; k < Math.min(PER_FRAME, n); k++) {
      if (s.i >= n) s.i = 0;
      check(s.items[s.i++]!, cam, fog.far, px);
    }
  });
  return null;
}
