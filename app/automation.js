// Pure helpers for automatic mode (no server imports, unit tested).

export const AUTOMATION_MODES = ["off", "draft", "publish"];

export function normalizeAutomationMode(value) {
  const mode = String(value || "").trim().toLowerCase();
  return AUTOMATION_MODES.includes(mode) ? mode : "off";
}

function clean(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

/**
 * Decide what automatic mode should generate for a batch of recently changed products.
 * Only MISSING values are filled, so merchant-written metadata is never overwritten and
 * our own publishes (which make the field non-empty) cannot trigger another run.
 *
 * Products are grouped by which meta fields are missing, because a generation job applies
 * the same field selection to every item.
 */
export function planAutomationBatches(products = [], { includeAlt = true, maxProducts = 50, maxImages = 50, skipProductIds = new Set(), skipMediaIds = new Set() } = {}) {
  const groups = { both: [], titleOnly: [], descriptionOnly: [] };
  const images = [];
  const titles = {};
  let productCount = 0;

  for (const product of products) {
    if (!product?.id) continue;
    if (String(product.status || "").toUpperCase() === "ARCHIVED") continue;

    const missingTitle = !clean(product?.seo?.title);
    const missingDescription = !clean(product?.seo?.description);

    if ((missingTitle || missingDescription) && productCount < maxProducts && !skipProductIds.has(String(product.id))) {
      const key = missingTitle && missingDescription ? "both" : missingTitle ? "titleOnly" : "descriptionOnly";
      groups[key].push(String(product.id));
      titles[String(product.id)] = clean(product.title);
      productCount += 1;
    }

    if (includeAlt) {
      for (const media of product?.media?.nodes || []) {
        if (images.length >= maxImages) break;
        const url = media?.image?.url;
        if (!media?.id || !url || skipMediaIds.has(String(media.id))) continue;
        if (clean(media?.image?.altText ?? media?.alt)) continue;
        images.push({
          productId: String(product.id),
          productTitle: clean(product.title),
          mediaId: String(media.id),
          imageUrl: String(url),
          currentAltText: "",
        });
      }
    }
  }

  const productJobs = [
    { fields: { metaTitle: true, metaDescription: true }, productIds: groups.both },
    { fields: { metaTitle: true, metaDescription: false }, productIds: groups.titleOnly },
    { fields: { metaTitle: false, metaDescription: true }, productIds: groups.descriptionOnly },
  ].filter((job) => job.productIds.length);

  return { productJobs, images, titles };
}

/** Shopify product search query for products changed after `since`. */
export function updatedSinceQuery(since) {
  const date = since instanceof Date ? since : new Date(since);
  if (Number.isNaN(date.getTime())) return "";
  return `updated_at:>'${date.toISOString()}'`;
}
