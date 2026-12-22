import { createFileRoute } from "@tanstack/react-router";
import { OnlineRoomRegistry, type OnlineHeroState, type OnlineVoiceSignal } from "@/game/online/onlineRules";

const GLOBAL_KEY = "__numeriaOnlineRegistry";

function getRegistry(): OnlineRoomRegistry {
  const g = globalThis as unknown as Record<string, OnlineRoomRegistry | undefined>;
  if (!g[GLOBAL_KEY]) {
    g[GLOBAL_KEY] = new OnlineRoomRegistry();
  }
  return g[GLOBAL_KEY]!;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

interface OnlinePostBody {
  action?: "create" | "join" | "sync" | "leave";
  code?: string;
  peerId?: string;
  name?: string;
  state?: Partial<OnlineHeroState>;
  chatText?: string;
  signals?: OnlineVoiceSignal[];
  chatCursor?: number;
  signalCursor?: number;
}

export const Route = createFileRoute("/api/online")({
  server: {
    handlers: {
      GET: () => {
        const reg = getRegistry();
        reg.prune();
        return json({ ok: true, service: "numeria-online", activeRooms: reg.roomCount });
      },
      POST: async ({ request }) => {
        let body: OnlinePostBody;
        try {
          body = (await request.json()) as OnlinePostBody;
        } catch {
          return json({ ok: false, error: "Invalid JSON body" }, 400);
        }
        const reg = getRegistry();
        const action = body.action;
        if (action === "create") {
          const res = reg.createRoom(body.peerId ?? "", body.name ?? "Hero", body.state);
          return json(res, res.ok ? 200 : 400);
        }
        if (action === "join") {
          const res = reg.joinRoom(body.code ?? "", body.peerId ?? "", body.name ?? "Hero", body.state);
          return json(res, res.ok ? 200 : 404);
        }
        if (action === "sync") {
          const res = reg.syncPeer(body.code ?? "", body.peerId ?? "", {
            name: body.name,
            state: body.state,
            chatText: body.chatText,
            signals: body.signals,
            chatCursor: body.chatCursor,
            signalCursor: body.signalCursor,
          });
          return json(res, res.ok ? 200 : 404);
        }
        if (action === "leave") {
          return json(reg.leaveRoom(body.code ?? "", body.peerId ?? ""));
        }
        return json({ ok: false, error: "Unknown action" }, 400);
      },
    },
  },
});
