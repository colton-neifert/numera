/**
 * Run 430 OVERHEAD_TALK (Payton 12/9): Oakstead folk say short things out loud now and then, as plain thin words
 * floating over their heads (ambientTalk.ts). Only folk near the hero talk, at most MAX_SHOWN at once (one small
 * sprite each, cheap on iPad), and people in the same little scene take turns so a chat reads back and forth.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { AMBIENT, GAP_S, MAX_SHOWN, nextSnip, SHOW_S, TALK_NEAR } from "../ambientTalk";
import { SCENE_POSE } from "../sceneFolk";
import { npcVoice, playBabble, type Mood } from "../babble";
import { setThinWords } from "./overheadWords";

/** Folk in one scene talk in turns. */
const GROUP: Record<string, string> = { dot: "lap", fen: "lap", pim: "tag", lulu: "tag", gus: "chat", hilda: "chat" };
const IDS = Object.keys(AMBIENT);

type St = { next: number; left: number; i: number; text: string; mood: Mood };

export function OverheadTalk() {
  const sprites = useRef<(THREE.Sprite | null)[]>([]);
  const mats = useMemo(() => Array.from({ length: MAX_SHOWN }, () => new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false })), []);
  const st = useRef<Record<string, St>>({});
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.1);
    const quiet = Boolean(live.house) || live.paused || Boolean(live.cine);
    const busy = new Set<string>();
    const shown: string[] = [];
    for (const id of IDS) {
      let s = st.current[id];
      if (!s) s = st.current[id] = { next: 1.5 + (id.charCodeAt(0) % 7), left: 0, i: -1, text: "", mood: "neutral" };
      const p = live.npcPos[id];
      const near = p && !quiet && Math.hypot(live.x - p.x, live.z - p.z) < TALK_NEAR;
      const talkingTo = live.talking && live.talkNpc === id;
      if (s.left > 0) {
        s.left -= dt;
        if (!near || talkingTo) s.left = Math.min(s.left, 0.3);
        if (s.left > 0) {
          shown.push(id);
          if (GROUP[id]) busy.add(GROUP[id]!);
        }
      } else if (near) s.next -= dt;
    }
    for (const id of IDS) {
      const s = st.current[id]!;
      if (s.left > 0 || s.next > 0 || shown.length >= MAX_SHOWN) continue;
      const p = live.npcPos[id];
      if (!p || quiet || Math.hypot(live.x - p.x, live.z - p.z) >= TALK_NEAR) continue;
      if (live.talking && live.talkNpc === id) continue;
      const g = GROUP[id];
      if (g && busy.has(g)) {
        s.next = 0.8;
        continue;
      }
      const n = nextSnip(id, s.i);
      if (!n) continue;
      s.i = n.i;
      s.text = n.snip.text;
      s.mood = n.snip.mood;
      s.left = SHOW_S;
      s.next = GAP_S[0] + Math.random() * (GAP_S[1] - GAP_S[0]);
      if (g) busy.add(g);
      shown.push(id);
      const d = Math.hypot(live.x - p.x, live.z - p.z);
      playBabble(npcVoice(id, { kid: p.kid, fem: FEM.has(id) }), s.mood, 0.5 * Math.max(0.15, 1 - d / TALK_NEAR));
    }
    for (let k = 0; k < MAX_SHOWN; k++) {
      const sp = sprites.current[k] ?? null;
      const id = shown[k];
      if (!sp) continue;
      if (!id) {
        sp.visible = false;
        continue;
      }
      const s = st.current[id]!;
      const p = live.npcPos[id]!;
      const pose = SCENE_POSE[id];
      const base = p.kid ? 1.22 : 2.08;
      const y = heightAt(p.x, p.z) + (pose?.sit ? base - (p.kid ? 0.2 : 0.62) + 0.28 + (pose.lift ?? 0) : base);
      const fade = Math.min(1, s.left / 0.45, (SHOW_S - s.left) / 0.35);
      const far = Math.hypot(live.x - p.x, live.z - p.z);
      const dist = Math.max(0, Math.min(1, (TALK_NEAR - far) / 3));
      sp.position.set(p.x, y + Math.min(1, (SHOW_S - s.left) / 0.35) * 0.06, p.z);
      setThinWords(sp, s.text, fade * dist, p.kid ? 0.22 : 0.25);
    }
  });
  return (
    <group>
      {mats.map((m, k) => (
        <sprite key={k} ref={(el) => void (sprites.current[k] = el)} material={m} visible={false} renderOrder={20} />
      ))}
    </group>
  );
}

/** Women and girls among the talkers (babble voice type). */
const FEM = new Set(["dot", "lulu", "hilda", "nora", "wren"]);
