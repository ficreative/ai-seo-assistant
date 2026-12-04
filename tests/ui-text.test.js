import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import { TR, createUiText } from "../app/ui-text.js";

test("createUiText translates for Turkish admins and fills placeholders", () => {
  const tr = createUiText("tr-TR");
  const en = createUiText("en");
  assert.equal(tr("Save draft"), "Taslağı kaydet");
  assert.equal(en("Save draft"), "Save draft");
  assert.equal(tr("Generate for {n} products", { n: 3 }), "3 ürün için üret");
  assert.equal(en("Generate for {n} products", { n: 3 }), "Generate for 3 products");
  assert.equal(tr("Not in the dictionary"), "Not in the dictionary");
});

test("every L(\"...\") string used in the app has a Turkish translation", () => {
  const missing = [];
  for (const dir of ["app/routes", "app/components"]) {
    for (const name of readdirSync(dir).filter((file) => file.endsWith(".jsx"))) {
      const source = readFileSync(`${dir}/${name}`, "utf8");
      for (const match of source.matchAll(/\bL\(\s*"((?:[^"\\]|\\.)+)"/g)) {
        const key = JSON.parse(`"${match[1]}"`);
        if (!Object.prototype.hasOwnProperty.call(TR, key)) missing.push(`${dir}/${name}: ${key}`);
      }
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});
