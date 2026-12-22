// NUM-118: the "2-Player Split Screen" button must actually render the Player 2 save picker,
// and the picker must sit above the Backpack / System modals and keep its clicks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const settings = read("src/game/components/SettingsPanel.tsx");
const picker = read("src/game/components/P2ProfilePicker.tsx");

test("NUM-118: clicking 2-Player Split Screen while off opens the Player 2 picker", () => {
  const i = settings.indexOf('data-testid="split-toggle"');
  assert.ok(i >= 0, "split-toggle button missing");
  const btn = settings.slice(i, settings.indexOf("</button>", i));
  assert.match(btn, /else setP2Picker\(true\);/);
});

test("NUM-118: SettingsPanel renders <P2ProfilePicker via createPortal when p2Picker is true", () => {
  assert.match(settings, /import \{ P2ProfilePicker \} from "\.\/P2ProfilePicker";/);
  assert.match(settings, /const \[p2Picker, setP2Picker\] = useState\(false\);/);
  const m = settings.match(
    /\{p2Picker && typeof document !== "undefined"\s*\?\s*createPortal\(\s*<P2ProfilePicker[\s\S]*?\/>,\s*document\.body,?\s*\)\s*:\s*null\}/,
  );
  assert.ok(m, "P2ProfilePicker is not rendered through createPortal when p2Picker is true");
  assert.match(m[0], /onClose=\{\(\) => setP2Picker\(false\)\}/);
  assert.match(m[0], /onJoined=\{\(\) => \{\s*setP2Picker\(false\);\s*onClose\?\.\(\);\s*\}\}/);
});

test("NUM-118: the picker portal renders via createPortal (NUM-131 removed the fake p2Open customizer)", () => {
  const b = settings.indexOf("{p2Picker && typeof document");
  assert.ok(b >= 0, "picker portal should be rendered");
  assert.equal(settings.indexOf('data-testid="p2-look-open"'), -1, "fake Player 2 Look button removed in NUM-131");
});

test("NUM-118: P2ProfilePicker uses z-[400] so it appears above the Backpack / System modal", () => {
  const i = picker.indexOf('data-testid="p2-profile-picker"');
  assert.ok(i >= 0);
  const overlay = picker.slice(picker.lastIndexOf("<div", i), picker.indexOf(">", i));
  assert.match(overlay, /fixed inset-0 z-\[400\]/);
  assert.doesNotMatch(overlay, /\bz-50\b/);
});

test("NUM-118: P2ProfilePicker stops pointer-down propagation so it never loses clicks", () => {
  const i = picker.indexOf('data-testid="p2-profile-picker"');
  const overlay = picker.slice(picker.lastIndexOf("<div", i), picker.indexOf("onClick=", i));
  assert.match(overlay, /onPointerDown=\{\(e\) => e\.stopPropagation\(\)\}/);
});
