import { useUiText } from "../ui-text.js";
import { ImageIcon } from "@shopify/polaris-icons";
import { ScoreBadge } from "../components/score-badge.jsx";
import { RelativeTime } from "../components/relative-time.jsx";
import { useEffect, useMemo, useState } from "react";
import { useFetcher, useLoaderData, useLocation, useNavigate, useRevalidator, useSearchParams } from "react-router";
import { ChoiceList, EmptySearchResult, IndexFilters, IndexFiltersMode, IndexTable, Thumbnail, Badge, Banner, BlockStack, Box, Button, Card, InlineGrid, InlineStack, Modal, Page, ProgressBar, Text, Tooltip, useSetIndexFiltersMode } from "@shopify/polaris";
import { authenticate } from "../shopify.server.js";
import { auditCatalog } from "../seo-audit.js";
import { getCatalogAudit } from "../catalog-audit.server.js";
import { createAltTextJob, createGenerateJob } from "../jobs.server.js";
import { enqueueSeoJob } from "../queue.server.js";
import { getBillingContext, reserveIfFreePlan } from "../billing.gating.server.js";
import { adminLocaleFromRequest, resolveOutputLanguage } from "../output-language.js";

function parseIds(value) {
  try {
    const parsed = JSON.parse(String(value || "[]"));
    return Array.isArray(parsed) ? [...new Set(parsed.map(String).filter(Boolean))].slice(0, 500) : [];
  } catch {
    return [];
  }
}

async function getStoredSettings(admin) {
  const response = await admin.graphql(`#graphql
    query AuditSettings {
      shop { metafield(namespace: "ai_seo_assistant", key: "settings") { value } }
    }
  `);
  const json = await response.json();
  try { return JSON.parse(json?.data?.shop?.metafield?.value || "{}"); } catch { return {}; }
}

async function fetchSelectedProducts(admin, ids) {
  const products = [];
  for (let index = 0; index < ids.length; index += 100) {
    const response = await admin.graphql(`#graphql
      query AuditSelectedProducts($ids: [ID!]!) {
        nodes(ids: $ids) {
          __typename
          ... on Product {
            id title
            media(first: 50) {
              nodes { ... on MediaImage { id image { url altText } } }
            }
          }
        }
      }
    `, { variables: { ids: ids.slice(index, index + 100) } });
    const json = await response.json();
    products.push(...(json?.data?.nodes || []).filter((node) => node?.__typename === "Product"));
  }
  return products;
}

export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request);
  const locale = new URL(request.url).searchParams.get("locale") || "en";
  const fresh = new URL(request.url).searchParams.get("fresh") === "1";
  const scan = await getCatalogAudit(admin, session.shop, { fresh });
  const billing = await getBillingContext({ shop: session.shop, admin });
  return {
    audit: scan.audit,
    content: scan.content || null,
    truncated: scan.truncated,
    scannedAt: scan.scannedAt,
    locale,
    billing: { isPro: billing.isPro, free: billing.free },
  };
}

