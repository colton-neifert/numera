/** NUM-190: pure talk-camera rules. Chooses one steady two-shot and holds it while both people remain visible. */
export type V3 = { x: number; y: number; z: number };
export type BlockKind = "leaves" | "trunk" | "branch" | "wall" | "ceiling" | "beam" | "furniture" | "rock";
export type TalkBlocker = {
  kind: BlockKind;
  /** ellipsoid, axis-aligned/yawed box, or capsule from c to end */
  shape: "ellipsoid" | "box" | "capsule";
  c: V3;
  r: V3;
  end?: V3;
  yaw?: number;
  id?: string;
};
export type TalkRoom = { id: string; x: number; z: number; hx: number; hz: number; floor: number; ceiling: number; radius?: number };
export type TalkPair = { hero: V3; npc: V3; heroHead?: number; npcHead?: number };
export type TalkScene = { pair: TalkPair; blockers: TalkBlocker[]; room?: TalkRoom | null; ground?: (x: number, z: number) => number };
export type TalkShot = { position: V3; target: V3; score: number; clear: boolean; fade: boolean; blockers: TalkBlocker[] };

export const TALK_RECHECK = 0.2;
export const TALK_BLOCKED_HOLD = 1.0;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const vlerp = (a: V3, b: V3, t: number): V3 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
export const vdist = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

function pointSeg(p: V3, a: V3, b: V3) {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z;
  const l = x * x + y * y + z * z;
  const t = l > 1e-12 ? clamp(((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / l, 0, 1) : 0;
  return Math.hypot(p.x - a.x - x * t, p.y - a.y - y * t, p.z - a.z - z * t);
}

/** Closest distance between two segments. */
export function segSeg(p1: V3, q1: V3, p2: V3, q2: V3) {
  const d1x = q1.x - p1.x, d1y = q1.y - p1.y, d1z = q1.z - p1.z;
  const d2x = q2.x - p2.x, d2y = q2.y - p2.y, d2z = q2.z - p2.z;
  const rx = p1.x - p2.x, ry = p1.y - p2.y, rz = p1.z - p2.z;
  const a = d1x * d1x + d1y * d1y + d1z * d1z;
  const e = d2x * d2x + d2y * d2y + d2z * d2z;
  if (a < 1e-12) return pointSeg(p1, p2, q2);
  if (e < 1e-12) return pointSeg(p2, p1, q1);
  const f = d2x * rx + d2y * ry + d2z * rz;
  const c = d1x * rx + d1y * ry + d1z * rz;
  const b = d1x * d2x + d1y * d2y + d1z * d2z;
  const den = a * e - b * b;
  let s = den > 1e-12 ? clamp((b * f - c * e) / den, 0, 1) : 0;
  let t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); }
  else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
  return Math.hypot(rx + d1x * s - d2x * t, ry + d1y * s - d2y * t, rz + d1z * s - d2z * t);
}

function local(p: V3, b: TalkBlocker): V3 {
  const x = p.x - b.c.x, y = p.y - b.c.y, z = p.z - b.c.z;
  if (!b.yaw) return { x, y, z };
  const co = Math.cos(b.yaw), si = Math.sin(b.yaw);
  return { x: co * x - si * z, y, z: si * x + co * z };
}

/** Approximate signed clearance from a point to a blocker (negative inside). */
export function clearance(p: V3, b: TalkBlocker): number {
  if (b.shape === "capsule") return pointSeg(p, b.c, b.end ?? b.c) - b.r.x;
  const q = local(p, b);
  if (b.shape === "box") {
    const x = Math.abs(q.x) - b.r.x, y = Math.abs(q.y) - b.r.y, z = Math.abs(q.z) - b.r.z;
    if (x <= 0 && y <= 0 && z <= 0) return Math.max(x, y, z);
    return Math.hypot(Math.max(0, x), Math.max(0, y), Math.max(0, z));
  }
  const rx = Math.max(0.01, b.r.x), ry = Math.max(0.01, b.r.y), rz = Math.max(0.01, b.r.z);
  const k = Math.hypot(q.x / rx, q.y / ry, q.z / rz);
  return (k - 1) * Math.min(rx, ry, rz);
}

