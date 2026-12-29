import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../../store";
import { sfx } from "../../audio";
import { enemyVoice, foeDeathBoom } from "../../enemyVoices";
import { gentleHurt } from "../../relics";
import { live } from "../live";
import { splitCoop } from "../splitCoop";
import { p2SlashHits } from "../splitCoopRules";
import { ShadowClone, shadowEyeMaterial, spawnShadowCloud, shadowFallU, SHADOW_FALL_S } from "../shadowCloneLook";
import { fieldHeight } from "../field";
import { useDisposable } from "../useDisposable";
import { backLeg, eyeballGeo, frill, frontLeg, horn, hopperBody, iceShard, leafCap, lidGeo, mouthGeo, pupilGeo, spineSpike, tongueGeo } from "./hopperGeo";
import {
  FOE_HIT_R,
  FOE_RESPAWN_FAR,
  FOE_TOUCH_R,
  REGION_FOES,
  REGION_FOES_ON,
  TONGUE_COOL,
  TONGUE_FLICK,
  TONGUE_MAX,
  foeStart,
  foeStep,
  hopY,
  tongueReach,
  type FoeKind,
  type FoeSpot,
  type FoeState,
} from "./regionFoeRules";
import { hopperDrop, type LootKind } from "../../loot";

const HURT = 2; // one heart
const NAMES: Record<FoeKind, string> = { ember: "Cinder Hopper", frost: "Frost Hopper", marsh: "Bog Hopper", dunes: "Dune Hopper", pine: "Bark Hopper" };
/** Run 335 HOPPER_LOOK: back / belly / spot colours per place (habitat camouflage), legs share the back colour. */
const PAL: Record<FoeKind, { back: string; belly: string; spot?: string; prop: string }> = {
  ember: { back: "#2c2522", belly: "#4a3a30", prop: "#3a2c24" },
  frost: { back: "#a9cbe0", belly: "#eef6fb", spot: "#7fa8c8", prop: "#dff3ff" },
  marsh: { back: "#4c6b34", belly: "#b8c07a", spot: "#2f4a22", prop: "#6f9a3c" },
  dunes: { back: "#c49a62", belly: "#ecd6a8", spot: "#9a6e3e", prop: "#d0744a" },
  pine: { back: "#6a4a30", belly: "#b08a5a", spot: "#4a321e", prop: "#3e2a1a" },
};

type Geos = {
  body: Record<FoeKind, THREE.BufferGeometry>;
  backL: THREE.BufferGeometry;
  backR: THREE.BufferGeometry;
  frontL: THREE.BufferGeometry;
  frontR: THREE.BufferGeometry;
  mouth: THREE.BufferGeometry;
  lid: THREE.BufferGeometry;
  eye: THREE.BufferGeometry;
  pupil: THREE.BufferGeometry;
  hornL: THREE.BufferGeometry;
  hornR: THREE.BufferGeometry;
  spike: THREE.BufferGeometry;
  shard: THREE.BufferGeometry;
  leaf: THREE.BufferGeometry;
  frill: THREE.BufferGeometry;
  tongue: THREE.BufferGeometry;
};

function makeGeos(): Geos {
  const body = {} as Record<FoeKind, THREE.BufferGeometry>;
  for (const k of Object.keys(PAL) as FoeKind[]) body[k] = hopperBody({ back: PAL[k].back, belly: PAL[k].belly, spot: PAL[k].spot, cracks: k === "ember" });
  const pupil = pupilGeo();
  return {
    body,
    backL: backLeg(-1),
    backR: backLeg(1),
    frontL: frontLeg(-1),
    frontR: frontLeg(1),
    mouth: mouthGeo(),
    lid: lidGeo(),
    eye: eyeballGeo(),
    pupil,
    hornL: horn(-1),
    hornR: horn(1),
    spike: spineSpike(),
    shard: iceShard(0.2),
    leaf: leafCap(),
    frill: frill(),
    tongue: tongueGeo(),
  };
}

const UP = new THREE.Vector3(0, 1, 0);
function Eye({ s, geos, mats }: { s: number; geos: Geos; mats: Record<string, THREE.Material> }) {
  const c = new THREE.Vector3(s * 0.115, 0.585, 0.33);
  const dir = new THREE.Vector3(s * 0.4, 0.12, 1).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir);
  const p = c.clone().addScaledVector(dir, 0.062);
  const hl = c.clone().addScaledVector(new THREE.Vector3(s * 0.2, 0.75, 0.75).normalize(), 0.066);
  return (
    <>
      <mesh geometry={geos.lid} material={mats.skin} position={[s * 0.11, 0.55, 0.31]} rotation={[0.25, 0, -s * 0.25]} />
      <mesh geometry={geos.eye} material={shadowEyeMaterial()} position={c.toArray()} userData={{ num155Eye: true }} />
      <mesh geometry={geos.pupil} material={mats.pupil} position={p.toArray()} quaternion={q} visible={false} />
      <mesh geometry={geos.eye} material={mats.shine} position={hl.toArray()} scale={0.16} />
    </>
  );
}

