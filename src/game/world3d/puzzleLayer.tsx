import { useMemo, useRef, useState, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WorldId } from "../types";
import { fieldActors, fieldActorsAll, heightAt, isDungeon } from "./field";
import { enemiesOn } from "../foesSwitch";
import { live } from "./live";
import { sfx } from "../audio";
import { useGame } from "../store";
import {
  PUZZLES,
  platesSatisfied,
  climbPlatesSatisfied,
  doorOpen,
  keyVisible,
  chestAlreadyLooted,
  chestTier,
  stepPuzzle,
  type PuzzleRuntime,
  type PadSpot,
  type Door,
} from "./puzzles";
import { TreasureChest } from "./secrets";
import { doorStyle, DoorFace } from "./doorStyles";
import { CarvedBlock, LeverBody } from "./pushBlock";
import { DUNGEON_ROOM, HALL_HALF } from "./dungeonLayout";
import { trialDone, trialProgress } from "./dungeonTrials";
import { ashmawGone } from "./ashmawRules";
import { thornmantisGone } from "./thornmantisRules";

export function PuzzleLayer({ worldId, puzzle }: { worldId: WorldId; puzzle: MutableRefObject<PuzzleRuntime> }) {
  const spec = PUZZLES[worldId];
  const [open, setOpen] = useState(false);
  const [keyed, setKeyed] = useState(false);
  const [tick, setTick] = useState(0);
  const blockRefs = useRef<(THREE.Group | null)[]>([]);
  const plateMats = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  const switchMats = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  // Visible motion, not just a colour swap: plates sink when weighted, switch knobs press down when struck.
  const plateTops = useRef<(THREE.Group | null)[]>([]);
  const knobs = useRef<(THREE.Group | null)[]>([]);
  const plateWas = useRef<boolean[]>([]);
  const switchWas = useRef<boolean[]>([]);
  const prevZ = useRef<number | null>(null);
  const foeSpots = useMemo(() => fieldActors(worldId).enemies, [worldId]);
  /** Run 291 NO_ENEMIES: the guardians that would stand in this world (wardens, the keep's boss), for the peaceful clear. */
  const peaceBosses = useMemo(
    () => (enemiesOn() ? [] : fieldActorsAll(worldId).enemies.filter((e) => /^(warden|remainder|leftover)$/.test(e.kind))),
    [worldId],
  );
  const trapT = useRef(0);
  const slammed = useRef(new Set<string>());
  /** Run 176 BOSS_BARS: brief look-back at the portcullis when it drops (seconds left). */
  const barCamT = useRef(0);
  const barCamDoor = useRef<{ x: number; z: number } | null>(null);

  useFrame((_, dt) => {
    const rt = puzzle.current;
    const hits: { x: number; z: number; r: number }[] = [];
    if (live.slash) hits.push({ x: live.slash.x, z: live.slash.z, r: live.slash.r ?? 1.2 });
    for (const a of live.arrows) hits.push({ x: a.x, z: a.z, r: a.kind === "seed" ? 0.5 : 0.7 });
    for (const b of live.booms) hits.push({ x: b.x, z: b.z, r: 0.9 });
    rt.holdTime = live.timeFreezeUntil > live.playT; // Run 254: Time Freezer
    const cue = stepPuzzle(worldId, rt, spec, live.x, live.z, dt, hits, performance.now(), useGame.getState().hasSword);
    if (cue.hint) live.hint = cue.hint;
    if (cue.sfx === "ok") sfx.ok();
    else if (cue.sfx === "miss") sfx.miss();
    else if (cue.sfx === "chime") {
      sfx.chime();
      // Run 148 NPC_REACT: a solved puzzle (door opens) is a celebration: the hero pumps a fist and anyone near cheers.
      if (!live.cheerT) live.cheerT = 0.9;
    }
    else if (cue.sfx === "key") {
      sfx.key();
      live.keys = (live.keys || 0) + 1;
    } else if (cue.sfx === "pick") sfx.pick();

    // Run 175 SLAM_DOORS (OoT): walk through an open door into a room that still has monsters and it slams shut
    // behind you, bars down, until every monster in that room is beaten. Shortcut doors never slam. Run 176 BOSS_BARS:
    // the Fire Temple boss door DOES slam until Ashmaw is beaten (metal bars, short jolt), then opens for the float-out.
    if (isDungeon(worldId)) {
      const pz = prevZ.current ?? live.z;
      // Run 176: warps jump many rooms; don't count that as walking through every door in between.
      if (Math.abs(live.z - pz) > 10) {
        prevZ.current = live.z;
      } else {
      prevZ.current = live.z;
      const g = useGame.getState();
      const beaten = g.defeated[worldId] ?? [];
      const roomFoes = (dz: number) =>
        foeSpots.filter((f) => {
          if (!(f.z < dz - 2 && f.z > dz - DUNGEON_ROOM + 4 && Math.abs(f.x) < HALL_HALF)) return false;
          if (beaten.includes(f.id)) return false;
          if ((live.foeHp[f.id] ?? 1) <= 0) return false;
          return true;
        }).length;
      const bossBeaten =
        (worldId === "crater" && ashmawGone(g.quests, g.gems.ruby, g.worldsCleared.includes("crater"))) ||
        (worldId === "cavern" && thornmantisGone(g.quests, g.gems.emerald, g.worldsCleared.includes("cavern")));
      if (rt.trapDoor) {
        const d = spec.doors.find((q) => q.id === rt.trapDoor);
        trapT.current += dt;
        const bossTrap = d?.need === "boss";
        const clearFoes = Boolean(d && !bossTrap && roomFoes(d.z) === 0);
        const clearBoss = Boolean(d && bossTrap && bossBeaten);
        // Boss bars: no 90 s failsafe (Payton must beat the boss); leave-side still frees a softlock.
        const failsafe = !d || live.z > d.z + 0.5 || (!bossTrap && trapT.current > 90);
        if (failsafe || clearFoes || clearBoss) {
          if (clearFoes) {
            live.hint = "The monsters are beaten. The door opened!";
            sfx.chime();
          } else if (clearBoss) {
            live.hint = worldId === "cavern" ? "The bars lift. Thornmantis is beaten!" : "The bars lift. Ashmaw is beaten!";
            sfx.chime();
            sfx.gate();
            barCamT.current = 0;
            barCamDoor.current = null;
            if (live.shotCam) live.shotCam = null;
          }
          if (d) slammed.current.delete(d.id);
          rt.trapDoor = null;
        }
      } else if (!live.house) {
        for (const d of spec.doors) {
          if (d.axis === "x" || d.need === "shortcut" || !doorOpen(rt, d)) continue;
          if (Math.abs(live.x - d.x) > d.w * 0.6) continue;
          if (!(pz >= d.z - 3 && live.z < d.z - 3)) continue;
          if (slammed.current.has(d.id)) continue;
          if (d.need === "boss") {
            if ((worldId !== "crater" && worldId !== "cavern") || bossBeaten || !enemiesOn()) continue;
            slammed.current.add(d.id);
            rt.trapDoor = d.id;
            trapT.current = 0;
            live.hint = worldId === "cavern" ? "Bars slam shut! Beat Thornmantis to open them!" : "Bars slam shut! Beat Ashmaw to open them!";
            live.hitStop = Math.max(live.hitStop, 0.55);
            live.spark = Math.max(live.spark, 0.85);
            // Short OoT-style look-back: camera sits inside the arena facing the portcullis as it drops.
            barCamT.current = 1.55;
            barCamDoor.current = { x: d.x, z: d.z };
            const y = heightAt(d.x, d.z);
            live.shotCam = { x: d.x, y: y + 2.1, z: d.z - 6.2, lx: d.x, ly: y + 1.7, lz: d.z };
            sfx.thud();
            sfx.grind();
            break;
          }
          if (roomFoes(d.z) === 0) continue;
          slammed.current.add(d.id);
          rt.trapDoor = d.id;
          trapT.current = 0;
          live.hint = "Slam! The door shut behind you. Beat the monsters!";
          break;
        }
      }
      } // warp-guard
    }
    // Run 176 BOSS_BARS: hold the look-back a beat, then give the camera back.
    if (barCamT.current > 0) {
      barCamT.current -= dt;
      const d = barCamDoor.current;
      if (d && barCamT.current > 0) {
        const y = heightAt(d.x, d.z);
        live.shotCam = { x: d.x, y: y + 2.1, z: d.z - 6.2, lx: d.x, ly: y + 1.7, lz: d.z };
      } else if (barCamT.current <= 0) {
        barCamT.current = 0;
        barCamDoor.current = null;
        live.shotCam = null;
      }
    }

    // Run 291 NO_ENEMIES: with enemies off, walking into a guardian's hall counts as beating it (saved like a win),
    // so the clear stones, the keep and the Far Tower's top door all open as they would after the fight.
    if (peaceBosses.length && !live.roomWarp) {
      const g = useGame.getState();
      const beaten = g.defeated[worldId] ?? [];
      for (const b of peaceBosses) {
        if (beaten.includes(b.id) || Math.hypot(live.x - b.x, live.z - b.z) > 14) continue;
        g.markDefeated(worldId, b.id);
        if (worldId !== "tower") {
          live.hint = "The guardian's hall is quiet. The way is open.";
          sfx.chime();
        }
      }
    }
    // Run 253: Onyx beaten opens the way up to the top of the Far Tower (door need "boss").
    if (worldId === "tower" && !rt.hasBoss && (useGame.getState().defeated.tower ?? []).includes("tower-warden")) {
      rt.hasBoss = true;
      live.hint = enemiesOn() ? "Onyx is beaten! The door to the top is open. Pip is up there!" : "The hall is quiet. The door to the top is open. Pip is up there!";
      sfx.chime();
    }
    live.dungeonDoors = spec.doors.filter((d) => !doorOpen(rt, d)).map((d) => ({ x: d.x, z: d.z, w: d.w, axis: d.axis }));

    if (live.dungFlags.mix) rt.switch2On = true;
    if (live.dungFlags.foes) rt.opened.add("foes"); // brief 20 phase 9c: the Snapjaws are beaten
    live.dungFlags.foesDone = rt.unlocked || rt.opened.has("foes");
    if (live.dungFlags.sluice) rt.opened.add("sluice"); // brief 20 phase 9f: the Water Gates drained
    live.dungFlags.sluiceDone = rt.unlocked || rt.opened.has("sluice");
    live.dungFlags.plates = rt.platesOn;
    live.dungFlags.key = rt.hasKey;
    live.dungFlags.switch = rt.switchOn; // brief 20 phase 9b: the Reed Crypt rafts float up
    live.dungFlags.pads = rt.padOn;
    live.dungFlags.eyes = rt.eyeOn;
    live.dungFlags.far = rt.farOn;

    const on = platesSatisfied(rt, spec) || rt.platesOn;
    rt.platesOn = on;
    // Run 176 CLIMB_BLOCKS: climb plate unlocks the mid-step chest (need: "climb").
    if (climbPlatesSatisfied(rt, spec) && !rt.opened.has("climb")) {
      rt.opened.add("climb");
      live.hint = "The climb stone clicked. A chest opened on the step!";
      sfx.chime();
    }
    for (let i = 0; i < rt.blocks.length; i++) {
      const b = rt.blocks[i]!;
      const m = blockRefs.current[i];
      if (m) m.position.set(b.x, heightAt(b.x, b.z), b.z);
    }
    for (let i = 0; i < spec.plates.length; i++) {
      const mat = plateMats.current[i];
      if (!mat) continue;
      const p = spec.plates[i]!;
      const filled = rt.blocks.some((b) => {
        if (Math.hypot(b.x - p.x, b.z - p.z) >= 1.15) return false; // Run 176: 1.7 m stones
        if (p.color && b.color && p.color !== b.color) return false;
        return true;
      });
      // Run 34: a plate clicks as it sinks under the block (once per press).
      if (filled !== Boolean(plateWas.current[i])) {
        if (filled) sfx.plate();
        plateWas.current[i] = filled;
      }
      const top = plateTops.current[i];
      if (top) top.position.y += ((filled ? -0.035 : 0) - top.position.y) * Math.min(1, dt * 10);
      // Coloured plates keep a dim tint when empty so they read against lava (Stone Crossing).
      const col = p.color ?? "#c9a227";
      mat.color.set(filled ? col : p.color ? col : "#8a7a48");
      mat.emissive.set(filled || p.color ? col : "#000");
      mat.emissiveIntensity = filled ? 0.7 : p.color ? 0.28 : 0;
    }
    for (let i = 0; i < spec.switches.length; i++) {
      const mat = switchMats.current[i];
      if (!mat) continue;
      const onSw = i === 0 ? rt.switchOn : rt.switch2On;
      if (onSw !== Boolean(switchWas.current[i])) {
        if (onSw) sfx.switch();
        switchWas.current[i] = onSw;
      }
      const knob = knobs.current[i];
      if (knob) knob.rotation.x += ((onSw ? -0.75 : 0.75) - knob.rotation.x) * Math.min(1, dt * 14); // Run 175 LEVERS: the arm swings over
      mat.color.set(onSw ? "#3d8a40" : "#a05038");
      mat.emissive.set(onSw ? "#3d8a40" : "#a05038");
      mat.emissiveIntensity = onSw ? 0.55 : 0.15;
    }
    const anyOpen = spec.doors.some((d) => doorOpen(rt, d));
    if (anyOpen !== open) setOpen(anyOpen);
    if (rt.hasKey !== keyed) setKeyed(rt.hasKey);
    const nextTick =
      rt.eyeSeq.length +
      rt.padSeq.length +
      rt.torchSeq.length +
      (rt.memoryI + 1) +
      (rt.switch2On ? 8 : 0) +
      (rt.hasKey2 ? 16 : 0) +
      (rt.hasBoss ? 32 : 0) +
      (rt.shortcut ? 64 : 0) +
      (rt.farOn ? 128 : 0) +
      (rt.padOn ? 256 : 0) +
      (rt.eyeOn ? 512 : 0) +
      (rt.trapDoor ? 1024 : 0);
    if (nextTick !== tick) setTick(nextTick);
  });

  const rt = puzzle.current;
  return (
    <group>
      {spec.plates.map((p, i) => (
        <group key={p.id} position={[p.x, heightAt(p.x, p.z) + 0.04, p.z]}>
          <group ref={(el) => { plateTops.current[i] = el; }}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[1.15, 24]} />
            <meshLambertMaterial
              ref={(el) => {
                plateMats.current[i] = el;
              }}
              color="#8a7a48"
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <ringGeometry args={[1.15, 1.48, 24]} />
            <meshBasicMaterial color={p.color ?? "#c9a227"} transparent opacity={0.95} />
          </mesh>
          </group>
        </group>
      ))}
      {rt.blocks.map((b, i) => (
        <group
          key={b.id}
          ref={(el) => {
            blockRefs.current[i] = el;
          }}
          position={[b.x, heightAt(b.x, b.z), b.z]}
        >
          {/* Run 175 BIG_BLOCKS: a big carved temple stone (pushBlock.tsx), not a 0.9 m box. */}
          <CarvedBlock color={b.color} />
        </group>
      ))}
      {spec.switches.map((s, i) => (
        <group key={s.id} position={[s.x, heightAt(s.x, s.z), s.z]}>
          {/* Run 175 LEVERS: a carved stone lever the sword knocks over (pushBlock.tsx LeverBody), not a red ball. */}
          <LeverBody
            gemRef={(el) => {
              switchMats.current[i] = el;
            }}
            armRef={(el) => {
              knobs.current[i] = el;
            }}
          />
        </group>
      ))}
      {spec.doors.map((d) => (
        <DungeonDoor key={d.id} d={d} open={doorOpen(rt, d)} slam={rt.trapDoor === d.id} world={worldId} />
      ))}
      {spec.keys.map((k) =>
        keyVisible(rt, k) ? (
          <KeyMesh key={k.id} x={k.x} z={k.z} boss={k.kind === "boss"} />
        ) : null,
      )}
      {spec.chests.map((ch) => (
        <TreasureChest
          key={ch.id}
          id={ch.id}
          x={ch.x}
          z={ch.z}
          open={rt.opened.has(ch.id) || chestAlreadyLooted(worldId, ch)}
          size={chestTier(ch)}
          floorY={isDungeon(worldId) ? (ch.y ?? 0) : undefined}
        />
      ))}
      {(spec.eyes ?? []).map((e, i) => (
        <EyeCrystal
          key={e.id}
          x={e.x}
          z={e.z}
          color={e.color}
          size={e.size ?? 1}
          lit={
            rt.eyeSeq.includes(i) ||
            (spec.memory && !rt.memoryReady && spec.eyeOrder && spec.eyeOrder[rt.memoryI] === i)
          }
        />
      ))}
      {(spec.pads ?? []).map((p) => (
        <NumberPad key={p.id} pad={p} active={rt.padSeq.includes(p.n) && rt.padSeq.indexOf(p.n) < rt.padSeq.length} />
      ))}
      {(spec.trials ?? []).map((t) => (
        <TrialArt key={t.id} t={t} done={trialDone(rt.opened, t)} progress={trialProgress(rt.opened, t)} />
      ))}
      {(spec.torches ?? []).map((t, i) => (
        <PuzzleTorch
          key={t.id}
          x={t.x}
          z={t.z}
          color={t.color ?? "#e07030"}
          lit={rt.torchSeq.includes(i)}
          count={(spec.torchOrder?.indexOf(i) ?? -1) + 1}
        />
      ))}
      {(spec.murals ?? []).map((m, i) => (
        <Mural
          key={`mu${i}`}
          x={m.x}
          z={m.z}
          yaw={m.yaw}
          colors={m.colors}
          dots={m.dots}
          lit={spec.memory && !rt.memoryReady && spec.eyeOrder && rt.memoryI >= 0 ? spec.eyeOrder[rt.memoryI] : undefined}
        />
      ))}
    </group>
  );
}

