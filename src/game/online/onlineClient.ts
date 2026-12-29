import { live } from "../world3d/live";
import { useGame } from "../store";
import { heroAgeOf } from "../timeSkip";
import { heroWearShown } from "../freshStart";
import {
  CHAT_BUBBLE_MS,
  normalizeRoomCode,
  normalizeUsername,
  proximityVoiceGain,
  sanitizeChatText,
  type OnlineChatMessage,
  type OnlineHeroState,
  type OnlinePeerSnapshot,
  type OnlineSyncResponse,
  type OnlineVoiceSignal,
} from "./onlineRules";

const NAME_STORAGE_KEY = "numeria-online-name";
const PEER_SESSION_KEY = "numeria-online-peer-id";
const SYNC_INTERVAL_MS = 80;
const VOICE_GAIN_INTERVAL_MS = 100;

export interface ActiveChatBubble {
  id: number;
  fromId: string;
  fromName: string;
  text: string;
  expiresAt: number;
}

export interface OnlineVoicePeerStatus {
  peerId: string;
  connectionState: RTCPeerConnectionState;
  audibleGain: number;
}

export interface OnlineClientState {
  status: "disconnected" | "connecting" | "connected";
  code: string;
  selfId: string;
  username: string;
  error: string | null;
  worldId: string;
  peers: OnlinePeerSnapshot[];
  /** Latest active 10-second bubble per player id (includes selfId). */
  bubbles: Record<string, ActiveChatBubble>;
  /** Recent chat log (last 20 messages) for the drawer if needed. */
  recentChats: OnlineChatMessage[];
  /** Local microphone enabled (user clicked Mic On). */
  micOn: boolean;
  micError: string | null;
  /** Mute all remote voice audio. */
  muteAll: boolean;
  /** Per-peer muted ids. */
  mutedPeers: Record<string, boolean>;
  /** Live proximity voice connection status per peer. */
  voiceStatus: Record<string, OnlineVoicePeerStatus>;
  /** Modal / chat bar open flags so HUD and Settings can share state. */
  modalOpen: boolean;
  chatOpen: boolean;
  /** Pre-filled invite code from ?room=XXXXXX URL query. */
  inviteCodeFromUrl: string;
}

function loadPeerId(): string {
  if (typeof window === "undefined") return "srv-peer";
  try {
    const existing = window.sessionStorage.getItem(PEER_SESSION_KEY);
    if (existing && existing.length >= 6) return existing;
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replace(/-/g, "").slice(0, 16)
        : "p" + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    window.sessionStorage.setItem(PEER_SESSION_KEY, id);
    return id;
  } catch {
    return "p" + Math.random().toString(36).slice(2, 12);
  }
}

function loadSavedUsername(): string {
  if (typeof window === "undefined") return "Hero";
  try {
    const saved = window.localStorage.getItem(NAME_STORAGE_KEY);
    if (saved) return normalizeUsername(saved);
  } catch {
    /* ignore */
  }
  return "Hero";
}

function readInviteCodeFromUrl(): string {
  if (typeof window === "undefined") return "";
  try {
    const p = new URLSearchParams(window.location.search);
    const raw = p.get("room") ?? "";
    return normalizeRoomCode(raw);
  } catch {
    return "";
  }
}

const initialInvite = readInviteCodeFromUrl();

export const onlineState: OnlineClientState = {
  status: "disconnected",
  code: "",
  selfId: loadPeerId(),
  username: loadSavedUsername(),
  error: null,
  worldId: "meadow",
  peers: [],
  bubbles: {},
  recentChats: [],
  micOn: false,
  micError: null,
  muteAll: false,
  mutedPeers: {},
  voiceStatus: {},
  modalOpen: Boolean(initialInvite),
  chatOpen: false,
  inviteCodeFromUrl: initialInvite,
};

type Listener = () => void;
const listeners = new Set<Listener>();
let revision = 0;

export function notifyOnline(): void {
  revision++;
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      /* ignore */
    }
  }
}

export function subscribeOnline(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getOnlineRevision(): number {
  return revision;
}

export function setOnlineWorldId(worldId: string): void {
  onlineState.worldId = worldId || "meadow";
}

export function setOnlineUsername(raw: string): void {
  const clean = normalizeUsername(raw);
  onlineState.username = clean;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(NAME_STORAGE_KEY, clean);
    } catch {
      /* ignore */
    }
  }
  notifyOnline();
}

