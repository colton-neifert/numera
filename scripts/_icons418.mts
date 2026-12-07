import { chromium } from "playwright";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
const m = await import("../src/game/components/ItemArt.tsx");
const ids = ["sword","axe","shield","spark","dash","grow","light","fire","hook","ocarina","horse","menu","stew","bow","bomb","boom","sling","pole","bottle","freeze","heart"];
const cells = ids.map((id) => `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;color:#f6e7b8;font:600 13px sans-serif">
 <div style="width:56px;height:56px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 35% 30%,#ffd968,#e89a1c 70%,#b86a10)">${renderToStaticMarkup(createElement(m.HudIcon, { id, className: "" })).replace("<svg", '<svg width="40" height="40"')}</div>
 <div style="width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 35% 30%,#7aa8ff,#2a5fd0 65%,#1a3a8a)">${renderToStaticMarkup(createElement(m.HudIcon, { id, className: "" })).replace("<svg", '<svg width="22" height="22"')}</div>
 <div>${id}</div></div>`).join("");
const html = `<body style="margin:0;background:#1a1410;padding:16px;display:grid;grid-template-columns:repeat(7,1fr);gap:14px">${cells}</body>`;
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: 760, height: 520 } });
await p.setContent(html);
await p.screenshot({ path: "/workspace/numera-shots-418/icon-sheet.png", fullPage: true });
await b.close();
