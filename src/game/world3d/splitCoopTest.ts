/**
 * NUM-45 SPLIT_COOP (Run 545): window.__gameTest.split — QA hook to toggle 2-player split screen, read both players
 * and cameras, drive Player 2 without a second controller, and read the per-view draw calls.
 */
import { live } from "./live";
import { heightAt } from "./field";
import { splitCoop, setSplitScreen } from "./splitCoop";
import { isPerfTrimmed } from "./splitCoopRender";
import { NO_INPUT, type CoopInput } from "./splitCoopRules";

export type SplitTestApi = {
  on: (v: boolean) => void;
  get: () => Record<string, unknown>;
  input: (p: Partial<CoopInput> | null) => void;
  /** Run 546: put Player 2 at (x, z) on the ground (QA: walk into water, stand by a wall). */
  p2At: (x: number, z: number, yaw?: number) => void;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

export const splitTestApi: SplitTestApi = {
  on: (v) => setSplitScreen(v),
  p2At: (x, z, yaw) => {
    splitCoop.p2 = { ...splitCoop.p2, x, z, y: Math.max(splitCoop.p2.y, heightAt(x, z)), vy: 0, grounded: false, swim: false, yaw: yaw ?? splitCoop.p2.yaw };
  },
  input: (p) => {
    splitCoop.testInput = p ? { ...NO_INPUT, ...p } : null;
  },
  get: () => ({
    on: splitCoop.on,
    layout: splitCoop.layout,
    trimmed: isPerfTrimmed(),
    p1: { x: r2(live.x), y: r2(live.y), z: r2(live.z) },
    p2: { x: r2(splitCoop.p2.x), y: r2(splitCoop.p2.y), z: r2(splitCoop.p2.z), yaw: r2(splitCoop.p2.yaw), grounded: splitCoop.p2.grounded, swings: splitCoop.p2.swings, jumps: splitCoop.p2.jumps, swim: splitCoop.p2.swim, wade: splitCoop.p2.wade, hits: splitCoop.p2Hits },
    cam2: { x: r2(splitCoop.cam2Pos.x), y: r2(splitCoop.cam2Pos.y), z: r2(splitCoop.cam2Pos.z), yaw: r2(splitCoop.cam2.yaw), pitch: r2(splitCoop.cam2.pitch), keep: r2(splitCoop.cam2Keep) },
    room: splitCoop.room,
    syncs: splitCoop.syncs,
    p2Pad: splitCoop.p2Pad,
    calls: { ...splitCoop.stats, total: splitCoop.stats.p1Calls + splitCoop.stats.p2Calls },
  }),
};
