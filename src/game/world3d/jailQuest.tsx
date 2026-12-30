// Run 155 STOCKADE (Payton, Gerudo-Fortress style): a man outside a stone stockade in Oakstead Field asks you to free
// five prisoners. Inside, a corridor with five cells; guards walk between them with lanterns (stay out of their
// light, duck into doorways). Caught: you're thrown in the lockup; bomb its cracked back wall (or hack at it if you
// have no bombs) and crawl out through the tunnel. In each cell a masked ninja drops from the rafters: he blocks most
// blows by crossing his two swords in an X and does a jumping spin slam; beaten, he vanishes in smoke (bloodless) and
// the prisoner goes free. All five: the man gives the Magic Meter and the Fire Ring.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { useGame } from "../store";
import { Humanoid } from "./actors";
import { heightAt } from "./field";
import { live } from "./live";
import { spearFlurry } from "./spearFlurry";
import { beginRealm } from "./realms";
import { realmWanted } from "./market";
import { puffAt, sparkAt } from "./fx";
import { JAIL, JAIL_FLOOR } from "./jailShape";
import { grantMagic, teachSkill } from "../skills";
import { assignC, cSlots } from "../cButtons";
import { RockCrack } from "./crack";
import { enemiesOn } from "../foesSwitch";

export const JAIL_GATE = { x: 150, z: 110 };
const MAN = { x: JAIL_GATE.x - 9.5, z: JAIL_GATE.z + 3.2 };
export const CELLS = [
  { z: 14, s: 1 },
  { z: 28, s: -1 },
  { z: 42, s: 1 },
  { z: 56, s: -1 },
  { z: 70, s: 1 },
];
export const GUARDS = [21, 35, 49, 63];
const LEN = 76;
const LOCK = { x0: -10.8, x1: -5.2, z0: 1.2, z1: 7.8, wallZ: 4.5 };
const TUNNEL = { x0: -17, x1: -10.6, z0: 3.95, z1: 5.05 };
const W = (x: number, z: number) => ({ x: JAIL.x + x, z: JAIL.z + z });
const Lx = (x: number) => x - JAIL.x;
const Lz = (z: number) => z - JAIL.z;
const q = (k: string) => useGame.getState().quests?.[k] ?? 0;
export const freedMask = () => q("jailFree");
export const freedCount = () => [0, 1, 2, 3, 4].filter((i) => freedMask() & (1 << i)).length;
const wallOpen = () => q("jailWall") > 0;

type R = [number, number, number, number];
function regions(): R[] {
  const out: R[] = [[-2.4, 2.4, 0.5, LEN - 0.5]];
  for (const c of CELLS) {
    out.push(c.s > 0 ? [2.0, 3.4, c.z - 0.95, c.z + 0.95] : [-3.4, -2.0, c.z - 0.95, c.z + 0.95]);
    out.push(c.s > 0 ? [3.0, 12.4, c.z - 4.4, c.z + 4.4] : [-12.4, -3.0, c.z - 4.4, c.z + 4.4]);
  }
  out.push([LOCK.x0 + 0.4, LOCK.x1 - 0.4, LOCK.z0 + 0.4, LOCK.z1 - 0.4]);
  if (wallOpen()) out.push([TUNNEL.x0, TUNNEL.x1 + 0.8, TUNNEL.z0, TUNNEL.z1]);
  return out;
}
const inR = (r: R, x: number, z: number) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];

export function collideJail(nx: number, nz: number) {
  if (live.realm !== "jail") return null;
  const x = Lx(nx);
  const z = Lz(nz);
  const rs = regions();
  if (rs.some((r) => inR(r, x, z))) return null;
  const ox = Lx(live.x);
  const oz = Lz(live.z);
  const home = rs.find((r) => inR(r, ox, oz)) ?? rs[0]!;
  const cx = Math.min(home[1], Math.max(home[0], x));
  const cz = Math.min(home[3], Math.max(home[2], z));
  // Slide along whichever axis still lands inside some region.
  if (rs.some((r) => inR(r, x, oz))) return W(x, oz);
  if (rs.some((r) => inR(r, ox, z))) return W(ox, z);
  return W(cx, cz);
}

/** The stockade's outer block in the field: solid but for its west door. */
export function collideJailGate(nx: number, nz: number) {
  const dx = nx - JAIL_GATE.x;
  const dz = nz - JAIL_GATE.z;
  if (Math.abs(dx) > 7.4 || Math.abs(dz) > 6.6) return null;
  // Wide arched west gate opening so players can walk straight into the canyon jail stronghold.
  if (dx < -4.2 && Math.abs(dz) < 1.75) return null;
  const px = 7.4 - Math.abs(dx);
  const pz = 6.6 - Math.abs(dz);
  if (px < pz) return { x: JAIL_GATE.x + Math.sign(dx || 1) * 7.4, z: nz };
  return { x: nx, z: JAIL_GATE.z + Math.sign(dz || 1) * 6.6 };
}

type Ninja = { st: "wait" | "drop" | "stalk" | "wind" | "leap" | "recover" | "block" | "hit" | "gone"; t: number; x: number; z: number; y: number; hp: number; tx: number; tz: number; yaw: number; latch: boolean };
type Guard = { z: number; dir: number; pause: number };
const S = {
  ninjas: CELLS.map((c) => ({ st: "wait", t: 0, x: JAIL.x + c.s * 8, z: JAIL.z + c.z, y: 0, hp: 4, tx: 0, tz: 0, yaw: 0, latch: false }) as Ninja),
  guards: GUARDS.map((z, i) => ({ z: z + (i % 2 ? 2 : -2), dir: i % 2 ? -1 : 1, pause: 0 }) as Guard),
  caughtT: 0,
  crawl: 0,
  lockHint: false,
  wallHits: 0,
  wallLatch: false,
  freedT: [0, 0, 0, 0, 0],
};
export const jailState = S;

