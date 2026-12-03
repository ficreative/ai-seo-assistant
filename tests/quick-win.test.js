import assert from "node:assert/strict";
import test from "node:test";

import { selectQuickWinProducts } from "../app/quick-win.js";

const rows = [
  { id: "gid://shopify/Product/1", title: "Healthy", status: "ACTIVE", score: 95 },
  { id: "gid://shopify/Product/2", title: "Draft worst", status: "DRAFT", score: 10 },
  { id: "gid://shopify/Product/3", title: "Active weak", status: "ACTIVE", score: 40 },
  { id: "gid://shopify/Product/4", title: "Active weaker", status: "ACTIVE", score: 20 },
  { id: "gid://shopify/Product/5", title: "Active ok", status: "ACTIVE", score: 70 },
];

test("selectQuickWinProducts prefers active products with the lowest score", () => {
  const picks = selectQuickWinProducts(rows, 3);
  assert.deepEqual(picks.map((p) => p.title), ["Active weaker", "Active weak", "Active ok"]);
});

test("selectQuickWinProducts never picks healthy products and respects the limit", () => {
  assert.equal(selectQuickWinProducts(rows, 10).some((p) => p.title === "Healthy"), false);
  assert.equal(selectQuickWinProducts(rows, 10).length, 4);
  assert.deepEqual(selectQuickWinProducts(rows, 0), []);
});
