import { useFetcher, useLoaderData, useLocation, useNavigate, useRevalidator, useRouteError, isRouteErrorResponse } from "react-router";
import { useState } from "react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { Badge, Banner, BlockStack, Box, Button, Card, Checkbox, Divider, InlineGrid, InlineStack, Modal, Page, ProgressBar, Select, Text, Tooltip } from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import prisma from "../db.server.js";
import { auditCatalog } from "../seo-audit.js";
import { createTranslator } from "../i18n.js";
import { ErrorState } from "../components/route-feedback.jsx";
import { QuickWinCard } from "../components/quick-win-card.jsx";
import { getBillingContext, reserveIfFreePlan } from "../billing.gating.server.js";
import { createGenerateJob } from "../jobs.server.js";
import { enqueueSeoJob } from "../queue.server.js";
import { adminLocaleFromRequest, resolveOutputLanguage } from "../output-language.js";
import { selectQuickWinProducts } from "../quick-win.js";
import { getAutomationSetting, getAutomationStats } from "../automation.server.js";

function formatDate(value) {
  try { return new Date(value).toLocaleString(); } catch { return ""; }
}

function jobLabel(type) {
  if (type === "ALT_TEXT_IMAGES") return "Image ALT text";
  if (type === "BLOG_SEO_META") return "Blog SEO";
  if (type === "COLLECTION_SEO") return "Collection SEO";
  if (type === "PAGE_SEO") return "Page SEO";
  return "Product SEO";
}

function useMemoIssueCounts(rows = []) {
  return rows.reduce((counts, row) => {
    for (const issue of row.issues || []) {
      if (issue.key === "meta_title" && issue.label.includes("missing")) counts.missingTitle += 1;
      if (issue.key === "meta_description" && issue.label.includes("missing")) counts.missingDescription += 1;
      if (issue.key === "missing_alt") counts.missingAlt += 1;
      if (issue.key === "duplicate_title" || issue.key === "duplicate_description") counts.duplicates += 1;
    }
    return counts;
  }, { missingTitle: 0, missingDescription: 0, missingAlt: 0, duplicates: 0 });
}

