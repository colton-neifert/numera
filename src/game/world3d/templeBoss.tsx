/**
 * Run 246: which bespoke body a temple's last-room warden wears (Payton's boss list, docs/temple-plan.md).
 * Every one of these rides the shared warden fight rules in WorldCanvas (FoeBody); only body, title and tip change.
 * Only the generic wardens are swapped (grove, lake, ...). Sun Hollow keeps their own
 * hand-built bosses until Payton decides about them.
 */
import type { MutableRefObject } from "react";
import type { FangPose, FighterAct } from "./n64";
import { MossyBeetle, BEETLE_NAME, BEETLE_TIP } from "./beetle";
import { GiantCrab, CRAB_NAME, CRAB_TIP } from "./crab";
import { GiantFrog, FROG_NAME, FROG_TIP, FROG_SCALE } from "./frog";
import { RockGiant, ROCKGIANT_NAME, ROCKGIANT_TIP } from "./rockGiant";
import { MountainYeti, YETI_NAME, YETI_TIP } from "./yeti";
import { GiantRobotOwl, OWL_NAME, OWL_TIP } from "./clockOwl";
import { SillySkeletonKing, SKELETON_NAME, SKELETON_TIP } from "./skeletonKing";
import { MalverakBoss, MALVERAK_NAME, MALVERAK_TIP } from "./malverakBoss";

export const TEMPLE_BOSS_BODY: Record<string, { name: string; tip: string }> = {
  grove: { name: BEETLE_NAME, tip: BEETLE_TIP },
  lake: { name: CRAB_NAME, tip: CRAB_TIP },
  marsh: { name: FROG_NAME, tip: FROG_TIP },
  crater: { name: ROCKGIANT_NAME, tip: ROCKGIANT_TIP },
  grave: { name: SKELETON_NAME, tip: SKELETON_TIP },
  ridge: { name: YETI_NAME, tip: YETI_TIP },
  spire: { name: OWL_NAME, tip: OWL_TIP },
  // Run 253: the Far Tower's floor-7 warden was Onyx, the shadow dragon.
  // NUM-128 (Kal, Dec 22): the dragon is out of the story. The fight stays (beating "tower-warden" opens the way to
  // the top and the crystal), but it is the plain Hollow Warden now: no dragon body, name or tip.
  tower: { name: "The Hollow Warden", tip: "The tower warden guards the stairs to the top. Watch for its swing, then strike!" },
  // The castle keep: King Malverak, the last fight of the main story.
  keep: { name: MALVERAK_NAME, tip: MALVERAK_TIP },
};

/** True when this foe is a temple's special warden. */
/** Run 273: only the Giant Frog is larger than the default warden. Other temple bosses stay 1. */
export function templeBossScale(worldId: string) {
  return worldId === "marsh" ? FROG_SCALE : 1;
}

/** Lunge / tongue reach in meters. Scales with the frog so the tell still matches the hit. */
export function templeBossSwipe(worldId: string, base = 3.8) {
  return base * templeBossScale(worldId);
}

export function isTempleBoss(worldId: string, kind: string) {
  return kind === "warden" && worldId in TEMPLE_BOSS_BODY;
}
export function templeBossName(worldId: string) {
  return TEMPLE_BOSS_BODY[worldId]?.name ?? "The Hollow Warden";
}

export function TempleBossBody({ worldId, seed, poseRef, act }: { worldId: string; seed: number; poseRef: MutableRefObject<FangPose>; act?: FighterAct }) {
  if (worldId === "lake") return <GiantCrab seed={seed} poseRef={poseRef} act={act} />;
  if (worldId === "marsh") return <GiantFrog seed={seed} poseRef={poseRef} act={act} />;
  if (worldId === "crater") return <RockGiant seed={seed} poseRef={poseRef} act={act} />;
  if (worldId === "grave") return <SillySkeletonKing seed={seed} poseRef={poseRef} act={act} />;
  if (worldId === "ridge") return <MountainYeti seed={seed} poseRef={poseRef} act={act} />;
  if (worldId === "keep") return <MalverakBoss seed={seed} poseRef={poseRef} act={act} />;
  if (worldId === "spire") return <GiantRobotOwl seed={seed} poseRef={poseRef} act={act} />;
  return <MossyBeetle seed={seed} poseRef={poseRef} act={act} />;
}