export function setOnlineModalOpen(open: boolean): void {
  if (onlineState.modalOpen === open) return;
  onlineState.modalOpen = open;
  if (open) onlineState.error = null;
  notifyOnline();
}

export function setOnlineChatOpen(open: boolean): void {
  if (onlineState.chatOpen === open) return;
  onlineState.chatOpen = open;
  notifyOnline();
}

export function currentLocalRoomKey(): string {
  return `${onlineState.worldId || "meadow"}|${live.house ?? ""}|${live.realm || "surface"}`;
}

export function sampleLocalHeroState(): OnlineHeroState {
  const g = useGame.getState();
  return {
    x: live.x,
    y: live.y,
    z: live.z,
    yaw: live.yaw,
    vx: live.vx,
    vz: 0,
    speed: live.groundSpeed || live.speed || 0,
    grounded: live.grounded,
    vy: live.airVy || 0,
    sprinting: Boolean(live.sprintBoost || live.sprinting),
    rolling: Boolean(live.rolling),
    swim: Boolean(live.swim),
    guard: Boolean(live.shieldUp),
    swinging: Boolean(live.swinging),
    swingU: live.swingU || 0,
    swingKind: live.swingKind || 0,
    mounted: Boolean(live.mounted),
    rideKind: live.rideKind || "",
    holding: live.holding || "sword",
    roomKey: currentLocalRoomKey(),
    gender: g.heroGender === "girl" ? "girl" : "boy",
    look: g.heroLook,
    outfit: g.heroOutfit || g.wearSuit || "",
    hasSword: Boolean(g.hasSword),
    hasShield: Boolean(g.hasShield),
    micOn: onlineState.micOn,
    age: heroAgeOf(heroWearShown(g, false).quests),
  };
}

// ---- Network & Voice internal runtime ----
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let voiceTimer: ReturnType<typeof setInterval> | null = null;
let bubbleTimer: ReturnType<typeof setInterval> | null = null;
let syncInFlight = false;
let chatCursor = 0;
let signalCursor = 0;
let pendingChatQueue: string[] = [];
let pendingSignals: OnlineVoiceSignal[] = [];
let localChatSeq = -1;

// WebRTC proximity voice state
let localMicStream: MediaStream | null = null;
let voiceAudioCtx: AudioContext | null = null;

interface VoiceSlot {
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingIce: RTCIceCandidateInit[];
  audioEl: HTMLAudioElement | null;
  gainNode: GainNode | null;
  sourceNode: MediaStreamAudioSourceNode | null;
  remoteStream: MediaStream | null;
  viaWebAudio?: boolean;
}

const voiceSlots = new Map<string, VoiceSlot>();

const ICE_SERVERS: RTCIceServer[] = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] },
];

function ensureAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!voiceAudioCtx) {
    try {
      voiceAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (voiceAudioCtx.state === "suspended") {
    voiceAudioCtx.resume().catch(() => {});
  }
  return voiceAudioCtx;
}

function queueSignal(to: string, kind: OnlineVoiceSignal["kind"], payload: unknown): void {
  pendingSignals.push({ from: onlineState.selfId, to, kind, payload });
}

function closeVoiceSlot(peerId: string): void {
  const slot = voiceSlots.get(peerId);
  if (!slot) return;
  voiceSlots.delete(peerId);
  try {
    slot.pc.onicecandidate = null;
    slot.pc.ontrack = null;
    slot.pc.onnegotiationneeded = null;
    slot.pc.onconnectionstatechange = null;
    slot.pc.close();
  } catch {
    /* ignore */
  }
  try {
    slot.sourceNode?.disconnect();
    slot.gainNode?.disconnect();
  } catch {
    /* ignore */
  }
  if (slot.audioEl) {
    try {
      slot.audioEl.pause();
      slot.audioEl.srcObject = null;
      slot.audioEl.remove();
    } catch {
      /* ignore */
    }
  }
  delete onlineState.voiceStatus[peerId];
}

function closeAllVoiceSlots(): void {
  for (const pid of Array.from(voiceSlots.keys())) {
    closeVoiceSlot(pid);
  }
}

function attachRemoteStream(peerId: string, slot: VoiceSlot, stream: MediaStream): void {
  slot.remoteStream = stream;
  // iPad Safari requires an HTMLAudioElement with playsInline for WebRTC remote audio to decode;
  // we also route through Web Audio GainNode when available, falling back to audioEl.volume.
  if (!slot.audioEl && typeof document !== "undefined") {
    const el = document.createElement("audio");
    el.autoplay = true;
    el.setAttribute("playsinline", "true");
    el.muted = false;
    el.volume = 0;
    el.style.display = "none";
    document.body.appendChild(el);
    slot.audioEl = el;
  }
  if (slot.audioEl) {
    slot.audioEl.srcObject = stream;
    slot.audioEl.play().catch(() => {});
  }
  const ctx = ensureAudioContext();
  if (ctx && !slot.gainNode) {
    try {
      const src = ctx.createMediaStreamSource(stream);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(gain);
      gain.connect(ctx.destination);
      slot.sourceNode = src;
      slot.gainNode = gain;
      // Mute direct element playback when Web Audio GainNode owns output so we don't double-play.
      if (slot.audioEl) slot.audioEl.muted = true;
      slot.viaWebAudio = true;
    } catch {
      // Fallback: control slot.audioEl.volume directly in updateVoiceGains
    }
  }
  updateVoiceGains();
}

function ensureVoiceSlot(peerId: string): VoiceSlot | null {
  if (typeof RTCPeerConnection === "undefined") return null;
  const existing = voiceSlots.get(peerId);
  if (existing) return existing;

  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  const slot: VoiceSlot = {
    pc,
    makingOffer: false,
    ignoreOffer: false,
    pendingIce: [],
    audioEl: null,
    gainNode: null,
    sourceNode: null,
    remoteStream: null,
  };
  voiceSlots.set(peerId, slot);
  onlineState.voiceStatus[peerId] = {
    peerId,
    connectionState: pc.connectionState,
    audibleGain: 0,
  };

  if (localMicStream) {
    for (const track of localMicStream.getAudioTracks()) {
      pc.addTrack(track, localMicStream);
    }
  } else {
    // Listening only: still negotiate a receive line so the friend's voice arrives.
    try {
      pc.addTransceiver("audio", { direction: "recvonly" });
    } catch {
      /* ignore */
    }
  }

  pc.onicecandidate = (ev) => {
    if (ev.candidate) {
      queueSignal(peerId, "ice", ev.candidate.toJSON());
    }
  };

  pc.onconnectionstatechange = () => {
    onlineState.voiceStatus[peerId] = {
      peerId,
      connectionState: pc.connectionState,
      audibleGain: onlineState.voiceStatus[peerId]?.audibleGain ?? 0,
    };
    if (pc.connectionState === "failed" || pc.connectionState === "closed") {
      closeVoiceSlot(peerId);
    }
    notifyOnline();
  };

  pc.ontrack = (ev) => {
    const stream = ev.streams[0] ?? new MediaStream([ev.track]);
    attachRemoteStream(peerId, slot, stream);
  };

  pc.onnegotiationneeded = async () => {
    if (onlineState.status !== "connected") return;
    try {
      slot.makingOffer = true;
      await pc.setLocalDescription();
      if (pc.localDescription) {
        queueSignal(peerId, "offer", pc.localDescription.toJSON());
      }
    } catch {
      /* ignore */
    } finally {
      slot.makingOffer = false;
    }
  };

  return slot;
}

async function handleVoiceSignal(sig: OnlineVoiceSignal): Promise<void> {
  if (typeof RTCPeerConnection === "undefined") return;
  const peerId = sig.from;
  if (!peerId || peerId === onlineState.selfId) return;
  const slot = ensureVoiceSlot(peerId);
  if (!slot) return;
  const pc = slot.pc;
  const polite = onlineState.selfId < peerId;

  try {
    if (sig.kind === "offer" || sig.kind === "answer") {
      const desc = sig.payload as RTCSessionDescriptionInit;
      const offerCollision =
        sig.kind === "offer" && (slot.makingOffer || pc.signalingState !== "stable");
      slot.ignoreOffer = !polite && offerCollision;
      if (slot.ignoreOffer) return;

      await pc.setRemoteDescription(desc);
      for (const c of slot.pendingIce) {
        try {
          await pc.addIceCandidate(c);
        } catch {
          /* ignore */
        }
      }
      slot.pendingIce = [];

      if (sig.kind === "offer") {
        await pc.setLocalDescription();
        if (pc.localDescription) {
          queueSignal(peerId, "answer", pc.localDescription.toJSON());
        }
      }
    } else if (sig.kind === "ice") {
      const cand = sig.payload as RTCIceCandidateInit;
      if (pc.remoteDescription) {
        try {
          await pc.addIceCandidate(cand);
        } catch {
          if (!slot.ignoreOffer) {
            /* ignore transient ICE mismatch */
          }
        }
      } else {
        slot.pendingIce.push(cand);
      }
    }
  } catch {
    /* ignore malformed signal */
  }
}

function reconcileVoiceConnections(): void {
  const activeIds = new Set(onlineState.peers.map((p) => p.id));
  for (const pid of Array.from(voiceSlots.keys())) {
    if (!activeIds.has(pid)) closeVoiceSlot(pid);
  }
  // NUM-164: a player with their own mic off can still hear a friend whose mic is on (listening needs no mic).
  for (const peer of onlineState.peers) {
    if (peer.state.micOn) {
      ensureVoiceSlot(peer.id);
    } else if (voiceSlots.has(peer.id)) {
      closeVoiceSlot(peer.id);
    }
  }
}

export function updateVoiceGains(): void {
  const myRoom = currentLocalRoomKey();
  for (const peer of onlineState.peers) {
    const dx = peer.state.x - live.x;
    const dy = peer.state.y - live.y;
    const dz = peer.state.z - live.z;
    const dist = Math.hypot(dx, dy, dz);
    const muted = onlineState.muteAll || Boolean(onlineState.mutedPeers[peer.id]);
    const gain = proximityVoiceGain(dist, {
      localMicOn: onlineState.micOn,
      remoteMicOn: peer.state.micOn,
      muted,
      sameRoom: peer.state.roomKey === myRoom,
    });
    const slot = voiceSlots.get(peer.id);
    if (slot) {
      if (slot.gainNode && voiceAudioCtx && voiceAudioCtx.state === "running") {
        slot.gainNode.gain.setTargetAtTime(gain, voiceAudioCtx.currentTime, 0.05);
        if (slot.audioEl) slot.audioEl.muted = true;
      } else if (slot.audioEl) {
        // iPhone Safari can leave the AudioContext suspended outside a tap: play through the element instead.
        if (voiceAudioCtx && voiceAudioCtx.state !== "running") void voiceAudioCtx.resume().catch(() => {});
        slot.audioEl.muted = gain <= 0.001;
        slot.audioEl.muted = gain <= 0.001;
        slot.audioEl.volume = Math.max(0, Math.min(1, gain));
      }
      const st = onlineState.voiceStatus[peer.id];
      if (st) st.audibleGain = gain;
    }
  }
}

export async function setOnlineMicEnabled(on: boolean): Promise<boolean> {
  onlineState.micError = null;
  if (!on) {
    onlineState.micOn = false;
    if (localMicStream) {
      for (const t of localMicStream.getTracks()) t.stop();
      localMicStream = null;
    }
    closeAllVoiceSlots();
    notifyOnline();
    return true;
  }

  ensureAudioContext();
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    onlineState.micError = "Microphone is not available on this browser.";
    onlineState.micOn = false;
    notifyOnline();
    return false;
  }

  try {
    localMicStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    onlineState.micOn = true;
    // Slots opened while listening only: add our mic so the friend hears us too.
    for (const slot of voiceSlots.values()) {
      const transceivers = slot.pc.getTransceivers();
      for (const track of localMicStream.getAudioTracks()) {
        const tr = transceivers.find((t) => t.receiver.track?.kind === "audio" || !t.sender.track);
        const sender = tr?.sender;
        if (tr && sender) {
          // A listening-only line must become sendrecv, or the mic track is never sent.
          try {
            if (tr.direction === "recvonly") tr.direction = "sendrecv";
          } catch {
            /* ignore */
          }
          void sender.replaceTrack(track).catch(() => {});
        }
        else slot.pc.addTrack(track, localMicStream);
      }
    }
    reconcileVoiceConnections();
    notifyOnline();
    return true;
  } catch (err) {
    onlineState.micOn = false;
    onlineState.micError =
      err instanceof Error && err.name === "NotAllowedError"
        ? "Microphone permission was blocked."
        : "Could not start microphone.";
    notifyOnline();
    return false;
  }
}

