/**
 * Run 430 OVERHEAD_TALK (Payton 12/9): Oakstead folk say short things out loud now and then, as plain thin words
 * floating over their heads (ambientTalk.ts). Only folk near the hero talk, at most MAX_SHOWN at once (one small
 * sprite each, cheap on iPad), and people in the same little scene take turns so a chat reads back and forth.
 * Reactions (reactions.ts: "Whoa, watch it!" when a sword, bomb or arrow comes close) show first, for anyone.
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
import { reactSay, tickReactions, SHOW_S as REACT_S } from "./reactions";
import { villagerReact } from "../ambience";

/** Folk in one scene talk in turns. */
const GROUP: Record<string, string> = { dot: "lap", fen: "lap", pim: "tag", lulu: "tag", gus: "chat", hilda: "chat" };
const IDS = Object.keys(AMBIENT);
/** Women and girls among the talkers (babble voice type). */
const FEM = new Set(["dot", "lulu", "hilda", "nora", "wren", "nell"]);

type St = { next: number; left: number; i: number; text: string; mood: Mood };

export function OverheadTalk() {
  const sprites = useRef<(THREE.Sprite | null)[]>([]);
  const mats = useMemo(() => Array.from({ length: MAX_SHOWN }, () => new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: true, fog: false }) /* Run 452 (Payton t1304u): walls hide the words */), []);
  const st = useRef<Record<string, St>>({});
  const said = useRef<Record<string, string>>({});
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.1);
    const quiet = Boolean(live.house) || live.paused || Boolean(live.cine);
    tickReactions(dt);
    const out: { id: string; text: string; alpha: number; react: boolean }[] = [];
    // Reactions first.
    for (const id in reactSay) {
      const p = live.npcPos[id];
      const r = reactSay[id]!;
      if (!p || quiet || out.length >= MAX_SHOWN || Math.hypot(live.x - p.x, live.z - p.z) > TALK_NEAR + 5) continue;
      const key = r.text + "|" + r.mood;
      if (said.current[id] !== key || r.left > REACT_S - 0.05) {
        // Run 457 VILLAGER_REACT (Payton t1404u): a mumbly "hey! whoa, watch it!" reaction in this person's voice type (2 clips each,
        // random, with a cooldown) instead of the ordinary talk mumble.
        if (said.current[id] !== key) villagerReact(npcVoice(id, { kid: p.kid, fem: FEM.has(id) }).type);
        said.current[id] = key;
      }
      const s = st.current[id];
      if (s && s.left > 0) s.left = 0;
      out.push({ id, text: r.text, alpha: Math.min(1, r.left / 0.35, (REACT_S - r.left) / 0.12), react: true });
    }
    for (const id in said.current) if (!reactSay[id]) delete said.current[id];
    const busy = new Set<string>();
    let talking = 0;
    for (const id of IDS) {
      let s = st.current[id];
      if (!s) s = st.current[id] = { next: 1.5 + (id.charCodeAt(0) % 7), left: 0, i: -1, text: "", mood: "neutral" };
      const p = live.npcPos[id];
      const near = p && !quiet && Math.hypot(live.x - p.x, live.z - p.z) < TALK_NEAR;
      if (s.left > 0) {
        s.left -= dt;
        if (!near || (live.talking && live.talkNpc === id) || reactSay[id]) s.left = Math.min(s.left, 0.3);
        if (s.left > 0) {
          talking++;
          if (GROUP[id]) busy.add(GROUP[id]!);
        }
      } else if (near) s.next -= dt;
    }
    for (const id of IDS) {
      const s = st.current[id]!;
      if (s.left > 0 || s.next > 0 || talking + out.length >= MAX_SHOWN) continue;
      const p = live.npcPos[id];
      if (!p || quiet || Math.hypot(live.x - p.x, live.z - p.z) >= TALK_NEAR || reactSay[id]) continue;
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
      talking++;
      const d = Math.hypot(live.x - p.x, live.z - p.z);
      playBabble(npcVoice(id, { kid: p.kid, fem: FEM.has(id) }), s.mood, 0.5 * Math.max(0.15, 1 - d / TALK_NEAR));
    }
    for (const id of IDS) {
      const s = st.current[id]!;
      if (s.left <= 0 || out.length >= MAX_SHOWN || reactSay[id]) continue;
      out.push({ id, text: s.text, alpha: Math.min(1, s.left / 0.45, (SHOW_S - s.left) / 0.35), react: false });
    }
    for (let k = 0; k < MAX_SHOWN; k++) {
      const sp = sprites.current[k] ?? null;
      if (!sp) continue;
      const o = out[k];
      const p = o ? live.npcPos[o.id] : undefined;
      if (!o || !p) {
        sp.visible = false;
        continue;
      }
      const pose = SCENE_POSE[o.id];
      const base = p.kid ? 1.22 : 2.08;
      const y = heightAt(p.x, p.z) + (pose?.sit ? base - (p.kid ? 0.2 : 0.62) + 0.28 + (pose.lift ?? 0) : base);
      const far = Math.hypot(live.x - p.x, live.z - p.z);
      const dist = Math.max(0, Math.min(1, (TALK_NEAR + (o.react ? 5 : 0) - far) / 3));
      sp.position.set(p.x, y + (o.react ? 0.08 : 0.03), p.z);
      setThinWords(sp, o.text, o.alpha * dist, o.react ? 0.28 : p.kid ? 0.22 : 0.25, o.react ? "#fff1b8" : undefined);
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
