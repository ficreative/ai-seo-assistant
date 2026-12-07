// Collections & pages tabs of SEO Tools: the table under the shared search/filter bar. Select
// items, then start a generation job (posted to the /app/content-seo action, reviewed in history).
import { useEffect, useMemo, useState } from "react";
import { useFetcher, useLocation, useNavigate } from "react-router";
import { Badge, Banner, BlockStack, Box, Checkbox, EmptySearchResult, IndexTable, InlineStack, Modal, Text, Thumbnail } from "@shopify/polaris";
import { CollectionIcon, PageIcon } from "@shopify/polaris-icons";
import { ScoreBadge } from "./score-badge.jsx";

function matches(item, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;
  return [item.title, item.handle, item.metaTitle, item.metaDescription].some((value) => String(value || "").toLowerCase().includes(q));
}

export function ContentSeoPanel({ kind, items = [], tr, billing, error: loadError, query = "", missing = "all" }) {
  const fetcher = useFetcher();
  const navigate = useNavigate();
  const location = useLocation();
  const [selected, setSelected] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [genTitle, setGenTitle] = useState(true);
  const [genDescription, setGenDescription] = useState(true);

  const isPages = kind === "pages";
  const rows = useMemo(() => items.filter((item) => {
    const incomplete = !item.metaTitle || !item.metaDescription;
    if (missing === "missing" && !incomplete) return false;
    if (missing === "complete" && incomplete) return false;
    return matches(item, query);
  }), [items, missing, query]);
  const rowIds = rows.map((row) => row.id);
  const selectedCount = selected.length;
  const remaining = Number(billing?.free?.remaining ?? 0);
  const overLimit = !billing?.isPro && selectedCount > remaining;
  const error = fetcher.data?.ok === false ? fetcher.data.error : null;

  useEffect(() => {
    if (fetcher.data?.ok && fetcher.data.jobId) {
      navigate(`/app/generation-history/${encodeURIComponent(fetcher.data.jobId)}${location.search || ""}`);
    }
  }, [fetcher.data, navigate, location.search]);

  // Another tab shows different items, so start with an empty selection.
  useEffect(() => { setSelected([]); }, [kind]);

  const onSelectionChange = (type, isSelecting, selection) => {
    const set = new Set(selected);
    const apply = (ids) => ids.forEach((id) => (isSelecting ? set.add(id) : set.delete(id)));
    if (type === "all" || type === "page") apply(rowIds);
    else if (type === "single") apply([selection]);
    else if (Array.isArray(selection)) apply(rowIds.slice(Math.min(...selection), Math.max(...selection) + 1));
    setSelected([...set]);
  };

  const generate = () => {
    const chosen = items.filter((item) => selected.includes(item.id)).map((item) => ({ id: item.id, title: item.title }));
    const form = new FormData();
    form.set("intent", "generate");
    form.set("kind", kind);
    form.set("targets", JSON.stringify(chosen));
    form.set("metaTitle", String(genTitle));
    form.set("metaDescription", String(genDescription));
    fetcher.submit(form, { method: "post", action: `/app/content-seo${location.search || ""}` });
  };

  const noun = isPages ? (tr ? "sayfa" : "pages") : (tr ? "koleksiyon" : "collections");
  const missingBadge = <Badge tone="attention">{tr ? "Eksik" : "Missing"}</Badge>;

  return (
    <>
      {loadError || error ? (
        <Box padding="400">
          <BlockStack gap="200">
            {loadError ? <Banner tone="critical" title={tr ? "Bu sekme yüklenemedi" : "This tab could not be loaded"}>{loadError}</Banner> : null}
            {error ? <Banner tone="critical">{error}</Banner> : null}
          </BlockStack>
        </Box>
      ) : null}
      <IndexTable
        resourceName={{ singular: isPages ? (tr ? "sayfa" : "page") : (tr ? "koleksiyon" : "collection"), plural: noun }}
        itemCount={rows.length}
        selectedItemsCount={rowIds.filter((id) => selected.includes(id)).length}
        onSelectionChange={onSelectionChange}
        promotedBulkActions={[{ content: `${tr ? "Öneri üret" : "Generate suggestions"} (${selectedCount})`, onAction: () => setModalOpen(true) }]}
        headings={[
          { title: isPages ? (tr ? "Sayfa" : "Page") : (tr ? "Koleksiyon" : "Collection") },
          { title: tr ? "Skor" : "Score" },
          { title: tr ? "Meta başlık" : "Meta title" },
          { title: tr ? "Meta açıklama" : "Meta description" },
        ]}
        emptyState={
          <EmptySearchResult
            title={items.length ? (tr ? `Eşleşen ${noun} yok` : `No matching ${noun}`) : (tr ? `Henüz ${noun} yok` : `No ${noun} yet`)}
            description={items.length ? (tr ? "Aramayı veya filtreleri değiştirmeyi deneyin." : "Try changing the search or filters.") : undefined}
            withIllustration
          />
        }
      >
        {rows.map((row, index) => (
          <IndexTable.Row id={row.id} key={row.id} position={index} selected={selected.includes(row.id)}>
            <IndexTable.Cell>
              <InlineStack gap="300" blockAlign="center" wrap={false}>
                <Thumbnail source={row.image || (isPages ? PageIcon : CollectionIcon)} alt={row.title || ""} size="small" />
                <Box maxWidth="280px">
                  <BlockStack gap="050">
                    <Text as="span" fontWeight="semibold" truncate>{row.title || "—"}</Text>
                    <Text as="span" variant="bodySm" tone="subdued" truncate>{`/${isPages ? "pages" : "collections"}/${row.handle}`}</Text>
                  </BlockStack>
                </Box>
              </InlineStack>
            </IndexTable.Cell>
            <IndexTable.Cell><ScoreBadge score={row.score} /></IndexTable.Cell>
            <IndexTable.Cell>
              {row.metaTitle ? <Box maxWidth="240px"><Text as="span" truncate>{row.metaTitle}</Text></Box> : missingBadge}
            </IndexTable.Cell>
            <IndexTable.Cell>
              {row.metaDescription ? <Box maxWidth="280px"><Text as="span" tone="subdued" truncate>{row.metaDescription}</Text></Box> : missingBadge}
            </IndexTable.Cell>
          </IndexTable.Row>
        ))}
      </IndexTable>
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isPages ? (tr ? "Sayfa SEO önerileri" : "Page SEO suggestions") : (tr ? "Koleksiyon SEO önerileri" : "Collection SEO suggestions")}
        primaryAction={{
          content: tr ? "Üretimi başlat" : "Start generation",
          onAction: generate,
          loading: fetcher.state !== "idle",
          disabled: !selectedCount || overLimit || (!genTitle && !genDescription),
        }}
        secondaryActions={[{ content: tr ? "İptal" : "Cancel", onAction: () => setModalOpen(false) }]}
      >
        <Modal.Section>
          <BlockStack gap="300">
            <Text as="p">{`${selectedCount} ${tr ? `${noun} seçildi` : `${noun} selected`}`}</Text>
            <InlineStack gap="400">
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
            <Text as="p" variant="bodySm" tone="subdued">
              {tr
                ? "Öneriler önce Üretim Geçmişi'nde incelemenize sunulur; onaylamadan mağazanızda hiçbir şey değişmez."
                : "Suggestions open in Generation History for review first. Nothing changes in your store until you approve."}
            </Text>
            {error ? <Banner tone="critical">{error}</Banner> : null}
          </BlockStack>
        </Modal.Section>
      </Modal>
    </>
  );
}
