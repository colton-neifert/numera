import { createRequire } from "node:module";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

async function loadWorld(root = process.cwd()) {
  root = resolve(root);
  const req = createRequire(join(root, "package.json"));
  const { rolldown } = await import(pathToFileURL(req.resolve("rolldown")).href);
  globalThis.window ??= { location: { search: "", href: "http://localhost/", origin:"http://localhost", pathname:"/" }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}}, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }), devicePixelRatio: 1, innerWidth: 1024, innerHeight: 768 };
  globalThis.localStorage ??= window.localStorage;
  globalThis.sessionStorage ??= window.sessionStorage;
  globalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, getContext: () => null, addEventListener(){} }), documentElement: { style: {} }, body: { appendChild() {} } };
  window.navigator ??= { userAgent: "node", platform: "Linux", maxTouchPoints: 0, language: "en", languages: ["en"] };
  document.createElementNS ??= document.createElement;
  const dir = mkdtempSync(join(tmpdir(), "num172-"));
  const entry = join(dir, "entry.ts");
  const mods = {
    F: "src/game/world3d/field.ts",
    C: "src/game/world3d/canyon.tsx",
    W: "src/game/world3d/lush/waterRuns.ts",
    WATER: "src/game/world3d/lush/water.tsx",
    CR: "src/game/world3d/canyonRiver.ts",
    D: "src/game/world3d/deepwood.tsx",
    I: "src/game/world3d/island/islandShape.ts",
  };
  writeFileSync(entry, Object.entries(mods).map(([k,p]) => 'export * as '+k+' from "'+join(root,p)+'";').join("\n"));
  try {
    const bundle = await rolldown({
      input: entry,
      platform: "node",
      resolve: { alias: { "@": join(root, "src") } },
      external: [/^node:/],
      onwarn() {},
      transform: { define: { "import.meta.env.DEV": "false", "import.meta.env.PROD": "true", "import.meta.env.SSR": "true", "import.meta.env.MODE": '"test"', "import.meta.env.BASE_URL": '"/"' } },
      plugins: [{
        name: "expose-collision",
        transform(code, id) {
          if (id === join(root, "src/game/world3d/canyon.tsx")) return { code: code + "\nexport { waterStrip };\n" };
          if (id === join(root, "src/game/world3d/deepwood.tsx")) {
            const start = code.indexOf("function Boulders()");
            const mark = "    return out;";
            const at = start < 0 ? -1 : code.indexOf(mark, start);
            if (at < 0) throw new Error("Deepwood boulder list not found");
            let next = code.slice(0, at) + "    globalThis.__num172Boulders = out;\n" + code.slice(at);
            const hooks = 'import { useMemo, useRef } from "react";';
            if (!next.includes(hooks)) throw new Error("Deepwood hooks not found");
            next = next.replace(hooks, "const useMemo = (factory) => factory();\nconst useRef = (v) => ({ current: v });");
            // Only the precomputed boulder list is needed; do not register animation callbacks.
            next = next.replace('import { useFrame } from "@react-three/fiber";', "const useFrame = () => {};");
            return { code: next + "\nexport { Boulders };\n", map: null };
          }
          if (id === join(root, "src/game/world3d/lush/water.tsx")) {
            const hook = 'import { useDisposable } from "../useDisposable";';
            if (!code.includes(hook)) throw new Error("LushRiver geometry hook not found");
            return { code: code.replace(hook, "const useDisposable = (factory) => factory();").replace('import { useMemo, useRef } from "react";', 'const useMemo = (factory) => factory();\nconst useRef = (v) => ({ current: v });'), map: null };
          }
        },
        resolveId(source) {
          if (/\.(css|png|jpg|jpeg|webp|svg|glb|gltf|mp3|ogg|wav|woff2?|glsl|hdr)(\?.*)?$/.test(source)) return "\0num172-asset";
        },
        load(id) { if (id === "\0num172-asset") return "export default '';"; }
      }]
    });
    const file = join(dir,"out.mjs");
    await bundle.write({ file, format:"esm" });
    await bundle.close();
    return await import(pathToFileURL(file).href);
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
}

import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