const DOOR_SAYS: Record<Door["need"], string> = {
  key: "Locked. A small key opens it.",
  key2: "Locked. A second small key opens it.",
  boss: "A great lock. It needs the big key.",
  plates: "Shut. Weigh down the plates in this room.",
  switch: "Shut. Hit the lever to open it.",
  switch2: "Shut. Another switch opens it.",
  shortcut: "Barred from the other side.",
  pads: "Shut. The numbered pads open it.",
  eyes: "Shut. The eyes are watching for something.",
  far: "Shut. Something far off opens it.",
  foes: "Shut. Beat the Snapjaws in this room.",
  trap: "Beat the monsters in this room to open it!",
  wing: "Sealed! Solve every rune lane through the side door to open it.",
  trial: "A rune gate. Step on its stones in the order the tablet shows.",
};

function DungeonDoor({ d, open, slam, world }: { d: Door; open: boolean; slam?: boolean; world: WorldId }) {
  // Run 129: each temple has its own door (doorStyles.tsx); the boss door keeps its gold-brown, the shortcut its iron.
  const st = doorStyle(world);
  const glassy = st.opacity !== undefined && d.need !== "boss" && d.need !== "shortcut";
  const lift = useRef(open ? 4.4 : 0);
  const was = useRef(open);
  const settled = useRef(true);
  const slab = useRef<THREE.Group>(null);
  const base = useRef<THREE.Group>(null);
  const y = heightAt(d.x, d.z);
  const yaw = d.axis === "x" ? Math.PI / 2 : 0;
  const w = d.w;
  useFrame((_, dt) => {
    if (open !== was.current) {
      if (open) {
        // Run 34: the sound fits the door. Iron shortcut gates rattle up; wooden/stone doors creak and grind.
        if (d.need === "shortcut") sfx.gate();
        else {
          sfx.creak();
          sfx.grind();
        }
        live.spark = Math.max(live.spark, 0.7);
        live.hitStop = Math.max(live.hitStop, 0.14);
      }
      was.current = open;
      settled.current = false;
    }
    const want = open ? 4.45 : 0;
    // Run 175 SLAM_DOORS: a trap door drops like a guillotine (falls, not eases), then seats with a thud and a jolt.
    if (slam && !open) lift.current = Math.max(0, lift.current - dt * (6 + 30 * (4.45 - lift.current) / 4.45));
    else lift.current += (want - lift.current) * (1 - Math.exp(-dt * 5.4));
    if (Math.abs(lift.current - want) < 0.02) {
      lift.current = want;
      // End stop: a heavy thud when it seats at the top.
      if (!settled.current && open) sfx.thud();
      if (!settled.current && slam && !open) {
        sfx.thud();
        sfx.grind();
        live.hitStop = Math.max(live.hitStop, 0.16);
        live.spark = Math.max(live.spark, 0.5);
      }
      settled.current = true;
    }
    if (slab.current) slab.current.position.y = lift.current;
    // Run 148 GATE_Y: the ground height was read once at mount; entering a temple straight from the meadow mounts the
    // doors before the temple's height field is live, so High Ridge's gates sat ~13 m up in the sky. Re-read it.
    if (base.current) base.current.position.y = heightAt(d.x, d.z);
    // Run 52: a closed door says what it is waiting for, so a lock reads at a glance (no guessing which puzzle).
    if (!open && !live.house && Math.hypot(live.x - d.x, live.z - d.z) < 2.6) live.hint = slam ? (d.need === "boss" ? "Beat Ashmaw to lift the bars!" : "Beat the monsters in this room to open it!") : DOOR_SAYS[d.need];
  });
  const wood = d.need === "boss" ? "#6a4a22" : d.need === "shortcut" ? "#3a3a42" : st.slab;
  const emblem =
    d.need === "key" || d.need === "key2"
      ? "#c9a227"
      : d.need === "boss"
        ? "#e8c040"
        : d.need === "eyes"
          ? "#e07a28"
          : d.need === "pads"
            ? "#c9a227"
            : d.need === "plates"
              ? "#c9a227"
              : "#8a7050";
  return (
    <group ref={base} position={[d.x, y, d.z]} rotation={[0, yaw, 0]}>
      <mesh position={[-(w * 0.5 + 0.24), 1.72, 0]} castShadow>
        <boxGeometry args={[0.5, 3.45, 0.78]} />
        <meshLambertMaterial color={st.post} />
      </mesh>
      <mesh position={[w * 0.5 + 0.24, 1.72, 0]} castShadow>
        <boxGeometry args={[0.5, 3.45, 0.78]} />
        <meshLambertMaterial color={st.post} />
      </mesh>
      <mesh position={[0, 3.52, 0]} castShadow>
        <boxGeometry args={[w + 1.15, 0.52, 0.88]} />
        <meshLambertMaterial color={st.lintel} />
      </mesh>
      <mesh position={[0, 3.82, 0]}>
        <boxGeometry args={[1.15, 0.28, 0.4]} />
        <meshLambertMaterial color={emblem} emissive={emblem} emissiveIntensity={0.22} />
      </mesh>
      <group ref={slab}>
        <mesh position={[0, 1.55, 0]} castShadow>
          <boxGeometry args={[Math.max(0.6, w - 0.18), 3.08, 0.3]} />
          <meshLambertMaterial color={wood} transparent={glassy} opacity={glassy ? st.opacity : 1} depthWrite={!glassy} />
        </mesh>
        <DoorFace s={st} w={w} />
        {/* Run 176 BOSS_BARS: iron portcullis on BOTH faces of the boss slab (arena look-back is from the south). */}
        {d.need === "boss"
          ? [-1, 1].map((side) => (
              <group key={side} position={[0, 0, side * 0.32]}>
                {Array.from({ length: 9 }, (_, i) => (
                  <mesh key={i} position={[-w * 0.42 + (i * w * 0.84) / 8, 1.55, 0]} castShadow>
                    <boxGeometry args={[0.2, 3.05, 0.18]} />
                    <meshLambertMaterial color="#3a3e48" emissive="#1a1c22" emissiveIntensity={0.35} />
                  </mesh>
                ))}
                {[0.45, 1.55, 2.65].map((by) => (
                  <mesh key={by} position={[0, by, 0]} castShadow>
                    <boxGeometry args={[w - 0.18, 0.2, 0.2]} />
                    <meshLambertMaterial color="#4a4e58" />
                  </mesh>
                ))}
                <mesh position={[0, 3.2, 0]} castShadow>
                  <boxGeometry args={[w - 0.06, 0.28, 0.24]} />
                  <meshLambertMaterial color="#5a5e68" />
                </mesh>
                {Array.from({ length: 9 }, (_, i) => (
                  <mesh key={`t${i}`} position={[-w * 0.42 + (i * w * 0.84) / 8, 0.08, 0]} rotation={[Math.PI, 0, 0]}>
                    <coneGeometry args={[0.09, 0.28, 5]} />
                    <meshLambertMaterial color="#2e323a" />
                  </mesh>
                ))}
              </group>
            ))
          : null}
        <mesh position={[0, 1.62, 0.17]} rotation={[0, 0, 0]}>
          <circleGeometry args={[0.26, 10]} />
          <meshLambertMaterial color={emblem} emissive={emblem} emissiveIntensity={open ? 0.12 : 0.5} />
        </mesh>
        {d.need === "key" || d.need === "key2" || d.need === "boss" ? (
          <group>
            <mesh position={[0, 1.5, 0.2]}>
              <torusGeometry args={[0.09, 0.028, 6, 10]} />
              <meshLambertMaterial color="#2a2018" />
            </mesh>
            {/* Run 52: crossed iron chains and a hanging padlock (gold and bigger on the boss door). */}
            {[-1, 1].map((sgn) => (
              <mesh key={sgn} position={[0, 1.55, 0.24]} rotation={[0, 0, sgn * 0.62]}>
                <boxGeometry args={[Math.max(0.6, w - 0.4) * 1.1, 0.07, 0.05]} />
                <meshLambertMaterial color="#3a3a40" />
              </mesh>
            ))}
            <group position={[0, 1.2, 0.3]} scale={d.need === "boss" ? [1.5, 1.5, 1.5] : [1, 1, 1]}>
              <mesh>
                <boxGeometry args={[0.3, 0.26, 0.12]} />
                <meshLambertMaterial color={d.need === "boss" ? "#d8b040" : "#7a7a84"} emissive={d.need === "boss" ? "#6a5010" : "#000000"} emissiveIntensity={0.3} />
              </mesh>
              <mesh position={[0, 0.17, 0]}>
                <torusGeometry args={[0.1, 0.03, 6, 10, Math.PI]} />
                <meshLambertMaterial color="#5a5a62" />
              </mesh>
              <mesh position={[0, -0.03, 0.065]}>
                <boxGeometry args={[0.05, 0.1, 0.01]} />
                <meshBasicMaterial color="#141210" />
              </mesh>
            </group>
          </group>
        ) : d.need === "pads" ? (
          [-0.12, 0, 0.12].map((ox) => (
            <mesh key={ox} position={[ox, 1.5, 0.2]}>
              <sphereGeometry args={[0.045, 6, 5]} />
              <meshBasicMaterial color="#efe6d4" />
            </mesh>
          ))
        ) : d.need === "eyes" ? (
          <mesh position={[0, 1.5, 0.2]}>
            <sphereGeometry args={[0.07, 6, 5]} />
            <meshBasicMaterial color="#1a1410" />
          </mesh>
        ) : null}
      </group>
    </group>
  );
}

