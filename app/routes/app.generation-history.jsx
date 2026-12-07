import { useUiText } from "../ui-text.js";
import { RelativeTime } from "../components/relative-time.jsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useFetcher,
  useLoaderData,
  useLocation,
  useNavigate,
  useOutlet,
  useRouteError,
  isRouteErrorResponse,
} from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { getJobsForShop, retryFailedForJob, cancelJobForShop } from "../jobs.server";
import { createTranslator } from "../i18n.js";
import prisma from "../db.server.js";
import { EmptyState, ErrorState } from "../components/route-feedback.jsx";
import {
  Page,
  Layout,
  Card,
  IndexTable,
  Text,
  Badge,
  Button,
  BlockStack,
  InlineStack,
  InlineGrid,
  Banner,
  IndexFilters,
  IndexFiltersMode,
  ProgressBar,
  ChoiceList,
  Icon,
} from "@shopify/polaris";
import { ChevronRightIcon } from "@shopify/polaris-icons";

/** ---------------- server ---------------- */
export async function loader({ request }) {
  const { session } = await authenticate.admin(request);

  const url = new URL(request.url);

  // Embedded context
  const host = url.searchParams.get("host") || "";
  const embedded = url.searchParams.get("embedded") || "";

  // ✅ shop her zaman session’dan
  const shop = session.shop || "";

  // Filters / sort / paging
  const q = url.searchParams.get("q") || "";
  const status = url.searchParams.get("status") || "";
  const phase = url.searchParams.get("phase") || "";
  const jobType = url.searchParams.get("jobType") || "";
  const dateRange = url.searchParams.get("dateRange") || "";
  const plan = url.searchParams.get("plan") || "";
  const errorType = url.searchParams.get("errorType") || "";
  const sort = url.searchParams.get("sort") || "createdAt_desc";
  const limit = Number(url.searchParams.get("limit") || 50) || 50;
  const cursor = url.searchParams.get("cursor") || null;

  const { jobs, nextCursor, take, totalCount } = await getJobsForShop(shop, {
    limit,
    cursor,
    status: status || null,
    phase: phase || null,
    jobType: jobType || null,
    q: q || null,
    dateRange: dateRange || null,
    plan: plan || null,
    errorType: errorType || null,
    sort,
  });

  const meta = {
    q,
    status,
    phase,
    jobType,
    dateRange,
    plan,
    errorType,
    totalCount,
    sort,
    limit: take,
    cursor: cursor ? String(cursor) : "",
    nextCursor: nextCursor || "",
  };

  return { jobs, meta, shop, host, embedded, locale: url.searchParams.get("locale") || "en" };
}

export async function action({ request }) {
  const { session } = await authenticate.admin(request);
  const shop = session.shop || "";

  const formData = await request.formData();
  const intent = String(formData.get("_action") || "");

  if (intent === "retry_failed") {
    const jobId = String(formData.get("jobId") || "").trim();
    const kindRaw = String(formData.get("kind") || "").trim();
    const kind = kindRaw ? kindRaw : null;

    if (!jobId) return { ok: false, message: "Missing jobId" };
    const res = await retryFailedForJob({ shop, jobId, kind });
    return res;
  }

  if (intent === "cancel_job") {
    const jobId = String(formData.get("jobId") || "").trim();
    if (!jobId) return { ok: false, message: "Missing jobId" };
    return await cancelJobForShop({ shop, jobId });
  }

  if (intent === "clear_history") {
    // Deletes all jobs for the shop (items cascade)
    const res = await prisma.seoJob.deleteMany({ where: { shop } });
    return { ok: true, message: `Cleared ${res.count} job(s).` };
  }

  return { ok: false, message: "Unsupported action" };
}

/** ---------------- helpers ---------------- */

