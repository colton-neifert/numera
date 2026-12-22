import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { sfx } from "../audio";
import {
  buildInviteUrl,
  createOnlineRoom,
  joinOnlineRoom,
  leaveOnlineRoom,
  onlineState,
  sendOnlineChat,
  setOnlineChatOpen,
  setOnlineMicEnabled,
  setOnlineModalOpen,
  setOnlineUsername,
  subscribeOnline,
  toggleMuteAll,
  toggleMutePeer,
} from "../online/onlineClient";
import { formatRoomAreaLabel, MAX_CHAT_LEN, MAX_NAME_LEN, normalizeRoomCode } from "../online/onlineRules";

function useOnlineSnapshot() {
  const [, setTick] = useState(0);
  useEffect(() => subscribeOnline(() => setTick((n) => n + 1)), []);
  return onlineState;
}

export function OnlineOverlay() {
  const st = useOnlineSnapshot();
  const [nameInput, setNameInput] = useState(st.username);
  const [codeInput, setCodeInput] = useState(st.inviteCodeFromUrl || "");
  const [chatText, setChatText] = useState("");
  const [copied, setCopied] = useState<"" | "code" | "link">("");
  const chatInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (st.inviteCodeFromUrl && !codeInput) {
      setCodeInput(st.inviteCodeFromUrl);
    }
  }, [st.inviteCodeFromUrl, codeInput]);

  useEffect(() => {
    if (st.chatOpen) {
      setTimeout(() => chatInputRef.current?.focus(), 20);
    }
  }, [st.chatOpen]);

  const copyText = async (text: string, kind: "code" | "link") => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(kind);
      sfx.ok();
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied(kind);
      setTimeout(() => setCopied(""), 2000);
    }
  };

  const handleSendChat = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!chatText.trim()) return;
    if (sendOnlineChat(chatText)) {
      sfx.select();
      setChatText("");
      setOnlineChatOpen(false);
    }
  };

  if (typeof document === "undefined") return null;

  const connected = st.status === "connected";
  const connecting = st.status === "connecting";

  return createPortal(
    <>
      {/* In-room compact top HUD pill + Message button */}
      {connected ? (
        <>
          <div
            data-testid="online-hud-pill"
            className="pointer-events-auto fixed top-3 left-1/2 z-[180] flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#c9a227]/70 bg-[#120e0a]/90 px-2.5 py-1.5 text-xs text-[#f6f1e6] shadow-lg backdrop-blur-sm"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              data-testid="online-room-pill-btn"
              className="flex min-h-9 items-center gap-1.5 rounded-full bg-[#241b12] px-3 font-semibold text-[#f5d77f] hover:bg-[#312518]"
              onClick={() => {
                sfx.select();
                setOnlineModalOpen(true);
              }}
            >
              <span className="inline-block size-2 rounded-full bg-emerald-400" />
              <span>Room {st.code}</span>
              <span className="text-[#c8b896]">· {st.peers.length + 1}</span>
            </button>

            <button
              type="button"
              data-testid="online-mic-btn"
              aria-pressed={st.micOn}
              className={
                "min-h-9 rounded-full border px-3 font-semibold " +
                (st.micOn
                  ? "border-emerald-400 bg-emerald-600/30 text-emerald-100"
                  : "border-[#8a6a38] bg-[#1a1410] text-[#d8c8a8]")
              }
              onClick={() => {
                sfx.select();
                void setOnlineMicEnabled(!st.micOn);
              }}
            >
              {st.micOn ? "🎙 Mic On" : "🎙 Mic Off"}
            </button>

            <button
              type="button"
              data-testid="online-mute-all-btn"
              aria-pressed={st.muteAll}
              className={
                "min-h-9 rounded-full border px-2.5 font-semibold " +
                (st.muteAll
                  ? "border-red-400 bg-red-600/30 text-red-100"
                  : "border-[#8a6a38] bg-[#1a1410] text-[#d8c8a8]")
              }
              onClick={() => {
                sfx.select();
                toggleMuteAll();
              }}
              title={st.muteAll ? "Unmute friends" : "Mute all friends"}
            >
              {st.muteAll ? "🔇 Muted" : "🔊"}
            </button>
          </div>

          {/* Bottom-center Message button / Chat input bar (iPad-safe, clear of left/right touch pads) */}
          <div
            className="pointer-events-auto fixed bottom-4 left-1/2 z-[185] flex -translate-x-1/2 flex-col items-center gap-2"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {st.chatOpen ? (
              <form
                onSubmit={handleSendChat}
                data-testid="online-chat-form"
                className="flex w-[min(92vw,420px)] items-center gap-2 rounded-2xl border border-[#c9a227] bg-[#14100c]/95 p-2 shadow-2xl"
              >
                <input
                  ref={chatInputRef}
                  type="text"
                  data-testid="online-chat-input"
                  value={chatText}
                  maxLength={MAX_CHAT_LEN}
                  placeholder="Type a message (shows above your head)..."
                  className="min-h-11 flex-1 rounded-xl border border-[#6e5530] bg-[#1f1812] px-3 text-sm text-[#fff8e8] placeholder-[#9c8c70] outline-none focus:border-[#e8c547]"
                  onChange={(e) => setChatText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.stopPropagation();
                      setOnlineChatOpen(false);
                    }
                  }}
                />
                <button
                  type="submit"
                  data-testid="online-chat-send"
                  className="min-h-11 rounded-xl bg-[#c9a227] px-4 text-sm font-bold text-[#140f08] active:scale-95"
                >
                  Send
                </button>
                <button
                  type="button"
                  data-testid="online-chat-close"
                  className="min-h-11 rounded-xl border border-[#6e5530] bg-[#1a1410] px-3 text-sm text-[#d8c8a8]"
                  onClick={() => setOnlineChatOpen(false)}
                >
                  ✕
                </button>
              </form>
            ) : (
              <button
                type="button"
                data-testid="online-message-btn"
                className="min-h-11 rounded-full border border-[#c9a227]/80 bg-[#14100c]/90 px-4 text-sm font-bold text-[#f6e6b8] shadow-lg backdrop-blur-sm active:scale-95"
                onClick={() => {
                  sfx.select();
                  setOnlineChatOpen(true);
                }}
              >
                💬 Message
              </button>
            )}
          </div>
        </>
      ) : null}

      {/* Friends-only Online Room Modal */}
      {st.modalOpen ? (
        <div
          data-testid="online-modal"
          className="pointer-events-auto fixed inset-0 z-[360] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#c9a227]/80 bg-[#17120d] p-5 text-[#f6f1e6] shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#d8b44c] uppercase">Friends Only</p>
                <h2 className="text-xl font-bold text-[#fff8e8]">Play Online with Friends</h2>
              </div>
              <button
                type="button"
                data-testid="online-modal-close"
                className="min-h-11 min-w-11 rounded-xl border border-[#6e5530] bg-[#221a12] text-sm font-bold text-[#d8c8a8]"
                onClick={() => {
                  sfx.select();
                  setOnlineModalOpen(false);
                }}
              >
                ✕
              </button>
            </div>

            {!connected ? (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#c8b896]" htmlFor="online-name-input">
                    Your Name (shown above your hero)
                  </label>
                  <input
                    id="online-name-input"
                    data-testid="online-name-input"
                    type="text"
                    maxLength={MAX_NAME_LEN}
                    value={nameInput}
                    onChange={(e) => {
                      setNameInput(e.target.value);
                      setOnlineUsername(e.target.value);
                    }}
                    placeholder="Hero"
                    className="mt-1 min-h-11 w-full rounded-xl border border-[#6e5530] bg-[#241c14] px-3 text-base text-[#fff8e8] outline-none focus:border-[#e8c547]"
                  />
                </div>

                <div className="rounded-xl border border-[#5a4526] bg-[#201811] p-3">
                  <p className="text-sm font-semibold text-[#f5d77f]">Start a Private Room</p>
                  <p className="mt-0.5 text-xs text-[#b8a888]">
                    Get a secret 6-letter code to share with friends. No strangers can join.
                  </p>
                  <button
                    type="button"
                    data-testid="online-create-btn"
                    disabled={connecting}
                    className="mt-2.5 min-h-12 w-full rounded-xl bg-[#c9a227] px-4 text-base font-bold text-[#140f08] disabled:opacity-50"
                    onClick={() => {
                      sfx.select();
                      void createOnlineRoom(nameInput);
                    }}
                  >
                    {connecting ? "Creating room..." : "Create Private Room"}
                  </button>
                </div>

                <div className="rounded-xl border border-[#5a4526] bg-[#201811] p-3">
                  <p className="text-sm font-semibold text-[#f5d77f]">Join a Friend&apos;s Room</p>
                  <div className="mt-2 flex gap-2">
                    <input
                      data-testid="online-code-input"
                      type="text"
                      value={codeInput}
                      maxLength={6}
                      onChange={(e) => setCodeInput(normalizeRoomCode(e.target.value))}
                      placeholder="6-LETTER CODE"
                      className="min-h-12 flex-1 rounded-xl border border-[#6e5530] bg-[#17110c] px-3 font-mono text-lg font-bold tracking-widest text-[#fff8e8] uppercase outline-none focus:border-[#e8c547]"
                    />
                    <button
                      type="button"
                      data-testid="online-join-btn"
                      disabled={connecting || codeInput.length !== 6}
                      className="min-h-12 rounded-xl border border-[#c9a227] bg-[#2e2315] px-5 text-base font-bold text-[#f5d77f] disabled:opacity-45"
                      onClick={() => {
                        sfx.select();
                        void joinOnlineRoom(codeInput, nameInput);
                      }}
                    >
                      Join
                    </button>
                  </div>
                </div>

                {st.error ? (
                  <p data-testid="online-error" className="rounded-xl border border-red-500/50 bg-red-950/50 px-3 py-2 text-xs text-red-200">
                    {st.error}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-3">
                  <p className="text-xs font-semibold text-emerald-300">Private Room Active</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span
                      data-testid="online-active-code"
                      className="font-mono text-3xl font-extrabold tracking-widest text-[#fff8e8]"
                    >
                      {st.code}
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        data-testid="online-copy-code"
                        className="min-h-10 rounded-lg border border-[#8a6a38] bg-[#241b12] px-3 text-xs font-semibold text-[#f5d77f]"
                        onClick={() => void copyText(st.code, "code")}
                      >
                        {copied === "code" ? "Copied!" : "Copy Code"}
                      </button>
                      <button
                        type="button"
                        data-testid="online-copy-link"
                        className="min-h-10 rounded-lg border border-[#8a6a38] bg-[#241b12] px-3 text-xs font-semibold text-[#f5d77f]"
                        onClick={() => void copyText(buildInviteUrl(st.code), "link")}
                      >
                        {copied === "link" ? "Link Copied!" : "Copy Link"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Voice controls */}
                <div className="rounded-xl border border-[#5a4526] bg-[#201811] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#f5d77f]">Proximity Voice Chat</p>
                      <p className="text-xs text-[#b8a888]">
                        Hear friends nearby when both mics are on.
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="online-modal-mic-btn"
                      className={
                        "min-h-11 rounded-xl border px-3.5 text-sm font-bold " +
                        (st.micOn
                          ? "border-emerald-400 bg-emerald-600/30 text-emerald-100"
                          : "border-[#8a6a38] bg-[#1a1410] text-[#d8c8a8]")
                      }
                      onClick={() => {
                        sfx.select();
                        void setOnlineMicEnabled(!st.micOn);
                      }}
                    >
                      {st.micOn ? "🎙 Mic On" : "🎙 Mic Off"}
                    </button>
                  </div>
                  {st.micError ? (
                    <p className="mt-2 text-xs text-amber-300">{st.micError}</p>
                  ) : null}
                </div>

                {/* Friends list */}
                <div className="rounded-xl border border-[#5a4526] bg-[#201811] p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-[#f5d77f]">
                      Friends in Room ({st.peers.length + 1})
                    </p>
                    <button
                      type="button"
                      className="text-xs font-semibold text-[#d8c8a8] underline"
                      onClick={() => {
                        sfx.select();
                        toggleMuteAll();
                      }}
                    >
                      {st.muteAll ? "Unmute All" : "Mute All"}
                    </button>
                  </div>

                  <div className="mt-2 space-y-1.5">
                    <div className="flex items-center justify-between rounded-lg bg-[#17110c] px-3 py-2 text-sm">
                      <span className="font-semibold text-[#fff8e8]">
                        {st.username} <span className="text-xs text-[#9c8c70]">(You)</span>
                      </span>
                      <span className="text-xs text-emerald-300">{st.micOn ? "🎙 Mic On" : "Mic Off"}</span>
                    </div>

                    {st.peers.length === 0 ? (
                      <p className="px-1 py-2 text-xs text-[#a89878]">
                        Share code <strong className="text-[#f5d77f]">{st.code}</strong> with a friend so they can join!
                      </p>
                    ) : (
                      st.peers.map((p) => {
                        const isMuted = st.muteAll || Boolean(st.mutedPeers[p.id]);
                        return (
                          <div
                            key={p.id}
                            data-testid={`online-peer-row-${p.id}`}
                            className="flex items-center justify-between rounded-lg bg-[#17110c] px-3 py-2 text-sm"
                          >
                            <div>
                              <span className="font-semibold text-[#fff8e8]">{p.name}</span>
                              <span className="ml-2 text-xs text-[#a89878]">
                                {formatRoomAreaLabel(p.state.roomKey)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-[#c8b896]">
                                {p.state.micOn ? "🎙" : ""}
                              </span>
                              <button
                                type="button"
                                data-testid={`online-mute-peer-${p.id}`}
                                className={
                                  "min-h-9 rounded-lg border px-2.5 text-xs font-semibold " +
                                  (isMuted
                                    ? "border-red-400 bg-red-600/25 text-red-100"
                                    : "border-[#8a6a38] bg-[#241b12] text-[#d8c8a8]")
                                }
                                onClick={() => {
                                  sfx.select();
                                  toggleMutePeer(p.id);
                                }}
                              >
                                {isMuted ? "Unmute" : "Mute"}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    data-testid="online-back-to-game"
                    className="min-h-12 flex-1 rounded-xl bg-[#c9a227] px-4 text-sm font-bold text-[#140f08]"
                    onClick={() => {
                      sfx.select();
                      setOnlineModalOpen(false);
                    }}
                  >
                    Back to Game
                  </button>
                  <button
                    type="button"
                    data-testid="online-leave-btn"
                    className="min-h-12 rounded-xl border border-red-500/60 bg-red-950/40 px-4 text-sm font-bold text-red-200"
                    onClick={() => {
                      sfx.select();
                      void leaveOnlineRoom();
                    }}
                  >
                    Leave Room
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>,
    document.body,
  );
}