function KeyMesh({ x, z, boss }: { x: number; z: number; boss?: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    g.current.position.y = heightAt(x, z) + 0.55 + Math.sin(clock.elapsedTime * 2.4) * 0.08;
    g.current.rotation.y = clock.elapsedTime * 1.6;
  });
  const col = boss ? "#e8c040" : "#c9a227";
  const s = boss ? 1.35 : 1;
  return (
    <group ref={g} position={[x, heightAt(x, z) + 0.55, z]} scale={[s, s, s]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.16, 0.05, 6, 10]} />
        <meshLambertMaterial color={col} emissive={col} emissiveIntensity={0.55} />
      </mesh>
      <mesh position={[0.22, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.035, 0.035, 0.28, 6]} />
        <meshLambertMaterial color={col} emissive={col} emissiveIntensity={0.4} />
      </mesh>
      {/* The bit: without teeth the key read as a ring on a rod. */}
      <mesh position={[0.32, -0.06, 0]}>
        <boxGeometry args={[0.05, 0.1, 0.035]} />
        <meshLambertMaterial color={col} emissive={col} emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0.24, -0.045, 0]}>
        <boxGeometry args={[0.04, 0.07, 0.035]} />
        <meshLambertMaterial color={col} emissive={col} emissiveIntensity={0.4} />
      </mesh>
      <pointLight color={col} intensity={2.4} distance={3.5} />
    </group>
  );
}