function catchHero() {
  if (S.caughtT > 0) return;
  S.caughtT = 0.001;
  sfx.tell();
  sfx.locked();
  live.banner = "Caught! The guards throw you in the lockup.";
  live.bannerMs = 2600;
  live.jailCaught = (live.jailCaught ?? 0) + 1;
}

export function jailBlast(x: number, z: number) {
  if (live.realm !== "jail" || wallOpen()) return;
  const w = W(LOCK.x0, LOCK.wallZ);
  if (Math.hypot(x - w.x, z - w.z) > 2.8) return;
  openWall("The cracked wall blows open! A low tunnel behind it.");
}
function openWall(msg: string) {
  useGame.getState().setQuest("jailWall", 1);
  sfx.grind();
  sfx.secret();
  live.trauma = Math.min(1, live.trauma + 0.4);
  const w = W(LOCK.x0, LOCK.wallZ);
  puffAt(w.x, w.z, JAIL_FLOOR + 1, true);
  live.listen = msg;
  live.hint = "Crawl through the tunnel.";
}

function heroInCell(i: number) {
  const c = CELLS[i]!;
  const x = Lx(live.x) * c.s;
  return x > 3.2 && Math.abs(Lz(live.z) - c.z) < 4.6;
}

/** Player-loop tick (runs even while frozen, for the crawl and the throw-in). Returns true if it used the talk. */
export function stepJail(dt: number, talk: boolean) {
  // Outside: the man.
  const outside = !live.realm || live.realm === "surface";
  live.nearJailMan = outside && !live.house && !live.mounted && Math.hypot(live.x - MAN.x, live.z - MAN.z) < 2.6;
  if (outside) {
    if (talk && live.nearJailMan) {
      manTalk();
      return true;
    }
    // Run 553 NUM-90: playable canyon stone jail stronghold — walking up to the gate auto-starts the rescue even if
    // you haven't spoken to the man yet, and entering is smooth and forgiving.
    if (!live.realmWarp && !live.roomWarp && Math.hypot(live.x - (JAIL_GATE.x - 6.4), live.z - JAIL_GATE.z) < 1.55) {
      if (freedCount() >= 5) {
        if (q("magic") < 1) {
          live.hint = "All 5 prisoners are free! Talk to the man outside for your reward.";
        } else {
          live.hint = "Everyone is free. The canyon stronghold is quiet now.";
        }
        live.x = JAIL_GATE.x - 8.2;
      } else {
        if (q("jail") < 1) {
          useGame.getState().setQuest("jail", 1);
          live.banner = "The Canyon Jail Stronghold! Free all 5 prisoners inside.";
          live.bannerMs = 3400;
        }
        sfx.creak();
        beginRealm("jail", "The Stockade", JAIL.x, JAIL.z + 1.6, Math.PI);
      }
    }
    return false;
  }
  if (live.realm !== "jail") return false;
  if (live.realmWarp) return false;
  const lx = Lx(live.x);
  const lz = Lz(live.z);
  // Leave by the door.
  if (lz < 0.8 && Math.abs(lx) < 1.3) {
    beginRealm("surface", "", JAIL_GATE.x - 7.6, JAIL_GATE.z, Math.PI / 2);
    return false;
  }
  // Thrown in the lockup.
  if (S.caughtT > 0) {
    S.caughtT += dt;
    live.speed = 0;
    if (S.caughtT > 1.0) {
      S.caughtT = 0;
      S.lockHint = false;
      const p = W((LOCK.x0 + LOCK.x1) / 2 + 0.8, LOCK.wallZ);
      beginRealm("jail", "", p.x, p.z, Math.PI / 2);
      for (const g of S.guards) g.pause = 1.5;
    }
    return false;
  }
  const inLock = lx < LOCK.x1 && lx > LOCK.x0 && lz < LOCK.z1;
  if (inLock && !S.lockHint) {
    S.lockHint = true;
    live.listen = wallOpen() ? "Back in the lockup. The tunnel is still open." : "Locked in. The back wall looks cracked...";
  }
  // Hacking at the wall when you have no bombs.
  if (inLock && !wallOpen()) {
    const g = useGame.getState();
    void g;
    const w = W(LOCK.x0, LOCK.wallZ);
    const s = live.slash;
    // NUM-245: bombs are gone, so weapon hits always count (3 hits, or one spear-flurry strike).
    if (s && Math.hypot(s.x - w.x, s.z - w.z) < 1.8) {
      if (!S.wallLatch) {
        S.wallLatch = true;
        S.wallHits++;
        sfx.material("stone", true);
        sparkAt(w.x + 0.3, JAIL_FLOOR + 1, w.z, 6);
        if (S.wallHits >= 3 || spearFlurry.phase === "flurry") openWall("The cracked wall crumbles! A low tunnel behind it.");
      }
    } else if (!s) S.wallLatch = false;
  }
  // The crawl: into the tunnel mouth, he crawls through on his own and comes out by the door.
  if (S.crawl > 0) {
    S.crawl += dt;
    const u = Math.min(1, S.crawl / 2.6);
    const p = W(TUNNEL.x1 - u * (TUNNEL.x1 - TUNNEL.x0 - 0.6), (TUNNEL.z0 + TUNNEL.z1) / 2);
    live.x = p.x;
    live.z = p.z;
    live.y = JAIL_FLOOR;
    live.yaw = Math.PI / 2;
    live.crouch = true;
    live.speed = 0;
    if (S.crawl > 2.7) {
      S.crawl = 0;
      live.jailCrawl = false;
      live.crouch = false;
      beginRealm("jail", "", JAIL.x + 1.4, JAIL.z + 2.2, Math.PI);
    }
    return false;
  }
  if (wallOpen() && lx < LOCK.x0 + 0.5 && Math.abs(lz - LOCK.wallZ) < 0.7) {
    S.crawl = 0.001;
    live.jailCrawl = true;
    sfx.scrape();
    return false;
  }
  // Guards.
  for (const g of S.guards) {
    if (g.pause > 0) {
      g.pause -= dt;
      if (g.pause <= 0) g.dir *= -1;
    } else {
      g.z += g.dir * 1.5 * dt;
      const i = S.guards.indexOf(g);
      const mid = GUARDS[i]!;
      if (Math.abs(g.z - mid) > 4.2) {
        g.z = mid + Math.sign(g.z - mid) * 4.2;
        g.pause = 1.2;
      }
    }
    const dz = lz - g.z;
    const dx = lx;
    const d = Math.hypot(dx, dz);
    const ahead = dz * g.dir;
    const seen = d < 6.8 && ahead > 0.2 && Math.abs(dx) < ahead * 0.62 && Math.abs(lx) < 2.6;
    // Run 291 NO_ENEMIES: with enemies off the guards are gone, so nobody catches you.
    if (enemiesOn() && (seen || d < 1.0)) catchHero();
  }
  // Ninjas.
  S.ninjas.forEach((n, i) => stepNinja(n, i, dt));
  return false;
}

