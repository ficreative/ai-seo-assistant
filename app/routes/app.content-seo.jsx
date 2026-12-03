// Collections & pages SEO: list collections or online store pages with their meta tags,
// select the ones to improve and start a generation job (reviewed on the job detail page).
import { useEffect, useMemo, useState } from "react";
import { useFetcher, useLoaderData, useLocation, useNavigate, useSearchParams } from "react-router";
import {
  Badge, Banner, BlockStack, Box, Button, Card, Checkbox, IndexTable, InlineStack, Page, Tabs, Text, useIndexResourceState,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import { getBillingContext, reserveIfFreePlan } from "../billing.gating.server.js";
import { createContentSeoJob } from "../jobs.server.js";
import { enqueueSeoJob } from "../queue.server.js";
import { adminLocaleFromRequest, resolveOutputLanguage } from "../output-language.js";

const TABS = ["collections", "pages"];
const MAX_ITEMS = 250;

const SEO_FIELDS = `
  titleTag: metafield(namespace: "global", key: "title_tag") { value }
  descriptionTag: metafield(namespace: "global", key: "description_tag") { value }
`;

async function fetchAll(admin, kind) {
  const field = kind === "pages" ? "pages" : "collections";
  const extra = kind === "pages" ? "handle updatedAt" : "handle updatedAt image { url altText }";
  const items = [];
  let cursor = null;
  while (items.length < MAX_ITEMS) {
    const response = await admin.graphql(`#graphql
      query ContentSeoList($first: Int!, $after: String) {
        ${field}(first: $first, after: $after, sortKey: TITLE) {
          nodes { id title ${extra} ${SEO_FIELDS} }
          pageInfo { hasNextPage endCursor }
        }
      }`, { variables: { first: 50, after: cursor } });
    const json = await response.json();
    const connection = json?.data?.[field];
    for (const node of connection?.nodes || []) {
      items.push({
        id: node.id,
        title: node.title || "",
        handle: node.handle || "",
        image: node.image?.url || null,
        metaTitle: String(node.titleTag?.value || "").trim(),
        metaDescription: String(node.descriptionTag?.value || "").trim(),
      });
    }
    if (!connection?.pageInfo?.hasNextPage) break;
    cursor = connection.pageInfo.endCursor;
  }
  return items;
}

async function getSettings(admin) {
  const response = await admin.graphql(`#graphql
    query ContentSeoSettings { shop { metafield(namespace: "ai_seo_assistant", key: "settings") { value } } }`);
  const json = await response.json();
  try { return JSON.parse(json?.data?.shop?.metafield?.value || "{}"); } catch { return {}; }
}

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const url = new URL(request.url);
  const tab = TABS.includes(url.searchParams.get("tab")) ? url.searchParams.get("tab") : "collections";
  const [items, billing] = await Promise.all([fetchAll(admin, tab), getBillingContext({ shop: session.shop, admin })]);
  return {
    tab,
    items,
    locale: url.searchParams.get("locale") || "en",
    billing: { isPro: Boolean(billing.isPro), remaining: Number(billing.free?.remaining ?? 0) },
  };
};

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  if (String(form.get("intent")) !== "generate") return { ok: false, error: "Unknown intent" };

  const kind = String(form.get("kind")) === "pages" ? "PAGE" : "COLLECTION";
  let targets = [];
  try { targets = JSON.parse(String(form.get("targets") || "[]")); } catch { targets = []; }
  const prefix = kind === "PAGE" ? "gid://shopify/Page/" : "gid://shopify/Collection/";
  targets = (Array.isArray(targets) ? targets : [])
    .filter((t) => String(t?.id || "").startsWith(prefix))
    .slice(0, MAX_ITEMS)
    .map((t) => ({ id: String(t.id), title: String(t.title || "").slice(0, 255) }));
  if (!targets.length) return { ok: false, error: "Select at least one item." };

  const fields = { metaTitle: String(form.get("metaTitle")) !== "false", metaDescription: String(form.get("metaDescription")) !== "false" };
  if (!fields.metaTitle && !fields.metaDescription) return { ok: false, error: "Choose at least one field." };

  const billing = await getBillingContext({ shop: session.shop, admin });
  if (!billing.isPro) {
    const reservation = await reserveIfFreePlan({ shop: session.shop, productCount: targets.length, admin });
    if (!reservation.ok) {
      return { ok: false, code: reservation.code, error: `Your Free plan has ${reservation.free?.remaining ?? 0} generation(s) left this month.` };
    }
  }

  const settings = await getSettings(admin);
  const language = resolveOutputLanguage({ settings, adminLocale: adminLocaleFromRequest(request) });
  const job = await createContentSeoJob({
    shop: session.shop,
    kind,
    targets,
    seed: { language, settings: { ...settings, source: "content_seo" }, fields },
    usageReserved: !billing.isPro,
  });
  await enqueueSeoJob(job.id, "generate");
  return { ok: true, jobId: job.id };
};

