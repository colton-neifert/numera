// Run 416 ALIVE_FOLK (Payton 12/7): field folk who sit on the ground, squat, dig, sweep and tend crops; think out
// loud now and then (plain floating words, no bubble); get scared, run and shout "Help me!" when foes come; get
// knocked down (never hurt) and cower; and thank the hero with a prize after he beats their foes (folkClaim.ts).
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Humanoid, HERO_LOOK, type HumanLook } from "./actors";
import { live } from "./live";
import { heightAt } from "./field";
import { useGame } from "../store";
import { FOLK_SITES, folkDown, folkFoeId, folkPhase, type FolkSite, type FolkTool } from "./folkSites";
import { choreAt, easeVel, fleeDirMulti, nearestThreat, pickThought, rescuePhase, SCARE_R, type FolkAct } from "./folkRules";
import { npcSolidAt } from "./npcSolid";
import { folkClaimed } from "./folkClaim";
import { OverheadTalk } from "./overheadTalk";
import { setThinWords } from "./overheadWords";
import { react } from "./reactions";
import { NightWindows } from "./nightWindows";

/** Plain words drawn once to a canvas (cached per text+style), shown on a sprite that always faces the camera. */
const wordTex = new Map<string, { tex: THREE.CanvasTexture; aspect: number }>();
function wordsTexture(text: string, kind: "help" | "think" | "thanks") {
  const key = kind + "|" + text;
  const hit = wordTex.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  const px = kind === "think" ? 40 : 56;
  const font = `${kind === "think" ? "italic 600" : "900"} ${px}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 28;
  const h = Math.ceil(px * 1.5);
  c.width = w;
  c.height = h;
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = kind === "think" ? 7 : 10;
  ctx.strokeStyle = kind === "help" ? "#4a0e08" : "#2a2016";
  ctx.strokeText(text, w / 2, h / 2);
  ctx.fillStyle = kind === "help" ? "#ffd84a" : kind === "thanks" ? "#c8f0a0" : "#fff8ea";
  ctx.fillText(text, w / 2, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const out = { tex, aspect: w / h };
  wordTex.set(key, out);
  return out;
}

function FloatWords({ sprite }: { sprite: React.RefObject<THREE.Sprite | null> }) {
  const mat = useMemo(() => new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false }), []);
  return <sprite ref={sprite} material={mat} visible={false} renderOrder={20} />;
}

function setWords(sp: THREE.Sprite | null, text: string, kind: "help" | "think" | "thanks", alpha: number, y: number, bob: number) {
  if (!sp) return;
  if (!text || alpha <= 0.01) {
    sp.visible = false;
    return;
  }
  // Run 430 THIN_WORDS: thinking out loud is plain thin white words now (no thick outline); "Help me!" and
  // "Thank you!" keep their bold look so a cry for help still stands out.
  if (kind === "think") {
    sp.position.set(0, y + bob, 0);
    setThinWords(sp, text, alpha, 0.26);
    return;
  }
  const t = wordsTexture(text, kind);
  const m = sp.material as THREE.SpriteMaterial;
  if (m.map !== t.tex) {
    m.map = t.tex;
    m.needsUpdate = true;
  }
  m.opacity = alpha;
  const hgt = 0.44;
  sp.scale.set(hgt * t.aspect, hgt, 1);
  sp.position.set(0, y + bob, 0);
  sp.visible = true;
}

export function FolkTool({ tool }: { tool: FolkTool }) {
  if (tool === "hoe") {
    return (
      <group rotation={[-0.25, 0, 0]}>
        <mesh position={[0, -0.25, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.026, 1.25, 7]} />
          <meshStandardMaterial color="#8a6238" roughness={0.9} />
        </mesh>
        <mesh position={[0, -0.86, -0.07]} rotation={[0.2, 0, 0]} castShadow>
          <boxGeometry args={[0.2, 0.03, 0.16]} />
          <meshStandardMaterial color="#6e7378" metalness={0.4} roughness={0.5} />
        </mesh>
      </group>
    );
  }
  if (tool === "broom") {
    return (
      <group rotation={[-0.75, 0, 0]}>
        <mesh position={[0, -0.32, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.024, 1.3, 7]} />
          <meshStandardMaterial color="#9a7444" roughness={0.9} />
        </mesh>
        <mesh position={[0, -1.02, 0]} castShadow>
          <coneGeometry args={[0.15, 0.34, 9, 1, true]} />
          <meshStandardMaterial color="#d8b860" roughness={1} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }
  if (tool === "basket") {
    return (
      <group position={[0.16, -0.06, -0.12]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.2, 0.15, 0.2, 10, 1, true]} />
          <meshStandardMaterial color="#b08648" roughness={1} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.06, 0]}>
          <sphereGeometry args={[0.14, 8, 6]} />
          <meshStandardMaterial color="#d04a30" roughness={0.8} />
        </mesh>
      </group>
    );
  }
  return null;
}

export function toolFor(a: FolkAct): FolkTool {
  return a === "dig" ? "hoe" : a === "sweep" ? "broom" : a === "carry" ? "basket" : null;
}

function lookOf(s: FolkSite): HumanLook {
  return { ...HERO_LOOK, ...s.look, eyeShape: "round", nose: "button", mouth: "smile", hairStyle: s.look.hairStyle ?? (s.look.longHair ? "bun" : "short") } as HumanLook;
}

/** Run 416: a test/dev nudge that makes a villager think out loud on the next frame. */
const folkNudge: Record<string, 1> = {};

function FolkPerson({ site, seed }: { site: FolkSite; seed: number }) {
  const root = useRef<THREE.Group>(null);
  const sprite = useRef<THREE.Sprite>(null);
  const pos = useRef({ x: site.x, z: site.z });
  const yaw = useRef(site.yaw);
  const shown = useRef(site.yaw);
  const gait = useRef(false);
  const scare = useRef(false);
  const wave = useRef(false);
  const activity = useRef<string | null>("idle");
  const toolRef = useRef<FolkTool>(null);
  const toolG = useRef<THREE.Group>(null);
  const toolKids = useRef<Record<string, THREE.Group | null>>({});
  const think = useRef({ next: 6 + seed * 5, left: 0, line: "" });
  const cower = useRef(0);
  // Run 430 SMOOTH_FLEE: eased run velocity, how long they stay scared after the foe is gone, and a short catch-breath.
  const vel = useRef({ x: 0, z: 0 });
  const fright = useRef(0);
  const breath = useRef(0);
  // Run 430 REACTIONS: sword swings, bombs and arrows near a field villager (never hurts them).
  const seenBlast = useRef<object | null>(null);
  const flinch = useRef({ x: 0, z: 0, t: 0 });
  const moodHold = useRef(0);
  const look = useMemo(() => lookOf(site), [site]);
  const handTool = useMemo(
    () => (
      <group ref={toolG}>
        {(["hoe", "broom", "basket"] as const).map((t) => (
          <group key={t} ref={(el) => void (toolKids.current[t] = el)} visible={false}>
            <FolkTool tool={t} />
          </group>
        ))}
      </group>
    ),
    [],
  );
  useFrame((_, dt0) => {
    if (!root.current) return;
    const dt = Math.min(dt0, 0.1);
    const far = Math.hypot(live.x - pos.current.x, live.z - pos.current.z);
    root.current.visible = far < 90 && !live.house;
    if (far > 90 || live.house) return;
    const id = site.id;
    const talking = live.talking && live.talkNpc === id;
    // Threats: this site's foes (by id) plus any live Field foe that wanders close.
    const foes: { x: number; z: number }[] = [];
    let alive = 0;
    const dead = useGame.getState().defeated.meadow ?? [];
    site.foes.forEach((_, i) => {
      const fid = folkFoeId(site, i);
      if (!dead.includes(fid)) alive += 1;
    });
    for (const fid in live.foeTrack) {
      if ((live.foeHp[fid] ?? 1) <= 0 || dead.includes(fid)) continue;
      foes.push(live.foeTrack[fid]!);
    }
    const threat = nearestThreat(pos.current.x, pos.current.z, foes, SCARE_R);
    const claimed = folkClaimed(id);
    const prev = folkPhase[id] ?? "calm";
    folkPhase[id] = !site.gift ? (claimed ? "thanked" : "calm") : rescuePhase(prev, alive, Boolean(threat), claimed);
    const ph = folkPhase[id]!;
    folkDown[id] = Math.max(0, (folkDown[id] ?? 0) - dt);
    let act: FolkAct = "idle";
    gait.current = false;
    scare.current = false;
    wave.current = false;
    let words = "";
    let kind: "help" | "think" | "thanks" = "think";
    if (talking) {
      yaw.current = Math.atan2(-(live.x - pos.current.x), -(live.z - pos.current.z));
    } else if (folkDown[id]! > 0) {
      act = "down";
      cower.current = 1.1;
      words = "Help me!";
      kind = "help";
      live.npcMood[id] = "scared";
    } else if (threat || fright.current > 0) {
      // Run 430 SMOOTH_FLEE: once scared they keep running ~1.2 s after the last foe is out of range (no flicker on
      // the edge), steer away from every close foe at once, and turn/accelerate smoothly.
      if (threat) fright.current = 1.2;
      else fright.current -= dt;
      if (fright.current <= 0) breath.current = 1.4;
      words = "Help me!";
      kind = "help";
      live.npcMood[id] = "scared";
      if (cower.current > 0) {
        cower.current -= dt;
        act = "cower";
        easeVel(vel.current, 0, 0, 10, dt);
      } else {
        const dir = fleeDirMulti(pos.current.x, pos.current.z, foes, site) ?? { x: vel.current.x, z: vel.current.z };
        const dl = Math.hypot(dir.x, dir.z) || 1;
        const sp = 4.2;
        easeVel(vel.current, (dir.x / dl) * sp, (dir.z / dl) * sp, 5, dt);
        pos.current.x += vel.current.x * dt;
        pos.current.z += vel.current.z * dt;
        if (Math.hypot(vel.current.x, vel.current.z) > 0.4) yaw.current = Math.atan2(-vel.current.x, -vel.current.z);
        gait.current = true;
        scare.current = true;
      }
    } else if (ph === "saved") {
      live.npcMood[id] = "happy";
      yaw.current = Math.atan2(-(live.x - pos.current.x), -(live.z - pos.current.z));
      wave.current = far < 14;
      words = far < 16 ? "Thank you!" : "";
      kind = "thanks";
    } else if (breath.current > 0) {
      // Catch their breath for a moment (still a bit scared) before walking back to work.
      breath.current -= dt;
      easeVel(vel.current, 0, 0, 8, dt);
      pos.current.x += vel.current.x * dt;
      pos.current.z += vel.current.z * dt;
      scare.current = breath.current > 0.7;
    } else {
      cower.current = 0;
      vel.current.x = vel.current.z = 0;
      if (live.npcMood[id] === "scared") live.npcMood[id] = "happy";
      // Calm: walk back to the work spot, then do the chore of the moment.
      const hx = site.x - pos.current.x;
      const hz = site.z - pos.current.z;
      const hd = Math.hypot(hx, hz);
      if (hd > 0.6) {
        const sp = 1.6;
        pos.current.x += (hx / hd) * Math.min(hd, sp * dt);
        pos.current.z += (hz / hd) * Math.min(hd, sp * dt);
        yaw.current = Math.atan2(-hx, -hz);
        gait.current = true;
      } else {
        act = choreAt(site.chores, live.playT, seed);
        yaw.current = site.yaw;
      }
      // Now and then they think out loud (plain words over the head), only when the hero is near.
      const th = think.current;
      if (folkNudge[site.id]) { delete folkNudge[site.id]; th.left = 0; th.next = 0; } // dev/test hook: think now
      if (th.left > 0) th.left -= dt;
      else if ((th.next -= dt) <= 0 && far < 20) {
        th.line = pickThought(site.thoughts, site.doing, act, Math.random(), Math.random());
        th.left = 4.5;
        th.next = 14 + Math.random() * 12;
      }
      if (th.left > 0 && !gait.current) {
        words = th.line;
        kind = "think";
      }
    }
    // Run 430 REACTIONS (Payton): swings, bombs and arrows near field folk: flinch back + face + thin overhead words.
    {
      const px = pos.current.x, pz = pos.current.z;
      let rk: "slash" | "boom" | "arrow" | null = null;
      let fx = live.x, fz = live.z;
      if (live.slash && Math.hypot(live.slash.x - px, live.slash.z - pz) < (live.slash.r ?? 1.9) + 0.4) rk = "slash";
      else if (live.blast && live.blast !== seenBlast.current && Math.hypot(live.blast.x - px, live.blast.z - pz) < 9) {
        seenBlast.current = live.blast;
        rk = "boom";
        fx = live.blast.x;
        fz = live.blast.z;
      } else {
        for (const a of live.arrows) {
          if (Math.hypot(a.x - px, a.z - pz) < 1.3) {
            rk = "arrow";
            fx = a.x - a.vx;
            fz = a.z - a.vz;
            break;
          }
        }
      }
      if (rk) {
        const r = react(id, rk, live.playT, false);
        if (r) {
          live.npcMood[id] = r.mood === "mad" ? "mad" : r.mood === "scared" ? "scared" : "surprised";
          moodHold.current = 2.2;
          const ax = px - fx, az = pz - fz, al = Math.hypot(ax, az) || 1;
          flinch.current = { x: ax / al, z: az / al, t: rk === "boom" ? 0.5 : 0.32 };
          if (!gait.current) yaw.current = Math.atan2(-(fx - px), -(fz - pz));
        }
      }
      if (flinch.current.t > 0) {
        const k = Math.min(flinch.current.t, dt);
        flinch.current.t -= dt;
        pos.current.x += flinch.current.x * 2.2 * k;
        pos.current.z += flinch.current.z * 2.2 * k;
      }
      if (moodHold.current > 0) {
        moodHold.current -= dt;
        if (moodHold.current <= 0 && !threat && ["surprised", "mad", "scared"].includes(live.npcMood[id] ?? "")) delete live.npcMood[id];
      }
    }
    activity.current = act;
    const tool = toolFor(act);
    if (tool !== toolRef.current) {
      toolRef.current = tool;
      for (const k in toolKids.current) if (toolKids.current[k]) toolKids.current[k]!.visible = k === tool;
    }
    // Run 430: never run into houses, trees or fences (eased push-out, no snapping).
    const solid = npcSolidAt(pos.current.x, pos.current.z);
    if (solid) {
      const sx = solid.x - pos.current.x, sz = solid.z - pos.current.z;
      const sd = Math.hypot(sx, sz), cap = Math.max(0.05, 4 * dt);
      const k = sd > cap ? cap / sd : 1;
      pos.current.x += sx * k;
      pos.current.z += sz * k;
    }
    let dy = yaw.current - shown.current;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const rate = (gait.current ? 9 : 4) * dt;
    shown.current += Math.max(-rate, Math.min(rate, dy));
    root.current.position.set(pos.current.x, heightAt(pos.current.x, pos.current.z), pos.current.z);
    root.current.rotation.y = shown.current;
    live.npcPos[id] = { x: pos.current.x, z: pos.current.z, yaw: shown.current };
    // Words: fade with distance, think lines fade in/out; "Help me!" bobs.
    const th = think.current;
    const fade = kind === "think" ? Math.min(1, th.left / 0.5, (4.5 - th.left) / 0.4) : 1;
    const dist = Math.max(0, Math.min(1, (34 - far) / 8));
    const bob = kind === "help" ? Math.abs(Math.sin(live.playT * 7)) * 0.08 : 0;
    setWords(sprite.current, words, kind, fade * dist, act === "down" || act === "cower" || act === "sitGround" ? 1.5 : 2.15, bob);
  });
  return (
    <group ref={root} name={`folk-${site.id}`} userData={{ noCamHit: true, noCamFade: true }}> {/* Run 452: no camera fade on villagers */}
      <Humanoid look={look} moodId={site.id} gait={gait} scare={scare} wave={wave} activity={activity} handTool={handTool} />
      <FloatWords sprite={sprite} />
    </group>
  );
}

/** Run 416: a small worked patch at each folk spot (tilled rows with sprouts, or a woodpile), merged-cheap meshes. */
function FolkPatch({ site }: { site: FolkSite }) {
  const garden = site.chores.includes("dig") || site.chores.includes("tend");
  const fx = -Math.sin(site.yaw), fz = -Math.cos(site.yaw);
  const cx = site.x + fx * 1.6, cz = site.z + fz * 1.6;
  if (!garden) {
    return (
      <group position={[cx, heightAt(cx, cz), cz]} rotation={[0, site.yaw, 0]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[(i % 3) * 0.34 - 0.34, 0.16 + Math.floor(i / 3) * 0.3, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.15, 0.15, 1.3, 8]} />
            <meshStandardMaterial color={i % 2 ? "#8a6034" : "#9a6e3e"} roughness={0.95} />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <group position={[cx, heightAt(cx, cz) + 0.02, cz]} rotation={[0, site.yaw, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.2, 2.4]} />
        <meshStandardMaterial color="#6a4a2c" roughness={1} />
      </mesh>
      {[-0.8, 0, 0.8].map((rz) => (
        <group key={rz}>
          <mesh position={[0, 0.05, rz]} receiveShadow>
            <boxGeometry args={[2.9, 0.1, 0.34]} />
            <meshStandardMaterial color="#5a3c22" roughness={1} />
          </mesh>
          {[-1.1, -0.55, 0, 0.55, 1.1].map((rx, k) => (
            <mesh key={rx} position={[rx, 0.2, rz]} scale={0.7 + ((k * 7 + rz * 5) % 3) * 0.2} castShadow>
              <coneGeometry args={[0.13, 0.32, 5]} />
              <meshStandardMaterial color={k % 2 ? "#5c9a34" : "#6aaa3a"} roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

export function FolkLife() {
  if (import.meta.env.DEV && typeof window !== "undefined") (window as unknown as { __folk?: unknown }).__folk = { phase: folkPhase, down: folkDown, nudge: folkNudge };
  return (
    <group>
      <OverheadTalk />
      <NightWindows />
      {FOLK_SITES.map((s, i) => (
        <group key={s.id}>
          <FolkPerson site={s} seed={i} />
          <FolkPatch site={s} />
        </group>
      ))}
    </group>
  );
}