function manTalk() {
  const st = useGame.getState();
  const n = freedCount();
  if (q("jail") < 1) {
    st.setQuest("jail", 1);
    live.banner = "\"My friends are locked in the stockade. Five of them. Free them, and I'll give you something special.\"";
    live.bannerMs = 4200;
    sfx.ok();
  } else if (n < 5) {
    live.banner = enemiesOn() ? `"${n} of 5 are home. Stay out of the guards' lantern light!"` : `"${n} of 5 are home. The cells are just inside."`;
    live.bannerMs = 3000;
    sfx.ok();
  } else if (q("magic") < 1) {
    grantMagic();
    teachSkill("fire");
    const slots = cSlots(useGame.getState());
    const free = slots.findIndex((s) => !s);
    if (free >= 0) assignC(free, "fire");
    st.setQuest("jail", 2);
    live.banner = "You got the Magic Meter and the Fire Ring! When the green meter is full, press 🔥 and fire bursts all around you.";
    live.bannerMs = 5200;
    sfx.chestRare();
    sfx.secretFound();
  } else {
    live.banner = "\"Thank you, friend. They're all home safe.\"";
    live.bannerMs = 2600;
  }
}

function stepNinja(n: Ninja, i: number, dt: number) {
  const freed = (freedMask() & (1 << i)) !== 0;
  if (freed) {
    n.st = "gone";
    return;
  }
  const c = CELLS[i]!;
  const cx = JAIL.x + c.s * 7.7;
  const cz = JAIL.z + c.z;
  n.t += dt;
  if (n.st === "wait") {
    n.x = cx;
    n.z = cz;
    n.y = 5;
    if (heroInCell(i) && !enemiesOn()) {
      // Run 291 NO_ENEMIES: no ninja in the rafters; stepping into the cell sets the prisoner free.
      n.st = "gone";
      const m = freedMask() | (1 << i);
      useGame.getState().setQuest("jailFree", m);
      S.freedT[i] = 0.001;
      const k = freedCount();
      live.banner = k >= 5 ? "Prisoner freed! That's all five. Go tell the man outside." : `You unlock the cell. Prisoner freed! (${k}/5)`;
      live.bannerMs = 3000;
      sfx.secretFound();
      return;
    }
    if (heroInCell(i)) {
      n.st = "drop";
      n.t = 0;
      n.hp = 4;
      sfx.swing();
      live.banner = "A masked ninja drops from the rafters!";
      live.bannerMs = 1800;
    }
    return;
  }
  if (n.st === "gone") return;
  const dx = live.x - n.x;
  const dz = live.z - n.z;
  const d = Math.hypot(dx, dz) || 0.01;
  // Left the cell mid-fight: he waits up in the rafters again.
  if (!heroInCell(i) && n.st !== "drop") {
    n.st = "wait";
    return;
  }
  n.yaw = Math.atan2(-dx, -dz);
  if (n.st === "drop") {
    const u = Math.min(1, n.t / 0.55);
    n.y = 5 * (1 - u * u);
    if (u >= 1) {
      n.st = "stalk";
      n.t = 0;
      sfx.land();
      live.trauma = Math.min(1, live.trauma + 0.25);
    }
    return;
  }
  // The hero's blade.
  const s = live.slash;
  const struck = s && Math.hypot(s.x - n.x, s.z - n.z) < (s.r ?? 1) + 0.6;
  if (struck && !n.latch && n.st !== "leap" && n.st !== "hit") {
    n.latch = true;
    const exposed = n.st === "recover" || Boolean(live.fireRing);
    if (!exposed && Math.random() < 0.75) {
      n.st = "block";
      n.t = 0;
      sfx.block(false);
      sfx.material("metal", true);
      sparkAt(n.x, JAIL_FLOOR + 1.2, n.z, 8);
      live.hitStop = Math.max(live.hitStop, 0.05);
    } else {
      n.hp -= live.fireRing ? 2 : 1;
      n.st = "hit";
      n.t = 0;
      sfx.hit();
      live.hitStop = Math.max(live.hitStop, 0.08);
      n.x -= (dx / d) * 1.2;
      n.z -= (dz / d) * 1.2;
      if (n.hp <= 0) {
        n.st = "gone";
        puffAt(n.x, n.z, JAIL_FLOOR + 1, true);
        sfx.foeDown();
        const m = freedMask() | (1 << i);
        useGame.getState().setQuest("jailFree", m);
        S.freedT[i] = 0.001;
        const k = freedCount();
        live.banner = k >= 5 ? "Prisoner freed! That's all five. Go tell the man outside." : `The ninja vanishes in smoke. Prisoner freed! (${k}/5)`;
        live.bannerMs = 3000;
        sfx.secretFound();
        return;
      }
    }
  }
  if (!s) n.latch = false;
  const clampCell = () => {
    const x0 = c.s > 0 ? 3.6 : -12;
    const x1 = c.s > 0 ? 12 : -3.6;
    n.x = JAIL.x + Math.min(x1, Math.max(x0, n.x - JAIL.x));
    n.z = JAIL.z + Math.min(c.z + 4, Math.max(c.z - 4, n.z - JAIL.z));
  };
  if (n.st === "block" && n.t > 0.45) {
    n.st = "stalk";
    n.t = 0;
  }
  if (n.st === "hit" && n.t > 0.5) {
    n.st = "stalk";
    n.t = 0;
  }
  if (n.st === "stalk") {
    const want = 2.2;
    const sp = 3.2 * dt;
    if (d > want) {
      n.x += (dx / d) * Math.min(sp, d - want);
      n.z += (dz / d) * Math.min(sp, d - want);
    } else {
      // Circle a little.
      n.x += (-dz / d) * sp * 0.4;
      n.z += (dx / d) * sp * 0.4;
    }
    if (n.t > 1.8 + (i % 3) * 0.3) {
      n.st = "wind";
      n.t = 0;
      n.tx = live.x;
      n.tz = live.z;
    }
  } else if (n.st === "wind") {
    if (n.t > 0.5) {
      n.st = "leap";
      n.t = 0;
      sfx.swing();
      sfx.yah?.(false);
      n.tx = live.x;
      n.tz = live.z;
    }
  } else if (n.st === "leap") {
    const u = Math.min(1, n.t / 0.75);
    const sx = n.x;
    const sz = n.z;
    n.x = sx + (n.tx - sx) * Math.min(1, dt * 4);
    n.z = sz + (n.tz - sz) * Math.min(1, dt * 4);
    n.y = Math.sin(u * Math.PI) * 2.4;
    if (u >= 1) {
      n.y = 0;
      n.st = "recover";
      n.t = 0;
      sfx.axeSlam?.();
      live.trauma = Math.min(1, live.trauma + 0.4);
      puffAt(n.x, n.z, JAIL_FLOOR + 0.1, false);
      if (Math.hypot(live.x - n.x, live.z - n.z) < 2.0) useGame.getState().hurtField(4, false, { x: n.x, z: n.z });
    }
  } else if (n.st === "recover" && n.t > 0.9) {
    n.st = "stalk";
    n.t = 0;
  }
  clampCell();
}

