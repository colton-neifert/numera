import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { HeroLookCtx } from "./heroLookCtx";
import { HeroProposalRig, type HeroRigGear, type HeroRigRefs } from "./people/heroProposal";
import { HeroShield, HeroSword } from "./heroes";
import { YEARS_ON } from "../timeSkip";
import { live } from "./live";
import {
  currentLocalRoomKey,
  onlineState,
  setOnlineWorldId,
  subscribeOnline,
  type ActiveChatBubble,
} from "../online/onlineClient";
import {
  stepRemoteSmooth,
  type OnlinePeerSnapshot,
  type RemoteSmoothPose,
} from "../online/onlineRules";
import type { WorldId } from "../types";

/**
 * Crisp 2D-canvas billboard sprite for overhead username pills and 10-second speech bubbles.
 * Runs purely inside WebGL (no DOM jitter on iPad, works identically in screenshots).
 */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function makeNameplateTexture(name: string, micOn: boolean): { tex: THREE.CanvasTexture; aspect: number } {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const label = micOn ? `🎙 ${name}` : name;
    ctx.font = "700 44px system-ui, -apple-system, BlinkMacSystemFont, sans-serif";
    const textW = Math.min(440, Math.ceil(ctx.measureText(label).width));
    const pillW = Math.max(150, textW + 56);
    const pillH = 76;
    const x = (canvas.width - pillW) / 2;
    const y = (canvas.height - pillH) / 2;

    drawRoundedRect(ctx, x, y, pillW, pillH, 38);
    ctx.fillStyle = "rgba(18, 14, 10, 0.84)";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = micOn ? "#5ef2a8" : "#e5c258";
    ctx.stroke();

    ctx.fillStyle = "#fff8e8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2, pillW - 36);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return { tex, aspect: canvas.width / canvas.height };
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width <= maxW) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines.slice(0, maxLines);
}