export function toggleMutePeer(peerId: string): void {
  onlineState.mutedPeers[peerId] = !onlineState.mutedPeers[peerId];
  updateVoiceGains();
  notifyOnline();
}

export function toggleMuteAll(): void {
  onlineState.muteAll = !onlineState.muteAll;
  updateVoiceGains();
  notifyOnline();
}

function pruneExpiredBubbles(): void {
  const now = Date.now();
  let changed = false;
  for (const [pid, b] of Object.entries(onlineState.bubbles)) {
    if (b.expiresAt <= now) {
      delete onlineState.bubbles[pid];
      changed = true;
    }
  }
  if (changed) notifyOnline();
}

function applySyncResponse(res: OnlineSyncResponse): void {
  const now = Date.now();
  const prevIds = onlineState.peers.map((p) => p.id).join(",");
  onlineState.peers = res.peers;
  chatCursor = Math.max(chatCursor, res.chatCursor);
  signalCursor = Math.max(signalCursor, res.signalCursor);

  let uiChanged = prevIds !== res.peers.map((p) => p.id).join(",");

  if (res.chats.length > 0) {
    for (const c of res.chats) {
      onlineState.recentChats.push(c);
      if (onlineState.recentChats.length > 20) {
        onlineState.recentChats.splice(0, onlineState.recentChats.length - 20);
      }
      onlineState.bubbles[c.fromId] = {
        id: c.id,
        fromId: c.fromId,
        fromName: c.fromName,
        text: c.text,
        expiresAt: now + CHAT_BUBBLE_MS,
      };
    }
    uiChanged = true;
  }

  if (res.signals.length > 0) {
    for (const sig of res.signals) {
      void handleVoiceSignal(sig);
    }
  }

  reconcileVoiceConnections();
  updateVoiceGains();
  if (uiChanged) notifyOnline();
}