function EyeCrystal({ x, z, color, size, lit }: { x: number; z: number; color: string; size: number; lit?: boolean }) {
  const mat = useRef<THREE.MeshLambertMaterial>(null);
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.position.y = heightAt(x, z) + 0.95 * size + Math.sin(clock.elapsedTime * 2.2 + x) * 0.06;
    if (mat.current) mat.current.emissiveIntensity = lit ? 1.15 : 0.35 + Math.sin(clock.elapsedTime * 3 + x) * 0.12;
  });
  const s = 0.28 * size;
  return (
    <group ref={g} position={[x, heightAt(x, z) + 0.95 * size, z]}>
      <mesh rotation={[0, Math.PI / 5, 0]} castShadow>
        <octahedronGeometry args={[s, 0]} />
        <meshLambertMaterial ref={mat} color={color} emissive={color} emissiveIntensity={lit ? 1.1 : 0.4} />
      </mesh>
      <mesh position={[0, -0.55 * size, 0]}>
        <cylinderGeometry args={[0.08, 0.14, 0.5 * size, 6]} />
        <meshLambertMaterial color="#4a3a28" />
      </mesh>
      {lit ? <pointLight color={color} intensity={3.6} distance={5} /> : null}
    </group>
  );
}

function NumberPad({ pad, active }: { pad: PadSpot; active: boolean }) {
  const y = heightAt(pad.x, pad.z) + 0.05;
  const dots = dieDots(pad.n);
  return (
    <group position={[pad.x, y, pad.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.05, 16]} />
        <meshLambertMaterial color={active ? "#c9a227" : pad.color ?? "#6a8a4a"} emissive={active ? "#c9a227" : "#000"} emissiveIntensity={active ? 0.4 : 0} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.86, 1.02, 16]} />
        <meshBasicMaterial color="#efe6d4" />
      </mesh>
      {dots.map((d, i) => (
        <mesh key={i} position={[d[0], 0.08, d[1]]}>
          <sphereGeometry args={[0.11, 8, 6]} />
          <meshLambertMaterial color="#efe6d4" />
        </mesh>
      ))}
    </group>
  );
}

