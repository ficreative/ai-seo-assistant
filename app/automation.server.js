// Automatic mode (Pro): periodically fills in missing SEO metadata and image ALT text
// for products, collections and pages that changed since the previous sweep.
import prisma from "./db.server.js";
import { unauthenticated } from "./shopify.server.js";
import { getBillingContext } from "./billing.gating.server.js";
import { createAltTextJob, createContentSeoJob, createGenerateJob } from "./jobs.server.js";
import { fetchContentItems } from "./content-items.server.js";
import { enqueueSeoJob } from "./queue.server.js";
import { resolveOutputLanguage } from "./output-language.js";
import { normalizeAutomationMode, planAutomationBatches, planContentBatches, updatedSinceQuery } from "./automation.js";

const SWEEP_PAGE_SIZE = 50;

/** Save the automation preference for a shop. Turning it on starts from "now", never the whole catalog. */
export async function saveAutomationSetting(shop, { mode, includeAlt }) {
  const normalized = normalizeAutomationMode(mode);
  const existing = await prisma.automationSetting.findUnique({ where: { shop } });
  const turningOn = normalized !== "off" && (!existing || existing.mode === "off");
  return prisma.automationSetting.upsert({
    where: { shop },
    create: { shop, mode: normalized, includeAlt: Boolean(includeAlt), lastSweepAt: new Date(), lastError: null },
    update: {
      mode: normalized,
      includeAlt: Boolean(includeAlt),
      ...(turningOn ? { lastSweepAt: new Date(), lastError: null } : {}),
    },
  });
}

export async function getAutomationSetting(shop) {
  return prisma.automationSetting.findUnique({ where: { shop } });
}

/** Count what automatic mode produced for a shop in the last `days` days. */
export async function getAutomationStats(shop, days = 30) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const jobs = await prisma.seoJob.findMany({
    where: { shop, createdAt: { gte: since }, settingsJson: { contains: '"source":"auto"' } },
    select: { okCount: true, publishOkCount: true },
  });
  return {
    jobs: jobs.length,
    generated: jobs.reduce((sum, job) => sum + Number(job.okCount || 0), 0),
    published: jobs.reduce((sum, job) => sum + Number(job.publishOkCount || 0), 0),
  };
}

async function fetchChangedProducts(admin, since) {
  const response = await admin.graphql(
    `#graphql
      query AutomationChangedProducts($first: Int!, $query: String!) {
        shop { metafield(namespace: "ai_seo_assistant", key: "settings") { value } }
        products(first: $first, query: $query, sortKey: UPDATED_AT) {
          nodes {
            id title status updatedAt
            seo { title description }
            media(first: 20) { nodes { ... on MediaImage { id image { url altText } } } }
          }
        }
      }`,
    { variables: { first: SWEEP_PAGE_SIZE, query: updatedSinceQuery(since) } },
  );
  const json = await response.json();
  if (json?.errors?.length) throw new Error(String(json.errors[0]?.message || "GraphQL error"));
  let settings = {};
  try { settings = JSON.parse(json?.data?.shop?.metafield?.value || "{}"); } catch { settings = {}; }
  return { products: json?.data?.products?.nodes || [], settings };
}

