import * as THREE from "three";
const down = new THREE.Vector3(0, -1, 0);
const sh = new THREE.Vector3(-0.285, 0.41, 0.02);
const wantElbow = new THREE.Vector3(-0.31, 0.2, -0.2);
const wantHand = new THREE.Vector3(0.02, 0.27, -0.33);
const upDir = wantElbow.clone().sub(sh).normalize();
let best = null;
const e = new THREE.Euler(), q = new THREE.Quaternion();
for (let x = 0; x <= 2; x += 0.01) for (let z = -1; z <= 1; z += 0.01) {
  q.setFromEuler(e.set(x, 0, z)); const d = down.clone().applyQuaternion(q);
  const err = d.distanceTo(upDir); if (!best || err < best.err) best = { x, z, err };
}
const qa = new THREE.Quaternion().setFromEuler(e.set(best.x, 0, best.z));
const elbow = sh.clone().add(new THREE.Vector3(0, -0.32, 0.01).applyQuaternion(qa));
const fDir = wantHand.clone().sub(elbow).normalize();
let bf = null;
for (let x = -0.5; x <= 2.5; x += 0.01) for (let y of [-0.6, -0.3, 0, 0.3, 0.6]) for (let z = -2; z <= 2; z += 0.01) {
  const qf = qa.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
  const d = down.clone().applyQuaternion(qf);
  // prefer the forearm's local -z (thumb side front?) facing up: its local +z should face up-ish (palm in)
  const lz = new THREE.Vector3(0, 0, 1).applyQuaternion(qf);
  const err = d.distanceTo(fDir) * 4 + (1 - lz.y) * 0.05;
  if (!bf || err < bf.err) bf = { x, y, z, err };
}
const qf = qa.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(bf.x, bf.y, bf.z)));
// shield: centre forward of the forearm middle, face toward -Z (local +Z -> world -Z), up = +Y, tipped back 0.12
const mid = elbow.clone().add(fDir.clone().multiplyScalar(0.15)).add(new THREE.Vector3(-0.02, 0.02, -0.07));
const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, Math.PI, 0, "YXZ"));
const local = qf.clone().invert().multiply(want);
const le = new THREE.Euler().setFromQuaternion(local, "XYZ");
const lp = mid.clone().sub(elbow).applyQuaternion(qf.clone().invert());
const r = (v) => +v.toFixed(3);
console.log(JSON.stringify({ arm: [r(best.x), 0, r(best.z)], aerr: r(best.err), fore: [r(bf.x), r(bf.y), r(bf.z)], ferr: r(bf.err), shieldPos: [r(lp.x), r(lp.y), r(lp.z)], shieldRot: [r(le.x), r(le.y), r(le.z)], elbow: elbow.toArray().map(r) }));
