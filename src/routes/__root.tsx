import { lazy, Suspense, useEffect, useState } from "react";
import { STORE_BUILD } from "../game/storeBuild";

// Run 148 PAYTON_WAND: client-only (the game modules it uses touch window/three, which broke SSR with a 500).
const PaytonWand = lazy(() => import("../game/components/PaytonWand").then((m) => ({ default: m.PaytonWand })));
function WandMount() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (STORE_BUILD) return; // Run 257: no secret wand in the App Store build
    try {
      setOn(new URLSearchParams(window.location.search).has("wand") || window.localStorage.getItem("numera.wand") === "1");
    } catch {
      setOn(false);
    }
    // No-URL switch (home-screen iPad apps drop ?wand=1): tap the top-left corner 5 times within 3 s.
    let taps: number[] = [];
    const h = (e: PointerEvent) => {
      if (e.clientX > 70 || e.clientY > 70) return;
      const t = performance.now();
      taps = [...taps.filter((x) => t - x < 3000), t];
      if (taps.length >= 5) {
        taps = [];
        try { window.localStorage.setItem("numera.wand", "1"); } catch { /* private mode */ }
        setOn(true);
      }
    };
    window.addEventListener("pointerdown", h, true);
    return () => window.removeEventListener("pointerdown", h, true);
  }, []);
  return on ? (
    <Suspense fallback={null}>
      <PaytonWand />
    </Suspense>
  ) : null;
}
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import appCss from "../styles.css?url";

const APP_NAME = "Numera";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" },
      { title: APP_NAME },
      { name: "theme-color", content: "#0c0d10" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      {
        name: "description",
        content: "The Legend of Numera — Find the Three Jewels, open the castle trap door, and keep the Book of True Names safe. Explore eight temples and meet the villagers.",
      },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Cinzel+Decorative:wght@700&family=Figtree:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&display=swap",
      },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/__grok/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/__grok/icon-180.png" },
    ],
  }),
  component: () => (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <style
          dangerouslySetInnerHTML={{
            __html: "html,body,#app{background:#0c0d10;color:#ece8e1}",
          }}
        />
      </head>
      <body className="bg-bg text-fg antialiased">
        <PreviewHostBridge />
        <AuthProvider>
          <Outlet />
          <WandMount />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
