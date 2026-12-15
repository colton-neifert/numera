// Run 450 BACKPACK_PAD: the open Backpack registers a handler here; PadFocusHost offers every menu-mode pad action to
// it first. Return true when the action was handled (so the generic focus-ring navigation skips it).
import type { PadAction } from "./padMap";

export const packPad: { handler: ((a: PadAction) => boolean) | null } = { handler: null };