export function segmentHits(a: V3, z: V3, b: TalkBlocker, pad = 0): boolean {
  // Cheap bounding-box rejection.
  let ex: number, ey: number, ez: number, cx: number, cy: number, cz: number;
  if (b.shape === "capsule") {
    const e = b.end ?? b.c;
    cx = (b.c.x + e.x) / 2; cy = (b.c.y + e.y) / 2; cz = (b.c.z + e.z) / 2;
    ex = Math.abs(b.c.x - e.x) / 2 + b.r.x; ey = Math.abs(b.c.y - e.y) / 2 + b.r.x; ez = Math.abs(b.c.z - e.z) / 2 + b.r.x;
  } else {
    cx = b.c.x; cy = b.c.y; cz = b.c.z;
    if (b.yaw) {
      const co = Math.abs(Math.cos(b.yaw)), si = Math.abs(Math.sin(b.yaw));
      ex = co * b.r.x + si * b.r.z; ez = si * b.r.x + co * b.r.z;
    } else { ex = b.r.x; ez = b.r.z; }
    ey = b.r.y;
  }
  if (Math.max(a.x, z.x) < cx - ex - pad || Math.min(a.x, z.x) > cx + ex + pad ||
      Math.max(a.y, z.y) < cy - ey - pad || Math.min(a.y, z.y) > cy + ey + pad ||
      Math.max(a.z, z.z) < cz - ez - pad || Math.min(a.z, z.z) > cz + ez + pad) return false;
  if (b.shape === "capsule") return segSeg(a, z, b.c, b.end ?? b.c) <= b.r.x + pad;
  const p = local(a, b), q = local(z, b);
  const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
  if (b.shape === "box") {
    let lo = 0, hi = 1;
    const o = [p.x, p.y, p.z], d = [dx, dy, dz], h = [b.r.x + pad, b.r.y + pad, b.r.z + pad];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]!) < 1e-12) {
        if (Math.abs(o[i]!) > h[i]!) return false;
      } else {
        let t1 = (-h[i]! - o[i]!) / d[i]!, t2 = (h[i]! - o[i]!) / d[i]!;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
        lo = Math.max(lo, t1); hi = Math.min(hi, t2);
        if (lo > hi) return false;
      }
    }
    return true;
  }
  const rx = Math.max(.01, b.r.x + pad), ry = Math.max(.01, b.r.y + pad), rz = Math.max(.01, b.r.z + pad);
  const ox = p.x / rx, oy = p.y / ry, oz = p.z / rz;
  const vx = dx / rx, vy = dy / ry, vz = dz / rz;
  const A = vx * vx + vy * vy + vz * vz;
  const C = ox * ox + oy * oy + oz * oz - 1;
  if (C <= 0) return true;
  if (A < 1e-12) return false;
  const t = clamp(-(ox * vx + oy * vy + oz * vz) / A, 0, 1);
  const x = ox + vx * t, y = oy + vy * t, zc = oz + vz * t;
  return x * x + y * y + zc * zc <= 1;
}

/** Heads first, then chests, for the hero and the other person. */
export function talkTargets(p: TalkPair): V3[] {
  const hh = p.heroHead ?? 1.53, nh = p.npcHead ?? 1.53;
  return [
    { x: p.hero.x, y: p.hero.y + hh, z: p.hero.z },
    { x: p.npc.x, y: p.npc.y + nh, z: p.npc.z },
    { x: p.hero.x, y: p.hero.y + hh * .68, z: p.hero.z },
    { x: p.npc.x, y: p.npc.y + nh * .68, z: p.npc.z },
  ];
}

export function roomClearance(p: V3, r: TalkRoom): number {
  let d = Math.min(r.hx - Math.abs(p.x - r.x), r.hz - Math.abs(p.z - r.z), p.y - r.floor, r.ceiling - p.y);
  if (r.radius) d = Math.min(d, r.radius - Math.hypot(p.x - r.x, p.z - r.z));
  return d;
}

export function clampToRoom(p: V3, r: TalkRoom, m = .35): V3 {
  const y = clamp(p.y, Math.min(r.floor + .8, (r.floor + r.ceiling) / 2), r.ceiling - m);
  let x = clamp(p.x - r.x, -Math.max(0, r.hx - m), Math.max(0, r.hx - m));
  let z = clamp(p.z - r.z, -Math.max(0, r.hz - m), Math.max(0, r.hz - m));
  if (r.radius) {
    const d = Math.hypot(x, z), max = Math.max(0, r.radius - m);
    if (d > max) { x *= max / d; z *= max / d; }
  }
  return { x: r.x + x, y, z: r.z + z };
}

export function talkCenter(p: TalkPair): V3 {
  const hh = p.heroHead ?? 1.53, nh = p.npcHead ?? 1.53;
  return { x: (p.hero.x + p.npc.x) / 2, y: (p.hero.y + hh + p.npc.y + nh) / 2 - .48, z: (p.hero.z + p.npc.z) / 2 };
}

