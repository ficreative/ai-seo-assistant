// Client-safe helpers for choosing the AI output language.
//
// The saved Settings value always wins. When a store has never saved a
// language, we fall back to the merchant's Shopify Admin locale (sent by
// Shopify as the `locale` query param), and finally to English. This avoids
// generating Turkish metadata for stores that never opened Settings.

export const SUPPORTED_OUTPUT_LANGUAGES = ["en", "tr", "de", "fr", "es", "it", "nl", "pt"];

export const FALLBACK_OUTPUT_LANGUAGE = "en";

export function normalizeLanguageCode(input) {
  const match = String(input || "").trim().toLowerCase().match(/^[a-z]{2}/);
  return match ? match[0] : "";
}

export function isSupportedOutputLanguage(code) {
  return SUPPORTED_OUTPUT_LANGUAGES.includes(normalizeLanguageCode(code));
}

/** Default output language for a store that has not saved one, based on the admin locale. */
export function defaultOutputLanguage(adminLocale) {
  const code = normalizeLanguageCode(adminLocale);
  return SUPPORTED_OUTPUT_LANGUAGES.includes(code) ? code : FALLBACK_OUTPUT_LANGUAGE;
}

/**
 * Resolve the output language: saved setting → explicit request value → admin locale → English.
 * Unsupported values are skipped rather than passed to the model.
 */
export function resolveOutputLanguage({ settings, requested, adminLocale } = {}) {
  for (const candidate of [settings?.language, requested]) {
    if (isSupportedOutputLanguage(candidate)) return normalizeLanguageCode(candidate);
  }
  return defaultOutputLanguage(adminLocale);
}

/** Read the Shopify Admin locale from a request URL (`?locale=tr-TR`). */
export function adminLocaleFromRequest(request) {
  try {
    return new URL(request.url).searchParams.get("locale") || "";
  } catch {
    return "";
  }
}
