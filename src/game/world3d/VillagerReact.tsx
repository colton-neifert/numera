// NUM-165 stage 2: villagers react to enemies near the village (Oakstead hill).
// A small director: a few times a second it looks for live soldiers near the village, decides for each villager
// (villagerReact.ts rules) and writes an order that npcErrand follows, so villagers keep their normal walking,
// collision and gait. Armed villagers who fight walk up and swing; the enemy loses health and, if beaten, falls
// and bursts the normal purple way, but drops nothing and gives no quest credit.
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { live } from "./live";
import { OAK_HILL } from "./oakHill";
import { setLifePose, clearLifePose, getLifePose } from "./npcLifePose";
import { FALL_S, isDead, type Soldier } from "./soldiers/soldierBrain";
import { standingInWater } from "./field";
import {
  villagerReload, chooseVillagerAct, isArmedVillager, isExemptVillager, villagerOrders, villagerHome, villagerKills, villagerDebug,
  SWING_R, SAFE_R, drySpot, type VillagerAct,
} from "./villagerReact";

type CampLike = { camp: { id: string }; units: { s: Soldier }[] };
/** Set by Soldiers.tsx so the director can read and hurt soldiers without a window hook. */
export const soldierRegistry: { camps: CampLike[] | null } = { camps: null };

const TICK = 0.3;
/** life-* people whose own routine keeps them at a post; they are not given flee/fight orders. */
const LIFE_STAYS = new Set(["life-baker-oak", "life-door-home", "life-door-cabin", "life-rider-meadow", "life-rider-beach", "life-swim-pond", "life-swim-beach", "life-firelighter-oak"]);
/** Enemies within this of the hill centre count as "near the village". */
const NEAR_VILLAGE_R = OAK_HILL.r + 30;
const SWING_EVERY = 1.1;
const VILLAGER_DMG = 1;