function makeChatBubbleTexture(text: string): { tex: THREE.CanvasTexture; aspect: number } {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 240;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = "700 34px system-ui, -apple-system, BlinkMacSystemFont, sans-serif";
    const lines = wrapLines(ctx, text, 540, 3);
    const lineH = 44;
    const maxLineW = Math.max(120, ...lines.map((l) => Math.ceil(ctx.measureText(l).width)));
    const boxW = Math.min(600, maxLineW + 64);
    const boxH = Math.max(76, lines.length * lineH + 38);
    const bx = (canvas.width - boxW) / 2;
    const by = canvas.height - boxH - 30;

    // Drop shadow
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    drawRoundedRect(ctx, bx, by, boxW, boxH, 26);
    ctx.fillStyle = "#fffcf3";
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, bx, by, boxW, boxH, 26);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#c9a227";
    ctx.stroke();

    // Speech pointer tail
    const cx = canvas.width / 2;
    const tailY = by + boxH - 2;
    ctx.beginPath();
    ctx.moveTo(cx - 18, tailY);
    ctx.lineTo(cx, tailY + 24);
    ctx.lineTo(cx + 18, tailY);
    ctx.closePath();
    ctx.fillStyle = "#fffcf3";
    ctx.fill();
    ctx.strokeStyle = "#c9a227";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Cover inner border seam above tail
    ctx.fillStyle = "#fffcf3";
    ctx.fillRect(cx - 16, tailY - 5, 32, 8);

    ctx.fillStyle = "#1b140d";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const startY = by + (boxH - (lines.length - 1) * lineH) / 2 + 2;
    lines.forEach((line, i) => {
      ctx.fillText(line, cx, startY + i * lineH, boxW - 44);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return { tex, aspect: canvas.width / canvas.height };
}

function NameplateSprite({ name, micOn, y = 2.25 }: { name: string; micOn: boolean; y?: number }) {
  const { tex, aspect } = useMemo(() => makeNameplateTexture(name, micOn), [name, micOn]);
  useEffect(() => () => tex.dispose(), [tex]);
  const h = 0.36;
  return (
    <sprite position={[0, y, 0]} scale={[h * aspect, h, 1]} renderOrder={20}>
      <spriteMaterial map={tex} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

function ChatBubbleSprite({ bubble, y = 2.95 }: { bubble: ActiveChatBubble; y?: number }) {
  const { tex, aspect } = useMemo(() => makeChatBubbleTexture(bubble.text), [bubble.text]);
  const matRef = useRef<THREE.SpriteMaterial>(null);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(() => {
    const m = matRef.current;
    if (!m) return;
    const rem = bubble.expiresAt - Date.now();
    m.opacity = rem <= 0 ? 0 : rem < 1000 ? rem / 1000 : 1;
  });
  const h = 0.96;
  return (
    <sprite position={[0, y, 0]} scale={[h * aspect, h, 1]} renderOrder={25}>
      <spriteMaterial ref={matRef} map={tex} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

function RemoteHeroActor({ peerId }: { peerId: string }) {
  const root = useRef<THREE.Group>(null);
  const smooth = useRef<RemoteSmoothPose | null>(null);
  const t = useRef(0);

  const anchors: HeroRigRefs = useMemo(
    () => ({
      root: { current: null },
      lHand: { current: null },
      rHand: { current: null },
      torso: { current: null },
      head: { current: null },
      lArm: { current: null },
      rArm: { current: null },
      lFore: { current: null },
      rFore: { current: null },
      lLeg: { current: null },
      rLeg: { current: null },
      lShin: { current: null },
      rShin: { current: null },
      lBoot: { current: null },
      rBoot: { current: null },
    }),
    [],
  );

  const handHold = useRef<THREE.Group>(null);
  const shieldUpRef = useRef<THREE.Group>(null);
  const shieldBackRef = useRef<THREE.Group>(null);
  const sheathRef = useRef<THREE.Group>(null);

  const noBow = useRef<THREE.Group>(null);
  const gear: HeroRigGear = useMemo(
    () => ({
      hand: handHold,
      bowHand: noBow,
      blade: handHold,
      shieldUp: shieldUpRef,
      shield: shieldBackRef,
      sheath: sheathRef,
    }),
    [],
  );

  // Pull snapshot for look/name/bubble reactively when roster or bubbles change
  const [snap, setSnap] = useState<{
    peer: OnlinePeerSnapshot | null;
    bubble: ActiveChatBubble | null;
  }>(() => ({
    peer: onlineState.peers.find((p) => p.id === peerId) ?? null,
    bubble: onlineState.bubbles[peerId] ?? null,
  }));

  useEffect(() => {
    const sync = () => {
      const p = onlineState.peers.find((x) => x.id === peerId) ?? null;
      const b = onlineState.bubbles[peerId] ?? null;
      setSnap((prev) => {
        if (
          prev.peer?.name === p?.name &&
          prev.peer?.state.micOn === p?.state.micOn &&
          prev.peer?.state.gender === p?.state.gender &&
          prev.peer?.state.outfit === p?.state.outfit &&
          prev.peer?.state.look.hair === p?.state.look.hair &&
          prev.peer?.state.look.hairStyle === p?.state.look.hairStyle &&
          prev.peer?.state.look.tunic === p?.state.look.tunic &&
          prev.peer?.state.age === p?.state.age &&
          prev.peer?.state.outfit === p?.state.outfit &&
          prev.peer?.state.hasSword === p?.state.hasSword &&
          prev.peer?.state.hasShield === p?.state.hasShield &&
          prev.peer?.state.look.skin === p?.state.look.skin &&
          prev.bubble?.id === b?.id
        ) {
          return prev;
        }
        return { peer: p, bubble: b };
      });
    };
    sync();
    return subscribeOnline(sync);
  }, [peerId]);

  useFrame((_, rawDt) => {
    const r = root.current;
    if (!r) return;
    const p = onlineState.peers.find((x) => x.id === peerId);
    if (!p) {
      r.visible = false;
      return;
    }
    const st = p.state;
    const sameArea = st.roomKey === currentLocalRoomKey();
    r.visible = sameArea;
    if (!sameArea) return;

    const dt = Math.min(0.05, Math.max(0, rawDt));
    t.current += dt;
    const sp = stepRemoteSmooth(smooth.current, st, dt);
    smooth.current = sp;

    const A = anchors;
    if (!A.torso.current || !A.head.current || !A.lArm.current || !A.rArm.current) return;

    const walking = st.grounded && !st.swim && !st.rolling && !st.mounted && st.speed > 0.35;
    const running = walking && st.speed > 4.2;
    const d = sp.dashW;
    const runRatio = Math.min(1.25, st.speed / 5.4);
    const ce = walking ? Math.sin(sp.walkPhase) : 0;
    const stride = ce * (0.45 + Math.min(0.65, runRatio * 0.55)) * (1 + 0.18 * d);
    const holdingBomb = st.holding === "bomb";

    const swimLift = st.swim ? 0.55 + Math.sin(t.current * 2.2) * 0.05 : 0;
    const gaitLean = walking ? (d > 0.05 ? 0.28 + 0.16 * d : running ? 0.2 : 0.07) : 0;
    const rootPitch = st.rolling
      ? (t.current * 14) % (Math.PI * 2)
      : st.swim
        ? Math.min(1, st.speed / 1.6) * 0.72
        : !st.grounded && !st.mounted
          ? Math.max(-0.18, Math.min(0.18, -st.vy * 0.016))
          : gaitLean;
    const rootRoll = walking ? -ce * (running ? 0.05 : 0.03) : 0;

    // Player 1 native -Z forward convention: -rootPitch leans forward along -Z
    r.position.set(sp.x, sp.y + swimLift, sp.z);
    r.rotation.set(-rootPitch, sp.yaw, rootRoll, "YXZ");

    A.lBoot.current!.rotation.set(0, 0, 0);
    A.rBoot.current!.rotation.set(0, 0, 0);

    if (st.mounted) {
      // Seated riding pose (horse or bike)
      A.torso.current.position.set(0, 0.52 + Math.sin(t.current * 8) * (st.speed > 0.5 ? 0.03 : 0.008), 0);
      A.torso.current.rotation.set(-0.16, 0, 0);
      A.head.current.rotation.set(0.14, 0, 0);
      A.lLeg.current!.rotation.set(1.05, 0, -0.28);
      A.rLeg.current!.rotation.set(1.05, 0, 0.28);
      A.lShin.current!.rotation.set(-1.1, 0, 0);
      A.rShin.current!.rotation.set(-1.1, 0, 0);
      A.lArm.current.rotation.set(0.95, 0.15, -0.15);
      A.rArm.current.rotation.set(0.95, -0.15, 0.15);
      A.lFore.current!.rotation.set(0.55, 0, 0);
      A.rFore.current!.rotation.set(0.55, 0, 0);
    } else if (st.swim) {
      const sw = t.current * (2.4 + Math.min(1, runRatio) * 2.6);
      const kick = Math.sin(sw * 2);
      A.torso.current.position.set(0, 0.58, 0);
      A.torso.current.rotation.set(-0.1, Math.sin(sw) * 0.18, 0);
      A.head.current.rotation.set(0.55, 0, 0);
      A.lLeg.current!.rotation.set(-0.2 + kick * 0.35, 0, 0);
      A.rLeg.current!.rotation.set(-0.2 - kick * 0.35, 0, 0);
      A.lShin.current!.rotation.set(-0.35 - Math.max(0, -kick) * 0.45, 0, 0);
      A.rShin.current!.rotation.set(-0.35 - Math.max(0, kick) * 0.45, 0, 0);
      A.lArm.current.rotation.set(1.6 + Math.sin(sw) * 1.1, 0, -0.35);
      A.rArm.current.rotation.set(1.6 - Math.sin(sw) * 1.1, 0, 0.35);
      A.lFore.current!.rotation.set(0.45, 0, 0);
      A.rFore.current!.rotation.set(0.45, 0, 0);
    } else if (st.rolling) {
      A.torso.current.position.set(0, 0.46, 0);
      A.torso.current.rotation.set(-0.35, 0, 0);
      A.head.current.rotation.set(-0.45, 0, 0);
      A.lLeg.current!.rotation.set(1.25, 0, 0);
      A.rLeg.current!.rotation.set(1.25, 0, 0);
      A.lShin.current!.rotation.set(-1.65, 0, 0);
      A.rShin.current!.rotation.set(-1.65, 0, 0);
      A.lArm.current.rotation.set(1.1, 0, -0.3);
      A.rArm.current.rotation.set(1.1, 0, 0.3);
      A.lFore.current!.rotation.set(1.3, 0, 0);
      A.rFore.current!.rotation.set(1.3, 0, 0);
    } else if (!st.grounded) {
      const rise = Math.max(-1, Math.min(1, st.vy / 8.5));
      A.torso.current.position.set(0, 0.58, 0);
      A.torso.current.rotation.set(-0.08 + rise * 0.1, 0, 0);
      A.head.current.rotation.set(0.08, 0, 0);
      A.lLeg.current!.rotation.set(0.68 + rise * 0.18, 0, -0.06);
      A.rLeg.current!.rotation.set(-0.34 - rise * 0.12, 0, 0.06);
      A.lShin.current!.rotation.set(-1.05, 0, 0);
      A.rShin.current!.rotation.set(-0.48, 0, 0);
      A.lArm.current.rotation.set(0.55 + rise * 0.45, 0, -0.45);
      A.rArm.current.rotation.set(-0.35 + rise * 0.35, 0, 0.45);
      A.lFore.current!.rotation.set(0.58, 0, 0);
      A.rFore.current!.rotation.set(0.58, 0, 0);
    } else {
      const breath = Math.sin(t.current * 2.4) * 0.015;
      const bounce = walking ? (1 - Math.abs(ce)) * (running ? 0.055 : 0.028) : breath;
      A.torso.current.position.set(0, 0.58 + bounce - d * 0.03, 0);
      A.torso.current.rotation.set(
        -0.1 * d,
        walking ? -ce * (d > 0.2 ? 0.22 : running ? 0.16 : 0.09) : st.guard ? -0.35 : 0,
        0,
      );
      A.head.current.rotation.set(0.2 * d + (walking ? 0.08 : 0), st.guard ? 0.28 : 0, 0);
      const lLift = Math.max(0, ce);
      const rLift = Math.max(0, -ce);
      A.lLeg.current!.rotation.set(walking ? stride : 0, 0, 0);
      A.rLeg.current!.rotation.set(walking ? -stride : 0, 0, 0);
      const kneeLiftMul = running || d > 0.1 ? 1.15 + 0.25 * d : 0.72;
      A.lShin.current!.rotation.set(walking ? -0.08 - lLift * kneeLiftMul : -0.08, 0, 0);
      A.rShin.current!.rotation.set(walking ? -0.08 - rLift * kneeLiftMul : -0.08, 0, 0);

      if (holdingBomb) {
        A.lArm.current.rotation.set(2.85, 0, -0.18);
        A.rArm.current.rotation.set(2.85, 0, 0.18);
        A.lFore.current!.rotation.set(0.32, 0, 0);
        A.rFore.current!.rotation.set(0.32, 0, 0);
      } else {
        const armSwing = walking ? stride * (0.85 + 0.45 * d) : 0;
        const elbowBase = walking ? (running ? 0.72 : 0.42) + 0.35 * d : 0.24;
        if (st.guard) {
          A.lArm.current.rotation.set(1.38, 0.45, 0.18);
          A.lFore.current!.rotation.set(1.05, 0, 0);
        } else {
          A.lArm.current.rotation.set(-armSwing - 0.1 * d, 0, -0.22 + 0.08 * d);
          A.lFore.current!.rotation.set(elbowBase + Math.max(0, -ce) * 0.28, 0, 0);
        }
        A.rArm.current.rotation.set(armSwing - 0.1 * d, 0, 0.22 - 0.08 * d);
        A.rFore.current!.rotation.set(elbowBase + Math.max(0, ce) * 0.28, 0, 0);
      }
    }

    // Sword swing overlay
    if (st.swinging && !holdingBomb && !st.rolling) {
      const u = Math.max(0, Math.min(1, st.swingU));
      const s = u < 0.22 ? 0 : (u - 0.22) / 0.78;
      if (st.swingKind === 0) {
        A.rArm.current.rotation.set(2.05 - s * 1.45, -0.9 + s * 1.75, 0.35 - s * 0.55);
        A.rFore.current!.rotation.set(0.22 + (1 - s) * 0.35, 0, 0);
        A.torso.current.rotation.y = 0.34 - s * 0.68;
      } else if (st.swingKind === 1) {
        A.rArm.current.rotation.set(1.6 - s * 0.95, 0.9 - s * 1.75, -0.2 + s * 0.55);
        A.torso.current.rotation.y = -0.34 + s * 0.68;
      } else {
        A.rArm.current.rotation.set(2.7 - s * 2.25, 0, 0.12);
        A.torso.current.rotation.x = -0.1 + s * 0.32;
      }
    }

    if (handHold.current) handHold.current.visible = Boolean(st.hasSword && (st.swinging || st.holding === "sword"));
    if (shieldUpRef.current) shieldUpRef.current.visible = Boolean(st.hasShield && st.guard);
    if (shieldBackRef.current) shieldBackRef.current.visible = Boolean(st.hasShield && !st.guard);
    if (sheathRef.current) sheathRef.current.visible = Boolean(st.hasSword);
  });

  if (!snap.peer) return null;
  const st = snap.peer.state;

  return (
    <group ref={root} name={`online-peer-${peerId}`} userData={{ noCull: true }}>
      <group position={[0, 0.165, 0]}>
        <group scale={1.1}>
          <group position={[0, 0.04, 0]}>
            {/*
              Pose anchors. HeroProposalRig draws the visible body and copies each joint's rotation from these
              groups (the same invisible skeleton AuthoredHero mounts for Player 1). They were never mounted here,
              so anchors.torso/head/arms stayed null and the frame loop returned before moving this hero to the
              friend's position: the friend stayed at the world origin (0, 0, 0) and could not be seen.
            */}
            <group ref={anchors.torso} name="onlinePeerTorso">
              <group ref={anchors.head} name="onlinePeerHead" />
              {([-1, 1] as const).map((side) => (
                <group
                  key={side}
                  ref={side < 0 ? anchors.lArm : anchors.rArm}
                  position={[side * 0.228, 0.415, 0.01]}
                >
                  <group ref={side < 0 ? anchors.lFore : anchors.rFore} position={[0, -0.295, 0.01]}>
                    <group
                      ref={side < 0 ? anchors.lHand : anchors.rHand}
                      position={[side * -0.008, -0.262, 0.025]}
                    />
                  </group>
                </group>
              ))}
            </group>
            {([-1, 1] as const).map((side) => (
              <group key={side} ref={side < 0 ? anchors.lLeg : anchors.rLeg} position={[side * 0.14, 0.52, 0]}>
                <group ref={side < 0 ? anchors.lShin : anchors.rShin} position={[0, -0.32, 0]}>
                  <group ref={side < 0 ? anchors.lBoot : anchors.rBoot} position={[0, -0.33, -0.02]} />
                </group>
              </group>
            ))}
            <HeroLookCtx.Provider
              value={{
                look: st.look,
                gender: st.gender,
                plainLook: true,
                outfitOverride: st.outfit || undefined,
                // NUM-45: the remote player's own age (their saved progress is not sent, only this).
                questsOverride: st.age === "teen" ? { years: YEARS_ON } : {},
              }}
            >
              <HeroProposalRig refs={anchors} gear={gear} puppet />
            </HeroLookCtx.Provider>
            {/* NUM-45: the real hero sword, same mount as Player 1 / Player 2 (AuthoredHero, coopBuddy). */}
            <group ref={handHold} visible={false}>
              <group position={[0, -0.02, -0.04]} rotation={[Math.PI / 2, 0, 0]} scale={0.72}>
                <HeroSword />
              </group>
            </group>
            <group
              ref={shieldUpRef}
              visible={false}
              position={[-0.019, -0.161, 0.073]}
              rotation={[0.38, -0.045, 1.8]}
              scale={0.7}
            >
              <HeroShield burnable />
            </group>
            <group
              ref={shieldBackRef}
              visible={false}
              position={[0.025, 0.205, 0.232]}
              rotation={[0.1, 0, -0.15]}
              scale={0.4}
            >
              <HeroShield />
            </group>
            <group ref={sheathRef} visible={false} position={[0.14, 0.21, 0.22]} rotation={[-0.2, 0, -0.65]}>
              <mesh position={[0, -0.16, 0]}>
                <boxGeometry args={[0.055, 0.55, 0.09]} />
                <meshLambertMaterial color="#4a3220" />
              </mesh>
            </group>
          </group>
        </group>
      </group>
      {/* Ground contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} renderOrder={-1}>
        <circleGeometry args={[0.42, 16]} />
        <meshBasicMaterial color="#1a140c" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      {/* Overhead username nameplate */}
      <NameplateSprite name={snap.peer.name} micOn={st.micOn} y={2.35} />
      {/* 10-second overhead speech bubble */}
      {snap.bubble ? <ChatBubbleSprite bubble={snap.bubble} y={3.15} /> : null}
    </group>
  );
}

/** Shows the local player's own 10-second chat bubble above Player 1's head. */
function LocalSelfChatBubble() {
  const grp = useRef<THREE.Group>(null);
  const [bubble, setBubble] = useState<ActiveChatBubble | null>(() => onlineState.bubbles[onlineState.selfId] ?? null);

  useEffect(() => {
    const sync = () => {
      const next = onlineState.bubbles[onlineState.selfId] ?? null;
      setBubble((prev) => (prev?.id === next?.id ? prev : next));
    };
    sync();
    return subscribeOnline(sync);
  }, []);

  useFrame(() => {
    const g = grp.current;
    if (!g) return;
    g.position.set(live.x, live.y, live.z);
  });

  if (!bubble) return null;
  return (
    <group ref={grp} name="online-self-bubble" userData={{ noCull: true }}>
      <ChatBubbleSprite bubble={bubble} y={2.85} />
    </group>
  );
}

/**
 * Mounts inside WorldScene beside SplitCoopHost.
 * Renders nothing when disconnected so single-player and split-screen are 100% untouched.
 */
export function OnlinePlayersHost({ worldId }: { worldId: WorldId }) {
  const [connected, setConnected] = useState(onlineState.status === "connected");
  const [peerIds, setPeerIds] = useState<string[]>(() => onlineState.peers.map((p) => p.id));

  useEffect(() => {
    setOnlineWorldId(worldId);
  }, [worldId]);

  useEffect(() => {
    const sync = () => {
      setConnected(onlineState.status === "connected");
      const ids = onlineState.peers.map((p) => p.id);
      setPeerIds((prev) => (prev.join(",") === ids.join(",") ? prev : ids));
    };
    sync();
    return subscribeOnline(sync);
  }, []);

  if (!connected) return null;

  return (
    <group name="online-players-host">
      <LocalSelfChatBubble />
      {peerIds.map((pid) => (
        <RemoteHeroActor key={pid} peerId={pid} />
      ))}
    </group>
  );
}