function Prop({ kind, geos, mat }: { kind: FoeKind; geos: Geos; mat: THREE.Material }) {
  if (kind === "ember")
    return (
      <>
        <mesh geometry={geos.hornL} material={mat} position={[-0.09, 0.6, 0.24]} />
        <mesh geometry={geos.hornR} material={mat} position={[0.09, 0.6, 0.24]} />
      </>
    );
  if (kind === "marsh") return <mesh geometry={geos.leaf} material={mat} position={[0, 0.615, 0.24]} rotation={[0.12, 0.6, 0.08]} />;
  if (kind === "dunes") return <mesh geometry={geos.frill} material={mat} position={[0, 0.47, 0.16]} rotation={[-0.25, 0, 0]} />;
  if (kind === "frost")
    return (
      <>
        {[[0.0, 0.6, 0.12, -0.2, 1], [0, 0.585, -0.02, -0.4, 0.8], [0, 0.55, -0.16, -0.6, 0.65]].map(([x, y, z, rx, sc], i) => (
          <mesh key={i} geometry={geos.shard} material={mat} position={[x!, y!, z!]} rotation={[rx!, 0, 0]} scale={sc!} />
        ))}
      </>
    );
  return (
    <>
      {[0.12, 0.0, -0.12, -0.24].map((z, i) => (
        <mesh key={i} geometry={geos.spike} material={mat} position={[0, 0.56 - Math.abs(z + 0.05) * 0.35, z]} rotation={[-0.2, 0, 0]} />
      ))}
    </>
  );
}

function Hopper({ spot, st, geos }: { spot: FoeSpot; st: FoeState; geos: Geos }) {
  const g = useRef<THREE.Group>(null);
  const bl = useRef<THREE.Group>(null);
  const br = useRef<THREE.Group>(null);
  const fl = useRef<THREE.Group>(null);
  const fr = useRef<THREE.Group>(null);
  const tg = useRef<THREE.Group>(null);
  const pal = PAL[spot.kind];
  const mats = useDisposable(
    () => ({
      body: new THREE.MeshLambertMaterial({ vertexColors: true }),
      skin: new THREE.MeshLambertMaterial({ color: pal.back }),
      prop: new THREE.MeshLambertMaterial({ color: pal.prop, emissive: spot.kind === "frost" ? "#3a5a70" : "#000000" }),
      eye: new THREE.MeshLambertMaterial({ color: spot.kind === "ember" ? "#ffd27a" : "#fffaf0", emissive: spot.kind === "ember" ? "#ff8a20" : "#000000", emissiveIntensity: 0.6 }),
      pupil: new THREE.MeshBasicMaterial({ color: "#140e0a" }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      mouth: new THREE.MeshBasicMaterial({ color: "#2a1410" }),
      tongue: new THREE.MeshLambertMaterial({ color: "#d06070" }),
      cracks: new THREE.ShaderMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        vertexShader: "varying vec3 vC; void main(){ vC=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: "varying vec3 vC; void main(){ if(vC.r<0.45) discard; gl_FragColor=vec4(1.0,0.45,0.1,1.0); }",
      }),
    }),
    [spot.kind],
  );
  useFrame(() => {
    const o = g.current;
    if (!o) return;
    const near = Math.hypot(live.x - st.x, live.z - st.z) < 90;
    const falling = !st.alive && st.dieT !== undefined && st.dieT < SHADOW_FALL_S;
    o.visible = (st.alive || falling) && near;
    if (!o.visible) return;
    const y = fieldHeight(st.x, st.z);
    const h = hopY(st.hop);
    o.position.set(st.x, y + h, st.z);
    o.rotation.y = st.yaw;
    o.rotation.z = falling ? shadowFallU(st.dieT ?? 0) * (Math.PI * 0.5) : 0;
    // Hop: back legs kick out behind, front legs reach forward, the body tips nose-up on the way up.
    const ext = Math.min(1, h / 0.35);
    o.rotation.x = -ext * 0.28;
    if (bl.current) bl.current.rotation.x = -ext * 1.1;
    if (br.current) br.current.rotation.x = -ext * 1.1;
    if (fl.current) fl.current.rotation.x = ext * 0.7;
    if (fr.current) fr.current.rotation.x = ext * 0.7;
    const sq = h > 0.02 ? 1.04 : 0.97;
    o.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    if (tg.current) {
      const len = tongueReach(st.tongue);
      tg.current.visible = len > 0.04;
      const k = Math.max(0.04, len / 1.15);
      tg.current.scale.set(1, 1, k);
    }
  });
  return (
    <group ref={g}>
    <ShadowClone seed={spot.x * 0.37 + spot.z * 0.11} hideSmile>
      {/* Squat stance: body sits low, legs are short and sturdy (scaled in y). */}
      <group position={[0, -0.05, 0]}>
        <mesh geometry={geos.body[spot.kind]} material={mats.body} />
        {spot.kind === "ember" ? <mesh geometry={geos.body.ember} material={mats.cracks} scale={1.01} visible={false} /> : null}
        <Eye s={-1} geos={geos} mats={mats} />
        <Eye s={1} geos={geos} mats={mats} />
        <mesh geometry={geos.mouth} material={mats.mouth} userData={{ num155Smile: true }} visible={false} />
        <mesh geometry={geos.eye} material={mats.mouth} position={[-0.04, 0.47, 0.485]} scale={0.12} />
        <mesh geometry={geos.eye} material={mats.mouth} position={[0.04, 0.47, 0.485]} scale={0.12} />
        <group ref={tg} position={[0, 0.44, 0.46]} visible={false}>
          <mesh geometry={geos.tongue} material={mats.tongue} />
        </group>
        <Prop kind={spot.kind} geos={geos} mat={mats.prop} />
      </group>
      <group ref={bl} position={[-0.2, 0.25, -0.16]} scale={[1, 0.86, 1]}>
        <mesh geometry={geos.backL} material={mats.skin} />
      </group>
      <group ref={br} position={[0.2, 0.25, -0.16]} scale={[1, 0.86, 1]}>
        <mesh geometry={geos.backR} material={mats.skin} />
      </group>
      <group ref={fl} position={[-0.17, 0.22, 0.17]} scale={[1, 0.82, 1]}>
        <mesh geometry={geos.frontL} material={mats.skin} />
      </group>
      <group ref={fr} position={[0.17, 0.22, 0.17]} scale={[1, 0.82, 1]}>
        <mesh geometry={geos.frontR} material={mats.skin} />
      </group>
    </ShadowClone>
    </group>
  );
}

