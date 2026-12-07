import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchContentItems } from "../content-items.server.js";
import { ScoreBadge } from "../components/score-badge.jsx";
import {
  useFetcher,
  useLoaderData,
  useLocation,
  useRevalidator,
  useSearchParams,
  useRouteError,
  isRouteErrorResponse,
} from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import prisma from "../db.server.js";
import { ErrorState } from "../components/route-feedback.jsx";
import {
  Page,
  Layout,
  Card,
  Modal,
  IndexTable,
  IndexFilters,
  IndexFiltersMode,
  Text,
  Badge,
  Button,
  ButtonGroup,
  Icon,
  Thumbnail,
  BlockStack,
  InlineStack,
  Banner,
  Box,
  useIndexResourceState,
  TextField,
  ChoiceList,
  Checkbox,
  Popover,
  Pagination,
  Select,
  Tabs,
  EmptyState,
  ResourceList,
  ResourceItem,
  ProgressBar,
} from "@shopify/polaris";
import { SearchIcon, FilterIcon, SortIcon, PlusIcon } from "@shopify/polaris-icons";

import { createAltTextJob, createGenerateJob, createBlogMetaJob } from "../jobs.server";
import { enqueueSeoJob } from "../queue.server";
import { BILLING_PLANS } from "../billing.plans.js";
import { getBillingContext, reserveIfFreePlan } from "../billing.gating.server.js";
import { adminLocaleFromRequest, resolveOutputLanguage } from "../output-language.js";
import { auditCatalog, auditContent } from "../seo-audit.js";
import { createTranslator } from "../i18n.js";
import { SeoToolsWorkspace } from "../components/seo-tools-workspace.jsx";
const SETTINGS_NAMESPACE = "ai_seo_assistant";
const SETTINGS_KEY = "settings";

async function getSettingsFromMetafield(admin) {
  const query = `#graphql
    query GetAiSeoAssistantSettings($namespace: String!, $key: String!) {
      shop {
        metafield(namespace: $namespace, key: $key) { value }
      }
    }`;
  const res = await admin.graphql(query, {
    variables: { namespace: SETTINGS_NAMESPACE, key: SETTINGS_KEY },
  });
  const json = await res.json();
  const raw = json?.data?.shop?.metafield?.value;
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}


