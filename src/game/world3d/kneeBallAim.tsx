/** NUM-186: knee ball aim line, landing ring and the softer ring under a ball in flight. */
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { aimArc, kneeLive } from "./kneeBallLive";
import { arcPoints, CATCH_R, type ThrowArc } from "./kneeBallRules";
import { AIM_COLORS, aimKind } from "./kneeBallInput";
import { installKneeInput, updateKneeInput } from "./kneeBallControls";

const SEGMENTS = 22;

function makeAim() {
  const root = new THREE.Group();
  root.name = "kneeBallAim";
  root.visible = false;

  const dotGeo = new THREE.SphereGeometry(0.105, 10, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: AIM_COLORS.ground, depthTest: false, transparent: true, opacity: 0.95 });
  const dots = new THREE.InstancedMesh(dotGeo, dotMat, SEGMENTS + 1);
  dots.frustumCulled = false;
  dots.renderOrder = 20;
  dots.visible = false;
  root.add(dots);

  const ringGeo = new THREE.RingGeometry(0.78, 1, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const fillGeo = new THREE.CircleGeometry(1, 40);
  fillGeo.rotateX(-Math.PI / 2);

  const ringMat = new THREE.MeshBasicMaterial({
    color: AIM_COLORS.ground, transparent: true, opacity: 0.96, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  });
  const fillMat = new THREE.MeshBasicMaterial({
    color: AIM_COLORS.ground, transparent: true, opacity: 0.22, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  });
  const ring = new THREE.Group();
  const outer = new THREE.Mesh(ringGeo, ringMat);
  const fill = new THREE.Mesh(fillGeo, fillMat);
  outer.renderOrder = 21;
  fill.renderOrder = 20;
  ring.add(fill, outer);
  ring.scale.setScalar(CATCH_R * 0.85);
  ring.visible = false;
  root.add(ring);

  const catchMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide,
  });
  const catchFillMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.13, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
  });
  const catchRing = new THREE.Group();
  const cOuter = new THREE.Mesh(ringGeo, catchMat);
  const cFill = new THREE.Mesh(fillGeo, catchFillMat);
  catchMat.depthTest = false;
  cOuter.renderOrder = 18;
  cFill.renderOrder = 17;
  catchRing.add(cFill, cOuter);
  catchRing.scale.setScalar(CATCH_R);
  catchRing.visible = false;
  root.add(catchRing);

  // Reused arc storage: the same arrays are handed back to arcPoints through a reusable layout below.
  const matrix = new THREE.Matrix4();
  return { root, dots, ring, catchRing, dotGeo, dotMat, ringGeo, fillGeo, ringMat, fillMat, catchMat, catchFillMat, matrix };
}

export function KneeBallAim() {
  const a = useMemo(makeAim, []);

  useEffect(() => installKneeInput(), []);
  useEffect(
    () => () => {
      a.dotGeo.dispose();
      a.dotMat.dispose();
      a.ringGeo.dispose();
      a.fillGeo.dispose();
      a.ringMat.dispose();
      a.fillMat.dispose();
      a.catchMat.dispose();
      a.catchFillMat.dispose();
      a.dots.dispose();
    },
    [a],
  );

  // Before the match simulation, so this frame's input is the one the match uses.
  useFrame((_, dt) => updateKneeInput(dt), -0.5);

  useFrame(() => {
    const m = kneeLive.match;
    if (!kneeLive.playing || !m) {
      a.root.visible = false;
      return;
    }
    a.root.visible = true;
    const arc: ThrowArc | null = aimArc();
    if (arc) {
      const pts = arcPoints(arc, SEGMENTS);
      const color = AIM_COLORS[aimKind(m, arc)];
      for (let i = 0; i <= SEGMENTS; i++) {
        const pt = pts[i]!;
        a.matrix.makeTranslation(pt.x, pt.y + kneeLive.level, pt.z);
        a.dots.setMatrixAt(i, a.matrix);
      }
      a.dots.instanceMatrix.needsUpdate = true;
      a.dotMat.color.setHex(color);
      a.ringMat.color.setHex(color);
      a.fillMat.color.setHex(color);
      a.ring.position.set(arc.land.x, kneeLive.level + 0.08, arc.land.z);
      a.dots.visible = true;
      a.ring.visible = true;
    } else {
      a.dots.visible = false;
      a.ring.visible = false;
    }

    const b = m.ball;
    if (b.mode === "flight" && Number.isFinite(b.landX) && Number.isFinite(b.landZ)) {
      a.catchRing.position.set(b.landX, kneeLive.level + 0.07, b.landZ);
      a.catchRing.visible = true;
    } else {
      a.catchRing.visible = false;
    }
  });

  return <primitive object={a.root} />;
}
