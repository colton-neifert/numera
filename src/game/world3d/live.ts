import type { WorldId } from "../types";

export const live = {
  x: 0,
  z: 12,
  y: 2,
  yaw: 0,
  camYaw: 0,
  speed: 0,
  vx: 0,
  /** Measured planar speed (what the hero actually covered last frame, smoothed). live.speed is the intent and
   *  stays high while pushing into a wall; gait cadence and footsteps follow this one instead. */
  groundSpeed: 0,
  /** Run 177 ZTARGET_STRAFE: sideways speed while locked on (m/s, + = to the hero's right); the gait turns into a
   *  sidestep walk with the body kept square to the target. 0 when not locked. */
  strafe: 0,
  /** Smoothed turn rate of live.yaw (rad/s), for turn lean and the head leading into a turn. */
  yawRate: 0,
  /** Rider's hands in the hero group's local frame (lx,ly,lz, rx,ry,rz), written while mounted, so the horse can
   *  run the reins from the bit to where the hands really are. reinOk is false when there is no fresh sample. */
  reinHands: [0, 0, 0, 0, 0, 0] as number[],
  reinOk: false,
  /** 0..1 how much of the horse's gait is a gallop (the rider rocks with it). */
  horseGallopW: 0,
  /** The horse body's gait bob (m) and fore-aft rock (rad) this frame, so the rider sits with the saddle. */
  horseBob: 0,
  horseRock: 0,
  engaged: false,
  rolling: false,
  rollBack: false,
  sprinting: false,
  /** Run 294 STAMINA: really sprinting this frame (sprint held, moving, stamina left) / out of breath. */
  sprintBoost: false,
  winded: false,
  landSquash: 0,
  jumpStretch: 0,
  /** Vertical speed, so the pose can tuck on the way up and reach on the way down. */
  airVy: 0,
  wantPause: false,
  coachOn: false,
  devOpen: false,
  cheatFast: false,
  /** Run 214: Mossbeard's blue (speed) and green (jump) potions. Session timers, not saved. */
  potionFastUntil: 0,
  /** Run 416 ALIVE_FOLK: seconds of play left on the home-cooked meal's quick feet. */
  mealFastLeft: 0,
  /** NUM-97 CORN_MAZE: active 30-second Farmer Barnaby maze run state (session only, reset on death/new/load). */
  cornMazeActive: false,
  cornMazeLeft: 0,
  cornMazeElapsed: 0,
  cornMazeBanner: null as null | { kind: "start" | "win" | "timeout"; text: string; sub?: string; until: number },
  potionJumpUntil: 0,
  cheatFly: false,
  /** NUM-5: on Sapphire's back (flying or landed). The hero controller freezes; sapphireBellArt.tsx moves him. Session only. */
  dragonRide: false,
  /** NUM-61: King Malverak is talking before his fight (the hero waits). */
  malverakTalk: false,
  /** NUM-5: seconds since the giant bell was rung (the wake sequence), or null. Session only. */
  sappWake: null as null | { t: number },
  /** Run 308 leftover: no longer set by the Big Daddy button (old float). Session only. */
  bigDaddy: false,
  /** Run 315 BIG_DADDY_BIKE: which mount you're on; session only, not saved. */
  rideKind: "" as "" | "horse" | "bike",
  bikeX: null as number | null,
  bikeZ: null as number | null,
  bikeYaw: 0,
  nearBike: false,
  /** NUM-8 RAFT_SAIL (Run 532): the raft he rides (index in raftSail RAFTS, -1 = none), the one in Interact reach,
   *  a one-shot hop-off jump speed for the height pass, and seconds since the last Gale Leaf fan. Session only. */
  raft: -1,
  nearRaft: -1,
  raftHop: 0,
  raftFanT: 9,
  bikeCall: false,
  god: false,
  showCol: false,
  showCoords: false,
  grounded: true,
  keys: 0,
  hint: "",
  listen: "",
  nearNpc: null as string | null,
  talking: false,
  pendingTalk: null as string | null,
  /** Run 148 SLEEPER: what the woken napper shouts, then says (dialogue.ts "napper"). */
  napShout: "",
  napSay: "",
  talkNpc: null as string | null,
  nearMail: false,
  mailAct: null as null | "open" | "reach" | "pull",
  mailT: 0,
  /** Latest blast, so a rock can notice a bomb even after the fuse object is gone. */
  blast: null as null | { x: number; z: number; t: number },
  mailReady: false,
  mailSend: false,
  letter: null as { from: string; lines: string[] } | null,
  pendingLetter: false,
  wantFly: false,
  flyover: null as null | {
    t: number;
    sx: number;
    sy: number;
    sz: number;
    lx: number;
    ly: number;
    lz: number;
  },
  flyWave: null as string | null,
  shotCam: null as null | { x: number; y: number; z: number; lx: number; ly: number; lz: number },
  /** Session-only. Hides the woods-pond waterfall cliff so a debug camera can sit in the lever nook. Never saved. */
  hidePondCliff: false,
  bazaar: null as null | {
    shop: string;
    shopName: string;
    index: number;
    ask: boolean;
    yes: boolean;
    note: string;
    name: string;
    blurb: string;
    price: number;
    hp?: number;
  },
  /** Run 339 TRAVELING_TRADERS: buy/sell board while talking to a wandering pack trader. Session only. */
  trader: null as null | { id: string; name: string; tab: "sell" | "buy"; index: number; note: string },
  /** Oakstead stall: the ware your pointer/focus is on, so the counter can ring it in gold. */
  shopPick: null as string | null,
  deck: null as null | { x: number; z: number; y: number; r: number },
  chainY: null as number | null,
  climbed: false,
  steerOverride: null as number | null,
  dungeon: false,
  flat: false,
  arenaWave: 0,
  arenaOn: false,
  arenaPack: [] as { id: string; x: number; z: number; kind: string }[],
  hasSword: false,
  swinging: false,
  swingU: 0,
  swingKind: 0,
  combo: 0,
  /** Run 294 HEAVY_SWORD: the current cut's variation seed, when the last cut ended (playT), a press buffered
   *  during a cut (chains the next cut), and a QA freeze { step, t } for the pose (null = off). */
  heavySeed: 0,
  swingEndAt: -9,
  swingBuf: false,
  qaSwing: null as null | { step: number; t: number; seed?: number },
  chargeHold: 0,
  swordDrawn: false,
  drawing: false,
  drawU: 0,
  sheathing: false,
  sheathU: 0,
  charging: false,
  chargeU: 0,
  spinning: false,
  spinU: 0,
  axeWhirl: false,
  axeSpin: 0,
  axeSlam: false,
  slamU: 0,
  holding: "sword" as "sword" | "axe" | "bow" | "sling" | "boom" | "bomb" | "shield" | "pole" | "bottle" | "hook" | "none",
  blade: "steel" as "steel" | "fire" | "ice" | "knife" | "shiny" | "nightfall",
  /** Run 229: Shiny Magic Sword freeze — foe id -> playT it thaws. Session only. */
  foeFreeze: {} as Record<string, number>,
  gliding: false,
  /** Run 330: hot-vent lift (m/s^2) under the hero this frame (volcano pools / crater); 0 elsewhere. */
  updraft: 0,
  secretGot: 0,
  slingU: 0,
  slingPull: 0,
  /** Run 341 BOW_AIM_PLAY: a quick tap pulled the bow out and it waits for the second tap (string full, hero rooted). */
  bowNock: false,
  /** Run 341: aim tilt in radians (+ = up). Yaw is live.yaw while the bow is drawn. */
  aimPitch: 0,
  /** Run 341: 0..1 how close the aim camera sits beside the bow (1 = in the air, falling or kite-gliding). */
  aimAirU: 0,
  /** Run 341: what the screen centre points at (camera ray), and the shot that will leave the bow. */
  aimHit: null as null | { x: number; y: number; z: number; d: number; kind: "ground" | "foe" | "wall" | "none"; t: number },
  aimShot: null as null | { ox: number; oy: number; oz: number; dx: number; dy: number; dz: number; t: number },
  /** Run 176 AIM_WINK: left eye shut while drawing the bow/slingshot (LushEyes reads this). */
  aimWink: false,
  slingShot: false,
  hasShield: false,
  shieldUp: false,
  /** Run 502 SHIELD_WEAR: set by weaponWear (avoids a store -> weaponWear import cycle) */
  shieldBlockHook: null as null | (() => void),
  /** Run 503 HERO_GEAR: Shadowfang, enemies can't see him until this playT */
  shadowT: 0,
  shieldReboughtHook: null as null | ((kind: "wood" | "metal") => void),
  shieldAge: 9,
  /** Run 158 b17: the wooden shield is alight (seconds burning, 0 = not), its char 0..1, and seconds lowered. */
  shieldFire: 0,
  shieldChar: 0,
  shieldCool: 0,
  sideHop: 0,
  house: null as string | null,
  houseY: 0,
  nearHouse: null as string | null,
  nearExit: false,
  doorUse: null as { id: string; t: number; dir: "in" | "out"; opened: boolean; switched?: boolean } | null,
  /** Run 445 SHOP_DOOR_CINE: the stall's door cutscene clock (seconds), where he started, and the skip flag. */
  shopDoor: null as { id: string; c: number; sx: number; sz: number; skip: boolean; shut?: boolean; opened?: boolean } | null,
  roomFade: 0,
  roomFadeOut: false,
  gateUse: null as {
    to: WorldId;
    mx: number;
    mz: number;
    sx: number;
    sz: number;
    t: number;
    dir: "in" | "out";
    done?: boolean;
  } | null,
  doorReach: false,
  houseHold: 0,
  houseFace: false,
  cave: false,
  pit: 0,
  caveLeft: false,
  cavePush: 0,
  nearPitExit: false,
  climbOut: false,
  climbing: null as string | null,
  /** Run 488 REACH_BACK: play time when the empty-handed confused reach-back started (-99 = none). */
  reachBackAt: -99,
  /** NUM-63 TITLE_PEAK: the title is showing him on the mountain top (summit pose, titlePeak.ts). */
  titlePose: false,
  /** Run 175 LEDGE_CLIMB: an automatic hop / mantle / grab-and-pull climb in progress (ledgeClimb.ts). */
  ledge: null as import("./ledgeClimb").LedgeClimb | null,
  ledgeHold: null as number | null,
  climbH: 0,
  climbPhase: 0,
  climbV: 0,
  climbU: 0,
  climbTick: 0,
  climbCool: 0,
  /** Run 419 CLIMB_ANYTHING: lean into a sloped face (rad), leap progress 0..1, and QA counters. */
  cliffLean: 0,
  /** Run 437 CLIMB_SOLIDS: while climbing a house wall, rock or trunk (not terrain), the horizontal unit direction into that solid; null otherwise. */
  solidWall: null as null | { ux: number; uz: number; fx: number; fz: number },
  /** NUM-135 PINE_CLIMB: at the top of a pine, holding on and leaning out (no stamina); topY = world y of the pine tip. */
  pineTop: null as null | { x: number; z: number; topY: number },
  cliffLeap: 0,
  cliffClimbs: 0,
  /** NUM-89 TREE_CLIMB: times he stepped up onto a tree's branch ring. */
  treePerches: 0,
  cliffLeaps: 0,
  cliffFalls: 0,
  /** NUM-89: A-releases off a face (each pushed him clear of the wall). */
  cliffDrops: 0,
  /** NUM-89: seconds spent sliding off too-steep ground. */
  slopeSlides: 0,
  restLedges: 0,
  /** Run 419 HERO_IDLES QA: dust kicks raised. */
  idleKicks: 0,
  /** Run 419 SITTING: seated on the ground (sit key C / D-pad down, or after standing still a while). */
  groundSit: false,
  onStairs: false,
  nearDungeonExit: false,
  dungeonDoors: [] as { x: number; z: number; w: number; axis?: "x" | "z" }[],
  dungeonExitAt: null as { x: number; z: number } | null,
  dungFlags: { plates: false, key: false, pads: false, eyes: false, far: false, mix: false, switch: false, foes: false, foesDone: false, sluice: false, sluiceDone: false },
  nearGate: null as string | null,
  nearRuby: false,
  nearSapphire: false,
  nearHeart: false,
  bed: null as "top" | "bottom" | null,
  nearBed: null as "top" | "bottom" | null,
  bedT: 0,
  bedLie: false,
  innFloor: 0,
  innInRoom: false,
  innClock: -1,
  nearStairs: null as "up" | "down" | null,
  nearInnDoor: null as number | null,
  innSlept: false,
  homeSlept: false,
  sleepFade: 0,
  sleepPhase: "" as "" | "enter" | "out" | "hold" | "in",
  sleepHold: 0,
  restBoost: 0,
  restUntil: 0,
  fedBoost: 0,
  fedUntil: 0,
  dayCycle: 0,
  wasNight: false,
  curfewStage: 0,
  passedOut: false,
  wakeHome: false,
  wakeT: 0,
  /** Run 515 TAUNT: while playT is below this a soldier is taunting the fainted hero (the faint holds before the fade, at most 4 s) */
  foeTauntUntil: 0,
  tauntHold: 0,
  sit: false,
  heartSay: "",
  crouch: false,
  crouchHold: 0,
  nearChair: false,
  sitAt: null as { x: number; z: number; yaw: number; warm?: boolean } | null,
  sitFresh: 0,
  slash: null as { x: number; z: number; r?: number } | null,
  /** Run 557 SNEAK_STRIKE: the current swing is a sneak strike overhead slam (about 3x damage). */
  sneakStrike: false,
  /** Run 557: the soldier id the sneak strike was aimed at (it keeps the 3x even if a campmate wakes it mid-swing). */
  sneakTargetId: null as string | null,
  bladeTrail: [] as { x: number; y: number; z: number }[],
  nearHorse: false,
  nameHorse: false,
  mounted: false,
  hasHorse: false,
  horseStam: 1,
  horseGallop: false,
  /** Seconds left on the carrot-boost crop tap (0.35 at the start of each spend). */
  horseWhip: 0,
  horseTired: false,
  horseX: null as number | null,
  horseZ: null as number | null,
  /** Where she was left when you got off away from the paddock (this session); null = at home. */
  horseLeft: null as null | { x: number; z: number },
  horseYaw: 0.55,
  horseCall: false,
  /** Run 396: playT until which whistle-called fireflies light the dark around the hero. */
  fireflyUntil: 0,
  /** Run 148 CALL_BRAVE: she already shied at a foe on this call (hint once). */
  horseShied: false,
  horseFlee: 0,
  horseJump: false,
  /** Run 154: this horse jump was the automatic fence jump (full arc, not cut short by releasing JUMP). */
  horseAuto: false,
  horseWet: false,
  horseBrake: false,
  horseRear: 0,
  /** Run 317 BIKE_WHEELIE: seconds of wheelie left on Big Daddy (0 = wheels down). */
  bikeWheelie: 0,
  /** Run 317: current wheelie pitch (rad) for the rider to match. */
  bikePitch: 0,
  horsePhase: 0,
  /** Hero leg-swing phase (rad, legs = sin); heel strikes at π/2 + kπ drive footsteps. */
  footPhase: 0,
  /** Run 147z2: the hero's current stand lift (m, world): 0.25 on foot, 0 seated/riding/swimming. Read by hip gear. */
  standLift: 0,
  /** Wading and pushing through the water (Shift / full stick); see wadeDrag in WorldCanvas. */
  wadePush: false,
  /** Swim stroke phase (rad): a hand enters the water every π (actors writes, waterFx reads). */
  swimPhase: 0,
  /** QA: hand entries / wading foot plants that threw water. */
  swimStrokeN: 0,
  /** 0..1 head turned to breathe (crawl). */
  swimBreath: 0,
  /** Short hero expression override: kind and seconds left (heroFace.ts sets, pickFace reads). */
  /** Brief 7: scripted hero expression (cutscenes, probes); "" = driven by gameplay. */
  heroExpr: "" as string,
  /** Probes: hold eyes open so close-ups never catch a blink at swiftshader frame rates. */
  noBlink: false,
  faceFx: { kind: "" as "" | "surprise" | "smile", t: 0 },
  /** QA: blinks the hero has done. */
  blinkN: 0,
  /** QA: what the hero's eyes are on (id or "") and the eye offset (-1..1, + = hero's right). */
  gazeAt: "",
  gazeX: 0,
  /** Run 32d probe: hero head yaw toward the gaze target (rad), and each villager's listening head turn. */
  gazeA: 0,
  npcListen: {} as Record<string, number>,
  /** Run 32e: per-villager talking-body cues (sad shoulder sink 0..1, nervous glance rad) and the hero's victory pump timer (s). */
  npcBody: {} as Record<string, { sad: number; nerv: number }>,
  cheerT: 0,
  /** QA: hero skirt and hair secondary-motion magnitudes (rad-ish). */
  hemLag: 0,
  hairLag: 0,
  /** QA: live ambient particles by kind. */
  ambLeaves: 0,
  ambMotes: 0,
  ambMist: 0,
  waterPlantN: 0,
  /** 0..1 how churned the water around the hero is; builds with motion, settles slowly. */
  waterStir: 0,
  /** QA: waterFx pool counters (set by WaterFxPools). */
  wfx: null as null | Record<string, number>,
  /** Camera forward on xz (unit), for stereo panning. */
  /** Count of foe hit flashes started (QA probe). */
  foeFlashN: 0,
  camFx: 0,
  camFz: -1,
  /** Smoothed turn lean (rad, + = leaning left) and braking pitch (0..1) for the horse and rider. */
  horseLean: 0,
  horseSettle: 0,
  mountT: 0,
  /** Long-grass tufts clipped this session (longGrass.tsx). */
  grassCut: 0,
  /** World position of the held bow's grip, written each frame it's drawn (arrows leave from here). */
  bowAt: null as null | { x: number; y: number; z: number; t: number },
  /** Run 341: the bow grip relative to the hero's position when bowAt was written (so the aim code can use today's hero position). */
  bowOff: { x: 0, y: 1.3, z: 0 },
  /** 0..1 climb pose (0 = standing at her left side, 1 = seated); mountT also covers the walk to that side. */
  mountPose: 0,
  /** Mount bookkeeping: where the walk started, how long the whole thing takes, which fraction is the walk. */
  mountFrom: null as null | { x: number; z: number; yaw: number; dur: number; walk: number; around: boolean },
  /** 0..1 progress of the dismount (the mount played backwards); input is locked while > 0. */
  dismountT: 0,
  mountCool: 0,
  throws: [] as {
    id: string;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    age: number;
    skip?: number;
    broken: boolean;
    kind?: "rock" | "cucco" | "crate" | "stick" | "frog" | "flower";
    bits: { x: number; y: number; z: number; vx: number; vy: number; vz: number }[];
  }[],
  arrows: [] as { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; kind?: "arrow" | "seed" | "knife"; /** Run 503: bow gear damage */ dmg?: number; magic?: boolean }[],
  booms: [] as { x: number; y: number; z: number; vx: number; vz: number; vy?: number; age: number; back: boolean; spin?: number; ox?: number; oz?: number; sx?: number; sz?: number; fx?: number; fz?: number; stuck?: number }[],
  bombs: [] as { x: number; y: number; z: number; vx: number; vy: number; vz: number; fuse: number; boom: boolean; spin: number; bounce: number }[],
  drops: [] as {
    id: string;
    kind: "heart" | "coin" | "arrow" | "bomb" | "seed" | "crystal" | "sword" | "axe" | "ocarina" | "bow" | "sling" | "boom" | "bombs" | "compass" | "meat" | "bone" | "horn" | "tooth" | "scale" | "guts" | "claw" | "feather" | "shell" | "stinger" | "jelly" | "tusk" | "silk";
    x: number;
    y: number;
    z: number;
    n: number;
  }[],
  getItem: null as string | null,
  /** Run 148 FOREST_POCKET: the hero is inside the walled home wood. */
  inForest: false,
  /** Run 149 ITEM_STOW: the held item is put away (sword on the back); see itemStow.ts. */
  itemsAway: true,
  /** Run 151 BOTTLE: >0 while a bottled heart revives the hero (collapse, heart rises and slams in, he stands). */
  reviveT: 0,
  /** Run 152: seconds left of the bottle's scoop swing. */
  bottleSwish: 0,
  /** Run 176 BOTTLE: seconds left looking into the bottle after a catch. */
  bottleLook: 0,
  /** Run 152 GRAPPLE: the hook in flight / pulling (hookshot.tsx). */
  hook: null as null | { phase: "out" | "pull" | "back"; t: number; x: number; z: number; d: number; wood: boolean; foe: string | null; tip: number; y0?: number; mover?: string | null; y?: number; kind?: string; landX?: number; landY?: number; landZ?: number },
  /** Last hook aim reading (HookFx), used so fire and the laser share one point. */
  hookSight: null as null | { x: number; y: number; z: number; d: number; kind: string; stick: boolean; wood: boolean; foe: string | null; mover: string | null; landX: number; landY: number; landZ: number; t: number },
  /** Run 152: spot kinds by id, for the hook's hit. */
  foeKind: {} as Record<string, string>,
  /** Run 260: each foe's current pose (read by the QA playthrough to strike a boss while it is winded). */
  foePose: {} as Record<string, string>,
  /** Run 150 SHIELD_KNEEL: kneeling behind the raised shield; tilt -1 (low) .. 1 (high). */
  shieldKneel: false,
  /** Run 150 SPIN_LEVELS: charge level while holding (0 none, 1 blue, 2 yellow, 3 red) and the level of the spin. */
  chargeLvl: 0,
  spinLvl: 0,
  spinStart: -99,
  /** NUM-113: active spin duration (s), hurricane flag, full turn count, and throttled trainer hint time. */
  spinDur: 0.85,
  spinHurricane: false,
  spinTurns: 3,
  spinHintAt: -99,
  shieldTilt: 0,
  itemIdle: 0,
  itemLatch: false,
  /** Run 148 NPC_MOUTHS: a villager's current reaction face (startle "o", cheer/laugh "grin", duck, fist "shout"). */
  npcReact: {} as Record<string, string>,
  /** Run 161 SHIRT_OFF: villagers poked into a startle by a remark (shirtReact.ts); cleared by the rig. */
  npcPoke: {} as Record<string, number>,
  shirtReacts: 0,
  /** Run 148 PAYTON_WAND: a chest the Wand menu dropped (never saved). */
  wandChest: null as null | { x: number; z: number; yaw: number; item: string; coins: number; opened: boolean },
  sheep: {} as Record<string, { x: number; z: number; r: number }>,
  chickens: {} as Record<string, { x: number; z: number; r: number }>,
  carryId: null as string | null,
  chestOpen: null as {
    id: string;
    x: number;
    z: number;
    t: number;
    item: string;
    coins: number;
    granted: boolean;
    /** Run 154 OOT_CHESTS: big (heave, beams, hop) or small (kick). */
    kind?: "big" | "small";
    /** Sound cued at the lid. */
    cued?: boolean;
    /** Grant the find at the reveal (defaults to the world's chest grant). */
    grantLater?: () => void;
  } | null,
  pendingFire: false,
  battleCue: false,
  aggroIds: new Set<string>(),
  foeHp: {} as Record<string, number>,
  foeHitT: {} as Record<string, number>,
  wardenCue: false,
  hideSeek: null as null | { hiding: boolean; pending: boolean; round: number; x: number; z: number; done: boolean },
  foundBoot: false,
  sawWellBoy: false,
  digitLastZ: 40,
  digitOk: true,
  digitN: 0,
  heldRock: false,
  heldWood: false,
  nearRock: false,
  nearWood: false,
  nearApple: false,
  nearShroom: false,
  nearFish: false,
  nearStall: false,
  /** Run 154 LEAPFROG: the game in progress (leapfrog.tsx), and standing by the boy. */
  leap: null as import("./leapfrog").LeapState | null,
  /** Run 158 LEAP_WIN: a minigame JUMP tap latched straight from the overlay button (never lost to another consumer). */
  miniJump: false,
  nearLeap: false,
  nearDiver: false,
  /** Run 155 SLED_HILL: sledding on the shield (null when not), the pin keeper nearby, and sled speed. */
  sled: null as null | { vx: number; vz: number; t: number; hop: number; vy: number; /** Run 158 b21: ramp backflip 0..1 and launch speed. */ flip?: number; flipV?: number },
  nearSledder: false,
  /** Run 155 MAGIC: meter 0..1 (refills slowly), the Fire Ring burst, and the Stockade's talk targets. */
  mp: 0,
  /** Run 338 AIR_SLOWMO: the magic bar is also the slow-mo bar, so it shows up (full) even before magic is taught. */
  slowmoMeter: false,
  /** Run 385 KITE_ENERGY: the kite's own energy 0..1. Drains while gliding, refills on the ground. Never magic. */
  kite: 1,
  /** Run 340 DEEP_LAVA: the hero is sinking in deep lava (seconds since he touched it, the lava surface y). Null otherwise. */
  lavaSink: null as null | { t: number; surf: number; x: number; z: number; died: boolean },
  /** Run 338: the game's time multiplier this frame (1 = normal; ~0.27 in bow slow-mo) and the real frame time. */
  timeScale: 1,
  realDt: 0,
  /** 0..1 how much bow slow-mo is showing (blur / vignette). */
  slowmoU: 0,
  /** NUM-96 Slow-Mo V2: 0..1 subtle cinematic blur during the dramatic combat slow-mo */
  dramaBlur: 0,
  fireRing: null as null | { x: number; z: number; y: number; t: number },
  /** Run 398: the Fire Ring's lingering wall of flame (cosmetic; the burst above does the damage). */
  fireWall: null as null | { x: number; z: number; y: number; t: number },
  /** Run 389 GROW: the plant currently waking (progress t). */
  growCast: null as null | { id: string; x: number; z: number; y: number; t: number },
  /** Run 390 LIGHT: the dark mouth currently lighting (progress t). */
  lightCast: null as null | { id: string; x: number; z: number; y: number; t: number },
  dashCast: null as null | { id: string; fromX: number; fromZ: number; toX: number; toZ: number; yaw: number; y: number; t: number; landed?: boolean },
  /** True once the Dash plank is down, so heightAt can stand on it. */
  dashPlank: false,
  sparkCast: null as null | { id: string; fromX: number; fromZ: number; toX: number; toZ: number; fromY: number; toY: number; yaw: number; t: number },
  /** True once the Spark shelf stair is down, so heightAt can stand on it. */
  sparkClimb: false,
  nearJailMan: false,
  nearDeepChest: false,
  /** Run 157 PANTRY: a banana plant / flower clump in reach, the cook fire index in reach (-1), the Cook panel. */
  nearPick: null as "banana" | "flower" | "heartfruit" | null,
  nearCookFire: -1,
  cookOpen: false,
  jailCaught: 0,
  jailCrawl: false,
  sledSpeed: 0,
  nearCook: false,
  fishCool: 0,
  wishN: 0,
  fishAct: null as null | "wind" | "cast" | "wait" | "bite" | "reel",
  fishT: 0,
  castX: 0,
  castZ: 0,
  provedShake: new Set<string>(),
  provedShroom: new Set<string>(),
  pickT: 0,
  nearSongGate: false,
  shrineOpen: false,
  nearCave: false,
  pickRock: null as string | null,
  dropRock: null as { x: number; z: number } | null,
  dropWood: null as { x: number; z: number } | null,
  pickWood: false,
  ocarina: false,
  songBuf: "",
  /** Run 148 SONG_LESSON: an NPC teaching a song (teach -> repeat -> done; wrong replays). Not saved. */
  lesson: null as null | { song: string; teacher: string; phase: "teach" | "repeat" | "wrong" | "done"; shown: number; played: string; tries: number },
  songOk: null as string | null,
  songOpen: false,
  songLock: false,
  songAura: null as { color: string; t: number } | null,
  hideFairy: false,
  foes: [] as { x: number; z: number }[],
  /** Run 264: hand-built bosses (Thornmantis, Brinecoil, Ashmaw) report here so the Time Freezer can reach them. */
  bossTrack: {} as Record<string, { x: number; z: number }>,
  foeTrack: {} as Record<string, { x: number; z: number }>,
  foeShots: [] as { x: number; y: number; z: number; vx: number; vz: number; age: number; fire?: boolean }[],
  npcPos: {} as Record<string, { x: number; z: number; yaw?: number; kid?: boolean }>,
  plot: { phase: "idle" as "idle" | "sneak" | "stomp" | "chase", stompT: 0 },
  fireLit: false,
  fireBoost: 0,
  fires: [] as { x: number; z: number; boost: number }[],
  rockSpots: [] as { id: string; x: number; z: number }[],
  hover: null as { id: string; kind: string; x: number; z: number } | null,
  lock: null as { id: string; kind: string; x: number; z: number } | null,
  /** Seconds since the current Z-target was acquired (marker lock-in animation). */
  lockT: 0,
  /** QA: world y of the Z-target marker this frame (null when hidden). */
  markY: null as number | null,
  /** Brief 8: a target-relative hop in flight (backflip / side jump), carrying its own momentum to the landing. */
  hop: null as null | { kind: "back" | "left" | "right"; vx: number; vz: number; t: number; x0: number; z0: number; g: number; /** Run 177 BACKFLIP_REAL: crouch time before take-off (s) and whether he has left the ground. */ pre?: number; up?: boolean },
  /** Run 177 BACKFLIP_REAL: seconds since a backflip's left boot touched down (-1 = not landing one). The right boot
   *  follows at FLIP_RFOOT, then a knee-bend give (heroFlip.ts). */
  flipLand: -1,
  /** QA only: freeze the hero in the backflip pose at this clock (s, see heroFlip.ts); null = off. */
  qaFlip: null as number | null,
  /** After a hop lands: a short recovery so hops can't be chained in the air or spammed on landing. */
  hopRecover: 0,
  /** QA: the last hop's ground displacement (m) and kind. */
  lastHop: null as null | { kind: string; dist: number; landed: boolean },
  sideHops: 0,
  /** Grabbing a push-stone with F held and walking away from it. */
  pulling: false,
  /** QA: times an empty item was used (out-of-ammo feedback). */
  itemEmptyN: 0,
  /** Run 55: "No flute yet." etc. from the input layer; the HUD hint pass promotes it to live.hint on its next tick
   *  (a per-frame hint writer in the world loop would overwrite a hint set straight from a keydown). */
  noItemMsg: "",
  /** QA: times an item was refused ("Can't use that here"). */
  cantUseN: 0,
  /** Moving a push-stone this frame (push or grab-pull). */
  pushing: false,
  /** Run 32 Zelda push: braced against a block with A held (pose), and the current step's progress 0..1 (0 = pause). */
  pushBrace: false,
  /** Run 113: hands on a stone with A held (brace, pull, or the grab pause between pull steps): sword stays sheathed. */
  gripStow: false,
  /** Run 55: squarely facing a push-stone face (the A label reads "Push"). */
  nearPushFace: false,
  /** Run 60 QA: the last turn/stop accent applied to the hero pose (pitch/dip/twist/bank). */
  turnStopFx: null as null | { pitch: number; dip: number; twist: number; bank: number },
  /** Run 32c: the dialogue line on screen (OverworldScreen writes it), so the speaker's face can match it. */
  talkLine: "",
  pushU: 0,
  /** QA: completed 0.5 m push steps. */
  pushSteps: 0,
  /** QA: Z-targeted jump attacks started. */
  jumpAttacks: 0,
  /** QA: hearts found by cutting grass. */
  grassHearts: 0,
  /** Brief 9: pots, crates and bushes broken (probe counter). */
  broken: 0,
  /** Run 34: seconds of ignored stick after cresting a vine wall. */
  crestT: 0,
  /** Run 34: id of the pot carried overhead, whether one is in reach, and a short throw-pose timer. */
  potHeld: null as string | null,
  nearPot: false,
  potThrowT: 0,
  /** Run 34b: where thrown pots shattered on a foe; WorldCanvas turns each into a hit. */
  potHits: [] as { x: number; z: number }[],
  /** QA: thrown things that splashed into a pond. */
  waterHitN: 0,
  /** Brief 10: last time each ranged foe started its aim telegraph (probe). */
  foeAim: {} as Record<string, number>,
  /** QA: auto-jumps off ledges. */
  ledgeHops: 0,
  /** Seconds left where a walk-off hop forbids glide up-thrust (falls with gravity). */
  ledgeDropT: 0,
  fight: {
    foeId: null as string | null,
    heroAct: "idle" as "idle" | "slash" | "jump" | "spin" | "hurt",
    foeAct: "idle" as "idle" | "run" | "scratch" | "hurt",
    tag: null as string | null,
  },
  jumpAtk: false,
  jumpU: 0,
  nearAltar: null as string | null,
  ceremony: null as null | { gem: "emerald" | "ruby" | "sapphire" | "all"; t: number },
  knock: null as { vx: number; vz: number; t: number } | null,
  doorCall: null as { house: string; phase: "bang" | "talk" | "shut" } | null,
  doorMath: false,
  chestUnlock: null as string | null,
  /** The chest in reach needs a small key the hero doesn't have (A shows nothing; F explains). */
  nearChestLocked: false,
  nearChest: null as string | null,
  chestLocked: false,
  strike: null as { id: string; dmg: number } | null,
  heroFlash: 0,
  /** Crouch-grab pose timer for deliberate pickups (seconds left). Duration is GRAB_T in grabPose.ts. */
  grabT: 0,
  /** Hurt-flinch pose timer (s), set on every hit that lands. */
  hurtT: 0,
  guardStab: 0,
  down: 0,
  day: 0.18,
  night: false,
  dusk: 0,
  echoCool: 0,
  skipBoost: 0,
  hush: 0,
  millSpin: 0,
  millRide: 0,
  watch: 0,
  spark: 0,
  joke: 0,
  lucky: 0,
  trauma: 0,
  warpTo: null as { x: number; z: number } | null,
  place: null as null | { world: WorldId; x: number; z: number; house: string | null },
  /** Run 177 FIELD_HUB: last Numeria Field ridge cut used (Save/Continue fallback + round-trip). */
  lastExit: null as null | { id: string; x: number; z: number; yaw: number },
  /** A Continue/resume spot that survives the world canvas mounting twice (StrictMode) until it has run. */
  spawnAt: null as null | { world: WorldId; x: number; z: number },
  qaPumps: 0,
  backflips: 0,
  skels: [] as { id: string; x: number; z: number }[],
  cracks: [] as { x: number; z: number; t: number; spin: number }[],
  puffs: [] as { x: number; y: number; z: number; t: number; s: number; wet?: boolean }[],
  /** QA: times the hero has gone from wading to swimming (entry splash count). */
  swimEnterN: 0,
  ripples: [] as { x: number; y: number; z: number; t: number }[],
  area: "field" as "field" | "village",
  paused: false,
  openPack: false,
  cookT: 0,
  story: null as string | null,
  storyCue: null as string | null,
  escort: null as { x: number; z: number; cue?: string; gem?: "emerald" | "ruby" | "sapphire"; heart?: "emerald" | "ruby" | "sapphire" } | null,
  pendingGem: null as "emerald" | "ruby" | "sapphire" | null,
  pendingHeart: null as "emerald" | "ruby" | "sapphire" | null,
  afterGem: null as "emerald" | "ruby" | "sapphire" | null,
  afterHeart: null as "emerald" | "ruby" | "sapphire" | null,
  resumeGem: null as "emerald" | "ruby" | "sapphire" | null,
  chamber: false,
  warp: null as { x: number; z: number; to: WorldId } | null,
  roomWarp: null as null | {
    to: WorldId;
    x: number;
    z: number;
    t: number;
    phase: "out" | "hold" | "in";
    walkX?: number;
    walkZ?: number;
  },
  tunnel: null as null | {
    t: number;
    phase: "walk" | "black" | "in";
    tx: number;
    tz: number;
    ex: number;
    ez: number;
    /** Run 149 FOREST_APART: heading on arrival (the two mouths are far apart now). */
    fy?: number;
  },
  objective: "",
  flip: 0,
  flipDir: 1,
  swim: false,
  /** 0..1: how far the hero has eased down into Blue Lake's shallows (mesh offset only). */
  wade: 0,
  under: false,
  /** 0..1 eased dive amount (hold F while swimming); drives the under-water pose and camera. */
  diveU: 0,
  /** Breath left (s) while swimming deep; BREATH.max when not. */
  air: 20,
  /** In a fire-temple heat zone this frame. */
  inHeat: false,
  bossTitle: null as string | null,
  /** Brief 20 phase 7c: Ashmaw's "Cool the core" problem - open while asked, then right / wrong. */
  coreQuiz: null as null | "open" | "right" | "wrong",
  /** Brief 20 phase 7d: riding the stone lift up out of the Cinder Pit after taking the Fire Jewel. */
  liftUp: null as null | { t: number; warped?: boolean },
  bossTitleT: 0,
  bossSeen: -9,
  bossHp: 0,
  /** Run 254: the Dark Goggles are on (dark place + goggles owned); the HUD shows a soft goggle rim. */
  gogglesOn: false,
  /** Run 254: Time Freezer. Time is stopped until this game-clock time; it can be used again from timeFreezeReady. */
  timeFreezeUntil: -9,
  timeFreezeReady: -9,
  bossMax: 0,
  bossDying: false,
  bossDown: false,
  guardsDown: false,
  wantMenu: false,
  menuOpen: false,
  dine: null as null | {
    phase:
      | "host"
      | "follow"
      | "seat"
      | "drink"
      | "wait"
      | "ready"
      | "menu"
      | "order"
      | "kitchen"
      | "carry"
      | "served"
      | "eat"
      | "askok"
      | "return"
      | "check"
      | "sign"
      | "pay"
      | "done"
      | "clear"
      | "wash";
    party: number;
    t: number;
    drink: string | null;
    food: string | null;
    side: string | null;
    hostX: number;
    hostZ: number;
    table: number;
    guest: string | null;
    guests: string[];
    bill: number;
    eatU: number;
    bites: number;
    healed: boolean;
    okT: number;
    chatI: number;
    chatWho: string | null;
    chatLine: string;
    chatWait: boolean;
    chatT: number;
    laughT: number;
    checkT: number;
    askedCheck: boolean;
  },
  dinner: null as null | { who: string; hour: number; arrived: boolean; left: boolean; all?: boolean },
  nearDesk: false,
  nearKitchen: false,
  npcMood: {} as Record<string, "idle" | "eat" | "sip" | "laugh" | "mad" | "talk" | "scared" | "sleep" | "smile" | "worried" | "sad" | "excited" | "curious" | "surprised" | "confused" | "embarrassed" | "determined" | "happy">,
  npcMad: {} as Record<string, number>,
  npcTarget: {} as Record<string, string>,
  npcBumps: {} as Record<string, number>,
  lastBoom: null as null | { x: number; z: number; t: number },
  rookFight: false,
  rookWarn: false as boolean,
  rookWound: 0,
  rookLootAt: null as null | { x: number; z: number },
  rookThanks: false,
  rookThanked: {} as Record<string, boolean>,
  ashFollow: false,
  ashHunt: false,
  allyHit: null as null | { x: number; z: number; r: number },
  ashDummy: 0,
  ashCheer: 0,
  ashHits: 0,
  ashSpar: false,
  ashFlip: 0,
  ashSlide: 0,
  bombHeld: 0,
  /** Run 513 BOMB_BALL: he holds the square bomb overhead (drives the carry pose). */
  bombCarry: false,
  bombWind: 0,
  /** Follow-through after a bomb leaves the hand: 1 at release, decays to 0. */
  bombFollow: 0,
  nightFang: false,
  nightCreep: false,
  blownHay: {} as Record<string, boolean>,
  miraUp: true,
  miraPhase: "pick" as "pick" | "descend" | "step" | "walk" | "return" | "ascend",
  miraClimb: 1,
  miraWait: 22,
  ramCount: 0,
  cuccoRage: 0,
  /** Run 502 RANCH: empty drink bottles right now (the rancher / tea seller lines read it). */
  ranchEmpty: 0,
  laundryOn: 0,
  balloonRide: false,
  balloonTicket: false,
  balloonH: 0,
  balloonX: 2.2,
  balloonZ: -120,
  balloonAirT: 0,
  balloonPick: 0,
  balloonOfferT: 0,
  balloonFrom: { x: 2.2, z: -120 },
  balloonTo: { x: 2.2, z: -120 },
  /** Run 152 BALLOON: Gale's map is open (camera pulled up). */
  balloonMap: false,
  /** Run 158 BALLOON_CHART: the stop under the pointer on Gale's parchment (hover highlight), or "". */
  balloonHover: "",
  /** Run 152 BALLOON: flying to balloonTo (balloonAirT is the clock). */
  balloonFlying: false,
  /** Run 152 BALLOON: >0 while the empty balloon waits away from Gale's field. */
  balloonAway: 0,
  sawVale: false,
  wheelT: 0,
  gooseOn: false,

  sheepRide: -1,
  townSheep: null as string | null,
  carryKid: null as string | null,
  wagonRide: false,
  pathCart: false,
  raftRide: false,
  pebbleOn: false,
  zipping: false,
  zipU: 0,
  nearZip: false,
  glideT: 0,
  smashed: {} as Record<string, boolean>,
  leafN: 0,
  carry: null as null | "cat" | "cucco" | "frog" | "crate" | "stick" | "flower",
  henToss: 0,
  nearPet: null as null | "cat" | "cucco" | "frog" | "crate" | "stick" | "flower",
  nearPetId: null as string | null,
  stillT: 0,
  haySoft: 0,
  pigRide: 0,
  pigX: 0,
  spyT: 0,
  pigZ: 0,
  pigYaw: 0,
  /** Run 555: gliding on a held chicken (the kite stays packed). */
  henGlide: false,
  /** Run 555 wild horse ride: index into WILD_HERD, or -1. The hero follows wildX/Z/Yaw (+ wildHop). */
  wildRide: -1,
  wildX: 0,
  wildZ: 0,
  wildYaw: 0,
  wildHop: 0,
  wildSpeed: 0,
  /** LB / B pressed while on a wild horse (WorldCanvas sets, wildHorse.tsx consumes). */
  wildSoothe: false,
  wildTame: 0,
  tinyT: 0,
  hat: null as null | "pumpkin" | "kite" | "mask" | "giant" | "pot" | "leaf",
  nearHat: null as null | "pumpkin" | "kite" | "mask" | "giant" | "pot" | "leaf",
  flowerHat: false,
  appleFed: 0,
  flowers: 0,
  wetT: 0,
  raceT: 0,
  skipGame: false,
  bellT: 0,
  dogFollow: 0,
  stickFly: null as null | { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; held: boolean },
  fangX: 0,
  fangZ: 0,
  fangLookX: 0,
  fangLookZ: 0,
  fangLookT: 0,
  fangNotice: null as null | { id: string; x: number; z: number },
  hitSparks: [] as { x: number; y: number; z: number; t: number; vx: number; vy: number; vz: number }[],
  blockFlash: 0,
  raining: false,
  hitStop: 0,
  /** playT of a talk press the hero controller had no use for (handed on to nooks). */
  spareTalkT: -9,
  backT: 0,
  carryT: 0,
  beeRage: 0,
  cutN: 0,
  jumpN: 0,
  whistleN: 0,
  dizzyT: 0,
  rainT: 0,
  fogT: 0,
  windT: 0,
  circleN: 0,
  boostY: 0,
  hideBarrel: false,
  hideGrass: false,
  logAt: null as { x: number; z: number } | null,
  bucket: 0 as 0 | 1 | 2,
  awayFar: false,
  homecoming: false,
  nearBarrel: false,
  giantT: 0,
  rollN: 0,
  rollChainT: 0,
  stompT: 0,
  soakT: 0,
  appleAte: 0,
  swingN: 0,
  keepCircle: 0,
  turned: [] as string[],
  locker: {
    phase: "idle" as "idle" | "drag" | "shut" | "open" | "done",
    t: 0,
    who: "" as string,
  },
  jail: {
    on: false,
    fade: 0,
    surround: 0,
    used: false,
    cx: -1.6,
    cz: 0.4,
    hasKey: false,
    chestOpen: false,
    torchLit: false,
    brickOut: false,
    doorOpen: false,
    tip: "",
  },
  playT: 0,
  clockHour: -1,
  lastGift: -999,
  pendingGift: false,
  charView: false,
  viewerWire: false,
  viewerAnim: "idle" as
    | "idle"
    | "walk"
    | "run"
    | "sprint"
    | "jump"
    | "fall"
    | "land"
    | "swing"
    | "block"
    | "bow"
    | "boom"
    | "bomb"
    | "hurt"
    | "talk"
    | "item"
    | "ride",
  viewerYaw: 0,
  viewerPitch: 0.12,
  viewerDist: 4.6,
  /** Height the viewer camera aims at (1.05 = body; ~1.6 for a head close-up). */
  viewerLookY: 1.05,
  studioLight: "afternoon" as "afternoon" | "shade" | "sunset" | "night" | "interior",
  quality: "low" as "high" | "low",
  banner: "",
  bannerMs: 0,
  /** How many dungeon beacons burn in the Oakstead square (for probes). */
  beaconsLit: 0,
  region: "",
  eventDebug: false,
  /** Explicit world. Never inferred from x/z. "surface" is the overworld. */
  realm: "surface",
  realmName: "",
  realmWarp: null as null | {
    t: number;
    phase: "out" | "hold" | "in";
    x: number;
    z: number;
    yaw: number;
    realm: string;
    name: string;
    /** Brief 20 phase 4: Zelda-style walk-through (he keeps walking forward while it fades out and in). */
    walk?: boolean;
  },
  /** Brief 20 phase 3: Oakstead's friendly blocker walking him back into town (townEdge.ts). */
  townBack: null as null | { t: number; x: number; z: number },
  /** Brief 20 phase 5: the Waystone Hollow cutscene (walk-in, Garrow's talk, the ground giving way, the drop). */
  cine: null as null | {
    kind: "waystone" | "rise" | "roots" | "onyx" | "moss" | "hide" | "sapp" | "drain" | "lakedoor" | "fardoor" | "wake" | "teleport" | "magic" | "horse" | "story" | "mold";
    phase: "walk" | "turn" | "talk" | "rumble" | "fall" | "rise" | "open" | "swoop" | "roar" | "fire" | "land" | "orbit" | "out" | "in" | "arrive" | "launch" | "travel" | "pose";
    t: number;
    short: boolean;
    skip?: boolean;
    name?: string;
    tx?: number;
    tz?: number;
    tyaw?: number;
    fade?: number;
    hold?: boolean;
    /** NUM-148: the teleport pad this arrival landed on, if it is a waystone pad. */
    pad?: string;
    /** NUM-148: the pad launch has fired (so a skip does not fire it twice). */
    fired?: boolean;
  },
  /** Run 420 CUTSCENES: the villager in a story meet cutscene (faces the hero). Session only. */
  storyNpc: null as string | null,
  /** Run 420 polish: 0..1 held raised-hand pose in story cutscenes (Session only). */
  storyHand: 0,
  /** Run 420 polish: 0..1 glow on the raised hand (First Spark / new power). Session only. */
  handGlow: 0,
  /** Run 430 TELEPORT_FLOAT (Payton): metres the hero's mesh floats above the ground during the teleport cutscene
   *  (rise up and fade at the start, float down at the destination). Visual only. Session only. */
  cineLift: 0,
  /** Run 430 TELEPORT_FLOAT: 0..1 opacity of the hero's mesh during the teleport cutscene (1 = solid). Session only. */
  cineHeroAlpha: 1,
  /** Run 420: QA / screenshot switch: no story cutscenes start on their own. Session only. */
  storyOff: false,
  /** Run 216: freeze Onyx cine time for screenshots. Session only, not saved. */
  onyxHold: false,
  /** Run 217: side-on turntable camera for Onyx screenshots. Session only. */
  onyxSide: false,
  /** Run 219: freeze Mossbeard meet cine time for screenshots. Session only, not saved. */
  mossHold: false,
  /** Run 221: freeze Pip hideout door cine for screenshots. Session only, not saved. */
  hideHold: false,
  /** Run 223: freeze Sapphire first-sight cine for screenshots. Session only, not saved. */
  sappHold: false,
  /** Run 223: cooldown so climbing the hatch / leaving the cave does not immediately re-enter. Session only. */
  crystalGate: 0,
  /** Run 220: storybook request ("new" only from a fresh start, "replay" from the menu). Session only. */
  storybook: null as null | "new" | "replay" | "ending",
  storyOpen: false,

  /** Brief 20 phase 8: he came up the shaft on the Fire Jewel's stone (the Hollow plays the ride-up arrival). */
  liftArrive: false,
  /** Brief 20 phase 8: the pond whirlpool spinning him down into the Reed Crypt. */
  swirl: null as null | { t: number; a: number; r: number },
  /** Brief 20 phase 5: he dropped down the Waystone shaft; the Cinder Pit drops him onto the ash heap. */
  fellIn: false,
  /** Brief 20 phase 5: the Waystone plug has fallen (set each frame by waystone.tsx; read by field.ts heights). */
  wayHoleOpen: false,
  gateCross: null as null | {
    t: number;
    phase: "out" | "hold" | "in";
    x: number;
    z: number;
    yaw: number;
    name: string;
    walkX: number;
    walkZ: number;
  },
  grottoBack: null as null | { x: number; z: number },
  grottoPop: 0,
  /** Run 155 GROTTO: which secret hole he dropped through (-1 none), the fall-in flag, and the cave's Reviver. */
  grottoIdx: -1,
  grottoFall: 0,
  reviver: null as null | { x: number; y: number; z: number },
  springPop: 0,
  /** NUM-148: the teleport pad spring now out and wobbling (id = waystone id, t = seconds since launch). */
  tpSpring: null as null | { id: string; t: number },
  /** NUM-148: true while the teleport pad launch is still rising, so letting go of jump does not cut the rise. */
  padRise: false,
  /** NUM-148: set when a teleport pad launched a hero who has no kite; his landing then does no fall damage. */
  padSafeLand: false,
  cling: 0,
  glance: 0,
  streak: 0,
  eventKind: "" as string,
  eventT: 0,
};

