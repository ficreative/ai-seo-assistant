import test from "node:test";
import assert from "node:assert/strict";
import { auditCatalog } from "../app/seo-audit.js";

test("auditCatalog flags missing metadata and alt text", () => {
  const result = auditCatalog([{ id: "1", title: "Boot", seo: {}, media: { nodes: [{ id: "m1", alt: "" }] } }]);
  assert.equal(result.summary.critical, 1);
  assert.ok(result.rows[0].issues.some((issue) => issue.label.includes("Meta title")));
  assert.ok(result.rows[0].issues.some((issue) => issue.label.includes("ALT text")));
});

test("auditCatalog detects duplicate metadata", () => {
  const products = ["1", "2"].map((id) => ({ id, title: `Product ${id}`, seo: { title: "A unique-enough shared product title here", description: "A useful shared description that is deliberately long enough to pass the minimum length check for this audit." }, media: { nodes: [] } }));
  const result = auditCatalog(products);
  assert.ok(result.rows.every((row) => row.issues.some((issue) => issue.label.includes("duplicated"))));
});

test("auditContent scores collections and pages by meta tags only", async () => {
  const { auditContent } = await import("../app/seo-audit.js");
  const result = auditContent([
    { id: "c1", title: "Summer", metaTitle: "", metaDescription: "" },
    { id: "c2", title: "Winter", metaTitle: "Winter collection: warm boards and gear", metaDescription: "Shop our winter collection of snowboards, boots and warm gear, picked for cold mountain days." },
  ]);
  assert.equal(result.summary.items, 2);
  assert.equal(result.rows[0].grade, "critical");
  assert.equal(result.rows[1].grade, "good");
  assert.equal(result.rows[1].issues.some((issue) => issue.key === "missing_alt"), false);
});