function dieDots(n: number): [number, number][] {
  const c = 0.38;
  const map: Record<number, [number, number][]> = {
    1: [[0, 0]],
    2: [
      [-c, -c],
      [c, c],
    ],
    3: [
      [-c, -c],
      [0, 0],
      [c, c],
    ],
    4: [
      [-c, -c],
      [c, -c],
      [-c, c],
      [c, c],
    ],
    5: [
      [-c, -c],
      [c, -c],
      [0, 0],
      [-c, c],
      [c, c],
    ],
    6: [
      [-c, -c],
      [c, -c],
      [-c, 0],
      [c, 0],
      [-c, c],
      [c, c],
    ],
    7: [
      [-c, -c],
      [c, -c],
      [-c, 0],
      [0, 0],
      [c, 0],
      [-c, c],
      [c, c],
    ],
    8: [
      [-c, -c],
      [0, -c],
      [c, -c],
      [-c, c],
      [0, c],
      [c, c],
      [-c, 0],
      [c, 0],
    ],
    9: [
      [-c, -c],
      [0, -c],
      [c, -c],
      [-c, 0],
      [0, 0],
      [c, 0],
      [-c, c],
      [0, c],
      [c, c],
    ],
  };
  return map[Math.max(1, Math.min(9, n))] ?? [[0, 0]];
}