export const FANG_LOCKER_NPCS = ["oak4", "oak6", "oak1"];
export function dayFromHour(hour: number) {
  return (((hour - 6) % 24) + 24) % 24 / 24;
}

export const MORNING_8 = dayFromHour(8);

export function gameClock(day = live.day) {
  const t = (day * 24 + 6) % 24;
  const h = Math.floor(t);
  const m = Math.floor((t - h) * 60);
  return { h, m, t };
}

/** 0 = full day, 1 = full night. Dusk ~4:45pm–9:00pm, dawn ~5:10am–7:40am. */
export function duskAmt(hr?: number) {
  const t = hr ?? gameClock().t;
  const sm = (a: number, b: number, x: number) => {
    const u = Math.max(0, Math.min(1, (x - a) / Math.max(0.001, b - a)));
    return u * u * (3 - 2 * u);
  };
  if (t >= 21 || t < 5.15) return 1;
  if (t >= 16.75 && t < 21) return sm(16.75, 21, t);
  if (t >= 5.15 && t < 7.65) return 1 - sm(5.15, 7.65, t);
  return 0;
}

export function formatClock(day = live.day) {
  const { h, m } = gameClock(day);
  const ap = h >= 12 ? "PM" : "AM";
  const hh = ((h + 11) % 12) + 1;
  return `${hh}:${String(m).padStart(2, "0")} ${ap}`;
}