const STONE = "#5e5a56";
const MASK_Y = 1.36;
const DARK = "#3e3a36";
function Wall({ a, b, h = 4.2, t = 0.5, col = STONE }: { a: [number, number]; b: [number, number]; h?: number; t?: number; col?: string }) {
  const cx = (a[0] + b[0]) / 2;
  const cz = (a[1] + b[1]) / 2;
  const lx = Math.abs(b[0] - a[0]);
  const lz = Math.abs(b[1] - a[1]);
  return (
    <mesh position={[cx, h / 2, cz]}>
      <boxGeometry args={[Math.max(t, lx), h, Math.max(t, lz)]} />
      <meshLambertMaterial color={col} />
    </mesh>
  );
}
/** A wall along z at x from z0 to z1 with doorway gaps (centre, half-width). */
function zWall(x: number, z0: number, z1: number, gaps: [number, number][], key: string) {
  const segs: [number, number][] = [];
  let at = z0;
  for (const [c, hw] of [...gaps].sort((p, q2) => p[0] - q2[0])) {
    if (c - hw > at) segs.push([at, c - hw]);
    at = c + hw;
  }
  if (at < z1) segs.push([at, z1]);
  return segs.map(([p, q2], k) => <Wall key={`${key}${k}`} a={[x, p]} b={[x, q2]} />);
}

const PRIS_LOOKS = ["#7a5a3a", "#3a6a8a", "#8a3a4a", "#5a7a3a", "#6a4a8a"].map((t, i) => ({ tunic: t, sash: "#c8b080", hair: ["#2a1a10", "#8a5a32", "#d8b060", "#4a2a18", "#1a1a1a"][i], skin: ["#c8946c", "#e0b088", "#8a5a3a", "#d8a878", "#b07a52"][i], boots: "#3a2a1e", pants: "#4a4a4a", pantsOwn: true }));
const GUARD_LOOK = { tunic: "#4a4a5a", sash: "#a08040", hair: "#3a2a1a", skin: "#c8946c", boots: "#2a2020", pants: "#2a2a3a", pantsOwn: true, kit: "guard", cap: "#5a5a66", brows: "angry", build: "stocky" };
const NINJA_LOOK = { tunic: "#1c1c24", sash: "#7a1a2a", hair: "#101014", skin: "#c8946c", boots: "#141418", pants: "#1c1c24", pantsOwn: true, shirt: "#1c1c24", cap: "#101014", build: "slim", brows: "angry", mouth: "flat" };
const MAN_LOOK = { tunic: "#6a7a4a", sash: "#d8c080", hair: "#9a9a9a", skin: "#d8a878", boots: "#4a3020", pants: "#4a3a2a" };

/** Guard: lantern, spear and a pale cone of lantern light on the floor showing where he can see. */
function GuardMan({ i }: { i: number }) {
  const g = useRef<THREE.Group>(null);
  const gait = useRef(true);
  const wave = useRef(false);
  const look = useMemo(() => GUARD_LOOK as never, []);
  const cone = useMemo(() => {
    const geo = new THREE.CircleGeometry(6.8, 20, -Math.atan(0.62), 2 * Math.atan(0.62));
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(Math.PI / 2);
    return geo;
  }, []);
  useFrame(() => {
    const s = S.guards[i]!;
    if (!g.current) return;
    g.current.position.set(JAIL.x, JAIL_FLOOR, JAIL.z + s.z);
    g.current.rotation.y = s.dir > 0 ? Math.PI : 0;
    gait.current = s.pause <= 0;
  });
  return (
    <group ref={g}>
      <Humanoid look={look} gait={gait} wave={wave} />
      <mesh position={[0.35, 1.0, -0.3]}>
        <boxGeometry args={[0.18, 0.24, 0.18]} />
        <meshBasicMaterial color="#ffd27a" />
      </mesh>
      <mesh position={[-0.35, 1.2, -0.1]} rotation={[0.1, 0, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 2.4, 5]} />
        <meshLambertMaterial color="#6a4a2a" />
      </mesh>
      <mesh geometry={cone} position={[0, 0.04, 0]} rotation={[0, Math.PI, 0]}>
        <meshBasicMaterial color="#ffe08a" transparent opacity={0.22} depthWrite={false} />
      </mesh>
    </group>
  );
}

