import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import {
  detectQuality,
  settingsFor,
  isTouchSafeDevice,
  readQualityOverride,
  resetQualityCache,
} from "../src/game/quality.ts";

describe("quality tiers", () => {
  beforeEach(() => resetQualityCache());

  it("?quality=high wins over a soft renderer", () => {
    assert.equal(detectQuality({ search: "?quality=high", renderer: "SwiftShader" }), "high");
  });

  it("?gfx=low still works as a legacy alias", () => {
    assert.equal(detectQuality({ search: "?gfx=low", renderer: "Apple M5 Max" }), "low");
  });

  it("localStorage override is used when the URL is empty", () => {
    const store = { "numera.quality": "high" };
    assert.equal(
      detectQuality({ search: "", storageGet: (k) => store[k] ?? null, renderer: "SwiftShader" }),
      "high",
    );
  });

  it("iPad stays low on Auto even with an Apple GPU name", () => {
    assert.equal(
      detectQuality({
        userAgent: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)",
        maxTouchPoints: 5,
        coarsePointer: true,
        renderer: "Apple GPU",
      }),
      "low",
    );
    assert.equal(isTouchSafeDevice({ userAgent: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)" }), true);
  });

  it("a MacBook with a real GPU goes high", () => {
    assert.equal(
      detectQuality({
        maxTouchPoints: 0,
        coarsePointer: false,
        desktop: true,
        renderer: "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Max, Unmaskable)",
      }),
      "high",
    );
  });

  it("SwiftShader / software stays low", () => {
    assert.equal(detectQuality({ desktop: true, renderer: "Google SwiftShader" }), "low");
    assert.equal(detectQuality({ desktop: true, renderer: "llvmpipe (LLVM 15, 256 bits)" }), "low");
  });

  it("high settings raise distance, shadows, AA, pixel ratio and foliage hooks", () => {
    const low = settingsFor("low");
    const high = settingsFor("high", { devicePixelRatio: 2 });
    assert.equal(low.drawDistance, 2600);
    assert.equal(low.shadowMapSize, 512);
    assert.equal(low.antialias, false);
    assert.equal(low.msaa, 0);
    assert.equal(low.pixelRatio, 0.5);
    assert.ok(high.drawDistance > low.drawDistance);
    assert.ok(high.shadowMapSize > low.shadowMapSize);
    assert.equal(high.antialias, true);
    assert.equal(high.msaa, 4);
    assert.equal(high.pixelRatio, 2);
    assert.ok(high.grassDensity > low.grassDensity);
    assert.ok(high.foliageDensity > low.foliageDensity);
  });

  it("readQualityOverride prefers ?quality= over storage", () => {
    assert.equal(
      readQualityOverride({ search: "?quality=low", storageGet: () => "high" }),
      "low",
    );
  });
});
