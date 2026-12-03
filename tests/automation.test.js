import assert from "node:assert/strict";
import test from "node:test";

import { normalizeAutomationMode, planAutomationBatches, updatedSinceQuery } from "../app/automation.js";

const img = (id, alt) => ({ id: `gid://shopify/MediaImage/${id}`, image: { url: `https://cdn.example.com/${id}.jpg`, altText: alt } });
const products = [
  { id: "gid://shopify/Product/1", title: "Both missing", status: "ACTIVE", seo: { title: "", description: "" }, media: { nodes: [img(1, ""), img(2, "Has alt")] } },
  { id: "gid://shopify/Product/2", title: "Title missing", status: "DRAFT", seo: { title: " ", description: "Merchant description" }, media: { nodes: [] } },
  { id: "gid://shopify/Product/3", title: "Desc missing", status: "ACTIVE", seo: { title: "Merchant title", description: null }, media: { nodes: [img(3, null)] } },
  { id: "gid://shopify/Product/4", title: "Complete", status: "ACTIVE", seo: { title: "T", description: "D" }, media: { nodes: [img(4, "")] } },
  { id: "gid://shopify/Product/5", title: "Archived", status: "ARCHIVED", seo: { title: "", description: "" }, media: { nodes: [img(5, "")] } },
];

test("planAutomationBatches only fills missing fields and groups by missing pattern", () => {
  const plan = planAutomationBatches(products);
  assert.deepEqual(plan.productJobs, [
    { fields: { metaTitle: true, metaDescription: true }, productIds: ["gid://shopify/Product/1"] },
    { fields: { metaTitle: true, metaDescription: false }, productIds: ["gid://shopify/Product/2"] },
    { fields: { metaTitle: false, metaDescription: true }, productIds: ["gid://shopify/Product/3"] },
  ]);
  // Images without ALT only; archived products are ignored; complete products still get missing ALT.
  assert.deepEqual(plan.images.map((i) => i.mediaId), ["gid://shopify/MediaImage/1", "gid://shopify/MediaImage/3", "gid://shopify/MediaImage/4"]);
});

test("planAutomationBatches respects includeAlt, limits and skip lists", () => {
  assert.equal(planAutomationBatches(products, { includeAlt: false }).images.length, 0);
  const limited = planAutomationBatches(products, { maxProducts: 1, maxImages: 1 });
  assert.equal(limited.productJobs.flatMap((j) => j.productIds).length, 1);
  assert.equal(limited.images.length, 1);
  const skipped = planAutomationBatches(products, { skipProductIds: new Set(["gid://shopify/Product/1"]), skipMediaIds: new Set(["gid://shopify/MediaImage/1"]) });
  assert.equal(skipped.productJobs.some((j) => j.productIds.includes("gid://shopify/Product/1")), false);
  assert.equal(skipped.images.some((i) => i.mediaId === "gid://shopify/MediaImage/1"), false);
});

test("normalizeAutomationMode and updatedSinceQuery", () => {
  assert.equal(normalizeAutomationMode("PUBLISH"), "publish");
  assert.equal(normalizeAutomationMode("weird"), "off");
  assert.equal(updatedSinceQuery("2026-12-03T10:00:00Z"), "updated_at:>'2026-12-03T10:00:00.000Z'");
  assert.equal(updatedSinceQuery("nope"), "");
});
