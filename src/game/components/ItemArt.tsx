import { HERO_OUTFITS } from "../heroOutfits";
import { MIX_DEFS, mixArt } from "../mixes";
import { ITEM_ICONS_76 } from "./itemIcons76";
import { pantryArt } from "../pantry";
/** Faceted polygon item portraits — readable silhouettes with marks, not baby toys. */

const ITEMS: Record<string, { bg: string; draw: string }> = {
  sword: {
    bg: "#2a2218",
    draw: `
      <polygon points="48,6 54,18 52,64 44,64 42,18" fill="#8a949c"/>
      <polygon points="48,8 51,16 50,62 46,62" fill="#e8eef4"/>
      <polygon points="47,20 48,20 48,58 47,58" fill="#9aa4b0"/>
      <polygon points="22,62 34,66 44,64 44,70 26,74" fill="#c9a227"/>
      <polygon points="74,62 62,66 52,64 52,70 70,74" fill="#c9a227"/>
      <polygon points="30,64 66,64 64,70 32,70" fill="#e8d48a"/>
      <polygon points="44,70 52,70 53,88 43,88" fill="#6a4a28"/>
      <polygon points="45,72 47,72 47,86 45,86" fill="#3a2414"/>
      <polygon points="49,72 51,72 51,86 49,86" fill="#3a2414"/>
      <polygon points="42,88 54,88 52,94 44,94" fill="#c9a227"/>
    `,
  },
  shield: {
    bg: "#2a2218",
    draw: `
      <polygon points="48,10 66,16 78,32 82,48 78,64 66,80 48,86 30,80 18,64 14,48 18,32 30,16" fill="#4a3020"/>
      <polygon points="48,16 62,21 72,34 76,48 72,62 62,75 48,80 34,75 24,62 20,48 24,34 34,21" fill="#c4a06a"/>
      <polygon points="46,18 50,18 50,78 46,78" fill="#a07840"/>
      <polygon points="28,46 68,46 68,50 28,50" fill="#a07840"/>
      <polygon points="48,48 58,42 62,48 58,54 48,58 38,54 34,48 38,42" fill="#8a9098"/>
      <polygon points="48,44 54,48 48,52 42,48" fill="#d8e0ea"/>
      <polygon points="48,22 51,22 51,28 48,28" fill="#6a7078"/>
      <polygon points="48,68 51,68 51,74 48,74" fill="#6a7078"/>
      <polygon points="26,46 32,46 32,50 26,50" fill="#6a7078"/>
      <polygon points="64,46 70,46 70,50 64,50" fill="#6a7078"/>
    `,
  },
  boom: {
    bg: "#2a2218",
    draw: `
      <path d="M22 70 Q18 36 48 22 Q78 36 74 70" stroke="#6a4a28" stroke-width="14" fill="none" stroke-linecap="round"/>
      <path d="M22 70 Q20 40 48 28 Q76 40 74 70" stroke="#c4a06a" stroke-width="7" fill="none" stroke-linecap="round"/>
      <polygon points="16,66 28,62 24,76" fill="#8a6238"/>
      <polygon points="80,66 68,62 72,76" fill="#8a6238"/>
    `,
  },
  bomb: {
    bg: "#2a2218",
    draw: `
      <circle cx="46" cy="52" r="28" fill="#1a1a18"/>
      <circle cx="46" cy="52" r="24" fill="#2c2c2a"/>
      <ellipse cx="38" cy="44" rx="10" ry="7" fill="#4a4a46"/>
      <rect x="40" y="22" width="12" height="10" rx="2" fill="#6a5428"/>
      <polygon points="50,24 62,12 66,16 54,28" fill="#c4a070"/>
      <circle cx="66" cy="12" r="5" fill="#ffb060"/>
      <circle cx="66" cy="12" r="2.4" fill="#fff4d0"/>
    `,
  },
  axe: {
    bg: "#2a2218",
    draw: `
      <polygon points="42,14 54,14 56,86 40,86" fill="#6a4a28"/>
      <polygon points="44,16 50,16 51,84 43,84" fill="#c4a06a"/>
      <polygon points="45,48 49,48 49,72 45,72" fill="#8a6238"/>
      <polygon points="45,22 49,22 49,28 45,28" fill="#8a6238"/>
      <polygon points="52,18 88,12 90,38 52,48" fill="#8a9098"/>
      <polygon points="52,20 78,16 80,28 52,36" fill="#d8e0ea"/>
      <polygon points="80,16 88,14 88,34 80,36" fill="#c8d0d8"/>
      <polygon points="52,40 70,36 68,44 52,46" fill="#6a7078"/>
      <polygon points="38,82 58,82 56,90 40,90" fill="#c9a227"/>
    `,
  },
  bow: {
    bg: "#2a2218",
    draw: `
      <path d="M36 10 Q12 48 36 86" stroke="#5a3a22" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M36 12 Q18 48 36 84" stroke="#c4a06a" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M36 12 L36 84" stroke="#efe6d4" stroke-width="1.8" fill="none"/>
      <polygon points="30,8 42,8 40,16 32,16" fill="#6a4a28"/>
      <polygon points="30,80 42,80 40,88 32,88" fill="#6a4a28"/>
      <polygon points="40,44 52,40 52,56 40,52" fill="#8a6238"/>
    `,
  },
  arrows: {
    bg: "#2a2218",
    draw: `
      <path d="M24 82 Q42 50 62 16" stroke="#6a4a28" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M24 82 Q42 50 62 16" stroke="#c4a06a" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <polygon points="56,12 74,8 64,26" fill="#c8d0d8"/>
      <polygon points="60,14 70,12 64,22" fill="#eef2f6"/>
      <polygon points="18,74 10,88 28,80" fill="#efe6d4"/>
      <polygon points="22,70 12,82 30,76" fill="#d8c8a8"/>
    `,
  },
  seed: {
    bg: "#2a2218",
    draw: `
      <ellipse cx="48" cy="58" rx="20" ry="24" fill="#6a4a22"/>
      <ellipse cx="48" cy="58" rx="16" ry="20" fill="#c4a06a"/>
      <ellipse cx="42" cy="50" rx="7" ry="9" fill="#e8d4a8"/>
      <path d="M48 36 Q56 22 66 16" stroke="#5a3a1a" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M58 18 Q70 12 74 22 Q66 24 58 18" fill="#3d7a32"/>
      <path d="M62 16 Q70 14 72 20 Q66 20 62 16" fill="#6aaa48"/>
    `,
  },
  sling: {
    bg: "#2a2218",
    draw: `
      <polygon points="42,92 54,92 52,50 44,50" fill="#6a4a28"/>
      <polygon points="44,90 52,90 51,52 45,52" fill="#c4a06a"/>
      <polygon points="44,52 18,16 28,10 50,46" fill="#6a4a28"/>
      <polygon points="48,50 52,46 78,10 68,16" fill="#6a4a28"/>
      <polygon points="22,18 30,14 46,42 40,44" fill="#c4a06a"/>
      <polygon points="74,18 66,14 50,42 56,44" fill="#c4a06a"/>
      <path d="M24 16 L48 38 L72 16" stroke="#3a2414" stroke-width="2.4" fill="none"/>
      <polygon points="40,34 56,34 54,46 42,46" fill="#5a3a22"/>
    `,
  },
  whistle: {
    bg: "#1c2418",
    draw: `
      <ellipse cx="44" cy="54" rx="26" ry="16" fill="#8a6a40"/>
      <ellipse cx="44" cy="52" rx="23" ry="13" fill="#d8c48a"/>
      <polygon points="60,46 86,40 88,52 62,60" fill="#c9a227"/>
      <ellipse cx="40" cy="52" rx="5" ry="3" fill="#2a2018"/>
      <circle cx="20" cy="22" r="3" fill="#ffe56a"/><circle cx="72" cy="20" r="2.5" fill="#ffe56a"/>
      <circle cx="82" cy="72" r="3" fill="#ffe56a"/><circle cx="16" cy="76" r="2.5" fill="#ffe56a"/>
    `,
  },
  flute: {
    // NUM-116: the hero's Harp (was the Reed Flute).
    bg: "#2a2218",
    draw: `
      <polygon points="22,78 30,80 36,20 24,18" fill="#8a5828"/>
      <polygon points="25,74 29,75 33,23 28,22" fill="#c9924e"/>
      <path d="M30,20 Q44,4 72,14 Q80,18 76,26 L70,24 Q72,18 60,14 Q44,12 35,24 Z" fill="#c08a48"/>
      <polygon points="72,16 79,18 74,78 67,78" fill="#b07a3c"/>
      <circle cx="75" cy="16" r="5" fill="#e0b060"/>
      <polygon points="20,76 76,78 75,86 19,84" fill="#8a5828"/>
      <line x1="38" y1="20" x2="37" y2="77" stroke="#f4ecd8" stroke-width="1.6"/>
      <line x1="45" y1="17" x2="44" y2="77" stroke="#f4ecd8" stroke-width="1.6"/>
      <line x1="52" y1="16" x2="51" y2="77" stroke="#f4ecd8" stroke-width="1.6"/>
      <line x1="59" y1="17" x2="58" y2="77" stroke="#f4ecd8" stroke-width="1.6"/>
      <line x1="66" y1="20" x2="65" y2="77" stroke="#f4ecd8" stroke-width="1.6"/>
      <circle cx="84" cy="34" r="3" fill="#ffb3c7"/><rect x="86" y="24" width="1.6" height="10" fill="#ffb3c7"/>
    `,
  },
  compass: {
    bg: "#2a2218",
    draw: `
      <polygon points="48,6 58,8 62,18 54,20 42,20 34,18 38,8" fill="#c9a227"/>
      <polygon points="44,8 52,8 52,18 44,18" fill="#8a6a20"/>
      <polygon points="75.7,36.5 75.7,59.5 59.5,75.7 36.5,75.7 20.3,59.5 20.3,36.5 36.5,20.3 59.5,20.3" fill="#c9a227"/>
      <polygon points="70,38 70,58 58,70 38,70 26,58 26,38 38,26 58,26" fill="#6a5018"/>
      <polygon points="66,40 66,56 56,66 40,66 30,56 30,40 40,30 56,30" fill="#d8c890"/>
      <polygon points="64,42 64,54 54,64 42,64 32,54 32,42 42,32 54,32" fill="#efe6d4"/>
      <polygon points="48,28 50,30 50,34 46,34 46,30" fill="#5a3a22"/>
      <polygon points="48,62 50,66 46,66" fill="#5a3a22"/>
      <polygon points="66,46 70,48 66,50" fill="#5a3a22"/>
      <polygon points="30,46 26,48 30,50" fill="#5a3a22"/>
      <polygon points="58,34 60,36 56,36" fill="#8a6238"/>
      <polygon points="38,34 40,36 36,36" fill="#8a6238"/>
      <polygon points="58,60 60,58 56,58" fill="#8a6238"/>
      <polygon points="38,60 40,58 36,58" fill="#8a6238"/>
      <polygon points="48,30 54,48 48,48 42,48" fill="#a42828"/>
      <polygon points="48,66 54,48 48,48 42,48" fill="#efe6d4"/>
      <polygon points="48,46 50,48 48,50 46,48" fill="#c9a227"/>
    `,
  },
  key: {
    bg: "#2a2218",
    draw: `
      <polygon points="18,32 38,32 42,38 42,58 38,64 18,64 14,58 14,38" fill="#c9a227"/>
      <polygon points="22,36 34,36 36,40 36,56 34,60 22,60 20,56 20,40" fill="#2a2218"/>
      <polygon points="40,45 86,45 86,53 40,53" fill="#c9a227"/>
      <polygon points="72,53 80,53 80,70 72,70" fill="#e8d48a"/>
      <polygon points="60,53 68,53 68,64 60,64" fill="#e8d48a"/>
      <polygon points="80,45 86,40 86,53" fill="#e8d48a"/>
    `,
  },
  // The Sun Jewel (id "emerald") is orange in the world and its blurb; it used to draw green, the same as a rupee.
  emerald: { bg: "#241a12", draw: `<polygon points="48,10 74,48 48,86 22,48" fill="#8a3a10"/><polygon points="48,10 62,48 48,86" fill="#c0581a"/><polygon points="48,10 56,48 48,78" fill="#e07a28"/><polygon points="36,40 48,34 60,40 48,52" fill="#ffd0a0"/>` },
  ruby: { bg: "#241818", draw: `<polygon points="48,10 74,48 48,86 22,48" fill="#7a1818"/><polygon points="48,10 62,48 48,86" fill="#a42828"/><polygon points="48,10 56,48 48,78" fill="#d05050"/><polygon points="36,40 48,34 60,40 48,52" fill="#f0a0a0"/>` },
  sapphire: { bg: "#141824", draw: `<polygon points="48,10 74,48 48,86 22,48" fill="#1a4a7a"/><polygon points="48,10 62,48 48,86" fill="#2a6a9a"/><polygon points="48,10 56,48 48,78" fill="#4a90c4"/><polygon points="36,40 48,34 60,40 48,52" fill="#a8d0f0"/>` },
  apple: {
    bg: "#2a2218",
    draw: `
      <polygon points="48,28 68,36 76,54 68,74 48,84 28,74 20,54 28,36" fill="#a42828"/>
      <polygon points="48,28 60,36 66,52 58,70 48,78" fill="#c45c38"/>
      <polygon points="36,40 44,36 46,50 38,54" fill="#d87850"/>
      <polygon points="46,16 50,16 50,30 46,30" fill="#5a3a22"/>
      <polygon points="50,18 70,12 64,28 50,24" fill="#3d6a32"/>
      <polygon points="52,18 64,16 60,24 52,22" fill="#5a8a48"/>
    `,
  },
  mushroom: {
    bg: "#2a2218",
    draw: `
      <polygon points="38,52 58,52 60,84 36,84" fill="#efe6d4"/>
      <polygon points="42,56 54,56 54,80 42,80" fill="#d8c8a8"/>
      <polygon points="16,48 32,28 48,20 64,28 80,48 70,56 26,56" fill="#a42828"/>
      <polygon points="24,46 36,30 48,24 60,30 72,46 64,52 32,52" fill="#c45c58"/>
      <polygon points="28,42 36,36 40,44 32,48" fill="#efe6d4"/>
      <polygon points="54,34 62,38 58,46 50,42" fill="#efe6d4"/>
    `,
  },
  fish: {
    bg: "#2a2218",
    draw: `
      <polygon points="12,48 28,28 56,24 72,40 72,56 56,72 28,68" fill="#5a8890"/>
      <polygon points="18,48 32,34 54,30 68,44 68,52 54,66 32,62" fill="#7aa8b0"/>
      <polygon points="72,40 92,28 86,48 92,68 72,56" fill="#5a8890"/>
      <polygon points="76,42 86,34 84,48 86,62 76,54" fill="#7aa8b0"/>
      <polygon points="40,28 52,12 56,28" fill="#4a7078"/>
      <polygon points="22,44 28,44 28,50 22,50" fill="#1a1410"/>
    `,
  },
  cooked: {
    bg: "#2a2218",
    draw: `
      <polygon points="12,48 28,28 56,24 72,40 72,56 56,72 28,68" fill="#a84828"/>
      <polygon points="18,48 32,34 54,30 68,44 68,52 54,66 32,62" fill="#c46838"/>
      <polygon points="72,40 92,28 86,48 92,68 72,56" fill="#a84828"/>
      <polygon points="40,28 52,12 56,28" fill="#8a3818"/>
    `,
  },
  // Run 157 PANTRY foods.
  banana: {
    bg: "#2a2218",
    draw: `
      <polygon points="20,30 30,52 46,70 66,78 82,74 84,68 66,68 48,58 34,42 28,26" fill="#d8b020"/>
      <polygon points="26,30 34,48 50,62 68,70 80,70 66,64 50,54 38,40 30,28" fill="#f6d84a"/>
      <polygon points="22,22 30,22 30,30 22,30" fill="#5a3a22"/>
      <polygon points="82,68 88,70 86,76 82,74" fill="#4a3018"/>
    `,
  },
  flower: {
    bg: "#2a2218",
    draw: `
      <polygon points="46,52 50,52 52,90 44,90" fill="#3d6a32"/>
      <polygon points="50,72 68,62 64,72 52,78" fill="#5a8a48"/>
      <polygon points="48,14 58,26 48,36 38,26" fill="#e88ab0"/>
      <polygon points="70,30 66,44 52,44 58,30" fill="#e88ab0"/>
      <polygon points="26,30 38,30 44,44 30,44" fill="#e88ab0"/>
      <polygon points="38,52 44,44 52,44 58,52 48,60" fill="#d86a98"/>
      <polygon points="42,34 54,34 56,44 48,48 40,44" fill="#ffd54a"/>
    `,
  },
  bakedApple: {
    bg: "#2a2218",
    draw: `
      <polygon points="14,70 82,70 74,82 22,82" fill="#8a6238"/>
      <polygon points="48,30 68,38 74,54 66,70 48,74 30,70 22,54 28,38" fill="#8a3a1a"/>
      <polygon points="48,30 60,38 64,52 58,68 48,72" fill="#a8542a"/>
      <polygon points="40,40 56,40 52,48 44,48" fill="#e8c070"/>
      <polygon points="46,18 50,18 50,32 46,32" fill="#4a2a18"/>
      <polygon points="30,14 34,6 38,14" fill="#efe6d4" opacity="0.6"/>
      <polygon points="60,16 64,8 68,16" fill="#efe6d4" opacity="0.6"/>
    `,
  },
  roastBanana: {
    bg: "#2a2218",
    draw: `
      <polygon points="20,30 30,52 46,70 66,78 82,74 84,68 66,68 48,58 34,42 28,26" fill="#5a3a18"/>
      <polygon points="28,34 36,48 50,60 66,66 76,66 62,60 50,52 40,42" fill="#e8b048"/>
      <polygon points="40,44 50,52 46,54 38,48" fill="#c47828"/>
      <polygon points="56,58 66,62 62,64 54,62" fill="#c47828"/>
      <polygon points="30,14 34,6 38,14" fill="#efe6d4" opacity="0.6"/>
    `,
  },
  skewer: {
    bg: "#2a2218",
    draw: `
      <polygon points="14,84 84,14 88,18 18,88" fill="#c4a06a"/>
      <polygon points="22,58 34,50 46,58 40,66 28,66" fill="#a42828"/>
      <polygon points="26,60 34,54 42,60 38,64 30,64" fill="#d8a080"/>
      <polygon points="40,40 52,32 64,40 58,48 46,48" fill="#a42828"/>
      <polygon points="44,42 52,36 60,42 56,46 48,46" fill="#d8a080"/>
      <polygon points="58,22 70,14 82,22 76,30 64,30" fill="#a42828"/>
      <polygon points="62,24 70,18 78,24 74,28 66,28" fill="#d8a080"/>
    `,
  },
  meat: {
    bg: "#2a2218",
    draw: `
      <polygon points="40,42 52,28 78,26 90,42 88,62 70,80 46,78 36,62" fill="#8a3020"/>
      <polygon points="46,44 56,32 76,32 86,44 84,60 68,74 48,72 40,58" fill="#c45038"/>
      <polygon points="58,40 76,38 80,50 68,58 54,52" fill="#e07850"/>
      <polygon points="8,46 16,40 40,46 36,58 16,60 6,54" fill="#efe6d4"/>
      <ellipse cx="10" cy="42" rx="8" ry="9" fill="#d8ccb0"/>
      <ellipse cx="10" cy="58" rx="8" ry="9" fill="#cfc4aa"/>
    `,
  },
  roastMeat: {
    bg: "#2a2218",
    draw: `
      <polygon points="22,58 34,36 58,28 78,40 82,58 70,78 40,82 22,70" fill="#5a2414"/>
      <polygon points="30,58 40,42 58,36 74,46 76,58 66,74 42,76 30,66" fill="#a44828"/>
      <polygon points="40,50 68,46 64,54 38,56" fill="#3a1c10"/>
      <polygon points="38,60 70,56 66,64 36,66" fill="#3a1c10"/>
      <polygon points="18,50 26,46 22,62 14,64" fill="#efe6d4"/>
    `,
  },
  bone: {
    bg: "#2a2218",
    draw: `
      <polygon points="16,40 28,28 40,36 70,58 82,70 78,80 66,72 36,50 24,52" fill="#e8dcc0"/>
      <polygon points="14,32 24,22 32,28 22,42" fill="#efe6d4"/>
      <polygon points="22,48 32,44 28,56 16,54" fill="#efe6d4"/>
      <polygon points="70,64 82,62 88,74 76,80" fill="#efe6d4"/>
      <polygon points="64,74 76,70 80,84 68,84" fill="#d8ccb0"/>
    `,
  },
  horn: {
    bg: "#2a2218",
    draw: `
      <polygon points="22,78 30,70 48,40 62,20 78,12 80,22 68,32 52,54 36,78" fill="#c4a06a"/>
      <polygon points="30,70 48,42 58,28 70,22 62,32 50,52 38,72" fill="#e8c48a"/>
      <polygon points="22,78 36,78 32,88 18,86" fill="#8a6238"/>
    `,
  },
  tooth: {
    bg: "#2a2218",
    draw: `
      <polygon points="30,78 36,28 48,14 60,28 66,78 56,86 40,86" fill="#f2ead4"/>
      <polygon points="38,70 48,24 58,70 52,80 44,80" fill="#fff8e8"/>
      <polygon points="36,28 48,18 48,30" fill="#e8dcc0"/>
    `,
  },
  scale: {
    bg: "#2a2218",
    draw: `
      <polygon points="50,10 74,28 82,56 66,82 50,92 34,82 18,56 26,28" fill="#2a4a24"/>
      <polygon points="50,16 70,30 76,54 62,78 50,86 38,78 24,54 30,30" fill="#3a6a30"/>
      <polygon points="50,22 66,34 70,52 60,72 50,78 40,72 30,52 34,34" fill="#5a9a48"/>
      <polygon points="50,24 56,40 54,62 50,84 46,62 44,40" fill="#8aba60"/>
    `,
  },
    heartfruit: {
    bg: "#2a1a22",
    draw: `
      <circle cx="50" cy="50" r="40" fill="#ff6a8a" opacity="0.18"/>
      <polygon points="50,86 20,56 18,40 26,28 38,24 50,32 62,24 74,28 82,40 80,56" fill="#c8183e"/>
      <polygon points="50,80 26,56 24,42 30,32 40,30 50,38" fill="#e8304e"/>
      <polygon points="32,36 40,32 44,40 36,46" fill="#ffd0da"/>
      <polygon points="60,42 64,40 66,46 62,48" fill="#ffd0da" opacity="0.7"/>
      <polygon points="48,32 50,14 54,14 53,32" fill="#4a3a20"/>
      <polygon points="54,18 72,10 76,18 60,24" fill="#4a9a3a"/>
    `,
  },
  // Run 502 RANCH (NUM-58): eggs and bottled drinks.
  egg: {
    bg: "#2a2218",
    draw: [
      '<ellipse cx="48" cy="52" rx="22" ry="30" fill="#c8b898"/>',
      '<ellipse cx="48" cy="51" rx="19" ry="27" fill="#f6efdc"/>',
      '<ellipse cx="41" cy="40" rx="6" ry="9" fill="#fffaf0"/>',
    ].join(""),
  },
  friedEgg: {
    bg: "#2a2218",
    draw: [
      '<ellipse cx="48" cy="54" rx="36" ry="26" fill="#d8c8a0"/>',
      '<ellipse cx="48" cy="52" rx="34" ry="24" fill="#fbf6e8"/>',
      '<ellipse cx="30" cy="64" rx="12" ry="8" fill="#fbf6e8"/>',
      '<ellipse cx="68" cy="40" rx="10" ry="8" fill="#fbf6e8"/>',
      '<circle cx="50" cy="52" r="14" fill="#d8901c"/>',
      '<circle cx="50" cy="51" r="12" fill="#f4b42a"/>',
      '<circle cx="46" cy="47" r="4" fill="#ffe08a"/>',
    ].join(""),
  },
  milk: {
    bg: "#2a2218",
    draw: [
      '<polygon points="40,10 56,10 56,18 40,18" fill="#c8a060"/>',
      '<polygon points="43,18 53,18 53,32 43,32" fill="#cfe4ee"/>',
      '<polygon points="30,36 66,36 62,86 34,86" fill="#9fb8c8"/>',
      '<polygon points="34,40 62,40 59,82 37,82" fill="#f8f4ea"/>',
      '<polygon points="38,44 44,44 42,74 37,72" fill="#ffffff"/>',
      '<polygon points="32,36 64,36 58,30 38,30" fill="#cfe4ee"/>',
    ].join(""),
  },
  bottleTea: {
    bg: "#2a2218",
    draw: [
      '<polygon points="40,10 56,10 56,18 40,18" fill="#c8a060"/>',
      '<polygon points="43,18 53,18 53,32 43,32" fill="#cfe4ee"/>',
      '<polygon points="30,36 66,36 62,86 34,86" fill="#9fb8c8"/>',
      '<polygon points="34,40 62,40 59,82 37,82" fill="#b8743a"/>',
      '<polygon points="34,40 62,40 61,50 35,50" fill="#8a5226"/>',
      '<polygon points="38,54 43,54 42,76 38,74" fill="#d89858"/>',
      '<polygon points="42,28 46,18 50,28" fill="#efe6d4" opacity="0.7"/>',
      '<polygon points="52,28 56,20 60,28" fill="#efe6d4" opacity="0.7"/>',
    ].join(""),
  },
  emptyDrinkBottle: {
    bg: "#2a2218",
    draw: [
      '<polygon points="40,10 56,10 56,18 40,18" fill="#c8a060"/>',
      '<polygon points="43,18 53,18 53,32 43,32" fill="#cfe4ee"/>',
      '<polygon points="30,36 66,36 62,86 34,86" fill="#7f9aaa"/>',
      '<polygon points="34,40 62,40 59,82 37,82" fill="#cfe4ee" opacity="0.55"/>',
      '<polygon points="38,44 43,44 42,76 38,74" fill="#ffffff" opacity="0.8"/>',
    ].join(""),
  },
  flowerTea: {
    bg: "#2a2218",
    draw: `
      <polygon points="22,40 70,40 66,80 26,80" fill="#efe6d4"/>
      <polygon points="26,44 66,44 64,52 28,52" fill="#c47a48"/>
      <polygon points="70,48 82,50 80,66 68,68 68,62 76,60 76,54 70,54" fill="#efe6d4"/>
      <polygon points="40,44 46,40 52,44 46,48" fill="#e88ab0"/>
      <polygon points="34,30 38,20 42,30" fill="#efe6d4" opacity="0.6"/>
      <polygon points="50,28 54,16 58,28" fill="#efe6d4" opacity="0.6"/>
    `,
  },
  wood: {
    bg: "#2a2218",
    draw: `
      <polygon points="8,28 78,12 88,28 18,44" fill="#c4a06a"/>
      <polygon points="12,30 74,16 80,24 18,38" fill="#d8b87a"/>
      <polygon points="8,36 18,44 18,52 8,44" fill="#efe6d4"/>
      <polygon points="14,50 84,34 94,50 24,66" fill="#6a4a28"/>
      <polygon points="18,52 80,38 86,46 24,60" fill="#8a6238"/>
    `,
  },
  rupee: { bg: "#2a2218", draw: `<polygon points="48.0,6.0 57.9,38.1 90.0,48.0 57.9,57.9 48.0,90.0 38.1,57.9 6.0,48.0 38.1,38.1" fill="#c9741a"/><polygon points="48.0,22.0 54.0,42.0 74.0,48.0 54.0,54.0 48.0,74.0 42.0,54.0 22.0,48.0 42.0,42.0" fill="#f2a33c"/><polygon points="42.0,29.0 44.3,37.7 53.0,40.0 44.3,42.3 42.0,51.0 39.7,42.3 31.0,40.0 39.7,37.7" fill="#ffe6a8"/>` },
  map: {
    bg: "#2a2218",
    draw: `
      <polygon points="12,24 36,18 60,26 84,18 88,70 60,78 36,70 16,76" fill="#c4a06a"/>
      <polygon points="16,28 36,22 58,30 80,22 84,66 60,74 36,66 20,72" fill="#e8d8b0"/>
      <polygon points="28,36 52,32 48,40 24,44" fill="#8a5a32"/>
      <polygon points="30,48 70,42 68,48 28,54" fill="#c4a06a"/>
      <polygon points="40,56 58,52 56,64 38,68" fill="#6a8a48"/>
    `,
  },
  tunic: {
    bg: "#2a2218",
    draw: `
      <polygon points="30,14 42,10 48,18 54,10 66,14 82,30 72,40 66,34 70,84 26,84 30,34 24,40 14,30" fill="#2f7a2e"/>
      <polygon points="42,10 48,18 54,10 52,22 44,22" fill="#e8d8b0"/>
      <polygon points="34,36 62,36 64,80 32,80" fill="#3a9238"/>
      <polygon points="28,52 68,52 68,58 28,58" fill="#5a3a22"/>
      <polygon points="44,50 52,50 52,60 44,60" fill="#c9a227"/>
    `,
  },
  waterSuit: {
    bg: "#2a2218",
    draw: `
      <polygon points="30,14 42,10 48,18 54,10 66,14 82,30 72,40 66,34 66,84 30,84 30,34 24,40 14,30" fill="#1f6a6a"/>
      <polygon points="42,10 48,18 54,10 52,24 44,24" fill="#9ad8c8"/>
      <polygon points="34,36 62,36 62,80 34,80" fill="#2f8a84"/>
      <polygon points="30,52 66,52 66,58 30,58" fill="#5a3a22"/>
      <polygon points="44,50 52,50 52,60 44,60" fill="#c9a227"/>
    `,
  },
  heatSuit: {
    bg: "#2a2218",
    draw: `
      <polygon points="30,14 42,10 48,18 54,10 66,14 82,30 72,40 66,34 66,84 30,84 30,34 24,40 14,30" fill="#8a2020"/>
      <polygon points="42,10 48,18 54,10 52,24 44,24" fill="#f0a060"/>
      <polygon points="34,36 62,36 62,80 34,80" fill="#b23a2a"/>
      <polygon points="30,52 66,52 66,58 30,58" fill="#5a3a22"/>
      <polygon points="44,50 52,50 52,60 44,60" fill="#c9a227"/>
    `,
  },
  flippers: {
    bg: "#2a2218",
    draw: `
      <polygon points="14,20 36,14 42,40 40,84 28,90 10,84 8,40" fill="#1a7a8a"/>
      <polygon points="18,24 32,20 36,40 34,80 26,84 14,80 13,42" fill="#2fb6c8"/>
      <polygon points="20,44 30,42 31,78 21,78" fill="#7ae0ea"/>
      <polygon points="14,20 36,14 38,26 16,30" fill="#e8c040"/>
      <polygon points="60,14 82,20 88,40 86,84 68,90 56,84 54,40" fill="#1a7a8a"/>
      <polygon points="64,20 78,24 83,42 82,80 70,84 62,80 60,40" fill="#2fb6c8"/>
      <polygon points="66,42 76,44 75,78 65,78" fill="#7ae0ea"/>
      <polygon points="60,14 82,20 80,30 58,26" fill="#e8c040"/>
    `,
  },
  freeze: {
    bg: "#2a2218",
    draw: `
      <polygon points="44,6 56,6 56,16 44,16" fill="#c9a227"/>
      <polygon points="50,14 78,26 90,52 78,80 50,92 22,80 10,52 22,26" fill="#c9a227"/>
      <polygon points="50,22 72,31 82,52 72,74 50,84 28,74 18,52 28,31" fill="#bfe8ff"/>
      <polygon points="48,30 52,30 52,54 48,54" fill="#5a3a10"/>
      <polygon points="50,50 68,56 66,60 48,54" fill="#5a3a10"/>
      <polygon points="30,36 36,34 34,40" fill="#ffffff"/>
    `,
  },
  goggles: {
    bg: "#2a2218",
    draw: `
      <polygon points="6,44 18,40 18,52 6,56" fill="#5a3a22"/>
      <polygon points="94,44 82,40 82,52 94,56" fill="#5a3a22"/>
      <polygon points="14,34 30,26 46,34 46,62 30,70 14,62" fill="#8a6a2a"/>
      <polygon points="54,34 70,26 86,34 86,62 70,70 54,62" fill="#8a6a2a"/>
      <polygon points="19,37 30,31 41,37 41,59 30,65 19,59" fill="#3ad8a8"/>
      <polygon points="59,37 70,31 81,37 81,59 70,65 59,59" fill="#3ad8a8"/>
      <polygon points="22,40 30,36 34,40 26,46" fill="#c8fff0"/>
      <polygon points="62,40 70,36 74,40 66,46" fill="#c8fff0"/>
      <polygon points="44,42 56,42 56,50 44,50" fill="#c9a227"/>
    `,
  },
  lantern: {
    bg: "#2a2218",
    draw: `
      <polygon points="36,8 60,8 62,16 34,16" fill="#6a6a70"/>
      <polygon points="42,4 54,4 54,10 42,10" fill="#c9a227"/>
      <polygon points="28,16 68,16 72,24 24,24" fill="#4a4a50"/>
      <polygon points="26,24 70,24 74,68 22,68" fill="#4a4a50"/>
      <polygon points="32,28 44,28 44,64 32,64" fill="#e8c070"/>
      <polygon points="52,28 64,28 64,64 52,64" fill="#e8c070"/>
      <polygon points="38,36 42,32 46,48 40,50" fill="#fff4d0"/>
      <polygon points="22,68 74,68 70,78 26,78" fill="#4a4a50"/>
    `,
  },
  bottle: {
    bg: "#2a2218",
    draw: `
      <polygon points="38,14 58,14 58,22 38,22" fill="#5a3a22"/>
      <polygon points="42,22 54,22 54,36 42,36" fill="#d8e8ea"/>
      <polygon points="28,40 68,40 64,86 32,86" fill="#6a1818"/>
      <polygon points="32,44 64,44 60,82 36,82" fill="#a42828"/>
      <polygon points="36,48 46,48 44,70 36,68" fill="#d05050"/>
      <polygon points="42,36 54,36 62,44 34,44" fill="#d8e8ea"/>
    `,
  },
  pole: {
    bg: "#2a2218",
    draw: `
      <polygon points="18,84 30,78 34,84 22,90" fill="#3a2414"/>
      <polygon points="22,82 32,74 78,14 68,20" fill="#6a4a28"/>
      <polygon points="26,78 34,72 74,18 66,24" fill="#c4a06a"/>
      <polygon points="28,80 36,74 40,78 32,84" fill="#5a3a22"/>
      <polygon points="36,74 44,68 46,72 38,78" fill="#3a2414"/>
      <polygon points="72,16 80,10 82,16 74,22" fill="#9aa2aa"/>
      <path d="M76 18 L76 70" stroke="#f4efe4" stroke-width="2.2" fill="none"/>
      <path d="M76 70 Q76 82 64 82" stroke="#c8ced6" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="M64 82 L68 74" stroke="#c8ced6" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    `,
  },
  heart: {
    bg: "#2a1a18",
    draw: `
      <polygon points="48,84 16,50 14,32 24,20 38,18 48,28 58,18 72,20 82,32 80,50" fill="#7a1818"/>
      <polygon points="48,78 20,48 19,33 27,24 38,23 48,33 58,23 69,24 77,33 76,48" fill="#c43030"/>
      <polygon points="28,30 38,26 40,36 30,42" fill="#f08080"/>
      <polygon points="48,78 48,33 58,23 69,24 77,33 76,48" fill="#a42424"/>
    `,
  },
  seeds: {
    bg: "#1e2416",
    draw: `
      <polygon points="30,40 66,40 74,58 70,80 26,80 22,58" fill="#4a6a28"/>
      <polygon points="34,44 62,44 68,58 64,76 32,76 28,58" fill="#6a8a40"/>
      <polygon points="36,26 60,26 66,40 30,40" fill="#4a6a28"/>
      <polygon points="32,38 64,38 64,43 32,43" fill="#6a4a28"/>
      <polygon points="40,54 46,52 48,58 42,60" fill="#d8b878"/>
      <polygon points="52,60 58,58 60,64 54,66" fill="#d8b878"/>
      <polygon points="76,82 82,80 84,86 78,88" fill="#d8b878"/>
      <polygon points="14,82 20,80 22,86 16,88" fill="#d8b878"/>
    `,
  },
  bread: {
    bg: "#2a2218",
    draw: `
      <polygon points="12,62 20,40 40,30 60,30 78,40 86,62 78,72 20,72" fill="#8a4e20"/>
      <polygon points="18,60 24,42 42,34 58,34 74,42 80,60 74,66 24,66" fill="#c47a38"/>
      <polygon points="30,40 36,38 42,56 36,58" fill="#efcf90"/>
      <polygon points="46,36 52,36 56,56 50,58" fill="#efcf90"/>
      <polygon points="62,40 68,42 70,58 64,58" fill="#efcf90"/>
      <polygon points="8,74 90,74 86,82 12,82" fill="#6a4a28"/>
    `,
  },
  stew: {
    bg: "#2a2218",
    draw: `
      <polygon points="14,40 82,40 76,76 64,84 32,84 20,76" fill="#2c2c30"/>
      <polygon points="18,44 78,44 72,74 62,80 34,80 24,74" fill="#4a4a50"/>
      <polygon points="14,36 82,36 82,44 14,44" fill="#6a6a70"/>
      <polygon points="20,38 76,38 72,42 24,42" fill="#a84a30"/>
      <polygon points="36,38 44,36 46,40 38,41" fill="#e8b860"/>
      <polygon points="56,38 62,37 64,40 58,41" fill="#7ab040"/>
      <polygon points="60,36 80,8 86,12 66,38" fill="#8a6238"/>
      <path d="M34 30 Q30 22 36 16 M50 28 Q46 20 52 12" stroke="#d8d0c0" stroke-width="2.4" fill="none" opacity="0.7"/>
    `,
  },
  tonic: {
    bg: "#24221a",
    draw: `
      <polygon points="40,8 56,8 56,16 40,16" fill="#c9a227"/>
      <polygon points="42,16 54,16 54,30 42,30" fill="#d8e8ea"/>
      <polygon points="30,34 66,34 70,46 66,88 30,88 26,46" fill="#8a7a20"/>
      <polygon points="34,38 62,38 66,48 62,84 34,84 30,48" fill="#e8d070"/>
      <polygon points="36,44 44,44 42,70 36,68" fill="#fff4c0"/>
      <polygon points="42,30 54,30 62,36 34,36" fill="#d8e8ea"/>
      <polygon points="40,58 56,58 56,70 40,70" fill="#efe6d4"/>
    `,
  },
  marble: {
    bg: "#1c1824",
    draw: `
      <polygon points="14,70 82,70 88,84 8,84" fill="#6a2a48"/>
      <polygon points="48,14 70,24 78,46 70,66 48,74 26,66 18,46 26,24" fill="#4a3088"/>
      <polygon points="48,18 66,26 72,46 66,62 48,68" fill="#8060c0"/>
      <polygon points="32,30 44,24 46,36 36,42" fill="#c8b0f0"/>
      <polygon points="52,48 60,44 62,54 54,58" fill="#a888e0"/>
    `,
  },
  purse: {
    bg: "#2a2218",
    draw: `
      <polygon points="24,40 72,40 84,62 74,84 22,84 12,62" fill="#6a4420"/>
      <polygon points="28,44 68,44 78,62 70,80 26,80 18,62" fill="#a87838"/>
      <polygon points="36,26 60,26 66,40 30,40" fill="#6a4420"/>
      <circle cx="48" cy="22" r="7" fill="none" stroke="#c9a227" stroke-width="3"/>
      <polygon points="30,40 66,40 66,45 30,45" fill="#c9a227"/>
      <polygon points="56,56 64,62 56,70 48,62" fill="#3d8a48"/>
      <polygon points="56,58 60,62 56,66" fill="#8ad890"/>
    `,
  },
  quiver: {
    bg: "#2a2218",
    draw: `
      <polygon points="30,22 36,18 40,22 34,28" fill="#efe6d4"/>
      <polygon points="42,16 48,12 52,16 46,22" fill="#c43c32"/>
      <polygon points="54,20 60,16 64,20 58,26" fill="#efe6d4"/>
      <polygon points="34,26 36,26 40,40 38,40" fill="#c4a06a"/>
      <polygon points="46,20 48,20 48,36 46,36" fill="#c4a06a"/>
      <polygon points="58,24 60,24 58,38 56,38" fill="#c4a06a"/>
      <polygon points="28,34 70,34 66,90 34,90" fill="#5a3418"/>
      <polygon points="32,38 64,38 61,86 37,86" fill="#8a5a32"/>
      <polygon points="30,46 68,46 67,52 31,52" fill="#3a2414"/>
      <polygon points="33,74 64,74 63,80 34,80" fill="#3a2414"/>
    `,
  },
  goldQuiver: {
    bg: "#2a2410",
    draw: `
      <polygon points="30,22 36,18 40,22 34,28" fill="#efe6d4"/>
      <polygon points="42,16 48,12 52,16 46,22" fill="#c43c32"/>
      <polygon points="54,20 60,16 64,20 58,26" fill="#efe6d4"/>
      <polygon points="34,26 36,26 40,40 38,40" fill="#c4a06a"/>
      <polygon points="46,20 48,20 48,36 46,36" fill="#c4a06a"/>
      <polygon points="58,24 60,24 58,38 56,38" fill="#c4a06a"/>
      <polygon points="28,34 70,34 66,90 34,90" fill="#8a6a10"/>
      <polygon points="32,38 64,38 61,86 37,86" fill="#d8b040"/>
      <polygon points="36,40 44,40 42,84 38,84" fill="#f4dc80"/>
      <polygon points="30,46 68,46 67,52 31,52" fill="#8a6a10"/>
      <polygon points="33,74 64,74 63,80 34,80" fill="#8a6a10"/>
    `,
  },
  bombBag: {
    bg: "#2a2218",
    draw: `
      <polygon points="22,38 64,38 74,58 68,86 18,86 12,58" fill="#3a3a34"/>
      <polygon points="26,42 60,42 68,58 63,82 22,82 17,58" fill="#5a5a50"/>
      <polygon points="30,24 56,24 62,38 24,38" fill="#3a3a34"/>
      <polygon points="24,36 62,36 62,41 24,41" fill="#6a4a28"/>
      <circle cx="70" cy="70" r="15" fill="#1a1a18"/>
      <circle cx="70" cy="70" r="12" fill="#2c2c2a"/>
      <polygon points="74,56 82,46 85,49 77,58" fill="#c4a070"/>
      <circle cx="84" cy="46" r="4" fill="#ffb060"/>
    `,
  },
  oats: {
    bg: "#2a2218",
    draw: `
      <polygon points="20,30 76,30 82,48 78,86 18,86 14,48" fill="#8a7048"/>
      <polygon points="24,34 72,34 76,48 72,82 24,82 20,48" fill="#c8a870"/>
      <polygon points="22,22 74,22 76,32 20,32" fill="#e8d48a"/>
      <polygon points="30,18 36,14 38,22 32,24" fill="#f4e4a8"/>
      <polygon points="50,16 56,12 58,20 52,22" fill="#f4e4a8"/>
      <polygon points="38,52 58,52 58,66 38,66" fill="#6a3a20"/>
      <polygon points="44,55 52,55 48,63" fill="#e8d48a"/>
    `,
  },
  rock: {
    bg: "#2a2218",
    draw: `
      <polygon points="22,62 28,28 52,16 78,32 84,58 64,80 30,78" fill="#6a6458"/>
      <polygon points="30,58 34,32 52,22 70,36 74,56 58,72 36,70" fill="#8a8478"/>
      <polygon points="36,36 52,24 62,34 50,46" fill="#b0aaa0"/>
      <polygon points="48,52 66,44 70,58 54,66" fill="#7a7468"/>
    `,
  },
  ...Object.fromEntries(MIX_DEFS.map((d) => [d.id, mixArt(d)])),
};

