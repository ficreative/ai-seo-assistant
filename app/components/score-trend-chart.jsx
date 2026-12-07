import { useEffect, useRef, useState } from "react";
import { BlockStack, InlineStack, Text } from "@shopify/polaris";

const H = 160;
const PAD = { top: 12, right: 10, bottom: 24, left: 28 };

// Points are grouped by UTC day on the server, so label them by that same day.
function shortDay(day, locale) {
  try {
    return new Date(`${day}T12:00:00Z`).toLocaleDateString(locale === "tr" ? "tr-TR" : "en-US", { day: "numeric", month: "short", timeZone: "UTC" });
  } catch {
    return day;
  }
}

/** Daily SEO score as a line chart (0–100) with date labels and a hover readout. */
export function ScoreTrendChart({ points = [], locale = "en", L }) {
  const [active, setActive] = useState(null);
  const [mounted, setMounted] = useState(false);
  const [W, setW] = useState(320);
  const boxRef = useRef(null);
  useEffect(() => {
    setMounted(true);
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    // Draw at the real width so text keeps its size instead of being scaled with the SVG.
    const observer = new ResizeObserver(([entry]) => setW(Math.max(220, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  if (points.length < 2) return null;

  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  // Place points by date, so gaps between scans show as distance on the axis.
  const t = points.map((p) => Date.parse(`${p.day}T00:00:00Z`));
  const span = Math.max(1, t.at(-1) - t[0]);
  const x = (i) => PAD.left + ((t[i] - t[0]) / span) * innerW;
  const y = (score) => PAD.top + innerH - (Math.max(0, Math.min(100, score)) / 100) * innerH;
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.averageScore).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  const labelIdx = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  const shown = active === null ? points.length - 1 : active;
  const first = points[0].averageScore;
  const last = points.at(-1).averageScore;
  const delta = last - first;

  return (
    <BlockStack gap="200">
      <InlineStack gap="200" blockAlign="baseline">
        <Text as="p" variant="headingLg">{points[shown].averageScore}</Text>
        <Text as="p" tone="subdued" variant="bodySm">{mounted ? shortDay(points[shown].day, locale) : ""}</Text>
        {active === null && delta !== 0 ? (
          <Text as="p" variant="bodySm" tone={delta > 0 ? "success" : "critical"}>{`${delta > 0 ? "+" : ""}${delta} ${L("in this period")}`}</Text>
        ) : null}
      </InlineStack>
      <div ref={boxRef} style={{ width: "100%" }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={L("SEO score trend")} onMouseLeave={() => setActive(null)} style={{ display: "block", overflow: "visible" }}>
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--p-color-border-secondary)" strokeDasharray={v === 0 ? undefined : "3 4"} />
            <text x={PAD.left - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--p-color-text-secondary)">{v}</text>
          </g>
        ))}
        <path d={area} fill="var(--p-color-bg-fill-success)" opacity="0.12" />
        <path d={line} fill="none" stroke="var(--p-color-bg-fill-success)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <g key={p.day} onMouseEnter={() => setActive(i)}>
            <rect x={x(i) - innerW / points.length / 2} y={PAD.top} width={Math.max(8, innerW / points.length)} height={innerH} fill="transparent" />
            <circle cx={x(i)} cy={y(p.averageScore)} r={i === shown ? 5 : 3} fill={i === shown ? "var(--p-color-bg-fill-success)" : "var(--p-color-bg-surface)"} stroke="var(--p-color-bg-fill-success)" strokeWidth="2" />
          </g>
        ))}
        {mounted ? labelIdx.map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fontSize="11" fill="var(--p-color-text-secondary)">{shortDay(points[i].day, locale)}</text>
        )) : null}
      </svg>
      </div>
    </BlockStack>
  );
}
