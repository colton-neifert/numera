import type { HeroLookPick } from "../looks";
import { BOY_LOOK, HAIR_STYLES, type HeroLookPick } from "../looks";

/**
 * NUM-45 Online Multiplayer: pure protocol, room code, friends-only room registry,
 * chat sanitization, proximity voice gain math, and remote hero interpolation.
 * Zero DOM/Three dependencies so both server (/api/online) and Node tests import it directly.
 */

export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LEN = 6;
export const MAX_ROOM_PEERS = 6;
export const PEER_TTL_MS = 10_000;
export const ROOM_IDLE_TTL_MS = 5 * 60_000;
export const CHAT_BUBBLE_MS = 10_000;
export const MAX_CHAT_LEN = 120;
export const MAX_NAME_LEN = 18;
export const MAX_CHAT_HISTORY = 40;
export const MAX_SIGNAL_QUEUE = 120;

export const VOICE_NEAR_DIST = 4;
export const VOICE_MAX_DIST = 28;

export type OnlineVoiceSignalKind = "offer" | "answer" | "ice";

export interface OnlineVoiceSignal {
  id?: number;
  from: string;
  to: string;
  kind: OnlineVoiceSignalKind;
  payload: unknown;
}

export interface OnlineHeroState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  speed: number;
  grounded: boolean;
  vy: number;
  sprinting: boolean;
  rolling: boolean;
  swim: boolean;
  guard: boolean;
  swinging: boolean;
  swingU: number;
  swingKind: number;
  mounted: boolean;
  rideKind: "" | "horse" | "bike";
  holding: string;
  roomKey: string;
  look: HeroLookPick;
  outfit: string;
  hasSword: boolean;
  hasShield: boolean;
  micOn: boolean;
  /** NUM-45: the owner's own hero age (from their saved quests) so remote players show the right build/hair. */
  age: "young" | "teen";
}

export interface OnlinePeerSnapshot {
  id: string;
  name: string;
  state: OnlineHeroState;
  updatedAt: number;
}

export interface OnlineChatMessage {
  id: number;
  fromId: string;
  fromName: string;
  text: string;
  sentAt: number;
}

export interface OnlineSyncResponse {
  ok: true;
  code: string;
  serverTime: number;
  peers: OnlinePeerSnapshot[];
  chats: OnlineChatMessage[];
  signals: OnlineVoiceSignal[];
  chatCursor: number;
  signalCursor: number;
}

export interface OnlineErrorResponse {
  ok: false;
  error: string;
}

export type OnlineApiResponse = OnlineSyncResponse | OnlineErrorResponse | { ok: true };

export function normalizeRoomCode(raw: string): string {
  return String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, ROOM_CODE_LEN);
}

export function isValidRoomCode(code: string): boolean {
  if (code.length !== ROOM_CODE_LEN) return false;
  for (let i = 0; i < code.length; i++) {
    if (!ROOM_CODE_ALPHABET.includes(code[i]!)) return false;
  }
  return true;
}

