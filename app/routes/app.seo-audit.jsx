import { useUiText } from "../ui-text.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFetcher, useLoaderData, useLocation, useNavigate, useRevalidator, useSearchParams } from "react-router";
import { ActionList, Badge, Banner, BlockStack, Box, Button, Card, Checkbox, Divider, InlineGrid, InlineStack, Modal, Page, Popover, ProgressBar, Select, Text, TextField, Tooltip } from "@shopify/polaris";
import { authenticate } from "../shopify.server.js";
import { auditCatalog } from "../seo-audit.js";
import { getCatalogAudit } from "../catalog-audit.server.js";
import { createAltTextJob, createGenerateJob } from "../jobs.server.js";
import { enqueueSeoJob } from "../queue.server.js";
import { getBillingContext, reserveIfFreePlan } from "../billing.gating.server.js";
import { adminLocaleFromRequest, resolveOutputLanguage } from "../output-language.js";
import { EmptyState } from "../components/route-feedback.jsx";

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

const toneForGrade = (grade) => grade === "good" ? "success" : grade === "critical" ? "critical" : "warning";
const issueHelp = (issue) => {
  if (issue.key === "meta_title") return "Meta title arama sonuçlarında ürün başlığı olarak kullanılır.";
  if (issue.key === "meta_description") return "Meta description arama sonuçlarında ürün özetini güçlendirir.";
  if (issue.key === "missing_alt") return "ALT metni görsel erişilebilirliği ve görsel aramayı destekler.";
  if (issue.key === "duplicate_title" || issue.key === "duplicate_description") return "Tekrarlanan metadata ürünlerin birbirinden ayrılmasını zorlaştırabilir.";
  return "Bu öneri SEO ve erişilebilirlik kalitesini artırmaya yardımcı olur.";
};

// Collections and pages: same meta tag rules as products, fixed on the Collections & pages screen.
function ContentAuditCard({ content, isTurkish, L, search }) {
  if (!content) return null;
  const sections = [
    { kind: "collections", data: content.collections, title: isTurkish ? "Koleksiyonlar" : "Collections", noun: isTurkish ? "koleksiyon" : "collections" },
    { kind: "pages", data: content.pages, title: isTurkish ? "Sayfalar" : "Pages", noun: isTurkish ? "sayfa" : "pages" },
  ];
  const editUrl = (kind) => {
    const params = new URLSearchParams(search || "");
    ["q", "issue", "severity", "grade", "fresh", "cursor"].forEach((key) => params.delete(key));
    params.set("tab", kind);
    return `/app/content-seo?${params.toString()}`;
  };
  return (
    <Card>
      <BlockStack gap="400">
        <BlockStack gap="100">
          <Text as="h2" variant="headingMd">{isTurkish ? "Koleksiyon ve sayfa sonuçları" : "Collection and page results"}</Text>
          <Text as="p" tone="subdued">{isTurkish ? "Koleksiyon ve sayfaların meta başlık ve açıklamaları, ürünlerle aynı kurallarla puanlanır." : "Collection and page meta titles and descriptions are scored with the same rules as products."}</Text>
        </BlockStack>
        <InlineGrid columns={{ xs: 1, md: 2 }} gap="400">
          {sections.map(({ kind, data, title, noun }) => {
            const attention = (data?.rows || []).filter((row) => row.grade !== "good");
            const missing = (data?.rows || []).filter((row) => row.issues.some((issue) => issue.severity === "critical")).length;
            return (
              <Box key={kind} padding="400" borderWidth="025" borderColor="border" borderRadius="200">
                <BlockStack gap="300">
                  <InlineStack align="space-between" blockAlign="center">
                    <Text as="h3" variant="headingSm">{title}</Text>
                    {data?.available && data.summary.items ? <Badge tone={toneForGrade(data.summary.averageScore >= 85 ? "good" : data.summary.averageScore >= 60 ? "needs_work" : "critical")}>{`${data.summary.averageScore}/100`}</Badge> : null}
                  </InlineStack>
                  {!data?.available ? (
                    <Text as="p" tone="subdued">{isTurkish ? "Bu içerik şu anda okunamadı. Sayfayı yenileyip tekrar deneyin." : "This content could not be read right now. Refresh to try again."}</Text>
                  ) : !data.summary.items ? (
                    <Text as="p" tone="subdued">{isTurkish ? `Mağazada ${noun} bulunamadı.` : `No ${noun} found in this store.`}</Text>
                  ) : (
                    <>
                      <Text as="p">{isTurkish
                        ? `${data.summary.items} ${noun} incelendi · ${data.summary.good} sağlıklı · ${attention.length} dikkat gerekiyor`
                        : `${data.summary.items} ${noun} scanned · ${data.summary.good} healthy · ${attention.length} need attention`}</Text>
                      {missing ? <Text as="p" tone="critical">{isTurkish ? `${missing} ${noun} için meta etiketi eksik.` : `${missing} ${noun} are missing meta tags.`}</Text> : null}
                      {attention.slice(0, 5).map((row) => (
                        <InlineStack key={row.id} gap="200" blockAlign="center" wrap={false}>
                          <Badge tone={toneForGrade(row.grade)}>{`${row.score}`}</Badge>
                          <BlockStack gap="0">
                            <Text as="span" fontWeight="semibold">{row.title}</Text>
                            <Text as="span" variant="bodySm" tone="subdued">{row.issues.map((issue) => L(issue.label)).join(" · ")}</Text>
                          </BlockStack>
                        </InlineStack>
                      ))}
                      {attention.length > 5 ? <Text as="p" variant="bodySm" tone="subdued">{isTurkish ? `+${attention.length - 5} daha` : `+${attention.length - 5} more`}</Text> : null}
                      {!attention.length ? <Text as="p" tone="success">{L("No material SEO issues found.")}</Text> : null}
                    </>
                  )}
                  <InlineStack>
                    <Button url={editUrl(kind)} variant={attention.length ? "primary" : "secondary"}>{isTurkish ? `${title} için SEO üret` : `Improve ${noun}`}</Button>
                  </InlineStack>
                </BlockStack>
              </Box>
            );
          })}
        </InlineGrid>
      </BlockStack>
    </Card>
  );
}