export async function action({ request }) {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("intent") || "");
  const ids = parseIds(form.get("productIds"));
  if (!ids.length) return { ok: false, error: "Select at least one product." };

  const billing = await getBillingContext({ shop: session.shop, admin });
  const products = await fetchSelectedProducts(admin, ids);
  if (!products.length) return { ok: false, error: "The selected products could not be loaded." };
  const settings = await getStoredSettings(admin);
  const language = resolveOutputLanguage({ settings, adminLocale: adminLocaleFromRequest(request) });

  if (intent === "generate_product_seo") {
    if (!billing.isPro) {
      const reservation = await reserveIfFreePlan({ shop: session.shop, productCount: products.length, admin });
      if (!reservation.ok) {
        return {
          ok: false,
          code: reservation.code || "FREE_LIMIT_EXCEEDED",
          billing: { free: reservation.free },
          error: `Your monthly Free plan has ${reservation.free?.remaining ?? 0} product generation(s) remaining.`,
        };
      }
    }
    const job = await createGenerateJob({
      shop: session.shop,
      seed: { language, settings: { ...settings, source: "seo_audit" }, fields: { metaTitle: true, metaDescription: true } },
      productIds: products.map((product) => product.id),
      productTitlesById: Object.fromEntries(products.map((product) => [product.id, product.title])),
      usageReserved: !billing.isPro,
    });
    await enqueueSeoJob(job.id, "generate");
    return { ok: true, intent, jobId: job.id };
  }

  if (intent === "generate_missing_alt") {
    const images = products.flatMap((product) => (product.media?.nodes || [])
      .filter((media) => media?.image?.url && !String(media?.image?.altText || "").trim())
      .map((media) => ({ productId: product.id, productTitle: product.title, mediaId: media.id, imageUrl: media.image.url, currentAltText: "" })))
      .slice(0, Math.max(1, Number(process.env.SEO_AUDIT_MAX_IMAGES_PER_JOB || 1000)));
    if (!images.length) return { ok: false, error: "The selected products have no images with missing ALT text." };
    if (!billing.isPro) {
      const reservation = await reserveIfFreePlan({ shop: session.shop, productCount: images.length, admin });
      if (!reservation.ok) {
        return {
          ok: false,
          code: reservation.code || "FREE_LIMIT_EXCEEDED",
          billing: { free: reservation.free },
          error: `These products have ${images.length} images missing ALT text, but your Free plan has ${reservation.free?.remaining ?? 0} generation(s) left this month.`,
        };
      }
    }
    const job = await createAltTextJob({ shop: session.shop, seed: { language, settings: { ...settings, source: "seo_audit" } }, images, usageReserved: !billing.isPro });
    await enqueueSeoJob(job.id, "generate");
    return { ok: true, intent, jobId: job.id };
  }

  return { ok: false, error: "Unsupported action." };
}


// Shows a row's issues in one cell: the first one, then "+N" with the rest in a tooltip.
function IssuesCell({ row, L, tr }) {
  if (!row.issues.length) return <Text as="span" tone="success">{tr ? "Sorun yok" : "No issues"}</Text>;
  const label = (issue) => (issue.key === "missing_alt" ? L("{n} product images missing ALT text", { n: row.missingAlt }) : L(issue.label));
  const [first, ...rest] = row.issues;
  const content = (
    <InlineStack gap="100" blockAlign="center" wrap={false}>
      <Box maxWidth="240px"><Text as="span" tone={first.severity === "critical" ? "critical" : undefined} truncate>{label(first)}</Text></Box>
      {rest.length ? <Badge>{`+${rest.length}`}</Badge> : null}
    </InlineStack>
  );
  return (
    <Tooltip content={<BlockStack gap="100">{row.issues.map((issue, index) => <Text key={index} as="p" variant="bodySm">• {label(issue)}</Text>)}</BlockStack>}>
      {content}
    </Tooltip>
  );
}

function MetaLength({ value, max, tr }) {
  const text = String(value || "");
  if (!text) return <Badge tone="attention">{tr ? "Eksik" : "Missing"}</Badge>;
  return <Text as="span" tone={text.length > max ? "critical" : "subdued"}>{`${text.length}/${max}`}</Text>;
}

