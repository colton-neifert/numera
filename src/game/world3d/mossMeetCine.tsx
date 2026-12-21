/**
 * Run 219: first-talk cutscene with Mossbeard.
 * Skippable, played-once flag. Frames his long beard, purple starry robe, and wizard hat,
 * the mushroom house door glow, and the sleepy owl on the cap.
 * Text bubble plus a funny procedural mumble. Far Tower / hero mesh not touched.
 */
import { useEffect, useMemo, useRef } from "react";
import { bubbleFit } from "./bubbleFit";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { useGame } from "../store";
import { MINI_CINE_CLIPS } from "./cutsceneVoices";
import { playCutsceneVoice, stopCutsceneVoice } from "./cutsceneVoicePlayer";
import { clampWorldToView } from "./onyxCine";
import {
  MOSS_QUEST, MOSS_LINE, MOSS_HOUSE, MOSS_AT, MOSS_TIMING, canSkipMoss, mossCam, mossPark,
} from "./mossCine";

const BUBBLE_SIZE = { w: 8.2, h: 2.5 };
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

function finishMoss(openTalk: boolean) {
  useGame.getState().setQuest(MOSS_QUEST, 1);
  stopCutsceneVoice(0.08);
  live.cine = null;
  live.shotCam = null;
  live.banner = "";
  live.mossHold = false;
  if (openTalk) {
    live.pendingTalk = "mossbeard";
    live.talking = true;
  }
}

export function MossCine() {
  const bubble = useRef<THREE.Sprite>(null);
  const bubbleMap = useRef<THREE.CanvasTexture | null>(null);
  const lastText = useRef("");
  const didMumble = useRef(false);
  const ground = useMemo(() => heightAt(MOSS_HOUSE.x, MOSS_HOUSE.z), []);

  useEffect(() => () => { bubbleMap.current?.dispose(); }, []);

  useFrame((state, dt) => {
    const c = live.cine?.kind === "moss" ? live.cine : null;
    if (!c) {
      if (bubble.current) bubble.current.visible = false;
      return;
    }
    if (!live.mossHold) {
      c.t += dt;
      if (c.skip && canSkipMoss(c.t)) {
        finishMoss(true);
        return;
      }
      if (c.t >= MOSS_TIMING.end) {
        finishMoss(true);
        return;
      }
    }
    const park = mossPark(ground);
    live.x = park.x;
    live.z = park.z;
    live.speed = 0;
    live.shotCam = mossCam(ground);
    if (c.t < MOSS_TIMING.bubble) didMumble.current = false;
    if (c.t >= MOSS_TIMING.bubble && !didMumble.current) {
      didMumble.current = true;
      playCutsceneVoice(MINI_CINE_CLIPS.mossMeet, { vol: 0.94 });
    }
    if (bubble.current) {
      const text = c.t >= MOSS_TIMING.bubble ? MOSS_LINE : "";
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
        // Sit the bubble over Mossbeard's head, not inside the cap.
        _bubblePos.set(MOSS_AT.x, ground + 2.85, MOSS_AT.z);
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
    <group name="mossCine" userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
      <sprite ref={bubble} scale={[BUBBLE_SIZE.w, BUBBLE_SIZE.h, 1]} visible={false}>
        <spriteMaterial transparent depthWrite={false} depthTest={false} toneMapped={false} fog={false} />
      </sprite>
    </group>
  );
}
