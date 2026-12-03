// Third round: the first round's green palette with new symbols.
const MINT = "#3DDC97";
const WHITE = "#FFFFFF";
const spark = (cx, cy, r, fill) => { const k = r * 0.22; return `<path fill="${fill}" d="M${cx} ${cy - r} C${cx + k} ${cy - k} ${cx + k} ${cy - k} ${cx + r} ${cy} C${cx + k} ${cy + k} ${cx + k} ${cy + k} ${cx} ${cy + r} C${cx - k} ${cy + k} ${cx - k} ${cy + k} ${cx - r} ${cy} C${cx - k} ${cy - k} ${cx - k} ${cy - k} ${cx} ${cy - r}Z"/>`; };
const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" width="1200" height="1200">
<defs><radialGradient id="bg" cx="30%" cy="20%" r="95%"><stop offset="0" stop-color="#11543D"/><stop offset="1" stop-color="#0A2E22"/></radialGradient></defs>
<rect width="1200" height="1200" fill="url(#bg)"/>${body}</svg>`;

export const icons = {
  // H: rising ranking — three bars climbing to an arrow, with a spark.
  "h-rising-rank": wrap(`
    <rect x="250" y="760" width="170" height="180" rx="40" fill="${WHITE}" opacity=".55"/>
    <rect x="515" y="620" width="170" height="320" rx="40" fill="${WHITE}" opacity=".8"/>
    <rect x="780" y="490" width="170" height="450" rx="40" fill="${WHITE}"/>
    <path d="M250 560 L520 380 L640 470 L900 270" fill="none" stroke="${MINT}" stroke-width="70" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M760 250 H920 V410" fill="none" stroke="${MINT}" stroke-width="70" stroke-linecap="round" stroke-linejoin="round"/>
    ${spark(330, 300, 80, MINT)}`),

  // I: product tag (meta tags) with an AI spark in place of the hole.
  "i-smart-tag": wrap(`
    <path d="M610 230 H900 Q970 230 970 300 V590 Q970 625 945 650 L600 995 Q550 1045 500 995 L205 700 Q155 650 205 600 L550 255 Q575 230 610 230Z" fill="${WHITE}"/>
    ${spark(790, 410, 120, MINT)}
    <rect x="395" y="610" width="260" height="56" rx="28" fill="#0D3B2C" transform="rotate(-45 525 638)"/>
    <rect x="470" y="700" width="170" height="56" rx="28" fill="#0D3B2C" opacity=".55" transform="rotate(-45 555 728)"/>`),

  // J: magic wand writing sparkles — AI does the writing.
  "j-magic-wand": wrap(`
    <rect x="215" y="565" width="700" height="120" rx="60" fill="${WHITE}" transform="rotate(-45 565 625)"/>
    <rect x="215" y="565" width="200" height="120" rx="60" fill="${MINT}" transform="rotate(-45 565 625)"/>
    ${spark(830, 330, 170, MINT)}
    ${spark(540, 250, 70, WHITE)}
    ${spark(960, 620, 70, WHITE)}`),

  // K: HTML tag brackets around an AI spark — meta tags written by AI.
  "k-meta-brackets": wrap(`
    <path d="M400 330 L180 600 L400 870" fill="none" stroke="${WHITE}" stroke-width="100" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M800 330 L1020 600 L800 870" fill="none" stroke="${WHITE}" stroke-width="100" stroke-linecap="round" stroke-linejoin="round"/>
    ${spark(600, 600, 210, MINT)}`),
};
