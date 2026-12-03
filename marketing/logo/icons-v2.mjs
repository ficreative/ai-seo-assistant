// Second round: concepts that keep the current brand (navy + cyan/violet/green glow, search, AI network, commerce)
// but drop the text and fine detail so they stay legible at 28-48 px.
const defs = `<defs>
  <radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#132A4A"/><stop offset="1" stop-color="#070F1F"/></radialGradient>
  <linearGradient id="glow" gradientUnits="userSpaceOnUse" x1="250" y1="950" x2="950" y2="250"><stop offset="0" stop-color="#8B5CF6"/><stop offset=".5" stop-color="#38BDF8"/><stop offset="1" stop-color="#34D399"/></linearGradient>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="22" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>`;
const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" width="1200" height="1200">${defs}<rect width="1200" height="1200" fill="url(#bg)"/>${body}</svg>`;
const node = (x, y, r = 34) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#glow)"/>`;
const line = (a, b) => `<path d="M${a[0]} ${a[1]} L${b[0]} ${b[1]}" stroke="url(#glow)" stroke-width="22" stroke-linecap="round"/>`;
const spark = (cx, cy, r, fill) => { const k = r * 0.22; return `<path fill="${fill}" d="M${cx} ${cy - r} C${cx + k} ${cy - k} ${cx + k} ${cy - k} ${cx + r} ${cy} C${cx + k} ${cy + k} ${cx + k} ${cy + k} ${cx} ${cy + r} C${cx - k} ${cy + k} ${cx - k} ${cy + k} ${cx - r} ${cy} C${cx - k} ${cy - k} ${cx - k} ${cy - k} ${cx} ${cy - r}Z"/>`; };

// AI network inside a lens: a hub with four satellites joined in a ring.
const net = (cx, cy, s) => {
  const d = 135 * s;
  // Satellites at N/E/S/W form a diamond, so the spokes never read as an "X".
  const p = [[cx, cy - d], [cx + d, cy], [cx, cy + d], [cx - d, cy]];
  const ring = p.map((q, i) => line(q, p[(i + 1) % 4])).join("");
  return [ring, ...p.map((q) => line([cx, cy], q)), ...p.map(([x, y]) => node(x, y, 30 * s)), node(cx, cy, 42 * s)].join("");
};

export const icons = {
  // D: the current logo simplified — lens with AI network, same glow palette, no text.
  "d-neural-lens": wrap(`<g filter="url(#soft)">
    <circle cx="530" cy="520" r="300" fill="none" stroke="url(#glow)" stroke-width="70"/>
    <path d="M745 735 L950 940" stroke="url(#glow)" stroke-width="100" stroke-linecap="round"/>
    ${net(530, 520, 1.25)}</g>`),

  // E: lens + shopping cart (search for e-commerce), with an AI spark.
  "e-cart-lens": wrap(`<g filter="url(#soft)">
    <circle cx="520" cy="510" r="300" fill="none" stroke="url(#glow)" stroke-width="70"/>
    <path d="M735 725 L940 930" stroke="url(#glow)" stroke-width="100" stroke-linecap="round"/>
    <path d="M360 420 h55 l45 200 h190 l40-150 h-255" fill="none" stroke="url(#glow)" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="480" cy="680" r="28" fill="url(#glow)"/><circle cx="625" cy="680" r="28" fill="url(#glow)"/>
    ${spark(860, 270, 95, "#34D399")}</g>`),

  // F: shopping bag with a search lens and spark: SEO for stores.
  "f-bag-search": wrap(`<g filter="url(#soft)">
    <path d="M300 430 h600 l-45 500 q-5 50-55 50 h-400 q-50 0-55-50z" fill="none" stroke="url(#glow)" stroke-width="64" stroke-linejoin="round"/>
    <path d="M460 430 v-60 q0-140 140-140 q140 0 140 140 v60" fill="none" stroke="url(#glow)" stroke-width="56" stroke-linecap="round"/>
    <circle cx="580" cy="680" r="105" fill="none" stroke="url(#glow)" stroke-width="44"/>
    <path d="M655 755 L730 830" stroke="url(#glow)" stroke-width="52" stroke-linecap="round"/>
    ${spark(580, 680, 55, "#34D399")}</g>`),

  // G: "AI" monogram in the brand glow with a search tail.
  "g-ai-monogram": wrap(`<g filter="url(#soft)">
    <path d="M300 900 L480 330 h90 L750 900" fill="none" stroke="url(#glow)" stroke-width="100" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M385 715 h280" stroke="url(#glow)" stroke-width="90" stroke-linecap="round"/>
    <path d="M880 470 v430" stroke="url(#glow)" stroke-width="100" stroke-linecap="round"/>
    ${spark(880, 300, 105, "#34D399")}</g>`),
};