/**
 * Run 83: an unlit bowl used to be plain brown, so the wall's colours and flame counts (Crater: yellow 1, orange 2,
 * red 3) matched nothing until you had guessed. Each bowl now wears its fire colour as a glowing rim and carries its
 * count as embers on the rim (`count`: its place in the order, the same dots the wall shows). Run 84: embers and
 * rim made bigger and brighter so the count reads from a few metres away, not only up close.
 */
function PuzzleTorch({ x, z, color, lit, count = 0 }: { x: number; z: number; color: string; lit: boolean; count?: number }) {
  const flame = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!flame.current) return;
    flame.current.visible = lit;
    if (lit) flame.current.scale.setScalar(0.8 + Math.sin(clock.elapsedTime * 10 + x) * 0.2);
  });
  return (
    <group position={[x, heightAt(x, z), z]}>
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.48, 0.4, 8]} />
        <meshLambertMaterial color="#4a3220" />
      </mesh>
      <mesh position={[0, 0.43, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.38, 0.08, 6, 16]} />
        <meshLambertMaterial color={color} emissive={color} emissiveIntensity={lit ? 1 : 0.8} />
      </mesh>
      {Array.from({ length: count }, (_, k) => {
        const a = (k / count) * Math.PI * 2 + Math.PI / 2;
        return (
          <mesh key={k} position={[Math.cos(a) * 0.22, 0.5, Math.sin(a) * 0.22]}>
            <sphereGeometry args={[0.11, 6, 5]} />
            <meshBasicMaterial color="#ffe8b0" />
          </mesh>
        );
      })}
      <mesh ref={flame} position={[0, 0.7, 0]} visible={lit}>
        <sphereGeometry args={[0.22, 8, 6]} />
        <meshLambertMaterial color={color} emissive={color} emissiveIntensity={1.3} />
      </mesh>
      {lit ? <pointLight color={color} intensity={4} distance={6} position={[0, 0.8, 0]} /> : null}
    </group>
  );
}