/** Run one automatic-mode pass for a single shop. Returns a short summary for logging. */
export async function sweepShop(setting, { now = new Date() } = {}) {
  const shop = setting.shop;
  const { admin } = await unauthenticated.admin(shop);

  const billing = await getBillingContext({ shop, admin });
  if (!billing.isPro) {
    await prisma.automationSetting.update({
      where: { shop },
      data: { lastRunAt: now, lastError: "PRO_REQUIRED" },
    });
    return { shop, skipped: "not_pro" };
  }

  const since = setting.lastSweepAt || now;
  const { products, settings } = await fetchChangedProducts(admin, since);
  // Skip products/images already handled by a recent automatic job (e.g. drafts waiting for review),
  // so editing a product again does not create duplicate suggestions.
  const recent = await prisma.seoJobItem.findMany({
    where: { job: { shop, createdAt: { gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) }, settingsJson: { contains: '"source":"auto"' } } },
    select: { productId: true, mediaId: true, targetType: true },
  });
  const recentProducts = new Set(recent.filter((item) => item.targetType !== "IMAGE").map((item) => String(item.productId)));
  const recentMedia = new Set(recent.filter((item) => item.mediaId).map((item) => String(item.mediaId)));
  const plan = planAutomationBatches(products, { includeAlt: setting.includeAlt, skipProductIds: recentProducts, skipMediaIds: recentMedia });
  const language = resolveOutputLanguage({ settings });
  const autoSettings = { ...settings, source: "auto", autoPublish: setting.mode === "publish" };

  const jobIds = [];
  for (const batch of plan.productJobs) {
    const job = await createGenerateJob({
      shop,
      seed: { language, settings: autoSettings, fields: batch.fields },
      productIds: batch.productIds,
      productTitlesById: plan.titles,
      usageReserved: false,
    });
    await enqueueSeoJob(job.id, "generate");
    jobIds.push(job.id);
  }
  // Collections and pages: fill missing meta tags the same way. A failure here (for example a
  // store without online store pages) must not stop product automation.
  const content = {};
  for (const [kind, jobKind] of [["collections", "COLLECTION"], ["pages", "PAGE"]]) {
    try {
      const { items } = await fetchContentItems(admin, kind, { limit: SWEEP_PAGE_SIZE, query: updatedSinceQuery(since), sortKey: "UPDATED_AT" });
      content[kind] = items;
      for (const batch of planContentBatches(items, { skipIds: recentProducts })) {
        const job = await createContentSeoJob({
          shop,
          kind: jobKind,
          targets: batch.targets,
          seed: { language, settings: autoSettings, fields: batch.fields },
          usageReserved: false,
        });
        await enqueueSeoJob(job.id, "generate");
        jobIds.push(job.id);
      }
    } catch (error) {
      content[kind] = [];
      console.warn(`[automation] ${kind} sweep skipped for ${shop}:`, String(error?.message || error).slice(0, 200));
    }
  }

  if (plan.images.length) {
    const job = await createAltTextJob({ shop, seed: { language, settings: autoSettings }, images: plan.images, usageReserved: false });
    await enqueueSeoJob(job.id, "generate");
    jobIds.push(job.id);
  }

  // `now` was taken before querying, so anything changed after it is picked up next time.
  // When a list was full, continue from the oldest "newest change" among the full lists instead,
  // so nothing is skipped (items seen twice are filtered by the recent-job check).
  const newestOf = (list) => list.reduce((max, entry) => {
    const ts = new Date(entry.updatedAt).getTime();
    return Number.isFinite(ts) && ts > max ? ts : max;
  }, 0);
  const fullLists = [products, content.collections || [], content.pages || []].filter((list) => list.length >= SWEEP_PAGE_SIZE);
  const cursors = fullLists.map(newestOf).filter(Boolean);
  const nextCursor = cursors.length ? new Date(Math.min(...cursors)) : now;

  await prisma.automationSetting.update({
    where: { shop },
    data: { lastSweepAt: nextCursor, lastRunAt: now, lastError: null },
  });

  return { shop, products: products.length, collections: (content.collections || []).length, pages: (content.pages || []).length, jobs: jobIds.length };
}

/** Sweep every shop with automatic mode enabled. Errors are isolated per shop. */
export async function runAutomationSweep({ log = console } = {}) {
  const settings = await prisma.automationSetting.findMany({ where: { mode: { not: "off" } } });
  const results = [];
  for (const setting of settings) {
    try {
      results.push(await sweepShop(setting));
    } catch (error) {
      const message = String(error?.message || error).slice(0, 500);
      await prisma.automationSetting.update({ where: { shop: setting.shop }, data: { lastRunAt: new Date(), lastError: message } }).catch(() => {});
      results.push({ shop: setting.shop, error: message });
    }
  }
  if (results.length) log.log?.("[automation] sweep", JSON.stringify(results));
  return results;
}

/**
 * Called by the worker when a generation job finishes. Automatic jobs in "publish" mode
 * are queued for publishing straight away; "draft" jobs wait for the merchant.
 */
export async function queueAutoPublishIfNeeded(job) {
  let settings = {};
  try { settings = JSON.parse(job?.settingsJson || "{}"); } catch { settings = {}; }
  if (settings.source !== "auto" || !settings.autoPublish) return false;

  const items = await prisma.seoJobItem.findMany({ where: { jobId: job.id }, select: { id: true, status: true } });
  const ready = items.filter((item) => item.status === "success").map((item) => item.id);
  if (!ready.length) return false;

  await prisma.$transaction([
    prisma.seoJobItem.updateMany({ where: { jobId: job.id }, data: { publishStatus: "skipped", publishError: null } }),
    prisma.seoJobItem.updateMany({
      where: { jobId: job.id, id: { in: ready } },
      data: { publishStatus: "queued", publishError: null, publishedAt: null, restorePrevious: false },
    }),
    prisma.seoJob.update({
      where: { id: job.id },
      data: { phase: "publishing", status: "queued", publishStartedAt: new Date(), publishFinishedAt: null, publishOkCount: 0, publishFailedCount: 0, lastError: null },
    }),
  ]);
  await enqueueSeoJob(job.id, "publish");
  return true;
}
