import { invertRightStickX, invertRightStickY, padAwareLookX, padAwareLookY } from "../cameraSettings";
import { allTemplesClear } from "../templePlan";
import { quickSel } from "../quickSelect";
import { worldMap } from "../worldMap"; // NUM-54 D-pad quick-select
import { lockAimPoint } from "../lockAim"; // NUM-54 lock-on + RT auto-aim
import { MALVERAK_BEATEN } from "./storyCines";
import { FLIPPERS_QUEST, hasFlippers, stepDiveDepth, swimSpeedMul } from "../flippers";
import { FolkLife } from "./folkLife";
import { NpcLife } from "./freeNpcLife";
import { VillagerReact } from "./VillagerReact";
import { tickFast, MEAL, KNOCK_R, DOWN_S } from "./folkRules";
import { folkFoeSpots, folkDown, folkPhase } from "./folkSites";
import { CORE as ISLE_CORE, ISLAND_ON, collideVolcanoCrags, islandStep } from "./island/islandShape";
import { collideValleyMarks } from "./island/valleyMarkRules";
import { collideVolcanoPolish } from "./island/volcanoPolishRules";
import { remapIsleSave } from "./isleSave";
import { GOGGLES_QUEST, goggleView, hasGoggles } from "../goggles";
import { hasTimeFreezer, TF_QUEST } from "../timeFreeze";
import { autoAssignC } from "../cButtons";
import { payOnce } from "./discovery";
import { MAIL_UI } from "../features";
import { Dollhouse } from "./dollhouse";
import { miniHidesHud } from "./minigame";
import { FieldSpots } from "./fieldSpots";
import { FLIP_DUR, applyFlip } from "./fangFlip";
import { HorseCourse, hurdleAhead, hurdleBlock, lastJumped } from "./horseCourse";
import { MapleRace } from "./mapleRace";
import { KneeBall } from "./KneeBall";
import { KneeBallAim } from "./kneeBallAim";
import { restoreKneeCameraFov, updateKneeCamera } from "./kneeBallCamera";
import { DarkWoods } from "./darkWoods";
import { MossCine } from "./mossMeetCine";
import { ShortCine } from "./shortCine";
import { StoryCine } from "./StoryCine";
import { MoldCine } from "./MoldCine";
import { HorseDust } from "./horseDust";
import { HideCine } from "./pipHideoutCine";
import { SapphireCine } from "./pipCrystalCine";
import { SapphireBell } from "./sapphireBellArt";
import { flyAxes } from "./sapphireBell";
import { LakeLever } from "./lakeLeverArt";
import { CrystalCave } from "./pipCrystalArt";
import { collideCrystal, CRYSTAL_AT } from "./pipCrystal";
import { GemDive, dive, startDive } from "./gemDive";
import { PantryWorld, stepPantry } from "./pantryPlay";
import { ForageWorld, stepForage } from "./forage";
import { stepWindWorkshop } from "./island/windWorkshop";
import { stepShirtReact } from "./shirtReact";
import { fireRingR, stepMagic } from "../skills";
import { glideSink, GLIDE_SPEED_MUL, kiteCanOpen, kiteCanReopen, heroAloftForFoe, kiteStaminaCost, kiteBlocked, fallTop, landingDamage, ventTargetVy } from "./glideRules";
import { swordLocked } from "./num95Rules";
import { sneakTarget, dramaSlowmo, sneakSwingStep, updateSneakPrompt, consumeSneakStrikeTap } from "./combatFeel557";
import { FallenSticks } from "./FallenSticks";
import { HEN_GLIDE_SPEED_RATIO, HEN_GLIDE_SINK_MUL } from "./num95a2Rules";
import { JailInside, JailRealm, JailOutside, collideJail, collideJailGate, stepJail } from "./jailQuest";
import { FireRing } from "./fireRing";
import { GrowMagic } from "./growMagic";
import { collideGrowWall, groveWayOpen, growWallSite } from "./growRules";
import { LightMagic } from "./lightMagic";
import { DashMagic } from "./dashMagic";
import { collideDashGap, dashPath, dashWayOpen } from "./dashRules";
import { SparkMagic } from "./sparkMagic";
import { collideSparkShelf, sparkPath, sparkWayOpen } from "./sparkRules";
import { softDot } from "./softDot";
import { SledGate, SledHill, collideSled, collideSledGate, onSledHill, stepSled, trySledJump, watchIsleSled } from "./sledHill";
import { sledFlipPose } from "./sledShape";
import { FreeSledShield } from "./sledHill";
import { consumeSledCombo } from "../sledCombo";
import { startFreeSled, stepFreeSled } from "./freeSled";
import { updateSledCombo } from "../input";
import { FLIP_G, FLIP_LAND, FLIP_PRE, FLIP_RFOOT, FLIP_VY, backflipPose, flipArcY, flipSpin } from "./heroFlip";
import { LEAP_AX, LeapfrogBoy, boyAt, startLeap, stepLeap } from "./leapfrog";
import { CHEST_TIMES, chestKindOf } from "./chestFeel";
import { collideCastleField, watchCastleField, FIELD_NAME, fieldGateOut } from "./castleField";
import { FireNear } from "./fireNear";
import { regionEase } from "./regionGrade";
import { climateGrade } from "./island/climate";
import { weatherZoneAtmos } from "./island/weatherZoneRules";
let wzLastT = 0;
/** Run 538: seconds since the last weather-zone step (the lighting frame has no dt argument). */
function weatherZoneDt() {
  const now = performance.now();
  const dt = wzLastT ? (now - wzLastT) / 1000 : 0;
  wzLastT = now;
  return dt;
}
import { collideLakeRocks, lakeWadeAt } from "./lakePool";
import { bottleUse, ReviveHeart } from "./bottles";
import { fireHook, tickHook, HookFx, HookPosts, assistFieldRingAim } from "./hookshot";
import { flightAt, landBalloon, tickBalloonHome } from "./balloonFlight";
import { fillRed, healRed, keepYellow } from "../kitchen106";
import { BIKE_RUN, BIKE_BURST } from "./bigDaddy";
import { bikeHillBlocked } from "./bikeRide";
import { pinHeroToRaft, stepRaft } from "./raftPlay";
import { BikeNear } from "./BigDaddyBike";
import { chartPose } from "./balloonChart";
import { STYLE_ATMOS } from "./dungeonStyles";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { installTimeScale } from "./timeScaleLoop";
import { arrowTimeMul } from "../timeScale";
import * as THREE from "three";
import type { Encounter, WorldId } from "../types";
import { ENEMIES } from "../content";
import { fangFieldHits, isRegionalFang, isWolfishFoe } from "./fangTypes";
import { fieldFoeVoice, fieldVoiceFamily, foeDeathBoom } from "../enemyVoices";
import { useGame, shieldFacing, worldUnlocked } from "../store";
import { revealItem } from "../items";
import { chestItemAlreadyOwned, OWNED_CHEST_RUPEES } from "../relics";
import { footContacts } from "../sfxSched";
import { soundCue } from "./heroFace";
import { sfx, playClip, heroVoice, playHeroVocal, setShieldMetalProbe, foeHitSfx } from "../audio";
import { HeroActionAudio } from "./HeroActionAudio";
import { setSmashBreakSound } from "./smash";
import { npcsIn, npcById, passerBy } from "../dialogue";
import {
  bindGameKeys,
  consumeBomb,
  consumeBombThrow,
  consumeBombDrop,
  consumeJump,
  consumeDrop,
  jumpPressT,
  consumeSit,
  consumeWheelie,
  peekJump,
  consumeSwing,
  flushInputs,
  consumeTalk,
  consumeTalkOrSpare,
  consumeThrow,
  consumeCamAlign,
  consumeTarget,
  consumeTargetNext,
  consumeSlide,
  injectedKeys,
  isSprintHeld,
  isWadePush,
  isPad,
  isShieldHeld,
  isBombHeld,
  isSwingHeld,
  isTalkHeld,
  lookAxes,
  lookDrag,
  aimLookY,
  padLookY,
  padLookX,
  aimLookX,
  moveAxes,
  queueJump,
  isJumpHeld,
  jumpHeldFor,
  isBrakeHeld,
  isSlideHeld,
} from "../input";
import { beginTalk, doorNeedsMath, noteMathAsked } from "../mathSpots";
import { setNpcSolid } from "./npcSolid";
import { WandChest } from "./wandChest";
import { SpinGlow } from "./spinGlow";
import { hasLearnedSpin, stepHurricaneSpin } from "../hurricaneSpin";
import { SwordTrail } from "./swordTrail";
import { BallTrail } from "./ballTrail";
import { ForestPocket, clampForestCam } from "./forestPocket";
import { Deepwood, clampDeepCam, collideDeep, onDeepwood, stepDeep, watchIsleDeep } from "./deepwood";
import { rumble } from "../rumble";
import { nextSwordHit, playSlot } from "../sfxSlots";
import { fieldHitSound } from "../hitSounds";
import { live, MORNING_8, gameClock, duskAmt } from "./live";
import { HeroBedAnimator } from "./BedRoutines";
import { roomFlip } from "./roomFinds";
import { actionLabel } from "../actionLabel";
import { rankTargets, nextTarget, TARGET_BREAK, type TargetCand, type TargetKind } from "./targeting";
import { HeroBoom, HeroBomb, SquareBomb, ThrowKnife } from "./heroes";
import { GetItemAloft } from "./getItemAloft";
import { getStoryEnv, RIM_AMOUNT } from "./mats";
import { stepGroundAt } from "./stepGround";
import { clearHeroFootprints, HeroFootprints, heroFootstep } from "./HeroFootprints";
import { heightAt, pondU, pondWetU, mainPondSwimY, bigLakeSwimY, inBigLake, seaSwimY, inIslandSea, inMainPondBasin, MAIN_SWIM_SINK, gorgeSwimY, inGorgeRiver, onGorgeSlab, gorgeSlabDeckY, standingInWater, footKind, footCall, spawnOnField, fieldActors, isBossKind, isDungeon, WORLD_TINT, treeSolids, treeBranchPerch, TRUNK_TOP_FALLBACK, ROCKS, rockGone, rockRadius, rockHeight, climbOnRocks, grottoDrop, TREE_HOME, TREE_HOUSE_H, TREE_HW, TREE_HD, VX, VZ, VR, POND, DOCK, KEEP_Z, inCastleField, castleFieldD, CASTLE_FIELD, JAIL_Z, SNOW_AT, moatRing, onDrawbridge, drawbridgeDeckY, onStreamBridge, streamBridgeDeck, onKeepBridge, keepBridgeDeck, moatGate, vPull, oakHillFallCliffLift } from "./field";
import { GrassTerrain } from "./painted";
import { N64Grove, N64Foe, foeRand, FallingApples, fallenTrees, treeKey, type FangPose } from "./n64";
import { bounce, bouncePlan, bounceStep, bounceReset, BLADE_REACH } from "./swordBounce"; // Run 451 SWORD_BOUNCE
import { chopHit } from "./treeChop";
import { TreeChopFx } from "./TreeChopFx";
import {
  N64Hero,
  N64Person,
  N64Horse,
  AppleOrchard,
  N64Sign,
  N64Note,
  N64Gossip,
  N64Well,
  SongAura,
  RupeeMesh,
  HeartContainerMesh,
  rupeeTintFor,
} from "./actors";
import { LootPickup } from "./lootMesh";
import { GroundPickupTicker } from "./GroundPickupTicker";
import { offerPickup, dropPrompt } from "../groundPickup";
import { isLootKind, isPartId, PARTS } from "../loot";
import {
  HOUSES,
  houseLive,
  houseSize,
  doorOutSpot,
  doorInWalk,
  interiorHalf,
  tryHouse,
  collideHouses,
  camNudge,
  collideInterior,
  collideFurniture,
  collidePeople,
  Houses,
  HouseInterior,
  Campfires,
  CAVE_MOUTH,
  bunkSpots,
  innStairLift,
  townGalleryLift,
  innStairArrive,
  homeMailSpot,
  roofAt,
  GATE_PASS_HALF,
  KEEP_ALTAR,
  KEEP_INNER,
  clampHouseCam,
  indoorHeadLimit,
} from "./house";
import { camPitchCap, camWall, sweepCamera3D } from "./camTerrain";
import { checkFallRescue, makeSafeSpot, recordSafeGround } from "./fallRescue";
import { edgeFallRespawn, edgeMoveLimit, edgeSD, edgeSafeSpotOk } from "./worldEdgeRules";
import { clampPitch, elevOf, lookUpExtra, pitchPos, tiltUp } from "./camLookUp";
import { sunDirAt } from "./sunPath";
import {
  Village,
  DungeonMouths,
  PondWater,
  collideVillage,
  collideGates,
  TEMPLE_GATES,
  SECRET_MOUTHS,
  ARC_MOUTHS,
  collideArchCrags,
  worldGateOpen,
  mouthFront,
  noFieldArch,
  PADDOCK,
  inVillage,
  villageTrace,
  allFenceRuns,
} from "./village";
import type { GemId } from "../content";
import { BiomeDress } from "./biome";
import { PlaceholderCheck } from "./kidRig";
import { MeadowArt, collideKeep, collideRanges, collideFountain } from "./meadowArt";
import { VillageScenery } from "./villageArt";
import { TownLife, PondLife } from "./townLife";
import { Ranch } from "./ranch";
import { HenFx } from "./henFx";
import { RANCH } from "./ranchRules";
import { CornMaze } from "./CornMaze";
import { DarkGroves108 } from "./DarkGroves108";
import { woodsShadeEase, woodsShadeGrade, regionMoodEase, regionMoodGrade } from "./darkGroves108";
import { CORN_MAZE_CENTER, collideCornMaze } from "./cornMazeRules";
import { isCornMazeActive, stepCornMazeRun } from "./cornMazeActs";
import { checkKneeInterruptions, endKneeBall, followKneeHero, kneeCameraJump, kneePlay } from "./kneeBallActs";
import { refDragLocked } from "./kneeRefDrag";
import { kneeLive, kneeStandingUp } from "./kneeBallLive";
import { QuietReturn } from "./quietReturn";
import { lastRoomZ } from "./dungeonLayout";
import { Ashmaw } from "./ashmaw";
import { Brinecoil, brineCamDesired, brineCamFinal, brineCamLook, brineMood } from "./brinecoil";
import { Thornmantis } from "./thornmantis";
import { DungeonShell, DungeonGem, clampDungeon, dungeonGemSpot } from "./dungeon";
import { StoryPickup } from "./storyPickup";
import {
  PUZZLES,
  resumeRuntime,
  collideBlocks,
  collideDoors,
  nearestBlock,
  shoveBlock,
  platesSatisfied,
  doorOpen,
  keyVisible,
  chestAlreadyLooted,
  chestKeyOk,
  qaForgetChest,
  shrineOpened,
  openShrine,
  chestSaveId,
  markChestOpen,
  chestTier,
  type PuzzleRuntime,
} from "./puzzles";
import { HiddenSecrets, RainFall, TreasureChest } from "./secrets";
import { PuzzleLayer } from "./puzzleLayer";
import { DungeonTraps, trapHeight, trapSink, onIce } from "./dungeonTraps";
import { DebrisBursts } from "./debrisBurst";
import { sigAtmos } from "./templeSig";
import { MysteryLayer } from "./mysteryLayer";
import { AmbientBugs } from "./ambientBugs";
import { Clues } from "./clues";
import { WorldPolish, puffAt, splashAt, crackAt, sparkAt, chipAt, heroShieldSpark, setSparkShieldProbe } from "./fx";
import { swordMaterial } from "./swordFx";
import { slamRingAt } from "./slamRing";
/** Run 50: when each bomb's next fuse crackle is due (playT seconds). */
const fuseNext = new WeakMap<object, number>();
import { nearLadder, startClimb, hopOffLadder, fieldLadders, snapToLadder, ladderDeckFloor, NO_TOP_EXIT } from "./climb";
import { beginZip, stepZip } from "./zipPlay";
import { gateItems } from "./itemStow";
import { HeartPlay } from "./heartPlay";
import { grottoCam } from "./lakeLever";
import { TREASURE_REALM, TREASURE_AT, collideRoom, FREEZE_S, bladeMult, swingRate, runScale } from "./lakeTreasure";
import { TreasureRoom, FrozenFoes, StaffHeal } from "./lakeTreasureArt";
import { ValeFeel, creekLift, collideFall, collideCreek, collideLog, collideGlade, collideStone } from "./valeFeel";
import { YearsMark, houseLift, SleighPass } from "./years";
import { Moments } from "./moments";
import { Terraces, terraceLift, collideTerrace, onTerraceStairs } from "./terraces";
import { fieldLedgeLift } from "./fieldLedges";
import { FieldLedges } from "./fieldLedgeArt";
import { SecretCave, collideSecret } from "./secretCave";
import { BladeAltars } from "./bladeAltars";
import { noteFoe } from "../companion";
import { ShadowClone, ShadowDeathClouds, isShadowBoss, shadowDeathPhase, shadowFallU, spawnShadowCloud, setShadowFlashSkip } from "./shadowCloneLook";
import { TempleBossBody, isTempleBoss, templeBossName, TEMPLE_BOSS_BODY, templeBossScale, templeBossSwipe } from "./templeBoss";
import { towerOutSpot, collideFarTower, farBalconyFloor, FD_TOWER, FD_GROUP_SINK } from "./farDoor";
import { FarTowerTop } from "./farTowerTopArt";
import { ReturnGates, collideReturn } from "./returnGates";
import { Nooks, collideNooks } from "./nooks";
import { Curious } from "./curious";
import { climbTopAt, startLedge, ledgeAt } from "./ledgeClimb";
import { LedgeStones } from "./ledgeStones";
import { ClimbSteps } from "./climbSteps";
import { ClimbRoom } from "./climbRoom";
import { aiming } from "./aimReticle";
import {
  aimCamOffset,
  aimDirection,
  airBlend,
  arrowSpeed,
  castAimRay,
  FOE_AIM_HEIGHT,
  FOE_AIM_LOOKAHEAD,
  FOE_AIM_RADIUS,
  freshBowButton,
  freeAimVelocity,
  lockLaunchVelocity,
  arrowSafetyExpired,
  stepBowButton,
  stepDraw,
  turnAim,
} from "../bowAim";
const aimPose = { eye: new THREE.Vector3(), look: new THREE.Vector3() };
const aimLook = new THREE.Vector3();
const aimOn = { v: false };
const aimDirV = new THREE.Vector3();
const aimDirGoal = new THREE.Vector3();
const aimRayO = new THREE.Vector3();
const bowBtn = freshBowButton();
const songCamOn = { v: false };
const songLook = new THREE.Vector3();
const songLookTarget = new THREE.Vector3();

import { ClimbWalls, collideWalls, grabWall, startWall, stepWall, dropWall, ledgeLift } from "./walls";
import { Palisade, collidePalisade } from "./palisade";
import { collideMoat, collideCastleGate } from "./moat";
import { collidePlains } from "./plainsArt";
import { stallCamProbe, collideCastle, stepCastleShop } from "./castleYard";
import { MarketTown, MarketRealm, collideMarket, marketCamOn, marketLaneCam, MARKET_CAM, marketArrive, pushOutMarketHouses } from "./market";
import { MARKET } from "./marketShape";
import { TravelingTraders } from "./traders";
import { MalverakAmbushers } from "./MalverakAmbushers";
import { isTraderId } from "./traderRules";
import { openTrader } from "./traderShop";
import { RoundCity } from "./cityArt";
import { collideCity } from "./cityShape";
import { NewTown } from "./NewTown";
import { NEW_TOWN, collideNewTown } from "./newTownRules";
import { collideDuskspireCastle, nearDuskspireDoor, nearSoundFerry, DUSKSPIRE } from "./duskspireCastleRules";
let duskspireReturn = false;
import { collideAlderhaven, ALDERHAVEN_NPCS, alderhavenInteract } from "./alderhavenRules";
import { HERO_HOME_SPAWN } from "./newTownRules";
import { collideRegions, stepRegions } from "./greatRegions";
import { collideRidge, watchRidgeGate } from "./ridgeData";
import { CASTLE, FIELD_LEDGES_ACTIVE } from "./openWorld";
import { OAK_HILL } from "./oakHill";
import { OakHillArt } from "./oakHillArt";
import { OakScatter } from "./OakScatter";
import { WildRocks } from "./wildRocks";
import { watchFieldHub } from "./fieldHub";
import { collideFieldProps } from "./oakField";
import { darkWorld } from "./darkProps";
import { HipLantern, lanternWorld, RelicHazards } from "./relicPlay";
import { EmberBats } from "./emberBat";
import { ForestFoes } from "./forestFoes";
import { CompendiumFoes } from "./compendium/CompendiumFoes";
import { Soldiers, soldiersOn } from "./soldiers/Soldiers";
import { ArcheryRange, arrowMeetsProp, settleArrow } from "./ArcheryRange";
import { wearHit, swordHitMult, shieldBlocked, heroShieldIsMetal, shieldBurnedUp, meleeGear, bowGear, gearAttackMult, wearGear } from "../weaponWear";
import { GEAR, bowShot, TRIPLE_SPREAD, DRAGON_RE, CHEST_GEAR, addGear, type GearPower } from "../heroGear";
import { playerMaxHp } from "../content";
import { setShieldBlockHook } from "../audio";
import { rumbleKind } from "../audio";
import { MALV_INTRO_CLIPS, vaultAmbushVoiceFor } from "./cutsceneVoices";
import {
  BOOK_OF_TRUE_NAMES_AT,
  castleTrapDoorOpen,
  newVaultAmbush,
  pedestalStatus,
  shouldTriggerVaultAmbush,
  stepVaultAmbush,
  type VaultAmbushState,
} from "../castleVault";
import { heroVocalClip } from "../heroVoices";
import { heroAgeNow } from "../timeSkip";
import { playCutsceneVoice, preloadCutsceneVoice, stopCutsceneVoice } from "./cutsceneVoicePlayer";
import {
  MALV,
  MALV_ID,
  MALV_INTRO,
  MALV_TALK_NEAR,
  MALV_VOICE,
  HEAVY_REACH,
  SLAM_R,
  damageMult,
  hittable,
  heavyBlocked,
  newFight,
  ringCrosses,
  stepFight,
  volleyCount,
} from "./malverakPhases";
import { MalverakGhostFx } from "./malverakBoss";
import { BreakShards } from "./BreakShards";
import { StormRain } from "./StormRain";
import { REACH_BACK_S } from "./reachBack";
import { enemiesOn } from "../foesSwitch";
import { LavaSpouts } from "./lavaSpout";
import { LavaBridge } from "./lavaBridge";
import { CrackedWalls } from "./crackedWalls";
import { collideRange, watchRangeGate } from "./rangeData";
import { stepCanyon } from "./canyon";
import { collideMouth, collideCave, watchRealm, onSurface } from "./realms";
import { watchChart } from "./chart";
import { collidePale, stepPale } from "./lostOutpost";
import { stepEvents, tickEvents } from "./worldEvents";
import { stepOldroot, Oldroot, watchIsleOldroot } from "./oldroot";
import { collideGiant } from "./giantTreeData";
import { Finds, collideFinds } from "./finds";
import { BombRocks, collideRockHoles, collideGrotto, shatterRocks, smashRocksTick } from "./bombRocks";
import { bombBall, applyBombCmd, stepBombBall, cancelHeld, bounceSolid, BOMB_BLAST_DMG, BOMB_BLAST_R } from "../bombBall";
import { WowPlay, collideWow } from "./wowPlay";
import { Breakables, collideBreakables } from "./breakables";
import { TownPolish } from "./townPolish";
import { Landmarks, collideLandmarks, blastCrackWall } from "./landmarks";
import { blastCanyonNook } from "./canyonWall";
import { AlivePlay, collideAlive } from "./alivePlay";
import { LushRender } from "./lush/post";
import { LowPolyClouds, LushSky } from "./lush/sky";
import { GEM_TINTS, LushGem } from "./lush/gems";
import { atmo, gfxLevel, NIGHT_COOL, qualitySettings } from "./lush/atmo";
import { PAINT_GRADE, painterlyWarmth } from "./painterly";
import { PainterlyFinish } from "./PainterlyFinish";
import { getQuality, noteFpsSample, subscribeQuality } from "../quality";
import { sampleH } from "./lush/grid";
import { Near } from "./nearMount";
import { PerfDistanceCull } from "./perfCull";
import { CoopP2 } from "./coopBuddy";
import { BestFriend } from "./BestFriend";
import { checkFriendEngagedKill, friendLive, onFriendHitFoe } from "./bestFriendState";
import { splitCoop, subscribeSplit } from "./splitCoop";
import { isPlayerInputBlocked, isPlayerTagFrozen } from "./partnerTagRules";
import { awayFrom, p2SlashHits } from "./splitCoopRules";
import { p2AttackPower } from "./p2GearRules";
import { SplitCoopOverlay } from "../components/SplitCoopOverlay";
import { OnlinePlayersHost } from "./OnlinePlayers";
import { GeoSweep } from "./geoSweep";
import { WonderPack } from "./wonderPack";
import { CountStones } from "./countStones";
import { NightLife } from "./nightLife";
import { CaveMouth } from "./caveMouth";
import { resetTownEdge, watchTownEdge } from "./townEdge";
import { WaystoneHollow, clampWayCam, collideWay, stepWaystone, watchIsleWay, wayCineCam } from "./waystone";
import { inWayZone, WAY_MARK, WAY_OUT } from "./waystoneShape";
import { ROOT_OUT } from "./rootArch";
import { inDeepZone } from "./deepShape";
import { PondSwirl, stepPondSwirl } from "./pondSwirl";
import { AshLanding, ashFall } from "./ashLanding";
import { POOL_SURF, SwirlLanding, swirlFall, SWIRL_POOL } from "./swirlLanding";
import { inMarshPool } from "./swirlPool";
import { FloatingPath } from "./floatingPath";
import { CurrentRoom } from "./currentRoom";
import { HookRoom } from "./hookRoom";
import { HookCrossing } from "./hookCrossing";
import { WaterGates } from "./waterGates";
import { DriftJellies } from "./driftJelly";
import { FIRE_NEEDS_WAYSTONE, FOREST_BY_ROOTS, MARSH_BY_POND, sealedIn } from "../order";
import { HiddenLands, tryHiddenRead } from "./hiddenLands";
import { collideHidden, hiddenMood } from "./hidden";
import { useDisposable } from "./useDisposable";
import { StaminaWheel, SweatDrops, tickHeroStamina } from "./staminaPlay";
import { dropCliff, maybeStartCliff, maybeStartSolid, propPerch, tickCliff } from "./cliffPlay";
import { consumeLastClimbFall } from "./cliffPlay"; // NUM-129
import { cliffNow } from "./cliffPlay"; // NUM-89
import { WALK_GRADE, DROP_PUSH, gradeAt, slopeSlide, climbFallSlide } from "./cliffClimb";
import { npcPushOut, NPC_BUMP_R } from "./splitCoopRules";
import { heroStam } from "./staminaPlay";
import { spend as spendStamina } from "../stamina";
import { keepPlantedDownhill, steepAhead } from "./slopeMove";
import { freshSit, stepSit } from "./groundSit";
import {
  SHOP_OUT_END,
  SHOP_END,
  SHOP_CLOSE,
  SHOP_IN_STEP,
  SHOP_TURN,
  shopWalkU,
  shopInsideZ,
  shopInsideYaw,
  shopInsideX,
} from "./shopDoorCine";
import { beginDoorUse } from "./shopDoorStart";
import { RestLedges } from "./restLedges";
import { restLedgeFloor } from "./restLedgeRules";
import { HEAVY_RATE } from "./heavySword";
import { FLURRY_STAB_S, completeFlurryStab, flurryBlocksAttack, resetSpearFlurry, spearFlurry, stepSpearFlurry } from "./spearFlurry";
import { beginMelee, canBufferSwing, canChainSwing, COMBO_WINDOW_S, currentMeleeId, isSpearGear, melee, meleeRate, worldMeleeBlocked, markWorldMelee } from "./meleeFeel";
import { camFollowStep } from "./cameraFollow";
import { createLockCamera, lockLookDirection, moveLockCamera, updateLockCamera } from "./lockCamera";
import { installMemShare, memShareOn } from "./memShare";
import { MemSharePass } from "./MemSharePass";
/** Run 294: the two-handed heavy combo is for the sword (not the throwing knife). */
const heavySword = () => live.holding === "sword" && live.blade !== "knife";

export type WorldHooks = {
  onEncounter: (encounter: Encounter, at: { x: number; y: number }) => void;
  onCollect: (id: string) => void;
  onGate: () => void;
};

/**
 * Extra hit radius beyond a rank-and-file foe, from the same scale constants the visuals use:
 * N64Foe inner scale (1.28 normal, 1.5 royal, 2.05 champion, 2.15 nag) x the outer x1.55 for warden/remainder.
 * A normal foe's body is ~0.36 m in radius, so extra = 0.36 * (scale / 1.28 - 1).
 */
/** Seconds left on the current carrot gallop burst (one carrot = one burst, OoT style). */
let horseBurst = 0;
let slideWasHeld = false;
let brakeWasHeld = false;
let brakeTapAt = -9;
let horseBreathT = 3;

/** Mounted speed rules: she eases up to a trot and down again (no instant start/stop), Slide spends a carrot
 *  on a gallop burst, carrots come back one by one at a trot or standstill, all six spent = winded until half
 *  are back. X/Ctrl/Brake pulls her up harder. Returns the speed after this frame. */
/** Run 158 (Payton: "a Fang in town"): field foes never set foot inside Oakstead; a step over the town line is
 * pushed back out onto it, the same way a wall stops them. */
const TOWN_FENCE = VR + 3;
function keepFoeOutOfTown(p: { x: number; z: number }, worldId: WorldId) {
  if (worldId !== "meadow") return p;
  const dx = p.x - VX, dz = p.z - VZ;
  const d = Math.hypot(dx, dz);
  if (d >= TOWN_FENCE || d < 1e-3) return p;
  return { x: VX + (dx / d) * TOWN_FENCE, z: VZ + (dz / d) * TOWN_FENCE };
}

function horseSpeedStep(speed: number, drive: number, dt: number, wantGallop: boolean, brake: boolean, feed: number, l: { horseStam: number; horseTired: boolean; horseGallop: boolean; horseBrake: boolean; horseWhip?: number; hint?: string }) {
  let msg: string | null = null;
  if (wantGallop) {
    if (l.horseTired || l.horseStam < 1 / 6 - 1e-4) msg = "She's winded. Let her trot.";
    else if (horseBurst < 1.5 + Math.min(2, feed) * 0.35 - 0.5) {
      l.horseStam = Math.max(0, l.horseStam - 1 / 6);
      horseBurst = 1.5 + Math.min(2, feed) * 0.35;
      // Run 365 RIDE_LEAN: each carrot starts a short right-hand crop tap and a whip-crack.
      l.horseWhip = 0.35;
      sfx.whipCrack();
    }
  }
  horseBurst = Math.max(0, horseBurst - dt);
  if (horseBurst <= 0 && l.horseStam < 1) l.horseStam = Math.min(1, l.horseStam + dt / (6 * Math.max(1.6, 2.8 - feed * 0.5)));
  if (l.horseStam < 0.02) l.horseTired = true;
  else if (l.horseTired && l.horseStam >= 0.5) l.horseTired = false;
  l.horseGallop = horseBurst > 0;
  l.horseBrake = brake;
  const cap = horseBurst > 0 ? 20 : l.horseTired ? 8.5 : 13;
  const want = brake ? 0 : drive < 0 ? -3.2 * Math.min(1, -drive) : Math.min(1, Math.max(0, drive)) * cap;
  // Rates per second: speeding up is gradual (~2 s to a trot), a burst kicks harder, coasting slows over ~1.5 s.
  const rate = brake ? 3.4 : want > speed ? (horseBurst > 0 ? 2.6 : 1.3) : Math.abs(drive) < 0.04 ? 1.6 : 2.2;
  let v = speed + (want - speed) * (1 - Math.exp(-dt * rate));
  if (Math.abs(v) < 0.15 && Math.abs(want) < 0.01) v = 0;
  return { speed: v, msg };
}

let bikeBurst = 0;

function bikeSpeedStep(speed: number, drive: number, dt: number, wantBurst: boolean, brake: boolean, wantWheelie = false) {
  if (wantWheelie && live.bikeWheelie <= 0 && !brake && live.grounded) {
    live.bikeWheelie = 1.5;
    bikeBurst = 1.5;
    if (drive < 0.3) speed = Math.max(speed, 8);
  }
  live.bikeWheelie = Math.max(0, live.bikeWheelie - dt);
  if (brake) live.bikeWheelie = 0;
  if (wantBurst && bikeBurst < 0.7) bikeBurst = 1.15;
  bikeBurst = Math.max(0, bikeBurst - dt);
  const cap = bikeBurst > 0 ? BIKE_BURST : BIKE_RUN;
  const want = brake ? 0 : drive < 0 ? -4 * Math.min(1, -drive) : Math.min(1, Math.max(0, drive)) * cap;
  const rate = brake ? 4 : want > speed ? (bikeBurst > 0 ? 3.2 : 1.8) : Math.abs(drive) < 0.04 ? 1.8 : 2.6;
  let v = speed + (want - speed) * (1 - Math.exp(-dt * rate));
  if (Math.abs(v) < 0.15 && Math.abs(want) < 0.01) v = 0;
  return v;
}

function mountVehicle() {
  if (live.rideKind === "bike") {
    return { x: live.bikeX ?? live.x, z: live.bikeZ ?? live.z, yaw: live.bikeYaw };
  }
  return { x: live.horseX ?? live.x, z: live.horseZ ?? live.z, yaw: live.horseYaw ?? live.yaw };
}

/** Real mount: walk to her left side (round the rump if you came from the right), face along her, then climb:
 *  foot in the stirrup, swing the right leg over, sit. Input is locked the whole way (it is in `freeze`), only a
 *  warp can cut it short, and it always ends exactly on her (no snap of horse to hero). */
function stepMount(dt: number) {
  if (!live.mounted && live.mountT > 0 && (live.roomWarp || live.warpTo || live.realmWarp)) live.mountT = 0;
  if (live.mounted || live.mountT <= 0) {
    live.mountFrom = null;
    live.mountPose = live.mounted ? 1 : 0;
    if (!live.mounted) live.mountT = 0;
    return;
  }
  const v = mountVehicle();
  const hx = v.x;
  const hz = v.z;
  const hy = v.yaw;
  const rx = Math.cos(hy);
  const rz = -Math.sin(hy);
  const bx = Math.sin(hy);
  const bz = Math.cos(hy);
  const sx = hx - rx * 0.95;
  const sz = hz - rz * 0.95;
  if (!live.mountFrom) {
    const around = (live.x - hx) * rx + (live.z - hz) * rz > 0.15;
    const walk = Math.min(0.32, Math.hypot(live.x - sx, live.z - sz) / 4.5) + (around ? 0.6 : 0);
    const climb = 0.8;
    live.mountFrom = { x: live.x, z: live.z, yaw: live.yaw, dur: walk + climb, walk: walk / (walk + climb), around };
  }
  const m = live.mountFrom;
  live.speed = 0;
  live.mountT = Math.min(1, live.mountT + dt / m.dur);
  const t = live.mountT;
  const sm = (u: number) => u * u * (3 - 2 * u);
  if (m.walk > 0 && t < m.walk) {
    const u = sm(t / m.walk);
    if (m.around) {
      // Behind the rump first, then up her left side.
      const wx = hx + bx * 1.9 - rx * 0.5;
      const wz = hz + bz * 1.9 - rz * 0.5;
      if (u < 0.5) {
        live.x = m.x + (wx - m.x) * (u / 0.5);
        live.z = m.z + (wz - m.z) * (u / 0.5);
      } else {
        live.x = wx + (sx - wx) * ((u - 0.5) / 0.5);
        live.z = wz + (sz - wz) * ((u - 0.5) / 0.5);
      }
    } else {
      live.x = m.x + (sx - m.x) * u;
      live.z = m.z + (sz - m.z) * u;
    }
    let d = hy - m.yaw;
    d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
    live.yaw = m.yaw + d * u;
    live.mountPose = 0;
  } else {
    const c = m.walk >= 1 ? 1 : (t - m.walk) / (1 - m.walk);
    live.mountPose = c;
    live.yaw = hy;
    // The body crosses over to the saddle while the right leg swings (pose 0.34..0.75).
    const across = sm(Math.min(1, Math.max(0, (c - 0.3) / 0.45)));
    live.x = sx + (hx - sx) * across;
    live.z = sz + (hz - sz) * across;
  }
  if (t >= 1) {
    live.x = hx;
    live.z = hz;
    live.yaw = hy;
    live.mounted = true;
    live.mountPose = 1;
    live.mountFrom = null;
    live.hint = "You're on.";
  }
}

/** How far a boss may stray from its spawn (a temple's last room is ~20 m across). */
const BOSS_LEASH = 8.5;

function foeBodyR(kind: string, worldId?: string) {
  const scale = kind === "giantfang" ? 1.85 : kind === "minifang" ? 0.62 : kind === "armoredfang" || kind === "berserkerfang" ? 1.25 : 1;
  const inner = (kind === "leftover" || kind === "warden" ? 2.05 : kind === "nag" ? 2.15 : kind === "remainder" ? 1.5 : 1.28) * scale;
  const outer = kind === "warden" || kind === "remainder" ? 1.55 : 1;
  // Run 273: the Giant Frog's mesh is FROG_SCALE larger, so marsh hitboxes grow with him. Other wardens stay 1.
  let r = Math.max(0, 0.36 * ((inner * outer) / 1.28 - 1));
  if (worldId && isTempleBoss(worldId, kind)) r *= templeBossScale(worldId);
  return r;
}

/**
 * Run 427 TOUGH_FOES (Payton: enemies die too fast): foes take more hits. Normal foes about x1.75, the glyphite x1.5,
 * bosses about x1.35 (they were already long fights).
 */
function toughenFoe(kind: string, base: number) {
  if (kind === "leftover" || kind === "warden" || kind === "remainder" || kind === "nag") return Math.round(base * 1.35);
  if (kind === "glyphite") return Math.round(base * 1.5);
  if (ENEMIES[kind]?.boss) return Math.round(base * 1.35);
  return Math.round(base * 1.75);
}

function fieldHits(kind: string) {
  return toughenFoe(kind, baseFieldHits(kind));
}

function baseFieldHits(kind: string) {
  if (kind === "leftover" || kind === "warden" || kind === "remainder" || kind === "nag") return 18;
  if (kind === "plusling") return 8;
  if (kind === "glyphite") return 10;
  if (kind === "emberling") return 7;
  if (kind === "timesprout") return 6;
  const fangHits = fangFieldHits(kind);
  if (fangHits != null) return fangHits;
  const def = ENEMIES[kind];
  if (def?.boss) return 18;
  return 5;
}

function elementBonus(kind: string, element: string) {
  const weak = ENEMIES[kind]?.weak;
  if (element === "fire" && (kind === "plusling" || weak === "fire")) return 2;
  if (element === "ice" && (kind === "timesprout" || weak === "ice")) return 2;
  return 0;
}

/** A house or keep wall between two points (village props, stalls and fences don't count: you talk over those). */
function solidWallBetween(ax: number, az: number, bx: number, bz: number, worldId: WorldId) {
  for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) {
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    const h = collideHouses(x, z, worldId);
    if (h && Math.hypot(h.x - x, h.z - z) > 0.05) return true;
    if (worldId === "meadow") {
      const k = collideKeep(x, z);
      if (k && Math.hypot(k.x - x, k.z - z) > 0.05) return true;
    }
  }
  return false;
}

/** A house/keep/village wall between a foe and the hero (no attacks or spit through walls). */
function wallBetween(ax: number, az: number, bx: number, bz: number, worldId: WorldId) {
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    const h = collideHouses(x, z, worldId);
    if (h && Math.hypot(h.x - x, h.z - z) > 0.05) return true;
    if (isDungeon(worldId)) continue;
    const k = collideKeep(x, z);
    if (k && Math.hypot(k.x - x, k.z - z) > 0.05) return true;
    const v = collideVillage(x, z, false);
    if (v && Math.hypot(v.x - x, v.z - z) > 0.05) return true;
  }
  return false;
}
// Run 157 HIT_FEEL (Payton): the hit flash is red (bloodless: a flat glow on the body, no particles of any kind).
// Run 423 HIT_SPARKS (Payton): hits should be "very flashy"; the struck foe flashes bright white for ~0.07 s.
const FLASH_MAT = new THREE.MeshBasicMaterial({ color: "#fffbe8" });
setShadowFlashSkip(FLASH_MAT);

function touchingHero() {
  if (live.balloonRide || live.zipping || live.cheatFly) return false;
  return live.y < heightAt(live.x, live.z) + 2.15;
}

/** Run 104: sword knockback start speed (slide = v0 * 0.2 / 2 = 2 m); shots knock half that. */
const FOE_KB_V = 20;
/** Run 107: gameplay follow distance on foot (was 8.6). */
const CAM_FOOT = 6.2;
const _sightTo = new THREE.Vector3();
const _talkTry = new THREE.Vector3();
/** Run 141: NPCs standing on a step (m): Bess's step behind the stall counter (house.tsx). */
const TALK_LIFT: Record<string, number> = { shopkeep: 0.5, mossbeard: 0.55 };
/** Run 139: indoors the shoulder shot is for a face-to-face talk; across a shop counter the room camera stays. */
function talkNear(p: { x: number; z: number }) {
  return Math.hypot(live.x - p.x, live.z - p.z) < 4;
}
const _sightFrom = new THREE.Vector3();
/**
 * Run 107: share of the hero->camera line that is clear of real scene meshes (props, eaves, frames), 0.35..1.
 * Skips the hero, instanced meshes (grass, foliage), see-through materials, big surfaces (terrain, water: the
 * height lift handles hills) and anything tagged userData.noCamHit.
 */
/**
 * Run 148 (iPad perf): the camera rays (3 sight lines + 6 near-lens rays every 4th frame) each walked the whole scene
 * (~8000 meshes, a bounding-sphere test apiece). They only ever care about opaque, non-instanced meshes near the hero
 * and camera, so those are gathered twice a second (or after a 4 m move) within CAM_CAND_R and the rays test just them.
 */
const CAM_CAND_R = 22;
const camCand = { list: [] as THREE.Object3D[], t: -1, x: 1e9, z: 1e9, scene: null as THREE.Scene | null, hero: null as THREE.Object3D | null };
const _ccP = new THREE.Vector3();
/** Run 148 SIGN_FADE: a subtree tagged userData.camFade fades when it blocks the view, whatever its size (the town
 *  signs are baked into one mesh spanning the village, so the size rules would treat it as terrain). */
function camFadeTag(o: THREE.Object3D) {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.userData.camFade) return true;
  return false;
}
function camSkip(o: THREE.Object3D, hero: THREE.Object3D | null) {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    if (p === hero || p.userData.noCamHit || p.userData.ceiling) return true;
  }
  return false;
}
function camCands(scene: THREE.Scene, hx: number, hz: number, hero: THREE.Object3D | null = null) {
  const now = performance.now();
  if (camCand.scene === scene && camCand.hero === hero && now - camCand.t < 500 && Math.hypot(hx - camCand.x, hz - camCand.z) < 4) return camCand.list;
  camCand.scene = scene;
  camCand.hero = hero;
  camCand.t = now;
  camCand.x = hx;
  camCand.z = hz;
  const out: THREE.Object3D[] = [];
  scene.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || !m.geometry) return;
    if (!faded.has(m)) {
      const mat = m.material as THREE.Material;
      if (!mat || Array.isArray(mat) || mat.transparent || !mat.depthWrite) return;
    }
    if (camSkip(m, hero)) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const bs = m.geometry.boundingSphere!;
    const r = bs.radius * m.matrixWorld.getMaxScaleOnAxis();
    if (r > 24 && !camFadeTag(m)) return;
    if (r > 24) {
      out.push(m);
      return;
    }
    _ccP.copy(bs.center).applyMatrix4(m.matrixWorld);
    if (Math.hypot(_ccP.x - hx, _ccP.z - hz) - r > CAM_CAND_R) return;
    out.push(m);
  });
  camCand.list = out;
  return out;
}

function sightFree(rc: THREE.Raycaster, camera: THREE.Camera, scene: THREE.Scene, hero: THREE.Object3D | null, hx: number, hy: number, hz: number, to: THREE.Vector3, fade?: Set<THREE.Mesh>) {
  _sightFrom.set(hx, hy, hz);
  _sightTo.copy(to).sub(_sightFrom);
  const len = _sightTo.length();
  if (len < 1) return 1;
  rc.set(_sightFrom, _sightTo.multiplyScalar(1 / len));
  rc.near = 0.7;
  rc.far = len + 0.3;
  rc.camera = camera;
  const hits = rc.intersectObjects(camCands(scene, hx, hz, hero), false);
  for (const h of hits) {
    const o = h.object as THREE.Mesh;
    if (!o.isMesh || (o as THREE.InstancedMesh).isInstancedMesh) continue;
    if (fade && faded.has(o)) {
      if (!heroAgainst(o, hx, hz)) fade.add(o);
      continue;
    }
    const m = o.material as THREE.Material;
    if (!m || Array.isArray(m) || m.transparent || !m.depthWrite) continue;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const tagged = camFadeTag(o);
    if (!tagged && (o.geometry.boundingSphere?.radius ?? 0) * o.matrixWorld.getMaxScaleOnAxis() > 24) continue;
    let ok = true;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) {
      if (!p.visible || p === hero || p.userData.noCamHit) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    // Run 109: a small prop (well frame, toadstool, cart, fence post) fades instead of yanking the camera in.
    // Run 148 STALL_CAM: a subtree tagged userData.camFade (keep-yard stalls: their awnings sat on the camera line down
    // the aisle and pulled it to 1.7 m) fades like a small prop instead of pulling the camera in.
    const camFade = tagged;
    if (((o.geometry.boundingSphere?.radius ?? 0) * o.matrixWorld.getMaxScaleOnAxis() < 2.6 || camFade) && fade) {
      if (!heroAgainst(o, hx, hz, camFade)) fade.add(o);
      continue;
    }
    return Math.max(0.35, Math.min(1, (h.distance - 0.4) / len));
  }
  return 1;
}

/** Run 109: props between the camera and the hero, see-through for now (mesh -> its own material). */
const _camBase = new THREE.Vector3();
const _fadeC = new THREE.Vector3();
/** Run 109: never fade what the hero is touching, holding or pushing (the meadow block during a push, a carried
 *  pot): anything whose bounds come within 1.3 m of him, or tagged userData.noCamFade, stays solid. */
function heroAgainst(o: THREE.Mesh, hx: number, hz: number, tagged = false) {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.userData.noCamFade || p.userData.pushable) return true;
  const bs = o.geometry.boundingSphere;
  if (!bs) return false;
  // Run 148 SIGN_FADE: a baked group's sphere spans the village, so "is he against it" can't come from the sphere.
  if (tagged && bs.radius * o.matrixWorld.getMaxScaleOnAxis() > 2.6) return false;
  _fadeC.copy(bs.center).applyMatrix4(o.matrixWorld);
  return Math.hypot(_fadeC.x - hx, _fadeC.z - hz) < bs.radius * o.matrixWorld.getMaxScaleOnAxis() + 1.3;
}
const _ndc = new THREE.Vector2();
// Lower and side parts of the frame: props right in front of the lens (a well frame, a toadstool, a cart) fade.
const NEAR_PTS: [number, number][] = [[0, -0.75], [-0.6, -0.6], [0.6, -0.6], [-0.75, 0], [0.75, 0], [0, -0.3]];
function nearFade(rc: THREE.Raycaster, camera: THREE.Camera, scene: THREE.Scene, hero: THREE.Object3D | null, fade: Set<THREE.Mesh>, far: number) {
  for (const [x, y] of NEAR_PTS) {
    rc.setFromCamera(_ndc.set(x, y), camera);
    rc.near = 0.05;
    rc.far = far;
    rc.camera = camera;
    for (const h of rc.intersectObjects(camCands(scene, hero?.position.x ?? camera.position.x, hero?.position.z ?? camera.position.z, hero), false)) {
      const o = h.object as THREE.Mesh;
      if (!o.isMesh || (o as THREE.InstancedMesh).isInstancedMesh) continue;
      if (faded.has(o)) {
        if (!(hero && heroAgainst(o, hero.position.x, hero.position.z))) fade.add(o);
        break;
      }
      const m = o.material as THREE.Material;
      if (!m || Array.isArray(m) || m.transparent || !m.depthWrite) continue;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const r = (o.geometry.boundingSphere?.radius ?? 0) * o.matrixWorld.getMaxScaleOnAxis();
      const tagged = camFadeTag(o);
      if (r > 24 && !tagged) continue; // terrain, sky, water: look past
      if (r > 2.6 && !tagged) break; // a house wall or baked yard is the scene, not clutter
      let ok = true;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) {
        if (!p.visible || p === hero || p.userData.noCamHit) {
          ok = false;
          break;
        }
      }
      if (ok && !(hero && heroAgainst(o, hero.position.x, hero.position.z, tagged))) fade.add(o);
      break;
    }
  }
}
/** Run 430 TELEPORT_FLOAT (Payton): fade the hero's own mesh during the teleport cutscene. Each hero mesh gets its
 *  own cloned material (the hero materials are shared with villagers), restored when he is solid again. */
const heroFadeOrig = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
const heroFadeClone = new WeakMap<THREE.Material, THREE.Material>();
const heroFadeArr = new WeakMap<THREE.Material[], THREE.Material[]>();
function applyHeroCineFade(hero: THREE.Object3D) {
  const a = live.cineHeroAlpha ?? 1;
  if (a >= 0.999) {
    if (heroFadeOrig.size) {
      for (const [m, orig] of heroFadeOrig) m.material = orig;
      heroFadeOrig.clear();
    }
    return;
  }
  hero.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh && !(o as THREE.Sprite).isSprite) return;
    let orig = heroFadeOrig.get(m);
    if (!orig) {
      orig = m.material;
      heroFadeOrig.set(m, orig);
    }
    const fadeOne = (base: THREE.Material) => {
      let c = heroFadeClone.get(base);
      if (!c) {
        c = base.clone();
        c.onBeforeCompile = base.onBeforeCompile;
        c.customProgramCacheKey = base.customProgramCacheKey;
        heroFadeClone.set(base, c);
      }
      c.transparent = true;
      c.depthWrite = a > 0.6;
      c.opacity = Math.max(0, a) * (base.transparent ? base.opacity : 1);
      return c;
    };
    // Multi-material meshes (geometry groups) fade too: each slot gets its own clone.
    let next: THREE.Material | THREE.Material[];
    if (Array.isArray(orig)) {
      let arr = heroFadeArr.get(orig);
      if (!arr) {
        arr = orig.map(fadeOne);
        heroFadeArr.set(orig, arr);
      } else arr.forEach((_, i) => fadeOne((orig as THREE.Material[])[i]!));
      next = arr;
    } else next = fadeOne(orig);
    if (m.material !== next) m.material = next;
  });
}
const faded = new Map<THREE.Mesh, THREE.Material>();
const fadeMats = new WeakMap<THREE.Material, THREE.Material>();
const fadeNow = new Set<THREE.Mesh>();
function applyFades() {
  for (const [m, orig] of faded) {
    if (fadeNow.has(m)) continue;
    if (m.material === fadeMats.get(orig)) m.material = orig;
    faded.delete(m);
  }
  for (const m of fadeNow) {
    if (faded.has(m)) continue;
    const orig = m.material as THREE.Material;
    let f = fadeMats.get(orig);
    if (!f) {
      f = orig.clone();
      f.transparent = true;
      f.opacity = 0.28;
      f.depthWrite = false;
      // clone() drops the shader patch (sun rim), keep it so the colour matches.
      f.onBeforeCompile = orig.onBeforeCompile;
      f.customProgramCacheKey = orig.customProgramCacheKey;
      fadeMats.set(orig, f);
    }
    m.material = f;
    faded.set(m, orig);
  }
  fadeNow.clear();
}
/** Run 107: deep enough that a land foe would be swimming: ponds, streams and creeks (not the bridge decks), the moat. */
function foeWet(x: number, z: number) {
  if (onStreamBridge(x, z)) return false;
  if (moatRing(x, z) > 0.42 && !onDrawbridge(x, z)) return true;
  return standingInWater(x, z);
}
/** Run 104: how far a foe follows you from its spot before it gives up and walks home. */
const FOE_LEASH = 16;
/** Run 34: where a projectile/bomb hit a foe from, so its body can be knocked back away from that point. */
const shotFrom: Record<string, { x: number; z: number }> = {};

/** Run 97: foes killed this visit, so the list keeps their body mounted long enough to topple and poof
 *  (the store's defeated list updates at once and used to unmount the body: it just vanished). */
const justKilled = new Map<string, number>();

/** MALVERAK_BOSS: playT when the king fell this visit (-1 = not yet). */
let malverakWin = -1;

/** Run 32: set when a swing lands on a foe, so the world-contact probe never doubles it. */
let swingStruck = false;

/** NUM-45 Run 546: set while Player 2's sword strikes (split screen only): no wear / gear power / rumble / camera kick
 *  on Player 1, plain steel damage, sparks fly away from Player 2. Always null in 1-player. */
let p2Strike: { x: number; z: number } | null = null;
function strikeFoeP2(worldId: WorldId, id: string, kind: string, x: number, z: number): "hit" | "kill" | false {
  p2Strike = { x: splitCoop.p2.x, z: splitCoop.p2.z };
  try {
    // secondTick: Player 2 has its own per-foe cooldown (p2SlashHits), so Player 1's 0.42 s gate doesn't apply.
    const dmg = Math.max(1, p2AttackPower(splitCoop.p2Profile));
    return strikeFoe(worldId, id, kind, dmg, x, z, "steel", 1, true);
  } finally {
    p2Strike = null;
  }
}

/** Run 430 JUMP_DOUBLE (Payton t1246u): a jump slash that lands right on top of an enemy hits twice; the second tick
 *  comes this long after the first. */
const JUMP_SECOND_GAP = 0.22;
const jumpSecond: { id: string; kind: string; at: number }[] = [];

function strikeFoe(worldId: WorldId, id: string, kind: string, dmg: number, x: number, z: number, element = live.blade, mult = 1, secondTick = false, meleeId?: number): "hit" | "kill" | false {
  if (!p2Strike) rumble("swordHit");
  const g = useGame.getState();
  if ((g.defeated[worldId] ?? []).includes(id)) return false;
  if (!secondTick && worldMeleeBlocked(id, meleeId, live.playT, live.foeHitT[id])) return false;
  // NUM-61: no hits while King Malverak talks; double damage while he is out of breath (malverakPhases.ts).
  if (id === MALV_ID && MALV.fight && !hittable(MALV.fight.state)) return false;
  if (id === MALV_ID && MALV.fight) mult *= damageMult(MALV.fight.state, MALV.fight.staggerT > 0);
  const bonus = elementBonus(kind, element);
  const max = fieldHits(kind);
  mult *= bladeMult(element); // Run 229: Nightfall hits twice as hard
  // Run 502 LAST_HITS: last 10 uses hit ~25% harder; the hit that breaks the sword does double (checked before it wears)
  // Run 503 HERO_GEAR: a held gear weapon hits with its attack; a power's splash hits skip all of this
  const splash = gearSplash || p2Strike !== null;
  const pw: GearPower | null = !splash && live.holding === "sword" ? (GEAR[meleeGear() ?? ""]?.power ?? null) : null;
  if (!splash) mult *= swordHitMult() * gearAttackMult();
  if (pw === "dragon" && DRAGON_RE.test(kind)) mult *= 3;
  // Run 152 SPIN_MULT: a spin multiplies the whole normal hit (blade element bonus included): x2 / x3 / x4.
  const hp = (live.foeHp[id] ?? max) - Math.max(1, dmg + bonus) * mult;
  live.foeHitT[id] = live.playT;
  markWorldMelee(id, p2Strike ? undefined : meleeId, live.playT);
  live.foeHp[id] = hp;
  puffAt(x, z, undefined, true);
  {
    // Run 423 HIT_SPARKS (Payton): yellow-orange metal sparks at the contact point, between the blade and the foe
    // (pulled toward the hero so they sit on the near side of its body), chest height, flying away from the hero.
    const ax = x - (p2Strike ? p2Strike.x : live.x);
    const az = z - (p2Strike ? p2Strike.z : live.z);
    const al = Math.hypot(ax, az) || 1;
    const pull = Math.min(0.45, al * 0.4);
    // NUM-111 (Kal): bigger, sparkier hits; strong hits (and finishing blows) get the heavy burst + sparkle sound
    const heavy = dmg * mult > 1 || hp <= 0;
    sparkAt(x - (ax / al) * pull, heightAt(x, z) + 0.8, z - (az / al) * pull, heavy ? 22 : 12, ax, az, heavy ? "heavy" : "hit");
  }
  crackAt(x, z);
  // NUM-177: creatures and people thump; only real metal armor clangs.
  const heavySound = dmg > 1 || (!p2Strike && !splash && live.swinging && (live.spinning || live.swingKind === 2 || live.swingKind === 3)) || hp <= 0;
  foeHitSfx(fieldHitSound(kind, worldId), heavySound);
  swingStruck = true;
  if (!splash) wearHit(); // Run 488 DURABILITY: a connecting sword hit wears the held sword
  if (pw) gearPowerHit(pw, worldId, id, x, z, hp); // Run 503: legendary power
  // Run 430 SFX_SLOTS: silent until Payton picks clips. Jump slash from above = head; other sword hits = belly;
  // a filled swordHitPool rotates instead of the belly slot.
  if (live.jumpAtk && !p2Strike) playSlot("hitHead");
  else {
    const pool = nextSwordHit();
    if (pool) playClip(pool, 0.9);
    else playSlot("hitBelly");
  }
  if (bonus > 0) {
    if (element === "fire") sfx.ember();
    else sfx.frost();
  }
  if (p2Strike) {
    // NUM-45 Run 546: Player 2's hit: a shorter catch, and Player 1's blade glow and camera stay put.
    live.hitStop = Math.max(live.hitStop, 0.05);
  } else {
  live.spark = Math.max(live.spark, dmg > 1 ? 1 : 0.72);
  // Run 157 HIT_FEEL: 75-90 ms hit-stop (the blade catches), a short camera kick, then knockback in FoeBody.
  if (spearFlurry.phase !== "flurry") live.hitStop = Math.max(live.hitStop, dmg > 1 ? 0.09 : 0.075);
  live.trauma = Math.min(1, live.trauma + (dmg > 1 ? 0.4 : 0.28));
  }
  if (hp > 0) {
    // Run 229: the Shiny Magic Sword freezes what it hits for a moment.
    if (element === "shiny") {
      live.foeFreeze[id] = live.playT + FREEZE_S;
      sfx.frost();
    }
    fieldFoeVoice(kind, "hurt", x, z, id, 0.7); // NUM-165 stage 3A: its own hurt voice (no-op for other kinds)
    return "hit";
  }
  const def = ENEMIES[kind];
  justKilled.set(id, live.playT);
  dramaSlowmo(isBossKind(kind));
  g.markDefeated(worldId, id);
  if (def) {
    g.addCoins(def.coins);
    useGame.setState({ xp: useGame.getState().xp + def.xp });
  }
  live.hint = `${def?.name ?? "The fang"} falls.`;
  if (kind === "warden" || kind === "remainder" || kind === "leftover") {
    // Defeat reads as a defeat: banner, the boss bar goes, its stray shots vanish.
    live.banner = `${def?.name ?? "The guardian"} is defeated.`;
    live.bossTitle = null;
    live.bossHp = 0;
    live.foeShots.length = 0;
  }
  live.aggroIds.delete(id);
  delete live.foeHp[id];
  delete live.foeHitT[id];
  delete live.foeTrack[id];
  if (live.lock?.id === id) live.lock = null;
  sfx.ok();
  if (Math.random() < 0.62) {
    live.drops.push({
      id: `foe-${id}-${live.playT.toFixed(2)}`,
      kind: Math.random() < 0.48 ? "heart" : "coin",
      x,
      z,
      y: 0.35,
      n: 1,
    });
  }
  return "kill";
}

/** Run 503 HERO_GEAR: set while a legendary power's splash hits other foes (no wear, no attack mult, no chain). */
let gearSplash = false;
let lifeHits = 0;
function splashFoe(worldId: WorldId, id: string, dmg: number, element?: typeof live.blade) {
  const p = live.foeTrack[id];
  if (!p || (live.foeHp[id] ?? 1) <= 0) return;
  gearSplash = true;
  try {
    strikeFoe(worldId, id, live.foeKind[id] ?? "plusling", dmg, p.x, p.z, element ?? "steel", 1, true);
  } finally {
    gearSplash = false;
  }
}
function foesNear(x: number, z: number, r: number, except: string): string[] {
  const out: string[] = [];
  for (const fid in live.foeTrack) {
    if (fid === except || (live.foeHp[fid] ?? 1) <= 0) continue;
    const p = live.foeTrack[fid]!;
    if (Math.hypot(p.x - x, p.z - z) < r) out.push(fid);
  }
  return out;
}
/** Run 503: one simple, iPad-safe power per legendary, using effects the game already has. */
function gearPowerHit(pw: GearPower, worldId: WorldId, id: string, x: number, z: number, hp: number) {
  const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
  const gy = heightAt(x, z);
  if (pw === "wind") {
    for (let k = 1; k <= 4; k++) puffAt(live.x + fx * k * 1.1, live.z + fz * k * 1.1, undefined, false);
    for (const o of foesNear(live.x + fx * 2.4, live.z + fz * 2.4, 2.6, id)) splashFoe(worldId, o, 1);
    playClip("wind-1", 0.55, { rate: 1.25 });
  } else if (pw === "frost") {
    if (hp > 0) live.foeFreeze[id] = live.playT + FREEZE_S;
    sfx.frost();
  } else if (pw === "fire") {
    sparkAt(x, gy + 0.9, z, 14, x - live.x, z - live.z);
    sfx.ember();
    if (hp > 0) splashFoe(worldId, id, 1, "fire");
  } else if (pw === "thunder") {
    if (hp > 0) live.foeFreeze[id] = live.playT + 0.8;
    const near = foesNear(x, z, 5, id).sort((a, b) => Math.hypot(live.foeTrack[a]!.x - x, live.foeTrack[a]!.z - z) - Math.hypot(live.foeTrack[b]!.x - x, live.foeTrack[b]!.z - z))[0];
    if (near) {
      const p = live.foeTrack[near]!;
      sparkAt((x + p.x) / 2, gy + 1.0, (z + p.z) / 2, 16, p.x - x, p.z - z);
      live.foeFreeze[near] = live.playT + 0.8;
      splashFoe(worldId, near, 1);
    }
    playClip("thunder", 0.3, { rate: 1.4 });
  } else if (pw === "quake") {
    for (let k = 0; k < 6; k++) puffAt(live.x + Math.cos(k * 1.047) * 1.6, live.z + Math.sin(k * 1.047) * 1.6, undefined, true);
    for (const o of foesNear(live.x, live.z, 3.6, id)) splashFoe(worldId, o, 1);
    live.trauma = Math.min(1, live.trauma + 0.35);
    playClip("hit-rock", 0.8, { rate: 0.7 });
  } else if (pw === "life") {
    lifeHits++;
    if (lifeHits % 3 === 0) {
      const g = useGame.getState();
      const max = playerMaxHp(g.xp, g.outfit, g.heartsExtra ?? 0);
      if (g.hp < max) {
        useGame.setState({ hp: healRed(g.hp, max, 1) });
        live.hint = "Lifebringer heals you!";
        playClip("heart-pick", 0.7);
      }
    }
  } else if (pw === "time") {
    if (hp > 0) live.foeFreeze[id] = live.playT + 2.4;
    for (const o of foesNear(x, z, 4, id)) live.foeFreeze[o] = live.playT + 1.4;
    sfx.frost();
  } else if (pw === "shadow") {
    if (live.playT > live.shadowT + 6) {
      live.shadowT = live.playT + 4;
      puffAt(live.x, live.z, live.y + 0.8, false);
      live.hint = "Shadowfang hides you from enemy eyes!";
    }
  }
}

/** Run 503: a few chests also hold a gear weapon (once). */
function grantChestGear(chestId: string | undefined) {
  const gid = chestId ? CHEST_GEAR[chestId] : undefined;
  if (!gid || !GEAR[gid]) return;
  const g = useGame.getState();
  const q = { ...(g.quests ?? {}) };
  const flag = "gearChest_" + chestId;
  if (q[flag]) return;
  q[flag] = 1;
  addGear(q, gid);
  useGame.setState({ quests: q });
  live.banner = "Found: " + GEAR[gid]!.name + "! Equip it from your backpack.";
}

/** Unused leftovers (pre-Run 158). Foot speed uses walkCap 4.6 / runCap 11.5 below — leave those alone unless re-probing. */
const WALK = 14.2;
/** NUM-85 WALK_SLOWER (Kal t1453u): top of the on-foot walk, m/s (was 4.6). */
/** NUM-132 (Kal, Dec 22: "The character shouldn't be too fast."): walk ~18% slower again (was 3.8). */
const HERO_WALK_CAP = 3.12;
const RUN = 21;
const GRAV = 48;
// Run 430 JUMP_HIGHER (Payton t1246u): jump about 15-20% higher (height ~ v^2, so v x1.085 ~ +18%).
// Run 455 (Payton t1376u-t1378u): another ~18% higher: 9.55 x sqrt(1.18) = 10.37.
const JUMP = 12.4; // Run 457 (Payton t1404u): jump ~9% higher again (was 10.37). NUM-132 (Kal: "do higher jumps"): ~20% higher again, 11.3 -> 12.4
/** Run 455b (Payton t1381u): seconds to ramp back up to normal speed after a sword swing. */
const SWING_RAMP_S = 1;
/** Run 419 JUMP_FEEL: how long (game s) a jump press waits for the ground. */
const JUMP_BUFFER = 0.16;
const HORSE_WALK = 12;
const HORSE_RUN = 22;
const BOMB_WIND = 0.34;

/** A warp/spawn target is only usable with finite numbers (a stray undefined became NaN everywhere: camera, audio). */
function finiteXZ(p: { x: number; z: number } | null | undefined): p is { x: number; z: number } {
  return Boolean(p) && Number.isFinite(p!.x) && Number.isFinite(p!.z);
}

/** Brief 20 phase 2/11: the field CaveMouth is gone; Sun Hollow's way in is the Mossy Hollow root arch. */
function cavernMouthOpen() {
  return false; // Brief 20 phase 11: FOREST_BY_ROOTS — no field mouth
}

function SunHollowMouth() {
  useGame((s) => s.worldsCleared);
  useGame((s) => s.quests);
  if (!cavernMouthOpen()) return null;
  return (
    <Near x={CAVE_MOUTH.x} z={CAVE_MOUTH.z} r={42}>
      <CaveMouth />
    </Near>
  );
}

function beginRoomWarp(to: WorldId, x: number, z: number, walk?: { x: number; z: number }) {
  if (live.roomWarp || live.warp) return;
  live.roomWarp = {
    to,
    x,
    z,
    t: 0,
    phase: "out",
    walkX: walk?.x,
    walkZ: walk?.z,
  };
  if (to === "cavern") {
    live.banner = "Sun Hollow";
    live.objective = "Find the heart of Sun Hollow.";
  } else if (to === "meadow") {
    live.objective = "";
  }
}

const FALLBACK_LOOK = {
  tunic: "#4a6a48",
  sash: "#c9a227",
  hair: "#c6ae6a",
  skin: "#c49674",
  boots: "#3a2820",
  pants: "#3a5a88",
};

function handPos() {
  const fx = -Math.sin(live.yaw);
  const fz = -Math.cos(live.yaw);
  const rx = Math.cos(live.yaw);
  const rz = -Math.sin(live.yaw);
  return {
    x: live.x + fx * 0.42 + rx * 0.32,
    y: live.y + 1.08,
    z: live.z + fz * 0.42 + rz * 0.32,
  };
}

function clearShots() {
  // Foe positions are rewritten every frame by live foes; drop the last world's (the horse reads these).
  live.foeTrack = {};
  live.arrows.length = 0;
  live.booms.length = 0;
  live.bombs.length = 0;
  live.throws.length = 0;
}

// Run 456 SHIELD_CLIPS: which shield he carries picks the metal or the wooden hit clips.
setShieldMetalProbe(() => heroShieldIsMetal()); // Run 502: the shield he carries now
setShieldBlockHook(shieldBlocked);
setSmashBreakSound(() => sfx.wallCrumble());
setSparkShieldProbe(() => heroShieldIsMetal());

/** Run 513 BOMB_BALL: blow up the square bomb where it sits; foes take one sword hit. Set by Projectiles. */
let bombBallHitFoes: ((x: number, z: number) => void) | null = null;
let bombBallBlastFx: ((x: number, y: number, z: number) => void) | null = null;
/** The spent bomb left in live.bombs (boom = true) for a moment so secrets / walls that watch live.bombs see it. */
let bombMirror: (typeof live.bombs)[number] | null = null;
let bombBallSpent: { obj: (typeof live.bombs)[number]; until: number } | null = null;
function bombBallBlast(at: { x: number; y: number; z: number }) {
  explodeAt(at.x, at.y, at.z);
  bombBallHitFoes?.(at.x, at.z);
  bombBallBlastFx?.(at.x, at.y, at.z);
  const obj = { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, fuse: 0, boom: true, spin: 0, bounce: 0 };
  live.bombs.push(obj);
  bombBallSpent = { obj, until: live.playT + 0.3 };
}
splitCoop.p2BlastCb = (x, y, z) => bombBallBlast({ x, y, z });

function explodeAt(x: number, y: number, z: number) {
  puffAt(x, z, y, true);
  crackAt(x, z);
  sfx.bomb(); // Run 456: round 5 X1 clip
  rumble("bomb"); // Run 430 RUMBLE: every bomb / blast
  soundCue(x, z);
  live.blast = { x, z, t: 0.45 };
  live.spark = 1;
  shatterRocks(x, z);
  blastCrackWall(x, z);
  blastCanyonNook(x, z);
  const g = useGame.getState();
  if (Math.hypot(live.x - x, live.z - z) < 2.6 && live.y < y + 2.2) {
    g.hurtField(6, true);
    live.knock = { vx: (live.x - x) * 4, vz: (live.z - z) * 4, t: 0.28 };
  }
}

/** Run 150 SHIELD_FRONT (OoT): the raised shield only covers the front (~140 degrees); hits from the side or back land. */
function shieldCovers(sx: number, sz: number) {
  return useGame.getState().hasShield && shieldFacing(sx, sz);
}

/** Brief 20 phase 9e: heart chests added from now on get their own heart id (the old ones keep item+coins ids). */
const OWN_HEART_ID = new Set(["whp"]);
function grantChestItem(item: string | undefined, coins: number, chestId?: string) {
  grantChestGear(chestId); // Run 503 HERO_GEAR
  const g = useGame.getState();
  if (coins) g.addCoins(coins);
  if (item === "sword") {
    g.grantSword();
    revealItem("sword", true);
  } else if (item === "axe") {
    g.grantAxe();
    revealItem("axe", true);
  } else if (item === "ocarina") {
    g.grantOcarina();
    revealItem("ocarina", true);
  } else if (item === "bow") {
    if (chestItemAlreadyOwned("bow", { hasBow: g.hasBow })) {
      g.addCoins(OWNED_CHEST_RUPEES);
      revealItem("coin", true);
    } else {
      g.grantBow();
      revealItem("bow", true);
    }
  } else if (item === "sling") {
    // NUM-126: the slingshot is gone; a leftover sling chest pays coins.
    g.addCoins(OWNED_CHEST_RUPEES);
    revealItem("coin", true);
  } else if (item === "boom") {
    if (chestItemAlreadyOwned("boom", { hasBoom: g.hasBoom })) {
      g.addCoins(OWNED_CHEST_RUPEES);
      revealItem("coin", true);
    } else {
      g.grantBoom();
      revealItem("boom", true);
    }
  } else if (item === "bombs") {
    // NUM-245: bombs are gone; an old bomb chest pays coins instead.
    g.addCoins(OWNED_CHEST_RUPEES);
    revealItem("coin", true);
  } else if (item === "hook") {
    if (chestItemAlreadyOwned("hook", { hasHook: (g.quests?.hook ?? 0) >= 1 })) {
      g.addCoins(OWNED_CHEST_RUPEES);
      revealItem("coin", true);
    } else {
      g.setQuest("hook", 1);
      revealItem("hook", true);
    }
  } else if (item === "flippers") {
    // Run 249: Blue Lake's Swim Flippers (quests.flippers). A save that has them gets rupees instead.
    if (hasFlippers(g.quests)) {
      g.addCoins(OWNED_CHEST_RUPEES);
      revealItem("coin", true);
    } else {
      g.setQuest(FLIPPERS_QUEST, 1);
      revealItem("flippers", true);
      live.hint = "Swim Flippers! Swim faster. In deep water, hold the dive button to sink to the bottom.";
    }
  } else if (item === "freeze") {
    // Run 254: Clock Tower's Time Freezer (quests.timeFreezer), put on a free C button. A second chest pays rupees.
    if (hasTimeFreezer(g.quests)) {
      g.addCoins(OWNED_CHEST_RUPEES);
      revealItem("coin", true);
    } else {
      g.setQuest(TF_QUEST, 1);
      autoAssignC("freeze");
      revealItem("freeze", true);
      live.hint = "The Time Freezer! It is on a C button. Press it: monsters near you freeze, and a ticking lever stops.";
    }
  } else if (item === "goggles") {
    // Run 254: Night Grave's Dark Goggles (quests.goggles). A save that has them gets rupees instead.
    if (hasGoggles(g.quests)) {
      g.addCoins(OWNED_CHEST_RUPEES);
      revealItem("coin", true);
    } else {
      g.setQuest(GOGGLES_QUEST, 1);
      revealItem("goggles", true);
      live.hint = "Dark Goggles! In dark places they go on by themselves. The hidden stones show from far away.";
    }
  } else if (item === "compass") {
    g.grantCompass();
    revealItem("compass", true);
  } else if (item === "heart") {
    g.grantHeartContainer(chestId && OWN_HEART_ID.has(chestId) ? `chest-heart-${chestId}` : `chest-${item}-${coins}`);
    revealItem("container", true);
  } else if (coins) {
    revealItem("coin", true);
  }
}

/**
 * Water drag while wading (Run 20). It is deliberate: a steady wade is about half speed; pushing through
 * (live.wadePush, Shift or a full stick) is clearly faster but still well short of a dry run. Each stride
 * surges as the foot plants and drags as the leg comes through, so the pace reads as wading, not a slow jog.
 */
let wadeHinted = false;
function wadeDrag(lake: boolean, footPhase: number) {
  const base = live.wadePush ? (lake ? 0.86 : 0.74) : lake ? 0.62 : 0.46;
  const surge = 1 + 0.12 * Math.cos(footPhase * 2);
  return base * surge;
}

/** Run 156 WALL_AUDIT (dev): names of the colliders that moved the last probed step. */
const colTrace = { on: false, tags: [] as string[] };
/** NUM-89 Run 552 TREE_CLIMB: the branch-ring floor (only from its own level, like the prop tops), else lo. */
function branchFloor(x: number, z: number, y: number, lo: number) {
  const b = treeBranchPerch(x, z);
  return b > 0 && y > b - 0.3 ? b : lo;
}

function collideWorld(nx: number, nz: number, worldId: WorldId, rt: PuzzleRuntime, skipBlock?: string | null, people = true) {
  // Overworld-only colliders (village props, keep, temple gate rock, finds): their meadow coordinates overlap the
  // temple floors, e.g. a village prop sat across the Sun Hollow hub at x~11-15 and walled off the east wing.
  const ow = !isDungeon(worldId);
  let x = nx;
  let z = nz;
  if (live.house) {
    const a = collideInterior(x, z);
    if (a) {
      x = a.x;
      z = a.z;
    }
    const b = collideFurniture(x, z);
    if (b) {
      x = b.x;
      z = b.z;
    }
    const c = collidePeople(x, z);
    if (c) {
      x = c.x;
      z = c.z;
    }
    return { x, z };
  }
  if (!onSurface()) {
    if (live.realm === "crystal") return collideCrystal(x, z) ?? { x, z };
    if (live.realm === TREASURE_REALM) return collideRoom(x, z) ?? { x, z };
    if (live.realm === "grotto") return collideGrotto(x, z) ?? { x, z };
    if (onSledHill()) return collideSled(x, z) ?? { x, z };
    if (live.realm === "jail") return collideJail(x, z) ?? { x, z };
    if (live.realm === "market") return collideMarket(x, z) ?? { x, z };
    if (onDeepwood()) return collideDeep(x, z) ?? { x, z };
    if (live.realm === "waystone") return collideWay(x, z) ?? { x, z };
    const caveSpace = collideCave(x, z);
    return caveSpace ?? { x, z };
  }
  // Island Plan Phase 1 (flag): no walking straight up a cliff face or out into deep sea.
  if (ISLAND_ON && worldId === "meadow" && people) {
    const isle = islandStep(live.x, live.z, x, z, heightAt, live.y - heightAt(live.x, live.z) > 0.6);
    if (isle) {
      if (colTrace.on) colTrace.tags.push("isle");
      x = isle.x;
      z = isle.z;
    }
  }
  const cornWall = worldId === "meadow" ? collideCornMaze(x, z) : null;
  if (cornWall) {
    if (colTrace.on) colTrace.tags.push("cornMaze");
    x = cornWall.x;
    z = cornWall.z;
  }
  const jailGate = worldId === "meadow" ? collideJailGate(x, z) : null;
  if (jailGate) {
    if (colTrace.on) colTrace.tags.push("jailGate");
    x = jailGate.x;
    z = jailGate.z;
  }
  const sledGate = worldId === "meadow" ? collideSledGate(x, z) : null;
  if (sledGate) {
    if (colTrace.on) colTrace.tags.push("sledGate");
    x = sledGate.x;
    z = sledGate.z;
  }
  // NUM-8 VALLEY_MARKS (Run 535): the island landmarks' arch legs, standing stones, cairn, fire ring and lean-to.
  const vmark = ISLAND_ON && worldId === "meadow" ? collideValleyMarks(x, z) : null;
  if (vmark) {
    if (colTrace.on) colTrace.tags.push("valleyMark");
    x = vmark.x;
    z = vmark.z;
  }
  // NUM-8 VOLCANO_CORNER (Run 537): basalt column clumps, big charred boulders, the Basalt Arch legs and Cinder Cairn.
  const vpol = ISLAND_ON && worldId === "meadow" ? collideVolcanoPolish(x, z) : null;
  if (vpol) {
    if (colTrace.on) colTrace.tags.push("volcanoPolish");
    x = vpol.x;
    z = vpol.z;
  }
  const crag = worldId === "meadow" ? collideArchCrags(x, z) : null;
  if (crag) {
    if (colTrace.on) colTrace.tags.push("archCrag");
    x = crag.x;
    z = crag.z;
  }
  const mouth = ow ? collideMouth(x, z) : null;
  if (mouth) {
    if (colTrace.on) colTrace.tags.push("mouth");
    x = mouth.x;
    z = mouth.z;
  }
  if (worldId === "meadow" && !live.house) {
    const st = useGame.getState();
    const gap = collideDashGap(x, z, dashWayOpen(st.quests, st.worldsCleared, live.dashCast), Boolean(live.dashCast));
    if (gap) {
      if (colTrace.on) colTrace.tags.push("dashGap");
      x = gap.x;
      z = gap.z;
    }
    const shelf = collideSparkShelf(x, z, sparkWayOpen(st.quests, st.worldsCleared, live.sparkCast), Boolean(live.sparkCast));
    if (shelf) {
      if (colTrace.on) colTrace.tags.push("sparkShelf");
      x = shelf.x;
      z = shelf.z;
    }
  }
  const ring = worldId === "meadow" ? collideCastleField(x, z) : null; // Run 153 OAKSTEAD_FIELD
  if (ring) {
    if (colTrace.on) colTrace.tags.push("ring");
    x = ring.x;
    z = ring.z;
  }
  const lakeRock = worldId === "lake" ? collideLakeRocks(x, z) : null;
  if (lakeRock) {
    if (colTrace.on) colTrace.tags.push("lakeRock");
    x = lakeRock.x;
    z = lakeRock.z;
  }
  const h = collideHouses(x, z, worldId);
  if (h) {
    if (colTrace.on) colTrace.tags.push("h");
    x = h.x;
    z = h.z;
  }
  // Run 329 ROUND_CITY: Ringhold's ring wall, gatehouses, towers, houses, fountain and lamp posts.
  // NUM-129: collideCity(x, z) now also gets his height, so on the kite he passes over Ringhold when high enough.
  const city = worldId === "meadow" && ow && !live.house && !live.doorUse ? collideCity(x, z, live.y) : null;
  if (city) {
    if (colTrace.on) colTrace.tags.push("city");
    x = city.x;
    z = city.z;
  }
  if (worldId === "meadow" && ISLAND_ON && ow && !live.house && !live.doorUse) {
    const dusk = collideDuskspireCastle(x, z, live.y);
    if (dusk) { x = dusk.x; z = dusk.z; }
    const alder = collideAlderhaven(x, z, live.y);
    const ntown = collideNewTown(x, z, live.y, heightAt);
    if (ntown) { x = ntown.x; z = ntown.z; }
    if (alder) { x = alder.x; z = alder.z; }
  }
  const k = ow ? collideKeep(x, z) : null;
  if (k) {
    if (colTrace.on) colTrace.tags.push("k");
    x = k.x;
    z = k.z;
  }
  const fall = ow ? collideFall(x, z) : null;
  if (fall) {
    if (colTrace.on) colTrace.tags.push("fall");
    x = fall.x;
    z = fall.z;
  }
  const creek = ow ? collideCreek(x, z) : null;
  if (creek) {
    if (colTrace.on) colTrace.tags.push("creek");
    x = creek.x;
    z = creek.z;
  }
  const logHit = ow ? collideLog(x, z) : null;
  if (logHit) {
    if (colTrace.on) colTrace.tags.push("logHit");
    x = logHit.x;
    z = logHit.z;
  }
  const glade = ow ? collideGlade(x, z) : null;
  if (glade) {
    if (colTrace.on) colTrace.tags.push("glade");
    x = glade.x;
    z = glade.z;
  }
  const bowl = collideFountain(x, z);
  if (bowl) {
    if (colTrace.on) colTrace.tags.push("bowl");
    x = bowl.x;
    z = bowl.z;
  }
  const rock = ow ? collideStone(x, z) : null;
  if (rock) {
    if (colTrace.on) colTrace.tags.push("rock");
    x = rock.x;
    z = rock.z;
  }
  const terrace = worldId === "meadow" ? collideTerrace(x, z) : null;
  if (terrace) {
    if (colTrace.on) colTrace.tags.push("terrace");
    x = terrace.x;
    z = terrace.z;
  }
  const cave = worldId === "meadow" ? collideSecret(x, z) : null;
  if (cave) {
    if (colTrace.on) colTrace.tags.push("cave");
    x = cave.x;
    z = cave.z;
  }
  const gate = worldId === "meadow" ? collideReturn(x, z) : null;
  if (gate) {
    if (colTrace.on) colTrace.tags.push("gate");
    x = gate.x;
    z = gate.z;
  }
  const nook = worldId === "meadow" ? collideNooks(x, z) : null;
  if (nook) {
    if (colTrace.on) colTrace.tags.push("nook");
    x = nook.x;
    z = nook.z;
  }
  const hole = ow ? collideRockHoles(x, z) : null;
  if (hole) {
    if (colTrace.on) colTrace.tags.push("hole");
    x = hole.x;
    z = hole.z;
  }
  const face = ow ? collideWalls(x, z) : null;
  if (face) {
    if (colTrace.on) colTrace.tags.push("face");
    x = face.x;
    z = face.z;
  }
  if (ow) {
    const wallSite = growWallSite();
    const growFace = collideGrowWall(x, z, live.y, heightAt(wallSite.x, wallSite.z), live.climbing);
    if (growFace) {
      if (colTrace.on) colTrace.tags.push("growWall");
      x = growFace.x;
      z = growFace.z;
    }
  }
  const pal = worldId === "meadow" ? collidePalisade(x, z) : null;
  if (pal) {
    if (colTrace.on) colTrace.tags.push("pal");
    x = pal.x;
    z = pal.z;
  }
  const moat = worldId === "meadow" ? collideMoat(x, z) : null;
  if (moat) {
    if (colTrace.on) colTrace.tags.push("moat");
    x = moat.x;
    z = moat.z;
  }
  const castleDoor = worldId === "meadow" ? collideCastleGate(x, z) : null;
  if (castleDoor) {
    if (colTrace.on) colTrace.tags.push("castleDoor");
    x = castleDoor.x;
    z = castleDoor.z;
  }
  const ridge = worldId === "meadow" ? collideRidge(x, z) : null;
  if (ridge) {
    if (colTrace.on) colTrace.tags.push("ridge");
    x = ridge.x;
    z = ridge.z;
  }
  const rangeHit = worldId === "meadow" ? collideRange(x, z, Boolean(useGame.getState().quests?.rangeCrystal)) : null;
  if (rangeHit) {
    if (colTrace.on) colTrace.tags.push("rangeHit");
    x = rangeHit.x;
    z = rangeHit.z;
  }
  const pale = worldId === "meadow" && onSurface() ? collidePale(x, z, Boolean(useGame.getState().quests?.rangeCrystal)) : null;
  if (pale) {
    if (colTrace.on) colTrace.tags.push("pale");
    x = pale.x;
    z = pale.z;
  }
  const tree = worldId === "meadow" ? collideGiant(x, z) : null;
  if (tree) {
    if (colTrace.on) colTrace.tags.push("tree");
    x = tree.x;
    z = tree.z;
  }
  const yard = worldId === "meadow" ? collideCastle(x, z) : null;
  if (yard) {
    if (colTrace.on) colTrace.tags.push("yard");
    x = yard.x;
    z = yard.z;
  }
  const fieldProp = worldId === "meadow" && onSurface() ? collideFieldProps(x, z) : null;
  if (fieldProp) {
    if (colTrace.on) colTrace.tags.push("fieldProp");
    x = fieldProp.x;
    z = fieldProp.z;
  }
  const region = worldId === "meadow" ? collideRegions(x, z) : null;
  if (region) {
    if (colTrace.on) colTrace.tags.push("region");
    x = region.x;
    z = region.z;
  }
  // Run 334 VOLCANO_LOOK: basalt crags on Ember Peak are solid.
  const vcrag = ISLAND_ON && worldId === "meadow" && onSurface() && !live.house ? collideVolcanoCrags(x, z) : null;
  if (vcrag) {
    if (colTrace.on) colTrace.tags.push("vcrag");
    x = vcrag.x;
    z = vcrag.z;
  }
  const found = ow ? collideFinds(x, z) : null;
  if (found) {
    if (colTrace.on) colTrace.tags.push("found");
    x = found.x;
    z = found.z;
  }
  const wow = ow ? collideWow(x, z) : null;
  if (wow) {
    if (colTrace.on) colTrace.tags.push("wow");
    x = wow.x;
    z = wow.z;
  }
  const lmk = worldId === "meadow" && !live.house ? collideLandmarks(x, z) : null;
  if (lmk) {
    if (colTrace.on) colTrace.tags.push("lmk");
    x = lmk.x;
    z = lmk.z;
  }
  const brk = worldId === "meadow" ? collideBreakables(x, z) : null;
  if (brk) {
    if (colTrace.on) colTrace.tags.push("brk");
    x = brk.x;
    z = brk.z;
  }
  const plains = worldId === "meadow" ? collidePlains(x, z) : null;
  if (plains) {
    if (colTrace.on) colTrace.tags.push("plains");
    x = plains.x;
    z = plains.z;
  }
  const alive = ow ? collideAlive(x, z) : null;
  if (alive) {
    if (colTrace.on) colTrace.tags.push("alive");
    x = alive.x;
    z = alive.z;
  }
  const v = ow ? collideVillage(x, z, live.vx > 2) : null;
  if (v) {
    if (colTrace.on) colTrace.tags.push("v");
    x = v.x;
    z = v.z;
  }
  const g = ow ? collideGates(x, z) : null;
  if (g) {
    if (colTrace.on) colTrace.tags.push("g");
    x = g.x;
    z = g.z;
  }
  const bl = collideBlocks(rt, x, z, skipBlock);
  if (bl) {
    if (colTrace.on) colTrace.tags.push("bl");
    x = bl.x;
    z = bl.z;
  }
  if (collideDoors(rt, PUZZLES[worldId], x, z)) {
    return { x: live.x, z: live.z, blocked: true };
  }
  if (isDungeon(worldId)) {
    const d = clampDungeon(x, z, worldId);
    x = d.x;
    z = d.z;
  }
  // Far Tower ledge fix: above the old low solid the tower and the high-door balcony are solid, so the kite cannot fly through.
  if (ow && worldId === "meadow") {
    const ft = collideFarTower(x, z, live.y, heightAt(FD_TOWER.x, FD_TOWER.z) - FD_GROUP_SINK, Boolean(live.gliding));
    if (ft) {
      if (colTrace.on) colTrace.tags.push("farTower");
      x = ft.x;
      z = ft.z;
    }
  }
  // Meadow trees, rocks and the last known meadow NPC spots: none of them exist inside a temple.
  for (const list of ow ? treeSolids.values() : []) {
    for (const t of list) {
      const dx = x - t.x;
      const dz = z - t.z;
      const rad = t.r + 0.3;
      if (Math.abs(dx) > rad || Math.abs(dz) > rad) continue;
      if (t.k && fallenTrees.has(t.k)) continue;
      // NUM-129: pass cleanly over trees when gliding / flying above their tops.
      if (live.y >= heightAt(t.x, t.z) + (t.h ?? TRUNK_TOP_FALLBACK) - 0.15) continue;
      const d2 = dx * dx + dz * dz;
      if (d2 < rad * rad && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        x = t.x + (dx / d) * rad;
        z = t.z + (dz / d) * rad;
        if (colTrace.on) colTrace.tags.push(`tree@${t.x.toFixed(0)},${t.z.toFixed(0)}r${t.r.toFixed(1)}`);
      }
    }
  }
  for (const r of ow ? ROCKS : []) {
    if (rockGone(r.x, r.z)) continue;
    if (live.y >= heightAt(r.x, r.z) + rockHeight(r.s) - 0.15) continue;
    const rad = rockRadius(r.s) * 0.92;
    const dx = x - r.x;
    const dz = z - r.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < rad * rad && d2 > 1e-6) {
      const d = Math.sqrt(d2);
      x = r.x + (dx / d) * rad;
      z = r.z + (dz / d) * rad;
      if (colTrace.on) colTrace.tags.push("rock");
    }
  }
  for (const p of ow && people ? Object.values(live.npcPos) : []) {
    if (!p) continue;
    const dx = x - p.x;
    const dz = z - p.z;
    const rad = 0.46;
    const d2 = dx * dx + dz * dz;
    if (d2 < rad * rad && d2 > 1e-6) {
      const d = Math.sqrt(d2);
      x = p.x + (dx / d) * rad;
      z = p.z + (dz / d) * rad;
    }
  }
  if (worldId === "meadow" && !live.balloonRide && !live.zipping) {
    const rim = collideRanges(x, z);
    if (rim) {
      if (colTrace.on) colTrace.tags.push("ranges");
      x = rim.x;
      z = rim.z;
    }
    if (!live.cheatFly) {
      const hid = collideHidden(x, z);
      if (hid) {
        if (colTrace.on) colTrace.tags.push("hidden");
        x = hid.x;
        z = hid.z;
      }
    }
  }
  // Run 288 (flag): Waystone Hollow's cliff walls sit on the surface just past the NE cut.
  if (ISLAND_ON && worldId === "meadow") {
    const way = collideWay(x, z);
    if (way) {
      if (colTrace.on) colTrace.tags.push("way");
      x = way.x;
      z = way.z;
    }
  }
  return { x, z };
}

/** Walk the move in short steps so a sprint cannot skip through a wall. */
function stepSolids(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  worldId: WorldId,
  rt: PuzzleRuntime,
  skipBlock?: string | null,
  people = true,
) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / 0.12));
  let x = x0;
  let z = z0;
  const sx = dx / steps;
  const sz = dz / steps;
  for (let i = 0; i < steps; i++) {
    const hit = collideWorld(x + sx, z + sz, worldId, rt, skipBlock);
    x = hit.x;
    z = hit.z;
  }
  return { x, z };
}

/**
 * Run 451 SWORD_BOUNCE: is (x,z) inside something the blade should clang off (a trunk, rock, stone or wooden wall, fence,
 * village prop)? Uses collideWorld's own tags so it never bounces off pots, doors, people or invisible edges.
 */
const HARD_TAGS = /^(tree|rock|h|k|city|pal|yard|fieldProp|lmk|bl|face|v|bowl|castleDoor|plains)/;
function hardAt(x: number, z: number, worldId: WorldId, rt: PuzzleRuntime) {
  if (worldId !== "meadow") return false;
  const was = colTrace.on;
  const n0 = colTrace.tags.length;
  colTrace.on = true;
  const r = collideWorld(x, z, worldId, rt);
  colTrace.on = was;
  const tags = colTrace.tags.splice(n0);
  if (Math.hypot(r.x - x, r.z - z) < 0.02) return false;
  return tags.some((t) => HARD_TAGS.test(t));
}

/** Pushes a point out of any drawn trunk (warp and spawn targets, or a stationary hero a tree registered on top of). */
function outOfTrunks(x: number, z: number, pad = 0.3) {
  for (const [key, list] of treeSolids.entries()) {
    for (const t of list) {
      const rad = t.r + pad;
      const dx = x - t.x;
      const dz = z - t.z;
      if (Math.abs(dx) > rad || Math.abs(dz) > rad) continue;
      if (t.k && fallenTrees.has(t.k)) continue;
      // Far Tower ledge fix: the tower's ground circle (r 9.8) reaches out past the high-door balcony, so this
      // grounded push used to shove him off the balcony. Up above the old low solid the circle no longer applies.
      if (key === "farTower" && live.y >= heightAt(t.x, t.z) + TRUNK_TOP_FALLBACK - 0.15) continue;
      const d = Math.hypot(dx, dz);
      if (d >= rad) continue;
      const ux = d > 1e-4 ? dx / d : 1;
      const uz = d > 1e-4 ? dz / d : 0;
      x = t.x + ux * rad;
      z = t.z + uz * rad;
    }
  }
  return { x, z };
}

function collideFoe(nx: number, nz: number, worldId: WorldId) {
  // Inside a temple only the temple's own walls count: the keep, village props and meadow trees/rocks below sit
  // on top of temple floors (same coordinates) and used to stop foes on invisible posts there.
  if (isDungeon(worldId)) return clampDungeon(nx, nz, worldId);
  let x = nx;
  let z = nz;
  const h = collideHouses(x, z, worldId);
  if (h) {
    x = h.x;
    z = h.z;
  }
  const k = collideKeep(x, z);
  if (k) {
    x = k.x;
    z = k.z;
  }
  const v = collideVillage(x, z, false);
  if (v) {
    x = v.x;
    z = v.z;
  }
  for (const list of treeSolids.values()) {
    for (const t of list) {
      if (t.k && fallenTrees.has(t.k)) continue;
      const rad = t.r + 0.35;
      const dx = x - t.x;
      const dz = z - t.z;
      if (Math.abs(dx) > rad || Math.abs(dz) > rad) continue;
      const d2 = dx * dx + dz * dz;
      if (d2 < rad * rad && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        x = t.x + (dx / d) * rad;
        z = t.z + (dz / d) * rad;
      }
    }
  }
  for (const r of ROCKS) {
    if (rockGone(r.x, r.z)) continue;
    const rad = rockRadius(r.s) * 0.92;
    const dx = x - r.x;
    const dz = z - r.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < rad * rad && d2 > 1e-6) {
      const d = Math.sqrt(d2);
      x = r.x + (dx / d) * rad;
      z = r.z + (dz / d) * rad;
    }
  }
  return { x, z };
}

function mixHex(a: string, b: string, t: number): string {
  return "#" + new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t))).getHexString();
}

/** NUM-87: low/iPad sun shadow map size and half-width (m) of its box around the hero. */
const LOW_SHADOW_MAP = 1024;
const LOW_SHADOW_SPAN = 18;

function DayNight({ worldId }: { worldId: WorldId }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const lowShadowTick = useRef(0);
  const fill = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const amb = useRef<THREE.AmbientLight>(null);
  const bgCol = useRef(new THREE.Color());
  const sunCol = useRef(new THREE.Color());
  const hemiSky = useRef(new THREE.Color());
  const hemiGnd = useRef(new THREE.Color());
  const fogCol = useRef(new THREE.Color());
  const tmpA = useRef(new THREE.Color());
  const tmpB = useRef(new THREE.Color());
  const { scene, gl, camera } = useThree();
  const hi = gfxLevel(gl) === "high";
  const tint = WORLD_TINT[worldId];
  const env = useMemo(() => getStoryEnv(), []);
  useFrame(() => {
    const studio = live.charView ? live.studioLight : null;
    const { t: hr } = gameClock();
    const elev = Math.sin(live.day * Math.PI * 2);
    let dusk = duskAmt(hr);
    if (studio === "afternoon") dusk = 0;
    if (studio === "sunset") dusk = 0.28;
    if (studio === "night") dusk = 1;
    if (studio === "shade") dusk = 0;
    if (studio === "interior") dusk = 0.15;
    live.dusk = dusk;
    {
      // Golden-hour band of the dusk ramp (sunset and sunrise); none indoors or underground.
      const sm = (a: number, b: number, x: number) => {
        const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
        return u * u * (3 - 2 * u);
      };
      const g = sm(0.04, 0.26, dusk) * (1 - sm(0.46, 0.64, dusk));
      // Run 377 SUNSET_EVENING (Payton: dramatic sunsets only in the evening): the full burn is the evening's;
      // dawn keeps a soft, paler glow so morning is not a second copy of the sunset.
      const dawnSoft = hr < 12 && !studio ? 0.32 : 1;
      atmo.glow = live.house || live.dungeon || isDungeon(worldId) ? 0 : g * dawnSoft;
    }
    live.night = dusk > 0.62;

    const daySky = `rgb(${Math.round(tint.sky[0] * 2.4 + 80)}, ${Math.round(tint.sky[1] * 2.2 + 90)}, ${Math.round(tint.sky[2] * 2 + 110)})`;
    // NUM-105 follow-up (Kal t1787u "every thing brighter pls!"): brighter, sunnier daytime (was 1.05 / 0.62 / 0.28).
    let dSun = 1.2 + Math.max(0, elev) * 0.55;
    let dHemi = 0.72 + Math.max(0, elev) * 0.22;
    let dAmb = 0.34 + Math.max(0, elev) * 0.12;
    let dSunC = "#fff1d0";
    let dSky = "#d8ecff";
    let dGnd = "#6a7a48";
    let dFog = tint.fog;
    let dBg = daySky;
    let dNear = 55;
    let dFar = 480;
    if (worldId === "meadow") {
      // Run 209 FIELD_GOLD (Payton: golden sunset colors on Numera Field). Keep the day/night
      // clock; warm the Field's daytime key and haze toward honey gold so it is not a cold noon
      // blue. Night and the real dusk sunset band stay as they are.
      // Look pass 2 (Payton's painterly reference): warm strong sun, cool sky-blue fill so shadows go cool,
      // and blue aerial haze so far hills fade blue. Replaces the Run 209 honey-gold noon.
      dSunC = "#ffdcaa";
      dSky = "#9fbce6";
      dGnd = "#5e6a34";
      dFog = "#b4cae2";
      dBg = "#8fb6e2";
      // NUM-105 follow-up (Kal t1787u): sunnier Field day (was sun 1.75, hemi 0.52, amb 0.22).
      dSun = 1.98 + Math.max(0, elev) * 0.2;
      dHemi = 0.64;
      dAmb = 0.3;
      dNear = 140;
      dFar = 760;
    }
    if (hr >= 6.2 && hr < 11 && !studio) {
      const morn = Math.sin(((hr - 6.2) / 4.8) * Math.PI) * (1 - dusk);
      dSun += 0.55 * morn;
      dAmb += 0.28 * morn;
      dSunC = "#ffe8b8";
      dSky = "#e8f4c8";
      dFog = worldId === "meadow" ? "#e6e2c8" : "#e8eec8";
      dBg = worldId === "meadow" ? "#cfe2ee" : "#f3ecd4";
    }

    // Run 318 SUNSET_GLOW (Payton 2026-11-26: more golden sunset glow): the late afternoon (3-5 PM) leans honey-gold
    // before the real dusk band starts, with a warmer low sun and golden haze; the band itself is richer below.
    if (hr >= 15 && hr < 17.2 && !studio && !live.house) {
      const aft = Math.sin(((hr - 15) / 2.2) * Math.PI * 0.5 + 0.0) * (1 - dusk);
      dSun += 0.3 * aft;
      dSunC = mixHex(dSunC, "#ffb458", 0.55 * aft);
      dSky = mixHex(dSky, "#ffd9a0", 0.5 * aft);
      dFog = mixHex(dFog, "#f4c488", 0.5 * aft);
      dBg = mixHex(dBg, "#f6c58a", 0.45 * aft);
    }

    // Sunset: golden-hour key light and a honey haze rather than a brick-red murk.
    // Run 377 SUNSET_EVENING: the evening band is the dramatic one (deep amber key, warm dusty haze, longer air);
    // dawn uses a soft peach version of the same band instead of the full burn.
    const dawn = hr < 12 && !studio;
    const gSun = dawn ? 1.5 : 1.95;
    const gHemi = dawn ? 0.46 : 0.38;
    const gAmb = dawn ? 0.22 : 0.18;
    const gSunC = dawn ? "#ffc89a" : "#ff8a26";
    const gSky = dawn ? "#f2d8c4" : "#ffbe6e";
    const gGnd = dawn ? "#6e6448" : "#8a5a32";
    const gFog = dawn ? "#e6cbb8" : "#ee9650";
    const gBg = dawn ? "#e4c2b0" : "#ec8c48";
    const gNear = dawn ? 70 : 80;
    const gFar = dawn ? 430 : 470;

    // Night reads as night: a cool moon key over deep-blue fill. Kept bright enough that paths, foes and
    // edges stay readable on an iPad; warm windows, lanterns and torches carry the colour (NightGlow).
    // Look pass 2 (Payton's reference: deep blue-purple night, big moon): a cool silver moon key with real
    // contrast, desaturated blue-violet sky fill, violet haze. Grass reads blue-grey under the moon, not neon.
    // Run 310 (Payton 11-24: realistic night): bluer, stronger moon key (silhouettes and moonlit tops read), a steel-blue
    // sky fill instead of violet, a little ground bounce so undersides are not pitch black, navy haze.
    const nSun = 0.95;
    const nHemi = 0.46;
    const nAmb = 0.17;
    const nSunC = "#a9bef0";
    const nSky = "#42598f";
    const nGnd = "#1a2132";
    const nFog = "#17213d";
    const nBg = "#0a1230";
    const nNear = 52;
    const nFar = 380;

    // Run 76: blue hour between the golden band and night (dusk ~0.72; ~20:00 and ~5:50). Golden went straight to
    // night in RGB, so the whole world passed through a muddy brick-brown haze (fog #855a4e at 19:56 and 6:00).
    // Now the haze cools to a violet-blue twilight with a lavender key, and fill stays up so it reads on an iPad.
    const bAt = 0.72;
    const bSun = 0.95;
    const bHemi = 0.5;
    const bAmb = 0.24;
    const bSunC = "#e0b0c0";
    const bSky = "#8a8cc8";
    const bGnd = "#3c3a4c";
    const bFog = "#5a5c94";
    const bBg = "#454c88";
    const bNear = 62;
    const bFar = 420;

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const mix = (a: string, b: string, t: number, out: THREE.Color) => {
      tmpA.current.set(a);
      tmpB.current.set(b);
      out.copy(tmpA.current).lerp(tmpB.current, t);
    };

    let sunI: number;
    let hemiI: number;
    let ambI: number;
    let fogNear: number;
    let fogFar: number;
    if (dusk <= 0) {
      sunI = dSun;
      hemiI = dHemi;
      ambI = dAmb;
      fogNear = dNear;
      fogFar = dFar;
      sunCol.current.set(dSunC);
      hemiSky.current.set(dSky);
      hemiGnd.current.set(dGnd);
      fogCol.current.set(dFog);
      bgCol.current.set(dBg);
    } else if (dusk < 0.4) {
      // Run 318 SUNSET_GLOW: reach the full golden look sooner (by dusk 0.28, ~6 PM) and hold it to blue hour.
      const k = Math.min(1, dusk / 0.28);
      sunI = lerp(dSun, gSun, k);
      hemiI = lerp(dHemi, gHemi, k);
      ambI = lerp(dAmb, gAmb, k);
      fogNear = lerp(dNear, gNear, k);
      fogFar = lerp(dFar, gFar, k);
      mix(dSunC, gSunC, k, sunCol.current);
      mix(dSky, gSky, k, hemiSky.current);
      mix(dGnd, gGnd, k, hemiGnd.current);
      mix(dFog, gFog, k, fogCol.current);
      mix(dBg, gBg, k, bgCol.current);
    } else if (dusk < bAt) {
      const k = (dusk - 0.4) / (bAt - 0.4);
      sunI = lerp(gSun, bSun, k);
      hemiI = lerp(gHemi, bHemi, k);
      ambI = lerp(gAmb, bAmb, k);
      fogNear = lerp(gNear, bNear, k);
      fogFar = lerp(gFar, bFar, k);
      mix(gSunC, bSunC, k, sunCol.current);
      mix(gSky, bSky, k, hemiSky.current);
      mix(gGnd, bGnd, k, hemiGnd.current);
      mix(gFog, bFog, k, fogCol.current);
      mix(gBg, bBg, k, bgCol.current);
    } else {
      const k = (dusk - bAt) / (1 - bAt);
      sunI = lerp(bSun, nSun, k);
      hemiI = lerp(bHemi, nHemi, k);
      ambI = lerp(bAmb, nAmb, k);
      fogNear = lerp(bNear, nNear, k);
      fogFar = lerp(bFar, nFar, k);
      mix(bSunC, nSunC, k, sunCol.current);
      mix(bSky, nSky, k, hemiSky.current);
      mix(bGnd, nGnd, k, hemiGnd.current);
      mix(bFog, nFog, k, fogCol.current);
      mix(bBg, nBg, k, bgCol.current);
    }

    if (live.house || studio === "interior") {
      ambI += 0.38;
      hemiI += 0.12;
      sunI *= 0.35;
    }
    if (isDungeon(worldId) || live.dungeon) {
      // Run 34c: the shared murk was ~80% near-black on screen. A little more fill and longer fog so walls
      // and floors read, and each temple gets its own colour of dark (torch pools do the rest).
      sunI = 0.2;
      hemiI = 0.66;
      ambI = 0.28;
      sunCol.current.set("#c88850");
      hemiSky.current.set("#7a5a3e");
      hemiGnd.current.set("#2a2018");
      fogCol.current.set("#16110c");
      bgCol.current.set("#0a0806");
      fogNear = 14;
      fogFar = 66;
      const DARK_TINT: Partial<Record<WorldId, [string, string, string]>> = {
        // [hemi sky, hemi ground, fog]
        cavern: ["#8a6440", "#2c2016", "#1a120a"],
        marsh: ["#4a7a72", "#14241e", "#0c1a16"],
        fen: ["#5a8a86", "#14262a", "#0c1c1e"],
        hollow: ["#7a5a7a", "#221624", "#160e18"],
      };
      const dt0 = DARK_TINT[worldId];
      if (dt0) {
        hemiSky.current.set(dt0[0]);
        hemiGnd.current.set(dt0[1]);
        fogCol.current.set(dt0[2]);
      }
      if (darkWorld(worldId)) {
        // Night Grave & co.: cold moonlit fill instead of brown murk, and fog far enough to see the nave
        // columns; still dark at the edges, but readable on a tablet.
        hemiI = 0.56;
        ambI = 0.3;
        sunCol.current.set("#8a9ac8");
        hemiSky.current.set("#5a6a90");
        hemiGnd.current.set("#1a1c24");
        fogCol.current.set("#12151e");
        bgCol.current.set("#0a0c12");
        fogNear = 12;
        fogFar = 58;
      }
      if (worldId === "crater") {
        // Cinder Pit: an ember-lit cave. Warm red-orange bounce from below and a hot haze, instead of near-black.
        sunI = 0.3;
        hemiI = 0.52;
        ambI = 0.24;
        sunCol.current.set("#ff9a50");
        // Warm, not red: the orange belongs to the lava cracks and seams.
        hemiSky.current.set("#b08870");
        hemiGnd.current.set("#2e1c16");
        fogCol.current.set("#2c1009");
        bgCol.current.set("#160604");
        fogNear = 14;
        fogFar = 64;
      } else if (worldId === "lake") {
        // Blue Lake: cool aqua light filtering down through water, so floors, walls and the pool read.
        sunI = 0.3;
        hemiI = 0.56;
        ambI = 0.26;
        sunCol.current.set("#a8d8ec");
        hemiSky.current.set("#62acc8");
        hemiGnd.current.set("#12304a");
        fogCol.current.set("#0c2c3c");
        bgCol.current.set("#061820");
        fogNear = 14;
        fogFar = 70;
      } else if (worldId === "grove") {
        // Run 23, Green Forest: it shared the brown cave murk, so green floor, green walls and brown fog melted
        // into one flat field. Now leaf-filtered, gold-green light over a mossy floor and a deep green haze.
        sunI = 0.28;
        hemiI = 0.5;
        ambI = 0.22;
        sunCol.current.set("#d8e09a");
        hemiSky.current.set("#7a9a62");
        hemiGnd.current.set("#1c2614");
        fogCol.current.set("#0f1e12");
        bgCol.current.set("#08120a");
        fogNear = 12;
        fogFar = 56;
      }
      // Run 39/42: each styled temple has its own light (open-sky ones get daylight and a far sky haze).
      const sa = STYLE_ATMOS[worldId];
      if (sa) {
        sunI = sa.sun;
        hemiI = sa.hemi;
        ambI = sa.amb;
        sunCol.current.set(sa.key);
        hemiSky.current.set(sa.sky);
        hemiGnd.current.set(sa.gnd);
        fogCol.current.set(sa.fog);
        bgCol.current.set(sa.bg);
        fogNear = sa.near;
        fogFar = sa.far;
      }
      // Run 177 BRINECOIL_REBUILD: inside the Reed Crypt's boss crypt the open-sky daylight gives way to a dark,
      // moody blue (concept); blended by distance so walking in through the archway fades it in.
      const bm = worldId === "marsh" ? brineMood(live.x, live.z) : 0;
      if (bm > 0.001) {
        sunI += (0.55 - sunI) * bm;
        hemiI += (0.95 - hemiI) * bm;
        ambI += (0.3 - ambI) * bm;
        sunCol.current.lerp(tmpA.current.set("#a8dcff"), bm);
        hemiSky.current.lerp(tmpA.current.set("#5c9cc4"), bm);
        hemiGnd.current.lerp(tmpA.current.set("#12283a"), bm);
        fogCol.current.lerp(tmpA.current.set("#0e2840"), bm);
        bgCol.current.lerp(tmpA.current.set("#081828"), bm);
        fogNear += (18 - fogNear) * bm;
        fogFar += (85 - fogFar) * bm;
      }
    }
    // Run 254: Dark Goggles. In a dark place (lantern places: Night Grave, Clock Tower, Far Tower, old dark temples)
    // they go on by themselves: fog pushed back and a little more fill. No extra lights (iPad-safe).
    const gogOn = !studio && (isDungeon(worldId) || live.dungeon) && lanternWorld(worldId) && hasGoggles(useGame.getState().quests);
    live.gogglesOn = gogOn;
    if (gogOn) {
      const gv = goggleView({ near: fogNear, far: fogFar, hemi: hemiI, amb: ambI });
      fogNear = gv.near;
      fogFar = gv.far;
      hemiI = gv.hemi;
      ambI = gv.amb;
      hemiSky.current.lerp(tmpA.current.set("#7ac8b0"), 0.2);
    }
    if (studio === "shade") {
      sunI *= 0.35;
      hemiI += 0.18;
      ambI += 0.12;
    }
    const clock = gameClock();
    const storm =
      worldId === "meadow" &&
      !live.house &&
      !live.dungeon &&
      Math.floor(live.day * 2) % 4 === 1 &&
      clock.t > 13.2 &&
      clock.t < 16.4;
    live.raining = storm || (live.rainT > 0 && !live.house && !live.dungeon);
    if (live.raining) {
      fogNear = Math.min(fogNear, 22);
      fogFar = Math.min(fogFar, 110);
      tmpA.current.set("#8aa0b0");
      fogCol.current.lerp(tmpA.current, 0.42);
      sunI *= 0.62;
      if (storm && !live.smashed.rainonce) {
        live.smashed.rainonce = true;
        live.hint = "Rain on the hill. The path is still the path.";
      }
    }

    if (worldId === "meadow" && !studio && !live.house && !live.dungeon && !live.charView) {
      // Run 114: per-region grade (regionGrade.ts). Village warm, woods a close blue-green murk, castle clear air.
      const rw = regionEase(live.x, live.z);
      const dayK = 1 - Math.max(0, Math.min(1, (dusk - 0.3) / 0.4));
      if (rw.village > 0.002) {
        const w = rw.village;
        fogCol.current.lerp(tmpA.current.set("#ecd2a6"), 0.45 * w * (0.5 + 0.5 * dayK));
        fogNear += (80 - fogNear) * 0.6 * w;
        sunCol.current.lerp(tmpA.current.set("#ffc677"), 0.5 * w * dayK);
        hemiSky.current.lerp(tmpA.current.set("#f4d8a8"), 0.4 * w * dayK);
        hemiGnd.current.lerp(tmpA.current.set("#8a7040"), 0.25 * w * dayK);
        ambI += 0.05 * w;
      }
      if (rw.forest > 0.002) {
        const w = rw.forest;
        fogCol.current.lerp(tmpA.current.set(dayK > 0.5 ? "#8ea89e" : "#24343a"), 0.55 * w);
        fogNear += (16 - fogNear) * w;
        fogFar += (150 - fogFar) * w * 0.9;
        sunI *= 1 - 0.35 * w;
        hemiSky.current.lerp(tmpA.current.set("#9ab8b0"), 0.4 * w * dayK);
        hemiGnd.current.lerp(tmpA.current.set("#2e4a30"), 0.3 * w);
      }
      if (rw.castle > 0.002) {
        const w = rw.castle;
        fogCol.current.lerp(tmpA.current.set("#cfdcec"), 0.3 * w * dayK);
        fogNear += 60 * w;
        fogFar += 220 * w;
        sunI *= 1 + 0.12 * w * dayK;
      }
      if (ISLAND_ON) {
        // Run 330 CLIMATE: island places shift light/fog a little (volcano haze, snow, rain, desert sun, forest shade).
        const cg = climateGrade(live.x, live.z, dayK, fogCol.current, sunCol.current, hemiSky.current, hemiGnd.current, bgCol.current);
        // Run 538 WEATHER_ZONES: eased (~2.5 s) biome weather weights + a light extra zone tint on fog and sky.
        weatherZoneAtmos(live.x, live.z, weatherZoneDt(), dayK, fogCol.current, bgCol.current, hemiSky.current);
        fogNear *= cg.near;
        fogFar *= cg.far;
        sunI *= cg.sun;
        ambI += cg.amb;
      }
      // NUM-108 REGION MOODS: every place feels different (sunny meadow, golden farmland, desert, snow, lakes/coast,
      // town, castle, dark woods); eased so moods blend smoothly as the hero travels.
      const mg = regionMoodGrade(regionMoodEase(live.x, live.z), dayK, fogCol.current, sunCol.current, hemiSky.current, hemiGnd.current, bgCol.current, tmpA.current);
      sunI *= mg.sun;
      ambI += mg.amb;
      fogFar *= mg.fogFar;
      // NUM-108 WOODS SHADE: inside any woods (old or new tall groves) the light, fog and ambient go darker and cooler.
      const ws = woodsShadeGrade(woodsShadeEase(live.x, live.z), dayK, fogCol.current, sunCol.current, hemiSky.current, hemiGnd.current, bgCol.current, tmpA.current);
      sunI *= ws.sun;
      ambI += ws.amb;
      hemiI *= ws.hemi;
      fogNear *= ws.fogNear;
      fogFar *= ws.fogFar;
    }

    const px = live.charView ? 0 : live.x;
    const py = live.charView ? 1 : live.y;
    const pz = live.charView ? 0 : live.z;
    const hi = gfxLevel(gl) === "high";
    live.quality = hi ? "high" : "low";

    if (sun.current) {
      if (sun.current.target.parent !== scene) scene.add(sun.current.target);
      const a = live.day * Math.PI * 2;
      const ox = studio === "shade" ? -38 : worldId === "meadow" ? 68 : 52;
      const oy = (worldId === "meadow" ? 18 : 36) + Math.max(0.15, elev) * (worldId === "meadow" ? 10 : 18);
      const oz = studio === "shade" ? 22 : worldId === "meadow" ? -52 : -34;
      if (worldId === "meadow" && !studio) {
        if (dusk > 0.55) {
          const ml = 140;
          // Look pass 2: moonlight comes from the sky-shader moon (lush/sky.tsx MOON_DIR), low enough to be seen.
          sun.current.position.set(px + 0.97 * ml, py + 0.31 * ml, pz + 0.171 * ml); // look pass 3c: from the moon's side (a little higher than the disc, so the ground stays moonlit)
          sun.current.target.position.set(px, py, pz);
        } else {
          // Low sun behind-left. Snap the shadow volume so the map does not swim.
          // At golden hour the sun sinks low (~8°) so shadows stretch long across the field.
          // NUM-87 SUN_PATH (Kal): the key light follows the real sun arc (sunPath.ts): east at sunrise, high in the
          // south at noon, west at sunset. The sky's sun disc reads atmo.sunDir (set from this light below), so the
          // disc and every shadow agree. Snap the shadow volume so the map does not swim.
          const sd = sunDirAt(hr);
          const snap = 6;
          const sx = Math.round(px / snap) * snap;
          const sy = Math.round(py / snap) * snap;
          const sz = Math.round(pz / snap) * snap;
          sun.current.position.set(sx + sd.x * 140, sy + sd.y * 140, sz + sd.z * 140);
          sun.current.target.position.set(sx, sy, sz);
        }
      } else if (studio) {
        sun.current.position.set(px + ox, py + oy, pz + oz);
        sun.current.target.position.set(px, py, pz);
      } else {
        sun.current.position.set(px + Math.cos(a) * 70, py + 28 + elev * 50, pz + Math.sin(a) * 50 - 16);
        sun.current.target.position.set(px, py, pz);
      }
      sun.current.intensity = sunI;
      sun.current.color.copy(sunCol.current);
      sun.current.target.updateMatrixWorld();
      // NUM-87 SUN_PATH (Kal: real shadows on people and houses): low/iPad now casts sun shadows too, outdoors on the
      // Field only, from a tight 2 x 18 m box around the hero (casters outside it are culled from the shadow pass).
      // The frame governor (lush/post.tsx) still turns shadows off on a slow device.
      const lowShadow = !hi && worldId === "meadow" && !studio && !live.house && !live.dungeon;
      sun.current.castShadow = hi || lowShadow;
      // Low/iPad: redraw the shadow map every 3rd frame only (the sun box snaps every 6 m and the sun moves slowly), so
      // the shadow pass costs about a third of its draw calls on average.
      if (lowShadow) {
        gl.shadowMap.autoUpdate = false;
        lowShadowTick.current = (lowShadowTick.current + 1) % 3;
        if (lowShadowTick.current === 0) gl.shadowMap.needsUpdate = true;
      } else gl.shadowMap.autoUpdate = true;
      if (hi || lowShadow) {
        const res = hi ? qualitySettings().shadowMapSize : LOW_SHADOW_MAP;
        if (sun.current.shadow.mapSize.x !== res) {
          sun.current.shadow.mapSize.set(res, res);
          sun.current.shadow.map?.dispose();
          sun.current.shadow.map = null;
        }
        // Low: a thin slab around the hero (the light sits 140 m out), so only nearby casters are drawn into the map.
        sun.current.shadow.camera.near = hi ? 4 : 110;
        sun.current.shadow.camera.far = hi ? 320 : 175;
        const span = hi ? 40 : LOW_SHADOW_SPAN;
        sun.current.shadow.camera.left = -span;
        sun.current.shadow.camera.right = span;
        sun.current.shadow.camera.top = span;
        sun.current.shadow.camera.bottom = -span;
        sun.current.shadow.camera.updateProjectionMatrix();
        sun.current.shadow.bias = -0.0002;
        sun.current.shadow.normalBias = 0.06;
        sun.current.shadow.radius = hi ? 3 : 1;
      }
      atmo.sunDir.copy(sun.current.position).sub(sun.current.target.position).normalize();
    }
    atmo.sunColor.copy(sunCol.current);
    RIM_AMOUNT.value = live.house || live.dungeon ? 0.22 : 0.85 * (1 - dusk * 0.75) + atmo.glow * 0.55;
    atmo.sunI = sunI / 2.5;
    atmo.dusk = dusk;
    {
      const u = Math.max(0, Math.min(1, (dusk - 0.45) / 0.4));
      NIGHT_COOL.value = worldId === "meadow" && !studio && !live.house && !live.dungeon && !live.charView ? u * u * (3 - 2 * u) : 0;
    }
    if (worldId === "meadow" && !studio && !live.house && !live.dungeon && !live.charView && !live.raining) {
      // Run 148 HAZE_BLUE: OoT-style aerial perspective. In full day the distance haze (fog, and the sky's horizon
      // band, which copies it) cools toward a pale blue, so far cliffs and mountains read blue-grey, not cream.
      // Fades out over dusk 0-0.2 and under golden-hour glow, so sunsets keep their warm band.
      const k = Math.max(0, 1 - dusk / 0.2) * (1 - atmo.glow);
      if (k > 0.001) {
        fogCol.current.lerp(tmpA.current.set("#aecbe6"), 0.62 * k); // Run 311 HAZY_MTN: bluer, a touch stronger distance haze
        // The cliffs ring the map ~150-300 m out; with fog reaching 760 m they took almost none. Pull the far end in.
        fogFar += (400 - fogFar) * k;
        fogNear += (Math.min(fogNear, 75) - fogNear) * k; // 50 ghosted trees ~120 m out in open fields
      }
    }
    if (ISLAND_ON && worldId === "meadow" && onSurface() && !live.house && !live.dungeon && !live.charView) {
      // Island Plan Phase 1 (flag): out past the heartland, or high on a lookout, open the haze for the big views
      // (mountains, the canyon, the far coast). Inside the Field nothing changes, so its draw-call budget holds.
      const out = Math.min(1, Math.max(0, (Math.hypot(live.x - ISLE_CORE.x, live.z - ISLE_CORE.z) - 430) / 220));
      const lift = Math.min(1, Math.max(0, (live.y - heightAt(live.x, live.z) - 12) / 30));
      const k = Math.max(out, lift) * (live.night ? 0.5 : 1);
      if (k > 0.001) {
        fogNear += (Math.max(fogNear, 260) - fogNear) * k;
        fogFar += (Math.max(fogFar, 1700) - fogFar) * k;
      }
    }
    if (worldId === "meadow" && live.inForest && !live.house) {
      // Run 148 FOREST_POCKET: under the canopy. Dim green-brown air that hides everything past the tree wall.
      const dk = live.night ? 0.5 : 1;
      // Run 221: from Pip's lookout (well above the floor) open the fog so the Far Tower can be seen.
      const high = live.y - heightAt(live.x, live.z) > 7;
      fogCol.current.lerp(tmpA.current.set(live.night ? "#0a110c" : "#223020"), high ? 0.35 : 0.88);
      // Run 149 FOREST_CLEAN: a notch darker under the canopy (was sun 0.5, sky/ambient 0.68).
      fogNear = Math.min(fogNear, high ? 24 : 8);
      fogFar = Math.min(fogFar, high ? 220 : 40);
      if (high) {
        sunI *= 0.78;
        hemiI *= 0.85;
        ambI *= 0.85;
      } else {
        sunI *= 0.4 + 0.1 * (1 - dk);
        hemiI *= 0.56;
        ambI *= 0.56;
      }
    }
    // NUM-67 PAINTERLY (Kal t1297u, the peak-opening painting): on the open Field, pull the light toward the painting's
    // warm gouache: honey key, warm sky fill and brown-olive bounce, peach / dusty-rose haze over the cool aerial blue.
    // Colours only (uniforms): same cost on High and Low; fades out toward night so moonlight stays cool.
    const paintK = worldId === "meadow" && !studio && !live.house && !live.dungeon && !live.charView ? painterlyWarmth(dusk, live.raining) : 0;
    if (paintK > 0.001) {
      sunCol.current.lerp(tmpA.current.set(PAINT_GRADE.sun), PAINT_GRADE.sunK * paintK);
      // The golden hour is already warm: pull the sky fill, haze and background less so its orange keeps its punch.
      const paintGold = Math.max(0, 1 - 4 * atmo.glow);
      hemiSky.current.lerp(tmpA.current.set(PAINT_GRADE.sky), PAINT_GRADE.skyK * paintK * (1 - atmo.glow));
      hemiGnd.current.lerp(tmpA.current.set(PAINT_GRADE.gnd), PAINT_GRADE.gndK * paintK);
      fogCol.current.lerp(tmpA.current.set(PAINT_GRADE.haze), PAINT_GRADE.hazeK * paintK * paintGold * (live.inForest ? 0.3 : 1));
      bgCol.current.lerp(tmpA.current.set(PAINT_GRADE.bg), PAINT_GRADE.bgK * paintK * paintGold);
    }
    atmo.horizon.copy(fogCol.current);
    {
      // Run 76: a blue-hour step (dusk 0.4-0.8) between the sunset and night skies.
      const blue = dusk >= 0.4 && dusk < 0.8;
      const eve = gameClock().t >= 12 && !studio;
      const zen = dusk <= 0 ? (paintK > 0.001 ? PAINT_GRADE.zenithDay : "#3380e2") : dusk < 0.4 ? (eve ? "#365888" : "#6a84c0") : blue ? "#26246a" : "#0a0a2a";
      tmpA.current.set(zen);
      atmo.zenith.lerp(tmpA.current, 0.08);
      tmpA.current.set(dusk <= 0.05 ? "#fff0d8" : dusk < 0.4 ? (eve ? "#ffa64a" : "#ffd8b8") : blue ? "#c8a0c0" : "#46507a");
      atmo.cloud.lerp(tmpA.current, 0.08);
      tmpA.current.set(dusk <= 0.05 ? "#c3a491" : dusk < 0.4 ? (eve ? (paintK > 0.001 ? PAINT_GRADE.cloudShadeEve : "#a85a32") : "#c8a0a0") : blue ? "#4a4478" : "#1c2440");
      atmo.cloudShade.lerp(tmpA.current, 0.08);
    }
    if (fill.current) {
      if (worldId === "meadow" && !studio) {
        // Soft sky bounce from the camera side so backlit faces never go muddy.
        fill.current.position.set(px + (camera.position.x - px) * 4 + 6, py + 16, pz + (camera.position.z - pz) * 4);
        // Run 149 FOREST_CLEAN: the bounce and rim lights dim under the home-wood canopy too (they kept it bright).
        fill.current.intensity = (live.night ? 0.36 : 0.74) * (live.inForest && !live.house ? 0.55 : 1);
        fill.current.color.set(live.night ? "#7088c4" : "#cfe0f6");
        if (paintK > 0.001) fill.current.color.lerp(tmpA.current.set(PAINT_GRADE.fill), PAINT_GRADE.fillK * paintK); // NUM-67
      } else {
        fill.current.position.set(px - 28, py + 18, pz + 22);
        fill.current.intensity = (live.night ? 0.48 : 0.42) + (studio === "shade" ? 0.2 : 0);
        fill.current.color.set(live.night ? "#8aa0d0" : "#dce8ff");
      }
    }
    if (rim.current) {
      if (worldId === "meadow" && !studio) rim.current.position.set(px - 60, py + 20, pz + 10);
      else rim.current.position.set(px + 18, py + 14, pz - 40);
      rim.current.intensity = (live.night ? 0.12 : worldId === "meadow" ? 0.5 : 0.38) * (worldId === "meadow" && live.inForest && !live.house ? 0.5 : 1);
      rim.current.color.set(live.night ? "#a8b8e0" : worldId === "meadow" ? "#ffc070" : "#ffd8a0");
    }
    if (hemi.current) {
      // Look pass 2: the low-tier lift is smaller at night so moonlight keeps its contrast.
      hemi.current.intensity = hemiI + (hi ? 0 : live.night ? 0.08 : 0.18);
      hemi.current.color.copy(hemiSky.current);
      hemi.current.groundColor.copy(hemiGnd.current);
    }
    if (amb.current) amb.current.intensity = ambI + (hi ? 0 : live.night ? 0.08 : 0.2);
    scene.background = bgCol.current;
    if (hi && env && scene.environment !== env) scene.environment = env;
    scene.environmentIntensity = 0;
    const fog = scene.fog;
    if (fog instanceof THREE.Fog) {
      fog.color.copy(fogCol.current);
      fog.near = fogNear;
      fog.far = fogFar;
      // Run 177 DUNGEON_ID: a temple's signature room closes its own fog in (grave mist, lake blue...).
      if (sigAtmos.k > 0.001 && live.dungeon) {
        fog.near *= sigAtmos.near;
        fog.far *= sigAtmos.far;
        fog.color.lerp(tmpA.current.set(sigAtmos.tint), sigAtmos.k);
      }
    }
    // NUM-105 follow-up (Kal t1787u "every thing brighter pls!"): daytime overworld exposure lifted (was 1.02 on the
    // Field, 1.12 elsewhere). Night, dungeons and house interiors keep their old exposure.
    const brightDay = !live.night && !live.house;
    gl.toneMappingExposure = isDungeon(worldId)
      ? 0.92
      : live.night
        ? 1.06
        : worldId === "meadow"
          ? brightDay
            ? 1.13
            : 1.02
          : brightDay
            ? 1.2
            : 1.12;
  });
  return (
    <>
      <color attach="background" args={[tint.fog]} />
      <fog attach="fog" args={[tint.fog, 55, 480]} />
      <ambientLight ref={amb} intensity={0.58} />
      <hemisphereLight ref={hemi} args={["#ffe8c4", "#6a8a3c", 0.92]} />
      <directionalLight
        ref={sun}
        position={[68, 22, -52]}
        intensity={1.62}
        color="#ffb060"
        castShadow={false}
        shadow-mapSize-width={qualitySettings().shadowMapSize}
        shadow-mapSize-height={qualitySettings().shadowMapSize}
        shadow-camera-near={4}
        shadow-camera-far={90}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-bias={-0.0008}
        shadow-radius={0}
      />
      {hi ? <directionalLight ref={fill} position={[-28, 18, 22]} intensity={0.62} color="#e8f0ff" /> : null}
      {hi ? <directionalLight ref={rim} position={[18, 14, -40]} intensity={0.48} color="#ffe2b0" /> : null}
      {worldId === "meadow" ? <LushSky /> : null}
      {worldId === "meadow" ? <LowPolyClouds /> : null}
      <NightStars />
    </>
  );
}

function NightStars() {
  const ref = useRef<THREE.Points>(null);
  const moon = useRef<THREE.Group>(null);
  const geo = useDisposable(() => {
    const g = new THREE.BufferGeometry();
    const n = 280;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = 0.12 + Math.random() * 1.15;
      const r = 280 + Math.random() * 90;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
      pos[i * 3 + 1] = Math.sin(e) * r + 28;
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  useFrame(({ camera, clock }) => {
    if (!ref.current) return;
    ref.current.position.copy(camera.position);
    // NUM-93 SPLIT_SKY: stars and moon follow whichever camera draws them (each split-screen half).
    if (!ref.current.userData.obr) {
      const st = ref.current;
      st.userData.obr = 1;
      st.onBeforeRender = (_r, _s, cam) => {
        st.position.copy(cam.position);
        st.updateMatrixWorld();
      };
    }
    if (moon.current && !moon.current.userData.obr) {
      const mn = moon.current;
      mn.userData.obr = 1;
      mn.traverse((o) => {
        if ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite)
          o.onBeforeRender = (_r, _s, cam) => {
            mn.position.copy(cam.position);
            mn.updateMatrixWorld(true);
          };
      });
    }
    const mat = ref.current.material as THREE.PointsMaterial;
    mat.opacity = Math.max(0, (live.dusk - 0.38) * 1.7);
    ref.current.visible = live.dusk > 0.36;
    if (moon.current) {
      moon.current.position.copy(camera.position);
      moon.current.visible = live.dusk > 0.4;
      const glow = moon.current.children[1] as THREE.Mesh | undefined;
      if (glow) {
        const s = 1.05 + Math.sin(clock.elapsedTime * 0.6) * 0.04;
        glow.scale.setScalar(s);
      }
    }
  });
  return (
    <group>
      <points ref={ref} geometry={geo} visible={false} frustumCulled={false}>
        <pointsMaterial map={softDot()} color="#e8f0ff" size={0.9} sizeAttenuation transparent opacity={0} depthWrite={false} fog={false} />
      </points>
      {/* Look pass 2: the moon is drawn by the sky shader (lush/sky.tsx: textured disc, soft glow), not a ball mesh. */}
      <group ref={moon} visible={false} frustumCulled={false} />
    </group>
  );
}

/** Run 59: hero centre to push-stone centre while braced: 0.45 m half-stone + the brace pose's hand reach. */
const PUSH_REACH = 1.7; // Run 175 BIG_BLOCKS: 1.7 m stones (was 1.3 for 0.9 m)

/** Run 137: finds too small for the item-get camera swing (the same list skips the fist pump). */
const SMALL_FIND = /^(coin|arrow|seed|apple|mushroom|wood|fish|cooked)$/;
const bigFind = () => Boolean(live.getItem) && !SMALL_FIND.test(String(live.getItem));


/** Run 277 CAM_SAFETY: a shot camera this far (m) from the hero with no cutscene running is stale. */
const STALE_SHOT_FAR = 40;
/** ...or once he has walked this far (m) from where it began, outside a cutscene. */
const STALE_SHOT_WALK = 14;
const staleShot = { on: false, t: 0, t0: 0, x: 0, z: 0 };
const camSnapBack = { on: false };
/** Run 449 CHEST_CARD_HOLD: how much longer a small chest's find stays held up after the kick-open ended. */
let chestHold: { left: number; x: number; z: number } | null = null;

/** Run 445 SHOP_DOOR_CINE (Payton): drives the stall's door cutscene (shopDoorCine.ts): outside shot (hand to the handle,
 *  door opens, he walks in), then the inside shot (steps in, turns, shuts the door by hand). A or a tap skips it. */
function tickShopDoor(dt: number) {
  const sd = live.shopDoor!;
  const hut = HOUSES.find((h) => h.id === sd.id);
  const abort = !hut || (sd.c < SHOP_OUT_END && !live.doorUse && !live.house);
  if (abort) {
    live.shopDoor = null;
    live.shotCam = null;
    return;
  }
  const h = hut!;
  const y = heightAt(h.x, h.z);
  const toInside = () => {
    if (!live.doorUse) return;
    live.house = h.id;
    live.houseY = y;
    live.doorUse = null;
    clearShots();
  };
  sd.c += Math.min(dt, 0.05);
  if (sd.skip) sd.c = SHOP_END;
  const c = sd.c;
  if (c >= SHOP_END) {
    toInside();
    live.x = h.x;
    live.z = h.z + shopInsideZ(SHOP_END);
    live.y = y;
    live.yaw = Math.PI;
    live.speed = 0;
    live.shopDoor = null;
    live.shotCam = null;
    return;
  }
  const { d } = houseSize(h);
  const doorZ = h.z + d * 0.5;
  if (c < SHOP_OUT_END) {
    // He stands just right of the doorway's middle, so his LEFT hand is on the handle (it hangs 0.4 m right of the middle).
    // Knob at (h.x + 0.4, doorZ + 0.1); his left hand hangs ~0.27 left of his middle, so his middle is 0.27 right of the knob.
    const mx = h.x + 0.53;
    const mz = doorZ + 0.72;
    const a = Math.min(1, c / 0.4);
    const e = a * a * (3 - 2 * a);
    const u = shopWalkU(c);
    live.x = sd.sx + (mx - sd.sx) * e - u * 1.0;
    live.z = sd.sz + (mz - sd.sz) * e - u * 2.2;
    live.y = heightAt(live.x, live.z);
    const dy = ((0 - live.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    live.yaw += dy * (1 - Math.exp(-dt * 12));
    live.speed = u > 0.02 && u < 0.98 ? 2.4 : 0;
    if (live.doorUse) live.doorUse.t = c * 0.58;
    // Shot 1: from his LEFT and a little behind, so his left hand on the knob is in view; once he lets go the camera arcs round to
    // his right (the leaf swings out to his left and would hide him), slow push in.
    const k = Math.min(1, c / SHOP_OUT_END);
    const arc = Math.min(1, Math.max(0, (c - 0.9) / 0.6));
    const ea = arc * arc * (3 - 2 * arc);
    live.shotCam = { x: h.x - 1.3 + ea * 3.2 - k * 0.2, y: y + 1.9 - ea * 0.4, z: doorZ + 2.5 + ea * 0.3 - k * 0.3, lx: h.x + 0.45 - ea * 0.3, ly: y + 1.2, lz: doorZ + 0.3 - u * 0.9 };
  } else {
    toInside();
    live.x = h.x + shopInsideX(c);
    live.z = h.z + shopInsideZ(c);
    live.y = y;
    live.yaw = shopInsideYaw(c);
    live.speed = c < SHOP_IN_STEP[1] ? 2.4 : 0;
    // Shot 2: IN FRONT of him as he steps in (the camera is deeper in the room, looking back at him and the open door behind
    // him), then it drifts round to his side while he turns and shuts the door, so his face and hand stay in view.
    const k = Math.min(1, Math.max(0, (c - SHOP_TURN[0]) / (SHOP_END - SHOP_TURN[0])));
    const e2 = k * k * (3 - 2 * k);
    live.shotCam = { x: h.x + 1.0 + e2 * 2.0, y: y + 1.5, z: h.z + 3.8 + e2 * 1.7, lx: h.x - 0.1 + e2 * 0.2, ly: y + 0.75, lz: h.z + 7.0 - e2 * 0.4 };
    if (!sd.shut && c >= SHOP_CLOSE[1]) {
      sd.shut = true;
      sfx.doorClose(); // the door clicks shut (Run 457 ROUND13)
    }
  }
}

function Player({
  worldId,
  spawn,
  hooks,
  paused,
  puzzle,
}: {
  worldId: WorldId;
  spawn: { x: number; y: number } | null;
  hooks: WorldHooks;
  paused: boolean;
  puzzle: MutableRefObject<PuzzleRuntime>;
}) {
  const group = useRef<THREE.Group>(null);
  const { camera, scene, gl } = useThree();
  // Dev/QA hooks, set once (this used to allocate an object every frame).
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window as unknown as Record<string, unknown>, { __cam: camera, __atmo: atmo, __scene: scene, __gl: gl, __hero: group });
  }, [camera, scene, gl]);
  const vy = useRef(0);
  // Run 340 KITE_PLAY: the kite ran out of energy on this air trip / top of the current fall / last frame the airborne block ran / last time the kite was open.
  const kiteSpent = useRef(false);
  const kiteEmpty = useRef(false);
  const climbFallRef = useRef({ active: false, topY: 0, speed: 0, ux: 0, uz: 0 });
  const fallTopRef = useRef(0);
  const fallStamp = useRef(-9);
  const glideEnd = useRef(-9);
  const wasGlide = useRef(false);
  const lastGood = useRef({ x: 2, y: 4, z: -130 });
  const lastSafeGround = useRef(makeSafeSpot(0, 0, 0));
  const badPosWarned = useRef(false);
  const motionPrev = useRef({ x: NaN, z: NaN, yaw: 0, dt: 0 });
  const wasMounted = useRef(false);
  const dismount = useRef<{ fx: number; fz: number; tx: number; tz: number; t: number; lx: number; lz: number } | null>(null);
  const orbit = useRef(0);
  const camFollowIdle = useRef(99); // Run 498 CAMERA_BEHIND: seconds since the last manual camera input
  const mktCam = useRef(false); // Run 158 b18: fountain camera held last frame
  const camPitch = useRef(0);
  const lookBaseElev = useRef(0); // NUM-87 LOOK_UP: view elevation the boom alone gives (for the straight-up stop)
  const camDist = useRef(5.8);
  const exploreW = useRef(0);
  const gateTilt = useRef(0);
  const hpSeen = useRef<number | null>(null);
  /** Run 137: 0 behind him .. 1 at his front-left, for a big find outside a chest. */
  const itemSwing = useRef(0);
  const camDesired = useRef(new THREE.Vector3());
  const gateCam = useRef(0);
  /** Latch so the temple jewel's onGate fires once per visit. */
  const gemTaken = useRef(false);
  /** Last time the horse said she can't go somewhere (cooldown for the hint). */
  const horseSayAt = useRef(-99);
  const horseApproachRef = useRef({ v: -1 });
  const bazCam = useRef(0);
  /** Smoothed camera lift over terrain between the hero and the camera (rises fast, settles slowly). */
  const camLift = useRef(0);
  const camPull = useRef(1);
  // Run 107: sight-line check against the real scene (well frames, eaves, carts, pumpkins: props the solid grid
  // doesn't know), every few frames; the camera pulls in front of the first one.
  const camRay = useRef(new THREE.Raycaster());
  const talkPick = useRef({ key: "", sg: 1, k: 1 });
  const camRayN = useRef(0);
  const camRayFree = useRef(1);
  const camPropNeed = useRef(0);
  const camPropLift = useRef(0);
  /** Smoothed look-at height, so a curb or stair step doesn't jerk the view. NaN = snap next frame. */
  const camLookY = useRef(NaN);
  const lockCam = useRef({ state: createLockCamera(), prev: new THREE.Quaternion(), offset: new THREE.Quaternion(), inverse: new THREE.Quaternion(), identity: new THREE.Quaternion(), hasPrev: false, dir: new THREE.Vector3() });
  const shake = useRef(0);
  const talkLatch = useRef(false);
  const bombLatch = useRef(false);
  const slamCue = useRef(0);
  /** Run 427 JUMP_SLAM: seconds the raised jump slam has hung in the air (a safety cut-off). */
  const slamAirT = useRef(0);
  /** Run 108: the light/combo cut's whoosh waits for the wind-up to end (see the swing update). */
  const cutCue = useRef(0);
  const swingTap = useRef(true);
  const heldPrev = useRef("");
  const throwLatch = useRef(false);
  const boot = useRef(false);
  const placed = useRef(false);
  const spawnedFor = useRef<string | null>(null);
  const spawnedAt = useRef(0);
  const sealedHintAt = useRef(-99); // Brief 20 phase 6: sealed-in hint, at most every 6 s
  const lean = useRef(0);
  const stepAcc = useRef(0);
  const moveT = useRef(0);
  const coyote = useRef(0);
  const swingRamp = useRef(-2); // Run 455b SWING_SLOW ramp: -2 idle, -1 swinging, >=0 seconds since the swing ended
  const sitState = useRef(freshSit());
  const lockLos = useRef(0);
  const lockPrev = useRef<{ id: string; x: number; z: number } | null>(null); // NUM-54 LOCK_RT
  const lockVel = useRef({ x: 0, z: 0 });
  const pullHintAt = useRef(-99);
  const pushStep = useRef<{ id: string; ux: number; uz: number; sx: number; sz: number; done: number } | null>(null);
  /** Run 110: sword stowed for a push or pull; stays stowed while F is held at the stone (a pull pauses between steps). */
  const gripStow = useRef(false);
  const pushPauseUntil = useRef(-99);
  const swimSplashCd = useRef(0);
  const diveDepth = useRef(0); // Run 249: metres below the swim height (Swim Flippers dive deep)
  const swimSurf = useRef<number | null>(null);
  const wasSwimDeep = useRef(false);
  const flipHinted = useRef(false);
  const wasHome = useRef(true);
  const homeFor = useRef(0);
  const innKnocks = useRef(0);
  const innKnockIdle = useRef(0);
  const innKnockLatch = useRef(false);
  const innClockLatch = useRef(false);

  useEffect(() => {
    // Spawn once per world/spawn. A second run of this effect (React StrictMode's dev double-invoke, or the
    // camera dependency settling) used to find warpTo already consumed and re-spawn at the field default,
    // throwing away a Continue position.
    const spawnKey = `${worldId}|${spawn ? `${spawn.x},${spawn.y}` : "-"}`;
    if (!live.warpTo && spawnedFor.current === spawnKey) return;
    spawnedFor.current = spawnKey;
    if (worldId === "meadow") resetTownEdge();
    // A pending Continue spot for this world wins even if a previous mount already consumed warpTo.
    if (!live.warpTo && live.spawnAt && live.spawnAt.world === worldId) live.warpTo = { x: live.spawnAt.x, z: live.spawnAt.z };
    if (live.warpTo && !finiteXZ(live.warpTo)) live.warpTo = null;
    spawnedAt.current = live.playT;
    if (live.warpTo) {
      const fix = worldId === "meadow" ? remapIsleSave(live.warpTo.x, live.warpTo.z) : null;
      const p = fix ? { x: fix.x, z: fix.z } : live.warpTo;
      // Brief 20 phase 5: temples are never inside a realm; coming back into Waystone Hollow (from the Cinder Pit) is.
      if (worldId !== "meadow") {
        live.realm = "surface";
        live.realmName = "";
      } else if (fix) {
        live.realm = fix.realm;
        live.realmName = fix.realmName;
      } else if (ISLAND_ON) {
        // Island pockets stay on the surface so the Field and island art stay visible.
        live.realm = "surface";
        live.realmName = "";
      } else if (inWayZone(p.x, p.z)) {
        live.realm = "waystone";
        live.realmName = "Waystone Hollow";
      } else if (inDeepZone(p.x, p.z)) {
        live.realm = "deepwood";
        live.realmName = "Mossy Hollow";
      }
      live.x = p.x;
      live.z = p.z;
      live.y = live.realm === "deepwood" ? 5 /* DEEP_FLOOR */ : heightAt(p.x, p.z);
      live.yaw = worldId === "meadow" && live.realm === "deepwood" ? ROOT_OUT.yaw : worldId === "meadow" ? Math.PI : 0;
      // Arrive looking where you face: the orbit carried over from the last world used to leave the camera
      // pointing back at the door you came out of (W then walked you straight back in).
      orbit.current = 0;
      camLookY.current = NaN;
      camera.position.set(p.x + Math.sin(live.yaw) * 8.6, heightAt(p.x, p.z) + 2.72, p.z + Math.cos(live.yaw) * 8.6);
      camera.lookAt(p.x, heightAt(p.x, p.z) + 1.2, p.z);
      live.speed = 0;
      live.vx = 0;
      live.house = null;
      live.houseY = 0;
      live.doorUse = null;
      live.mounted = false;
      // Run 405 CLIMB_RESET: a ladder climb carried over from the last world kept snapping the hero back onto that
      // world's ladder spot (an invisible ladder in the temple, chest and boss out of reach). A new world starts on foot.
      live.climbing = null;
      live.climbH = 0;
      live.climbV = 0;
      live.dungeon = isDungeon(worldId);
      // Run 157 (Payton): the Castle hall sits at y 0; it used to ride the meadow heightfield (hero ~14 m up, over a void).
      live.flat = worldId === "keep";
      live.grounded = true;
      live.warpTo = null;
      vy.current = 0;
      if (worldId === "meadow" && Math.hypot(p.x - TREE_HOME.x, p.z - TREE_HOME.z) < 4) {
        const plat = heightAt(TREE_HOME.x, TREE_HOME.z) + TREE_HOUSE_H;
        live.house = "yours";
        live.houseY = heightAt(TREE_HOME.x, TREE_HOME.z);
        live.x = TREE_HOME.x;
        live.z = TREE_HOME.z + 1.15;
        live.y = plat + 0.04;
        live.yaw = Math.PI;
      }
      clearShots();
      puzzle.current = resumeRuntime(worldId);
      live.dungFlags = { plates: false, key: false, pads: false, eyes: false, far: false, mix: false, switch: false, foes: false, foesDone: false, sluice: false, sluiceDone: false };
      // Brief 20 phase 5: down the Waystone shaft - he drops in from above onto the soft ash heap (no damage).
      if (live.fellIn) {
        live.fellIn = false;
        if (worldId === "crater") {
          live.y = 7;
          vy.current = -1;
          live.grounded = false;
          ashFall.on = true;
          live.banner = "Cinder Pit";
          live.bannerMs = 2600;
          live.hint = "Find the Fire Jewel.";
        } else if (worldId === "marsh") {
          // Brief 20 phase 9a: down the pond swirl - he drops from far above into the Swirl Landing pool.
          live.x = SWIRL_POOL.x + 0.6;
          live.z = SWIRL_POOL.z - 0.4;
          live.y = 9;
          live.yaw = 0;
          vy.current = -1;
          live.grounded = false;
          swirlFall.on = true;
          live.banner = "Reed Crypt";
          live.bannerMs = 2600;
          live.hint = "Find the Water Jewel. Swim to the steps.";
        }
      }
      if (live.sleepFade > 0.35) {
        live.roomWarp = { to: worldId, x: live.x, z: live.z, t: 0, phase: "in" };
      }
      boot.current = true;
      placed.current = true;
      return;
    }
    const p = spawnOnField(worldId, spawn);
    live.x = p.x;
    live.z = p.z;
    live.y = heightAt(p.x, p.z);
    live.yaw = worldId === "meadow" ? Math.PI : 0;
    if (worldId === "meadow" && p.x === HERO_HOME_SPAWN.x && p.z === HERO_HOME_SPAWN.z) {
      live.yaw = HERO_HOME_SPAWN.yaw;
      orbit.current = 0;
      camera.position.set(
        p.x + Math.sin(live.yaw) * 5.8,
        heightAt(p.x, p.z) + 2.72,
        p.z + Math.cos(live.yaw) * 5.8,
      );
      camera.lookAt(p.x, heightAt(p.x, p.z) + 1.2, p.z);
    }
    live.speed = 0;
    live.vx = 0;
    live.house = null;
    live.houseY = 0;
    live.doorUse = null;
    live.mounted = false;
    live.climbing = null; // Run 405 CLIMB_RESET (see the spawn above)
    live.climbH = 0;
    live.climbV = 0;
    live.dungeon = isDungeon(worldId);
    // Run 157 (Payton): the Castle hall sits at y 0; it used to ride the meadow heightfield (hero ~14 m up, over a void).
    live.flat = worldId === "keep";
    live.grounded = true;
    live.warpTo = null;
    vy.current = 0;
    clearShots();
    puzzle.current = resumeRuntime(worldId);
    live.dungFlags = { plates: false, key: false, pads: false, eyes: false, far: false, mix: false, switch: false, foes: false, foesDone: false, sluice: false, sluiceDone: false };
    const plat = heightAt(TREE_HOME.x, TREE_HOME.z) + TREE_HOUSE_H;
    const atHome = worldId === "meadow" && Math.hypot(p.x - TREE_HOME.x, p.z - TREE_HOME.z) < TREE_HW + 1.2;
    if (atHome) {
      live.house = "yours";
      live.houseY = heightAt(TREE_HOME.x, TREE_HOME.z);
      live.x = TREE_HOME.x;
      live.z = TREE_HOME.z + 1.15;
      live.y = plat + 0.04;
      live.yaw = Math.PI;
      camDist.current = 6.2;
      orbit.current = 0;
      camera.position.set(TREE_HOME.x, plat + 2.72, TREE_HOME.z - 3.55);
      camera.lookAt(TREE_HOME.x, plat + 1.22, TREE_HOME.z + 2.2);
    }
    boot.current = true;
    placed.current = true;
  }, [worldId, spawn, puzzle, camera]);

  useEffect(() => {
    window.__controlsTest = {
      getPuzzle: () => puzzle.current,
      getYaw: () => live.yaw,
      getSpeed: () => live.speed,
      getStrafe: () => live.strafe,
      // Run 177 BACKFLIP_REAL QA: freeze the hero at backflip clock s (null = release); returns the pose's phase and
      // boot heights, and the live landing clock.
      qaFlipPose: (s: number | null) => {
        live.qaFlip = s;
        return s == null ? null : (({ phase, lFoot, rFoot, spin }) => ({ phase, lFoot, rFoot, spin }))(backflipPose(s));
      },
      getFlipLand: () => live.flipLand,
      getX: () => live.x,
      getZ: () => live.z,
      getY: () => live.y,
      getGrounded: () => live.grounded,
      getVx: () => live.vx,
      getHint: () => live.hint,
      getLock: () => Boolean(live.lock),
      // Brief 8 QA: target id/kind/marker height, hop state, contextual A label.
      getTarget: () => (live.lock ? { id: live.lock.id, kind: live.lock.kind, x: live.lock.x, z: live.lock.z, markY: live.markY, t: live.lockT } : null),
      getHop: () => ({ hop: live.hop ? live.hop.kind : null, last: live.lastHop, flips: live.backflips, sides: live.sideHops, ledge: live.ledgeHops }),
      getAction: () => actionLabel(),
      getNpcs: () => npcsIn(worldId).map((n) => ({ id: n.id, kind: n.kind ?? "person", x: live.npcPos[n.id]?.x ?? n.x, z: live.npcPos[n.id]?.z ?? n.z })),
      qaForgetChest: (id: string) => {
        const ch = PUZZLES[worldId].chests.find((c) => c.id === id);
        if (!ch) return false;
        qaForgetChest(chestSaveId(worldId, id));
        puzzle.current.opened.delete(id);
        const own: Record<string, string> = { sword: "hasSword", axe: "hasAxe", ocarina: "hasOcarina", bow: "hasBow", sling: "hasSling", boom: "hasBoom", bombs: "hasBombs", compass: "hasCompass" };
        if (ch.item && own[ch.item]) useGame.setState({ [own[ch.item]!]: false } as never);
        return true;
      },
      getSpec: () => {
        const w = (useGame.getState().currentWorld ?? worldId) as WorldId;
        return { blocks: PUZZLES[w].blocks, plates: PUZZLES[w].plates, world: w };
      },
      qaUnlockChest: (id: string) => {
        live.chestUnlock = id;
      },
      getChests: () => PUZZLES[worldId].chests.map((c) => ({ id: c.id, x: c.x, z: c.z, looted: chestAlreadyLooted(worldId, c) || puzzle.current.opened.has(c.id) })),
      setKeys: (codes) => {
        injectedKeys.clear();
        for (const c of codes) injectedKeys.add(c);
      },
      setSteer: (v) => {
        live.steerOverride = v;
      },
      openPack: () => {
        live.openPack = true;
        live.wantPause = true;
      },
      jump: () => queueJump(),
      warp: (x, z) => {
        live.warpTo = { x, z };
      },
      getHeight: (x, z) => heightAt(x, z),
      getHorse: () => ({
        x: live.horseX,
        z: live.horseZ,
        yaw: live.horseYaw,
        mounted: live.mounted,
      }),
      setBridge: (down: number) => {
        moatGate.down = down;
      },
      getBridge: () => moatGate.down,
      resetBow: () => {
        // Run 341b: QA / a fresh air drop must not inherit a nocked or latched bow button.
        bowBtn.mode = "idle";
        bowBtn.t = 0;
        live.slingPull = 0;
        live.bowNock = false;
        live.itemLatch = false;
        live.aimAirU = 0;
        live.aimPitch = 0;
        live.aimHit = null;
        live.aimShot = null;
      },
      setShot: (cam: { x: number; y: number; z: number; lx: number; ly: number; lz: number } | null) => {
        live.shotCam = cam;
      },
      setPull: (n: number) => {
        camDist.current = n;
      },
      // Dungeon QA: the live puzzle runtime (doors, keys, switches) and the camera position.
      puzzle: () => puzzle.current,
      cam: () => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z }),
    };
    return () => {
      delete window.__controlsTest;
    };
  }, []);

  const wasBusy = useRef(false);
  useEffect(
    () =>
      // The frame loop may not tick while a quiz covers the screen, so catch the quiz closing here too.
      useGame.subscribe((st, prev) => {
        if ((prev.doorQuiz && !st.doorQuiz) || (prev.combat && !st.combat)) flushInputs();
      }),
    [],
  );
  useFrame((_, rawDt) => {
    const raw = Math.min(0.05, Math.max(0, rawDt));
    if (live.hitStop > 0) live.hitStop = Math.max(0, live.hitStop - raw);
    // NUM-233: hits must not slow the 25-stab spear flurry.
    const dt = live.hitStop > 0 && spearFlurry.phase !== "flurry" ? raw * 0.12 : raw;
    live.paused = paused || live.doorMath || Boolean(live.chestOpen) || quickSel.open || worldMap.open; // NUM-54: the D-pad quick-select pauses the world
    {
      // Brief 10: when talk / a menu / a quiz closes, drop stale queued presses (no jump from the closing Space).
      const busy = Boolean(live.paused || live.talking);
      if (wasBusy.current && !busy) flushInputs();
      wasBusy.current = busy;
    }
    live.playT += dt;
    {
      // Measure what actually happened last frame (after collision), not what the stick asked for.
      const mp = motionPrev.current;
      if (mp.dt > 0 && Number.isFinite(mp.x) && Number.isFinite(live.x)) {
        const moved = Math.hypot(live.x - mp.x, live.z - mp.z) / mp.dt;
        let dy = live.yaw - mp.yaw;
        dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2;
        const teleport = moved > 60;
        const k = 1 - Math.exp(-mp.dt * 14);
        live.groundSpeed += ((teleport ? 0 : moved) - live.groundSpeed) * k;
        live.yawRate += ((teleport || live.spinning || live.rolling ? 0 : Math.max(-9, Math.min(9, dy / mp.dt))) - live.yawRate) * (1 - Math.exp(-mp.dt * 10));
        if (!Number.isFinite(live.groundSpeed)) live.groundSpeed = 0;
        if (!Number.isFinite(live.yawRate)) live.yawRate = 0;
      }
      mp.x = live.x;
      mp.z = live.z;
      mp.yaw = live.yaw;
      mp.dt = dt;
    }
    // Last line of defence: a non-finite position poisons the camera (lookAt throws every frame) and the audio
    // graph (setTargetAtTime rejects NaN). Snap back to the last good spot instead of spinning on errors.
    if (Number.isFinite(live.x) && Number.isFinite(live.y) && Number.isFinite(live.z)) {
      lastGood.current.x = live.x;
      lastGood.current.y = live.y;
      lastGood.current.z = live.z;
      // Run 553 NUM-90: track lastSafeGround on solid ground above water/void & run ironclad endless-fall rescue.
      if (!live.house && !live.dungeon && (!live.realm || live.realm === "surface")) {
        const gHere = heightAt(live.x, live.z);
        recordSafeGround(
          lastSafeGround.current,
          live.x,
          live.y,
          live.z,
          gHere,
          Boolean(live.grounded && !live.swim && !live.climbing) &&
            (!(ISLAND_ON && worldId === "meadow") ||
              edgeSafeSpotOk(live.x, live.z, gHere, { raft: live.raft >= 0, onFoot: Boolean(live.grounded && !live.swim && !live.climbing) })),
        );
        // NUM-163: rafts and the kite stop at the waterfall rim; the wall 30 ft past it stops everyone else.
        if (ISLAND_ON && worldId === "meadow") {
          const lim = edgeMoveLimit(live.x, live.z, { raft: live.raft >= 0, kite: Boolean(live.gliding || live.balloonRide) });
          if (lim) {
            live.x = lim.x;
            live.z = lim.z;
          }
        }
        // NUM-163: fell off the world's edge -> back to the last safe spot with a half-heart bump (never the last heart).
        const edgeBack = ISLAND_ON && worldId === "meadow" ? edgeFallRespawn(live, lastSafeGround.current, heightAt) : null;
        if (edgeBack) {
          live.x = edgeBack.x;
          live.y = edgeBack.y;
          live.z = edgeBack.z;
          live.speed = 0;
          live.vx = 0;
          vy.current = 0;
          live.grounded = true;
          live.gliding = false;
          const gsE = useGame.getState();
          useGame.setState({ hp: Math.max(1, gsE.hp - edgeBack.hpLoss) });
          live.hurtT = 0.35;
          sfx.respawn();
        }
        const rescue = edgeBack ? null : checkFallRescue(live, gHere, lastSafeGround.current, heightAt);
        if (rescue) {
          live.x = rescue.x;
          live.y = rescue.y;
          live.z = rescue.z;
          live.speed = 0;
          live.vx = 0;
          vy.current = 0;
          live.grounded = true;
        }
      }
    } else {
      if (!badPosWarned.current) console.warn("[numeria] non-finite hero position, restoring last good spot", live.x, live.y, live.z);
      badPosWarned.current = true;
      live.x = lastSafeGround.current.set ? lastSafeGround.current.x : lastGood.current.x;
      live.z = lastSafeGround.current.set ? lastSafeGround.current.z : lastGood.current.z;
      live.y = Number.isFinite(heightAt(live.x, live.z)) ? Math.max(heightAt(live.x, live.z), lastSafeGround.current.set ? lastSafeGround.current.y : lastGood.current.y) : lastGood.current.y;
      live.speed = 0;
      live.vx = 0;
      vy.current = 0;
    }
    if (live.blast) {
      live.blast.t -= dt;
      if (live.blast.t <= 0) live.blast = null;
    }
    // Only record the resume spot once this world's spawn has placed the hero. The first frames can run
    // before the spawn effect, and then live.x/z still hold the previous world's (or the default 0,12) spot.
    if (placed.current && !live.roomWarp && !live.warpTo) {
      // Brief 20 phase 3: without a sword and a shield, Ash turns you back at the edge of Oakstead.
      if (worldId === "meadow") watchTownEdge(dt, paused || live.paused || Boolean(live.realmWarp) || Boolean(live.gateCross) || Boolean(live.tunnel) || Boolean(live.talking) || Boolean(live.doorUse) || live.sleepPhase !== "" || Boolean(live.sled) || Boolean(live.balloonRide));
      live.place = { world: worldId, x: live.x, z: live.z, house: live.house };
      if (live.spawnAt && (live.spawnAt.world !== worldId || live.playT - spawnedAt.current > 1.5)) live.spawnAt = null;
    }
    if (live.playT - live.bossSeen > 0.4) {
      if (live.bossTitleT > 0) live.bossTitleT = Math.max(0, live.bossTitleT - dt);
      if (live.bossTitleT <= 0 && !live.rookFight) {
        live.bossTitle = null;
        live.bossHp = 0;
        live.bossMax = 0;
      }
    }
    if (worldId === "cavern") live.objective = "Find the heart of Sun Hollow.";
    if (live.stompT > 0) live.stompT = Math.max(0, live.stompT - dt);
    if (Math.abs(live.speed) < 0.28 && live.grounded && !live.rolling && !live.zipping) live.stillT += dt;
    else live.stillT = 0;
    if (live.spark > 0) live.spark = Math.max(0, live.spark - dt * 2.4);
    if (live.heroFlash > 0) live.heroFlash = Math.max(0, live.heroFlash - dt * 3.2);
    if (live.grabT > 0) live.grabT = Math.max(0, live.grabT - dt);
    // Run 135: every hit flinches. Only hurtField set hurtT; the years boss, relic burns, the canyon bridge and the
    // outpost wolf take hearts with useGame.setState directly (some with only a red flash, some with nothing). Any
    // drop in hearts while you play (not to 0: that is the faint) starts the flinch and a red flash here.
    {
      const hpNow = useGame.getState().hp;
      if (hpSeen.current != null && hpNow < hpSeen.current && hpNow > 0 && !live.passedOut) {
        if (live.hurtT < 0.2) live.hurtT = 0.35;
        live.heroFlash = Math.max(live.heroFlash, 0.7);
        live.hitStop = Math.max(live.hitStop, 0.08);
        live.trauma = Math.max(live.trauma, 0.45);
      }
      hpSeen.current = hpNow;
    }
    if (live.hurtT > 0) live.hurtT = Math.max(0, live.hurtT - dt);
    // Faint and wake at home. sendHomeFromDeath set passedOut/wakeHome since the first commit, but nothing ever
    // advanced wakeT: at 0 hp the hero just stood there forever. Now: ~1 s faint pose (controls frozen), fade to
    // black, wake at full hearts by the spawn, fade back in.
    // Run 151 BOTTLE: bottled-heart revive. 0-0.55 s collapse, 0.6-1.6 the heart rises out of him, 1.6-1.9 it
    // slams back in (flash + heal to full), 2.0-2.6 he gets up. The heart itself is drawn by <ReviveHeart />.
    if (live.reviveT > 0) {
      const was = live.reviveT;
      live.reviveT += dt;
      live.speed = 0;
      if (was < 0.6 && live.reviveT >= 0.6) sfx.fairy();
      if (was < 1.9 && live.reviveT >= 1.9) {
        useGame.getState().healAll();
        sfx.heal();
        live.heroFlash = 1;
        live.trauma = Math.min(1, live.trauma + 0.35);
      }
      if (live.reviveT >= 2.7) live.reviveT = 0;
    }
    if (splitCoop.on && splitCoop.p1NeedRespawnWarp) {
      splitCoop.p1NeedRespawnWarp = false;
      live.knock = null;
      live.lavaSink = null;
      useGame.getState().healAll();
      sfx.respawn();
      if (worldId !== "meadow") {
        useGame.setState({ screen: "overworld", currentWorld: "meadow", resumeAt: { x: HERO_HOME_SPAWN.x, y: HERO_HOME_SPAWN.z }, lastResult: null });
      } else { live.warpTo = { x: HERO_HOME_SPAWN.x, z: HERO_HOME_SPAWN.z }; live.yaw = HERO_HOME_SPAWN.yaw; }
    }
    if (live.passedOut) {
      // Run 515 TAUNT (Kal t1438u): the faint pose holds (before the fade) while a soldier leans in and yells, at most 4 s
      const hold = live.wakeT >= 0.6 && live.foeTauntUntil > live.playT && (live.tauntHold += dt) < 4;
      if (!hold) live.wakeT += dt;
      live.speed = 0;
      if (live.wakeT > 1.5) {
        live.passedOut = false;
        live.wakeT = 0;
        live.tauntHold = 0;
        live.foeTauntUntil = 0;
        live.knock = null;
        live.lavaSink = null; // Run 340: he woke at home; the lava sink is over
        useGame.getState().healAll();
        sfx.respawn();
        // From a temple, warpTo would be eaten by this (temple) frame before the meadow mounts, which then fell back
        // to the square (2,-130). The meadow mount honours resumeAt (spawnOnField) instead.
        if (worldId !== "meadow") {
          useGame.setState({ screen: "overworld", currentWorld: "meadow", resumeAt: { x: HERO_HOME_SPAWN.x, y: HERO_HOME_SPAWN.z }, lastResult: null });
        } else { live.warpTo = { x: HERO_HOME_SPAWN.x, z: HERO_HOME_SPAWN.z }; live.yaw = HERO_HOME_SPAWN.yaw; }
      }
    } else if (live.wakeHome) {
      live.wakeT += dt;
      if (live.wakeT > 2.1) {
        live.wakeHome = false;
        live.wakeT = 0;
      }
    }
    if (live.blockFlash > 0) live.blockFlash = Math.max(0, live.blockFlash - dt * 4.2);
    if (live.cuccoRage > 0) live.cuccoRage = Math.max(0, live.cuccoRage - dt);
    if (live.trauma > 0) live.trauma = Math.max(0, live.trauma - dt * 1.6);
    shake.current = Math.max(live.spark, live.trauma * 0.35);

    if (worldId === "meadow") {
      if (live.house === "yours") homeFor.current += dt;
      if (
        homeFor.current > 0.8 &&
        wasHome.current &&
        live.house !== "yours" &&
        !live.smashed.valeLook &&
        !live.roomWarp &&
        !(useGame.getState().quests?.valeLook)
      ) {
        live.smashed.valeLook = true;
        live.smashed.placeVale = true;
        useGame.getState().setQuest("valeLook", 1);
        live.wantFly = true;
        live.sleepFade = 0;
        live.banner = "The Vale";
        sfx.bark();
      }
      wasHome.current = live.house === "yours";
    }

    if (live.wantFly && !live.flyover) {
      live.wantFly = false;
      live.flyover = {
        t: 0,
        sx: camera.position.x,
        sy: camera.position.y,
        sz: camera.position.z,
        lx: live.x,
        ly: live.y + 1.2,
        lz: live.z,
      };
    }

    // NUM-186 KNEE BALL: the match moves the hero; the normal controls are skipped and the camera keeps running.
    let freeze = false;
    let throttle = 0;
    let rawSteer = 0;
    let g = useGame.getState();
    kneeController: {
      if (!kneeLive.playing && kneeStandingUp()) checkKneeInterruptions(worldId);
      if (!kneeLive.playing && refDragLocked()) {
        vy.current = 0;
        live.speed = 0;
        live.vx = 0;
        live.groundSpeed = 0;
        freeze = true;
        live.place = { world: worldId, x: live.x, z: live.z, house: null };
        break kneeController;
      }
      if (kneeLive.playing || kneePlay.cameraJump) {
        if (kneeLive.playing) {
          checkKneeInterruptions(worldId);
          // Something else moved him directly (a teleport that sets the position itself).
          if (kneeLive.playing && kneePlay.synced && Math.hypot(live.x - kneePlay.lastX, live.z - kneePlay.lastZ) > 2.5) {
            endKneeBall("teleport");
          }
        }
        kneeCameraJump(camera);
        if (kneeLive.playing) {
          followKneeHero();
          vy.current = 0;
          wasMounted.current = false;
          dismount.current = null;
          live.dismountT = 0;
          live.landSquash = 0;
          live.jumpStretch = 0;
          live.nearNpc = null;
          live.nearHorse = false;
          live.nearHouse = null;
          live.nearExit = false;
          freeze = true;
          live.place = { world: worldId, x: live.x, z: live.z, house: null };
          break kneeController;
        }
      }
    if (live.warp) {
      const w = live.warp;
      live.warp = null;
      live.warpTo = { x: w.x, z: w.z };
      useGame.getState().enterWorld(w.to);
      return;
    }

    if (live.realmWarp) {
      const w = live.realmWarp;
      w.t += dt;
      // Brief 20 phase 4: a walk-through keeps him walking (auto-walk into the dark, fade, walk out the other side).
      const outT = w.walk ? 1.1 : 0.45;
      if (w.walk && w.phase !== "hold") {
        live.speed = 3.1;
        live.x -= Math.sin(live.yaw) * 3.1 * dt;
        live.z -= Math.cos(live.yaw) * 3.1 * dt;
        live.y = heightAt(live.x, live.z);
      }
      if (w.phase === "out") {
        live.sleepFade = Math.min(1, w.t / outT);
        if (w.t >= outT + 0.03) {
          w.phase = "hold";
          w.t = 0;
          live.sleepFade = 1;
          live.x = w.x;
          live.z = w.z;
          live.y = heightAt(w.x, w.z);
          live.yaw = w.yaw;
          clearHeroFootprints();
          const prevRealm = live.realm;
          live.realm = w.realm;
          // Run 155 GROTTO: he fell down a hole, so he comes in from the shaft in the ceiling and lands hard.
          const fell = w.realm === "grotto" && live.grottoFall === 1;
          if (fell) live.grottoFall = 2;
          // Run 156: warps inside one realm (jail lockup, crawl) keep its name; grottos get a default name.
          const keepName = w.realm === prevRealm && w.realm !== "surface" ? live.realmName : w.realm === "grotto" ? "Hidden Grotto" : "";
          live.realmName = w.name || keepName;
          live.region = live.realmName;
          if (w.name) {
            live.banner = w.name;
            live.bannerMs = 2400;
          }
          vy.current = 0;
          live.grounded = true;
          if (fell) {
            live.y += 4.0;
            vy.current = -2;
            live.grounded = false;
          }
        }
      } else if (w.phase === "hold") {
        live.sleepFade = 1;
        if (w.t > 0.1) {
          w.phase = "in";
          w.t = 0;
        }
      } else {
        live.sleepFade = Math.max(0, 1 - w.t / outT);
        if (w.t > outT + 0.03) {
          live.sleepFade = 0;
          if (w.walk) live.speed = 0;
          live.realmWarp = null;
        }
      }
    }

    if (live.gateCross) {
      const g = live.gateCross;
      g.t += dt;
      if (g.phase === "out") {
        live.sleepFade = Math.min(1, g.t / 0.36);
        const dx = g.walkX - live.x;
        const dz = g.walkZ - live.z;
        const d = Math.hypot(dx, dz) || 1;
        live.x += (dx / d) * 3.4 * dt;
        live.z += (dz / d) * 3.4 * dt;
        live.yaw = Math.atan2(-dx, -dz);
        live.y = heightAt(live.x, live.z);
        if (g.t >= 0.4) {
          g.phase = "hold";
          g.t = 0;
          live.sleepFade = 1;
          clearHeroFootprints();
          live.x = g.x;
          live.z = g.z;
          live.y = heightAt(g.x, g.z);
          live.yaw = g.yaw;
          vy.current = 0;
          live.grounded = true;
        }
      } else if (g.phase === "hold") {
        live.sleepFade = 1;
        if (g.t > 0.22) {
          g.phase = "in";
          g.t = 0;
          live.speed = 6;
        }
      } else {
        live.sleepFade = Math.max(0, 1 - g.t / 0.4);
        live.x += -Math.sin(live.yaw) * 4.2 * dt;
        live.z += -Math.cos(live.yaw) * 4.2 * dt;
        live.y = heightAt(live.x, live.z);
        if (g.t > 0.42) {
          live.sleepFade = 0;
          live.gateCross = null;
        }
      }
    }

    if (live.roomWarp) {
      const w = live.roomWarp;
      w.t += dt;
      if (w.phase === "out") {
        live.sleepFade = Math.min(1, w.t / 0.52);
        if (w.walkX != null && w.walkZ != null) {
          const dx = w.walkX - live.x;
          const dz = w.walkZ - live.z;
          const d = Math.hypot(dx, dz) || 1;
          live.x += (dx / d) * 2.15 * dt;
          live.z += (dz / d) * 2.15 * dt;
          live.yaw = Math.atan2(-dx, -dz);
          live.y = heightAt(live.x, live.z);
        }
        if (w.t >= 0.55) {
          w.phase = "hold";
          w.t = 0;
          live.sleepFade = 1;
          live.warp = { to: w.to, x: w.x, z: w.z };
        }
      } else if (w.phase === "hold") {
        live.sleepFade = 1;
        if (w.t > 0.12) {
          w.phase = "in";
          w.t = 0;
        }
      } else {
        live.sleepFade = Math.max(0, 1 - w.t / 0.48);
        if (w.t > 0.5) {
          live.sleepFade = 0;
          live.roomWarp = null;
        }
      }
    }

    if (live.warpTo && !finiteXZ(live.warpTo)) live.warpTo = null;
    if (live.warpTo && !live.roomWarp) {
      live.x = live.warpTo.x;
      live.z = live.warpTo.z;
      live.y = heightAt(live.x, live.z);
      live.house = null;
      live.doorUse = null;
      live.mounted = false;
      // Run 405 CLIMB_RESET: a warp lands on foot; a ladder climb left on would snap the hero straight back to the ladder.
      if (live.climbing) { live.climbing = null; live.climbH = 0; live.climbV = 0; }
      vy.current = 0;
      live.grounded = true;
      live.warpTo = null;
      clearHeroFootprints();
      clearShots();
    }
    // Never stand inside a trunk: warps/spawns land wherever, and a tree can register after the spawn placed us.
    if (!isDungeon(worldId) && !live.house && !live.climbing && live.grounded) {
      const o = outOfTrunks(live.x, live.z, 0.28);
      if (o.x !== live.x || o.z !== live.z) {
        live.x = o.x;
        live.z = o.z;
        live.y = Math.max(live.y, heightAt(o.x, o.z));
      }
    }

    if (!live.paused && !live.house) {
      live.day += dt / 640;
      if (live.day >= 1) live.day -= 1;
      live.dayCycle += dt / 640;
    }

    const rt = puzzle.current;
    const spec = PUZZLES[worldId];
    if (platesSatisfied(rt, spec)) rt.platesOn = true;
    // Run 156 WALL_AUDIT (dev only): probe the hero's collision from any point, for the invisible-wall sweep.
    if (import.meta.env.DEV) {
      (window as unknown as { __fenceRuns?: unknown }).__fenceRuns = allFenceRuns;
      (window as unknown as { __puzzleRt?: unknown }).__puzzleRt = rt; // Run 407 (dev only): QA reads the push stones' positions
      (window as unknown as { __collide?: unknown }).__collide = (x: number, z: number, nx: number, nz: number) => {
        const ox = live.x;
        const oz = live.z;
        live.x = x;
        live.z = z;
        colTrace.on = true;
        colTrace.tags = [];
        villageTrace.on = true;
        villageTrace.tags = [];
        const r = stepSolids(x, z, nx, nz, worldId, rt);
        colTrace.on = false;
        villageTrace.on = false;
        (r as { tags?: string[] }).tags = [...new Set([...colTrace.tags, ...villageTrace.tags.map((t) => `v:${t}`)])];
        live.x = ox;
        live.z = oz;
        return r;
      };
    }
    if (worldId === "meadow") {
      if (rt.platesOn && !shrineOpened()) {
        openShrine();
        live.hint = "Both stones down. The Sun Shrine's bars slide open.";
        sfx.ok();
      }
      live.shrineOpen = shrineOpened();
    }

    if (live.sleepPhase === "out") {
      live.sleepFade = Math.min(1, live.sleepFade + dt * 0.85);
      if (live.sleepFade >= 1) {
        live.sleepPhase = "hold";
        live.sleepHold = 0;
        live.day = MORNING_8;
        useGame.getState().healAll();
        const woke = useGame.getState();
        // NUM-59 (Kal): the years no longer pass by sleeping; the one seven-year skip is the knockout (timeSkipLive.ts).
        void woke;
        sfx.ok();
      }
    } else if (live.sleepPhase === "hold") {
      live.sleepHold += dt;
      if (live.sleepHold > 0.55) {
        live.sleepPhase = "in";
      }
    } else if (live.sleepPhase === "in") {
      live.sleepFade = Math.max(0, live.sleepFade - dt * 0.9);
      if (live.sleepFade <= 0) {
        live.sleepPhase = "";
        live.bedLie = false;
        live.bed = null;
      }
    }

    // Run 148 DOOR_CINE (Payton: "when you open a door the controls go away"): OoT-style, the HUD and touch
    // controls fade out for the whole door push / walk / fade and come back once he is through (styles.css .cine).
    if (typeof document !== "undefined") {
      const cine = Boolean(live.doorUse) || Boolean(live.shopDoor) || Boolean(live.tunnel) || miniHidesHud();
      if (document.body.classList.contains("cine") !== cine) document.body.classList.toggle("cine", cine);
    }
    // Run 445 SHOP_DOOR_CINE (Payton): the stall's door is a two-shot cutscene (shopDoorCine.ts), driven here.
    if (live.shopDoor) tickShopDoor(dt);
    if (live.doorUse && !live.shopDoor) {
      live.doorUse.t += dt * 1.05;
      const leavingOak = live.doorUse.id === "yours" && live.doorUse.dir === "out";
      if (!live.sleepPhase && !live.roomWarp && !leavingOak) {
        const u = Math.min(1, live.doorUse.t / 1.05);
        // Hold the picture for the first ~0.19 s so the push-the-door pose reads, then the same black plateau.
        live.sleepFade = u < 0.18 ? 0 : u < 0.38 ? (u - 0.18) / 0.2 : u < 0.62 ? 1 : Math.max(0, 1 - (u - 0.62) / 0.38);
      } else if (leavingOak) {
        live.sleepFade = 0;
      }
      const hut = HOUSES.find((h) => h.id === live.doorUse!.id);
      if (hut) {
        const inward = doorInWalk(hut);
        const out = doorOutSpot(hut);
        if (live.doorUse.dir === "in") {
          const u = Math.min(1, live.doorUse.t);
          live.x += (inward.x - live.x) * dt * 3.2;
          live.z += (inward.z - live.z) * dt * 3.2;
          if (u > 0.28) live.doorUse.opened = true;
          if (live.doorUse.t > 1.05) {
            live.house = live.doorUse.id;
            live.houseY = heightAt(hut.x, hut.z);
            live.x = hut.x;
            live.z = hut.z;
            if (live.house === "inn") {
              live.innFloor = 0;
              live.innInRoom = false;
            }
            live.doorUse = null;
            sfx.doorClose(); // Run 360: the door shuts behind you (Run 457 ROUND13)
            clearShots();
          }
        } else if (hut.id === "yours") {
          const plat = heightAt(TREE_HOME.x, TREE_HOME.z) + TREE_HOUSE_H;
          const standZ = TREE_HOME.z + TREE_HD + 0.95;
          const k = Math.min(1, live.doorUse.t / 0.55);
          const e = k * k * (3 - 2 * k);
          live.x = TREE_HOME.x;
          live.z = TREE_HOME.z + 0.85 + (standZ - TREE_HOME.z - 0.85) * e;
          live.y = plat + 0.04;
          live.yaw = Math.PI;
          live.speed = 0;
          live.vx = 0;
          vy.current = 0;
          if (live.doorUse.t > 0.7) {
            live.house = null;
            live.houseY = heightAt(TREE_HOME.x, TREE_HOME.z);
            live.x = TREE_HOME.x;
            live.z = standZ;
            live.y = plat + 0.04;
            live.doorUse = null;
            sfx.doorClose(); // Run 361: leaving the tree house shuts its door too (Run 457 ROUND13)
          }
        } else {
          live.x += (out.x - live.x) * dt * 3.2;
          live.z += (out.z - live.z) * dt * 3.2;
          if (live.doorUse.t > 1.05) {
            if (hut.id === "inn") {
              live.innFloor = 0;
              live.innInRoom = false;
            }
            live.house = null;
            live.houseY = 0;
            if (hut.id === "keep-hall" && duskspireReturn) {
              duskspireReturn = false;
              live.x = DUSKSPIRE.doorX - 3.6;
              live.z = DUSKSPIRE.doorZ;
              live.y = DUSKSPIRE.y;
              live.yaw = Math.PI / 2;
            } else {
              live.x = out.x;
              live.z = out.z;
              // Run 158 b31 (Payton: leaving the shrine put him into the ground): stand on the ground, facing out.
              live.y = heightAt(live.x, live.z);
              live.yaw = out.yaw;
            }
            vy.current = 0;
            live.grounded = true;
            live.doorUse = null;
            sfx.thud();
          }
        }
      } else {
        live.doorUse = null;
      }
    }

    if (live.tunnel) {
      const tun = live.tunnel;
      tun.t += dt;
      live.speed = 2.6;
      if (tun.phase === "walk") {
        const dx = tun.tx - live.x;
        const dz = tun.tz - live.z;
        const d = Math.hypot(dx, dz) || 1;
        live.x += (dx / d) * Math.min(d, 2.4 * dt);
        live.z += (dz / d) * Math.min(d, 2.4 * dt);
        live.yaw = Math.atan2(-dx, -dz);
        live.y = heightAt(live.x, live.z);
        live.sleepFade = Math.min(1, tun.t / 0.85);
        if (d < 0.45 || tun.t > 1.15) {
          tun.phase = "black";
          tun.t = 0;
          live.sleepFade = 1;
        }
      } else if (tun.phase === "black") {
        live.sleepFade = 1;
        live.speed = 0;
        if (tun.t > 0.28) {
          live.x = tun.ex;
          live.z = tun.ez;
          live.y = heightAt(tun.ex, tun.ez);
          const dx = tun.ex - tun.tx;
          const dz = tun.ez - tun.tz;
          live.yaw = typeof tun.fy === "number" ? tun.fy : Math.atan2(-dx, -dz);
          tun.phase = "in";
          tun.t = 0;
        }
      } else {
        live.speed = 0;
        live.sleepFade = Math.max(0, 1 - tun.t / 0.55);
        if (tun.t > 0.58) {
          live.sleepFade = 0;
          live.tunnel = null;
        }
      }
    }

    tryHouse(live.x, live.z, worldId);

    const hut = live.house ? HOUSES.find((h) => h.id === live.house) : null;
    const freeGroundCache = { ground: 0, terrain: 0, sink: 0 };
    const heroGroundHere = () => {
      // Roof perches are for the outside. Indoors (except the tree house, whose floor *is* that perch) they
      // lifted you to the roof line, so shops and cottages showed a floating hero and a camera above the walls.
      // Run 58: never while riding: the rider was lifted onto cottage roof edges and floated 2 m over the horse.
      const perch = worldId === "meadow" && !live.mounted && (!live.house || live.house === "yours") ? roofAt(live.x, live.z, worldId) : 0;
      // Run 487 ROOF_WALK: standing on a roof, follow the tiles up the slope. On a slow frame one step up the pitch
      // rises more than 0.42 m, the roof stopped being his floor and he fell through it and off the house.
      const roofStep = perch > 0 && live.grounded && !live.climbing && perch - live.y < 1.6 ? 1.6 : 0.42;
      const terrain0 = live.realm === "crystal" ? heightAt(CRYSTAL_AT.x, CRYSTAL_AT.z) : live.realm === TREASURE_REALM ? heightAt(TREASURE_AT.x, TREASURE_AT.z) : live.house || live.dungeon || live.flat || live.realm === "waystone" || (ISLAND_ON && inWayZone(live.x, live.z)) ? heightAt(live.x, live.z) : sampleH(live.x, live.z) - grottoDrop(live.x, live.z);
      const terrain = terrain0 + (worldId === "meadow" && !live.house && !live.dungeon ? terraceLift(live.x, live.z) + houseLift(live.x, live.z) + (FIELD_LEDGES_ACTIVE ? fieldLedgeLift(live.x, live.z) : 0) + oakHillFallCliffLift(live.x, live.z) : 0);
      const logTop = worldId === "meadow" && !live.house ? creekLift(live.x, live.z) : 0;
      // NUM-172: once the slab puzzle is solved, the raised slab is a dry floor across the gorge river.
      const slabDeck = worldId === "meadow" && !live.house && onGorgeSlab(live.x, live.z) && Boolean(useGame.getState().quests?.canyonSlab) ? gorgeSlabDeckY() : null;
      const ledge = worldId === "meadow" && !live.house ? ledgeLift(live.x, live.z) : 0;
      const traps = trapHeight(live.x, live.z);
      const sink = trapSink();
      // Brief 20 phase 9a: a temple floor can dip below 0 (the Reed Crypt's pool), so the "no extra floor here"
      // terms must not clamp it back up to 0 there.
      const lo = live.dungeon ? -99 : 0;
      let ground =
        Math.max(
          terrain + (live.flat ? 0 : climbOnRocks(live.x, live.z)) + (hut ? innStairLift(hut, live.x, live.z) + townGalleryLift(hut, live.x, live.z) : 0) + logTop + traps + ledge,
          slabDeck ?? lo,
          live.dungeon ? lo : perch > live.y + roofStep && live.house !== "yours" ? 0 : perch,
          // The lowered drawbridge is a floor of its own over the moat and through the gate passage.
          // Run 158 UNDER_DECKS: a deck is your floor only from its own level (walk under a bridge, not onto it).
          worldId === "meadow" && !live.house && onDrawbridge(live.x, live.z) && live.y > drawbridgeDeckY() - 0.42 ? drawbridgeDeckY() : lo,
          // Run 33: the arched stone bridge over the east stream.
          worldId === "meadow" && !live.house && onStreamBridge(live.x, live.z) && live.y > streamBridgeDeck(live.x) - 0.42 ? streamBridgeDeck(live.x) : lo,
          // Run 490 PROP_TOPOUT: the top of a crate, the abandoned cart or the hay stack is a floor once he is up on it.
          worldId === "meadow" && !live.house && propPerch(live.x, live.z) > 0 && live.y > propPerch(live.x, live.z) - 0.3 ? propPerch(live.x, live.z) : lo,
          // NUM-89 Run 552 TREE_CLIMB: a drawn tree's branch ring is a floor once he has climbed up onto it.
          !isDungeon(worldId) && !live.house && live.y > terrain + 1 ? branchFloor(live.x, live.z, live.y, lo) : lo,
          // Run 331 KEEP_BROOK: the plank bridge over the keep-road brook (same rule: a floor only from its own level).
          worldId === "meadow" && !live.house && onKeepBridge(live.x, live.z) && live.y > keepBridgeDeck(live.z) - 0.42 ? keepBridgeDeck(live.z) : lo,
          worldId === "meadow" && !live.house ? ladderDeckFloor(live.x, live.z, live.y) : lo,
          // Run 419 REST_LEDGES: rock shelves part-way up the tall cliffs (a floor only from their own level).
          worldId === "meadow" && !live.house ? restLedgeFloor(live.x, live.z, live.y) || lo : lo,
          // Far Tower ledge fix: the little balcony by the high door holds him once he is up at its level.
          worldId === "meadow" && !live.house ? farBalconyFloor(live.x, live.z, live.y, heightAt(FD_TOWER.x, FD_TOWER.z) - FD_GROUP_SINK) || lo : lo,
        ) + sink;
      // Run 426 BIG_LAKES: the big lakes' beds dip under 0 (no decks or ledges there), so the bed is the floor, not 0.
      if (worldId === "meadow" && !live.house && !live.dungeon && inBigLake(live.x, live.z)) ground = terrain + sink;
      // NUM-8 COAST (Run 535): the same out past the island beach, so he wades down into the sea instead of walking on air.
      if (worldId === "meadow" && !live.house && !live.dungeon && inIslandSea(live.x, live.z)) ground = terrain + sink;
      // NUM-163: past the rim the sea has poured away; no floor until the fall respawn catches him.
      if (ISLAND_ON && worldId === "meadow" && !live.house && !live.dungeon && edgeSD(live.x, live.z) > 0) ground = -600;
      freeGroundCache.ground = ground;
      freeGroundCache.terrain = terrain;
      freeGroundCache.sink = sink;
      return freeGroundCache;
    };
    const freeSledWorld = {
      ground: (x: number, z: number, y: number) => freeSledFloorAt(x, z, y),
      collide: (x: number, z: number) => collideWorld(x, z, worldId, rt),
      water: (x: number, z: number) => worldId === "meadow" && !live.house && !live.dungeon &&
        !onDrawbridge(x, z) && !onStreamBridge(x, z) && !onKeepBridge(x, z) &&
        (standingInWater(x, z) || inIslandSea(x, z) || inBigLake(x, z)) &&
        !(onGorgeSlab(x, z) && useGame.getState().quests?.canyonSlab),
    };
    const freeSledFloorAt = (x: number, z: number, y: number) => {
      const ox = live.x, oz = live.z, oy = live.y;
      try {
        live.x = x;
        live.z = z;
        live.y = y;
        return heroGroundHere().ground;
      } finally {
        live.x = ox;
        live.z = oz;
        live.y = oy;
      }
    };
    if (hut && (hut.kind === "home" || hut.kind === "inn" || hut.id === "yours")) {
      const bunk = bunkSpots(hut);
      const dTop = Math.hypot(live.x - bunk.top.x, live.z - bunk.top.z);
      const dBot = Math.hypot(live.x - bunk.bottom.x, live.z - bunk.bottom.z);
      live.nearBed = dTop < 1.15 ? "top" : dBot < 1.15 ? "bottom" : null;
    } else {
      live.nearBed = null;
    }

    const mail = homeMailSpot();
    live.nearMail = MAIL_UI && !live.house && Math.hypot(live.x - mail.x, live.z - mail.z) < 1.15;

    live.nearCave =
      worldId === "meadow" &&
      !live.house &&
      cavernMouthOpen() &&
      Math.hypot(live.x - CAVE_MOUTH.x, live.z - CAVE_MOUTH.z) < 2.4;

    live.nearGate = null;
    if (worldId === "meadow" && !live.house) {
      const st = useGame.getState();
      for (const g of TEMPLE_GATES) {
        if (noFieldArch(g.world) || !worldGateOpen(g.world, st.worldsCleared, st.gems)) continue; // brief 20 phase 8: no wet mouth
        if (Math.hypot(live.x - g.x, live.z - g.z) < 2.05) {
          live.nearGate = g.world;
          break;
        }
      }
      if (!live.nearGate) {
        // Run 149 FINISHABLE: the secret mouths and the later worlds' arches are shut until it is their turn.
        for (const m of [...SECRET_MOUTHS, ...ARC_MOUTHS]) {
          const dm = Math.hypot(live.x - m.x, live.z - m.z);
          if (dm >= 2.2) continue;
          if (!worldGateOpen(m.world, st.worldsCleared, st.gems)) continue; // brief 20: a shut mouth isn't drawn, so no hint
          // Run 389 GROW: the quiet crack stays shut until the living arch opens.
          if (m.world === "grove" && !groveWayOpen(st.quests, live.growCast)) continue;
          // Run 391 DASH: the blue arch stays out of reach until the ravine is crossed.
          if (m.world === "lake" && !dashWayOpen(st.quests, st.worldsCleared, live.dashCast)) continue;
          live.nearGate = m.world;
          break;
        }
      }
      // Walking straight into an open mouth is a loading zone (fade, load), like pressing A there.
      if (live.nearGate && !live.roomWarp && !live.warp && !live.mounted && Math.abs(live.speed) > 0.6) {
        const id = live.nearGate as WorldId;
        const m = TEMPLE_GATES.find((g) => g.world === id) ?? SECRET_MOUTHS.find((g) => g.world === id) ?? ARC_MOUTHS.find((g) => g.world === id);
        if (m && Math.hypot(live.x - m.x, live.z - m.z) < 0.9) beginRoomWarp(id, 0, 16.2, m);
      }
    }
    // NUM-117: 3-Slot Jewel Pedestal & strict Locked Floor Trap Door in the middle of Numeria Castle.
    // There is NO other way to open the floor trap door unless all 3 Ancient Jewels are placed in the stand.
    live.nearAltar = null;
    if (worldId === "meadow" && live.house === "keep-hall") {
      const st = useGame.getState();
      for (const sl of KEEP_ALTAR) {
        if (st.gemsPlaced.includes(sl.id as GemId) || !st.gems[sl.id as GemId]) continue;
        if (Math.hypot(live.x - sl.x, live.z - sl.z) < 1.35) {
          live.nearAltar = sl.id;
          break;
        }
      }
      const trapOpen = castleTrapDoorOpen(st.gemsPlaced);
      if (!live.nearAltar && !trapOpen) {
        const nearStand = KEEP_ALTAR.some((sl) => Math.hypot(live.x - sl.x, live.z - sl.z) < 1.55);
        const nearTrap = Math.hypot(live.x - KEEP_INNER.x, live.z - KEEP_INNER.z) < 1.85;
        if (nearStand || nearTrap) live.nearAltar = "locked";
      }
      if (trapOpen && !live.roomWarp && !live.warp && !live.story && !live.ceremony && Math.hypot(live.x - KEEP_INNER.x, live.z - KEEP_INNER.z) < 1.45) {
        beginRoomWarp("keep", 0, 8.4, { x: KEEP_INNER.x, z: KEEP_INNER.z });
      }
    }

    const hx = live.horseX ?? PADDOCK.x;
    const hz = live.horseZ ?? PADDOCK.z;
    live.nearHorse =
      !live.house &&
      Math.hypot(live.x - hx, live.z - hz) < 2.05 &&
      !solidWallBetween(live.x, live.z, hx, hz, worldId) &&
      Math.abs(live.speed) < 7 &&
      live.horseFlee < 0.08;
    live.nearBike =
      !live.house &&
      live.bikeX != null &&
      live.bikeZ != null &&
      Math.hypot(live.x - live.bikeX, live.z - live.bikeZ) < 2.2 &&
      Math.abs(live.speed) < 7;

    let nearestNpc: string | null = null;
    let nearestD = 2.85;
    const people = npcsIn(worldId);
    if (worldId === "meadow" && !live.house) {
      const ash = npcById("ash");
      if (ash && !people.some((n) => n.id === "ash")) people.push(ash);
    }
    for (const n of people) {
      const p = live.npcPos[n.id] ?? { x: n.x, z: n.z };
      const d = Math.hypot(live.x - p.x, live.z - p.z);
      if (d < nearestD && (live.house || !solidWallBetween(live.x, live.z, p.x, p.z, worldId))) {
        nearestD = d;
        nearestNpc = n.id;
      }
    }
    if (!live.house) {
      for (const [id, p] of Object.entries(live.npcPos)) {
        if (!p || people.some((n) => n.id === id)) continue;
        if (!passerBy(id) && !npcById(id) && !isTraderId(id)) continue;
        const kind = npcById(id)?.kind;
        if (kind && kind !== "person") continue;
        const d = Math.hypot(live.x - p.x, live.z - p.z);
        // No Talk prompt (or talk) through a house or keep wall: someone indoors stays indoors.
        if (d < nearestD && !solidWallBetween(live.x, live.z, p.x, p.z, worldId)) {
          nearestD = d;
          nearestNpc = id;
        }
      }
    }
    live.nearNpc = nearestNpc;

    if (live.chestUnlock) {
      const ch = spec.chests.find((c) => c.id === live.chestUnlock);
      if (ch && !chestAlreadyLooted(worldId, ch)) {
        markChestOpen(chestSaveId(worldId, ch.id));
        rt.opened.add(ch.id);
        // Run 154 OOT_CHESTS: big chests (weapons) are heaved open, small ones kicked; the find is granted (and held
        // up with its fanfare) at the reveal, after the opening, not the instant you press A.
        const kind = chestTier(ch);
        const item = ch.item;
        const coins = ch.coins;
        live.chestOpen = { id: ch.id, x: ch.x, z: ch.z, t: 0, item: ch.item ?? "coin", coins: ch.coins, granted: false, kind, grantLater: () => grantChestItem(item, coins, ch.id) };
        const face = Math.atan2(-(ch.x - live.x), -(ch.z - live.z));
        live.yaw = face;
        live.speed = 0;
        live.chestUnlock = null;
      } else {
        live.chestUnlock = null;
      }
    }
    if (live.chestOpen) {
      const co = live.chestOpen;
      co.t += dt;
      const T = CHEST_TIMES[chestKindOf(co)];
      // Stand where the hands (big: both on the lid) or the kick (small) actually reach the chest.
      if (co.t < T.lid0 + 0.05) {
        const dx = live.x - co.x;
        const dz = live.z - co.z;
        const d = Math.hypot(dx, dz) || 1;
        const want = chestKindOf(co) === "big" ? 1.12 : 0.92;
        const k = 1 - Math.exp(-dt * 14);
        live.x += ((co.x + (dx / d) * want) - live.x) * k;
        live.z += ((co.z + (dz / d) * want) - live.z) * k;
      }
      if (!co.cued && co.t >= T.lid0) {
        co.cued = true;
        if (chestKindOf(co) === "big") sfx.chestBig();
        else sfx.chestKick();
      }
      if (!co.granted && co.t >= T.reveal) {
        co.granted = true;
        co.grantLater?.();
      }
      if (co.t > T.end) {
        live.chestOpen = null;
        // Run 449 CHEST_CARD_HOLD (Payton): a small chest is free again at T.end, but the find stays held up (and the item card
        // up with it) until reveal + 1.6 s so there is time to read it; walking away drops it.
        const holdFor = T.reveal + 1.6 - co.t;
        if (!live.ceremony && live.getItem && holdFor > 0) chestHold = { left: holdFor, x: live.x, z: live.z };
        else if (!live.ceremony) live.getItem = null;
      }
    }
    if (chestHold) {
      chestHold.left -= dt;
      if (live.ceremony || !live.getItem) chestHold = null;
      else if (chestHold.left <= 0 || Math.hypot(live.x - chestHold.x, live.z - chestHold.z) > 0.35) {
        live.getItem = null;
        chestHold = null;
      }
    }
    live.nearChest = null;
    live.nearChestLocked = false;
    if (!live.house) {
      for (const ch of spec.chests) {
        if (chestAlreadyLooted(worldId, ch) || rt.opened.has(ch.id)) continue;
        if (Math.hypot(live.x - ch.x, live.z - ch.z) < 1.35 && !solidWallBetween(live.x, live.z, ch.x, ch.z, worldId)) {
          live.nearChest = ch.id;
          live.nearChestLocked = !chestKeyOk(rt, ch);
        }
      }
    }

    tickBalloonHome(dt);
    // Run 152 GRAPPLE: fly / pull / reel in; the hook hits the foe in its way once.
    if (!paused) {
      const struck = tickHook(dt);
      if (struck) {
        const p = live.foeTrack[struck];
        if (p) strikeFoe(worldId, struck, live.foeKind[struck] ?? "plusling", 1, p.x, p.z, "steel");
      }
    }
    freeze =
      paused ||
      quickSel.open || // NUM-54: the D-pad quick-select pauses the hero
      worldMap.open || // NUM-54: the View map pauses the hero
      Boolean(live.ledge) ||
      live.hook?.phase === "pull" ||
      live.passedOut ||
      (splitCoop.on && (isPlayerInputBlocked(splitCoop.ui, "p1") || isPlayerTagFrozen(splitCoop.tag, "p1"))) ||
      live.reviveT > 0 ||
      live.doorMath ||
      Boolean(live.doorUse) ||
      Boolean(live.shopDoor) ||
      Boolean(live.roomWarp) ||
      Boolean(live.realmWarp) ||
      Boolean(live.gateCross) ||
      Boolean(live.townBack) ||
      Boolean(live.cine) ||
      live.dragonRide || // NUM-5: Sapphire flies him (sapphireBellArt.tsx)
      live.malverakTalk || // NUM-61: the hero waits while King Malverak talks
      Boolean(live.swirl) ||
      Boolean(live.tunnel) ||
      Boolean(live.flyover) ||
      live.sleepPhase !== "" ||
      live.bedLie ||
      live.sit ||
      Boolean(live.chestOpen) ||
      Boolean(live.leap) ||
      Boolean(live.sled) ||
      live.jailCrawl ||
      Boolean(live.talking) ||
      Boolean(live.bazaar) ||
      Boolean(live.trader) ||
      Boolean(live.lavaSink) ||
      (live.mountT > 0 && !live.mounted) ||
      live.dismountT > 0;
    // A hop never survives a freeze (math fight, door, cutscene): it would hang mid-air with its clock stopped.
    if (freeze && live.hop) live.hop = null;
    if (live.house && live.bigDaddy) live.bigDaddy = false;
    if (!paused && !live.paused) stepMount(dt);
    if (live.talking && live.talkNpc) {
      const who = live.npcPos[live.talkNpc];
      if (who) {
        const want = Math.atan2(-(who.x - live.x), -(who.z - live.z));
        let turn = want - live.yaw;
        while (turn > Math.PI) turn -= Math.PI * 2;
        while (turn < -Math.PI) turn += Math.PI * 2;
        live.yaw += turn * Math.min(1, dt * 6);
      }
    }
    let axes = moveAxes();
    // NUM-115 FLUTE_LOCK: opening the Reed Flute plants the hero — no leftover walking speed or knock slide.
    if (live.ocarina && !live.mounted) {
      live.speed = 0;
      live.vx = 0;
      if (live.knock) live.knock = null;
    }
    flyAxes.steer = axes.steer; // NUM-5: Sapphire's flight reads the same stick
    flyAxes.throttle = axes.throttle;
    // Run 341 BOW_AIM_PLAY: a drawn bow roots the hero. The move stick / keys / touch stick (and a finger drag or the
    // pad's look stick) turn and tilt the aim instead of walking. Gliding on the kite keeps flying straight ahead.
    const bowRoot = !freeze && aiming() && !live.climbing && !live.balloonRide && !live.zipping && !live.cine && !live.shotCam;
    if (bowRoot) {
      const adt = Math.min(0.05, live.realDt > 0 ? live.realDt : dt); // turning the aim stays at real speed in slow-mo
      const t = turnAim(live.yaw, live.aimPitch, { steer: axes.steer, throttle: axes.throttle, lookX: aimLookX() + lookAxes() * adt * 1.6, lookY: aimLookY(), dt: adt, maxPitch: live.holding === "hook" ? 1.5 : undefined });
      live.yaw = t.yaw;
      live.aimPitch = t.pitch;
      // Run 407 FAR_RING_REACH: a drawn hook near a gold field ring (the Far Tower door) is pulled onto it.
      if (live.holding === "hook" && !live.cine) {
        const as = assistFieldRingAim(live.yaw, live.aimPitch, adt);
        live.yaw = as.yaw;
        live.aimPitch = as.pitch;
      }
      lookDrag.x = 0;
      lookDrag.y = 0;
      axes = live.gliding ? { steer: 0, throttle: 1 } : { steer: 0, throttle: 0 };
    } else if (live.aimPitch !== 0) {
      live.aimPitch *= Math.exp(-dt * 8);
      if (Math.abs(live.aimPitch) < 0.004) live.aimPitch = 0;
    }
    // Run 34: after topping a vine wall the stick is ignored for a moment, so a held "up" doesn't walk
    // straight off the back of the ledge you just climbed onto.
    if (live.crestT > 0) live.crestT = Math.max(0, live.crestT - dt);
    throttle = live.crestT > 0 ? 0 : axes.throttle;
    rawSteer = live.crestT > 0 ? 0 : axes.steer;
    const steer = live.steerOverride != null ? live.steerOverride : rawSteer;

    if (!freeze) {
      if (live.mountCool > 0) live.mountCool = Math.max(0, live.mountCool - dt);
      if (
        !live.mounted &&
        !live.bigDaddy &&
        live.mountT <= 0 &&
        live.mountCool <= 0 &&
        live.speed > 0.45 &&
        live.speed < 6.6 &&
        !live.talking &&
        !live.cling
      ) {
        const wantBike = live.nearBike;
        const wantHorse = live.nearHorse && useGame.getState().hasHorse && live.horseFlee < 0.08;
        if (wantBike && (!wantHorse || (live.bikeX != null && live.bikeZ != null && Math.hypot(live.x - live.bikeX, live.z - live.bikeZ) <= Math.hypot(live.x - (live.horseX ?? live.x), live.z - (live.horseZ ?? live.z))))) {
          live.rideKind = "bike";
          live.mountT = 0.01;
          live.speed = 0;
        } else if (wantHorse) {
          live.rideKind = "horse";
          live.mountT = 0.01;
          live.speed = 0;
          sfx.neigh();
        }
      }
      if (live.cling > 0) live.speed = 0;
      // Run 67: a house door only says so. Galloping through Oakstead within 1.55 m of any door used to throw you off
      // at full speed (12 drops on one ride from spawn to the pond). F still gets you off first, then F goes in.
      // Cave and temple mouths still set you down: walking into them warps.
      if (live.mounted && (live.nearCave || live.nearGate)) {
        live.mounted = false;
        live.mountCool = 1.6;
        live.speed = 0;
        live.hint = "Too narrow for the horse. Hop off here.";
      } else if (live.mounted && live.nearHouse && !live.hint) live.hint = "She waits outside. Hop off to go in.";
      if (live.climbCool > 0) live.climbCool = Math.max(0, live.climbCool - dt);
      if (live.zipping) {
        const drop = consumeJump();
        stepZip(dt, drop);
      } else if (live.nearZip && consumeJump()) {
        beginZip();
      } else if (!live.climbing && !live.house && live.climbCool <= 0 && !live.mounted && !live.swim) {
        const held = isDungeon(worldId) ? null : grabWall(); // LADDER_WORLD_412: Field vine/rock faces are not in temples
        if (held && (Math.abs(throttle) > 0.2 || consumeJump())) startWall(held);
        else {
        const L = nearLadder(worldId, live.x, live.z);
        if (L) {
          const along = live.y - heightAt(L.x, L.z);
          if (along > 0.35 && along < L.h + 0.55) startClimb(L, along);
          else if (Math.abs(throttle) > 0.22 || along < 0.4) startClimb(L, Math.max(0.12, Math.min(along, L.h - 0.15)));
        }
        }
      }
      if (live.climbing === "cliff") {
        // Run 419 CLIMB_ANYTHING: any steep Field face (cliffPlay.ts).
        const r = tickCliff(dt, freeze ? 0 : throttle, freeze ? 0 : steer, !freeze && consumeJump());
        if (r !== "climb") vy.current = 0;
        if (r === "fall") {
          const fi = consumeLastClimbFall();
          // NUM-129: only stamina-out falls slide to the bottom; a rain slip (Run 437 RAIN_SLIP) keeps its old behaviour.
          if (fi) {
            const topY = fi.topY;
            fallTopRef.current = Math.max(fallTopRef.current, topY);
            climbFallRef.current = { active: true, topY, speed: 4.5, ux: fi.ux, uz: fi.uz };
          }
        }
      } else if (live.climbing?.startsWith("wall:")) {
        const was = live.climbing;
        stepWall(dt, throttle, steer);
        if (was && !live.climbing) vy.current = 0;
      } else if (live.climbing && !live.zipping) {
        const Lad = fieldLadders(worldId).find((l) => l.id === live.climbing) ?? nearLadder(worldId, live.x, live.z);
        if (Lad) {
          snapToLadder(Lad);
          live.climbV = throttle * 4.6; // NUM-132: ladders ~30% faster (was 3.55)
          live.climbH += live.climbV * dt;
          {
            const before = Math.floor(live.climbPhase / Math.PI);
            // Run 52: limbs follow the body. One hand-over-hand (π) per 0.75 m climbed, about two rungs, so the hands
            // and feet keep pace at any stick tilt (it was a fixed 5.4 rad/s: at full speed the body rose 2 m per step
            // and the feet skated up the rails). Signed, so climbing down plays the cycle backward.
            if (Math.abs(live.climbV) > 0.12) live.climbPhase += live.climbV * dt * (Math.PI / 0.75);
            if (Math.floor(live.climbPhase / Math.PI) !== before) sfx.climb();
          }
          live.y = heightAt(Lad.x, Lad.z) + live.climbH;
          live.grounded = false;
          live.speed = 0;
          live.vx = 0;
          if (live.climbH >= Lad.h - 0.12) {
            if (NO_TOP_EXIT.has(Lad.id)) live.climbH = Lad.h - 0.12;
            else hopOffLadder(Lad);
          }
          else if (live.climbH <= 0.08 && throttle < -0.15) hopOffLadder(Lad, 1.15);
        } else {
          live.climbing = null;
        }
      }
      if (live.knock && live.knock.t > 0 && !live.climbing) {
        live.knock.t -= dt;
        const kx = live.x + live.knock.vx * dt;
        const kz = live.z + live.knock.vz * dt;
        const kh = collideWorld(kx, kz, worldId, rt);
        live.x = kh.x;
        live.z = kh.z;
        if (Math.hypot(kh.x - kx, kh.z - kz) > 0.04) live.knock = null;
        else if (live.knock.t <= 0) live.knock = null;
      }

      if (!live.climbing && !live.zipping && live.pigRide <= 0 && live.wildRide < 0) {
      const shieldWant = Boolean(!live.sled && !live.ocarina && live.hasShield && (isShieldHeld() || live.holding === "shield")); // b35: not while riding it; NUM-115: not while playing the flute
      if (shieldWant && !live.shieldUp) live.shieldAge = 0;
      live.shieldUp = shieldWant;
      live.shieldAge = shieldWant ? live.shieldAge + dt : 9;
      {
        // Z-targeting (Brief 8): rank real targets (foes, bosses, people, signs, unopened chests) by distance,
        // line of sight and camera angle. Z/L toggles (sticky lock), Tab or touch "Next" cycles. No target in
        // view: a "focus" lock squares the camera behind the hero as before.
        const wantLock = consumeTarget();
        const wantNext = consumeTargetNext();
        const gather = (): TargetCand[] => {
          const out: TargetCand[] = [];
          const dead = useGame.getState().defeated[worldId] ?? [];
          for (const f of fieldActors(worldId).enemies) {
            if (dead.includes(f.id)) continue;
            const p = live.foeTrack[f.id] ?? { x: f.x, z: f.z };
            out.push({ id: f.id, kind: /boss|king|queen|lord|giant/i.test(f.kind) ? "boss" : "foe", x: p.x, z: p.z });
          }
          // Run 177 COMPENDIUM: field foes (compendium/CompendiumFoes.tsx) register as "cf-*" while active.
          for (const id in live.foeTrack) {
            if (!id.startsWith("cf-")) continue;
            const p = live.foeTrack[id]!;
            if (Math.hypot(p.x - live.x, p.z - live.z) < 26) out.push({ id, kind: "foe", x: p.x, z: p.z });
          }
          for (const n of npcsIn(worldId)) {
            const p = live.npcPos[n.id] ?? { x: n.x, z: n.z };
            const k = n.kind === "sign" || n.kind === "note" || n.kind === "stone" ? "sign" : n.kind === "well" ? null : "npc";
            if (k) out.push({ id: n.id, kind: k, x: p.x, z: p.z });
          }
          for (const ch of spec.chests) {
            if (chestAlreadyLooted(worldId, ch) || rt.opened.has(ch.id)) continue;
            out.push({ id: ch.id, kind: "chest", x: ch.x, z: ch.z });
          }
          return out;
        };
        const clear = (x: number, z: number) => Boolean(live.house) || !solidWallBetween(live.x, live.z, x, z, worldId);
        const view = live.yaw + (live.lock ? 0 : orbit.current);
        if (wantLock && live.lock) {
          live.lock = null;
          lockLos.current = 0;
          sfx.select();
        } else if (wantLock || (wantNext && live.lock)) {
          const ranked = rankTargets(gather(), live.x, live.z, view, clear);
          let pick: TargetCand | null = wantNext && live.lock ? nextTarget(ranked, live.lock.id, live.x, live.z, view) : ranked[0] ?? null;
          if (wantNext && !pick) pick = null;
          if (pick) {
            live.lock = { id: pick.id, kind: pick.kind, x: pick.x, z: pick.z };
            live.lockT = 0;
            lockLos.current = 0;
            sfx.select();
          } else if (wantLock) {
            // Run 423 LOCK_NONE (Payton: pressing L with nothing around to lock onto made him "moonwalk": he could only
            // go straight or pure left/right). No valid target: no lock and no strafe. Just swing the camera back
            // behind the hero, as a quick recentre.
            orbit.current = 0;
          }
        }
      }
      if (live.lock) {
        // NUM-54 LOCK_RT: smoothed velocity of the locked target (for auto-aim accuracy).
        {
          const pv = lockPrev.current;
          if (pv && pv.id === live.lock.id && dt > 1e-4) {
            const vx = (live.lock.x - pv.x) / dt;
            const vz = (live.lock.z - pv.z) / dt;
            if (Math.hypot(vx, vz) < 40) {
              const k = Math.min(1, dt * 8);
              lockVel.current.x += (vx - lockVel.current.x) * k;
              lockVel.current.z += (vz - lockVel.current.z) * k;
            }
          } else {
            lockVel.current.x = 0;
            lockVel.current.z = 0;
          }
          lockPrev.current = { id: live.lock.id, x: live.lock.x, z: live.lock.z };
        }
        live.lockT += dt;
        if (live.lock.kind === "focus") {
          // Run 423 LOCK_NONE: no-target focus locks are never created any more; clear any leftover.
          live.lock = null;
        } else {
          const ch = live.lock.kind === "chest" ? spec.chests.find((c) => c.id === live.lock!.id) : null;
          const p = ch ?? live.foeTrack[live.lock.id] ?? live.npcPos[live.lock.id] ?? live.lock;
          live.lock.x = p.x;
          live.lock.z = p.z;
          const dx = p.x - live.x;
          const dz = p.z - live.z;
          const brk = TARGET_BREAK[live.lock.kind as TargetKind] ?? 22;
          const blind = !live.house && solidWallBetween(live.x, live.z, p.x, p.z, worldId);
          lockLos.current = blind ? lockLos.current + dt : 0;
          const isFoeLock = live.lock.kind === "foe" || live.lock.kind === "boss";
          const defeatedNow = isFoeLock && (useGame.getState().defeated[worldId] ?? []).includes(live.lock.id);
          // Run 423 LOCK_NONE: a defeated foe drops the lock (strikeFoe clears it too; this covers other death paths).
          const gone = (ch && (rt.opened.has(ch.id) || chestAlreadyLooted(worldId, ch))) || (live.lock.id.startsWith("cf-") && !live.foeTrack[live.lock.id]) || defeatedNow;
          if (Math.hypot(dx, dz) > brk || lockLos.current > 1.2 || gone) live.lock = null;
          else if (!live.hop && !bowRoot) {
            // Turn to face the target smoothly (a snap read as a pop on lock-in).
            const want = Math.atan2(-dx, -dz);
            let d = want - live.yaw;
            while (d > Math.PI) d -= Math.PI * 2;
            while (d < -Math.PI) d += Math.PI * 2;
            live.yaw += d * Math.min(1, dt * (live.lockT < 0.3 ? 12 : 20));
          }
        }
      }
      let drive = throttle;
      let wishX = 0;
      let wishZ = 0;
      let wish = 0;
      if (!live.lock) {
        const view = live.yaw + orbit.current;
        const fxv = -Math.sin(view);
        const fzv = -Math.cos(view);
        wishX = fxv * throttle - Math.cos(view) * steer;
        wishZ = fzv * throttle + Math.sin(view) * steer;
        wish = Math.min(1, Math.hypot(wishX, wishZ));
        drive = wish;
      } else if (drive < 0) drive *= 0.42;
      // Run 150 SHIELD_KNEEL (OoT): shield up on foot = kneel behind it. No walking or turning; up/down on the
      // stick only tilts the shield (up = raised to the sky, down = low to the ground).
      // Run 158 b35: on Sled Hill, raising the shield while already running keeps him running with it out (to jump onto it).
      const sledRun = (live.sled?.free || onSledHill()) && Math.abs(live.speed) > 1.2 && Math.abs(wish) > 0.3;
      live.shieldKneel = Boolean(live.shieldUp && live.hasShield && live.grounded && !live.mounted && !live.swim && !live.climbing && !sledRun);
      if (live.shieldKneel) {
        live.shieldTilt += (Math.max(-1, Math.min(1, throttle)) - live.shieldTilt) * Math.min(1, dt * 8);
        drive = 0;
        wish = 0;
        wishX = 0;
        wishZ = 0;
      } else live.shieldTilt *= Math.max(0, 1 - dt * 8);
      const lakeWade = worldId === "lake" && !live.house && !live.mounted && lakeWadeAt(live.x, live.z);
      live.wade += ((lakeWade ? 1 : 0) - live.wade) * (1 - Math.exp(-dt * 5));
      const wading = (worldId === "meadow" && !live.house && standingInWater(live.x, live.z)) || lakeWade;
      const ice = onIce();
      if (wading && !live.mounted && !live.swim && wish > 0.3) {
        live.wadePush = isWadePush();
        if (!wadeHinted) {
          wadeHinted = true;
          // Run 21: a quiet whisper-slot hint, not a centre banner (hints are drawn since run 20).
          live.hint = isPad() ? "The water drags at your legs. Push the stick all the way to wade through." : "The water drags at your legs. Hold Shift to push through.";
        }
      } else live.wadePush = false;
      if (wading || live.swim) live.wetT = Math.max(live.wetT, live.swim ? 1.4 : 0.7);
      else live.wetT = Math.max(0, live.wetT - dt * 2.2);
      const guard = live.shieldKneel ? 0 : live.shieldUp && live.hasShield ? (live.shieldAge < 0.34 ? 0.86 : 0.7) : 1;
      const sneaking = live.crouch && !live.mounted;
      const glide = (live.gliding ? GLIDE_SPEED_MUL : 1) * (live.henGlide ? HEN_GLIDE_SPEED_RATIO : 1); // Run 340: the kite is fast now (was a slow 0.55); Run 555: a chicken glide is a bit slower
      const stickPush = Math.min(1, Math.abs(drive));
      // Run 158 PACE (Payton: "always going too fast"): about 30% slower on foot, OoT-like. Was walk 6.4 / run 16.5.
      // NUM-85 WALK_SLOWER (Kal t1453u: "Make it a little slower ... ur walking"): the on-foot walk (gentle stick
      // tilt, below 0.45) is about 17% slower, 4.6 -> 3.8 m/s. Sneaking and ridden mounts keep their pace.
      const walkCap = sneaking ? 2.6 : live.mounted ? 4.6 : HERO_WALK_CAP;
      const chargeCrawl = live.charging && !live.mounted; // Run 150: sword held back = a very slow walk
      const runCap = (live.mounted ? (live.rideKind === "bike" ? BIKE_BURST : 20) : 8.2 * runScale(live.blade, live.holding)) /* NUM-132: run 10.0 -> 8.2 m/s (~18% slower) */ * (live.cheatFast ? 3.4 : 1) * glide;
      let speedMag = 0;
      if (stickPush > 0.1) {
        if (stickPush < 0.45) speedMag = walkCap * ((stickPush - 0.1) / 0.35);
        else speedMag = walkCap + (runCap - walkCap) * Math.min(1, (stickPush - 0.45) / 0.55);
      }
      if (chargeCrawl) speedMag = Math.min(speedMag, 1.4);
      // NUM-113: Hurricane Spin lets you steer/glide wildly while spinning; dizzy recovery wobbles slower.
      if (live.spinning && live.spinHurricane && !live.mounted) {
        speedMag = Math.min(Math.max(speedMag, 1.6), 5.6);
      } else if (live.dizzyT > 0 && !live.mounted && !live.spinning) {
        speedMag *= 0.45;
      }
      // Run 455 SWING_SLOW (Payton t1379u): swinging the sword while running slows him to a standing swing (just the
      // small step into the cut); normal speed comes back once the swing ends.
      const swingSlow = (spearFlurry.phase === "flurry" || spearFlurry.phase === "breath" || (live.swinging && live.holding === "sword")) && !live.mounted && !live.swim;
      if (swingSlow) {
        speedMag = 0;
        swingRamp.current = -1; // swinging: arm the ramp for when the swing ends
      } else if (swingRamp.current === -1) {
        swingRamp.current = 0; // swing just ended: start the ~1 s ramp back up
      }
      if (!swingSlow && swingRamp.current >= 0) {
        // Run 455b (Payton t1381u): after the swing he speeds up slowly, over about 1 s, not all at once.
        swingRamp.current += dt;
        const k = Math.min(1, swingRamp.current / SWING_RAMP_S);
        speedMag *= k * k * (3 - 2 * k);
        if (k >= 1) swingRamp.current = -2;
      }
      if ((live.potionFastUntil ?? 0) > performance.now()) speedMag *= 1.45;
      // Run 416 ALIVE_FOLK: the home-cooked meal's quick feet (counts play seconds, so a pause keeps it).
      if ((live.mealFastLeft ?? 0) > 0) {
        live.mealFastLeft = tickFast(live.mealFastLeft, dt);
        speedMag *= MEAL.mul;
      }
      // Run 294 STAMINA + SPRINT (Payton): hold LB / Shift (or the iPad Sprint toggle) to sprint; it drains the
      // stamina wheel. Empty = winded: a slow plod until the wheel has filled back up.
      {
        const wantSprint =
          !freeze && isSprintHeld() && !live.mounted && !live.bigDaddy && !live.swim && !sneaking && !chargeCrawl && !live.shieldUp && !wading && !live.climbing && !live.balloonRide && !live.lock && !live.gliding && stickPush > 0.45;
        const stamMul = tickHeroStamina(dt, wantSprint, !live.mounted && stickPush > 0.1 && Math.abs(live.speed) > 1);
        if (!live.mounted) {
          if (live.winded) speedMag = Math.min(speedMag, walkCap * 0.9);
          else speedMag *= stamMul;
        }
      }
      const want = (drive < 0 ? -0.62 : 1) * speedMag * (live.balloonRide || live.raft >= 0 ? 0 : 1) * (wading ? wadeDrag(lakeWade, live.footPhase) : ice ? 0.82 : 1) * (live.swim && !live.mounted ? 0.42 * swimSpeedMul(hasFlippers(useGame.getState().quests)) : 1) * guard; // swimming ran at full sprint speed
      // smoother on foot (was 62 stop / 82 go: near-instant); exp(-dt*k) keeps it frame-rate independent
      // Run 419 JUMP_FEEL: in the air he keeps his momentum (no dead stop on stick release) and steers a bit softer.
      const airborne = !live.grounded && !live.mounted && !live.swim && !live.climbing;
      const accel = ice ? 8 : wading ? 18 : airborne ? 15 : Math.abs(drive) < 0.04 ? 30 : 22;
      if (live.mounted && live.rideKind === "bike") {
        live.speed = bikeSpeedStep(live.speed, drive * (wading ? 0.7 : 1), dt, !freeze && (consumeSlide() || (isSlideHeld() && !slideWasHeld)), !freeze && isBrakeHeld(), !freeze && consumeWheelie());
        slideWasHeld = isSlideHeld();
        live.horseGallop = Math.abs(live.speed) > 28;
        live.horseBrake = !freeze && isBrakeHeld();
      } else if (live.mounted) {
        const r = horseSpeedStep(live.speed, drive * (wading ? 0.7 : 1), dt, !freeze && (consumeSlide() || (isSlideHeld() && !slideWasHeld)), !freeze && isBrakeHeld(), useGame.getState().horseFeed ?? 0, live);
        live.speed = r.speed;
        if (r.msg) live.hint = r.msg;
        slideWasHeld = isSlideHeld();
        // Run 148 HORSE_REAR (Payton): double-tap Brake (iPad button, or X / Ctrl) to rear up and neigh.
        const brakeNow = !freeze && isBrakeHeld();
        if (brakeNow && !brakeWasHeld) {
          if (live.playT - brakeTapAt < 0.38 && live.horseRear < 0.3 && Math.abs(live.speed) < 6) {
            live.horseRear = 1;
            sfx.neigh();
            brakeTapAt = -9;
          } else brakeTapAt = live.playT;
        }
        brakeWasHeld = brakeNow;
        if (live.horseRear > 0.3) live.speed *= Math.exp(-dt * 6);
        // Run 148 HORSE_SOUND: breathing that follows the effort (a huff per gallop stride, softer at a trot) and
        // the odd snort standing still.
        horseBreathT -= dt;
        const hs = Math.abs(live.speed);
        if (horseBreathT <= 0) {
          if (hs > 11) {
            sfx.horseBreath(1);
            horseBreathT = 0.42;
          } else if (hs > 4.2) {
            sfx.horseBreath(0.55);
            horseBreathT = 0.9;
          } else {
            if (Math.random() < 0.5) sfx.snort();
            else sfx.horseBreath(0.3);
            horseBreathT = 5 + Math.random() * 7;
          }
        }
      } else live.speed += (want - live.speed) * (1 - Math.exp(-dt * accel));
      if (Math.abs(drive) < 0.04 && !live.mounted) {
        live.speed *= Math.max(0, 1 - dt * (ice ? 0.7 : airborne ? 3.5 : 28));
        if (Math.abs(live.speed) < 0.12) live.speed = 0;
      }
      live.sprinting = Math.abs(live.speed) > 9;
      let fx = -Math.sin(live.yaw);
      let fz = -Math.cos(live.yaw);
      let nx: number;
      let nz: number;
      if (!live.lock || live.hop) live.strafe = 0;
      if (live.dashCast) {
        const p = dashPath(live.dashCast, live.dashCast.t);
        live.yaw = live.dashCast.yaw;
        live.speed = 0;
        nx = p.x;
        nz = p.z;
      } else if (live.sparkCast) {
        const p = sparkPath(live.sparkCast, live.sparkCast.t);
        live.yaw = live.sparkCast.yaw;
        live.speed = 0;
        nx = p.x;
        nz = p.z;
      } else if (live.hop) {
        live.hop.t += dt;
        // Run 177 BACKFLIP_REAL: the backflip crouches on the spot first, then pushes off.
        const crouching = Boolean(live.hop.pre && !live.hop.up);
        if (crouching && live.hop.t >= live.hop.pre!) {
          live.hop.up = true;
          vy.current = FLIP_VY;
          live.grounded = false;
          coyote.current = 0;
          live.jumpStretch = 1;
          sfx.jump();
          heroVoice("jump"); // Run 454 HERO_VOICE
        }
        nx = crouching && !live.hop.up ? live.x : live.x + live.hop.vx * dt;
        nz = crouching && !live.hop.up ? live.z : live.z + live.hop.vz * dt;
      } else if (live.lock) {
        const rx = Math.cos(live.yaw);
        const rz = -Math.sin(live.yaw);
        // steer is +1 for A/left (see moveAxes); rx points to the hero's right, so left strafe is -steer.
        const lat = -steer * 8 * 0.78;
        // Forward and strafe used to add up (16.5 + 6.2 m/s diagonally); cap the sum at the larger of the two.
        let vxL = fx * live.speed + rx * lat;
        let vzL = fz * live.speed + rz * lat;
        const capL = Math.max(Math.abs(live.speed), Math.abs(lat));
        const magL = Math.hypot(vxL, vzL);
        if (magL > capL && magL > 1e-6) {
          vxL *= capL / magL;
          vzL *= capL / magL;
        }
        nx = live.x + vxL * dt;
        nz = live.z + vzL * dt;
        live.strafe = vxL * rx + vzL * rz;
      } else if (wish > 0.08) {
        const view = live.yaw + orbit.current;
        const inv = Math.hypot(wishX, wishZ) || 1;
        fx = wishX / inv;
        fz = wishZ / inv;
        const wantYaw = Math.atan2(-fx, -fz);
        let diff = wantYaw - live.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        live.yaw += diff * Math.min(1, dt * 16); // Run 176 OOT_FEEL: slightly snappier face-turn (was 14)
        orbit.current = view - live.yaw;
        nx = live.x + fx * live.speed * dt;
        nz = live.z + fz * live.speed * dt;
      } else {
        nx = live.x + fx * live.speed * dt;
        nz = live.z + fz * live.speed * dt;
      }
      // The horse doesn't take the terrace stairs: she halts at the foot (nose ~1.1 m ahead) and says so once.
      // Same for a steep rise ahead (the old rule in actors threw you off mid-gallop): she halts, you stay up.
      // Run 148 HORSE_HALT (Payton): she reads the ground several metres ahead and slows to a halt OoT-style instead
      // of stopping dead at the nose; deep water (the pond, the moat) is refused too. Coming in fast she rears.
      // Run 323 BIKE_HILLS: the horse still halts on a fixed 0.8 m rise (gentle hills). The sportbike
      // uses a grade cap so it can climb those hills and steeper fun slopes, and still stops at cliffs.
      const horseBlock = (px: number, pz: number, bx: number, bz: number): "rise" | "creek" | "stairs" | "deep" | null => {
        const rise = heightAt(px, pz) - heightAt(bx, bz);
        const run = Math.hypot(px - bx, pz - bz);
        const steepAhead = live.rideKind === "bike" ? bikeHillBlocked(rise, run) : rise > 0.8;
        if (steepAhead) return "rise";
        if (worldId !== "meadow" || live.house) return null;
        if (rise < -0.8 && standingInWater(px, pz)) return "creek";
        if (onTerraceStairs(px, pz, 0.1) && !onTerraceStairs(live.x, live.z, 0.2)) return "stairs";
        if ((pondWetU(px, pz) > 0.4 || (moatRing(px, pz) > 0.42 && !onDrawbridge(px, pz))) && !(pondWetU(live.x, live.z) > 0.4)) return "deep";
        // NUM-172: horses and bikes stop before the deep gorge river, as they do at the pond. Fords and the raised slab stay open.
        if (!live.dungeon && gorgeSwimY(px, pz) != null && gorgeSwimY(live.x, live.z) == null &&
            !(onGorgeSlab(px, pz) && Boolean(useGame.getState().quests?.canyonSlab))) return "deep";
        return null;
      };
      let horseWhy: ReturnType<typeof horseBlock> = null;
      const horseApproach = horseApproachRef.current;
      if (live.mounted && live.speed > 0) {
        let seen = false;
        let prevX = live.x, prevZ = live.z;
        for (const d of [1.15, 2.3, 3.45, 4.6, 6, 7.5, 9.5, 12]) {
          const px = nx + fx * d, pz = nz + fz * d;
          const why = horseBlock(px, pz, prevX, prevZ);
          prevX = px;
          prevZ = pz;
          if (!why) continue;
          // Room to stop: full stop with the nose at 1.15 m; a gentle ~6 m/s^2 brake before that.
          const room = Math.max(0, d - 1.15);
          const vmax = Math.sqrt(2 * 6 * room);
          if (horseApproach.v < 0) horseApproach.v = live.speed;
          if (live.speed > vmax) live.speed = vmax;
          if (d <= 1.15) horseWhy = why;
          seen = true;
          break;
        }
        if (!seen) horseApproach.v = -1;
      }
      if (live.mounted && horseWhy) {
        nx = live.x;
        nz = live.z;
        const onBikeRide = live.rideKind === "bike";
        // Came in at a gallop: she pulls up hard at the edge, rears and neighs. The bike just stops.
        if (!onBikeRide && (live.speed > 5 || horseApproach.v > 10.5) && live.horseRear < 0.3) live.horseRear = 1;
        horseApproach.v = -1;
        live.speed = 0;
        if (live.playT - horseSayAt.current > 4) {
          horseSayAt.current = live.playT;
          live.hint =
            horseWhy === "creek"
              ? onBikeRide
                ? "Too steep a bank for the bike. Find a bridge or a gentle ford."
                : "Too steep a bank for her. Find a bridge or a gentle ford."
              : horseWhy === "rise"
                ? onBikeRide
                  ? "Too steep for the bike. Hop off here."
                  : "Too steep for the horse. Hop off here."
                : horseWhy === "deep"
                  ? onBikeRide
                    ? "Too deep for the bike. Find a ford or hop off."
                    : "Too deep for her. Find a ford or hop off."
                  : onBikeRide
                    ? "The bike won't take stairs. Hop off here."
                    : "The horse won't take stairs. Hop off here.";
          if (!onBikeRide) sfx.neigh();
        }
      }
      const push = nearestBlock(rt, live.x, live.z, 1.85);
      let skip: string | null = null;
      // Brief 8 push/pull: moving away drags a stone only while F/E is held (a grab).
      // Run 32 (Zelda push): pushing needs A held while squarely facing one face of the block; the stone moves in
      // 0.5 m steps along that axis with a 0.35 s pause between, aligned to its start grid. Release, a wall, a
      // shut door or the wrong face stop it. Walking into a stone without A just leans on it.
      const mvx = nx - live.x, mvz = nz - live.z;
      const towards = push ? mvx * (push.x - live.x) + mvz * (push.z - live.z) > 0 : false;
      const grab = Boolean(push) && isTalkHeld() && !live.mounted;
      const st = pushStep.current;
      if (st && (!push || st.id !== push.id)) {
        // Run 408: lost the stone mid-step (knocked back, warped): settle it on this step's grid point instead of
        // leaving it off-grid where it stopped.
        const b = rt.blocks.find((q) => q.id === st.id);
        if (b) {
          const k = st.done > 0.25 ? 0.5 : 0;
          b.x = st.sx + st.ux * k;
          b.z = st.sz + st.uz * k;
        }
        pushStep.current = null;
        live.pushU = 0;
      }
      let face: { ux: number; uz: number } | null = null;
      if (push) {
        const bx = push.x - live.x, bz = push.z - live.z;
        const ux = Math.abs(bx) > Math.abs(bz) ? Math.sign(bx) : 0;
        const uz = ux ? 0 : Math.sign(bz);
        const off = ux ? Math.abs(bz) : Math.abs(bx);
        const look = -Math.sin(live.yaw) * ux - Math.cos(live.yaw) * uz;
        const side = ux > 0 ? "w" : ux < 0 ? "e" : uz > 0 ? "n" : "s";
        if (look > 0.82 && off < 0.9 && (!push.faces || push.faces.includes(side))) face = { ux, uz };
      }
      live.nearPushFace = Boolean(face) && !live.mounted;
      const wasBraced = live.pushBrace;
      live.pushBrace = Boolean(push && grab && face && (towards || pushStep.current));
      // Run 108: the first step started on the very frame he braced, with his hands still 84 cm off the stone. Brace
      // first: a 0.22 s set, and no step until his palms are on its face (within 8 cm of arm's reach).
      if (live.pushBrace && !wasBraced) pushPauseUntil.current = Math.max(pushPauseUntil.current, live.playT + 0.22);
      const palmsOn = Boolean(push && face && Math.abs((face.ux ? (push.x - live.x) * face.ux : (push.z - live.z) * face.uz) - PUSH_REACH) < 0.08);
      live.pulling = Boolean(push && grab && !towards && !pushStep.current && Math.abs(live.speed) > 0.6);
      // Run 32: the sword goes to the back sheath while braced (actors hides it), with the matching sounds.
      // Run 110: a grab-pull stows it too but was silent; the stow now holds while F stays held at the stone, so a
      // pull pausing between steps doesn't draw and sheathe again.
      const stow = live.pushBrace || live.pulling || (gripStow.current && grab);
      if (stow !== gripStow.current && live.holding === "sword" && useGame.getState().hasSword) {
        if (stow) sfx.swordSheath();
        else sfx.swordDraw();
      }
      gripStow.current = stow;
      live.gripStow = Boolean(stow);
      if (push && !grab && towards && Math.abs(live.speed) > 0.6 && live.playT - pullHintAt.current > 20) {
        pullHintAt.current = live.playT;
        live.hint = "Hold F to push or pull the stone.";
      }
      const cur = pushStep.current;
      if (push && cur && !grab) {
        // Released mid-step: settle on the nearest grid point of this step.
        const k = cur.done > 0.25 ? 0.5 : 0;
        push.x = cur.sx + cur.ux * k;
        push.z = cur.sz + cur.uz * k;
        pushStep.current = null;
        live.pushU = 0;
      } else if (push && (cur || (live.pushBrace && towards && palmsOn && live.playT >= pushPauseUntil.current))) {
        const s0 = cur ?? { id: push.id, ux: face!.ux, uz: face!.uz, sx: push.x, sz: push.z, done: 0 };
        if (!cur) pushStep.current = s0;
        const ox = push.x, oz = push.z;
        // Run 108: a heave, not a conveyor: slow start, surge mid-step, eases into the stop (same ~0.32 s a step).
        const d = Math.min(0.5 - s0.done, dt * 1.38 * (0.55 + 0.9 * Math.sin(Math.PI * Math.min(1, s0.done / 0.5))));
        shoveBlock(push, s0.ux, s0.uz, d, isDungeon(worldId));
        let blocked = false;
        if (isDungeon(worldId)) {
          const c = clampDungeon(push.x, push.z, worldId);
          if (Math.abs(c.x - push.x) + Math.abs(c.z - push.z) > 1e-4) blocked = true;
          if (collideDoors(rt, PUZZLES[worldId], push.x, push.z)) blocked = true;
        }
        // Wall test ahead of the stone's leading face.
        const lx = push.x + s0.ux * 1.02, lz = push.z + s0.uz * 1.02;
        const w = stepSolids(push.x, push.z, lx, lz, worldId, rt, push.id);
        if (Math.hypot(w.x - lx, w.z - lz) > 0.05) blocked = true;
        if (blocked) {
          push.x = s0.sx;
          push.z = s0.sz;
          pushStep.current = null;
          pushPauseUntil.current = live.playT + 0.6;
          live.pushU = 0;
          sfx.thud();
          if (live.playT - pullHintAt.current > 6) {
            pullHintAt.current = live.playT;
            live.hint = "It won't budge that way.";
          }
        } else {
          // Run 108: scrape once the step really moves (a stone against a wall played scrape + thud every 0.6 s).
          if (s0.done === 0) sfx.scrape(/wood|crate|log/i.test(push.id) ? "wood" : "stone");
          s0.done += d;
          live.pushU = s0.done / 0.5;
          if (s0.done >= 0.5 - 1e-4) {
            push.x = s0.sx + s0.ux * 0.5;
            push.z = s0.sz + s0.uz * 0.5;
            pushStep.current = null;
            pushPauseUntil.current = live.playT + 0.35;
            live.pushU = 0;
            live.pushSteps++;
            if (PUZZLES[worldId].plates.some((p) => Math.hypot(p.x - push.x, p.z - push.z) < 1.15)) sfx.thud();
          }
        }
        nx = live.x + (push.x - ox);
        nz = live.z + (push.z - oz);
        live.speed = Math.sign(live.speed) * Math.min(Math.abs(live.speed), 1.55);
        live.pushing = true;
        skip = push.id;
      } else if (push && live.pulling) {
        // Grab-pull (unchanged): the hero drags the stone back at pull speed, keeping contact.
        const ox = push.x, oz = push.z;
        {
          const ml = Math.hypot(mvx, mvz) || 1;
          shoveBlock(push, mvx / ml, mvz / ml, dt * 2.4, isDungeon(worldId));
        }
        if (isDungeon(worldId)) {
          const c = clampDungeon(push.x, push.z, worldId);
          push.x = c.x;
          push.z = c.z;
          if (collideDoors(rt, PUZZLES[worldId], push.x, push.z)) {
            push.x = ox;
            push.z = oz;
          }
        }
        nx = live.x + (push.x - ox);
        nz = live.z + (push.z - oz);
        live.speed = Math.sign(live.speed) * Math.min(Math.abs(live.speed), 2.4);
        live.pushing = true;
        skip = push.id;
      } else {
        live.pushing = false;
        // Braced in the pause between steps: hold still against the stone.
        if (live.pushBrace) {
          nx = live.x;
          nz = live.z;
        }
      }
      // Run 59: braced, the hero stands at arm's reach from the stone (hands flat on its face). At the 0.95 m
      // collision radius the brace pose's palms sank ~0.37 m into the stone. Only the distance along the pushed
      // axis changes (eased, so taking hold is a small step back); the steps, pauses and stone motion don't.
      if (push && live.pushBrace && face && !live.mounted) {
        const k = 1 - Math.exp(-dt * 14);
        if (face.ux) nx += (push.x - face.ux * PUSH_REACH - nx) * k;
        else nz += (push.z - face.uz * PUSH_REACH - nz) * k;
        skip = push.id;
      }
      const hit = stepSolids(live.x, live.z, nx, nz, worldId, rt, skip);
      if (worldId === "meadow" && !live.house) {
        // Run 154 HORSE_JUMPS: course fences block unless cleared in the air (horse body pad when riding).
        const hb = hurdleBlock(live.x, live.z, hit.x, hit.z, live.y - sampleH(live.x, live.z), live.mounted ? 1.05 : 0.35, live.mounted && live.horseAuto && !live.grounded);
        hit.x = hb.x;
        hit.z = hb.z;
      }
      if (live.mounted) {
        // The rider is a point but the horse is ~2.2 m long: push the pair back by whatever the nose
        // (1.05 m ahead) and rump (0.95 m behind) would sink into a house, fence or wall.
        const hx = -Math.sin(live.yaw);
        const hz = -Math.cos(live.yaw);
        // Swept, not sampled at the end: a thin fence (0.42 m reach) let the nose start the frame clear on the
        // far side once the rider stopped 0.42 m short, so the horse's head stuck 0.6 m through every fence.
        for (const off of [1.05, -0.95]) {
          const ax = live.x + hx * off;
          const az = live.z + hz * off;
          const bx = hit.x + hx * off;
          const bz = hit.z + hz * off;
          const c = stepSolids(ax, az, bx, bz, worldId, rt, skip);
          hit.x += c.x - bx;
          hit.z += c.z - bz;
        }
      }
      const step = Math.hypot(hit.x - live.x, hit.z - live.z);
      const rise = sampleH(hit.x, hit.z) - sampleH(live.x, live.z);
      const steepGrade = live.mounted && live.rideKind === "bike" ? 1.45 : live.mounted ? 1.2 : WALK_GRADE;
      // Run 514 NUM-82 (Kal): a hill too steep to walk up (over ~43 deg) starts a climb. Read the ground ~0.8 m ahead
      // along the way he wants to go, before collision: one frame's step is ~0.1 m, so the old "rise > 0.45 m in this
      // step" almost never fired, and a cliff collider that stopped him hid the rise. Ridden mounts keep the old rule.
      const steep =
        worldId === "meadow" &&
        onSurface() &&
        !live.climbing &&
        !live.house &&
        (live.mounted
          ? rise > 0.45 && step > 0.001 && rise / step > steepGrade
          : steepAhead(sampleH, live.x, live.z, nx - live.x, nz - live.z, steepGrade));
      // Run 419 CLIMB_ANYTHING: keep pushing into a face too steep to walk and he grabs on and climbs it.
      if (steep && !live.mounted && !freeze && (live.grounded || (!live.gliding && vy.current < 1.5)) && !live.swim && !live.hop && !live.sled && maybeStartCliff(dt, steep, stickPush)) vy.current = 0;
      else if (!steep) maybeStartCliff(dt, false, 0);
      // Run 437 CLIMB_SOLIDS: keep pushing into any solid (house, rock, trunk, fence, prop) and he grabs on and climbs it.
      {
        const wx = nx - live.x;
        const wz = nz - live.z;
        const wl = Math.hypot(wx, wz);
        const can = worldId === "meadow" && !steep && !live.mounted && !freeze && live.grounded && !live.swim && !live.hop && !live.sled && !live.house && !live.climbing && wl > 0.01;
        let blocked = false;
        if (can && step < wl * 0.3) {
          const free = collideWorld(nx, nz, worldId, rt, null, false); // people do not count: nobody is climbed
          blocked = Math.hypot(free.x - nx, free.z - nz) > 0.05;
        }
        if (maybeStartSolid(dt, blocked, stickPush, wx / (wl || 1), wz / (wl || 1))) vy.current = 0;
      }
      const preX = live.x;
      const preZ = live.z;
      // Run 73: a bank collider that snaps to a fixed line (the vale creek) threw the horse 1.5 m back each time her
      // nose touched it, so she bounced at the bank at a gallop. Ridden, a move that would end behind where she
      // started just holds her there.
      const wantX = nx - preX;
      const wantZ = nz - preZ;
      const heldBack = live.mounted && (hit.x - preX) * wantX + (hit.z - preZ) * wantZ < -0.05 * Math.hypot(wantX, wantZ);
      if (heldBack) {
        hit.x = preX;
        hit.z = preZ;
      }
      if (!steep) {
        live.x = hit.x;
        live.z = hit.z;
      }
      // Run 73: a ridden horse blocked by a wall, fence or house used to keep her full speed (and gallop cycle)
      // while going nowhere. Nearly head-on (under 30% of the move gets through) her speed now drops to what she
      // actually covers, down to a stop. Run 75: only then. Scaling every partial slide compounded frame on frame,
      // so a 45 degree slide along a wall crawled at 2 m/s; a glancing slide keeps her pace.
      if (live.mounted && live.speed > 0.5 && dt > 0) {
        const wanted = Math.hypot(nx - preX, nz - preZ);
        const got = steep || heldBack ? 0 : step;
        if (wanted > 1e-4 && got < wanted * 0.3) {
          live.speed += (Math.min(live.speed, (got / dt) * 1.1) - live.speed) * Math.min(1, dt * 12);
          if (live.speed < 1.2) live.speed = 0;
        }
      }
      live.vx = live.speed;
      if (hut?.kind === "inn" && live.house === "inn" && !live.innInRoom) {
        const land = innStairArrive(hut, live.x, live.z);
        if (land) {
          live.innFloor = land.floor;
          live.x = land.x;
          live.z = land.z;
          live.yaw = land.yaw;
          live.speed = 0;
          live.vx = 0;
        }
        const four = (useGame.getState().quests?.["inn-four"] ?? 0) >= 1;
        if (!four && live.innFloor === 2 && !live.talking) {
          const dx = hut.x + 2.05;
          const dz = hut.z - 6.35;
          const nearDoor = live.slash && Math.hypot(live.slash.x - dx, live.slash.z - dz) < 1.8;
          if (nearDoor) {
            if (!innKnockLatch.current) {
              innKnockLatch.current = true;
              innKnocks.current += 1;
              innKnockIdle.current = 0;
              sfx.select();
              const n = innKnocks.current;
              live.listen = n > 6 ? "Too many. The door stays shut." : `${n}.`;
              if (n > 6) innKnocks.current = 0;
            }
          } else innKnockLatch.current = false;
          if (innKnocks.current > 0) {
            innKnockIdle.current += dt;
            if (innKnockIdle.current > 1.15) {
              const n = innKnocks.current;
              innKnocks.current = 0;
              innKnockIdle.current = 0;
              if (n === 4) {
                useGame.getState().setQuest("inn-four", 1);
                payOnce("WorldCanvas#1", 12);
                sfx.ok();
                live.listen = "Room 4 cracks open. Twelve coins, and the snoring stops.";
              } else {
                sfx.miss();
                live.listen = "Not four. The desk skips that door. He snores the missing count.";
              }
            }
          }
        }
        const clockDone = (useGame.getState().quests?.["lark-hour"] ?? 0) >= 1;
        if (!clockDone && live.innFloor === 0 && !live.talking) {
          const nearClock = Math.hypot(live.x - hut.x, live.z - (hut.z - 6.6)) < 2.3;
          if (nearClock && !live.listen) live.hint = "The inn clock. Swing once for each hour.";
          const struck = live.slash && Math.hypot(live.slash.x - hut.x, live.slash.z - (hut.z - 7.1)) < 2.2;
          if (struck) {
            if (!innClockLatch.current) {
              innClockLatch.current = true;
              const cur = live.innClock < 0 ? Math.floor(gameClock().t) % 12 : live.innClock;
              live.innClock = (cur + 1) % 12;
              sfx.select();
              const show = live.innClock === 0 ? 12 : live.innClock;
              live.listen = `${show}.`;
              if (live.innClock === 4) {
                useGame.getState().setQuest("lark-hour", 1);
                payOnce("WorldCanvas#2", 8);
                sfx.ok();
                live.listen = "Four. The clock agrees with the door. Eight coins drop from the slot.";
              }
            }
          } else innClockLatch.current = false;
        }
      }

      }

      const wet = pondWetU(live.x, live.z);
      const inMoat = moatRing(live.x, live.z) > 0.42 && !onDrawbridge(live.x, live.z);
      const wasSwim = live.swim;
      // Brief 20 phase 9a: the Reed Crypt's pools are swimmable too.
      // (Down at the water only: a hero standing on a raft just over the surface is not swimming.)
      const poolSwim = worldId === "marsh" && live.dungeon && inMarshPool(live.x, live.z) && live.y < POOL_SURF - 0.15;
      // Run 249: in the deep woods lake he swims at the surface (mainPondSwimY), not along the bed.
      // Run 426 BIG_LAKES: the big meadow lakes swim at their surface the same way.
      const openMeadow = worldId === "meadow" && !live.dungeon && !live.house;
      // NUM-8 COAST (Run 535): the island sea swims at its surface the same way.
      // NUM-172: the gorge river south of Oakstead swims at its own surface too.
      const mainSwim = openMeadow ? mainPondSwimY(live.x, live.z) ?? bigLakeSwimY(live.x, live.z) ?? seaSwimY(live.x, live.z) ?? gorgeSwimY(live.x, live.z) : null;
      const inMainLake = openMeadow && (inMainPondBasin(live.x, live.z) || inBigLake(live.x, live.z) || inIslandSea(live.x, live.z) || inGorgeRiver(live.x, live.z));
      swimSurf.current = mainSwim;
      live.swim = ((inMainLake ? mainSwim != null : wet > 0.62) || inMoat || poolSwim) && !live.house && !live.mounted && live.raft < 0 &&
        // NUM-172: standing on the raised slab is dry, even over the deep middle.
        !(onGorgeSlab(live.x, live.z) && Boolean(useGame.getState().quests?.canyonSlab) && live.y > gorgeSlabDeckY() - 0.3); // NUM-8: on a raft is not swimming
      // NUM-163: past the world-edge waterfall rim there is nothing to swim in; he falls.
      if (ISLAND_ON && worldId === "meadow" && !live.house && edgeSD(live.x, live.z) > 0) live.swim = false;
      // Wading in off the bank used to switch to swimming silently (only a fall splashed). Splash and ring once
      // on the way in, with a cooldown so bobbing at the edge doesn't machine-gun it.
      swimSplashCd.current = Math.max(0, swimSplashCd.current - dt);
      if (live.swim && !wasSwim && swimSplashCd.current <= 0) {
        swimSplashCd.current = 0.9;
        sfx.splash();
        splashAt(live.x, live.z, live.y + 0.06, Math.abs(live.speed) > 6);
        if (live.ripples.length > 14) live.ripples.shift();
        live.ripples.push({ x: live.x, y: live.y + 0.07, z: live.z, t: 0 });
        live.swimEnterN = (live.swimEnterN ?? 0) + 1;
      }
      // Dive: hold F (the use key) while swimming to go under. Pose and camera follow live.diveU; the secrets
      // under the pond and dock key off live.under (nothing ever set it, so they were unreachable).
      // Run 556: surface-only swimming (no underwater diving).
      const wantDive = false && live.swim && !live.dungeon && isTalkHeld() && !live.talking && !freeze;
      if (wantDive && !live.under) {
        sfx.splash();
        if (live.ripples.length > 14) live.ripples.shift();
        live.ripples.push({ x: live.x, y: live.y + 0.07, z: live.z, t: 0 });
      }
      live.under = wantDive;
      live.diveU += ((wantDive ? 1 : 0) - live.diveU) * (1 - Math.exp(-dt * 5));
      if (!live.swim) live.diveU = 0;
      live.hopRecover = Math.max(0, live.hopRecover - dt);
      // Run 177 BACKFLIP_REAL: the landing clock; the right boot's own footstep a beat after the left's landing thud.
      if (live.flipLand >= 0) {
        const was = live.flipLand;
        live.flipLand += dt;
        if (!live.grounded || live.swim || live.mounted || live.climbing || live.hop) live.flipLand = -1;
        else {
          if (was < FLIP_RFOOT && live.flipLand >= FLIP_RFOOT && !freeze) {
            // NUM-166: the backflip's second footstep uses the ground under the boots, like walking steps.
            sfx.step(stepGroundAt(live.x, live.z, worldId, { indoor: Boolean(live.house), house: live.house, realm: live.realm, dungeon: live.dungeon }));
          }
          if (live.flipLand >= FLIP_LAND) live.flipLand = -1;
        }
      }
      // No air spam: a jump pressed mid-hop or in the landing recovery is dropped, not buffered to fire on landing.
      if (live.hop || live.hopRecover > 0) consumeJump();
      // Run 419 JUMP_FEEL: a press counts for JUMP_BUFFER s (so one pressed just before landing still jumps), but a
      // stale press from mid-air no longer fires a surprise jump long after landing.
      if (!freeze && peekJump() && live.playT - jumpPressT() > JUMP_BUFFER && !live.grounded && coyote.current <= 0 && !live.climbing && !live.zipping && !live.leap && !live.mounted && !live.swim && !live.balloonRide && live.pigRide <= 0 && live.raft < 0) consumeJump();
      if (live.hop && (live.hop.t > 1.6 || live.climbing || live.swim || live.mounted || live.house !== null && live.hop.t > 1.2)) live.hop = null;
      if (live.grounded) coyote.current = 0.14;
      else coyote.current = Math.max(0, coyote.current - dt);
      const canCrouch = live.grounded && live.raft < 0 && !live.mounted && !live.cheatFly && !live.balloonRide && !live.climbing && !live.zipping && !live.talking && !live.swim;
      // Crouch is intentional: jump held >= 0.2 s by wall clock (see jumpHeldFor). Each frame may add at most
      // the real time the button has been down, so a hitch frame before the press cannot count.
      // Run 152 (Payton): holding jump no longer crouches (it read as a bug). canCrouch kept for the sneak rules.
      if (false && isJumpHeld() && canCrouch) live.crouchHold = Math.min(0.4, live.crouchHold + dt, jumpHeldFor());
      else if (!isJumpHeld()) live.crouchHold = 0;
      else live.crouchHold = Math.max(0, live.crouchHold - dt);
      live.crouch = live.crouchHold > 0.2;
      // Run 430 A_DROP (Payton t1251u): A ALWAYS lets go. Wall / ladder / cliff climb, the ledge pull-up, the kite glide:
      // he drops (no hop, no push), and a short cooldown keeps him from grabbing the same thing again at once.
      if (!freeze && consumeDrop()) {
        if (live.climbing?.startsWith("wall:")) {
          dropWall();
          vy.current = 0;
        } else if (live.climbing) {
          // NUM-89 Run 552 STEEP_DROP (Kal): on a steep / sheer face, letting go pushes him clear of the wall so he
          // falls instead of standing on the vertical face.
          if (live.climbing === "cliff") {
            // NUM-89 STEEP_DROP: read the face before letting go, then push him clear of it.
            const c = cliffNow();
            const ux = live.solidWall?.ux ?? c?.ux ?? 0;
            const uz = live.solidWall?.uz ?? c?.uz ?? 0;
            const topY = live.y;
            live.x -= ux * DROP_PUSH;
            live.z -= uz * DROP_PUSH;
            live.cliffDrops = (live.cliffDrops ?? 0) + 1;
            fallTopRef.current = Math.max(fallTopRef.current, topY);
            climbFallRef.current = { active: true, topY, speed: 3.8, ux, uz };
          }
          if (live.climbing === "cliff") dropCliff(); // Run 487: also clears the solid/cliff state and live.solidWall
          live.climbing = null;
          live.climbH = 0;
          live.climbV = 0;
          live.climbCool = 0.75;
          vy.current = 0;
          live.grounded = false;
        }
        if (live.ledge) {
          live.ledge = null;
          vy.current = 0;
          live.grounded = false;
          live.climbCool = 0.5;
        }
        if (live.gliding) {
          kiteSpent.current = true;
          live.gliding = false;
          vy.current = Math.min(vy.current, 0);
        }
        live.speed = 0;
        sfx.select?.();
      }
      updateSledCombo();
      if (consumeSledCombo() && !freeze && startFreeSled(freeSledWorld, worldId)) {
        consumeJump();
        vy.current = 0;
        sfx.jump();
      }
      if (!freeze && live.climbing?.startsWith("wall:") && consumeJump()) {
        dropWall();
        vy.current = 3.2;
        live.grounded = false;
      } else if (!freeze && live.climbing && consumeJump()) {
        const Lad = fieldLadders(worldId).find((l) => l.id === live.climbing);
        if (Lad) hopOffLadder(Lad, live.climbH > Lad.h * 0.5 ? -1.4 : 1.15);
      } else if (!freeze && (live.pigRide > 0 || live.wildRide >= 0) && consumeJump()) {
        live.pigRide = 0;
        live.wildRide = -1; // Run 555: jump off a wild horse
        vy.current = JUMP * 0.72;
        live.grounded = false;
      } else if (!freeze && live.raft < 0 && !live.balloonRide && !live.zipping && !live.crouch && live.lock && !live.hop && live.hopRecover <= 0 && live.grounded && !live.mounted && !live.swim && live.pigRide <= 0 && !live.climbing && (throttle < -0.35 || (Math.abs(steer) > 0.45 && Math.abs(throttle) < 0.45)) && consumeJump()) {
        // Brief 8: target-relative hops. Back + jump while locked = backflip; left/right + jump = side jump.
        // Each is its own ballistic arc carrying a fixed momentum until it lands (no air steering, no re-jump).
        const back = throttle < -0.35;
        const side = steer > 0 ? -1 : 1; // +1 = right; steer > 0 is A/left
        const fxh = -Math.sin(live.yaw), fzh = -Math.cos(live.yaw);
        const rxh = Math.cos(live.yaw), rzh = -Math.sin(live.yaw);
        const hs = back ? 6.2 : 7.4;
        // Run 177 BACKFLIP_REAL: the backflip crouches for FLIP_PRE on the spot and launches from the hop clock
        // (see the hop movement above); side jumps still leave at once.
        live.hop = back
          ? { kind: "back", vx: -fxh * hs, vz: -fzh * hs, t: 0, x0: live.x, z0: live.z, g: FLIP_G, pre: FLIP_PRE, up: false }
          : { kind: side > 0 ? "right" : "left", vx: rxh * hs * side, vz: rzh * hs * side, t: 0, x0: live.x, z0: live.z, g: 22.7 };
        live.flipLand = -1;
        live.speed = 0;
        if (back) live.backflips++;
        else {
          vy.current = 4.77;
          live.grounded = false;
          coyote.current = 0;
          live.jumpStretch = 1;
          live.sideHops++;
          sfx.jump();
          heroVoice("jump"); // Run 454 HERO_VOICE
        }
        live.lastHop = { kind: live.hop.kind, dist: 0, landed: false };
      } else if (!freeze && onSledHill() && !live.sled && live.shieldUp && !live.mounted && !live.hop && peekJump() && trySledJump(live.speed) && consumeJump()) {
        // Run 158 b35: on Sled Hill, shield out + running downhill + jump drops him onto the shield anywhere.
        live.jumpStretch = 1;
      } else if (!freeze && live.raft < 0 && !live.sled && !live.balloonRide && !live.zipping && !live.crouch && !live.hop && consumeJump() && (live.grounded || coyote.current > 0) && !live.mounted && !live.bigDaddy && !live.swim && live.pigRide <= 0) { // Run 430 SURF_JUMP: a jump while shield surfing is the sled's own hop
        vy.current = JUMP * ((live.potionJumpUntil ?? 0) > performance.now() ? 1.5 : 1);
        live.grounded = false;
        coyote.current = 0;
        live.jumpStretch = 1;
        sfx.jump();
        heroVoice("jump"); // Run 454 HERO_VOICE
      }
      // Run 154 HORSE_JUMPS: at speed she jumps a low fence ahead by herself, high enough to clear it.
      const fenceAhead = !freeze && live.mounted && live.grounded && worldId === "meadow" ? hurdleAhead(live.x, live.z, live.yaw, Math.abs(live.speed)) : null;
      if (fenceAhead) {
        lastJumped.h = fenceAhead;
        vy.current = 10.2;
        live.grounded = false;
        live.horseJump = true;
        live.horseAuto = true;
        sfx.jump();
      } else if (!freeze && live.mounted && consumeJump()) {
        vy.current = 6.4;
        live.grounded = false;
        live.horseJump = true;
      }
    }

    // NUM-89 Run 552 SOLID_NPCS (Kal): villagers are solid even when he stands still or creeps: a cylinder push-out
    // every frame (the step collision only runs while moving), a little wider than the step's 0.46 m.
    if (!isDungeon(worldId) && !live.house && !live.mounted && !live.climbing && !live.zipping && !live.cine) {
      const o = npcPushOut(live.x, live.z, Object.values(live.npcPos), NPC_BUMP_R);
      if (o.pushed) {
        live.x = o.x;
        live.z = o.z;
      }
    }
    // NUM-89 Run 552 STEEP_SLIDE: standing on raw ground steeper than ~52 deg (after letting go of a face, or landing on
    // one), he slides down off it instead of standing on the slope.
    if (worldId === "meadow" && !live.house && !live.dungeon && !live.flat && live.grounded && !live.climbing && !live.mounted && !live.swim && !live.sled && !live.zipping && !live.balloonRide && live.raft < 0) {
      const gH = sampleH(live.x, live.z);
      if (Math.abs(live.y - gH) < 0.2 && propPerch(live.x, live.z) <= 0 && treeBranchPerch(live.x, live.z) <= 0) {
        const gr = gradeAt(sampleH, live.x, live.z);
        const sl = slopeSlide(gr.g, gr.ux, gr.uz, dt);
        if (sl.dx || sl.dz) {
          const c = collideWorld(live.x + sl.dx, live.z + sl.dz, worldId, rt);
          live.x = c.x;
          live.z = c.z;
          live.slopeSlides = (live.slopeSlides ?? 0) + dt;
        }
      }
    }
    // NUM-129 CLIMB_FALL_SLIDE: after losing his grip on a steep hill (out of stamina or letting go), slide all the way
    // down any non-walkable slope (43-52+ deg) instead of standing mid-hill, then apply fall damage for the full drop.
    let climbSlidingNow = false;
    if (climbFallRef.current.active) {
      if (worldId !== "meadow" || live.house || live.dungeon || live.gliding || live.swim || live.climbing || live.mounted || live.zipping || live.balloonRide || live.raft >= 0) {
        climbFallRef.current.active = false;
      } else {
        const gH = sampleH(live.x, live.z);
        fallTopRef.current = Math.max(fallTopRef.current, climbFallRef.current.topY);
        if (live.y - gH < 0.65 && propPerch(live.x, live.z) <= 0 && treeBranchPerch(live.x, live.z) <= 0) {
          const gr = gradeAt(sampleH, live.x, live.z);
          const cf = climbFallSlide(gr.g, gr.ux, gr.uz, dt, climbFallRef.current.speed);
          if (cf.sliding) {
            const c = collideWorld(live.x + cf.dx, live.z + cf.dz, worldId, rt);
            live.x = c.x;
            live.z = c.z;
            live.y = sampleH(live.x, live.z);
            live.grounded = false;
            vy.current = 0;
            climbFallRef.current.speed = cf.speed;
            climbSlidingNow = true;
            live.slopeSlides = (live.slopeSlides ?? 0) + dt;
          } else {
            // Reached walkable ground at the bottom of the hill: let the landing check below apply fall damage for topY - floor.
            fallTopRef.current = Math.max(fallTopRef.current, climbFallRef.current.topY);
            live.grounded = false;
            live.y = Math.min(live.y, gH);
            climbFallRef.current.active = false;
          }
        }
      }
    }
    {
      const freeGroundNow = heroGroundHere();
      let { ground } = freeGroundNow;
      const { terrain, sink } = freeGroundNow;
      // Run 158 NO_LAUNCH (Payton: "random spots near the woods fling me up"): walking into a floor that is suddenly
      // much higher (a big rock's top, a roof edge, a ledge or log lift overlapping the slope) used to snap the hero
      // straight up onto it in one frame, which read as a launch and let him onto cliff tops. More than a step up
      // while walking is a wall: stay where you were. Climbing, ladders, horse jumps and springs are separate paths.
      // Run 175 LEDGE_CLIMB: registered ledges and block tops (ledgeClimb.ts). Walking into one from below starts an
      // automatic hop (knee high), mantle (chest high) or jump-grab-pull (over his head, in reach); higher is a wall.
      {
        const ct = climbTopAt(live.x, live.z);
        if (ct > 0 && !live.ledge && Number.isFinite(lastGood.current.x) && ct - live.y > 0.3) {
          const ok = live.grounded && !live.climbing && !live.zipping && !live.mounted && !live.swim && !live.house && !live.hop && Math.abs(live.speed) > 0.5;
          const c = ok ? startLedge(lastGood.current.x, live.y, lastGood.current.z, live.x, live.z, live.yaw, (x, z) => Math.max(climbTopAt(x, z), heightAt(x, z))) : null;
          live.x = lastGood.current.x;
          live.z = lastGood.current.z;
          if (c) {
            live.ledge = c;
            live.yaw = Math.atan2(-(c.x1 - c.x0), -(c.z1 - c.z0));
            live.speed = 0;
            sfx.jump();
            playHeroVocal("effort", 1, 1, 0.45, 600); // NUM-99: ledge hop / mantle / pull-up effort
          } else live.speed *= 0.3;
          ground = Math.min(ground, live.y);
        } else if (ct > 0) ground = Math.max(ground, ct);
      }
      if (live.grounded && !live.ledge && !live.climbing && !live.zipping && !live.mounted && !live.house && !live.grottoPop && !live.springPop && diveDepth.current < 0.3 && ground - live.y > 0.85 && Number.isFinite(lastGood.current.x)) {
        live.x = lastGood.current.x;
        live.z = lastGood.current.z;
        live.speed *= 0.3;
        ground = Math.min(ground, live.y);
      }
      if (live.ledge) {
        const c = live.ledge;
        c.t = live.ledgeHold != null ? live.ledgeHold * c.dur : c.t + dt; // ledgeHold: QA pins a climb phase
        const p = ledgeAt(c);
        live.x = p.x;
        live.y = p.y;
        live.z = p.z;
        vy.current = 0;
        live.speed = 0;
        live.grounded = true;
        if (p.done) {
          live.ledge = null;
          live.y = c.top;
          sfx.land?.();
        }
      } else if (!live.climbing && !live.zipping) {
        if (live.raftHop) {
          // NUM-8 RAFT_SAIL: hopping off the raft (raftPlay.ts carries him clear of the deck sideways).
          vy.current = live.raftHop;
          live.raftHop = 0;
          live.grounded = false;
        } else if (live.raft >= 0 && !live.house && pinHeroToRaft()) {
          // NUM-8 RAFT_SAIL: standing on the deck, riding the raft (no gravity, no ground snap).
          vy.current = 0;
        } else if (live.grottoPop || live.springPop) {
          vy.current = live.springPop || live.grottoPop;
          live.grottoPop = 0;
          live.springPop = 0;
          live.grounded = false;
          live.y = ground + 0.35;
        } else if (live.cheatFly && !live.house && !live.balloonRide) {
          if (isJumpHeld()) live.y += 9.5 * dt;
          vy.current = 0;
          live.grounded = false;
        } else if (live.dragonRide) {
          // NUM-5: on Sapphire's back: sapphireBellArt.tsx sets his height; no gravity, no ground snap.
          vy.current = 0;
          live.grounded = false;
        } else if (live.balloonRide && !live.house) {
          // Run 152 BALLOON: no steering. Hover at the rope while Gale's map is open, then fly the chosen route.
          if (live.balloonFlying) {
            live.balloonAirT += dt;
            const f = flightAt(live.balloonAirT);
            live.x = f.x;
            live.z = f.z;
            live.balloonH = f.h;
          } else live.balloonH += (2.4 - live.balloonH) * Math.min(1, dt * 2);
          live.speed = 0;
          live.balloonX = live.x;
          live.balloonZ = live.z;
          live.y = heightAt(live.x, live.z) + Math.max(0.35, live.balloonH);
          if (live.balloonFlying && flightAt(live.balloonAirT).done) landBalloon();
          vy.current = 0;
          live.grounded = true;
          live.horseJump = false;
          live.horseAuto = false;
        } else if (live.liftUp && (worldId === "crater" || worldId === "cavern" || worldId === "marsh")) {
          // Brief 20 phase 7d + 10 + 12 + Run 176: Zelda-style float-out — rises on the jewel pedestal
          // (stone / water spout / roots), sparkles, then the fade drops him in Waystone Hollow (Fire),
          // the village pond dock (Water), or Mossy Hollow (Forest).
          live.liftUp.t += dt;
          live.speed = 0;
          const rise = Math.min(5.2, live.liftUp.t * 1.85);
          live.y = ground + rise;
          vy.current = 0;
          live.grounded = false;
          live.spark = Math.max(live.spark, 0.55 + Math.sin(live.playT * 14) * 0.2);
          if (live.liftUp.t < 0.4) {
            live.hint =
              live.hint ||
              (worldId === "cavern"
                ? "The roots lift you into the light..."
                : worldId === "marsh"
                  ? "A water spout lifts you out of the lake..."
                  : "The stone lifts you into the light...");
          }
          if (live.liftUp.t > 2.8 && !live.liftUp.warped) {
            live.liftUp.warped = true;
            if (worldId === "crater") {
              // Brief 20 phase 8: he comes up the shaft on the stone (waystone.tsx stepRise), then Garrow's second talk.
              live.liftArrive = true;
              beginRoomWarp("meadow", WAY_MARK.x, WAY_MARK.z);
            } else if (worldId === "marsh") {
              // Brief 20 phase 10 polish: water spout lands you on the village pond dock (same exit as walking out).
              live.banner = "The village pond";
              live.bannerMs = 2800;
              live.hint = "Talk to Garrow at the Waystone — the stone feels sunlight now.";
              live.objective = "Talk to Garrow at the Waystone, then find the open roots past your tree.";
              beginRoomWarp("meadow", DOCK.x + 1.6, DOCK.z);
            } else {
              // Brief 20 phase 12: roots ride up into Mossy Hollow beside the open root arch.
              live.banner = "Mossy Hollow";
              live.bannerMs = 2800;
              live.hint = "The Waystone awaits — all three jewels.";
              live.objective = "Talk to Garrow at the Waystone, then take the jewels to the castle altar.";
              beginRoomWarp("meadow", ROOT_OUT.x, ROOT_OUT.z);
            }
          }
        } else if (live.wildRide >= 0 && !live.house) {
          // Run 555: on a wild horse (wildHorse.tsx moves it): sit with it, bucking hops and all.
          live.x = live.wildX;
          live.z = live.wildZ;
          live.yaw = live.wildYaw;
          live.speed = live.wildSpeed;
          live.grounded = true;
          live.gliding = false;
          live.henGlide = false;
          vy.current = 0;
          live.y = heightAt(live.x, live.z) + live.wildHop;
        } else if (live.pigRide > 0 && !live.house) {
          live.pigRide = Math.max(0, live.pigRide - dt);
          live.x = live.pigX;
          live.z = live.pigZ;
          live.yaw = live.pigYaw;
          live.speed = 5.2;
          live.grounded = true;
          vy.current = 0;
          live.y = heightAt(live.x, live.z) + 0.48;
        } else {
        // Run 177 LEDGE_FALL (Payton): walk-off must never float up. Glider up-thrust only after a real jump
        // (jump held while airborne), never during/after an auto ledge-drop hop.
        if (live.ledgeDropT > 0) live.ledgeDropT = Math.max(0, live.ledgeDropT - dt);
        // Run 555 (Kal): holding a chicken, it flaps you down off a hill (no kite needed, no stamina).
        const henCarry = live.carry === "cucco";
        // NUM-103: the kite can't open (and closes) on a raft, a horse, in water, climbing, carrying a chicken, after a
        // hit / knockback, or while out of breath. A held chicken's own flap-glide is left alone.
        const kiteOff =
          !henCarry &&
          kiteBlocked({
            raft: live.raft,
            mounted: Boolean(live.mounted),
            wildRide: live.wildRide ?? -1,
            swim: Boolean(live.swim),
            climbing: live.climbing,
            ledge: live.ledge,
            carry: live.carry,
            hurtT: live.hurtT ?? 0,
            knock: live.knock,
            winded: Boolean(heroStam.winded),
            stamina: heroStam.cur + heroStam.bonus,
          });
        const canGlideBase =
          (useGame.getState().hasGlider || henCarry) &&
          !live.house &&
          !live.mounted &&
          !live.swim &&
          !live.cheatFly &&
          !live.balloonRide &&
          !live.climbing &&
          !live.zipping &&
          !live.cine && // Brief 20 phase 5: no gliding out of the Waystone fall
          !kiteOff &&
          live.ledgeDropT <= 0;
        // Run 340 KITE_PLAY / 385 KITE_ENERGY: opens from low heights, drains its own kite energy (not magic), and
        // closes when that energy is empty (the fall then hurts by height; see landingDamage below).
        const gHeight = live.y - ground;
        if (live.grounded) {
          kiteSpent.current = false;
          kiteEmpty.current = false;
          climbFallRef.current.active = false;
        }
        if (live.playT - fallStamp.current > 0.25 || live.grounded) fallTopRef.current = live.y;
        else fallTopRef.current = fallTop(fallTopRef.current, live.y, true);
        fallStamp.current = live.playT;
        let dropAhead = 0;
        if (canGlideBase && !live.gliding && gHeight < 1.45 && gHeight > 0.3) {
          const ga = heightAt(live.x - Math.sin(live.yaw) * 4, live.z - Math.cos(live.yaw) * 4);
          if (Number.isFinite(ga) && Number.isFinite(ground)) dropAhead = ground - ga;
        }
        // NUM-89 Run 552 KITE_STAMINA (Kal): the kite uses the normal green stamina wheel (no separate kite bar).
        live.kite = heroStam.cur + heroStam.bonus;
        const energy = live.kite;
        // NUM-129 KITE_REOPEN: after letting go of the kite mid-air (kiteSpent === true), pressing Jump while still
        // falling reopens the kite as many times as desired until landing or running out of stamina (kiteEmpty).
        let reopened = false;
        if (
          canGlideBase &&
          !live.gliding &&
          !live.grounded &&
          kiteSpent.current &&
          !kiteEmpty.current &&
          !isCornMazeActive() &&
          kiteCanReopen({ hasGlider: true, height: gHeight, energy: henCarry ? 1 : energy, empty: henCarry ? false : kiteEmpty.current, updraft: live.updraft > 0 }) &&
          consumeJump()
        ) {
          kiteSpent.current = false;
          reopened = true;
          vy.current = Math.max(vy.current, -glideSink(live.raining));
        }
        const stayOpen = live.gliding && !kiteSpent.current && (energy > 1e-6 || live.updraft > 0) && gHeight > 0.05;
        const canGlide =
          canGlideBase &&
          (stayOpen ||
            reopened ||
            kiteCanOpen({ hasGlider: true, height: gHeight, vy: vy.current, jumpHeld: isJumpHeld(), dropAhead, updraft: live.updraft > 0, energy: henCarry ? 1 : energy, spent: henCarry ? false : kiteSpent.current }));
        if (canGlide && !isCornMazeActive() && (!live.grounded || vy.current < -0.2)) {
          live.gliding = true;
          live.henGlide = henCarry;
          // Up-thrust only if the player is actively holding jump (an intentional hop into the glide).
          if (!henCarry && isJumpHeld() && throttle > 0.15) vy.current = Math.min(3.2, vy.current + 10 * dt);
          else if (throttle < -0.15) vy.current = Math.max(-7.5, vy.current - 14 * dt);
          else {
            vy.current -= 8 * dt;
            const sinkCap = glideSink(live.raining) * (henCarry ? HEN_GLIDE_SINK_MUL : 1); // Run 451: a little faster sink in the rain; Run 555: a chicken sinks a bit faster
            if (vy.current < -sinkCap) vy.current = -sinkCap;
            if (vy.current > 0.2) vy.current *= Math.exp(-dt * 6);
          }
          // Run 340 HOT_UPDRAFT: a hot vent shoots the kite up fast, then it HOVERS at the top of the column for as
          // long as the heat lasts (the target climb fades to a tiny sink at the cap). Hot air also feeds the kite.
          if (live.updraft > 0) vy.current += (ventTargetVy(live.updraft) - vy.current) * Math.min(1, dt * 4);
          if (!henCarry) spendStamina(heroStam, kiteStaminaCost(dt, live.updraft > 0));
          live.kite = heroStam.cur + heroStam.bonus;
          if (!henCarry && live.kite <= 1e-6 && !(live.updraft > 0)) {
            kiteSpent.current = true;
            // NUM-103: out of stamina closes the kite in this same frame, so he falls (winded) instead of gliding on.
            live.gliding = false;
            live.henGlide = false;
            live.hint = "Out of stamina!";
            kiteEmpty.current = true;
            sfx.locked();
          }
        } else {
          live.gliding = false;
          live.henGlide = false;
          // Hops fly their own, floatier ballistic arc (backflip ~0.55 s / 1 m, side jump ~0.42 s / 0.5 m).
          vy.current -= (live.hop ? live.hop.g : GRAV) * dt;
          // Hops (backflip/side jump) are fixed arcs: releasing jump early doesn't clip them.
          // Ledge-drop hops always cut the rise short so they never float up.
          if (!live.grounded && vy.current > 0.25 && !live.hop && !live.horseAuto && (live.ledgeDropT > 0 || !isJumpHeld())) vy.current *= Math.exp(-dt * 12);
          if (!live.grounded && vy.current < 0 && !live.hop) vy.current -= GRAV * (live.ledgeDropT > 0 ? 0.7 : 0.38) * dt;
        }
        // Run 340: a kite that closes (landed, out of energy, hit water) starts a fresh fall count from here, so only
        // the drop AFTER it closed can hurt. Out of energy high up = a long fall = it hurts.
        if (wasGlide.current && !live.gliding) {
          fallTopRef.current = live.y;
          glideEnd.current = kiteSpent.current ? -9 : live.playT;
        }
        if (live.gliding) glideEnd.current = live.playT;
        wasGlide.current = live.gliding;
        // Brief 20 phase 9e: the hookshot carries him level (hookshot.tsx tickHook sets y); no falling mid-pull.
        if (live.hook?.phase === "pull") vy.current = 0;
        if (live.dashCast) {
          const p = dashPath(live.dashCast, live.dashCast.t);
          vy.current = 0;
          live.y = live.dashCast.y + p.hop;
          live.grounded = p.u >= 1;
        } else if (live.sparkCast) {
          const p = sparkPath(live.sparkCast, live.sparkCast.t);
          vy.current = 0;
          live.y = p.y;
          live.grounded = p.u >= 1;
        } else if (!climbSlidingNow) {
          live.y += vy.current * dt;
        }
        // A NaN ground (a lift or trap helper returning NaN) made "y <= floor" never true: the hero fell forever
        // with a finite y, which the position guard can't see. Fall back to bare terrain, then the last good y.
        // Run 249 SWIM_FLIPPERS: with the Blue Lake flippers, holding dive sinks him toward the bed (smooth, both ways).
        const swimBase = swimSurf.current != null ? swimSurf.current - MAIN_SWIM_SINK : 0.22;
        {
          const flip = hasFlippers(useGame.getState().quests);
          const open = live.swim && !live.dungeon && !live.house;
          // Swimming in from the shallows (or bobbing up after a walk on the bed) rises smoothly instead of popping.
          if (open && !wasSwimDeep.current && swimBase - live.y > 0.1) diveDepth.current = Math.min(swimBase - live.y, Math.max(0, swimBase - terrain));
          wasSwimDeep.current = open;
          diveDepth.current = open ? stepDiveDepth(diveDepth.current, dt, live.under, flip, swimBase - terrain) : 0;
          if (open && live.under && !flip && !flipHinted.current && swimBase - terrain > 2.2) {
            flipHinted.current = true;
            live.hint = "You can only dip under. Flippers would let you dive deep.";
          }
        }
        const floor0 = live.swim
          ? diveDepth.current > 0.001
            ? Math.max(terrain + 0.3, swimBase - diveDepth.current)
            : Math.max(ground, live.dungeon && worldId === "marsh" ? POOL_SURF - 0.62 : swimBase)
          : ground;
        const floor = Number.isFinite(floor0) ? floor0 : Number.isFinite(heightAt(live.x, live.z)) ? heightAt(live.x, live.z) : lastGood.current.y;
        if (!climbSlidingNow && live.y <= floor && !live.dashCast && !live.sparkCast) {
          if (!live.grounded) {
            // Run 340 FALL_DAMAGE (Payton): the higher the fall, the more it hurts. None for small drops, in water, or
            // while gliding. Bloodless: a flash, a flinch, a stumble and a short shove back. Never the last heart.
            const gs0 = useGame.getState();
            const dmg = landingDamage({
              fallH: fallTopRef.current - floor,
              hp: gs0.hp,
              gliding: live.gliding,
              glidedRecently: live.playT - glideEnd.current < 0.25,
              water: live.swim || standingInWater(live.x, live.z),
              exempt: Boolean(live.mounted || live.hop || live.cheatFly || live.cine || live.balloonRide || live.zipping || live.climbing || live.god || live.roomWarp || live.realmWarp || live.warpTo || live.liftUp || live.sled || live.leap || live.pit > 0 || live.hook),
            });
            if (dmg > 0) {
              useGame.setState({ hp: gs0.hp - dmg });
              live.heroFlash = 1;
              live.trauma = Math.min(1, live.trauma + 0.3 + dmg * 0.03);
              live.hopRecover = Math.max(live.hopRecover, 0.45);
              live.speed *= 0.25;
              live.knock = { vx: Math.sin(live.yaw) * 3.2, vz: Math.cos(live.yaw) * 3.2, t: 0.2 };
              sfx.ouch();
              live.hint = dmg >= 8 ? "Ouch! That was a long fall." : "Oof! Falling hurts.";
            }
          }
          if (!live.grounded && vy.current < -2 && sink > -0.5) {
            const wet = standingInWater(live.x, live.z);
            if (wet) {
              sfx.splash();
              splashAt(live.x, live.z, floor + 0.06);
            } else {
              const lk = footCall(live.x, live.z, worldId, Boolean(live.house));
              sfx.land(live.dungeon && lk === "stone" ? "dungeon" : lk, -vy.current);
              puffAt(live.x, live.z, floor + 0.04, false);
            }
            live.stompT = 0.28;
            live.landSquash = 1;
            // Hard landing (a real fall): a beat of recovery, momentum mostly spent, no instant re-jump.
            if (vy.current < -15 && !live.hop) {
              // Run 419 JUMP_FEEL: a shorter, lighter recovery (0.28 s and 65% speed loss read as sticky).
              live.hopRecover = Math.max(live.hopRecover, vy.current < -21 ? 0.2 : 0.1);
              live.speed *= vy.current < -21 ? 0.45 : 0.7;
            }
          }
          live.y = floor;
          vy.current = 0;
          live.grounded = true;
          live.horseJump = false;
          live.horseAuto = false;
          if (live.hop && live.hop.t > (live.hop.pre ?? 0) + 0.06 && (!live.hop.pre || live.hop.up)) {
            if (live.lastHop) live.lastHop = { kind: live.hop.kind, dist: Math.hypot(live.x - live.hop.x0, live.z - live.hop.z0), landed: true };
            // Run 177 BACKFLIP_REAL: left boot down now, the right one at FLIP_RFOOT (pose + its own step below).
            // The knee-bend give is in the pose, so the whole-body squash stays light.
            const flip = live.hop.kind === "back";
            if (flip) live.flipLand = 0;
            live.hop = null;
            live.hopRecover = 0.16;
            live.landSquash = flip ? 0.35 : Math.max(live.landSquash, 0.7); // flip: the thud above set 1; the knees take it
          }
        } else {
          // Run 177 LEDGE_FALL (Payton OoT): running off a real ledge (floor drops > 0.55 m under a grounded hero
          // moving > 3.2 m/s) does a small forward hop, then falls hard. No upward float; walk-offs never rise.
          // Flat ground / slopes don't open that gap in one frame. Slow walk just drops with gravity.
          if (live.grounded && vy.current <= 0 && live.y - floor > 0.55 + Math.abs(live.speed) * dt * 0.5 && Math.abs(live.speed) > 3.2 && !live.hop && !live.mounted && !live.swim && !live.gliding && !live.house && !live.climbing && live.ledgeDropT <= 0) {
            vy.current = 2.8; // small hop only — gravity + cut-short below pull him down fast
            live.jumpStretch = 0.55;
            live.ledgeHops++;
            live.ledgeDropT = 0.85;
            sfx.jump();
          } else if (live.grounded && live.y - floor > 0.35) {
            // Slow walk-off: leave the ground with zero up-velocity so gravity alone drops him.
            vy.current = Math.min(vy.current, 0);
            live.ledgeDropT = Math.max(live.ledgeDropT, 0.35);
          }
          // Run 514 NUM-82 DOWNHILL_HUG (Kal: glitching down hills with a bunch of footsteps): walking down a slope
          // leaves him a little above the lower floor every frame. That used to count as airborne, so he flickered
          // between falling and landing (the walk cycle needs grounded). Stay planted on slopes within a step-down
          // allowance that grows with the ground covered this frame; a real ledge drop still falls.
          if (
            live.grounded &&
            vy.current <= 0.05 &&
            !live.hop &&
            !live.mounted &&
            !live.swim &&
            !live.gliding &&
            live.ledgeDropT <= 0 &&
            keepPlantedDownhill(live.y - floor, (Number.isFinite(motionPrev.current.x) ? Math.hypot(live.x - motionPrev.current.x, live.z - motionPrev.current.z) : Math.abs(live.speed) * dt), dt)
          ) {
            live.y = floor;
            vy.current = 0;
          } else live.grounded = false;
        }
        live.airVy = vy.current;
        }
      }
      live.airVy = vy.current;
      if (live.house && live.y > indoorHeadLimit(live.house)) { live.y = indoorHeadLimit(live.house); if (vy.current > 0) vy.current = 0; } // NUM-174: head stops at the ceiling
      live.jumpStretch = Math.max(0, live.jumpStretch - dt * 4);
      live.landSquash = live.grounded ? Math.max(0, live.landSquash - dt * 5) : 0;
    }

    if (freeze) {
      live.speed *= Math.max(0, 1 - dt * 8);
    }

    live.area = worldId === "meadow" && onSurface() && inVillage(live.x, live.z) ? "village" : "field";
    if (!onSurface()) {
      if (live.realmName && live.region !== live.realmName) {
        live.region = live.realmName;
        live.banner = live.realmName;
        live.bannerMs = 2200;
      }
    } else if (!isDungeon(worldId)) {
      const vx = live.x - VX;
      const vz = live.z - VZ;
      let region = "";
      if (Math.hypot(live.x + 62, live.z + 36) < 18) region = "Ashdoor";
      else if (live.z < -148 && live.x < -20 && live.x > -110) region = "Whispering Woods";
      else if (inCastleField(live.x, live.z, 2.2)) region = FIELD_NAME;
      else if (Math.hypot(vx, vz) < 36) region = "Oakstead";
      else if (Math.hypot(live.x, live.z + 108) < 78) region = "Numeria Field";
      // Run 153: walked out of Oakstead Field. Run 158: named only once clear of the gate and its sign (16 m past the
      // ring), after the gate it left by, so the new banner never lands on top of the gate sign mid-crossing.
      else if (live.region === FIELD_NAME && castleFieldD(live.x, live.z) > CASTLE_FIELD.r + 16) region = fieldGateOut(live.x, live.z);
      if (region && region !== live.region) {
        live.region = region;
        live.banner = region;
        live.bannerMs = 2200;
      }
    }

    g = useGame.getState();
    live.hasSword = g.hasSword;
    live.hasShield = g.hasShield;
    live.hasHorse = g.hasHorse;
    if (g.holding) live.holding = g.holding;
    // Run 32: draw / sheath sounds when the sword comes out or goes away.
    if (live.holding !== heldPrev.current) {
      if (g.hasSword && heldPrev.current !== "" && live.holding === "sword") sfx.swordDraw();
      else if (g.hasSword && heldPrev.current === "sword") sfx.swordSheath();
      heldPrev.current = live.holding ?? "";
    }

    // NUM-233: drop the spear special if the hero is knocked out, climbs away, or leaves this world area.
    if (
      spearFlurry.phase !== "idle" &&
      (live.passedOut || live.zipping || live.climbing || live.knock || live.mounted || live.swim)
    ) {
      if (spearFlurry.phase === "flurry") {
        live.swinging = false;
        live.swingU = 0;
        live.slash = null;
      }
      if (spearFlurry.phase === "charge") live.charging = false;
      resetSpearFlurry(spearFlurry, isSwingHeld());
    }

    let flurryNext = false;
    let flurryCarry = 0;
    let flurryEnded = false;
    if (!freeze && !live.zipping && !live.climbing) {
      // Run 451 SWORD_BOUNCE: plan the cut against walls / trunks / rocks in front (skid back so the blade tip only
      // touches), then clamp / reverse swingU below. Only the sword's ground cuts; the jump slam and spin are unchanged.
      bouncePlan(
        live.swinging,
        spearFlurry.phase !== "flurry" && live.swingKind < 3 && live.holding === "sword" && live.blade !== "knife" && !live.spinning && live.grounded && !live.mounted && !live.swim && !live.house && worldId === "meadow",
        live.x,
        live.z,
        live.yaw,
        (px, pz) => hardAt(px, pz, worldId, rt),
      );
      if (live.swinging) {
        live.swingU = spearFlurry.phase === "flurry" ? live.swingU + dt / FLURRY_STAB_S : live.sneakStrike ? sneakSwingStep(live.swingU, dt) : live.swingU + dt * meleeRate(melee.active && melee.spear, live.swingKind, heavySword(), swingRate(live.blade), HEAVY_RATE); // Run 229: Nightfall swings slow // Run 294: heavy two-handed cuts
        // At low frame rates a fast attack still gets one active hit frame.
        if (melee.active && !bounce.on && !melee.hitShown && live.swingU >= 0.82 && live.holding === "sword") live.swingU = 0.6;
        if (bounce.on) {
          const bo = bounceStep(dt, live.swingU);
          live.swingU = bo.swingU;
          if (bo.moveBack > 0) {
            const bh = collideWorld(live.x - bounce.dirX * bo.moveBack, live.z - bounce.dirZ * bo.moveBack, worldId, rt);
            live.x = bh.x;
            live.z = bh.z;
          }
          if (bo.end) {
            live.swinging = false;
            live.swingU = 0;
            live.swingEndAt = live.playT;
            bounceReset();
          }
        }
        // Run 108: the whoosh played on the button, ~150 ms before the blade was seen crossing the front (the
        // wind-up runs to u 0.24 and the joints ease in behind the pose). It now starts as the cut does, so its
        // peak (~80 ms in) lands with the blade.
        if (live.swingKind !== 3 && cutCue.current === 0 && live.swingU >= (melee.active && melee.spear ? 0.16 : heavySword() ? 0.3 : 0.24)) {
          cutCue.current = 1;
          if (live.blade === "fire") sfx.fireSwing();
          else if (live.blade === "ice") sfx.iceSwing();
          else if (live.blade !== "knife") sfx.swing(live.swingKind === 2 || live.blade === "nightfall");
          if (spearFlurry.phase !== "flurry") heroVoice("swing"); // Run 454 HERO_VOICE: the hero's own sword swing
        }
        // Run 427 JUMP_SLAM (Payton): a sword press in the air lifts the blade overhead with both hands (the
        // finisher's wind-up pose) and holds it there while he is airborne; on landing the chop comes down into the
        // ground: dust, a shock ring and a small area hit (live.jumpAtk = double damage, ignores guards).
        if (live.swingKind === 3) {
          const inAir = !live.grounded && !live.swim && !live.climbing && !live.mounted;
          if (inAir) {
            slamAirT.current += dt;
            if (live.swingU > 0.33) live.swingU = 0.33;
            if (vy.current < 0) vy.current -= 16 * dt; // a heavy blade drops him faster
            if (slamAirT.current > 3 || live.swim || live.climbing || live.mounted) {
              live.swinging = false;
              live.swingU = 0;
              live.swingEndAt = live.playT;
            }
          } else slamAirT.current = 0;
          // Run 557 + NUM-96 SNEAK_STRIKE: slow overhead raise (0..0.45), then heavy slam (> 0.55)
          if (live.swingU > 0.34 && slamCue.current < 1) {
            slamCue.current = 1;
            sfx.swing(true);
            heroVoice("swing"); // Run 454 HERO_VOICE: jump slam chop
          }
          if (live.swingU > 0.55 && slamCue.current < 2) {
            slamCue.current = 2;
            sfx.bladeGround();
            const fx = -Math.sin(live.yaw);
            const fz = -Math.cos(live.yaw);
            const ix = live.x + fx * 0.9;
            const iz = live.z + fz * 0.9;
            const gy = heightAt(ix, iz);
            puffAt(ix, iz, gy + 0.05, true);
            puffAt(ix, iz, gy + 0.05, true);
            puffAt(live.x, live.z, gy + 0.05, false);
            slamRingAt(ix, gy + 0.07, iz);
            live.hitStop = Math.max(live.hitStop, 0.06);
            live.trauma = Math.min(1, live.trauma + 0.35);
          }
        }
        // Run 427 SLASH_LUNGE (Payton): a slight step forward into the cut (about 0.7 m over the cut's first half),
        // stopped by walls and props like any other step.
        if (live.swingKind < 3 && !bounce.on && live.grounded && !live.mounted && !live.swim && live.holding === "sword" && live.swingU > 0.12 && live.swingU < 0.5) {
          const lx = -Math.sin(live.yaw);
          const lz = -Math.cos(live.yaw);
          const ld = (melee.active && melee.spear ? (spearFlurry.phase === "flurry" ? 0.8 : 2) : 6) * dt;
          const tx = live.x + lx * ld;
          const tz = live.z + lz * ld;
          const rh = collideWorld(tx, tz, worldId, rt);
          live.x = rh.x;
          live.z = rh.z;
        }
        const chainNow =
          !live.sneakStrike &&
          canChainSwing(
            live.swingBuf,
            live.swingU,
            melee.hitShown,
            melee.active && !melee.spear && canBufferSwing(live.holding, live.swingKind),
            bounce.on,
          );
        if (live.swingU >= (spearFlurry.phase === "flurry" ? 1 - 1e-9 : 1) || chainNow) {
          const flurryOverflow = spearFlurry.phase === "flurry" ? Math.max(0, live.swingU - 1) : 0;
          live.swinging = false;
          live.swingU = 0;
          live.swingEndAt = live.playT;
          live.sneakStrike = false; // Run 557
          live.sneakTargetId = null;
          if (spearFlurry.phase === "flurry") {
            if (completeFlurryStab()) {
              live.swingBuf = false;
              live.slash = null;
              spearFlurry.t = flurryOverflow * FLURRY_STAB_S;
              flurryEnded = true;
              playSlot("hero-catch-breath");
            } else {
              flurryNext = true;
              // Keep the leftover frame time so 25 stabs take 2.5 s at any frame rate.
              flurryCarry = Math.min(0.5, flurryOverflow);
            }
          }
        }
      }
      // NUM-96 SNEAK_STRIKE: publish "Hit X for Sneak Strike" prompt when close to an unaware/sleeping enemy,
      // and let pressing X or tapping the prompt trigger the overhead Sneak Strike directly.
      const sneakCan =
        !flurryBlocksAttack() && !live.paused && !live.talking && !live.cine && live.grounded && !live.swim && !live.climbing && !live.mounted && !live.spinning && !live.swinging &&
        (g.hasSword || Boolean(meleeGear())) &&
        !swordLocked({ mounted: live.mounted || live.wildRide >= 0, gliding: live.gliding, carryHen: live.carry === "cucco", pigRide: live.pigRide, raft: live.raft });
      const sneakCand = sneakCan ? sneakTarget(live.x, live.z, live.yaw) : null;
      updateSneakPrompt(sneakCand);
      const sneakTapped = consumeSneakStrikeTap() && Boolean(sneakCand);
      if (sneakTapped && live.holding !== "sword") {
        live.holding = "sword";
        live.shieldUp = false;
      }
      let wantSwing = live.raft >= 0 ? false : consumeSwing(); // NUM-8: on the raft the swing fans the Gale Leaf (raftPlay.ts)
      if (sneakTapped && live.raft < 0) wantSwing = true;
      // Run 554A (NUM-95): no sword on horseback, on the kite, on a pig, or while holding a chicken.
      const swordLock = swordLocked({ mounted: live.mounted || live.wildRide >= 0, gliding: live.gliding, carryHen: live.carry === "cucco", pigRide: live.pigRide, raft: live.raft });
      if (swordLock && (live.holding === "sword" || live.holding === "axe")) wantSwing = false;
      if (flurryBlocksAttack()) {
        wantSwing = false;
        live.swingBuf = false;
      }
      // NUM-233: every press during a melee attack is kept, and the next cut starts as soon as this hit is done.
      if (
        wantSwing && live.swinging && (melee.active || live.swingKind < 3) &&
        (canBufferSwing(live.holding, live.swingKind) || (melee.active && melee.spear)) && !live.sneakStrike
      ) {
        live.swingBuf = true;
        wantSwing = false;
      } else if (!live.swinging && live.swingBuf) {
        live.swingBuf = false;
        if (live.playT - live.swingEndAt < 0.3) wantSwing = true;
      }
      let wantBomb = consumeBomb(); // NUM-245: bombs are gone; the press is discarded
      // NUM-245: on a wild horse, the interact / talk press (F / A) soothes it (LB / B now hold the shield).
      if (live.wildRide >= 0) {
        if (consumeTalkOrSpare()) live.wildSoothe = true;
      }
      wantBomb = false;
      let wantThrow = consumeThrow();
      if (!live.heldRock && !live.heldWood && !live.carry) ({ wantSwing, wantBomb, wantThrow } = gateItems(dt, wantSwing, wantBomb, wantThrow));
      if (flurryBlocksAttack()) {
        wantSwing = false;
        wantBomb = false;
        wantThrow = false;
      }
      {
        // Brief 8: an item that can't work here says so (indoors: no bombs/arrows/boomerang; swimming: no
        // items at all; on horseback: no bombs or boomerang) instead of firing anyway or doing nothing.
        const ranged = live.holding === "bomb" || live.holding === "bow" || live.holding === "sling" || live.holding === "boom";
        const blocked = ranged && (Boolean(live.house) || live.swim || (live.mounted && (live.holding === "bomb" || live.holding === "boom")));
        if (blocked && (wantSwing || wantBomb || (wantThrow && live.holding === "boom") || isSwingHeld())) {
          if (wantSwing || wantBomb || wantThrow) {
            live.hint = "Can't use that here.";
            live.cantUseN++;
            sfx.block(false);
          }
          wantSwing = false;
          wantBomb = false;
          if (live.holding === "boom") wantThrow = false;
        }
        // Every blocked frame: no half-drawn bow or wound bomb may fire on the release.
        if (blocked) {
          live.slingPull = 0;
          live.bowNock = false;
          live.bombWind = 0;
        }
      }

      // Run 488 REACH_BACK (Kal weapons wishlist 3): Y with empty hands and not climbing: he reaches back over his
      // shoulder for the sword, finds nothing, looks behind him confused, then stops. Pose in heroProposal.tsx.
      if (wantSwing && live.holding === "none" && !live.climbing && !live.mounted && !live.swim && !live.gliding && !live.passedOut) {
        if (live.playT - live.reachBackAt > REACH_BACK_S) live.reachBackAt = live.playT;
        wantSwing = false;
      }
      if (live.climbing || live.holding !== "none") live.reachBackAt = -99;

      if (live.holding === "bottle" && wantSwing) bottleUse();
      if (live.holding === "hook" && wantSwing && !live.mounted && !live.swim) fireHook();

      if (wantThrow && live.carry === "cucco") live.henToss = 1;

      live.bombFollow = Math.max(0, live.bombFollow - dt * 3.2);
      // Run 513 BOMB_BALL (NUM-54, Kal): LB / B / touch Bombs = take out a square bomb overhead, or blow up the one
      // out in the world; RB / V / touch attack = throw it; B (pad) / K = drop it at his feet. Infinite bombs.
      {
        const bombBlocked = Boolean(live.house) || live.swim || live.mounted || live.wildRide >= 0 || Boolean(live.heldRock) || Boolean(live.heldWood) || Boolean(live.carry) || live.climbing;
        if (bombBall.phase === "held" && bombBlocked) cancelHeld(bombBall);
        // NUM-245 (Kal): bombs are gone. The old bomb button now holds the shield (input.ts isShieldHeld).
        let lbPress = false && wantBomb;
        let throwPress = false;
        let dropPress = false;
        consumeBombThrow();
        consumeBombDrop();
        if (flurryBlocksAttack()) lbPress = throwPress = dropPress = false;
        if (bombBlocked && (lbPress || throwPress || dropPress) && bombBall.phase !== "world") {
          if (!live.house) live.hint = "Can't use that here.";
          lbPress = throwPress = dropPress = false;
        } else if (lbPress && !g.hasBombs && bombBall.phase !== "world") {
          lbPress = false;
        }
        const pose = { x: live.x, y: live.y, z: live.z, yaw: live.yaw, speed: live.speed };
        if (lbPress) {
          // Keyboard B / touch Bombs while holding: put it down gently (the pad has B for that).
          const cmd = bombBall.phase === "held" ? "drop" : "lb";
          const r = applyBombCmd(bombBall, cmd, pose, heightAt);
          if (r.event === "spawn") sfx.equip();
          else if (r.event === "drop") sfx.throw();
          else if (r.event === "detonate" && r.blast) bombBallBlast(r.blast);
          else if (r.event === "cooldown") sfx.block(false);
        }
        if (throwPress && applyBombCmd(bombBall, "throw", pose, heightAt).event === "throw") {
          sfx.throw();
          live.bombFollow = 1;
        }
        if (dropPress && applyBombCmd(bombBall, "drop", pose, heightAt).event === "drop") sfx.throw();
        live.bombCarry = bombBall.phase === "held";
      }

      if (live.holding === "boom" && g.hasBoom && live.booms.length === 0 && (wantSwing || wantThrow)) {
        const h = handPos();
        const fx = -Math.sin(live.yaw);
        const fz = -Math.cos(live.yaw);
        const rx = Math.cos(live.yaw);
        const rz = -Math.sin(live.yaw);
        live.booms.push({
          x: h.x,
          y: h.y,
          z: h.z,
          vx: fx * 17.8 + rx * 5.2,
          vz: fz * 17.8 + rz * 5.2,
          vy: 0.55,
          age: 0,
          back: false,
          spin: 0,
          ox: live.x,
          oz: live.z,
          sx: rx,
          sz: rz,
          fx,
          fz,
        });
        sfx.throw();
        throwLatch.current = true;
      }

      if ((live.holding === "bow" && (g.hasBow || bowGear())) || (live.holding === "sling" && g.hasSling)) {
        // Run 341 BOW_AIM_PLAY: tap = pull the bow out, tap again = loose it; hold = draw, release = loose it.
        const rdt = live.timeScale < 0.999 ? dt / Math.max(0.05, live.timeScale) : dt; // the string draws at real speed in slow-mo
        const bo = stepBowButton(bowBtn, { held: isSwingHeld(), press: wantSwing, dt: rdt, ok: !flurryBlocksAttack() && !live.itemLatch && !live.itemsAway && !live.house && !live.swim });
        live.bowNock = bo.nocked;
        if (bo.draw) {
          if (live.slingPull === 0 && live.holding === "bow") sfx.bowDraw();
          live.slingPull = stepDraw(live.slingPull, rdt, true);
        } else if (!bo.fire) live.slingPull = 0;
        if (bo.fire && live.slingPull > 0.02) {
          const pull = live.slingPull;
          live.slingPull = 0;
          live.bowNock = false;
          const seed = live.holding === "sling";
          // Run 503 HERO_GEAR: triple bows fire 3 (normal ones use 3 arrows, legendary ones 1); with fewer arrows
          // than it needs, a normal triple bow fires as many as he has.
          const bgid = seed ? null : bowGear();
          const bs = bowShot(bgid);
          let paid = 0;
          if (seed) paid = g.spendSeed() ? 1 : 0;
          else for (let k = 0; k < bs.cost; k++) if (g.spendArrow()) paid++; else break;
          const spent = paid > 0;
          const nShots = seed ? 1 : paid >= bs.cost ? bs.shots : Math.min(bs.shots, paid);
          if (spent) {
            // From the bow itself when it was drawn this moment (before: a point by the right hand + 0.12 m).
            const bw = live.bowAt && live.playT - live.bowAt.t < 0.2 ? live.bowAt : null;
            const h = bw ? { x: bw.x, y: bw.y - 0.12, z: bw.z } : handPos();
            const from = bw ? { x: live.x + live.bowOff.x, y: live.y + live.bowOff.y, z: live.z + live.bowOff.z } : { x: h.x, y: h.y + 0.12, z: h.z };
            const speed = arrowSpeed(pull);
            // Where the centre of the screen points (ray from the camera), else straight ahead along the aim.
            const hit = live.aimHit && live.playT - live.aimHit.t < 0.4 ? live.aimHit : null;
            const dir = aimDirection(live.yaw, live.aimPitch);
            let to = hit ?? { x: from.x + dir.x * 30, y: from.y + dir.y * 30, z: from.z + dir.z * 30 };
            // NUM-54 LOCK_RT (Kal): locked on, the arrow auto-aims at the target; fast targets are missed a little.
            if (!seed && live.lock && live.lock.kind !== "focus") {
              const lk = live.lock;
              const ty = lk.kind === "chest" ? heightAt(lk.x, lk.z) + 0.6 : heightAt(lk.x, lk.z) + 1.0;
              const v = lockVel.current;
              const dist = Math.hypot(lk.x - from.x, lk.z - from.z);
              to = lockAimPoint({ x: lk.x, y: ty, z: lk.z }, v, dist / Math.max(8, speed), Math.random(), Math.random());
            }
            // Run 514 NUM-81 (Kal): free aim is a real bow: the arrow leaves straight along the aim (crosshair)
            // direction and falls under gravity, so far targets need aiming a little high. Lock-on + RT still
            // auto-aims: its arc is solved to pass through the locked target (no old 2.4 s reach pull-in).
            const locked = !seed && Boolean(live.lock && live.lock.kind !== "focus");
            const v = locked ? lockLaunchVelocity(from, to, speed) : freeAimVelocity(dir, speed);
            const magic = Boolean(bgid && GEAR[bgid]!.power === "star");
            for (let k = 0; k < nShots; k++) {
              const a = k === 0 ? 0 : k === 1 ? -TRIPLE_SPREAD : TRIPLE_SPREAD;
              const ca = Math.cos(a), sa = Math.sin(a);
              live.arrows.push({
                x: from.x,
                y: from.y,
                z: from.z,
                vx: v.vx * ca + v.vz * sa,
                vy: v.vy,
                vz: -v.vx * sa + v.vz * ca,
                age: 0,
                kind: seed ? "seed" : "arrow",
                ...(bgid ? { dmg: bs.dmg + (magic ? 0.5 : 0), magic } : {}),
              });
            }
            if (bgid) wearGear("bow");
            if (seed) sfx.throw();
            else sfx.arrow();
          } else {
            live.hint = seed ? "Out of seeds." : "Out of arrows.";
            live.itemEmptyN++;
            sfx.block(false);
          }
        } else if (bo.fire || bo.slack) {
          live.slingPull = 0;
          live.bowNock = false;
        }
      } else if (live.bowNock || bowBtn.mode !== "idle") {
        // Another item was picked: no half-drawn bow waits behind it.
        live.bowNock = false;
        bowBtn.mode = "idle";
        bowBtn.t = 0;
      }

      // NUM-233: hold with a spear to draw it back; release for a flurry, then catch his breath.
      {
        const isSpear = live.holding === "sword" && Boolean(g.hasSword || meleeGear()) && isSpearGear(GEAR[meleeGear() ?? ""]);
        const held = isSwingHeld();
        const interrupted = Boolean(
          live.talking || live.cine || live.passedOut || live.knock || live.rolling || live.mounted ||
          live.wildRide >= 0 || live.swim || live.gliding || swordLock || live.heldRock || live.heldWood || live.carry
        );
        const before = spearFlurry.phase;
        if (before === "breath" && interrupted) {
          resetSpearFlurry(spearFlurry, held);
        } else {
          const flurryLost = before === "flurry" && !live.swinging && !flurryNext;
          const putAwayNow = live.itemsAway && (before === "charge" || before === "flurry");
          const allowed = !interrupted && !flurryLost && !putAwayNow && !(live.shieldUp && before !== "breath") &&
            (before !== "idle" || !live.spinning);
          const started = stepSpearFlurry(spearFlurry, {
            dt: flurryEnded ? 0 : dt, held: held && !live.itemLatch, spear: isSpear, allowed, swinging: live.swinging,
          });
          if (started) flurryNext = true;
        }
        if (before === "charge" && spearFlurry.phase !== "charge") live.charging = false;
        if (before === "flurry" && spearFlurry.phase === "idle") {
          live.swinging = false;
          live.swingU = 0;
          live.slash = null;
          flurryNext = false;
        }
        if (isSpear || before !== "idle" || spearFlurry.phase !== "idle") {
          if (spearFlurry.phase === "charge") live.charging = !live.swinging;
        }
        if (flurryBlocksAttack()) {
          wantSwing = false;
          live.swingBuf = false;
        }
      }

      // NUM-113: Learnable Hurricane Spin Attack & Dizzy Recovery (no magic meter or magic cost).
      if (live.holding !== "sword" || !(g.hasSword || meleeGear()) || swordLock) {
        if (live.dizzyT > 0) live.dizzyT = Math.max(0, live.dizzyT - dt);
      }
      if (live.holding === "sword" && (g.hasSword || meleeGear()) && !swordLock) {
        const spd = Math.abs(live.speed);
        const usesSpear = isSpearGear(GEAR[meleeGear() ?? ""]) || flurryBlocksAttack();
        const spinRes = usesSpear
          ? { startedSpin: false, startedHurricane: false, startedDizzy: false, lockedHoldHint: false, tierUp: 0 }
          : stepHurricaneSpin(live, {
              dt,
              held: isSwingHeld() && !spearFlurry.locked,
              learned: hasLearnedSpin(g),
              canCharge: !live.swinging && !live.itemsAway && !live.mounted && !live.swim && !live.climbing,
            });
        if (usesSpear) {
          live.dizzyT = Math.max(0, live.dizzyT - dt);
          live.charging = spearFlurry.phase === "charge" && !live.swinging;
          live.chargeHold = 0;
          live.chargeU = 0;
        }
        if (spinRes.lockedHoldHint && live.playT - live.spinHintAt > 5) {
          live.spinHintAt = live.playT;
          live.hint = "Talk to Ash in Oakstead to learn the Big Spin!";
        }
        if (spinRes.startedSpin) {
          live.spinStart = live.playT;
          sfx.spin(spinRes.startedHurricane, live.spinLvl);
          sfx.yah(true);
        }
        if (live.spinning) {
          const giantReach = live.holding === "sword" && meleeGear() === "giant_glowing_sword" ? 0.65 : 0;
          live.slash = { x: live.x, z: live.z, r: 2.1 + live.spinLvl * 0.85 + (live.spinHurricane ? 0.45 : 0) + giantReach };
        } else if (spinRes.startedDizzy) {
          live.slash = null;
          sfx.dizzyBirds();
        } else if (live.slash && !live.swinging) {
          live.slash = null;
        }
        if ((flurryNext || (wantSwing && !flurryBlocksAttack())) && !live.swinging && !live.charging && !live.spinning) {
          if (live.blade === "knife") {
            const fx = -Math.sin(live.yaw);
            const fz = -Math.cos(live.yaw);
            live.arrows.push({
              x: live.x + fx * 0.6,
              y: live.y + 1.1,
              z: live.z + fz * 0.6,
              vx: fx * 18,
              vy: 1.2,
              vz: fz * 18,
              age: 0,
              kind: "knife",
            });
            sfx.throw();
          }
          // Run 427 SLASH_FORWARD (Payton): running no longer scoops the sword up and leans back (the old leap slash).
          // A run, a walk and a stand all give the normal forward cut, with a slight lunge while it swings (see the
          // swing update). The jump slam is its own thing (a swing pressed in the air).
          // Run 294 HEAVY_SWORD: with the sword, standing or walking, it is the 3-cut combo (cut, backhand, overhead
          // finisher); a pause of ~0.75 s starts it over at the first cut.
          const heavy = heavySword();
          const step = heavy && live.playT - live.swingEndAt > COMBO_WINDOW_S ? 0 : live.combo;
          // Run 427 JUMP_SLAM: a swing pressed while airborne (a jump, then the sword button) is the two-handed slam.
          const spearNow = isSpearGear(GEAR[meleeGear() ?? ""]);
          const inFlurry = spearFlurry.phase === "flurry";
          const airSlam = !inFlurry && !spearNow && heavy && live.blade !== "knife" && live.holding === "sword" && !live.grounded && !live.swim && !live.climbing && !live.mounted && !live.hop && live.y - heightAt(live.x, live.z) > 0.15;
          live.swingKind = airSlam ? 3 : heavy ? step : spd > 1.6 ? 1 : live.combo;
          // Run 557 SNEAK_STRIKE (Kal ~t1627): the attack button next to an unaware / sleeping enemy is a two-handed
          // overhead slam (the jump slam's chop, on the ground) for about 3x damage.
          live.sneakStrike = false;
          const sneak = !inFlurry && !airSlam && (heavy || Boolean(meleeGear())) && live.grounded && !live.swim && !live.climbing && !live.mounted && !live.spinning ? sneakTarget(live.x, live.z, live.yaw) : null;
          if (sneak) {
            live.swingKind = 3;
            live.sneakStrike = true;
            live.sneakTargetId = sneak.id;
            live.yaw = Math.atan2(-(sneak.x - live.x), -(sneak.z - live.z));
            slamCue.current = 0;
            slamAirT.current = 0;
            playSlot("jumpSlashYell");
          }
          if (airSlam) {
            playSlot("jumpSlashYell");
            slamCue.current = 0;
            slamAirT.current = 0;
          } else live.combo = (step + 1) % 3;
          live.heavySeed = Math.random() * 1000;
          live.swinging = true;
          live.swingSeq = (live.swingSeq ?? 0) + 1; // NUM-245: smash targets count one hit per swing
          live.swingU = inFlurry ? flurryCarry : 0;
          beginMelee(spearNow);
          cutCue.current = 0;
          swingStruck = false;
          swingTap.current = false;
          if (live.blade !== "knife" && (!inFlurry || spearFlurry.count === 0) && (inFlurry || Math.random() < (spd > 7 ? 0.7 : 0.4))) sfx.yah(spd > 7);
        }
      }
      // Run 430 JUMP_DOUBLE: the queued second tick of a jump slash that landed on top of an enemy.
      for (let i = jumpSecond.length - 1; i >= 0; i--) {
        const q = jumpSecond[i]!;
        if (live.playT < q.at) continue;
        jumpSecond.splice(i, 1);
        const fp = live.foeTrack[q.id];
        strikeFoe(worldId, q.id, q.kind, 1, fp ? fp.x : live.x, fp ? fp.z : live.z, live.blade, 1, true);
      }
      live.jumpAtk = false;
      if (live.swinging && live.holding === "sword" && (g.hasSword || meleeGear()) && !live.spinning) {
        const t = live.swingU;
        const hitStart = melee.active && melee.spear && live.swingKind !== 3 ? 0.2 : 0.44;
        if (t > hitStart && t < 0.82 && (live.swingKind !== 3 || t >= 0.54)) melee.hitShown = true;
        // Run 108: foes were hit (impact sound, hit-stop) from u 0.14, during the wind-up, ~100 ms before the
        // blade was seen in front. Now from u 0.44, when the shown blade is well into the cut.
        if (t > hitStart && t < 0.82) {
          const fx = -Math.sin(live.yaw);
          const fz = -Math.cos(live.yaw);
          const spin = live.spinning;
          const giantReach = live.holding === "sword" && meleeGear() === "giant_glowing_sword" ? 0.65 : 0;
          live.slash = {
            x: live.x + fx * (spin ? 0.35 : 1.55 + giantReach * 0.45),
            z: live.z + fz * (spin ? 0.35 : 1.55 + giantReach * 0.45),
            r: (live.blade === "knife" ? 0.35 : spin ? 2.5 : 2.25) + giantReach,
          };
          // Run 427 JUMP_SLAM: only the landing chop hits, as a small circle round the blade's point of impact.
          if (live.swingKind === 3) {
            if (t < 0.54) live.slash = null;
            else {
              live.slash = { x: live.x + fx * 0.9, z: live.z + fz * 0.9, r: 3.1 };
              live.jumpAtk = true;
            }
          }
          // Run 32 contact frame: once per swing, as the blade crosses the front (u ~0.32), if no foe was struck,
          // test the tip against walls, stones and doors and play that material. Open air plays nothing.
          if (!swingTap.current && t > 0.5 && !spin) {
            swingTap.current = true;
            const tx = live.x + fx * 1.35, tz = live.z + fz * 1.35;
            // Run 452 (Payton t1304u): the blade passes through villagers, so they are not a solid for the sword's
            // contact test (no sparks / chips / thunk / hit-stop on them). Walking still bumps into them.
            const end = stepSolids(live.x, live.z, tx, tz, worldId, rt, null, false);
            if (!swingStruck && Math.hypot(end.x - tx, end.z - tz) > 0.18) {
              const mat = collideDoors(rt, PUZZLES[worldId], tx, tz)
                ? "metal"
                : nearestBlock(rt, tx, tz, 1.5) || isDungeon(worldId)
                  ? "stone"
                  : worldId === "meadow"
                    ? swordMaterial(tx, tz) // Run 437 SWORD_SPARKS: rocks and stone houses are stone, everything else is wood
                    : "wood";
              sfx.material(mat, live.swingKind >= 2);
              if (mat !== "wood") sparkAt(end.x + fx * 0.3, live.y + 1.0, end.z + fz * 0.3, mat === "metal" ? 10 : 9, -fx, -fz);
              else {
                chipAt(end.x + fx * 0.3, live.y + 1.0, end.z + fz * 0.3, 7, -fx, -fz);
                playSlot("woodThunk");
              }
              // Run 451 TREE_CHOP: a hit on a plain forest trunk cuts a notch (5-6 hits fell it).
              if (worldId === "meadow") chopHit(live.x + fx * BLADE_REACH, live.z + fz * BLADE_REACH, live.x, live.z);
              if (spearFlurry.phase !== "flurry") live.hitStop = Math.max(live.hitStop, 0.05);
            }
          }
        } else {
          live.slash = null;
        }
      } else if (!live.spinning) {
        live.slash = null;
      }
      // Run 155 MAGIC: the Fire Ring burst reads as one big slash to everything that listens for blades.
      {
        const fr = fireRingR();
        if (fr > 0 && live.fireRing) live.slash = { x: live.fireRing.x, z: live.fireRing.z, r: fr };
      }

      if (!isSwingHeld() && !wantThrow) throwLatch.current = false;
    }

    {
      // Run 419 SITTING (Payton): C / D-pad down sits or stands; standing still ~25 s sits him down by himself.
      // Outside `if (!freeze)` on purpose: live.sit is in the freeze list, so a seated hero's stand-up has to be
      // read here.
      const sitToggle = consumeSit();
      const blocked = paused || live.paused || Boolean(live.cine) || Boolean(live.talking) || live.doorMath;
      const canSit =
        !blocked && live.grounded && !live.mounted && !live.bigDaddy && !live.climbing && !live.swim && !live.house &&
        !live.zipping && !live.sled && !live.balloonRide && !live.hop && !live.bedLie && live.sleepPhase === "" && !live.swinging &&
        (live.groundSit || !live.sit);
      const r = stepSit(sitState.current, dt, {
        toggle: sitToggle,
        stick: Math.max(Math.abs(axes.throttle), Math.abs(axes.steer)),
        jump: peekJump(),
        canSit,
        seatSit: live.sit && !live.groundSit,
      });
      if (r === "sit") {
        live.groundSit = true;
        live.sit = true;
        live.speed = 0;
      } else if (r === "stand") {
        live.groundSit = false;
        live.sit = false;
        if (peekJump()) consumeJump();
      } else if (live.groundSit && (!canSit || blocked)) {
        live.groundSit = false;
        live.sit = false;
      }
    }

    const talk = consumeTalk() || (isTalkHeld() && !talkLatch.current);
    if (talk && live.shopDoor) live.shopDoor.skip = true; // Run 445: A skips the door cutscene
    if (isTalkHeld()) talkLatch.current = true;
    else talkLatch.current = false;
    const talkOn = Boolean(talk) && onSurface();
    // Run 154 LEAPFROG: talk by the boy starts the game; while it runs, JUMP vaults.
    const leapTook = worldId === "meadow" && Boolean(talk) && live.nearLeap && !live.leap && !freeze && !live.nearNpc;
    if (leapTook) startLeap();
    // Run 155 GEM_DIVE: talk by the diver pays him and he throws the gems in.
    if (worldId === "meadow" && Boolean(talk) && !leapTook && live.nearDiver && !dive.cur && !freeze && !live.nearNpc) startDive();
    // Run 155 SLED_HILL: the sled runs inside the freeze (like leapfrog); talk by the keeper pays for the pins.
    if (live.sled?.free) {
      if (!paused && !live.paused) {
        const jump = !peekJump() ? false : live.sled.hop < 0.05 && consumeJump();
        if (jump) sfx.sledHop();
        const fall = stepFreeSled(dt, { steer, throttle, jump, brake: isBrakeHeld() }, freeSledWorld, worldId);
        vy.current = fall;
      }
    } else if (worldId === "meadow") stepSled(dt, Boolean(talk) && !leapTook && !freeze);
    // NUM-245: weapon hits break bomb rocks and the grotto walls now that bombs are gone.
    if (!live.paused) smashRocksTick();
    // NUM-8 RAFT_SAIL (Run 532): board / sail / hop off the big-lake rafts.
    const raftTook = worldId === "meadow" && !live.house && !live.dungeon && stepRaft(dt, talkOn && !leapTook && !freeze && (live.raft >= 0 || !live.nearNpc), Boolean(freeze));
    if (worldId !== "meadow" || live.house || live.dungeon) { live.raft = -1; live.nearRaft = -1; }
    stepMagic(dt);
    stepCornMazeRun(dt, worldId);
    // Run 155 STOCKADE: the man outside, the guards, ninjas, lockup and crawl.
    if (worldId === "meadow") stepJail(dt, Boolean(talk) && !leapTook && !freeze && !live.nearDiver && !live.nearSledder);
    // Run 156 DEEPWOOD: the glades' logs, heart mushrooms and the stump chest.
    if (worldId === "meadow") stepDeep(dt, Boolean(talk) && !leapTook && !freeze);
    // Brief 20 phase 4: Waystone Hollow's way in / out.
    if (worldId === "meadow") stepWaystone(dt);
    // Brief 20 phase 8: the pond whirlpool down to the Reed Crypt.
    if (worldId === "meadow") stepPondSwirl(dt);
    else live.swirl = null;
    // Run 157 PANTRY: pick bananas / flowers, open the cook fire.
    // Run 161 SHIRT_OFF: villagers remark on the bare-chested hero.
    stepShirtReact(dt, Boolean(freeze) || Boolean(live.talking) || Boolean(live.leap));
    // NUM-8 FORAGE: wild mushrooms, flowers, herbs, berries, apples, bananas, acorns and pinecones all over the island.
    if (worldId === "meadow") stepForage(dt);
    // NUM-8 Phase 4: the Workshop on the Wind Cliff (gear lock, wind bells, the flyer's chest).
    if (worldId === "meadow" && ISLAND_ON) stepWindWorkshop(dt);
    if (worldId === "meadow") stepPantry(dt, Boolean(talk) && !leapTook && !freeze && !live.nearDiver && !live.nearSledder && !live.nearJailMan && !live.nearDeepChest);
    else {
      live.nearPick = null;
      live.nearCookFire = -1;
    }
    if (live.leap) stepLeap(dt, consumeJump() || (Boolean(talk) && !leapTook));
    const caveTalk = Boolean(talk) && stepOldroot(Boolean(talk));
    const paleTalk = Boolean(talk) && stepPale(Boolean(talk));
    const eventTalk = Boolean(talk) && stepEvents(Boolean(talk));
    const canyonTook = worldId === "meadow" && onSurface() && stepCanyon(talkOn);
    const regionTook = worldId === "meadow" && stepRegions(talkOn && !canyonTook);
    const shopTook = worldId === "meadow" && stepCastleShop((talkOn || (Boolean(talk) && live.realm === "market")) && !regionTook && !canyonTook);
    // Brief 20 phase 4: Garrow stands in Waystone Hollow (a realm), so talk works there too.
    if (talk && !raftTook && (onSurface() || live.realm === "waystone" || live.realm === "market") && !leapTook && !caveTalk && !paleTalk && !eventTalk && !canyonTook && !shopTook && !regionTook && !freeze && !live.doorMath && !live.zipping) {
      if (live.nearZip) {
        beginZip();
      } else if (live.balloonTicket) {
        // Run 177 OAKSTEAD_SMALL: Gale's balloon retired — burn leftover tickets from old saves.
        live.balloonTicket = false;
      } else if (!live.mounted && !live.nearNpc && live.nearPet === "cucco" && live.nearPetId && live.carry !== "cucco") {
        live.carry = "cucco";
        live.carryId = live.nearPetId;
        sfx.ok();
        live.listen = "You picked up a chicken.";
      } else if (live.carry === "cucco" && !live.nearNpc && !live.nearHouse && !live.nearChest && !live.nearMail) {
        live.henToss = 1;
      } else if (
        // Standing at the horse with a villager wandering past: the horse wins, because the prompt says "Mount · F"
        // whenever she's in reach. Talk used to always win, then the nearer one did, and on her left
        // side Ash stands nearer: F opened his talk quiz under a Mount prompt (Run 65, the left-side mount probe
        // flake). Step away from her to talk.
        live.nearNpc &&
        live.nearHorse &&
        !live.nearBike &&
        useGame.getState().hasHorse &&
        !live.mounted &&
        !live.bigDaddy &&
        live.mountT <= 0 &&
        live.mountCool <= 0 &&
        live.horseFlee < 0.08 &&
        Math.abs(live.speed) < 7
      ) {
        live.rideKind = "horse";
        live.mountT = 0.01;
        live.speed = 0;
        sfx.neigh();
      } else if (
        // In the saddle, F always gets you off (talk once you're down): Ash standing at the paddock used to
        // turn every dismount press into a chat quiz.
        live.mounted &&
        (live.nearHorse || live.nearBike)
      ) {
        live.mounted = false;
        live.mountT = 0;
        live.rideKind = "";
        live.mountCool = 1.4;
        sfx.engine?.(false, 0);
      } else if (live.nearAltar && live.house === "keep-hall") {
        const st = useGame.getState();
        if (live.nearAltar === "locked") {
          const info = pedestalStatus(st.gems, st.gemsPlaced);
          live.listen = info.message;
          sfx.thud();
        } else {
          st.placeGem(live.nearAltar as GemId);
          const after = useGame.getState();
          if (castleTrapDoorOpen(after.gemsPlaced)) {
            rumbleKind("bigImpact");
            live.listen = "All three Ancient Jewels glow! The castle floor trap door swings open to the Underground Vault!";
          } else {
            const info = pedestalStatus(after.gems, after.gemsPlaced);
            live.listen = `Jewel slotted! (${info.placedCount} of 3 placed)`;
          }
        }
        live.nearAltar = null;
      } else if (live.nearNpc) {
        // Run 143: a problem before the talk only sometimes (mathSpots.ts); it used to be every talk.
        if (isTraderId(live.nearNpc)) openTrader(live.nearNpc);
        else beginTalk(live.nearNpc);
      } else if (worldId === "meadow" && ISLAND_ON && !live.house && nearDuskspireDoor(live.x, live.z)) {
        duskspireReturn = true;
        live.house = "keep-hall";
        live.houseY = 0;
        live.x = 0;
        live.z = KEEP_Z + 6.8;
        live.y = 0;
        live.yaw = 0;
        live.speed = 0;
        sfx.doorOpen();
      } else if (worldId === "meadow" && ISLAND_ON && !live.house && nearSoundFerry(live.x, live.z)) {
        const ferry = nearSoundFerry(live.x, live.z)!;
        live.x = ferry.toX;
        live.z = ferry.toZ;
        live.y = heightAt(ferry.toX, ferry.toZ);
        live.yaw = ferry.toYaw;
        live.camYaw = ferry.toYaw;
        live.speed = 0;
        live.listen = "Sailed across The Middle Sound to " + ferry.destName + "!";
        sfx.doorOpen();
      } else if (worldId === "meadow" && ISLAND_ON && !live.house && alderhavenInteract(live.x, live.z)) {
        const act = alderhavenInteract(live.x, live.z)!;
        if (act.kind === "inn") {
          const gs = useGame.getState();
          useGame.setState({ hp: Math.max(gs.hp, 20) });
        }
        live.listen = act.text;
        sfx.doorOpen();
      } else if (worldId === "meadow" && ISLAND_ON && !live.house && !live.nearNpc && ALDERHAVEN_NPCS.some((n) => Math.hypot(live.x - n.x, live.z - n.z) < 3.6)) {
        const hitNpc = ALDERHAVEN_NPCS.find((n) => Math.hypot(live.x - n.x, live.z - n.z) < 3.6)!;
        live.listen = hitNpc.name + ": " + hitNpc.line;
      } else if (live.nearHouse && !live.house) {
        const hut = HOUSES.find((h) => h.id === live.nearHouse);
        if (hut && hut.locked) {
          live.listen = hut.lockSay || "The door is boarded.";
          sfx.thud();
        } else if (doorNeedsMath(live.nearHouse)) {
          noteMathAsked(`door:${live.nearHouse}`);
          useGame.getState().startDoorQuiz(live.nearHouse, "door");
        } else {
          // Run 143: solved once (saved), a free door, or foes near: the door just opens.
          beginDoorUse(live.nearHouse); // Run 448: same doorUse start; the stall's door adds a short cutscene (shopDoorCine.ts)
          sfx.doorOpen(); // Run 360: the door swings open (Run 457 ROUND13)
        }
      } else if (live.nearExit && live.house) {
        live.doorUse = { id: live.house, t: 0, dir: "out", opened: true };
        sfx.doorOpen(); // Run 457 ROUND13
      } else if (live.nearChest && live.nearChestLocked) {
        live.hint =
          live.nearChest === "flk"
            ? "Chained shut. Hit the wall with 3 dots first, then the one with 5."
            : "Locked tight. A small key would open it.";
        sfx.block(false);
      } else if (live.nearChest) {
        useGame.getState().startDoorQuiz(live.nearChest, "chest");
      } else if (live.nearCave) {
        beginRoomWarp("cavern", 0, 16.2, CAVE_MOUTH);
      } else if (live.nearGate) {
        const id = live.nearGate as WorldId;
        const mouth = TEMPLE_GATES.find((g) => g.world === id) ?? SECRET_MOUTHS.find((g) => g.world === id);
        beginRoomWarp(id, 0, 16.2, mouth ?? { x: live.x, z: live.z });
      } else if (live.nearDungeonExit && -Math.cos(live.yaw) > 0.3 && !(puzzle.current && nearestBlock(puzzle.current, live.x, live.z, 2.6))) {
        // Run 43: F leaves only facing back out (+z), and F at a stone beside the exit grabs the stone instead.
        // Marsh and crater come out in front of their own gate (dry ground on the stone trail, 4.5 m out from the
        // mouth; the meadow spawn yaw faces +z, away from the arch). Every other temple keeps the cavern mouth.
        // Grove and ridge come out of their own secret mouths too (they used to drop you at Sun Hollow's mouth).
        const own =
          worldId === "marsh" || worldId === "crater"
            ? TEMPLE_GATES.find((t) => t.world === worldId)
            : SECRET_MOUTHS.find((t) => t.world === worldId) ?? ARC_MOUTHS.find((t) => t.world === worldId) ?? null;
        // Brief 20 phase 5: the Cinder Pit comes out in Waystone Hollow, beside the shaft (its field arch is gone).
        if (worldId === "crater" && FIRE_NEEDS_WAYSTONE) beginRoomWarp("meadow", WAY_OUT.x, WAY_OUT.z, fieldActors(worldId).gate);
        else if (worldId === "marsh" && MARSH_BY_POND) beginRoomWarp("meadow", DOCK.x + 1.6, DOCK.z, fieldActors(worldId).gate); // brief 20 phase 8: out on the pond dock
        else if (worldId === "cavern" && FOREST_BY_ROOTS) beginRoomWarp("meadow", ROOT_OUT.x, ROOT_OUT.z, fieldActors(worldId).gate); // brief 20 phase 11: Mossy Hollow
        else if (worldId === "keep") beginRoomWarp("meadow", 0, KEEP_Z - 14, { x: 0, z: KEEP_Z - 12 });
        else if (worldId === "tower") { const o = towerOutSpot(); beginRoomWarp("meadow", o.x, o.z, fieldActors(worldId).gate); } // Run 252: out at the Far Tower's foot
        else if (own) {
          // Run 197 DOOR_FACING: out in front of the mouth along the way it faces (secret caves / later arches face the Field).
          const f = mouthFront(own, 4.5);
          beginRoomWarp("meadow", f.x, f.z, fieldActors(worldId).gate);
        } else beginRoomWarp("meadow", CAVE_MOUTH.x, CAVE_MOUTH.z + 3.6, fieldActors(worldId).gate);
      } else if (live.nearBike && !live.mounted && live.mountT <= 0 && Math.abs(live.speed) < 7) {
        live.rideKind = "bike";
        live.mountT = 0.01;
        live.speed = 0;
      } else if (live.nearHorse && g.hasHorse && !live.mounted && !live.bigDaddy && live.mountT <= 0 && Math.abs(live.speed) < 7 && live.horseFlee < 0.08) {
        live.rideKind = "horse";
        live.mountT = 0.01;
        live.speed = 0;
        sfx.neigh();
      } else if (live.mounted && (live.nearHorse || live.nearBike)) {
        live.mounted = false;
        live.mountT = 0;
        live.rideKind = "";
        live.mountCool = 1.4;
        sfx.engine?.(false, 0);
      } else if (!live.mounted && live.mountT <= 0 && g.hasHorse && Math.hypot(live.x - (live.horseX ?? 0), live.z - (live.horseZ ?? 0)) < 3.2 && Math.abs(live.speed) >= 7) {
        live.hint = "She's spooked. Walk up.";
        sfx.neigh();
      } else if (live.nearBed && live.house) {
        live.bed = live.nearBed;
        live.bedLie = true;
        live.bedT = 0;
        live.sleepPhase = "enter";
        live.sleepFade = 0;
      } else if (live.sit) {
        live.sit = false;
      } else if (live.nearChair && live.sitAt && Math.hypot(live.x - live.sitAt.x, live.z - live.sitAt.z) < 0.9) {
        live.sit = true;
        live.x = live.sitAt.x;
        live.z = live.sitAt.z;
        live.yaw = live.sitAt.yaw;
      } else if (live.nearMail) {
        useGame.getState().startDoorQuiz("mail", "mail");
      } else if (tryHiddenRead()) {
        sfx.ok();
      } else {
        // Nothing here took the press: leave it for the world's own talk spots (hidden nooks), which run later
        // in the frame and used to never see it.
        live.spareTalkT = live.playT;
      }
    } else if (talk && !onSurface() && live.realm !== "waystone" && !leapTook && !caveTalk && !paleTalk && !eventTalk && !shopTook && !regionTook && !freeze && !live.doorMath) {
      // Run 231: in a realm (treasure room, hideout...) the press above was eaten at the top of the controller and
      // nothing stamped it, so a realm's own talk spot (take the staff) only saw the second tap. Leave it as a spare.
      live.spareTalkT = live.playT;
    }

    if (!freeze && !live.roomWarp && !live.realmWarp && !live.house && worldId === "meadow") {
      watchRealm();
      watchCastleField();
      watchRidgeGate();
      watchFieldHub();
      watchRangeGate();
      watchIsleSled();
      watchIsleDeep();
      watchIsleWay();
      watchIsleOldroot();
      watchChart();
      tickEvents(dt);
      const dCave = Math.hypot(live.x - CAVE_MOUTH.x, live.z - CAVE_MOUTH.z);
      if (dCave < 1.16 && cavernMouthOpen()) beginRoomWarp("cavern", 0, 16.2, CAVE_MOUTH);
      else if (live.nearGate) {
        const id = live.nearGate as WorldId;
        const mouth = TEMPLE_GATES.find((n) => n.world === id) ?? SECRET_MOUTHS.find((n) => n.world === id);
        if (mouth && Math.hypot(live.x - mouth.x, live.z - mouth.z) < 1.16) {
          beginRoomWarp(id, 0, 16.2, mouth);
        }
      }
    }
    if (!freeze && !live.roomWarp && isDungeon(worldId)) {
      const gate = fieldActors(worldId).gate;
      // Run 43: walking out only counts heading back out (+z), and not while you're at a puzzle stone.
      // Crater's plate row is 2.2 m from the exit spot, so rounding a stone there used to throw you out of the temple.
      const outward = -Math.cos(live.yaw) > 0.3;
      const stoneBy = Boolean(puzzle.current && nearestBlock(puzzle.current, live.x, live.z, 3.0));
      const sealed = sealedIn(worldId, useGame.getState().worldsCleared);
      if (sealed && Math.hypot(live.x - gate.x, live.z - gate.z) < 1.6 && outward && sealedHintAt.current < live.playT - 6) {
        // Brief 20 phase 6: no way back up the shaft; the only way out is past the boss.
        sealedHintAt.current = live.playT;
        live.hint =
          worldId === "marsh"
            ? "No way back up the swirl. Find the Water Jewel - the way out is past the beast that guards it."
            : worldId === "cavern"
              ? "No way back up the roots. Find the Sun Jewel - the way out is past the beast that guards it."
              : "No way back up. Find the Fire Jewel - the way out is past the beast that guards it.";
      }
      if (!sealed && Math.hypot(live.x - gate.x, live.z - gate.z) < 1.18 && outward && !stoneBy) {
        const secret = SECRET_MOUTHS.find((m) => m.world === worldId);
        const own = worldId === "marsh" || worldId === "crater" ? TEMPLE_GATES.find((t) => t.world === worldId) : null;
        // Marsh/crater: out in front of their own gate (see the talk-key exit above). Others unchanged.
        // Brief 20 phase 5: the Cinder Pit comes out in Waystone Hollow, beside the shaft.
        if (worldId === "crater" && FIRE_NEEDS_WAYSTONE) beginRoomWarp("meadow", WAY_OUT.x, WAY_OUT.z, gate);
        else if (worldId === "marsh" && MARSH_BY_POND) beginRoomWarp("meadow", DOCK.x + 1.6, DOCK.z, gate); // brief 20 phase 8: the pond dock
        else if (worldId === "cavern" && FOREST_BY_ROOTS) beginRoomWarp("meadow", ROOT_OUT.x, ROOT_OUT.z, gate); // brief 20 phase 11: Mossy Hollow
        else if (worldId === "tower") { const o = towerOutSpot(); beginRoomWarp("meadow", o.x, o.z, gate); } // Run 252: out at the Far Tower's foot
        else if (own) { const f = mouthFront(own, 4.5); beginRoomWarp("meadow", f.x, f.z, gate); }
        else {
          // Run 197: the later temples (lake, grave, ...) walked out at Sun Hollow's old cave mouth; now each comes out
          // in front of its own Field door, along the way that door faces.
          const back = secret ?? ARC_MOUTHS.find((m) => m.world === worldId);
          if (back) {
            const f = mouthFront(back, 3.6);
            beginRoomWarp("meadow", f.x, f.z, gate);
          } else beginRoomWarp("meadow", CAVE_MOUTH.x, CAVE_MOUTH.z + 3.6, gate);
        }
      }
    }
    // The temple jewel: walking onto its pedestal claims it through hooks.onGate (jewel + that temple's relic,
    // once each). Nothing in the 3D game called onGate, so neither the jewels nor the suits/lantern could be won.
    if (!isDungeon(worldId)) gemTaken.current = false;
    if (!freeze && !live.roomWarp && isDungeon(worldId) && !gemTaken.current) {
      const gs0 = useGame.getState();
      const spot = dungeonGemSpot(worldId, gs0.gems, gs0.quests, gs0.worldsCleared.includes(worldId), gs0.defeated[worldId]);
      if (spot && Math.hypot(live.x - spot.x, live.z - spot.z) < 1.4) {
        gemTaken.current = true;
        sfx.chime();
        hooks.onGate();
      }
    }
    // MALVERAK_BOSS: when the king in the keep falls, the story flag is set (the ending cutscene waits on it), the
    // keep counts as cleared, and after a short beat the hero walks out into the meadow where the ending plays.
    if (worldId === "keep") {
      const gk = useGame.getState();
      if ((gk.defeated.keep ?? []).includes("keep-malverak")) {
        if (malverakWin < 0) {
          malverakWin = live.playT;
          gk.setQuest(MALVERAK_BEATEN, 1);
          if (!gk.worldsCleared.includes("keep")) useGame.setState({ worldsCleared: [...gk.worldsCleared, "keep"] });
          live.banner = "King Malverak is beaten!";
          live.hint = "The crown stone goes dark. The stolen light flies home.";
          sfx.chime();
        } else if (!live.roomWarp && live.playT - malverakWin > 4.2) {
          beginRoomWarp("meadow", 0, KEEP_Z - 14, { x: 0, z: KEEP_Z - 12 });
        }
      }
    } else malverakWin = -1;
    if (!freeze && !live.roomWarp && (worldId === "grove" || worldId === "ridge")) {
      const z = lastRoomZ(worldId);
      if (Math.abs(live.x) < 3.2 && Math.abs(live.z - z) < 2.6 && !live.secretGot) {
        const gg = useGame.getState();
        if (worldId === "grove" && !((gg.quests?.groveSecretPurse ?? 0) > 0)) {
          // NUM-88 (Kal: "I don't like throwing axes. I completely take them from the game."): the Grove's hidden
          // prize is a coin purse now, given once per file.
          gg.setQuest("groveSecretPurse", 1);
          gg.addCoins(50);
          live.secretGot = 4;
          live.hint = "A hidden coin purse! 50 coins.";
          sfx.secretFound();
        } else if (worldId === "ridge" && !gg.hasGlider) {
          gg.grantGlider();
          live.secretGot = 4;
          live.hint = "A wind cloth. Jump off something high. Up goes up. Down goes down.";
          sfx.secretFound();
        } else if (worldId === "ridge" && (gg.quests?.wsChest ?? 0) > 0 && gg.grantHeartContainer("ridgeKiteSpare")) {
          // NUM-8 Phase 4: the Wind Cliff workshop already gave this file the kite, so the ridge prize is a heart.
          live.secretGot = 4;
          revealItem("container", true);
          live.hint = "You already have a kite, so the wind left you a Golden Heart.";
          sfx.secretFound();
        }
      }
    }

    // Dismount: step down beside her instead of standing inside the horse. Left side first (the mounting side),
    // the right if that is blocked; the step is a short eased slide through the normal collision so it can never
    // end inside a wall. A warp or world change clears it.
    if (wasMounted.current && !live.mounted && !live.roomWarp && live.horseX != null && live.horseZ != null) {
      const hx = live.horseX;
      const hz = live.horseZ;
      if (Math.hypot(live.x - hx, live.z - hz) < 0.6) {
        const rx = Math.cos(live.yaw);
        const rz = -Math.sin(live.yaw);
        let best: { x: number; z: number } | null = null;
        for (const side of [-1, 1]) {
          const tx = hx + rx * side * 1.25;
          const tz = hz + rz * side * 1.25;
          const hit = stepSolids(live.x, live.z, tx, tz, worldId, rt, null);
          if (Math.hypot(hit.x - tx, hit.z - tz) < 0.08) {
            best = { x: tx, z: tz };
            break;
          }
          if (!best || Math.hypot(hit.x - hx, hit.z - hz) > Math.hypot(best.x - hx, best.z - hz)) best = { x: hit.x, z: hit.z };
        }
        if (!best || Math.hypot(best.x - hx, best.z - hz) <= 0.5) best = { x: live.x, z: live.z };
        dismount.current = { fx: live.x, fz: live.z, tx: best.x, tz: best.z, t: 0, lx: live.x, lz: live.z };
        live.dismountT = 0.01;
      }
    }
    wasMounted.current = live.mounted;
    if (dismount.current) {
      const dm = dismount.current;
      // Anything else that moved the hero since our last step (a warp, a world change, a knockback) wins.
      if (live.mounted || live.roomWarp || live.warpTo || Math.hypot(live.x - dm.lx, live.z - dm.lz) > 1.0) dismount.current = null;
      else {
        // The mount played backwards (~0.8 s, input locked): swing the leg back over, then step down beside her.
        dm.t = Math.min(1, dm.t + dt / 0.8);
        live.dismountT = Math.max(0.01, dm.t);
        const k = Math.min(1, Math.max(0, (dm.t - 0.25) / 0.45));
        const e = k * k * (3 - 2 * k);
        live.x = dm.fx + (dm.tx - dm.fx) * e;
        live.z = dm.fz + (dm.tz - dm.fz) * e;
        live.speed = 0;
        dm.lx = live.x;
        dm.lz = live.z;
        if (dm.t >= 1) dismount.current = null;
      }
    }
    if (!dismount.current) live.dismountT = 0;
    // Steps follow the distance actually covered: pushing into a wall no longer plays footsteps on the spot,
    // and riding leaves the hoofbeats to the horse instead of layering boot steps under them.
    // Run 177 ZTARGET_STRAFE: pure sidestep still plants boot steps (live.speed can be ~0 while locked).
    if (!freeze && live.grounded && !live.climbing && !live.zipping && !live.mounted && !live.bigDaddy && live.groundSpeed > 0.7 && Math.max(Math.abs(live.speed), Math.abs(live.strafe)) > 0.7) {
      const spd = Math.min(Math.max(Math.abs(live.speed), Math.abs(live.strafe)), live.groundSpeed);
      // Steps land on the animation's own heel strikes (leg at full forward swing), not on a separate timer.
      // Brief ground-speed blips (bumping into a wall, a collision push-out) must not tick steps: need ~0.2 s of real motion.
      moveT.current += dt;
      const contacts = moveT.current > 0.2 ? footContacts(stepAcc.current, live.footPhase, live.groundSpeed) : 0;
      stepAcc.current = live.footPhase;
      if (contacts > 0) {
        // NUM-166 (Kal): each ground (grass, dirt, sand, rock, stone, wood, snow, water) plays its own step sound.
        const kind = stepGroundAt(live.x, live.z, worldId, { indoor: Boolean(live.house), house: live.house, realm: live.realm, dungeon: live.dungeon });
        const running = spd > 8.2;
        sfx.step(kind, running);
        if (kind === "sand" || kind === "snow" || kind === "dirt") heroFootstep(group, worldId, contacts);
        if (kind === "grass" && running && Math.random() < 0.3) sfx.rustle();
        if (kind === "water") {
          // Speckles, droplets and rings for each plant come from waterFx (HeroWaterFx), synced to the same strike.
          if (running) sfx.splash();
        // Dust only on dry ground: dirt paths, and outdoor stone when running. Grass and temple floors stay clean.
        } else if ((kind === "dirt" && running) || (kind === "stone" && running && !isDungeon(worldId))) {
          puffAt(live.x, live.z, live.y + 0.05, false);
        }
      }
    } else {
      stepAcc.current = live.footPhase;
      moveT.current = 0;
    }

    }
    if (consumeCamAlign()) orbit.current = 0;
    // Run 277 CAM_SAFETY (Payton: "I can move but I can't see myself"): a cutscene shot camera left behind with no
    // cutscene running froze the view far from the hero. Outside a cutscene, a shot camera that sits far from him
    // (or that he has walked well away from) is dropped and the chase camera snaps back behind him.
    if (live.shotCam && !live.cine && !live.dragonRide) {
      const sc = live.shotCam;
      const far = Math.hypot(sc.x - live.x, sc.y - live.y, sc.z - live.z) > STALE_SHOT_FAR;
      // Wall-clock seconds, so a slow or hitched device (clamped frame dt) still recovers promptly.
      const nowS = performance.now() / 1000;
      if (!staleShot.on) { staleShot.on = true; staleShot.t0 = nowS; staleShot.x = live.x; staleShot.z = live.z; }
      staleShot.t = nowS - staleShot.t0;
      const walked = Math.hypot(live.x - staleShot.x, live.z - staleShot.z) > STALE_SHOT_WALK;
      if ((far && staleShot.t > 0.5) || (walked && staleShot.t > 2.5)) {
        live.shotCam = null;
        staleShot.on = false;
        boot.current = true;
        camSnapBack.on = true;
        orbit.current = 0;
      }
    } else staleShot.on = false;
    if (!aiming()) {
      aimOn.v = false;
    }
    if (!(live.ocarina && !live.mounted && !live.house && !live.swim) && !(live.bottleLook > 0.15 && !live.mounted && !live.house && !live.swim)) songCamOn.v = false;

    const wpCam = worldId === "meadow" && onSurface() && !live.house && !live.shotCam && !live.balloonRide ? grottoCam(live.x, live.z, live.y, live.cave) : null; // Run 228: cozy fixed grotto cam
    // Run 158 BALLOON_CHART: the camera sits where his eyes are while he reads Gale's map, so his hair is hidden.
    if (group.current) group.current.visible = !(live.balloonRide && live.balloonMap);
    if (!(worldId === "meadow" && marketCamOn())) mktCam.current = false;
    restoreKneeCameraFov(); // NUM-186
    if (live.balloonRide && (live.balloonMap || live.balloonFlying)) {
      // Run 152 BALLOON: the map pulls the camera way up over the balloon; in flight it rides behind and above.
      const desired = camDesired.current;
      // Run 158 BALLOON_CHART: the camera leans in over the hero's shoulder onto Gale's held parchment.
      const pose = live.balloonMap ? chartPose() : null;
      if (pose) desired.copy(pose.eye);
      else {
        const hx = live.balloonTo.x - live.balloonFrom.x;
        const hz = live.balloonTo.z - live.balloonFrom.z;
        const hd = Math.hypot(hx, hz) || 1;
        desired.set(live.x - (hx / hd) * 16, live.y + 9, live.z - (hz / hd) * 16);
      }
      camera.position.lerp(desired, 1 - Math.exp(-dt * (live.balloonMap ? 3.2 : 2.4)));
      if (pose) camera.lookAt(pose.c);
      else camera.lookAt(live.x, live.y + 4, live.z);
    } else if (live.shotCam) {
      aimOn.v = false;
      camera.position.set(live.shotCam.x, live.shotCam.y, live.shotCam.z);
      camera.lookAt(live.shotCam.lx, live.shotCam.ly, live.shotCam.lz);
      mktCam.current = false;
    } else if (aiming()) {
      // Run 341 BOW_AIM_PLAY: close over the right shoulder, looking exactly where the aim points (yaw + tilt).
      // In the air (falling or kite-gliding) the camera slides right in beside the bow so its tip and the sight line show.
      const cdt = Math.min(0.05, live.realDt > 0 ? live.realDt : dt);
      live.aimAirU = airBlend(live.aimAirU, !live.grounded || live.gliding, cdt);
      const co = aimCamOffset(live.aimAirU);
      const afx = -Math.sin(live.yaw), afz = -Math.cos(live.yaw);
      const arx = Math.cos(live.yaw), arz = -Math.sin(live.yaw);
      aimPose.eye.set(live.x - afx * co.back + arx * co.right, live.y + co.up, live.z - afz * co.back + arz * co.right);
      const gd = aimDirection(live.yaw, live.aimPitch);
      aimDirGoal.set(gd.x, gd.y, gd.z);
      if (!aimOn.v) camera.getWorldDirection(aimDirV);
      aimOn.v = true;
      songCamOn.v = false;
      orbit.current = 0;
      camera.position.lerp(aimPose.eye, 1 - Math.exp(-cdt * (9 + 26 * live.aimAirU)));
      aimDirV.lerp(aimDirGoal, 1 - Math.exp(-cdt * 16)).normalize();
      aimLook.copy(camera.position).addScaledVector(aimDirV, 30);
      camera.lookAt(aimLook);
      mktCam.current = false;
      // The ray from the camera through the centre of the screen: where the shot will go.
      const dead = useGame.getState().defeated[worldId] ?? [];
      const alive: { x: number; z: number }[] = [];
      for (const id in live.foeTrack) if ((live.foeHp[id] ?? 1) > 0 && !dead.includes(id)) alive.push(live.foeTrack[id]!);
      const hit = castAimRay(
        camera.position,
        aimDirV,
        {
          ground: heightAt,
          foe: (x, y, z) => {
            for (const f of alive) {
              const gy = heightAt(f.x, f.z);
              if (Math.hypot(x - f.x, z - f.z) < FOE_AIM_RADIUS && y < gy + FOE_AIM_HEIGHT && y > gy - 0.15) return true;
            }
            return false;
          },
          solid: (x, z) => {
            const h = collideHouses(x, z, worldId);
            if (h && Math.hypot(h.x - x, h.z - z) > 0.01) return true;
            const k = collideKeep(x, z);
            if (k && Math.hypot(k.x - x, k.z - z) > 0.01) return true;
            const v = collideVillage(x, z);
            return Boolean(v && Math.hypot(v.x - x, v.z - z) > 0.01);
          },
        },
        60,
        1.4,
      );
      live.aimHit = { ...hit, t: live.playT };
      if (live.bowAt && live.playT - live.bowAt.t < 0.3) {
        // The sight line runs straight from the bow (today's hero position + the grip's offset) to the target point;
        // the arrow's arc is solved to land there.
        const gx = live.x + live.bowOff.x, gy = live.y + live.bowOff.y, gz = live.z + live.bowOff.z;
        const ln = Math.hypot(hit.x - gx, hit.y - gy, hit.z - gz) || 1;
        live.aimShot = { ox: gx, oy: gy, oz: gz, dx: (hit.x - gx) / ln, dy: (hit.y - gy) / ln, dz: (hit.z - gz) / ln, t: live.playT };
      }
    } else if (live.ocarina && !live.mounted && !live.house && !live.swim) {
      // Run 176 SONG_PLAY: close on the hero's face and hands on the ocarina/flute, gentle sway (OoT play camera).
      const fy = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
      const rx = Math.cos(live.yaw), rz = -Math.sin(live.yaw);
      const sway = Math.sin(live.playT * 1.35) * 0.08;
      const bob = Math.sin(live.playT * 2.1) * 0.04;
      const eye = camDesired.current;
      // Run 177 SONG_CLOSE: a bit nearer on face + hands (was 1.15 back / 0.42 side).
      eye.set(
        live.x + fy * 0.92 + rx * (0.36 + sway),
        live.y + 1.7 + bob,
        live.z + fz * 0.92 + rz * (0.36 + sway),
      );
      const lx = live.x + fy * 0.12 + rx * 0.1;
      const ly = live.y + 1.6 + bob * 0.5;
      const lz = live.z + fz * 0.12 + rz * 0.1;
      if (!songCamOn.v) songLook.set(lx, ly, lz);
      songCamOn.v = true;
      aimOn.v = false;
      camera.position.lerp(eye, 1 - Math.exp(-dt * 7));
      songLookTarget.set(lx, ly, lz);
      songLook.lerp(songLookTarget, 1 - Math.exp(-dt * 9));
      camera.lookAt(songLook);
      mktCam.current = false;
    } else if (live.bottleLook > 0.15 && !live.mounted && !live.house && !live.swim && !live.ocarina) {
      // Run 177 BOTTLE_LOOK: close on face + bottle after a catch (hand swipe then peer into the glass).
      const fy = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
      const rx = Math.cos(live.yaw), rz = -Math.sin(live.yaw);
      const eye = camDesired.current;
      eye.set(
        live.x + fy * 1.05 + rx * 0.55,
        live.y + 1.62,
        live.z + fz * 1.05 + rz * 0.55,
      );
      const lx = live.x + fy * 0.2 + rx * 0.22;
      const ly = live.y + 1.42;
      const lz = live.z + fz * 0.2 + rz * 0.22;
      if (!songCamOn.v) songLook.set(lx, ly, lz);
      songCamOn.v = true;
      aimOn.v = false;
      camera.position.lerp(eye, 1 - Math.exp(-dt * 6.5));
      songLookTarget.set(lx, ly, lz);
      songLook.lerp(songLookTarget, 1 - Math.exp(-dt * 8));
      camera.lookAt(songLook);
      mktCam.current = false;
    } else if (worldId === "meadow" && live.cine && wayCineCam()) {
      // Brief 20 phase 5: the Waystone Hollow cutscene camera (walk-in wide shot, two-shot, down the shaft).
      const wc = wayCineCam()!;
      const desired = camDesired.current;
      desired.set(wc.x, wc.y, wc.z);
      camera.position.lerp(desired, 1 - Math.exp(-dt * wc.k));
      camera.lookAt(wc.lx, wc.ly, wc.lz);
      mktCam.current = false;
    } else if (wpCam) {
      const desired = camDesired.current;
      desired.set(wpCam.x, wpCam.y, wpCam.z);
      camera.position.lerp(desired, 1 - Math.exp(-dt * 5));
      camera.lookAt(wpCam.lx, wpCam.ly, wpCam.lz);
      mktCam.current = false;
    } else if (worldId === "meadow" && marketCamOn()) {
      // Run 158 b18 THE MARKET (OoT Castle Town): arriving, the camera hangs high and wide behind him over the lane
      // between two houses and lowers as he walks in; in the square it stays at the fountain and only turns to
      // watch him.
      const mode = marketCamOn();
      marketArrive.t += dt;
      const desired = camDesired.current;
      if (mode === "lane") marketLaneCam(desired);
      else desired.set(MARKET_CAM.x, MARKET_CAM.y, MARKET_CAM.z);
      const first = !mktCam.current;
      if (first) camera.position.copy(desired);
      else camera.position.lerp(desired, 1 - Math.exp(-dt * (mode === "lane" ? 3 : 2.2)));
      mktCam.current = true;
      camera.lookAt(live.x, live.y + 1.1, live.z);
      // The stick walks him relative to this view (up = away from the camera). While the stick is held through a
      // camera change the old direction is kept (OoT), so walking in from the lane does not flip him around.
      const vx = live.x - camera.position.x;
      const vz = live.z - camera.position.z;
      if ((first || Math.hypot(throttle, rawSteer) < 0.15) && Math.hypot(vx, vz) > 0.8) orbit.current = Math.atan2(-vx, -vz) - live.yaw;
    } else if (live.flyover) {
      const f = live.flyover;
      f.t += dt;
      const plat = heightAt(TREE_HOME.x, TREE_HOME.z) + TREE_HOUSE_H;
      const doorZ = TREE_HOME.z + TREE_HD;
      const hx = live.x;
      const hy = live.y + 1.35;
      const hz = live.z;
      const tw = { ...vPull(6.5, -150.1) };
      const ty = heightAt(tw.x, tw.z);
      const shots: { t: number; x: number; y: number; z: number; lx: number; ly: number; lz: number; wave: boolean; face: boolean }[] = [
        { t: 0, x: TREE_HOME.x, y: plat + 1.4, z: TREE_HOME.z + 1.15, lx: TREE_HOME.x, ly: plat + 1.35, lz: doorZ + 1, wave: false, face: false },
        { t: 1.7, x: TREE_HOME.x, y: plat + 1.5, z: doorZ + 2.4, lx: hx, ly: hy, lz: hz, wave: false, face: true },
        { t: 3.1, x: hx + 1.7, y: plat + 1.7, z: hz + 2.3, lx: hx, ly: hy, lz: hz, wave: false, face: true },
        { t: 5.4, x: TREE_HOME.x + 16, y: plat + 8, z: TREE_HOME.z + 10, lx: TREE_HOME.x - 8, ly: plat + 6, lz: TREE_HOME.z, wave: false, face: false },
        { t: 7.2, x: TREE_HOME.x + 10, y: plat + 20, z: TREE_HOME.z + 26, lx: VX, ly: heightAt(VX, VZ) + 6, lz: VZ, wave: false, face: false },
        { t: 9.0, x: TREE_HOME.x + 18, y: heightAt(TREE_HOME.x + 18, TREE_HOME.z + 22) + 3.2, z: TREE_HOME.z + 22, lx: VX, ly: heightAt(VX, VZ) + 2, lz: VZ + 6, wave: false, face: false },
        { t: 10.6, x: tw.x + 0.15, y: ty + 1.25, z: tw.z + 1.7, lx: tw.x, ly: ty + 1.12, lz: tw.z, wave: true, face: false },
        { t: 12.4, x: tw.x + 0.15, y: ty + 1.25, z: tw.z + 1.7, lx: tw.x, ly: ty + 1.12, lz: tw.z, wave: true, face: false },
      ];
      let i = 0;
      while (i < shots.length - 2 && f.t > shots[i + 1]!.t) i++;
      const a = shots[i]!;
      const b = shots[Math.min(shots.length - 1, i + 1)]!;
      const u = Math.min(1, Math.max(0, (f.t - a.t) / Math.max(0.01, b.t - a.t)));
      const e = u * u * (3 - 2 * u);
      camera.position.set(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, a.z + (b.z - a.z) * e);
      camera.lookAt(a.lx + (b.lx - a.lx) * e, a.ly + (b.ly - a.ly) * e, a.lz + (b.lz - a.lz) * e);
      live.flyWave = b.wave ? "tallow" : null;
      if (a.face || b.face) live.yaw = Math.PI;
      live.sleepFade = f.t > 11.6 ? Math.min(1, (f.t - 11.6) / 0.7) : 0;
      if (f.t > 12.6) {
        live.flyover = null;
        live.flyWave = null;
        live.sleepFade = 0;
      }
    } else if (live.ceremony) {
      live.ceremony.t += dt;
      const u = Math.min(1, live.ceremony.t / 8.4);
      const fx = -Math.sin(live.yaw);
      const fz = -Math.cos(live.yaw);
      // Run 148 GEM_FRAME: from 2.55 m up at 2.15 m the raised jewel sat behind his head at the top edge; lower and
      // a little further, aimed higher, the held-up jewel shows over him.
      camera.position.set(live.x + fx * 2.7, live.y + 1.55, live.z + fz * 2.7);
      camera.lookAt(live.x - fx * 0.15, live.y + 2.0, live.z - fz * 0.15);
      live.getItem = u > 0.35 && u < 0.82 ? (live.ceremony.gem === "all" ? "emerald" : live.ceremony.gem) : null;
      if (live.ceremony.t > 9.2) {
        // Run 149 FINISHABLE: the third jewel set starts the "false dawn" story (it could never play before).
        if (live.ceremony.gem === "all" && !(useGame.getState().metNpcs ?? []).includes("false-dawn")) live.storyCue = "false-dawn";
        live.ceremony = null;
        live.getItem = null;
      }
    } else if (live.leap) {
      // Run 154 LEAPFROG: side-on two-shot of hero and boy, a little above.
      const b = boyAt(live.leap);
      const mx = (live.x + b.x) * 0.5, mz = (live.z + b.z) * 0.5;
      const desired = camDesired.current;
      desired.set(mx - LEAP_AX.z * 6.2, live.y + 2.7, mz + LEAP_AX.x * 6.2);
      camera.position.lerp(desired, 1 - Math.exp(-dt * 3.5));
      camera.lookAt(mx, heightAt(mx, mz) + 0.9, mz);
    } else if (live.chestOpen) {
      const ch = live.chestOpen;
      const dx = ch.x - live.x;
      const dz = ch.z - live.z;
      const len = Math.hypot(dx, dz) || 1;
      const desired = camDesired.current;
      // Run 108: the camera stayed behind him the whole time, so his back hid the open chest, the item held up and
      // his face. Over his shoulder for the lid and the reach, then it swings ~125 deg round to his front-side
      // (eased, from chest t 0.75), back and up enough to look over the open chest at his face and the find.
      const sw = Math.min(1, Math.max(0, (ch.t - (chestKindOf(ch) === "big" ? 1.55 : 0.5)) / 0.6));
      const e = sw * sw * (3 - 2 * sw);
      // Run 436 BIG_CHEST_SPIN (Payton): for a big chest the camera keeps circling him, fast, the whole time he opens it
      // and tucks the find in his pocket. Small chests keep the old swing to his front-side.
      const a = chestKindOf(ch) === "big" ? ch.t * 2.6 : e * 2.2;
      const bx = -dx / len, bz = -dz / len;
      const ox = bx * Math.cos(a) + bz * Math.sin(a), oz = -bx * Math.sin(a) + bz * Math.cos(a);
      // Run 441 BIG_CHEST_CAM: wider (6 m) and higher (4.0 m, at least 1.2 m above the open lid, which tops out ~2.7 m)
      const bigChest = chestKindOf(ch) === "big";
      const rad = bigChest ? 6.0 : 3.1 + e * 1.1;
      desired.set(live.x + ox * rad, live.y + (bigChest ? 4.0 : 2.05 + e * 0.3), live.z + oz * rad);
      // Run 436 BIG_CHEST_SPIN: at 4.2 the camera lagged ~0.7 rad behind the circling target and cut inside the circle;
      // 18 tracks it closely so the spin really goes round him.
      camera.position.lerp(desired, 1 - Math.exp(-dt * (chestKindOf(ch) === "big" ? 18 : 4.2)));
      camera.lookAt((live.x + ch.x) * 0.5 * (1 - e) + live.x * e, live.y + 1.05 + e * 0.35, (live.z + ch.z) * 0.5 * (1 - e) + live.z * e);
    } else if (!live.house && !live.mounted && !live.swim && (bigFind() || itemSwing.current > 0)) {
      // Run 137: a big find that is not from a chest (a gift, a reward) left the chase camera behind him: you saw his
      // back and two fists in the air, never his face or the find. Orbit (not a straight lerp, which ran through his
      // head) round to his front-left, so the held-up find and his face read above the item card; orbit
      // back behind him when the card closes (the chest path above does the same after the lid).
      const want = bigFind() ? 1 : 0;
      itemSwing.current += (want - itemSwing.current) * (1 - Math.exp(-dt * 3.2));
      if (!want && itemSwing.current < 0.03) itemSwing.current = 0;
      const u = itemSwing.current;
      const e = u * u * (3 - 2 * u);
      const fx = -Math.sin(live.yaw);
      const fz = -Math.cos(live.yaw);
      const a = Math.PI - e * (Math.PI - 0.6);
      const ox = fx * Math.cos(a) - fz * Math.sin(a);
      const oz = fx * Math.sin(a) + fz * Math.cos(a);
      const r = camDist.current + (4.1 - camDist.current) * e;
      camera.position.set(live.x + ox * r, live.y + 2.35 - 0.2 * e, live.z + oz * r);
      camera.lookAt(live.x, live.y + 1.32 - 0.25 * e, live.z);
    } else if (live.talking && live.talkNpc && live.npcPos[live.talkNpc] && (!live.house || talkNear(live.npcPos[live.talkNpc]!))) {
      const who = live.npcPos[live.talkNpc]!;
      // Run 137: over the hero's shoulder onto the NPC. The old side-on two-shot (3.6 m out from the midpoint) put
      // the hero's big head over a third of a 4:3 iPad frame and the NPC low, half behind the talk box. Now the
      // camera stands behind and to the side of the hero and aims a little past and below the NPC's face, so the
      // face sits in the upper middle, clear of the box, and the hero's head and shoulder stay at the frame edge.
      const dx = live.x - who.x;
      const dz = live.z - who.z;
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      // Same side as the old two-shot.
      const sx = -uz;
      const sz = ux;
      const tc = (import.meta.env.DEV ? (window as unknown as { __talkCam?: Record<string, number> }).__talkCam : null) ?? {};
      // Run 139: indoors too (the house chase camera showed Pip from behind, past a wall). A tighter shoulder shot
      // there, kept inside the room's walls.
      const hut = live.house ? HOUSES.find((h) => h.id === live.house) : null;
      const back = tc.back ?? (hut ? 1.4 : 1.5);
      const side = tc.side ?? (hut ? 1.45 : 1.75);
      // Run 141: someone on a step (Bess behind her counter) lifts the aim and the camera with her.
      const lift = TALK_LIFT[live.talkNpc] ?? 0;
      // Run 147z: hero and villagers now stand on the ground (were ~0.22 m sunk), so camera and aim come up with them.
      const up = (tc.up ?? (hut ? 1.8 : 1.85)) + lift + 0.22;
      const face = (hut ? live.y : heightAt(who.x, who.z)) + (who.kid ? 0.95 + 0.17 : 1.32 + 0.21) + lift;
      const desired = camDesired.current;
      let sd = 1;
      desired.set(live.x + ux * back + sx * side, live.y + up, live.z + uz * back + sz * side);
      if (hut) {
        // Inside the walls and clear of furniture (a wardrobe swallowed the camera at Pip's): try this shoulder,
        // the other one, then both a little closer. Picked once per talk (a few rays), not every frame.
        const key = live.talkNpc + "@" + hut.id + "@" + Math.round(live.x * 2) + "," + Math.round(live.z * 2);
        if (talkPick.current.key !== key) {
          const { hx, hz } = interiorHalf(hut);
          const inside = (x: number, z: number) => Math.abs(x - hut.x) < hx - 0.35 && Math.abs(z - hut.z) < hz - 0.35;
          let best: [number, number, number] = [1, 1, -1];
          for (const k of [1, 0.75, 0.5, 0.3]) {
            for (const sg of [1, -1]) {
              const cx = live.x + ux * back * k + sx * side * sg;
              const cz = live.z + uz * back * k + sz * side * sg;
              if (!inside(cx, cz)) continue;
              _talkTry.set(cx, live.y + up, cz);
              const free = Math.min(
                sightFree(camRay.current, camera, scene, group.current, live.x, live.y + 1.35, live.z, _talkTry),
                sightFree(camRay.current, camera, scene, group.current, who.x, face, who.z, _talkTry),
              );
              if (free > best[2] + 0.01) best = [sg, k, free];
              if (free >= 1) break;
            }
            if (best[2] >= 1) break;
          }
          talkPick.current = { key, sg: best[0], k: best[1] };
        }
        const { sg, k } = talkPick.current;
        sd = sg;
        desired.set(live.x + ux * back * k + sx * side * sg, live.y + up, live.z + uz * back * k + sz * side * sg);
        const { hx, hz } = interiorHalf(hut);
        desired.x = Math.max(hut.x - hx + 0.35, Math.min(hut.x + hx - 0.35, desired.x));
        desired.z = Math.max(hut.z - hz + 0.35, Math.min(hut.z + hz - 0.35, desired.z));
      }
      camera.position.lerp(desired, 1 - Math.exp(-dt * 3.4));
      const tx = tc.tx ?? 0.52;
      const ty = tc.ty ?? 0.38;
      camera.lookAt(who.x + sx * tx * sd, face - ty, who.z + sz * tx * sd);
    } else if (kneeLive.playing && kneeLive.match) { // NUM-186 KNEE BALL
      updateKneeCamera(camera, orbit, dt, heightAt);
    } else {
    const lookAmt = lookAxes();
    const lookDragX = lookDrag.x; // Run 498: read before the consume below
    const lookDragY = lookDrag.y;
    if (aiming()) {
      orbit.current = 0; // Run 341: the drag and Q / T turned the aim already (see bowRoot)
    } else {
      orbit.current += lookAmt * dt * 1.6 + padAwareLookX(lookDrag.x, padLookX.v, invertRightStickX()); // NUM-119
      // NUM-119: the pad share of lookDrag.y is flipped by default so right stick up looks up (Invert Right Stick Y off).
      camPitch.current = clampPitch(camPitch.current + padAwareLookY(lookDrag.y, padLookY.v, invertRightStickY()), lookBaseElev.current); // NUM-87 LOOK_UP: all the way up
    }
    lookDrag.x = 0;
    lookDrag.y = 0;
    padLookY.v = 0;
    padLookX.v = 0; // NUM-119
    const lockOn = Boolean(live.lock && live.lock.kind !== "focus" && !live.house && !live.zipping);
    // Run 498 CAMERA_BEHIND (NUM-41, Payton CAMERA_BEHIND_418): BotW-like auto-follow. Running forward with no manual
    // camera input for ~0.6 s, the orbit eases gently back to behind him. Manual look (drag, touch, right stick, Q/T)
    // always wins and restarts the delay; strafing, backpedalling, lock-on, climbing and gliding pause it.
    {
      const manualCam = Math.abs(lookAmt) > 0.01 || Math.abs(lookDragX) > 1e-4 || Math.abs(lookDragY) > 1e-4;
      camFollowIdle.current = manualCam || aiming() ? 0 : camFollowIdle.current + dt;
      if (!aiming()) {
        orbit.current = camFollowStep(orbit.current, dt, {
          sinceManual: camFollowIdle.current,
          throttle,
          steer: rawSteer,
          speed: live.groundSpeed,
          lockOn,
          climbing: Boolean(live.climbing) || Boolean(live.ledge),
          gliding: Boolean(live.gliding),
          blocked: Boolean(live.house || live.dungeon || live.cine || live.shotCam || live.talking || live.swim || live.zipping || live.rolling || live.chestOpen || freeze),
        });
      }
    }
    const fx = -Math.sin(live.yaw + orbit.current);
    const fz = -Math.cos(live.yaw + orbit.current);
    const mood = worldId === "meadow" && !live.house ? hiddenMood(live.x, live.z) : "";
    const wide = mood === "hush" || mood === "forgot" || mood === "veil";
    const inCave = mood === "cave";
    // Out in the open fields (not the village, a cave or a lock-on) the frame widens a touch at speed.
    const openField = worldId === "meadow" && live.area === "field" && !live.house && !live.dungeon && !inCave && !wide && !lockOn && !live.mounted;
    const openWide = openField ? 0.35 + Math.min(1, live.groundSpeed / 14) * 0.75 : 0;
    // Run 107 (Payton, iPad 1024x768): on foot the hero was ~1/8 of the frame height at 8.6 m. Now 6.2 m (field
    // widening halved), a touch lower, so the hero reads at about 1/5 like a third-person adventure camera.
    // Run 109: on horseback 8.2 m left the rider ~1/6 of the frame at 1024x768; closer at a walk, opening a little at a gallop.
    // Run 176 OOT_FEEL: during an automatic ledge climb, pull in so arms/feet read from the gameplay camera.
    const ledgeCam = Boolean(live.ledge);
    camDist.current += ((live.mounted && live.rideKind === "bike" ? 6.8 + Math.min(1, Math.abs(live.speed) / 16) * 0.8 : live.mounted ? 6.9 + Math.min(1, Math.abs(live.speed) / 14) * 0.9 : live.zipping ? 8.2 : live.house === "yours" ? 5.4 : live.dungeon ? 6.6 + (worldId === "marsh" && live.bossTitle === "Giant Frog" ? 3.2 : 0) : inCave ? 4.4 : wide ? 11 : lockOn ? 7.2 : ledgeCam ? 5.1 : CAM_FOOT + openWide * 0.5) - camDist.current) * (1 - Math.exp(-dt * (ledgeCam ? 7.5 : 4.6)));
    // Run 124: at the castle gate the chase camera framed only ~12 m up, so the towers were cut off. Within ~20 m of
    // the drawbridge's outer end (KEEP_Z - MOAT_OUT, z 62), facing the castle, pull back a little, sit lower and aim higher: the castle reads huge.
    const gateW = worldId === "meadow" && !live.house && !live.dungeon && !live.zipping && !lockOn && !inCave && !wide
      ? Math.max(0, Math.min(1, (22 - Math.hypot(live.x, live.z - (KEEP_Z - 34))) / 8)) * Math.max(0, Math.min(1, fz * 2.5 - 0.5))
      : 0;
    gateTilt.current += (gateW - gateTilt.current) * (1 - Math.exp(-dt * 3));
    // Run 112: at 2.85 m straight behind, the rider hid the horse; higher and off the shoulder her head and back show.
    // Run 154 EXPLORE_CAM (brief 18): plain exploration on foot sits a little above and behind, tilted gently down,
    // with the hero in the lower middle of the frame (aim lifted and ahead of him). Special cameras are unchanged.
    const explore = !live.mounted && !live.bigDaddy && !live.zipping && !live.house && !live.dungeon && !inCave && !wide && !lockOn && !live.swim;
    exploreW.current += ((explore ? 1 : 0) - exploreW.current) * (1 - Math.exp(-dt * 3));
    const height = exploreW.current * 0.95 + (live.mounted && live.rideKind === "bike" ? 2.85 : live.mounted ? 3.7 : live.zipping ? 2.35 : live.house === "yours" ? 2.42 : live.house ? 3.05 : inCave ? 1.62 : wide ? 4.35 : lockOn ? 2.3 : 2.35);
    const dist = live.zipping ? camDist.current : live.house === "yours" ? camDist.current : live.house ? 4.9 : camDist.current + gateTilt.current * 1.4;
    const lead = live.house || live.dungeon ? 0 : Math.min(2.2, Math.abs(live.speed) * 0.075);
    const desired = camDesired.current;
    // Run 177 RUN_FEEL: soft foot-plant camera bob while sprinting/running on foot (OoT chase cam bounce).
    const runBob =
      !live.mounted && !live.bigDaddy && !live.zipping && !live.house && !live.rolling && !live.swim && live.grounded && live.groundSpeed > 5.2
        ? (1 - Math.abs(Math.cos(live.footPhase))) * Math.min(1, (live.groundSpeed - 5.2) / 6) * 0.085
        : 0;
    desired.set(live.x + fx * -dist + fx * lead, live.y + height - gateTilt.current * 0.55 + pitchPos(camPitch.current) * 1.6 + (live.rolling ? 1.15 : 0) + runBob, live.z + fz * -dist + fz * lead);
    if (live.rolling) {
      desired.x -= fx * 1.6;
      desired.z -= fz * 1.6;
    }
    if (!live.house) {
      const yaw = live.yaw + orbit.current;
      const shoulder = lockOn ? 0.45 : live.dungeon ? 0.4 : live.mounted ? 2.6 : 0.75;
      desired.x += Math.cos(yaw) * shoulder;
      desired.z += -Math.sin(yaw) * shoulder;
    }
    // NUM-176: over the shoulder for a near target; higher and farther back for a far one.
    // The existing terrain, wall and camCands collision checks below still apply.
    {
      const lc = lockCam.current.state;
      lc.ran = true;
      const target = lockOn && live.lock ? live.lock : null;
      if (target || lc.phase > 0) {
        updateLockCamera(lc, dt, { x: live.x, y: live.y, z: live.z }, target, desired, {
          targetY: target ? heightAt(target.x, target.z) : live.y,
          fallbackX: fx, fallbackZ: fz,
          aspect: (camera as THREE.PerspectiveCamera).aspect || 16 / 9,
          indoor: inCave ? "cave" : live.dungeon ? "dungeon" : "none",
          mounted: Boolean(live.mounted),
        });
      }
      if (live.house) lc.phase = 0;
    }
    if (live.house === "yours") {
      const plat = heightAt(TREE_HOME.x, TREE_HOME.z) + TREE_HOUSE_H;
      // Run 148 HOME_CAM (cutscene pass: waking up, the three-year skip): the camera sat 1.05 m off the room's centre,
      // so with him standing there it was inside his hair. It now sits 3.6 m from him on the far side of the centre
      // (behind him when he's at the middle), kept 0.6 m inside the walls, a little higher.
      let hx = TREE_HOME.x - live.x;
      let hz = TREE_HOME.z - live.z;
      const hl = Math.hypot(hx, hz);
      if (hl < 1.2) {
        hx = -fx;
        hz = -fz;
      } else {
        hx /= hl;
        hz /= hl;
      }
      desired.x = Math.max(TREE_HOME.x - TREE_HW + 0.6, Math.min(TREE_HOME.x + TREE_HW - 0.6, live.x + hx * 3.6));
      desired.z = Math.max(TREE_HOME.z - TREE_HD + 0.6, Math.min(TREE_HOME.z + TREE_HD - 0.6, live.z + hz * 3.6));
      desired.y = plat + 2.75;
    } else if (!live.house) {
      // Run 111: facing downhill the camera sat 1.6 m over the slope behind him and the hillside filled the
      // lower half of the frame; the higher its ground is above his feet, the more clearance it keeps.
      // Run 150: a cliff/terrace face behind him keeps the camera on his side of it (camTerrain.ts).
      if (!live.zipping) camWall(live.x, live.y, live.z, desired, dt);
      const gc = heightAt(desired.x, desired.z);
      const gy = gc + 1.62 + Math.min(1.6, Math.max(0, gc - live.y) * 0.45);
      if (desired.y < gy) desired.y = gy;
      const away = camNudge(desired.x, desired.z, desired.y, worldId);
      desired.x = away.x;
      desired.z = away.z;
      // Run 478 MARKET_DOORS: keep the camera out of the yawed Market houses (camNudge skips them).
      if (live.realm === "market" && !live.house) {
        const mh = pushOutMarketHouses(desired.x - MARKET.x, desired.z - MARKET.z, 0.5);
        if (mh) {
          desired.x = mh.x + MARKET.x;
          desired.z = mh.z + MARKET.z;
        }
      }
      // Gatehouse passage: ease the camera onto the passage axis (no shoulder offset, a touch higher)
      // so it never hugs or clips the side walls. Weight is smoothed, so entering/leaving never snaps.
      const inGate =
        CASTLE && worldId === "meadow" && !live.mounted && Math.abs(live.x) < GATE_PASS_HALF + 1.4 && Math.abs(live.z - JAIL_Z) < 10.5 && live.y < heightAt(0, JAIL_Z) + 3;
      gateCam.current += ((inGate ? 1 : 0) - gateCam.current) * (1 - Math.exp(-dt * 3.2));
      const gw = gateCam.current;
      if (gw > 0.002) {
        // Only clamp where the camera itself is between the walls (or just outside the mouths).
        const along = Math.abs(desired.z - JAIL_Z);
        const inside = along < 8 ? 1 : along < 11 ? 1 - (along - 8) / 3 : 0;
        const lim = GATE_PASS_HALF - 0.85;
        const cx = Math.max(-lim, Math.min(lim, desired.x));
        const k = gw * inside;
        desired.x += (cx - desired.x) * k;
        // Keep the follow distance when the clamp pulled the camera sideways: slide it back along the axis.
        const want = Math.hypot(desired.x - live.x, desired.z - live.z);
        const dz0 = desired.z - live.z;
        if (k > 0 && Math.abs(dz0) > 0.3 && want < dist * 0.9) {
          const need = Math.sqrt(Math.max(0, dist * dist * 0.81 - (desired.x - live.x) ** 2));
          desired.z += (live.z + Math.sign(dz0) * need - desired.z) * k;
        }
        desired.y += 0.45 * gw;
      }
      // Bazaar row in front of the keep: lift the camera over the awnings and ease it back a touch so the stalls
      // frame the hero instead of filling the screen with the back of the head (same smoothed-weight easing).
      const inBaz = worldId === "meadow" && !live.mounted && Math.abs(live.x) < 11 && live.z > KEEP_Z - 17 && live.z < KEEP_Z - 8 && live.y < heightAt(0, KEEP_Z) + 3;
      bazCam.current += ((inBaz ? 1 : 0) - bazCam.current) * (1 - Math.exp(-dt * 2.6));
      const bw = bazCam.current;
      if (bw > 0.002) {
        desired.y += 1.6 * bw;
        desired.x += (desired.x - live.x) * 0.12 * bw;
        desired.z += (desired.z - live.z) * 0.12 * bw;
        // Run 148 STALL_CAM: in the aisle up to the keep door (x -1.2 … 1.6) keep the camera over the aisle too, behind
        // him, not over a stall with its keeper's head in the lens.
        if (Math.abs(live.x - 0.2) < 1.7 && live.z > KEEP_Z - 14 && desired.z < live.z) {
          const cx = Math.max(-0.7, Math.min(1.1, desired.x));
          desired.x += (cx - desired.x) * bw;
        }
      }
    }
    // Camera collision: march the hero->camera line (xz) through the same solids the hero collides with and pull
    // the camera in front of the first wall. Pull-in is quick, release slow, so walls never snap or pump the view.
    if (live.house !== "yours") {
      let free = 1;
      // Run 441 BIG_CHEST_CAM: no wall-avoidance pull-in while a chest is opening (it dragged the circling camera into
      // rocks and the open lid).
      if (!live.house && !live.zipping && !live.chestOpen) {
        const rtc = puzzle.current;
        // Run 62: riding, the camera sits 9.2 m back, so 7 samples were 1.3 m apart and stepped clean over a fence
        // (0.84 m thick): it swung through the posts. 16 samples (~0.5 m) while mounted.
        const ns = live.mounted ? 16 : 7;
        stallCamProbe.on = true; // Run 148 STALL_CAM
        for (let i = 1; i <= ns; i++) {
          const t = 0.18 + (i / ns) * 0.82;
          const px = live.x + (desired.x - live.x) * t;
          const pz = live.z + (desired.z - live.z) * t;
          // Run 148 STALL_CAM: people don't pull the camera (a shopkeeper beside the keep aisle held it at 1.7 m).
          const hit = collideWorld(px, pz, worldId, rtc, null, false);
          if (hit && (Math.abs(hit.x - px) > 0.06 || Math.abs(hit.z - pz) > 0.06)) {
            free = Math.max(0.3, t - 0.14);
            break;
          }
        }
        stallCamProbe.on = false;
        // Run 148 CAM_TURN (playtest, Sun Hollow): backed against a wall on foot, the camera was pinned 1-2 m behind
        // him. While pulled in, test the line a little to either side and swing the view (up to ~70 deg/s) toward the
        // side with more room, so it turns away from the wall instead of staying in his hair.
        // Run 148 CAM_TURN_GATE: only while he faces back toward the camera (walking or stopped there); walking along or
        // away from a wall (castle yard: 48 deg of bent steering) the turn would fight the player's thumb.
        const backing = Math.cos(orbit.current) < -0.3;
        // Run 148 TURN_IDLE (drift probe, 2 runs each way): the view swing changed which way a held, camera-relative
        // stick walked him, so the same route ended 270 m apart with it on (2.5 m apart off). Swing only while the stick is idle.
        const stickIdle = Math.hypot(throttle, rawSteer) < 0.15;
        if (stickIdle && !lockOn && !live.mounted && backing && camPull.current < 0.7) {
          const view = live.yaw + orbit.current;
          const reach = (off: number) => {
            for (let i = 1; i <= 6; i++) {
              const t = 0.18 + (i / 6) * 0.82;
              const px = live.x + Math.sin(view + off) * dist * t;
              const pz = live.z + Math.cos(view + off) * dist * t;
              const h = collideWorld(px, pz, worldId, rtc, null, false);
              if (h && (Math.abs(h.x - px) > 0.06 || Math.abs(h.z - pz) > 0.06)) return t - 0.14;
            }
            return 1;
          };
          const l = Math.max(reach(0.6), reach(1.2) - 0.05, reach(1.7) - 0.1);
          const r = Math.max(reach(-0.6), reach(-1.2) - 0.05, reach(-1.7) - 0.1);
          const best = Math.max(l, r);
          if (best > free + 0.15) orbit.current += (l >= r ? 1 : -1) * Math.min(1, (best - free) * 2) * dt * 1.2;
        }
      }
      if (!live.house && !live.zipping && !live.chestOpen) {
        if (--camRayN.current <= 0) {
          camRayN.current = 4;
          camRayFree.current = sightFree(camRay.current, camera, scene, group.current, live.x, live.y + 1.35, live.z, desired, fadeNow);
          // Chest and knees, cast to where the camera would be without the prop lift (no see-saw): small props
          // fade, a big low blocker (a baked yard, a well base) lifts the camera to look over it instead.
          _camBase.copy(camera.position);
          _camBase.y -= camPropLift.current;
          const low = Math.min(
            sightFree(camRay.current, camera, scene, group.current, live.x, live.y + 0.85, live.z, _camBase, fadeNow),
            sightFree(camRay.current, camera, scene, group.current, live.x, live.y + 0.35, live.z, _camBase, fadeNow),
          );
          camPropNeed.current = low < 1 ? 1.25 : 0;
          // Out to 1.6 m short of the hero, so props he stands beside stay solid.
          nearFade(camRay.current, camera, scene, group.current, fadeNow, Math.max(2.4, camera.position.distanceTo(group.current?.position ?? camera.position) - 1.6));
          applyFades();
        }
        free = Math.min(free, camRayFree.current);
      } else {
        camRayFree.current = 1;
        camPropNeed.current = 0;
        if (faded.size) applyFades();
      }
      // Run 67: tree canopies no longer pull the camera in (Runs 62-65 did, down to ~3.5 m): leaves near the camera or
      // on its sight line to the hero dither see-through instead (lush/trees.tsx). Trunks and walls still pull.
      if (live.chestOpen) camPull.current = 1; // Run 441 BIG_CHEST_CAM
      camPull.current += (free - camPull.current) * (1 - Math.exp(-dt * (free < camPull.current ? 12 : 2.2)));
      const pk = camPull.current;
      if (pk < 0.999) {
        desired.x = live.x + (desired.x - live.x) * pk;
        desired.z = live.z + (desired.z - live.z) * pk;
        // Run 65: riding, a trunk or wall pull lowers the camera too (it used to rise 0.6): by the wide oak the
        // height clamped over the far slope (8 m up) stayed, so the view was 54 degrees down. Re-clamp over the
        // ground at the pulled-in spot.
        if (live.mounted) {
          const eye = live.y + 2.1;
          desired.y = eye + (desired.y - eye) * pk;
          desired.y = Math.max(desired.y, heightAt(desired.x, desired.z) + 1.62);
        } else {
          // Run 148 CAM_CLOSE (playtest, temple rooms): walking back toward a wall pulled the camera to ~1 m at head
          // height, inside his hair. Pulled in hard, it now rises over him and looks down instead (0.6 m lift at
          // most before; 0.6 + up to 3.4 m more once under 55% of the follow distance).
          desired.y += (1 - pk) * 0.6 + Math.max(0, Math.min(1, (0.55 - pk) / 0.25)) * 3.4;
        }
      }
    }
    // Not underground (grottoes, hidden caves): the terrain above would read as an obstacle and lift the camera into rock.
    if (!live.house && !live.dungeon && !inCave && live.y > heightAt(live.x, live.z) - 0.5) {
      // Terrain between hero and camera: walk the sight line and lift the camera just enough to see over the
      // highest bump (a hill behind the hero, a bank). Smoothed: rises quickly, settles back slowly, never snaps.
      const ex = live.x;
      // Run 111: walk the line to his knees, not his head: on a crest the head line cleared and the slope still hid
      // him from the waist down.
      const ey = live.y + 0.6;
      const ez = live.z;
      let need = 0;
      for (let i = 1; i <= 6; i++) {
        const t = i / 6;
        const px = ex + (desired.x - ex) * t;
        const pz = ez + (desired.z - ez) * t;
        const py = ey + (desired.y - ey) * t;
        const g = heightAt(px, pz) + 0.55;
        if (g > py) need = Math.max(need, (g - py) / t);
      }
      need = Math.min(3.2, need);
      camLift.current += (need - camLift.current) * (1 - Math.exp(-dt * (need > camLift.current ? 9 : 1.6)));
      desired.y += camLift.current;
      // Run 109: looking over a low prop between camera and hero (see sightFree above).
      const pn = camPropNeed.current;
      camPropLift.current += (pn - camPropLift.current) * (1 - Math.exp(-dt * (pn > camPropLift.current ? 5 : 1.2)));
      desired.y += camPropLift.current;
    } else camLift.current = 0;
    // Swimming: the hero floats at the surface, so keep the eye above it (the bed-based lift above let a low,
    // pitched-up camera dip under the water plane and show the pond from below).
    if (live.swim && !live.dungeon) {
      // Diving (diveU→1): drop the eye under the surface just behind and above the hero, and pull in a little.
      const u = live.diveU;
      // Run 249: in the woods lake he floats waist-deep (feet MAIN_SWIM_SINK under), so keep the eye over the surface.
      const eyeMin = swimSurf.current != null ? Math.max(live.y + 0.95, swimSurf.current + 0.6) : live.y + 0.95;
      desired.y = Math.max(desired.y, eyeMin) * (1 - u) + (live.y + 0.42 + (swimSurf.current != null ? 0.55 : 0)) * u;
      if (u > 0.01) {
        desired.x = live.x + (desired.x - live.x) * (1 - u * 0.35);
        desired.z = live.z + (desired.z - live.z) * (1 - u * 0.35);
      }
    }
    // Run 150: on foot, never a top-down view of the hero (pull-ins near trunks and slopes used to leave it 9 m up).
    if (!live.house && !live.mounted && !live.zipping && !live.swim && !lockOn) camPitchCap(live.x, live.y, live.z, desired);
    // Run 148 CAM_MIN (playtest: smith wall, the big trunk): wall and trunk pulls could leave the camera 0.8 m from him,
    // inside his hair. On foot outdoors it keeps at least 2.1 m (xz) and rises over him as it would have come closer;
    // whatever it then sits behind is dithered out by the near fade.
    if (!live.house && !live.mounted && !live.zipping && !live.swim && !lockOn && !live.dungeon) {
      const MIN = 2.1;
      let mx = desired.x - live.x;
      let mz = desired.z - live.z;
      const md = Math.hypot(mx, mz);
      if (md < MIN) {
        if (md < 0.05) {
          mx = -fx;
          mz = -fz;
        } else {
          mx /= md;
          mz /= md;
        }
        const ox = live.x + mx * MIN;
        const oz = live.z + mz * MIN;
        const wall = collideWorld(ox, oz, worldId, puzzle.current, null, false);
        if (wall && (Math.abs(wall.x - ox) > 0.06 || Math.abs(wall.z - oz) > 0.06)) {
          // Run 148 CAM_MIN_WALL: pushing back out would put the lens inside the wall (keep yard: half the frame grey
          // stone); stay this side of it and rise to look down over him instead.
          desired.y = Math.max(desired.y, live.y + 2.35 + (MIN - md) * 1.5);
        } else {
          desired.x = ox;
          desired.z = oz;
          desired.y = Math.max(desired.y, live.y + 2.35 + (MIN - md) * 0.9);
        }
      }
    }
    if (worldId === "marsh" && live.dungeon) brineCamDesired(desired, dt); // Run 177 BRINE_CAM
    if (shake.current > 0.02) {
      desired.x += (Math.random() - 0.5) * shake.current * 0.35;
      desired.y += (Math.random() - 0.5) * shake.current * 0.22;
    }
    if (!live.shotCam) {
    if (boot.current && (live.house === "yours" || camSnapBack.on)) {
      camera.position.copy(desired);
      camSnapBack.on = false;
      boot.current = false;
    } else {
      const camLerp = lockOn ? 10.2 : live.house ? 10.2 : wide || inCave ? 1.8 : 6.2;
      if (!live.house && lockCam.current.state.phase > 0 && !live.shotCam) {
        // Keep a pull-in toward a wall as quick as before.
        moveLockCamera(camera.position, desired, { x: live.x, y: live.y, z: live.z }, 1 - Math.exp(-dt * (camPull.current < 0.9 ? 10.2 : 7)));
      } else camera.position.lerp(desired, 1 - Math.exp(-dt * camLerp));
      boot.current = false;
    }
    }
    if (worldId === "marsh" && live.dungeon) brineCamFinal(camera.position); // Run 177 BRINE_CAM
    if (live.house && !live.shotCam) clampHouseCam(camera); // Run 395 HOUSE_CAM
    // Run 553 NUM-90: smart 3D camera sweep against terrain, walls, roofs and cliffs (clamped >= 0.85 m outside hero head).
    if (!live.house && !live.shotCam && !live.dungeon && !inCave) {
      const rtcCam = puzzle.current;
      stallCamProbe.on = true;
      const swept = sweepCamera3D(
        { x: live.x, y: live.y + 1.35, z: live.z },
        camera.position,
        heightAt,
        (px, pz) => {
          const hit = collideWorld(px, pz, worldId, rtcCam, null, false);
          return Boolean(hit && (Math.abs(hit.x - px) > 0.06 || Math.abs(hit.z - pz) > 0.06));
        },
        worldId === "meadow" ? (px, pz) => roofAt(px, pz, worldId) : undefined,
      );
      stallCamProbe.on = false;
      camera.position.set(swept.x, swept.y, swept.z);
    }
    // Run 148 CAM_MIN: running at the camera he could outrun its lag and stop 1.2 m from it; the lens itself keeps
    // 1.8 m (xz) on foot outdoors, carried along with him so it never pops.
    if (!live.house && !live.mounted && !live.zipping && !live.swim && !lockOn && !live.dungeon) {
      const cx = camera.position.x - live.x;
      const cz = camera.position.z - live.z;
      const cd = Math.hypot(cx, cz);
      if (cd < 1.8 && cd > 0.05) {
        const ox = live.x + (cx / cd) * 1.8;
        const oz = live.z + (cz / cd) * 1.8;
        const wall = collideWorld(ox, oz, worldId, puzzle.current, null, false);
        if (!wall || (Math.abs(wall.x - ox) <= 0.06 && Math.abs(wall.z - oz) <= 0.06)) {
          camera.position.x = ox;
          camera.position.z = oz;
        }
      }
    }
    if (worldId === "meadow" && !live.house && !live.shotCam) { clampForestCam(camera); clampDeepCam(camera); clampWayCam(camera); } // Run 148 FOREST_POCKET: never out over the wall
    const calling = Boolean(live.horseCall && !live.mounted && live.horseX != null && !live.house);
    if (live.shotCam) {
      // Shot camera already set position + lookAt above; don't re-aim at the hero.
    } else if (calling) {
      live.speed = 0;
      const hx = live.horseX as number;
      const hz = live.horseZ as number;
      const dx = hx - live.x;
      const dz = hz - live.z;
      const len = Math.hypot(dx, dz) || 1;
      desired.set(live.x - (dx / len) * 3.4, live.y + 2.2, live.z - (dz / len) * 3.4);
      camera.position.lerp(desired, 1 - Math.exp(-dt * 2.8));
      camera.lookAt(hx, heightAt(hx, hz) + 1.35, hz);
    } else if (lockOn && live.lock) {
      const lc = lockCam.current;
      const d = lockLookDirection(lc.state, camera.position, { x: live.x, y: live.y, z: live.z }, live.lock, lc.dir);
      camera.lookAt(camera.position.x + d.x * 10, camera.position.y + d.y * 10, camera.position.z + d.z * 10);
    } else {
      const lookT = live.y + 1.32 + exploreW.current * 0.2 + gateTilt.current * 1.7 - pitchPos(camPitch.current) * 2.4 + (worldId === "marsh" ? brineCamLook.y : 0);
      if (!Number.isFinite(camLookY.current) || Math.abs(lookT - camLookY.current) > 2.5) camLookY.current = lookT;
      else {
        // Soft for small steps (stairs, curbs), firm for real motion (a fall), so the hero never leaves frame.
        const gap = Math.abs(lookT - camLookY.current);
        camLookY.current += (lookT - camLookY.current) * (1 - Math.exp(-dt * (11 + Math.max(0, gap - 0.3) * 24)));
      }
      // Run 112: riding, aim at the horse's shoulders (1.5 m ahead of the saddle) so her head and neck are in frame.
      const ahead = live.mounted ? 1.5 : exploreW.current * 1.3;
      camera.lookAt(live.x + fx * ahead, camLookY.current, live.z + fz * ahead);
      {
        // NUM-87 LOOK_UP (Kal): past the boom's end the view tilts up, to nearly straight up at the sky and sun.
        const ltx = live.x + fx * ahead, ltz = live.z + fz * ahead;
        const ex = lookUpExtra(camPitch.current);
        lookBaseElev.current = elevOf(camera.position, ltx, camLookY.current, ltz);
        if (ex > 1e-4) {
          const tl = tiltUp(camera.position, { x: ltx, y: camLookY.current, z: ltz }, ex);
          camera.lookAt(tl.x, tl.y, tl.z);
        }
      }
    }
    {
      // Ease only across locking, switching and unlocking; keep normal tracking responsive.
      const lc = lockCam.current;
      const allowed = !live.shotCam && !calling && !live.house;
      if (allowed && lc.hasPrev) {
        if (lc.state.changed) lc.offset.copy(lc.prev).multiply(lc.inverse.copy(camera.quaternion).invert());
        if (Math.abs(lc.offset.w) < 0.99999) {
          lc.offset.slerp(lc.identity, 1 - Math.exp(-Math.max(0, dt) * 7));
          camera.quaternion.premultiply(lc.offset);
        } else lc.offset.identity();
      } else lc.offset.identity();
      lc.state.changed = false;
      lc.prev.copy(camera.quaternion);
      lc.hasPrev = allowed;
    }
    // Listener heading for stereo panning of world sounds (unit xz forward of the camera).
    {
      const e = camera.matrixWorld.elements;
      const fx = -e[8], fz = -e[10];
      const fl = Math.hypot(fx, fz) || 1;
      live.camFx = fx / fl;
      live.camFz = fz / fl;
    }
    }

    if (!lockCam.current.state.ran) {
      lockCam.current.state.phase = 0;
      lockCam.current.state.active = false;
      lockCam.current.state.changed = false;
      lockCam.current.state.transition = 0;
      lockCam.current.hasPrev = false;
      lockCam.current.offset.identity();
    }
    lockCam.current.state.ran = false;

    if (group.current) {
      // Wading in Blue Lake: the mesh sinks below the water (the opaque floor hides the shins), feet stay on heightAt.
      group.current.position.set(live.x, live.y - (worldId === "lake" ? live.wade * 0.4 : 0) + (live.cineLift || 0), live.z);
      group.current.rotation.y = live.yaw;
      applyHeroCineFade(group.current);
      // Lean into the turn actually being made (yaw rate x ground speed). The old lean read the stick's X, which
      // with camera-relative movement is "move right", so walking a straight line sideways across the screen leaned.
      const leanGo = live.grounded && !live.rolling && !live.climbing && !live.swim && !live.mounted;
      const wantLean = leanGo ? Math.max(-0.16, Math.min(0.16, live.yawRate * Math.min(1, live.groundSpeed / 7) * 0.045)) : 0;
      lean.current += (wantLean - lean.current) * (1 - Math.exp(-dt * 7));
      group.current.rotation.z = lean.current;
      // Brief 8 hops: a full backward somersault over the arc (pivot about the hips, not the feet), a sideways
      // tuck lean for side jumps. Driven by the hop's own clock so it always completes by the landing.
      group.current.rotation.order = "YXZ";
      group.current.rotation.x = 0;
      if (live.hop) {
        if (live.hop.kind === "back") {
          // Run 177 BACKFLIP_REAL: no spin while crouching; eased over the air time, upright for the last stretch
          // so the reaching left boot lands first (heroFlip.ts).
          const th = live.hop.pre && !live.hop.up ? 0 : flipSpin(live.hop.t - (live.hop.pre ?? 0));
          const h = 0.85;
          group.current.rotation.x = th;
          const oy = h - h * Math.cos(th);
          const oz = -h * Math.sin(th);
          group.current.position.x += Math.sin(live.yaw) * oz;
          group.current.position.z += Math.cos(live.yaw) * oz;
          group.current.position.y += oy;
        } else group.current.rotation.z += (live.hop.kind === "right" ? -1 : 1) * 0.42 * Math.sin(Math.min(1, live.hop.t / 0.42) * Math.PI);
      }
      // Run 177 BACKFLIP_REAL QA: __controlsTest.qaFlipPose(s) freezes the hero at clock s of the flip (spin plus the
      // flat-ground arc height), so a screenshot can hold one exact frame. Off (null) in play.
      if (live.qaFlip != null && !live.hop) {
        const pz = backflipPose(live.qaFlip);
        const ta = live.qaFlip - FLIP_PRE;
        const th = pz.spin;
        const h = 0.85;
        group.current.rotation.x = th;
        const oz = -h * Math.sin(th);
        group.current.position.x += Math.sin(live.yaw) * oz;
        group.current.position.z += Math.cos(live.yaw) * oz;
        group.current.position.y += h - h * Math.cos(th) + (pz.phase === "air" ? flipArcY(ta) : 0);
      }
      // Run 158 b23: the Sled Hill ramp backflip (same pivot about the hips as the hop somersault).
      // Run 158 b35: eased (slow set, fast tuck, open to land) and about the centre of mass; the shield follows.
      if (live.sled?.flip) {
        const fp = sledFlipPose(live.sled.flip);
        group.current.rotation.x = fp.th;
        group.current.position.x += Math.sin(live.yaw) * fp.oz;
        group.current.position.z += Math.cos(live.yaw) * fp.oz;
        group.current.position.y += fp.oy;
      }
      // Squash and stretch keep volume (wider when squashed) and ease in, so take-off and landing never pop a frame.
      const squashT = live.grounded ? 1 - live.landSquash * 0.08 : 1 + live.jumpStretch * 0.08;
      const sq = group.current.scale.y + (squashT - group.current.scale.y) * (1 - Math.exp(-Math.min(dt, 0.05) * 34));
      const wide = 1 / Math.sqrt(sq);
      group.current.scale.set(wide, sq, wide);
    }

    // Run 20: the flag was only ever written inside temples, so walking out left it true in the meadow: the
    // "Leave · F" prompt stayed up and the next F anywhere warped you back to the temple mouth.
    if (!isDungeon(worldId)) live.nearDungeonExit = false;
    if (worldId === "meadow") {
      const actors = fieldActors(worldId);
      if (Math.hypot(live.x - actors.gate.x, live.z - actors.gate.z) < 1.6 && g.worldsCleared.includes("meadow")) {
        /* meadow gate is flavor */
      }
    } else if (isDungeon(worldId)) {
      const actors = fieldActors(worldId);
      // Brief 20 phase 6: sealed in an uncleared Cinder Pit - no "Leave" at the old exit.
      if (Math.hypot(live.x - actors.gate.x, live.z - actors.gate.z) < 1.8 && !sealedIn(worldId, g.worldsCleared)) {
        live.nearDungeonExit = true;
      } else live.nearDungeonExit = false;
    }
  });

  return (
    <group ref={group} userData={{ heroRoot: true }}>
      <N64Hero />
      <HipLantern worldId={worldId} />
      <RelicHazards worldId={worldId} />
    </group>
  );
}

/**
 * Z-target marker (Brief 8): a small bright green upside-down triangle hovering over the target. It billboards to
 * the camera, bobs gently, and plays a lock-in (drops in from above, overshoot scale, quick spin) on acquire.
 * "focus" (no target) shows nothing. Height sits above a head (foes/people) or a lid (chests/signs).
 */
const MARK_H: Record<string, number> = { foe: 2.25, boss: 3.6, npc: 2.76, /* Run 147z2: villagers stand 0.21 higher */ sign: 1.9, chest: 1.35, switch: 1.2 };
function LockReticle() {
  const g = useRef<THREE.Group>(null);
  const tri = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    // Point-down triangle with a little depth so it reads from any angle.
    const v = new Float32Array([-0.2, 0.18, 0, 0.2, 0.18, 0, 0, -0.18, 0]);
    geo.setAttribute("position", new THREE.BufferAttribute(v, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);
  const rim = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const v = new Float32Array([-0.27, 0.235, 0, 0.27, 0.235, 0, 0, -0.27, 0]);
    geo.setAttribute("position", new THREE.BufferAttribute(v, 3));
    return geo;
  }, []);
  useFrame(({ clock, camera }) => {
    if (!g.current) return;
    const lock = live.lock;
    if (!lock || lock.kind === "focus") {
      g.current.visible = false;
      live.markY = null;
      return;
    }
    g.current.visible = true;
    const t = live.lockT;
    const intro = Math.min(1, t / 0.28);
    const ease = 1 - Math.pow(1 - intro, 3);
    const bob = Math.sin(clock.elapsedTime * 3.4) * 0.09;
    const drop = (1 - ease) * 1.1;
    const y = heightAt(lock.x, lock.z) + (MARK_H[lock.kind] ?? 2.2) + bob + drop;
    g.current.position.set(lock.x, y, lock.z);
    g.current.quaternion.copy(camera.quaternion);
    const pop = intro < 1 ? 0.4 + ease * 0.85 : 1 + Math.sin(clock.elapsedTime * 3.4 + 1.2) * 0.04;
    g.current.scale.setScalar(pop);
    g.current.rotateZ((1 - ease) * Math.PI * 1.5);
    live.markY = y;
  });
  return (
    <group ref={g} visible={false} renderOrder={40}>
      <mesh geometry={rim} renderOrder={40} position={[0, 0, -0.01]}>
        <meshBasicMaterial color="#0b3d12" transparent opacity={0.85} depthTest={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={tri} renderOrder={41}>
        <meshBasicMaterial color="#5dff4a" transparent opacity={0.97} depthTest={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
}

function FlyingArrows({
  worldId,
  paused,
  puzzle,
  hooks,
}: {
  worldId: WorldId;
  paused: boolean;
  puzzle: MutableRefObject<PuzzleRuntime>;
  hooks: WorldHooks;
}) {
  const bombs = useRef<(THREE.Group | null)[]>([]);
  const blasts = useRef<(THREE.Group | null)[]>([]);
  const booms = useRef<(THREE.Group | null)[]>([]);
  const arrows = useRef<(THREE.Group | null)[]>([]);
  const blastAge = useRef<number[]>(Array(10).fill(-1));

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    if (live.house && !live.doorUse) {
      if (live.bombs.length || live.booms.length || live.arrows.length) clearShots();
    }
    const freeze = paused || live.paused || live.doorMath;
    if (live.liftUp && worldId !== "crater" && worldId !== "cavern" && worldId !== "marsh") live.liftUp = null;
    const rt = puzzle.current;
    const foes = fieldActors(worldId).enemies;

    const hitHopper = (x: number, y: number, z: number) => {
      // Run 342: hoppers live in foeTrack (for the red crosshair) but not in the field `foes` list,
      // so the arrow's own substeps must mark them or a fast shot can skip the hopper's frame check.
      for (const id in live.foeTrack) {
        if (!id.startsWith("hopper-")) continue;
        if ((live.foeHp[id] ?? 1) <= 0) continue;
        const p = live.foeTrack[id]!;
        if (Math.hypot(x - p.x, z - p.z) < 0.9 && y < heightAt(p.x, p.z) + 3.4) {
          live.foeHitT[id] = live.playT;
          return id;
        }
      }
      return null;
    };
    const hitFoe = (x: number, z: number, r: number, dmg = 1) => {
      const g = useGame.getState();
      const dead = g.defeated[worldId] ?? [];
      for (const f of foes) {
        if (dead.includes(f.id)) continue;
        if ((live.foeHp[f.id] ?? 1) <= 0) continue;
        const p = live.foeTrack[f.id] ?? f;
        if (Math.hypot(x - p.x, z - p.z) < r) {
          if (strikeFoe(worldId, f.id, f.kind, dmg, p.x, p.z) === "hit") shotFrom[f.id] = { x, z };
          return f.id;
        }
      }
      return null;
    };

    // Run 34b: a thrown pot that shattered on a foe (breakables.tsx) hits like a heavy blow.
    while (live.potHits.length) {
      const ph = live.potHits.pop()!;
      if (!freeze) hitFoe(ph.x, ph.z, 1.3, 2);
    }

    // NUM-249: Milo's sword swings hit standard overworld/dungeon foes.
    if (!freeze && friendLive.slash) {
      const fs = friendLive.slash;
      const gNow = useGame.getState();
      const deadNow = gNow.defeated[worldId] ?? [];
      for (const f of foes) {
        if (deadNow.includes(f.id) || fs.hit.includes(f.id)) continue;
        if ((live.foeHp[f.id] ?? 1) <= 0) continue;
        const p = live.foeTrack[f.id] ?? f;
        if (Math.hypot(fs.x - p.x, fs.z - p.z) < fs.r) {
          fs.hit.push(f.id);
          if (strikeFoe(worldId, f.id, f.kind, fs.dmg, p.x, p.z) === "hit") {
            shotFrom[f.id] = { x: friendLive.x, z: friendLive.z };
            const killed = (live.foeHp[f.id] ?? 0) <= 0;
            onFriendHitFoe(f.id, killed);
          }
        }
      }
    }
    if (friendLive.engagedFoes.size > 0) {
      const deadNow = useGame.getState().defeated[worldId] ?? [];
      for (const fid of Array.from(friendLive.engagedFoes)) {
        if (fid.startsWith("cf-")) continue;
        if (deadNow.includes(fid) || (live.foeHp[fid] !== undefined && live.foeHp[fid]! <= 0)) {
          checkFriendEngagedKill(fid);
        }
      }
    }

    const solid = (x: number, z: number) => {
      const h = collideHouses(x, z, worldId);
      if (h && Math.hypot(h.x - x, h.z - z) > 0.01) return true;
      const k = collideKeep(x, z);
      if (k && Math.hypot(k.x - x, k.z - z) > 0.01) return true;
      const v = collideVillage(x, z);
      if (v && Math.hypot(v.x - x, v.z - z) > 0.01) return true;
      if (collideDoors(rt, PUZZLES[worldId], x, z)) return true;
      return false;
    };

    if (!freeze) {
      // Run 513 BOMB_BALL: one square bomb, no timed fuse; it tumbles / rolls on the terrain until LB blows it up.
      // It is mirrored into live.bombs so bomb-eaters (Ashmaw, compendium foes), pond splashes and the trail see it.
      bombBallHitFoes = (x, z) => {
        hitFoe(x, z, BOMB_BLAST_R, BOMB_BLAST_DMG);
      };
      bombBallBlastFx = (x, y, z) => {
        const slot = blastAge.current.findIndex((t) => t < 0);
        const si = slot >= 0 ? slot : 0;
        blastAge.current[si] = 0;
        const mesh = blasts.current[si];
        if (mesh) mesh.position.set(x, y, z);
      };
      if (bombBallSpent && live.playT >= bombBallSpent.until) {
        const k = live.bombs.indexOf(bombBallSpent.obj);
        if (k >= 0) live.bombs.splice(k, 1);
        bombBallSpent = null;
      }
      {
        const mirror = bombMirror;
        if (mirror && bombBall.phase === "world" && bombBall.bomb && !live.bombs.includes(mirror)) {
          // Something swallowed / ate the bomb: it is gone.
          bombBall.bomb = null;
          bombBall.phase = "cooldown";
          bombBall.cool = 1.2;
          bombMirror = null;
        }
        const b = bombBall.bomb;
        if (!(b && bombBall.phase === "world")) stepBombBall(bombBall, dt, heightAt); // cooldown clock
        if (b && bombBall.phase === "world") {
          stepBombBall(bombBall, dt, heightAt);
          if (solid(b.x, b.z)) bounceSolid(b);
          let m = bombMirror;
          if (!m) {
            m = { x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0, fuse: 99, boom: false, spin: 0, bounce: 0 };
            bombMirror = m;
          }
          m.x = b.x; m.y = b.y; m.z = b.z; m.vx = b.vx; m.vy = b.vy; m.vz = b.vz;
          if (!live.bombs.includes(m)) live.bombs.push(m);
        } else if (mirror) {
          const k = live.bombs.indexOf(mirror);
          if (k >= 0) live.bombs.splice(k, 1);
          bombMirror = null;
        }
        for (let i = live.bombs.length - 1; i >= 0; i--) {
          const o = live.bombs[i]!;
          if (o !== bombMirror && !(bombBallSpent && o === bombBallSpent.obj)) live.bombs.splice(i, 1);
        }
      }

      for (let i = live.booms.length - 1; i >= 0; i--) {
        const b = live.booms[i]!;
        b.age += dt;
        b.spin = (b.spin ?? 0) + dt * 18;
        if (!b.back) {
          const rx = b.sx ?? Math.cos(live.yaw);
          const rz = b.sz ?? -Math.sin(live.yaw);
          if (b.age > 0.22) {
            b.vx += rx * 42 * dt;
            b.vz += rz * 42 * dt;
          }
          if (b.age > 0.64) b.back = true;
        } else {
          const tx = live.x - b.x;
          const tz = live.z - b.z;
          const d = Math.hypot(tx, tz) || 0.001;
          const sp = 16.5;
          b.vx += (tx / d) * sp * dt * 6 - b.vx * dt * 3.2;
          b.vz += (tz / d) * sp * dt * 6 - b.vz * dt * 3.2;
          if (d < 0.85) {
            live.booms.splice(i, 1);
            sfx.ok();
            continue;
          }
        }
        // Never through a wall: test the step before taking it (half-steps so a fast throw can't skip a thin
        // wall). Outbound it bounces back; on the way home it slides along the wall, and if it stays stuck for
        // 0.5 s it is simply caught (back in your hand), so it can't be lost behind geometry.
        const nxB = b.x + b.vx * dt;
        const nzB = b.z + b.vz * dt;
        const blockedB = solid((b.x + nxB) / 2, (b.z + nzB) / 2) || solid(nxB, nzB);
        if (!blockedB) {
          b.x = nxB;
          b.z = nzB;
          b.stuck = 0;
        } else if (!b.back) {
          b.back = true;
          b.vx *= -0.2;
          b.vz *= -0.2;
        } else {
          if (!solid(nxB, b.z)) b.x = nxB;
          else if (!solid(b.x, nzB)) b.z = nzB;
          b.stuck = (b.stuck ?? 0) + dt;
          if (b.stuck > 0.5) {
            live.booms.splice(i, 1);
            sfx.ok();
            continue;
          }
        }
        b.y = heightAt(b.x, b.z) + 1.05 + Math.sin(b.age * 8) * 0.04;
        hitFoe(b.x, b.z, 0.95);
        for (const ch of PUZZLES[worldId].chests) {
          if (Math.hypot(b.x - ch.x, b.z - ch.z) < 0.9 && !chestAlreadyLooted(worldId, ch)) {
            live.nearChest = ch.id;
          }
        }
        // Out too long (lost the line home): it comes back to hand rather than vanishing in the field.
        if (b.age > 6.5) {
          live.booms.splice(i, 1);
          sfx.ok();
        }
      }

      for (let i = live.arrows.length - 1; i >= 0; i--) {
        const a = live.arrows[i]!;
        const steps = 3;
        // Run 338 AIR_SLOWMO: in slow-mo the shot still flies at ~0.6x its normal real-time speed.
        const sdt = (dt * arrowTimeMul(live.timeScale)) / steps;
        let dead = false;
        for (let s = 0; s < steps; s++) {
          const px = a.x, py = a.y, pz = a.z;
          a.x += a.vx * sdt;
          a.y += a.vy * sdt;
          a.z += a.vz * sdt;
          a.vy -= 4.2 * sdt;
          a.age += sdt;
          // Run 488 ARCHERY: hero arrows stick in targets and tree trunks
          if (a.kind === "arrow" && worldId === "meadow" && arrowMeetsProp(a, px, py, pz)) {
            dead = true;
            break;
          }
          const gy = heightAt(a.x, a.z) + 0.08;
          const foeNow = hitFoe(a.x, a.z, a.kind === "knife" ? 0.55 : 0.7, a.dmg ?? 1) || hitHopper(a.x, a.y, a.z);
          // A downward shot that clears turf on the aim ray must also clear it in flight, or the
          // arrow dies in the grass a metre short of the mark it was aimed at.
          let grass = a.y < gy;
          if (grass && !foeNow) {
            for (const id in live.foeTrack) {
              if ((live.foeHp[id] ?? 1) <= 0) continue;
              const p = live.foeTrack[id]!;
              if (Math.hypot(a.x - p.x, a.z - p.z) < FOE_AIM_LOOKAHEAD + FOE_AIM_RADIUS) {
                grass = false;
                break;
              }
            }
          }
          // Run 514 NUM-81 (Kal): arrows / seeds never stop in mid-air by age; they fly until they hit the ground,
          // a wall or a foe. Thrown knives keep their old 2.4 s limit. Safety cap only for strays.
          const knife = a.kind === "knife";
          const timedOut = knife ? a.age > 2.4 : arrowSafetyExpired(a.age, a.y, gy - 0.08);
          if (grass || solid(a.x, a.z) || foeNow || timedOut) {
            puffAt(a.x, a.z, a.y, false);
            // Run 457 ROUND13: arrow lands in wood / stone (foes keep their own hit sound).
            if (!foeNow && (grass || solid(a.x, a.z))) {
              const am = worldId === "meadow" ? swordMaterial(a.x, a.z) : isDungeon(worldId) || solid(a.x, a.z) ? "stone" : "wood";
              // Run 488 ARCHERY: in the open world a hero arrow sticks (soft ground, wood) or breaks (rock, stone walls, water)
              if (a.kind === "arrow" && worldId === "meadow") settleArrow(a, px, py, pz, grass ? "ground" : "wall", am);
              else sfx.arrowHit(am === "stone" ? "stone" : "wood");
            }
            dead = true;
            break;
          }
        }
        if (dead) live.arrows.splice(i, 1);
      }
    }

    for (let i = 0; i < 10; i++) {
      const m = bombs.current[i];
      if (!m) continue;
      const b = i === 0 ? bombBall.bomb : null;
      if (!b) {
        m.visible = false;
      } else {
        m.visible = true;
        m.position.set(b.x, b.y, b.z);
        m.rotation.set(b.rx, b.ry, b.rz);
        // Waiting to be blown up: the little spark blinks softly.
        const spark = m.children[0]?.children[2] as THREE.Mesh | undefined;
        const sm = spark?.material as THREE.MeshLambertMaterial | undefined;
        if (sm && "emissiveIntensity" in sm) sm.emissiveIntensity = 0.6 + Math.sin(live.playT * 14) * 0.4;
      }
    }
    for (let i = 0; i < 10; i++) {
      const m = blasts.current[i];
      if (!m) continue;
      if (blastAge.current[i]! >= 0) {
        if (!freeze) blastAge.current[i] += dt;
        const t = blastAge.current[i]!;
        if (t > 0.55) {
          blastAge.current[i] = -1;
          m.visible = false;
        } else {
          m.visible = true;
          const s = 0.7 + t * 8.5;
          m.scale.setScalar(s);
          const smoke = m.children[2] as THREE.Mesh | undefined;
          if (smoke) smoke.scale.setScalar(0.7 + t * 3.2);
          const mat = (m.children[0] as THREE.Mesh | undefined)?.material as THREE.MeshBasicMaterial | undefined;
          if (mat) mat.opacity = Math.max(0, 0.6 - t * 1.1);
        }
      } else m.visible = false;
    }
    for (let i = 0; i < 6; i++) {
      const m = booms.current[i];
      if (!m) continue;
      const b = live.booms[i];
      if (!b) m.visible = false;
      else {
        m.visible = true;
        m.position.set(b.x, b.y ?? live.y + 1, b.z);
        m.rotation.y = b.spin ?? 0;
        m.rotation.z = (b.spin ?? 0) * 0.35;
        const trail = m.children[5];
        if (trail) {
          trail.position.set(-b.vx * 0.018, 0, -b.vz * 0.018);
          trail.scale.set(1, 1, 1.2 + Math.hypot(b.vx, b.vz) * 0.04);
        }
      }
    }
    for (let i = 0; i < 10; i++) {
      const m = arrows.current[i];
      if (!m) continue;
      const a = live.arrows[i];
      if (!a) m.visible = false;
      else {
        m.visible = true;
        m.position.set(a.x, a.y, a.z);
        m.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz);
        const knife = a.kind === "knife";
        const body = m.children[0];
        const blade = m.children[1];
        if (body) body.visible = !knife;
        if (blade) blade.visible = knife;
        const trail = body?.children[2];
        if (trail) trail.position.set(0, 0, -0.45);
      }
    }
  });

  return (
    <group>
      {Array.from({ length: 10 }, (_, i) => (
        <group key={`bomb-${i}`} ref={(el) => { bombs.current[i] = el; }} visible={false}>
          <SquareBomb scale={1.0} />
        </group>
      ))}
      {Array.from({ length: 10 }, (_, i) => (
        <group key={`blast-${i}`} ref={(el) => { blasts.current[i] = el; }} visible={false}>
          <mesh>
            <icosahedronGeometry args={[0.62, 0]} />
            <meshBasicMaterial color="#f0a040" transparent opacity={0.7} depthWrite={false} />
          </mesh>
          <mesh>
            <octahedronGeometry args={[0.28, 0]} />
            <meshBasicMaterial color="#fff4d8" transparent opacity={0.9} depthWrite={false} />
          </mesh>
          <mesh position={[0.2, 0.25, -0.1]}>
            <dodecahedronGeometry args={[0.22, 0]} />
            <meshBasicMaterial color="#6a6058" transparent opacity={0.35} depthWrite={false} />
          </mesh>
          <mesh position={[-0.18, 0.12, 0.16]}>
            <dodecahedronGeometry args={[0.16, 0]} />
            <meshBasicMaterial color="#c45c38" transparent opacity={0.4} depthWrite={false} />
          </mesh>
        </group>
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <group key={`boom-${i}`} ref={(el) => { booms.current[i] = el; }} visible={false}>
          {/* Flying boomerang: 1.15 made it ~1.9 m across; 0.5 keeps it bold but hand-sized (~0.8 m). */}
          <HeroBoom scale={0.5} />
        </group>
      ))}
      {Array.from({ length: 10 }, (_, i) => (
        <group key={`arrow-${i}`} ref={(el) => { arrows.current[i] = el; }} visible={false}>
          {/* Thrown knives used to fly as fletched arrows: child 0 is the arrow, child 1 the knife. */}
          <group>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.011, 0.014, 0.78, 5]} />
              <meshLambertMaterial color="#8a5a32" />
            </mesh>
            <mesh position={[0, 0, 0.44]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <coneGeometry args={[0.026, 0.16, 5]} />
              <meshLambertMaterial color="#e7decc" />
            </mesh>
            <mesh position={[0, 0, -0.46]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.004, 0.004, 0.16, 3]} />
              <meshBasicMaterial color="#f4ead2" transparent opacity={0.35} depthWrite={false} />
            </mesh>
            <mesh position={[0.018, 0, -0.3]} rotation={[0.35, 0, 0.4]}>
              <boxGeometry args={[0.01, 0.08, 0.035]} />
              <meshLambertMaterial color="#f3efe4" />
            </mesh>
            <mesh position={[-0.018, 0, -0.3]} rotation={[-0.35, 0, -0.4]}>
              <boxGeometry args={[0.01, 0.08, 0.035]} />
              <meshLambertMaterial color="#d9d0c2" />
            </mesh>
          </group>
          <group rotation={[-Math.PI / 2, 0, 0]} visible={false}>
            <ThrowKnife />
          </group>
        </group>
      ))}
    </group>
  );
}

const SHIELD_BURN_S = 2.6;
/** Run 158 b17: a burning wooden shield chars while you hold it up; lower it ~0.7 s to put it out, or it burns away. */
function stepShieldBurn(rawDt: number, worldId: WorldId) {
  const dt = Math.min(rawDt, 1 / 20); // slow frames must not burn it away in a blink
  if (live.shieldFire <= 0) {
    if (live.shieldChar > 0) live.shieldChar = Math.max(0, live.shieldChar - dt * 0.04);
    return;
  }
  if (live.shieldUp) {
    live.shieldFire += dt;
    live.shieldCool = 0;
  } else {
    live.shieldFire += dt * 0.3;
    live.shieldCool += dt;
  }
  // Brief 20 phase 6: in the first temple (an uncleared Cinder Pit) the wooden shield chars but can't burn away.
  {
    if (worldId === "crater" && !useGame.getState().worldsCleared.includes("crater")) live.shieldFire = Math.min(live.shieldFire, SHIELD_BURN_S * 0.9);
  }
  live.shieldChar = Math.max(live.shieldChar, Math.min(1, live.shieldFire / SHIELD_BURN_S));
  if (live.shieldCool > 0.7) {
    live.shieldFire = 0;
    live.hint = "Phew. The flames are out.";
    return;
  }
  if (live.shieldFire >= SHIELD_BURN_S) {
    live.shieldFire = 0;
    live.shieldChar = 0;
    live.shieldUp = false;
    shieldBurnedUp(); // Run 502: bursts into glass shards; a steel shield he owns takes over
    puffAt(live.x, live.z, live.y + 1, false);
    sfx.ember();
    live.banner = "Your wooden shield burned up! The Market sells another, and a steel one that fire can't touch.";
    return;
  }
  live.hint = "Your shield is on fire! Lower it (let go of guard)!";
}

function FoeShots({ paused, worldId }: { paused: boolean; worldId: WorldId }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((_, dt) => {
    if (paused || live.paused) return;
    stepShieldBurn(dt, worldId);
    const keep: typeof live.foeShots = [];
    for (const s of live.foeShots) {
      s.age += dt;
      const ox = s.x;
      const oz = s.z;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      // Brief 10: shots break on walls instead of flying through houses.
      if (wallBetween(ox - s.vx * dt * 2, oz - s.vz * dt * 2, s.x + s.vx * dt * 2, s.z + s.vz * dt * 2, worldId)) {
        puffAt(s.x, s.z, s.y, false);
        continue;
      }
      s.y = heightAt(s.x, s.z) + 0.82;
      if (s.age > 2.2) continue;
      const d = Math.hypot(s.x - live.x, s.z - live.z);
      if (d < 1.08 && Math.abs(live.y - s.y) < 1.7 && s.age > 0.1) {
        if (shieldCovers(s.x, s.z)) {
          sfx.block();
          live.blockFlash = 1;
          // Run 158 b17: an ember shot sets the wooden shield alight (the Market's steel one never burns).
          if (s.fire && !heroShieldIsMetal() && live.shieldFire <= 0) {
            live.shieldFire = 0.001;
            live.shieldCool = 0;
          }
          heroShieldSpark(s.x, s.y, s.z);
          if (live.shieldAge < 0.28) live.hitStop = Math.max(live.hitStop, 0.05);
        } else if (!live.god && live.heroFlash < 0.22) {
          useGame.getState().hurtField(1, false, { x: s.x, z: s.z });
          live.heroFlash = 0.85;
          const n = d || 1;
          live.knock = { vx: ((live.x - s.x) / n) * 6.4, vz: ((live.z - s.z) / n) * 6.4, t: 0.16 };
        }
        puffAt(s.x, s.z, s.y, false);
        continue;
      }
      keep.push(s);
    }
    live.foeShots = keep;
    for (let i = 0; i < refs.current.length; i++) {
      const m = refs.current[i];
      if (!m) continue;
      const shot = keep[i];
      if (!shot) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(shot.x, shot.y, shot.z);
    }
  });
  return (
    <group>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.13, 6, 5]} />
          <meshBasicMaterial color="#e07040" />
        </mesh>
      ))}
    </group>
  );
}

function Foes({
  worldId,
  defeated,
  hooks,
  paused,
}: {
  worldId: WorldId;
  defeated: string[];
  hooks: WorldHooks;
  paused: boolean;
}) {
  const spots = useMemo(() => {
    const gone = (id: string) => defeated.includes(id) && live.playT - (justKilled.get(id) ?? -99) > 3;
    const base = fieldActors(worldId).enemies.filter((e) => !gone(e.id)).map((e) => {
      const snow = Math.hypot(e.x - SNOW_AT.x, e.z - SNOW_AT.z) < 100;
      // Brief 10: away from the snow, every other plusling becomes a timesprout (the ranged kiter), so the field
      // mixes chargers (plusling), shooters (timesprout) and post guards (glyphite) instead of one kind.
      if (e.kind === "plusling" && !snow && Number(e.id.replace(/\D/g, "")) % 2 === 1) return { ...e, kind: "timesprout" };
      if (e.kind === "timesprout" && snow) return { ...e, kind: "plusling" };
      return e;
    });
    if (worldId !== "meadow") return base;
    const pack = [
      { id: "snow-w1", kind: "icefang", x: SNOW_AT.x + 7, z: SNOW_AT.z + 4 },
      { id: "snow-w2", kind: "icefang", x: SNOW_AT.x - 9, z: SNOW_AT.z + 2 },
      { id: "snow-w3", kind: "icefang", x: SNOW_AT.x + 2, z: SNOW_AT.z - 10 },
    ];
    // Run 416 ALIVE_FOLK: foes that go after the outskirts field folk (each carries `prey`).
    return (base as { id: string; kind: string; x: number; z: number; prey?: string }[]).concat(pack.filter((e) => !gone(e.id)), folkFoeSpots().filter((e) => !gone(e.id)));
  }, [worldId, defeated]);
  return (
    <group>
      {spots.map((e, i) => (
        <FoeBody key={e.id} spot={e} worldId={worldId} hooks={hooks} paused={paused} seed={i} />
      ))}
    </group>
  );
}

/** Run 416 ALIVE_FOLK: with the monster switch off (Run 291), only the foes that come for the field folk spawn
 *  (Payton 12/7 asked for enemies that go after villagers). Same FoeBody, same sword and kill code. */
function FolkFoes({ defeated, hooks, paused }: { defeated: string[]; hooks: WorldHooks; paused: boolean }) {
  const spots = useMemo(() => folkFoeSpots().filter((e) => !(defeated.includes(e.id) && live.playT - (justKilled.get(e.id) ?? -99) > 3)), [defeated]);
  return (
    <group>
      {spots.map((e, i) => (
        <FoeBody key={e.id} spot={e} worldId="meadow" hooks={hooks} paused={paused} seed={i + 3} />
      ))}
    </group>
  );
}

/** NUM-112: King Malverak speaks real voice lines in his boss intro (cutsceneVoices.ts MALV_INTRO_CLIPS). */
let malvRing0 = -1;
let malvRingHit = false;
/** NUM-117: Underground Vault exploration timer & startled-turn ambush cutscene state. */
let vaultExploreS = 0;
let vaultAmbush: VaultAmbushState | null = null;
/**
 * NUM-61 MALVERAK_PHASES + NUM-117 VAULT_AMBUSH: runs Kal's startled-turn villain ambush cutscene in the Underground
 * Vault beneath Numeria Castle, then transitions directly into King Malverak's multi-phase boss fight right inside
 * the vault. Returns true while the cutscene or phase owns his movement and pose.
 */
function stepMalverakFight(
  dt: number,
  d: number,
  dx: number,
  dz: number,
  hpNow: number,
  p: { x: number; z: number },
  yaw: { current: number },
  poseRef: { current: FangPose },
  hopY: { current: number },
  worldId: WorldId,
): boolean {
  const max = fieldHits("warden");
  if (import.meta.env.DEV) (window as unknown as { __malv?: typeof MALV }).__malv = MALV;
  if (!MALV.introSeen) {
    if (!vaultAmbush) {
      vaultExploreS += dt;
      // Hide Malverak behind the south vault entrance stairs while the hero explores & approaches The Book of True Names.
      p.x = 0;
      p.z = 14.5;
      yaw.current = 0;
      poseRef.current = "idle";
      live.malverakTalk = false;
      if (shouldTriggerVaultAmbush(vaultExploreS, live.x, live.z, MALV.introSeen)) {
        vaultAmbush = newVaultAmbush();
        live.x = 0;
        live.z = BOOK_OF_TRUE_NAMES_AT.z + 2.1;
        live.yaw = 0;
        live.speed = 0;
        live.malverakTalk = true;
      } else {
        return true;
      }
    }
    if (vaultAmbush && vaultAmbush.active) {
      const fr = stepVaultAmbush(vaultAmbush, dt);
      const st = useGame.getState();
      const age = heroAgeNow.age === "teen" ? "teen" : "young";
      p.x = 0;
      p.z = fr.villainZ;
      yaw.current = 0;
      poseRef.current = fr.beat.villainZ0 !== fr.beat.villainZ1 ? "walk" : "idle";
      live.yaw = fr.heroYaw;
      live.speed = 0;
      live.malverakTalk = true;
      if (fr.startled) {
        live.z = BOOK_OF_TRUE_NAMES_AT.z + 1.65;
        hopY.current = Math.sin(fr.beatU * Math.PI) * 0.25;
      }
      if (fr.enteredBeat !== null) {
        MALV.words = fr.beat.who === "{name}" ? fr.beat.say : `King Malverak: ${fr.beat.say}`;
        live.listen = MALV.words;
        if (fr.enteredBeat === 1) sfx.thud();
        if (fr.enteredBeat === 2) {
          playClip(heroVocalClip("gasp", 0, undefined, age), 0.85);
          rumbleKind("tick");
        }
        const cue = vaultAmbushVoiceFor(fr.enteredBeat, undefined, age);
        if (cue) playCutsceneVoice(cue.clip, { vol: 0.96, rate: cue.rate });
        const nextCue = vaultAmbushVoiceFor(fr.enteredBeat + 1, undefined, age);
        if (nextCue) preloadCutsceneVoice(nextCue.clip);
      }
      const gy = heightAt(0, BOOK_OF_TRUE_NAMES_AT.z);
      if (fr.beat.phase === "gaze") {
        live.shotCam = { x: 2.1, y: gy + 2.2, z: BOOK_OF_TRUE_NAMES_AT.z + 3.8, lx: 0, ly: gy + 1.5, lz: BOOK_OF_TRUE_NAMES_AT.z };
      } else if (fr.beat.phase === "footsteps") {
        live.shotCam = { x: 2.8, y: gy + 2.4, z: BOOK_OF_TRUE_NAMES_AT.z - 0.6, lx: 0, ly: gy + 1.4, lz: fr.villainZ };
      } else if (fr.beat.phase === "turn") {
        live.shotCam = { x: -1.8, y: gy + 1.8, z: live.z + 2.6, lx: 0, ly: gy + 1.25, lz: live.z };
      } else if (fr.beat.phase === "reveal" || fr.beat.phase === "scheme") {
        live.shotCam = { x: 2.5, y: gy + 2.0, z: fr.villainZ - 3.0, lx: 0, ly: gy + 1.6, lz: fr.villainZ };
      } else {
        live.shotCam = { x: 3.4, y: gy + 2.2, z: (live.z + fr.villainZ) * 0.5, lx: 0, ly: gy + 1.4, lz: (live.z + fr.villainZ) * 0.5 };
      }
      if (fr.done) {
        stopCutsceneVoice(0.08);
        live.shotCam = null;
        live.malverakTalk = false;
        live.listen = "";
        MALV.words = "";
        MALV.introSeen = true;
        MALV.fight = newFight(true);
        sfx.bossRoar();
        rumbleKind("land");
        vaultAmbush = null;
        vaultExploreS = 0;
        return false;
      }
      return true;
    }
  }
  if (!MALV.fight) MALV.fight = newFight(MALV.introSeen);
  let f = MALV.fight;
  // Walked out mid-fight (or fell and came back): start over, without the talk once he has had his say.
  if (f.state !== "intro" && d > 40) {
    stopCutsceneVoice(0.08);
    f = MALV.fight = newFight(true);
    live.malverakTalk = false;
    return false;
  }
  const ground = heightAt(p.x, p.z);
  MALV.now = live.playT;
  MALV.x = p.x;
  MALV.z = p.z;
  MALV.y = ground;
  MALV.yaw = yaw.current;
  MALV.hitT = live.foeHitT[MALV_ID] ?? -9;
  if (MALV.glint > 0) MALV.glint = Math.max(0, MALV.glint - dt * 1.4);
  const ev = stepFight(f, dt, { near: d < MALV_TALK_NEAR, hpFrac: Math.max(0, hpNow) / max });
  const heroDown = live.y < heightAt(live.x, live.z) + 0.45;
  for (const e of ev) {
    if (e.e === "talk") {
      const line = MALV_INTRO[e.i]!;
      MALV.words = line.text;
      const clip = MALV_INTRO_CLIPS[e.i];
      if (clip) playCutsceneVoice(clip, { vol: 0.95, rate: 0.92 });
      preloadCutsceneVoice(MALV_INTRO_CLIPS[e.i + 1]);
      if (e.i === 0) sfx.thud();
    } else if (e.e === "talkDone") {
      stopCutsceneVoice(0.08);
      MALV.introSeen = true;
      MALV.words = "";
      sfx.bossRoar();
      rumbleKind("land");
    } else if (e.e === "rise") {
      playClip("enemy-dust", 0.95, { rate: 0.7 });
      sfx.bossRoar();
      rumbleKind("bigImpact");
      puffAt(p.x, p.z, undefined, true);
      sparkAt(p.x, ground + 1.2, p.z, 14);
      live.hint = "He turned into a giant dust ghost! You can still hit him.";
    } else if (e.e === "wind") {
      if (e.move === "heavy") {
        MALV.glint = 1;
        sfx.tell();
        rumbleKind("tick");
        live.hint = "His claw flashed! Hold your shield up!";
      } else if (e.move === "slam") {
        f.slam = { x: live.x, z: live.z };
        sfx.thud();
        live.hint = "Step out of the purple circle!";
      } else if (e.move === "sweep") {
        sfx.thud();
        live.hint = "A dust wave! Jump over it or block it!";
      } else sfx.hiss();
    } else if (e.e === "strike") {
      if (e.move === "heavy") {
        sfx.claw();
        if (d < HEAVY_REACH && touchingHero()) {
          if (shieldCovers(p.x, p.z)) {
            sfx.block();
            playClip("sword-clang", 0.95, { rate: 0.85 });
            rumbleKind("block");
            live.blockFlash = 1;
            live.hitStop = Math.max(live.hitStop, 0.12);
            heroShieldSpark(live.x - (dx / (d || 1)) * 0.45, live.y + 0.95, live.z - (dz / (d || 1)) * 0.45, -dx, -dz);
            sparkAt(live.x, live.y + 1.1, live.z, 16);
            heavyBlocked(f);
            live.hint = "CLANG! You blocked it and he stumbled!";
            if (d > 0.001) live.knock = { vx: (dx / d) * 4, vz: (dz / d) * 4, t: 0.14 };
          } else if (!live.god && live.heroFlash < 0.22) {
            useGame.getState().hurtField(3, false, p);
            rumbleKind("bigImpact");
            if (d > 0.001) live.knock = { vx: (dx / d) * 12, vz: (dz / d) * 12, t: 0.3 };
            live.hint = "Ouch! When his claw flashes, hold your shield up.";
          }
        }
      } else if (e.move === "volley") {
        const n = volleyCount(f.phase);
        const base = Math.atan2(dx, dz);
        for (let i = 0; i < n && live.foeShots.length < 12; i++) {
          const a = base + (i - (n - 1) / 2) * 0.22;
          live.foeShots.push({ x: p.x + Math.sin(a) * 1.6, y: ground + 1.4, z: p.z + Math.cos(a) * 1.6, vx: Math.sin(a) * 8.2, vz: Math.cos(a) * 8.2, age: 0 });
        }
        playClip("enemy-dust", 0.6, { rate: 1.25 });
      } else if (e.move === "sweep") {
        malvRing0 = 0;
        malvRingHit = false;
        rumbleKind("land");
        puffAt(p.x, p.z, undefined, true);
      } else if (e.move === "slam" && f.slam) {
        const s = f.slam;
        puffAt(s.x, s.z, undefined, true);
        crackAt(s.x, s.z);
        sfx.thud();
        rumbleKind("bigImpact");
        live.stompT = 0.4;
        if (Math.hypot(live.x - s.x, live.z - s.z) < SLAM_R && touchingHero()) {
          if (shieldCovers(s.x, s.z)) {
            sfx.block();
            live.blockFlash = 1;
          } else if (!live.god && live.heroFlash < 0.22) {
            useGame.getState().hurtField(3, false, s);
            const n = Math.hypot(live.x - s.x, live.z - s.z) || 1;
            live.knock = { vx: ((live.x - s.x) / n) * 10, vz: ((live.z - s.z) / n) * 10, t: 0.26 };
          }
        }
      }
    } else if (e.e === "fall") {
      playClip("enemy-dust", 0.8, { rate: 0.85 });
      rumbleKind("land");
      puffAt(p.x, p.z, undefined, true);
    } else if (e.e === "breather") {
      live.hint = "He is out of breath! Hit him now!";
      sfx.thud();
    } else if (e.e === "recover") {
      sfx.bossRoar();
      live.hint = "He is getting back up!";
    }
  }
  // The sweeping dust wave: once per sweep, when its edge passes you on the ground (jump it, or block it).
  if (f.ringR >= 0) {
    if (!malvRingHit && heroDown && ringCrosses(malvRing0, f.ringR, d)) {
      malvRingHit = true;
      if (shieldCovers(p.x, p.z)) {
        sfx.block();
        live.blockFlash = 1;
      } else if (!live.god && live.heroFlash < 0.22) {
        useGame.getState().hurtField(2, false, p);
        if (d > 0.001) live.knock = { vx: (dx / d) * 8, vz: (dz / d) * 8, t: 0.2 };
      }
    }
    malvRing0 = f.ringR;
  } else malvRing0 = -1;
  live.malverakTalk = f.state === "intro" && f.introI >= 0;
  MALV.wordsA = live.malverakTalk ? 1 : Math.max(0, MALV.wordsA - dt * 3);
  if (f.state === "person") return false;
  yaw.current = Math.atan2(-dx, -dz);
  hopY.current *= Math.max(0, 1 - dt * 8);
  if (f.state === "ghost" && f.staggerT <= 0) {
    // Looms in slowly when you are far; never backs off, so you can always walk up and hit him.
    const want = Math.max(0, d - 4.5);
    const sp = 1.7 * Math.min(1, want);
    p.x += (dx / (d || 1)) * sp * dt;
    p.z += (dz / (d || 1)) * sp * dt;
    const q = collideFoe(p.x, p.z, worldId);
    p.x = q.x;
    p.z = q.z;
  }
  poseRef.current = f.state === "intro" ? "idle" : f.state === "breather" ? "idle" : f.state === "ghost" ? "walk" : "yell";
  return true;
}

function FoeBody({
  spot,
  worldId,
  paused,
  seed,
}: {
  spot: { id: string; kind: string; x: number; z: number; prey?: string };
  worldId: WorldId;
  hooks: WorldHooks;
  paused: boolean;
  seed: number;
}) {
  const [show, setShow] = useState(() => Math.hypot(live.x - spot.x, live.z - spot.z) < (live.quality === "high" ? 80 : 36));
  const [dead, setDead] = useState(false);
  const pos = useRef({ x: spot.x, z: spot.z });
  const root = useRef<THREE.Group>(null);
  const yaw = useRef(0);
  const poseRef = useRef<FangPose>("walk");
  // Run 151 FANG_VARIETY (Payton): seeded build (skinny / short / big), speed 0.75-1.35x, and ~30% do backflips.
  const vary = useMemo(() => {
    const big = spot.kind === "warden" || spot.kind === "remainder" || spot.kind === "leftover";
    if (big) return { sx: 1, sy: 1, sz: 1, speed: 1, flip: -1 };
    const b = foeRand(seed, 1);
    const [sx, sy, sz] = b < 0.33 ? [0.84, 1.08, 0.88] : b < 0.66 ? [1.0, 0.84, 1.0] : [1.16, 1.12, 1.14];
    return { sx, sy, sz, speed: 0.75 + foeRand(seed, 3) * 0.6, flip: foeRand(seed, 4) < 0.3 ? 4 + foeRand(seed, 5) * 4 : -1 };
  }, [seed, spot.kind]);
  const flipU = useRef(0);
  const flipCd = useRef(vary.flip);
  const swipeAt = useRef(-9);
  const wind = useRef(0);
  const hopY = useRef(0);
  const orbitA = useRef(seed * 1.7);
  const lungeT = useRef(0.4 + seed * 0.05);
  /** Boss: seconds left winded after a lunge (the vulnerable window). */
  const recoverT = useRef(0);
  const tele = useRef(false);
  /** Run 119: last frame's pose was the attack tell (edge trigger for its sound). */
  const wasTell = useRef(false);
  const tellSaid = useRef(-9);
  const hideU = useRef(spot.kind === "glyphite" ? 1 : 0);
  const spitT = useRef(0.8 + seed * 0.2);
  const orbitDir = useRef<1 | -1>(seed % 2 ? 1 : -1);
  const callT = useRef(1.6 + seed * 0.15);
  const dying = useRef(0);
  /** Patrol: a slow amble round the spawn spot while you're out of range; leashed home after a chase. */
  /** Run 104: true while it gives up a chase that dragged it too far from home; it walks back and ignores you. */
  const homing = useRef(false);
  /** Run 107: last dry spot it stood on (null until it has stood on dry ground, so a foe placed in water can walk out). */
  const dry = useRef<{ x: number; z: number } | null>(null);
  const roam = useRef({ x: spot.x, z: spot.z, t: 1 + (seed % 5) * 0.6 });
  /** Detect beat: the first moment it notices you it stops and hisses before coming. */
  const alertT = useRef(0);
  const wasAggro = useRef(false);
  const shownYaw = useRef(0);
  /** Knockback as a short slide (was an instant 7.2 m jump): same distance, eased over ~0.2 s. */
  const kb = useRef({ vx: 0, vz: 0, t: 0 });
  /** Hit flash: meshes swapped to plain white for ~70 ms, then restored (no shared material is touched). */
  const flashOn = useRef(false);
  const saved = useRef(new Map<THREE.Mesh, THREE.Material | THREE.Material[]>());
  const setFlash = (want: boolean) => {
    if (want === flashOn.current || !root.current) return;
    flashOn.current = want;
    if (want) live.foeFlashN += 1;
    root.current.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (want) {
        saved.current.set(m, m.material);
        m.material = FLASH_MAT;
      } else {
        const orig = saved.current.get(m);
        if (orig) m.material = orig;
      }
    });
    if (!want) saved.current.clear();
  };
  useFrame((_, dt) => {
    if (dead) return;
    const lim = live.quality === "high" ? 80 : 36;
    const near = Math.hypot(live.x - pos.current.x, live.z - pos.current.z) < lim;
    if (near !== show) setShow(near);
    if (!root.current) return;
    if ((useGame.getState().defeated[worldId] ?? []).includes(spot.id) && dying.current <= 0) {
      dying.current = 0.001;
    }
    hopY.current = Math.max(0, hopY.current - dt * 2.6);
    if (dying.current > 0 && !isShadowBoss(spot.kind, spot.id) && !isTempleBoss(worldId, spot.kind)) {
      // NUM-155 (Kal, Dec 28): a regular enemy falls over, then bursts into a purple cloud with the low bomb boom.
      dying.current += dt;
      const t = dying.current - 0.001;
      const ph = shadowDeathPhase(t);
      const gy = heightAt(pos.current.x, pos.current.z);
      root.current.position.set(pos.current.x, gy, pos.current.z);
      root.current.rotation.y = yaw.current;
      root.current.rotation.z = shadowFallU(t) * (Math.PI * 0.5);
      root.current.scale.set(vary.sx, vary.sy, vary.sz);
      root.current.visible = ph === "fall";
      setFlash(t < 0.08 && ph === "fall");
      if (ph !== "fall" && root.current.userData.poofed !== true) {
        root.current.userData.poofed = true;
        setFlash(false);
        spawnShadowCloud(pos.current.x, gy + 0.7, pos.current.z, 1.15 * Math.max(vary.sx, vary.sy));
        // NUM-165 stage 3A: its own death voice plus the recorded boom with no synthesized rumble
        fieldFoeVoice(spot.kind, "death", pos.current.x, pos.current.z, spot.id, 0.9);
        try { foeDeathBoom(pos.current.x, pos.current.z); } catch { /* ignore */ }
      }
      if (ph === "gone") setDead(true);
      return;
    }
    if (dying.current > 0) {
      dying.current += dt;
      hopY.current = Math.max(hopY.current, 0.12 + dying.current * 0.15);
      poseRef.current = "hiss";
      const fall = Math.max(0.55, 1 - dying.current * 0.55);
      root.current.position.set(pos.current.x, heightAt(pos.current.x, pos.current.z) + hopY.current * 0.25 * templeBossScale(worldId), pos.current.z);
      root.current.rotation.y = yaw.current;
      root.current.rotation.z = Math.min(1.35, dying.current * 4.4);
      root.current.scale.set(fall, fall * 0.92, fall);
      setFlash(dying.current < 0.08);
      if (dying.current > 0.04 && dying.current < 0.1) puffAt(pos.current.x, pos.current.z, undefined, true);
      // Defeat: topple, then a poof that swallows the body (and the drop is already on the ground).
      if (dying.current > 0.36 && !flashOn.current && root.current.userData.poofed !== true) {
        root.current.userData.poofed = true;
        puffAt(pos.current.x, pos.current.z, undefined, true);
        sparkAt(pos.current.x, heightAt(pos.current.x, pos.current.z) + 0.6, pos.current.z, 9);
        sfx.foeDown();
      }
      if (dying.current > 0.36) root.current.scale.multiplyScalar(Math.max(0.05, 1 - (dying.current - 0.36) * 8));
      if (dying.current > 0.48) {
        if (spot.kind === "warden" || spot.kind === "remainder" || spot.kind === "leftover") {
          live.bossTitle = null;
          live.bossHp = 0;
        }
        setDead(true);
      }
      return;
    }
    if (!paused && !live.paused && !live.house && !live.doorMath && live.hitStop <= 0.01) {
      const dx = live.x - pos.current.x;
      const dz = live.z - pos.current.z;
      const d = Math.hypot(dx, dz);
      const town = inVillage(pos.current.x, pos.current.z) || inVillage(live.x, live.z);
      const boss = spot.kind === "warden" || spot.kind === "remainder" || spot.kind === "leftover";
      let aggroR = town
        ? 0
        : boss
          ? 16.4
          : spot.kind === "glyphite"
            ? 8.4
            : spot.kind === "emberling"
              ? 14.2
              : spot.kind === "timesprout"
                ? 12.4
                : 10.6;
      if (live.crouch && !boss && !town && aggroR > 0) {
        const fx = -Math.sin(yaw.current);
        const fz = -Math.cos(yaw.current);
        const facing = d > 0.08 ? (fx * dx + fz * dz) / d : 1;
        const seesYou = facing > 0.42 && d < 3.4;
        const hearsYou = d < 1.5;
        if (!seesYou && !hearsYou) aggroR = 0;
      }
      // Run 148 HERO_ALOFT (Payton): up in the balloon, on a zip line or flying, foes don't notice or chase him.
      // NUM-129 (Kal): foes should not notice him high in the air on the kite or falling.
      if (live.balloonRide || live.zipping || live.cheatFly || live.dragonRide || heroAloftForFoe(live.y, heightAt(pos.current.x, pos.current.z), Boolean(live.gliding))) aggroR = 0;
      // Run 52: line of sight. A foe only notices you if nothing solid stands between you (walls, houses,
      // trunks: the same solids that stop its feet), unless you're within earshot (2.2 m) or just hit it.
      // Once it has you it keeps chasing while you stay in range, so ducking behind a tree can lose a fresh
      // foe but not shake an angry one.
      if (d < aggroR && !wasAggro.current && !boss && d > 2.2 && live.playT - (live.foeHitT[spot.id] ?? -9) > 1) {
        const steps = Math.min(16, Math.ceil(d / 0.9));
        for (let k = 1; k < steps; k++) {
          const u = k / steps;
          const px = pos.current.x + dx * u;
          const pz = pos.current.z + dz * u;
          const q = collideFoe(px, pz, worldId);
          if (Math.abs(q.x - px) + Math.abs(q.z - pz) > 0.05) {
            aggroR = 0;
            break;
          }
        }
      }
      if (!boss && spot.kind !== "glyphite") {
        // Run 104 leash: a foe pulled more than FOE_LEASH from its spot drops the chase and walks home (brisk),
        // ignoring you until it is back near home. It used to follow you anywhere while you stayed in range.
        const homeD = Math.hypot(pos.current.x - spot.x, pos.current.z - spot.z);
        if (homeD > FOE_LEASH) homing.current = true;
        else if (homeD < 3.5) homing.current = false;
        if (homing.current) aggroR = 0;
      }
      if (d < aggroR) {
        // Run 457 WARCRY (round 13 WARCRY 2): the first time this enemy notices the hero it gives a war cry (cooldown so a group
        // does not shout all at once).
        if (!live.aggroIds.has(spot.id) && !boss) {
          // NUM-165 stage 3A: voiced field foes notice you with their own voice; others keep the shared war cry.
          if (fieldVoiceFamily(spot.kind)) fieldFoeVoice(spot.kind, "notice", pos.current.x, pos.current.z, spot.id);
          else sfx.warCry();
        }
        live.aggroIds.add(spot.id);
        // Run 89: the first time a kind of enemy notices you, the helper bubble names it and says what beats it.
        if (isTempleBoss(worldId, spot.kind)) noteFoe(`boss-${worldId}`, TEMPLE_BOSS_BODY[worldId]!.tip);
        else noteFoe(spot.kind);
      }
      else live.aggroIds.delete(spot.id);
      if (spot.kind === "sandwight" && d < aggroR && d > 3) {
        callT.current -= dt;
        if (callT.current <= 0) {
          callT.current = 4.4;
          for (const [id, p] of Object.entries(live.foeTrack)) {
            if (!p || id === spot.id) continue;
            if (Math.hypot(p.x - pos.current.x, p.z - pos.current.z) < 14) live.aggroIds.add(id);
          }
          poseRef.current = "hiss";
        }
      }
      const hpNow = live.foeHp[spot.id] ?? fieldHits(spot.kind);
      const phase2 = boss && hpNow <= Math.ceil(fieldHits(spot.kind) / 2);
      if (phase2 && !live.smashed[`phase-${spot.id}`]) {
        live.smashed[`phase-${spot.id}`] = true;
        live.bossTitle = "Second wind";
        live.bossTitleT = 2.4;
        sfx.thud();
      }
      if (boss && d < aggroR) {
        live.bossSeen = live.playT;
        if (!phase2) live.bossTitle = spot.kind === "leftover" ? "The Iron Champion" : live.bossTitle || (isTempleBoss(worldId, spot.kind) ? templeBossName(worldId) : "The Hollow Warden");
        live.bossTitleT = Math.max(live.bossTitleT, 0.4);
        live.bossMax = fieldHits(spot.kind);
        live.bossHp = live.foeHp[spot.id] ?? live.bossMax;
      }
      // NUM-61 MALVERAK_PHASES: the keep king talks, turns into a giant dust ghost, makes you block, then rests.
      const malvOwn = worldId === "keep" && spot.id === MALV_ID ? stepMalverakFight(dt, d, dx, dz, hpNow, pos.current, yaw, poseRef, hopY, worldId) : false;
      const hitAgo = live.playT - (live.foeHitT[spot.id] ?? -9);
      const frozen = (live.foeFreeze[spot.id] ?? -9) > live.playT; // Run 229: Shiny Magic Sword
      if (frozen) wind.current = 0;
      const stunned = hitAgo < 0.42 || frozen;
      const aggroNow = d < aggroR;
      if (aggroNow && !wasAggro.current && !boss && hitAgo > 1) alertT.current = spot.kind === "emberling" ? 0.22 : spot.kind === "glyphite" ? 0 : 0.42;
      wasAggro.current = aggroNow;
      if (alertT.current > 0) alertT.current -= dt;
      const patrol = () => {
          // Patrol: pick a spot within 4 m of home, amble there, pause, repeat. After a chase it walks home.
          const r = roam.current;
          const hx = pos.current.x - spot.x;
          const hz = pos.current.z - spot.z;
          if (Math.hypot(hx, hz) > 6.5) {
            r.x = spot.x;
            r.z = spot.z;
            r.t = 0;
          }
          const ox = r.x - pos.current.x;
          const oz = r.z - pos.current.z;
          const od = Math.hypot(ox, oz);
          if (od > 0.35) {
            const amble = (spot.kind === "driplet" ? 0.7 : spot.kind === "timesprout" ? 0.55 : spot.kind === "plusling" || spot.kind === "nag" || isWolfishFoe(spot.kind) ? 1.05 : 0.85) * (homing.current ? 2.6 : 1);
            pos.current.x += (ox / od) * amble * dt;
            pos.current.z += (oz / od) * amble * dt;
            yaw.current = Math.atan2(-ox, -oz);
            poseRef.current = "walk";
            const wall = keepFoeOutOfTown(collideFoe(pos.current.x, pos.current.z, worldId), worldId);
            if (Math.hypot(wall.x - pos.current.x, wall.z - pos.current.z) > 1e-4) {
              r.x = wall.x;
              r.z = wall.z;
              r.t = 0.4;
            }
            pos.current.x = wall.x;
            pos.current.z = wall.z;
          } else {
            r.t -= dt;
            if (r.t <= 0) {
              const a = Math.random() * Math.PI * 2;
              const rad = 1.2 + Math.random() * 2.8;
              r.x = spot.x + Math.cos(a) * rad;
              r.z = spot.z + Math.sin(a) * rad;
              r.t = 1.6 + Math.random() * 2.6;
            }
          }
      };
      // Run 416 ALIVE_FOLK (Payton: "the enemy should be trying to hurt them"): a foe with prey goes after that
      // villager while the hero is more than 4.5 m off; its swipe knocks them down (no damage, no harm shown). Once the
      // hero comes close it turns on him with the normal fight code below.
      const preyP = spot.prey && folkPhase[spot.prey] !== "thanked" ? live.npcPos[spot.prey] : undefined;
      if (preyP && !town && !stunned && kb.current.t <= 0 && d > 4.5 && !(aggroNow && hitAgo < 3)) {
        const px = preyP.x - pos.current.x;
        const pz = preyP.z - pos.current.z;
        const pd = Math.hypot(px, pz) || 1;
        yaw.current = Math.atan2(-px, -pz);
        if (pd > KNOCK_R) {
          const sp = 2.3 * vary.speed;
          pos.current.x += (px / pd) * sp * dt;
          pos.current.z += (pz / pd) * sp * dt;
          poseRef.current = pd < 4 ? "chase" : "walk";
        } else if (live.playT - swipeAt.current > 1.7 && (folkDown[spot.prey!] ?? 0) <= 0) {
          swipeAt.current = live.playT;
          poseRef.current = "swipe";
          folkDown[spot.prey!] = DOWN_S;
          sfx.claw();
        } else poseRef.current = "hiss";
        // Run 416: while she is down, the raider stands ~1.7 m off instead of clipping through her.
        if ((folkDown[spot.prey!] ?? 0) > 0 && pd < 1.7) {
          pos.current.x -= (px / pd) * Math.min(1.7 - pd, 3 * dt);
          pos.current.z -= (pz / pd) * Math.min(1.7 - pd, 3 * dt);
        }
        const wall = keepFoeOutOfTown(collideFoe(pos.current.x, pos.current.z, worldId), worldId);
        pos.current.x = wall.x;
        pos.current.z = wall.z;
      } else if (town) {
        poseRef.current = "idle";
        if (!boss && !stunned && kb.current.t <= 0 && spot.kind !== "glyphite") patrol();
      } else if (!stunned && aggroNow && alertT.current > 0) {
        yaw.current = Math.atan2(-dx, -dz);
        poseRef.current = "hiss";
        hopY.current = Math.max(hopY.current, 0.18);
      } else if (!stunned && d < aggroR && (d > 1.18 || boss)) {
        // Bosses keep their attack cycle even when you hug them (it used to freeze, guard up, forever).
        yaw.current = Math.atan2(-dx, -dz);
        const sp =
          (spot.kind === "emberling" ? 3.55 : spot.kind === "glyphite" ? 1.18 : spot.kind === "timesprout" ? 1.82 : boss ? 2.55 : 2.22) * vary.speed;
        const circle = spot.kind === "timesprout";
        const lunge = spot.kind === "emberling";
        const charge = spot.kind === "plusling" || spot.kind === "nag" || isWolfishFoe(spot.kind);
        const hop = spot.kind === "driplet";
        const hide = spot.kind === "glyphite";
        const spitKind = spot.kind === "emberling" || hop || circle || (boss && !malvOwn && (live.foeHp[spot.id] ?? 6) <= 4);
        // Brief 9/10: the timesprout is the ranged one. It plants, glows and rears for 0.55 s before each shot.
        let aiming = false;
        if (hide) {
          const want = d < 5.4 || hitAgo < 2.2 ? 0 : 1;
          hideU.current += (want - hideU.current) * (1 - Math.exp(-dt * 4.2));
        } else hideU.current += (0 - hideU.current) * (1 - Math.exp(-dt * 6));
        if (spitKind) {
          spitT.current -= dt;
          const aimOk = spitT.current < 0.55 && d > 2.2 && d < (circle ? 13 : 11) && live.foeShots.length < 6 && !wallBetween(pos.current.x, pos.current.z, live.x, live.z, worldId);
          if (circle && aimOk && spitT.current < 0.55 && spitT.current > 0) {
            aiming = true;
            poseRef.current = "hiss";
            hopY.current = Math.max(hopY.current, 0.14);
            live.foeAim = live.foeAim ?? {};
            live.foeAim[spot.id] = live.playT;
          }
          // Run 115: the Bog Lizard spat with no warning (pose changed on the shot frame only): plant and tell 0.36 s first.
          if (hop) {
            // Held through brief aim dropouts (it hops in and out of 2.2 m, other shots in the air): cancelling on
            // every dropout re-told it ~3 times a second. Given up only when you are far off or right on it.
            if (tele.current && (d > 12 || d < 1.6)) tele.current = false;
            else if (aimOk && spitT.current <= 0.36 && !tele.current) {
              tele.current = true;
              spitT.current = 0.36;
            }
            if (tele.current) aiming = true;
          }
          if (spitT.current <= 0 && aimOk && (!hop || tele.current)) {
            if (hop) tele.current = false;
            spitT.current = hop ? 1.85 : boss ? 1.15 : circle ? 2.6 : 2.4;
            const n = d || 1;
            live.foeShots.push({
              x: pos.current.x,
              y: heightAt(pos.current.x, pos.current.z) + 0.9,
              z: pos.current.z,
              vx: (dx / n) * 9.4,
              vz: (dz / n) * 9.4,
              age: 0,
              fire: spot.kind === "emberling",
            });
            poseRef.current = "hiss";
          }
        }
        if (malvOwn) {
          // NUM-61: stepMalverakFight moved him and set his pose this frame.
        } else if (boss && recoverT.current > 0) {
          // Vulnerable window: winded after the lunge, crouched and still, guard down.
          recoverT.current -= dt;
          poseRef.current = "sit";
          hopY.current *= Math.max(0, 1 - dt * 8);
        } else if (boss) {
          lungeT.current -= dt;
          if (lungeT.current > 0.85) {
            orbitA.current += dt * 0.85;
            const hold = 4.4;
            const tx = live.x + Math.cos(orbitA.current) * hold;
            const tz = live.z + Math.sin(orbitA.current) * hold;
            const ox = tx - pos.current.x;
            const oz = tz - pos.current.z;
            const od = Math.hypot(ox, oz) || 1;
            pos.current.x += (ox / od) * sp * dt;
            pos.current.z += (oz / od) * sp * dt;
            poseRef.current = "chase";
          } else if (lungeT.current > 0.18) {
            // Telegraph (~0.67 s): rear up, hiss once, sparks at its feet so the lunge is readable.
            poseRef.current = "hiss";
            hopY.current = Math.max(hopY.current, 0.85);
            if (!tele.current) {
              tele.current = true;
              sfx.thud();
              sparkAt(pos.current.x, heightAt(pos.current.x, pos.current.z) + 0.2, pos.current.z, 8);
            }
          } else if (lungeT.current > -0.12) {
            tele.current = false;
            pos.current.x += (dx / (d || 1)) * sp * 3.1 * dt;
            pos.current.z += (dz / (d || 1)) * sp * 3.1 * dt;
            hopY.current = 0.08;
            poseRef.current = "swipe";
            if (d < templeBossSwipe(worldId) && touchingHero() && live.playT - swipeAt.current > 0.4) {
              swipeAt.current = live.playT;
              puffAt(pos.current.x, pos.current.z, undefined, true);
              live.spark = Math.max(live.spark, 0.9);
              live.stompT = 0.32;
              if (shieldCovers(pos.current.x, pos.current.z)) {
                const perfect = live.shieldAge < 0.28;
                sfx.block();
                live.blockFlash = 1;
                if (perfect) {
                  live.hitStop = Math.max(live.hitStop, 0.09);
                  lungeT.current = Math.min(lungeT.current, 0.15);
                }
              } else if (!live.god && live.heroFlash < 0.22) {
                useGame.getState().hurtField(4, false, pos.current);
                if (d > 0.001) live.knock = { vx: (dx / d) * 11, vz: (dz / d) * 11, t: 0.28 };
              }
            }
          } else {
            lungeT.current = phase2 ? 1.6 : 2.9 + (seed % 3) * 0.2;
            recoverT.current = phase2 ? 0.8 : 1.15;
            poseRef.current = "sit";
          }
        } else if (lunge && d < 5.4) {
          lungeT.current -= dt;
          if (lungeT.current > 0.34) {
            poseRef.current = "hiss";
            hopY.current *= Math.max(0, 1 - dt * 6);
          } else if (lungeT.current > -0.16) {
            pos.current.x += (dx / d) * sp * 2.2 * dt;
            pos.current.z += (dz / d) * sp * 2.2 * dt;
            hopY.current = 0.62;
            poseRef.current = "swipe";
          } else {
            lungeT.current = 1.15 + (seed % 3) * 0.12;
            poseRef.current = "hiss";
          }
        } else if (circle) {
          // Keeps its distance (6-9 m): backs off when you close in, strafes round you, stands still to shoot.
          if (!aiming) {
            const dir = orbitDir.current;
            if (d < 6) {
              pos.current.x -= (dx / d) * sp * 1.35 * dt;
              pos.current.z -= (dz / d) * sp * 1.35 * dt;
            } else if (d > 9) {
              pos.current.x += (dx / d) * sp * dt;
              pos.current.z += (dz / d) * sp * dt;
            } else {
              pos.current.x += (-dz / d) * dir * sp * 0.8 * dt;
              pos.current.z += (dx / d) * dir * sp * 0.8 * dt;
            }
            poseRef.current = "walk";
          }
        } else if (hop) {
          lungeT.current -= dt;
          if (aiming) {
            poseRef.current = "tell";
            hopY.current *= Math.max(0, 1 - dt * 10);
          } else hopY.current = Math.max(hopY.current, Math.abs(Math.sin(live.playT * 7.2)) * 0.45);
          if (aiming) {
            // planted for the spit tell
          } else if (lungeT.current > 0) {
            poseRef.current = "hiss";
          } else {
            pos.current.x += (dx / d) * sp * 1.65 * dt;
            pos.current.z += (dz / d) * sp * 1.65 * dt;
            poseRef.current = "chase";
            if (lungeT.current < -0.55) lungeT.current = 0.72;
          }
        } else if (charge) {
          lungeT.current -= dt;
          if (lungeT.current > 0.38) {
            poseRef.current = "hiss";
            // Run 115: the last 0.4 s before the dash is the tell (crouch, glint, growl); it used to just back off.
            if (lungeT.current < 0.78) {
              poseRef.current = "tell";
              tele.current = true;
            }
            if (d > 2.2) {
              pos.current.x -= (dx / d) * sp * 0.35 * dt;
              pos.current.z -= (dz / d) * sp * 0.35 * dt;
            }
          } else if (lungeT.current > -0.32) {
            tele.current = false;
            pos.current.x += (dx / d) * sp * 3.4 * dt;
            pos.current.z += (dz / d) * sp * 3.4 * dt;
            hopY.current = 0.02;
            poseRef.current = "gallop";
          } else {
            lungeT.current = 1.35 + (seed % 3) * 0.12;
            poseRef.current = "idle";
          }
        } else if (hide) {
          if (hideU.current < 0.35) {
            pos.current.x += (dx / d) * sp * dt;
            pos.current.z += (dz / d) * sp * dt;
            poseRef.current = "guard";
          } else {
            poseRef.current = "sit";
          }
        } else if (spot.kind === "umbral" && (live.foeHp[spot.id] ?? 4) <= 2) {
          pos.current.x -= (dx / d) * sp * 1.85 * dt;
          pos.current.z -= (dz / d) * sp * 1.85 * dt;
          yaw.current = Math.atan2(dx, dz);
          poseRef.current = "gallop";
        } else {
          pos.current.x += (dx / d) * sp * dt;
          pos.current.z += (dz / d) * sp * dt;
          poseRef.current = d < 4 ? "chase" : "walk";
        }
        const wall = keepFoeOutOfTown(collideFoe(pos.current.x, pos.current.z, worldId), worldId);
        const blockedBy = Math.hypot(wall.x - pos.current.x, wall.z - pos.current.z);
        pos.current.x = wall.x;
        pos.current.z = wall.z;
        if (blockedBy > 0.001) {
          // Never grind into a wall: a charge ends, the kiter turns the other way round.
          if (charge && lungeT.current <= 0.38 && lungeT.current > -0.32) lungeT.current = -0.33;
          if (circle) orbitDir.current = -orbitDir.current as 1 | -1;
        }
        if (spot.kind === "glyphite") {
          // The guard holds its post (a narrow way): it never strays more than 3 m from home.
          const hx = pos.current.x - spot.x;
          const hz = pos.current.z - spot.z;
          const hd = Math.hypot(hx, hz);
          if (hd > 3) {
            pos.current.x = spot.x + (hx / hd) * 3;
            pos.current.z = spot.z + (hz / hd) * 3;
          }
        }
      } else if (d > aggroR) {
        poseRef.current = "idle";
        if (spot.kind === "glyphite") hideU.current += (1 - hideU.current) * (1 - Math.exp(-dt * 3.2));
        else if (!boss && !stunned && kb.current.t <= 0) patrol();
        else if (boss) {
          // You left the arena: it walks back to the middle and waits.
          const hx = spot.x - pos.current.x;
          const hz = spot.z - pos.current.z;
          const hd = Math.hypot(hx, hz);
          if (hd > 0.4) {
            pos.current.x += (hx / hd) * 2 * dt;
            pos.current.z += (hz / hd) * 2 * dt;
            yaw.current = Math.atan2(-hx, -hz);
            poseRef.current = "walk";
          }
          recoverT.current = 0;
        }
      }
      // Reach plus the body: bigger foes are hittable at their visual edge (see foeBodyR).
      const bodyR = foeBodyR(spot.kind, worldId);
      // Boss guard: outside its vulnerable window (winded after a lunge) a frontal sword hit glances off.
      // Spin and jump attacks, and hits from behind, still land.
      // The glyphite guard blocks frontal cuts too, except just after its own swipe (its opening).
      const guardUp = spot.kind === "glyphite" && hideU.current < 0.35 && wind.current <= 0 && live.playT - swipeAt.current > 0.7;
      const bossGuard =
        ((boss && recoverT.current <= 0) || guardUp) &&
        !live.spinning &&
        !live.jumpAtk &&
        d > 0.01 &&
        (-Math.sin(yaw.current) * dx + -Math.cos(yaw.current) * dz) / d > 0.2;
      if (bossGuard && live.slash && Math.hypot(live.slash.x - pos.current.x, live.slash.z - pos.current.z) < (live.slash.r ?? 1.2) + bodyR) {
        if (live.playT - (live.foeHitT[`g-${spot.id}`] ?? -9) > 0.42) {
          live.foeHitT[`g-${spot.id}`] = live.playT;
          sfx.foeGuard(fieldHitSound(spot.kind, worldId));
          sparkAt(pos.current.x, heightAt(pos.current.x, pos.current.z) + 1, pos.current.z, 9, pos.current.x - live.x, pos.current.z - live.z);
          if (!live.smashed[boss ? "bossguard" : "glyphguard"]) {
            live.smashed[boss ? "bossguard" : "glyphguard"] = true;
            live.hint = boss ? "It blocks. Wait for the lunge, then strike while it's winded." : "It guards the way. Strike right after it swings, or from behind.";
          }
        }
      } else if (live.slash && !(live.spinning && (live.foeHitT[spot.id] ?? -9) >= live.spinStart) && Math.hypot(live.slash.x - pos.current.x, live.slash.z - pos.current.z) < (live.slash.r ?? 1.2) + bodyR) { // Run 150: a spin hits each foe once
        // Run 430 JUMP_DOUBLE: right on top of the enemy the jump slash is two separate 1-damage ticks (below), so the
        // first tick is 1 there; anywhere else in the slam's area it stays one hit of 2.
        const onTop = live.jumpAtk && !live.spinning && Math.hypot(live.x - pos.current.x, live.z - pos.current.z) < 1.5;
        const dmg = live.jumpAtk && !live.spinning && !onTop ? 2 : 1;
        const mult = live.spinning ? 1 + Math.max(1, live.spinLvl) : 1; // spin level 1/2/3 = x2 / x3 / x4 of a normal cut
        const r = strikeFoe(worldId, spot.id, spot.kind, dmg, pos.current.x, pos.current.z, live.blade, mult, false, !live.spinning && currentMeleeId() !== undefined && live.swinging ? currentMeleeId() : undefined);
        // Run 430 JUMP_DOUBLE: landing right on top of the enemy (within 1.5 m of where he stands) queues one more hit.
        if (live.jumpAtk && !live.spinning && r === "hit" && Math.hypot(live.x - pos.current.x, live.z - pos.current.z) < 1.5) {
          jumpSecond.push({ id: spot.id, kind: spot.kind, at: live.playT + JUMP_SECOND_GAP });
        }
        if (r === "kill") {
          dying.current = 0.001;
          live.aggroIds.delete(spot.id);
          puffAt(pos.current.x, pos.current.z, undefined, true);
          return;
        }
        if (r === "hit") {
          const nx = d > 0.001 ? dx / d : 0;
          const nz = d > 0.001 ? dz / d : 0;
          // v0 decays linearly to 0 over 0.2 s: distance v0*T/2. Run 104: 2 m (was 72 -> 7.2 m, a Gray Fang
          // flew a car length per hit and drifted far from its home).
          kb.current = { vx: -nx * FOE_KB_V, vz: -nz * FOE_KB_V, t: 0.2 };
          hopY.current = 0.52;
          wind.current = 0;
        }
      }
      // NUM-45 Run 546: Player 2's sword (split screen only; p2Slash is always null in 1-player, so nothing runs).
      if (splitCoop.p2Slash && p2SlashHits(splitCoop.p2Slash, spot.id, pos.current.x, pos.current.z, bodyR, live.playT, splitCoop.p2FoeHitT)) {
        const p2 = splitCoop.p2;
        const bx = p2.x - pos.current.x;
        const bz = p2.z - pos.current.z;
        const bd = Math.hypot(bx, bz);
        // The same guard as Player 1's frontal cut: a boss outside its winded window / the glyphite guard blocks.
        const p2Guarded = ((boss && recoverT.current <= 0) || guardUp) && bd > 0.01 && (-Math.sin(yaw.current) * bx + -Math.cos(yaw.current) * bz) / bd > 0.2;
        if (p2Guarded) {
          sfx.foeGuard(fieldHitSound(spot.kind, worldId));
          sparkAt(pos.current.x, heightAt(pos.current.x, pos.current.z) + 1, pos.current.z, 9, pos.current.x - p2.x, pos.current.z - p2.z);
        } else {
          const r2 = strikeFoeP2(worldId, spot.id, spot.kind, pos.current.x, pos.current.z);
          if (r2) splitCoop.p2Hits += 1;
          if (r2 === "kill") {
            dying.current = 0.001;
            live.aggroIds.delete(spot.id);
            puffAt(pos.current.x, pos.current.z, undefined, true);
            return;
          }
          if (r2 === "hit") {
            const a = awayFrom(p2, pos.current.x, pos.current.z, p2.yaw);
            kb.current = { vx: a.nx * FOE_KB_V, vz: a.nz * FOE_KB_V, t: 0.2 };
            hopY.current = 0.52;
            wind.current = 0;
          }
        }
      }
      if (shieldCovers(pos.current.x, pos.current.z) && d < 1.62 && live.playT - swipeAt.current > 0.48) {
        const perfect = live.shieldAge < 0.28;
        const nx = d > 0.001 ? dx / d : 0;
        const nz = d > 0.001 ? dz / d : 0;
        pos.current.x -= nx * (perfect ? 3.4 : 2.2);
        pos.current.z -= nz * (perfect ? 3.4 : 2.2);
        hopY.current = perfect ? 0.72 : 0.55;
        wind.current = 0;
        swipeAt.current = live.playT + (perfect ? 0.45 : 0);
        live.blockFlash = 1;
        sfx.block();
        if (perfect) {
          live.hitStop = Math.max(live.hitStop, 0.07);
          if (!live.smashed.parry) {
            live.smashed.parry = true;
            live.hint = "Caught it. They're open.";
          }
        }
        heroShieldSpark((pos.current.x + live.x) / 2, heightAt(pos.current.x, pos.current.z) + 0.85, (pos.current.z + live.z) / 2, pos.current.x - live.x, pos.current.z - live.z);
        const wall = collideFoe(pos.current.x, pos.current.z, worldId);
        pos.current.x = wall.x;
        pos.current.z = wall.z;
      } else if (d < 1.42 + foeBodyR(spot.kind, worldId) * 1.6 && !wallBetween(pos.current.x, pos.current.z, live.x, live.z, worldId) && !live.rolling && hideU.current < 0.4 && !live.god && live.heroFlash < 0.22 && hitAgo > 0.2 && live.playT - swipeAt.current > 1.08 && wind.current <= 0 && !frozen) {
        // Windup by kind (same damage): wolves telegraph longest, slimes snap quick.
        // Run 115: every wind-up 0.32-0.4 s (Bog Lizard was 0.2, most 0.26) with a tell pose and sound.
        const wolfish = isWolfishFoe(spot.kind);
        wind.current = wolfish ? 0.4 : spot.kind === "driplet" ? 0.34 : 0.32;
      }
      if (wind.current > 0) {
        wind.current -= dt;
        poseRef.current = "tell";
        yaw.current = Math.atan2(-dx, -dz);
        if (wind.current <= 0) {
          swipeAt.current = live.playT;
          poseRef.current = "swipe";
          if (shieldCovers(pos.current.x, pos.current.z)) {
            const perfect = live.shieldAge < 0.28;
            sfx.block();
            live.blockFlash = 1;
            heroShieldSpark(live.x - (dx / (d || 1)) * 0.45, live.y + 0.95, live.z - (dz / (d || 1)) * 0.45, -dx, -dz);
            pos.current.x -= (dx / (d || 1)) * (perfect ? 1.6 : 0.7);
            pos.current.z -= (dz / (d || 1)) * (perfect ? 1.6 : 0.7);
            if (perfect) {
              live.hitStop = Math.max(live.hitStop, 0.08);
              swipeAt.current = live.playT + 0.4;
            }
          } else if (touchingHero() && !wallBetween(pos.current.x, pos.current.z, live.x, live.z, worldId)) {
            // Brief 10: re-check the wall when the swipe lands (the hero may have stepped round a corner mid-windup).
            useGame.getState().hurtField(2, false, pos.current);
            sfx.claw();
            sfx.ouch();
            if (d > 0.001) live.knock = { vx: (dx / d) * 8.2, vz: (dz / d) * 8.2, t: 0.2 };
          }
        }
      }
      if (live.playT - swipeAt.current < 0.35) poseRef.current = "swipe";
      else if (hitAgo < 0.62) poseRef.current = "hiss";
      // Run 119: the tell sound is edge-triggered on the frame the final pose turns into "tell" (once per wind-up),
      // whichever attack started it (swipe, Gray Fang charge, Bog Lizard spit).
      const telling = poseRef.current === "tell";
      if (telling && !wasTell.current && live.playT - tellSaid.current > 0.9) {
        // Debounced 0.9 s (attacks are >= 1.08 s apart): a hopping lizard drops in and out of the tell pose mid-wind-up.
        tellSaid.current = live.playT;
        // NUM-165 stage 3A: each voiced kind winds up with its own attack sound (bosses keep the old tells).
        if (!boss && fieldVoiceFamily(spot.kind)) fieldFoeVoice(spot.kind, "attack", pos.current.x, pos.current.z, spot.id);
        else if (isWolfishFoe(spot.kind)) sfx.growl();
        else sfx.tell();
        if (import.meta.env.DEV) {
          const w = window as unknown as { __tells?: [string, number][] };
          (w.__tells ??= []).push([spot.id, +live.playT.toFixed(2)]);
        }
      }
      wasTell.current = telling;
    }
    const shot = shotFrom[spot.id];
    if (shot) {
      // Arrows, seeds, boomerang and bombs knock a foe back too (half a sword's shove), away from the impact.
      delete shotFrom[spot.id];
      let sx = pos.current.x - shot.x;
      let sz = pos.current.z - shot.z;
      let sd = Math.hypot(sx, sz);
      if (sd < 0.05) {
        sx = pos.current.x - live.x;
        sz = pos.current.z - live.z;
        sd = Math.hypot(sx, sz) || 1;
      }
      if (spot.kind !== "warden" && spot.kind !== "remainder" && spot.kind !== "leftover") {
        kb.current = { vx: (sx / sd) * FOE_KB_V * 0.5, vz: (sz / sd) * FOE_KB_V * 0.5, t: 0.2 };
        hopY.current = Math.max(hopY.current, 0.32);
      }
    }
    if (kb.current.t > 0) {
      const k = kb.current;
      const step = Math.min(dt, k.t);
      // Exact integral of the linear decay over this step, so the slide is the same at any frame rate.
      const f = (k.t * k.t - (k.t - step) * (k.t - step)) / (2 * 0.2);
      pos.current.x += k.vx * f;
      pos.current.z += k.vz * f;
      k.t -= step;
      const wall = collideFoe(pos.current.x, pos.current.z, worldId);
      pos.current.x = wall.x;
      pos.current.z = wall.z;
    }
    if (spot.kind !== "warden" && spot.kind !== "remainder" && spot.kind !== "leftover" && dying.current <= 0) {
      // Run 104: hard outer leash. A charge or a shove can overshoot FOE_LEASH for a moment; never past +4 m.
      const lx = pos.current.x - spot.x;
      const lz = pos.current.z - spot.z;
      const ld = Math.hypot(lx, lz);
      const cap = FOE_LEASH + 4;
      if (ld > cap) {
        pos.current.x = spot.x + (lx / ld) * cap;
        pos.current.z = spot.z + (lz / ld) * cap;
        homing.current = true;
      }
    }
    if (worldId === "meadow" && spot.kind !== "driplet" && dying.current <= 0) {
      // Run 107: land foes stop at the shoreline. A step (walk, charge or knockback) that ends in a pond, stream or
      // the moat is undone; a patrol turns back home and a charge ends. Bog lizards (driplet) may wade.
      if (foeWet(pos.current.x, pos.current.z)) {
        const b = dry.current;
        if (b) {
          pos.current.x = b.x;
          pos.current.z = b.z;
          roam.current.x = spot.x;
          roam.current.z = spot.z;
          roam.current.t = 0.6;
          if (lungeT.current <= 0.38 && lungeT.current > -0.32) lungeT.current = -0.33;
          kb.current.t = 0;
        }
      } else if (dry.current) {
        dry.current.x = pos.current.x;
        dry.current.z = pos.current.z;
      } else dry.current = { x: pos.current.x, z: pos.current.z };
    }
    if (spot.kind === "warden" || spot.kind === "remainder" || spot.kind === "leftover") {
      // Arena leash: a boss never leaves its room (door gaps used to let it chase you down the dungeon).
      const lx = pos.current.x - spot.x;
      const lz = pos.current.z - spot.z;
      const ld = Math.hypot(lx, lz);
      if (ld > BOSS_LEASH) {
        pos.current.x = spot.x + (lx / ld) * BOSS_LEASH;
        pos.current.z = spot.z + (lz / ld) * BOSS_LEASH;
      }
    }
    {
      // Run 148 FOE_REACH: the swipe range grows by the same body size, or the warden (gap 1.63) could never swipe.
      // Run 148 FOE_GAP (touch playtest): a foe walking or lunging in stood inside the hero (meadow lizalfos, body
      // through his chest). It now stops at body contact: 1.1 m (the spiked brute is ~1 m wide; swipes reach 1.42) plus its extra size, on the same level as him.
      const gx = pos.current.x - live.x;
      const gz = pos.current.z - live.z;
      const gd = Math.hypot(gx, gz);
      // Big foes: x1.6 the body size (the warden's snout reaches ~2 m ahead of its middle and crossed his shoulder).
      const gap = 1.1 + foeBodyR(spot.kind, worldId) * 1.6;
      if (gd < gap && gd > 1e-4 && !live.mounted && Math.abs(heightAt(pos.current.x, pos.current.z) - live.y) < 1.2) {
        pos.current.x = live.x + (gx / gd) * gap;
        pos.current.z = live.z + (gz / gd) * gap;
      }
    }
    setFlash(live.playT - (live.foeHitT[spot.id] ?? -9) < 0.07);
    // Run 417: a raider never stands on top of the villager it knocked down. The old 1.7 m push only ran in the
    // prey branch (skipped once the hero was close), and 1.7 m was shorter than the big wolf's body anyway.
    if (spot.prey && (folkDown[spot.prey] ?? 0) > 0) {
      const vp = live.npcPos[spot.prey];
      if (vp) {
        const sx = pos.current.x - vp.x, sz = pos.current.z - vp.z;
        const sd = Math.hypot(sx, sz);
        const OFF = 3.4;
        if (sd < OFF) {
          const ux = sd > 0.01 ? sx / sd : 1, uz = sd > 0.01 ? sz / sd : 0;
          const push = Math.min(OFF - sd, 4 * dt);
          pos.current.x += ux * push;
          pos.current.z += uz * push;
        }
      }
    }
    live.foeTrack[spot.id] = { x: pos.current.x, z: pos.current.z };
    live.foeKind[spot.id] = spot.kind;
    live.foePose[spot.id] = poseRef.current;
    const bury = hideU.current;
    root.current.position.set(pos.current.x, heightAt(pos.current.x, pos.current.z) + hopY.current * templeBossScale(worldId) - bury * 0.42, pos.current.z);
    {
      // Turn at a capped rate (fast in a fight, lazy on patrol) instead of snapping to the new heading.
      let dy = yaw.current - shownYaw.current;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const rate = (live.aggroIds.has(spot.id) ? 9 : 3.2) * dt;
      shownYaw.current += Math.max(-rate, Math.min(rate, dy));
    }
    root.current.rotation.y = shownYaw.current;
    root.current.rotation.z = 0;
    const flashed = live.playT - (live.foeHitT[spot.id] ?? -9) < 0.22;
    root.current.rotation.x = flashed ? -0.22 : 0;
    // Run 151 FANG_VARIETY: the flippers do a backflip every few seconds while they're after you.
    if (vary.flip > 0 && !paused) {
      if (flipU.current > 0) {
        flipU.current += dt / FLIP_DUR;
        if (flipU.current >= 1) flipU.current = 0;
      } else if (live.aggroIds.has(spot.id) && dying.current <= 0 && !flashed) {
        flipCd.current -= dt;
        if (flipCd.current <= 0) {
          flipCd.current = vary.flip;
          flipU.current = 0.001;
        }
      }
    }
    const bossS = spot.kind === "warden" || spot.kind === "remainder" ? 1.55 : 1;
    const s = bossS;
    root.current.scale.set(s * vary.sx, s * vary.sy * (1 - bury * 0.7), s * vary.sz);
    // Run 154 (Payton): a real tucked backflip (crouch, big jump, snappy turn about the middle, knee-bend landing).
    if (flipU.current > 0) applyFlip(root.current, flipU.current, root.current.rotation.y, 1.7, 0.8 * vary.sy, s * vary.sy);
    else root.current.rotation.order = "XYZ";
  });
  if (!show || dead) return null;
  const hurt = live.playT - (live.foeHitT[spot.id] ?? -9) < 0.38;
  const malvFx = worldId === "keep" && spot.id === MALV_ID;
  return (
    <>
    {malvFx ? <MalverakGhostFx /> : null}
    <group ref={root}>
      {isTempleBoss(worldId, spot.kind) ? (
        <TempleBossBody worldId={worldId} seed={seed} poseRef={poseRef} act={hurt ? "hurt" : undefined} />
      ) : (
        <ShadowClone enabled={!isShadowBoss(spot.kind, spot.id)} seed={seed}>
          <N64Foe kind={spot.kind} seed={seed} world={worldId} pose="walk" poseRef={poseRef} act={hurt ? "hurt" : undefined} vary />
        </ShadowClone>
      )}
      {/* Run 423 HIT_SPARKS: the static pale octahedron on a hurt foe is gone; the pooled hit-spark flash replaces it. */}
    </group>
    </>
  );
}

const NO_LOOSE_GEMS = true;
function Crystals({ worldId, collected, hooks }: { worldId: WorldId; collected: string[]; hooks: WorldHooks }) {
  const spots = useMemo(
    // Run 158 FREE_RUPEES (Payton): the loose floating gems (+coins each) are gone from every world.
    () => (NO_LOOSE_GEMS ? [] : fieldActors(worldId).crystals.filter((c) => !collected.includes(c.id))),
    [worldId, collected],
  );
  const cheap = live.quality !== "high";
  useFrame(() => {
    if (live.house || live.paused) return;
    for (const c of spots) {
      // Run 54: a crystal up on a deck (c.y) is only taken from that deck, not from the ground below it.
      if (Math.hypot(live.x - c.x, live.z - c.z) < 1.05 && (c.y === undefined || Math.abs(live.y - c.y) < 1.6)) hooks.onCollect(c.id);
    }
  });
  return (
    <group>
      {spots.map((c, i) => {
        if (cheap && Math.hypot(live.x - c.x, live.z - c.z) > 70) return null;
        return (
          <group key={c.id} position={[c.x, (c.y ?? heightAt(c.x, c.z)) + 0.95, c.z]}>
            <LushGem color={GEM_TINTS[i % 3]} seed={i * 1.7} />
          </group>
        );
      })}
    </group>
  );
}

function PuzzleBits({ worldId, puzzle }: { worldId: WorldId; puzzle: MutableRefObject<PuzzleRuntime> }) {
  const spec = PUZZLES[worldId];
  const [open, setOpen] = useState(false);
  const [keyed, setKeyed] = useState(false);
  const blockRefs = useRef<(THREE.Mesh | null)[]>([]);
  const plateMats = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  useFrame(() => {
    const rt = puzzle.current;
    const on = platesSatisfied(rt, spec);
    rt.platesOn = on;
    for (let i = 0; i < rt.blocks.length; i++) {
      const b = rt.blocks[i]!;
      const m = blockRefs.current[i];
      if (m) m.position.set(b.x, heightAt(b.x, b.z) + 0.45, b.z);
    }
    for (const mat of plateMats.current) {
      if (!mat) continue;
      mat.color.set(on ? "#c9a227" : "#8a7a48");
      mat.emissive.set(on ? "#c9a227" : "#000");
      mat.emissiveIntensity = on ? 0.4 : 0;
    }
    const anyOpen = spec.doors.some((d) => doorOpen(rt, d));
    if (anyOpen !== open) setOpen(anyOpen);
    if (rt.hasKey !== keyed) setKeyed(rt.hasKey);
  });
  const rt = puzzle.current;
  return (
    <group>
      {spec.plates.map((p, i) => (
        <mesh key={p.id} position={[p.x, heightAt(p.x, p.z) + 0.04, p.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[0.85, 16]} />
          <meshLambertMaterial
            ref={(el) => {
              plateMats.current[i] = el;
            }}
            color="#8a7a48"
          />
        </mesh>
      ))}
      {rt.blocks.map((b, i) => (
        <mesh
          key={b.id}
          ref={(el) => {
            blockRefs.current[i] = el;
          }}
          position={[b.x, heightAt(b.x, b.z) + 0.45, b.z]}
          castShadow
        >
          <boxGeometry args={[0.9, 0.9, 0.9]} />
          <meshLambertMaterial color="#8a7460" />
        </mesh>
      ))}
      {spec.switches.map((s) => (
        <mesh key={s.id} position={[s.x, heightAt(s.x, s.z) + 0.22, s.z]} castShadow>
          <cylinderGeometry args={[0.28, 0.34, 0.4, 8]} />
          <meshLambertMaterial color={rt.switchOn ? "#3d8a40" : "#a05038"} />
        </mesh>
      ))}
      {spec.doors.map((d) =>
        doorOpen(rt, d) ? null : (
          <mesh key={d.id} position={[d.x, heightAt(d.x, d.z) + 1.4, d.z]} castShadow>
            <boxGeometry args={[d.w, 2.8, 0.35]} />
            <meshLambertMaterial color="#5a4a38" />
          </mesh>
        ),
      )}
      {spec.keys.map((k) =>
        keyVisible(rt, k) ? (
          <mesh key={k.id} position={[k.x, heightAt(k.x, k.z) + 0.45, k.z]} castShadow>
            <torusGeometry args={[0.16, 0.05, 6, 10]} />
            <meshLambertMaterial color="#c9a227" emissive="#c9a227" emissiveIntensity={0.4} />
          </mesh>
        ) : null,
      )}
      {spec.chests.map((ch) => (
        <TreasureChest
          key={ch.id}
          id={ch.id}
          x={ch.x}
          z={ch.z}
          open={rt.opened.has(ch.id) || chestAlreadyLooted(worldId, ch)}
          size={chestTier(ch)}
        />
      ))}
    </group>
  );
}

/** Run 148 TEACHERS_SHOWN: people who teach a song (see songs.ts). */
const SONG_TEACHERS = new Set(["mira", "tallow", "hal", "bram", "nana", "willow"]);

function FieldNpcs({ worldId }: { worldId: WorldId }) {
  const [inside, setInside] = useState(false);
  const [at, setAt] = useState({ x: live.x, z: live.z });
  const [lineupOn, setLineupOn] = useState(false);
  // Run 148 NPC_HIGH: the first render ran before onCreated set live.quality to "high", took the cheap path (six
  // nearest to the spawn spot) and never re-rendered on high, so high graphics showed only the keep folk and Hal:
  // Oakstead's villagers were missing. Re-render once the quality the list was built for is stale.
  const builtCheap = useRef<boolean | null>(null);
  useFrame(() => {
    const lu = Boolean((window as unknown as { __npcLineup?: unknown }).__npcLineup);
    if (lu !== lineupOn) setLineupOn(lu);
    const v = Boolean(live.house);
    if (v !== inside) setInside(v);
    if (builtCheap.current !== null && builtCheap.current !== (live.quality !== "high")) {
      builtCheap.current = null;
      setAt({ x: live.x, z: live.z });
    }
    if (live.quality !== "high" && Math.hypot(live.x - at.x, live.z - at.z) > 10) setAt({ x: live.x, z: live.z });
  });
  const list = npcsIn(worldId);
  if (worldId === "meadow" && !inside && !list.some((n) => n.id === "ash")) {
    const ash = npcById("ash");
    if (ash) list.push(ash);
  }
  const plat = heightAt(TREE_HOME.x, TREE_HOME.z) + TREE_HOUSE_H;
  const cheap = live.quality !== "high";
  builtCheap.current = cheap;
  const shown = (() => {
    if (lineupOn || !cheap) return list;
    const houseId = live.house;
    const family = list.filter((n) => n.indoor && n.indoor === houseId);
    const rest = list
      .filter((n) => !family.includes(n))
      .filter((n) => Math.hypot((n.x ?? 0) - at.x, (n.z ?? 0) - at.z) < 52)
      .sort(
        (a, b) =>
          Math.hypot((a.x ?? 0) - at.x, (a.z ?? 0) - at.z) - Math.hypot((b.x ?? 0) - at.x, (b.z ?? 0) - at.z),
      )
      .slice(0, 6);
    // Run 148 TEACHERS_SHOWN: a song teacher within 40 m is always drawn, even past the six-nearest cap (Tallow
    // in a crowded square never showed on iPad, so his song could not be learned there).
    for (const n of list) {
      if (!SONG_TEACHERS.has(n.id) || family.includes(n) || rest.includes(n)) continue;
      if (Math.hypot((n.x ?? 0) - at.x, (n.z ?? 0) - at.z) < 40) rest.push(n);
    }
    return [...family, ...rest];
  })();
  return (
    <group>
      {shown.map((n) => {
        // Run 139: Pip and Nana are drawn in their rooms by house.tsx (one each, at their room spots).
        // Run 238: a shot lineup may pull them onto the field for a side-by-side portrait.
        if (!lineupOn && (n.id === "pip" || n.id === "nana")) return null;
        // NUM-186: KneeBall.tsx draws the flag man with his checkered flag.
        if (n.id === "kneeball-flagman") return null;
        // NUM-143: the training hall draws its own Ash; npcsIn still lists him there so the hero can talk to him.
        if (!lineupOn && n.id === "ash" && live.house === "ash") return null;
        if (n.kind === "sign") return <N64Sign key={n.id} x={n.x} z={n.z} />;
        if (n.kind === "note") return <N64Note key={n.id} x={n.x} z={n.z} />;
        if (n.kind === "stone") return <N64Gossip key={n.id} x={n.x} z={n.z} />;
        if (n.kind === "well") return <N64Well key={n.id} x={n.x} z={n.z} />;
        return (
          <N64Person
            key={n.id}
            id={n.id}
            look={n.look ?? FALLBACK_LOOK}
            x={n.x}
            z={n.z}
            facing={n.facing}
            chore={n.chore ?? (n.id === "shopkeep" ? "wipe" : n.id === "mill-man" ? "hammer" : undefined)}
            kid={n.kid}
            runs={n.runs}
            stroll={n.route}
            stay={Boolean(n.indoor) || n.stay || n.id === "mira"}
            floorY={n.indoor === "yours" ? plat : TALK_LIFT[n.id] ? heightAt(n.x, n.z) + TALK_LIFT[n.id]! : undefined}
          />
        );
      })}
    </group>
  );
}

/** Run 177 COIN_SPIN: colored field drops bob and spin so value (green/blue/red/gold) reads clearly in-world. */
/** NUM-126: an enemy's seed drop looks like seeds (a few fat tan seeds with a little leaf), not a coin. */
function SeedDropMesh() {
  return (
    <group scale={1.3} rotation={[0.3, 0, 0.2]}>
      {([[0, 0, 0, 0], [0.13, -0.04, 0.06, 0.8], [-0.12, -0.05, -0.04, -0.7], [0.02, 0.02, -0.13, 1.6]] as const).map(([x, y, z, ry], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0.4, ry, 0.3]} scale={[0.8, 1.15, 0.8]} castShadow>
          <sphereGeometry args={[0.1, 10, 8]} />
          <meshLambertMaterial color={i % 2 ? "#b8894a" : "#d8b070"} />
        </mesh>
      ))}
      <mesh position={[0.04, 0.12, 0]} rotation={[0, 0.4, 0.9]} scale={[1.4, 0.3, 0.8]}>
        <sphereGeometry args={[0.08, 8, 6]} />
        <meshLambertMaterial color="#4f9a3a" />
      </mesh>
    </group>
  );
}

function DropMesh({ d }: { d: (typeof live.drops)[number] }) {
  const g = useRef<THREE.Group>(null);
  const phase = useMemo(() => (d.x * 12.9898 + d.z * 78.233) % (Math.PI * 2), [d.x, d.z]);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = clock.elapsedTime;
    g.current.position.y = heightAt(d.x, d.z) + 0.38 + Math.sin(t * 2.6 + phase) * 0.1;
    g.current.rotation.y = t * 1.7 + phase;
  });
  return (
    <group ref={g} position={[d.x, heightAt(d.x, d.z) + 0.38, d.z]} userData={{ pickup: true }}>
      {d.kind === "heart" ? (
        <HeartContainerMesh scale={0.45} blue={(d.n || 1) >= 4} />
      ) : isLootKind(d.kind) ? (
        <LootPickup kind={d.kind} />
      ) : d.kind === "seed" ? (
        <SeedDropMesh />
      ) : (
        <RupeeMesh tint={rupeeTintFor(d.n || 1)} scale={0.78} />
      )}
    </group>
  );
}

function Drops() {
  const [, bump] = useState(0);
  const n = useRef(0);
  useFrame(() => {
    if (live.paused || live.house) return;
    // NUM-80: no walk-over pickup; offer each nearby drop, and it is taken only when the action button is pressed.
    for (const d of live.drops) {
      if (Math.hypot(live.x - d.x, live.z - d.z) >= 1.6) continue;
      const pr = dropPrompt(d.kind, d.n || 1);
      offerPickup({
        key: "drop-" + d.id,
        x: d.x,
        z: d.z,
        r: 1.6,
        verb: pr.verb,
        name: pr.name,
        take: () => {
          const i = live.drops.indexOf(d);
          if (i < 0) return;
          const g = useGame.getState();
          if (d.kind === "heart") {
            // Run 176: blue hearts (n >= 4) refill every heart; red hearts heal one.
            if ((d.n || 1) >= 4) { g.healAll(); live.hint = "A blue heart! Every heart filled."; }
            else g.healGrass();
          } else if (d.kind === "coin") {
            const got = g.addCoins(d.n || 1);
            if (got > 0) {
              const tint = rupeeTintFor(d.n || 1);
              const label = tint === "green" ? "amber" : tint === "blue" ? "aqua" : tint === "red" ? "pink" : "sun";
              live.hint = got === 1 ? `A ${label} glimmer!` : `${got} ${label} glimmers!`;
            }
          }
          else if (d.kind === "arrow") g.addArrows(d.n || 3);
          else if (d.kind === "seed") {
            // NUM-126: enemy seed drops add seeds (they used to vanish without adding anything).
            const got = g.addSeeds(d.n || 1);
            live.hint = got > 0 ? (got === 1 ? "A seed!" : `${got} seeds!`) : "Your seed bag is full.";
          }
          else if (d.kind === "bomb") g.addArrows(d.n || 3); // NUM-109: a stray bomb pickup turns into arrows (no bomb ammo)
          else if (d.kind === "meat") {
            g.addPantry("meat");
            live.hint = "Raw Meat! Eat it for a little heart, or cook it at a fire for more.";
          } else if (isPartId(d.kind)) {
            g.addPart(d.kind);
            live.hint = `${PARTS[d.kind].name}! A traveling trader will buy this.`;
          }
          live.drops.splice(i, 1);
          sfx.pick();
          n.current = -1;
        },
      });
    }
    if (live.drops.length !== n.current) {
      n.current = live.drops.length;
      bump((k) => k + 1);
    }
  });
  return (
    <group>
      {live.drops.map((d) => (
        <DropMesh key={d.id} d={d} />
      ))}
    </group>
  );
}

function ColDebug() {
  const [on, setOn] = useState(false);
  useFrame(() => {
    if (live.showCol !== on) setOn(live.showCol);
  });
  if (!on) return null;
  return (
    <group>
      {HOUSES.filter((h) => houseLive(h) && h.kind !== "keep").map((h) => {
        const { w, d } = houseSize(h);
        return (
          <mesh key={h.id} position={[h.x, heightAt(h.x, h.z) + 1.2, h.z]}>
            <boxGeometry args={[w, 2.4, d]} />
            <meshBasicMaterial color="#ff4d6a" wireframe transparent opacity={0.5} />
          </mesh>
        );
      })}
    </group>
  );
}

function SleepVeil() {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const mesh = useRef<THREE.Mesh>(null);
  const { camera } = useThree();
  useFrame(() => {
    if (!mat.current || !mesh.current) return;
    const a = live.sleepFade;
    mat.current.opacity = a;
    mesh.current.visible = a > 0.01;
    mesh.current.position.copy(camera.position);
    mesh.current.quaternion.copy(camera.quaternion);
    mesh.current.translateZ(-0.4);
  });
  return (
    <mesh ref={mesh} visible={false} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial ref={mat} color="#0a0810" transparent opacity={0} depthTest={false} />
    </mesh>
  );
}

function WorldScene({
  worldId,
  defeated,
  collected,
  spawn,
  hooks,
  paused,
}: {
  worldId: WorldId;
  defeated: string[];
  collected: string[];
  spawn: { x: number; y: number } | null;
  hooks: WorldHooks;
  paused: boolean;
}) {
  // Run 59: lazy. useRef(resumeRuntime(...)) ran resumeRuntime on every render, and since Run 49 that puts an
  // unsolved plate row's stones back — so any re-render (pause, a house door) snapped a stone mid-push home.
  const [rt0] = useState(() => resumeRuntime(worldId));
  const puzzle = useRef<PuzzleRuntime>(rt0);
  const [inside, setInside] = useState(false);
  const [houseId, setHouseId] = useState<string | null>(null);
  const tint = WORLD_TINT[worldId];
  useEffect(() => {
    puzzle.current = resumeRuntime(worldId);
    live.dungFlags = { plates: false, key: false, pads: false, eyes: false, far: false, mix: false, switch: false, foes: false, foesDone: false, sluice: false, sluiceDone: false };
  }, [worldId]);
  // Run 150: villagers test their steps against the hero's outdoor solids (npcSolid.ts). Meadow only, outdoors.
  useEffect(() => {
    if (worldId !== "meadow") return;
    setNpcSolid((x, z) => (live.house || !onSurface() ? null : collideWorld(x, z, worldId, puzzle.current, null, false)));
    return () => setNpcSolid(null);
  }, [worldId]);
  useFrame(() => {
    const v = Boolean(live.house) && live.house !== "yours" && !live.doorUse;
    if (v !== inside) setInside(v);
    if (live.house !== houseId) setHouseId(live.house);
  });
  const snow = worldId === "grave";
  const cheap = live.quality !== "high";
  return (
    <>
      <DayNight worldId={worldId} />
      <GeoSweep />
      <WandChest grant={grantChestItem} />
      {worldId === "meadow" ? <ForestPocket /> : null}
      {worldId === "meadow" && !inside ? <Deepwood /> : null}
      {worldId === "meadow" && !inside ? <WaystoneHollow /> : null}
      {worldId === "meadow" && !inside ? <PondSwirl /> : null}
      {worldId === "crater" ? <AshLanding /> : null}
      {worldId === "marsh" ? <SwirlLanding /> : null}
      {worldId === "marsh" ? <FloatingPath /> : null}
      {worldId === "marsh" ? <CurrentRoom /> : null}
      {worldId === "marsh" ? <HookRoom /> : null}
      {worldId === "marsh" ? <HookCrossing /> : null}
      {worldId === "marsh" ? <WaterGates /> : null}
      {/* Run 291 NO_ENEMIES: every monster below waits behind enemiesOn() (foesSwitch.ts; ?enemies=1 brings them back). */}
      {worldId === "marsh" && enemiesOn() ? <DriftJellies /> : null}
      {worldId === "marsh" ? <Brinecoil /> : null}
      {(worldId === "crater" || worldId === "tower") && enemiesOn() ? <EmberBats worldId={worldId} /> : null}
      {worldId === "tower" ? <FarTowerTop /> : null}
      {worldId === "cavern" && enemiesOn() ? <ForestFoes worldId={worldId} /> : null}
      {worldId === "meadow" && enemiesOn() ? <CompendiumFoes /> : null}
      {worldId === "meadow" && soldiersOn() ? <Soldiers /> : null}
      {worldId === "meadow" ? <ArcheryRange /> : null}
      <BreakShards />
      {worldId === "crater" ? <LavaSpouts /> : null}
      {worldId === "crater" ? <LavaBridge /> : null}
      {worldId === "crater" ? <CrackedWalls /> : null}
      {worldId === "cavern" ? <Thornmantis /> : null}
      {worldId === "crater" ? <Ashmaw /> : null}
      {worldId === "meadow" && !inside ? <LeapfrogBoy /> : null}
      {worldId === "meadow" && !inside ? <GemDive /> : null}
      {worldId === "meadow" && !inside ? <PantryWorld /> : null}
        {worldId === "meadow" && !inside ? <ForageWorld /> : null}
      {worldId === "meadow" && !inside ? <FallenSticks /> : null}
      <FreeSledShield />
      {worldId === "meadow" && !inside ? <SledGate /> : null}
      {worldId === "meadow" && !inside ? <SledHill /> : null}
      {worldId === "meadow" && !inside ? <JailOutside /> : null}
      {worldId === "meadow" && !inside ? <JailRealm /> : null}
      {worldId === "meadow" && !inside ? <MarketRealm /> : null}
      {worldId === "meadow" && !inside ? <TravelingTraders /> : null}
      {/* NUM-104 MALVERAK_AMBUSH: rare disguised backpack travelers */}
      {worldId === "meadow" && !inside ? <MalverakAmbushers /> : null}
      {worldId === "meadow" && !inside ? <RoundCity /> : null}
      <FireRing />
      {worldId === "meadow" && !inside ? <GrowMagic /> : null}
      {worldId === "meadow" && !inside ? <LightMagic /> : null}
      {worldId === "meadow" && !inside ? <DashMagic /> : null}
      {worldId === "meadow" && !inside ? <SparkMagic /> : null}
      {worldId === "meadow" && !inside ? <HorseCourse /> : null}
      {worldId === "meadow" && !inside ? <MapleRace /> : null}
      {worldId === "meadow" && !inside ? <KneeBallAim /> : null}
      {worldId === "meadow" && !inside ? <KneeBall /> : null}
      {worldId === "meadow" && !inside ? <DarkWoods /> : null}
      {worldId === "meadow" ? <TreeChopFx /> : null}
      <ShortCine />
      <StoryCine />
      <MoldCine />
      {/* NUM-128 (Kal, Dec 22): the dragon is out of the story, so Onyx no longer swoops over the Field or perches on the Far Tower. */}
      {worldId === "meadow" && !inside ? <MossCine /> : null}
      {worldId === "meadow" && !inside ? <HideCine /> : null}
      {worldId === "meadow" && !inside ? <SapphireCine /> : null}
      {worldId === "meadow" && !inside ? <SapphireBell /> : null}
      {worldId === "meadow" && !inside ? <CrystalCave /> : null}
      {worldId === "meadow" && !inside ? <LakeLever /> : null}
      {worldId === "meadow" && !inside ? <TreasureRoom /> : null}
      <FrozenFoes />
      <StaffHeal />
      {worldId === "meadow" && !inside ? <FieldSpots /> : null}
      <PerfDistanceCull />
      <Player worldId={worldId} spawn={spawn} hooks={hooks} paused={paused} puzzle={puzzle} />
      <HeroFootprints worldId={worldId} />
      <SplitCoopHost worldId={worldId} puzzle={puzzle} paused={paused} />
            <BestFriendHost worldId={worldId} puzzle={puzzle} paused={paused} />
      <OnlinePlayersHost worldId={worldId} />
      <LockReticle />
      <FlyingArrows worldId={worldId} paused={paused} puzzle={puzzle} hooks={hooks} />
      {inside ? (
        houseId ? <Dollhouse><HouseInterior id={houseId} /></Dollhouse> : null
      ) : (
        <>
          {!isDungeon(worldId) ? (
            <>
              {/* Run 157 (Payton): the Castle is a closed hall with its own floor; the outdoor grass, grove trees and
                  rocks showed through it (green floor, a tree in the hall, and a void past the wall on low graphics). */}
              {worldId === "meadow" || worldId === "keep" ? null : <GrassTerrain grass={tint.grass} snow={snow} segs={28} />}
              {(cheap && worldId === "meadow") || worldId === "keep" ? null : (
                <N64Grove denser={false} leaf={tint.leaf} skipValley={worldId === "meadow"} />
              )}
              {worldId === "keep" ? null : <BombRocks />}
              <Houses worldId={worldId} />
              <HeroBedAnimator
                getBedTarget={(houseId) => {
                  const hut = HOUSES.find((h) => h.id === houseId);
                  if (!hut) return null;
                  const bunk = bunkSpots(hut);
                  const floorY = heightAt(hut.x, hut.z);
                  const fl = hut.id === "yours" || hut.kind === "inn" ? 1 : roomFlip(hut.id);
                  const mattressY = floorY + (hut.id === "yours" ? 0.44 : hut.kind === "inn" ? 0.6 : 0.66);
                  const bedX = bunk.botLie.x;
                  const bedZ = bunk.botLie.z;
                  const sideX = bunk.bottom.x;
                  const sideZ = bunk.bottom.z + (hut.id === "yours" ? 0.85 : 0.15);
                  return {
                    floorY,
                    mattressY,
                    sideX,
                    sideZ,
                    bedX,
                    bedZ,
                    faceBedYaw: Math.atan2(bedX - sideX, bedZ - sideZ),
                    lieYaw: fl > 0 ? Math.PI / 2 : -Math.PI / 2,
                  };
                }}
              />
              {worldId === "meadow" ? <Near x={OAK_HILL.x} z={OAK_HILL.z} r={150}><OakHillArt /></Near> : null}
              {/* The outer houses stand up to ~134 m from the village centre, so draw them from further out. */}
              {worldId === "meadow" ? <Near x={OAK_HILL.x} z={OAK_HILL.z} r={270}><OakScatter /></Near> : null}
              {worldId === "meadow" ? <WildRocks /> : null}
              <Near {...vPull(VX, VZ)} r={70}>
                <Campfires />
              </Near>
              <FireNear worldId={worldId} />
              {worldId === "meadow" ? (
                <>
                  <Near {...vPull(VX, VZ)} r={92}>
                    <Village worldId={worldId} />
                    <VillageScenery />
                  </Near>
                  <Near {...vPull(VX, VZ)} r={78}>
                    <TownLife />
                  </Near>
                  {/* NUM-97 CORN_MAZE: Farmer Barnaby's 30-second Golden Corn Maze & Cozy Farmstead. */}
                  {worldId === "meadow" ? <Near x={NEW_TOWN.x} z={NEW_TOWN.z} r={420}><NewTown /></Near> : null}
                  <Near x={CORN_MAZE_CENTER.x} z={CORN_MAZE_CENTER.z} r={145}>
                    <CornMaze />
                  </Near>
                  {/* NUM-108 DARK WOODS: tall dark-green groves + glowing / catchable fireflies. */}
                  <DarkGroves108 />
                  {/* Run 502 RANCH + HEN_FX (NUM-58): the rancher's pen hens, eggs and the chicken swarm. */}
                  <Near x={RANCH.x} z={RANCH.z} r={95}>
                    <Ranch />
                  </Near>
                  <HenFx />
                  <Near x={POND.x} z={POND.z} r={150}>
                    <PondWater />
                  </Near>
                  <Near x={POND.x} z={POND.z} r={36}>
                    <PondLife />
                  </Near>
                  <MeadowArt />
                  <Oldroot />
                  <QuietReturn />
                  <ValeFeel />
                  <YearsMark />
                  <SleighPass />
                  <Moments />
                  <Near {...vPull(-72, -90)} r={130}>
                    <Terraces />
                    <SecretCave />
                  </Near>
                  {FIELD_LEDGES_ACTIVE ? <FieldLedges /> : null}
                  <BladeAltars />
                  <ReturnGates />
                  <Nooks />
                  <Clues />
                  <Curious />
                  <ClimbWalls />
                  {worldId === "meadow" ? <RestLedges /> : null}
                  <Palisade />
                  <Finds />
                  <WowPlay />
                  {worldId === "meadow" ? <Breakables /> : null}
                  {worldId === "meadow" ? <TownPolish /> : null}
                  {worldId === "meadow" ? <Landmarks /> : null}
                  <AlivePlay />
                  <SpinGlow />
                  <ReviveHeart />
                  <HookFx />
                  {worldId === "meadow" ? <HookPosts /> : null}
                  {/* Run 150 (Payton): the dog companion (FangBuddy) no longer spawns or follows. File kept; nothing saved depends on it. */}
                  <HeartPlay />
                  <WonderPack />
                  <CountStones />
                  <NightLife />
                  <FallingApples />
                  <SunHollowMouth />
                  <DungeonMouths worldId={worldId} />
                  <Near x={PADDOCK.x} z={PADDOCK.z} r={36}>
                    <AppleOrchard />
                  </Near>
                  <HorseNear />
                  <BikeNear />
                  <NightGlow />
                  <HiddenLands />
                </>
              ) : null}
            </>
          ) : null}
          {/* Run 116: the arena's sand floor is its ground (low graphics saw only the coarse terrain from below). */}
          {cheap && worldId !== "arena" && worldId !== "keep" ? null : <BiomeDress worldId={worldId} />}
          {isDungeon(worldId) || worldId === "keep" ? <DungeonShell worldId={worldId} /> : null}
          {isDungeon(worldId) ? <DungeonGem worldId={worldId} /> : null}
          {isDungeon(worldId) || worldId === "keep" ? <StoryPickup key={worldId} worldId={worldId} /> : null}
          <DungeonTraps worldId={worldId} />
          {/* NUM-110: shared shaped debris bursts (bottle glass shards, dungeon pot sherds, barrel-smashed crate planks). */}
          <DebrisBursts />
          {/* NUM-155: one pooled renderer for every purple enemy death cloud. */}
          <ShadowDeathClouds />
          {enemiesOn() ? <Foes worldId={worldId} defeated={defeated} hooks={hooks} paused={paused} /> : worldId === "meadow" ? <FolkFoes defeated={defeated} hooks={hooks} paused={paused} /> : null}
          {worldId === "meadow" ? <FolkLife /> : null}
      {worldId === "meadow" ? <NpcLife /> : null}
      {worldId === "meadow" ? <VillagerReact /> : null}
          {enemiesOn() ? <FoeShots paused={paused} worldId={worldId} /> : null}
          <GetItemAloft />
          <SwordTrail />{/* Run 158 SWING_TRAIL: replaces the pale torus SlashArc */}
          <BallTrail />{/* Run 500 BALL_TRAIL (NUM-66): streak trail on the held / thrown bomb ball */}
          <Crystals worldId={worldId} collected={collected} hooks={hooks} />
          <PuzzleLayer worldId={worldId} puzzle={puzzle} />
          <LedgeStones />
          <StaminaWheel />
          <SweatDrops />
          <ClimbSteps worldId={worldId} />
          <ClimbRoom worldId={worldId} />
          <FieldNpcs worldId={worldId} />
          <HiddenSecrets worldId={worldId} />
          {worldId === "meadow" ? <RainFall /> : null}
          {worldId === "meadow" ? <StormRain /> : null}
          {cheap || isDungeon(worldId) ? null : <MysteryLayer worldId={worldId} />}
          <WorldPolish worldId={worldId} />
          {isDungeon(worldId) ? null : <AmbientBugs />}
          <SongAura />
          <HeroActionAudio paused={paused} worldId={worldId} />
          {import.meta.env.DEV ? <PlaceholderCheck /> : null}
          <Drops />
          <GroundPickupTicker />
          <ColDebug />
        </>
      )}
      {inside && houseId ? <FieldNpcs worldId={worldId} /> : null}
      <SleepVeil />
      <LushRender />
    </>
  );
}

const WorldSceneMemo = memo(WorldScene);

/**
 * NUM-45 SPLIT_COOP (Run 545): Player 2 mounts only while 2-player split screen is on (off by default), so 1-player
 * mode renders exactly what it did. Player 2 collides with the same world as Player 1 (people don't block, like the
 * camera probe) and follows Player 1 into the same world / house / realm.
 */
function BestFriendHost({ worldId, puzzle, paused }: { worldId: WorldId; puzzle: { current: PuzzleRuntime }; paused: boolean }) {
  const collide = useCallback((x: number, z: number) => collideWorld(x, z, worldId, puzzle.current, null, false), [worldId, puzzle]);
  return <BestFriend worldId={worldId} collide={collide} paused={paused} />;
}

function SplitCoopHost({ worldId, puzzle, paused }: { worldId: WorldId; puzzle: { current: PuzzleRuntime }; paused: boolean }) {
  const [on, setOn] = useState(splitCoop.on);
  useEffect(() => subscribeSplit(() => setOn(splitCoop.on)), []);
  const collide = useCallback((x: number, z: number) => collideWorld(x, z, worldId, puzzle.current, null, false), [worldId, puzzle]);
  return on ? <CoopP2 worldId={worldId} collide={collide} paused={paused} /> : null;
}


function QualityFpsProbe() {
  const acc = useRef({ t: 0, n: 0 });
  useFrame((_, dt) => {
    const fps = dt > 0 ? 1 / dt : 0;
    if (fps <= 0) return;
    acc.current.t += dt;
    acc.current.n++;
    if (acc.current.t >= 0.5) {
      noteFpsSample(acc.current.n / acc.current.t);
      acc.current.t = 0;
      acc.current.n = 0;
    }
  });
  return null;
}

export function WorldCanvas({
  worldId,
  defeated,
  collected,
  spawn,
  hooks,
  paused = false,
}: {
  worldId: WorldId;
  defeated: string[];
  collected: string[];
  spawn: { x: number; y: number } | null;
  hooks: WorldHooks;
  paused?: boolean;
}) {
  useEffect(() => bindGameKeys(), []);
  // Run 148 GFX_FIRST: the scene used to render before onCreated had set live.quality, so every component that reads
  // the quality at mount (villager list, tree LOD, terrain, lights, zip line, fx, shadows) built its Low version on
  // High. The scene now mounts only once the quality is known.
  const [gfxReady, setGfxReady] = useState(false);
  const [tier, setTier] = useState(() => getQuality());
  useEffect(() => subscribeQuality((q) => {
    setGfxReady(false);
    setTier(q);
  }), []);
  const qs = qualitySettings();
  // Run 148 GROUND_FLAG: set the dungeon flag before the scene mounts. It used to flip only in the spawn effect,
  // after every prop had already read heightAt() with the previous world's ground, so on a direct entry plates,
  // pads, traps, chests, reeds and graves in every temple floated 2-16 m up (and meadow props sank on the way out).
  live.dungeon = isDungeon(worldId);
  // Run 157 (Payton): the Castle hall sits at y 0; it used to ride the meadow heightfield (hero ~14 m up, over a void).
  live.flat = worldId === "keep";
  // Run 148 (iPad perf): the screen above re-renders a few times a second (HUD state) and handed down a fresh hooks
  // object each time, so the whole 3D tree (every villager's face inks, every prop) re-rendered with it. The scene
  // now gets one stable hooks object that forwards to the latest callbacks, and WorldScene is memoised.
  const hooksRef = useRef(hooks);
  hooksRef.current = hooks;
  const stableHooks = useMemo<WorldHooks>(
    () => ({
      onEncounter: (e, at) => hooksRef.current.onEncounter(e, at),
      onCollect: (id) => hooksRef.current.onCollect(id),
      onGate: () => hooksRef.current.onGate(),
    }),
    [],
  );
  return (
    <>
    <Canvas
      key={`gfx-${tier}`}
      className={`h-full w-full ${paused ? "pointer-events-none" : ""}`}
      // NUM-88 (Kal: "Fix shadows too"): this was shadows={false}, and react-three-fiber re-applies the Canvas
      // "shadows" prop (gl.shadowMap.enabled = !!shadows) whenever it reconfigures, undoing onCreated's enable. So
      // low/iPad lost its sun shadows again right after load. The prop now asks for shadows itself.
      shadows="percentage"
      camera={{ fov: 50, near: 0.2, far: qs.drawDistance, position: [14, 8, -48] }}
      dpr={qs.pixelRatio}
      gl={{
        antialias: qs.antialias,
        alpha: false,
        preserveDrawingBuffer: false,
        powerPreference: tier === "high" ? "high-performance" : "default",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      onCreated={(state) => {
        const { gl } = state;
        installTimeScale(state.clock); // Run 338 AIR_SLOWMO: the one central time scale
        if (memShareOn) installMemShare(gl); // Run 501 MEM_SHARE: before the first frame, so uploads are recorded
        if (import.meta.env.DEV) (window as unknown as { __three?: unknown }).__three = state;
        const hi = gfxLevel(gl) === "high";
        live.quality = hi ? "high" : "low";
        const s = qualitySettings();
        gl.shadowMap.enabled = true; // NUM-87: low/iPad gets light sun shadows too (DayNight LOW_SHADOW_*)
        gl.shadowMap.type = THREE.PCFShadowMap;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        if (!hi) gl.toneMapping = THREE.NoToneMapping;
        state.setDpr(s.pixelRatio);
        if (import.meta.env.DEV) (window as unknown as { __gfx?: string }).__gfx = live.quality;
        const nextTier = getQuality();
        if (nextTier !== tier) {
          setGfxReady(false);
          setTier(nextTier);
          return;
        }
        setGfxReady(true);
      }}
    >
      {gfxReady ? <QualityFpsProbe /> : null}
      {gfxReady ? <MemSharePass /> : null}
      {gfxReady ? <WorldSceneMemo
        worldId={worldId}
        defeated={defeated}
        collected={collected}
        spawn={spawn}
        hooks={stableHooks}
        paused={paused}
      /> : null}
    </Canvas>
    {/* NUM-67 PAINTERLY: still paper / gouache finish over the frame (one plain layer on Low / iPad). */}
    {gfxReady ? <PainterlyFinish tier={tier === "high" ? "high" : "low"} dungeon={isDungeon(worldId)} /> : null}
    <SplitCoopOverlay />
    </>
  );
}

/** The horse stays mounted in the scene while she is being ridden or called, not only near her paddock;
 *  riding more than ~50 m out used to unmount her and leave the hero floating in a riding pose. */
function HorseNear() {
  const near = (pad: number) => {
    const home = live.horseLeft ?? PADDOCK;
    return (
      (live.mounted && live.rideKind !== "bike") ||
      (live.mountT > 0 && live.rideKind !== "bike") ||
      (live.dismountT > 0 && live.rideKind !== "bike") ||
      live.horseCall ||
      Math.hypot(live.x - PADDOCK.x, live.z - PADDOCK.z) < 36 + pad ||
      Math.hypot(live.x - home.x, live.z - home.z) < 36 + pad
    );
  };
  const [on, setOn] = useState(() => near(0));
  useFrame(() => {
    const v = near(on ? 14 : 0);
    if (v !== on) setOn(v);
  });
  return on ? (
    <>
      <N64Horse x={PADDOCK.x} z={PADDOCK.z} />
      <HorseDust />
    </>
  ) : null;
}

/**
 * Warm windows, lanterns and torch flames glow up after dusk. They are scattered across many files with
 * their own materials, so rather than threading a prop everywhere this scans the meadow scene now and then
 * for warm emissive materials and scales their glow with the night (base value kept in userData).
 */
function NightGlow() {
  const { scene } = useThree();
  const next = useRef(0);
  const shown = useRef(-1);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const d = live.house ? 0 : Math.max(0, Math.min(1, (live.dusk - 0.3) / 0.5));
    const night = d * d * (3 - 2 * d);
    // Re-scan every couple of seconds (Near groups mount new houses as you move) or when the light shifts.
    if (t < next.current && Math.abs(night - shown.current) < 0.04) return;
    next.current = t + 2.2;
    shown.current = night;
    const boost = 1 + night * 1.9;
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const mm = m as THREE.MeshLambertMaterial;
        if (!mm || !mm.emissive) continue;
        let base = mm.userData.nightBase as number | undefined;
        if (base === undefined) {
          const e = mm.emissive;
          // Window panes and lantern glass (0.25..0.9). Fires and flames are already bright; boosting them blows out.
          const warm = e.r > 0.45 && e.r > e.b * 1.8 && e.g > e.b && mm.emissiveIntensity > 0.25 && mm.emissiveIntensity <= 0.9 && !mm.transparent;
          base = warm ? mm.emissiveIntensity : -1;
          mm.userData.nightBase = base;
        }
        if (base > 0) mm.emissiveIntensity = base * boost;
      }
    });
  });
  return null;
}
