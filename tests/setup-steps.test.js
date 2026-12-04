import assert from "node:assert/strict";
import test from "node:test";

import { computeSetupSteps } from "../app/setup-steps.js";

test("computeSetupSteps tracks progress and the next step", () => {
  const empty = computeSetupSteps();
  assert.equal(empty.doneCount, 0);
  assert.equal(empty.nextKey, "settings");
  assert.equal(empty.complete, false);

  const partial = computeSetupSteps({ settings: { brandName: "Acme", language: "en" }, productJobs: 2 });
  assert.equal(partial.doneCount, 2);
  assert.equal(partial.nextKey, "publish");

  const all = computeSetupSteps({ settings: { brandName: "Acme", language: "en" }, productJobs: 1, imageJobs: 1, publishedJobs: 1, automationMode: "draft", isPro: true });
  assert.equal(all.complete, true);
  assert.equal(all.nextKey, null);
});

test("automation step points Free plans to billing", () => {
  const free = computeSetupSteps({ isPro: false }).steps.find((step) => step.key === "automation");
  assert.equal(free.href, "/app/billing");
  const pro = computeSetupSteps({ isPro: true }).steps.find((step) => step.key === "automation");
  assert.equal(pro.href, "/app/settings");
});
