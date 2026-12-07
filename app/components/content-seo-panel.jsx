// Collections & pages tab of SEO Tools: list items with their meta tags, select the ones to
// improve and start a generation job (posted to the /app/content-seo action, reviewed in history).
import { useEffect, useMemo, useState } from "react";
import { useFetcher, useLocation, useNavigate } from "react-router";
import { Badge, Banner, BlockStack, Box, Button, Checkbox, IndexTable, InlineStack, Text, Thumbnail, useIndexResourceState } from "@shopify/polaris";
import { CollectionIcon, PageIcon } from "@shopify/polaris-icons";
import { ScoreBadge } from "./score-badge.jsx";

export function ContentSeoPanel({ kind, items = [], tr, billing, error: loadError }) {
  const fetcher = useFetcher();
  const navigate = useNavigate();
  const location = useLocation();
  const [onlyMissing, setOnlyMissing] = useState(true);
  const [genTitle, setGenTitle] = useState(true);
  const [genDescription, setGenDescription] = useState(true);

  const isPages = kind === "pages";
  const rows = useMemo(
    () => (onlyMissing ? items.filter((item) => !item.metaTitle || !item.metaDescription) : items),
    [items, onlyMissing],
  );
  const { selectedResources, allResourcesSelected, handleSelectionChange, clearSelection } = useIndexResourceState(rows);
  const missingTitle = items.filter((item) => !item.metaTitle).length;
  const missingDescription = items.filter((item) => !item.metaDescription).length;
  const selectedCount = selectedResources.length;
  const remaining = Number(billing?.free?.remaining ?? 0);
  const overLimit = !billing?.isPro && selectedCount > remaining;
  const error = fetcher.data?.ok === false ? fetcher.data.error : null;

  useEffect(() => {
    if (fetcher.data?.ok && fetcher.data.jobId) {
      navigate(`/app/generation-history/${encodeURIComponent(fetcher.data.jobId)}${location.search || ""}`);
    }
  }, [fetcher.data, navigate, location.search]);

  // A new tab or filter shows different rows, so start with an empty selection.
  useEffect(() => { clearSelection(); }, [kind, onlyMissing, clearSelection]);

  const generate = () => {
    const chosen = rows.filter((row) => selectedResources.includes(row.id)).map((row) => ({ id: row.id, title: row.title }));
    const form = new FormData();
    form.set("intent", "generate");
    form.set("kind", kind);
    form.set("targets", JSON.stringify(chosen));
    form.set("metaTitle", String(genTitle));
    form.set("metaDescription", String(genDescription));
    fetcher.submit(form, { method: "post", action: `/app/content-seo${location.search || ""}` });
  };

  const noun = isPages ? (tr ? "sayfa" : "pages") : (tr ? "koleksiyon" : "collections");
  const title = isPages ? (tr ? "Sayfa SEO" : "Page SEO") : (tr ? "Koleksiyon SEO" : "Collection SEO");
  const description = isPages
    ? (tr ? "Mağaza sayfalarınız için meta başlık ve açıklama üretin." : "Generate meta titles and descriptions for your store pages.")
    : (tr ? "Koleksiyonlarınız için meta başlık ve açıklama üretin." : "Generate meta titles and descriptions for your collections.");

  return (
    <>
      <Box padding="400" background="bg-surface-secondary" borderRadius="200">
        <BlockStack gap="200">
          <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
            <BlockStack gap="100">
              <Text as="h2" variant="headingMd">{title}</Text>
              <Text as="p" tone="subdued">{description}</Text>
            </BlockStack>
            <Button
              variant="primary"
              onClick={generate}
              loading={fetcher.state !== "idle"}
              disabled={!selectedCount || overLimit || (!genTitle && !genDescription)}
            >
              {selectedCount ? `${tr ? "Öneri üret" : "Generate suggestions"} (${selectedCount})` : (tr ? "Öneri üret" : "Generate suggestions")}
            </Button>
          </InlineStack>
          <InlineStack gap="300" blockAlign="center" wrap>
            <InlineStack gap="100" blockAlign="center"><Badge tone="info">{items.length}</Badge><Text as="span" variant="bodySm">{tr ? "Toplam" : "Total"}</Text></InlineStack>
            <InlineStack gap="100" blockAlign="center"><Badge tone={missingTitle ? "warning" : "success"}>{missingTitle}</Badge><Text as="span" variant="bodySm">{tr ? "Meta başlık eksik" : "Missing meta title"}</Text></InlineStack>
            <InlineStack gap="100" blockAlign="center"><Badge tone={missingDescription ? "warning" : "success"}>{missingDescription}</Badge><Text as="span" variant="bodySm">{tr ? "Meta açıklama eksik" : "Missing meta description"}</Text></InlineStack>
            <Text as="span" variant="bodySm" tone="subdued" aria-live="polite">{`${selectedCount} ${tr ? "seçili" : "selected"}`}</Text>
          </InlineStack>
        </BlockStack>
      </Box>
      <Box paddingInline="400">
        <BlockStack gap="200">
          <InlineStack gap="400" wrap>
            <Checkbox label={tr ? "Yalnızca eksik olanlar" : "Only missing"} checked={onlyMissing} onChange={setOnlyMissing} />
            <Checkbox label={tr ? "Meta başlık üret" : "Generate meta title"} checked={genTitle} onChange={setGenTitle} />
            <Checkbox label={tr ? "Meta açıklama üret" : "Generate meta description"} checked={genDescription} onChange={setGenDescription} />
          </InlineStack>
          {!billing?.isPro ? (
            <Text as="p" variant="bodySm" tone={overLimit ? "critical" : "subdued"}>
              {overLimit
                ? (tr ? `Ücretsiz planda bu ay ${remaining} üretim hakkınız kaldı. Seçimi azaltın veya Pro'ya geçin.` : `You have ${remaining} free generations left this month. Select fewer items or upgrade to Pro.`)
                : (tr ? `Her öğe 1 üretim hakkı kullanır (${remaining} kaldı).` : `Each item uses 1 generation credit (${remaining} remaining).`)}
            </Text>
          ) : null}
          {loadError ? <Banner tone="critical" title={tr ? "Bu sekme yüklenemedi" : "This tab could not be loaded"}>{loadError}</Banner> : null}
          {error ? <Banner tone="critical">{error}</Banner> : null}
        </BlockStack>
      </Box>
      <IndexTable
        resourceName={{ singular: isPages ? (tr ? "sayfa" : "page") : (tr ? "koleksiyon" : "collection"), plural: noun }}
        itemCount={rows.length}
        selectedItemsCount={allResourcesSelected ? "All" : selectedCount}
        onSelectionChange={handleSelectionChange}
        headings={[
          { title: isPages ? (tr ? "Sayfa" : "Page") : (tr ? "Koleksiyon" : "Collection") },
          { title: tr ? "Skor" : "Score" },
          { title: tr ? "Meta başlık" : "Meta title" },
          { title: tr ? "Meta açıklama" : "Meta description" },
        ]}
        emptyState={
          <Box padding="600">
            <Text as="p" alignment="center" tone="subdued">
              {onlyMissing
                ? (tr ? `Meta etiketi eksik ${noun} yok.` : `No ${noun} with missing meta tags.`)
                : (tr ? `Henüz ${noun} yok.` : `No ${noun} yet.`)}
            </Text>
          </Box>
        }
      >
        {rows.map((row, index) => (
          <IndexTable.Row id={row.id} key={row.id} position={index} selected={selectedResources.includes(row.id)}>
            <IndexTable.Cell>
              <InlineStack gap="300" blockAlign="center" wrap={false}>
                <Thumbnail source={row.image || (isPages ? PageIcon : CollectionIcon)} alt={row.title || ""} size="small" />
                <BlockStack gap="050">
                  <Text as="span" fontWeight="semibold">{row.title || "—"}</Text>
                  <Text as="span" variant="bodySm" tone="subdued">{`/${isPages ? "pages" : "collections"}/${row.handle}`}</Text>
                </BlockStack>
              </InlineStack>
            </IndexTable.Cell>
            <IndexTable.Cell><ScoreBadge score={row.score} /></IndexTable.Cell>
            <IndexTable.Cell>
              {row.metaTitle ? <Text as="span" truncate>{row.metaTitle}</Text> : <Badge tone="attention">{tr ? "Eksik" : "Missing"}</Badge>}
            </IndexTable.Cell>
            <IndexTable.Cell>
              {row.metaDescription
                ? <Text as="span" variant="bodySm" tone="subdued" truncate>{row.metaDescription.slice(0, 90)}</Text>
                : <Badge tone="attention">{tr ? "Eksik" : "Missing"}</Badge>}
            </IndexTable.Cell>
          </IndexTable.Row>
        ))}
      </IndexTable>
      <Box paddingInline="400" paddingBlockEnd="400">
        <Text as="p" variant="bodySm" tone="subdued">
          {tr
            ? "Öneriler önce Üretim Geçmişi'nde incelemenize sunulur; onaylamadan mağazanızda hiçbir şey değişmez ve her yayın geri alınabilir."
            : "Suggestions open in Generation History for review first. Nothing changes in your store until you approve, and every publish can be undone."}
        </Text>
      </Box>
    </>
  );
}