export default function SeoAuditPage() {
  const L = useUiText();
  const { audit, content, truncated, scannedAt, locale, billing } = useLoaderData();
  const { summary, rows } = audit;
  const openIssues = summary.needsWork + summary.critical;
  const isTurkish = String(locale).toLowerCase().startsWith("tr");
  const fetcher = useFetcher();
  const revalidator = useRevalidator();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selected, setSelected] = useState(() => new Set());
  const [selectionScope, setSelectionScope] = useState("none");
  const [issueFilter, setIssueFilter] = useState(() => searchParams.get("issue") || "all");
  const [severityFilter, setSeverityFilter] = useState(() => searchParams.get("severity") || "all");
  const [gradeFilter, setGradeFilter] = useState(() => searchParams.get("grade") || "all");
  const [productQuery, setProductQuery] = useState(() => searchParams.get("q") || "");
  const [currentPage, setCurrentPage] = useState(1);
  const [showGenerateConfirm, setShowGenerateConfirm] = useState(false);
  const [expandedRows, setExpandedRows] = useState(() => new Set());
  const searchInputRef = useRef(null);
  const selectedRows = useMemo(() => rows.filter((row) => selected.has(row.id)), [rows, selected]);
  const filteredRows = useMemo(() => rows.filter((row) => {
    const matchesQuery = !productQuery.trim() || row.title.toLowerCase().includes(productQuery.trim().toLowerCase());
    const matchesIssue = issueFilter === "all" || row.issues.some((issue) => issueFilter === "duplicate_metadata" ? issue.key === "duplicate_title" || issue.key === "duplicate_description" : issue.key === issueFilter);
    const matchesSeverity = severityFilter === "all" || row.issues.some((issue) => issue.severity === severityFilter);
    const matchesGrade = gradeFilter === "all" || (gradeFilter === "attention" ? row.grade !== "good" : row.grade === gradeFilter);
    return matchesQuery && matchesIssue && matchesSeverity && matchesGrade;
  }), [rows, productQuery, issueFilter, severityFilter, gradeFilter]);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [currentPage, filteredRows]);
  useEffect(() => {
    setCurrentPage(1);
  }, [productQuery, issueFilter, severityFilter, gradeFilter]);
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    next.delete("cursor");
    productQuery ? next.set("q", productQuery) : next.delete("q");
    issueFilter !== "all" ? next.set("issue", issueFilter) : next.delete("issue");
    severityFilter !== "all" ? next.set("severity", severityFilter) : next.delete("severity");
    gradeFilter !== "all" ? next.set("grade", gradeFilter) : next.delete("grade");
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
  }, [productQuery, issueFilter, severityFilter, gradeFilter]);
  useEffect(() => {
    setCurrentPage((page) => Math.min(page, pageCount));
  }, [pageCount]);
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
      if (event.key === "Escape" && (productQuery || issueFilter !== "all" || severityFilter !== "all" || gradeFilter !== "all")) {
        setProductQuery("");
        setIssueFilter("all");
        setSeverityFilter("all");
        setGradeFilter("all");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [productQuery, issueFilter, severityFilter, gradeFilter]);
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
  const toggle = (id) => setSelected((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); setSelectionScope(next.size ? "manual" : "none"); return next; });
  const [selectMenuOpen, setSelectMenuOpen] = useState(false);
  const selectIssues = () => { setSelected(new Set(filteredRows.filter((row) => row.issues.length).map((row) => row.id))); setSelectionScope("filtered"); };
  const selectFirstTen = () => { setSelected(new Set(filteredRows.slice(0, 10).map((row) => row.id))); setSelectionScope("first10"); };
  const selectAll = () => { setSelected(new Set(filteredRows.map((row) => row.id))); setSelectionScope("filtered"); };
  const selectCurrentPage = () => setSelected((current) => {
    const next = new Set(current);
    paginatedRows.forEach((row) => next.add(row.id));
    setSelectionScope("page");
    return next;
  });
  const selectMissingMetadata = () => { setSelected(new Set(filteredRows.filter((row) => row.issues.some((issue) => issue.key === "meta_title" || issue.key === "meta_description")).map((row) => row.id))); setSelectionScope("filtered"); };
  const selectLowScores = () => { setSelected(new Set(filteredRows.filter((row) => row.score < 70).map((row) => row.id))); setSelectionScope("filtered"); };
  const fitSelectionToFreeLimit = () => { setSelected(new Set(selectedRows.slice(0, freeRemaining).map((row) => row.id))); setSelectionScope("free-limit"); };
  const limitError = fetcher.data?.ok === false && fetcher.data?.code === "FREE_LIMIT_EXCEEDED";
  const improveUrl = (title) => {
    const params = new URLSearchParams(location.search || "");
    params.set("tab", "products");
    params.set("q", title);
    ["after", "before", "cursor"].forEach((key) => params.delete(key));
    return `/app/seo-tools?${params.toString()}`;
  };
  const improveUrlForRow = (row) => {
    const params = new URLSearchParams(location.search || "");
    params.set("tab", "products");
    params.set("q", row.title);
    params.set("productId", row.id);
    return `/app/seo-tools?${params.toString()}`;
  };
  const formatScanTime = (value) => {
    try { return new Date(value).toLocaleString(); } catch { return ""; }
  };

  return (
      <Page fullWidth title={isTurkish ? "SEO Denetimi" : "SEO Audit"} subtitle={isTurkish ? "Neyin düzeltilmesi gerektiğini görün: ürünlerin, koleksiyonların ve sayfaların skoru ve sorunları." : "See what needs fixing: scores and issues for products, collections and pages."} secondaryActions={[{ content: isTurkish ? "Tüm içeriği SEO Araçları'nda düzenle" : "Edit all content in SEO Tools", url: `/app/seo-tools${location.search || ""}` }]}>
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
                {exceedsFreeLimit ? ` Reduce the ${selectedRows.length} selected products before starting.` : ""}
              </Text>
              {exceedsFreeLimit && freeRemaining > 0 ? (
                <InlineStack>
                  <Button onClick={fitSelectionToFreeLimit}>Keep first {freeRemaining} selected</Button>
                </InlineStack>
              ) : null}
            </BlockStack>
          </Banner>
        ) : null}
        <Banner tone="info" action={{ content: isTurkish ? "Yenile" : "Refresh", onAction: () => { const next = new URLSearchParams(location.search); next.set("fresh", "1"); navigate(`${location.pathname}?${next.toString()}`, { replace: true, preventScrollReset: true }); }, loading: revalidator.state !== "idle" }}>
          <BlockStack gap="100">
            <Text as="p">{truncated ? (isTurkish ? "Denetim, yapılandırılmış katalog limitine kadar en son güncellenen ürünleri gösteriyor. " : "The audit shows the most recently updated products up to the configured catalog limit. ") : ""}{isTurkish ? `Son tarama: ${formatScanTime(scannedAt)} · ${rows.length} ürün incelendi.` : `Last scan: ${formatScanTime(scannedAt)} · ${rows.length} products scanned.`}</Text>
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
          <Box padding="400">
              <div style={{ position: "sticky", top: 0, zIndex: 2, background: "var(--p-color-bg-surface)", paddingBottom: 12 }}>
              <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
              <BlockStack gap="100">
                <Text as="h2" variant="headingMd">{isTurkish ? "Ürün sonuçları" : "Product results"}</Text>
              <InlineStack gap="200" blockAlign="center" wrap>
                <Text as="p" tone="subdued">{isTurkish ? `${selectedRows.length} seçili · ${missingAltCount} eksik ALT metni` : `${selectedRows.length} selected · ${missingAltCount} missing ALT texts`}</Text>
                {selectionScope !== "none" && selectedRows.length ? <Badge tone="info">{selectionScope === "page" ? (isTurkish ? "Bu sayfa" : "This page") : selectionScope === "first10" ? (isTurkish ? "İlk 10" : "First 10") : selectionScope === "free-limit" ? (isTurkish ? "Free limite uyarlandı" : "Fit to Free limit") : (isTurkish ? "Filtrelenen sonuçlar" : "Filtered results")}</Badge> : null}
              </InlineStack>
              </BlockStack>
              <InlineStack gap="200" wrap>
                {/* One selection menu instead of six buttons. */}
                <Popover
                  active={selectMenuOpen}
                  onClose={() => setSelectMenuOpen(false)}
                  activator={<Button disclosure onClick={() => setSelectMenuOpen((open) => !open)}>{isTurkish ? "Seç" : "Select"}</Button>}
                >
                  <ActionList
                    onActionAnyItem={() => setSelectMenuOpen(false)}
                    items={[
                      { content: isTurkish ? "Sorunlu ürünler (filtreye göre)" : "Products with issues (filtered)", onAction: selectIssues },
                      { content: isTurkish ? "Meta etiketi eksik olanlar" : "Missing meta tags", onAction: selectMissingMetadata },
                      { content: isTurkish ? "Skoru 70'in altında olanlar" : "Score below 70", onAction: selectLowScores },
                      { content: isTurkish ? "Bu sayfa" : "This page", onAction: selectCurrentPage },
                      { content: isTurkish ? "İlk 10 ürün" : "First 10 products", onAction: selectFirstTen },
                      { content: isTurkish ? "Tüm ürünler" : "All products", onAction: selectAll },
                    ]}
                  />
                </Popover>
                {selectedRows.length ? <Button variant="plain" onClick={() => { setSelected(new Set()); setSelectionScope("none"); }}>{isTurkish ? "Seçimi temizle" : "Clear selection"}</Button> : null}
                <Tooltip content={billing.isPro ? L("Generate ALT text only for selected products with missing image ALT text.") : L("Each image uses one of your monthly Free plan generations.")}>
                  <span>
                    <Button onClick={() => submit("generate_missing_alt")} disabled={!selectedAltRows.length || !missingAltCount || fetcher.state !== "idle"}>{isTurkish ? "Eksik ALT üret" : "Generate missing ALT"}</Button>
                  </span>
                </Tooltip>
                <Tooltip content={L("Create SEO title and description drafts for the selected products.")}>
                  <span>
                    <Button
                      variant="primary"
                      onClick={() => setShowGenerateConfirm(true)}
                      disabled={!selectedRows.length || exceedsFreeLimit || fetcher.state !== "idle"}
                      loading={fetcher.state !== "idle"}
                    >
                      {isTurkish ? "Seçili SEO'yu iyileştir" : "Improve selected SEO"}
                    </Button>
                  </span>
                </Tooltip>
              </InlineStack>
              <InlineStack gap="200" wrap>
                <TextField
                  inputRef={searchInputRef}
                  label={isTurkish ? "Ürün ara" : "Search products"}
                  labelHidden
                  value={productQuery}
                  onChange={setProductQuery}
                  placeholder={isTurkish ? "Ürün adına göre ara" : "Search by product name"}
                  clearButton
                  onClearButtonClick={() => setProductQuery("")}
                  autoComplete="off"
                />
                <Select
                  label={isTurkish ? "Sorun türü" : "Issue type"}
                  labelInline
                  value={issueFilter}
                  onChange={setIssueFilter}
                  options={[
                    { label: isTurkish ? "Tüm sorunlar" : "All issues", value: "all" },
                    { label: L("Meta title"), value: "meta_title" },
                    { label: L("Meta description"), value: "meta_description" },
                    { label: isTurkish ? "Tekrarlanan metadata" : "Duplicate metadata", value: "duplicate_metadata" },
                    { label: isTurkish ? "Eksik ALT" : "Missing ALT", value: "missing_alt" },
                  ]}
                />
                <Select
                  label={isTurkish ? "Öncelik" : L("Priority")}
                  labelInline
                  value={severityFilter}
                  onChange={setSeverityFilter}
                  options={[
                    { label: isTurkish ? "Tüm öncelikler" : "All priorities", value: "all" },
                    { label: isTurkish ? "Kritik" : "Critical", value: "critical" },
                    { label: isTurkish ? "Uyarı" : "Warning", value: "warning" },
                  ]}
                />
                <Select
                  label={isTurkish ? "Skor durumu" : "Score status"}
                  labelInline
                  value={gradeFilter}
                  onChange={setGradeFilter}
                  options={[
                    { label: isTurkish ? "Tüm skorlar" : "All scores", value: "all" },
                    { label: isTurkish ? "Tamamlandı" : "Healthy", value: "good" },
                    { label: isTurkish ? "Dikkat gerekenler" : "Needs attention", value: "attention" },
                    { label: isTurkish ? "Kısmen eksik" : "Needs work", value: "needs_work" },
                    { label: isTurkish ? "Tamamen eksik" : "Critical", value: "critical" },
                  ]}
                />
              </InlineStack>
              {(productQuery || issueFilter !== "all" || severityFilter !== "all" || gradeFilter !== "all") ? (
                <InlineStack gap="200" blockAlign="center" wrap>
                  <Text as="span" variant="bodySm" tone="subdued">{isTurkish ? "Aktif filtreler:" : "Active filters:"}</Text>
                  {productQuery ? <Button size="slim" onClick={() => setProductQuery("")}>{`${isTurkish ? "Arama" : "Search"}: ${productQuery} ×`}</Button> : null}
                  {issueFilter !== "all" ? <Button size="slim" onClick={() => setIssueFilter("all")}>{`${isTurkish ? "Sorun" : "Issue"}: ${issueFilter} ×`}</Button> : null}
                  {severityFilter !== "all" ? <Button size="slim" onClick={() => setSeverityFilter("all")}>{`${isTurkish ? "Öncelik" : L("Priority")}: ${severityFilter} ×`}</Button> : null}
                  {gradeFilter !== "all" ? <Button size="slim" onClick={() => setGradeFilter("all")}>{`${isTurkish ? "Skor" : "Score"}: ${gradeFilter} ×`}</Button> : null}
                  <Button variant="plain" size="slim" onClick={() => { setProductQuery(""); setIssueFilter("all"); setSeverityFilter("all"); setGradeFilter("all"); }}>{isTurkish ? "Tümünü temizle" : "Clear all"}</Button>
                </InlineStack>
              ) : null}
              <InlineStack align="space-between" blockAlign="center" gap="200" wrap>
                <Text as="p" tone="subdued">{isTurkish ? `${rows.length} ürünün ${filteredRows.length} tanesi gösteriliyor` : `Showing ${filteredRows.length} of ${rows.length} products`}</Text>
                <Text as="p" variant="bodySm" tone="subdued">{isTurkish ? "Kısayol: / ara · Esc filtreleri temizle" : "Shortcut: / to search · Esc to clear filters"}</Text>
              </InlineStack>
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
                    <Text as="p">AI drafts will be created for {selectedRows.length} selected product{selectedRows.length === 1 ? "" : "s"}.</Text>
                    <Text as="p" tone="subdued">{L("The generated content is reviewed in Generation History before it is applied to Shopify.")}</Text>
                    {!billing.isPro ? <Text as="p" tone="warning">Free plan usage remaining after this action: {Math.max(0, freeRemaining - selectedRows.length)}.</Text> : null}
                  </BlockStack>
                </Modal.Section>
              </Modal>
            </InlineStack>
            </div>
          </Box>
          <Divider />
          {filteredRows.length ? paginatedRows.map((row) => (
            <Box key={row.id} padding="400" borderBlockEndWidth="025" borderColor="border">
              <InlineStack align="space-between" blockAlign="start" gap="300" wrap>
                <InlineStack gap="300" blockAlign="start" wrap>
                  <Checkbox label={isTurkish ? `${row.title} ürününü seç` : `Select ${row.title}`} labelHidden checked={selected.has(row.id)} onChange={() => toggle(row.id)} />
                  <BlockStack gap="150">
                  <InlineStack gap="200" blockAlign="center">
                    <Text as="h3" variant="headingSm">{row.title}</Text>
                    <Badge tone={toneForGrade(row.grade)}>{row.score}/100</Badge>
                  </InlineStack>
                  {row.issues.length ? row.issues
                    .filter((issue) => {
                      if (severityFilter !== "all" && issue.severity !== severityFilter) return false;
                      if (issueFilter === "all") return true;
                      if (issueFilter === "duplicate_metadata") return issue.key === "duplicate_title" || issue.key === "duplicate_description";
                      return issue.key === issueFilter;
                    })
                    .map((issue, index) => <Tooltip key={`${issue.label}-${index}`} content={issueHelp(issue)}><span><Text as="p" tone={issue.severity === "critical" ? "critical" : "subdued"}>• {issue.key === "missing_alt" ? L("{n} product images missing ALT text", { n: row.missingAlt }) : L(issue.label)}</Text></span></Tooltip>) : <Text as="p" tone="success">{L("No material SEO issues found.")}</Text>}
                  {expandedRows.has(row.id) ? <InlineStack gap="300" wrap>
                    <Text as="p" variant="bodySm" tone={row.metaTitle ? "subdued" : "critical"}>
                      Meta title: {row.metaTitle ? `${row.metaTitle.length}/60` : "missing"}
                    </Text>
                    <Text as="p" variant="bodySm" tone={row.metaDescription ? "subdued" : "critical"}>
                      Meta description: {row.metaDescription ? `${row.metaDescription.length}/160` : "missing"}
                    </Text>
                  </InlineStack> : null}
                  <Button size="slim" variant="plain" onClick={() => setExpandedRows((current) => { const next = new Set(current); if (next.has(row.id)) next.delete(row.id); else next.add(row.id); return next; })}>
                    {expandedRows.has(row.id) ? (isTurkish ? "Detayları gizle" : "Hide details") : (isTurkish ? "Detayları göster" : "Show details")}
                  </Button>
                  </BlockStack>
                </InlineStack>
                <Button url={improveUrlForRow(row)}>{isTurkish ? "İyileştir" : "Improve"}</Button>
              </InlineStack>
            </Box>
          )) : <EmptyState
            title={isTurkish ? "Ürün bulunamadı" : "No products found"}
            description={isTurkish ? "Filtreleri temizleyin veya SEO Tools ekranından yeni bir işlem başlatın." : "Clear the filters or start a new action from SEO Tools."}
            primaryAction={{ content: isTurkish ? "Filtreleri temizle" : "Clear filters", onClick: () => { setProductQuery(""); setIssueFilter("all"); setSeverityFilter("all"); setGradeFilter("all"); } }}
            secondaryAction={{ content: isTurkish ? "SEO Tools'u aç" : L("Open SEO Tools"), url: "/app/seo-tools" }}
          />}
          {filteredRows.length > pageSize ? (
            <Box padding="400">
              <InlineStack align="center" gap="100" wrap>
                <Button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  accessibilityLabel={isTurkish ? "Önceki sayfa" : "Previous page"}
                >
                  {isTurkish ? "Önceki" : "Previous"}
                </Button>
                {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
                  <Button
                    key={page}
                    variant={page === currentPage ? "primary" : "secondary"}
                    onClick={() => setCurrentPage(page)}
                    accessibilityLabel={`${isTurkish ? "Sayfa" : "Page"} ${page}`}
                  >
                    {page}
                  </Button>
                ))}
                <Button
                  disabled={currentPage === pageCount}
                  onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
                  accessibilityLabel={isTurkish ? "Sonraki sayfa" : "Next page"}
                >
                  {isTurkish ? "Sonraki" : "Next"}
                </Button>
              </InlineStack>
              <Box paddingBlockStart="200">
                <Text as="p" tone="subdued" alignment="center">
                  {isTurkish
                    ? `Sayfa ${currentPage} / ${pageCount} · ${filteredRows.length} ürün`
                    : `Page ${currentPage} of ${pageCount} · ${filteredRows.length} products`}
                </Text>
              </Box>
            </Box>
          ) : null}
        </Card>

        <ContentAuditCard content={content} isTurkish={isTurkish} L={L} search={location.search} />
      </BlockStack>
    </Page>
  );
}
