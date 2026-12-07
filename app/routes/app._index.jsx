import { useUiText } from "../ui-text.js";
import { ScoreTrendChart } from "../components/score-trend-chart.jsx";
import { ScoreBadge } from "../components/score-badge.jsx";
import { dailyScoreSeries } from "../score-trend.js";
import { RelativeTime } from "../components/relative-time.jsx";
import { useFetcher, useLoaderData, useLocation, useNavigate, useRevalidator, useRouteError, isRouteErrorResponse } from "react-router";
import { useState } from "react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { Badge, Banner, BlockStack, Box, Button, Card, Checkbox, Divider, InlineGrid, InlineStack, Modal, Page, ProgressBar, Select, Text, Tooltip } from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import prisma from "../db.server.js";
import { getCatalogAudit } from "../catalog-audit.server.js";
import { createTranslator } from "../i18n.js";
import { ErrorState } from "../components/route-feedback.jsx";
import { QuickWinCard } from "../components/quick-win-card.jsx";
import { getBillingContext, reserveIfFreePlan } from "../billing.gating.server.js";
import { createGenerateJob } from "../jobs.server.js";
import { enqueueSeoJob } from "../queue.server.js";
import { adminLocaleFromRequest, resolveOutputLanguage } from "../output-language.js";
import { selectQuickWinProducts } from "../quick-win.js";
import { computeSetupSteps } from "../setup-steps.js";
import { getAutomationSetting, getAutomationStats } from "../automation.server.js";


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
  const [scan, recentJobs, settingsResponse] = await Promise.all([
    // Same scan (and cache) as the SEO Audit page, so both show the same score.
    getCatalogAudit(admin, session.shop, { fresh: url.searchParams.get("fresh") === "1" }),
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
  const settingsJson = await settingsResponse.json();
  let savedSettings = {};
  try { savedSettings = JSON.parse(settingsJson?.data?.shop?.metafield?.value || "{}"); } catch { savedSettings = {}; }
  const audit = scan.audit;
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
    take: 2500,
    select: { createdAt: true, averageScore: true },
  });
  const trend = dailyScoreSeries(snapshots);
  const contentHealth = ["collections", "pages"].map((kind) => {
    const data = scan.content?.[kind];
    if (!data?.available || !data.summary?.items) return null;
    const attention = data.rows.filter((row) => row.grade !== "good").length;
    return { kind, items: data.summary.items, averageScore: data.summary.averageScore, attention };
  }).filter(Boolean);
  for (const job of recentJobs.filter((item) => item.status === "failed")) {
    await prisma.appNotification.upsert({
      where: { shop_sourceKey: { shop: session.shop, sourceKey: `job_failed:${job.id}` } },
      create: { shop: session.shop, sourceKey: `job_failed:${job.id}`, kind: "job_failed", title: "Generation failed", body: `${jobLabel(job.jobType)} requires review or retry.`, href: `/app/generation-history/${encodeURIComponent(job.id)}` },
      update: {},
    });
  }
  const notifications = await prisma.appNotification.findMany({ where: { shop: session.shop }, orderBy: { createdAt: "desc" }, take: 8 });
  // Generated suggestions that nobody has reviewed and published yet.
  const pendingWhere = { shop: session.shop, status: "success", phase: "generated", okCount: { gt: 0 } };
  const [pendingAgg, pendingLatest] = await Promise.all([
    prisma.seoJob.aggregate({ where: pendingWhere, _count: true, _sum: { okCount: true } }),
    prisma.seoJob.findFirst({ where: pendingWhere, orderBy: { createdAt: "desc" }, select: { id: true } }),
  ]);
  const pendingReview = pendingAgg._count
    ? { jobs: pendingAgg._count, items: Number(pendingAgg._sum.okCount || 0), latestId: pendingLatest?.id || null }
    : null;

  const [billingContext, automationRow, automationStats] = await Promise.all([
    getBillingContext({ shop: session.shop, admin }),
    getAutomationSetting(session.shop),
    getAutomationStats(session.shop),
  ]);
  const automation = { isPro: Boolean(billingContext.isPro), mode: automationRow?.mode || "off", ...automationStats };

  // Setup checklist (replaces the old Get started page) until done or dismissed.
  let setup = null;
  if (!savedSettings.setupDismissed) {
    const [productJobs, imageJobs, publishedJobs] = await Promise.all([
      prisma.seoJob.count({ where: { shop: session.shop, jobType: "PRODUCT_SEO" } }),
      prisma.seoJob.count({ where: { shop: session.shop, jobType: "ALT_TEXT_IMAGES" } }),
      prisma.seoJob.count({ where: { shop: session.shop, publishOkCount: { gt: 0 } } }),
    ]);
    const computed = computeSetupSteps({ settings: savedSettings, productJobs, imageJobs, publishedJobs, automationMode: automation.mode, isPro: automation.isPro });
    if (!computed.complete) setup = computed;
  }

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
    setup,
    automation,
    audit,
    auditLimited: scan.truncated,
    scannedAt: scan.scannedAt,
    locale,
    range,
    snapshots: trend,
    contentHealth,
    notifications,
    recentJobs,
    pendingReview,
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
  if (intent === "dismiss_setup") {
    const shopResponse = await admin.graphql(`#graphql
      query DashboardSetupOwner { shop { id metafield(namespace: "ai_seo_assistant", key: "settings") { value } } }
    `);
    const shopJson = await shopResponse.json();
    const shop = shopJson?.data?.shop;
    if (!shop?.id) return { ok: false, error: "Shop not found" };
    let current = {};
    try { current = JSON.parse(shop.metafield?.value || "{}"); } catch { current = {}; }
    await admin.graphql(`#graphql
      mutation DismissSetup($metafields: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $metafields) { userErrors { message } } }
    `, { variables: { metafields: [{ ownerId: shop.id, namespace: "ai_seo_assistant", key: "settings", type: "json", value: JSON.stringify({ ...current, setupDismissed: true }) }] } });
    return { ok: true, dismissed: true };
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
  const L = useUiText();
  const { audit, scannedAt, recentJobs, locale, range, snapshots, contentHealth = [], notifications, quickWin, setup, automation, pendingReview } = useLoaderData();
  const notificationFetcher = useFetcher();
  const setupFetcher = useFetcher();
  const location = useLocation();
  const navigate = useNavigate();
  const isTurkish = String(locale).toLowerCase().startsWith("tr");
  const { summary } = audit;
  const openIssues = summary.needsWork + summary.critical;
  const issueCounts = useMemoIssueCounts(audit.rows);
  const latestSnapshot = snapshots.at(-1);
  const previousSnapshot = snapshots.at(-2);
  const trendDelta = latestSnapshot && previousSnapshot ? latestSnapshot.averageScore - previousSnapshot.averageScore : null;
  const unread = notifications.filter((item) => !item.readAt);
  const failedJobs = recentJobs.filter((job) => job.status === "failed").length;
  const setupHidden = setupFetcher.data?.dismissed;
  const contextHref = (path) => {
    const [pathname, existingQuery] = String(path).split("?");
    const qs = new URLSearchParams(existingQuery || "");
    const current = new URLSearchParams(location.search || "");
    for (const [key, value] of current.entries()) if (!qs.has(key) && key !== "fresh") qs.set(key, value);
    return `${pathname}${qs.toString() ? `?${qs.toString()}` : ""}`;
  };
  const refreshScan = () => {
    const next = new URLSearchParams(location.search);
    next.set("fresh", "1");
    navigate(`${location.pathname}?${next.toString()}`, { replace: true, preventScrollReset: true });
  };
  const updateRange = (nextRange) => {
    const params = new URLSearchParams(location.search);
    params.set("range", nextRange);
    navigate(`${location.pathname}?${params.toString()}`, { preventScrollReset: true });
  };
  const scoreTone = summary.averageScore >= 85 ? "success" : summary.averageScore >= 60 ? "highlight" : "critical";
  const phaseText = (job) => L({ generated: "Generated", published: "Published", publishing: "Publishing", generating: "Generating" }[job.phase] || ({ failed: "Failed", queued: "Queued", running: "Running", success: "Success" }[job.status] || "Queued"));

  return (
    <Page title={L("AI SEO Assistant")} subtitle={L("Your catalog health and the next steps to improve it.")}>
      <BlockStack gap="400">
        {quickWin ? <QuickWinCard quickWin={quickWin} isTurkish={isTurkish} /> : null}

        {!quickWin && setup && !setupHidden ? (
          <Card>
            <BlockStack gap="300">
              <InlineStack align="space-between" blockAlign="center">
                <BlockStack gap="050">
                  <Text as="h2" variant="headingMd">{L("Setup checklist")}</Text>
                  <Text as="p" variant="bodySm" tone="subdued">{L("{done} of {total} steps done", { done: setup.doneCount, total: setup.total })}</Text>
                </BlockStack>
                <setupFetcher.Form method="post"><input type="hidden" name="_action" value="dismiss_setup" /><Button variant="plain" submit>{L("Hide")}</Button></setupFetcher.Form>
              </InlineStack>
              <ProgressBar progress={Math.round((setup.doneCount / setup.total) * 100)} tone="success" size="small" />
              <BlockStack gap="200">
                {setup.steps.map((step) => (
                  <InlineStack key={step.key} align="space-between" blockAlign="center" gap="300" wrap={false}>
                    <InlineStack gap="300" blockAlign="center" wrap={false}>
                      <Badge tone={step.done ? "success" : step.key === setup.nextKey ? "attention" : undefined}>{step.done ? L("Done") : step.key === setup.nextKey ? L("Next") : L("To do")}</Badge>
                      <BlockStack gap="050">
                        <Text as="p" fontWeight={step.key === setup.nextKey ? "semibold" : "regular"}>{L(step.title)}</Text>
                        {step.key === setup.nextKey ? <Text as="p" variant="bodySm" tone="subdued">{L(step.description)}</Text> : null}
                      </BlockStack>
                    </InlineStack>
                    {!step.done ? <Button size="slim" variant={step.key === setup.nextKey ? "primary" : "secondary"} url={contextHref(step.href)}>{L(step.cta)}</Button> : null}
                  </InlineStack>
                ))}
              </BlockStack>
            </BlockStack>
          </Card>
        ) : null}

        {pendingReview ? (
          <Banner
            tone="warning"
            title={L("{n} suggestion(s) are waiting for your approval", { n: pendingReview.items })}
            action={{
              content: pendingReview.jobs === 1 ? L("Review suggestions") : L("Review {n} jobs", { n: pendingReview.jobs }),
              url: contextHref(pendingReview.jobs === 1 && pendingReview.latestId ? `/app/generation-history/${encodeURIComponent(pendingReview.latestId)}` : "/app/generation-history?status=success&phase=generated"),
            }}
          >
            {L("Generated SEO changes reach your store only after you review and publish them.")}
          </Banner>
        ) : null}

        {failedJobs ? <Banner tone="warning" title={L("{n} generation(s) need attention", { n: failedJobs })} action={{ content: L("Review history"), url: contextHref("/app/generation-history?status=failed") }}>{L("Some recent SEO generations failed and can be retried from Generation History.")}</Banner> : null}

        <Card>
          <BlockStack gap="400">
            <InlineGrid columns={{ xs: 1, md: "2fr 3fr" }} gap="500">
              <BlockStack gap="200">
                <Text as="p" tone="subdued">{L("SEO health")}</Text>
                <InlineStack gap="200" blockAlign="end">
                  <Text as="p" variant="heading3xl">{summary.averageScore}</Text>
                  <Text as="p" variant="headingMd" tone="subdued">/100</Text>
                  {trendDelta ? <Badge tone={trendDelta > 0 ? "success" : "critical"}>{`${trendDelta > 0 ? "+" : ""}${trendDelta}`}</Badge> : null}
                </InlineStack>
                <ProgressBar progress={summary.averageScore} tone={scoreTone} size="small" />
                <Text as="p" variant="bodySm" tone="subdued">
                  {L("{good} of {total} products are healthy", { good: summary.good, total: summary.products })}
                </Text>
              </BlockStack>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">
                  {openIssues ? L("{n} products can be improved", { n: openIssues }) : L("The scanned products have no material SEO issues.")}
                </Text>
                <InlineStack gap="200" wrap>
                  <Button variant="plain" url={contextHref("/app/seo-audit?issue=meta_title")}><Badge tone={issueCounts.missingTitle ? "critical" : "success"}>{`${L("Missing titles:")} ${issueCounts.missingTitle}`}</Badge></Button>
                  <Button variant="plain" url={contextHref("/app/seo-audit?issue=meta_description")}><Badge tone={issueCounts.missingDescription ? "critical" : "success"}>{`${L("Missing descriptions:")} ${issueCounts.missingDescription}`}</Badge></Button>
                  <Button variant="plain" url={contextHref("/app/seo-audit?issue=missing_alt")}><Badge tone={issueCounts.missingAlt ? "warning" : "success"}>{`${L("Missing ALT:")} ${issueCounts.missingAlt}`}</Badge></Button>
                  <Button variant="plain" url={contextHref("/app/seo-audit?issue=duplicate_metadata")}><Badge tone={issueCounts.duplicates ? "warning" : "success"}>{`${L("Duplicate metadata:")} ${issueCounts.duplicates}`}</Badge></Button>
                </InlineStack>
                <InlineStack gap="200" wrap>
                  <Button variant="primary" url={contextHref(openIssues ? "/app/seo-audit?grade=attention" : "/app/seo-tools")}>{openIssues ? L("Review and improve products") : L("Open SEO tools")}</Button>
                  <Button url={contextHref("/app/seo-tools?tab=images")}>{L("Generate ALT text")}</Button>
                </InlineStack>
              </BlockStack>
            </InlineGrid>
            {contentHealth.length ? (
              <InlineGrid columns={{ xs: 1, sm: contentHealth.length }} gap="300">
                {contentHealth.map((entry) => (
                  <Box key={entry.kind} padding="300" background="bg-surface-secondary" borderRadius="200">
                    <InlineStack align="space-between" blockAlign="center" gap="200" wrap={false}>
                      <InlineStack gap="200" blockAlign="center" wrap={false}>
                        <ScoreBadge score={entry.averageScore} />
                        <BlockStack gap="0">
                          <Text as="span" fontWeight="semibold">{entry.kind === "pages" ? L("Pages") : L("Collections")}</Text>
                          <Text as="span" variant="bodySm" tone="subdued">{entry.attention ? L("{n} of {total} need attention", { n: entry.attention, total: entry.items }) : L("All {total} are healthy", { total: entry.items })}</Text>
                        </BlockStack>
                      </InlineStack>
                      <Button variant="plain" url={contextHref(`/app/seo-tools?tab=${entry.kind}`)}>{entry.attention ? L("Improve") : L("View")}</Button>
                    </InlineStack>
                  </Box>
                ))}
              </InlineGrid>
            ) : null}
            <Divider />
            <InlineStack align="space-between" blockAlign="center" gap="200">
              <Text as="p" variant="bodySm" tone="subdued">{(() => { const [before, after = ""] = L("Last scan: {date} · {n} products checked", { n: summary.products }).split("{date}"); return <>{before}<RelativeTime value={scannedAt} locale={L.locale} />{after}</>; })()}</Text>
              <Button variant="plain" onClick={refreshScan}>{L("Rescan")}</Button>
            </InlineStack>
          </BlockStack>
        </Card>

        {automation && !quickWin ? (
          <Banner
            tone={automation.mode !== "off" ? "success" : "info"}
            title={automation.mode !== "off" ? L("Automatic mode is on") : L("Optimize new products automatically")}
            action={{ content: automation.mode !== "off" ? L("Open settings") : automation.isPro ? L("Turn on automatic mode") : L("See Pro"), url: contextHref(automation.isPro || automation.mode !== "off" ? "/app/settings" : "/app/billing") }}
          >
            {automation.mode !== "off"
              ? L("In the last 30 days {generated} items were prepared automatically and {published} were published.", { generated: automation.generated, published: automation.published })
              : L("Missing meta tags and ALT text on new or updated products are prepared in the background. Your existing text is never changed.")}
          </Banner>
        ) : null}

        {unread.length ? (
          <Card>
            <BlockStack gap="300">
              <InlineStack align="space-between" blockAlign="center">
                <Text as="h2" variant="headingMd">{L("Notifications")}</Text>
                <notificationFetcher.Form method="post"><input type="hidden" name="_action" value="mark_all_notifications_read" /><Button size="slim" submit>{L("Mark all as read")}</Button></notificationFetcher.Form>
              </InlineStack>
              {unread.map((notification) => (
                <InlineStack key={notification.id} align="space-between" blockAlign="center" gap="300">
                  <BlockStack gap="050"><Text as="p" fontWeight="semibold">{L(notification.title)}</Text><Text as="p" variant="bodySm" tone="subdued">{notification.body}</Text></BlockStack>
                  {notification.href ? <Button size="slim" url={contextHref(notification.href)}>{L("Open")}</Button> : null}
                </InlineStack>
              ))}
            </BlockStack>
          </Card>
        ) : null}

        <InlineGrid columns={{ xs: 1, md: snapshots.length > 1 ? 2 : 1 }} gap="400">
          <Card padding="0">
            <Box padding="400"><InlineStack align="space-between"><Text as="h2" variant="headingMd">{L("Recent generations")}</Text><Button variant="plain" url={contextHref("/app/generation-history")}>{L("View all")}</Button></InlineStack></Box>
            <Divider />
            {recentJobs.length ? recentJobs.map((job) => (
              <Box key={job.id} padding="300" paddingInline="400" borderBlockEndWidth="025" borderColor="border">
                <InlineStack align="space-between" blockAlign="center" gap="300" wrap={false}>
                  <BlockStack gap="050">
                    <Text as="p" fontWeight="semibold">{L(jobLabel(job.jobType))}</Text>
                    <Text as="p" tone="subdued" variant="bodySm"><RelativeTime value={job.createdAt} locale={L.locale} />{` · ${L("{n} items", { n: job.total })}`}</Text>
                  </BlockStack>
                  <InlineStack gap="200" blockAlign="center" wrap={false}>
                    <Badge tone={job.status === "failed" ? "critical" : job.phase === "published" ? "success" : "info"}>{phaseText(job)}</Badge>
                    <Button size="slim" url={contextHref(`/app/generation-history/${encodeURIComponent(job.id)}`)}>{L("Open")}</Button>
                  </InlineStack>
                </InlineStack>
              </Box>
            )) : <Box padding="400"><Text as="p" tone="subdued">{L("No generations yet.")}</Text></Box>}
          </Card>

          {snapshots.length > 1 ? (
            <Card>
              <BlockStack gap="300">
                <InlineStack align="space-between" blockAlign="center">
                  <Text as="h2" variant="headingMd">{L("SEO score trend")}</Text>
                  <Select label={L("Range")} labelHidden value={range} onChange={updateRange} options={[{ label: L("Last 7 days"), value: "7" }, { label: L("Last 30 days"), value: "30" }, { label: L("Last 90 days"), value: "90" }]} />
                </InlineStack>
                <ScoreTrendChart points={snapshots} locale={L.locale} L={L} />
              </BlockStack>
            </Card>
          ) : null}
        </InlineGrid>
      </BlockStack>
    </Page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);

export function ErrorBoundary() {
  const L = useUiText();
  const err = useRouteError();
  if (
    isRouteErrorResponse(err) &&
    err.status === 200 &&
    typeof err.data === "string" &&
    err.data.includes("cdn.shopify.com/shopifycloud/app-bridge.js")
  ) {
    return boundary.error(err);
  }
  const title = isRouteErrorResponse(err) ? `Error ${err.status}` : L("Something went wrong");
  const message = isRouteErrorResponse(err) ? err.data || err.statusText : err instanceof Error ? err.message : String(err);
  return <Page fullWidth title="AI SEO Assistant"><ErrorState locale="en" title={title} message={message} retryAction={{ content: L("Try again"), onAction: () => window.location.reload() }} helpAction={{ content: L("Open support"), url: "/app/support" }} /></Page>;
}
