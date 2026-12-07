import assert from "node:assert/strict";
import test from "node:test";
import { dailyScoreSeries } from "../app/score-trend.js";

test("dailyScoreSeries keeps the last score of each day, in order", () => {
  const series = dailyScoreSeries([
    { createdAt: "2026-12-05T09:00:00Z", averageScore: 30 },
    { createdAt: "2026-12-05T18:00:00Z", averageScore: 34 },
    { createdAt: "2026-12-03T10:00:00Z", averageScore: 20 },
    { createdAt: "2026-12-07T08:00:00Z", averageScore: 36 },
    { createdAt: null, averageScore: 99 },
  ]);
  assert.deepEqual(series.map((p) => [p.day, p.averageScore]), [["2026-12-03", 20], ["2026-12-05", 34], ["2026-12-07", 36]]);
});