/** `lit` (Run 81, memory rooms): the circle for the eye now singing glows and swells, so the song reads on the plaque
 * too; its circles are the eyes left to right. */
function Mural({
  x,
  z,
  yaw,
  colors,
  dots,
  lit,
}: {
  x: number;
  z: number;
  yaw: number;
  colors: string[];
  dots?: number[];
  lit?: number;
}) {
  return (
    <group position={[x, 2.1, z]} rotation={[0, yaw, 0]}>
      <mesh castShadow>
        <boxGeometry args={[4.6, 2.6, 0.22]} />
        <meshLambertMaterial color="#6a5848" />
      </mesh>
      <mesh position={[0, 0, 0.13]}>
        <planeGeometry args={[4.2, 2.2]} />
        <meshLambertMaterial color="#3a2e24" />
      </mesh>
      {colors.map((c, i) => {
        const n = colors.length;
        const px = (i - (n - 1) * 0.5) * (n > 3 ? 0.9 : 1.15);
        const count = dots?.[i] ?? 0;
        return (
          <group key={i} position={[px, 0.1, 0.18]} scale={lit === i ? 1.3 : 1}>
            <mesh>
              <circleGeometry args={[count ? 0.42 : 0.32 + i * 0.08, 12]} />
              <meshLambertMaterial color={c} emissive={c} emissiveIntensity={lit === i ? 1.6 : lit != null ? 0.12 : 0.35} />
            </mesh>
            {count > 0
              ? Array.from({ length: Math.min(count, 9) }, (_, k) => {
                  const a = (k / Math.max(1, count)) * Math.PI * 2 - Math.PI / 2;
                  const r = count === 1 ? 0 : 0.18;
                  return (
                    <mesh key={k} position={[Math.cos(a) * r, Math.sin(a) * r, 0.02]}>
                      <sphereGeometry args={[0.045, 6, 5]} />
                      <meshBasicMaterial color="#efe6d4" />
                    </mesh>
                  );
                })
              : null}
          </group>
        );
      })}
    </group>
  );
}

