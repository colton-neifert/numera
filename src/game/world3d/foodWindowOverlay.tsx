// NUM-188: food window overlay (menu, cooking timers, recipe lesson, recipe list). Plain DOM, because this is
// mounted inside the 3D canvas tree. The menu works with touch (tap a row), keyboard (arrows / W S, Enter, Esc)
// and controller (stick / D-pad, A, B).
import { useEffect } from "react";
import { useGame } from "../store";
import { peekPadTick } from "../padState";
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
.fw188-panel{left:50%;bottom:3vh;transform:translateX(-50%);width:min(94vw,34rem);background:#f6e7c4;border:4px solid #7a4e26;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.45);padding:10px 14px}
.fw188 h2{margin:0;font-size:22px;color:#6a3a14}
.fw188 p{margin:6px 0;font-size:16px;line-height:1.35}
.fw188-row{display:flex;align-items:center;gap:10px;width:100%;margin-top:7px;padding:6px 10px;border-radius:10px;border:3px solid #b88a4a;background:#fff4dc;font:inherit;font-size:17px;color:#3a2614;cursor:pointer;text-align:left}
.fw188-row.poor .p{background:#e8c0b0}
.fw188-sel{border-color:#d8742a!important;box-shadow:0 0 0 3px #ffd27a, 0 2px 6px rgba(0,0,0,.25);background:#fff9ea!important}
.fw188-row .n{flex:1;display:flex;flex-direction:column}
.fw188-row .n small{font-size:13px;color:#7a5a34}
.fw188-row .h{color:#b0303a;font-weight:bold;font-size:15px}
.fw188-row .p{background:#f0d38a;border:2px solid #a8782a;border-radius:8px;padding:2px 8px;font-weight:bold;white-space:nowrap}
.fw188-pic{width:46px;height:46px;flex:none;border-radius:8px;background:#f3e2bd;border:2px solid #c9a064}
.fw188-btns{display:flex;gap:8px;margin-top:9px;flex-wrap:wrap}
.fw188-btn{flex:1;min-height:42px;border-radius:10px;border:3px solid #7a4e26;background:#e8c98a;font:inherit;font-size:16px;color:#3a2614;cursor:pointer}
.fw188-coins{float:right;font-size:16px;font-weight:bold}
.fw188-help{margin-top:6px;font-size:13px;color:#7a5a34;text-align:center}
.fw188-timers{right:14px;top:30%;display:flex;flex-direction:column;gap:6px;pointer-events:none}
.fw188-timer{background:rgba(40,26,12,.82);color:#fff2d0;border:2px solid #e0b050;border-radius:12px;padding:6px 12px;min-width:170px}
.fw188-timer b{display:block;font-size:26px;letter-spacing:1px;color:#ffd86a}
.fw188-timer span{font-size:14px}
.fw188-timer .bar{height:7px;background:#3a2a18;border-radius:4px;margin-top:4px;overflow:hidden}
.fw188-timer .bar i{display:block;height:100%;background:#ffb43a}
.fw188 ol{margin:6px 0 0 20px;padding:0;font-size:16px;line-height:1.4}
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** A little drawn picture of a dish: a bowl of soup, a tart, a pie or a plate, coloured from its name. */
export function dishPicture(dish: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 92;
  c.height = 92;
  c.className = "fw188-pic";
  const g = c.getContext("2d");
  if (!g) return c;
  const name = dishName(dish).toLowerCase();
  const food = /berry|tart/.test(name) ? "#b8324a" : /pumpkin/.test(name) ? "#e8862a" : /fish|trout/.test(name) ? "#e8a070" : /mushroom|chanterelle|truffle|skewer/.test(name) ? "#c9a070" : /apple|pie/.test(name) ? "#e8c060" : /honey/.test(name) ? "#f0b830" : "#d8a040";
  g.lineJoin = "round";
  g.strokeStyle = "#4a2a14";
  g.lineWidth = 4;
  if (/tart|pie|bun/.test(name)) {
    // baked round tart / pie on a plate
    g.fillStyle = "#e8e0d0";
    g.beginPath(); g.ellipse(46, 62, 40, 14, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = "#d8a050";
    g.beginPath(); g.ellipse(46, 50, 32, 13, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = food;
    g.beginPath(); g.ellipse(46, 46, 25, 9, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#e8c070";
    for (let i = 0; i < 3; i++) g.fillRect(28 + i * 14, 36, 5, 20);
  } else if (/skewer/.test(name)) {
    g.strokeStyle = "#8a5a30"; g.lineWidth = 5;
    g.beginPath(); g.moveTo(14, 76); g.lineTo(80, 16); g.stroke();
    g.strokeStyle = "#4a2a14"; g.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      g.fillStyle = i === 1 ? "#6a9a3a" : food;
      g.beginPath(); g.arc(30 + i * 16, 62 - i * 15, 11, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  } else {
    // bowl
    g.fillStyle = food;
    g.beginPath(); g.ellipse(46, 40, 34, 10, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#b9543a";
    g.beginPath(); g.moveTo(10, 40); g.bezierCurveTo(14, 76, 30, 82, 46, 82); g.bezierCurveTo(62, 82, 78, 76, 82, 40); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = "#f4e3bd"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(20, 54); g.quadraticCurveTo(46, 62, 72, 54); g.stroke();
    if (/fish|trout/.test(name)) {
      g.fillStyle = "#7a9ab8"; g.strokeStyle = "#3a4a5a";
      g.beginPath(); g.ellipse(44, 38, 16, 6, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    // steam curls
    g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 3;
    for (const x of [34, 56]) {
      g.beginPath(); g.moveTo(x, 28); g.quadraticCurveTo(x - 6, 20, x, 13); g.quadraticCurveTo(x + 6, 7, x, 2); g.stroke();
    }
  }
  return c;
}

type Choice = { run: () => void };

export function FoodWindowOverlay() {
  useEffect(() => {
    if (typeof document === "undefined") return;
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    const panel = el("div", "fw188 fw188-panel");
    panel.setAttribute("data-fw188", "panel");
    panel.setAttribute("data-pad-ui", "1");
    panel.style.display = "none";
    const timers = el("div", "fw188 fw188-timers");
    timers.setAttribute("data-fw188", "timers");
    document.body.appendChild(panel);
    document.body.appendChild(timers);
    let panelKey = "";
    let timerKey = "";
    let note = "";
    let sel = 0;
    let choices: Choice[] = [];
    let nodes: HTMLElement[] = [];
    let openKey = "";

    const paintSel = () => {
      nodes.forEach((n, i) => n.classList.toggle("fw188-sel", i === sel));
      nodes[sel]?.scrollIntoView?.({ block: "nearest" });
    };
    const addChoice = (node: HTMLElement, run: () => void) => {
      const i = choices.length;
      choices.push({ run });
      nodes.push(node);
      node.addEventListener("pointerenter", () => {
        sel = i;
        paintSel();
      });
    };
    const move = (d: number) => {
      if (!choices.length) return;
      sel = (sel + d + choices.length) % choices.length;
      paintSel();
    };
    const close = () => {
      note = "";
      closePanel();
    };

    const renderPanel = () => {
      const o = fwUi.open;
      const g = useGame.getState();
      const key = o ? JSON.stringify([o, g.coins, g.quests, note]) : "";
      if (key === panelKey) return;
      panelKey = key;
      panel.replaceChildren();
      choices = [];
      nodes = [];
      if (!o) {
        panel.style.display = "none";
        openKey = "";
        return;
      }
      const ok = JSON.stringify(o);
      if (ok !== openKey) {
        openKey = ok;
        sel = 0;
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
        panel.appendChild(
          el(
            "p",
            undefined,
            note ||
              (v.phase === "cooking"
                ? `${w.cookName}: Your ${dishName(v.dish)} is cooking! ${Math.ceil(v.left)} seconds left.`
                : v.phase === "ready"
                  ? `${w.cookName}: Your ${dishName(v.dish)} is ready on the counter!`
                  : `${w.cookName}: ${w.greet}`),
          ),
        );
        if (v.phase === "none") {
          w.menu.forEach((item, i) => {
            const b = el("button", "fw188-row" + (g.coins < item.price ? " poor" : ""));
            b.type = "button";
            b.setAttribute("data-fw188-dish", String(i));
            b.appendChild(dishPicture(item.dish));
            const n = el("span", "n", dishName(item.dish));
            n.appendChild(el("small", undefined, `Cooks in ${item.cookS} seconds`));
            b.appendChild(n);
            b.appendChild(el("span", "h", `${dishHearts(item.dish)} hearts`));
            b.appendChild(el("span", "p", `${item.price} coins`));
            const pick = () => {
              const line = buy(w.id, i);
              if (fwUi.open) say(line);
              else note = "";
            };
            b.onclick = () => {
              const ci = choices.findIndex((c) => c.run === pick);
              if (ci >= 0) sel = ci;
              pick();
            };
            addChoice(b, pick);
            panel.appendChild(b);
          });
        }
        const btns = el("div", "fw188-btns");
        const teach = el("button", "fw188-btn", "Teach me a recipe");
        teach.type = "button";
        const teachRun = () => {
          note = askRecipe(w.recipe);
          openPanel(w.id, "lesson", { recipe: w.recipe, teacher: w.cookName });
        };
        teach.onclick = teachRun;
        addChoice(teach, teachRun);
        const list = el("button", "fw188-btn", "My recipes");
        list.type = "button";
        const listRun = () => openPanel(w.id, "recipes");
        list.onclick = listRun;
        addChoice(list, listRun);
        const bye = el("button", "fw188-btn", "Goodbye");
        bye.type = "button";
        bye.onclick = close;
        addChoice(bye, close);
        btns.append(teach, list, bye);
        panel.appendChild(btns);
      } else if (o.kind === "lesson") {
        const r = recipeById(o.recipe ?? "");
        if (r) {
          panel.appendChild(el("h2", undefined, `Recipe: ${r.name}`));
          if (note) panel.appendChild(el("p", undefined, note));
          panel.appendChild(el("p", undefined, `Taught by ${o.teacher ?? r.teacher}.`));
          panel.appendChild(el("p", undefined, `You need: ${recipeWords(r).ingredients}.`));
          const ol = el("ol");
          for (const s of recipeWords(r).steps) ol.appendChild(el("li", undefined, s));
          panel.appendChild(ol);
        }
        const btns = el("div", "fw188-btns");
        if (foodWindowById(o.id)) {
          const back = el("button", "fw188-btn", "Back to the menu");
          back.type = "button";
          const backRun = () => {
            note = "";
            openPanel(o.id, "menu");
          };
          back.onclick = backRun;
          addChoice(back, backRun);
          btns.appendChild(back);
        }
        const list = el("button", "fw188-btn", "My recipes");
        list.type = "button";
        const listRun = () => openPanel(o.id, "recipes");
        list.onclick = listRun;
        addChoice(list, listRun);
        const bye = el("button", "fw188-btn", "Thanks!");
        bye.type = "button";
        bye.onclick = close;
        addChoice(bye, close);
        btns.append(list, bye);
        panel.appendChild(btns);
      } else {
        panel.appendChild(el("h2", undefined, "My recipes"));
        const rs = knownRecipes(g.quests);
        if (!rs.length) panel.appendChild(el("p", undefined, "No recipes yet. Ask a cook: \"Teach me a recipe.\""));
        for (const r of rs) {
          const words = recipeWords(r);
          const row = el("p", undefined, `${r.name}: ${words.ingredients}. Cook them together at a cook fire.`);
          panel.appendChild(row);
        }
        const btns = el("div", "fw188-btns");
        if (foodWindowById(o.id)) {
          const back = el("button", "fw188-btn", "Back");
          back.type = "button";
          const backRun = () => openPanel(o.id, "menu");
          back.onclick = backRun;
          addChoice(back, backRun);
          btns.appendChild(back);
        }
        const bye = el("button", "fw188-btn", "Close");
        bye.type = "button";
        bye.onclick = close;
        addChoice(bye, close);
        btns.appendChild(bye);
        panel.appendChild(btns);
      }
      panel.appendChild(el("div", "fw188-help", "Move: arrow keys or stick   Pick: Enter or A   Close: Esc or B"));
      if (sel >= choices.length) sel = Math.max(0, choices.length - 1);
      paintSel();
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
        if (v.phase === "cooking") {
          d.appendChild(el("span", undefined, "Cooking..."));
          const bar = el("div", "bar");
          const fill = el("i");
          fill.style.width = `${Math.round(v.progress * 100)}%`;
          bar.appendChild(fill);
          d.appendChild(bar);
        } else d.appendChild(el("span", undefined, "Pick it up at the counter!"));
        timers.appendChild(d);
      }
    };

    // Controller: read new actions since the last poll.
    let lastPad: unknown = null;
    let stickLatch = 0;
    const pollPad = () => {
      if (!fwUi.open) return;
      const t = peekPadTick();
      if (!t || t === lastPad) return; // each pad frame once
      lastPad = t;
      for (const a of t.actions) {
        if (a.type === "nav") {
          if (a.dir === "up" || a.dir === "left") move(-1);
          else if (a.dir === "down" || a.dir === "right") move(1);
        } else if (a.type === "confirm") choices[sel]?.run();
        else if (a.type === "back") close();
      }
      const th = t.move?.throttle ?? 0;
      if (Math.abs(th) < 0.3) stickLatch = 0;
      else if (!stickLatch) {
        stickLatch = Math.sign(th);
        move(th > 0 ? -1 : 1);
      }
    };

    const id = window.setInterval(() => {
      renderPanel();
      renderTimers();
      pollPad();
    }, 90);
    const onKey = (e: KeyboardEvent) => {
      if (!fwUi.open) return;
      const k = e.code;
      if (k === "Escape" || k === "Backspace") close();
      else if (k === "ArrowUp") move(-1);
      else if (k === "ArrowDown") move(1);
      else if (k === "ArrowLeft") move(-1);
      else if (k === "ArrowRight") move(1);
      else if (k === "Enter" || k === "Space" || k === "NumpadEnter") choices[sel]?.run();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("keydown", onKey, true);
      panel.remove();
      timers.remove();
      style.remove();
    };
  }, []);
  return null;
}
