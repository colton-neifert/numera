/**
 * NUM-249: Milo — the hero's 9–10 year old best friend.
 * - Unique sculpted kid design (big head, rounder face, expressive big eyes, short legs, thin arms,
 *   tousled chestnut-auburn hair with cowlick, forest-teal vest over cream shirt, sunset-amber neckerchief,
 *   slate-brown shorts, cuffed leather boots, belt pouch, kid-sized sword).
 * - Voiced in-engine play cutscene (racing & playing tag across New Town green).
 * - Organic, non-robotic companion AI (loose drifting offset, varied pace, smooth accel/decel with overshoot/lag,
 *   idle fidgets, varied sword swings with different angles/timing).
 * - Mom-goodbye beat after helping fight monsters, then returns home to New Town as a village friend.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt as terrainHeightAt } from "./field";
import { ISLAND_ON } from "./island/islandShape";
import { ALDERHAVEN } from "./alderhavenRules";
import { inTown } from "./newTownRules";
import { live } from "./live";
import { useGame } from "../store";
import { sfx } from "../audio";
import { HeroProposalRig, type HeroRigRefs } from "./people/heroProposal";
import { HeroLookCtx } from "./heroLookCtx";
import { HERO_LOOK, type HumanLook } from "./heroLookData";
import { BOY_LOOK } from "../looks";
import { HeroSword } from "./heroes";
import { setThinWords } from "./overheadWords";
import type { WorldId } from "../types";
import {
  BATTLES_BEFORE_MOM,
  FRIEND_HOME,
  FRIEND_ID,
  FRIEND_QUEST_KEY,
  FRIEND_SWINGS,
  angleDiff,
  createFollowState,
  friendFightsFromQuests,
  friendStageFromQuests,
  pickFriendSwing,
  pickIdleFidget,
  stepAngle,
  stepFriendFollow,
  type FriendIdleFidget,
  type FriendSwingSpec,
  type FriendSwingStyle,
} from "./bestFriendRules";
import {
  finishFriendCine,
  friendLive,
  playFriendBattleCallout,
  playFriendVoice,
  startFriendCine,
} from "./bestFriendState";

const BATTLE_CALLOUT_TEXTS = [
  "Watch out, monster! I'll get it!",
  "Hi-yah! Take that!",
  "Whoa, nice hit! Let's get the next one!",
  "Over here, ugly! Leave my friend alone!",
  "Yeah! We make the best team!",
];

const MILO_LOOK: HumanLook = {
  ...HERO_LOOK,
  hair: "#a34820",
  hairStyle: "curly",
  tunic: "#2f7d6e",
  shirt: "#efe5cf",
  scarf: "#e07b28",
  pants: "#4d463e",
  pantsOwn: true,
  boots: "#7a5030",
  kit: "vest",
  freckles: true,
};

const MILO_YOUNG_QUESTS: Record<string, number> = {};

type Props = {
  worldId: WorldId;
  collide: (x: number, z: number) => { x: number; z: number } | null;
  paused: boolean;
};

type SwingAnim = {
  spec: FriendSwingSpec;
  t: number;
  id: number;
};

export function BestFriend({ worldId, collide, paused }: Props) {

  // Alderhaven's paved plaza sits slightly above the underlying terrain.
  const heightAt = (x: number, z: number): number => {
    const ground = terrainHeightAt(x, z);
    if (worldId === "meadow" && ISLAND_ON && !live.house && !live.dungeon && !live.flat &&
        (!live.realm || live.realm === "surface") &&
        Math.hypot(x - ALDERHAVEN.x, z - ALDERHAVEN.z) <= 47) {
      return Math.max(ground, ALDERHAVEN.y + 0.11);
    }
    return ground;
  };

  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const forearmR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const torsoAnchor = useRef<THREE.Group>(null);
  const forearmL = useRef<THREE.Group>(null);
  const lHand = useRef<THREE.Group>(null);
  const rHand = useRef<THREE.Group>(null);
  const lShin = useRef<THREE.Group>(null);
  const rShin = useRef<THREE.Group>(null);
  const lBoot = useRef<THREE.Group>(null);
  const rBoot = useRef<THREE.Group>(null);
  const anchors = useMemo<HeroRigRefs>(() => ({
    root, torso: torsoAnchor, head, lArm: armL, rArm: armR, lFore: forearmL, rFore: forearmR,
    lHand, rHand, lLeg: legL, rLeg: legR, lShin, rShin, lBoot, rBoot,
  }), []);
  const scarfTailL = useRef<THREE.Mesh>(null);
  const scarfTailR = useRef<THREE.Mesh>(null);
  const swordHand = useRef<THREE.Group>(null);
  const swordBack = useRef<THREE.Group>(null);
  const slashArc = useRef<THREE.Mesh>(null);
  const calloutSprite = useRef<THREE.Sprite>(null);

  const follow = useRef(createFollowState(FRIEND_HOME.x, FRIEND_HOME.z, 0.35));
  const phase = useRef(0);
  const prevHero = useRef({ x: live.x, z: live.z, init: false });
  const swing = useRef<SwingAnim | null>(null);
  const lastSwingStyle = useRef<FriendSwingStyle | null>(null);
  const swingCooldown = useRef(0.3);
  const swingCounter = useRef(1);
  const activeSlash = useRef<import("./bestFriendState").FriendSlash | null>(null);
  const fidget = useRef<{ kind: FriendIdleFidget; left: number; t: number }>({ kind: "breathe", left: 2.5, t: 0 });
  const combatCalmT = useRef(0);
  const swordDrawn = useRef(false);
  const lastWorld = useRef<WorldId>(worldId);

  const calloutMat = useMemo(
    () => new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: true, fog: false }),
    [],
  );


  // Expose lightweight QA hook on window for verification & screenshots.
  useEffect(() => {
    const w = window as unknown as {
      __friendTest?: {
        getState: () => unknown;
        setStage: (stage: 0 | 1 | 2) => void;
        startPlayCine: () => void;
        startGoodbyeCine: () => void;
        finishCine: () => void;
        warpHeroToMilo: () => void;
        warpMiloToHero: () => void;
        triggerSwing: (style?: FriendSwingStyle) => void;
      };
    };
    w.__friendTest = {
      getState: () => ({
        stage: friendStageFromQuests(useGame.getState().quests),
        fights: friendFightsFromQuests(useGame.getState().quests),
        x: friendLive.x,
        y: friendLive.y,
        z: friendLive.z,
        yaw: friendLive.yaw,
        speed: friendLive.speed,
        cine: friendLive.cine ? { kind: friendLive.cine.kind, t: friendLive.cine.t } : null,
        swordDrawn: swordDrawn.current,
        swing: swing.current?.spec.style ?? null,
      }),
      setStage: (stage) => {
        useGame.getState().setQuest(FRIEND_QUEST_KEY, stage);
        friendLive.walkingHome = false;
        friendLive.goodbyePending = false;
        if (stage === 0 || stage === 2) {
          follow.current = createFollowState(FRIEND_HOME.x, FRIEND_HOME.z, 0.35);
          friendLive.x = FRIEND_HOME.x;
          friendLive.z = FRIEND_HOME.z;
          friendLive.y = heightAt(FRIEND_HOME.x, FRIEND_HOME.z);
        }
      },
      startPlayCine: () => {
        live.talking = false;
        live.talkNpc = null;
        startFriendCine("play");
      },
      startGoodbyeCine: () => {
        live.talking = false;
        live.talkNpc = null;
        startFriendCine("goodbye");
      },
      finishCine: () => {
        finishFriendCine();
      },
      warpHeroToMilo: () => {
        const mx = friendLive.x;
        const mz = friendLive.z;
        live.x = mx - 1.9;
        live.z = mz + 1.8;
        live.y = heightAt(live.x, live.z);
        live.yaw = Math.atan2(-(mx - live.x), -(mz - live.z));
        live.camYaw = live.yaw + 0.3;
      },
      warpMiloToHero: () => {
        const tx = live.x + 1.7;
        const tz = live.z + 1.2;
        follow.current.x = tx;
        follow.current.z = tz;
        follow.current.vx = 0;
        follow.current.vz = 0;
        friendLive.x = tx;
        friendLive.z = tz;
        friendLive.y = heightAt(tx, tz);
      },
      triggerSwing: (style) => {
        const spec = style ? FRIEND_SWINGS[style] : pickFriendSwing(lastSwingStyle.current, Math.random());
        lastSwingStyle.current = spec.style;
        swordDrawn.current = true;
        swing.current = { spec, t: 0, id: ++swingCounter.current };
      },
    };
    return () => {
      delete w.__friendTest;
      delete live.npcPos[FRIEND_ID];
      friendLive.slash = null;
    };
  }, []);

  useFrame((_, rawDt) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const stage = friendStageFromQuests(useGame.getState().quests);

    // Visibility:
    // - Stage 0 & 2: Milo lives in New Town (meadow overworld, outdoors)
    // - Stage 1 (companion): Milo follows the hero in any outdoor world (hidden indoors)
    const visible = !live.house && (stage === 1 || worldId === "meadow");
    g.visible = visible;
    if (!visible) {
      delete live.npcPos[FRIEND_ID];
      friendLive.slash = null;
      return;
    }

    const st = follow.current;

    // Resync position on world change when Milo is actively following.
    if (lastWorld.current !== worldId) {
      lastWorld.current = worldId;
      if (stage === 1) {
        st.x = live.x + 1.8;
        st.z = live.z + 1.6;
        st.vx = 0;
        st.vz = 0;
      } else {
        st.x = FRIEND_HOME.x;
        st.z = FRIEND_HOME.z;
        st.vx = 0;
        st.vz = 0;
      }
    }

    if (paused || live.paused) return;

    // Compute hero velocity cleanly from position delta.
    if (!prevHero.current.init) {
      prevHero.current = { x: live.x, z: live.z, init: true };
    }
    const heroVx = (live.x - prevHero.current.x) / dt;
    const heroVz = (live.z - prevHero.current.z) / dt;
    prevHero.current.x = live.x;
    prevHero.current.z = live.z;

    // =========================================================================
    // 1. IN-ENGINE CUTSCENE (Play cutscene OR Mom-goodbye beat)
    // =========================================================================
    const fc = friendLive.cine;
    if (fc && live.cine?.kind === "friend") {
      if (live.cine.skip) {
        finishFriendCine();
        return;
      }
      fc.t += dt;
      live.cine.t = fc.t;

      // Determine active shot & play its spoken voice clip once on entry.
      let elapsed = 0;
      let shotIdx = 0;
      let tIn = fc.t;
      const total = fc.shots.reduce((a, s) => a + s.dur, 0);
      for (let i = 0; i < fc.shots.length; i++) {
        const d = fc.shots[i]!.dur;
        if (fc.t < elapsed + d || i === fc.shots.length - 1) {
          shotIdx = i;
          tIn = Math.max(0, fc.t - elapsed);
          break;
        }
        elapsed += d;
      }
      fc.shotIdx = shotIdx;
      if (fc.playedShot !== shotIdx) {
        fc.playedShot = shotIdx;
        const shot = fc.shots[shotIdx];
        if (shot?.clip) playFriendVoice(shot.clip);
      }

      if (fc.t >= total) {
        finishFriendCine();
        return;
      }

      const ox = fc.originX;
      const oz = fc.originZ;

      if (fc.kind === "play") {
        // Joyful 3-shot in-engine play cutscene: waving, racing/playing tag across the grass, heroic high-five finish!
        if (shotIdx === 0) {
          // Shot 1: Milo grins & waves, then bursts off into a run across the grass.
          const runK = Math.max(0, (tIn - 1.5) / 2.2);
          const mx = ox + 1.8 + runK * 5.2;
          const mz = oz - 0.6 - runK * 3.8;
          st.x = mx;
          st.z = mz;
          st.yaw = runK > 0.05 ? Math.atan2(-5.2, 3.8) : Math.atan2(-(ox - mx), -(oz - mz));
          friendLive.speed = runK > 0.05 ? 4.8 : 0;
          live.yaw = Math.atan2(-(mx - live.x), -(mz - live.z));
          const gy = heightAt(mx, mz);
          live.shotCam = {
            x: ox + 0.4 + runK * 2.4,
            y: gy + 2.0,
            z: oz + 4.4 - runK * 1.4,
            lx: (live.x + mx) * 0.5,
            ly: gy + 1.05,
            lz: (live.z + mz) * 0.5,
          };
          swordDrawn.current = false;
        } else if (shotIdx === 1) {
          // Shot 2: Racing & playing tag in a sunny loop across the village green!
          const u = tIn / Math.max(0.1, fc.shots[1]!.dur);
          const ang = u * Math.PI * 1.45;
          const rx = ox + 5.5 + Math.cos(ang) * 4.4;
          const rz = oz - 4.2 + Math.sin(ang) * 3.4;
          const hx = ox + 5.5 + Math.cos(ang - 0.42) * 4.4;
          const hz = oz - 4.2 + Math.sin(ang - 0.42) * 3.4;
          const nextRx = ox + 5.5 + Math.cos(ang + 0.08) * 4.4;
          const nextRz = oz - 4.2 + Math.sin(ang + 0.08) * 3.4;
          const nextHx = ox + 5.5 + Math.cos(ang - 0.34) * 4.4;
          const nextHz = oz - 4.2 + Math.sin(ang - 0.34) * 3.4;
          st.x = rx;
          st.z = rz;
          st.yaw = Math.atan2(-(nextRx - rx), -(nextRz - rz));
          friendLive.speed = 6.2;
          live.x = hx;
          live.z = hz;
          live.y = heightAt(hx, hz) + Math.abs(Math.sin(tIn * 5.2)) * 0.28;
          live.yaw = Math.atan2(-(nextHx - hx), -(nextHz - hz));
          live.speed = 5.8;
          const midX = (rx + hx) * 0.5;
          const midZ = (rz + hz) * 0.5;
          const gy = heightAt(midX, midZ);
          live.shotCam = {
            x: midX + Math.cos(ang + 1.2) * 6.4,
            y: gy + 2.6,
            z: midZ + Math.sin(ang + 1.2) * 6.4,
            lx: midX,
            ly: gy + 1.0,
            lz: midZ,
          };
          swordDrawn.current = false;
        } else {
          // Shot 3: Both kids stop breathless facing each other; Milo draws his sword with a proud grin!
          const mx = ox + 2.6;
          const mz = oz - 1.2;
          const hx = ox + 0.4;
          const hz = oz - 0.6;
          st.x = mx;
          st.z = mz;
          st.yaw = Math.atan2(-(hx - mx), -(hz - mz));
          friendLive.speed = 0;
          live.x = hx;
          live.z = hz;
          live.y = heightAt(hx, hz);
          live.yaw = Math.atan2(-(mx - hx), -(mz - hz));
          live.speed = 0;
          swordDrawn.current = tIn > 1.2;
          const gy = heightAt(mx, mz);
          live.shotCam = {
            x: ox + 1.5 - Math.sin(tIn * 0.35) * 1.4,
            y: gy + 1.75,
            z: oz + 3.1,
            lx: (mx + hx) * 0.5,
            ly: gy + 1.02,
            lz: (mz + hz) * 0.5,
          };
        }
      } else {
        // Mom-goodbye beat: close warm two-shot, Milo looking sheepish and apologetic.
        const mx = live.x + Math.sin(fc.originYaw + 0.3) * -2.1;
        const mz = live.z + Math.cos(fc.originYaw + 0.3) * -2.1;
        st.x = mx;
        st.z = mz;
        st.yaw = Math.atan2(-(live.x - mx), -(live.z - mz));
        live.yaw = Math.atan2(-(mx - live.x), -(mz - live.z));
        friendLive.speed = 0;
        swordDrawn.current = false;
        const gy = heightAt(mx, mz);
        live.shotCam = {
          x: (live.x + mx) * 0.5 + 2.4,
          y: gy + 1.7,
          z: (live.z + mz) * 0.5 + 2.5,
          lx: mx,
          ly: gy + 1.0,
          lz: mz,
        };
      }

      const gy = heightAt(st.x, st.z);
      const hop = fc.kind === "play" && shotIdx === 1 ? Math.abs(Math.sin(tIn * 5.8 + 0.7)) * 0.32 : 0;
      friendLive.x = st.x;
      friendLive.y = gy;
      friendLive.z = st.z;
      friendLive.yaw = st.yaw;
      g.position.set(st.x, gy + hop, st.z);
      g.rotation.y = st.yaw;
      phase.current += dt * (friendLive.speed > 0.3 ? 12 : 2.6);
      applyPose({
        speed: friendLive.speed,
        phase: phase.current,
        swing: null,
        fidget: fc.kind === "goodbye" ? "weightShift" : "breathe",
        fidgetT: tIn,
        waving: fc.kind === "play" && shotIdx === 0 && tIn < 1.5,
        drawn: swordDrawn.current,
        sheepish: fc.kind === "goodbye",
      });
      return;
    }

    // =========================================================================
    // 2. NORMAL GAMEPLAY (Village waiting, Organic Companion + Combat, Walking Home)
    // =========================================================================
    friendLive.slash = null;

    if (friendLive.calloutLeft > 0) {
      friendLive.calloutLeft = Math.max(0, friendLive.calloutLeft - dt);
    }

    let activeSpeed = 0;

    if (stage === 1) {
      // Scan live.foeTrack for the closest living monster within 14m of the hero or Milo.
      let targetFoe: { id: string; x: number; z: number; d: number } | null = null;
      const gState = useGame.getState();
      const deadList = gState.defeated[worldId] ?? [];
      for (const [fid, fp] of Object.entries(live.foeTrack)) {
        if (!fp) continue;
        if (deadList.includes(fid)) continue;
        if (live.foeHp[fid] !== undefined && live.foeHp[fid]! <= 0) continue;
        const dHero = Math.hypot(fp.x - live.x, fp.z - live.z);
        const dMilo = Math.hypot(fp.x - st.x, fp.z - st.z);
        if (dHero < 14.5 || dMilo < 12.5) {
          if (!targetFoe || dMilo < targetFoe.d) {
            targetFoe = { id: fid, x: fp.x, z: fp.z, d: dMilo };
          }
        }
      }

      // Check if Milo's mom-goodbye beat should trigger:
      // Either after helping defeat BATTLES_BEFORE_MOM monsters once combat calms,
      // OR when returning to New Town village after helping in at least 1 battle!
      const fights = friendFightsFromQuests(gState.quests);
      const returnedToVillageAfterBattle =
        fights >= 1 && worldId === "meadow" && inTown(live.x, live.z) && !targetFoe;
      if ((friendLive.goodbyePending || fights >= BATTLES_BEFORE_MOM || returnedToVillageAfterBattle) && !targetFoe) {
        combatCalmT.current += dt;
        if (combatCalmT.current > 1.3 && !live.talking && !live.cine) {
          combatCalmT.current = 0;
          startFriendCine("goodbye");
          return;
        }
      } else {
        combatCalmT.current = 0;
      }

      if (targetFoe && !live.talking) {
        // --- COMBAT MODE: Varied sword swings, strafing, energetic callouts ---
        swordDrawn.current = true;
        swingCooldown.current = Math.max(0, swingCooldown.current - dt);
        st.strafeTimer -= dt;
        if (st.strafeTimer <= 0) {
          st.strafeTimer = 1.2 + Math.random() * 1.4;
          st.strafeDir = Math.random() < 0.5 ? -1 : 1;
        }

        const dx = targetFoe.x - st.x;
        const dz = targetFoe.z - st.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const faceFoe = Math.atan2(-dx, -dz);
        st.yaw = stepAngle(st.yaw, faceFoe, dt * 11);

        if (swing.current) {
          const sw = swing.current;
          sw.t += dt;
          const totalSw = sw.spec.windup + sw.spec.active + sw.spec.follow;
          // Lunge forward slightly during active swing
          if (sw.t >= sw.spec.windup && sw.t <= sw.spec.windup + sw.spec.active) {
            const lunge = sw.spec.lungeSpeed;
            st.vx = (dx / dist) * lunge;
            st.vz = (dz / dist) * lunge;
            // Expose active sword hitbox for WorldCanvas & CompendiumFoes!
            const reach = sw.spec.reach * 0.72;
            const hx = st.x - Math.sin(st.yaw) * reach;
            const hz = st.z - Math.cos(st.yaw) * reach;
            if (!activeSlash.current || activeSlash.current.swingId !== sw.id) {
              activeSlash.current = {
                x: hx,
                z: hz,
                r: sw.spec.reach * 0.65,
                dmg: sw.spec.dmg,
                hit: [],
                swingId: sw.id,
              };
            } else {
              activeSlash.current.x = hx;
              activeSlash.current.z = hz;
            }
            friendLive.slash = activeSlash.current;
          } else {
            st.vx *= Math.max(0, 1 - dt * 10);
            st.vz *= Math.max(0, 1 - dt * 10);
          }

          if (sw.t >= totalSw) {
            const sp = sw.spec;
            swingCooldown.current = sp.cooldownMin + Math.random() * (sp.cooldownMax - sp.cooldownMin);
            swing.current = null;
          }
        } else {
          // Approach or playfully circle/strafe around the enemy until ready to strike!
          const desiredDist = 1.55;
          let desVx = 0;
          let desVz = 0;
          if (dist > desiredDist + 0.3) {
            const chaseSpeed = 6.2;
            desVx = (dx / dist) * chaseSpeed;
            desVz = (dz / dist) * chaseSpeed;
          } else {
            // Side-step strafe between swings so he looks lively and kid-like!
            const perpX = -dz / dist;
            const perpZ = dx / dist;
            desVx = perpX * st.strafeDir * 2.4;
            desVz = perpZ * st.strafeDir * 2.4;
          }
          st.vx += (desVx - st.vx) * Math.min(1, dt * 9);
          st.vz += (desVz - st.vz) * Math.min(1, dt * 9);

          if (dist <= 2.35 && swingCooldown.current <= 0) {
            const spec = pickFriendSwing(lastSwingStyle.current, Math.random());
            lastSwingStyle.current = spec.style;
            swing.current = { spec, t: 0, id: ++swingCounter.current };
            sfx.swing();
            if (Math.random() < 0.42) {
              const txt = BATTLE_CALLOUT_TEXTS[friendLive.battleVoiceIdx % BATTLE_CALLOUT_TEXTS.length]!;
              playFriendBattleCallout(txt);
            }
          }
        }

        const nx = st.x + st.vx * dt;
        const nz = st.z + st.vz * dt;
        const c = collide(nx, nz);
        st.x = c ? c.x : nx;
        st.z = c ? c.z : nz;
        activeSpeed = Math.hypot(st.vx, st.vz);
      } else {
        // --- ORGANIC NON-ROBOTIC FOLLOW MODE ---
        swordDrawn.current = false;
        swing.current = null;

        // Soft catch-up teleport only if separated by > 32m (e.g. waystone teleport)
        if (Math.hypot(live.x - st.x, live.z - st.z) > 32) {
          st.x = live.x + 2.2;
          st.z = live.z + 2.2;
          st.vx = 0;
          st.vz = 0;
        }

        const step = stepFriendFollow(
          st,
          { x: live.x, z: live.z, vx: heroVx, vz: heroVz, yaw: live.yaw },
          dt,
          Math.random,
        );
        const c = collide(st.x, st.z);
        if (c) {
          st.x = c.x;
          st.z = c.z;
        }
        activeSpeed = step.speed;
      }
    } else if (stage === 2 && friendLive.walkingHome) {
      // Jogging back home to New Town after mom-goodbye!
      swordDrawn.current = false;
      const dx = FRIEND_HOME.x - st.x;
      const dz = FRIEND_HOME.z - st.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.6 || d > 40) {
        st.x = FRIEND_HOME.x;
        st.z = FRIEND_HOME.z;
        st.vx = 0;
        st.vz = 0;
        friendLive.walkingHome = false;
      } else {
        const sp = 4.6;
        st.vx = (dx / d) * sp;
        st.vz = (dz / d) * sp;
        const nx = st.x + st.vx * dt;
        const nz = st.z + st.vz * dt;
        const c = collide(nx, nz);
        st.x = c ? c.x : nx;
        st.z = c ? c.z : nz;
        st.yaw = stepAngle(st.yaw, Math.atan2(-dx, -dz), dt * 6);
        activeSpeed = sp;
      }
    } else {
      // Stage 0 (waiting in New Town) or Stage 2 (at home in New Town)
      swordDrawn.current = false;
      st.vx = 0;
      st.vz = 0;
      const dHero = Math.hypot(live.x - st.x, live.z - st.z);
      if (dHero < 8) {
        const face = Math.atan2(-(live.x - st.x), -(live.z - st.z));
        st.yaw = stepAngle(st.yaw, face, dt * 4.5);
      }
      activeSpeed = 0;
    }

    // Idle fidget variation when standing still
    if (activeSpeed < 0.35 && !swing.current) {
      fidget.current.t += dt;
      fidget.current.left -= dt;
      if (fidget.current.left <= 0) {
        const next = pickIdleFidget(fidget.current.kind, Math.random());
        fidget.current = { kind: next.kind, left: next.dur, t: 0 };
      }
    } else {
      fidget.current.kind = "breathe";
      fidget.current.t = 0;
    }

    const gy = heightAt(st.x, st.z);
    friendLive.x = st.x;
    friendLive.y = gy;
    friendLive.z = st.z;
    friendLive.yaw = st.yaw;
    friendLive.speed = activeSpeed;
    live.npcPos[FRIEND_ID] = { x: st.x, z: st.z, yaw: st.yaw, kid: true };

    // Small playful hop during lunging-jab swing
    const lungeHop =
      swing.current?.spec.style === "lunging-jab" &&
      swing.current.t >= swing.current.spec.windup &&
      swing.current.t <= swing.current.spec.windup + swing.current.spec.active
        ? Math.sin(((swing.current.t - swing.current.spec.windup) / swing.current.spec.active) * Math.PI) * 0.22
        : 0;

    g.position.set(st.x, gy + lungeHop, st.z);
    g.rotation.y = st.yaw;

    phase.current += dt * (activeSpeed > 0.3 ? 3.5 + activeSpeed * 1.45 : 2.3);

    const wavingAtHero =
      (stage === 0 || stage === 2) &&
      !live.talking &&
      Math.hypot(live.x - st.x, live.z - st.z) < 6.5 &&
      Math.sin(phase.current * 0.45) > 0.35;

    applyPose({
      speed: activeSpeed,
      phase: phase.current,
      swing: swing.current,
      fidget: fidget.current.kind,
      fidgetT: fidget.current.t,
      waving: wavingAtHero,
      drawn: swordDrawn.current,
      sheepish: false,
    });

    // Overhead battle callout sprite
    if (calloutSprite.current) {
      const alpha = friendLive.calloutLeft > 0 ? Math.min(1, friendLive.calloutLeft / 0.35) : 0;
      setThinWords(calloutSprite.current, friendLive.callout, alpha, 0.24, "#fff6d8");
      calloutSprite.current.position.y = 1.9;
    }
  });

  function applyPose(opts: {
    speed: number;
    phase: number;
    swing: SwingAnim | null;
    fidget: FriendIdleFidget;
    fidgetT: number;
    waving: boolean;
    drawn: boolean;
    sheepish: boolean;
  }) {
    const runK = Math.min(1, opts.speed / 4.2);
    const s = Math.sin(opts.phase);
    const c = Math.cos(opts.phase);

    if (swordHand.current) swordHand.current.visible = opts.drawn;
    if (swordBack.current) swordBack.current.visible = !opts.drawn;

    // Legs: short kid stride
    if (legL.current && legR.current) {
      let lx = s * 0.72 * runK;
      let rx = -s * 0.72 * runK;
      if (runK < 0.1 && opts.fidget === "footTap") {
        rx = Math.sin(opts.fidgetT * 7.5) * 0.14;
      }
      legL.current.rotation.set(lx, 0, 0);
      legR.current.rotation.set(rx, 0, 0);
    }

    // Body bounce, forward run lean, and idle weight shift
    if (body.current) {
      const bounce = runK > 0.1 ? Math.abs(c) * 0.055 * runK : Math.sin(opts.phase) * 0.012;
      let leanX = runK * 0.18;
      let rollZ = runK < 0.1 && opts.fidget === "weightShift" ? Math.sin(opts.fidgetT * 1.8) * 0.07 : 0;
      let twistY = 0;

      if (opts.swing) {
        const u = opts.swing.t / (opts.swing.spec.windup + opts.swing.spec.active + opts.swing.spec.follow);
        if (opts.swing.spec.style === "wide-right") twistY = Math.sin(u * Math.PI) * 0.45 - 0.15;
        else if (opts.swing.spec.style === "overhead-chop") leanX = 0.28 * Math.sin(u * Math.PI);
        else if (opts.swing.spec.style === "diagonal-up") twistY = -0.35 + u * 0.7;
        else if (opts.swing.spec.style === "lunging-jab") leanX = 0.34;
      }
      body.current.position.y = bounce;
      body.current.rotation.set(leanX, twistY, rollZ);
    }

    // Head: expressive look-around, sheepish tilt, or run bob
    if (head.current) {
      let hx = opts.sheepish ? 0.18 : runK * -0.06;
      let hy = 0;
      let hz = opts.sheepish ? 0.22 : 0;
      if (runK < 0.1 && !opts.swing && !opts.sheepish) {
        if (opts.fidget === "lookAround") hy = Math.sin(opts.fidgetT * 1.6) * 0.42;
        else if (opts.fidget === "checkSword") { hx = 0.16; hy = -0.28; }
        else hy = Math.sin(opts.phase * 0.45) * 0.08;
      }
      head.current.rotation.set(hx, hy, hz);
    }

    // Left arm
    if (armL.current) {
      if (opts.waving) {
        armL.current.rotation.set(-0.35, 0, -2.55 + Math.sin(opts.phase * 3.4) * 0.38);
      } else if (opts.swing) {
        armL.current.rotation.set(0.35, 0, -0.45);
      } else {
        armL.current.rotation.set(-s * 0.65 * runK, 0, -0.14 - runK * 0.08);
      }
    }

    // Right arm & varied sword swings
    if (armR.current && forearmR.current) {
      let rx = s * 0.65 * runK;
      let ry = 0;
      let rz = 0.14 + runK * 0.08;
      let fx = opts.drawn ? -0.35 : -0.1;

      if (opts.swing) {
        const { spec, t } = opts.swing;
        const w = spec.windup;
        const a = spec.active;
        const f = spec.follow;
        const style = spec.style;

        if (style === "wide-right") {
          if (t < w) {
            const u = t / w;
            rx = -0.8 * u; ry = -1.05 * u; rz = 0.7 * u;
          } else if (t < w + a) {
            const u = (t - w) / a;
            rx = -0.85; ry = -1.05 + u * 2.35; rz = 0.7 - u * 0.5;
          } else {
            const u = Math.min(1, (t - w - a) / f);
            rx = -0.85 * (1 - u); ry = 1.3 * (1 - u); rz = 0.2;
          }
          fx = -0.25;
        } else if (style === "overhead-chop") {
          if (t < w) {
            const u = t / w;
            rx = -2.55 * u; rz = 0.25 * u;
          } else if (t < w + a) {
            const u = (t - w) / a;
            rx = -2.55 + u * 2.85; rz = 0.25;
          } else {
            const u = Math.min(1, (t - w - a) / f);
            rx = 0.3 * (1 - u); rz = 0.25 * (1 - u);
          }
          fx = -0.18;
        } else if (style === "diagonal-up") {
          if (t < w) {
            const u = t / w;
            rx = 0.45 * u; ry = 0.65 * u; rz = -0.2 * u;
          } else if (t < w + a) {
            const u = (t - w) / a;
            rx = 0.45 - u * 2.25; ry = 0.65 - u * 1.45; rz = -0.2 + u * 0.85;
          } else {
            const u = Math.min(1, (t - w - a) / f);
            rx = -1.8 * (1 - u); ry = -0.8 * (1 - u); rz = 0.65 * (1 - u);
          }
          fx = -0.3;
        } else {
          // lunging-jab
          if (t < w) {
            const u = t / w;
            rx = -0.45 * u; rz = 0.35 * u; fx = -1.1 * u;
          } else if (t < w + a) {
            const u = (t - w) / a;
            rx = -1.45; rz = 0.1; fx = -1.1 + u * 1.05;
          } else {
            const u = Math.min(1, (t - w - a) / f);
            rx = -1.45 * (1 - u); rz = 0.15; fx = -0.05;
          }
        }
      } else if (opts.drawn) {
        rx = -0.42 + s * 0.32 * runK;
        rz = 0.28;
      }

      armR.current.rotation.set(rx, ry, rz);
      forearmR.current.rotation.set(-fx, 0, 0);
    }

    // Bend the knees as Milo walks, following the hero rig's joint directions.
    if (lShin.current && rShin.current) {
      lShin.current.rotation.set(-0.06 - Math.max(0, -c) * 0.65 * runK, 0, 0);
      rShin.current.rotation.set(-0.06 - Math.max(0, c) * 0.65 * runK, 0, 0);
    }
    forearmL.current?.rotation.set(opts.waving ? 0.35 : 0.18, 0, 0);

    // Neckerchief tail flutter
    const flutter = Math.sin(opts.phase * 1.7) * (0.12 + runK * 0.35);
    if (scarfTailL.current) scarfTailL.current.rotation.set(0.32 + runK * 0.48 + flutter, 0, 0.18);
    if (scarfTailR.current) scarfTailR.current.rotation.set(0.28 + runK * 0.44 - flutter, 0, -0.22);

    // Glowing slash arc during active sword swing
    if (slashArc.current) {
      const sw = opts.swing;
      const active = Boolean(sw && sw.t >= sw.spec.windup && sw.t <= sw.spec.windup + sw.spec.active);
      slashArc.current.visible = active;
      if (active && sw) {
        const u = (sw.t - sw.spec.windup) / sw.spec.active;
        const mat = slashArc.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(u * Math.PI) * 0.65;
        if (sw.spec.style === "overhead-chop") {
          slashArc.current.rotation.set(0, Math.PI / 2, -0.4 + u * 1.6);
        } else if (sw.spec.style === "diagonal-up") {
          slashArc.current.rotation.set(0.55, 0.3, -0.8 + u * 1.4);
        } else {
          slashArc.current.rotation.set(Math.PI / 2, 0, -1.1 + u * 2.2);
        }
      }
    }
  }

  return (
    <group ref={root} name="best-friend-milo">
      <group ref={body}>
        {/* Milo's existing movement and gestures drive the young hero's shared rig. */}
        <group ref={torsoAnchor} position={[0, 0.58, 0]}>
          <group ref={head} />
          <group ref={armL}><group ref={forearmL} /></group>
          <group ref={armR}><group ref={forearmR} /></group>
        </group>
        <group ref={legL}><group ref={lShin} /></group>
        <group ref={legR}><group ref={rShin} /></group>
        <group position={[0, 0.165, 0]}>
          <group scale={1.1}>
            <group position={[0, 0.04, 0]}>
              <HeroLookCtx.Provider value={{
                look: {
                  ...BOY_LOOK,
                  hair: MILO_LOOK.hair,
                  skin: MILO_LOOK.skin,
                  eyes: "#2f7a9c",
                  hairStyle: "curly",
                  freckles: true,
                },
                plainLook: true,
                questsOverride: MILO_YOUNG_QUESTS,
                companion: {
                  vest: MILO_LOOK.tunic,
                  scarf: MILO_LOOK.scarf!,
                  shirt: MILO_LOOK.shirt!,
                  pants: MILO_LOOK.pants,
                  boots: MILO_LOOK.boots,
                  scarfTailL,
                  scarfTailR,
                  handSword: (
                    <group ref={swordHand} position={[0, -0.065, -0.02]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
                      <HeroSword scale={0.72} />
                    </group>
                  ),
                  backSword: (
                    <group ref={swordBack} position={[0.0, 1.02, 0.165]} rotation={[0.12, 0, -0.62]}>
                      <HeroSword scale={0.65} />
                    </group>
                  ),
                },
              }}>
                <HeroProposalRig refs={anchors} puppet />
              </HeroLookCtx.Provider>
            </group>
          </group>
        </group>

        {/* Glowing sword slash arc during active attacks */}
        <mesh ref={slashArc} position={[0, 1.0, -0.65]} visible={false}>
          <ringGeometry args={[0.45, 0.95, 16, 1, 0, Math.PI * 0.85]} />
          <meshBasicMaterial color="#ffe89c" transparent opacity={0.6} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </group>

      {/* Floating battle callout text */}
      <sprite ref={calloutSprite} material={calloutMat} visible={false} />
    </group>
  );
}