/** NUM-146: a Seal Trial's rune stones (numbers painted on) and its wall tablet with the rule. */
const trialTexCache = new Map<string, THREE.CanvasTexture>();
function trialTexture(text: string, kind: "rune" | "tablet"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = kind + ":" + text;
  const hit = trialTexCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  if (kind === "rune") {
    c.width = 128;
    c.height = 128;
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = "#fff4d6";
    ctx.font = "bold 76px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 64, 68);
  } else {
    c.width = 512;
    c.height = 256;
    ctx.fillStyle = "#3a2e24";
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = "#f6e7b8";
    ctx.font = "bold 34px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const words = text.split(" ");
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      if ((cur + " " + w).trim().length > 24) {
        lines.push(cur.trim());
        cur = w;
      } else cur += " " + w;
    }
    if (cur.trim()) lines.push(cur.trim());
    lines.slice(0, 5).forEach((ln, i) => ctx.fillText(ln, 256, 128 + (i - (Math.min(lines.length, 5) - 1) / 2) * 44));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 2;
  trialTexCache.set(key, tex);
  return tex;
}

function TrialArt({ t, done, progress }: { t: import("./dungeonTrials").SealTrial; done: boolean; progress: number }) {
  const tablet = trialTexture(t.tablet.caption, "tablet");
  return (
    <group>
      {t.runes.map((r) => {
        const k = t.order.indexOf(r.n);
        const lit = done || (k >= 0 && k < progress);
        const tex = trialTexture(String(r.n), "rune");
        const y = heightAt(r.x, r.z) + 0.06;
        return (
          <group key={r.id} position={[r.x, y, r.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <circleGeometry args={[1.15, 18]} />
              <meshLambertMaterial color={lit ? "#e0b040" : "#4a6a8a"} emissive={lit ? "#c9a227" : "#1a2a3a"} emissiveIntensity={lit ? 0.5 : 0.2} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
              <ringGeometry args={[1.0, 1.15, 18]} />
              <meshBasicMaterial color="#efe6d4" />
            </mesh>
            {tex ? (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
                <planeGeometry args={[1.7, 1.7]} />
                <meshBasicMaterial map={tex} transparent depthWrite={false} />
              </mesh>
            ) : null}
          </group>
        );
      })}
      <group position={[t.tablet.x, heightAt(t.tablet.x, t.tablet.z) + 2.2, t.tablet.z]} rotation={[0, t.tablet.yaw ?? 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[5.2, 2.8, 0.24]} />
          <meshLambertMaterial color={done ? "#8a7a40" : "#6a5848"} />
        </mesh>
        {tablet ? (
          <mesh position={[0, 0, 0.14]}>
            <planeGeometry args={[4.8, 2.4]} />
            <meshBasicMaterial map={tablet} />
          </mesh>
        ) : null}
      </group>
    </group>
  );
}
