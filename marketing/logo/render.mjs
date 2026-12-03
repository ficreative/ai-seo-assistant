// Writes icons as SVG and renders 1200x1200 PNGs plus a comparison sheet with headless Chrome.
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { icons as v1 } from "./icons.mjs";
import { icons as v2 } from "./icons-v2.mjs";
import { icons as v3 } from "./icons-v3.mjs";

// ROUND=2 renders the second set of concepts.
const icons = { 1: v1, 2: v2, 3: v3 }[process.env.ROUND || "1"];

const run = promisify(execFile);
const here = fileURLToPath(new URL(".", import.meta.url));
const out = `${here}output`;
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function shot(html, file, w, h) {
  const page = `${out}/_tmp.html`;
  writeFileSync(page, html);
  const profile = mkdtempSync(`${tmpdir()}/ai-seo-logo-`);
  await run(chrome, [`--user-data-dir=${profile}`, "--no-first-run", "--headless=new", "--disable-gpu", "--hide-scrollbars",
    "--force-device-scale-factor=1", `--window-size=${w},${h}`, `--screenshot=${file}`, `file://${page}`], { timeout: 60_000 });
  rmSync(profile, { recursive: true, force: true });
  rmSync(page, { force: true });
}

const body = (inner, extra = "") => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;${extra}}</style></head><body>${inner}</body></html>`;

for (const [name, svg] of Object.entries(icons)) {
  writeFileSync(`${out}/${name}.svg`, svg);
  await shot(body(svg), `${out}/${name}-1200.png`, 1200, 1200);
}

const dataUri = (svg) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
const labels = { "a-spark-lens": "A · Spark lens", "b-snippet": "B · Search snippet", "c-check-image": "C · Image check", "d-neural-lens": "D · Neural lens", "e-cart-lens": "E · Cart lens", "f-bag-search": "F · Bag search", "g-ai-monogram": "G · AI monogram", "h-rising-rank": "H · Rising rank", "i-smart-tag": "I · Smart tag", "j-magic-wand": "J · Magic wand", "k-meta-brackets": "K · Meta brackets" };
const cards = Object.entries(icons).map(([name, svg]) => `
  <div class="col">
    <div class="label">${labels[name]}</div>
    <img src="${dataUri(svg)}" width="200" height="200" style="border-radius:44px">
    <div class="row">
      <img src="${dataUri(svg)}" width="48" height="48" style="border-radius:11px">
      <div><div class="t">AI SEO Assistant</div><div class="s">AI meta titles, descriptions and ALT text</div></div>
    </div>
    <div class="row dark"><img src="${dataUri(svg)}" width="28" height="28" style="border-radius:7px"><span>AI SEO Assistant</span></div>
  </div>`).join("");
const sheet = body(`<div class="wrap">${cards}</div>`, `font-family:Inter,-apple-system,sans-serif;background:#F4F6F5;width:1600px;height:900px}
  .wrap{display:flex;gap:24px;justify-content:center;align-items:center;height:900px}
  .col{background:#fff;border-radius:24px;padding:26px;width:300px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:30px;box-shadow:0 10px 30px rgba(0,0,0,.06)}
  .label{font-size:24px;font-weight:700;color:#10231C}
  .row{display:flex;gap:14px;align-items:center;width:100%;padding:14px;border:1px solid #E3E5E8;border-radius:14px;box-sizing:border-box}
  .row.dark{background:#1A1A1A;color:#fff;border-color:#1A1A1A;font-size:15px;font-weight:600}
  .t{font-weight:700;font-size:17px;color:#10231C}.s{font-size:12px;color:#5C6B64;margin-top:3px}
  body{margin:0`);
await shot(sheet, `${out}/comparison${process.env.ROUND && process.env.ROUND !== "1" ? `-v${process.env.ROUND}` : ""}.png`, 1600, 900);
console.log("done");
