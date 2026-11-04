// Run 177 FIDELITY lab: renders one compendium foe model in isolation (meadow lighting, close camera) for side-by-sides.
// npx vite --config screenshots/foelab/vite.config.mjs  ->  http://127.0.0.1:8131/
import { defineConfig } from "vite";
import path from "path";
export default defineConfig({
  root: path.resolve(import.meta.dirname),
  server: { port: 8131, host: "127.0.0.1", hmr: { overlay: false }, fs: { allow: [path.resolve(import.meta.dirname, "../..")] } },
  logLevel: "warn",
});
