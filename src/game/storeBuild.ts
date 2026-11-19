/**
 * Run 257: App Store build switch. Build the store version with VITE_STORE_BUILD=1 (and VITE_AUTH_ENABLED=false to
 * drop the "Sign in" link, see docs/appstore-ready.md). In a store build the hidden dev tools are gone for good:
 * Payton's secret wand (5 taps top-left / ?wand=1), the F2 developer panel and the ?dev=1 cheat button.
 * The normal web build (deploy-hp.sh) does not set it, so nothing changes on numera.hppth.com.
 */
export function storeBuildFlag(v: string | undefined): boolean {
  return v === "1" || v === "true";
}
export const STORE_BUILD: boolean = storeBuildFlag(import.meta.env?.VITE_STORE_BUILD as string | undefined);