const DASHBOARD_CARD_IDS = ["notifications", "metrics", "trend", "nextAction", "quickActions", "issues", "recentJobs"];
const DEFAULT_DASHBOARD_CARDS = Object.fromEntries(DASHBOARD_CARD_IDS.map((id) => [id, true]));

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const url = new URL(request.url);
  const locale = new URL(request.url).searchParams.get("locale") || "en";
  const range = ["7", "30", "90"].includes(url.searchParams.get("range")) ? url.searchParams.get("range") : "30";
  const [productResponse, recentJobs, settingsResponse] = await Promise.all([
    admin.graphql(`#graphql
      query DashboardSeoHealth {
        products(first: 100, sortKey: UPDATED_AT, reverse: true) {
          nodes {
            id title status seo { title description }
            media(first: 20) { nodes { ... on MediaImage { id image { altText } } } }
          }
          pageInfo { hasNextPage }
        }
      }
    `),
    prisma.seoJob.findMany({
      where: { shop: session.shop },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, jobType: true, status: true, phase: true, total: true, okCount: true, failedCount: true, publishOkCount: true, publishFailedCount: true, createdAt: true },
    }),
    admin.graphql(`#graphql
      query DashboardPreferences {
        shop { metafield(namespace: "ai_seo_assistant", key: "settings") { value } }
      }
    `),
  ]);
  const productJson = await productResponse.json();
  const settingsJson = await settingsResponse.json();
  let savedSettings = {};
  try { savedSettings = JSON.parse(settingsJson?.data?.shop?.metafield?.value || "{}"); } catch { savedSettings = {}; }
  const products = productJson?.data?.products?.nodes || [];
  const audit = auditCatalog(products);
  const now = new Date();
  const snapshotId = `${session.shop}:${now.toISOString().slice(0, 13)}`;
  await prisma.seoAuditSnapshot.upsert({
    where: { id: snapshotId },
    create: { id: snapshotId, shop: session.shop, averageScore: audit.summary.averageScore, products: audit.summary.products, healthy: audit.summary.good, needsWork: audit.summary.needsWork, critical: audit.summary.critical },
    update: { averageScore: audit.summary.averageScore, products: audit.summary.products, healthy: audit.summary.good, needsWork: audit.summary.needsWork, critical: audit.summary.critical },
  });
  const snapshots = await prisma.seoAuditSnapshot.findMany({
    where: { shop: session.shop, createdAt: { gte: new Date(now.getTime() - Number(range) * 24 * 60 * 60 * 1000) } },
    orderBy: { createdAt: "asc" },
    take: 30,
    select: { createdAt: true, averageScore: true },
  });
  for (const job of recentJobs.filter((item) => item.status === "failed")) {
    await prisma.appNotification.upsert({
      where: { shop_sourceKey: { shop: session.shop, sourceKey: `job_failed:${job.id}` } },
      create: { shop: session.shop, sourceKey: `job_failed:${job.id}`, kind: "job_failed", title: "Generation failed", body: `${jobLabel(job.jobType)} requires review or retry.`, href: `/app/generation-history/${encodeURIComponent(job.id)}` },
      update: {},
    });
  }
  const notifications = await prisma.appNotification.findMany({ where: { shop: session.shop }, orderBy: { createdAt: "desc" }, take: 8 });

  const [billingContext, automationRow, automationStats] = await Promise.all([
    getBillingContext({ shop: session.shop, admin }),
    getAutomationSetting(session.shop),
    getAutomationStats(session.shop),
  ]);
  const automation = { isPro: Boolean(billingContext.isPro), mode: automationRow?.mode || "off", ...automationStats };

  // First-run quick win: only for shops that have never generated anything.
  let quickWin = null;
  // `?preview=quickwin` lets us check the card on a store that already has history.
  if (!recentJobs.length || url.searchParams.get("preview") === "quickwin") {
    const billing = billingContext;
    const remaining = billing.isPro ? 3 : Number(billing.free?.remaining ?? 0);
    const picks = selectQuickWinProducts(audit.rows, Math.min(3, remaining));
    if (picks.length) quickWin = { products: picks, isPro: billing.isPro, freeLimit: billing.free?.monthlyLimit ?? billing.free?.limit ?? 10 };
  }

  return {
    quickWin,
    automation,
    audit,
    auditLimited: Boolean(productJson?.data?.products?.pageInfo?.hasNextPage),
    scannedAt: new Date().toISOString(),
    locale,
    range,
    snapshots,
    notifications,
    recentJobs,
    dashboardCards: { ...DEFAULT_DASHBOARD_CARDS, ...(savedSettings.dashboardCards || {}) },
  };
};

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("_action") || "");
  if (intent === "save_dashboard_cards") {
    let dashboardCards = {};
    try { dashboardCards = JSON.parse(String(form.get("dashboardCards") || "{}")); } catch { return { ok: false, error: "Invalid dashboard preferences" }; }
    const shopResponse = await admin.graphql(`#graphql
      query DashboardSettingsOwner { shop { id metafield(namespace: "ai_seo_assistant", key: "settings") { value } } }
    `);
    const shopJson = await shopResponse.json();
    const shop = shopJson?.data?.shop;
    if (!shop?.id) return { ok: false, error: "Shop not found" };
    let settings = {};
    try { settings = JSON.parse(shop.metafield?.value || "{}"); } catch { settings = {}; }
    const response = await admin.graphql(`#graphql
      mutation SaveDashboardPreferences($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) { userErrors { message } }
      }
    `, { variables: { metafields: [{ ownerId: shop.id, namespace: "ai_seo_assistant", key: "settings", type: "json", value: JSON.stringify({ ...settings, dashboardCards }) }] } });
    const json = await response.json();
    const errors = json?.data?.metafieldsSet?.userErrors || [];
    if (errors.length) return { ok: false, error: errors[0].message };
    return { ok: true, dashboardCards };
  }
  if (intent === "start_quick_win") {
    let ids = [];
    try { ids = JSON.parse(String(form.get("productIds") || "[]")); } catch { ids = []; }
    ids = (Array.isArray(ids) ? ids : []).map(String).filter((id) => id.startsWith("gid://shopify/Product/")).slice(0, 3);
    if (!ids.length) return { ok: false, error: "No products to improve." };

    const billing = await getBillingContext({ shop: session.shop, admin });
    if (!billing.isPro) {
      const reservation = await reserveIfFreePlan({ shop: session.shop, productCount: ids.length, admin });
      if (!reservation.ok) {
        return { ok: false, code: reservation.code, error: `Your Free plan has ${reservation.free?.remaining ?? 0} product generation(s) left this month.` };
      }
    }

    const settingsResponse = await admin.graphql(`#graphql
      query QuickWinSettings { shop { metafield(namespace: "ai_seo_assistant", key: "settings") { value } } }
    `);
    const settingsJson = await settingsResponse.json();
    let settings = {};
    try { settings = JSON.parse(settingsJson?.data?.shop?.metafield?.value || "{}"); } catch { settings = {}; }
    const language = resolveOutputLanguage({ settings, adminLocale: adminLocaleFromRequest(request) });

    const job = await createGenerateJob({
      shop: session.shop,
      seed: { language, settings: { ...settings, source: "quick_win" }, fields: { metaTitle: true, metaDescription: true } },
      productIds: ids,
      usageReserved: !billing.isPro,
    });
    await enqueueSeoJob(job.id, "generate");
    return { ok: true, jobId: job.id };
  }
  if (intent === "mark_all_notifications_read") {
    await prisma.appNotification.updateMany({ where: { shop: session.shop, readAt: null }, data: { readAt: new Date() } });
    return { ok: true, all: true };
  }
  if (intent !== "mark_notification_read") return { ok: false };
  const id = String(form.get("id") || "").trim();
  if (!id) return { ok: false };
  await prisma.appNotification.updateMany({ where: { id, shop: session.shop, readAt: null }, data: { readAt: new Date() } });
  return { ok: true, id };
};

