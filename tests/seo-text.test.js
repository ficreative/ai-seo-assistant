import assert from "node:assert/strict";
import test from "node:test";

import { buildProductContextLines, isLanguageMismatch, redactRedisUrl, truncateAtWord, truncateDescription } from "../app/seo-text.js";
import { defaultOutputLanguage, resolveOutputLanguage } from "../app/output-language.js";

test("truncateAtWord never cuts a word in half", () => {
  assert.equal(truncateAtWord("Organic cotton crew neck t-shirt for everyday wear", 30), "Organic cotton crew neck");
  assert.equal(truncateAtWord("Short title", 70), "Short title");
  assert.equal(truncateAtWord("Supercalifragilistic", 10), "Supercalif");
  assert.equal(truncateAtWord("Leather wallet, slim fit - black", 22), "Leather wallet, slim");
});

test("output language defaults to the admin locale, then English", () => {
  assert.equal(defaultOutputLanguage("de-DE"), "de");
  assert.equal(defaultOutputLanguage("tr"), "tr");
  assert.equal(defaultOutputLanguage("ja"), "en");
  assert.equal(defaultOutputLanguage(""), "en");
  assert.equal(resolveOutputLanguage({ settings: {}, adminLocale: "fr-FR" }), "fr");
  assert.equal(resolveOutputLanguage({ settings: { language: "tr" }, adminLocale: "en" }), "tr");
  assert.equal(resolveOutputLanguage({ settings: {}, requested: "xx", adminLocale: "ja" }), "en");
});

test("isLanguageMismatch flags Turkish output for other languages and English for non-English", () => {
  assert.equal(isLanguageMismatch("en", "Mükemmel kaliteli bir ürün"), true);
  assert.equal(isLanguageMismatch("en", "Organic cotton t-shirt for everyday wear"), false);
  assert.equal(isLanguageMismatch("de", "The perfect shirt for your summer with style"), true);
  assert.equal(isLanguageMismatch("de", "Bio-Baumwoll-T-Shirt für jeden Tag"), false);
  assert.equal(isLanguageMismatch("fr", "Chemise en coton pour un été parfait"), false);
  assert.equal(isLanguageMismatch("tr", "The perfect shirt for your summer"), true);
  assert.equal(isLanguageMismatch("tr", "Günlük kullanım için organik pamuk tişört"), false);
});

test("buildProductContextLines includes vendor, type and a capped tag list", () => {
  const lines = buildProductContextLines({
    vendor: "Acme",
    productType: "T-Shirt",
    tags: Array.from({ length: 20 }, (_, i) => `tag${i}`),
  });
  assert.equal(lines[0], "Brand / vendor: Acme");
  assert.equal(lines[1], "Product type: T-Shirt");
  assert.equal(lines[2].split(", ").length, 15);
  assert.deepEqual(buildProductContextLines({}), []);
});

test("redactRedisUrl hides the password", () => {
  assert.equal(redactRedisUrl("redis://:s3cret@redis:6379/0"), "redis://:***@redis:6379/0");
  assert.equal(redactRedisUrl("rediss://default:s3cret@host:6379"), "rediss://default:***@host:6379");
  assert.equal(redactRedisUrl("redis://127.0.0.1:6379"), "redis://127.0.0.1:6379");
  assert.equal(redactRedisUrl(""), "");
});

test("truncateDescription ends on a full sentence when one is close to the limit", () => {
  const text = "Discover our liquid foundation with SPF 50+. Perfect for all skin types, it offers full coverage while protecting your skin";
  assert.equal(truncateDescription(text, 70), "Discover our liquid foundation with SPF 50+.");
  assert.equal(truncateDescription(text, 100), "Discover our liquid foundation with SPF 50+. Perfect for all skin types, it offers full coverage");
  assert.equal(truncateDescription("Short and sweet.", 160), "Short and sweet.");
  // No sentence end in the usable range: fall back to a word boundary.
  assert.equal(truncateDescription("One very long sentence without any stop that keeps going on and on", 30), "One very long sentence without");
});