/** Shop ware id → portrait id, so the stall panel shows the same thing that sits on the counter. */
// Fire/Ice Sword, Throwing Knives had no portrait and fell back to the grey rock blob.
const SWORD_DRAW = ITEMS.sword!.draw;
ITEMS.fire = {
  bg: "#2a1610",
  draw: SWORD_DRAW.replace(/#e8eef4/g, "#ffd08a").replace(/#8a949c/g, "#c0401a") +
    `<polygon points="40,58 44,40 46,50 50,30 52,46 56,36 56,58" fill="#ff8a2a" opacity="0.9"/><polygon points="44,58 47,46 50,54 53,44 53,58" fill="#ffe08a"/>`,
};
ITEMS.ice = {
  bg: "#141c26",
  draw: SWORD_DRAW.replace(/#e8eef4/g, "#e8f8ff").replace(/#8a949c/g, "#5aa8d8") +
    `<polygon points="36,30 44,26 42,34" fill="#bfe8ff"/><polygon points="60,40 52,36 54,44" fill="#bfe8ff"/><polygon points="36,50 44,48 42,56" fill="#9ad4f4"/>`,
};
ITEMS.knife = {
  bg: "#2a2218",
  draw: [[-18, -14], [0, 0], [18, 14]]
    .map(([dx, rot]) => `<g transform="translate(${48 + dx},50) rotate(${rot})"><polygon points="0,-34 5,-24 4,6 -4,6 -5,-24" fill="#c8d0d8"/><polygon points="0,-32 2,-24 1,4 -1,4" fill="#f0f6fa"/><polygon points="-9,6 9,6 8,11 -8,11" fill="#c9a227"/><polygon points="-3,11 3,11 3,32 -3,32" fill="#6a4a28"/></g>`)
    .join(""),
};
// Run 229: treasure under the lake.
ITEMS.shiny = {
  bg: "#18202c",
  draw: `
      <polygon points="48,6 55,18 53,62 43,62 41,18" fill="#bfe8ff"/>
      <polygon points="48,8 51,16 50,60 46,60" fill="#ffffff"/>
      <polygon points="26,62 70,62 66,70 30,70" fill="#e8c84a"/>
      <polygon points="48,60 53,66 48,72 43,66" fill="#7ec8ff"/>
      <polygon points="44,70 52,70 53,86 43,86" fill="#2a3a5a"/>
      <polygon points="48,86 54,90 48,96 42,90" fill="#bfe8ff"/>
      <polygon points="30,24 34,28 30,32 26,28" fill="#ffffff"/>
      <polygon points="66,36 70,40 66,44 62,40" fill="#ffffff"/>
    `,
};
ITEMS.nightfall = {
  bg: "#1a1622",
  draw: `
      <polygon points="48,2 57,14 55,64 41,64 39,14" fill="#2a2830"/>
      <polygon points="48,6 52,14 51,62 47,62" fill="#4a3a6a"/>
      <polygon points="20,64 76,64 70,72 26,72" fill="#2a2830"/>
      <polygon points="48,63 53,68 48,73 43,68" fill="#8a5ad8"/>
      <polygon points="44,72 52,72 53,92 43,92" fill="#141218"/>
    `,
};
ITEMS.staff = {
  bg: "#1c2418",
  draw: `
      <polygon points="45,22 51,22 52,92 44,92" fill="#6a4a2a"/>
      <path d="M48 24 Q30 10 46 6 Q62 4 58 20" stroke="#6a4a2a" stroke-width="6" fill="none"/>
      <polygon points="50,8 58,16 50,24 42,16" fill="#b8f08a"/>
      <polygon points="43,40 53,40 53,44 43,44" fill="#c9a227"/>
      <polygon points="43,64 53,64 53,68 43,68" fill="#c9a227"/>
    `,
};
ITEMS.secretSkull = {
  bg: "#241f2e",
  draw: `
      <path d="M30,62 C14,70 10,80 14,86 C18,80 24,76 30,74" fill="none" stroke="#d9cdb4" stroke-width="6" stroke-linecap="round"/>
      <path d="M66,62 C82,70 86,80 82,86 C78,80 72,76 66,74" fill="none" stroke="#d9cdb4" stroke-width="6" stroke-linecap="round"/>
      <path d="M22,44 C22,18 74,18 74,44 C74,60 66,74 48,76 C30,74 22,60 22,44 Z" fill="#efe6d2"/>
      <ellipse cx="37" cy="58" rx="7" ry="8" fill="#141018"/>
      <ellipse cx="59" cy="58" rx="7" ry="8" fill="#141018"/>
      <rect x="30" y="30" width="5" height="9" rx="2" fill="#fffaf0"/>
      <rect x="38" y="28" width="5" height="10" rx="2" fill="#fffaf0"/>
      <rect x="46" y="27" width="5" height="10" rx="2" fill="#fffaf0"/>
      <rect x="54" y="28" width="5" height="10" rx="2" fill="#fffaf0"/>
      <rect x="62" y="30" width="5" height="9" rx="2" fill="#fffaf0"/>
    `,
};

ITEMS.crown = {
  bg: "#2a2218",
  draw: `
      <polygon points="16,70 80,70 80,56 70,30 60,52 48,22 36,52 26,30 16,56" fill="#e8c040"/>
      <polygon points="16,64 80,64 80,72 16,72" fill="#c9a227"/>
      <polygon points="30,62 34,58 38,62 34,66" fill="#d03a3a"/>
      <polygon points="44,62 48,58 52,62 48,66" fill="#3a7ad0"/>
      <polygon points="58,62 62,58 66,62 62,66" fill="#3ab05a"/>
    `,
};
ITEMS.secretMap = {
  bg: "#2a2218",
  draw: `
      <polygon points="14,20 38,14 58,22 82,16 82,78 58,84 38,76 14,82" fill="#e8d4a0"/>
      <polygon points="38,14 58,22 58,84 38,76" fill="#d8c08a"/>
      <circle cx="56" cy="54" r="9" fill="none" stroke="#3a6a88" stroke-width="3"/>
      <path d="M22 70 Q34 52 50 54" stroke="#6a4a28" stroke-width="2" stroke-dasharray="4 3" fill="none"/>
      <path d="M52 50 L60 58 M60 50 L52 58" stroke="#a03a2a" stroke-width="3"/>
    `,
};

export const WARE_ART: Record<string, string> = {
  arrows: "arrows",
  shield: "shield",
  hearts: "heart",
  linen: "heart",
  bombs: "bomb",
  seeds: "seeds",
  seedBag: "seeds",
  bread: "bread",
  stew: "stew",
  red: "bottle",
  blue: "bottle",
  green: "bottle",
  full: "tonic",
  meat: "meat",
  roastMeat: "roastMeat",
  bone: "bone",
  horn: "horn",
  tooth: "tooth",
  scale: "scale",
  marble: "marble",
  wallet: "purse",
  quiver: "quiver",
  goldQuiver: "goldQuiver",
  bombBag: "bombBag",
  oats: "oats",
};

// Run 418 REAL_ICONS_418 (Payton: "Don't make these be emojis, make it the real picture"): original drawn pictures for
// the touch HUD buttons (sword, shield, the C-button magics, menu) in the wood-and-gold look. Bold shapes + dark outline so
// they stay crisp and readable at 24-40 px on iPad. No emoji glyphs.
const HUD: Record<string, string> = {
  sword: `
    <g transform="rotate(35 48 48)" stroke="#2a1a08" stroke-width="3" stroke-linejoin="round">
      <polygon points="48,4 56,16 55,58 41,58 40,16" fill="#dfe6ee"/>
      <polygon points="48,8 52,16 51,56 45,56" fill="#ffffff"/>
      <polygon points="22,56 74,56 72,66 24,66" fill="#e0b62a"/>
      <rect x="42" y="66" width="12" height="18" rx="2" fill="#7a4a24"/>
      <circle cx="48" cy="88" r="6" fill="#e0b62a"/>
    </g>`,
  axe: `
    <g stroke="#2a1a08" stroke-width="3" stroke-linejoin="round">
      <rect x="40" y="8" width="12" height="82" rx="4" fill="#8a5a2c" transform="rotate(-18 46 48)"/>
      <path d="M50 14 Q84 14 86 40 Q70 36 52 46 Z" fill="#c8d0da"/>
      <path d="M50 14 Q70 16 74 24 Q60 24 52 30 Z" fill="#eef3f8"/>
    </g>`,
  shield: `
    <g stroke="#2a1a08" stroke-width="3" stroke-linejoin="round">
      <path d="M48 6 L84 16 V44 Q84 74 48 90 Q12 74 12 44 V16 Z" fill="#c9a227"/>
      <path d="M48 14 L76 22 V44 Q76 68 48 81 Q20 68 20 44 V22 Z" fill="#8a5a2c"/>
      <path d="M48 14 L48 81 Q20 68 20 44 V22 Z" fill="#a06a36" stroke="none"/>
      <polygon points="48,28 53,42 68,42 56,51 60,66 48,57 36,66 40,51 28,42 43,42" fill="#f4dc7a"/>
    </g>`,
  spark: `
    <polygon points="56,4 18,54 44,54 38,92 80,40 52,40" fill="#ffe14a" stroke="#3a2408" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="54,14 30,48 46,48 44,72 70,42 54,42" fill="#fff8c0"/>`,
  dash: `
    <g fill="none" stroke-linecap="round">
      <path d="M10 30 H58 Q76 30 76 18 Q76 8 66 10" stroke="#2a3a4a" stroke-width="13"/>
      <path d="M10 30 H58 Q76 30 76 18 Q76 8 66 10" stroke="#eaf6ff" stroke-width="7"/>
      <path d="M8 52 H70 Q88 52 88 66 Q88 78 76 76" stroke="#2a3a4a" stroke-width="13"/>
      <path d="M8 52 H70 Q88 52 88 66 Q88 78 76 76" stroke="#cfeaff" stroke-width="7"/>
      <path d="M22 74 H44" stroke="#2a3a4a" stroke-width="12"/>
      <path d="M22 74 H44" stroke="#eaf6ff" stroke-width="6"/>
    </g>`,
  grow: `
    <g stroke="#1e3a10" stroke-width="3" stroke-linejoin="round">
      <path d="M48 90 V44" stroke="#4a8a2a" stroke-width="8" stroke-linecap="round"/>
      <path d="M48 52 Q14 52 12 22 Q44 18 48 52 Z" fill="#5cc04a"/>
      <path d="M48 44 Q82 44 86 12 Q52 10 48 44 Z" fill="#7ad85e"/>
      <path d="M20 30 Q34 36 44 48" fill="none" stroke="#2f7a24" stroke-width="2.5"/>
      <path d="M78 20 Q64 28 52 40" fill="none" stroke="#3f8a2c" stroke-width="2.5"/>
    </g>`,
  light: `
    <g stroke="#3a2408" stroke-width="3" stroke-linejoin="round">
      <path d="M48 6 Q54 38 88 48 Q54 58 48 90 Q42 58 8 48 Q42 38 48 6 Z" fill="#fff2a8"/>
      <path d="M78 10 Q80 22 92 24 Q80 26 78 38 Q76 26 64 24 Q76 22 78 10 Z" fill="#ffe070"/>
      <path d="M18 62 Q20 72 30 74 Q20 76 18 86 Q16 76 6 74 Q16 72 18 62 Z" fill="#ffe070"/>
    </g>`,
  fire: `
    <path d="M50 6 Q58 26 72 36 Q86 50 80 68 Q74 88 48 90 Q20 88 16 66 Q14 50 28 38 Q30 52 38 54 Q34 30 50 6 Z" fill="#f0701c" stroke="#3a1408" stroke-width="3" stroke-linejoin="round"/>
    <path d="M48 40 Q60 54 62 66 Q62 80 48 82 Q36 80 36 66 Q38 54 48 40 Z" fill="#ffd24a"/>`,
  hook: `
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <circle cx="26" cy="22" r="12" stroke="#3a2408" stroke-width="12"/>
      <circle cx="26" cy="22" r="12" stroke="#c9a227" stroke-width="6"/>
      <path d="M34 32 L62 62 Q74 76 62 86 Q50 94 42 80" stroke="#3a2408" stroke-width="14"/>
      <path d="M34 32 L62 62 Q74 76 62 86 Q50 94 42 80" stroke="#b8c2cc" stroke-width="7"/>
    </g>`,
  ocarina: `
    <g stroke="#2a1a08" stroke-width="3" stroke-linejoin="round">
      <ellipse cx="44" cy="54" rx="36" ry="26" fill="#4a78c8" transform="rotate(-15 44 54)"/>
      <ellipse cx="36" cy="44" rx="16" ry="9" fill="#7aa0e0" stroke="none" transform="rotate(-15 36 44)"/>
      <rect x="72" y="40" width="20" height="12" rx="4" fill="#c9a227"/>
      <circle cx="34" cy="56" r="4" fill="#1a2a4a" stroke="none"/>
      <circle cx="48" cy="60" r="4" fill="#1a2a4a" stroke="none"/>
      <circle cx="60" cy="56" r="4" fill="#1a2a4a" stroke="none"/>
    </g>`,
  horse: `
    <g stroke="#2a1a08" stroke-width="3" stroke-linejoin="round">
      <path d="M22 88 Q18 60 34 52 L52 48 Q50 34 58 22 L56 8 L66 18 L74 8 L74 22 Q86 28 84 40 L72 44 Q70 56 76 70 L78 88 L66 88 L64 70 L46 72 L44 88 L32 88 Z" fill="#a86a36"/>
      <path d="M58 22 Q46 30 44 46 Q40 36 48 22 Z" fill="#3a2414"/>
      <circle cx="70" cy="30" r="3" fill="#1a1008" stroke="none"/>
    </g>`,
  // Run 421 DECLUTTER_HUD: icon-only riding buttons (wheelie boost, dismount) replace the "Wheelie boost" / "Dismount" words.
  wheelie: `
    <g stroke="#140c04" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
      <circle cx="24" cy="68" r="25" fill="#1c1c22"/>
      <circle cx="24" cy="68" r="18" fill="none" stroke="#ffe27a" stroke-width="4.5"/>
      <circle cx="24" cy="68" r="6" fill="#ffe27a" stroke="none"/>
      <circle cx="80" cy="40" r="14" fill="#1c1c22"/>
      <circle cx="80" cy="40" r="8" fill="none" stroke="#ffe27a" stroke-width="3.5"/>
      <path d="M30 58 L58 40 L76 32" fill="none" stroke="#140c04" stroke-width="16"/>
      <path d="M30 58 L58 40 L76 32" fill="none" stroke="#ffd23a" stroke-width="10"/>
      <path d="M28 40 L36 12 L70 8 L78 28 L52 32 Z" fill="#ffd23a"/>
      <path d="M24 30 Q34 18 56 18 L50 30 Z" fill="#5a3a1c"/>
      <path d="M64 10 L92 4" fill="none" stroke="#ffe27a" stroke-width="6"/>
      <path d="M6 92 L44 92" fill="none" stroke="#fff4c0" stroke-width="4" stroke-dasharray="8 6"/>
    </g>`,
  dismount: `
    <g stroke="#140c04" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
      <g transform="translate(-4 6) scale(0.86)">
      <!-- horse in side view, facing left -->
      <path d="M22 44 Q20 32 34 30 L70 30 Q84 31 84 44 L80 58 H26 Z" fill="#d0924e"/>
      <path d="M30 34 L20 16 Q18 10 12 12 L4 18 L8 24 L16 24 L20 40 Z" fill="#d0924e"/>
      <path d="M18 12 L22 3 L25 12 Z" fill="#d0924e"/>
      <circle cx="12" cy="17" r="1.8" fill="#140c04" stroke="none"/>
      <path d="M32 58 L30 92 M74 58 L76 92" fill="none" stroke="#a86a36" stroke-width="7"/>
      </g>
      <!-- a person standing beside the horse, stepping down: body upright, one leg lifted and bent
           as it comes down, one foot on the ground, one arm out toward the horse -->
      <circle cx="66" cy="22" r="9.5" fill="#ffe0b0"/>
      <path d="M60 32 L73 32 L75 58 L58 58 Z" fill="#3f86d6"/>
      <path d="M60 36 L48 44" fill="none" stroke="#ffe0b0" stroke-width="5.5"/>
      <path d="M62 58 L60 90" fill="none" stroke="#2e2450" stroke-width="7"/>
      <path d="M72 58 L84 68 L78 80" fill="none" stroke="#2e2450" stroke-width="7"/>
      <path d="M4 93 H94" fill="none" stroke="#ffe27a" stroke-width="4"/>
      <!-- down arrow clearly outside the figure, top-right -->
      <path d="M88 6 V30" fill="none" stroke="#140c04" stroke-width="11"/>
      <path d="M79 24 L88 35 L97 24 Z" fill="#140c04" stroke="#140c04" stroke-width="6"/>
      <path d="M88 6 V30" fill="none" stroke="#fff1a8" stroke-width="5.5"/>
      <path d="M81 24 L88 32 L95 24 Z" fill="#fff1a8" stroke="#fff1a8" stroke-width="2"/>
    </g>`,
  menu: `
    <g stroke="#2a1a08" stroke-width="3">
      <rect x="12" y="16" width="72" height="14" rx="7" fill="#f0d27a"/>
      <rect x="12" y="41" width="72" height="14" rx="7" fill="#e0b62a"/>
      <rect x="12" y="66" width="72" height="14" rx="7" fill="#c9a227"/>
    </g>`,
  stew: `
    <g stroke="#2a1a08" stroke-width="3" stroke-linejoin="round">
      <path d="M36 22 Q30 14 38 8 M52 22 Q46 14 54 8 M68 22 Q62 14 70 8" fill="none" stroke="#f6f1e6" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M10 40 H86 Q84 80 48 84 Q12 80 10 40 Z" fill="#8a5a2c"/>
      <ellipse cx="48" cy="40" rx="40" ry="10" fill="#e0a040"/>
      <ellipse cx="48" cy="40" rx="32" ry="6.5" fill="#c8682a"/>
      <circle cx="38" cy="40" r="3.5" fill="#7cc04a" stroke="none"/>
      <circle cx="58" cy="41" r="3" fill="#f0d27a" stroke="none"/>
    </g>`,
};

/** Transparent HUD icon (no tile background), for buttons. */
export function HudIcon({ id, className = "" }: { id: string; className?: string }) {
  const draw = HUD[id] ?? ITEMS[id]?.draw ?? ITEMS.rock!.draw;
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden data-hudicon={id} style={{ filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.55))" }}>
      <g dangerouslySetInnerHTML={{ __html: draw }} />
    </svg>
  );
}
export const HUD_ICON_IDS = () => Object.keys(HUD);

export const ITEM_ART_IDS = () => Object.keys(ITEMS);

// Run 158 b36: outfit icons, the tunic silhouette in each outfit's colours.
for (const o of HERO_OUTFITS) {
  ITEMS[`outfit-${o.id}`] = {
    bg: "#2a2218",
    draw: `
      <polygon points="30,14 42,10 48,18 54,10 66,14 82,30 72,40 66,34 66,84 30,84 30,34 24,40 14,30" fill="${o.tunic}" stroke="#00000055" stroke-width="2"/>
      <polygon points="42,10 48,18 54,10 52,24 44,24" fill="${o.sash}"/>
      <polygon points="30,52 66,52 66,58 30,58" fill="${o.sash}"/>
      <polygon points="34,62 46,62 46,84 34,84" fill="${o.pants}"/>
      <polygon points="50,62 62,62 62,84 50,84" fill="${o.pants}"/>
      <polygon points="32,80 46,80 46,88 30,88" fill="${o.boots}"/>
      <polygon points="50,80 64,80 66,88 50,88" fill="${o.boots}"/>
    `,
  };
}

// Run 467 BACKPACK_BOTW: the Secret Map used to show the rock picture.
ITEMS.secretMap = {
  bg: "#2a2218",
  draw: `<polygon points="14,22 36,16 60,24 82,18 82,74 60,80 36,72 14,78" fill="#d8c08a" stroke="#00000055" stroke-width="2"/><polyline points="36,16 36,72" stroke="#a88a50" stroke-width="2" fill="none"/><polyline points="60,24 60,80" stroke="#a88a50" stroke-width="2" fill="none"/><circle cx="48" cy="48" r="10" fill="none" stroke="#2a6a9a" stroke-width="4"/><circle cx="48" cy="48" r="3" fill="#2a6a9a"/>`,
};

// NUM-76 BACKPACK_ICONS: illustrated pictures replace the plain ones (same ids, same tile).
Object.assign(ITEMS, ITEM_ICONS_76);

export function ItemArt({ id, className = "" }: { id: string; className?: string }) {
  const art = ITEMS[id] ?? pantryArt(id) ?? ITEMS.rock!;
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden>
      <rect width="96" height="96" rx="12" fill={art.bg} />
      <g dangerouslySetInnerHTML={{ __html: art.draw }} />
    </svg>
  );
}

/** NUM-76: the same picture as ItemArt without the dark tile (Quick-Select squares). */
export function ItemIcon({ id, className = "" }: { id: string; className?: string }) {
  const art = ITEMS[id] ?? pantryArt(id) ?? ITEMS.rock!;
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden data-itemicon={id}>
      <g dangerouslySetInnerHTML={{ __html: art.draw }} />
    </svg>
  );
}