export default function AppIndex() {
  const { audit, auditLimited, scannedAt, recentJobs, locale, range, snapshots, notifications, dashboardCards, quickWin, automation } = useLoaderData();
  const notificationFetcher = useFetcher();
  const preferencesFetcher = useFetcher();
  const revalidator = useRevalidator();
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [selectedCards, setSelectedCards] = useState({ ...DEFAULT_DASHBOARD_CARDS, ...dashboardCards });
  const location = useLocation();
  const navigate = useNavigate();
  const isTurkish = String(locale).toLowerCase().startsWith("tr");
  const t = createTranslator(locale);
  const { summary } = audit;
  const openIssues = summary.needsWork + summary.critical;
  const issueCounts = useMemoIssueCounts(audit.rows);
  const maxScore = Math.max(100, ...snapshots.map((snapshot) => snapshot.averageScore));
  const latestSnapshot = snapshots.at(-1);
  const previousSnapshot = snapshots.at(-2);
  const trendDelta = latestSnapshot && previousSnapshot ? latestSnapshot.averageScore - previousSnapshot.averageScore : null;
  const unreadCount = notifications.filter((item) => !item.readAt).length;
  const failedJobs = recentJobs.filter((job) => job.status === "failed").length;
  const cardOptions = [
    { id: "notifications", label: isTurkish ? "Bildirimler" : "Notifications" },
    { id: "metrics", label: isTurkish ? "SEO metrikleri" : "SEO metrics" },
    { id: "trend", label: isTurkish ? "Skor trendi" : "Score trend" },
    { id: "nextAction", label: isTurkish ? "Önerilen sonraki adım" : "Recommended next action" },
    { id: "quickActions", label: isTurkish ? "Hızlı işlemler" : "Quick actions" },
    { id: "issues", label: isTurkish ? "Sorun özeti" : "Issue breakdown" },
    { id: "recentJobs", label: isTurkish ? "Son üretimler" : "Recent generations" },
  ];
  const savePreferences = () => {
    const formData = new FormData();
    formData.set("_action", "save_dashboard_cards");
    formData.set("dashboardCards", JSON.stringify(selectedCards));
    preferencesFetcher.submit(formData, { method: "post" });
    setPreferencesOpen(false);
  };
  const resetPreferences = () => setSelectedCards({ ...DEFAULT_DASHBOARD_CARDS });
  const updateRange = (nextRange) => {
    const params = new URLSearchParams(location.search);
    params.set("range", nextRange);
    navigate(`${location.pathname}?${params.toString()}`);
  };
  const contextHref = (path) => {
    const [pathname, existingQuery] = String(path).split("?");
    const qs = new URLSearchParams(existingQuery || "");
    const current = new URLSearchParams(location.search || "");
    for (const [key, value] of current.entries()) if (!qs.has(key)) qs.set(key, value);
    return `${pathname}${qs.toString() ? `?${qs.toString()}` : ""}`;
  };

  return (
    <Page fullWidth title={t("appName")} subtitle={isTurkish ? "Katalog sağlığınız ve son optimizasyon işlemleriniz." : "Your catalog health and recent optimization activity."} primaryAction={{ content: isTurkish ? "SEO denetimini aç" : "Open SEO Audit", url: "/app/seo-audit" }} secondaryActions={[{ content: isTurkish ? "Kartları özelleştir" : "Customize cards", onAction: () => setPreferencesOpen(true) }]}>
      <BlockStack gap="400">
        {quickWin ? <QuickWinCard quickWin={quickWin} isTurkish={isTurkish} /> : null}
        {!quickWin && automation ? (
          <Banner
            tone={automation.mode !== "off" ? "success" : "info"}
            title={automation.mode !== "off"
              ? (isTurkish ? "Otomatik mod açık" : "Automatic mode is on")
              : (isTurkish ? "Yeni ürünleri otomatik optimize edin" : "Optimize new products automatically")}
            action={{ content: automation.mode !== "off" ? (isTurkish ? "Ayarları aç" : "Open settings") : automation.isPro ? (isTurkish ? "Otomatik modu aç" : "Turn on automatic mode") : (isTurkish ? "Pro'yu incele" : "See Pro"), url: contextHref(automation.isPro || automation.mode !== "off" ? "/app/settings" : "/app/billing") }}
          >
            {automation.mode !== "off"
              ? (isTurkish ? `Son 30 günde ${automation.generated} öğe otomatik hazırlandı, ${automation.published} tanesi yayınlandı.` : `In the last 30 days ${automation.generated} items were prepared automatically and ${automation.published} were published.`)
              : (isTurkish ? "Yeni eklenen veya güncellenen ürünlerde eksik meta etiketler ve ALT metinleri arka planda hazırlansın. Mevcut metinlerinize dokunulmaz." : "Missing meta tags and ALT text on new or updated products are prepared in the background. Your existing text is never changed.")}
          </Banner>
        ) : null}
        <Banner tone="info" action={{ content: isTurkish ? "Yenile" : "Refresh", onAction: () => revalidator.revalidate(), loading: revalidator.state !== "idle" }}>
          {auditLimited ? (isTurkish ? "Panel sağlığı en son güncellenen 100 ürüne göre hesaplanır. " : "Dashboard health is based on the 100 most recently updated products. ") : ""}
          {isTurkish ? `Son tarama: ${formatDate(scannedAt)} · ${summary.products} ürün kontrol edildi.` : `Last scan: ${formatDate(scannedAt)} · ${summary.products} products checked.`}
          {auditLimited ? (isTurkish ? " Daha geniş katalog taraması için SEO Denetimi'ni açın." : " Open SEO Audit for the larger catalog scan.") : ""}
        </Banner>
        {failedJobs ? <Banner tone="warning" title={`${failedJobs} generation${failedJobs === 1 ? "" : "s"} needs attention`} action={{ content: "Review history", url: "/app/generation-history?status=failed" }}>Some recent SEO generations failed and can be retried from Generation History.</Banner> : null}
        <Card>
          <InlineGrid columns={{ xs: 1, sm: 3 }} gap="400">
            <BlockStack gap="100">
              <Text as="p" tone="subdued">{isTurkish ? "Mevcut SEO sağlığı" : "Current SEO health"}</Text>
              <Text as="p" variant="heading2xl">{summary.averageScore}/100</Text>
              <Text as="p" variant="bodySm" tone={trendDelta === null ? "subdued" : trendDelta >= 0 ? "success" : "critical"}>
                {trendDelta === null ? (isTurkish ? "Karşılaştırma için bir tarama daha gerekir" : "Run another scan to compare") : `${trendDelta >= 0 ? "+" : ""}${trendDelta} ${isTurkish ? "son ölçüme göre" : "vs. previous snapshot"}`}
              </Text>
            </BlockStack>
            <BlockStack gap="100">
              <Text as="p" tone="subdued">{isTurkish ? "Öncelikli fırsat" : "Priority opportunity"}</Text>
              <Text as="p" variant="headingLg">{openIssues} {isTurkish ? "ürün" : "products"}</Text>
              <Text as="p" variant="bodySm" tone="subdued">{isTurkish ? "İyileştirme bekleyen kayıt" : "Records ready for improvement"}</Text>
            </BlockStack>
            <BlockStack gap="200" align="end">
              <Text as="p" variant="bodySm" tone="subdued">{isTurkish ? `Son tarama ${formatDate(scannedAt)}` : `Last scan ${formatDate(scannedAt)}`}</Text>
              <Button variant="primary" url={contextHref(openIssues ? "/app/seo-audit?grade=attention" : "/app/seo-tools")}>{openIssues ? (isTurkish ? "Öncelikli sorunları incele" : "Review priority issues") : (isTurkish ? "SEO araçlarını aç" : "Open SEO tools")}</Button>
            </BlockStack>
          </InlineGrid>
        </Card>
        {selectedCards.notifications ? <Card>
          <BlockStack gap="300">
            <InlineStack align="space-between" blockAlign="center"><Text as="h2" variant="headingMd">{t("notifications")}</Text><InlineStack gap="200" blockAlign="center"><Badge tone={unreadCount ? "attention" : "success"}>{unreadCount} {isTurkish ? "okunmamış" : "unread"}</Badge>{unreadCount ? <notificationFetcher.Form method="post"><input type="hidden" name="_action" value="mark_all_notifications_read" /><Button size="slim" submit>{isTurkish ? "Tümünü okundu işaretle" : "Mark all as read"}</Button></notificationFetcher.Form> : null}</InlineStack></InlineStack>
            {notifications.length ? notifications.map((notification) => (
              <Box key={notification.id} padding="200" background={notification.readAt ? undefined : "bg-surface-secondary"} borderRadius="200">
                <InlineStack align="space-between" blockAlign="center" gap="300">
                  <BlockStack gap="050"><Text as="p" fontWeight="semibold">{notification.title}</Text><Text as="p" variant="bodySm" tone="subdued">{notification.body}</Text></BlockStack>
                  <InlineStack gap="200"><Button size="slim" url={notification.href || undefined} disabled={!notification.href}>{t("open")}</Button>{!notification.readAt ? <notificationFetcher.Form method="post"><input type="hidden" name="_action" value="mark_notification_read" /><input type="hidden" name="id" value={notification.id} /><Button size="slim" submit>{t("markRead")}</Button></notificationFetcher.Form> : <Badge tone="success">{t("read")}</Badge>}</InlineStack>
                </InlineStack>
              </Box>
            )) : <Text as="p" tone="subdued">{t("noNotifications")}</Text>}
          </BlockStack>
        </Card> : null}
        {selectedCards.metrics ? <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="300">
          <Card><BlockStack gap="200"><Text as="p" tone="subdued">{isTurkish ? "SEO sağlığı" : "SEO health"}</Text><Text as="p" variant="heading2xl">{summary.averageScore}/100</Text><ProgressBar progress={summary.averageScore} tone={summary.averageScore >= 85 ? "success" : "highlight"} /><Button variant="plain" url={contextHref("/app/seo-audit")}>{isTurkish ? "Denetimi aç" : "Open audit"}</Button></BlockStack></Card>
          <Card><BlockStack gap="100"><Text as="p" tone="subdued">{isTurkish ? "Kontrol edilen ürün" : "Products checked"}</Text><Text as="p" variant="heading2xl">{summary.products}</Text><Text as="p" variant="bodySm" tone="subdued">{isTurkish ? "Son tarama kapsamı" : "Latest scan coverage"}</Text><Button variant="plain" url={contextHref("/app/seo-audit")}>{isTurkish ? "Ürünleri incele" : "Review products"}</Button></BlockStack></Card>
          <Card><BlockStack gap="100"><Text as="p" tone="subdued">{isTurkish ? "Sağlıklı ürün" : "Healthy products"}</Text><Text as="p" variant="heading2xl">{summary.good}</Text><Text as="p" variant="bodySm" tone="success">{summary.products ? Math.round((summary.good / summary.products) * 100) : 0}% {isTurkish ? "katalog" : "of scanned catalog"}</Text><Button variant="plain" url={contextHref("/app/seo-audit?grade=good")}>{isTurkish ? "Sağlıklıları gör" : "View healthy products"}</Button></BlockStack></Card>
          <Card><BlockStack gap="100"><Text as="p" tone="subdued">{isTurkish ? "Dikkat gereken" : "Need attention"}</Text><Text as="p" variant="heading2xl">{openIssues}</Text><Text as="p" variant="bodySm" tone={openIssues ? "warning" : "success"}>{openIssues ? (isTurkish ? "İnceleme önerilir" : "Review recommended") : (isTurkish ? "Aksiyon gerekmiyor" : "No action needed")}</Text><Button variant="plain" url={contextHref("/app/seo-audit?grade=attention")}>{isTurkish ? "Sorunları incele" : "Review issues"}</Button></BlockStack></Card>
        </InlineGrid> : null}

        <InlineGrid columns={{ xs: 1, md: 2 }} gap="400">
          {selectedCards.trend ? <Card>
            <BlockStack gap="300">
              <InlineStack align="space-between" blockAlign="center">
                <BlockStack gap="050"><Text as="h2" variant="headingMd">{isTurkish ? "SEO skor trendi" : "SEO score trend"}</Text><Text as="p" variant="bodySm" tone="subdued">{trendDelta === null ? (isTurkish ? "Karşılaştırma verisi bekleniyor" : "Waiting for comparison data") : `${trendDelta >= 0 ? "+" : ""}${trendDelta} ${isTurkish ? "puan" : "points"}`}</Text></BlockStack>
                <Select label={isTurkish ? "Dönem" : "Range"} labelHidden value={range} onChange={updateRange} options={[{ label: isTurkish ? "Son 7 gün" : "Last 7 days", value: "7" }, { label: isTurkish ? "Son 30 gün" : "Last 30 days", value: "30" }, { label: isTurkish ? "Son 90 gün" : "Last 90 days", value: "90" }]} />
              </InlineStack>
              {snapshots.length > 1 ? <InlineStack gap="100" blockAlign="end" wrap={false}>{snapshots.map((snapshot) => <Tooltip key={snapshot.createdAt} content={`${formatDate(snapshot.createdAt)} · ${snapshot.averageScore}/100`}><Box background="bg-surface-secondary" borderRadius="100" minWidth="16px" minHeight={`${Math.max(12, Math.round((snapshot.averageScore / maxScore) * 96))}px`} accessibilityLabel={`${formatDate(snapshot.createdAt)}: ${snapshot.averageScore}/100`} /></Tooltip>)}</InlineStack> : <Text as="p" tone="subdued">{isTurkish ? "Skor geçmişini görmek için birkaç tarama daha yapın." : "Run a few more scans to see the score history."}</Text>}
              <Text as="p" variant="bodySm" tone="subdued">{latestSnapshot ? (isTurkish ? `Son ölçüm: ${latestSnapshot.averageScore}/100` : `Latest snapshot: ${latestSnapshot.averageScore}/100`) : (isTurkish ? "Henüz ölçüm yok" : "No snapshots yet")}</Text>
            </BlockStack>
          </Card> : null}
          {selectedCards.nextAction ? <Card>
            <BlockStack gap="300">
                <Text as="h2" variant="headingMd">{isTurkish ? "Önerilen sonraki adım" : "Recommended next action"}</Text>
              {openIssues ? (
                <><Text as="p">Start with the {summary.critical} critical and {summary.needsWork} lower-priority product findings.</Text><Button variant="primary" url="/app/seo-audit">Review and improve products</Button></>
              ) : (
                <><Text as="p" tone="success">The scanned products have no material SEO issues.</Text><Button url="/app/seo-tools">Open SEO tools</Button></>
              )}
            </BlockStack>
          </Card> : null}
          {selectedCards.quickActions ? <Card>
            <InlineGrid columns={{ xs: 1, sm: 2 }} gap="400">
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">{t("quickActions")}</Text>
                <InlineStack gap="200" wrap>
                  <Button url={contextHref("/app/seo-tools")}>{isTurkish ? "Ürün SEO'su üret" : "Generate product SEO"}</Button>
                  <Button url={contextHref("/app/seo-tools?tab=images")}>{isTurkish ? "ALT metni üret" : "Generate ALT text"}</Button>
                  <Button url={contextHref("/app/onboarding")}>{isTurkish ? "Kurulum rehberi" : "Setup guide"}</Button>
                </InlineStack>
              </BlockStack>
              <Box background="bg-surface-secondary" borderRadius="200" padding="300">
                <BlockStack gap="200">
                  <Text as="h3" variant="headingSm">{isTurkish ? "Önerilen sonraki adım" : "Recommended next step"}</Text>
                  {openIssues ? <>
                    <Text as="p" variant="bodySm">{isTurkish ? `${openIssues} ürün için iyileştirme önerisi hazır.` : `${openIssues} products have improvement opportunities.`}</Text>
                    <Button size="slim" variant="primary" url={contextHref("/app/seo-audit")}>{isTurkish ? "Sorunları incele" : "Review issues"}</Button>
                  </> : <>
                    <Text as="p" variant="bodySm" tone="success">{isTurkish ? "Taranan ürünlerde önemli sorun yok." : "No material issues in the scanned products."}</Text>
                    <Button size="slim" url={contextHref("/app/seo-tools")}>{isTurkish ? "SEO araçlarını aç" : "Open SEO tools"}</Button>
                  </>}
                </BlockStack>
              </Box>
            </InlineGrid>
          </Card> : null}
        </InlineGrid>

        {selectedCards.issues ? <Card>
          <BlockStack gap="300">
            <InlineStack align="space-between" blockAlign="center">
                <Text as="h2" variant="headingMd">{isTurkish ? "Sorun özeti" : "Issue breakdown"}</Text>
              <Button variant="plain" url={contextHref("/app/seo-audit")}>{isTurkish ? "Denetimi aç" : "Open audit"}</Button>
            </InlineStack>
            <InlineStack gap="200" wrap>
              <Button variant="plain" url="/app/seo-audit?issue=meta_title"><Badge tone={issueCounts.missingTitle ? "critical" : "success"}>{`Missing titles: ${issueCounts.missingTitle}`}</Badge></Button>
              <Button variant="plain" url="/app/seo-audit?issue=meta_description"><Badge tone={issueCounts.missingDescription ? "critical" : "success"}>{`Missing descriptions: ${issueCounts.missingDescription}`}</Badge></Button>
              <Button variant="plain" url="/app/seo-audit?issue=missing_alt"><Badge tone={issueCounts.missingAlt ? "warning" : "success"}>{`Missing ALT: ${issueCounts.missingAlt}`}</Badge></Button>
              <Button variant="plain" url="/app/seo-audit?issue=duplicate_metadata"><Badge tone={issueCounts.duplicates ? "warning" : "success"}>{`Duplicate metadata: ${issueCounts.duplicates}`}</Badge></Button>
            </InlineStack>
          </BlockStack>
        </Card> : null}

        {selectedCards.recentJobs ? <Card padding="0">
          <Box padding="400"><InlineStack align="space-between"><Text as="h2" variant="headingMd">{t("recentGenerations")}</Text><Button variant="plain" url="/app/generation-history">{t("viewAll")}</Button></InlineStack></Box>
          <Divider />
          {recentJobs.length ? recentJobs.map((job) => (
            <Box key={job.id} padding="400" borderBlockEndWidth="025" borderColor="border">
              <InlineStack align="space-between" blockAlign="center" gap="300">
                <BlockStack gap="100"><Text as="p" fontWeight="semibold">{jobLabel(job.jobType)}</Text><Text as="p" tone="subdued" variant="bodySm">{formatDate(job.createdAt)} · {job.total} item(s) · {Number(job.okCount || 0)} succeeded · {Number(job.failedCount || 0)} failed</Text></BlockStack>
                <InlineStack gap="200" blockAlign="center"><Badge tone={job.status === "failed" ? "critical" : job.status === "success" ? "success" : "info"}>{job.phase || job.status}</Badge><Button url={`/app/generation-history/${encodeURIComponent(job.id)}`}>{t("open")}</Button></InlineStack>
              </InlineStack>
            </Box>
          )) : <Box padding="500"><Text as="p" tone="subdued">{t("noJobs")}</Text></Box>}
        </Card> : null}
      </BlockStack>
      <Modal
        open={preferencesOpen}
        onClose={() => setPreferencesOpen(false)}
        title={isTurkish ? "Dashboard kartlarını özelleştir" : "Customize dashboard cards"}
        primaryAction={{ content: isTurkish ? "Kaydet" : "Save", onAction: savePreferences, loading: preferencesFetcher.state !== "idle" }}
        secondaryActions={[{ content: isTurkish ? "İptal" : "Cancel", onAction: () => setPreferencesOpen(false) }]}
      >
        <Modal.Section>
          <BlockStack gap="300">
            <Text as="p" tone="subdued">{isTurkish ? "Önemli kartları gösterin; tercihiniz bu mağazada kalıcı olarak saklanır." : "Show the cards that matter most to you. Your preference is saved for this store."}</Text>
            {cardOptions.map((option) => <Checkbox key={option.id} label={option.label} checked={Boolean(selectedCards[option.id])} onChange={(checked) => setSelectedCards((current) => ({ ...current, [option.id]: checked }))} />)}
            <Button onClick={resetPreferences}>{isTurkish ? "Varsayılana dön" : "Reset to defaults"}</Button>
          </BlockStack>
        </Modal.Section>
      </Modal>
    </Page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);

export function ErrorBoundary() {
  const err = useRouteError();
  if (
    isRouteErrorResponse(err) &&
    err.status === 200 &&
    typeof err.data === "string" &&
    err.data.includes("cdn.shopify.com/shopifycloud/app-bridge.js")
  ) {
    return boundary.error(err);
  }
  const title = isRouteErrorResponse(err) ? `Error ${err.status}` : "Something went wrong";
  const message = isRouteErrorResponse(err) ? err.data || err.statusText : err instanceof Error ? err.message : String(err);
  return <Page fullWidth title="AI SEO Assistant"><ErrorState locale="en" title={title} message={message} retryAction={{ content: "Try again", onAction: () => window.location.reload() }} helpAction={{ content: "Open support", url: "/app/support" }} /></Page>;
}
