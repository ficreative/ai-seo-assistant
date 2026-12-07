import assert from "node:assert/strict";
import test from "node:test";
import { formatRelativeTime, formatFullDate } from "../app/format.js";

const now = new Date(2026, 11, 7, 16, 30);

test("formatRelativeTime gives short human labels", () => {
  assert.equal(formatRelativeTime(new Date(2026, 11, 7, 16, 29, 40), "tr", now), "Az önce");
  assert.equal(formatRelativeTime(new Date(2026, 11, 7, 16, 10), "tr", now), "20 dk önce");
  assert.match(formatRelativeTime(new Date(2026, 11, 7, 9, 5), "tr", now), /^Bugün 09[:.]05$/);
  assert.match(formatRelativeTime(new Date(2026, 11, 6, 9, 5), "en", now), /^Yesterday /);
  assert.equal(formatRelativeTime(new Date(2026, 11, 4, 9, 5), "en", now), "3 days ago");
  assert.doesNotMatch(formatRelativeTime(new Date(2026, 10, 1), "en", now), /2026/);
  assert.match(formatRelativeTime(new Date(2025, 10, 1), "en", now), /2025/);
  assert.equal(formatRelativeTime("not a date", "en", now), "");
  assert.notEqual(formatFullDate(new Date(2026, 11, 7, 16, 30), "tr"), "");
});