export function talkCandidates(s: TalkScene): V3[] {
  const { hero, npc } = s.pair;
  const mid = talkCenter(s.pair);
  let dx = hero.x - npc.x, dz = hero.z - npc.z;
  const sep = Math.hypot(dx, dz);
  if (sep < .01) { dx = 0; dz = 1; } else { dx /= sep; dz /= sep; }
  const base = Math.atan2(dx, dz);
  const indoor = Boolean(s.room);
  const distances = indoor ? [2.7, 3.4, 2.1, 1.65] : [3.2, 4.0, 2.5, 4.8];
  const heights = indoor ? [1.95, 2.5, 1.6] : [1.9, 2.65, 1.45];
  // Symmetric pairs on both sides, side-on shots preferred slightly behind the hero.
  const angles = [65, -65, 90, -90, 45, -45, 115, -115, 25, -25, 140, -140, 0, 180, 160, -160];
  const out: V3[] = [];
  const feet = (hero.y + npc.y) / 2;
  for (const d0 of distances) for (const h of heights) for (const deg of angles) {
    // Widen the shot when the pair is far apart (a counter between them).
    const d = d0 + Math.max(0, Math.min(sep, 8) - 1.8) * (indoor ? .65 : .75);
    const a = base + deg * Math.PI / 180;
    let p = { x: mid.x + Math.sin(a) * d, y: feet + h, z: mid.z + Math.cos(a) * d };
    if (s.room) {
      p.y = Math.min(p.y, s.room.ceiling - .4);
      if (roomClearance(p, s.room) < .3) {
        // Pull the same ray inward rather than sliding the camera along a wall.
        const inner = clampToRoom(mid, s.room, .4);
        let lo = 0, hi = 1;
        for (let i = 0; i < 10; i++) {
          const t = (lo + hi) / 2;
          if (roomClearance(vlerp(inner, p, t), s.room) >= .35) lo = t; else hi = t;
        }
        p = vlerp(inner, p, lo);
      }
    } else if (s.ground) {
      p.y = Math.max(p.y, s.ground(p.x, p.z) + .75);
    }
    out.push(p);
  }
  if (s.room) {
    const r = s.room;
    // A few room-centred alternatives for pairs standing in a corner.
    for (const [ox, oz] of [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]] as const) {
      out.push(clampToRoom({ x: r.x + ox * Math.min(r.hx, 4), y: Math.min(feet + 2.2, r.ceiling - .4), z: r.z + oz * Math.min(r.hz, 4) }, r, .4));
    }
  }
  return out;
}

function terrainBlocks(a: V3, b: V3, ground?: (x: number, z: number) => number) {
  if (!ground) return false;
  for (let i = 1; i < 10; i++) {
    const p = vlerp(a, b, i / 10);
    if (p.y < ground(p.x, p.z) + .08) return true;
  }
  return false;
}

export function sightBlockers(cam: V3, s: TalkScene): TalkBlocker[] {
  const hit: TalkBlocker[] = [];
  const targets = talkTargets(s.pair);
  for (const b of s.blockers) {
    if (targets.some((t) => segmentHits(cam, t, b, b.kind === "leaves" ? .08 : .03))) hit.push(b);
  }
  return hit;
}

