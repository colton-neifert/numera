import { payOnce } from "./discovery";
import { useLayoutEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, POND, TREE_HOME, vPull } from "./field";
import { DOZY_DAY_LINES, approachAngle, dozySlotFor, type DozySlot } from "./npcLifeRules";
import { setLifePose } from "./npcLifePose";
import { createRestContact, registerRestContact, resolveRestContact, setRestGround } from "./people/restContact";
import { live } from "./live";
import { lamb } from "./mats";
import { sfx } from "../audio";
import { useGame } from "../store";
import { consumeTalk } from "../input";
import { Humanoid, type HumanLook } from "./actors";

// Run 148 SLEEPER: a real villager body (was two boxes), a sleepy farmhand in a patched vest.
const NAPPER: HumanLook = {
  tunic: "#c8b898",
  sash: "#c45c48",
  hair: "#a85a28",
  hairStyle: "messy",
  skin: "#e0b090",
  boots: "#3a2820",
  pants: "#6a5a40",
  shirt: "#efe6d4",
  kit: "sweater",
  kerchief: "#8a4030",
  prop: "basket",
  build: "heavy",
  size: 1.05,
  wide: 1.12,
  nose: "button",
  face: "round",
  eyes: "#5a3a22",
  eyeShape: "narrow",
  brows: "neutral",
  mouth: "smile",
};

// Run 148 SLEEPER: was (-4, -136), in the creek bed (1.1 m under the bank, out of sight). Dry grass south of it now.
const BED = { ...vPull(-3, -143) };
const DOOR = { ...vPull(16, -90) };
const POT = { ...vPull(-14, -102) };
const SIGN = { ...vPull(24, -114) };
const HOUSE = { ...vPull(39, -82) };
const BELL = { ...vPull(2, -100) };
// On the south face of Nana's cabin (x 33.5..44.3, z -86.88..-77.28), off-centre to miss the door. It used to sit
// 2.3 m inside the cabin: the pane was hidden and the slash reaction could never be reached from outside.
const WINDOW = { ...vPull(36.2, -86.96) };

function q(id: string) {
  return (useGame.getState().quests?.[id] ?? 0) > 0;
}
function mark(id: string) {
  useGame.getState().setQuest(id, 1);
}
function free() {
  return !live.nearNpc && !live.nearHouse && !live.talking && !live.doorMath && !live.listen;
}

