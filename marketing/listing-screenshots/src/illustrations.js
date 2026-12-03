// Simple product illustrations (drawn here, no stock or store photos) used as demo "product images".
const svg = (body, bg = "#EEF3EF") =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="${bg}"/>${body}</svg>`,
  )}`;

export const bottle = svg(`
  <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#1F5B45"/><stop offset=".55" stop-color="#2F7D5F"/><stop offset="1" stop-color="#174A37"/></linearGradient>
  <linearGradient id="l" x1="0" x2="1"><stop offset="0" stop-color="#B88A55"/><stop offset=".5" stop-color="#D6AC77"/><stop offset="1" stop-color="#A57844"/></linearGradient></defs>
  <ellipse cx="200" cy="352" rx="78" ry="12" fill="#000" opacity=".12"/>
  <rect x="150" y="70" width="100" height="44" rx="10" fill="url(#l)"/>
  <rect x="162" y="112" width="76" height="16" fill="#D9D9D9"/>
  <path d="M140 150 q0-22 22-22 h76 q22 0 22 22 v180 q0 20-20 20 h-80 q-20 0-20-20z" fill="url(#g)"/>
  <rect x="152" y="150" width="10" height="170" rx="5" fill="#fff" opacity=".18"/>`);

export const socks = svg(`
  <ellipse cx="200" cy="350" rx="110" ry="12" fill="#000" opacity=".1"/>
  <path d="M150 60 h60 v170 q0 20 20 30 l50 26 q26 14 12 40 q-12 22-40 12 l-90-40 q-24-11-24-36 z" fill="#8C6A4F"/>
  <rect x="150" y="60" width="60" height="22" fill="#6E5039"/>
  <path d="M150 120 h60 M150 160 h60" stroke="#C9A98A" stroke-width="8"/>
  <path d="M262 286 q26 14 12 40" fill="none" stroke="#6E5039" stroke-width="16" stroke-linecap="round"/>`, "#F3EFEA");

export const jacket = svg(`
  <ellipse cx="200" cy="352" rx="120" ry="12" fill="#000" opacity=".1"/>
  <path d="M160 70 l40 20 l40-20 l60 30 l30 120 l-34 10 l-16-60 v150 h-160 v-150 l-16 60 l-34-10 l30-120z" fill="#C44F2C"/>
  <path d="M200 90 v240" stroke="#8E3217" stroke-width="4"/>
  <path d="M160 70 l40 40 l40-40" fill="none" stroke="#8E3217" stroke-width="6"/>`, "#F4ECE8");

export const bag = svg(`
  <ellipse cx="200" cy="345" rx="130" ry="12" fill="#000" opacity=".1"/>
  <path d="M150 140 q0-60 50-60 q50 0 50 60" fill="none" stroke="#5A3E2B" stroke-width="12"/>
  <rect x="80" y="140" width="240" height="190" rx="22" fill="#C9B48F"/>
  <rect x="80" y="200" width="240" height="20" fill="#5A3E2B"/>
  <rect x="180" y="190" width="40" height="40" rx="6" fill="#A88B5C"/>`, "#F2F0EA");

export const pourover = svg(`
  <ellipse cx="200" cy="345" rx="100" ry="12" fill="#000" opacity=".1"/>
  <path d="M120 110 h160 l-50 90 h-60z" fill="#F7F4EE" stroke="#D8D1C4" stroke-width="4"/>
  <rect x="135" y="210" width="130" height="125" rx="18" fill="#E9E3D8" stroke="#D8D1C4" stroke-width="4"/>
  <rect x="150" y="240" width="100" height="70" rx="10" fill="#6B4A33" opacity=".85"/>`, "#EEF0F3");

export const blanket = svg(`
  <ellipse cx="200" cy="335" rx="135" ry="12" fill="#000" opacity=".1"/>
  <rect x="70" y="120" width="260" height="200" rx="18" fill="#D9CBB4"/>
  <path d="M70 170 h260 M70 220 h260 M70 270 h260" stroke="#C4B191" stroke-width="6"/>
  <path d="M90 320 v14 M110 320 v14 M130 320 v14 M150 320 v14 M170 320 v14 M190 320 v14 M210 320 v14 M230 320 v14 M250 320 v14 M270 320 v14 M290 320 v14 M310 320 v14" stroke="#C4B191" stroke-width="4"/>`, "#F1EEE9");