export function generateRoomCode(randBytes?: (n: number) => Uint8Array): string {
  let bytes: Uint8Array;
  if (randBytes) {
    bytes = randBytes(ROOM_CODE_LEN);
  } else if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    bytes = new Uint8Array(ROOM_CODE_LEN);
    crypto.getRandomValues(bytes);
  } else {
    bytes = new Uint8Array(ROOM_CODE_LEN);
    for (let i = 0; i < ROOM_CODE_LEN; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = "";
  for (let i = 0; i < ROOM_CODE_LEN; i++) {
    out += ROOM_CODE_ALPHABET[bytes[i]! % ROOM_CODE_ALPHABET.length];
  }
  return out;
}

export function normalizeUsername(raw: unknown): string {
  const cleaned = String(raw ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NAME_LEN);
  return cleaned || "Hero";
}

export function sanitizeChatText(raw: unknown): string {
  return String(raw ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_CHAT_LEN);
}

function finiteNum(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function sanitizeHeroState(raw: Partial<OnlineHeroState> | null | undefined): OnlineHeroState {
  const baseLook = BOY_LOOK;
  const rawLook = raw?.look && typeof raw.look === "object" ? raw.look : baseLook;
  const look: HeroLookPick = {
    ...baseLook,
    ...rawLook,
    legH: Math.max(0.9, Math.min(1.1, finiteNum((rawLook as Partial<HeroLookPick>).legH, 1))),
  };
  // Older peers may still send the removed girl hero; render every remote player as the boy hero.
  if ((raw as { gender?: unknown } | null | undefined)?.gender === "girl") {
    look.lashes = BOY_LOOK.lashes;
    look.nose = BOY_LOOK.nose;
    look.blush = BOY_LOOK.blush;
    look.blushAmt = BOY_LOOK.blushAmt;
  }
  if (!HAIR_STYLES.some((h) => h.id === look.hairStyle)) look.hairStyle = BOY_LOOK.hairStyle;
  const rideKind = raw?.rideKind === "horse" || raw?.rideKind === "bike" ? raw.rideKind : "";
  return {
    x: finiteNum(raw?.x, 0),
    y: finiteNum(raw?.y, 2),
    z: finiteNum(raw?.z, 12),
    yaw: finiteNum(raw?.yaw, 0),
    vx: finiteNum(raw?.vx, 0),
    vz: finiteNum(raw?.vz, 0),
    speed: Math.max(0, Math.min(30, finiteNum(raw?.speed, 0))),
    grounded: raw?.grounded !== false,
    vy: Math.max(-40, Math.min(40, finiteNum(raw?.vy, 0))),
    sprinting: Boolean(raw?.sprinting),
    rolling: Boolean(raw?.rolling),
    swim: Boolean(raw?.swim),
    guard: Boolean(raw?.guard),
    swinging: Boolean(raw?.swinging),
    swingU: Math.max(0, Math.min(1, finiteNum(raw?.swingU, 0))),
    swingKind: Math.max(0, Math.min(3, Math.floor(finiteNum(raw?.swingKind, 0)))),
    mounted: Boolean(raw?.mounted),
    rideKind,
    holding: typeof raw?.holding === "string" ? raw.holding.slice(0, 24) : "sword",
    roomKey: typeof raw?.roomKey === "string" ? raw.roomKey.slice(0, 64) : "meadow||surface",
    look,
    outfit: typeof raw?.outfit === "string" ? raw.outfit.slice(0, 32) : "",
    hasSword: raw?.hasSword !== false,
    hasShield: Boolean(raw?.hasShield),
    age: raw?.age === "teen" ? "teen" : "young",
    micOn: Boolean(raw?.micOn),
  };
}

/**
 * Smooth proximity voice gain in [0, 1].
 * Voice is only audible when BOTH localMicOn and remoteMicOn are true, and neither is muted.
 */
export function proximityVoiceGain(
  dist: number,
  opts: {
    localMicOn: boolean;
    remoteMicOn: boolean;
    muted: boolean;
    sameRoom: boolean;
    nearDist?: number;
    maxDist?: number;
  },
): number {
  // NUM-164: hearing a friend only needs the friend's mic on; your own mic can stay off while you listen.
  void opts.localMicOn;
  if (!opts.remoteMicOn || opts.muted || !opts.sameRoom) return 0;
  if (!Number.isFinite(dist) || dist < 0) return 0;
  const near = opts.nearDist ?? VOICE_NEAR_DIST;
  const max = opts.maxDist ?? VOICE_MAX_DIST;
  if (dist <= near) return 1;
  if (dist >= max) return 0;
  const u = (dist - near) / Math.max(0.001, max - near);
  // Smooth quadratic falloff so nearby voices stay clear and distant voices fade naturally.
  return (1 - u) * (1 - u);
}

/** Shortest signed angle delta in [-PI, PI]. */
export function angleDelta(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function lerpAngle(from: number, to: number, alpha: number): number {
  return from + angleDelta(from, to) * alpha;
}

export interface RemoteSmoothPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  walkPhase: number;
  dashW: number;
  roomKey: string;
}

export function stepRemoteSmooth(
  cur: RemoteSmoothPose | null,
  target: OnlineHeroState,
  dt: number,
): RemoteSmoothPose {
  const safeDt = Math.max(0, Math.min(0.1, dt));
  const teleported =
    !cur ||
    cur.roomKey !== target.roomKey ||
    Math.hypot(target.x - cur.x, target.z - cur.z) > 12 ||
    Math.abs(target.y - cur.y) > 8;

  if (teleported) {
    return {
      x: target.x,
      y: target.y,
      z: target.z,
      yaw: target.yaw,
      walkPhase: 0,
      dashW: target.sprinting ? 1 : 0,
      roomKey: target.roomKey,
    };
  }

  const k = 1 - Math.exp(-14 * safeDt);
  const nx = cur.x + (target.x - cur.x) * k;
  const ny = cur.y + (target.y - cur.y) * k;
  const nz = cur.z + (target.z - cur.z) * k;
  const nyaw = lerpAngle(cur.yaw, target.yaw, 1 - Math.exp(-16 * safeDt));
  const moveSpeed = Math.max(target.speed, Math.hypot(nx - cur.x, nz - cur.z) / Math.max(0.008, safeDt));
  const walking = target.grounded && !target.swim && !target.rolling && !target.mounted && moveSpeed > 0.35;
  const cadence = walking ? 4.8 + Math.min(6.5, moveSpeed * 0.95) : 0;
  const walkPhase = walking ? (cur.walkPhase + cadence * safeDt) % (Math.PI * 2) : cur.walkPhase;
  const dashTarget = walking && target.sprinting ? 1 : 0;
  const dashW = cur.dashW + (dashTarget - cur.dashW) * Math.min(1, safeDt * 7);

  return {
    x: nx,
    y: ny,
    z: nz,
    yaw: nyaw,
    walkPhase,
    dashW,
    roomKey: target.roomKey,
  };
}

export function formatRoomAreaLabel(roomKey: string): string {
  const [worldId, house] = String(roomKey || "meadow||surface").split("|");
  if (house) return "Inside a building";
  if (worldId === "meadow") return "Meadow";
  if (worldId === "woods") return "Dark Woods";
  if (worldId === "keep") return "Castle";
  if (worldId === "shore") return "Shore";
  return worldId || "Numeria";
}

interface StoredPeer {
  id: string;
  name: string;
  state: OnlineHeroState;
  lastSeen: number;
}

interface StoredRoom {
  code: string;
  createdAt: number;
  lastActiveAt: number;
  peers: Map<string, StoredPeer>;
  chats: OnlineChatMessage[];
  nextChatId: number;
  signals: (OnlineVoiceSignal & { id: number; at: number })[];
  nextSignalId: number;
}

/**
 * Friends-only private room registry.
 * Rooms are NEVER listed publicly; you can only create a new private room or join by exact invite code.
 */
export class OnlineRoomRegistry {
  private readonly rooms = new Map<string, StoredRoom>();

  get roomCount(): number {
    return this.rooms.size;
  }

  prune(now = Date.now()): void {
    for (const [code, room] of this.rooms) {
      for (const [pid, peer] of room.peers) {
        if (now - peer.lastSeen > PEER_TTL_MS) {
          room.peers.delete(pid);
        }
      }
      // Drop old signals (> 20s)
      if (room.signals.length > 0) {
        room.signals = room.signals.filter((s) => now - s.at <= 20_000);
      }
      if (room.peers.size === 0 && now - room.lastActiveAt > ROOM_IDLE_TTL_MS) {
        this.rooms.delete(code);
      }
    }
  }

  createRoom(
    peerId: string,
    name: string,
    state: Partial<OnlineHeroState> | undefined,
    now = Date.now(),
  ): OnlineSyncResponse | OnlineErrorResponse {
    this.prune(now);
    const pid = String(peerId || "").trim().slice(0, 48);
    if (!pid) return { ok: false, error: "Missing player id" };

    let code = "";
    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = generateRoomCode();
      if (!this.rooms.has(candidate)) {
        code = candidate;
        break;
      }
    }
    if (!code) return { ok: false, error: "Could not allocate room code" };

    const cleanName = normalizeUsername(name);
    const cleanState = sanitizeHeroState(state);
    const room: StoredRoom = {
      code,
      createdAt: now,
      lastActiveAt: now,
      peers: new Map([[pid, { id: pid, name: cleanName, state: cleanState, lastSeen: now }]]),
      chats: [],
      nextChatId: 1,
      signals: [],
      nextSignalId: 1,
    };
    this.rooms.set(code, room);
    return {
      ok: true,
      code,
      serverTime: now,
      peers: [],
      chats: [],
      signals: [],
      chatCursor: 0,
      signalCursor: 0,
    };
  }

  joinRoom(
    rawCode: string,
    peerId: string,
    name: string,
    state: Partial<OnlineHeroState> | undefined,
    now = Date.now(),
  ): OnlineSyncResponse | OnlineErrorResponse {
    this.prune(now);
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) return { ok: false, error: "Please enter a 6-letter room code" };
    const pid = String(peerId || "").trim().slice(0, 48);
    if (!pid) return { ok: false, error: "Missing player id" };

    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: "Room not found — check the code with your friend" };
    if (!room.peers.has(pid) && room.peers.size >= MAX_ROOM_PEERS) {
      return { ok: false, error: "Room is full" };
    }

    const cleanName = normalizeUsername(name);
    const cleanState = sanitizeHeroState(state);
    room.peers.set(pid, { id: pid, name: cleanName, state: cleanState, lastSeen: now });
    room.lastActiveAt = now;

    const latestChatId = room.chats.length > 0 ? room.chats[room.chats.length - 1]!.id : 0;
    const latestSigId = room.signals.length > 0 ? room.signals[room.signals.length - 1]!.id : 0;
    return {
      ok: true,
      code,
      serverTime: now,
      peers: this.otherPeers(room, pid),
      chats: [],
      signals: [],
      chatCursor: latestChatId,
      signalCursor: latestSigId,
    };
  }

  syncPeer(
    rawCode: string,
    peerId: string,
    opts: {
      name?: string;
      state?: Partial<OnlineHeroState>;
      chatText?: string;
      signals?: OnlineVoiceSignal[];
      chatCursor?: number;
      signalCursor?: number;
    },
    now = Date.now(),
  ): OnlineSyncResponse | OnlineErrorResponse {
    this.prune(now);
    const code = normalizeRoomCode(rawCode);
    const pid = String(peerId || "").trim().slice(0, 48);
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: "Room closed" };

    const existing = room.peers.get(pid);
    if (!existing && room.peers.size >= MAX_ROOM_PEERS) {
      return { ok: false, error: "Room is full" };
    }

    const cleanName = opts.name !== undefined ? normalizeUsername(opts.name) : existing?.name ?? "Hero";
    const cleanState = opts.state ? sanitizeHeroState(opts.state) : existing?.state ?? sanitizeHeroState(null);
    room.peers.set(pid, { id: pid, name: cleanName, state: cleanState, lastSeen: now });
    room.lastActiveAt = now;

    if (opts.chatText) {
      const text = sanitizeChatText(opts.chatText);
      if (text) {
        room.chats.push({
          id: room.nextChatId++,
          fromId: pid,
          fromName: cleanName,
          text,
          sentAt: now,
        });
        if (room.chats.length > MAX_CHAT_HISTORY) {
          room.chats.splice(0, room.chats.length - MAX_CHAT_HISTORY);
        }
      }
    }

    if (Array.isArray(opts.signals) && opts.signals.length > 0) {
      for (const s of opts.signals.slice(0, 12)) {
        if (!s || typeof s.to !== "string" || (s.kind !== "offer" && s.kind !== "answer" && s.kind !== "ice")) {
          continue;
        }
        room.signals.push({
          id: room.nextSignalId++,
          from: pid,
          to: s.to.slice(0, 48),
          kind: s.kind,
          payload: s.payload,
          at: now,
        });
      }
      if (room.signals.length > MAX_SIGNAL_QUEUE) {
        room.signals.splice(0, room.signals.length - MAX_SIGNAL_QUEUE);
      }
    }

    const chatCursor = typeof opts.chatCursor === "number" && Number.isFinite(opts.chatCursor) ? opts.chatCursor : 0;
    const signalCursor =
      typeof opts.signalCursor === "number" && Number.isFinite(opts.signalCursor) ? opts.signalCursor : 0;

    const newChats = room.chats.filter((c) => c.id > chatCursor);
    const newSignals = room.signals
      .filter((s) => s.id > signalCursor && s.to === pid)
      .map(({ id, from, to, kind, payload }) => ({ id, from, to, kind, payload }));

    const nextChatCursor = room.chats.length > 0 ? room.chats[room.chats.length - 1]!.id : chatCursor;
    const nextSignalCursor = room.signals.length > 0 ? room.signals[room.signals.length - 1]!.id : signalCursor;

    return {
      ok: true,
      code,
      serverTime: now,
      peers: this.otherPeers(room, pid),
      chats: newChats,
      signals: newSignals,
      chatCursor: nextChatCursor,
      signalCursor: nextSignalCursor,
    };
  }

  leaveRoom(rawCode: string, peerId: string): { ok: true } {
    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    if (room) {
      room.peers.delete(String(peerId || "").trim());
      if (room.peers.size === 0) {
        this.rooms.delete(code);
      }
    }
    return { ok: true };
  }

  private otherPeers(room: StoredRoom, selfId: string): OnlinePeerSnapshot[] {
    const out: OnlinePeerSnapshot[] = [];
    for (const peer of room.peers.values()) {
      if (peer.id === selfId) continue;
      out.push({
        id: peer.id,
        name: peer.name,
        state: peer.state,
        updatedAt: peer.lastSeen,
      });
    }
    return out;
  }
}