function NinjaMan({ i }: { i: number }) {
  const g = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const swL = useRef<THREE.Group>(null);
  const swR = useRef<THREE.Group>(null);
  const gait = useRef(false);
  const wave = useRef(false);
  const look = useMemo(() => NINJA_LOOK as never, []);
  useFrame(() => {
    const n = S.ninjas[i]!;
    if (!g.current || !spin.current || !swL.current || !swR.current) return;
    g.current.visible = n.st !== "gone" && live.realm === "jail" && n.st !== "wait";
    g.current.position.set(n.x, JAIL_FLOOR + n.y, n.z);
    g.current.rotation.y = n.yaw;
    spin.current.rotation.y = n.st === "leap" ? n.t * 22 : 0;
    spin.current.scale.y = n.st === "wind" ? 0.8 : 1;
    gait.current = n.st === "stalk";
    const x = n.st === "block";
    // Swords: at his sides, crossed in an X in front when blocking, held out when spinning.
    swL.current.position.set(x ? -0.05 : -0.42, x ? 1.25 : 0.95, x ? -0.45 : -0.15);
    swR.current.position.set(x ? 0.05 : 0.42, x ? 1.25 : 0.95, x ? -0.45 : -0.15);
    swL.current.rotation.set(x ? 0 : -1.2, 0, x ? 0.75 : n.st === "leap" ? 1.5 : 0.2);
    swR.current.rotation.set(x ? 0 : -1.2, 0, x ? -0.75 : n.st === "leap" ? -1.5 : -0.2);
  });
  const sword = (
    <>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[0.05, 0.9, 0.02]} />
        <meshStandardMaterial color="#d8dce4" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[0.2, 0.04, 0.05]} />
        <meshLambertMaterial color="#202020" />
      </mesh>
      <mesh position={[0, -0.18, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.22, 5]} />
        <meshLambertMaterial color="#7a1a2a" />
      </mesh>
    </>
  );
  return (
    <group ref={g} visible={false}>
      <group ref={spin}>
        <Humanoid look={look} gait={gait} wave={wave} />
        {/* Mask: a dark wrap over the lower face with a slit for the eyes. */}
        <mesh position={[0, MASK_Y + 0.02, -0.12]}>
          <boxGeometry args={[0.44, 0.15, 0.2]} />
          <meshLambertMaterial color="#101014" />
        </mesh>
        <mesh position={[0, MASK_Y + 0.07, -0.25]}>
          <boxGeometry args={[0.46, 0.03, 0.04]} />
          <meshLambertMaterial color="#7a1a2a" />
        </mesh>
        <group ref={swL}>{sword}</group>
        <group ref={swR}>{sword}</group>
      </group>
    </group>
  );
}