async function postOnline(body: Record<string, unknown>): Promise<OnlineSyncResponse | { ok: false; error: string }> {
  const resp = await fetch("/api/online", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await resp.json()) as OnlineSyncResponse | { ok: false; error: string };
  return data;
}

function scheduleNextSync(delayMs = SYNC_INTERVAL_MS): void {
  if (syncTimer) clearTimeout(syncTimer);
  if (onlineState.status !== "connected") return;
  syncTimer = setTimeout(() => {
    void runSyncTick();
  }, delayMs);
}

async function runSyncTick(): Promise<void> {
  if (onlineState.status !== "connected" || !onlineState.code) return;
  if (syncInFlight) {
    scheduleNextSync(SYNC_INTERVAL_MS);
    return;
  }
  syncInFlight = true;
  const chatText = pendingChatQueue.shift();
  const signalsOut = pendingSignals.length > 0 ? pendingSignals.splice(0, 12) : undefined;
  try {
    const res = await postOnline({
      action: "sync",
      code: onlineState.code,
      peerId: onlineState.selfId,
      name: onlineState.username,
      state: sampleLocalHeroState(),
      chatText,
      signals: signalsOut,
      chatCursor,
      signalCursor,
    });
    if (onlineState.status !== "connected") return;
    if (res.ok) {
      onlineState.error = null;
      applySyncResponse(res);
      scheduleNextSync(SYNC_INTERVAL_MS);
    } else {
      // If room closed, leave cleanly
      if (res.error === "Room closed") {
        await leaveOnlineRoom();
        onlineState.error = "Room closed.";
        notifyOnline();
      } else {
        scheduleNextSync(500);
      }
    }
  } catch {
    if (chatText) pendingChatQueue.unshift(chatText);
    scheduleNextSync(600);
  } finally {
    syncInFlight = false;
  }
}

function startTimers(): void {
  scheduleNextSync(SYNC_INTERVAL_MS);
  if (!voiceTimer) {
    voiceTimer = setInterval(updateVoiceGains, VOICE_GAIN_INTERVAL_MS);
  }
  if (!bubbleTimer) {
    bubbleTimer = setInterval(pruneExpiredBubbles, 500);
  }
}

function stopTimers(): void {
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  if (voiceTimer) {
    clearInterval(voiceTimer);
    voiceTimer = null;
  }
  if (bubbleTimer) {
    clearInterval(bubbleTimer);
    bubbleTimer = null;
  }
}

