/**
 * NUM-187: map lettering fonts. Allura (cursive, for regions and seas) and IM Fell English SC (small capitals, for towns).
 * Both are SIL Open Font License 1.1; the licence texts sit beside the font files in ./fonts.
 */

export const MAP_CURSIVE = "Allura";
export const MAP_CAPS = "IM Fell English SC";

let started = false;
let ready = false;
let epoch = 0;

export function mapFontsReady() {
  return ready;
}

/** Offline renderers that register the bundled fonts themselves can mark them ready before drawing. */
export function markMapFontsReady() {
  started = true;
  ready = true;
  epoch++;
}

/** Changes when the fonts finish loading, so the map redraws with them. */
export function mapFontEpoch() {
  return epoch;
}

/** Load the bundled fonts once. Safe in the browser and in the offline node renderer. */
export function loadMapFonts() {
  if (started) return;
  started = true;
  const allura = new URL("./fonts/Allura-Regular.ttf", import.meta.url);
  const caps = new URL("./fonts/IMFellEnglishSC-Regular.ttf", import.meta.url);
  const done = () => {
    ready = true;
    epoch++;
  };
  const doc = globalThis.document as (Document & { fonts?: FontFaceSet }) | undefined;
  if (typeof FontFace !== "undefined" && doc?.fonts) {
    Promise.all(
      [
        [MAP_CURSIVE, allura.href],
        [MAP_CAPS, caps.href],
      ].map(async ([family, href]) => {
        const face = new FontFace(family!, `url(${href})`);
        await face.load();
        doc.fonts!.add(face);
      }),
    ).then(done, () => {
      started = false;
    });
    return;
  }
  // Offline renderer (node + @napi-rs/canvas): register the files directly.
  const hiddenImport = new Function("s", "return import(s)") as (s: string) => Promise<Record<string, unknown>>;
  Promise.all([hiddenImport("@napi-rs/canvas"), hiddenImport("node:url")])
    .then(([canvas, url]) => {
      const fonts = canvas.GlobalFonts as { registerFromPath(p: string, name: string): unknown };
      const toPath = (url as { fileURLToPath(u: URL): string }).fileURLToPath;
      fonts.registerFromPath(toPath(allura), MAP_CURSIVE);
      fonts.registerFromPath(toPath(caps), MAP_CAPS);
      done();
    })
    .catch(() => {
      started = false;
    });
}
