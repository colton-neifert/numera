import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { ISLAND_ON } from "./island/islandShape";
import {
  DETAIL_MESH_R,
  detailHidden,
  isDetailCluster,
  isDetailName,
  isKeptName,
} from "./perfCullRules";

/**
 * NUM-8 IPAD_PERF (Run 541): hide far heartland detail groups (villagers, NPCs, settlement clutter, small props,
 * onyx, the far door, the tower clearing) by distance from the hero. Out on the island they hide past 600 m, inside
 * the heartland past 420 m (with 36 m hysteresis). Big silhouettes (terrain, mountains, water, sky, trees, towers)
 * are never touched, and neither is the hero rig.
 *
 * Groups hidden here are marked in userData so they are put back exactly as they were when the hero comes close.
 * Zero per-frame allocations.
 */

type Cand = { o: THREE.Object3D; cx: number; cz: number; hidden: boolean; was: boolean };

const RESCAN = 1.5;
const box = new THREE.Box3();
const tmp = new THREE.Box3();
const ctr = new THREE.Vector3();
const siz = new THREE.Vector3();

function meshBox(o: THREE.Mesh, out: THREE.Box3) {
  const inst = o as unknown as THREE.InstancedMesh;
  if (inst.isInstancedMesh) {
    if (!inst.boundingBox) inst.computeBoundingBox();
    if (inst.boundingBox) out.copy(inst.boundingBox).applyMatrix4(o.matrixWorld);
    return;
  }
  if (!o.geometry) return;
  if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
  if (o.geometry.boundingBox) out.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
}

type Info = { n: number; hero: boolean; keep: boolean; detail: boolean; cx: number; cz: number; span: number; h: number };

function inspect(k: THREE.Object3D): Info | null {
  box.makeEmpty();
  let n = 0, hero = false, keep = false, detail = isDetailName(k.name);
  k.traverse((o) => {
    if (o.name === "nhRoot") hero = true;
    if (o !== k && o.name) {
      if (isKeptName(o.name)) keep = true;
      else if (isDetailName(o.name)) detail = true;
    }
    const m = o as THREE.Mesh;
    if (m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite) {
      n++;
      meshBox(m, tmp);
      if (!tmp.isEmpty()) box.union(tmp);
    }
  });
  if (!n || box.isEmpty()) return null;
  if (k.name && isKeptName(k.name)) keep = true;
  box.getCenter(ctr);
  box.getSize(siz);
  return { n, hero, keep, detail, cx: ctr.x, cz: ctr.z, span: Math.max(siz.x, siz.z), h: siz.y };
}

function restore(c: Cand) {
  if (c.hidden) {
    c.hidden = false;
    c.o.visible = c.was;
  }
}

export function PerfDistanceCull() {
  const { scene } = useThree();
  const st = useRef({ cands: [] as Cand[], known: new Map<THREE.Object3D, Cand>(), t: RESCAN });
  useEffect(() => {
    const s = st.current;
    return () => {
      for (const c of s.cands) restore(c);
      s.cands = [];
      s.known.clear();
    };
  }, []);
  useFrame((_, dt) => {
    if (!ISLAND_ON) return;
    const s = st.current;
    const surface = !live.house && !live.dungeon && (!live.realm || live.realm === "surface");
    s.t += dt;
    if (s.t >= RESCAN && surface) {
      s.t = 0;
      scene.updateMatrixWorld(true);
      const seen = new Set<THREE.Object3D>();
      const add = (o: THREE.Object3D, inf: Info) => {
        seen.add(o);
        let c = s.known.get(o);
        if (!c) {
          c = { o, cx: inf.cx, cz: inf.cz, hidden: false, was: true };
          s.known.set(o, c);
          s.cands.push(c);
        } else {
          c.cx = inf.cx;
          c.cz = inf.cz;
        }
      };
      const visit = (k: THREE.Object3D) => {
        for (const ch of k.children) {
          // NUM-155: soldier-camps holds every soldier camp on the island, spread over ~2000 m. As one named detail
          // group its single centre sits far from most camps, so the whole group (bodies) vanished while the hero
          // stood right next to a camp. Never cull the parent; judge each camp / soldier child by its own centre.
          // NUM-159: great-regions holds nearby sites and a roaming wagon, which can be anywhere on the island.
          // Cull each site and the wagon separately using their own centres.
          // NUM-155: region-foes (hoppers) are spread across the island the same way; each hopper hides itself past 90 m.
          if (ch.name === "soldier-camps" || ch.name === "region-foes" || ch.name === "great-regions") {
            const prev = s.known.get(ch);
            if (prev) restore(prev);
            visit(ch);
            continue;
          }
          const m = ch as THREE.Mesh;
          if (m.isMesh || (ch as THREE.SkinnedMesh).isSkinnedMesh) {
            // lone small mesh far from everything: detail unless it is a kept silhouette
            if (ch.name && isKeptName(ch.name)) continue;
            if (!ch.visible && !s.known.get(ch)?.hidden) continue;
            meshBox(m, tmp);
            if (tmp.isEmpty()) continue;
            tmp.getCenter(ctr);
            tmp.getSize(siz);
            const rad = Math.max(siz.x, siz.y, siz.z) / 2;
            if (rad <= DETAIL_MESH_R && siz.y <= 24) add(ch, { n: 1, hero: false, keep: false, detail: true, cx: ctr.x, cz: ctr.z, span: 0, h: siz.y });
            continue;
          }
          if (!(ch as THREE.Group).isGroup && ch.type !== "Object3D") continue;
          const inf = inspect(ch);
          if (!inf || inf.hero) continue;
          if (inf.keep) {
            // silhouette subtree: still look inside for detail groups that sit beside trees
            visit(ch);
            continue;
          }
          if (inf.detail || isDetailCluster(inf.span, inf.h)) {
            add(ch, inf);
            continue;
          }
          visit(ch);
        }
      };
      visit(scene);
      for (let i = s.cands.length - 1; i >= 0; i--) {
        const c = s.cands[i]!;
        if (!seen.has(c.o)) {
          restore(c);
          s.known.delete(c.o);
          s.cands.splice(i, 1);
        }
      }
    }
    const hx = live.x, hz = live.z;
    for (let i = 0; i < s.cands.length; i++) {
      const c = s.cands[i]!;
      if (!surface) {
        restore(c);
        continue;
      }
      const hide = detailHidden(hx, hz, c.cx, c.cz, c.hidden);
      if (hide && !c.hidden) {
        c.was = c.o.visible;
        c.hidden = true;
        c.o.visible = false;
      } else if (!hide && c.hidden) {
        restore(c);
      } else if (hide && c.o.visible) {
        // something else re-showed it; keep it hidden while far
        c.o.visible = false;
      }
    }
  });
  return null;
}
