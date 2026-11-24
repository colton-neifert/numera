/** Small Xbox-style button prompts, shown when a controller is the active device. */
const FACE: Record<string, { bg: string; fg: string; label: string }> = {
  A: { bg: "#2e8f4a", fg: "#fff", label: "A" },
  B: { bg: "#c43c2c", fg: "#fff", label: "B" },
  X: { bg: "#2a5fb8", fg: "#fff", label: "X" },
  Y: { bg: "#d4a017", fg: "#1a1408", label: "Y" },
};

const PILL = new Set(["D-pad", "LB", "RB", "LT", "RT", "LS", "RS", "Start", "View", "MENU"]);

export function XboxGlyph({
  name,
  size = "sm",
}: {
  name: string;
  size?: "sm" | "md";
}) {
  const n = name === "MENU" || name === "Menu" ? "Start" : name;
  const box = size === "md" ? "h-5 min-w-5 px-1 text-[11px]" : "h-4 min-w-4 px-0.5 text-[9px]";
  if (FACE[n]) {
    const c = FACE[n]!;
    return (
      <span
        className={`inline-flex ${box} items-center justify-center rounded-full font-bold leading-none`}
        style={{ background: c.bg, color: c.fg }}
        aria-label={`Button ${c.label}`}
      >
        {c.label}
      </span>
    );
  }
  if (PILL.has(n) || n === "Start" || n === "View") {
    return (
      <span
        className={`inline-flex ${box} items-center justify-center rounded-sm border border-[#d8d0c0]/70 bg-[#1a1410] font-semibold leading-none text-[#f6f1e6]`}
        aria-label={`Button ${n}`}
      >
        {n}
      </span>
    );
  }
  if (n === "D-pad" || n === "Up" || n === "Down" || n === "Left" || n === "Right") {
    const mark = n === "Up" ? "▲" : n === "Down" ? "▼" : n === "Left" ? "◀" : n === "Right" ? "▶" : "✛";
    return (
      <span
        className={`inline-flex ${box} items-center justify-center rounded-sm bg-[#1a1410] font-semibold leading-none text-[#f6f1e6]`}
        aria-label={n}
      >
        {mark}
      </span>
    );
  }
  return (
    <span className={`inline-flex ${box} items-center justify-center rounded-sm bg-[#1a1410] font-semibold text-[#e8d48a]`}>
      {n}
    </span>
  );
}

export function Prompt({
  btn,
  children,
}: {
  btn: string;
  children?: string;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <XboxGlyph name={btn} />
      {children ? <span>{children}</span> : null}
    </span>
  );
}