export function VillagerReact() {
  const acc = useRef(0);
  const scare = useRef(0);
  const wasDanger = useRef(false);
  const swingT = useRef<Record<string, number>>({});
  const reacting = useRef(new Set<string>());
  useEffect(() => {
    const reset = () => {
      acc.current = 0;
      scare.current = 0;
      wasDanger.current = false;
      swingT.current = {};
      reacting.current.clear();
    };
    villagerReload.hooks.add(reset);
    return () => { villagerReload.hooks.delete(reset); };
  }, []);
  useFrame((_, dt) => {
    acc.current += dt;
    for (const k of Object.keys(swingT.current)) swingT.current[k]! -= dt;
    if (acc.current < TICK) return;
    const step = acc.current;
    acc.current = 0;
    if (live.house || live.dungeon) return;
    const camps = soldierRegistry.camps;
    if (!camps) return;
    const foes: Soldier[] = [];
    for (const c of camps) for (const u of c.units) {
      const s = u.s;
      if (isDead(s) || s.st === "gone") continue;
      if (Math.hypot(s.x - OAK_HILL.x, s.z - OAK_HILL.z) < NEAR_VILLAGE_R) foes.push(s);
    }
    // A scare starts when an enemy comes within reach of a villager on the hill (the vp1 camp itself is "near the
    // village" but far from everyone, so it must not hold one scare open forever and freeze who fights).
    let danger = false;
    for (const f of foes) {
      for (const [id, p] of Object.entries(live.npcPos)) {
        if (!p || Math.hypot(p.x - OAK_HILL.x, p.z - OAK_HILL.z) > OAK_HILL.r + 20) continue;
        if (Math.hypot(f.x - p.x, f.z - p.z) < 22) { danger = true; break; }
      }
      if (danger) break;
    }
    if (danger && !wasDanger.current) scare.current++;
    // the hold ends only when no live enemy is near the village any more (villagers may have run out of reach meanwhile)
    if (foes.length === 0) for (const c of camps) for (const u of c.units) if (u.s.villagerHold) u.s.villagerHold = false;
    wasDanger.current = danger;
    villagerDebug.danger = danger;
    villagerDebug.scare = scare.current;
    villagerDebug.foes = foes.map((s) => ({ id: s.id, x: +s.x.toFixed(1), z: +s.z.toFixed(1), hp: s.hp }));

    let fighters = 0;
    const swinging = new Set<string>();
    for (const [id, p] of Object.entries(live.npcPos)) {
      if (!p) continue;
      // only villagers on or right by the hill
      if (Math.hypot(p.x - OAK_HILL.x, p.z - OAK_HILL.z) > OAK_HILL.r + 20) continue;
      let near: Soldier | null = null, nd = Infinity;
      for (const f of foes) {
        const d = Math.hypot(f.x - p.x, f.z - p.z);
        if (d < nd) { nd = d; near = f; }
      }
      const kid = Boolean((p as { kid?: boolean }).kid);
      // life people that stay at their post (the oven baker, door visitors, riders, swimmers) are left out
      if (LIFE_STAYS.has(id)) { delete villagerOrders[id]; continue; }
      const was = reacting.current.has(id);
      if (danger && near && nd < 22 && !villagerHome[id] && !isExemptVillager(id)) villagerHome[id] = { x: p.x, z: p.z };
      const home = villagerHome[id];
      const homeDist = home ? Math.hypot(home.x - p.x, home.z - p.z) : 0;
      const act: VillagerAct = chooseVillagerAct(
        { id, kid, armed: isArmedVillager(id), exempt: isExemptVillager(id) },
        near ? nd : Infinity, scare.current, fighters, was, homeDist, villagerDebug.acts[id] ?? "normal",
      );
      villagerDebug.acts[id] = act;
      if (act === "fight" && near) {
        fighters++;
        reacting.current.add(id);
        const dry = drySpot(near.x, near.z, standingInWater, p.x, p.z);
        villagerOrders[id] = { act, x: dry.x, z: dry.z, foe: near.id };
        if (nd < SWING_R + 0.6) {
          swinging.add(id);
          if ((swingT.current[id] ?? 0) <= 0) {
            swingT.current[id] = SWING_EVERY;
            near.hp -= VILLAGER_DMG;
            near.alerted = true;
            near.engaged = true;
            near.villagerHold = true; // no healing while the villagers' scare lasts
            near.lastX = p.x;
            near.lastZ = p.z;
            if (near.st === "sit" || near.st === "sleep") { near.st = "rise"; near.t = 0.5; }
            if (near.hp <= 0) {
              near.hp = 0;
              villagerKills.add(near.id);
              near.st = "fall";
              near.t = FALL_S;
              near.age = 0;
            }
          }
        }
      } else if (act === "flee" && near) {
        reacting.current.add(id);
        // run straight away from the enemy, a bit toward the hill centre so they stay in the village
        let ax = p.x - near.x, az = p.z - near.z;
        const al = Math.hypot(ax, az) || 1;
        ax /= al; az /= al;
        const cx = OAK_HILL.x - p.x, cz = OAK_HILL.z - p.z, cl = Math.hypot(cx, cz) || 1;
        let dx = ax + (cx / cl) * 0.35, dz = az + (cz / cl) * 0.35;
        const dl = Math.hypot(dx, dz) || 1;
        dx /= dl; dz /= dl;
        const run = Math.max(6, SAFE_R - nd + 4);
        const dry = drySpot(p.x + dx * run, p.z + dz * run, standingInWater, p.x, p.z);
        villagerOrders[id] = { act, x: dry.x, z: dry.z, foe: near.id };
      } else if (act === "return" && home) {
        const dry = drySpot(home.x, home.z, standingInWater, p.x, p.z);
        villagerOrders[id] = { act, x: dry.x, z: dry.z };
      } else {
        if (act === "normal") {
          reacting.current.delete(id);
          delete villagerHome[id];
        }
        delete villagerOrders[id];
      }
      const pose = getLifePose(id);
      if (swinging.has(id)) setLifePose(id, { kind: "swing", u: 1 });
      else if (pose?.kind === "swing") clearLifePose(id);
    }
  });
  return null;
}
