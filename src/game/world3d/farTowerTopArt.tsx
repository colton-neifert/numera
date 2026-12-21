/**
 * Run 253: the top of the Far Tower - Pip and the magic crystal (farTowerTop.ts has the rules).
 * Onyx beaten -> walk up -> Pip: "I knew you'd come!" (bubble + mumble, short camera look) -> touch the crystal ->
 * the ending storybook (Storybook.tsx, flag "ending"). Emissive/basic materials only (iPad), one small point light.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { useGame } from "../store";
import { sfx } from "../audio";
import { heightAt } from "./field";
import { lastRoomZ } from "./dungeonLayout";
import { HERO_LOOK, Humanoid, type HumanLook } from "./actors";
import { bubbleTex } from "./lakeLeverArt";
import { MINI_CINE_CLIPS } from "./cutsceneVoices";
import { playCutsceneVoice } from "./cutsceneVoicePlayer";
import {
  TOP, PIP_LINE, PIP_LINE2, QUEST_PIP_SAID, QUEST_CRYSTAL,
  onyxBeaten, pipShouldGreet, crystalTakeable, endingQuests,
} from "../farTowerTop";

/** Pip: red hair, freckles (warm cheeks), a red scarf (rescue.ts). Shorter than the hero. */
export const PIP_LOOK: HumanLook = {
  ...HERO_LOOK,
  tunic: "#3a6a9a",
  shirt: "#3a6a9a",
  hair: "#c8501e",
  hairStyle: "messy",
  scarf: "#d4302a",
  kerchief: "#d4302a",
  pants: "#5a4a38",
  pantsOwn: true,
  eyes: "#3a6a2a",
  blush: "#d88060",
  blushAmt: 0.32,
  build: "slim",
};

const Z = () => lastRoomZ("tower");

function Crystal({ taken }: { taken: boolean }) {
  const gem = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (gem.current) {
      gem.current.rotation.y = t * 0.6;
      gem.current.position.y = 1.9 + Math.sin(t * 1.4) * 0.12;
    }
    if (halo.current) (halo.current.material as THREE.MeshBasicMaterial).opacity = 0.18 + Math.sin(t * 2.2) * 0.06;
  });
  const x = TOP.crystal.x, z = Z() + TOP.crystal.dz;
  const y = heightAt(x, z);
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[1.0, 1.2, 0.6, 10]} />
        <meshLambertMaterial color="#3a3446" />
      </mesh>
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.35, 0.5, 0.6, 10]} />
        <meshLambertMaterial color="#4a4458" />
      </mesh>
      {!taken ? (
        <>
          <mesh ref={gem} position={[0, 1.9, 0]}>
            <octahedronGeometry args={[0.6, 0]} />
            <meshLambertMaterial color="#b080ff" emissive="#7a3cff" emissiveIntensity={0.9} />
          </mesh>
          <mesh ref={halo} position={[0, 1.9, 0]}>
            <sphereGeometry args={[1.3, 14, 10]} />
            <meshBasicMaterial color="#9a60ff" transparent opacity={0.2} depthWrite={false} toneMapped={false} />
          </mesh>
          <pointLight color="#a070ff" intensity={6} distance={12} position={[0, 2.2, 0]} />
        </>
      ) : null}
    </group>
  );
}

export function FarTowerTop() {
  const quests = useGame((s) => s.quests);
  const defeated = useGame((s) => s.defeated.tower);
  const down = onyxBeaten(defeated);
  const taken = (quests?.[QUEST_CRYSTAL] ?? 0) === 1;
  const wave = useRef(true);
  const bubble = useRef<THREE.Sprite>(null);
  const bubbleMap = useRef<THREE.CanvasTexture | null>(null);
  const lastText = useRef("");
  const sayT = useRef(-1);
  const camT = useRef(0);
  const told = useRef(false);
  const pip = useMemo(() => ({ x: TOP.pip.x, z: Z() + TOP.pip.dz }), []);
  useEffect(() => () => { bubbleMap.current?.dispose(); }, []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const g = useGame.getState();
    const q = g.quests ?? {};
    const said = (q[QUEST_PIP_SAID] ?? 0) === 1;
    const onyxDown = onyxBeaten(g.defeated.tower);
    const dPip = Math.hypot(live.x - pip.x, live.z - pip.z);
    if (!live.paused && !live.storyOpen && pipShouldGreet(onyxDown, said, dPip)) {
      g.setQuest(QUEST_PIP_SAID, 1);
      sayT.current = 0;
      camT.current = 2.6;
      playCutsceneVoice(MINI_CINE_CLIPS.farTowerPip0, { vol: 0.94 });
      sfx.chime();
      live.hint = PIP_LINE;
    }
    if (sayT.current >= 0) sayT.current += dt;
    // A short look at Pip while he says it (the follow camera comes back by itself).
    if (camT.current > 0) {
      camT.current -= dt;
      const y = heightAt(pip.x, pip.z);
      if (camT.current > 0) live.shotCam = { x: pip.x - 3.4, y: y + 1.9, z: pip.z + 4.6, lx: pip.x, ly: y + 1.15, lz: pip.z }; // in front of Pip (he faces the stairs)
      else live.shotCam = null;
    }
    if (said && !told.current && sayT.current > 3.2) {
      told.current = true;
      playCutsceneVoice(MINI_CINE_CLIPS.farTowerPip1, { vol: 0.94 });
      live.hint = PIP_LINE2;
    }
    // Take the crystal -> the ending book.
    const c = { x: TOP.crystal.x, z: Z() + TOP.crystal.dz };
    const taken0 = (q[QUEST_CRYSTAL] ?? 0) === 1;
    if (!live.paused && !live.storyOpen && crystalTakeable(onyxDown, said, taken0) && Math.hypot(live.x - c.x, live.z - c.z) < 1.8) {
      useGame.setState({ quests: endingQuests(q) });
      if (!g.hasGlider) g.grantGlider();
      live.shotCam = null;
      camT.current = 0;
      live.spark = Math.max(live.spark, 1);
      sfx.chime();
      live.storybook = "ending";
    }
    // Bubble over Pip.
    if (!bubble.current) return;
    const text = sayT.current >= 0 && sayT.current < 3.2 ? PIP_LINE : sayT.current >= 3.2 && sayT.current < 7 ? PIP_LINE2 : "";
    bubble.current.visible = Boolean(text);
    if (!text) return;
    if (text !== lastText.current) {
      bubbleMap.current?.dispose();
      bubbleMap.current = bubbleTex(text);
      lastText.current = text;
      (bubble.current.material as THREE.SpriteMaterial).map = bubbleMap.current;
      (bubble.current.material as THREE.SpriteMaterial).needsUpdate = true;
    }
    bubble.current.position.set(pip.x, heightAt(pip.x, pip.z) + 2.6, pip.z);
  });

  const py = heightAt(pip.x, pip.z);
  return (
    <group name="farTowerTop">
      <Crystal taken={taken} />
      <group position={[pip.x, py, pip.z]} rotation={[0, Math.PI + 0.35, 0]} scale={0.86}>
        <Humanoid look={PIP_LOOK} kid wave={wave} moodId="smile" />
      </group>
      <sprite ref={bubble} scale={[4.2, 1.3, 1]} visible={false} userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
        <spriteMaterial transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} />
      </sprite>
    </group>
  );
}
