import * as THREE from "three";

/** Dimensions of the free-living villagers' horse (freeNpcLife.tsx LifeHorse), in metres. */
export const FOLK_RIDE = {
  saddleTop: 1.505,
  saddleZ: 0.04,
  horseY: 1.08,
  horseRadius: 0.36,
  /** Hip joint height above the saddle leather. */
  hipAboveSeat: 0.09,
} as const;

/** Height of the hip joints above the horse's ground point. */
export function folkRideHipY(k: number) {
  return FOLK_RIDE.saddleTop + FOLK_RIDE.hipAboveSeat * k;
}

function aim(b: THREE.Bone, child: THREE.Bone, localDir: THREE.Vector3, parentQ: THREE.Quaternion, blend: number) {
  const rest = child.position.clone().normalize();
  const dir = localDir.clone().normalize().applyQuaternion(parentQ.clone().invert());
  const q = new THREE.Quaternion().setFromUnitVectors(rest, dir);
  if (blend >= 0.999) b.quaternion.copy(q);
  else if (blend > 0) b.quaternion.slerp(q, blend);
  return parentQ.clone().multiply(b.quaternion);
}

/**
 * Seat a villager astride: root stays upright (the root bone pivots at the feet), hips on the saddle,
 * thighs forward and outward, shins down the flanks, hands forward at the reins.
 */
export function applyFolkRide(
  b: THREE.Bone[],
  rest: readonly THREE.Vector3[],
  k: number,
  c: { reach: number; legSwing: number; seatBlend: number },
  bob: number,
  kBlend: number,
) {
  const sb = c.seatBlend;
  const blend = Math.max(sb, c.reach * 0.85, c.legSwing) * kBlend;
  const ease = (bone: THREE.Bone, x: number, w = blend) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, 0));
    if (w >= 0.999) bone.quaternion.copy(q);
    else if (w > 0) bone.quaternion.slerp(q, w);
  };
  const seat = sb * kBlend;
  b[0]!.quaternion.identity();
  ease(b[1]!, -0.10 + bob * 0.5);
  ease(b[2]!, 0.10);

  // Lay the legs out during mounting as well, blending into the final seated shape.
  const hipSpread = 0.035;
  for (let i = 0; i < 2; i++) {
    const sd = i === 0 ? -1 : 1;
    const leg = b[9 + i]!, shin = b[11 + i]!, foot = b[13 + i]!;
    leg.position.copy(rest[9 + i]!);
    leg.position.x += sd * hipSpread * seat / k;

    const hipX = Math.abs(leg.position.x) * k;
    const thigh = shin.position.length() * k;
    const kneeX = Math.max(0.485, hipX + thigh * 0.60);
    const outward = Math.min(0.88, Math.max(0, (kneeX - hipX) / Math.max(0.001, thigh)));
    // Forward and slightly down to the knee.
    const down = 0.28;
    const forward = Math.sqrt(Math.max(0.04, 1 - outward * outward - down * down));
    const seatedThigh = new THREE.Vector3(sd * outward, -down, -forward).normalize();
    const standingThigh = new THREE.Vector3(sd * 0.30, -0.85, -0.43).normalize();
    const thighDir = standingThigh.lerp(seatedThigh, sb).normalize();
    const swing = i === 1 ? c.legSwing : 0;
    if (swing > 0) thighDir.lerp(new THREE.Vector3(0.65, -0.15, 0.74).normalize(), swing * 0.75).normalize();

    const seatedShin = new THREE.Vector3(sd * 0.06, -0.995, 0.06).normalize();
    const shinDir = new THREE.Vector3(0, -1, 0.18).normalize().lerp(seatedShin, sb).normalize();

    const qLeg = aim(leg, shin, thighDir, new THREE.Quaternion(), blend);
    const qShin = aim(shin, foot, shinDir, qLeg, blend);
    // Boots point forward, level with the ground.
    const footQ = qShin.clone().invert();
    foot.quaternion.slerp(footQ, seat);

    const arm = b[3 + i]!, fore = b[5 + i]!, hand = b[7 + i]!;
    const torsoQ = b[1]!.quaternion.clone();
    const upperDir = new THREE.Vector3(sd * 0.12, -0.88, -0.46).normalize();
    const foreDir = new THREE.Vector3(-sd * 0.16, -0.32, -0.93).normalize();
    // Reaching for the saddle before sitting.
    const reachDir = new THREE.Vector3(sd * 0.18, -0.25, -0.95).normalize();
    const qa = aim(arm, fore, reachDir.lerp(upperDir, sb), torsoQ, blend);
    aim(fore, hand, foreDir, qa, blend);
    ease(hand, 0, seat);
  }
}

/** Place the visible villager so its hips sit over the saddle, undoing the outer idle lean and sway. */
export function alignFolkRide(
  b: THREE.Bone[],
  place: THREE.Group,
  horse: THREE.Object3D,
  k: number,
  seat: number,
) {
  if (seat <= 0 || !place.parent) return;
  horse.updateWorldMatrix(true, false);
  place.parent.updateWorldMatrix(true, false);
  place.updateMatrix();
  place.matrixWorld.multiplyMatrices(place.parent.matrixWorld, place.matrix);

  const parentQ = place.parent.getWorldQuaternion(new THREE.Quaternion());
  const horseQ = horse.getWorldQuaternion(new THREE.Quaternion());
  const localQ = parentQ.invert().multiply(horseQ);
  place.quaternion.slerp(localQ, seat);
  place.matrix.compose(place.position, place.quaternion, place.scale);
  place.matrixWorld.multiplyMatrices(place.parent.matrixWorld, place.matrix);

  const mid = restMid(b);
  const current = mid.clone().applyMatrix4(place.matrixWorld);
  const target = horse.localToWorld(new THREE.Vector3(0, folkRideHipY(k), FOLK_RIDE.saddleZ));
  current.lerp(target, seat);
  const localCurrent = current.clone();
  place.parent.worldToLocal(localCurrent);
  const midLocalBefore = mid.clone().applyMatrix4(place.matrix);
  place.position.add(localCurrent.sub(midLocalBefore));
  place.updateMatrix();
  place.matrixWorld.multiplyMatrices(place.parent.matrixWorld, place.matrix);
}

function restMid(b: THREE.Bone[]) {
  // Both hips are children of the root bone, which is unrotated and untranslated while riding.
  return b[9]!.position.clone().add(b[10]!.position).multiplyScalar(0.5);
}