export function formatHour(hour: number) {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const m = Math.round((hour - Math.floor(hour)) * 60) % 60;
  const ap = h >= 12 ? "PM" : "AM";
  const hh = ((h + 11) % 12) + 1;
  return `${hh}:${String(m).padStart(2, "0")} ${ap}`;
}

export function parsePartySize(text: string) {
  const t = text.trim().toLowerCase();
  const n = t.match(/\d+/);
  if (n) return Math.max(1, Math.min(6, Number(n[0])));
  if (/every(one|body)|whole town|all of (them|us|oakstead)/.test(t)) return 6;
  const words: [string, number][] = [
    ["six", 6],
    ["five", 5],
    ["four", 4],
    ["three", 3],
    ["two", 2],
    ["one", 1],
    ["just me", 1],
    ["myself", 1],
    ["alone", 1],
  ];
  for (const [w, v] of words) {
    if (t.includes(w)) return v;
  }
  return 2;
}

export function parseDinnerInvite(text: string) {
  const t = text.trim().toLowerCase();
  const dinner =
    /dinner|supper|pell|restaurant|eatery|steak|eat(ing)? out|meet( me)? (at|for)|come (eat|to pell|to dinner)/.test(t);
  const all = /every(one|body)|whole town|all of (them|us|oakstead)|the whole village/.test(t);
  if (!dinner && !all) return null;
  let hour = 18.5;
  const m = t.match(/(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?/);
  if (m) {
    let h = Number(m[1]);
    const min = m[2] ? Number(m[2]) : /:30|half/.test(t) ? 30 : 0;
    const ap = (m[3] ?? "").replace(/\./g, "");
    if (ap.startsWith("p") && h < 12) h += 12;
    if (ap.startsWith("a") && h === 12) h = 0;
    if (!ap && h > 0 && h < 7) h += 12;
    hour = ((h % 24) + 24) % 24 + min / 60;
  }
  return { hour, all };
}

export function afterMeal() {
  live.fedBoost = 1;
  live.fedUntil = live.dayCycle + 1;
}

export function ashPays(): boolean {
  return Boolean(live.dine?.guests.includes("ash"));
}

export function blankDine(partial: Partial<NonNullable<typeof live.dine>> = {}): NonNullable<typeof live.dine> {
  const guests = [...(partial.guests ?? [])];
  if (live.dinner && !live.dinner.left && live.dinner.who === "ash" && !guests.includes("ash")) {
    guests.push("ash");
    live.dinner.arrived = true;
  }
  return {
    phase: "host",
    party: 1,
    t: 0,
    drink: null,
    food: null,
    side: null,
    hostX: live.x,
    hostZ: live.z,
    table: 0,
    guest: null,
    bill: 0,
    eatU: 0,
    bites: 0,
    healed: false,
    okT: 0,
    chatI: 0,
    chatWho: null,
    chatLine: "",
    chatWait: false,
    chatT: 0,
    laughT: 0,
    checkT: 0,
    askedCheck: false,
    ...partial,
    guests,
  };
}
