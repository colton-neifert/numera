/**
 * NUM-8 RAFT_SAIL (Run 532): the play side of the rafts (raftSail.ts has the rules, raft.tsx the art).
 * WorldCanvas calls stepRaft once a frame (after movement, with the talk press) and pinHeroToRaft in its height
 * pass, so while live.raft >= 0 the hero stands on the deck behind the mast and rides along.
 * Controls on board: swing = fan the Gale Leaf into the sail, tilt = steer, stick forward = slow pole,
 * Jump or Interact = hop off toward the nearest bank.
 */
import { live } from "./live";
import { npcSolidAt } from "./npcSolid";
import { setHeroCue } from "./heroExpr";
import { RAFTS, RAFT_BOARD_R, RAFT_DECK, RAFT_HERO_Z, clampYaw, fanGust, fwdOf, hopDir, raftWater, nearestRaft, onDeck, raftDeckY, riderSpot, stepRaftPhysics, type Raft } from "./raftSail";
import { fanWhitewaterGust, hornStreamAt, makeWhitewaterRaft, stepWhitewaterRaft, type WhitewaterRaftState } from "./num95bRules";
import { waterSurfaceAt } from "./lush/waterRuns";
import { fieldHeight } from "./field";

export const WW_RAFT_IDX = 99;
export const WHITEWATER_RAFT: WhitewaterRaftState = makeWhitewaterRaft();

/** Sounds, set by raft.tsx from audio.ts (kept out of here so node tests can import this file). */
export const raftSfx = { board: () => {}, fan: () => {}, bump: () => {}, hop: () => {} };
/** Input reads, set by raft.tsx from input.ts (same reason): swing / jump presses and the stick. */
export const raftInput = { swing: () => false, jump: () => false, axes: () => ({ steer: 0, throttle: 0 }) };

const st = { cool: 0, hopT: 0, hopX: 0, hopZ: 0, bumpCd: 0, hintT: 0, simT: 0 };

export function raftRidden(): Raft | null {
  return live.raft >= 0 ? RAFTS[live.raft] ?? null : null;
}

function surfOf(r: Raft) {
  return raftWater(r.x, r.z)?.surf ?? 0;
}

/** Height pass: stand on the deck (or let go if something moved him away, e.g. a warp). */
export function pinHeroToRaft(): boolean {
  if (live.raft === WW_RAFT_IDX) {
    if (live.gliding) packKite();
    const r = WHITEWATER_RAFT;
    const fx = -Math.sin(r.yaw);
    const fz = -Math.cos(r.yaw);
    const px = r.x - fx * RAFT_HERO_Z;
    const pz = r.z - fz * RAFT_HERO_Z;
    if (live.house || live.dungeon || Math.hypot(live.x - px, live.z - pz) > 8) {
      live.raft = -1;
      return false;
    }
    const surf = waterSurfaceAt(r.x, r.z) ?? fieldHeight(r.x, r.z) + 0.18;
    live.x = px;
    live.z = pz;
    live.y = surf + RAFT_DECK + Math.sin(live.playT * 1.9 + r.phase) * 0.05;
    live.yaw = r.yaw;
    live.speed = Math.hypot(r.vx, r.vz);
    live.grounded = true;
    live.swim = false;
    return true;
  }
  const r = raftRidden();
  if (!r) return false;
  if (live.gliding) packKite();
  const p = riderSpot(r);
  if (live.house || live.dungeon || Math.hypot(live.x - p.x, live.z - p.z) > 6) {
    live.raft = -1;
    return false;
  }
  live.x = p.x;
  live.z = p.z;
  live.y = raftDeckY(r, surfOf(r), live.playT);
  live.yaw = r.yaw;
  live.speed = 0;
  live.grounded = true;
  live.swim = false;
  return true;
}

/** NUM-103: on a raft (or fanning its Gale Leaf) the kite is always packed. */
function packKite() {
  live.gliding = false;
  live.henGlide = false;
}