/** ----------------------- Response helper ----------------------- **/
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
function safeParse(json, fallback) {
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

function getAltQuality(altText, duplicateCount = 1) {
  const value = String(altText || "").replace(/\s+/g, " ").trim();
  if (!value) return { key: "missing", label: "Missing", tone: "warning", reason: "No ALT text" };
  if (duplicateCount > 1) return { key: "review", label: "Review", tone: "warning", reason: "Duplicate ALT text" };
  if (value.length < 5) return { key: "review", label: "Review", tone: "warning", reason: "Too short" };
  if (value.length > 125) return { key: "review", label: "Review", tone: "warning", reason: "Too long" };
  if (/^(img|image|dsc|screenshot)[-_ ]?\d*/i.test(value) || /\.(jpe?g|png|gif|webp)$/i.test(value)) {
    return { key: "review", label: "Review", tone: "warning", reason: "Looks like a filename" };
  }
  return { key: "good", label: "Good", tone: "success", reason: "Descriptive ALT text" };
}

function sanitizeLanguage(input) {
  const raw = String(input || "").trim().toLowerCase();
  const m = raw.match(/^[a-z]{2}/);
  return m ? m[0] : "en";
}


/** ----------------------- Shopify helpers ----------------------- **/
async function listProducts(admin, q, opts = {}) {
  const limit = Number(opts.limit || 25);
  const after = opts.after || null;
  const before = opts.before || null;

  const query = `#graphql
    query Products($first: Int, $after: String, $last: Int, $before: String, $query: String) {
      productsCount(query: $query) {
        count
      }
      products(first: $first, after: $after, last: $last, before: $before, query: $query) {
        pageInfo {
          hasNextPage
          hasPreviousPage
          startCursor
          endCursor
        }
        edges {
          cursor
          node {
            id
            title
            description
            status
            featuredImage { url altText }
            seo { title description }
            media(first: 50) {
              nodes {
                ... on MediaImage {
                  id
                  image { url altText }
                }
              }
            }
            tags
            productType
          }
        }
      }
    }
  `;

  const variables = {
    query: q || null,
    // Use "before" for prev page, otherwise "after" for next/first page
    first: before ? null : limit,
    after: before ? null : after,
    last: before ? limit : null,
    before: before,
  };

  const resp = await admin.graphql(query, { variables });
  const json = await resp.json();
  const connection = json?.data?.products;
  const edges = connection?.edges || [];
  return {
    items: edges.map((e) => e.node),
    pageInfo: connection?.pageInfo || {
      hasNextPage: false,
      hasPreviousPage: false,
      startCursor: null,
      endCursor: null,
    },
    // Shopify Admin API returns productsCount as a Count object.
    totalCount: Number(json?.data?.productsCount?.count ?? 0),
  };
}

async function listAllProductsForAudit(admin, q, maxProducts = 500) {
  const items = [];
  let after = null;
  let hasNextPage = true;
  while (hasNextPage && items.length < maxProducts) {
    const page = await listProducts(admin, q, { limit: Math.min(100, maxProducts - items.length), after });
    items.push(...page.items);
    hasNextPage = Boolean(page.pageInfo?.hasNextPage);
    after = page.pageInfo?.endCursor || null;
    if (!after) break;
  }
  return { items, truncated: hasNextPage };
}


async function listCollections(admin) {
  const query = `#graphql
    query Collections($first: Int!) {
      collections(first: $first) {
        edges {
          node {
            id
            title
          }
        }
      }
    }
  `;
  const resp = await admin.graphql(query, { variables: { first: 50 } });
  const json = await resp.json();
  const edges = json?.data?.collections?.edges || [];
  return edges.map((e) => ({ id: e.node.id, title: e.node.title }));
}
async function listProductImages(admin, q) {
  const query = `#graphql
    query ProductsWithImages($first: Int!, $query: String) {
      products(first: $first, query: $query) {
        edges {
          node {
            id
            title
            description
            status
            featuredImage { url altText }
            media(first: 20) {
              edges {
                node {
                  __typename
                  ... on MediaImage {
                    id
                    image {
                      url
                      altText
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  `;

  const resp = await admin.graphql(query, { variables: { first: 25, query: q || null } });
  const json = await resp.json();
  const edges = json?.data?.products?.edges || [];

  return edges
    .map((e) => e.node)
    .map((p) => {
      const mediaEdges = p?.media?.edges || [];
      const images = mediaEdges
        .map((me) => me?.node)
        .filter((n) => n?.__typename === "MediaImage" && n?.image?.url)
        .map((n) => ({
          mediaId: String(n.id),
          url: String(n.image.url),
          altText: n.image.altText ? String(n.image.altText) : "",
        }));
      return {
        id: String(p.id),
        title: p.title,
        status: p.status,
        featuredImage: p.featuredImage || null,
        images,
      };
    });
}


async function listBlogArticles(admin) {
  const query = `#graphql
    query BlogsWithArticles($blogsFirst: Int!, $articlesFirst: Int!) {
      blogs(first: $blogsFirst) {
        edges {
          node {
            id
            title
            articles(first: $articlesFirst) {
              edges {
                node {
                  id
                  title
                  handle
                  publishedAt
                  author { name }
                  body
                  titleTag: metafield(namespace: "global", key: "title_tag") { value }
                  descriptionTag: metafield(namespace: "global", key: "description_tag") { value }
                }
              }
            }
          }
        }
      }
    }
  `;

  const resp = await admin.graphql(query, { variables: { blogsFirst: 10, articlesFirst: 50 } });
  const json = await resp.json();

  // If scopes are missing or fields are invalid, Shopify returns GraphQL errors and data may be null.
  if (json?.errors?.length) {
    const message = json.errors.map((e) => e.message).join(" | ");
    throw new Error(`Blog articles fetch failed: ${message}`);
  }

  const blogs = json?.data?.blogs?.edges?.map((e) => e.node) || [];

  const out = [];
  for (const b of blogs) {
    const edges = b?.articles?.edges || [];
    for (const e of edges) {
      const a = e.node;
      const titleTag = a?.titleTag?.value || "";
      const descTag = a?.descriptionTag?.value || "";
      out.push({
        id: String(a.id),
        title: a.title,
        blogTitle: b.title,
        isPublished: Boolean(a.publishedAt),
        publishedAt: a.publishedAt,
        author: a.author?.name || "",
        wordCount: String(a.body || "").replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length,
        seoTitle: titleTag,
        seoDescription: descTag,
      });
    }
  }
  return out;
}


function buildShopifyProductQuery({ queryValue, statusTab, tag, category, collection, meta }) {
  const parts = [];
  const q = String(queryValue || "").trim();
  if (q) parts.push(q);

  if (statusTab === "active") parts.push("status:active");
  if (statusTab === "draft") parts.push("status:draft");
  if (statusTab === "archived") parts.push("status:archived");

  const normList = (val) =>
    String(val || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const qVal = (v) => (/[\s"]/g.test(v) ? `"${v.replace(/"/g, '\\"')}"` : v);

  const orGroup = (prefix, values) => {
    const vs = normList(values);
    if (!vs.length) return "";
    if (vs.length === 1) return `${prefix}${qVal(vs[0])}`;
    return `(${vs.map((x) => `${prefix}${qVal(x)}`).join(" OR ")})`;
  };

  const tagPart = orGroup("tag:", tag);
  if (tagPart) parts.push(tagPart);

  const catPart = orGroup("product_type:", category);
  if (catPart) parts.push(catPart);

  const colPart = orGroup("collection:", collection);
  if (colPart) parts.push(colPart);

  // meta is handled client-side in this route; keep it out of Shopify query
  return parts.filter(Boolean).join(" ");
}

/** ----------------------- Loader / Action ----------------------- **/
export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const url = new URL(request.url);

  const tab = url.searchParams.get("tab") || "products";


  const queryValue = url.searchParams.get("q") || "";
  const productId = url.searchParams.get("productId") || "";
  const statusTab = url.searchParams.get("status") || "all";
  const tag = url.searchParams.get("tag") || "";
  const category = url.searchParams.get("category") || "";
  const collection = url.searchParams.get("collection") || "";
  const meta = url.searchParams.get("meta") || "";
  const scoreFilter = url.searchParams.get("score") || "";

  // Pagination (Products)
  const limit = Math.max(1, Math.min(250, Number(url.searchParams.get("limit") || 25)));
  const after = url.searchParams.get("after") || "";
  const before = url.searchParams.get("before") || "";

  const settings = await getSettingsFromMetafield(admin);
  const latestCompletedJob = await prisma.seoJob.findFirst({
    where: { shop: session.shop, status: "success", phase: "published" },
    orderBy: [{ finishedAt: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      jobType: true,
      finishedAt: true,
      total: true,
      okCount: true,
      failedCount: true,
      items: {
        select: {
          previousSeoTitle: true,
          previousSeoDescription: true,
          previousAltText: true,
        },
      },
    },
  });

    // Language should primarily follow Settings page.
  // We keep `lang` in URL only for persistence/back-forward, but settings win.
  const lang = resolveOutputLanguage({ settings, requested: url.searchParams.get("lang"), adminLocale: url.searchParams.get("locale") });

  const productNumericId = productId.match(/(\d+)$/)?.[1] || "";
  const shopifyQuery = productNumericId
    ? `id:${productNumericId}`
    : buildShopifyProductQuery({
    queryValue,
    statusTab,
    tag,
    category,
    collection,
    meta,
  });

  let productsResult = { items: [], pageInfo: null, totalCount: 0 };
  let audit = auditCatalog([]);
  let auditTruncated = false;
  let tabError = "";
  try {
    // Score and meta-tag filters need the whole catalog, not just the current page.
    const metaStates = String(meta || "").split(",").map((value) => value.trim()).filter(Boolean);
    if (tab === "products" && (scoreFilter || metaStates.length)) {
      const auditCatalogResult = await listAllProductsForAudit(admin, shopifyQuery, Math.min(1000, Math.max(100, Number(process.env.SEO_AUDIT_MAX_PRODUCTS || 500))));
      audit = auditCatalog(auditCatalogResult.items);
      auditTruncated = auditCatalogResult.truncated;
      const metaState = (row) => (row.metaTitle && row.metaDescription ? "filled" : row.metaTitle || row.metaDescription ? "partial" : "empty");
      const matchingIds = new Set(audit.rows
        .filter((row) => (!scoreFilter || row.grade === scoreFilter) && (!metaStates.length || metaStates.includes(metaState(row))))
        .map((row) => String(row.id)));
      const matchingProducts = auditCatalogResult.items.filter((product) => matchingIds.has(String(product.id)));
      const scorePage = Math.max(1, Number(url.searchParams.get("page") || 1));
      const start = (scorePage - 1) * limit;
      const pageItems = matchingProducts.slice(start, start + limit);
      productsResult = { items: pageItems, totalCount: matchingProducts.length, pageInfo: { hasNextPage: start + limit < matchingProducts.length, hasPreviousPage: scorePage > 1, startCursor: null, endCursor: null } };
    } else if (tab === "products") {
      productsResult = await listProducts(admin, shopifyQuery, { limit, after: after || null, before: before || null });
      audit = auditCatalog(productsResult.items);
    }
  } catch (error) {
    tabError = error?.message || "Products could not be loaded.";
  }
  const products = productsResult.items;
  const productsPageInfo = productsResult.pageInfo;
  const collections = tab === "products" ? await listCollections(admin) : [];
  let imageProducts = [];
  if (tab === "images") {
    try { imageProducts = await listProductImages(admin, shopifyQuery); } catch (error) { tabError = error?.message || "Images could not be loaded."; }
  }
  let blogArticles = [];
  let blogError = "";
  if (tab === "articles") {
    try {
      blogArticles = await listBlogArticles(admin);
    } catch (e) {
      blogError = e?.message || String(e);
      blogArticles = [];
    }
  }

  // Collections & pages tabs: loaded only when one of them is open.
  let contentItems = [];
  let contentError = "";
  if (tab === "collections" || tab === "pages") {
    try {
      const { items } = await fetchContentItems(admin, tab, { limit: 250 });
      const scores = new Map(auditContent(items).rows.map((row) => [row.id, row.score]));
      contentItems = items.map((item) => ({ ...item, score: scores.get(item.id) ?? null }));
    } catch (error) {
      contentError = error?.message || "Content could not be loaded.";
    }
  }

  const billing = await getBillingContext({ shop: session.shop, admin });

  return jsonResponse({
    contentItems,
    contentError,
    shop: session.shop,
    tab,
    lang,
    uiLocale: url.searchParams.get("locale") || "en",
    settings,
    products,
    productsPageInfo,
    productsPageSize: limit,
    productsTotalCount: productsResult.totalCount,
    seoAuditRows: audit.rows,
    seoAuditTruncated: auditTruncated,
    latestCompletedJob: latestCompletedJob
      ? {
          ...latestCompletedJob,
          hasRollbackSnapshot: latestCompletedJob.items.some((item) => item.previousSeoTitle !== null || item.previousSeoDescription !== null || item.previousAltText !== null),
          items: undefined,
        }
      : null,
    collections,
    imageProducts,
    blogArticles,
    blogError,
    tabError,
    billing: {
      isPro: billing.isPro,
      planKey: billing.planKey,
      mode: billing.mode,
      free: billing.free,
    },
    filters: { queryValue, productId, statusTab, tag, category, collection, meta, scoreFilter },
  });
};

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("intent") || "");

  // Billing context (used for plan gating)
  const billing = await getBillingContext({ shop: session.shop, admin });

  // --- Images: update ALT text directly from preview modal (Sprint D)
  if (intent === "update_image_alt") {
    const productId = String(form.get("productId") || "").trim();
    const mediaId = String(form.get("mediaId") || "").trim();
    const altText = String(form.get("altText") || "");

    if (!productId || !mediaId) {
      return jsonResponse({ ok: false, error: "Missing productId or mediaId" }, 400);
    }

    const mutation = `#graphql
      mutation UpdateMediaAltText($productId: ID!, $media: [UpdateMediaInput!]!) {
        productUpdateMedia(productId: $productId, media: $media) {
          media {
            __typename
            ... on MediaImage {
              id
              image { altText }
            }
          }
          mediaUserErrors { field message }
          userErrors { field message }
        }
      }
    `;

    const variables = {
      productId,
      media: [
        {
          id: mediaId,
          alt: altText,
        },
      ],
    };

    const resp = await admin.graphql(mutation, { variables });
    const json = await resp.json();

    const payload = json?.data?.productUpdateMedia;
    const errors = [
      ...(payload?.mediaUserErrors || []),
      ...(payload?.userErrors || []),
      ...(json?.errors || []),
    ]
      .map((e) => e?.message || (typeof e === "string" ? e : null))
      .filter(Boolean);

    if (errors.length) {
      return jsonResponse({ ok: false, error: errors.join(" | ") }, 400);
    }

    const updated = (payload?.media || []).find((m) => String(m?.id || "") === mediaId);
    const updatedAlt = updated?.image?.altText ?? altText;

    return jsonResponse({ ok: true, mediaId, altText: String(updatedAlt || "") });
  }

  if (intent === "update_product_seo") {
    const productId = String(form.get("productId") || "").trim();
    const title = String(form.get("title") || "").trim();
    const description = String(form.get("description") || "").trim();

    if (!productId) {
      return jsonResponse({ ok: false, error: "Missing productId" }, 400);
    }

    const mutation = `#graphql
      mutation UpdateProductSeo($input: ProductInput!) {
        productUpdate(input: $input) {
          product { id seo { title description } }
          userErrors { field message }
        }
      }
    `;
    const resp = await admin.graphql(mutation, {
      variables: {
        input: { id: productId, seo: { title, description } },
      },
    });
    const json = await resp.json();
    const payload = json?.data?.productUpdate;
    const errors = [
      ...(payload?.userErrors || []),
      ...(json?.errors || []),
    ]
      .map((error) => error?.message || (typeof error === "string" ? error : null))
      .filter(Boolean);

    if (errors.length || !payload?.product) {
      return jsonResponse({ ok: false, error: errors.join(" | ") || "The product SEO could not be updated." }, 400);
    }

    return jsonResponse({
      ok: true,
      productId,
      seo: {
        title: String(payload.product.seo?.title || ""),
        description: String(payload.product.seo?.description || ""),
      },
    });
  }

  if (intent === "start_generate") {
    const rawProductIds = String(form.get("productIds") || "[]");
    const productIds = safeParse(rawProductIds, [])
      .map(String)
      .filter(Boolean);

    if (!productIds.length) {
      return jsonResponse({ ok: false, error: "No selected items" }, 400);
    }

    // P2-12: Free plan monthly limit (10 products / month)
    if (!billing.isPro) {
      const reservation = await reserveIfFreePlan({
        shop: session.shop,
        productCount: productIds.length,
      });

      if (!reservation.ok) {
        return jsonResponse(
          {
            ok: false,
            code: reservation.code || "FREE_LIMIT_EXCEEDED",
            error: "Free plan limit exceeded",
            billing: {
              planKey: reservation.planKey,
              mode: reservation.mode,
              free: reservation.free,
              limit: BILLING_PLANS.FREE.monthlyProductLimit,
            },
          },
          402,
        );
      }
    }

    const metaTitle = String(form.get("metaTitle") || "true") === "true";
    const metaDescription = String(form.get("metaDescription") || "true") === "true";

    const settingsJson = String(form.get("settingsJson") || "{}");
    const formSettings = safeParse(settingsJson, {});
    const storedSettings = await getSettingsFromMetafield(admin);
    const settings = storedSettings || formSettings || {};

    const language = resolveOutputLanguage({ settings, requested: form.get("language"), adminLocale: adminLocaleFromRequest(request) });

    const titlesByIdJson = String(form.get("titlesByIdJson") || "{}");
    const titlesById = safeParse(titlesByIdJson, {});

    const job = await createGenerateJob({
      shop: session.shop,
      seed: {
        language,
        settings,
        fields: { metaTitle, metaDescription },
      },
      usageReserved: !billing.isPro,
      productIds,
      productTitlesById: titlesById,
    });

    await enqueueSeoJob(job.id);

    return jsonResponse({ ok: true, jobId: job.id });
  }


  if (intent === "start_generate_images") {
    // Image ALT generation: Pro is unlimited; Free uses the shared monthly generation credits.
    const rawImagesJson = String(form.get("imagesJson") || "[]");
    const imagesRaw = safeParse(rawImagesJson, [])
      .map((x) => ({
        productId: x?.productId ? String(x.productId) : null,
        productTitle: x?.productTitle ? String(x.productTitle) : null,
        mediaId: x?.mediaId ? String(x.mediaId) : "",
        imageUrl: x?.imageUrl ? String(x.imageUrl) : null,
        currentAltText: x?.currentAltText ? String(x.currentAltText) : "",
      }))
      .filter((x) => Boolean(x.mediaId));

    // Defensive dedupe by mediaId
    const images = Array.from(
      new Map(imagesRaw.map((img) => [String(img.mediaId), img])).values(),
    );

    if (!images.length) {
      return jsonResponse({ ok: false, error: "No selected images" }, 400);
    }

    if (!billing.isPro) {
      const reservation = await reserveIfFreePlan({ shop: session.shop, productCount: images.length, admin });
      if (!reservation.ok) {
        return jsonResponse(
          {
            ok: false,
            code: reservation.code || "FREE_LIMIT_EXCEEDED",
            error: "Free plan limit exceeded",
            billing: { planKey: reservation.planKey, mode: reservation.mode, free: reservation.free, limit: BILLING_PLANS.FREE.monthlyProductLimit },
          },
          402,
        );
      }
    }

    const settingsJson = String(form.get("settingsJson") || "{}");
    const formSettings = safeParse(settingsJson, {});
    const storedSettings = await getSettingsFromMetafield(admin);
    const settings = storedSettings || formSettings || {};
    const language = resolveOutputLanguage({ settings, requested: form.get("language"), adminLocale: adminLocaleFromRequest(request) });

    const job = await createAltTextJob({
      shop: session.shop,
      seed: { language, settings },
      usageReserved: !billing.isPro,
      images,
    });

    await enqueueSeoJob(job.id);
    return jsonResponse({ ok: true, jobId: job.id });
  }

  
  if (intent === "start_generate_blog") {
    // Pro-only: blog articles generation
    if (!billing.isPro) {
      return jsonResponse(
        {
          ok: false,
          code: "PRO_REQUIRED",
          error: "Blog article generation is available on Pro.",
          billing: {
            planKey: billing.planKey,
            mode: billing.mode,
            free: billing.free,
          },
        },
        402,
      );
    }

    const rawArticleIds = String(form.get("articleIds") || "[]");
    const articleIds = safeParse(rawArticleIds, [])
      .map(String)
      .filter(Boolean);

    if (!articleIds.length) {
      return jsonResponse({ ok: false, error: "No selected articles" }, 400);
    }

    const settingsJson = String(form.get("settingsJson") || "{}");
    const formSettings = safeParse(settingsJson, {});
    const storedSettings = await getSettingsFromMetafield(admin);
    const settings = storedSettings || formSettings || {};
    const language = resolveOutputLanguage({ settings, requested: form.get("language"), adminLocale: adminLocaleFromRequest(request) });

    // Optional titles map
    const rawTitles = String(form.get("titlesJson") || "{}");
    const titlesById = safeParse(rawTitles, {});

    const articles = articleIds.map((id) => ({
      articleId: id,
      title: titlesById?.[id] || null,
    }));

    const job = await createBlogMetaJob({
      shop: session.shop,
      seed: { language, settings },
      usageReserved: false,
      articles,
    });

    await enqueueSeoJob(job.id);
    return jsonResponse({ ok: true, jobId: job.id });
  }


return jsonResponse({ ok: false, error: "Unknown intent" }, 400);
};

/** ----------------------- UI helpers ----------------------- **/
function toStoreHandle(shopDomain) {
  if (!shopDomain) return "";
  return String(shopDomain).replace(/\.myshopify\.com$/i, "");
}
function gidToNumericId(gid) {
  const m = String(gid || "").match(/\/Product\/(\d+)$/);
  return m ? m[1] : "";
}
function productAdminUrl({ shopDomain, productGid }) {
  const handle = toStoreHandle(shopDomain);
  const id = gidToNumericId(productGid);
  if (!handle || !id) return "";
  return `https://admin.shopify.com/store/${handle}/products/${id}`;
}

function normalizeStatus(raw) {
  const s = String(raw || "").trim().toUpperCase();
  if (s === "AKTIF" || s === "AKTİF") return "ACTIVE";
  if (s === "TASLAK") return "DRAFT";
  if (s === "ARŞİVLENMİŞ" || s === "ARSIVLENMIS" || s === "ARŞIVLENMIŞ") return "ARCHIVED";
  return s;
}
function statusLabelTr(norm) {
  // NOTE: Kept the function name for compatibility, but UI labels are now English.
  if (norm === "ACTIVE") return "Active";
  if (norm === "DRAFT") return "Draft";
  if (norm === "ARCHIVED") return "Archived";
  return "—";
}
function truncate(value, max = 80) {
  if (value == null) return "";
  const s = String(value);
  if (s.length <= max) return s;
  const cut = Math.max(0, max - 1);
  return s.slice(0, cut).trimEnd() + "…";
}

function statusTone(norm) {
  if (norm === "ACTIVE") return "success";
  if (norm === "DRAFT") return "attention";
  if (norm === "ARCHIVED") return "subdued";
  return "subdued";
}


function truncateText(text, maxLen = 80) {
  const s = String(text || "");
  if (s.length <= maxLen) return s;
  return s.slice(0, Math.max(0, maxLen - 1)) + "…";
}

/** ----------------------- Component ----------------------- **/
export default function SeoTools() {
  const data = useLoaderData();
  // Interface language follows the merchant's Shopify Admin locale; `data.lang` is the AI output language.
  const uiLocale = data?.uiLocale || "en";
  const t = createTranslator(uiLocale);
  const isTurkish = String(uiLocale).toLowerCase().startsWith("tr");
  const latestCompletedJob = data.latestCompletedJob || null;
  const blogError = data?.blogError || null;
  const startGenFetcher = useFetcher();
  const saveSeoFetcher = useFetcher();
  const jobProgressFetcher = useFetcher();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [startedJobId, setStartedJobId] = useState("");
  const [startedJob, setStartedJob] = useState(null);

  // Avoid URL-sync loops when hydrating state from loader (loader itself is driven by URL)
  const suppressUrlSyncRef = useRef(false);
  const productsUrlSyncTimerRef = useRef(null);
  const blogUrlSyncTimerRef = useRef(null);

  const shopDomain = useMemo(() => {
    try {
      return new URLSearchParams(location.search || "").get("shop") || "";
    } catch {
      return "";
    }
  }, [location.search]);

  // job oluşunca generation history list’e git
  useEffect(() => {
    if (startGenFetcher.state !== "idle") return;
    if (!startGenFetcher.data?.ok || !startGenFetcher.data?.jobId) return;

    setStartedJobId(String(startGenFetcher.data.jobId));
  }, [startGenFetcher.state, startGenFetcher.data]);

  useEffect(() => {
    if (!startedJobId) return undefined;
    const refresh = () => jobProgressFetcher.load(`/app/generation-history/${encodeURIComponent(startedJobId)}${location.search || ""}`);
    refresh();
    const timer = window.setInterval(refresh, 2500);
    return () => window.clearInterval(timer);
  }, [startedJobId, location.search]);

  useEffect(() => {
    if (jobProgressFetcher.data?.job) setStartedJob(jobProgressFetcher.data.job);
  }, [jobProgressFetcher.data]);

  const products = data.products || [];
  const selectedTab = data.tab || "products";
  const tabs = useMemo(
    () => [
      // Each tab's data is only loaded while that tab is open, so only show the count we actually know.
      { id: "products", content: t("products"), count: selectedTab === "products" ? Number(data.productsTotalCount || products.length) : null },
      { id: "images", content: t("images"), count: selectedTab === "images" ? Number((data.imageProducts || []).reduce((total, product) => total + (product.images || []).length, 0)) : null },
      { id: "articles", content: t("blogArticles"), count: selectedTab === "articles" ? Number((data.blogArticles || []).length) : null },
      { id: "collections", content: isTurkish ? "Koleksiyonlar" : "Collections", count: selectedTab === "collections" ? Number((data.contentItems || []).length) : null },
      { id: "pages", content: isTurkish ? "Sayfalar" : "Pages", count: selectedTab === "pages" ? Number((data.contentItems || []).length) : null },
    ],
    [data.blogArticles, data.contentItems, data.imageProducts, data.productsTotalCount, products.length, t, selectedTab, isTurkish],
  );

  const [excludedProductIds, setExcludedProductIds] = useState(() => new Set());
  const seoAuditRows = data.seoAuditRows || [];
  const seoAuditById = useMemo(
    () => new Map(seoAuditRows.map((row) => [String(row.id), row])),
    [seoAuditRows],
  );
  const collections = data.collections || [];
  const { selectedResources, allResourcesSelected, handleSelectionChange } =
    useIndexResourceState(products, { resourceIDResolver: (p) => p.id });
  const [rememberedProductIds, setRememberedProductIds] = useState([]);
  const handleProductSelectionChange = useCallback((selectionType, isSelecting, selection) => {
    // Keep programmatic quick-select actions compatible with the old helper
    // signature: handleProductSelectionChange("all", [id, ...]).
    if (Array.isArray(isSelecting) && selection === undefined) {
      const ids = isSelecting.map(String);
      setRememberedProductIds(ids);
      handleSelectionChange("all", ids.length > 0);
      return;
    }
    setRememberedProductIds((current) => {
      const next = new Set(current);
      if (selectionType === "single") {
        const id = selection == null ? "" : String(selection);
        if (id) {
          if (isSelecting) next.add(id);
          else next.delete(id);
        }
      } else if (selectionType === "page" || selectionType === "all") {
        const ids = products.map((product) => String(product.id));
        ids.forEach((id) => {
          if (isSelecting) next.add(id);
          else next.delete(id);
        });
      } else {
        // Range/multi selections are normalized by Polaris' resource-state
        // hook; the visible page is the safe source for remembering them.
        const ids = products.map((product) => String(product.id));
        ids.forEach((id) => {
          if (isSelecting) next.add(id);
          else next.delete(id);
        });
      }
      return Array.from(next);
    });
    handleSelectionChange(selectionType, isSelecting, selection);
  }, [handleSelectionChange, products]);
  useEffect(() => {
    if (selectedTab !== "products" || !rememberedProductIds.length) return;
    const visibleSelected = products.filter((product) => rememberedProductIds.includes(String(product.id))).map((product) => product.id);
    // `useIndexResourceState` does not expose a setter. Reset the rendered
    // page and re-apply the remembered IDs through its public callback so
    // pagination/filter changes cannot select every visible row by accident.
    handleSelectionChange("all", false);
    visibleSelected.forEach((id) => handleSelectionChange("single", true, id));
  }, [handleSelectionChange, rememberedProductIds, products, selectedTab]);

  // Images: products that have images (loaded from loader when tab === "images")
  const imageProducts = data.imageProducts || [];

  // Images: flatten product->images into a single list for IndexTable
  const imageRows = useMemo(() => {
    const rows = [];
    for (const p of imageProducts || []) {
      const productId = String(p?.id || "");
      const productTitle = String(p?.title || "");
      const productStatus = normalizeStatus(p?.status);
      for (const img of p?.images || []) {
        const mediaId = String(img?.mediaId || "");
        const url = String(img?.url || "");
        if (!mediaId || !url) continue;
        rows.push({
          mediaId,
          url,
          altText: String(img?.altText || ""),
          productId,
          productTitle,
          productStatus,
        });
      }
    }
    return rows;
  }, [imageProducts]);

  // Images: local overrides after quick edit (mediaId -> altText)
  const [imageAltOverrides, setImageAltOverrides] = useState({});


  // Images: Search/filters toggle (Shopify Admin style)
  const [imageFiltersMode, setImageFiltersMode] = useState(IndexFiltersMode.Default);
  const [imageQueryValue, setImageQueryValue] = useState(String(searchParams.get("img_q") || ""));
  const [imageAltTab, setImageAltTab] = useState(String(searchParams.get("img_alt") || "all"));
  const [imageStatusSelected, setImageStatusSelected] = useState(() => {
    const raw = String(searchParams.get("img_status") || "").trim();
    return raw ? raw.split(",").map((s) => s.trim()).filter(Boolean) : [];
  });
  const imageSearchInputRef = useRef(null);

  // Images: preview modal
  const [imagePreviewRow, setImagePreviewRow] = useState(null);
  const [isImagePreviewOpen, setIsImagePreviewOpen] = useState(false);
  const [imageAltDraft, setImageAltDraft] = useState("");
  const [imageGenModalOpen, setImageGenModalOpen] = useState(false);
  const [imageAltSaveError, setImageAltSaveError] = useState(null);
  const updateAltFetcher = useFetcher();

  // Apply server updates to local table + modal
  useEffect(() => {
    if (updateAltFetcher.state !== "idle") return;
    if (!updateAltFetcher.data) return;
    if (!updateAltFetcher.data.ok) {
      setImageAltSaveError(updateAltFetcher.data.error || "Failed to update ALT text");
      return;
    }

    const mediaId = String(updateAltFetcher.data.mediaId || "");
    const nextAlt = String(updateAltFetcher.data.altText || "");
    if (!mediaId) return;

    setImageAltOverrides((prev) => ({ ...prev, [mediaId]: nextAlt }));
    setImagePreviewRow((prev) => {
      if (!prev || String(prev.mediaId) !== mediaId) return prev;
      return { ...prev, altText: nextAlt };
    });
    setImageAltDraft(nextAlt);
    setImageAltSaveError(null);

    // UX: close modal automatically after successful save
    setIsImagePreviewOpen(false);
  }, [updateAltFetcher.state, updateAltFetcher.data]);
  const openImagePreview = useCallback((row) => {
    const r = row || null;
    setImagePreviewRow(r);
    const mediaId = r?.mediaId ? String(r.mediaId) : "";
    const effectiveAlt = mediaId && Object.prototype.hasOwnProperty.call(imageAltOverrides, mediaId)
      ? String(imageAltOverrides[mediaId] || "")
      : String(r?.altTextEffective ?? r?.altText ?? "");
    setImageAltDraft(effectiveAlt);
    setImageAltSaveError(null);
    setIsImagePreviewOpen(true);
  }, [imageAltOverrides]);
  const closeImagePreview = useCallback(() => {
    setIsImagePreviewOpen(false);
    // keep row for a moment in case modal animates; fine either way
  }, []);

  const imageTabs = useMemo(
    () => [
      { id: "all", content: "All" },
      { id: "empty", content: "ALT Empty" },
      { id: "filled", content: "ALT Filled" },
    ],
    [],
  );

  
  const onImageAltTabClick = useCallback(
    (key) => {
      setImageAltTab(key);
      const next = new URLSearchParams(searchParams);
      next.set("tab", "images");
      if (key && key !== "all") next.set("img_alt", key);
      else next.delete("img_alt");
      setSearchParams(next, { preventScrollReset: true });
    },
    [searchParams, setSearchParams],
  );

  const onImageQueryChange = useCallback(
    (value) => {
      setImageQueryValue(value);
      const next = new URLSearchParams(searchParams);
      next.set("tab", "images");
      if (value) next.set("img_q", value);
      else next.delete("img_q");
      setSearchParams(next, { preventScrollReset: true });
    },
    [searchParams, setSearchParams],
  );

  const onImageStatusChange = useCallback(
    (values) => {
      const arr = Array.isArray(values) ? values : [];
      setImageStatusSelected(arr);
      const next = new URLSearchParams(searchParams);
      next.set("tab", "images");
      if (arr.length) next.set("img_status", arr.join(","));
      else next.delete("img_status");
      setSearchParams(next, { preventScrollReset: true });
    },
    [searchParams, setSearchParams],
  );

  const imageFilters = useMemo(() => {
    return [
      {
        key: "imgStatus",
        label: "Product status",
        filter: (
          <ChoiceList
            title="Product status"
            choices={[
              { label: "Active", value: "ACTIVE" },
              { label: "Draft", value: "DRAFT" },
              { label: "Archived", value: "ARCHIVED" },
            ]}
            selected={imageStatusSelected}
            allowMultiple
            onChange={onImageStatusChange}
          />
        ),
        shortcut: true,
      },
    ];
  }, [imageStatusSelected, onImageStatusChange]);

  const imageAppliedFilters = useMemo(() => {
    const out = [];
    if (Array.isArray(imageStatusSelected) && imageStatusSelected.length) {
      const labels = imageStatusSelected.map((v) => statusLabelTr(v));
      const preview = labels.slice(0, 2).join(", ");
      out.push({
        key: "imgStatus",
        label: `Product status: ${preview}${labels.length > 2 ? ` +${labels.length - 2}` : ""}`,
        onRemove: () => onImageStatusChange([]),
      });
    }
    return out;
  }, [imageStatusSelected, onImageStatusChange]);

const filteredImageRows = useMemo(() => {
    const q = String(imageQueryValue || "").trim().toLowerCase();
    const statuses = Array.isArray(imageStatusSelected) ? imageStatusSelected : [];
    const altTab = String(imageAltTab || "all");
    const altCounts = new Map();
    for (const row of imageRows || []) {
      const value = String(row.altText || "").replace(/\s+/g, " ").trim().toLocaleLowerCase();
      if (value) altCounts.set(value, (altCounts.get(value) || 0) + 1);
    }

    return (imageRows || [])
      .map((r) => {
        const mediaId = String(r.mediaId || "");
        const override = mediaId && Object.prototype.hasOwnProperty.call(imageAltOverrides, mediaId)
          ? String(imageAltOverrides[mediaId] || "")
          : null;
        return {
          ...r,
          altTextEffective: override !== null ? override : String(r.altText || ""),
          altQuality: getAltQuality(
            override !== null ? override : String(r.altText || ""),
            altCounts.get(String(override !== null ? override : r.altText || "").replace(/\s+/g, " ").trim().toLocaleLowerCase()) || 1,
          ),
        };
      })
      .filter((r) => {
      // Alt tab filter
      const hasAlt = Boolean(String(r.altTextEffective || "").trim());
      if (altTab === "empty" && hasAlt) return false;
      if (altTab === "filled" && !hasAlt) return false;

      // Status filter
      if (statuses.length && !statuses.includes(String(r.productStatus || ""))) return false;

      // Query filter (product title + alt text)
      if (!q) return true;
      const hay = String(r.productTitle || "").toLowerCase();
      return hay.includes(q);
    });
  }, [imageRows, imageQueryValue, imageAltTab, imageStatusSelected, imageAltOverrides]);

  const {
    selectedResources: selectedImageResources,
    allResourcesSelected: allImagesSelected,
    handleSelectionChange: handleImageSelectionChange,
  } = useIndexResourceState(filteredImageRows, {
    resourceIDResolver: (r) => r.mediaId,
  });
  const selectImageQualityIssues = useCallback(() => {
    handleImageSelectionChange(
      "all",
      filteredImageRows
        .filter((row) => row.altQuality?.key !== "good")
        .map((row) => row.mediaId),
    );
  }, [filteredImageRows, handleImageSelectionChange]);
  // Blog articles: Search/filters toggle (Shopify Admin style)
  const [blogFiltersMode, setBlogFiltersMode] = useState(IndexFiltersMode.Default);
  const [blogSeoStatus, setBlogSeoStatus] = useState(String(searchParams.get("article_meta") || ""));
  const [blogSeoPopoverActive, setBlogSeoPopoverActive] = useState(false);
  const [blogQueryValue, setBlogQueryValue] = useState(String(searchParams.get("article_q") || ""));
  const [blogStatusTab, setBlogStatusTab] = useState(String(searchParams.get("article_status") || "all"));

  // Blog articles: Search panel filters
  const [blogNamesSelected, setBlogNamesSelected] = useState(() => {
    const raw = String(searchParams.get("article_blog") || "").trim();
    return raw ? raw.split(",").map((s) => s.trim()).filter(Boolean) : [];
  });
  const [blogStatusSelected, setBlogStatusSelected] = useState("");

  const [blogPopoverActive, setBlogPopoverActive] = useState(false);
  const [blogStatusPopoverActive, setBlogStatusPopoverActive] = useState(false);
  const [blogAddFilterPopoverActive, setBlogAddFilterPopoverActive] = useState(false);
  const blogArticles = data.blogArticles || [];


  const blogNameChoices = useMemo(() => {
    const uniq = Array.from(
      new Set((blogArticles || []).map((a) => a?.blogTitle || a?.blog || a?.blogName).filter(Boolean))
    );
    return uniq.map((b) => ({ label: b, value: b }));
  }, [blogArticles]);
const filteredBlogArticles = useMemo(() => {
  const q = String(blogQueryValue || "").trim().toLowerCase();

  let base = (blogArticles || []).filter((a) => {
    // Status tab filter
    if (blogStatusTab === "published" && !a?.isPublished) return false;
    if (blogStatusTab === "unpublished" && a?.isPublished) return false;

    // Blog name multi-select filter
    if (Array.isArray(blogNamesSelected) && blogNamesSelected.length) {
      if (!blogNamesSelected.includes(String(a?.blogTitle || ""))) return false;
    }

    // Search query
    if (!q) return true;
    const hay = [a?.title, a?.blogTitle, a?.seoTitle, a?.seoDescription]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });

  const selected = String(blogSeoStatus || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (selected.length) {
    base = base.filter((a) => {
      const tt = String(a?.seoTitle || "").trim();
      const dd = String(a?.seoDescription || "").trim();
      const st = tt && dd ? "filled" : tt || dd ? "partial" : "empty";
      return selected.includes(st);
    });
  }

  return base;
}, [blogArticles, blogQueryValue, blogSeoStatus, blogStatusTab, blogNamesSelected]);


  // Client-side pagination (Blog articles)
  const blogPageSize = Math.max(1, Math.min(100, Number(searchParams.get("article_limit") || 25)));
  const blogPage = Math.max(1, Number(searchParams.get("article_page") || 1));
  const blogTotalPages = Math.max(1, Math.ceil((filteredBlogArticles?.length || 0) / blogPageSize));
  const pagedBlogArticles = useMemo(() => {
    const start = (blogPage - 1) * blogPageSize;
    return (filteredBlogArticles || []).slice(start, start + blogPageSize);
  }, [filteredBlogArticles, blogPage, blogPageSize]);

  const goBlogNextPage = useCallback(() => {
    if (blogPage >= blogTotalPages) return;
    const next = new URLSearchParams(searchParams);
    next.set("tab", "articles");
    next.set("article_page", String(blogPage + 1));
    setSearchParams(next, { preventScrollReset: true });
  }, [blogPage, blogTotalPages, searchParams, setSearchParams]);

  const goBlogPrevPage = useCallback(() => {
    if (blogPage <= 1) return;
    const next = new URLSearchParams(searchParams);
    next.set("tab", "articles");
    next.set("article_page", String(blogPage - 1));
    setSearchParams(next, { preventScrollReset: true });
  }, [blogPage, searchParams, setSearchParams]);

  const onBlogRowsPerPageChange = useCallback(
    (value) => {
      const next = new URLSearchParams(searchParams);
      next.set("tab", "articles");
      next.set("article_limit", String(value || 25));
      next.set("article_page", "1");
      setSearchParams(next, { preventScrollReset: true });
    },
    [searchParams, setSearchParams],
  );





  const {
    selectedResources: selectedBlogIds,
    allResourcesSelected: allBlogSelected,
    handleSelectionChange: handleBlogSelectionChange,
  } = useIndexResourceState(filteredBlogArticles, { resourceIDResolver: (a) => a.id });
  const [selectedImageIds, setSelectedImageIds] = useState([]);
  const [selectedArticleIds, setSelectedArticleIds] = useState([]);


  // NOTE: Images selection is managed by Polaris `useIndexResourceState`.
  // We intentionally don't hard-reset selection here to avoid relying on
  // a non-existent setter and to keep behavior consistent with Shopify Admin.

    const lang = sanitizeLanguage(data.lang || "en");

  // P2-12: billing + monthly free limit context
  const billing = data.billing || {
    isPro: false,
    planKey: "FREE",
    free: { used: 0, remaining: BILLING_PLANS.FREE.monthlyProductLimit, limit: BILLING_PLANS.FREE.monthlyProductLimit, month: "" },
  };
  const free = billing.free || { used: 0, remaining: BILLING_PLANS.FREE.monthlyProductLimit, limit: BILLING_PLANS.FREE.monthlyProductLimit, month: "" };

  const initialFilters = data.filters || {};
  // Polaris expects IndexFiltersMode enum values.
  const [productsFiltersMode, setProductsFiltersMode] = useState(IndexFiltersMode.Default);

  const [queryValue, setQueryValue] = useState(initialFilters.queryValue || "");

  // Refs for in-page search inputs (used by Ctrl/Cmd+F shortcut)
  const productsSearchInputRef = useRef(null);
  const blogSearchInputRef = useRef(null);

  // Keyboard shortcuts: Ctrl/Cmd+F opens in-page search panel, Esc closes it
  useEffect(() => {
    const onKeyDown = (e) => {
      const key = String(e.key || "").toLowerCase();
      const isFind = (e.ctrlKey || e.metaKey) && key === "f";
      if (isFind) {
        // Don't steal browser find when user is selecting rows (matches Shopify behavior)
        if (selectedTab === "products" && selectedResources.length > 0) return;

        e.preventDefault();
        if (selectedTab === "articles") {
          setBlogFiltersMode(IndexFiltersMode.Filtering);
        } else if (selectedTab === "products") {
          setProductsFiltersMode(IndexFiltersMode.Filtering);
        }
        return;
      }

      if (key === "escape") {
        if (productsFiltersMode === IndexFiltersMode.Filtering) setProductsFiltersMode(IndexFiltersMode.Default);
        if (blogFiltersMode === IndexFiltersMode.Filtering) setBlogFiltersMode(IndexFiltersMode.Default);
      }
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [selectedTab, selectedResources.length, productsFiltersMode, blogFiltersMode]);

  // Focus search inputs when panels open
  useEffect(() => {
    if (productsFiltersMode === IndexFiltersMode.Filtering) {
      setTimeout(() => productsSearchInputRef.current?.focus?.(), 0);
    }
  }, [productsFiltersMode]);

  // Blog: focus search input when panel opens
  useEffect(() => {
    if (blogFiltersMode === IndexFiltersMode.Filtering) {
      setTimeout(() => blogSearchInputRef.current?.focus?.(), 0);
    }
  }, [blogFiltersMode]);

  // Products: Search panel filters (Shopify-admin-like)
  const [productVendorsSelected, setProductVendorsSelected] = useState(
    Array.isArray(initialFilters.productVendorsSelected) ? initialFilters.productVendorsSelected : []
  );
  const [productStatusSelected, setProductStatusSelected] = useState(
    typeof initialFilters.productStatusSelected === "string" ? initialFilters.productStatusSelected : ""
  );
  const [productExtraFilters, setProductExtraFilters] = useState(
    Array.isArray(initialFilters.productExtraFilters) ? initialFilters.productExtraFilters : []
  );

  const [vendorPopoverActive, setVendorPopoverActive] = useState(false);
  const [tagPopoverActive, setTagPopoverActive] = useState(false);
  const [categoryPopoverActive, setCategoryPopoverActive] = useState(false);
  const [collectionPopoverActive, setCollectionPopoverActive] = useState(false);
  const [tagSearch, setTagSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [collectionSearch, setCollectionSearch] = useState("");
  const [seoPopoverActive, setSeoPopoverActive] = useState(false);
  const [statusPopoverActive, setStatusPopoverActive] = useState(false);
  const [addFilterPopoverActive, setAddFilterPopoverActive] = useState(false);

  const productVendorChoices = useMemo(() => [], [products]);

  const tagOptions = useMemo(() => {
    const s = new Set();
    for (const p of products) {
      for (const t of p?.tags || []) s.add(t);
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const categoryOptions = useMemo(() => {
    const s = new Set();
    for (const p of products) {
      if (p?.productType) s.add(p.productType);
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const collectionOptions = useMemo(() => {
    return (collections || []).map((c) => c.title).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [collections]);



  const [statusTab, setStatusTab] = useState(initialFilters.statusTab || "all");
  const [tag, setTag] = useState(initialFilters.tag || "");
  const [category, setCategory] = useState(initialFilters.category || "");
  const [collection, setCollection] = useState(initialFilters.collection || "");

  const selectedTags = useMemo(
    () =>
      String(tag || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [tag]
  );
  const selectedCategories = useMemo(
    () =>
      String(category || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [category]
  );
  const selectedCollections = useMemo(
    () =>
      String(collection || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [collection]
  );

  const [meta, setMeta] = useState(initialFilters.meta || "");
  const [scoreBand, setScoreBand] = useState(initialFilters.scoreFilter || "");
  const [tableDensity, setTableDensity] = useState("comfortable");
  const [tableSettingsOpen, setTableSettingsOpen] = useState(false);
  const [visibleProductColumns, setVisibleProductColumns] = useState({ status: true, seoStatus: true, score: true, title: true, description: true });
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = JSON.parse(window.localStorage.getItem("ai-seo-table-preferences") || "{}");
      if (["comfortable", "compact"].includes(saved.density)) setTableDensity(saved.density);
      if (saved.productColumns) setVisibleProductColumns((current) => ({ ...current, ...saved.productColumns }));
    } catch { /* ignore malformed local preferences */ }
  }, []);
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("ai-seo-table-preferences", JSON.stringify({ density: tableDensity, productColumns: visibleProductColumns }));
  }, [tableDensity, visibleProductColumns]);
  const [productSort, setProductSort] = useState(() => searchParams.get("sort") || "updated");
  const onProductSortChange = useCallback((value) => {
    setProductSort(value);
    const next = new URLSearchParams(searchParams);
    next.set("sort", value);
    next.delete("page");
    next.delete("after");
    next.delete("before");
    setSearchParams(next, { replace: true, preventScrollReset: true });
  }, [searchParams, setSearchParams]);
  const selectedSeoStatuses = useMemo(
    () =>
      String(meta || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [meta]
  );


  const filteredProducts = useMemo(() => {
  // Products are already filtered server-side via Shopify query (q/status/tag/category/collection).
  // Here we only apply the SEO status filter (client-side).
  const selected = selectedSeoStatuses;
  const visibleProducts = (products || []).filter((product) => !excludedProductIds.has(String(product.id)));
  const matchingProducts = !selected.length ? visibleProducts : visibleProducts.filter((p) => {
    const seoTitle = String(p?.seo?.title || "").trim();
    const seoDesc = String(p?.seo?.description || "").trim();
    const productDesc = String(p?.description || "").trim();
    const st = seoTitle && seoDesc ? "filled" : (seoTitle || seoDesc ? "partial" : "empty");
    return selected.includes(st);
  });
  return [...matchingProducts].sort((a, b) => {
    if (productSort === "title") return String(a.title || "").localeCompare(String(b.title || ""));
    if (productSort === "score") return Number(seoAuditById.get(String(b.id))?.score || 0) - Number(seoAuditById.get(String(a.id))?.score || 0);
    if (productSort === "missing") {
      const missing = (p) => Number(!String(p?.seo?.title || "").trim()) + Number(!String(p?.seo?.description || "").trim());
      return missing(b) - missing(a);
    }
    return 0;
  });
}, [excludedProductIds, productSort, products, searchParams, selectedSeoStatuses, seoAuditById]);




  const [genTitle, setGenTitle] = useState(true);
  const [genDescription, setGenDescription] = useState(true);
  const [generationPreset, setGenerationPreset] = useState("complete");

  const [blogGenTitle, setBlogGenTitle] = useState(true);
  const [blogGenDescription, setBlogGenDescription] = useState(true);
  const [productsGenModalOpen, setProductsGenModalOpen] = useState(false);
  const [generationExcludedIds, setGenerationExcludedIds] = useState(() => new Set());
  const [blogGenModalOpen, setBlogGenModalOpen] = useState(false);
  const [productPreview, setProductPreview] = useState(null);
  const [productSeoDraft, setProductSeoDraft] = useState({ title: "", description: "" });
  const revalidator = useRevalidator();

  useEffect(() => {
    if (!productPreview) return;
    setProductSeoDraft({
      title: String(productPreview.seoTitle || ""),
      description: String(productPreview.seoDesc || ""),
    });
  }, [productPreview]);

  useEffect(() => {
    if (saveSeoFetcher.state !== "idle" || !saveSeoFetcher.data) return;
    if (saveSeoFetcher.data.ok) {
      setProductPreview((current) => current ? {
        ...current,
        seoTitle: saveSeoFetcher.data.seo.title,
        seoDesc: saveSeoFetcher.data.seo.description,
      } : current);
      revalidator.revalidate();
    }
  }, [revalidator, saveSeoFetcher.data, saveSeoFetcher.state]);

  const applyGenerationPreset = useCallback((value) => {
    setGenerationPreset(value);
    if (value === "title") {
      setGenTitle(true);
      setGenDescription(false);
    } else if (value === "description") {
      setGenTitle(false);
      setGenDescription(true);
    } else {
      setGenTitle(true);
      setGenDescription(true);
    }
  }, []);

  useEffect(() => {
    suppressUrlSyncRef.current = true;
    setQueryValue(initialFilters.queryValue || "");
    setStatusTab(initialFilters.statusTab || "all");
    setTag(initialFilters.tag || "");
    setCategory(initialFilters.category || "");
    setCollection(initialFilters.collection || "");
    setMeta(initialFilters.meta || "");
    setScoreBand(initialFilters.scoreFilter || "");
    // Release suppression on next tick so user actions still sync to URL
    setTimeout(() => {
      suppressUrlSyncRef.current = false;
    }, 0);
  }, [
    data.filters?.queryValue,
    data.filters?.statusTab,
    data.filters?.tag,
    data.filters?.category,
    data.filters?.collection,
    data.filters?.meta,
    data.filters?.scoreFilter,
  ]);

  const setTabById = useCallback(
    (tabId) => {
      const next = String(tabId || "");
      if (!next) return;
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("tab", next);
      setSearchParams(nextParams, { preventScrollReset: true });
    },
    [searchParams, setSearchParams],
  );

  const applyFiltersToUrl = useCallback(() => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("tab", selectedTab);
    nextParams.set("q", queryValue || "");
    nextParams.set("status", statusTab || "all");
    nextParams.set("tag", tag || "");
    nextParams.set("category", category || "");
    nextParams.set("collection", collection || "");
    nextParams.set("meta", meta || "");
    nextParams.set("score", scoreBand || "");
    // Reset product cursor pagination when filters change
    nextParams.delete("after");
    nextParams.delete("before");
    nextParams.set("page", "1");

    nextParams.set("lang", lang || "en");
    setSearchParams(nextParams, { preventScrollReset: true });
  }, [
    searchParams,
    setSearchParams,
    selectedTab,
    queryValue,
    statusTab,
    tag,
    category,
    collection,
    meta,
    scoreBand,
    lang,
  ]);


  // Cursor pagination (Products)
  const goProductsNextPage = useCallback(() => {
    const pageInfo = data?.productsPageInfo;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("tab", "products");
    nextParams.set("limit", String(data?.productsPageSize || 25));
    const curPage = Math.max(1, Number(searchParams.get("page") || 1));
    nextParams.set("page", String(curPage + 1));
    if (scoreBand) {
      nextParams.delete("after");
      nextParams.delete("before");
    } else {
      if (!pageInfo?.endCursor) return;
      nextParams.set("after", pageInfo.endCursor);
      nextParams.delete("before");
    }
    setSearchParams(nextParams, { preventScrollReset: true });
  }, [data?.productsPageInfo, data?.productsPageSize, scoreBand, searchParams, setSearchParams]);

  const goProductsPrevPage = useCallback(() => {
    const pageInfo = data?.productsPageInfo;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("tab", "products");
    nextParams.set("limit", String(data?.productsPageSize || 25));
    const curPage = Math.max(1, Number(searchParams.get("page") || 1));
    nextParams.set("page", String(Math.max(1, curPage - 1)));
    if (scoreBand) {
      nextParams.delete("after");
      nextParams.delete("before");
    } else {
      if (!pageInfo?.startCursor) return;
      nextParams.set("before", pageInfo.startCursor);
      nextParams.delete("after");
    }
    setSearchParams(nextParams, { preventScrollReset: true });
  }, [data?.productsPageInfo, data?.productsPageSize, scoreBand, searchParams, setSearchParams]);

  const onProductsRowsPerPageChange = useCallback(
    (value) => {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("tab", "products");
      nextParams.set("limit", String(value || 25));
      // Reset cursor pagination when page size changes
      nextParams.delete("after");
      nextParams.delete("before");
      setSearchParams(nextParams, { preventScrollReset: true });
    },
    [searchParams, setSearchParams],
  );

  /**
   * Debounced URL sync (Products)
   * - Keeps search/filter state stable on refresh/back-forward
   * - Avoids loader refetch on every keystroke by debouncing updates
   */
  useEffect(() => {
    if (suppressUrlSyncRef.current) return;
    if (selectedTab !== "products") return;
    // The user may have just switched tabs; loader data (selectedTab) lags behind the URL.
    // Never write this tab's filters back while the URL already points at another tab.
    if ((searchParams.get("tab") || "products") !== "products") return;

    if (productsUrlSyncTimerRef.current) clearTimeout(productsUrlSyncTimerRef.current);

    productsUrlSyncTimerRef.current = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      next.set("tab", "products");
      next.set("q", queryValue || "");
      next.set("status", statusTab || "all");
      next.set("tag", tag || "");
      next.set("category", category || "");
      next.set("collection", collection || "");
      next.set("meta", meta || "");
      next.set("score", scoreBand || "");

      // Reset cursor pagination only when filters/search/limit changed (not on page navigation)
      const prevQ = searchParams.get("q") || "";
      const prevStatus = searchParams.get("status") || "all";
      const prevTag = searchParams.get("tag") || "";
      const prevCategory = searchParams.get("category") || "";
      const prevCollection = searchParams.get("collection") || "";
      const prevMeta = searchParams.get("meta") || "";
      const prevScore = searchParams.get("score") || "";
      const prevLimit = String(searchParams.get("limit") || 25);
      const nextLimit = String(data?.productsPageSize || Number(searchParams.get("limit") || 25));

      const shouldResetPagination =
        prevQ !== (queryValue || "") ||
        prevStatus !== (statusTab || "all") ||
        prevTag !== (tag || "") ||
        prevCategory !== (category || "") ||
        prevCollection !== (collection || "") ||
        prevMeta !== (meta || "") ||
        prevScore !== (scoreBand || "") ||
        prevLimit !== nextLimit;

      if (shouldResetPagination) {
        next.delete("after");
        next.delete("before");
        next.set("page", "1");
      }

      next.set("limit", nextLimit);
      next.set("lang", lang || "en");
      setSearchParams(next, { replace: true, preventScrollReset: true });
    }, 350);

    return () => {
      if (productsUrlSyncTimerRef.current) clearTimeout(productsUrlSyncTimerRef.current);
    };
  }, [
    selectedTab,
    queryValue,
    statusTab,
    tag,
    category,
    collection,
    meta,
    scoreBand,
    lang,
    data?.productsPageSize,
    searchParams,
    setSearchParams,
  ]);

  /**
   * Debounced URL sync (Blog articles)
   * Blog list is client-filtered, but we keep filters in URL for persistence and back/forward.
   */
  useEffect(() => {
    if (suppressUrlSyncRef.current) return;
    if (selectedTab !== "articles") return;
    // The user may have just switched tabs; loader data (selectedTab) lags behind the URL.
    // Never write this tab's filters back while the URL already points at another tab.
    if ((searchParams.get("tab") || "products") !== "articles") return;

    if (blogUrlSyncTimerRef.current) clearTimeout(blogUrlSyncTimerRef.current);
    blogUrlSyncTimerRef.current = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      next.set("tab", "articles");
      next.set("article_q", blogQueryValue || "");
      next.set("article_status", blogStatusTab || "all");
      next.set("article_blog", Array.isArray(blogNamesSelected) ? blogNamesSelected.join(",") : "");
      next.set("article_meta", blogSeoStatus || "");
      next.set("article_limit", String(blogPageSize || 25));
      next.set("article_page", "1");
      next.set("lang", lang || "en");
      setSearchParams(next, { replace: true, preventScrollReset: true });
    }, 350);

    return () => {
      if (blogUrlSyncTimerRef.current) clearTimeout(blogUrlSyncTimerRef.current);
    };
  }, [
    selectedTab,
    blogQueryValue,
    blogStatusTab,
    blogNamesSelected,
    blogSeoStatus,
    blogPageSize,
    lang,
    searchParams,
    setSearchParams,
  ]);

  const clearAllFilters = useCallback(() => {
    setQueryValue("");
    setStatusTab("all");
    setTag("");
    setCategory("");
    setCollection("");
    setMeta("");
    setScoreBand("");
    const next = new URLSearchParams(searchParams);
    ["q", "status", "tag", "category", "collection", "meta", "score", "after", "before"].forEach((key) => next.delete(key));
    next.set("tab", "products");
    next.set("page", "1");
    setSearchParams(next, { replace: true, preventScrollReset: true });
  }, [searchParams, setSearchParams]);

  const excludeSelectedProducts = useCallback(() => {
    if (selectedTab !== "products" || !selectedResources.length) return;
    setExcludedProductIds((current) => {
      const next = new Set(current);
      selectedResources.forEach((id) => next.add(String(id)));
      return next;
    });
    handleProductSelectionChange("all", []);
  }, [handleProductSelectionChange, selectedResources, selectedTab]);

  const restoreExcludedProducts = useCallback(() => {
    setExcludedProductIds(new Set());
  }, []);

  const selectedCount = rememberedProductIds.length;
  const hasSelection = selectedCount > 0;
  const excludedCount = excludedProductIds.size;

  const selectedImageCount = selectedImageIds.length;
  const hasImageSelection = selectedImageCount > 0;

  const freeRemaining = Number(free.remaining ?? BILLING_PLANS.FREE.monthlyProductLimit);
  const exceedsFreeLimit = !billing.isPro && selectedCount > 0 && selectedCount > freeRemaining;
  const selectedProductsForGeneration = useMemo(
    () => (products || []).filter((product) => selectedResources.includes(product.id) && !generationExcludedIds.has(String(product.id))),
    [generationExcludedIds, products, selectedResources],
  );
  const activeSelectedCount = rememberedProductIds.filter((id) => !generationExcludedIds.has(String(id))).length;
  const generationExceedsFreeLimit = !billing.isPro && activeSelectedCount > freeRemaining;
  const openProductsGenModal = useCallback(() => {
    setGenerationExcludedIds(new Set());
    setProductsGenModalOpen(true);
  }, []);

  const billingUrl = useMemo(() => {
    const qs = new URLSearchParams(location.search || "");
    return `/app/billing?${qs.toString()}`;
  }, [location.search]);

  const genError = startGenFetcher.data?.ok === false ? startGenFetcher.data : null;
  const startedJobItems = Array.isArray(startedJob?.items) ? startedJob.items : [];
  const startedJobDone = Boolean(startedJob && (startedJob.finishedAt || ["success", "failed"].includes(String(startedJob.status || "").toLowerCase())));
  const startedJobSucceeded = Number(startedJob?.okCount || 0);
  const startedJobFailed = Number(startedJob?.failedCount || 0);
  const startedJobSkipped = Math.max(0, Number(startedJob?.total || startedJobItems.length || 0) - startedJobSucceeded - startedJobFailed);
  const startedJobTitleChanges = startedJobItems.filter((item) => String(item?.status || "").toLowerCase() === "success" && String(item?.seoTitle || "").trim()).length;
  const startedJobDescriptionChanges = startedJobItems.filter((item) => String(item?.status || "").toLowerCase() === "success" && String(item?.seoDescription || "").trim()).length;

  const selectFirstTen = useCallback(() => {
    handleProductSelectionChange("all", filteredProducts.slice(0, 10).map((product) => product.id));
  }, [filteredProducts, handleProductSelectionChange]);
  const selectMissingMetadata = useCallback(() => {
    handleProductSelectionChange("all", filteredProducts.filter((product) => !String(product?.seo?.title || "").trim() || !String(product?.seo?.description || "").trim()).map((product) => product.id));
  }, [filteredProducts, handleProductSelectionChange]);
  const selectMissingImages = useCallback(() => {
    handleProductSelectionChange("all", filteredProducts.filter((product) => !String(product?.featuredImage?.altText || "").trim()).map((product) => product.id));
  }, [filteredProducts, handleProductSelectionChange]);
  const selectLowScores = useCallback(() => {
    handleProductSelectionChange(
      "all",
      filteredProducts
        .filter((product) => Number(seoAuditById.get(String(product.id))?.score ?? 0) < 70)
        .map((product) => product.id),
    );
  }, [filteredProducts, handleProductSelectionChange, seoAuditById]);
  const tabLabel = (id, label) => {
    if (id === "products" && selectedCount) return `${label} · ${selectedCount} ${t("selected")}`;
    if (id === "images" && selectedImageCount) return `${label} · ${selectedImageCount} ${t("selected")}`;
    if (id === "articles" && selectedBlogIds.length) return `${label} · ${selectedBlogIds.length} ${t("selected")}`;
    return label;
  };

  
  const bulkGenerate = useCallback(() => {
    if (!genTitle && !genDescription) return;
    if (exceedsFreeLimit) return;

    const selected = (products || []).filter((p) => (rememberedProductIds || []).includes(String(p.id)) && !generationExcludedIds.has(String(p.id)));
    const ids = (rememberedProductIds || []).filter((id) => !generationExcludedIds.has(String(id)));

    const titlesById = {};
    for (const p of selected) titlesById[String(p.id)] = p.title || "";

    const settings = {
      fields: { metaTitle: genTitle, metaDescription: genDescription },
      productFilter: queryValue,
      filters: { statusTab, tag, category, collection, meta },
      tab: "products",
    };

    startGenFetcher.submit(
      {
        intent: "start_generate",
        productIds: JSON.stringify(ids),
        language: lang,
        metaTitle: String(genTitle),
        metaDescription: String(genDescription),
        settingsJson: JSON.stringify(settings),
        titlesByIdJson: JSON.stringify(titlesById),
      },
      { method: "post" },
    );
  }, [
    genTitle,
    genDescription,
    products,
    rememberedProductIds,
    startGenFetcher,
    queryValue,
    statusTab,
    tag,
    category,
    collection,
    meta,
    lang,
    exceedsFreeLimit,
    generationExcludedIds,
  ]);

const bulkGenerateBlog = useCallback(() => {
  if (!billing.isPro) return;
  if (!blogGenTitle && !blogGenDescription) return;

  const titlesById = Object.fromEntries((blogArticles || []).map((a) => [a.id, a.title]));
  startGenFetcher.submit(
    {
      intent: "start_generate_blog",
      articleIds: JSON.stringify(selectedArticleIds),
      titlesJson: JSON.stringify(titlesById),
      language: lang,
      settingsJson: JSON.stringify(data.settings || {}),
      // optional flags (worker may ignore)
      genTitle: blogGenTitle ? "1" : "0",
      genDescription: blogGenDescription ? "1" : "0",
    },
    { method: "post" },
  );
}, [billing.isPro, blogGenTitle, blogGenDescription, blogArticles, selectedArticleIds, startGenFetcher, lang, data.settings]);

  const productsPromotedBulkActions = useMemo(() => {
    const disabled = !hasSelection || (!genTitle && !genDescription) || exceedsFreeLimit || (!billing.isPro && freeRemaining <= 0);
    return [
      {
        content: "Generate",
        onAction: openProductsGenModal,
        disabled,
      },
    ];
  }, [hasSelection, genTitle, genDescription, exceedsFreeLimit, billing.isPro, freeRemaining, openProductsGenModal]);

  const blogHasSelection = selectedArticleIds.length > 0;
  const blogPromotedBulkActions = useMemo(() => {
    const disabled = !billing.isPro || !blogHasSelection || (!blogGenTitle && !blogGenDescription);
    return [
      {
        content: "Generate",
        onAction: () => setBlogGenModalOpen(true),
        disabled,
      },
    ];
  }, [billing.isPro, blogHasSelection, blogGenTitle, blogGenDescription]);

  const onWorkspaceProductSelectionChange = useCallback((ids) => {
    const normalized = (ids || []).map(String);
    setRememberedProductIds(normalized);
    handleSelectionChange("all", normalized.length > 0);
  }, [handleSelectionChange]);

  const onWorkspaceImageSelectionChange = useCallback((ids) => {
    setSelectedImageIds((ids || []).map(String));
  }, []);

  const onWorkspaceArticleSelectionChange = useCallback((ids) => {
    setSelectedArticleIds((ids || []).map(String));
  }, []);

  const clearWorkspaceImageFilters = useCallback(() => {
    setImageQueryValue("");
    setImageAltTab("all");
    setImageStatusSelected([]);
    const next = new URLSearchParams(searchParams);
    ["img_q", "img_alt", "img_status"].forEach((key) => next.delete(key));
    next.set("tab", "images");
    setSearchParams(next, { replace: true, preventScrollReset: true });
  }, [searchParams, setSearchParams]);

  const clearWorkspaceBlogFilters = useCallback(() => {
    setBlogQueryValue("");
    setBlogStatusTab("all");
    setBlogSeoStatus("");
    setBlogNamesSelected([]);
    const next = new URLSearchParams(searchParams);
    ["article_q", "article_status", "article_meta", "article_blog"].forEach((key) => next.delete(key));
    next.set("tab", "articles");
    setSearchParams(next, { replace: true, preventScrollReset: true });
  }, [searchParams, setSearchParams]);

  const selectProductsPage = useCallback((ids) => {
    const normalized = (ids || []).map(String);
    setRememberedProductIds(normalized);
    handleSelectionChange("all", normalized);
  }, [handleSelectionChange]);

  const selectAllProducts = useCallback((ids) => {
    const normalized = (ids || []).map(String);
    setRememberedProductIds(normalized);
    handleSelectionChange("all", normalized);
  }, [handleSelectionChange]);

  const selectImagesPage = useCallback((ids) => setSelectedImageIds((ids || []).map(String)), []);
  const selectAllImages = useCallback((ids) => setSelectedImageIds((ids || []).map(String)), []);
  const selectBlogPage = useCallback((ids) => setSelectedArticleIds((ids || []).map(String)), []);
  const selectAllBlog = useCallback((ids) => setSelectedArticleIds((ids || []).map(String)), []);

  const saveImageAlt = useCallback(() => {
    if (!imagePreviewRow?.mediaId) return;
    updateAltFetcher.submit({ intent: "update_alt_text", mediaId: imagePreviewRow.mediaId, altText: imageAltDraft }, { method: "post" });
  }, [imageAltDraft, imagePreviewRow, updateAltFetcher]);

  const startWorkspaceGeneration = useCallback(() => {
    setProductsGenModalOpen(false);
    bulkGenerate();
  }, [bulkGenerate]);

  const workspaceGenerationJob = startedJob && !startedJobDone
    ? {
        processed: startedJobSucceeded + startedJobFailed,
        total: Number(startedJob.total || 0),
        progress: Math.min(100, Math.round(((startedJobSucceeded + startedJobFailed) / Math.max(1, Number(startedJob.total || 1))) * 100)),
      }
    : null;

  const openWorkspaceHistory = useCallback(() => {
    window.location.assign(`/app/generation-history/${encodeURIComponent(startedJobId)}${location.search || ""}`);
  }, [location.search, startedJobId]);

  const startedJobHistoryUrl = startedJobId
    ? `/app/generation-history/${encodeURIComponent(startedJobId)}${location.search || ""}`
    : "";

  // When a job started here finishes, say so even if the merchant scrolled away from the banner.
  const [notifiedJobId, setNotifiedJobId] = useState(null);
  useEffect(() => {
    if (!startedJobDone || !startedJobId || notifiedJobId === startedJobId) return;
    setNotifiedJobId(startedJobId);
    const ready = Number(startedJob?.okCount || 0);
    if (!ready) return;
    try {
      window.shopify?.toast?.show(
        isTurkish ? `${ready} öneri incelemeye hazır` : `${ready} suggestion${ready === 1 ? " is" : "s are"} ready to review`,
        { duration: 8000, action: isTurkish ? "İncele" : "Review", onAction: () => window.location.assign(startedJobHistoryUrl) },
      );
    } catch {
      // Toasts are informational only.
    }
  }, [startedJobDone, startedJobId, notifiedJobId, startedJob?.okCount, isTurkish, startedJobHistoryUrl]);




  const bulkGenerateImages = useCallback(() => {
    if (!selectedImageIds || selectedImageIds.length === 0) return;
    if (!billing.isPro && selectedImageIds.length > freeRemaining) return;

    // Build selected images payload with product context
    const selectedSet = new Set(selectedImageIds.map(String));
    const selected = (filteredImageRows || [])
      .filter((r) => selectedSet.has(String(r.mediaId)))
      .map((r) => ({
        productId: r.productId,
        productTitle: r.productTitle || "",
        mediaId: r.mediaId,
        imageUrl: r.url || "",
        currentAltText: r.altText || "",
      }));

    startGenFetcher.submit(
      {
        intent: "start_generate_images",
        imagesJson: JSON.stringify(selected),
        language: lang,
        settingsJson: JSON.stringify({ tab: "images" }),
      },
      { method: "post" },
    );
  }, [billing.isPro, freeRemaining, selectedImageIds, filteredImageRows, startGenFetcher, lang]);

  const startWorkspaceImageGeneration = useCallback(() => {
    setImageGenModalOpen(false);
    bulkGenerateImages();
  }, [bulkGenerateImages]);

  const startWorkspaceBlogGeneration = useCallback(() => {
    setBlogGenModalOpen(false);
    bulkGenerateBlog();
  }, [bulkGenerateBlog]);

  const statusTabs = useMemo(
    () => [
      { key: "all", label: "All" },
      { key: "active", label: "Active" },
      { key: "draft", label: "Draft" },
      { key: "archived", label: "Archived" },
    ],
    [],
  );

  const rowsPerPageOptions = useMemo(
    () => [
      { label: "25", value: "25" },
      { label: "50", value: "50" },
      { label: "100", value: "100" },
    ],
    [],
  );

  const filters = useMemo(() => {
    return [
      {
        key: "tag",
        label: "Tag",
        filter: (
          <TextField
            label="Tag"
            value={tag}
            onChange={setTag}
            autoComplete="off"
            placeholder="e.g. winter"
          />
        ),
        shortcut: true,
      },
      {
        key: "category",
        label: "Category",
        filter: (
          <TextField
            label="Category"
            value={category}
            onChange={setCategory}
            autoComplete="off"
            placeholder="e.g. Snowboard"
          />
        ),
        shortcut: true,
      },
      {
        key: "collection",
        label: "Collection",
        filter: (
          <TextField
            label="Collection"
            value={collection}
            onChange={setCollection}
            autoComplete="off"
            placeholder="e.g. Winter"
          />
        ),
        shortcut: true,
      },
      {
        key: "meta",
        label: "SEO status",
        filter: (
          <ChoiceList
            title="SEO status"
            choices={[
              { label: "Filled", value: "filled" },
              { label: "Partial", value: "partial" },
              { label: "Empty", value: "empty" },
            ]}
            selected={meta ? String(meta).split(",").filter(Boolean) : []}
            allowMultiple
            onChange={(values) => setMeta(Array.isArray(values) ? values.join(",") : "")}
          />
        ),
        shortcut: true,
      },
    ];
  }, [tag, category, collection, meta]);

  const appliedFilters = useMemo(() => {
    const out = [];

    const fmtMulti = (label, valuesRaw) => {
      const values = String(valuesRaw || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (!values.length) return null;
      if (values.length === 1) return `${label}: ${values[0]}`;
      const preview = values.slice(0, 2).join(", ");
      return `${label}: ${preview}${values.length > 2 ? ` +${values.length - 2}` : ""}`;
    };

    const tagLabel = fmtMulti("Tag", tag);
    if (tagLabel) out.push({ key: "tag", label: tagLabel, onRemove: () => setTag("") });

    const catLabel = fmtMulti("Category", category);
    if (catLabel) out.push({ key: "category", label: catLabel, onRemove: () => setCategory("") });

    const colLabel = fmtMulti("Collection", collection);
    if (colLabel) out.push({ key: "collection", label: colLabel, onRemove: () => setCollection("") });

    if (meta) {
      const metaValues = String(meta)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((v) => (v === "filled" ? "Filled" : v === "partial" ? "Partial" : v === "empty" ? "Empty" : v));

      const metaLabel = metaValues.length === 1
        ? `SEO status: ${metaValues[0]}`
        : `SEO status: ${metaValues.slice(0, 2).join(", ")}${metaValues.length > 2 ? ` +${metaValues.length - 2}` : ""}`;

      out.push({ key: "meta", label: metaLabel, onRemove: () => setMeta("") });
    }
    return out;
  }, [tag, category, collection, meta]);


  const blogTabs = useMemo(
    () => [
      { id: "all", content: "All" },
      { id: "published", content: "Published" },
      { id: "unpublished", content: "Draft" },
    ],
    [],
  );

  const blogFilters = useMemo(() => {
    return [
      {
        key: "blog",
        label: "Blog",
        filter: (
          <ChoiceList
            title="Blog"
            choices={blogNameChoices.map((c) => ({ label: c.label, value: c.value }))}
            selected={blogNamesSelected}
            allowMultiple
            onChange={setBlogNamesSelected}
          />
        ),
        shortcut: true,
      },
      {
        key: "blogSeoStatus",
        label: "SEO status",
        filter: (
          <ChoiceList
            title="SEO status"
            choices={[
              { label: "Filled", value: "filled" },
              { label: "Partial", value: "partial" },
              { label: "Empty", value: "empty" },
            ]}
            selected={blogSeoStatus ? String(blogSeoStatus).split(",").filter(Boolean) : []}
            allowMultiple
            onChange={(values) => setBlogSeoStatus(values.join(","))}
          />
        ),
        shortcut: true,
      },
    ];
  }, [blogNameChoices, blogNamesSelected, blogSeoStatus]);

  const blogAppliedFilters = useMemo(() => {
    const out = [];
    if (Array.isArray(blogNamesSelected) && blogNamesSelected.length) {
      const preview = blogNamesSelected.slice(0, 2).join(", ");
      out.push({
        key: "blogNames",
        label: `Blog: ${preview}${blogNamesSelected.length > 2 ? ` +${blogNamesSelected.length - 2}` : ""}`,
        onRemove: () => setBlogNamesSelected([]),
      });
    }
    if (blogSeoStatus) {
      const values = String(blogSeoStatus).split(",").map((s) => s.trim()).filter(Boolean);
      const labels = values.map((v) => (v === "filled" ? "Filled" : v === "partial" ? "Partial" : v === "empty" ? "Empty" : v));
      const preview = labels.slice(0, 2).join(", ");
      out.push({
        key: "blogSeoStatus",
        label: `SEO status: ${preview}${labels.length > 2 ? ` +${labels.length - 2}` : ""}`,
        onRemove: () => setBlogSeoStatus(""),
      });
    }
    return out;
  }, [blogNamesSelected, blogSeoStatus]);

  const onStatusTabClick = useCallback(
    (key) => {
      setStatusTab(key);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("status", key);
      nextParams.set("tab", selectedTab);
      setSearchParams(nextParams, { preventScrollReset: true });
    },
    [searchParams, setSearchParams, selectedTab],
  );


  const onBlogStatusTabClick = useCallback(
    (key) => {
      setBlogStatusTab(key);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("article_status", key);
      nextParams.set("tab", selectedTab);
      setSearchParams(nextParams, { preventScrollReset: true });
    },
    [searchParams, setSearchParams, selectedTab],
  );

  const rowMarkup = filteredProducts.map((p, index) => {
    const adminUrl = productAdminUrl({ shopDomain, productGid: p.id });
    const imageUrl = p.featuredImage?.url || "";
    const imageAlt = p.featuredImage?.altText || p.title || "Product image";

    const norm = normalizeStatus(p.status);
    const label = statusLabelTr(norm);
    const tone = statusTone(norm);

    const seoTitle = String(p?.seo?.title || "").trim();
    const seoDesc = String(p?.seo?.description || "").trim();
    const productDesc = String(p?.description || "").trim();
    const seoStatus = seoTitle && seoDesc ? "filled" : (seoTitle || seoDesc ? "partial" : "empty");
    const seoLabel = seoStatus === "filled" ? "Filled" : seoStatus === "partial" ? "Missing" : "Empty";
    const seoTone = seoStatus === "filled" ? "success" : seoStatus === "partial" ? "warning" : "subdued";
    const auditRow = seoAuditById.get(String(p.id));
    const seoScore = Number.isFinite(Number(auditRow?.score)) ? Number(auditRow.score) : null;

    return (
      <IndexTable.Row
        id={p.id}
        key={p.id}
        position={index}
        selected={selectedResources.includes(p.id)}
      >
        <IndexTable.Cell>
          <InlineStack gap="300" blockAlign="center" wrap>
            <Thumbnail source={imageUrl || undefined} alt={imageAlt} size="small" />
            <BlockStack gap="050">
              {adminUrl ? (
                <a href={adminUrl} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
                  <Text as="span" variant="bodyMd" fontWeight="semibold" tone="link">
                    {p.title}
                  </Text>
                </a>
              ) : (
                <Text as="span" variant="bodyMd" fontWeight="semibold">
                  {p.title}
                </Text>
              )}
              {productDesc ? (
                <div
                  style={{
                    maxWidth: 420,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  <Text as="span" variant="bodySm" tone="subdued">
                    {productDesc}
                  </Text>
                </div>
              ) : null}
              <Button size="slim" variant="plain" onClick={() => setProductPreview({ ...p, seoTitle, seoDesc })}>Improve / preview</Button>
            </BlockStack>
          </InlineStack>
        </IndexTable.Cell>

        {visibleProductColumns.status ? <IndexTable.Cell><Badge tone={tone}>{label}</Badge></IndexTable.Cell> : null}

        {visibleProductColumns.seoStatus ? <IndexTable.Cell><Badge tone={seoTone}>{seoLabel}</Badge></IndexTable.Cell> : null}

        {visibleProductColumns.score ? <IndexTable.Cell><ScoreBadge score={seoScore} /></IndexTable.Cell> : null}

        {visibleProductColumns.title ? <IndexTable.Cell>
          <div
            style={{
              maxWidth: 280,
              display: "-webkit-box",
              WebkitBoxOrient: "vertical",
              WebkitLineClamp: 3,
              overflow: "hidden",
              whiteSpace: "normal",
              wordBreak: "break-word",
            }}
          >
            <Text as="span" variant="bodySm" tone={seoTitle ? undefined : "subdued"}>
              {seoTitle ? seoTitle : "—"}
            </Text>
            <Text as="span" variant="bodySm" tone="subdued">{seoTitle.length}/60</Text>
          </div>
        </IndexTable.Cell> : null}
        {visibleProductColumns.description ? <IndexTable.Cell>
          <div
            style={{
              maxWidth: 340,
              display: "-webkit-box",
              WebkitBoxOrient: "vertical",
              WebkitLineClamp: 3,
              overflow: "hidden",
              whiteSpace: "normal",
              wordBreak: "break-word",
            }}
          >
            <Text as="span" variant="bodySm" tone={seoDesc ? undefined : "subdued"}>
              {seoDesc ? seoDesc : "—"}
            </Text>
            <Text as="span" variant="bodySm" tone="subdued">{seoDesc.length}/160</Text>
          </div>
        </IndexTable.Cell> : null}
      </IndexTable.Row>
    );
  });

  const activeProductFilterCount = selectedTags.length + selectedCategories.length + selectedCollections.length + selectedSeoStatuses.length + (scoreBand ? 1 : 0);
  const activeImageFilterCount = imageStatusSelected.length + (imageQueryValue ? 1 : 0) + (imageAltTab !== "all" ? 1 : 0);
  const activeBlogFilterCount = blogNamesSelected.length + (blogSeoStatus ? 1 : 0) + (blogQueryValue ? 1 : 0);

  return (
    <Page
      title={t("seoToolsTitle")}
      subtitle={isTurkish ? "Ürün, görsel, blog, koleksiyon ve sayfa SEO'sunu üretin, düzenleyin ve yayınlayın." : "Generate, edit and publish SEO for products, images, blog posts, collections and pages."}
      secondaryActions={[{ content: isTurkish ? "Önce sorunları gör (SEO Denetimi)" : "See issues first (SEO Audit)", url: `/app/seo-audit${location.search || ""}` }]}
    >
      <BlockStack gap="400">
        {startedJobId ? (
          <Banner tone={startedJobDone ? (startedJobFailed > 0 ? "warning" : "success") : "info"} title={startedJobDone ? "Generation complete" : "Generation started"}>
            <BlockStack gap="200">
              <InlineStack align="space-between" blockAlign="center" gap="200" wrap>
                <Text as="p">{startedJob ? `${startedJobSucceeded + startedJobFailed} / ${Number(startedJob.total || 0)} ${t("itemsProcessed")}` : (isTurkish ? "İşleminiz başlatılıyor…" : "Your job is starting…")}</Text>
                <Button onClick={() => window.location.assign(startedJobHistoryUrl)} variant="primary">{startedJobDone ? t("viewChanges") : t("viewProgress")}</Button>
              </InlineStack>
              {startedJob ? <ProgressBar progress={Math.min(100, Math.round(((startedJobSucceeded + startedJobFailed) / Math.max(1, Number(startedJob.total || 1))) * 100))} /> : null}
              {startedJob ? <Text as="p" variant="bodySm" tone="subdued">{t("succeeded")}: {startedJobSucceeded} · {t("failed")}: {startedJobFailed} · {t("skipped")}: {startedJobSkipped}</Text> : null}
              {startedJobDone ? (
                <Banner tone="info">
                  <BlockStack gap="100">
                    <Text as="p" variant="bodySm">
                      {String(startedJob.jobType || "PRODUCT_SEO") === "ALT_TEXT_IMAGES"
                        ? `Changed ALT text: ${startedJobTitleChanges}`
                        : `Changed meta titles: ${startedJobTitleChanges} · Changed meta descriptions: ${startedJobDescriptionChanges}`}
                    </Text>
                    <Text as="p" variant="bodySm" tone="subdued">{isTurkish ? "Önceki ve yeni değerleri incelemek için Üretim Geçmişi'ni açın." : "Open Generation History to review each item and its previous/new values."}</Text>
                  </BlockStack>
                </Banner>
              ) : null}
            </BlockStack>
          </Banner>
        ) : null}
        {!startedJobId && latestCompletedJob ? (
          <Banner tone="info" title={isTurkish ? "Son yayınlanan SEO güncellemesi" : "Latest published SEO update"}>
            <InlineStack align="space-between" blockAlign="center" gap="200" wrap>
              <Text as="p" variant="bodySm">
                {latestCompletedJob.okCount || 0} / {latestCompletedJob.total || 0} {t("itemsProcessed")}. {isTurkish ? "Üretim değerlerini karşılaştırın veya bu güncellemeyi geri alın." : "Compare the generated values or roll back this update from Generation History."}
              </Text>
              <Button onClick={() => window.location.assign(`/app/generation-history/${encodeURIComponent(latestCompletedJob.id)}${location.search || ""}`)} variant="secondary">
                {t("compareRevert")}
              </Button>
            </InlineStack>
          </Banner>
        ) : null}
        {selectedTab === "products" && excludedCount > 0 ? (
          <Banner tone="info" action={{ content: `Restore ${excludedCount} excluded`, onAction: restoreExcludedProducts }}>
            {excludedCount} selected product{excludedCount === 1 ? " is" : "s are"} temporarily excluded from this run.
          </Banner>
        ) : null}
        {genError ? (
          <Banner tone="critical" title="Generate failed">
            <Text as="p" variant="bodyMd">
              {genError.code === "FREE_LIMIT_EXCEEDED"
                ? `Free plan limit exceeded. Remaining this month: ${genError.billing?.free?.remaining ?? free.remaining}.`
                : genError.error || "Unknown error"}
            </Text>
          </Banner>
        ) : null}

        {exceedsFreeLimit ? (
          <Banner tone="warning" title="Selection exceeds your free plan limit">
            <Text as="p" variant="bodyMd">
              You selected {selectedCount} products but you only have {freeRemaining} remaining this month. Reduce selection or upgrade.
            </Text>
          </Banner>
        ) : null}

        <SeoToolsWorkspace
          data={data}
          isTurkish={isTurkish}
          selectedTab={selectedTab}
          tabs={tabs}
          setTabById={setTabById}
          products={products}
          filteredProducts={filteredProducts}
          seoAuditById={seoAuditById}
          selectedProductIds={rememberedProductIds}
          onProductSelectionChange={onWorkspaceProductSelectionChange}
          selectedImageIds={selectedImageIds}
          onImageSelectionChange={onWorkspaceImageSelectionChange}
          filteredImageRows={filteredImageRows}
          selectedArticleIds={selectedArticleIds}
          onArticleSelectionChange={onWorkspaceArticleSelectionChange}
          pagedBlogArticles={pagedBlogArticles}
          productsGenModalOpen={productsGenModalOpen}
          setProductsGenModalOpen={setProductsGenModalOpen}
          imageGenModalOpen={imageGenModalOpen}
          setImageGenModalOpen={setImageGenModalOpen}
          blogGenModalOpen={blogGenModalOpen}
          setBlogGenModalOpen={setBlogGenModalOpen}
          genTitle={genTitle}
          setGenTitle={setGenTitle}
          genDescription={genDescription}
          setGenDescription={setGenDescription}
          blogGenTitle={blogGenTitle}
          setBlogGenTitle={setBlogGenTitle}
          blogGenDescription={blogGenDescription}
          setBlogGenDescription={setBlogGenDescription}
          startGeneration={startWorkspaceGeneration}
          startImageGeneration={startWorkspaceImageGeneration}
          startBlogGeneration={startWorkspaceBlogGeneration}
          generationLoading={startGenFetcher.state !== "idle"}
          generationJob={workspaceGenerationJob}
          onGenerationHistory={openWorkspaceHistory}
          isPro={billing.isPro}
          freeRemaining={freeRemaining}
          queryValue={queryValue}
          onQueryChange={setQueryValue}
          statusTab={statusTab}
          onStatusChange={setStatusTab}
          scoreBand={scoreBand}
          onScoreBandChange={setScoreBand}
          productSort={productSort}
          onProductSortChange={onProductSortChange}
          metaFilter={meta}
          onMetaFilterChange={setMeta}
          blogMetaFilter={blogSeoStatus}
          onBlogMetaFilterChange={setBlogSeoStatus}
          imageQueryValue={imageQueryValue}
          onImageQueryChange={setImageQueryValue}
          imageAltTab={imageAltTab}
          onImageAltTabChange={setImageAltTab}
          blogQueryValue={blogQueryValue}
          onBlogQueryChange={setBlogQueryValue}
          blogStatusTab={blogStatusTab}
          onBlogStatusChange={setBlogStatusTab}
          onClearFilters={clearAllFilters}
          onClearImageFilters={clearWorkspaceImageFilters}
          onClearBlogFilters={clearWorkspaceBlogFilters}
          productsPageInfo={data.productsPageInfo}
          productsPage={Math.max(1, Number(searchParams.get("page") || 1))}
          productsPageSize={data.productsPageSize || 25}
          productsTotalCount={Number(data.productsTotalCount || products.length)}
          onProductsNext={goProductsNextPage}
          onProductsPrev={goProductsPrevPage}
          onProductsPageSizeChange={onProductsRowsPerPageChange}
          blogPage={blogPage}
          blogTotalPages={blogTotalPages}
          blogPageSize={blogPageSize}
          filteredBlogArticles={filteredBlogArticles}
          onBlogNext={goBlogNextPage}
          onBlogPrev={goBlogPrevPage}
          onBlogPageSizeChange={onBlogRowsPerPageChange}
          onSelectProductsPage={selectProductsPage}
          onSelectAllProducts={selectAllProducts}
          onSelectImagesPage={selectImagesPage}
          onSelectAllImages={selectAllImages}
          onSelectBlogPage={selectBlogPage}
          onSelectAllBlog={selectAllBlog}
          productPreview={productPreview}
          setProductPreview={setProductPreview}
          imagePreviewRow={imagePreviewRow}
          isImagePreviewOpen={isImagePreviewOpen}
          onImagePreview={openImagePreview}
          onCloseImagePreview={closeImagePreview}
          imageAltDraft={imageAltDraft}
          setImageAltDraft={setImageAltDraft}
          onSaveImageAlt={saveImageAlt}
          imageSaveLoading={updateAltFetcher.state !== "idle"}
        />
      </BlockStack>
    </Page>
  );
}


/** ---------------- route ErrorBoundary ---------------- */
export function ErrorBoundary() {
  const err = useRouteError();
  // eslint-disable-next-line no-console
  console.error("SEO Tools ErrorBoundary:", err);

  if (
    isRouteErrorResponse(err) &&
    err.status === 200 &&
    typeof err.data === "string" &&
    err.data.includes("cdn.shopify.com/shopifycloud/app-bridge.js")
  ) {
    return boundary.error(err);
  }

  let bannerTitle = "Something went wrong";
  let message = "Unknown error";

  if (isRouteErrorResponse(err)) {
    bannerTitle = `Error ${err.status}`;
    message = err.data || err.statusText;
  } else if (err instanceof Error) {
    message = err.message;
  } else {
    message = String(err);
  }

  return <Page title="SEO Tools" fullWidth><ErrorState title={bannerTitle} message={message} retryAction={{ content: "Try again", onClick: () => window.location.reload() }} helpAction={{ content: "Open support", url: "/app/support" }} /></Page>;
}