export default function ContentSeo() {
  const { tab, items, locale, billing } = useLoaderData();
  const tr = String(locale).toLowerCase().startsWith("tr");
  const fetcher = useFetcher();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [onlyMissing, setOnlyMissing] = useState(true);
  const [genTitle, setGenTitle] = useState(true);
  const [genDescription, setGenDescription] = useState(true);

  const isPages = tab === "pages";
  const rows = useMemo(
    () => (onlyMissing ? items.filter((item) => !item.metaTitle || !item.metaDescription) : items),
    [items, onlyMissing],
  );
  const { selectedResources, allResourcesSelected, handleSelectionChange, clearSelection } = useIndexResourceState(rows);
  const missingTitle = items.filter((item) => !item.metaTitle).length;
  const missingDescription = items.filter((item) => !item.metaDescription).length;
  const selectedCount = selectedResources.length;
  const overLimit = !billing.isPro && selectedCount > billing.remaining;
  const error = fetcher.data?.ok === false ? fetcher.data.error : null;

  useEffect(() => {
    if (fetcher.data?.ok && fetcher.data.jobId) {
      navigate(`/app/generation-history/${encodeURIComponent(fetcher.data.jobId)}${location.search || ""}`);
    }
  }, [fetcher.data, navigate, location.search]);

  // A new tab or filter shows different rows, so start with an empty selection.
  useEffect(() => { clearSelection(); }, [tab, onlyMissing, clearSelection]);

  const switchTab = (index) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", TABS[index]);
    setSearchParams(next, { preventScrollReset: true });
  };

  const generate = () => {
    const chosen = rows.filter((row) => selectedResources.includes(row.id)).map((row) => ({ id: row.id, title: row.title }));
    const form = new FormData();
    form.set("intent", "generate");
    form.set("kind", tab);
    form.set("targets", JSON.stringify(chosen));
    form.set("metaTitle", String(genTitle));
    form.set("metaDescription", String(genDescription));
    fetcher.submit(form, { method: "post" });
  };

  const noun = isPages ? (tr ? "sayfa" : "pages") : (tr ? "koleksiyon" : "collections");
  const tabs = [
    { id: "collections", content: tr ? "Koleksiyonlar" : "Collections" },
    { id: "pages", content: tr ? "Sayfalar" : "Pages" },
  ];

  return (
    <Page
      title={tr ? "Koleksiyonlar ve sayfalar" : "Collections & pages"}
      subtitle={tr ? "Koleksiyon ve mağaza sayfalarınız için meta başlık ve açıklama üretin." : "Generate meta titles and descriptions for your collections and store pages."}
    >
      <BlockStack gap="400">
        <Card padding="0">
          <Tabs tabs={tabs} selected={isPages ? 1 : 0} onSelect={switchTab} fitted />
          <Box padding="400">
            <BlockStack gap="300">
              <InlineStack gap="300" wrap>
                <Badge tone="info">{`${items.length} ${tr ? "toplam" : "total"}`}</Badge>
                <Badge tone={missingTitle ? "warning" : "success"}>{`${missingTitle} ${tr ? "meta başlık eksik" : "missing meta title"}`}</Badge>
                <Badge tone={missingDescription ? "warning" : "success"}>{`${missingDescription} ${tr ? "meta açıklama eksik" : "missing meta description"}`}</Badge>
              </InlineStack>
              <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
                <InlineStack gap="400" wrap>
                  <Checkbox label={tr ? "Yalnızca eksik olanlar" : "Only missing"} checked={onlyMissing} onChange={setOnlyMissing} />
                  <Checkbox label={tr ? "Meta başlık" : "Meta title"} checked={genTitle} onChange={setGenTitle} />
                  <Checkbox label={tr ? "Meta açıklama" : "Meta description"} checked={genDescription} onChange={setGenDescription} />
                </InlineStack>
                <Button
                  variant="primary"
                  onClick={generate}
                  loading={fetcher.state !== "idle"}
                  disabled={!selectedCount || overLimit || (!genTitle && !genDescription)}
                >
                  {selectedCount ? `${tr ? "Öneri üret" : "Generate suggestions"} (${selectedCount})` : (tr ? "Öneri üret" : "Generate suggestions")}
                </Button>
              </InlineStack>
              {!billing.isPro ? (
                <Text as="p" variant="bodySm" tone={overLimit ? "critical" : "subdued"}>
                  {overLimit
                    ? (tr ? `Ücretsiz planda bu ay ${billing.remaining} üretim hakkınız kaldı. Seçimi azaltın veya Pro'ya geçin.` : `You have ${billing.remaining} free generations left this month. Select fewer items or upgrade to Pro.`)
                    : (tr ? `Her öğe 1 üretim hakkı kullanır (${billing.remaining} kaldı).` : `Each item uses 1 generation credit (${billing.remaining} remaining).`)}
                </Text>
              ) : null}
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
                  <BlockStack gap="050">
                    <Text as="span" fontWeight="semibold">{row.title || "—"}</Text>
                    <Text as="span" variant="bodySm" tone="subdued">{`/${isPages ? "pages" : "collections"}/${row.handle}`}</Text>
                  </BlockStack>
                </IndexTable.Cell>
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
        </Card>
        <Text as="p" variant="bodySm" tone="subdued">
          {tr
            ? "Öneriler önce Üretim Geçmişi'nde incelemenize sunulur; onaylamadan mağazanızda hiçbir şey değişmez ve her yayın geri alınabilir."
            : "Suggestions open in Generation History for review first. Nothing changes in your store until you approve, and every publish can be undone."}
        </Text>
      </BlockStack>
    </Page>
  );
}