function board(i: number) {
  live.raft = i;
  packKite();
  live.speed = 0;
  live.swim = false;
  st.hopT = 0;
  raftSfx.board();
  pinHeroToRaft();
  if (st.hintT <= 0) {
    live.hint = "Swing to fan the Gale Leaf into the sail! Tilt to steer. Jump to hop off.";
    st.hintT = 40;
  }
}

function hopOff(r: Raft) {
  const d = hopDir(r, raftWater);
  live.raft = -1;
  live.raftHop = 6.2;
  live.yaw = Math.atan2(-d.x, -d.z);
  st.hopT = 0.42;
  st.hopX = d.x;
  st.hopZ = d.z;
  st.cool = 0.9;
  raftSfx.hop();
}

/** Once a frame in the meadow. talk: the Interact press (free for us). Returns true when it used the talk. */
export function stepRaft(dt: number, talk: boolean, frozen: boolean): boolean {
  st.cool = Math.max(0, st.cool - dt);
  st.bumpCd = Math.max(0, st.bumpCd - dt);
  st.hintT = Math.max(0, st.hintT - dt);
  // NUM-103: a hit / knockback knocks him off the raft (and the kite stays packed).
  if (live.raft >= 0 && (live.knock || (live.hurtT ?? 0) > 0)) {
    live.raft = -1;
    st.cool = Math.max(st.cool, 0.9);
    packKite();
  }
  const ridingWW = live.raft === WW_RAFT_IDX;
  const ridden = raftRidden();
  // Step the Horn Peak east-slope whitewater raft
  {
    const ww = WHITEWATER_RAFT;
    const wwDist = Math.hypot(ww.x - live.x, ww.z - live.z);
    if (wwDist < 260 || ridingWW) {
      const ax = ridingWW && !frozen ? raftInput.axes() : { steer: 0, throttle: 0 };
      const res = stepWhitewaterRaft(ww, frozen ? 0 : dt, ax.steer, ax.throttle, ridingWW && !frozen, live.playT);
      if (res.bumped && st.bumpCd <= 0 && wwDist < 40) {
        st.bumpCd = 0.6;
        raftSfx.bump();
      }
    } else if (ww.launched && Math.hypot(ww.homeX - live.x, ww.homeZ - live.z) > 65) {
      Object.assign(ww, makeWhitewaterRaft());
    }
  }
  // Every raft glides on (an empty one drifts to a stop); only the ridden one listens to the stick.
  for (let i = 0; i < RAFTS.length; i++) {
    const r = RAFTS[i];
    if (Math.hypot(r.x - live.x, r.z - live.z) > 320 && r !== ridden) continue;
    const mine = r === ridden && !frozen;
    const ax = mine ? raftInput.axes() : { steer: 0, throttle: 0 };
    const prevYaw = r.yaw;
    const res = stepRaftPhysics(r, frozen ? 0 : dt, raftWater, ax.steer, ax.throttle);
    clampYaw(r, prevYaw, raftWater);
    if (res.bumped && st.bumpCd <= 0 && Math.hypot(r.x - live.x, r.z - live.z) < 40) {
      st.bumpCd = 0.6;
      raftSfx.bump();
    }
  }
  // Hop-off glide: carry him clear of the deck while he is in the air.
  if (st.hopT > 0) {
    const k = Math.min(dt, st.hopT);
    st.hopT -= k;
    // NUM-205: the hop-off glide stops at solids (rocks, walls, trees) instead of sliding through them.
    const hx0 = live.x;
    const hz0 = live.z;
    const htx = hx0 + st.hopX * 7 * k;
    const htz = hz0 + st.hopZ * 7 * k;
    const hn = Math.max(1, Math.ceil(Math.hypot(htx - hx0, htz - hz0) / 0.2));
    let hsx = hx0;
    let hsz = hz0;
    for (let i = 0; i < hn; i++) {
      const tx = hsx + (htx - hx0) / hn;
      const tz = hsz + (htz - hz0) / hn;
      const hit = npcSolidAt(tx, tz);
      if (hit && Math.hypot(hit.x - tx, hit.z - tz) > 0.02) {
        st.hopT = 0;
        break;
      }
      hsx = tx;
      hsz = tz;
    }
    live.x = hsx;
    live.z = hsz;
  }
  live.nearRaft = -1;
  if (ridingWW) {
    if (frozen) {
      pinHeroToRaft();
      return false;
    }
    if (raftInput.swing() && fanWhitewaterGust(WHITEWATER_RAFT)) {
      raftSfx.fan();
      live.raftFanT = 0;
    }
    live.raftFanT += dt;
    if (live.raftFanT < 0.45) setHeroCue("determined", "reach", 0.2);
    if (raftInput.jump() || talk) {
      const s = hornStreamAt(WHITEWATER_RAFT.x, WHITEWATER_RAFT.z);
      const side = s.signedSide >= 0 ? 1 : -1;
      live.raft = -1;
      live.raftHop = 6.2;
      live.yaw = Math.atan2(-s.nx * side, -s.nz * side);
      st.hopT = 0.42;
      st.hopX = s.nx * side;
      st.hopZ = s.nz * side;
      st.cool = 0.9;
      raftSfx.hop();
      return talk;
    }
    pinHeroToRaft();
    return false;
  }
  if (ridden) {
    if (frozen) {
      pinHeroToRaft();
      return false;
    }
    if (raftInput.swing() && fanGust(ridden)) {
      raftSfx.fan();
      live.raftFanT = 0;
    }
    live.raftFanT += dt;
    if (live.raftFanT < 0.45) setHeroCue("determined", "reach", 0.2);
    if (raftInput.jump() || talk) {
      hopOff(ridden);
      return talk;
    }
    pinHeroToRaft();
    return false;
  }
  live.raftFanT = 9;
  if (frozen || live.house || live.dungeon || live.mounted || live.climbing) return false;
  // Check Horn Peak whitewater raft boarding too
  {
    const ww = WHITEWATER_RAFT;
    const dww = Math.hypot(live.x - ww.x, live.z - ww.z);
    if (dww < RAFT_BOARD_R) {
      const surf = waterSurfaceAt(ww.x, ww.z) ?? fieldHeight(ww.x, ww.z) + 0.18;
      const deck = surf + RAFT_DECK;
      if (st.cool <= 0 && dww < 2.2 && live.y > deck - 0.55 && live.y < deck + 1.6) {
        live.raft = WW_RAFT_IDX;
        packKite();
        live.speed = 0;
        live.swim = false;
        st.hopT = 0;
        raftSfx.board();
        pinHeroToRaft();
        return false;
      }
      live.nearRaft = WW_RAFT_IDX;
      if (talk && st.cool <= 0) {
        live.raft = WW_RAFT_IDX;
        packKite();
        live.speed = 0;
        live.swim = false;
        st.hopT = 0;
        raftSfx.board();
        pinHeroToRaft();
        live.hint = "Swing to fan the Gale Leaf and launch down the whitewater! Tilt to steer, Jump to hop off.";
        return true;
      }
      return false;
    }
  }
  const i = nearestRaft(RAFTS, live.x, live.z);
  if (i < 0) return false;
  const r = RAFTS[i];
  // Jumped (or stepped) onto the deck: aboard.
  const deck = raftDeckY(r, surfOf(r), live.playT);
  if (st.cool <= 0 && onDeck(r, live.x, live.z) && live.y > deck - 0.55 && live.y < deck + 1.6) {
    board(i);
    return false;
  }
  live.nearRaft = i;
  if (talk && st.cool <= 0) {
    board(i);
    return true;
  }
  return false;
}

/** For tests and QA: put the hero aboard raft i / read the fleet. */
export function boardRaft(i: number) {
  board(i);
}
export { RAFTS, fwdOf };

if (import.meta.env?.DEV && typeof window !== "undefined") {
  (window as unknown as { __raft?: unknown }).__raft = { rafts: RAFTS, board: boardRaft, fan: () => { const r = raftRidden(); if (r && fanGust(r)) { raftSfx.fan(); live.raftFanT = 0; } } };
}