export default function SeoAuditPage() {
  const L = useUiText();
  const { audit, content, truncated, scannedAt, locale, billing } = useLoaderData();
  const { summary, rows } = audit;
  const openIssues = summary.needsWork + summary.critical;
  const isTurkish = String(locale).toLowerCase().startsWith("tr");
  const tr = isTurkish;
  const fetcher = useFetcher();
  const revalidator = useRevalidator();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState(() => (["collections", "pages"].includes(searchParams.get("view")) ? searchParams.get("view") : "products"));
  const [selected, setSelected] = useState(() => new Set());
  const [issueFilter, setIssueFilter] = useState(() => searchParams.get("issue") || "all");
  const [severityFilter, setSeverityFilter] = useState(() => searchParams.get("severity") || "all");
  const [gradeFilter, setGradeFilter] = useState(() => searchParams.get("grade") || "all");
  const [productQuery, setProductQuery] = useState(() => searchParams.get("q") || "");
  const [currentPage, setCurrentPage] = useState(1);
  const [showGenerateConfirm, setShowGenerateConfirm] = useState(false);
  const isProducts = view === "products";
  const viewData = isProducts ? null : content?.[view];
  const viewRows = isProducts ? rows : (viewData?.rows || []);
  const selectedRows = useMemo(() => rows.filter((row) => selected.has(row.id)), [rows, selected]);
  const filteredRows = useMemo(() => viewRows.filter((row) => {
    const matchesQuery = !productQuery.trim() || row.title.toLowerCase().includes(productQuery.trim().toLowerCase());
    const matchesIssue = issueFilter === "all" || row.issues.some((issue) => issueFilter === "duplicate_metadata" ? issue.key === "duplicate_title" || issue.key === "duplicate_description" : issue.key === issueFilter);
    const matchesSeverity = severityFilter === "all" || row.issues.some((issue) => issue.severity === severityFilter);
    const matchesGrade = gradeFilter === "all" || (gradeFilter === "attention" ? row.grade !== "good" : row.grade === gradeFilter);
    return matchesQuery && matchesIssue && matchesSeverity && matchesGrade;
  }), [viewRows, productQuery, issueFilter, severityFilter, gradeFilter]);
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [currentPage, filteredRows]);
  useEffect(() => {
    setCurrentPage(1);
  }, [view, productQuery, issueFilter, severityFilter, gradeFilter]);
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    next.delete("cursor");
    view !== "products" ? next.set("view", view) : next.delete("view");
    productQuery ? next.set("q", productQuery) : next.delete("q");
    issueFilter !== "all" ? next.set("issue", issueFilter) : next.delete("issue");
    severityFilter !== "all" ? next.set("severity", severityFilter) : next.delete("severity");
    gradeFilter !== "all" ? next.set("grade", gradeFilter) : next.delete("grade");
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
  }, [view, productQuery, issueFilter, severityFilter, gradeFilter]);
  useEffect(() => {
    setCurrentPage((page) => Math.min(page, pageCount));
  }, [pageCount]);
  const selectedAltRows = useMemo(() => selectedRows.filter((row) => row.missingAlt > 0), [selectedRows]);
  const missingAltCount = selectedAltRows.reduce((sum, row) => sum + row.missingAlt, 0);
  const freeRemaining = Math.max(0, Number(billing?.free?.remaining || 0));
  const exceedsFreeLimit = !billing.isPro && selectedRows.length > freeRemaining;

  useEffect(() => {
    if (fetcher.data?.ok && fetcher.data?.jobId) navigate(`/app/generation-history/${encodeURIComponent(fetcher.data.jobId)}`);
  }, [fetcher.data, navigate]);

  const submit = (intent) => {
    const targetRows = intent === "generate_missing_alt" ? selectedAltRows : selectedRows;
    fetcher.submit({ intent, productIds: JSON.stringify(targetRows.map((row) => row.id)) }, { method: "post" });
  };
  const fitSelectionToFreeLimit = () => setSelected(new Set(selectedRows.slice(0, freeRemaining).map((row) => row.id)));
  const limitError = fetcher.data?.ok === false && fetcher.data?.code === "FREE_LIMIT_EXCEEDED";
  const editUrlForRow = (row) => {
    const params = new URLSearchParams(location.search || "");
    ["q", "issue", "severity", "grade", "fresh", "cursor", "view"].forEach((key) => params.delete(key));
    params.set("tab", view);
    params.set("q", row.title);
    if (isProducts) params.set("productId", row.id);
    return `/app/seo-tools?${params.toString()}`;
  };

  // IndexTable selection: a page checkbox selects the page; "select all" selects every filtered row.
  const pageIds = paginatedRows.map((row) => row.id);
  const allFilteredSelected = filteredRows.length > 0 && filteredRows.every((row) => selected.has(row.id));
  const onSelectionChange = (type, isSelecting, selection) => {
    setSelected((current) => {
      const next = new Set(current);
      const apply = (ids) => ids.forEach((id) => (isSelecting ? next.add(id) : next.delete(id)));
      if (type === "all") apply(filteredRows.map((row) => row.id));
      else if (type === "page") apply(pageIds);
      else if (type === "single") apply([selection]);
      else if (Array.isArray(selection)) apply(pageIds.slice(Math.min(...selection), Math.max(...selection) + 1));
      return next;
    });
  };

  const issueChoices = [
    { label: L("Meta title"), value: "meta_title" },
    { label: L("Meta description"), value: "meta_description" },
    { label: tr ? "Tekrarlanan meta" : "Duplicate meta tags", value: "duplicate_metadata" },
    ...(isProducts ? [{ label: tr ? "Eksik ALT" : "Missing ALT", value: "missing_alt" }] : []),
  ];
  const severityChoices = [
    { label: tr ? "Kritik" : "Critical", value: "critical" },
    { label: tr ? "Uyarı" : "Warning", value: "warning" },
  ];
  const gradeChoices = [
    { label: tr ? "Sağlıklı" : "Healthy", value: "good" },
    { label: tr ? "Dikkat gerekenler" : "Needs attention", value: "attention" },
    { label: tr ? "Kısmen eksik" : "Needs work", value: "needs_work" },
    { label: tr ? "Kritik" : "Critical", value: "critical" },
  ];
  const filterSpec = [
    { key: "issue", label: tr ? "Sorun türü" : "Issue type", value: issueFilter, set: setIssueFilter, choices: issueChoices },
    { key: "severity", label: tr ? "Öncelik" : L("Priority"), value: severityFilter, set: setSeverityFilter, choices: severityChoices },
    { key: "grade", label: tr ? "Skor durumu" : "Score status", value: gradeFilter, set: setGradeFilter, choices: gradeChoices },
  ];
  const filters = filterSpec.map((spec) => ({
    key: spec.key,
    label: spec.label,
    pinned: true,
    filter: <ChoiceList title={spec.label} titleHidden choices={spec.choices} selected={[spec.value]} onChange={(value) => spec.set(value[0] || "all")} />,
  }));
  const appliedFilters = filterSpec
    .filter((spec) => spec.value !== "all")
    .map((spec) => ({ key: spec.key, label: `${spec.label}: ${spec.choices.find((choice) => choice.value === spec.value)?.label || spec.value}`, onRemove: () => spec.set("all") }));
  const clearAllFilters = () => { setProductQuery(""); setIssueFilter("all"); setSeverityFilter("all"); setGradeFilter("all"); };
  const { mode, setMode } = useSetIndexFiltersMode(productQuery || appliedFilters.length ? IndexFiltersMode.Filtering : IndexFiltersMode.Default);

  const views = [
    { id: "products", content: tr ? "Ürünler" : "Products", count: rows.length },
    { id: "collections", content: tr ? "Koleksiyonlar" : "Collections", count: content?.collections?.available ? content.collections.rows.length : null },
    { id: "pages", content: tr ? "Sayfalar" : "Pages", count: content?.pages?.available ? content.pages.rows.length : null },
  ];
  const viewTabs = views.map((item) => ({ id: item.id, content: item.content, badge: item.count === null ? undefined : String(item.count), onAction: () => setView(item.id), isLocked: true }));
  const nameHeading = isProducts ? (tr ? "Ürün" : "Product") : view === "pages" ? (tr ? "Sayfa" : "Page") : (tr ? "Koleksiyon" : "Collection");
  const unavailable = !isProducts && !viewData?.available;

  return (
      <Page title={isTurkish ? "SEO Denetimi" : "SEO Audit"} subtitle={isTurkish ? "Neyin düzeltilmesi gerektiğini görün: ürünlerin, koleksiyonların ve sayfaların skoru ve sorunları." : "See what needs fixing: scores and issues for products, collections and pages."} secondaryActions={[{ content: isTurkish ? "Tüm içeriği SEO Araçları'nda düzenle" : "Edit all content in SEO Tools", url: `/app/seo-tools${location.search || ""}` }]}>
      <BlockStack gap="400">
        {fetcher.data?.ok === false ? (
          <Banner
            tone={limitError ? "warning" : "critical"}
            title={limitError ? (isTurkish ? "Free plan limiti doldu" : L("Free plan limit reached")) : (isTurkish ? "Üretim başlatılamadı" : "Could not start generation")}
            action={limitError ? { content: isTurkish ? "Planları görüntüle" : L("View plans"), url: "/app/billing" } : undefined}
          >
            {fetcher.data.error}
          </Banner>
        ) : null}
        {fetcher.state !== "idle" ? (
          <Banner tone="info" title={isTurkish ? "Üretim hazırlanıyor" : "Preparing generation"}>
            <BlockStack gap="200">
              <Text as="p">{isTurkish ? `${selectedRows.length} seçili ürün için SEO önerileri hazırlanıyor.` : `SEO recommendations are being prepared for ${selectedRows.length} selected products.`}</Text>
              <ProgressBar progress={35} accessibilityLabel={isTurkish ? "Üretim hazırlanıyor" : "Generation in progress"} />
            </BlockStack>
          </Banner>
        ) : null}
        {!billing.isPro ? (
          <Banner
            tone={exceedsFreeLimit ? "warning" : "info"}
            title={exceedsFreeLimit ? L("Selection exceeds your Free plan allowance") : L("Free plan usage")}
            action={{ content: L("View plans"), url: "/app/billing" }}
          >
            <BlockStack gap="200">
              <Text as="p">
              {isTurkish ? `Bu ay ${freeRemaining} ürün üretim hakkınız kaldı.` : `You have ${freeRemaining} product generation${freeRemaining === 1 ? "" : "s"} remaining this month.`}
                {exceedsFreeLimit ? (isTurkish ? ` Başlamadan önce ${selectedRows.length} seçili ürünü azaltın.` : ` Reduce the ${selectedRows.length} selected products before starting.`) : ""}
              </Text>
              {exceedsFreeLimit && freeRemaining > 0 ? (
                <InlineStack>
                  <Button onClick={fitSelectionToFreeLimit}>{isTurkish ? `İlk ${freeRemaining} seçimi tut` : `Keep first ${freeRemaining} selected`}</Button>
                </InlineStack>
              ) : null}
            </BlockStack>
          </Banner>
        ) : null}
        <Banner tone="info" action={{ content: isTurkish ? "Yenile" : "Refresh", onAction: () => { const next = new URLSearchParams(location.search); next.set("fresh", "1"); navigate(`${location.pathname}?${next.toString()}`, { replace: true, preventScrollReset: true }); }, loading: revalidator.state !== "idle" }}>
          <BlockStack gap="100">
            <Text as="p">{truncated ? (isTurkish ? "Denetim, yapılandırılmış katalog limitine kadar en son güncellenen ürünleri gösteriyor. " : "The audit shows the most recently updated products up to the configured catalog limit. ") : ""}{isTurkish ? "Son tarama: " : "Last scan: "}<RelativeTime value={scannedAt} locale={L.locale} />{isTurkish ? ` · ${rows.length} ürün incelendi.` : ` · ${rows.length} products scanned.`}</Text>
            <Text as="p" variant="bodySm" tone="subdued">{isTurkish ? "Bu özet mevcut denetim kapsamına aittir; daha geniş katalog için SEO Tools'u kullanabilirsiniz." : "This summary reflects the current audit scope; use SEO Tools for a broader catalog workflow."}</Text>
          </BlockStack>
        </Banner>
        <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="300">
          <Card><BlockStack gap="200"><Text as="p" tone="subdued">{isTurkish ? "Ortalama skor" : "Average score"}</Text><Text as="p" variant="heading2xl">{summary.averageScore}</Text><ProgressBar progress={summary.averageScore} tone={summary.averageScore >= 85 ? "success" : "highlight"} /><Button variant="plain" onClick={() => setGradeFilter("all")}>{isTurkish ? "Tüm sonuçları gör" : "View all results"}</Button></BlockStack></Card>
          <Card><BlockStack gap="100"><Text as="p" tone="subdued">{isTurkish ? "İncelenen ürün" : "Products scanned"}</Text><Text as="p" variant="heading2xl">{summary.products}</Text><Text as="p" variant="bodySm" tone="subdued">{isTurkish ? "Denetim kapsamı" : "Audit scope"}</Text><Button variant="plain" onClick={() => { setProductQuery(""); setIssueFilter("all"); setSeverityFilter("all"); setGradeFilter("all"); }}>{isTurkish ? "Kapsamı görüntüle" : "View scope"}</Button></BlockStack></Card>
          <Card><BlockStack gap="100"><Text as="p" tone="subdued">{isTurkish ? "Sağlıklı" : "Healthy"}</Text><Text as="p" variant="heading2xl">{summary.good}</Text><Text as="p" variant="bodySm" tone="success">{summary.products ? Math.round((summary.good / summary.products) * 100) : 0}% {isTurkish ? "katalog" : "of catalog"}</Text><Button variant="plain" onClick={() => setGradeFilter("good")}>{isTurkish ? "Sağlıklıları filtrele" : "Filter healthy"}</Button></BlockStack></Card>
          <Card><BlockStack gap="100"><Text as="p" tone="subdued">{isTurkish ? "Dikkat gerekiyor" : "Need attention"}</Text><Text as="p" variant="heading2xl">{summary.needsWork + summary.critical}</Text><Text as="p" variant="bodySm" tone={openIssues ? "warning" : "success"}>{openIssues ? (isTurkish ? "İnceleme önerilir" : "Review recommended") : (isTurkish ? "Aksiyon gerekmiyor" : "No action needed")}</Text><Button variant="plain" onClick={() => setGradeFilter("attention")}>{isTurkish ? "Sorunları filtrele" : "Filter issues"}</Button></BlockStack></Card>
        </InlineGrid>

        <Card padding="0">
          <IndexFilters
            tabs={viewTabs}
            selected={Math.max(0, views.findIndex((item) => item.id === view))}
            onSelect={(index) => setView(views[index]?.id || "products")}
            canCreateNewView={false}
            queryValue={productQuery}
            queryPlaceholder={isProducts ? (tr ? "Ürün adına göre ara" : "Search by product name") : (tr ? "Ada göre ara" : "Search by name")}
            onQueryChange={setProductQuery}
            onQueryClear={() => setProductQuery("")}
            filters={filters}
            appliedFilters={appliedFilters}
            onClearAll={clearAllFilters}
            mode={mode}
            setMode={setMode}
            cancelAction={{ onAction: clearAllFilters }}
          />
          {unavailable ? (
            <Box padding="400">
              <Banner tone="warning">{tr ? "Bu içerik şu anda okunamadı. Sayfayı yenileyip tekrar deneyin." : "This content could not be read right now. Refresh to try again."}</Banner>
            </Box>
          ) : (
            <IndexTable
              resourceName={isProducts ? (tr ? { singular: "ürün", plural: "ürün" } : { singular: "product", plural: "products" }) : view === "pages" ? (tr ? { singular: "sayfa", plural: "sayfa" } : { singular: "page", plural: "pages" }) : (tr ? { singular: "koleksiyon", plural: "koleksiyon" } : { singular: "collection", plural: "collections" })}
              itemCount={filteredRows.length}
              selectable={isProducts}
              selectedItemsCount={allFilteredSelected && filteredRows.length > paginatedRows.length ? "All" : pageIds.filter((id) => selected.has(id)).length}
              hasMoreItems={filteredRows.length > paginatedRows.length}
              onSelectionChange={onSelectionChange}
              promotedBulkActions={[{
                content: `${tr ? "Seçili SEO'yu iyileştir" : "Improve selected SEO"} (${selectedRows.length})`,
                onAction: () => setShowGenerateConfirm(true),
                disabled: exceedsFreeLimit || fetcher.state !== "idle",
              }]}
              bulkActions={missingAltCount ? [{ content: tr ? `Eksik ALT üret (${missingAltCount} görsel)` : `Generate missing ALT (${missingAltCount} images)`, onAction: () => submit("generate_missing_alt") }] : undefined}
              headings={[
                { title: nameHeading },
                { title: tr ? "Skor" : "Score" },
                { title: tr ? "Sorunlar" : "Issues" },
                { title: tr ? "Meta başlık" : "Meta title" },
                { title: tr ? "Meta açıklama" : "Meta description" },
                { title: tr ? "İşlem" : "Action", hidden: true },
              ]}
              emptyState={
                <EmptySearchResult
                  title={viewRows.length ? (tr ? "Eşleşen sonuç yok" : "No matching results") : (tr ? "Henüz içerik yok" : "Nothing here yet")}
                  description={viewRows.length ? (tr ? "Aramayı veya filtreleri değiştirmeyi deneyin." : "Try changing the search or filters.") : undefined}
                  withIllustration
                />
              }
              pagination={filteredRows.length > pageSize ? {
                hasPrevious: currentPage > 1,
                onPrevious: () => setCurrentPage((page) => Math.max(1, page - 1)),
                hasNext: currentPage < pageCount,
                onNext: () => setCurrentPage((page) => Math.min(pageCount, page + 1)),
                label: `${currentPage} / ${pageCount}`,
              } : undefined}
            >
              {paginatedRows.map((row, index) => (
                <IndexTable.Row id={row.id} key={row.id} position={index} selected={selected.has(row.id)}>
                  <IndexTable.Cell>
                    <InlineStack gap="300" blockAlign="center" wrap={false}>
                      {isProducts ? <Thumbnail source={row.image || ImageIcon} alt={row.title} size="small" /> : null}
                      <Box maxWidth="260px"><Text as="span" fontWeight="semibold" truncate>{row.title}</Text></Box>
                    </InlineStack>
                  </IndexTable.Cell>
                  <IndexTable.Cell><ScoreBadge score={row.score} /></IndexTable.Cell>
                  <IndexTable.Cell><IssuesCell row={row} L={L} tr={tr} /></IndexTable.Cell>
                  <IndexTable.Cell><MetaLength value={row.metaTitle} max={60} tr={tr} /></IndexTable.Cell>
                  <IndexTable.Cell><MetaLength value={row.metaDescription} max={160} tr={tr} /></IndexTable.Cell>
                  <IndexTable.Cell>
                    <div onClick={(event) => event.stopPropagation()}>
                      <Button size="slim" url={editUrlForRow(row)}>{tr ? "İyileştir" : "Improve"}</Button>
                    </div>
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          )}
          <Modal
            open={showGenerateConfirm}
            onClose={() => setShowGenerateConfirm(false)}
            title={L("Review generation scope")}
            primaryAction={{
              content: L("Generate for {n} products", { n: selectedRows.length }),
              onAction: () => { setShowGenerateConfirm(false); submit("generate_product_seo"); },
              loading: fetcher.state !== "idle",
            }}
            secondaryActions={[{ content: L("Cancel"), onAction: () => setShowGenerateConfirm(false) }]}
          >
            <Modal.Section>
              <BlockStack gap="200">
                <Text as="p">{isTurkish ? `${selectedRows.length} seçili ürün için yapay zekâ taslakları oluşturulacak.` : `AI drafts will be created for ${selectedRows.length} selected product${selectedRows.length === 1 ? "" : "s"}.`}</Text>
                <Text as="p" tone="subdued">{L("The generated content is reviewed in Generation History before it is applied to Shopify.")}</Text>
                {!billing.isPro ? <Text as="p" tone="caution">{isTurkish ? `Bu işlemden sonra kalan ücretsiz üretim hakkı: ${Math.max(0, freeRemaining - selectedRows.length)}.` : `Free plan usage remaining after this action: ${Math.max(0, freeRemaining - selectedRows.length)}.`}</Text> : null}
              </BlockStack>
            </Modal.Section>
          </Modal>
        </Card>
      </BlockStack>
    </Page>
  );
}
