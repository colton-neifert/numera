// Node loader for QA tests: resolves extensionless .ts/.tsx imports (like _tsresolve.mjs) and compiles .ts/.tsx with the
// project's TypeScript (react-jsx), so pure geometry builders that live in .tsx files can be exercised without a browser.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const STORE_STUB = "const s = { quests: {}, heroOutfit: '', wearSuit: '' }; export const useGame = Object.assign((f) => (f ? f(s) : s), { getState: () => s, setState: (p) => Object.assign(s, typeof p === 'function' ? p(s) : p), subscribe: () => () => {} });";
export async function resolve(spec, ctx, next) {
  if ((spec.startsWith(".") || spec.startsWith("/")) && ctx.parentURL?.startsWith("file:")) {
    const base = new URL(spec, ctx.parentURL);
    const p = fileURLToPath(base);
    for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
      // the game store pulls in the whole app; geometry tests get a tiny stand-in
      if (/\/src\/game\/store\.ts$/.test(p + ext) && existsSync(p + ext)) return { url: "data:text/javascript," + encodeURIComponent(STORE_STUB), shortCircuit: true };
      if (/\.(ts|tsx)$/.test(p + ext) && existsSync(p + ext)) return next(base.href + ext, ctx);
    }
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("file:") && /\.tsx?$/.test(url)) {
    const src = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(src, { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
