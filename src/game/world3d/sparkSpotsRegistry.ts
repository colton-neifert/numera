/**
 * NUM-123: the pickup twinkle registry lives in its own module (no imports) so pickable files can register
 * without importing fx.tsx, which pulled them into an import cycle and left the arrays undefined at load time.
 */

/** Run 346: other things you pick up by hand (bananas, flowers, heartfruit) register here so they twinkle too while ripe. */
export type SparkSpot = { x: number; y: number; z: number; ready: () => boolean };
export const sparkSpots: SparkSpot[] = [];

/** NUM-123: sources that list many pickables near the hero each frame (wild forage), so they twinkle too. */
export type SparklePoint = { x: number; z: number; y0: number };
export const sparkleListers: ((out: SparklePoint[]) => void)[] = [];