function enemiesForcedOff() {
  try {
    const q = new URLSearchParams(window.location.search).get("enemies");
    return q === "0" || q === "off";
  } catch {
    return false;
  }
}

export const regionFoeStats = { defeated: 0, stings: 0 };

/** Run 330 REGION_FOES: the island places' hopping critters (rules in regionFoeRules.ts). */
export function RegionFoes() {
  const on = useMemo(() => REGION_FOES_ON && !enemiesForcedOff(), []);
  const states = useMemo(() => REGION_FOES.map(foeStart), []);
  const geos = useDisposable<Geos>(() => makeGeos(), []);
  const cool = useRef(0);
  const told = useRef(new Set<FoeKind>());
  /** NUM-165 stage 3A: hoppers that already gave their notice sound (cleared when the hero is far). */
  const noticed = useRef(new Set<number>());
  const pending = useRef<{ t: number; kind: LootKind; x: number; y: number; z: number }[]>([]);
  useEffect(() => {
    (window as unknown as { __regionFoes?: unknown }).__regionFoes = { states, stats: regionFoeStats };
  }, [states]);
  useFrame((_, raw) => {
    if (!on) return;
    const dt = Math.min(0.05, raw);
    cool.current = Math.max(0, cool.current - dt);
    const wait = pending.current;
    for (let i = wait.length - 1; i >= 0; i--) {
      wait[i]!.t -= dt;
      if (wait[i]!.t <= 0) {
        const d = wait[i]!;
        live.drops.push({ id: `loot-${d.x.toFixed(1)}-${d.z.toFixed(1)}-${Math.random().toString(36).slice(2, 7)}`, kind: d.kind, x: d.x, y: d.y, z: d.z, n: 1 });
        wait.splice(i, 1);
      }
    }
    if (live.house) return;
    REGION_FOES.forEach((spot, i) => {
      const st = states[i]!;
      const far = Math.hypot(live.x - spot.x, live.z - spot.z);
      if (!st.alive) {
        // Run 342: drop the aim-ray track so the crosshair does not stay red on an empty spot.
        delete live.foeTrack[`hopper-${i}`];
        live.foeHp[`hopper-${i}`] = 0;
        if (st.dieT !== undefined) {
          st.dieT += dt;
          if (st.dieT >= SHADOW_FALL_S && !st.clouded) {
            st.clouded = true;
            spawnShadowCloud(st.x, fieldHeight(st.x, st.z) + 0.6, st.z, 0.8); // NUM-165 stage 3B: centred on the body, not the ground
            // NUM-165 stage 3A: the hopper's own death voice plus the recorded boom (no synthesized rumble)
            enemyVoice("hop" + spot.kind, "death", st.x, st.z, "hopper-" + i, 1, 0.9);
            try { foeDeathBoom(st.x, st.z); } catch { /* ignore */ }
          }
          if (st.dieT > SHADOW_FALL_S + 1.2) st.dieT = undefined;
        }
        if (far > FOE_RESPAWN_FAR) Object.assign(st, foeStart(spot), { dieT: undefined, clouded: false });
        return;
      }
      // So the four-line crosshair turns red and arrows aim at hoppers (same track the camera ray already reads).
      live.foeTrack[`hopper-${i}`] = { x: st.x, z: st.z };
      live.foeHp[`hopper-${i}`] = 1;
      const d = Math.hypot(live.x - st.x, live.z - st.z);
      // Hits must run even when the hopper is far from its home (the aim ray still sees it).
      let hit = live.swinging && live.swingU > 0.28 && live.swingU < 0.75 && d < FOE_HIT_R;
      // NUM-45 Run 546: Player 2's sword (split screen only; p2Slash is always null in 1-player).
      if (!hit && splitCoop.p2Slash && p2SlashHits(splitCoop.p2Slash, `hopper-${i}`, st.x, st.z, 0.45, live.playT, splitCoop.p2FoeHitT)) {
        hit = true;
        splitCoop.p2Hits += 1;
      }
      if (!hit) {
        const y = fieldHeight(st.x, st.z);
        // Same height as the aim-ray foe box (3.4 m): a red crosshair must mean the arrow can actually connect.
        for (const a of live.arrows) if (Math.hypot(a.x - st.x, a.z - st.z) < 0.9 && a.y < y + 3.4) hit = true;
      }
      // WorldCanvas arrow substeps stamp foeHitT so a fast shot cannot tunnel past this frame check.
      if (!hit && live.playT - (live.foeHitT[`hopper-${i}`] ?? -99) < 0.5) hit = true;
      if (hit) {
        st.alive = false;
        st.tongue = 0;
        regionFoeStats.defeated++;
        enemyVoice("hop" + spot.kind, "hurt", st.x, st.z, "hopper-" + i, 1, 0.7);
        const y = fieldHeight(st.x, st.z);
        st.dieT = 0;
        st.clouded = false;
        pending.current.push({ t: 0.22, kind: hopperDrop(spot.kind, Math.random()), x: st.x, y: y + 0.2, z: st.z });
        return;
      }
      if (far > 110) return;
      foeStep(st, spot, live.x, live.z, dt, Math.random);
      // NUM-165 stage 3A: the first time a hopper notices the hero it gives its own notice sound.
      if (d < 12 && !noticed.current.has(i)) {
        noticed.current.add(i);
        enemyVoice("hop" + spot.kind, "notice", st.x, st.z, "hopper-" + i);
      } else if (d > 24) noticed.current.delete(i);
      if (d < 12 && !told.current.has(spot.kind)) {
        told.current.add(spot.kind);
        live.hint = `${NAMES[spot.kind]}! One sword cut beats it.`;
      }
      if (st.tongue > 0) {
        st.tongue += dt;
        if (st.tongue >= TONGUE_FLICK) st.tongue = 0;
        const reach = tongueReach(st.tongue);
        if (reach > 0.35 && d < reach + 0.35 && cool.current <= 0 && live.heroFlash < 0.2) {
          cool.current = 1.1;
          regionFoeStats.stings++;
          const gs = useGame.getState();
          const hp = gentleHurt(gs.hp, HURT);
          if (hp !== gs.hp) {
            useGame.setState({ hp });
            live.heroFlash = 0.75;
            sfx.ouch();
            const nx = (live.x - st.x) / (d || 1);
            const nz = (live.z - st.z) / (d || 1);
            live.knock = { vx: nx * 6.5, vz: nz * 6.5, t: 0.28 };
          }
        }
      } else {
        st.tongueCool = Math.max(0, (st.tongueCool ?? 0) - dt);
        if (d < TONGUE_MAX + 0.55 && st.tongueCool <= 0 && far < 90) {
          st.tongue = 0.001;
          st.tongueCool = TONGUE_COOL;
          enemyVoice("hop" + spot.kind, "attack", st.x, st.z, "hopper-" + i);
        }
      }
      if (d < FOE_TOUCH_R && cool.current <= 0 && live.heroFlash < 0.2) {
        cool.current = 1.1;
        regionFoeStats.stings++;
        const gs = useGame.getState();
        const hp = gentleHurt(gs.hp, HURT);
        if (hp !== gs.hp) {
          useGame.setState({ hp });
          live.heroFlash = 0.75;
          sfx.ouch();
        }
      }
    });
  });
  if (!on) return null;
  return (
    <group name="region-foes" userData={{ noCull: true }}>
      {REGION_FOES.map((s, i) => (
        <Hopper key={i} spot={s} st={states[i]!} geos={geos} />
      ))}
    </group>
  );
}
