import { ForgeCinema } from "../intro/ForgeCinema";
import { useEffect, useMemo } from "react";
import { Canvas, useFrame, useThree, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { HERO_LOOK, Humanoid, N64Hero, type HumanLook } from "../world3d/actors";
import { N64Foe } from "../world3d/n64";
import { DadBattle } from "../intro/DadBattle";
import { live } from "../world3d/live";
import { getStoryEnv } from "../world3d/mats";
import { atmo } from "../world3d/lush/atmo";
import { LushSky } from "../world3d/lush/sky";
import { LushTree, LushTreeClock } from "../world3d/lush/trees";
import { HeroSword, FireSword, IceSword, ThrowKnife, HeroShield, HeroBomb, HeroBoom, HeroSling, HeroPole } from "../world3d/heroes";
import { RupeeMesh } from "../world3d/actors";
import { GetItemAloft } from "../world3d/getItemAloft";
import { LushGem } from "../world3d/lush/gems";
import { TreasureChest } from "../world3d/secrets";
import { sampleH } from "../world3d/lush/grid";
import { NPCS } from "../dialogue";
import { heroLab } from "../world3d/hairLocks";
import { browLab } from "../world3d/lush/face";
import { HeroProposal } from "../world3d/people/heroProposal";
import { useGame } from "../store";
import { FolkTool, toolFor } from "../world3d/folkLife";
import type { FolkAct } from "../world3d/folkRules";
// Run 147z17: ?brow=mad|sad|... forces the hero brow expression (QA of each brow shape).
if (typeof window !== "undefined") browLab.kind = new URLSearchParams(window.location.search).get("brow") ?? "";

/**
 * Character lab: the cast lined up on a patch of turf, lit exactly like the meadow at golden hour.
 * Light to render, so faces and outfits can be tuned without booting the whole world.
 */

const SUN = new THREE.Vector3(-0.52, 0.34, 0.78).normalize();


/** Run 177 HERO_FID: concept image on a paper card beside the hero (&ref=1 or &refUrl=...). */
function HeroRefPlane() {
  const q = useMemo(() => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search), []);
  // Run 333: QA hook for the outfit shots (?outfit=fire, or window.__labGame.setState({ heroOutfit: "fire" }) between frames).
  useEffect(() => {
    (window as unknown as { __labGame?: typeof useGame }).__labGame = useGame;
    const o = q.get("outfit");
    if (o) useGame.setState(o.startsWith("suit-") ? { heroOutfit: "", wearSuit: o.slice(5) as "water" | "heat" } : { heroOutfit: o as never, wearSuit: "" });
  }, [q]);
  const url = q.get("refUrl") || (q.get("ref") ? "/screenshots/run177/hero-fid/concept.png" : "");
  if (!url) return null;
  return <HeroRefCard url={url} x={Number(q.get("refX") ?? -1.55)} s={Number(q.get("refScale") ?? 1.55)} />;
}
function HeroRefCard({ url, x, s }: { url: string; x: number; s: number }) {
  const tex = useLoader(THREE.TextureLoader, url);
  tex.colorSpace = THREE.SRGBColorSpace;
  const aspect = (tex.image?.width || 598) / (tex.image?.height || 872);
  const h = s, w = s * aspect;
  return (
    <mesh position={[x, h * 0.5, 0]} receiveShadow={false} castShadow={false}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}

function Light() {
  const { scene } = useThree();
  useEffect(() => {
    atmo.sunDir.copy(SUN);
    atmo.sunColor.set("#ffc58a");
    atmo.sunI = 1;
    atmo.dusk = 0;
    atmo.horizon.set("#f1d3a2");
    atmo.zenith.set("#7fa3c4");
    (window as unknown as { __labScene?: THREE.Scene }).__labScene = scene;
    const env = getStoryEnv();
    if (env) scene.environment = env;
    scene.environmentIntensity = 0;
    live.charView = false;
    live.hasSword = true;
    live.hasShield = true;
    live.itemsAway = false; // Run 177 HERO_BODY: ensure sword draws in fist for SBS
    live.holding = (new URLSearchParams(window.location.search).get("hold") as typeof live.holding) ?? "sword";
    live.grounded = true;
    const anim = new URLSearchParams(window.location.search).get("anim");
    live.speed = anim === "walk" ? 3 : anim === "run" ? 7 : 0;
    live.groundSpeed = live.speed;
    live.swinging = anim === "swing";
    // &guard=1: hold the shield-up guard pose (QA shot of the shield in hand).
    live.shieldUp = Boolean(new URLSearchParams(window.location.search).get("guard"));
    // &door=1 / &hurt=1: hold the door-push or hurt-flinch pose (QA pose shots; in-game the door camera owns the view).
    {
      const q = new URLSearchParams(window.location.search);
      if (q.get("door") || q.get("hurt")) {
        const pin = setInterval(() => {
          if (q.get("door")) live.doorUse = { id: "lab", t: 0.12, dir: "in", opened: false };
          if (q.get("hurt")) live.hurtT = 0.3;
        }, 50);
        setTimeout(() => clearInterval(pin), 60000);
      }
    }
    // &chest=1: hold the small chest open with the hero doing the item-overhead pose (QA chest-feel shot).
    if (new URLSearchParams(window.location.search).get("chest")) {
      const hold = () => {
        live.chestOpen = { id: "lab-small", x: 40, z: 40, t: 1, item: "bow", granted: true } as typeof live.chestOpen;
        live.getItem = "sword";
        live.x = 0;
        live.y = 0;
        live.z = 0.9;
      };
      hold();
      const keep = setInterval(hold, 100);
      setTimeout(() => clearInterval(keep), 60000);
    }
  }, [scene]);
  return (
    <>
      <fog attach="fog" args={["#e8e4e0", 40, 400]} />
      {/* Run 177 HERO_FID: soft key + fill + rim for concept-polished matte facets. */}
      <ambientLight intensity={0.28} />
      <hemisphereLight args={["#e8eef6", "#8a8070", 0.55]} />
      <directionalLight
        position={[SUN.x * 30, SUN.y * 30, SUN.z * 30]}
        intensity={1.85}
        color="#fff0d8"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-camera-near={1}
        shadow-camera-far={80}
        shadow-bias={-0.0002}
        shadow-normalBias={0.04}
      />
      <directionalLight position={[-8, 6, -10]} intensity={0.85} color="#c8d8f0" />
      <directionalLight position={[4, 2, 8]} intensity={0.35} color="#ffe8c8" />
      <HeroRefPlane />
      <directionalLight position={[2, 6, -12]} intensity={0.74} color="#cfe0f6" />
      <directionalLight position={[-14, 5, 2]} intensity={0.5} color="#ffc070" />
    </>
  );
}

const CAMS: Record<string, { p: [number, number, number]; t: [number, number, number]; fov: number }> = {
  front: { p: [0, 1.2, -4.8], t: [0, 1.0, 0], fov: 30 }, // Run 177 HERO_BODY short sturdy
  face: { p: [0.1, 1.72, -1.45], t: [0, 1.62, 0], fov: 26 },
  side: { p: [-4.8, 1.2, 0], t: [0, 1.0, 0], fov: 30 },
  back: { p: [0.6, 1.4, 4.8], t: [0, 1.0, 0], fov: 30 },
  three: { p: [-2.6, 1.35, -3.9], t: [0, 1.0, 0], fov: 30 },
  wide: { p: [0, 2.2, -11], t: [0, 1.1, 0], fov: 34 },
  top: { p: [0.3, 3.4, -1.1], t: [0, 1.4, 0], fov: 30 },
  headback: { p: [0.5, 1.75, 1.9], t: [0, 1.42, 0], fov: 30 },
  headside: { p: [-1.9, 1.6, -0.2], t: [0, 1.42, 0], fov: 30 },
  face34: { p: [-1.35, 1.58, -1.35], t: [0, 1.42, 0], fov: 30 },
  facefront: { p: [0, 1.75, -1.3], t: [0, 1.68, 0], fov: 24 },
  hand: { p: [-0.9, 1.1, -1.4], t: [0.3, 0.75, 0], fov: 30 },
  grip: { p: [1.0, 0.9, -0.8], t: [0.3, 0.6, -0.08], fov: 30 },
  // Run NUM-3: a wide lab turf shot of the villager lineup.
  village: { p: [0, 5.4, -18], t: [0, 1.2, 2.2], fov: 36 },
  villageclose: { p: [0, 2.2, -9.5], t: [0, 1.15, 0.4], fov: 34 },
  villagefaces: { p: [0, 1.55, -5.4], t: [0, 1.22, 0], fov: 32 },
};

function Cam({ cam }: { cam: string }) {
  const { camera } = useThree();
  useFrame(() => {
    const q = new URLSearchParams(window.location.search);
    const num = (k: string) => (q.get(k) ?? "").split(",").map(Number) as [number, number, number];
    const c = cam === "custom" ? { p: num("p"), t: num("t"), fov: Number(q.get("fov") ?? 30) } : (CAMS[cam] ?? CAMS.front!);
    camera.position.set(...c.p);
    (camera as THREE.PerspectiveCamera).fov = c.fov;
    camera.lookAt(...c.t);
    camera.updateProjectionMatrix();
  });
  return null;
}

const VILLAGER: HumanLook = { ...HERO_LOOK, tunic: "#8a3a38", shirt: "#efe6d4", kit: "dress", kerchief: "#c8b090", longHair: true, pants: "#8a3a38" };
const HERO_REAL: HumanLook = { ...HERO_LOOK, nose: "pointy", build: "tall", kit: "tunic", sash: "#6a4a2a", hairStyle: "messy", eyeShape: "keen", mouth: "smile", blushAmt: 0.04 };
const FARMER: HumanLook = { ...HERO_LOOK, tunic: "#5a3a22", shirt: "#a83838", kit: "vest", hairStyle: "curly", pants: "#3a5a88" };

/** /charlab?who=items — loose world/pickup models lined up beside the hero for scale (QA model sheet). */
const ITEM_ROW: { key: string; y?: number; node: React.ReactNode }[] = [
  { key: "sword", y: 0.05, node: <HeroSword /> },
  { key: "fire", y: 0.05, node: <FireSword /> },
  { key: "ice", y: 0.05, node: <IceSword /> },
  { key: "knife", y: 0.05, node: <ThrowKnife /> },
  { key: "shield", y: 0.45, node: <HeroShield /> },
  { key: "bomb", y: 0.22, node: <HeroBomb /> },
  { key: "boom", y: 0.1, node: <HeroBoom /> },
  { key: "sling", y: 0.1, node: <HeroSling /> },
  { key: "pole", y: 0.05, node: <HeroPole /> },
  { key: "rupee", y: 0.4, node: <RupeeMesh /> },
  { key: "rupeeB", y: 0.4, node: <RupeeMesh tint="blue" /> },
  { key: "sun", y: 0.5, node: <LushGem color="#e07a28" /> },
  { key: "fireJ", y: 0.5, node: <LushGem color="#c42828" /> },
  { key: "waterJ", y: 0.5, node: <LushGem color="#2356e0" /> },
];
function ChestAt({ size, x }: { size: "big" | "small"; x: number }) {
  // TreasureChest sits itself on sampleH(x, z); undo that so it stands on the lab's flat turf.
  return (
    <group position={[x - 40, -sampleH(40, 40), 0.8 - 40]}>
      <TreasureChest id={`lab-${size}`} x={40} z={40} open={false} size={size} />
    </group>
  );
}

export function CharLab() {
  // Run 147z2: ?cinema=1 plays the intro ForgeCinema on its own (QA shots of the hero after the stand lift).
  if (new URLSearchParams(window.location.search).get("cinema")) return <ForgeCinema onDone={() => {}} />;
  // Run 152: ?dad=1 plays the dad battle on its own (QA shots; window.__dadT pins its clock).
  if (new URLSearchParams(window.location.search).get("dad")) return <DadBattle onDone={() => {}} />;
  const q = useMemo(() => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search), []);
  const who = q.get("who") ?? "all";
  const cam = q.get("cam") ?? (who === "all" ? "wide" : "three");
  const foe = q.get("foe") ?? "plusling";
  heroLab.noCap = !q.get("cap"); /* Run 147z40: bare-headed by default, ?cap=1 to show it */ // Run 147u: hair-only six-view renders
  // Run 158 LEAP_CROUCH: ?crouch=1 bends the kid (leapfrog back) and the hero (leapfrog crouch) for pose checks.
  const labCrouch = useMemo(() => ({ current: Boolean(q.get("crouch")) }), [q]);
  if (q.get("crouch")) {
    live.crouch = true;
    live.grounded = true;
    live.leap = { phase: "ready", t: 0, jump: 1, h: 0, b: 0, hy: 0, by: 0 };
  }
  // Characters face -Z, toward the camera.
  const cast: { key: string; node: React.ReactNode }[] = [
    { key: "hero", node: <N64Hero /> },
    { key: "girl", node: <Humanoid look={VILLAGER} moodId="smile" /> },
    { key: "man", node: <Humanoid look={FARMER} moodId="smile" /> },
    { key: "kid", node: <Humanoid look={FARMER} kid moodId="laugh" crouch={labCrouch} /> },
    { key: "foe", node: <N64Foe kind={foe} seed={3} pose={(q.get("pose") as "idle") ?? "idle"} world="meadow" /> },
    { key: "foe2", node: <N64Foe kind="timesprout" seed={5} pose="idle" world="meadow" /> },
    { key: "boss", node: <N64Foe kind="remainder" seed={7} pose="idle" world="meadow" /> },
    // Run 291 REAL_FOLK: a realistic hero PROPOSAL for Payton to okay from pictures (lab only; the game hero is
    // unchanged). His own colours and centre-part hair on the natural-proportion villager rig. ?who=heroreal, or
    // ?who=heroduo to stand him beside today's hero.
    { key: "heroreal", node: <Humanoid look={HERO_REAL} moodId="heroreal" /> },
    // Run 292 HERO_PROPOSAL: a sculpted-from-scratch painterly-real hero (lab only, NOT in the game).
    // ?who=heropro alone, ?who=heroproduo beside today's hero.
    { key: "heropro", node: <group scale={1.2}><HeroProposal /></group> /* matched to today's hero height */ },
  ];
  // Run 147: ?who=npc&npc=lila&mood=sad&talk=1 shows a real villager's look with a mood (and a talking mouth).
  const labNpc = who === "npc" ? NPCS.find((n) => n.id === (q.get("npc") ?? "lila")) : undefined;
  if (labNpc) {
    const mood = q.get("mood");
    if (mood) live.npcMood[labNpc.id] = mood as (typeof live.npcMood)[string];
    if (q.get("talk")) {
      live.talking = true;
      live.talkNpc = labNpc.id;
    }
    live.noBlink = true;
    cast.push({ key: "npc", node: <Humanoid look={labNpc.look as HumanLook} talking={Boolean(q.get("talk"))} moodId={labNpc.id} kid={Boolean(labNpc.kid)} /> });
  }
  // Run NUM-3: ?who=village lines up real villagers on the lab turf so face art can be checked without the world.
  const VILLAGE_IDS = [
    "pip", "tallow", "bram", "sela", "oak2", "oak3", "nima", "oak5", "shopkeep", "tuck", "ivy", "odd", "nana", "gran",
    "mira", "nora", "oak0", "oak1", "oak4", "mae", "lila", "fern", "hester", "cora", "maple", "juniper", "nell", "ink",
    "pell", "mill-man", "flint", "pax", "finn", "gil", "kettle", "barley", "moss", "lark", "wren", "ash", "dusk", "rook",
    "cobb", "holt", "bramble", "brant", "hal", "vetch", "garrow", "orrin", "napper", "oak6", "quill", "gale", "silo", "mossbeard",
  ];
  const villageIds = who === "village" ? (q.get("ids") ? q.get("ids")!.split(",").filter(Boolean) : VILLAGE_IDS) : [];
  const villageCols = Number(q.get("cols") ?? (villageIds.length <= 10 ? villageIds.length : 14));
  const villageGap = Number(q.get("gap") ?? 1.7);
  if (who === "village") live.noBlink = true;
  if (who === "items") {
    return (
      <div style={{ position: "fixed", inset: 0, background: "#f1d3a2" }}>
        <Canvas shadows dpr={[1, 1.5]} camera={{ fov: 30, near: 0.1, far: 2600, position: [0, 1.25, -4.6] }} gl={{ antialias: true, preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping }}>
          <Light />
          <LushSky />
          <Cam cam={cam === "three" ? "custom" : cam} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[60, 48]} />
            <meshStandardMaterial color="#5c9230" roughness={0.96} />
          </mesh>
          <group position={[0, 0, 0.9]}><N64Hero /></group>
                  <GetItemAloft />
          {ITEM_ROW.map((it, i) => (
            <group key={it.key} position={[(i - (ITEM_ROW.length - 1) / 2) * -0.62, it.y ?? 0, -0.4]}>{it.node}</group>
          ))}
          <ChestAt size="small" x={2.2} />
          <ChestAt size="big" x={-2.4} />
        </Canvas>
      </div>
    );
  }
  // Run 416 ALIVE_FOLK: ?who=folk lines up every field-folk pose (sit, squat, tend, dig, sweep, carry, cower, down).
  if (who === "folk") {
    const acts = (q.get("acts") ?? "sitGround,squat,tend,dig,sweep,carry,cower,down").split(",");
    for (const a of acts) cast.push({ key: `folk-${a}`, node: <Humanoid look={FARMER} moodId="smile" activity={{ current: a }} handTool={<FolkTool tool={toolFor(a as FolkAct)} />} /> });
  }
  const shown = who === "folk" ? cast.filter((c) => c.key.startsWith("folk-")) : who === "all" ? cast.filter((c) => c.key !== "heroreal" && c.key !== "heropro") : who === "duel" ? cast.filter((c) => c.key === "hero" || c.key === "foe") : who === "heroduo" ? cast.filter((c) => c.key === "hero" || c.key === "heroreal") : who === "heroproduo" ? cast.filter((c) => c.key === "hero" || c.key === "heropro") : who === "village" ? [] : cast.filter((c) => c.key === who);
  const villageMood = q.get("mood") ?? "happy";
  return (
    <div style={{ position: "fixed", inset: 0, background: "#f1d3a2" }}>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ fov: 30, near: 0.1, far: 2600, position: [0, 1.25, -4.6] }}
        gl={{ antialias: true, preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.02 }}
        onCreated={({ gl }) => {
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
      >
        <Light />
        <LushSky />
        <LushTreeClock />
        <Cam cam={who === "village" && cam === "three" ? "village" : cam} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[60, 48]} />
          <meshStandardMaterial color="#5c9230" roughness={0.96} />
        </mesh>
        <LushTree kind="oak" variant={1} position={[-5.5, -0.1, 7]} scale={1.2} />
        <LushTree kind="pine" variant={2} position={[6.5, -0.1, 9]} scale={1.1} />
        {shown.map((c, i) => (
          <group key={c.key} position={[(i - (shown.length - 1) / 2) * -1.7, 0, 0]}>
            {c.node}
          </group>
        ))}
        {who === "village"
          ? villageIds.map((id, i) => {
              const n = NPCS.find((p) => p.id === id);
              if (!n) return null;
              live.npcMood[n.id] = villageMood as (typeof live.npcMood)[string];
              const col = i % villageCols;
              const row = Math.floor(i / villageCols);
              const x = (col - (villageCols - 1) / 2) * -villageGap;
              const z = row * villageGap;
              return (
                <group key={id} position={[x, 0, z]}>
                  <Humanoid look={n.look as HumanLook} moodId={n.id} kid={Boolean(n.kid)} />
                </group>
              );
            })
          : null}
      </Canvas>
    </div>
  );
}
