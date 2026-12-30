/** NUM-186: knee ball aim line, landing ring and the softer ring under a ball in flight. */
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { kneeLive } from "./kneeBallLive";
import { heroOf } from "./kneeBallSim";
import { AIM_CIRCLE_R, CATCH_R, type ThrowArc } from "./kneeBallRules";
import { AIM_COLORS, aimKind, fillArcPoints, makeArcBuffer, reuseAimArc, type AimKind } from "./kneeBallInput";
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
  // Keep the enlarged aiming circle's outline from becoming a very thick band.
  const aimRingGeo = new THREE.RingGeometry(1 - 0.22 / 3, 1, 64);
  aimRingGeo.rotateX(-Math.PI / 2);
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
  const outer = new THREE.Mesh(aimRingGeo, ringMat);
  const fill = new THREE.Mesh(fillGeo, fillMat);
  outer.renderOrder = 21;
  fill.renderOrder = 20;
  ring.add(fill, outer);
  ring.scale.setScalar(AIM_CIRCLE_R);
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

  // Landing marks that don't rely on colour alone: an X across the ring when an opponent would catch it,
  // and a square outline around the ring when it lands outside the field.
  const barGeo = new THREE.PlaneGeometry(1, 1);
  barGeo.rotateX(-Math.PI / 2);
  const markMat = new THREE.MeshBasicMaterial({
    color: AIM_COLORS.opponent, transparent: true, opacity: 0.96, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  });
  const cross = new THREE.Group();
  for (const rot of [Math.PI / 4, -Math.PI / 4]) {
    const bar = new THREE.Mesh(barGeo, markMat);
    bar.scale.set(2.1, 0.2, 1);
    bar.rotation.y = rot;
    bar.renderOrder = 22;
    cross.add(bar);
  }
  cross.visible = false;
  ring.add(cross);
  const square = new THREE.Group();
  const half = 1.35;
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(barGeo, markMat);
    const side = i % 2 === 0;
    bar.scale.set(side ? half * 2 + 0.18 : 0.18, side ? 0.18 : half * 2 + 0.18, 1);
    bar.position.set(side ? 0 : (i === 1 ? half : -half), 0.002, side ? (i === 0 ? half : -half) : 0);
    bar.renderOrder = 22;
    square.add(bar);
  }
  square.visible = false;
  ring.add(square);

  // Reused arc storage: filled in place every frame instead of allocating a new array.
  const arcBuf = makeArcBuffer(SEGMENTS);
  const matrix = new THREE.Matrix4();
  return { root, dots, ring, catchRing, cross, square, dotGeo, dotMat, ringGeo, aimRingGeo, fillGeo, barGeo, ringMat, fillMat, catchMat, catchFillMat, markMat, arcBuf, matrix };
}

export function KneeBallAim() {
  const a = useMemo(makeAim, []);

  useEffect(() => installKneeInput(), []);
  useEffect(
    () => () => {
      a.dotGeo.dispose();
      a.dotMat.dispose();
      a.ringGeo.dispose();
      a.aimRingGeo.dispose();
      a.barGeo.dispose();
      a.fillGeo.dispose();
      a.ringMat.dispose();
      a.fillMat.dispose();
      a.catchMat.dispose();
      a.catchFillMat.dispose();
      a.markMat.dispose();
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
    const arc: ThrowArc | null = reuseAimArc();
    if (arc) {
      const pts = fillArcPoints(arc, a.arcBuf);
      const kind: AimKind = aimKind(m, arc);
      const color = AIM_COLORS[kind];
      a.cross.visible = kind === "opponent";
      a.square.visible = kind === "out";
      if (a.cross.visible || a.square.visible) a.markMat.color.setHex(color);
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
      a.cross.visible = false;
      a.square.visible = false;
    }

    const b = m.ball;
    // NUM-220: only show the landing circle for the hero's own throws, not NPC throws.
    if (b.mode === "flight" && b.thrownBy === heroOf(m).id && Number.isFinite(b.landX) && Number.isFinite(b.landZ)) {
      a.catchRing.position.set(b.landX, kneeLive.level + 0.07, b.landZ);
      a.catchRing.visible = true;
    } else {
      a.catchRing.visible = false;
    }
  });

  return <primitive object={a.root} />;
}