export async function createOnlineRoom(username?: string): Promise<boolean> {
  if (username !== undefined) setOnlineUsername(username);
  if (onlineState.status === "connected") await leaveOnlineRoom();
  onlineState.status = "connecting";
  onlineState.error = null;
  notifyOnline();

  try {
    const res = await postOnline({
      action: "create",
      peerId: onlineState.selfId,
      name: onlineState.username,
      state: sampleLocalHeroState(),
    });
    if (!res.ok) {
      onlineState.status = "disconnected";
      onlineState.error = res.error;
      notifyOnline();
      return false;
    }
    onlineState.status = "connected";
    onlineState.code = res.code;
    onlineState.peers = res.peers;
    onlineState.bubbles = {};
    onlineState.recentChats = [];
    chatCursor = res.chatCursor;
    signalCursor = res.signalCursor;
    pendingChatQueue = [];
    pendingSignals = [];
    startTimers();
    notifyOnline();
    return true;
  } catch {
    onlineState.status = "disconnected";
    onlineState.error = "Could not reach the online server.";
    notifyOnline();
    return false;
  }
}

export async function joinOnlineRoom(rawCode: string, username?: string): Promise<boolean> {
  if (username !== undefined) setOnlineUsername(username);
  const code = normalizeRoomCode(rawCode);
  if (onlineState.status === "connected") await leaveOnlineRoom();
  onlineState.status = "connecting";
  onlineState.error = null;
  notifyOnline();

  try {
    const res = await postOnline({
      action: "join",
      code,
      peerId: onlineState.selfId,
      name: onlineState.username,
      state: sampleLocalHeroState(),
    });
    if (!res.ok) {
      onlineState.status = "disconnected";
      onlineState.error = res.error;
      notifyOnline();
      return false;
    }
    onlineState.status = "connected";
    onlineState.code = res.code;
    onlineState.peers = res.peers;
    onlineState.bubbles = {};
    onlineState.recentChats = [];
    onlineState.inviteCodeFromUrl = "";
    chatCursor = res.chatCursor;
    signalCursor = res.signalCursor;
    pendingChatQueue = [];
    pendingSignals = [];
    startTimers();
    notifyOnline();
    return true;
  } catch {
    onlineState.status = "disconnected";
    onlineState.error = "Could not reach the online server.";
    notifyOnline();
    return false;
  }
}

export async function leaveOnlineRoom(): Promise<void> {
  const prevCode = onlineState.code;
  stopTimers();
  onlineState.status = "disconnected";
  onlineState.code = "";
  onlineState.peers = [];
  onlineState.bubbles = {};
  onlineState.chatOpen = false;
  onlineState.mutedPeers = {};
  onlineState.muteAll = false;
  pendingChatQueue = [];
  pendingSignals = [];
  await setOnlineMicEnabled(false);
  notifyOnline();

  if (prevCode) {
    try {
      await postOnline({
        action: "leave",
        code: prevCode,
        peerId: onlineState.selfId,
      });
    } catch {
      /* ignore */
    }
  }
}

export function sendOnlineChat(rawText: string): boolean {
  if (onlineState.status !== "connected") return false;
  const text = sanitizeChatText(rawText);
  if (!text) return false;
  const now = Date.now();
  // Show immediately above local player's head for 10 seconds
  onlineState.bubbles[onlineState.selfId] = {
    id: localChatSeq--,
    fromId: onlineState.selfId,
    fromName: onlineState.username,
    text,
    expiresAt: now + CHAT_BUBBLE_MS,
  };
  pendingChatQueue.push(text);
  notifyOnline();
  // Kick a fast sync if not currently in flight
  if (!syncInFlight) {
    scheduleNextSync(10);
  }
  return true;
}

export function buildInviteUrl(code: string): string {
  if (typeof window === "undefined") return `?room=${code}`;
  const u = new URL(window.location.href);
  u.searchParams.set("room", code);
  return u.toString();
}

// Auto-leave cleanly on tab close
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    if (onlineState.status === "connected" && onlineState.code && navigator.sendBeacon) {
      const payload = JSON.stringify({
        action: "leave",
        code: onlineState.code,
        peerId: onlineState.selfId,
      });
      navigator.sendBeacon("/api/online", new Blob([payload], { type: "application/json" }));
    }
  });
}
