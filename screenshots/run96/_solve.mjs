// Offline IK for the flute hold: same hierarchy numbers as actors.tsx (torso frame). Prints shoulder/forearm/hand
// Euler angles that put each fist's grip on the flute with the fist's knuckle line along the flute and fingers on top.
import * as T from "three";
const HY = Number(process.env.HY ?? 0.28);
const torso = new T.Object3D();
const head = new T.Object3D(); head.position.set(0, 0.004, 0); head.scale.setScalar(1.07); head.rotation.set(0, HY, 0); torso.add(head);
const flute = new T.Object3D(); flute.position.set(0.21, 0.7, -0.26); flute.rotation.set(0, -0.16, -0.1); head.add(flute);
torso.updateMatrixWorld(true);
const fp = (s) => flute.localToWorld(new T.Vector3(s, 0, 0));
const fdir = fp(1).sub(fp(0)).normalize();
function arm(sd) {
  const a = new T.Object3D(); a.position.set(sd * (sd < 0 ? Number(process.env.LX ?? 0.285) : 0.285), 0.41, sd < 0 ? Number(process.env.LZ ?? 0.02) : 0.02); torso.add(a);
  const f = new T.Object3D(); f.position.set(0, -0.28, 0.01); a.add(f);
  const h = new T.Object3D(); h.position.set(sd * 0.006, -0.262, 0.035); h.scale.setScalar(1.04); f.add(h);
  return { a, f, h };
}
const grip = new T.Vector3(0, -0.045, -0.012);
const up = new T.Vector3(0, 1, 0);
function cost(c, v, s, sd) {
  c.a.rotation.set(v[0], v[1], v[2]); c.f.rotation.set(v[3], v[4], v[5]); c.h.rotation.set(v[6], v[7], v[8]);
  c.a.updateMatrixWorld(true);
  const g = c.h.localToWorld(grip.clone());
  const tgt = fp(s);
  const q = c.h.getWorldQuaternion(new T.Quaternion());
  const hx = new T.Vector3(1, 0, 0).applyQuaternion(q);
  const fingers = new T.Vector3(0, 0, -1).applyQuaternion(q);
  const elbow = c.f.getWorldPosition(new T.Vector3());
  let e = g.distanceToSquared(tgt) * 4000;
  e += (1 - Math.abs(hx.dot(fdir))) * 3;
  e += (1 - fingers.dot(up)) * 0.6;
  e += (v[6] ** 2 + v[7] ** 2 + v[8] ** 2) * 0.15 + (v[4] ** 2 + v[5] ** 2) * 0.3;
  if (v[3] < 0) e += v[3] ** 2 * 20; // elbow bends one way only (+x fore pitch = forward bend on this rig)
  const ey = sd < 0 ? 0.56 : 0.5; if (elbow.y > ey) e += (elbow.y - ey) ** 2 * 200; // elbows stay below the chin
  const ex = sd < 0 ? 0.1 : 0.2; if (Math.abs(elbow.x) < ex) e += (ex - Math.abs(elbow.x)) ** 2 * 200; if (elbow.z > -0.05) e += (elbow.z + 0.05) ** 2 * 200; // and outside the chest
  return { e, err: Math.sqrt(g.distanceToSquared(tgt)), dot: hx.dot(fdir), fup: fingers.dot(up), elbow };
}
function solve(sd, s) {
  const c = arm(sd);
  let best = null;
  for (let r = 0; r < 40; r++) {
    let v = [1 + Math.random() * 1.5, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, Math.random() * 2, 0, 0, 0, 0, 0];
    let cur = cost(c, v, s, sd).e, step = 0.3;
    while (step > 1e-4) {
      let imp = false;
      for (let i = 0; i < 9; i++) for (const d of [step, -step]) {
        const w = v.slice(); w[i] += d; const k = cost(c, w, s, sd).e;
        if (k < cur) { cur = k; v = w; imp = true; }
      }
      if (!imp) step *= 0.5;
    }
    if (!best || cur < best.e) best = { e: cur, v };
  }
  const r = cost(c, best.v, s, sd);
  console.log(sd < 0 ? "L" : "R", "s", s, best.v.map((x) => x.toFixed(3)).join(", "), "err", (r.err * 1000).toFixed(1) + "mm", "dot", r.dot.toFixed(2), "fup", r.fup.toFixed(2), "elbow", r.elbow.toArray().map((x) => x.toFixed(2)).join(","));
}
console.log("HY", HY, "mouth-end", fp(-0.26).toArray().map((x) => x.toFixed(3)), "dir", fdir.toArray().map((x) => x.toFixed(2)));
solve(-1, Number(process.env.SL ?? -0.13));
solve(1, Number(process.env.SR ?? 0.09));
