import { useState } from "react";
import { BlockStack, Button, ButtonGroup, InlineStack, ProgressBar, Text } from "@shopify/polaris";

const KIND_PATH = { collection: "collections", page: "pages", article: "blogs", product: "products" };

/** "product" | "collection" | "page" | "article" from a Shopify GID. */
export function kindFromGid(gid) {
  const value = String(gid || "");
  if (/\/Collection\//.test(value)) return "collection";
  if (/\/Page\//.test(value)) return "page";
  if (/\/Article\//.test(value)) return "article";
  return "product";
}

function Snippet({ title, description, host, siteName, kind }) {
  const letter = (siteName || host || "S").trim().charAt(0).toUpperCase();
  return (
    <div style={{ fontFamily: "Arial, Helvetica, sans-serif", maxWidth: 600, background: "#fff", padding: "14px 16px", borderRadius: 12, border: "1px solid var(--p-color-border-secondary)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
        <div aria-hidden="true" style={{ width: 26, height: 26, borderRadius: "50%", background: "#f1f3f4", border: "1px solid #dadce0", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "#3c4043", flexShrink: 0 }}>{letter}</div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, color: "#202124", lineHeight: "20px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{siteName || host}</div>
          <div style={{ fontSize: 12, color: "#4d5156", lineHeight: "18px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{`https://${host} › ${KIND_PATH[kind] || "products"} › …`}</div>
        </div>
      </div>
      <div style={{ fontSize: 20, lineHeight: "26px", color: title ? "#1a0dab" : "#9aa0a6", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title || "—"}</div>
      <div style={{ fontSize: 14, lineHeight: "22px", color: description ? "#4d5156" : "#9aa0a6", marginTop: 4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{description || "—"}</div>
    </div>
  );
}

function Meter({ label, length, max }) {
  const ratio = max ? length / max : 0;
  const tone = length === 0 || ratio > 1 ? "critical" : ratio < 0.5 ? "highlight" : "success";
  return (
    <BlockStack gap="050">
      <InlineStack align="space-between">
        <Text as="span" variant="bodySm" tone="subdued">{label}</Text>
        <Text as="span" variant="bodySm" tone={ratio > 1 ? "critical" : "subdued"}>{`${length}/${max}`}</Text>
      </InlineStack>
      <ProgressBar progress={Math.min(100, Math.round(ratio * 100))} tone={tone} size="small" />
    </BlockStack>
  );
}

/**
 * How the page will look in Google search, with a switch between what is live today and the
 * new draft, plus length meters for title and description.
 */
export function GooglePreview({ L, draft, current, host, siteName, kind, maxTitle = 60, maxDesc = 160, showCurrent = true }) {
  const hasCurrent = showCurrent && Boolean(current?.title || current?.description);
  const [view, setView] = useState("new");
  const shown = view === "current" && hasCurrent ? current : draft;
  return (
    <BlockStack gap="300">
      <InlineStack align="space-between" blockAlign="center" gap="200">
        <Text as="p" variant="bodySm" fontWeight="semibold">{L("How it looks on Google")}</Text>
        {hasCurrent ? (
          <ButtonGroup variant="segmented">
            <Button size="slim" pressed={view === "current"} onClick={() => setView("current")}>{L("Now")}</Button>
            <Button size="slim" pressed={view === "new"} onClick={() => setView("new")}>{L("After publishing")}</Button>
          </ButtonGroup>
        ) : null}
      </InlineStack>
      <Snippet title={shown.title} description={shown.description} host={host} siteName={siteName} kind={kind} />
      <InlineStack gap="400" wrap={false}>
        <div style={{ flex: 1 }}><Meter label={L("Meta title")} length={String(shown.title || "").length} max={maxTitle} /></div>
        <div style={{ flex: 1 }}><Meter label={L("Meta description")} length={String(shown.description || "").length} max={maxDesc} /></div>
      </InlineStack>
    </BlockStack>
  );
}
