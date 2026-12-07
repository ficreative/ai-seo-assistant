// Shared columns for the SEO Tools tables. Every tab uses the same five headings and the same
// fixed column widths, so switching tabs never moves the columns.
import { Badge, BlockStack, Box, InlineStack, Text, Thumbnail } from "@shopify/polaris";

const WIDTHS = ["250px", "100px", "100px", "190px", "190px"];

export function seoTableHeadings(tr, { fourth, fifth } = {}) {
  return [
    { title: tr ? "Ad" : "Name" },
    { title: tr ? "Durum" : "Status" },
    { title: tr ? "Skor" : "Score" },
    { title: fourth || (tr ? "Meta başlık" : "Meta title") },
    { title: fifth ?? (tr ? "Meta açıklama" : "Meta description") },
  ];
}

// Content of column `index` (0–4) at its fixed width.
export function Col({ index, children }) {
  return <Box width={WIDTHS[index]} minWidth={WIDTHS[index]} maxWidth={WIDTHS[index]}>{children}</Box>;
}

export function NameCell({ image, title, subtitle }) {
  return (
    <Col index={0}>
      <InlineStack gap="300" blockAlign="center" wrap={false}>
        <Thumbnail source={image} alt={title || ""} size="small" />
        <Box minWidth="0" width="100%">
          <BlockStack gap="050">
            <Text as="span" fontWeight="semibold" truncate>{title || "—"}</Text>
            {subtitle ? <Text as="span" variant="bodySm" tone="subdued" truncate>{subtitle}</Text> : null}
          </BlockStack>
        </Box>
      </InlineStack>
    </Col>
  );
}

export function MetaCell({ index, value, max, tr }) {
  const text = String(value || "").trim();
  return (
    <Col index={index}>
      {text ? (
        <BlockStack gap="050">
          <Text as="span" truncate>{text}</Text>
          {max ? <Text as="span" variant="bodySm" tone={text.length > max ? "critical" : "subdued"}>{text.length}/{max}</Text> : null}
        </BlockStack>
      ) : <Badge tone="attention">{tr ? "Eksik" : "Missing"}</Badge>}
    </Col>
  );
}

export function StatusCell({ tone, label }) {
  return <Col index={1}>{label ? <Badge tone={tone}>{label}</Badge> : <Text as="span" tone="subdued">—</Text>}</Col>;
}

export function EmptyCell({ index }) {
  return <Col index={index}><Text as="span" tone="subdued">—</Text></Col>;
}