export function scoreTalkCamera(p: V3, s: TalkScene, previous?: V3 | null): TalkShot | null {
  const { hero, npc } = s.pair;
  const center = talkCenter(s.pair);
  const targets = talkTargets(s.pair);
  if (!Number.isFinite(p.x + p.y + p.z)) return null;
  let score = 0;
  if (s.room) {
    const d = roomClearance(p, s.room);
    if (d < .29) return null;
    score += Math.min(d, 1.2) * .6;
  } else if (s.ground && p.y < s.ground(p.x, p.z) + .6) return null;

  const hs = [hero, npc];
  for (const h of hs) {
    const d = Math.hypot(p.x - h.x, p.z - h.z);
    if (d < .95) return null;
  }

  for (const b of s.blockers) {
    const d = clearance(p, b);
    if (d < .28) return null;
    if (d < .85) score -= (.85 - d) * 2.2;
  }

  // Characters themselves hide one another: penalise a view along the line between them.
  const ax = hero.x - p.x, az = hero.z - p.z, bx = npc.x - p.x, bz = npc.z - p.z;
  const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1;
  const cos = (ax * bx + az * bz) / (la * lb);
  const angle = Math.acos(clamp(cos, -1, 1));
  const wanted = .26;
  if (angle < wanted) score -= (wanted - angle) * 45;

  const dist = Math.hypot(p.x - center.x, p.z - center.z);
  const sep = Math.hypot(hero.x - npc.x, hero.z - npc.z);
  const ideal = (s.room ? 3.0 : 3.6) + Math.max(0, Math.min(sep, 8) - 1.8) * .7;
  score -= Math.abs(dist - ideal) * 1.5;
  score -= Math.abs(p.y - (hero.y + npc.y) / 2 - 2.1) * .8;
  score -= Math.abs(la - lb) / Math.max(la, lb) * 2;

  let sx = hero.x - npc.x, sz = hero.z - npc.z;
  const sl = Math.hypot(sx, sz) || 1;
  sx /= sl; sz /= sl;
  // Slight preference for the same shoulder as the old talk camera.
  const side = ((p.x - center.x) * -sz + (p.z - center.z) * sx) / (dist || 1);
  score += side > 0 ? .15 : 0;
  if (previous && dist > .01) {
    score -= Math.min(4, vdist(p, previous)) * .12;
  }

  const blockers = sightBlockers(p, s);
  for (const t of targets) {
    for (const b of blockers) {
      if (segmentHits(p, t, b, b.kind === "leaves" ? .08 : .03)) score -= b.kind === "leaves" ? 30 : 60;
    }
  }
  let terrain = false;
  if (!s.room && s.ground) {
    terrain = targets.some((t) => terrainBlocks(p, t, s.ground));
    if (terrain) score -= 100;
  }
  // Keep the whole sight line in the same room (rooms are convex; interior partitions are blockers).
  if (s.room) {
    const r = s.room;
    for (const t of targets) {
      // A person right by a wall is fine; a camera on the other side of the door is not.
      if (roomClearance(t, r) < -.7) score -= 2;
    }
  }
  const clear = blockers.length === 0 && !terrain;
  return { position: { ...p }, target: center, score, clear, fade: !clear && blockers.some((b) => b.kind === "leaves"), blockers };
}

export function chooseTalkCamera(s: TalkScene, previous?: V3 | null): TalkShot {
  // Only nearby blockers can affect this conversation.
  const mid = talkCenter(s.pair);
  const sep = Math.hypot(s.pair.hero.x - s.pair.npc.x, s.pair.hero.z - s.pair.npc.z);
  const reach = 9 + sep;
  const near = s.blockers.filter((b) => clearance({ x: mid.x, y: b.c.y, z: mid.z }, b) < reach || (b.end && Math.hypot(b.end.x - mid.x, b.end.z - mid.z) < reach));
  const localScene = { ...s, blockers: near };
  let best: TalkShot | null = null;
  for (const p of talkCandidates(localScene)) {
    const shot = scoreTalkCamera(p, localScene, previous);
    if (!shot) continue;
    if (!best || (shot.clear && !best.clear) || (shot.clear === best.clear && shot.score > best.score + 1e-9)) best = shot;
  }
  if (best) return best;

  // Extremely crowded: still keep the lens in the room / above ground, then use leaf fading.
  let bestFallback: TalkShot | null = null;
  let bestValue = -Infinity;
  for (const p of talkCandidates(localScene)) {
    if (s.room && roomClearance(p, s.room) < .29) continue;
    if (!s.room && s.ground && p.y < s.ground(p.x, p.z) + .6) continue;
    const blockers = sightBlockers(p, localScene);
    let value = -blockers.reduce((n, b) => n + (b.kind === "leaves" ? 30 : 100), 0);
    for (const b of localScene.blockers) if (clearance(p, b) < .28) value -= b.kind === "leaves" ? 40 : 150;
    if (value > bestValue) {
      bestValue = value;
      bestFallback = { position: { ...p }, target: mid, score: value, clear: false, fade: blockers.some((b) => b.kind === "leaves"), blockers };
    }
  }
  if (bestFallback) return bestFallback;
  const p = s.room ? clampToRoom({ x: mid.x, y: mid.y + .6, z: mid.z + 1 }, s.room) : { x: mid.x, y: Math.max(mid.y + .6, (s.ground?.(mid.x, mid.z + 2) ?? mid.y - 1) + .75), z: mid.z + 2 };
  const blockers = sightBlockers(p, localScene);
  return { position: p, target: mid, score: -1000, clear: false, fade: blockers.some((b) => b.kind === "leaves"), blockers };
}

export type TalkCamState = {
  key: string | null;
  shot: TalkShot | null;
  position: V3 | null;
  target: V3 | null;
  from: V3 | null;
  fromTarget: V3 | null;
  t: number;
  duration: number;
  check: number;
  blocked: number;
  picks: number;
  anchor: TalkPair | null;
};

