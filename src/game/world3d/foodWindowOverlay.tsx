// NUM-188: food window overlay (menu, cooking timers, recipe lesson, recipe list). Plain DOM, because this is
// mounted inside the 3D canvas tree.
import { useEffect } from "react";
import { useGame } from "../store";
import {
  FOOD_WINDOWS,
  dishHearts,
  dishName,
  foodWindowById,
  knownRecipes,
  orderView,
  recipeById,
  recipeWords,
  timerLabel,
} from "../foodWindow188";
import { askRecipe, buy, closePanel, fwUi, openPanel } from "./foodWindowState";

const CSS = `
.fw188{position:fixed;z-index:45;font-family:Georgia,serif;color:#3a2614;pointer-events:auto}
.fw188-panel{left:50%;bottom:5vh;transform:translateX(-50%);width:min(92vw,30rem);background:#f6e7c4;border:4px solid #7a4e26;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.45);padding:12px 14px}
.fw188 h2{margin:0;font-size:22px;color:#6a3a14}
.fw188 p{margin:6px 0;font-size:16px;line-height:1.35}
.fw188-row{display:flex;align-items:center;gap:10px;width:100%;margin-top:8px;padding:8px 10px;border-radius:10px;border:2px solid #b88a4a;background:#fff4dc;font:inherit;font-size:17px;color:#3a2614;cursor:pointer;text-align:left}
.fw188-row[disabled]{opacity:.55;cursor:default}
.fw188-row .n{flex:1}
.fw188-row .h{color:#b0303a;font-weight:bold;font-size:15px}
.fw188-row .p{background:#f0d38a;border:2px solid #a8782a;border-radius:8px;padding:2px 8px;font-weight:bold}
.fw188-btns{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.fw188-btn{flex:1;min-height:42px;border-radius:10px;border:2px solid #7a4e26;background:#e8c98a;font:inherit;font-size:16px;color:#3a2614;cursor:pointer}
.fw188-coins{float:right;font-size:16px;font-weight:bold}
.fw188-timers{right:14px;top:34%;display:flex;flex-direction:column;gap:6px;pointer-events:none}
.fw188-timer{background:rgba(40,26,12,.82);color:#fff2d0;border:2px solid #e0b050;border-radius:12px;padding:6px 12px;min-width:170px}
.fw188-timer b{display:block;font-size:26px;letter-spacing:1px;color:#ffd86a}
.fw188-timer span{font-size:14px}
.fw188 ol{margin:6px 0 0 20px;padding:0;font-size:16px;line-height:1.4}
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function FoodWindowOverlay() {
  useEffect(() => {
    if (typeof document === "undefined") return;
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    const panel = el("div", "fw188 fw188-panel");
    panel.setAttribute("data-fw188", "panel");
    panel.style.display = "none";
    const timers = el("div", "fw188 fw188-timers");
    timers.setAttribute("data-fw188", "timers");
    document.body.appendChild(panel);
    document.body.appendChild(timers);
    let panelKey = "";
    let timerKey = "";
    let note = "";

    const renderPanel = () => {
      const o = fwUi.open;
      const g = useGame.getState();
      const key = o ? JSON.stringify([o, g.coins, g.quests, note]) : "";
      if (key === panelKey) return;
      panelKey = key;
      panel.replaceChildren();
      if (!o) {
        panel.style.display = "none";
        return;
      }
      panel.style.display = "block";
      const say = (t: string) => {
        note = t;
        panelKey = "";
      };
      if (o.kind === "menu") {
        const w = foodWindowById(o.id)!;
        const v = orderView(g.quests, w.id);
        const coins = el("span", "fw188-coins", `Your coins: ${g.coins}`);
        const h = el("h2", undefined, w.shopName);
        h.appendChild(coins);
        panel.appendChild(h);
        panel.appendChild(el("p", undefined, note || (v.phase === "cooking" ? `${w.cookName}: Your ${dishName(v.dish)} is cooking! ${Math.ceil(v.left)} seconds left.` : v.phase === "ready" ? `${w.cookName}: Your ${dishName(v.dish)} is ready on the counter!` : `${w.cookName}: ${w.greet}`)));
        if (v.phase === "none") {
          w.menu.forEach((item, i) => {
            const b = el("button", "fw188-row");
            b.type = "button";
            b.disabled = g.coins < item.price;
            b.appendChild(el("span", "n", dishName(item.dish)));
            b.appendChild(el("span", "h", `${dishHearts(item.dish)} hearts`));
            b.appendChild(el("span", "p", `${item.price} coins`));
            b.onclick = () => say(buy(w.id, i));
            panel.appendChild(b);
          });
        }
        const btns = el("div", "fw188-btns");
        const teach = el("button", "fw188-btn", "Can you teach me a recipe?");
        teach.onclick = () => {
          note = askRecipe(w.recipe);
          openPanel(w.id, "lesson", { recipe: w.recipe, teacher: w.cookName });
        };
        const list = el("button", "fw188-btn", "My recipes");
        list.onclick = () => openPanel(w.id, "recipes");
        const bye = el("button", "fw188-btn", "Goodbye");
        bye.onclick = () => {
          note = "";
          closePanel();
        };
        btns.append(teach, list, bye);
        panel.appendChild(btns);
      } else if (o.kind === "lesson") {
        const r = recipeById(o.recipe ?? "");
        if (r) {
          const words = recipeWords(r);
          panel.appendChild(el("h2", undefined, `Recipe: ${r.name}`));
          if (note) panel.appendChild(el("p", undefined, note));
          panel.appendChild(el("p", undefined, `Taught by ${o.teacher ?? r.teacher}.`));
          panel.appendChild(el("p", undefined, `You need: ${words.ingredients}.`));
          const ol = el("ol");
          for (const s of words.steps) ol.appendChild(el("li", undefined, s));
          panel.appendChild(ol);
        }
        const btns = el("div", "fw188-btns");
        const list = el("button", "fw188-btn", "My recipes");
        list.onclick = () => openPanel(o.id, "recipes");
        const bye = el("button", "fw188-btn", "Thanks!");
        bye.onclick = () => {
          note = "";
          closePanel();
        };
        btns.append(list, bye);
        panel.appendChild(btns);
      } else {
        panel.appendChild(el("h2", undefined, "My recipes"));
        const rs = knownRecipes(g.quests);
        if (!rs.length) panel.appendChild(el("p", undefined, "No recipes yet. Ask a cook: \"Can you teach me a recipe?\""));
        for (const r of rs) {
          const words = recipeWords(r);
          panel.appendChild(el("p", undefined, `${r.name}: ${words.ingredients}. Cook them together at a cook fire.`));
        }
        const btns = el("div", "fw188-btns");
        const bye = el("button", "fw188-btn", "Close");
        bye.onclick = () => {
          note = "";
          closePanel();
        };
        btns.appendChild(bye);
        panel.appendChild(btns);
      }
    };

    const renderTimers = () => {
      const g = useGame.getState();
      const rows = FOOD_WINDOWS.map((w) => ({ w, v: orderView(g.quests, w.id) })).filter((r) => r.v.phase !== "none");
      const key = rows.map((r) => `${r.w.id}:${r.v.phase}:${Math.ceil(r.v.left)}`).join("|");
      if (key === timerKey) return;
      timerKey = key;
      timers.replaceChildren();
      for (const { w, v } of rows) {
        const d = el("div", "fw188-timer");
        d.appendChild(el("span", undefined, `${w.shopName}: ${dishName(v.dish)}`));
        d.appendChild(el("b", undefined, v.phase === "ready" ? "Ready!" : timerLabel(v.left)));
        if (v.phase === "cooking") d.appendChild(el("span", undefined, "Cooking..."));
        timers.appendChild(d);
      }
    };

    const id = window.setInterval(() => {
      renderPanel();
      renderTimers();
    }, 120);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape" && fwUi.open) {
        note = "";
        closePanel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("keydown", onKey);
      panel.remove();
      timers.remove();
      style.remove();
    };
  }, []);
  return null;
}
