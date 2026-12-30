/**
 * Run 223: short skippable first-sight cutscene for Sapphire, sleeping in the cave.
 * Played-once via pipSapphireCine. Far Tower / hero mesh not touched.
 */
import { useEffect, useMemo, useRef } from "react";
import { bubbleFit } from "./bubbleFit";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { useGame } from "../store";
import { heroAgeNow } from "../timeSkip";
import { heroCutsceneRate, miniHeroClip } from "./cutsceneVoices";
import { playCutsceneVoice, stopCutsceneVoice } from "./cutsceneVoicePlayer";
import { clampWorldToView } from "./onyxCine";
import {
  CRYSTAL_AT, SAPP_CINE_QUEST, SAPP_LINE, SAPP_TIMING,
  sappPark, sappCam, sappAt, canSkipSapp,
} from "./pipCrystal";

const BUBBLE_SIZE = { w: 7.6, h: 2.2 };
const _bubblePos = new THREE.Vector3();
const _shotCam = new THREE.PerspectiveCamera(50, 1, 0.1, 400);

function bubbleTex(text: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 512, 160);
  ctx.fillStyle = "rgba(250, 240, 214, 0.94)";
  ctx.strokeStyle = "rgba(70, 50, 28, 0.85)";
  ctx.lineWidth = 6;
  const r = 36;
  ctx.beginPath();
  ctx.moveTo(r + 8, 12);
  ctx.lineTo(512 - r - 8, 12);
  ctx.quadraticCurveTo(504, 12, 504, 12 + r);
  ctx.lineTo(504, 118 - r);
  ctx.quadraticCurveTo(504, 118, 512 - r - 8, 118);
  ctx.lineTo(220, 118);
  ctx.lineTo(200, 148);
  ctx.lineTo(188, 118);
  ctx.lineTo(r + 8, 118);
  ctx.quadraticCurveTo(8, 118, 8, 118 - r);
  ctx.lineTo(8, 12 + r);
  ctx.quadraticCurveTo(8, 12, r + 8, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#2a2018";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // NUM-87 BUBBLE_FIT: the words always fit inside the bubble (smaller font, or two lines, never over the border).
  const fit = bubbleFit(text, (font) => {
    ctx.font = font;
    return (s: string) => ctx.measureText(s);
  });
  ctx.font = fit.font;
  fit.lines.forEach((ln, i) => ctx.fillText(ln, 256, 65 + (i - (fit.lines.length - 1) / 2) * fit.lineH));
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

export function startSapphireCine() {
  if (live.cine || live.storyOpen) return;
  const already = useGame.getState().quests[SAPP_CINE_QUEST] === 1;
  if (already) return;
  const park = sappPark();
  const ground = heightAt(CRYSTAL_AT.x, CRYSTAL_AT.z);
  live.x = park.x;
  live.z = park.z;
  live.y = ground;
  live.speed = 0;
  live.yaw = park.yaw;
  live.cine = { kind: "sapp", phase: "open", t: 0, short: true };
}

function finishSapp() {
  useGame.getState().setQuest(SAPP_CINE_QUEST, 1);
  stopCutsceneVoice(0.08);
  live.cine = null;
  live.shotCam = null;
  live.sappHold = false;
}

export function SapphireCine() {
  const bubble = useRef<THREE.Sprite>(null);
  const bubbleMap = useRef<THREE.CanvasTexture | null>(null);
  const lastText = useRef("");
  const didMumble = useRef(false);
  const ground = useMemo(() => heightAt(CRYSTAL_AT.x, CRYSTAL_AT.z), []);

  useEffect(() => () => { bubbleMap.current?.dispose(); }, []);

  useFrame((state, dt) => {
    const c = live.cine?.kind === "sapp" ? live.cine : null;
    if (!c) {
      if (bubble.current) bubble.current.visible = false;
      return;
    }
    if (!live.sappHold) {
      c.t += dt;
      if (c.skip && canSkipSapp(c.t)) {
        finishSapp();
        return;
      }
      if (c.t >= SAPP_TIMING.end) {
        finishSapp();
        return;
      }
    }
    const park = sappPark();
    live.x = park.x;
    live.z = park.z;
    live.y = ground;
    live.speed = 0;
    live.shotCam = sappCam(ground, c.t);
    if (c.t < SAPP_TIMING.bubble) didMumble.current = false;
    if (c.t >= SAPP_TIMING.bubble && !didMumble.current) {
      didMumble.current = true;
      const g = useGame.getState().heroGender === "girl" ? "girl" : "boy";
      playCutsceneVoice(miniHeroClip("pipCrystal"), { vol: 0.94, rate: heroCutsceneRate(undefined, heroAgeNow.age) });
    }
    if (bubble.current) {
      const text = c.t >= SAPP_TIMING.bubble ? SAPP_LINE : "";
      bubble.current.visible = Boolean(text);
      if (text) {
        if (text !== lastText.current) {
          bubbleMap.current?.dispose();
          bubbleMap.current = bubbleTex(text);
          lastText.current = text;
          const mat = bubble.current.material as THREE.SpriteMaterial;
          mat.map = bubbleMap.current;
          mat.needsUpdate = true;
        }
        const look = live.shotCam;
        const s = sappAt();
        _bubblePos.set(s.x, ground + 1.85, s.z);
        const cam = state.camera as THREE.PerspectiveCamera;
        let bw = BUBBLE_SIZE.w, bh = BUBBLE_SIZE.h;
        if (look && cam) {
          _shotCam.fov = cam.fov || 50;
          _shotCam.aspect = (state.size?.width && state.size.height) ? state.size.width / state.size.height : cam.aspect || 16 / 9;
          _shotCam.near = cam.near || 0.1;
          _shotCam.far = cam.far || 400;
          _shotCam.position.set(look.x, look.y, look.z);
          _shotCam.lookAt(look.lx, look.ly, look.lz);
          _shotCam.updateProjectionMatrix();
          _shotCam.updateMatrixWorld(true);
          const world = _bubblePos.clone();
          const viewZ = Math.abs(world.applyMatrix4(_shotCam.matrixWorldInverse).z) || 0.001;
          const halfH = Math.tan((_shotCam.fov * Math.PI) / 360) * viewZ;
          const fit = Math.min(1, (0.22 * halfH) / (BUBBLE_SIZE.h * 0.5), (0.42 * halfH * _shotCam.aspect) / (BUBBLE_SIZE.w * 0.5));
          bw = BUBBLE_SIZE.w * fit;
          bh = BUBBLE_SIZE.h * fit;
          clampWorldToView(_bubblePos, _shotCam, bw, bh, _bubblePos);
        }
        bubble.current.scale.set(bw, bh, 1);
        bubble.current.position.copy(_bubblePos);
      }
    }
  });

  return (
    <group name="sapphireCine" userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
      <sprite ref={bubble} scale={[BUBBLE_SIZE.w, BUBBLE_SIZE.h, 1]} visible={false}>
        <spriteMaterial transparent depthWrite={false} depthTest={false} toneMapped={false} fog={false} />
      </sprite>
    </group>
  );
}
