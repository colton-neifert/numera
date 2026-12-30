/**
 * Run 177 COMPENDIUM: the field foes from Payton's Enemy Compendium (docs/enemy-compendium.md), batch 1+.
 * One system for all of them: pure brains (foeBrain.ts) stepped here, one shared material, merged per-part geometry,
 * only foes within ACTIVE_R of the hero are simulated and drawn (iPad: ~3-7 draw calls each, ~6 near you at once).
 * Bloodless: a defeat is a dust / leaf / ash / frost / sparkle poof with a drop. They come back after a while once
 * you are far away (like re-entering an OoT field).
 */
import { currentMeleeId } from "../meleeFeel";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame, shieldFacing } from "../../store";
import { sfx, foeHitSfx, hopBoingSfx } from "../../audio";
import { compendiumHitSound } from "../../hitSounds";
import { live } from "../live";
import { heightAt, standingInWater, mainPondDrained, inMainPondBasin, POND } from "../field";
import { puffAt, sparkAt } from "../fx";
import { SPAWNS, SPECIES, type SpeciesId } from "./foeDefs";
import { hitFoeFrom, makeFoe, rollDrop, stepFoe, type Foe, type HeroIn, type Solid } from "./foeBrain";
import { splitCoop } from "../splitCoop";
import { checkFriendEngagedKill, friendLive, onFriendHitFoe } from "../bestFriendState";
import { FOE_FLASH, FOE_MAT, modelFor } from "./foeModels";
import { FOE_GLASS } from "./foeGlass";
import { pose } from "./foePose";
import { wildPart } from "../../loot";

const ACTIVE_R = 64;
const RESPAWN_S = 90;

export const compendiumStats = { defeated: {} as Record<string, number>, hurt: 0, blocked: 0, glance: 0, struck: 0 };

type Live = { foe: Foe; gone: number; flash: number; told: boolean };

function shotHits(f: Foe, r: number) {
  const list = live.arrows;
  for (let i = 0; i < list.length; i++) {
    const a = list[i]!;
    const gy = heightAt(f.x, f.z);
    if (Math.hypot(a.x - f.x, a.z - f.z) < r + 0.25 && Math.abs(a.y - (gy + f.y + 0.6)) < 1.0) {
      list.splice(i, 1);
      return true;
    }
  }
  return false;
}

/** Bomb / blast near a Cragmaw's open mouth (or any Cragpup): feeds / cracks it. */
function bombNear(f: Foe, r: number) {
  const gy = heightAt(f.x, f.z);
  const mouthOpen = f.sp === "cragmaw" && (f.st === "windup" || f.st === "attack" || f.st === "recover" || f.st === "stun");
  const pup = f.sp === "cragpup";
  const wrap = f.sp === "wrapwalker" || f.sp === "tombshuffler" || f.sp === "maskedcolossus" || f.sp === "frostjelly" || f.sp === "mossgolem" || f.sp === "rubblehulk" || f.sp === "cairntitan" || f.sp === "magmahulk";
  if (!mouthOpen && !pup && !wrap) return false;
  const reach = mouthOpen ? r + 1.4 : r + 1.1;
  const mx = f.x + Math.sin(f.yaw) * (mouthOpen ? 1.2 : 0);
  const mz = f.z + Math.cos(f.yaw) * (mouthOpen ? 1.2 : 0);
  for (let i = live.bombs.length - 1; i >= 0; i--) {
    const b = live.bombs[i]!;
    if (Math.hypot(b.x - mx, b.z - mz) < reach && Math.abs(b.y - (gy + f.y + 0.7)) < 2.2) {
      live.bombs.splice(i, 1);
      return true;
    }
  }
  const bl = live.blast;
  if (bl && live.playT - bl.t < 0.35 && Math.hypot(bl.x - mx, bl.z - mz) < reach + 0.6) return true;
  return false;
}

