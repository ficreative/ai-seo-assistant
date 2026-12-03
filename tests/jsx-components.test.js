import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

// Guards against JSX components that are used but never imported or defined
// (e.g. a missing ProgressBar import crashed the Billing page in production).
const dirs = ["app/routes", "app/components"];

test("every capitalised JSX component is imported or defined in its file", () => {
  const problems = [];
  for (const dir of dirs) {
    for (const name of readdirSync(dir).filter((file) => file.endsWith(".jsx"))) {
      const source = readFileSync(`${dir}/${name}`, "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
      const used = new Set([...source.matchAll(/<([A-Z][A-Za-z0-9]*)[\s/>.]/g)].map((match) => match[1]));
      for (const component of used) {
        const defined = new RegExp(`(import[^;]*\\b${component}\\b|(function|const|let|class)\\s+${component}\\b)`).test(source);
        if (!defined) problems.push(`${dir}/${name}: <${component}>`);
      }
    }
  }
  assert.deepEqual(problems, []);
});
