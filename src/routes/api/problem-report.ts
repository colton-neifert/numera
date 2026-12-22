// NUM-152: POST a player problem report from Settings. Stored durably on disk (see src/lib/problemReports.ts).
import { createFileRoute } from "@tanstack/react-router";
import { allowReport, normalizeReport, saveReport } from "@/lib/problemReports";

export const Route = createFileRoute("/api/problem-report")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const sender =
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
        if (!allowReport(sender)) return Response.json({ ok: false, error: "too-many" }, { status: 429 });
        let body: unknown;
        try {
          const text = await request.text();
          if (text.length > 8000) return Response.json({ ok: false, error: "too-big" }, { status: 413 });
          body = JSON.parse(text);
        } catch {
          return Response.json({ ok: false, error: "bad-json" }, { status: 400 });
        }
        const r = normalizeReport(body);
        if (!r) return Response.json({ ok: false, error: "empty" }, { status: 400 });
        try {
          const saved = await saveReport(r);
          return Response.json({ ok: true, id: saved.id });
        } catch (err) {
          console.error("[problem-report] could not save", err);
          return Response.json({ ok: false, error: "save-failed" }, { status: 500 });
        }
      },
    },
  },
});