function FoeView({ L }: { L: Live }) {
  const root = useRef<THREE.Group>(null);
  const model = useMemo(() => modelFor(L.foe.sp), [L.foe.sp]);
  const parts = useRef<Record<string, THREE.Group>>({});
  const meshes = useRef<THREE.Mesh[]>([]);
  const tree = useMemo(() => {
    // nest parts by parent (one level deep is enough for these rigs; parent groups render children)
    const kids: Record<string, typeof model.parts> = {};
    for (const p of model.parts) (kids[p.parent ?? ""] ??= []).push(p);
    return kids;
  }, [model]);
  useFrame(() => {
    const g = root.current;
    if (!g) return;
    const f = L.foe;
    const waterKind =
      f.sp === "finfolk" ||
      f.sp === "finfolkspear" ||
      f.sp === "bubbleclutch" ||
      f.sp === "snapfin" ||
      f.sp === "glowgulper" ||
      f.sp === "snapshell" ||
      f.sp === "tidemage" ||
      f.sp === "glimmerbub";
    if (mainPondDrained() && !live.dungeon && (waterKind || inMainPondBasin(f.homeX, f.homeZ) || inMainPondBasin(f.x, f.z))) {
      const hx = f.homeX - POND.x, hz = f.homeZ - POND.z;
      const hd = Math.hypot(hx, hz);
      const keepOut = waterKind ? POND.r * 2.8 : POND.r * 1.85;
      f.x = POND.x + (hd < 0.8 ? keepOut : (hx / hd) * keepOut);
      f.z = POND.z + (hd < 0.8 ? 0 : (hz / hd) * keepOut);
      if (waterKind) {
        g.visible = false;
        return;
      }
    }
    const on = f.st !== "gone" && Math.hypot(f.x - live.x, f.z - live.z) < ACTIVE_R && !live.house && !live.dungeon;
    g.visible = on;
    if (!on) return;
    g.position.set(f.x, heightAt(f.x, f.z) + f.y, f.z);
    g.rotation.y = f.yaw;
    pose(f.sp, f, parts.current, g);
    const mat = L.flash > 0 ? FOE_FLASH : FOE_MAT;
    for (const m of meshes.current) if (m && m.material !== mat) m.material = mat;
  });
  const render = (parent: string): React.ReactNode =>
    (tree[parent] ?? []).map((p) => (
      <group key={p.name} position={p.at} ref={(r) => { if (r) parts.current[p.name] = r; }}>
        {p.glass ? (
          <mesh geometry={p.geo} material={FOE_GLASS} renderOrder={2} />
        ) : (
          <mesh geometry={p.geo} material={FOE_MAT} castShadow ref={(m) => { if (m && !meshes.current.includes(m)) meshes.current.push(m); }} />
        )}
        {render(p.name)}
      </group>
    ));
  return (
    <group ref={root} name={`foe-${L.foe.id}`} visible={false}>
      {render("")}
    </group>
  );
}

const POOF_COL: Record<string, string> = { dust: "#d8c8a8", leaf: "#7ac050", ash: "#ff9a50", frost: "#c8eaff", spark: "#fff0a0" };