function formatDuration(startedAt, finishedAt) {
  const start = startedAt ? new Date(startedAt).getTime() : 0;
  const end = finishedAt ? new Date(finishedAt).getTime() : Date.now();
  if (!start || !end || end < start) return "-";

  const seconds = Math.max(0, Math.round((end - start) / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (minutes < 60) return `${minutes}m ${remainder}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

function getOutcomeCounts(job) {
  const phase = normalizePhase(job?.phase);
  const publishing = phase === "publishing" || phase === "published";
  return {
    ok: Number(publishing ? job?.publishOkCount : job?.okCount) || 0,
    failed: Number(publishing ? job?.publishFailedCount : job?.failedCount) || 0,
  };
}

function normalizePhase(phase) {
  return String(phase || "").toLowerCase() || "";
}

function phaseLabel(phase) {
  const p = normalizePhase(phase);
  if (p === "generating") return "Generating";
  if (p === "generated") return "Generated";
  if (p === "publishing") return "Publishing";
  if (p === "published") return "Published";
  return p || "-";
}

function normalizeStatus(status) {
  return String(status || "").toLowerCase() || "";
}

function statusTone(status) {
  const s = normalizeStatus(status);
  if (s === "running") return "info";
  if (s === "queued") return "attention";
  if (s === "success") return "success";
  if (s === "failed") return "critical";
  if (s === "cancelled" || s === "canceled") return "subdued";
  return "subdued";
}

function statusLabel(status) {
  const s = normalizeStatus(status);
  if (!s) return "-";
  if (s === "cancelled" || s === "canceled") return "Cancelled";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function jobTypeLabel(jobType) {
  const t = String(jobType || "").toUpperCase();
  if (t === "PRODUCT_SEO") return "Product SEO";
  if (t === "ALT_TEXT_IMAGES") return "Alt Text (Images)";
  // Backward/forward compat
  if (t === "BLOG_SEO_META") return "Blog SEO Meta";
  if (t === "COLLECTION_SEO") return "Collection SEO";
  if (t === "PAGE_SEO") return "Page SEO";
  if (t === "BLOG_META") return "Blog Meta";
  return t || "-";
}

function getProgress(job) {
  const total = Math.max(0, Number(job?.total ?? 0));
  const phase = normalizePhase(job?.phase);
  const status = normalizeStatus(job?.status);

  if (!total) return { total: 0, processed: 0, label: "-" };

  if (phase === "publishing" || phase === "published") {
    const processed =
      Number(job?.publishOkCount ?? 0) + Number(job?.publishFailedCount ?? 0);

    const doneLabel = status === "running" || status === "queued"
      ? `${processed}/${total} Published`
      : `${total}/${total} Published`;

    return { total, processed: Math.min(total, Math.max(0, processed)), label: doneLabel, labelKey: "{done}/{total} published", vars: { done: status === "running" || status === "queued" ? processed : total, total } };
  }

  const processed = Number(job?.okCount ?? 0) + Number(job?.failedCount ?? 0);

  const doneLabel = status === "running" || status === "queued"
    ? `${processed}/${total} Generated`
    : `${total}/${total} Generated`;

  return { total, processed: Math.min(total, Math.max(0, processed)), label: doneLabel, labelKey: "{done}/{total} generated", vars: { done: status === "running" || status === "queued" ? processed : total, total } };
}

/** One merchant-facing state per job instead of separate phase and status columns. */
function jobState(job) {
  const status = normalizeStatus(job?.status);
  const phase = normalizePhase(job?.phase);
  if (status === "failed") return { tone: "critical", key: "Failed" };
  if (status === "cancelled") return { tone: undefined, key: "Cancelled" };
  if (status === "running" || status === "queued") {
    if (phase === "publishing") return { tone: "info", key: "Publishing" };
    if (status === "queued" && phase !== "generating") return { tone: "info", key: "Queued" };
    return { tone: "info", key: "Generating" };
  }
  if (phase === "published") return { tone: "success", key: "Published" };
  return { tone: "attention", key: "Ready for review" };
}

function percent(processed, total) {
  if (!total) return 0;
  const p = Math.round((Number(processed) / Number(total)) * 100);
  return Math.max(0, Math.min(100, p));
}

// ✅ Embedded query’yi her zaman koru (shop/host/embedded)
function getEmbeddedQuery(locationSearch, loaderData) {
  const p = new URLSearchParams(locationSearch || "");

  const ss = typeof window !== "undefined" ? window.sessionStorage : null;

  const shop =
    p.get("shop") || ss?.getItem("shopifyShop") || loaderData?.shop || "";
  const host =
    p.get("host") || ss?.getItem("shopifyHost") || loaderData?.host || "";
  const embedded =
    p.get("embedded") ||
    ss?.getItem("shopifyEmbedded") ||
    loaderData?.embedded ||
    "";

  // Keep the admin language too, otherwise the next page falls back to English.
  const locale = p.get("locale") || ss?.getItem("shopifyLocale") || loaderData?.locale || "";

  const out = new URLSearchParams();
  if (shop) out.set("shop", shop);
  if (host) out.set("host", host);
  if (embedded) out.set("embedded", embedded);
  if (locale) out.set("locale", locale);

  const qs = out.toString();
  return qs ? `?${qs}` : "";
}

// ✅ Filters/search param builder (keeps embedded params)
function buildSearch(locationSearch, patch = {}) {
  const sp = new URLSearchParams(locationSearch || "");

  // Never drop embedded context
  const keepKeys = ["shop", "host", "embedded"];
  keepKeys.forEach((k) => {
    if (patch[k] === undefined && sp.has(k) === false) return;
    if (patch[k] === null) sp.delete(k);
  });

  Object.entries(patch || {}).forEach(([k, v]) => {
    if (v === undefined) return;
    if (v === null || v === "") sp.delete(k);
    else sp.set(k, String(v));
  });

  // If filters changed, reset paging cursor
  if (
    "q" in patch ||
    "status" in patch ||
    "phase" in patch ||
    "jobType" in patch ||
    "dateRange" in patch ||
    "plan" in patch ||
    "errorType" in patch ||
    "sort" in patch ||
    "limit" in patch
  ) {
    sp.delete("cursor");
  }

  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

/** ---------------- component ---------------- */
export default function GenerationHistory() {
  const L = useUiText();
  const outlet = useOutlet();
  const isChildRoute = Boolean(outlet);
  const data = useLoaderData();
  const t = createTranslator(data?.locale);
  const isTurkish = String(data?.locale || "en").toLowerCase().startsWith("tr");

  const navigate = useNavigate();
  const location = useLocation();
  const poller = useFetcher();
  const actionFetcher = useFetcher();
  const [lastActionKey, setLastActionKey] = useState(""); 

  const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
  const meta = data?.meta || {};

  // ✅ shop/host/embedded persist
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (data?.shop) window.sessionStorage.setItem("shopifyShop", data.shop);
    if (data?.host) window.sessionStorage.setItem("shopifyHost", data.host);
    if (data?.embedded) window.sessionStorage.setItem("shopifyEmbedded", data.embedded);
  }, [data?.shop, data?.host, data?.embedded]);

  const embeddedQs = useMemo(
    () => getEmbeddedQuery(location.search, data),
    [location.search, data?.shop, data?.host, data?.embedded],
  );

  const effectiveJobs = useMemo(() => {
    if (poller.data && typeof poller.data === "object" && Array.isArray(poller.data.jobs)) {
      return poller.data.jobs;
    }
    return jobs;
  }, [poller.data, jobs]);

  const effectiveMeta = useMemo(() => {
    if (poller.data && typeof poller.data === "object" && poller.data.meta) {
      return poller.data.meta;
    }
    return meta;
  }, [poller.data, meta]);

  const rows = useMemo(() => {
    const arr = Array.isArray(effectiveJobs) ? effectiveJobs : [];
    return arr.map((j) => ({
      id: String(j.id),
      createdAt: j.createdAt,
      phase: j.phase,
      status: j.status,
      jobType: j.jobType,
      lastError: j.lastError,
      startedAt: j.startedAt,
      finishedAt: j.finishedAt,
      publishStartedAt: j.publishStartedAt,
      publishFinishedAt: j.publishFinishedAt,
      total: j.total,
      okCount: j.okCount,
      failedCount: j.failedCount,
      publishOkCount: j.publishOkCount,
      publishFailedCount: j.publishFailedCount,
    }));
  }, [effectiveJobs]); 

  const statusCounts = useMemo(() => rows.reduce((counts, row) => {
    const key = normalizeStatus(row.status) || "unknown";
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, { queued: 0, running: 0, success: 0, failed: 0, cancelled: 0 }), [rows]);

  const hasActive = useMemo(() => {
    return rows.some((r) => {
      const s = normalizeStatus(r.status);
      return s === "queued" || s === "running";
    });
  }, [rows]);

  const isLatestPage = useMemo(() => {
    const sp = new URLSearchParams(location.search || "");
    return !sp.get("cursor");
  }, [location.search]);

  // ✅ Polling: only list page, only when latest page + there is an active job
  useEffect(() => {
    if (isChildRoute) return;
    if (!hasActive) return;
    if (!isLatestPage) return;

    const t = setInterval(() => {
      poller.load(`${location.pathname}${location.search || ""}`);
    }, 2500);

    return () => clearInterval(t);
  }, [isChildRoute, hasActive, isLatestPage, poller, location.pathname, location.search]);

  // After destructive actions (e.g., clear history), refresh the list once
  useEffect(() => {
    if (isChildRoute) return;
    if (actionFetcher.state !== "idle") return;
    if (!actionFetcher.data?.ok) return;
    if (lastActionKey !== "clear_history") return;
    poller.load(`${location.pathname}${location.search || ""}`);
  }, [
    isChildRoute,
    actionFetcher.state,
    actionFetcher.data,
    lastActionKey,
    poller,
    location.pathname,
    location.search,
  ]);

  // ✅ child route render

  /** -------- IndexFilters state (read from URL) -------- */
  // Polaris v13 IndexFilters expects mode + setMode.
  const [mode, setMode] = useState(IndexFiltersMode.Default);
  const [queryValue, setQueryValue] = useState(() => String(effectiveMeta?.q || ""));
  useEffect(() => {
    if (isChildRoute) return;
    setQueryValue(String(effectiveMeta?.q || ""));
  }, [isChildRoute, effectiveMeta?.q]);

  // Search UX: update URL with a small debounce so typing feels natural.
  useEffect(() => {
    if (isChildRoute) return;
    const t = setTimeout(() => {
      navigate(
        `${location.pathname}${buildSearch(location.search, { q: queryValue || "" })}`,
        { replace: true },
      );
    }, 400);
    return () => clearTimeout(t);
  }, [isChildRoute, queryValue]);

  const appliedFilters = useMemo(() => {
    const out = [];

    if (effectiveMeta?.status) {
      out.push({
        key: "status",
        label: `${L("Status:")} ${L(statusLabel(effectiveMeta.status))}`,
        onRemove: () => navigate(`${location.pathname}${buildSearch(location.search, { status: "" })}`),
      });
    }
    if (effectiveMeta?.phase) {
      out.push({
        key: "phase",
        label: `${L("Phase:")} ${L(phaseLabel(effectiveMeta.phase))}`,
        onRemove: () => navigate(`${location.pathname}${buildSearch(location.search, { phase: "" })}`),
      });
    }
    if (effectiveMeta?.jobType) {
      out.push({
        key: "jobType",
        label: `${L("Type:")} ${L(jobTypeLabel(effectiveMeta.jobType))}`,
        onRemove: () => navigate(`${location.pathname}${buildSearch(location.search, { jobType: "" })}`),
      });
    }

    if (effectiveMeta?.dateRange) {
      const labels = { today: L("Today"), "7d": L("Last 7 days"), "30d": L("Last 30 days") };
      out.push({
        key: "dateRange",
        label: `Date: ${labels[effectiveMeta.dateRange] || effectiveMeta.dateRange}`,
        onRemove: () => navigate(`${location.pathname}${buildSearch(location.search, { dateRange: "" })}`),
      });
    }

    if (effectiveMeta?.plan) {
      out.push({
        key: "plan",
        label: `Plan: ${effectiveMeta.plan}`,
        onRemove: () => navigate(`${location.pathname}${buildSearch(location.search, { plan: "" })}`),
      });
    }
    if (effectiveMeta?.errorType) {
      out.push({
        key: "errorType",
        label: `Error: ${effectiveMeta.errorType}`,
        onRemove: () => navigate(`${location.pathname}${buildSearch(location.search, { errorType: "" })}`),
      });
    }

    return out;
  }, [effectiveMeta?.status, effectiveMeta?.phase, effectiveMeta?.jobType, effectiveMeta?.dateRange, effectiveMeta?.plan, effectiveMeta?.errorType, navigate, location.pathname, location.search]);

  const filters = useMemo(() => {
    return [
      {
        key: "status",
        label: L("Status"),
        filter: (
          <ChoiceList
            title={L("Status")}
            titleHidden
            choices={[
              { label: L("All"), value: "" },
              { label: L("Queued"), value: "queued" },
              { label: L("Running"), value: "running" },
              { label: L("Success"), value: "success" },
              { label: L("Failed"), value: "failed" },
              { label: L("Cancelled"), value: "cancelled" },
            ]}
            selected={[String(effectiveMeta?.status || "")]}
            onChange={(selected) => {
              const v = Array.isArray(selected) ? selected[0] : "";
              navigate(`${location.pathname}${buildSearch(location.search, { status: v })}`);
            }}
          />
        ),
        shortcut: true,
      },
      {
        key: "phase",
        label: L("Phase"),
        filter: (
          <ChoiceList
            title={L("Phase")}
            titleHidden
            choices={[
              { label: L("All"), value: "" },
              { label: L("Generating"), value: "generating" },
              { label: L("Generated"), value: "generated" },
              { label: L("Publishing"), value: "publishing" },
              { label: L("Published"), value: "published" },
            ]}
            selected={[String(effectiveMeta?.phase || "")]}
            onChange={(selected) => {
              const v = Array.isArray(selected) ? selected[0] : "";
              navigate(`${location.pathname}${buildSearch(location.search, { phase: v })}`);
            }}
          />
        ),
      },
      {
        key: "jobType",
        label: L("Type"),
        filter: (
          <ChoiceList
            title={L("Type")}
            titleHidden
            choices={[
              { label: L("All"), value: "" },
              { label: L("Product SEO"), value: "PRODUCT_SEO" },
              { label: L("Alt Text (Images)"), value: "ALT_TEXT_IMAGES" },
              { label: L("Blog Meta"), value: "BLOG_META" },
              { label: L("Blog SEO Meta"), value: "BLOG_SEO_META" },
              { label: L("Collection SEO"), value: "COLLECTION_SEO" },
              { label: L("Page SEO"), value: "PAGE_SEO" },
            ]}
            selected={[String(effectiveMeta?.jobType || "")]}
            onChange={(selected) => {
              const v = Array.isArray(selected) ? selected[0] : "";
              navigate(`${location.pathname}${buildSearch(location.search, { jobType: v })}`);
            }}
          />
        ),
      },
      {
        key: "dateRange",
        label: L("Date"),
        filter: (
          <ChoiceList
            title={L("Date")}
            titleHidden
            choices={[
              { label: L("All time"), value: "" },
              { label: L("Today"), value: "today" },
              { label: L("Last 7 days"), value: "7d" },
              { label: L("Last 30 days"), value: "30d" },
            ]}
            selected={[String(effectiveMeta?.dateRange || "")]}
            onChange={(selected) => {
              const v = Array.isArray(selected) ? selected[0] : "";
              navigate(`${location.pathname}${buildSearch(location.search, { dateRange: v })}`);
            }}
          />
        ),
      },
      {
        key: "plan",
        label: L("Plan"),
        filter: (
          <ChoiceList
            title={L("Plan")}
            titleHidden
            choices={[
              { label: L("All plans"), value: "" },
              { label: L("Free"), value: "free" },
              { label: L("Pro"), value: "pro" },
            ]}
            selected={[String(effectiveMeta?.plan || "") ]}
            onChange={(selected) => {
              const v = Array.isArray(selected) ? selected[0] : "";
              navigate(`${location.pathname}${buildSearch(location.search, { plan: v })}`);
            }}
          />
        ),
      },
      {
        key: "errorType",
        label: L("Error type"),
        filter: (
          <ChoiceList
            title={L("Error type")}
            titleHidden
            choices={[
              { label: L("All errors"), value: "" },
              { label: L("Any error"), value: "any" },
              { label: L("Network"), value: "network" },
              { label: L("Billing / limit"), value: "billing" },
              { label: L("Validation"), value: "validation" },
            ]}
            selected={[String(effectiveMeta?.errorType || "") ]}
            onChange={(selected) => {
              const v = Array.isArray(selected) ? selected[0] : "";
              navigate(`${location.pathname}${buildSearch(location.search, { errorType: v })}`);
            }}
          />
        ),
      },
    ];
  }, [effectiveMeta?.status, effectiveMeta?.phase, effectiveMeta?.jobType, effectiveMeta?.dateRange, effectiveMeta?.plan, effectiveMeta?.errorType, navigate, location.pathname, location.search]);

  const sortOptions = useMemo(() => {
    return [
      { label: L("Newest"), value: "createdAt_desc" },
      { label: L("Oldest"), value: "createdAt_asc" },
      { label: L("Status (A→Z)"), value: "status_asc" },
      { label: L("Status (Z→A)"), value: "status_desc" },
      { label: L("Phase (A→Z)"), value: "phase_asc" },
      { label: L("Phase (Z→A)"), value: "phase_desc" },
    ];
  }, []);

  const onQueryChange = useCallback((v) => setQueryValue(v), []);
  const onQueryClear = useCallback(() => setQueryValue(""), []);

  const onClearAll = useCallback(() => {
    const sp = new URLSearchParams(location.search || "");
    // keep embedded params only
    ["q", "status", "phase", "jobType", "dateRange", "plan", "errorType", "sort", "cursor"].forEach((k) => sp.delete(k));
    navigate(`${location.pathname}?${sp.toString()}`);
  }, [navigate, location.pathname, location.search]);

  /** -------- table markup -------- */
  const rowMarkup = rows.map((job, index) => {
    const state = jobState(job);
    const p = getProgress(job);
    const v = percent(p.processed, p.total);

    const phase = normalizePhase(job.phase);
    const isPublishPhase = phase === "publishing" || phase === "published";
    const failedForRetry = isPublishPhase
      ? Number(job?.publishFailedCount || 0)
      : Number(job?.failedCount || 0);
    const canRetry =
      failedForRetry > 0 && !["running", "queued"].includes(normalizeStatus(job.status));
    const retryKind = isPublishPhase ? "publish" : "generate";
    const retryLoading = actionFetcher.state !== "idle" && lastActionKey === `retry:${job.id}`;

    const canCancel = ["running", "queued"].includes(normalizeStatus(job.status));
    const cancelLoading = actionFetcher.state !== "idle" && lastActionKey === `cancel:${job.id}`;
    const outcome = getOutcomeCounts(job);

    // ✅ KRİTİK: shop/host/embedded query her zaman ekli
    const to = `/app/generation-history/${encodeURIComponent(job.id)}${embeddedQs}`;

    return (
      <IndexTable.Row
        id={job.id}
        key={job.id}
        position={index}
        onClick={() => navigate(to)}
      >
        <IndexTable.Cell>
          <BlockStack gap="050">
            <Text as="span" variant="bodyMd" fontWeight="semibold">{L(jobTypeLabel(job.jobType))}</Text>
            <Text as="span" variant="bodySm" tone="subdued">
              <RelativeTime value={job.createdAt} locale={L.locale} />{` · ${L("{n} items", { n: Number(job.total || 0) })}`}
            </Text>
          </BlockStack>
        </IndexTable.Cell>

        <IndexTable.Cell>
          <Badge tone={state.tone}>{L(state.key)}</Badge>
        </IndexTable.Cell>

        <IndexTable.Cell>
          <BlockStack gap="100">
            <InlineStack gap="200" blockAlign="center">
              <Text as="span" variant="bodySm">{p.labelKey ? L(p.labelKey, p.vars) : p.label}</Text>
              {outcome.failed > 0 ? <Badge tone="critical">{L("{n} failed", { n: outcome.failed })}</Badge> : null}
            </InlineStack>
            {["running", "queued"].includes(normalizeStatus(job.status)) ? <ProgressBar progress={v} size="small" /> : null}
          </BlockStack>
        </IndexTable.Cell>

        <IndexTable.Cell>
          <span
            onMouseDownCapture={(e) => e.stopPropagation()}
            onClickCapture={(e) => e.stopPropagation()}
            style={{ display: "inline-block" }}
          >
            <InlineStack gap="200">

              {canRetry ? (
                <Button
                  size="slim"
                  variant="secondary"
                  loading={retryLoading}
                  onClick={(e) => {
                    e.stopPropagation();
                    setLastActionKey(`retry:${job.id}`);
                    actionFetcher.submit(
                      { _action: "retry_failed", jobId: job.id, kind: retryKind },
                      { method: "post" },
                    );
                  }}
                >
                  {isTurkish ? `${failedForRetry} başarısız işi yeniden dene` : `Retry ${failedForRetry} failed`}
                </Button>
              ) : null}

              {canCancel ? (
                <Button
                  size="slim"
                  tone="critical"
                  loading={cancelLoading}
                  onClick={(e) => {
                    e.stopPropagation();
                    setLastActionKey(`cancel:${job.id}`);
                    actionFetcher.submit({ _action: "cancel_job", jobId: job.id }, { method: "post" });
                  }}
                >
                    {isTurkish ? "İptal et" : L("Cancel")}
                </Button>
              ) : null}
            </InlineStack>
          </span>
        </IndexTable.Cell>
        <IndexTable.Cell>
          <Icon source={ChevronRightIcon} tone="subdued" accessibilityLabel={isTurkish ? "Ayrıntıları aç" : "Open details"} />
        </IndexTable.Cell>
      </IndexTable.Row>
    );
  });

  const nextCursor = String(effectiveMeta?.nextCursor || "");
  const hasNext = Boolean(nextCursor);
  const activeCount = statusCounts.queued + statusCounts.running;

  // The detail route is nested under this route. Keep the list loader and
  // polling hooks active, but render the child outlet when a job is opened.
  if (isChildRoute) return outlet;

  return (
    <Page title={t("generationHistory")} fullWidth>
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              {actionFetcher.data?.message ? (
                <Banner tone={actionFetcher.data?.ok ? "success" : "critical"}>
                  <Text as="p" variant="bodyMd">
                    {actionFetcher.data.message}
                  </Text>
                </Banner>
              ) : null}

              <InlineStack align="space-between" blockAlign="center">
                <Text as="h2" variant="headingMd">
                  {L("Jobs")}
                </Text>

                <InlineStack gap="200">
                  <Button
                    onClick={() => poller.load(`${location.pathname}${location.search || ""}`)}
                    loading={poller.state !== "idle"}
                  >
                    {isTurkish ? "Yenile" : "Refresh"}
                  </Button>

                  <Button
                    tone="critical"
                    variant="secondary"
                    onClick={() => {
                      const ok = typeof window !== "undefined" && window.confirm(
                        L("Clear all history? This will delete all jobs for this store.")
                      );
                      if (!ok) return;
                      setLastActionKey("clear_history");
                      actionFetcher.submit({ _action: "clear_history" }, { method: "post" });
                    }}
                  >
                    {isTurkish ? "Geçmişi temizle" : "Clear history"}
                  </Button>

                  {!isLatestPage ? (
                    <Button
                      variant="secondary"
                      onClick={() =>
                        navigate(`${location.pathname}${buildSearch(location.search, { cursor: "" })}`)
                      }
                    >
                      {isTurkish ? "En yeniye dön" : "Back to latest"}
                    </Button>
                  ) : null}
                </InlineStack>
              </InlineStack>
              <Text as="p" variant="bodySm" tone="subdued">
                {Number(effectiveMeta?.totalCount ?? rows.length)} {isTurkish ? "sonuç mevcut filtrelerle eşleşiyor." : `result${Number(effectiveMeta?.totalCount ?? rows.length) === 1 ? "" : "s"} match the current filters.`}
              </Text>

              <InlineGrid columns={{ xs: 2, sm: 5 }} gap="200">
                {["running", "queued", "success", "failed", "cancelled"].map((key) => {
                  const labels = isTurkish ? { running: "Çalışıyor", queued: "Kuyrukta", success: "Tamamlandı", failed: "Başarısız", cancelled: "İptal" } : { running: L("Running"), queued: L("Queued"), success: "Completed", failed: L("Failed"), cancelled: L("Cancelled") };
                  const tones = { running: "info", queued: "attention", success: "success", failed: "critical", cancelled: "subdued" };
                  return <Button key={key} variant="tertiary" onClick={() => navigate(`${location.pathname}${buildSearch(location.search, { status: key })}`)}><InlineStack gap="100" blockAlign="center"><Badge tone={tones[key]}>{statusCounts[key] || 0}</Badge><Text as="span" variant="bodySm">{labels[key]}</Text></InlineStack></Button>;
                })}
              </InlineGrid>
              {activeCount > 0 ? <Banner tone="info"><Text as="p" variant="bodySm" aria-live="polite">{isTurkish ? `${activeCount} iş hâlâ çalışıyor. Liste otomatik olarak güncelleniyor.` : `${activeCount} job${activeCount === 1 ? " is" : "s are"} still running. The list refreshes automatically.`}</Text></Banner> : null}

              <IndexFilters
                mode={mode}
                setMode={setMode}
                queryValue={queryValue}
                queryPlaceholder={isTurkish ? "İş kimliğinde ara..." : "Search job id..."}
                onQueryChange={onQueryChange}
                onQueryClear={onQueryClear}
                filters={filters}
                appliedFilters={appliedFilters}
                onClearAll={onClearAll}
                sortOptions={sortOptions}
                sortSelected={[String(effectiveMeta?.sort || "createdAt_desc")]}
                onSort={(selected) => {
                  const v = Array.isArray(selected) ? selected[0] : "createdAt_desc";
                  navigate(`${location.pathname}${buildSearch(location.search, { sort: v })}`);
                }}
                tabs={[
                  { id: "all", content: isTurkish ? "Tümü" : L("All"), isLocked: true },
                ]}
                selected={0}
                onSelect={() => {}}
                canCreateNewView={false}
              />

              {/* IndexTable scrolls sideways on its own; an extra overflow wrapper added a second, inner vertical scrollbar. */}
              <IndexTable
                resourceName={isTurkish ? { singular: "işlem", plural: "işlem" } : { singular: "job", plural: "jobs" }}
                itemCount={rows.length}
                headings={[
                  { title: isTurkish ? "İşlem" : "Generation" },
                  { title: L("Status") },
                  { title: isTurkish ? "Sonuç" : "Result" },
                  { title: "" },
                  { title: "", hidden: true },
                ]}
                selectable={false}
              >
                {rowMarkup}
              </IndexTable>

              {rows.length === 0 ? <EmptyState
                title={isTurkish ? "Üretim bulunamadı" : "No generations found"}
                description={isTurkish ? "Mevcut filtrelerle eşleşen üretim kaydı yok." : "There are no generation records for the current filters."}
                primaryAction={{ content: isTurkish ? "Üretim oluştur" : "Create a generation", url: "/app/seo-tools" }}
                secondaryAction={(effectiveMeta?.q || effectiveMeta?.status || effectiveMeta?.phase || effectiveMeta?.jobType || effectiveMeta?.dateRange || effectiveMeta?.plan || effectiveMeta?.errorType) ? { content: isTurkish ? "Filtreleri temizle" : "Clear filters", onClick: onClearAll } : undefined}
              /> : null}

              {hasNext ? (
                <InlineStack align="center">
                  <Button
                    variant="secondary"
                    onClick={() =>
                      navigate(`${location.pathname}${buildSearch(location.search, { cursor: nextCursor })}`)
                    }
                  >
                    {isTurkish ? "Daha eski işleri yükle" : "Load older"}
                  </Button>
                </InlineStack>
              ) : null}
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}

/** ---------------- route ErrorBoundary ---------------- */
export function ErrorBoundary() {
  const L = useUiText();
  const err = useRouteError();
  // eslint-disable-next-line no-console
  console.error("Generation History ErrorBoundary:", err);

  if (
    isRouteErrorResponse(err) &&
    err.status === 200 &&
    typeof err.data === "string" &&
    err.data.includes("cdn.shopify.com/shopifycloud/app-bridge.js")
  ) {
    return boundary.error(err);
  }

  let bannerTitle = L("Something went wrong");
  let message = L("Unknown error");

  if (isRouteErrorResponse(err)) {
    bannerTitle = `Error ${err.status}`;
    message = err.data || err.statusText;
  } else if (err instanceof Error) {
    message = err.message;
  } else {
    message = String(err);
  }

  return <Page title={L("Generation History")} fullWidth><ErrorState title={bannerTitle} message={message} retryAction={{ content: L("Try again"), onClick: () => window.location.reload() }} helpAction={{ content: L("Open support"), url: "/app/support" }} /></Page>;
}
