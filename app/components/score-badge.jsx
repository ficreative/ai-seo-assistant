import { Badge } from "@shopify/polaris";

/** One look for SEO scores everywhere: colour and progress circle follow the same thresholds. */
export function scoreGrade(score) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) return null;
  const value = Number(score);
  return value >= 85 ? "good" : value >= 60 ? "needs_work" : "critical";
}

export function ScoreBadge({ score, suffix = true, size }) {
  const grade = scoreGrade(score);
  if (!grade) return <Badge size={size}>—</Badge>;
  const tone = grade === "good" ? "success" : grade === "needs_work" ? "attention" : "critical";
  const progress = grade === "good" ? "complete" : grade === "needs_work" ? "partiallyComplete" : "incomplete";
  return <Badge tone={tone} progress={progress} size={size}>{suffix ? `${Math.round(Number(score))}/100` : String(Math.round(Number(score)))}</Badge>;
}
