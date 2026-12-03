// app/seo-text.js
// Pure text helpers shared by the SEO worker. Kept free of server imports so they can be unit tested.

import { normalizeLanguageCode } from "./output-language.js";

function sanitizeLanguage(input) {
  return normalizeLanguageCode(input) || "en";
}

/**
 * Shorten text to `maxChars` without cutting a word in half.
 * Falls back to a hard cut only when the first word alone is longer than the limit.
 */
export function truncateAtWord(text, maxChars) {
  const value = String(text || "").replace(/\s+/g, " ").trim();
  const max = Math.max(0, Number(maxChars) || 0);
  if (!max || value.length <= max) return value;

  const slice = value.slice(0, max + 1);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > Math.floor(max * 0.5) ? slice.slice(0, lastSpace) : value.slice(0, max);
  return cut.replace(/[\s,;:\-–—|/]+$/u, "").trim();
}

/** Hide credentials before logging a Redis connection string. */
export function redactRedisUrl(url) {
  const value = String(url || "");
  try {
    const parsed = new URL(value);
    if (parsed.password) parsed.password = "***";
    if (parsed.username && parsed.username !== "default") parsed.username = "***";
    return parsed.toString();
  } catch {
    return value ? "<unparseable>" : "";
  }
}

/**
 * Shorten a meta description: prefer ending at the last complete sentence when one ends
 * reasonably close to the limit, otherwise fall back to a word boundary.
 */
export function truncateDescription(text, maxChars) {
  const value = String(text || "").replace(/\s+/g, " ").trim();
  const max = Math.max(0, Number(maxChars) || 0);
  if (!max || value.length <= max) return value;

  const window = value.slice(0, max);
  const sentenceEnd = Math.max(window.lastIndexOf(". "), window.lastIndexOf("! "), window.lastIndexOf("? "));
  const endsExactly = /[.!?]$/.test(window) ? window.length - 1 : -1;
  const cut = Math.max(sentenceEnd, endsExactly);
  if (cut >= Math.floor(max * 0.6)) return window.slice(0, cut + 1).trim();
  return truncateAtWord(value, max);
}

/** Extra product facts passed to the model so metadata is specific rather than generic. */
export function buildProductContextLines({ vendor, productType, tags } = {}) {
  const cleanTags = (Array.isArray(tags) ? tags : [])
    .map((tag) => String(tag || "").trim())
    .filter(Boolean)
    .slice(0, 15);
  return [
    vendor ? `Brand / vendor: ${String(vendor).trim()}` : "",
    productType ? `Product type: ${String(productType).trim()}` : "",
    cleanTags.length ? `Tags: ${cleanTags.join(", ")}` : "",
  ].filter(Boolean);
}

function hasTurkishChars(s) {
  return /[çğıöşüÇĞİÖŞÜ]/.test(String(s || ""));
}

// Letters that only appear in Turkish among the supported output languages.
function hasTurkishOnlyChars(s) {
  return /[ğıİşŞĞ]/.test(String(s || ""));
}

function wordSet(s) {
  return new Set(
    String(s || "")
      .toLocaleLowerCase()
      .split(/[^\p{L}]+/u)
      .filter(Boolean),
  );
}

const ENGLISH_MARKERS = ["the", "and", "for", "with", "your", "this", "our", "from", "perfect", "quality", "discover", "made"];
const TURKISH_MARKERS = ["ve", "ile", "için", "bir", "bu", "mükemmel", "kaliteli", "şık", "keşfedin", "ürün", "dayanıklı"];

function markerScore(s, markers) {
  const words = wordSet(s);
  return markers.reduce((score, marker) => score + (words.has(marker) ? 1 : 0), 0);
}

function englishTokenScore(s) {
  return markerScore(s, ENGLISH_MARKERS);
}

function turkishTokenScore(s) {
  return markerScore(s, TURKISH_MARKERS);
}

export function isLanguageMismatch(lang, ...texts) {
  const l = sanitizeLanguage(lang);
  const combined = texts.filter(Boolean).join(" ");
  if (!combined) return false;

  if (l === "tr") {
    const hasTr = hasTurkishChars(combined);
    const enScore = englishTokenScore(combined);
    const trScore = turkishTokenScore(combined);
    return !hasTr && enScore >= 2 && trScore === 0;
  }

  // Any non-Turkish target: Turkish-only letters or several Turkish function words mean a mismatch.
  if (hasTurkishOnlyChars(combined) || turkishTokenScore(combined) >= 2) return true;

  // Non-English targets: a clearly English output is a mismatch.
  if (l !== "en") return englishTokenScore(combined) >= 3;

  return false;
}

