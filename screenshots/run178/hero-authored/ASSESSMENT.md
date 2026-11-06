# Authored hero: local prototype, NOT approved or deployed

## Reference measurements
- Concept 598 x 872 pixels.
- Portrait cropped/inspected at 2x: crown y84, chin y220, belt y452, sole y837.
- Approximate full hair-to-chin ratio: 753/136 = 5.54 heads.
- Approximate belt-to-floor: 385/753 = 51.1% height.
- Rough shoulder width / head width estimate ~1.84. Manual landmarks, not exact metrology.

## Approach
New original Blender-lofted low-poly GLB, 14 joint-local body batches, about 2,645 triangles before the final count. Body is attached to existing Humanoid joints; original sword/shield/item nodes are copied. This is not an anatomically polished authored character matching the reference. Procedural lofting still has a strong stylized/block-like look and some hard intersections. Existing item meshes are retained for compatibility.

## Honest visual failures
- Head/hair still read too large and chibi next to the drawing.
- Hair locks and hairline differ significantly; silhouette is spikier than the reference.
- Face/chin/planes remain too rigid and strongly angular; ears are too exposed; eye placement is not the same.
- Cape drape and shoulder silhouette remain too stiff; cream collar/neckline differ.
- Tunic, colors, belt and hanging tail, pendant, bracers, trousers and folded cuffs exist, but exact garment fit does not match.
- Sword is the established runtime mesh, not matching the drawing exactly.
- The silhouette overlay is an incomplete automatic mask, not a claim of precise scale matching. Do not use it as a numerical metric.

## Compatibility / remaining work
- CharLab reference captures work. Latest review files: review-hero-front.jpg, review-hero-face.jpg, review-hero-back.jpg.
- Original saved look/gender is stored by game code but this authored hero does not consume it. Character creator visual fidelity/girl variant therefore NOT preserved.
- Bow, hook, shield, bombs, bottles, flute, horseback, swimming, collision and ledge transitions are NOT all visually/play tested.
- npx tsc --noEmit passed before the final layout-attachment cleanup, and again in log 197459 once that completes.
- npm test: 431/431 passed, 0 failed (log 197449).
- Save/browser round-trip and in-game screenshots failed/timeouts; see browser logs and terminal reports. Do not ship this prototype.
- Blender 4.5.3 installed only under /workspace/blender. No push, deploy, or service restart.

## Suggested next modeling direction
A genuine sculpt/blockout with integrated hair planes, non-angular eye sockets and a more coherent full-body silhouette by an artist, rather than further primitive tweak passes. Re-examine the full model at every stage using reference side/face views. Do not continue reducing HEAD_K alone.

## Final observed failures, 6 Nov CST
- qa-save-roundtrip.mjs attempted twice. Both timed out at `inWorld`, `page.waitForFunction`, before first assertion. No RESULT ok. Saves not verified in this browser pass.
- In-game harness did not reach valid four-motion completion. `ingame-view.png` is a black failure frame retained explicitly, not a usable in-game preview.
- Do not deploy or offer this as a complete hero replacement. Later agent must debug world screen mounting and then verify items, creator variants, saved games, ground/animation on iPad.
