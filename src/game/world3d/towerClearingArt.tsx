/**
 * Run 319 TOWER_CLEARING (Payton): a lush mossy clearing and weathered ruins around the Far Tower.
 * The Far Tower mesh (fieldLife.farTowerGeo) is not edited.
 */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { heightAt, treeSolids } from "./field";
import { live } from "./live";
import { fieldRockMaterial, rockGeo } from "./rockMat";
import { GREENS } from "./mossSpots";
import { LushForest, type TreeSpec } from "./lush/trees";
import {
  TOWER_CLEARING_AT,
  clearingTrees,
  clearingRuins,
  clearingMoss,
  clearingSolids,
} from "./towerClearing";

function mossDome() {
  const g = new THREE.SphereGeometry(0.5, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z) / 0.5;
    const edge = Math.max(0, 1 - r * r);
    const n = 1 + 0.16 * Math.sin(x * 17.1 + z * 13.7) + 0.1 * Math.sin(x * 31 + y * 19);
    const h = (0.38 + 0.28 * n) * edge * edge;
    p.setXYZ(i, x * (0.92 + 0.08 * n), y < 0.02 ? 0.01 : h, z * (0.92 + 0.08 * n));
  }
  g.computeVertexNormals();
  return g;
}

function cyl(rTop: number, rBot: number, h: number) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, 8);
  g.translate(0, h * 0.5, 0);
  return g;
}

export function TowerClearing() {
  const at = TOWER_CLEARING_AT;
  const gy = heightAt(at.x, at.z);
  const trees = useMemo(clearingTrees, []);
  const rawRuins = useMemo(clearingRuins, []);
  const ruins = useMemo(() => {
    return rawRuins.map((p) => ({
      ...p,
      y: p.y + (heightAt(at.x + p.x, at.z + p.z) - gy),
    }));
  }, [rawRuins, at.x, at.z, gy]);
  const moss = useMemo(() => {
    return clearingMoss(rawRuins, trees).map((s) => ({
      ...s,
      y: s.y + (heightAt(at.x + s.x, at.z + s.z) - gy),
    }));
  }, [rawRuins, trees, at.x, at.z, gy]);
  const stone = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    for (const p of ruins) {
      if (p.kind === "boulder") continue;
      const g = p.kind === "fallen"
        ? cyl(0.36, 0.42, 1)
        : p.kind === "stub"
          ? cyl(0.38, 0.48, 1)
          : cyl(0.42, 0.55, 1);
      g.scale(p.sx, p.sy, p.sz);
      g.rotateX(p.rx);
      g.rotateZ(p.rz);
      g.rotateY(p.ry);
      g.translate(p.x, p.y, p.z);
      parts.push(g);
    }
    const m = mergeGeometries(parts)!;
    parts.forEach((g) => g.dispose());
    m.computeVertexNormals();
    return m;
  }, [ruins]);
  const boulders = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    for (const p of ruins) {
      if (p.kind !== "boulder") continue;
      const g = rockGeo(1, p.variant ?? 0).clone();
      g.scale(p.sx, p.sy, p.sz);
      g.rotateX(p.rx);
      g.rotateZ(p.rz);
      g.rotateY(p.ry);
      g.translate(p.x, p.y, p.z);
      parts.push(g);
    }
    const m = mergeGeometries(parts)!;
    parts.forEach((g) => g.dispose());
    return m;
  }, [ruins]);
  const mossGeo = useMemo(mossDome, []);
  const mossBins = useMemo(() => {
    const map = new Map<number, typeof moss>();
    for (const s of moss) {
      const list = map.get(s.ci) ?? [];
      list.push(s);
      map.set(s.ci, list);
    }
    return [...map.entries()];
  }, [moss]);
  useEffect(() => {
    treeSolids.set("towerClearing", clearingSolids([], ruins)); // NUM-89: the trunks are registered by TowerClearingTrees' LushForest
    return () => {
      treeSolids.delete("towerClearing");
      stone.dispose();
      boulders.dispose();
      mossGeo.dispose();
    };
  }, [trees, ruins, stone, boulders, mossGeo]);
  const mat = useMemo(() => fieldRockMaterial("#7a7468"), []);
  return (
    <group name="towerClearing" position={[at.x, gy, at.z]}>
      <mesh geometry={stone} material={mat} castShadow receiveShadow />
      <mesh geometry={boulders} material={mat} castShadow receiveShadow />
      {mossBins.map(([ci, list]) => (
        <MossCluster key={ci} color={GREENS[ci] ?? GREENS[0]!} list={list} geo={mossGeo} />
      ))}
      {/* Trees are in world space (their y is heightAt), so they sit outside this group. */}
    </group>
  );
}

function MossCluster({ color, list, geo }: { color: number; list: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }[]; geo: THREE.BufferGeometry }) {
  const mesh = useMemo(() => {
    const mat = new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.92 });
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const o = new THREE.Object3D();
    list.forEach((s, i) => {
      o.position.set(s.x, s.y, s.z);
      o.rotation.set(0.08, s.ry, 0.05);
      o.scale.set(s.sx, s.sy, s.sz);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = false;
    im.receiveShadow = true;
    return im;
  }, [color, list, geo]);
  useEffect(() => () => {
    mesh.dispose();
    (mesh.material as THREE.Material).dispose();
  }, [mesh]);
  return <primitive object={mesh} />;
}

export function TowerClearingTrees() {
  const spots = useMemo<TreeSpec[]>(
    () => clearingTrees().map((t) => ({ ...t, y: heightAt(t.x, t.z) - 0.05 })),
    [],
  );
  return <LushForest spots={spots} castShadow={live.quality === "high"} solidKey="towerClearingTrees" solidMin={0.3} solidK={1.15} />;
}