export function CompendiumFoes() {
  const list = useMemo<Live[]>(() => SPAWNS.map((s, i) => ({ foe: makeFoe(s.id, s.sp, s.x, s.z, i + 1.37), gone: 0, flash: 0, told: false })), []);
  const solid = useRef<Solid | null>(null);
  useEffect(() => {
    const w = window as unknown as { __compendium?: unknown };
    w.__compendium = { list, stats: compendiumStats, spawns: SPAWNS, wet: SPAWNS.filter((s) => standingInWater(s.x, s.z)).map((s) => s.id) };
    return () => {
      delete w.__compendium;
      for (const L of list) delete live.foeTrack[`cf-${L.foe.id}`];
    };
  }, [list]);
  useFrame((_, raw) => {
    const dt = Math.min(0.05, raw);
    if (live.house || live.dungeon) return;
    const gs = useGame.getState();
    const hasShield = Boolean(gs.hasShield);
    const gy = heightAt(live.x, live.z);
    const power = live.spinning ? 1 : live.swingKind >= 2 ? 0.5 : 0;
    for (const L of list) {
      const f = L.foe;
      L.flash = Math.max(0, L.flash - dt);
      const d = Math.hypot(f.x - live.x, f.z - live.z);
      if (f.st === "gone") {
        delete live.foeTrack[`cf-${f.id}`];
        L.gone += dt;
        if (L.gone > RESPAWN_S && Math.hypot(f.homeX - live.x, f.homeZ - live.z) > ACTIVE_R + 10) {
          Object.assign(f, makeFoe(f.id, f.sp, f.homeX, f.homeZ, f.clock));
          L.gone = 0;
        }
        continue;
      }
      if (d > ACTIVE_R) {
        delete live.foeTrack[`cf-${f.id}`];
        continue;
      }
      const def = SPECIES[f.sp];
      const ateBomb = bombNear(f, def.r * def.scale);
      const shotNow = shotHits(f, def.r * def.scale); // NUM-111: arrow / seed hits get a spark burst too
      const hero: HeroIn = {
        x: live.x,
        z: live.z,
        y: Math.max(0, live.y - gy),
        shieldBlocks: hasShield && live.shieldUp && shieldFacing(f.x, f.z),
        slash: live.slash ? { x: live.slash.x, z: live.slash.z, r: live.slash.r ?? 2 } : null,
        shot: shotNow || (ateBomb && (f.sp === "cragpup" || f.sp === "tombshuffler" || f.sp === "maskedcolossus")),
        power: ateBomb && f.sp === "cragmaw" ? 8 : power,
        meleeId: live.swinging && !live.spinning ? currentMeleeId() : undefined,
      };
      // Cragmaw: a bomb in the open mouth cracks it open (big damage + long stun)
      if (ateBomb && f.sp === "cragmaw" && f.st !== "defeat") {
        f.hp -= 4;
        f.noticed = true;
        f.hitCool = 0.4;
        L.flash = 0.18;
        if (!live.hint) live.hint = def.tip;
        if (f.hp <= 0) {
          f.st = "defeat"; f.t = 0.6; f.age = 0;
          compendiumStats.defeated[f.sp] = (compendiumStats.defeated[f.sp] ?? 0) + 1;
          sfx.foeDown();
        } else {
          f.st = "stun"; f.t = 1.8; f.age = 0;
          sfx.hit();
        }
      }
      if (ateBomb && (f.sp === "wrapwalker" || f.sp === "tombshuffler" || f.sp === "maskedcolossus" || f.sp === "frostjelly" || f.sp === "mossgolem" || f.sp === "rubblehulk" || f.sp === "cairntitan" || f.sp === "magmahulk") && f.st !== "defeat" && f.st !== "stun") {
        f.noticed = true;
        f.st = "stun"; f.t = 2.0; f.age = 0; f.hitCool = 0;
        L.flash = 0.15;
        if (!live.hint) live.hint = def.tip;
        sfx.hit();
      }
      const waterKind =
        f.sp === "finfolk" ||
        f.sp === "finfolkspear" ||
        f.sp === "bubbleclutch" ||
        f.sp === "snapfin" ||
        f.sp === "glowgulper" ||
        f.sp === "snapshell" ||
        f.sp === "tidemage" ||
        f.sp === "glimmerbub";
      // Run 227: pond water foes stay in the woods while the lake is empty, and their step is skipped so they cannot walk back in.
      if (mainPondDrained() && !live.dungeon && (waterKind || inMainPondBasin(f.homeX, f.homeZ) || inMainPondBasin(f.x, f.z))) {
        const hx = f.homeX - POND.x, hz = f.homeZ - POND.z;
        const hd = Math.hypot(hx, hz);
        const keepOut = waterKind ? POND.r * 2.8 : POND.r * 1.85;
        if (hd < 0.8 || hd < keepOut * 1.05 || inMainPondBasin(f.homeX, f.homeZ) || inMainPondBasin(f.x, f.z)) {
          f.x = POND.x + (hd < 0.8 ? keepOut : (hx / hd) * keepOut);
          f.z = POND.z + (hd < 0.8 ? 0 : (hz / hd) * keepOut);
          if (waterKind || inMainPondBasin(f.homeX, f.homeZ)) continue;
        }
      }
      const px = f.x, pz = f.z;
      const ev = stepFoe(f, dt, gs.hp > 0 && !live.mounted ? hero : { ...hero, slash: live.mounted ? hero.slash : null }, solid.current);
      // NUM-45 Run 546: Player 2's sword (split screen only; p2Slash is always null in 1-player).
      const s2 = splitCoop.p2Slash;
      if (s2 && !s2.hit.includes(`cf-${f.id}`)) {
        const p2 = splitCoop.p2;
        const ev2 = hitFoeFrom(f, { x: p2.x, z: p2.z, y: 0, shieldBlocks: false, slash: { x: s2.x, z: s2.z, r: s2.r / 0.6 }, shot: false, power: 0 }, solid.current);
        if (ev2.length) {
          s2.hit.push(`cf-${f.id}`);
          splitCoop.p2FoeHitT[`cf-${f.id}`] = live.playT;
          if (ev2.some((e) => e.k === "struck" && !e.glance)) splitCoop.p2Hits += 1;
          ev.push(...ev2);
        }
      }
      // NUM-249: Milo's sword hits compendium foes.
      const fs = friendLive.slash;
      if (fs && !fs.hit.includes(`cf-${f.id}`)) {
        const evF = hitFoeFrom(f, { x: friendLive.x, z: friendLive.z, y: 0, shieldBlocks: false, slash: { x: fs.x, z: fs.z, r: fs.r / 0.6 }, shot: false, power: 0 }, solid.current);
        if (evF.length) {
          fs.hit.push(`cf-${f.id}`);
          const killed = evF.some((e) => e.k === "defeated") || f.hp <= 0;
          onFriendHitFoe(`cf-${f.id}`, killed);
          ev.push(...evF);
        }
      }
      if (ev.some((e) => e.k === "defeated")) checkFriendEngagedKill(`cf-${f.id}`);
      // Ground foes stay out of ponds/creeks; water kinds (Finfolk, Bubble Clutch, etc.) swim there.
      if (!waterKind && def.ai !== "flyer" && (f.x !== px || f.z !== pz) && standingInWater(f.x, f.z) && !standingInWater(px, pz)) {
        f.x = px;
        f.z = pz;
      }
      if (mainPondDrained() && !live.dungeon) {
        const dx = f.x - POND.x, dz = f.z - POND.z;
        const d0 = Math.hypot(dx, dz);
        const keepOut = waterKind ? POND.r * 2.8 : POND.r * 1.85;
        if (d0 < 0.8 || d0 < keepOut || inMainPondBasin(f.x, f.z)) {
          f.x = POND.x + (d0 < 0.8 ? keepOut : (dx / d0) * keepOut);
          f.z = POND.z + (d0 < 0.8 ? 0 : (dz / d0) * keepOut);
        }
      }
      for (const e of ev) {
        if (e.k === "noticed" && !L.told && d < def.sight) {
          L.told = true;
          if (!live.hint) live.hint = def.tip;
        } else if (e.k === "struck") {
          compendiumStats.struck++;
          if (e.glance) {
            compendiumStats.glance++;
            sfx.foeGuard(compendiumHitSound(f.sp, true));
            sparkAt(f.x, heightAt(f.x, f.z) + f.y + 0.9, f.z, 5);
          } else {
            L.flash = 0.12;
            live.hitStop = Math.max(live.hitStop, 0.05);
            // NUM-111 (Kal): bigger, sparkier hit sparks on sword and arrow hits; strong hits / kills burst heavy
            const heavy = e.dmg >= 2 || shotNow || f.hp <= 0 || ev.some((x) => x.k === "defeated");
            const heavySound = e.dmg >= 3 || f.hp <= 0 || ev.some((x) => x.k === "defeated");
            sfx.hitRumble();
            foeHitSfx(compendiumHitSound(f.sp, false, Boolean(e.armorFront)), heavySound);
            sparkAt(f.x + (live.x - f.x) * 0.25, heightAt(f.x, f.z) + f.y + 0.9, f.z + (live.z - f.z) * 0.25, heavy ? 22 : 12, f.x - live.x, f.z - live.z, heavy ? "heavy" : "hit");
          }
        } else if (e.k === "hop") {
          // NUM-111: jumpy wizards boing softly when they hop nearby
          hopBoingSfx(f.x, f.z, live.x, live.z, 0.2, 0.95);
        } else if (e.k === "blocked") {
          compendiumStats.blocked++;
          sfx.block();
          sparkAt((f.x + live.x) / 2, gy + 1.0, (f.z + live.z) / 2, 6);
        } else if (e.k === "hurtHero") {
          compendiumStats.hurt++;
          gs.hurtField(e.n, false, { x: e.fromX, z: e.fromZ });
          if (e.chill) live.hint = live.hint || "Brr! The Frostwing's touch is icy.";
        } else if (e.k === "attack") {
          if (f.st === "windup") {
            if (def.ai === "charger") sfx.snort();
            else if (def.ai === "brute") sfx.growl();
            else if (def.ai === "biter") sfx.hiss();
            else if (def.ai === "flyer") sfx.tweet();
          }
        } else if (e.k === "defeated") {
          compendiumStats.defeated[f.sp] = (compendiumStats.defeated[f.sp] ?? 0) + 1;
          sfx.foeDown();
        }
      }
      // defeat poof + drop as the defeat anim ends
      if ((f.st as string) === "gone") {
        const y = heightAt(f.x, f.z);
        puffAt(f.x, f.z, y + 0.3 + f.y * 0.5, true);
        sparkAt(f.x, y + 0.8, f.z, 8);
        void POOF_COL;
        const drop = rollDrop(f.sp, Math.random());
        if (drop) live.drops.push({ id: `cf-${f.id}-${live.playT.toFixed(2)}`, kind: drop.kind, x: f.x, z: f.z, y: 0.55, n: drop.n });
        // NUM-124: wild foes also leave a creature part that fits them (traders buy it)
        const part = wildPart(f.sp, Math.random());
        if (part) live.drops.push({ id: `cf-${f.id}-p-${live.playT.toFixed(2)}`, kind: part, x: f.x + (drop ? 0.55 : 0), z: f.z + (drop ? 0.3 : 0), y: 0.55, n: 1 });
        delete live.foeTrack[`cf-${f.id}`];
        continue;
      }
      live.foeTrack[`cf-${f.id}`] = { x: f.x, z: f.z };
    }
  });
  return (
    <group name="compendium-foes">
      {list.map((L) => (
        <FoeView key={L.foe.id} L={L} />
      ))}
    </group>
  );
}
