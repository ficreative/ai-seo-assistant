// Three app icon concepts as 1200x1200 SVGs (full-bleed; Shopify applies its own corner rounding).
const DARK = "#0D3B2C";
const DEEP = "#0A2E22";
const MINT = "#3DDC97";
const WHITE = "#FFFFFF";

// 4-point sparkle centred on (cx, cy) with radius r.
const spark = (cx, cy, r, fill) => {
  const k = r * 0.22;
  return `<path fill="${fill}" d="M${cx} ${cy - r} C${cx + k} ${cy - k} ${cx + k} ${cy - k} ${cx + r} ${cy} C${cx + k} ${cy + k} ${cx + k} ${cy + k} ${cx} ${cy + r} C${cx - k} ${cy + k} ${cx - k} ${cy + k} ${cx - r} ${cy} C${cx - k} ${cy - k} ${cx - k} ${cy - k} ${cx} ${cy - r}Z"/>`;
};

const wrap = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" width="1200" height="1200">
<defs><radialGradient id="bg" cx="30%" cy="20%" r="95%"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></radialGradient></defs>
<rect width="1200" height="1200" fill="url(#bg)"/>${body}</svg>`;

export const icons = {
  // A: magnifying glass with an AI sparkle inside the lens.
  "a-spark-lens": wrap(`
    <circle cx="540" cy="530" r="270" fill="none" stroke="${WHITE}" stroke-width="88"/>
    <path d="M735 725 L930 920" stroke="${WHITE}" stroke-width="110" stroke-linecap="round"/>
    ${spark(540, 530, 150, MINT)}
    ${spark(760, 300, 58, MINT)}`, ["#11543D", DEEP]),

  // B: a search-result snippet (title + description lines) being written, with a sparkle.
  "b-snippet": wrap(`
    <rect x="200" y="300" width="800" height="600" rx="70" fill="${WHITE}"/>
    <rect x="290" y="410" width="470" height="64" rx="32" fill="${MINT}"/>
    <rect x="290" y="530" width="600" height="40" rx="20" fill="#B8C9C1"/>
    <rect x="290" y="610" width="540" height="40" rx="20" fill="#B8C9C1"/>
    <rect x="290" y="690" width="420" height="40" rx="20" fill="#B8C9C1"/>
    ${spark(930, 300, 150, MINT)}
    ${spark(930, 300, 62, DARK)}`, ["#11543D", DEEP]),

  // C: an image frame (ALT text) and a rising check mark, mint background.
  "c-check-image": wrap(`
    <rect x="230" y="260" width="740" height="680" rx="90" fill="none" stroke="${DARK}" stroke-width="80"/>
    <circle cx="430" cy="460" r="70" fill="${DARK}"/>
    <path d="M360 720 L520 870 L860 470" fill="none" stroke="${DARK}" stroke-width="110" stroke-linecap="round" stroke-linejoin="round"/>
    ${spark(930, 250, 120, WHITE)}`, ["#6BEAB4", "#2FC587"]),
};