export function createTalkCamState(): TalkCamState {
  return { key: null, shot: null, position: null, target: null, from: null, fromTarget: null, t: 0, duration: 0, check: 0, blocked: 0, picks: 0, anchor: null };
}

export function transitionClear(a: V3, b: V3, s: TalkScene) {
  if (s.room && (roomClearance(a, s.room) < .1 || roomClearance(b, s.room) < .1)) return false;
  if (s.blockers.some((o) => segmentHits(a, b, o, .12))) return false;
  for (const who of [s.pair.hero, s.pair.npc]) {
    if (segSeg(a, b, who, { x: who.x, y: who.y + 1.8, z: who.z }) < .55) return false;
  }
  return !(!s.room && terrainBlocks(a, b, s.ground));
}

/** Advance the held shot. scene() is called only when choosing or checking, never for every rendered frame. */
export function stepTalkCamera(st: TalkCamState, key: string | null, dt: number, pair: TalkPair, current: { position: V3; target?: V3 }, scene: () => TalkScene): TalkCamState {
  if (key === null) {
    Object.assign(st, createTalkCamState());
    return st;
  }
  const step = Math.max(0, Math.min(dt, .1));
  const begin = (s: TalkScene, shot: TalkShot, start?: V3) => {
    const from = st.position ?? start ?? current.position;
    const fromTarget = st.target ?? current.target ?? shot.target;
    st.shot = shot;
    st.from = { ...from };
    st.fromTarget = { ...fromTarget };
    st.duration = transitionClear(from, shot.position, s) && vdist(from, shot.position) < 7 ? .5 : 0;
    st.t = 0;
    st.check = 0;
    st.blocked = 0;
    st.picks++;
    st.anchor = { ...s.pair, hero: { ...s.pair.hero }, npc: { ...s.pair.npc } };
    if (st.duration === 0) {
      st.position = { ...shot.position };
      st.target = { ...shot.target };
    } else {
      st.position = { ...from };
      st.target = { ...fromTarget };
    }
  };

  if (st.key !== key || !st.shot) {
    Object.assign(st, createTalkCamState());
    st.key = key;
    const s = scene();
    begin(s, chooseTalkCamera(s, current.position));
    return st;
  }

  if (st.duration > 0 && st.t < st.duration && st.from && st.fromTarget) {
    st.t = Math.min(st.duration, st.t + step);
    const u = st.t / st.duration;
    const e = u * u * (3 - 2 * u);
    st.position = u >= 1 ? { ...st.shot.position } : vlerp(st.from, st.shot.position, e);
    st.target = u >= 1 ? { ...st.shot.target } : vlerp(st.fromTarget, st.shot.target, e);
  }

  st.check += step;
  if (st.check + 1e-9 >= TALK_RECHECK) {
    const elapsed = st.check;
    st.check = 0;
    const s = scene();
    const shot = st.shot;
    const hits = sightBlockers(shot.position, s);
    const inside = s.blockers.some((b) => clearance(shot.position, b) < .15);
    const outside = s.room ? roomClearance(shot.position, s.room) < .2 : Boolean(s.ground && shot.position.y < s.ground(shot.position.x, shot.position.z) + .4);
    const terrain = !s.room && talkTargets(pair).some((t) => terrainBlocks(shot.position, t, s.ground));
    const moved = st.anchor ? Math.max(vdist(st.anchor.hero, pair.hero), vdist(st.anchor.npc, pair.npc)) > 1.25 : false;
    // The original fallback may already be the best available shot: only newly blocked shots start a re-pick.
    const newHits = hits.filter((b) => !shot.fade || b.kind !== "leaves");
    const blocked = newHits.length > 0 || inside || outside || terrain || moved;
    if (shot.fade) {
      // Keep fallback fading in sync with people who move during the same conversation.
      shot.blockers = hits;
    }
    if (!blocked) st.blocked = 0;
    else {
      st.blocked += elapsed;
      if (st.blocked + 1e-9 >= TALK_BLOCKED_HOLD) {
        const next = chooseTalkCamera(s, shot.position);
        const now = scoreTalkCamera(shot.position, s, shot.position);
        const better = next.clear ? !now?.clear : (!now || next.score > now.score + 8);
        if (better || outside || moved) begin(s, next);
        else {
          if (hits.some((b) => b.kind === "leaves")) { shot.fade = true; shot.blockers = hits; shot.clear = false; }
          st.blocked = 0;
        }
      }
    }
  }
  return st;
}