function surface(g, filter = true) {
  const p = g.getAttribute("position");
  const e = g.getAttribute("aEdge");
  const indices = g.index.array;
  const tris = [];
  for (let i = 0; i < indices.length; i += 3) {
    const v = [0, 1, 2].map((k) => {
      const n = indices[i + k];
      return [p.getX(n), p.getY(n), p.getZ(n), e.getX(n)];
    });
    if (filter && (v.every((q) => q[0] < 45) || v.every((q) => q[0] > 85) || v.every((q) => q[2] < -316) || v.every((q) => q[2] > -262))) continue;
    tris.push(v);
  }
  return (x, z) => {
    for (const [a, b, c] of tris) {
      const den = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(den) < 1e-10) continue;
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / den;
      const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / den;
      const w = 1 - u - v;
      if (u >= -1e-6 && v >= -1e-6 && w >= -1e-6) {
        return { y: u * a[1] + v * b[1] + w * c[1], edge: u * a[3] + v * b[3] + w * c[3] };
      }
    }
    return null;
  };
}

function valeCenter(pts, z) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (z <= Math.max(a[1], b[1]) && z >= Math.min(a[1], b[1]) && a[1] !== b[1]) {
      // Select the Oakstead crossing, not another part of the river at the same z.
      const x = a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]);
      if (x > 40 && x < 90) return x;
    }
  }
  throw new Error("No vale river near Oakstead at z=" + z);
}

async function runProbe() {
  const M = await loadWorld(root);
  const vale = surface(M.WATER.LushRiver({ pts: M.W.RIVER, w: 7, bank: 0.45, meetGorge: true }).props.children[0].props.geometry);
  const gorgeGeometry = surface(M.C.waterStrip(20, 175, -289, 3.6).g);
  // The junction mesh is expanded, then masked by the gorge shader to the union of both channels.
  const gorge = (x, z) => {
    const g = gorgeGeometry(x, z);
    if (!g) return null;
    const dz = Math.abs(z + 289);
    const half = M.CR.gorgeWaterHalf(x, z);
    const gq = dz / half;
    const vq = (Math.abs(x - (70 + (z + 268) * 22 / 72)) * 0.9565) / 3.5;
    if (x <= 53 || x >= 76) return g;
    let q = gq;
    if (dz <= 7.2 && x >= 55 && x <= 74) {
      const h = Math.max(0.30 - Math.abs(gq - vq), 0) / 0.30;
      q = Math.max(0, Math.min(gq, vq) - h * h * 0.30 * 0.25);
    }
    return q > 1.04 ? null : g;
  };
  const out = { island: M.I.ISLAND_ON, maxDiff: 0, meetings: 0, missing: [], dry: [], samples: 0, trunks: [], trees: 0, nearbyTrees: 0 };

  // Compare the centres of the vale ribbon on both sides of the gorge with the gorge level there.
  for (const z of [-295, -294, -293, -292.5, -292, -291, -290, -288, -287, -286.5, -286, -285, -284, -283]) {
    const x = 70 + (z + 268) * 22 / 72;
    const v = vale(x, z);
    if (!v) { out.missing.push([x, z]); continue; }
    const drawn = gorge(x, -289);
    if (!drawn) throw new Error("Gorge water mesh missing at x=" + x);
    const diff = Math.abs(v.y - drawn.y);
    out.maxDiff = Math.max(out.maxDiff, diff);
    out.meetings++;
  }

  const wet = (x, z) => {
    out.samples++;
    const ground = M.F.fieldHeight(x, z);
    const g = gorge(x, z), v = vale(x, z);
    const vx = 70 + (z + 268) * 22 / 72;
    const valeHidden = x > 55 && x < 74 && Math.abs(x - vx) * 0.9565 < 4.5 && Math.abs(z + 289) < 7;
    const depths = [g, valeHidden ? null : v].filter(Boolean).map((s) => s.y - ground);
    if (!depths.length || Math.max(...depths) <= 0) out.dry.push([+x.toFixed(2), +z.toFixed(2)]);
  };
  for (let i = 0; i <= 40; i++) {
    const x = 54.5 + i * 0.475;
    for (const dz of [-1.5, -0.75, 0, 0.75, 1.5]) wet(x, -289 + dz);
  }
  for (let i = 0; i <= 64; i++) {
    const z = -305 + i * 0.5;
    const x = 70 + (z + 268) * 22 / 72;
    for (const dx of [-1.5, -0.75, 0, 0.75, 1.5]) wet(x + dx, z);
  }

  const trees = [...M.F.TREES, ...M.D.DEEPWOOD_TREES];
  out.trees = M.D.DEEPWOOD_TREES.length;
  for (const t of trees) {
    if (t.x < -250 || t.x > 175 || t.z < -316 || t.z > -262) continue;
    if (Math.hypot(t.x - 63.6, t.z + 289) < 25) out.nearbyTrees++;
    const inGorge = M.CR.gorgeInWater(t.x, t.z);
    const ground = M.F.fieldHeight(t.x, t.z);
    const samples = [gorge(t.x, t.z), t.x > 45 && t.x < 85 ? vale(t.x, t.z) : null];
    const inSurface = samples.some((s) => s && s.y > ground);
    const inVale = t.x > 45 && t.x < 85 && t.z > -310 && t.z < -268 &&
      Math.abs(t.x - valeCenter(M.W.RIVER, t.z)) / Math.hypot(1, 22 / 72) < 3.35;
    if (inGorge || inSurface || inVale) out.trunks.push({ x: t.x, z: t.z });
  }
  M.D.Boulders();
  const forestBoulders = globalThis.__num172Boulders;
  if (!Array.isArray(forestBoulders)) throw new Error("Deepwood boulders were not loaded");
  const boulders = [
    ...forestBoulders.map((b) => ({ x: b.x, z: b.z, kind: "forest" })),
    ...M.F.ROCKS.filter((b) => !M.F.rockGone(b.x, b.z)).map((b) => ({ x: b.x, z: b.z, kind: "field" })),
  ];
  out.boulderCount = boulders.length;
  out.boulders = [];
  for (const b of boulders) {
    if (b.x < -250 || b.x > 175 || b.z < -316 || b.z > -262) continue;
    // Field rocks away from Oakstead include small river stones; check the junction area for these.
    if (b.kind === "field" && Math.hypot(b.x - 63.6, b.z + 289) > 25) continue;
    const nearJoin = b.x > 45 && b.x < 85;
    const ground = M.F.fieldHeight(b.x, b.z);
    const samples = [gorge(b.x, b.z), nearJoin ? vale(b.x, b.z) : null];
    const inSurface = nearJoin && samples.some((w) => w && w.y > ground);
    const inVale = nearJoin && b.z > -310 && b.z < -268 &&
      Math.abs(b.x - valeCenter(M.W.RIVER, b.z)) / Math.hypot(1, 22 / 72) < 3.35;
    if (M.CR.gorgeInWater(b.x, b.z) || inSurface || inVale) out.boulders.push(b);
  }
  return out;
}