function Prisoner({ i }: { i: number }) {
  const g = useRef<THREE.Group>(null);
  const chain = useRef<THREE.Group>(null);
  const gait = useRef(false);
  const wave = useRef(false);
  const look = useMemo(() => PRIS_LOOKS[i] as never, [i]);
  const c = CELLS[i]!;
  useFrame((_, dt) => {
    if (!g.current || !chain.current) return;
    const freed = (freedMask() & (1 << i)) !== 0;
    if (S.freedT[i]! > 0) S.freedT[i]! += dt;
    const ft = S.freedT[i]!;
    // Freed earlier (another visit): already gone home.
    g.current.visible = !freed || (ft > 0 && ft < 3.2);
    chain.current.visible = !freed;
    wave.current = freed;
    const p = W(c.s * 11.4, c.z);
    g.current.position.set(p.x, JAIL_FLOOR + (freed && ft < 1.2 ? Math.abs(Math.sin(ft * 9)) * 0.3 : 0), p.z);
    g.current.rotation.y = c.s > 0 ? Math.PI / 2 : -Math.PI / 2;
    const k = ft > 2.2 ? Math.max(0.01, 1 - (ft - 2.2)) : 1;
    g.current.scale.setScalar(k);
  });
  return (
    <group>
      <group ref={g}>
        <Humanoid look={look} gait={gait} wave={wave} kid={i % 2 === 1} />
      </group>
      <group ref={chain} position={[JAIL.x + c.s * 12.3, JAIL_FLOOR + 1.3, JAIL.z + c.z]}>
        {[-0.3, 0.3].map((o) => (
          <mesh key={o} position={[0, 0, o]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.1, 0.03, 5, 10]} />
            <meshStandardMaterial color="#7a7a80" metalness={0.7} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Run 506 LAZY_REALMS (iPad memory): the stockade interior (about 26 MB of geometry) is only mounted while the hero
 * is inside it (or a realm fade is taking him there). The jail quest logic (stepJail) runs in the player loop. */
export function JailRealm() {
  const [on, setOn] = useState(() => realmWanted("jail"));
  useFrame(() => {
    const want = realmWanted("jail");
    if (want !== on) setOn(want);
  });
  return on ? <JailInside /> : null;
}

/** Inside the stockade (realm "jail"). */
export function JailInside() {
  const root = useRef<THREE.Group>(null);
  const plug = useRef<THREE.Group>(null);
  useFrame(() => {
    if (root.current) root.current.visible = live.realm === "jail";
    if (plug.current) plug.current.visible = !wallOpen();
  });
  const left = CELLS.filter((c) => c.s < 0).map((c) => [c.z, 1.0] as [number, number]);
  const right = CELLS.filter((c) => c.s > 0).map((c) => [c.z, 1.0] as [number, number]);
  return (
    <group ref={root} visible={false}>
      <group position={[JAIL.x, JAIL_FLOOR, JAIL.z]}>
        <mesh position={[0, -0.05, LEN / 2]} receiveShadow>
          <boxGeometry args={[40, 0.1, LEN + 10]} />
          <meshLambertMaterial color="#6e665c" />
        </mesh>
        <ambientLight intensity={0.25} color="#ffd8a0" />
        {/* Corridor. */}
        {zWall(-2.65, 0, LEN, left, "L")}
        {zWall(2.65, 0, LEN, right, "R")}
        <Wall a={[-2.65, LEN]} b={[2.65, LEN]} />
        <Wall a={[-2.65, 0.2]} b={[-1.3, 0.2]} />
        <Wall a={[1.3, 0.2]} b={[2.65, 0.2]} />
        <mesh position={[0, 1.4, 0.05]}>
          <boxGeometry args={[2.6, 2.8, 0.1]} />
          <meshBasicMaterial color="#0a0806" />
        </mesh>
        {/* Rafters the ninjas wait on. */}
        {Array.from({ length: 11 }, (_, k) => (
          <mesh key={k} position={[0, 4.5, 3 + k * 7]}>
            <boxGeometry args={[30, 0.3, 0.4]} />
            <meshLambertMaterial color="#4a3422" />
          </mesh>
        ))}
        {/* Cells. */}
        {CELLS.map((c, i) => {
          const x0 = c.s * 2.65;
          const x1 = c.s * 12.8;
          return (
            <group key={i}>
              <Wall a={[x1, c.z - 4.8]} b={[x1, c.z + 4.8]} />
              <Wall a={[x0, c.z - 4.8]} b={[x1, c.z - 4.8]} />
              <Wall a={[x0, c.z + 4.8]} b={[x1, c.z + 4.8]} />
              {/* Raised bars over the doorway. */}
              {[-0.6, -0.2, 0.2, 0.6].map((o) => (
                <mesh key={o} position={[x0, 3.6, c.z + o]}>
                  <cylinderGeometry args={[0.04, 0.04, 1.2, 5]} />
                  <meshStandardMaterial color="#5a5a60" metalness={0.7} />
                </mesh>
              ))}
              <pointLight position={[c.s * 7.5, 3.4, c.z]} intensity={6} distance={13} decay={1.5} color="#ffc070" />
            </group>
          );
        })}
        {/* The lockup, its bars to the corridor side, the cracked plug and the tunnel. */}
        <group>
          <Wall a={[LOCK.x0, LOCK.z1]} b={[LOCK.x1, LOCK.z1]} />
          <Wall a={[LOCK.x0, LOCK.z0]} b={[LOCK.x1, LOCK.z0]} />
          <Wall a={[LOCK.x0, LOCK.z0]} b={[LOCK.x0, LOCK.wallZ - 1]} />
          <Wall a={[LOCK.x0, LOCK.wallZ + 1]} b={[LOCK.x0, LOCK.z1]} />
          <Wall a={[LOCK.x0, LOCK.wallZ - 1]} b={[LOCK.x0, LOCK.wallZ + 1]} h={4.2 - 1.2} col={STONE} />
          {Array.from({ length: 9 }, (_, k) => (
            <mesh key={k} position={[LOCK.x1, 1.4, LOCK.z0 + 0.6 + k * 0.72]}>
              <cylinderGeometry args={[0.05, 0.05, 2.8, 5]} />
              <meshStandardMaterial color="#5a5a60" metalness={0.7} />
            </mesh>
          ))}
          <group ref={plug} position={[LOCK.x0 + 0.05, 0.6, LOCK.wallZ]}>
            <mesh>
              <boxGeometry args={[0.55, 1.2, 2]} />
              <meshLambertMaterial color="#8a7a62" />
            </mesh>
            <group position={[0.3, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <group rotation={[-Math.PI / 2, 0, 0]}>
                <RockCrack r={0.75} tilt={0.3} w={0.07} />
              </group>
            </group>
          </group>
          <mesh position={[(TUNNEL.x0 + TUNNEL.x1) / 2, 1.3, LOCK.wallZ]}>
            <boxGeometry args={[TUNNEL.x1 - TUNNEL.x0, 0.2, 1.6]} />
            <meshLambertMaterial color={DARK} />
          </mesh>
          <Wall a={[TUNNEL.x0, LOCK.wallZ - 0.8]} b={[TUNNEL.x1, LOCK.wallZ - 0.8]} h={1.3} t={0.3} col={DARK} />
          <Wall a={[TUNNEL.x0, LOCK.wallZ + 0.8]} b={[TUNNEL.x1, LOCK.wallZ + 0.8]} h={1.3} t={0.3} col={DARK} />
          <pointLight position={[(LOCK.x0 + LOCK.x1) / 2, 3, LOCK.wallZ]} intensity={4} distance={9} color="#c0a080" />
        </group>
        <pointLight position={[0, 3.6, 8]} intensity={5} distance={16} decay={1.5} color="#ffc070" />
        <pointLight position={[0, 3.6, 38]} intensity={5} distance={16} decay={1.5} color="#ffc070" />
        <pointLight position={[0, 3.6, 66]} intensity={5} distance={16} decay={1.5} color="#ffc070" />
      </group>
      {enemiesOn() ? GUARDS.map((_, i) => (
        <GuardMan key={i} i={i} />
      )) : null}
      {CELLS.map((_, i) => (
        <group key={i}>
          {enemiesOn() ? <NinjaMan i={i} /> : null}
          <Prisoner i={i} />
        </group>
      ))}
    </group>
  );
}

/** Run 553 NUM-90: Dramatic stone canyon jail stronghold/outpost with iron-barred cell windows, glowing torches,
 *  stone archway, battlements, grounded banners, and rocky canyon crags anchoring it into the terrain. */
export function JailOutside() {
  const y = heightAt(JAIL_GATE.x, JAIL_GATE.z);
  const man = useRef<THREE.Group>(null);
  const flameL = useRef<THREE.Mesh>(null);
  const flameR = useRef<THREE.Mesh>(null);
  const gait = useRef(false);
  const wave = useRef(false);
  const look = useMemo(() => MAN_LOOK as never, []);
  const crags = useMemo(
    () => [
      { p: [6.8, 1.4, -4.8] as [number, number, number], s: [3.2, 3.6, 3.0] as [number, number, number], r: 0.4 },
      { p: [7.2, 1.8, 0.4] as [number, number, number], s: [3.5, 4.2, 3.6] as [number, number, number], r: 1.1 },
      { p: [6.4, 1.2, 5.2] as [number, number, number], s: [3.0, 3.2, 3.1] as [number, number, number], r: 2.0 },
      { p: [1.5, 1.0, -6.4] as [number, number, number], s: [3.4, 2.8, 2.6] as [number, number, number], r: 0.8 },
      { p: [-2.8, 0.8, -6.2] as [number, number, number], s: [2.6, 2.3, 2.3] as [number, number, number], r: 1.7 },
      { p: [1.8, 1.0, 6.4] as [number, number, number], s: [3.3, 2.7, 2.5] as [number, number, number], r: 2.5 },
      { p: [-3.2, 0.8, 6.2] as [number, number, number], s: [2.5, 2.2, 2.2] as [number, number, number], r: 0.3 },
    ],
    [],
  );
  const bannerPoles = useMemo(
    () => [
      { x: JAIL_GATE.x - 8.2, z: JAIL_GATE.z - 3.6, y: heightAt(JAIL_GATE.x - 8.2, JAIL_GATE.z - 3.6) },
      { x: JAIL_GATE.x - 8.2, z: JAIL_GATE.z + 3.6, y: heightAt(JAIL_GATE.x - 8.2, JAIL_GATE.z + 3.6) },
    ],
    [],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const flick = 0.92 + Math.sin(t * 11.3) * 0.12 + Math.cos(t * 17.7) * 0.08;
    if (flameL.current) flameL.current.scale.set(1, flick, 1);
    if (flameR.current) flameR.current.scale.set(1, 1.9 - flick, 1);
    if (!man.current) return;
    man.current.position.set(MAN.x, heightAt(MAN.x, MAN.z), MAN.z);
    man.current.rotation.y = Math.atan2(-(live.x - MAN.x), -(live.z - MAN.z));
    wave.current = Math.hypot(live.x - MAN.x, live.z - MAN.z) < 9 && (q("jail") < 1 || (freedCount() >= 5 && q("magic") < 1));
  });
  return (
    <group name="jailStronghold">
      <group position={[JAIL_GATE.x, y, JAIL_GATE.z]}>
        {/* Heavy grounded stone plinth & main keep body */}
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[14.2, 1.6, 12.2]} />
          <meshLambertMaterial color="#58524a" />
        </mesh>
        <mesh position={[0.2, 3.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[13.0, 6.4, 11.0]} />
          <meshLambertMaterial color="#6e665c" />
        </mesh>
        {/* Upper recessed parapet & stone cornice band */}
        <mesh position={[0.2, 6.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[13.6, 0.55, 11.6]} />
          <meshLambertMaterial color="#5c554c" />
        </mesh>
        {/* Four sturdy corner watch-buttresses / turrets */}
        {[
          [-6.2, -5.3],
          [-6.2, 5.3],
          [6.6, -5.3],
          [6.6, 5.3],
        ].map(([bx, bz], idx) => (
          <group key={idx} position={[bx, 0, bz]}>
            <mesh position={[0, 4.1, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.3, 8.2, 2.3]} />
              <meshLambertMaterial color="#635c53" />
            </mesh>
            <mesh position={[0, 8.35, 0]} castShadow>
              <boxGeometry args={[2.6, 0.45, 2.6]} />
              <meshLambertMaterial color="#524c44" />
            </mesh>
            {[-0.85, 0.85].map((cx) =>
              [-0.85, 0.85].map((cz) => (
                <mesh key={`${cx},${cz}`} position={[cx, 8.85, cz]} castShadow>
                  <boxGeometry args={[0.65, 0.75, 0.65]} />
                  <meshLambertMaterial color="#6c645a" />
                </mesh>
              )),
            )}
          </group>
        ))}
        {/* Crenelated battlements along west & east walls */}
        {[-3.6, -1.8, 0, 1.8, 3.6].map((bz, k) => (
          <group key={k}>
            <mesh position={[-6.35, 7.4, bz]} castShadow>
              <boxGeometry args={[0.65, 0.9, 1.05]} />
              <meshLambertMaterial color="#726a60" />
            </mesh>
            <mesh position={[6.75, 7.4, bz]} castShadow>
              <boxGeometry args={[0.65, 0.9, 1.05]} />
              <meshLambertMaterial color="#686058" />
            </mesh>
          </group>
        ))}
        {/* Crenelated battlements along north & south walls */}
        {[-3.8, -1.6, 0.6, 2.8, 4.8].map((bx, k) => (
          <group key={k}>
            <mesh position={[bx, 7.4, -5.55]} castShadow>
              <boxGeometry args={[1.1, 0.9, 0.65]} />
              <meshLambertMaterial color="#6a6259" />
            </mesh>
            <mesh position={[bx, 7.4, 5.55]} castShadow>
              <boxGeometry args={[1.1, 0.9, 0.65]} />
              <meshLambertMaterial color="#6a6259" />
            </mesh>
          </group>
        ))}
        {/* Recessed arched stone gateway + threshold steps + raised iron portcullis */}
        <mesh position={[-6.65, 0.12, 0]} receiveShadow>
          <boxGeometry args={[1.6, 0.35, 4.2]} />
          <meshLambertMaterial color="#59534b" />
        </mesh>
        <mesh position={[-6.42, 2.1, -1.85]} castShadow>
          <boxGeometry args={[0.9, 4.2, 0.85]} />
          <meshLambertMaterial color="#524b43" />
        </mesh>
        <mesh position={[-6.42, 2.1, 1.85]} castShadow>
          <boxGeometry args={[0.9, 4.2, 0.85]} />
          <meshLambertMaterial color="#524b43" />
        </mesh>
        <mesh position={[-6.48, 4.1, 0]} castShadow>
          <boxGeometry args={[1.05, 0.9, 4.7]} />
          <meshLambertMaterial color="#4b453e" />
        </mesh>
        {/* Arch keystone + voussoirs */}
        {[-1.1, 0, 1.1].map((kz, i) => (
          <mesh key={i} position={[-6.6, 4.35 + (i === 1 ? 0.18 : 0), kz]} castShadow>
            <boxGeometry args={[0.5, 0.72, 0.65]} />
            <meshLambertMaterial color="#7d7469" />
          </mesh>
        ))}
        {/* Deep dark doorway opening */}
        <mesh position={[-6.36, 1.85, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[2.9, 3.55]} />
          <meshBasicMaterial color="#090707" />
        </mesh>
        {/* Raised iron portcullis teeth at top of archway */}
        {[-1.05, -0.52, 0, 0.52, 1.05].map((pz) => (
          <mesh key={pz} position={[-6.44, 3.25, pz]}>
            <cylinderGeometry args={[0.055, 0.045, 0.95, 6]} />
            <meshStandardMaterial color="#383a40" metalness={0.7} roughness={0.4} />
          </mesh>
        ))}
        <mesh position={[-6.44, 3.45, 0]}>
          <boxGeometry args={[0.09, 0.12, 2.7]} />
          <meshStandardMaterial color="#383a40" metalness={0.7} roughness={0.4} />
        </mesh>
        {/* Iron-barred dungeon cell windows (front flanks + north/south walls) */}
        {[
          { p: [-6.35, 4.3, -3.45] as [number, number, number], ry: -Math.PI / 2 },
          { p: [-6.35, 4.3, 3.45] as [number, number, number], ry: -Math.PI / 2 },
          { p: [-1.8, 4.1, -5.55] as [number, number, number], ry: Math.PI },
          { p: [2.4, 4.1, -5.55] as [number, number, number], ry: Math.PI },
          { p: [-1.8, 4.1, 5.55] as [number, number, number], ry: 0 },
          { p: [2.4, 4.1, 5.55] as [number, number, number], ry: 0 },
        ].map((win, wi) => (
          <group key={wi} position={win.p} rotation={[0, win.ry, 0]}>
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[1.45, 1.25, 0.22]} />
              <meshLambertMaterial color="#4a443d" />
            </mesh>
            <mesh position={[0, 0, 0.08]}>
              <planeGeometry args={[1.1, 0.92]} />
              <meshBasicMaterial color={wi < 2 ? "#3a2210" : "#1a1410"} />
            </mesh>
            {[-0.36, 0, 0.36].map((bx) => (
              <mesh key={bx} position={[bx, 0, 0.12]}>
                <cylinderGeometry args={[0.035, 0.035, 0.96, 5]} />
                <meshStandardMaterial color="#303238" metalness={0.7} roughness={0.4} />
              </mesh>
            ))}
          </group>
        ))}
        {/* Twin glowing wall torches flanking the stone gate arch */}
        {[-2.45, 2.45].map((tz, ti) => (
          <group key={tz} position={[-6.88, 2.65, tz]}>
            <mesh position={[0.14, -0.18, 0]} rotation={[0, 0, 0.4]}>
              <cylinderGeometry args={[0.06, 0.045, 0.7, 6]} />
              <meshStandardMaterial color="#333338" metalness={0.65} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.22, 0.12, 0.26, 7]} />
              <meshStandardMaterial color="#2b2c30" metalness={0.7} roughness={0.4} />
            </mesh>
            <mesh ref={ti === 0 ? flameL : flameR} position={[0, 0.42, 0]}>
              <coneGeometry args={[0.18, 0.48, 6]} />
              <meshBasicMaterial color="#ff9d3b" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.36, 0]}>
              <sphereGeometry args={[0.13, 6, 5]} />
              <meshBasicMaterial color="#ffe48a" toneMapped={false} />
            </mesh>
          </group>
        ))}
        {/* Rocky canyon crags integrating the stronghold walls into the terrain */}
        {crags.map((c, ci) => (
          <mesh key={ci} position={c.p} scale={c.s} rotation={[0.15, c.r, 0.1]} castShadow receiveShadow>
            <dodecahedronGeometry args={[1, 1]} />
            <meshLambertMaterial color={ci % 2 === 0 ? "#8a7052" : "#78624a"} />
          </mesh>
        ))}
      </group>
      {/* Grounded wooden stronghold banners flanking the gate approach */}
      {bannerPoles.map((bp, bi) => (
        <group key={bi} position={[bp.x, bp.y, bp.z]}>
          <mesh position={[0, 2.2, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.095, 4.6, 6]} />
            <meshLambertMaterial color="#5c422c" />
          </mesh>
          <mesh position={[0, 4.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.045, 0.045, 1.0, 5]} />
            <meshLambertMaterial color="#5c422c" />
          </mesh>
          <mesh position={[-0.08, 3.35, 0]} castShadow>
            <boxGeometry args={[0.06, 1.6, 0.82]} />
            <meshLambertMaterial color="#8c2328" />
          </mesh>
          <mesh position={[-0.1, 3.45, 0]}>
            <boxGeometry args={[0.07, 0.45, 0.42]} />
            <meshLambertMaterial color="#d4a446" />
          </mesh>
        </group>
      ))}
      <group ref={man}>
        <Humanoid look={look} gait={gait} wave={wave} />
      </group>
    </group>
  );
}
