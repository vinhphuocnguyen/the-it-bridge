// Generates the 24 original avatar SVGs (AV001–AV024) into public/assets/avatars/.
// Artwork is built from basic shapes defined in this file (no external art, no copied characters).
// Run: node scripts/generate-avatars.mjs   (deterministic: same output every run)
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "assets", "avatars");
mkdirSync(OUT, { recursive: true });

const NAVY = "#0B1736", SKY = "#00BFF3", BLUE = "#007BA8", YELLOW = "#FFD700", WHITE = "#FFFFFF";
const SKINS = ["#F6D7B8", "#EFC79C", "#E0B088", "#F3D1B5"];

function frame(bg, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img">
<rect width="128" height="128" rx="24" fill="${bg}"/>
${body}
</svg>
`;
}

function eyes(y, gap, color = NAVY) {
  return `<circle cx="${64 - gap}" cy="${y}" r="5" fill="${color}"/><circle cx="${64 + gap}" cy="${y}" r="5" fill="${color}"/>
<circle cx="${62 - gap}" cy="${y - 2}" r="1.6" fill="${WHITE}"/><circle cx="${62 + gap}" cy="${y - 2}" r="1.6" fill="${WHITE}"/>`;
}

// Anime-style figure (bust): head, hair style, shirt. style: "short" | "spiky" | "long" | "bob" | "bun" | "side"
function human(i, { hair, skin, style, shirt, female }) {
  const headY = 58, r = 30;
  let hairShape = "";
  if (style === "short") hairShape = `<path d="M34 56 Q34 24 64 24 Q94 24 94 56 Q88 40 64 40 Q40 40 34 56Z" fill="${hair}"/>`;
  if (style === "spiky") hairShape = `<path d="M34 56 L40 26 L52 38 L64 22 L76 38 L88 26 L94 56 Q88 40 64 40 Q40 40 34 56Z" fill="${hair}"/>`;
  if (style === "long") hairShape = `<path d="M30 70 Q28 22 64 22 Q100 22 98 70 L96 104 L86 96 L86 52 Q64 36 42 52 L42 96 L32 104Z" fill="${hair}"/>`;
  if (style === "bob") hairShape = `<path d="M32 74 Q30 24 64 24 Q98 24 96 74 L92 84 L86 70 Q64 40 42 70 L36 84Z" fill="${hair}"/>`;
  if (style === "bun") hairShape = `<circle cx="64" cy="22" r="13" fill="${hair}"/><path d="M34 58 Q34 26 64 26 Q94 26 94 58 Q88 42 64 42 Q40 42 34 58Z" fill="${hair}"/>`;
  if (style === "side") hairShape = `<path d="M34 60 Q30 24 66 24 Q96 26 94 60 Q90 38 70 40 Q52 42 40 62Z" fill="${hair}"/>`;
  const bow = female && i % 2 === 0 ? `<path d="M86 34 L100 26 L100 42Z M86 34 L72 26 L72 42Z" fill="${YELLOW}"/>` : "";
  const glasses = i % 3 === 2 ? `<g fill="none" stroke="${NAVY}" stroke-width="2.5"><circle cx="52" cy="60" r="8"/><circle cx="76" cy="60" r="8"/><line x1="60" y1="60" x2="68" y2="60"/></g>` : "";
  return `<path d="M24 128 Q24 98 64 94 Q104 98 104 128Z" fill="${shirt}"/>
<path d="M54 90 L64 104 L74 90" fill="${WHITE}"/>
<rect x="56" y="82" width="16" height="14" fill="${skin}"/>
<ellipse cx="64" cy="${headY}" rx="${r}" ry="${r + 4}" fill="${skin}"/>
${hairShape}${bow}
${eyes(62, 11)}${glasses}
<path d="M58 74 Q64 79 70 74" fill="none" stroke="${NAVY}" stroke-width="2.4" stroke-linecap="round"/>
<circle cx="50" cy="72" r="3.5" fill="#F4A6A6" opacity=".6"/><circle cx="78" cy="72" r="3.5" fill="#F4A6A6" opacity=".6"/>`;
}

// Chibi IT character: big round head, small body, IT accessory.
function chibi(i) {
  const accessories = [
    `<rect x="44" y="104" width="40" height="18" rx="3" fill="${NAVY}"/><rect x="48" y="107" width="32" height="10" fill="${SKY}"/>`, // laptop
    `<path d="M36 62 Q36 36 64 36 Q92 36 92 62" fill="none" stroke="${NAVY}" stroke-width="5"/><rect x="30" y="60" width="10" height="16" rx="4" fill="${NAVY}"/><rect x="88" y="60" width="10" height="16" rx="4" fill="${NAVY}"/>`, // headset
    `<rect x="38" y="46" width="52" height="16" rx="8" fill="none" stroke="${NAVY}" stroke-width="3"/>`, // visor
    `<rect x="46" y="104" width="36" height="14" rx="4" fill="${SKY}"/><circle cx="64" cy="111" r="3" fill="${NAVY}"/>`, // keyboard
    `<path d="M50 24 L64 14 L78 24" fill="none" stroke="${YELLOW}" stroke-width="5" stroke-linecap="round"/>`, // antenna
    `<rect x="48" y="36" width="32" height="10" rx="2" fill="${YELLOW}"/>`, // badge
  ][i % 6];
  const hair = ["#1E2B4A", "#2A3A63", "#0B1736", "#27406E", "#183054", "#303F66"][i % 6];
  return `<rect x="46" y="96" width="36" height="26" rx="8" fill="${BLUE}"/>
<circle cx="64" cy="62" r="34" fill="${SKINS[i % 4]}"/>
<path d="M30 60 Q30 26 64 26 Q98 26 98 60 Q88 44 64 44 Q40 44 30 60Z" fill="${hair}"/>
${accessories}
${eyes(64, 13)}
<path d="M56 80 Q64 86 72 80" fill="none" stroke="${NAVY}" stroke-width="2.6" stroke-linecap="round"/>`;
}

// Animal mascots: face with ears, muzzle and colours.
function animal(i) {
  const kinds = [
    { name: "cat", bg: "#DDF5FD", base: "#F2B880", ears: "tri", muzzle: "#FFF1E0" },
    { name: "dog", bg: "#F0FBFE", base: "#C98B5A", ears: "drop", muzzle: "#F7E5CF" },
    { name: "fox", bg: "#FFF6D6", base: "#F28C38", ears: "tri", muzzle: "#FFFFFF" },
    { name: "bear", bg: "#E8EEF9", base: "#8C6A4F", ears: "round", muzzle: "#D9C1A6" },
    { name: "rabbit", bg: "#EEF9F1", base: "#EFEFF5", ears: "long", muzzle: "#FFFFFF" },
    { name: "panda", bg: "#E9F4FA", base: "#FFFFFF", ears: "round", muzzle: "#FFFFFF" },
  ];
  const k = kinds[i % 6];
  let ears = "";
  if (k.ears === "tri") ears = `<path d="M34 46 L38 14 L60 36Z M94 46 L90 14 L68 36Z" fill="${k.base}"/>`;
  if (k.ears === "drop") ears = `<ellipse cx="34" cy="60" rx="12" ry="22" fill="#8A5A34"/><ellipse cx="94" cy="60" rx="12" ry="22" fill="#8A5A34"/>`;
  if (k.ears === "round") ears = `<circle cx="36" cy="38" r="12" fill="${k.base}"/><circle cx="92" cy="38" r="12" fill="${k.base}"/>`;
  if (k.ears === "long") ears = `<ellipse cx="50" cy="20" rx="8" ry="22" fill="${k.base}" stroke="#C9CFE0" stroke-width="2"/><ellipse cx="78" cy="20" rx="8" ry="22" fill="${k.base}" stroke="#C9CFE0" stroke-width="2"/>`;
  const patch = k.name === "panda" ? `<ellipse cx="46" cy="58" rx="12" ry="14" fill="#1E2B4A"/><ellipse cx="82" cy="58" rx="12" ry="14" fill="#1E2B4A"/>` : "";
  const nose = `<ellipse cx="64" cy="78" rx="5" ry="4" fill="${NAVY}"/>`;
  return `${ears}
<circle cx="64" cy="64" r="34" fill="${k.base}"/>
${patch}
<ellipse cx="64" cy="82" rx="18" ry="13" fill="${k.muzzle}"/>
${eyes(62, 13)}
${nose}
<path d="M58 88 Q64 93 70 88" fill="none" stroke="${NAVY}" stroke-width="2.2" stroke-linecap="round"/>
<circle cx="50" cy="76" r="3.5" fill="#F4A6A6" opacity=".55"/><circle cx="78" cy="76" r="3.5" fill="#F4A6A6" opacity=".55"/>`.replace(/^/, "") + (k.name === "rabbit" ? "" : "");
}

const specs = [];
const maleStyles = ["short", "spiky", "side", "short", "spiky", "side"];
const maleHair = ["#1E2B4A", "#0B1736", "#27406E", "#2A3A63", "#183054", "#303F66"];
for (let i = 0; i < 6; i++) specs.push({ id: i + 1, bg: "#DDF5FD", body: () => human(i, { hair: maleHair[i], skin: SKINS[i % 4], style: maleStyles[i], shirt: [BLUE, NAVY, SKY, BLUE, NAVY, SKY][i], female: false }) });
const femaleStyles = ["long", "bob", "bun", "long", "bob", "bun"];
const femaleHair = ["#3B2A4D", "#5A2E3A", "#2E3F5C", "#4A2F1E", "#6B3F5E", "#2B4A3F"];
for (let i = 0; i < 6; i++) specs.push({ id: 7 + i, bg: "#F0FBFE", body: () => human(i + 6, { hair: femaleHair[i], skin: SKINS[(i + 1) % 4], style: femaleStyles[i], shirt: [SKY, YELLOW, BLUE, SKY, YELLOW, BLUE][i], female: true }) });
for (let i = 0; i < 6; i++) specs.push({ id: 13 + i, bg: "#FFF6D6", body: () => chibi(i) });
for (let i = 0; i < 6; i++) specs.push({ id: 19 + i, bg: "#E9F4FA", body: () => animal(i) });

for (const s of specs) {
  const file = join(OUT, `AV${String(s.id).padStart(3, "0")}.svg`);
  writeFileSync(file, frame(s.bg, s.body()), "utf8");
}
console.log(`Wrote ${specs.length} avatars to ${OUT}`);