export function Curious() {
  const body = useRef<THREE.Group>(null);
  const [resting] = useState(() => createRestContact("nap", body));
  useLayoutEffect(() => registerRestContact("napper", resting), [resting]);
  const phase = useRef<"sleep" | "rise" | "roam" | "up" | "run" | "lie">("sleep");
  const gait = useRef(false);
  const stretchT = useRef(0);
  const forceSlot = useRef<DozySlot | null>(null);
  // Run 152 SLEEPER_LIE: 0 standing .. 1 lying; he lies back down where he stands after the talk.
  const lieK = useRef(1);
  const done = useRef(0);
  const asleep = useRef(true);
  const pos = useRef({ x: BED.x, z: BED.z });
  const yell = useRef(0);
  const back = useRef(0);
  const knocks = useRef(0);
  const knockIdle = useRef(0);
  const signIdle = useRef(0);
  const potGone = useRef(q("curious-pot"));
  const potM = useRef<THREE.Mesh>(null);
  const signG = useRef<THREE.Group>(null);
  const signHits = useRef(q("curious-sign") ? 3 : 0);
  const rocks = useRef(new Set<string>());
  const rockN = useRef(0);
  const bombCool = useRef(0);
  const bellN = useRef(0);
  const bombN = useRef(0);
  const windowN = useRef(0);
  const doorM = useRef<THREE.Group>(null);
  // Run 148 SLEEPER: floating Zs, a startle (hop, lean back, "!"), then he turns and talks to you on his own.
  const zs = useRef<(THREE.Group | null)[]>([]);
  const bang = useRef<THREE.Group>(null);
  const zT = useRef(0);
  const startle = useRef(0);
  const flinch = useRef(0);
  const wakeSay = useRef<string | null>(null);
  const shout = useRef("");
  const face = useRef(0);
  const scare = useRef(false);

  useFrame((state, dt) => {
    bombCool.current = Math.max(0, bombCool.current - dt);
    const p = pos.current;

    // Run 148: he lies head-west along x (head at p.x - 1.45), so hits count anywhere along him, not only his feet.
    const onBody = (x: number, z: number) => Math.hypot(x - Math.min(p.x, Math.max(p.x - 1.45, x)), z - p.z);
    const slot: DozySlot = forceSlot.current ?? dozySlotFor(state.clock.elapsedTime, live.night);
    const wantSleep = slot === "sleep" || slot === "nap";
    const dozyTargets: Record<DozySlot, { x: number; z: number }> = {
      sleep: BED,
      nap: BED,
      treehouseYard: { x: TREE_HOME.x + 2.5, z: TREE_HOME.z + 8.5 },
      campfire: { x: -86.5, z: -166.5 },
      pondBank: { x: POND.x + POND.r + 3.2, z: POND.z + 2.0 },
    };
    gait.current = false;
    setLifePose("napper", null);
    (window as unknown as { __npcLifeDebug?: Record<string, unknown> }).__npcLifeDebug = {
      ...((window as unknown as { __npcLifeDebug?: Record<string, unknown> }).__npcLifeDebug ?? {}),
      dozy: {
        slot,
        phase: phase.current,
        lieK: lieK.current,
        x: p.x,
        z: p.z,
        setSlot: (s: DozySlot | null) => { forceSlot.current = s; },
      },
    };
    if (phase.current === "sleep") {
      if (!wantSleep) {
        phase.current = "rise";
      }
      const d = Math.hypot(live.x - p.x, live.z - p.z);
      if (d < 1.45 && free() && consumeTalk()) {
        sfx.chime();
        live.listen = q("curious-blanket") ? "I remember you. I was having a very good dream." : "This guy seems to be asleep.";
      } else if (live.slash && Math.hypot(live.slash.x - p.x, live.slash.z - p.z) < 1.5) {
        if (flinch.current <= 0) flinch.current = 0.5;
        live.listen = "Mmm. Five more minutes.";
      } else if (
        Object.values(live.chickens).some((c) => c && onBody(c.x, c.z) < 0.9) ||
        live.throws.some((t) => onBody(t.x, t.z) < 1.0 && t.y < heightAt(p.x, p.z) + 1.2)
      ) {
        // A thrown hen, pot or rock landing on him.
        phase.current = "up";
        yell.current = 1.3;
        startle.current = 1;
        sfx.crow();
        live.listen = "WHA-?!";
        shout.current = "WHA-?!";
        wakeSay.current = "Was that... a chicken? Who throws things at a sleeping man? ...Oh. It's you, {name}. Hello.";
      } else if (d < 0.8 && Math.abs(live.speed) > 1.5 && !live.mounted) {
        // Bumped into.
        phase.current = "up";
        yell.current = 1.1;
        startle.current = 1;
        sfx.thud();
        live.listen = "Hey! Huh?";
        shout.current = "Hey! Huh?";
        wakeSay.current = "You walked right into me. I was dreaming about soup. Mind your feet.";
      } else if (live.arrows.some((a) => a.kind === "knife" && onBody(a.x, a.z) < 1.0)) {
        live.listen = "Ow. I was dreaming about soup.";
        shout.current = "Ow. I was dreaming about soup.";
        phase.current = "up";
        yell.current = 1.4;
        startle.current = 1;
        wakeSay.current = "A knife. In my nap. Do you know how hard it is to fall asleep out here?";
      } else if (live.blast && Math.hypot(live.blast.x - p.x, live.blast.z - p.z) < 3.6) {
        phase.current = "up";
        yell.current = 1.6;
        startle.current = 1;
        wakeSay.current = "My ears are ringing. Next time, just say good morning.";
        shout.current = "WHO BOMBS A SLEEPING MAN?!";
        sfx.crow();
        live.listen = "WHO BOMBS A SLEEPING MAN?!";
        if (!q("curious-blanket")) {
          mark("curious-blanket");
          payOnce("curious#1", 15);
          sfx.secret();
          live.listen = "WHO BOMBS A SLEEPING MAN?! He was asleep on a purse.";
        }
      }
    } else if (phase.current === "rise") {
      // Smoothly roll up -> kneel -> stand (no snapping!)
      lieK.current = Math.max(0, lieK.current - dt / 2.0);
      if (lieK.current <= 0) {
        lieK.current = 0;
        phase.current = "roam";
        stretchT.current = 1.8;
      }
    } else if (phase.current === "roam") {
      lieK.current = 0;
      live.npcPos.napper = { x: p.x, z: p.z, yaw: face.current };
      const tgt = wantSleep ? BED : dozyTargets[slot];
      const dx = tgt.x - p.x;
      const dz = tgt.z - p.z;
      const td = Math.hypot(dx, dz);
      const hd = Math.hypot(live.x - p.x, live.z - p.z);
      if (hd < 2.2 && free() && consumeTalk()) {
        sfx.chime();
        live.listen = DOZY_DAY_LINES[slot];
      }
      if (stretchT.current > 0) {
        stretchT.current = Math.max(0, stretchT.current - dt);
        setLifePose("napper", { kind: "stretch", u: 1 - stretchT.current / 1.8 });
      } else if (td > 0.35) {
        const sp = Math.min(td, 1.45 * dt);
        p.x += (dx / td) * sp;
        p.z += (dz / td) * sp;
        face.current = approachAngle(face.current, Math.atan2(-dx, -dz), dt * 5.5);
        gait.current = true;
      } else if (wantSleep) {
        phase.current = "lie";
        done.current = 0;
      } else if (hd < 6.5) {
        face.current = approachAngle(face.current, Math.atan2(p.x - live.x, p.z - live.z), dt * 4.5);
      }
    } else if (phase.current === "up") {
      yell.current -= dt;
      // The startle hops him back off you to a talking distance (a bump left him 0.5 m away, in your face).
      {
        const ax = p.x - live.x;
        const az = p.z - live.z;
        const ad = Math.hypot(ax, az) || 1;
        if (ad < 1.3) {
          p.x += (ax / ad) * Math.min(1.3 - ad, dt * 4);
          p.z += (az / ad) * Math.min(1.3 - ad, dt * 4);
        }
      }
      if (yell.current <= 0) {
        phase.current = "run";
        // He starts talking to you by himself once the fright passes.
        if (wakeSay.current) {
          if (!live.talking && !live.pendingTalk) {
            live.napShout = shout.current;
            live.napSay = wakeSay.current;
            live.npcPos.napper = { x: p.x, z: p.z, yaw: face.current };
            live.pendingTalk = "napper";
            live.listen = "";
          }
          wakeSay.current = null;
        }
      }
    } else if (phase.current === "run") {
      // Awake: he stands where he is and talks; when the talk is over he lies back down right here.
      live.npcPos.napper = { x: p.x, z: p.z, yaw: face.current };
      const busy = (live.talking && live.talkNpc === "napper") || live.pendingTalk === "napper";
      done.current = busy ? 0 : done.current + dt;
      if (done.current > 1.2) {
        phase.current = wantSleep ? "lie" : "roam";
        done.current = 0;
      }
    } else {
      lieK.current = Math.min(1, lieK.current + dt / 2.2);
      if (lieK.current >= 1) phase.current = "sleep";
    }
    if (phase.current === "up" || phase.current === "run") lieK.current = 0;
    asleep.current = phase.current === "sleep" || (phase.current === "lie" && lieK.current > 0.75);

    if (body.current) {
      const y = heightAt(p.x, p.z);
      body.current.position.set(p.x, y, p.z);
      const up = phase.current === "up" || phase.current === "run" || phase.current === "roam";
      startle.current = Math.max(0, startle.current - dt * 1.4);
      flinch.current = Math.max(0, flinch.current - dt);
      const st = startle.current;
      scare.current = st > 0.05;
      // Startle: a hop up and a lean back; a sword swing over him makes him twitch in his sleep.
      // Lie-down: kneel (0-0.4), then lower onto his side (0.4-1). Startle: a hop up and a lean back.
      const k = lieK.current;
      const kneel = Math.min(1, k / 0.4);
      const roll = Math.max(0, (k - 0.4) / 0.6);
      const ease = (t: number) => t * t * (3 - 2 * t);
      const tw = phase.current === "sleep" ? Math.sin(flinch.current * 40) * flinch.current * 0.12 : 0;
      body.current.rotation.z = ease(roll) * (Math.PI / 2) + tw;
      const hop = phase.current === "up" ? Math.max(0, Math.sin(Math.min(1, (1 - st) * 2.2) * Math.PI)) * 0.35 * (st > 0 ? 1 : 0) : 0;
      body.current.position.y = y + hop - ease(kneel) * (1 - ease(roll)) * 0.35 + ease(roll) * 0.15;
      // Awake, he turns to look at you when you're within 7 m.
      const hd = Math.hypot(live.x - p.x, live.z - p.z);
      if (up && hd < 7 && phase.current !== "lie") {
        const want = Math.atan2(p.x - live.x, p.z - live.z);
        let dy = want - face.current;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        face.current += dy * Math.min(1, dt * 6);
      }
      if (phase.current === "lie") {
        // Turn to lie head-west (as in the bed) while kneeling.
        let dy = -face.current;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        face.current += dy * Math.min(1, dt * 3);
      }
      body.current.rotation.y = phase.current === "sleep" ? 0 : face.current;
      body.current.rotation.x = up ? -st * 0.35 : Math.sin(Math.min(1, lieK.current / 0.4) * Math.PI) * 0.25 * (phase.current === "lie" ? 1 : 0);
      const lineup = (window as unknown as {
        __npcLineup?: { x: number; y: number; z: number; spacing: number; cols?: number; ids: string[]; yaw?: number };
      }).__npcLineup;
      const li = lineup ? lineup.ids.indexOf("napper") : -1;
      if (lineup && li >= 0) {
        const cols = lineup.cols && lineup.cols > 0 ? lineup.cols : lineup.ids.length;
        phase.current = "up";
        lieK.current = 0;
        asleep.current = false;
        const nx = lineup.x + (li % cols) * lineup.spacing;
        const nz = lineup.z + Math.floor(li / cols) * lineup.spacing;
        body.current.position.set(nx, heightAt(nx, nz), nz);
        body.current.rotation.set(0, lineup.yaw ?? 0, 0);
        body.current.userData.noCull = true;
      }
      resting.active = lieK.current > 0;
      resting.u = lieK.current;
      resting.hop = hop;
      resting.twitch = tw;
      resting.lean = body.current!.rotation.x;
      if (resting.active) {
        setRestGround(resting, p.x, p.z, body.current.rotation.y, heightAt);
      }
      resolveRestContact(resting);
      if (bang.current) {
        bang.current.visible = st > 0.05;
        bang.current.position.set(p.x, y + 2.0 + st * 0.15, p.z);
        bang.current.scale.setScalar(0.6 + Math.min(1, (1 - st) * 5) * 0.4);
        bang.current.quaternion.copy(state.camera.quaternion);
      }
      // Zs drift up off his head while he sleeps.
      zT.current += dt;
      zs.current.forEach((g, i) => {
        if (!g) return;
        const u = (zT.current * 0.45 + i / 3) % 1;
        g.visible = asleep.current;
        g.position.set(p.x - 1.45 + u * 0.35 + Math.sin(u * 6 + i) * 0.08, y + 0.45 + u * 1.1, p.z);
        g.scale.setScalar(0.5 + u * 0.7);
        g.quaternion.copy(state.camera.quaternion);
        const m = (g.children[0] as THREE.Mesh | undefined)?.material as THREE.MeshBasicMaterial | undefined;
        if (m) m.opacity = Math.sin(u * Math.PI) * 0.95;
      });
    }

    knockIdle.current += dt;
    const doorHit =
      (live.slash && Math.hypot(live.slash.x - DOOR.x, live.slash.z - DOOR.z) < 1.45) ||
      (Math.hypot(live.x - DOOR.x, live.z - DOOR.z) < 1.35 && free() && consumeTalk());
    if (doorHit && knockIdle.current > 0.45) {
      knockIdle.current = 0;
      knocks.current += 1;
      sfx.select();
      const n = knocks.current;
      if (n === 1) live.listen = "Who is it?";
      else if (n === 2) live.listen = "I'm serious.";
      else if (n === 3) live.listen = "GO AWAY!";
      else if (n === 4 && !q("curious-door")) {
        mark("curious-door");
        payOnce("curious#2", 5);
        sfx.purse();
        live.listen = "Fine. Take this. And stop knocking.";
      } else live.listen = "They are not home. Probably.";
      if (doorM.current) doorM.current.rotation.y = n >= 4 ? 0.7 : 0;
    }

    if (!potGone.current) {
      const sword = live.slash && live.blade !== "knife" && Math.hypot(live.slash.x - POT.x, live.slash.z - POT.z) < 1.35;
      const boom = live.blast && Math.hypot(live.blast.x - POT.x, live.blast.z - POT.z) < 2.4;
      if (sword || boom) {
        potGone.current = true;
        mark("curious-pot");
        if (potM.current) potM.current.visible = false;
        sfx.smash();
        if (boom && !sword) {
          payOnce("curious#3", 7);
          sfx.secret();
          live.listen = "You bombed a pot. It had coins. That feels excessive.";
        } else live.listen = "The pot was empty. It seems personal.";
      }
    }

    signIdle.current += dt;
    if (signG.current && signHits.current < 3 && live.slash && Math.hypot(live.slash.x - SIGN.x, live.slash.z - SIGN.z) < 1.4) {
      if (signIdle.current > 0.45) {
        signIdle.current = 0;
        signHits.current += 1;
        signG.current.rotation.y += 0.8;
        sfx.thud();
        if (signHits.current === 1) live.listen = "The sign says: do not hit the sign.";
        else if (signHits.current === 2) live.listen = "It now says: I warned you.";
        else {
          mark("curious-sign");
          signG.current.rotation.z = 1.2;
          payOnce("curious#4", 1);
          sfx.chime();
          live.listen = "There was one coin nailed to the back.";
        }
      }
    }

    for (const t of live.throws) {
      if (t.kind !== "rock" || rocks.current.has(t.id)) continue;
      if (Math.hypot(t.x - HOUSE.x, t.z - HOUSE.z) < 3.2) {
        rocks.current.add(t.id);
        rockN.current += 1;
        sfx.thud();
        live.listen = rockN.current === 1 ? "Please don't throw rocks at my house." : "I JUST SAID DON'T.";
      }
    }

    const pondBlast = live.blast && Math.hypot(live.blast.x - POND.x, live.blast.z - POND.z) < POND.r + 2;
    const pondKnife = live.arrows.some((a) => a.kind === "knife" && Math.hypot(a.x - POND.x, a.z - POND.z) < POND.r);
    if ((pondBlast || pondKnife) && !q("curious-fish")) {
      mark("curious-fish");
      payOnce("curious#5", 3);
      sfx.secret();
      live.listen = "A fish is offended. It throws three coins back.";
    }

    if (live.slash && Math.hypot(live.slash.x - BELL.x, live.slash.z - BELL.z) < 1.5 && bombCool.current <= 0) {
      bombCool.current = 1.4;
      bellN.current += 1;
      sfx.chime();
      live.listen = bellN.current >= 4 ? "I HEARD IT THE FIRST TIME." : "Was that lunch? It is not lunch.";
    }

    if (live.slash && Math.hypot(live.slash.x - WINDOW.x, live.slash.z - WINDOW.z) < 1.35 && bombCool.current <= 0) {
      bombCool.current = 0.8;
      windowN.current += 1;
      sfx.thud();
      live.listen = windowN.current === 1 ? "A face was in the window. Then it wasn't." : "The curtain shuts.";
    } else if (live.blast && Math.hypot(live.blast.x - WINDOW.x, live.blast.z - WINDOW.z) < 3 && bombCool.current <= 0) {
      bombCool.current = 2;
      sfx.crow();
      live.listen = "THE WINDOW.";
    }

    if (live.blast && bombCool.current <= 0) {
      const bx = live.blast.x;
      const bz = live.blast.z;
      const sleeper = Math.hypot(bx - p.x, bz - p.z) < 3.6 && phase.current !== "sleep";
      const farm = Math.hypot(bx - 50, bz + 98) < 10;
      const town = Math.hypot(bx, bz + 108) < 24;
      if (!sleeper && (farm || town)) {
        bombCool.current = 7;
        bombN.current += 1;
        const lines = farm
          ? ["Leave the hens alone!", "The hens will remember this."]
          : ["DO IT AGAIN!", "STOP MAKING THAT NOISE.", "Stand back.", "…Was that supposed to happen?"];
        live.listen = lines[bombN.current % lines.length]!;
      }
    }

    if (!q("curious-fire") && live.blade === "fire" && Math.hypot(live.x, live.z + 108) < 16 && !live.talking) {
      mark("curious-fire");
      live.listen = "Your sword is on fire. Wren would like you to take it outside.";
    }
  });

  const yBed = heightAt(BED.x, BED.z);
  const yDoor = heightAt(DOOR.x, DOOR.z);
  const yPot = heightAt(POT.x, POT.z);
  const ySign = heightAt(SIGN.x, SIGN.z);
  const yWin = heightAt(WINDOW.x, WINDOW.z);
  return (
    <group>
      <group ref={body} name="npc-napper" position={[BED.x, yBed, BED.z]}>
        <Humanoid look={NAPPER} gait={gait} scare={scare} sleep={asleep} moodId="napper" />
      </group>
      {[0, 1, 2].map((i) => (
        <group key={i} ref={(g) => (zs.current[i] = g)}>
          {/* A "Z": top bar, diagonal, bottom bar. */}
          <mesh position={[0, 0.09, 0]}>
            <boxGeometry args={[0.16, 0.035, 0.02]} />
            <meshBasicMaterial color="#f4f0ff" transparent depthWrite={false} />
          </mesh>
          <mesh rotation={[0, 0, Math.atan2(0.18, 0.14)]}>
            <boxGeometry args={[0.22, 0.035, 0.02]} />
            <meshBasicMaterial color="#f4f0ff" transparent depthWrite={false} />
          </mesh>
          <mesh position={[0, -0.09, 0]}>
            <boxGeometry args={[0.16, 0.035, 0.02]} />
            <meshBasicMaterial color="#f4f0ff" transparent depthWrite={false} />
          </mesh>
        </group>
      ))}
      <group ref={bang} visible={false}>
        {/* "!" over his head. */}
        <mesh position={[0, 0.12, 0]}>
          <boxGeometry args={[0.07, 0.24, 0.05]} />
          <meshBasicMaterial color="#ffd23a" />
        </mesh>
        <mesh position={[0, -0.06, 0]}>
          <boxGeometry args={[0.07, 0.07, 0.05]} />
          <meshBasicMaterial color="#ffd23a" />
        </mesh>
      </group>
      <group ref={doorM} position={[DOOR.x, yDoor + 1.05, DOOR.z]}>
        <mesh castShadow>
          <boxGeometry args={[0.9, 1.9, 0.12]} />
          {lamb("#6b4428")}
        </mesh>
        <mesh position={[0.28, 0.05, 0.08]}>
          <sphereGeometry args={[0.06, 6, 5]} />
          {lamb("#e0b030")}
        </mesh>
      </group>
      {/* Run 437: Wren's door is on purpose; a stone doorway round it so it never looks like a stray door in the grass. */}
      <group position={[DOOR.x, yDoor, DOOR.z]}>
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.64, 1.1, 0]} castShadow>
            <boxGeometry args={[0.3, 2.3, 0.42]} />
            {lamb("#9a9384")}
          </mesh>
        ))}
        <mesh position={[0, 2.3, 0]} castShadow>
          <boxGeometry args={[1.78, 0.28, 0.46]} />
          {lamb("#8a8374")}
        </mesh>
        <mesh position={[0, 2.5, 0]}>
          <boxGeometry args={[0.34, 0.2, 0.4]} />
          {lamb("#a8a192")}
        </mesh>
        <mesh position={[0, 0.06, 0.08]} receiveShadow>
          <boxGeometry args={[1.5, 0.14, 0.7]} />
          {lamb("#a39c8d")}
        </mesh>
      </group>
      <mesh ref={potM} position={[POT.x, yPot + 0.22, POT.z]} visible={!q("curious-pot")}>
        <cylinderGeometry args={[0.2, 0.24, 0.4, 7]} />
        {lamb("#a3533a")}
      </mesh>
      <group ref={signG} position={[SIGN.x, ySign, SIGN.z]}>
        <mesh position={[0, 0.7, 0]}>
          <boxGeometry args={[0.08, 1.3, 0.08]} />
          {lamb("#5c4636")}
        </mesh>
        <mesh position={[0, 1.2, 0]}>
          <boxGeometry args={[0.7, 0.38, 0.06]} />
          {lamb("#e6d3a1")}
        </mesh>
      </group>
      <mesh position={[WINDOW.x, yWin + 1.35, WINDOW.z]}>
        <boxGeometry args={[0.7, 0.55, 0.08]} />
        {lamb("#9ec8d8")}
      </mesh>
    </group>
  );
}
