// One catalog scan shared by the dashboard and the SEO Audit page, so both show the same score.
// Results are cached briefly per shop to keep the dashboard fast.
import { auditCatalog, auditContent } from "./seo-audit.js";
import { fetchContentItems } from "./content-items.server.js";

const CACHE_TTL_MS = 2 * 60 * 1000;
const cache = new Map();

export function catalogAuditLimit() {
  return Math.min(1000, Math.max(1, Number(process.env.SEO_AUDIT_MAX_PRODUCTS || 500)));
}

async function scanProducts(admin, limit) {
  const products = [];
  let cursor = null;
  let hasNextPage = true;
  while (hasNextPage && products.length < limit) {
    const response = await admin.graphql(`#graphql
      query CatalogAuditProducts($first: Int!, $after: String) {
        products(first: $first, after: $after, sortKey: UPDATED_AT, reverse: true) {
          nodes {
            id title status
            featuredImage { url(transform: { maxWidth: 120, maxHeight: 120 }) }
            seo { title description }
            media(first: 50) { nodes { ... on MediaImage { id image { url altText } } } }
          }
          pageInfo { hasNextPage endCursor }
        }
      }
    `, { variables: { first: Math.min(100, limit - products.length), after: cursor } });
    const json = await response.json();
    const connection = json?.data?.products;
    if (!connection) throw new Response("Products could not be loaded", { status: 502 });
    products.push(...connection.nodes);
    hasNextPage = Boolean(connection.pageInfo?.hasNextPage);
    cursor = connection.pageInfo?.endCursor || null;
  }
  return { products, truncated: hasNextPage };
}

// Collections and pages are audited alongside products. If they cannot be read, the product
// audit still loads and the section shows as unavailable.
async function scanContent(admin, kind) {
  try {
    const { items, truncated } = await fetchContentItems(admin, kind, { limit: 250 });
    return { ...auditContent(items), truncated, available: true };
  } catch {
    return { rows: [], summary: { items: 0, good: 0, needsWork: 0, critical: 0, averageScore: 0 }, truncated: false, available: false };
  }
}

/** { audit, content, products, truncated, scannedAt } — cached for two minutes unless `fresh` is set. */
export async function getCatalogAudit(admin, shop, { fresh = false } = {}) {
  const cached = cache.get(shop);
  if (!fresh && cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.value;
  const [{ products, truncated }, collections, pages] = await Promise.all([
    scanProducts(admin, catalogAuditLimit()),
    scanContent(admin, "collections"),
    scanContent(admin, "pages"),
  ]);
  const value = {
    audit: auditCatalog(products),
    content: { collections, pages },
    products,
    truncated,
    scannedAt: new Date().toISOString(),
  };
  cache.set(shop, { at: Date.now(), value });
  return value;
}

/** Drop the cached scan after we change products, so the next view is current. */
export function invalidateCatalogAudit(shop) {
  cache.delete(shop);
}