if (process.argv.includes("--probe")) {
  const result = await runProbe();
  process.stdout.write("\nNUM172_RESULT " + JSON.stringify(result) + "\n", () => process.exit(0));
} else {
  describe("NUM-172 river junction by Oakstead", () => {
    let r;
    before(() => {
      const raw = execFileSync(process.execPath, [fileURLToPath(import.meta.url), "--probe"], {
        cwd: root, encoding: "utf8", maxBuffer: 1 << 24, timeout: 120000,
      });
      const line = raw.trim().split("\n").find((s) => s.startsWith("NUM172_RESULT "));
      assert.ok(line, "river probe returned no result");
      r = JSON.parse(line.slice("NUM172_RESULT ".length));
    });

    it("joins both rendered water surfaces within 5 cm", () => {
      assert.match(readFileSync(new URL("../src/game/world3d/meadowArt.tsx", import.meta.url), "utf8"), /<LushRiver pts=\{RIVER\}[^>]*meetGorge/);
      assert.deepEqual(r.missing, []);
      assert.equal(r.meetings, 14);
      assert.ok(r.maxDiff <= 0.05, "largest height difference: " + r.maxDiff + " m");
    });

    it("leaves no dry points along either river through the junction", () => {
      assert.ok(r.samples > 500);
      assert.deepEqual(r.dry, []);
    });

    it("keeps tree trunks and boulders out of the river channels", () => {
      assert.equal(r.island, true);
      assert.ok(r.trees > 0, "deepwood trees were loaded");
      assert.deepEqual(r.trunks, []);
      assert.ok(r.boulderCount > 0, "boulders were loaded");
      assert.deepEqual(r.boulders, []);
    });
  });
}
