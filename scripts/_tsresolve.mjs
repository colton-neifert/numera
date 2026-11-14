// Node loader: lets plain node import the game's extensionless .ts/.tsx modules (QA scripts only).
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
export async function resolve(spec, ctx, next) {
  if ((spec.startsWith(".") || spec.startsWith("/")) && ctx.parentURL?.startsWith("file:")) {
    const base = new URL(spec, ctx.parentURL);
    const p = fileURLToPath(base);
    for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
      if (/\.(ts|tsx)$/.test(p + ext) && existsSync(p + ext)) return next(base.href + ext, ctx);
    }
  }
  return next(spec, ctx);
}
